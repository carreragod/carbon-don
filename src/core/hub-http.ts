/**
 * 本机 127.0.0.1 控制面 HTTP Server：
 *  - GET  /health           健康检查
 *  - POST /ingress          Hook 事件入口（HMAC-SHA256 验签）
 *  - POST /v1/members/join  CLI 入群（Bearer HUB_SECRET）
 *  - POST /v1/members/leave CLI 退群
 *  - POST /v1/members/say   CLI 可选主动发消息
 *  - GET  /v1/members       CLI 查看当前在场花名册
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { logger } from '../infra/logger.ts';
import type { MemberScope, NotifyMode } from '../transports/types.ts';
import type { CarbonDonHub } from './hub.ts';

const log = logger('http');
const MAX_BODY_BYTES = 2 * 1024 * 1024;

function readRawBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const raw = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(raw),
  });
  res.end(raw);
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

function verifyBearer(req: IncomingMessage, secret: string): boolean {
  const auth = req.headers.authorization;
  if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) return false;
  return safeEqual(auth.slice(7).trim(), secret);
}

function verifyHmac(rawBody: Buffer, sigHeader: string | string[] | undefined, secret: string): boolean {
  if (typeof sigHeader !== 'string' || !sigHeader.startsWith('sha256=')) return false;
  const expected = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  return safeEqual(sigHeader, expected);
}

export function startHubHttpServer(opts: {
  host: string;
  port: number;
  secret: string;
  hub: CarbonDonHub;
}): Promise<{ server: Server; port: number; close(): Promise<void> }> {
  const server = createServer(async (req, res) => {
    const url = req.url ?? '/';
    const method = req.method ?? 'GET';

    try {
      if (method === 'GET' && url === '/health') {
        const health = await opts.hub.transportHandlers().getHealthSummary();
        sendJson(res, 200, { ok: true, ...health });
        return;
      }

      if (method === 'POST' && url === '/ingress') {
        const raw = await readRawBody(req);
        if (!verifyHmac(raw, req.headers['x-carbon-don-signature'], opts.secret)) {
          sendJson(res, 401, { ok: false, error: 'invalid signature' });
          return;
        }
        let body: Record<string, unknown>;
        try {
          body = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
        } catch {
          sendJson(res, 400, { ok: false, error: 'invalid json' });
          return;
        }
        const providerId =
          (typeof req.headers['x-carbon-don-provider'] === 'string'
            ? req.headers['x-carbon-don-provider']
            : undefined) ?? (typeof body.provider === 'string' ? body.provider : '');
        if (!providerId) {
          sendJson(res, 400, { ok: false, error: 'missing provider' });
          return;
        }
        await opts.hub.handleHookIngress(providerId, body);
        sendJson(res, 200, { ok: true });
        return;
      }

      // 其余 /v1/* 接口一律校验 Bearer HUB_SECRET
      if (!verifyBearer(req, opts.secret)) {
        sendJson(res, 401, { ok: false, error: 'unauthorized' });
        return;
      }

      if (method === 'GET' && url === '/v1/members') {
        sendJson(res, 200, { ok: true, members: opts.hub.registry.list() });
        return;
      }

      if (method === 'POST' && url === '/v1/members/join') {
        const raw = await readRawBody(req);
        const body = JSON.parse(raw.toString('utf8') || '{}') as {
          paneId?: string;
          alias?: string;
          scope?: MemberScope;
          task?: string;
          providerId?: string;
          notifyMode?: NotifyMode;
        };
        if (!body.paneId) {
          sendJson(res, 400, { ok: false, error: 'missing paneId' });
          return;
        }
        const out = await opts.hub.joinMember({
          paneId: body.paneId,
          alias: body.alias,
          scope: body.scope,
          task: body.task,
          providerId: body.providerId,
          notifyMode: body.notifyMode,
        });
        sendJson(res, out.ok ? 200 : 400, out);
        return;
      }

      if (method === 'POST' && url === '/v1/members/leave') {
        const raw = await readRawBody(req);
        const body = JSON.parse(raw.toString('utf8') || '{}') as {
          target?: string;
          paneId?: string;
          note?: string;
        };
        const lookup = body.target || body.paneId;
        if (!lookup) {
          sendJson(res, 400, { ok: false, error: 'missing target or paneId' });
          return;
        }
        const member = opts.hub.registry.findByTarget(lookup);
        if (!member) {
          sendJson(res, 404, { ok: false, error: `未找到已入群的小弟 ${lookup}` });
          return;
        }
        const reason = body.note?.trim()
          ? `👋 小弟主动退场：${body.note.trim()}`
          : '👋 小弟已完成任务，主动退场';
        await opts.hub.dismissMember(member.id, reason);
        sendJson(res, 200, { ok: true, alias: member.alias, paneId: member.paneId });
        return;
      }

      if (method === 'POST' && url === '/v1/members/rename') {
        const raw = await readRawBody(req);
        const body = JSON.parse(raw.toString('utf8') || '{}') as {
          target?: string;
          paneId?: string;
          name?: string;
        };
        const lookup = body.target || body.paneId;
        if (!lookup || !body.name?.trim()) {
          sendJson(res, 400, { ok: false, error: 'missing target/paneId or name' });
          return;
        }
        const out = await opts.hub.renameMember(lookup, body.name);
        sendJson(res, out.ok ? 200 : 400, out);
        return;
      }

      if (method === 'POST' && url === '/v1/members/say') {
        const raw = await readRawBody(req);
        const body = JSON.parse(raw.toString('utf8') || '{}') as {
          target?: string;
          paneId?: string;
          text?: string;
          files?: string[];
        };
        const lookup = body.target || body.paneId;
        const files = Array.isArray(body.files)
          ? body.files.filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
          : [];
        if (!lookup || (!body.text?.trim() && !files.length)) {
          sendJson(res, 400, { ok: false, error: 'missing target/paneId or text/files' });
          return;
        }
        const out = await opts.hub.postManualMessage(lookup, {
          text: body.text,
          filePaths: files,
        });
        sendJson(res, out.ok ? 200 : 400, out);
        return;
      }

      sendJson(res, 404, { ok: false, error: 'not found' });
    } catch (err) {
      log.error('HTTP 处理异常', err);
      sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port, opts.host, () => {
      server.off('error', reject);
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : opts.port;
      log.info('本地控制面已启动', { host: opts.host, port: actualPort });
      resolve({
        server,
        port: actualPort,
        close: () =>
          new Promise<void>((res, rej) => server.close((err) => (err ? rej(err) : res()))),
      });
    });
  });
}
