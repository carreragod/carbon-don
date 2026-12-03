/**
 * 主 Hub 集群 WebSocket 服务端（ClusterHubServer）：
 *  - 绑定在 Tailscale IP（CLUSTER_HOST:CLUSTER_PORT，默认 7391），仅接受通过 HMAC-SHA256 握手验签的远端 Node 连接；
 *  - 维护在线节点表、心跳保活（20s ping/pong）、同名节点重连无缝替换；
 *  - 提供类型安全的 Hub → Node RPC（发现/预览/注入/按键/模型/拉图/历史），并接收 Node 推送的 Hook、增量会话与远端 CLI 请求。
 */
import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { logger } from '../infra/logger.ts';
import type { ChatEntry } from '../providers/types.ts';
import {
  sanitizeNodeName,
  verifyNodeHandshake,
  type HubToNodeFrame,
  type NodeInfo,
  type NodeRpcMap,
  type NodeRpcMethod,
  type NodeToHubFrame,
} from './protocol.ts';

const log = logger('cluster:hub');

const MAX_WS_PAYLOAD = 32 * 1024 * 1024; // 32MB，支持多图附件透传
const HEARTBEAT_MS = 20_000;
const DEFAULT_RPC_TIMEOUT_MS = 12_000;

export class NodeOfflineError extends Error {
  readonly nodeId: string;
  constructor(nodeId: string, msg?: string) {
    super(msg ?? `节点 ${nodeId} 当前离线`);
    this.nodeId = nodeId;
  }
}

type PendingRpc = {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
};

type ConnectedNode = {
  info: NodeInfo;
  ws: WebSocket;
  alive: boolean;
  notifiedConnected: boolean;
  pending: Map<string, PendingRpc>;
};

export type ClusterHubHandlers = {
  onNodeConnected?(info: NodeInfo): Promise<void> | void;
  onNodeDisconnected?(nodeId: string): Promise<void> | void;
  onHook(nodeId: string, providerId: string, payload: Record<string, unknown>): Promise<void>;
  onEntries(nodeId: string, memberId: string, paneId: string, entries: ChatEntry[]): Promise<void>;
  onCliRequest(
    nodeId: string,
    req: Extract<NodeToHubFrame, { type: 'cli_req' }>,
  ): Promise<{ status: number; body: unknown }>;
};

export class ClusterHubServer {
  #secret: string;
  #handlers: ClusterHubHandlers;
  #http?: Server;
  #wss?: WebSocketServer;
  #port = 0;
  #nodes = new Map<string, ConnectedNode>();
  #knownInfo = new Map<string, NodeInfo>();
  #heartbeatTimer?: NodeJS.Timeout;

  constructor(opts: { secret: string; handlers: ClusterHubHandlers }) {
    this.#secret = opts.secret;
    this.#handlers = opts.handlers;
  }

  get port(): number {
    return this.#port;
  }

