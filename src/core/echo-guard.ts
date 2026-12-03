/**
 * 回声去重：通过 Discord 注入进 tmux 的消息，随后会出现在原生 transcript 的 user 记录里。
 * 本守卫记住最近注入的文本，避免把老大刚在 Discord 说过的话又回显一遍到群里。
 */

type Entry = { normalized: string; expiresAt: number };

/** 15 分钟 TTL：支持上一轮长任务期间在 agy / Claude 原生队列里排队等候的追问消息准确去重。 */
export const DEFAULT_ECHO_TTL_MS = 15 * 60_000;

export function normalizeEchoText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export class EchoGuard {
  #byPane = new Map<string, Entry[]>();
  #ttlMs: number;

  constructor(ttlMs = DEFAULT_ECHO_TTL_MS) {
    this.#ttlMs = ttlMs;
  }

  remember(paneId: string, text: string, now = Date.now()): void {
    const norm = normalizeEchoText(text);
    if (!norm) return;
    const list = this.#prune(paneId, now);
    list.push({ normalized: norm, expiresAt: now + this.#ttlMs });
    this.#byPane.set(paneId, list);
  }

  /** 若命中近期注入文本，消费掉并返回 true（跳过回显）。 */
  consumeIfEcho(paneId: string, text: string, now = Date.now()): boolean {
    const norm = normalizeEchoText(text);
    if (!norm) return false;
    const list = this.#prune(paneId, now);
    const idx = list.findIndex((e) => e.normalized === norm);
    if (idx < 0) return false;
    list.splice(idx, 1);
    return true;
  }

  forget(paneId: string): void {
    this.#byPane.delete(paneId);
  }

  #prune(paneId: string, now: number): Entry[] {
    const list = (this.#byPane.get(paneId) ?? []).filter((e) => e.expiresAt > now);
    if (list.length) this.#byPane.set(paneId, list);
    else this.#byPane.delete(paneId);
    return list;
  }
}
