/**
 * 单张实时进展卡片状态机（无平台 SDK 依赖）：
 *  - 记录每轮对话的「思考中 / 思考摘要 / 工具调用（执行中→完成/报错）/ 返回结果摘要 / 过渡发言」；
 *  - 即使当前处于默认 reply 模式，也在内存静默缓冲本轮轨迹，确保老大中途点 👀 时能立刻看到前面已经走过的步骤；
 *  - 开启跟踪（verbose 模式或点 👀）后只发 1 张卡片并原地 editAs 滚动刷新，取消 👀 立即停更，本轮结束定格卡片。
 */
import type { ChatEntry } from '../providers/types.ts';
import type {
  Member,
  OutboundMessage,
  OutboundReplyRef,
  QueuedMessagePreview,
} from '../transports/types.ts';

export type LivePhase = 'thinking' | 'running_tool' | 'paused' | 'done' | 'error';

export type LiveStepItem =
  | { kind: 'thinking'; text: string }
  | { kind: 'say'; text: string }
  | { kind: 'tool'; label: string; status: 'running' | 'ok' | 'error'; result?: string };

export type LiveTurnState = {
  memberId: string;
  cardMessageId?: string;
  phase: LivePhase;
  items: LiveStepItem[];
  totalSteps: number;
  startedAt: number;
  lastActivityAt: number;
  active: boolean;
  /** reply 模式的精简「已收到，处理中…」状态卡（回复落地自动删除，点 👀 原地展开为完整步骤） */
  compact?: boolean;
  /** 精简状态卡心跳动效计数（驱动 ●○○ / ○●○ / ○○● 与省略号滚动） */
  pulseTick?: number;
  /** 区分是 verbose 常驻开启还是点 👀 临时追看，决定底部提示文案 */
  viaReaction: boolean;
  /** 触发本轮进展的老大原始消息引用 */
  prompt?: OutboundReplyRef;
  /** 用户刚发送 Esc / Ctrl+C 中断后标记，放行随后的切模型/思考强度操作 */
  interrupted?: boolean;
  /** Hub 托管待发队列预览（直接嵌入实况卡片底部展示，零额外斜杠命令） */
  queuedItems?: QueuedMessagePreview[];
  /** 中断或报错后待发队列是否处于暂停状态 */
  queuePaused?: boolean;
  /** 本轮为协作群小弟处理的 DM 轮次，实况卡片强制发往私人主群绝不外泄 */
  privateMainOnly?: boolean;
  /** 最近一次原地 editAs 时间戳（0 表示尚未编辑过，首次进展更新立即生效） */
  lastEditAt?: number;
  dirty: boolean;
};