  async listen(host: string, port: number): Promise<{ port: number }> {
    const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_WS_PAYLOAD });
    this.#wss = wss;

    const server = createServer((req, res) => {
      if (req.method === 'GET' && req.url === '/health') {
        const raw = JSON.stringify({ ok: true });
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(raw),
        });
        res.end(raw);
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    server.on('upgrade', (req, socket, head) => {
      const path = (req.url ?? '').split('?')[0];
      if (path !== '/ws/node') {
        socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
        socket.destroy();
        return;
      }

      const rawNode = headerStr(req, 'x-carbon-don-node');
      const ts = headerStr(req, 'x-carbon-don-ts');
      const sig = headerStr(req, 'x-carbon-don-signature');
      const nodeId = rawNode ? sanitizeNodeName(rawNode) : '';

      if (!nodeId || !verifyNodeHandshake(this.#secret, rawNode ?? '', ts ?? '', sig ?? '')) {
        log.warn('拒绝未通过验签的节点连接', {
          remote: req.socket.remoteAddress,
          node: rawNode ?? '(empty)',
        });
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        this.#attachSocket(nodeId, ws);
      });
    });

    this.#http = server;

    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => {
        server.off('error', reject);
        const addr = server.address();
        this.#port = typeof addr === 'object' && addr ? addr.port : port;
        resolve();
      });
    });

    this.#heartbeatTimer = setInterval(() => {
      for (const [nodeId, conn] of this.#nodes.entries()) {
        if (!conn.alive) {
          log.warn('节点心跳超时，断开旧连接等待重连', { nodeId });
          conn.ws.terminate();
          continue;
        }
        conn.alive = false;
        try {
          conn.ws.ping();
        } catch {
          conn.ws.terminate();
        }
      }
    }, HEARTBEAT_MS);
    this.#heartbeatTimer.unref?.();

    log.info('集群 WebSocket 服务端已启动', { host, port: this.#port, path: '/ws/node' });
    return { port: this.#port };
  }

  async close(): Promise<void> {
    if (this.#heartbeatTimer) clearInterval(this.#heartbeatTimer);
    this.#heartbeatTimer = undefined;

    for (const [nodeId, conn] of [...this.#nodes.entries()]) {
      for (const p of conn.pending.values()) {
        clearTimeout(p.timer);
        p.reject(new NodeOfflineError(nodeId, 'Hub 正在关闭'));
      }
      conn.pending.clear();
      try {
        conn.ws.close(1001, 'hub shutdown');
      } catch {
        /* ignore */
      }
    }
    this.#nodes.clear();

    await new Promise<void>((resolve) => {
      if (!this.#wss) return resolve();
      this.#wss.close(() => resolve());
    });
    await new Promise<void>((resolve) => {
      if (!this.#http) return resolve();
      this.#http.close(() => resolve());
    });
  }

  isOnline(nodeId: string): boolean {
    const conn = this.#nodes.get(nodeId);
    return Boolean(conn && conn.ws.readyState === conn.ws.OPEN);
  }

  listNodes(): NodeInfo[] {
    return [...this.#knownInfo.values()].map((info) => ({
      ...info,
      online: this.isOnline(info.nodeId),
    }));
  }

  listOnlineNodeIds(): string[] {
    return [...this.#nodes.entries()]
      .filter(([, c]) => c.ws.readyState === c.ws.OPEN)
      .map(([id]) => id);
  }

  sendFrame(nodeId: string, frame: HubToNodeFrame): boolean {
    const conn = this.#nodes.get(nodeId);
    if (!conn || conn.ws.readyState !== conn.ws.OPEN) return false;
    try {
      conn.ws.send(JSON.stringify(frame));
      return true;
    } catch (err) {
      log.warn('向节点发送消息帧失败', { nodeId, type: frame.type, err: String(err) });
      return false;
    }
  }

  async call<M extends NodeRpcMethod>(
    nodeId: string,
    method: M,
    params: NodeRpcMap[M]['params'],
    timeoutMs = DEFAULT_RPC_TIMEOUT_MS,
  ): Promise<NodeRpcMap[M]['result']> {
    const conn = this.#nodes.get(nodeId);
    if (!conn || conn.ws.readyState !== conn.ws.OPEN) {
      throw new NodeOfflineError(nodeId);
    }

    const id = `r_${randomBytes(6).toString('hex')}`;
    return new Promise<NodeRpcMap[M]['result']>((resolve, reject) => {
      const timer = setTimeout(() => {
        conn.pending.delete(id);
        reject(new Error(`节点 ${nodeId} 执行 ${method} 超时（${timeoutMs}ms）`));
      }, timeoutMs);
      timer.unref?.();

      conn.pending.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
        timer,
      });

      const ok = this.sendFrame(nodeId, { type: 'rpc_req', id, method, params });
      if (!ok) {
        clearTimeout(timer);
        conn.pending.delete(id);
        reject(new NodeOfflineError(nodeId));
      }
    });
  }

  #attachSocket(nodeId: string, ws: WebSocket): void {
    // 若同名节点已有旧连接（如 MBP 休眠醒来秒重连），先平滑替换掉旧 socket
    const prev = this.#nodes.get(nodeId);
    if (prev && prev.ws !== ws) {
      for (const p of prev.pending.values()) {
        clearTimeout(p.timer);
        p.reject(new NodeOfflineError(nodeId, `节点 ${nodeId} 已重新连接`));
      }
      prev.pending.clear();
      try {
        prev.ws.close(1000, 'replaced by newer connection');
      } catch {
        /* ignore */
      }
    }

    const info: NodeInfo = {
      nodeId,
      hostname: nodeId,
      platform: 'unknown',
      connectedAt: new Date().toISOString(),
      online: true,
    };
    const conn: ConnectedNode = {
      info,
      ws,
      alive: true,
      notifiedConnected: false,
      pending: new Map(),
    };
    this.#nodes.set(nodeId, conn);
    this.#knownInfo.set(nodeId, info);

    ws.on('pong', () => {
      conn.alive = true;
    });

    ws.on('message', (raw: RawData) => {
      conn.alive = true;
      void this.#handleMessage(nodeId, conn, raw).catch((err) =>
        log.error('处理节点帧异常', { nodeId, err: String(err) }),
      );
    });

    ws.on('close', (code, reason) => {
      // 仅当当前活跃连接仍是本 socket 时才标记离线，避免旧连接 close 误杀刚重连的新 socket
      if (this.#nodes.get(nodeId) === conn) {
        this.#nodes.delete(nodeId);
        const stored = this.#knownInfo.get(nodeId);
        if (stored) stored.online = false;
        log.info('远端节点已断开', { nodeId, code, reason: reason.toString('utf8') || undefined });
        void Promise.resolve(this.#handlers.onNodeDisconnected?.(nodeId)).catch(() => {});
      }
      for (const p of conn.pending.values()) {
        clearTimeout(p.timer);
        p.reject(new NodeOfflineError(nodeId));
      }
      conn.pending.clear();
    });

    ws.on('error', (err) => {
      log.warn('远端节点 socket 异常', { nodeId, err: String(err) });
    });

    log.info('远端节点已接入集群', { nodeId });
  }

  async #handleMessage(nodeId: string, conn: ConnectedNode, raw: RawData): Promise<void> {
    let frame: NodeToHubFrame;
    try {
      const text = typeof raw === 'string' ? raw : raw.toString('utf8');
      frame = JSON.parse(text) as NodeToHubFrame;
    } catch {
      log.warn('忽略无法解析的节点消息帧', { nodeId });
      return;
    }

    switch (frame.type) {
      case 'hello': {
        conn.info.hostname = frame.hostname || nodeId;
        conn.info.platform = frame.platform || 'unknown';
        this.#knownInfo.set(nodeId, { ...conn.info, online: true });
        log.info('收到节点握手信息', {
          nodeId,
          hostname: conn.info.hostname,
          platform: conn.info.platform,
        });
        if (!conn.notifiedConnected) {
          conn.notifiedConnected = true;
          await this.#handlers.onNodeConnected?.(conn.info);
        }
        return;
      }

      case 'rpc_res': {
        const p = conn.pending.get(frame.id);
        if (!p) return;
        conn.pending.delete(frame.id);
        clearTimeout(p.timer);
        if (frame.ok) p.resolve(frame.result);
        else p.reject(new Error(frame.error || '远端节点 RPC 执行失败'));
        return;
      }

      case 'hook': {
        await this.#handlers.onHook(nodeId, frame.providerId, frame.payload);
        return;
      }

      case 'entries': {
        await this.#handlers.onEntries(nodeId, frame.memberId, frame.paneId, frame.entries);
        return;
      }

      case 'cli_req': {
        try {
          const out = await this.#handlers.onCliRequest(nodeId, frame);
          this.sendFrame(nodeId, {
            type: 'cli_res',
            id: frame.id,
            status: out.status,
            body: out.body,
          });
        } catch (err) {
          this.sendFrame(nodeId, {
            type: 'cli_res',
            id: frame.id,
            status: 500,
            body: { ok: false, error: err instanceof Error ? err.message : String(err) },
          });
        }
        return;
      }
    }
  }
}

function headerStr(req: IncomingMessage, name: string): string | undefined {
  const val = req.headers[name];
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val) && val[0]) return val[0].trim();
  return undefined;
}
