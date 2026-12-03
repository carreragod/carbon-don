/**
 * 全局轻量会话索引：记住所有 pane 最近通过 hook 上报的 sessionId / transcriptPath / cwd。
 *
 * 解决痛点：用户先在终端聊了 10 轮再喊「加入 discord」，此时不需要靠 cwd 瞎猜 jsonl，
 * 直接从本索引精准取出该 paneId 的会话路径。
 */

export type IndexedSession = {
  paneId: string;
  providerId: string;
  sessionId?: string;
  transcriptPath?: string;
  cwd?: string;
  updatedAt: string;
};

export class SessionIndex {
  #byPane = new Map<string, IndexedSession>();
  #maxEntries: number;

  constructor(maxEntries = 500) {
    this.#maxEntries = Math.max(1, maxEntries);
  }

  record(input: {
    paneId?: string;
    providerId: string;
    sessionId?: string;
    transcriptPath?: string;
    cwd?: string;
  }): void {
    if (!input.paneId) return;
    const prev = this.#byPane.get(input.paneId);
    // 重新插入以维护最近活跃顺序（LRU 淘汰最久未更新的 pane）
    if (prev) this.#byPane.delete(input.paneId);
    this.#byPane.set(input.paneId, {
      paneId: input.paneId,
      providerId: input.providerId,
      sessionId: input.sessionId ?? prev?.sessionId,
      transcriptPath: input.transcriptPath ?? prev?.transcriptPath,
      cwd: input.cwd ?? prev?.cwd,
      updatedAt: new Date().toISOString(),
    });
    while (this.#byPane.size > this.#maxEntries) {
      const oldest = this.#byPane.keys().next().value;
      if (oldest === undefined) break;
      this.#byPane.delete(oldest);
    }
  }

  get size(): number {
    return this.#byPane.size;
  }

  get(paneId: string): IndexedSession | undefined {
    return this.#byPane.get(paneId);
  }

  forget(paneId: string): void {
    this.#byPane.delete(paneId);
  }
}