const MAX_VISIBLE_ITEMS = 12;
const MAX_BODY_CHARS = 3400;
const COMPACT_PULSE_FRAMES = ['●○○', '○●○', '○○●'] as const;
const COMPACT_DOTS = ['.', '..', '...'] as const;

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function escapeInlineCode(text: string): string {
  return text.replace(/`/g, "'");
}

function formatElapsed(startedAt: number, now = Date.now()): string {
  const sec = Math.max(0, Math.round((now - startedAt) / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m${s}s`;
}

export function renderLiveCard(
  state: LiveTurnState,
  memberColor = 0x58a6ff,
  now = Date.now(),
): OutboundMessage {
  const elapsed = formatElapsed(state.startedAt, now);

  const queued = state.queuedItems ?? [];
  let queueBlock = '';
  if (queued.length) {
    const qHeader = state.queuePaused
      ? `⏸️ 待发队列已暂停（${queued.length} 条，点下方按钮直接发送或点「📋 队列」管理）：`
      : `⏳ 待发队列（${queued.length} 条，本轮结束后自动发送）：`;
    const qLines = [qHeader];
    const shown = queued.slice(0, 5);
    for (let i = 0; i < shown.length; i++) {
      qLines.push(`${i + 1}. ${clip(shown[i]!.text, 68)}`);
    }
    if (queued.length > shown.length) {
      qLines.push(`-# …还有 ${queued.length - shown.length} 条未展开`);
    }
    if (!state.queuePaused) {
      qLines.push('-# 点下方「📨 输进终端」按回车输入，或「⚡ 立即发」直接插队（开头加 `!!` 也可直接插队）');
    }
    queueBlock = `\n\n──────────────────\n${qLines.join('\n')}`;
  }

  const isRunningPhase = state.phase === 'thinking' || state.phase === 'running_tool';
  const queuedCount = queued.length;

  // reply 模式精简动效状态框：只反馈「已收到 + 推进状态 + 耗时」，不刷工具细节，答复落地前自动删除
  if (state.compact && isRunningPhase) {
    const tick = Math.max(0, state.pulseTick ?? 0);
    const frame = COMPACT_PULSE_FRAMES[tick % COMPACT_PULSE_FRAMES.length]!;
    const dots = COMPACT_DOTS[tick % COMPACT_DOTS.length]!;
    let title: string;
    let statusLine: string;
    if (state.phase === 'running_tool') {
      title = `⚙️ 执行工具中${dots}`;
      statusLine = `\`${frame}\` 正在调用工具 · 已推进 ${state.totalSteps} 步`;
    } else if (state.totalSteps > 0) {
      title = `🧠 思考处理中${dots}`;
      statusLine = `\`${frame}\` 正在思考处理 · 已推进 ${state.totalSteps} 步`;
    } else {
      title = `✨ 已收到，思考中${dots}`;
      statusLine = `\`${frame}\` 已收到指令，正在思考中…`;
    }
    const body = queueBlock ? `${statusLine}${queueBlock}` : statusLine;
    return {
      style: 'tool',
      title,
      accentColor: memberColor,
      text: body,
      footer: `仅答复模式 · ${elapsed} · 点「👀 看过程」`,
      replyTo: state.prompt,
      quickActions: 'live_controls',
      queuedCount,
      watchToggle: 'expand',
    };
  }

  const visible = state.items.slice(-MAX_VISIBLE_ITEMS);
  const hiddenCount = Math.max(0, state.totalSteps - visible.length);

  const lines: string[] = [];
  if (hiddenCount > 0) {
    lines.push(`-# …前面已折叠 ${hiddenCount} 步`);
  }

  for (const item of visible) {
    if (item.kind === 'thinking') {
      lines.push(`💭 *${item.text}*`);
    } else if (item.kind === 'say') {
      lines.push(`💬 ${item.text}`);
    } else {
      const icon = item.status === 'running' ? '⏳' : item.status === 'error' ? '❌' : '✅';
      lines.push(`${icon} \`${escapeInlineCode(item.label)}\``);
      if (item.result) {
        lines.push(`-# ↳ ${item.result}`);
      }
    }
  }

  if (!lines.length) {
    if (state.phase === 'thinking') {
      lines.push('🧠 已收到指令，正在思考中…');
    } else if (state.phase === 'running_tool') {
      lines.push('⚙️ 正在执行工具…');
    } else if (state.phase === 'paused') {
      lines.push('⏸️ 已停止实时跟踪。');
    } else if (state.phase === 'error') {
      lines.push('❌ 本轮执行出错。');
    } else {
      lines.push('✅ 本轮执行完成。');
    }
  }

  let body = lines.join('\n');
  const maxStepsChars = Math.max(800, MAX_BODY_CHARS - queueBlock.length);
  if (body.length > maxStepsChars) {
    body = `-# …内容较长，仅保留最新步骤\n${body.slice(-(maxStepsChars - 25))}`;
  }
  if (queueBlock) {
    body = `${body}${queueBlock}`;
  }

  const toggleHint = state.viaReaction ? '点「🙈 收起」恢复精简' : '/mode 可切为仅答复';

  let title: string;
  let accentColor: number;
  let footer: string;

  switch (state.phase) {
    case 'thinking':
      title = '📡 实时进展 · 思考中…';
      accentColor = memberColor;
      footer = `🧠 思考中 · 已用 ${elapsed} · ${toggleHint}`;
      break;
    case 'running_tool':
      title = '📡 实时进展 · 执行工具中…';
      accentColor = memberColor;
      footer = `⚙️ 工具执行中 · 已用 ${elapsed} · ${toggleHint}`;
      break;
    case 'paused':
      title = '📡 实时进展 · 已暂停跟踪';
      accentColor = 0x6e7681;
      footer = '⏸️ 已取消跟踪 · 点回 👀 可恢复，本轮结束仍会推送最终答复';
      break;
    case 'error':
      title = '📡 执行过程 · 出错';
      accentColor = 0xf85149;
      footer = `❌ 执行异常 · 共 ${state.totalSteps} 步 · 用时 ${elapsed}`;
      break;
    case 'done':
    default:
      title = '📡 执行过程 · 已完成';
      accentColor = memberColor;
      footer = `✅ 已完成 · 共 ${state.totalSteps} 步 · 用时 ${elapsed}`;
      break;
  }

  return {
    style: 'tool',
    title,
    accentColor,
    text: body,
    footer,
    replyTo: state.prompt,
    quickActions: isRunningPhase ? 'live_controls' : queuedCount > 0 ? 'queue_only' : 'clear',
    queuedCount,
    ...(isRunningPhase && state.viaReaction ? { watchToggle: 'collapse' as const } : {}),
  };
}

const RUNNING_STALE_MS = 120_000;

export type LiveProgressIo = {
  postAs(member: Member, msg: OutboundMessage): Promise<string[]>;
  editAs?(member: Member, messageId: string, msg: OutboundMessage): Promise<boolean>;
  deleteAs?(member: Member, messageId: string): Promise<boolean>;
  recordMessages(memberId: string, ids: string[]): void;
};

export class LiveProgressTracker {
  #turns = new Map<string, LiveTurnState>();
  #flushChain = new Map<string, Promise<void>>();
  #activeDrain = new Set<string>();
  #throttleTimers = new Map<string, NodeJS.Timeout>();
  #heartbeatTimers = new Map<string, NodeJS.Timeout>();
  #editThrottleMs: number;
  #heartbeatMs: number;

  constructor(opts: { editThrottleMs?: number; heartbeatMs?: number } = {}) {
    this.#editThrottleMs = opts.editThrottleMs ?? 1200;
    this.#heartbeatMs = opts.heartbeatMs ?? 4000;
  }

  get(memberId: string): LiveTurnState | undefined {
    return this.#turns.get(memberId);
  }

  hasActiveCard(memberId: string): boolean {
    return Boolean(this.#turns.get(memberId)?.cardMessageId);
  }

  findMemberIdByCardMessageId(messageId: string): string | undefined {
    for (const [memberId, state] of this.#turns.entries()) {
      if (state.cardMessageId === messageId) return memberId;
    }
    return undefined;
  }

  collapseToCompact(memberId: string): LiveTurnState | undefined {
    this.#clearHeartbeatTimer(memberId);
    const state = this.#turns.get(memberId);
    if (!state || (state.phase !== 'thinking' && state.phase !== 'running_tool')) {
      return undefined;
    }
    state.compact = true;
    state.active = true;
    state.viaReaction = false;
    state.dirty = true;
    return state;
  }

  isRunning(memberId: string, now = Date.now()): boolean {
    const state = this.#turns.get(memberId);
    if (!state || state.interrupted) return false;
    if (state.phase !== 'thinking' && state.phase !== 'running_tool') return false;
    return now - state.lastActivityAt < RUNNING_STALE_MS;
  }

  markInterrupted(memberId: string): void {
    const state = this.#turns.get(memberId);
    if (state) {
      state.interrupted = true;
    }
  }

  beginTurn(
    memberId: string,
    opts: {
      active: boolean;
      compact?: boolean;
      viaReaction?: boolean;
      prompt?: OutboundReplyRef;
      queuedItems?: QueuedMessagePreview[];
      queuePaused?: boolean;
      privateMainOnly?: boolean;
    },
  ): LiveTurnState {
    this.#clearHeartbeatTimer(memberId);
    const now = Date.now();
    const state: LiveTurnState = {
      memberId,
      phase: 'thinking',
      items: [],
      totalSteps: 0,
      startedAt: now,
      lastActivityAt: now,
      active: opts.active,
      compact: opts.compact ?? false,
      pulseTick: 0,
      viaReaction: opts.viaReaction ?? false,
      prompt: opts.prompt,
      queuedItems: opts.queuedItems?.length ? [...opts.queuedItems] : undefined,
      queuePaused: opts.queuePaused,
      privateMainOnly: opts.privateMainOnly,
      lastEditAt: 0,
      dirty: opts.active,
    };
    this.#turns.set(memberId, state);
    return state;
  }

  setQueuedItems(
    memberId: string,
    items: QueuedMessagePreview[],
    opts: { paused?: boolean } = {},
  ): LiveTurnState | undefined {
    const state = this.#turns.get(memberId);
    if (!state) return undefined;
    state.queuedItems = items.length ? [...items] : undefined;
    state.queuePaused = opts.paused ?? false;
    if (state.active || state.cardMessageId) {
      state.dirty = true;
    }
    return state;
  }

  ensureTurn(
    memberId: string,
    opts: { active: boolean; compact?: boolean; viaReaction?: boolean; prompt?: OutboundReplyRef },
  ): LiveTurnState {
    const existing = this.#turns.get(memberId);
    if (existing) {
      if (opts.prompt && !existing.prompt) {
        existing.prompt = opts.prompt;
        if (existing.active) existing.dirty = true;
      }
      return existing;
    }
    return this.beginTurn(memberId, opts);
  }

  setPrompt(memberId: string, prompt: OutboundReplyRef): void {
    const state = this.#turns.get(memberId);
    if (!state) return;
    state.prompt = prompt;
    if (state.active) state.dirty = true;
  }

  setWatching(memberId: string, watching: boolean): LiveTurnState | undefined {
    this.#clearHeartbeatTimer(memberId);
    if (watching) {
      const state = this.ensureTurn(memberId, { active: true, compact: false, viaReaction: true });
      state.active = true;
      state.compact = false;
      state.viaReaction = true;
      if (state.phase === 'paused') {
        const hasRunning = state.items.some((i) => i.kind === 'tool' && i.status === 'running');
        state.phase = hasRunning ? 'running_tool' : 'thinking';
      }
      state.dirty = true;
      return state;
    }

    const state = this.#turns.get(memberId);
    if (!state) return undefined;
    state.active = false;
    if (state.cardMessageId) {
      state.phase = 'paused';
      state.dirty = true;
    }
    return state;
  }

  markThinking(
    memberId: string,
    defaultActive: boolean,
    prompt?: OutboundReplyRef,
    defaultCompact = false,
  ): LiveTurnState {
    const state = this.ensureTurn(memberId, {
      active: defaultActive,
      compact: defaultCompact,
      prompt,
    });
    state.lastActivityAt = Date.now();
    state.interrupted = false;
    if (state.phase !== 'paused') {
      state.phase = 'thinking';
      if (state.active) state.dirty = true;
    }
    return state;
  }

  recordEntries(
    memberId: string,
    entries: ChatEntry[],
    defaultActive: boolean,
    prompt?: OutboundReplyRef,
    defaultCompact = false,
  ): LiveTurnState | undefined {
    let touched = false;
    let state = this.#turns.get(memberId);

    for (const entry of entries) {
      if (entry.role === 'thinking') {
        state ??= this.beginTurn(memberId, {
          active: defaultActive,
          compact: defaultCompact,
          prompt,
        });
        const text = clip(entry.text, 140);
        if (!text) continue;
        const prev = state.items[state.items.length - 1];
        if (prev?.kind === 'thinking' && prev.text === text) continue;
        state.items.push({ kind: 'thinking', text });
        state.totalSteps++;
        if (state.phase !== 'paused') state.phase = 'thinking';
        touched = true;
      } else if (entry.role === 'assistant' && entry.isFinal === false) {
        state ??= this.beginTurn(memberId, {
          active: defaultActive,
          compact: defaultCompact,
          prompt,
        });
        const text = clip(entry.text, 180);
        if (!text) continue;
        state.items.push({ kind: 'say', text });
        state.totalSteps++;
        touched = true;
      } else if (entry.role === 'tool') {
        state ??= this.beginTurn(memberId, {
          active: defaultActive,
          compact: defaultCompact,
          prompt,
        });
        const label = clip(entry.toolLabel || entry.text, 100);
        if (!label) continue;
        state.items.push({ kind: 'tool', label, status: 'running' });
        state.totalSteps++;
        if (state.phase !== 'paused') state.phase = 'running_tool';
        touched = true;
      } else if (entry.role === 'tool_result') {
        if (!state) continue;
        const pendingTool = state.items.find(
          (i): i is Extract<LiveStepItem, { kind: 'tool' }> =>
            i.kind === 'tool' && i.status === 'running',
        );
        if (pendingTool) {
          pendingTool.status = entry.isError ? 'error' : 'ok';
          pendingTool.result = clip(entry.text, 100);
        }
        const stillRunning = state.items.some((i) => i.kind === 'tool' && i.status === 'running');
        if (!stillRunning && state.phase !== 'paused') {
          state.phase = 'thinking';
        }
        touched = true;
      }
    }

    if (state && touched) {
      state.lastActivityAt = Date.now();
      state.interrupted = false;
      if (prompt && !state.prompt) state.prompt = prompt;
      if (state.items.length > MAX_VISIBLE_ITEMS * 2) {
        state.items = state.items.slice(-MAX_VISIBLE_ITEMS);
      }
      if (state.active) state.dirty = true;
    }
    return state;
  }

  #clearThrottleTimer(memberId: string): void {
    const timer = this.#throttleTimers.get(memberId);
    if (timer) {
      clearTimeout(timer);
      this.#throttleTimers.delete(memberId);
    }
  }

  #clearHeartbeatTimer(memberId: string): void {
    const timer = this.#heartbeatTimers.get(memberId);
    if (timer) {
      clearTimeout(timer);
      this.#heartbeatTimers.delete(memberId);
    }
  }

  #scheduleHeartbeat(state: LiveTurnState, member: Member, io: LiveProgressIo): void {
    this.#clearHeartbeatTimer(member.id);
    if (
      this.#heartbeatMs <= 0 ||
      !state.compact ||
      !state.active ||
      state.interrupted ||
      !state.cardMessageId ||
      (state.phase !== 'thinking' && state.phase !== 'running_tool')
    ) {
      return;
    }
    const timer = setTimeout(() => {
      this.#heartbeatTimers.delete(member.id);
      if (this.#turns.get(member.id) !== state) return;
      if (
        !state.compact ||
        !state.active ||
        state.interrupted ||
        !state.cardMessageId ||
        (state.phase !== 'thinking' && state.phase !== 'running_tool') ||
        Date.now() - state.lastActivityAt >= RUNNING_STALE_MS
      ) {
        return;
      }
      state.pulseTick = (state.pulseTick ?? 0) + 1;
      state.dirty = true;
      void this.flush(member, io);
    }, this.#heartbeatMs);
    timer.unref?.();
    this.#heartbeatTimers.set(member.id, timer);
  }

  /** 将当前实况卡片同步到 IM 平台（按成员串行队列防竞态与重发，非终态连续编辑按间隔节流合并）。 */
  async flush(
    member: Member,
    io: LiveProgressIo,
    opts?: { force?: boolean },
  ): Promise<void> {
    const state = this.#turns.get(member.id);
    if (!state) return;
    await this.#flushState(state, member, io, Boolean(opts?.force));
  }

  async #flushState(
    state: LiveTurnState,
    member: Member,
    io: LiveProgressIo,
    force: boolean,
  ): Promise<void> {
    if (force) {
      this.#clearThrottleTimer(member.id);
    }
    if (!force && this.#activeDrain.has(member.id)) {
      await this.#flushChain.get(member.id);
      return;
    }
    if (!force && !state.dirty) return;

    const prev = this.#flushChain.get(member.id) ?? Promise.resolve();
    this.#activeDrain.add(member.id);
    const next = prev
      .catch(() => {})
      .then(() => this.#drainState(state, member, io, force))
      .finally(() => {
        if (this.#flushChain.get(member.id) === next) {
          this.#flushChain.delete(member.id);
          this.#activeDrain.delete(member.id);
        }
      });
    this.#flushChain.set(member.id, next);
    await next;
  }

  async #drainState(
    state: LiveTurnState,
    member: Member,
    io: LiveProgressIo,
    force: boolean,
  ): Promise<void> {
    while (state.dirty) {
      if (!state.active && !state.cardMessageId) {
        state.dirty = false;
        break;
      }

      const isImmediate =
        force ||
        !state.cardMessageId ||
        state.phase === 'done' ||
        state.phase === 'error' ||
        state.phase === 'paused';

      if (!isImmediate && state.cardMessageId && this.#editThrottleMs > 0 && state.lastEditAt) {
        const waitMs = state.lastEditAt + this.#editThrottleMs - Date.now();
        if (waitMs > 0) {
          if (!this.#throttleTimers.has(member.id)) {
            const timer = setTimeout(() => {
              this.#throttleTimers.delete(member.id);
              void this.flush(member, io);
            }, waitMs);
            timer.unref?.();
            this.#throttleTimers.set(member.id, timer);
          }
          break;
        }
      }

      this.#clearThrottleTimer(member.id);
      state.dirty = false;
      const msg = renderLiveCard(state, member.roleColor || 0x58a6ff);
      if (state.cardMessageId && io.editAs) {
        const ok = await io.editAs(member, state.cardMessageId, msg);
        state.lastEditAt = force ? 0 : Date.now();
        if (ok) {
          this.#scheduleHeartbeat(state, member, io);
          continue;
        }
      } else if (!state.cardMessageId) {
        const ids = await io.postAs(member, msg);
        if (ids[0]) {
          state.cardMessageId = ids[0];
          state.lastEditAt = 0;
          io.recordMessages(member.id, ids);
          this.#scheduleHeartbeat(state, member, io);
        }
      }
    }
  }

  /** 结束本轮：等待在途刷新落地，若为 reply 模式临时精简卡则自动删除，否则原地定格为「已完成/出错」，再清理本轮状态。 */
  async finishTurn(
    member: Member,
    outcome: 'done' | 'error',
    io: LiveProgressIo,
  ): Promise<void> {
    const state = this.#turns.get(member.id);
    if (!state) return;

    this.#clearThrottleTimer(member.id);
    this.#clearHeartbeatTimer(member.id);
    for (const item of state.items) {
      if (item.kind === 'tool' && item.status === 'running') {
        item.status = outcome === 'error' ? 'error' : 'ok';
      }
    }
    state.phase = outcome;
    state.dirty = true;

    const inflight = this.#flushChain.get(member.id);
    if (inflight) {
      await inflight.catch(() => {});
    }
    this.#clearHeartbeatTimer(member.id);

    if (state.cardMessageId) {
      const shouldAutoDelete =
        Boolean(state.compact) && !state.viaReaction && (state.queuedItems?.length ?? 0) === 0;
      if (shouldAutoDelete && io.deleteAs) {
        await io.deleteAs(member, state.cardMessageId).catch(() => {});
      } else if (state.dirty) {
        await this.#flushState(state, member, io, true);
      }
    }
    if (this.#turns.get(member.id) === state) {
      this.#turns.delete(member.id);
    }
  }

  /**
   * 群聊 ↔ 单聊原地切换房间时，安全迁移进行中的实况卡片：
   *  - 清理旧节流/心跳定时器并等待在途编辑落地，避免旧房间句柄竞态；
   *  - 若为 reply 模式临时精简卡则直接删除旧卡；否则若旧房间仍保留，将旧卡片定格并去掉快捷按钮；
   *  - 重置卡片消息句柄，并在新房间立即续播当前进展与待发队列。
   */
  async migrateRoom(
    oldMember: Member,
    newMember: Member,
    io: LiveProgressIo,
    opts?: {
      freezeOldCard?: boolean;
      oldCardNote?: string;
      clearDeadChannelLink?: string;
    },
  ): Promise<void> {
    this.#clearThrottleTimer(oldMember.id);
    this.#clearHeartbeatTimer(oldMember.id);
    const inflight = this.#flushChain.get(oldMember.id);
    if (inflight) {
      await inflight.catch(() => {});
    }
    this.#clearHeartbeatTimer(oldMember.id);

    const state = this.#turns.get(oldMember.id);
    if (!state) return;

    if (state.cardMessageId) {
      if (state.compact && !state.viaReaction && io.deleteAs) {
        await io.deleteAs(oldMember, state.cardMessageId).catch(() => {});
      } else if (opts?.freezeOldCard && io.editAs) {
        const frozen = renderLiveCard(state, oldMember.roleColor || 0x58a6ff);
        frozen.quickActions = 'clear';
        if (opts.oldCardNote) {
          frozen.footer = opts.oldCardNote;
        }
        await io.editAs(oldMember, state.cardMessageId, frozen).catch(() => {});
      }
    }

    if (opts?.clearDeadChannelLink && state.prompt?.channelId === opts.clearDeadChannelLink) {
      state.prompt = { text: state.prompt.text, source: state.prompt.source };
    }

    state.cardMessageId = undefined;
    state.lastEditAt = 0;

    if (state.active || (state.queuedItems?.length ?? 0) > 0) {
      state.dirty = true;
      await this.#flushState(state, newMember, io, true);
    }
  }

  clear(memberId: string): void {
    this.#clearThrottleTimer(memberId);
    this.#clearHeartbeatTimer(memberId);
    this.#turns.delete(memberId);
  }

  stop(): void {
    for (const timer of this.#throttleTimers.values()) {
      clearTimeout(timer);
    }
    this.#throttleTimers.clear();
    for (const timer of this.#heartbeatTimers.values()) {
      clearTimeout(timer);
    }
    this.#heartbeatTimers.clear();
  }
}
