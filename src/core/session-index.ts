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

  record(input: {
    paneId?: string;
    providerId: string;
    sessionId?: string;
    transcriptPath?: string;
    cwd?: string;
  }): void {
    if (!input.paneId) return;
    const prev = this.#byPane.get(input.paneId);
    this.#byPane.set(input.paneId, {
      paneId: input.paneId,
      providerId: input.providerId,
      sessionId: input.sessionId ?? prev?.sessionId,
      transcriptPath: input.transcriptPath ?? prev?.transcriptPath,
      cwd: input.cwd ?? prev?.cwd,
      updatedAt: new Date().toISOString(),
    });
  }

  get(paneId: string): IndexedSession | undefined {
    return this.#byPane.get(paneId);
  }

  forget(paneId: string): void {
    this.#byPane.delete(paneId);
  }
}
