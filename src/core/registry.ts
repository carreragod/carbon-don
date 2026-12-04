/**
 * 作战室花名册（MemberRegistry）：
 *  - 管理当前已入群/单聊的活跃小弟（按 memberId / paneId / roleId / threadId / alias 索引）
 *  - 维护 discordMessageId → memberId（Reply 路由）及已退场消息提示记录
 *  - 持久化至 ~/.config/carbon-don/state.json
 */
import { randomBytes } from 'node:crypto';
import { basename } from 'node:path';
import { normalizeNodeId, parsePaneRef } from '../cluster/protocol.ts';
import { readJson, writeJsonAtomic } from '../infra/state-fs.ts';
import { isMemberInGroup, type Member, type MemberScope } from '../transports/types.ts';

const MAX_MSG_INDEX = 2000;
const MAX_DISMISSED_MSG_INDEX = 500;

type PersistedState = {
  version: 1;
  members: Record<string, Member>;
  messageToMember: [string, string][];
  dismissedMsgToAlias: [string, string][];
  knownRoleIds: string[];
  knownSoloChannelIds?: string[];
};

const EMPTY_STATE: PersistedState = {
  version: 1,
  members: {},
  messageToMember: [],
  dismissedMsgToAlias: [],
  knownRoleIds: [],
  knownSoloChannelIds: [],
};

/**
 * 同群多小弟自动配色盘（专为 Discord 深色主题挑的高对比色，避开留给终端输入的绿与报错的红）。
 * 第一个入群的 agy/claude 优先用自家默认色；同家开多个小弟时自动分配不同边框色、@Role 色与圆点。
 */
export const MEMBER_COLOR_PALETTE: readonly { color: number; emoji: string }[] = [
  { color: 0x58a6ff, emoji: '🔵' }, // 电光蓝
  { color: 0xfb6f5f, emoji: '🟠' }, // 珊瑚橙
  { color: 0xbc8cff, emoji: '🟣' }, // 霓虹紫
  { color: 0x2dd4bf, emoji: '🩵' }, // 青碧青
  { color: 0xf472b6, emoji: '🩷' }, // 樱花粉
  { color: 0xfacc15, emoji: '🟡' }, // 琥珀黄
  { color: 0x818cf8, emoji: '🔷' }, // 靛蓝紫
  { color: 0x38bdf8, emoji: '💎' }, // 天空蓝
  { color: 0xfb7185, emoji: '🌸' }, // 玫瑰粉
  { color: 0xa3e635, emoji: '🍏' }, // 柠檬青
];

/** 清洗代号：允许中文、字母、数字、连字符、下划线，限长 32 字符。 */
export function sanitizeAlias(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .slice(0, 32);
  return cleaned || 'agent';
}

export class MemberRegistry {
  #file?: string;
  #members = new Map<string, Member>();
  #msgToMember = new Map<string, string>();
  #dismissedMsgToAlias = new Map<string, string>();
  #knownRoleIds = new Set<string>();
  #knownSoloChannelIds = new Set<string>();
  #persistTimer?: NodeJS.Timeout;
  #dirty = false;

  constructor(stateFile?: string) {
    this.#file = stateFile;
    if (stateFile) {
      const data = readJson<PersistedState>(stateFile, EMPTY_STATE);
      for (const m of Object.values(data.members ?? {})) {
        this.#members.set(m.id, m);
        if (m.roleId) this.#knownRoleIds.add(m.roleId);
        if (m.scope === 'solo' && m.soloRoomKind === 'channel' && m.threadId) {
          this.#knownSoloChannelIds.add(m.threadId);
        }
      }
      for (const [msgId, memberId] of data.messageToMember ?? []) {
        this.#msgToMember.set(msgId, memberId);
      }
      for (const [msgId, alias] of data.dismissedMsgToAlias ?? []) {
        this.#dismissedMsgToAlias.set(msgId, alias);
      }
      for (const roleId of data.knownRoleIds ?? []) {
        this.#knownRoleIds.add(roleId);
      }
      for (const chId of data.knownSoloChannelIds ?? []) {
        this.#knownSoloChannelIds.add(chId);
      }
    }
  }

