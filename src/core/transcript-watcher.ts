/**
 * 三层驱动的原生会话镜像监听器：
 *  1. Hook 到达时 kick()（防抖 250ms）
 *  2. fs.watch(transcriptPath) 实时监听写盘
 *  3. 低频兜底轮询（默认 20s）
 *
 * 严格隔离：只监听 MemberRegistry 中已入群的活跃小弟。
 */
import { watch, type FSWatcher } from 'node:fs';
import { logger } from '../infra/logger.ts';
import { readJson, writeJsonAtomic } from '../infra/state-fs.ts';
import { getProvider } from '../providers/registry.ts';
import type { ChatEntry } from '../providers/types.ts';
import type { Member } from '../transports/types.ts';
import type { MemberRegistry } from './registry.ts';

const log = logger('watcher');

type PersistedCursors = { version: 1; cursors: Record<string, unknown> };

export type WatcherDeps = {
  registry: MemberRegistry;
  onEntries(member: Member, entries: ChatEntry[]): Promise<void>;
  /** 可选：该小弟本轮是否被老大点 👀 临时追看（即使处于 quiet 模式也要轮询） */
  isLiveWatching?(memberId: string): boolean;
  /** 可选：过滤由本机 watcher 负责监听的成员（如主 Hub 只监听本机成员，远端成员由各自 Node 监听） */
  filterMember?(member: Member): boolean;
  cursorFile?: string;
  kickDebounceMs?: number;
  maxPerTick?: number;
};

export class TranscriptWatcher {
  #deps: WatcherDeps;
  #cursors = new Map<string, unknown>(); // paneId -> provider 私有游标
  #watches = new Map<string, { path: string; watcher: FSWatcher }>();
  #located = new Set<string>();
  #timer?: NodeJS.Timeout;
  #kickTimer?: NodeJS.Timeout;
  #inFlight?: Promise<void>;
  #rerunRequested = false;
  #stopped = false;

  constructor(deps: WatcherDeps) {
    this.#deps = deps;
    if (deps.cursorFile) {
      const data = readJson<PersistedCursors>(deps.cursorFile, { version: 1, cursors: {} });
      for (const [paneId, cursor] of Object.entries(data.cursors ?? {})) {
        this.#cursors.set(paneId, cursor);
      }
    }
  }

  #persist(): void {
    if (!this.#deps.cursorFile) return;
    try {
      writeJsonAtomic(this.#deps.cursorFile, {
        version: 1,
        cursors: Object.fromEntries(this.#cursors),
      });
    } catch (err) {
      log.warn('游标落盘失败', String(err));
    }
  }