  #persist(): void {
    if (this.#persistTimer) {
      clearTimeout(this.#persistTimer);
      this.#persistTimer = undefined;
    }
    this.#dirty = false;
    if (!this.#file) return;
    const payload: PersistedState = {
      version: 1,
      members: Object.fromEntries(this.#members),
      messageToMember: [...this.#msgToMember.entries()].slice(-MAX_MSG_INDEX),
      dismissedMsgToAlias: [...this.#dismissedMsgToAlias.entries()].slice(-MAX_DISMISSED_MSG_INDEX),
      knownRoleIds: [...this.#knownRoleIds],
      knownSoloChannelIds: [...this.#knownSoloChannelIds],
    };
    writeJsonAtomic(this.#file, payload);
  }

  #schedulePersist(delayMs = 500): void {
    if (!this.#file) return;
    this.#dirty = true;
    if (this.#persistTimer) return;
    this.#persistTimer = setTimeout(() => {
      this.#persistTimer = undefined;
      if (this.#dirty) this.#persist();
    }, delayMs);
    this.#persistTimer.unref?.();
  }

  /** 将待合并落盘的状态立即刷盘（进程优雅退出时调用）。 */
  flush(): void {
    if (this.#persistTimer) {
      clearTimeout(this.#persistTimer);
      this.#persistTimer = undefined;
    }
    if (this.#dirty) {
      this.#persist();
    }
  }

  newId(): string {
    return `m_${randomBytes(4).toString('hex')}`;
  }

  allocateAlias(preferred: string | undefined, providerId: string, cwd: string, excludeId?: string): string {
    const dirName = basename(cwd || '') || 'work';
    const base = sanitizeAlias(preferred?.trim() || `${providerId}-${dirName}`);
    const taken = new Set(
      [...this.#members.values()]
        .filter((m) => m.id !== excludeId)
        .map((m) => m.alias.toLowerCase()),
    );
    if (!taken.has(base.toLowerCase())) return base;
    for (let i = 2; i < 100; i++) {
      const candidate = `${base.slice(0, 28)}-${i}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
    return `${base.slice(0, 24)}-${randomBytes(2).toString('hex')}`;
  }

  /** 为新入群小弟分配互不冲突的卡片边框色、@Role 色与圆点图标；退场后色位自动归还。 */
  allocateAppearance(
    preferredColor: number,
    preferredEmoji: string,
  ): { roleColor: number; emoji: string } {
    const usedColors = new Set(this.list().map((m) => m.roleColor));
    if (!usedColors.has(preferredColor)) {
      return { roleColor: preferredColor, emoji: preferredEmoji };
    }
    for (const slot of MEMBER_COLOR_PALETTE) {
      if (!usedColors.has(slot.color)) {
        return { roleColor: slot.color, emoji: slot.emoji };
      }
    }
    const fallback = MEMBER_COLOR_PALETTE[this.list().length % MEMBER_COLOR_PALETTE.length]!;
    return { roleColor: fallback.color, emoji: fallback.emoji };
  }

  list(): Member[] {
    return [...this.#members.values()];
  }

  listByScope(scope: MemberScope): Member[] {
    if (scope === 'group') {
      return this.list().filter((m) => isMemberInGroup(m));
    }
    return this.list().filter((m) => m.scope === scope);
  }

  get(id: string): Member | undefined {
    return this.#members.get(id);
  }

  findByPane(paneId: string, nodeId?: string): Member | undefined {
    const parsed = parsePaneRef(paneId);
    const effectivePane = parsed.paneId;
    const explicitNode = nodeId !== undefined ? normalizeNodeId(nodeId) : parsed.nodeId;
    const list = this.list();
    if (explicitNode !== undefined) {
      return list.find((m) => normalizeNodeId(m.nodeId) === explicitNode && m.paneId === effectivePane);
    }
    if (nodeId !== undefined) {
      // 显式要求查本机（nodeId = '' / 'local'）
      return list.find((m) => !normalizeNodeId(m.nodeId) && m.paneId === effectivePane);
    }
    // 未指定节点时优先命中本机，兜底命中唯一/首个同 paneId 的成员
    return (
      list.find((m) => !normalizeNodeId(m.nodeId) && m.paneId === effectivePane) ??
      list.find((m) => m.paneId === effectivePane)
    );
  }

  listByNode(nodeId?: string): Member[] {
    const norm = normalizeNodeId(nodeId);
    return this.list().filter((m) => normalizeNodeId(m.nodeId) === norm);
  }

  findByRole(roleId: string): Member | undefined {
    return this.list().find((m) => m.roleId === roleId);
  }

  findByThread(threadId: string): Member | undefined {
    return this.list().find((m) => m.scope === 'solo' && m.threadId === threadId);
  }

  findByTarget(target: string, preferredNodeId?: string): Member | undefined {
    const cleaned = target.trim().replace(/^@/, '').replace(/^<@&(\d+)>$/, '$1');
    if (!cleaned) return undefined;
    const parsed = parsePaneRef(cleaned);
    if (parsed.nodeId) {
      return this.findByPane(parsed.paneId, parsed.nodeId);
    }
    if (preferredNodeId && cleaned.startsWith('%')) {
      const onNode = this.findByPane(cleaned, preferredNodeId);
      if (onNode) return onNode;
    }
    return (
      this.#members.get(cleaned) ??
      this.findByPane(cleaned) ??
      this.findByRole(cleaned) ??
      this.list().find((m) => m.alias.toLowerCase() === cleaned.toLowerCase())
    );
  }

  upsert(member: Member): Member {
    this.#members.set(member.id, member);
    if (member.roleId) this.#knownRoleIds.add(member.roleId);
    if (member.scope === 'solo' && member.soloRoomKind === 'channel' && member.threadId) {
      this.#knownSoloChannelIds.add(member.threadId);
    }
    this.#persist();
    return member;
  }

  patch(id: string, partial: Partial<Member>): Member | undefined {
    const cur = this.#members.get(id);
    if (!cur) return undefined;
    const next: Member = { ...cur, ...partial };
    this.#members.set(id, next);
    if (next.roleId) this.#knownRoleIds.add(next.roleId);
    if (next.scope === 'solo' && next.soloRoomKind === 'channel' && next.threadId) {
      this.#knownSoloChannelIds.add(next.threadId);
    }
    const keys = Object.keys(partial);
    if (keys.length === 1 && keys[0] === 'lastActiveAt' && partial.lastActiveAt !== undefined) {
      this.#schedulePersist();
    } else {
      this.#persist();
    }
    return next;
  }

  remove(id: string): Member | undefined {
    const cur = this.#members.get(id);
    if (!cur) return undefined;
    this.#members.delete(id);
    // 注意：先保留 cur.roleId 在 #knownRoleIds 中，直到平台侧真正确认删除成功后再调 markRoleDeleted；
    // 这样即使退场时网络抖动或进程崩掉，下次巡检/重启也能把残留 Role 彻底清干净。
    for (const [msgId, mid] of [...this.#msgToMember.entries()]) {
      if (mid === id) {
        this.#msgToMember.delete(msgId);
        this.#dismissedMsgToAlias.set(msgId, cur.alias);
      }
    }
    this.#trimMaps();
    this.#persist();
    return cur;
  }

  markRoleDeleted(roleId: string | undefined): void {
    if (!roleId) return;
    if (this.#knownRoleIds.delete(roleId)) this.#persist();
  }

  markSoloChannelDeleted(channelId: string | undefined): void {
    if (!channelId) return;
    if (this.#knownSoloChannelIds.delete(channelId)) this.#persist();
  }

  recordMessages(memberId: string, messageIds: string[]): void {
    if (!messageIds.length) return;
    for (const mid of messageIds) {
      this.#msgToMember.set(mid, memberId);
    }
    this.#trimMaps();
    this.#persist();
  }

  lookupMessage(messageId: string): { active?: Member; dismissedAlias?: string } {
    const memberId = this.#msgToMember.get(messageId);
    if (memberId) {
      const m = this.#members.get(memberId);
      if (m) return { active: m };
    }
    const alias = this.#dismissedMsgToAlias.get(messageId);
    if (alias) return { dismissedAlias: alias };
    return {};
  }

  activeRoleIds(): Set<string> {
    const out = new Set<string>();
    for (const m of this.#members.values()) {
      if (m.roleId) out.add(m.roleId);
    }
    return out;
  }

  knownRoleIds(): Set<string> {
    return new Set(this.#knownRoleIds);
  }

  clearKnownOrphans(deletedIds: Iterable<string>): void {
    let dirty = false;
    for (const id of deletedIds) {
      if (this.#knownRoleIds.delete(id)) dirty = true;
    }
    if (dirty) this.#persist();
  }

  activeSoloChannelIds(): Set<string> {
    const out = new Set<string>();
    for (const m of this.#members.values()) {
      if (m.scope === 'solo' && m.soloRoomKind === 'channel' && m.threadId) {
        out.add(m.threadId);
      }
    }
    return out;
  }

  knownSoloChannelIds(): Set<string> {
    return new Set(this.#knownSoloChannelIds);
  }

  clearKnownOrphanSoloChannels(deletedIds: Iterable<string>): void {
    let dirty = false;
    for (const id of deletedIds) {
      if (this.#knownSoloChannelIds.delete(id)) dirty = true;
    }
    if (dirty) this.#persist();
  }

  #trimMaps(): void {
    while (this.#msgToMember.size > MAX_MSG_INDEX) {
      const first = this.#msgToMember.keys().next().value;
      if (first === undefined) break;
      this.#msgToMember.delete(first);
    }
    while (this.#dismissedMsgToAlias.size > MAX_DISMISSED_MSG_INDEX) {
      const first = this.#dismissedMsgToAlias.keys().next().value;
      if (first === undefined) break;
      this.#dismissedMsgToAlias.delete(first);
    }
  }
}