  start(intervalMs = 20_000): void {
    this.#stopped = false;
    if (this.#timer || intervalMs <= 0) return;
    this.#timer = setInterval(() => void this.tick(), intervalMs);
    this.#timer.unref?.();
  }

  stop(): void {
    this.#stopped = true;
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = undefined;
    if (this.#kickTimer) clearTimeout(this.#kickTimer);
    this.#kickTimer = undefined;
    for (const paneId of [...this.#watches.keys()]) this.#closeWatch(paneId);
  }

  forget(paneId: string): void {
    if (this.#cursors.delete(paneId)) this.#persist();
    this.#located.delete(paneId);
    this.#closeWatch(paneId);
  }

  isMirroring(paneId: string): boolean {
    return this.#located.has(paneId);
  }

  /**
   * 新小弟刚入群时立即把游标锚定在当前 transcript 末尾（不吐旧历史），
   * 并挂上 fs.watch —— 保证它随后说出的第一句话立即被捕获。
   */
  async anchorNow(member: Member): Promise<void> {
    const provider = getProvider(member.providerId);
    if (!provider) return;
    if (!member.sessionId && !member.transcriptPath) return;

    while (this.#inFlight) {
      await this.#inFlight;
    }

    this.#inFlight = (async () => {
      try {
        try {
          const res = await provider.pollTranscript(
            {
              paneId: member.paneId,
              sessionId: member.sessionId,
              transcriptPath: member.transcriptPath,
              cwd: member.cwd,
            },
            undefined,
          );
          if (res) {
            this.#cursors.set(member.paneId, res.nextCursor);
            this.#located.add(member.paneId);
            if (res.source) this.#watchFile(member.paneId, res.source);
            this.#persist();
          }
        } catch (err) {
          log.debug('anchorNow 失败（等待下次 hook 补定位）', {
            paneId: member.paneId,
            err: String(err),
          });
        }
        while (this.#rerunRequested && !this.#stopped) {
          this.#rerunRequested = false;
          await this.#runSingleTick();
        }
      } finally {
        this.#inFlight = undefined;
      }
    })();
    await this.#inFlight;
  }

  kick(): void {
    if (this.#stopped || this.#kickTimer) return;
    this.#kickTimer = setTimeout(() => {
      this.#kickTimer = undefined;
      void this.tick();
    }, this.#deps.kickDebounceMs ?? 250);
    this.#kickTimer.unref?.();
  }

  async tick(): Promise<void> {
    if (this.#inFlight) {
      this.#rerunRequested = true;
      await this.#inFlight;
      return;
    }
    this.#inFlight = (async () => {
      try {
        do {
          this.#rerunRequested = false;
          await this.#runSingleTick();
        } while (this.#rerunRequested && !this.#stopped);
      } finally {
        this.#inFlight = undefined;
      }
    })();
    await this.#inFlight;
  }

  async #runSingleTick(): Promise<void> {
    let dirty = false;

    const activePanes = new Set<string>();
    const maxPerTick = this.#deps.maxPerTick ?? 15;

    for (const member of this.#deps.registry.list()) {
      if (this.#deps.filterMember && !this.#deps.filterMember(member)) {
        continue;
      }
      if (member.notifyMode === 'quiet' && !this.#deps.isLiveWatching?.(member.id)) {
        this.#located.delete(member.paneId);
        continue;
      }
      const provider = getProvider(member.providerId);
      if (!provider) continue;
      activePanes.add(member.paneId);

      try {
        const prev = this.#cursors.get(member.paneId);
        const res = await provider.pollTranscript(
          {
            paneId: member.paneId,
            sessionId: member.sessionId,
            transcriptPath: member.transcriptPath,
            cwd: member.cwd,
          },
          prev,
        );
        if (!res) {
          this.#located.delete(member.paneId);
          continue;
        }
        this.#located.add(member.paneId);
        if (JSON.stringify(prev) !== JSON.stringify(res.nextCursor)) {
          this.#cursors.set(member.paneId, res.nextCursor);
          dirty = true;
        }
        if (res.source) this.#watchFile(member.paneId, res.source);

        if (res.entries.length) {
          const clipped = res.entries.slice(-maxPerTick);
          await this.#deps.onEntries(member, clipped);
        }
      } catch (err) {
        this.#located.delete(member.paneId);
        log.warn('轮询 transcript 失败', { paneId: member.paneId, err: String(err) });
      }
    }

    for (const paneId of [...this.#watches.keys()]) {
      if (!activePanes.has(paneId)) this.#closeWatch(paneId);
    }
    for (const paneId of [...this.#located]) {
      if (!activePanes.has(paneId)) this.#located.delete(paneId);
    }

    if (dirty) this.#persist();
  }

  #watchFile(paneId: string, path: string): void {
    const existing = this.#watches.get(paneId);
    if (existing?.path === path) return;
    if (existing) this.#closeWatch(paneId);
    if (this.#stopped) return;
    try {
      const watcher = watch(path, (eventType) => {
        if (eventType === 'rename') {
          // 文件若被原子替换/轮转，先摘掉旧 inode 句柄，下一次 tick 自动重挂
          this.#closeWatch(paneId);
        }
        this.kick();
      });
      watcher.on('error', () => this.#closeWatch(paneId));
      this.#watches.set(paneId, { path, watcher });
    } catch {
      /* 失败时不致命，靠兜底轮询 */
    }
  }

  #closeWatch(paneId: string): void {
    const entry = this.#watches.get(paneId);
    if (!entry) return;
    this.#watches.delete(paneId);
    try {
      entry.watcher.close();
    } catch {
      /* ignore */
    }
  }
}
