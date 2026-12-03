/**
 * 纯函数消息路由器：决定一条入站消息应该投给谁（或触发快捷退下）。
 *
 * 优先级（绝不瞎猜误注入）：
 *  P0: 来自某个 solo 专属 threadId → 直接锁定该小弟
 *  P1: Reply 某条消息 → 反查 messageToMember（若已退场则明确告知）
 *  P2: Discord Role @提及 → 支持一次 @ 多个在场群聊小弟
 *  P3: 纯文本前缀 @alias → 兼容 Role 降级或手敲
 *  P4: 主群无指定目标 → 恰有 1 个在场群聊小弟时直通；多人时提示请 Reply/@
 */
import type { InboundMessage, Member } from '../transports/types.ts';
import type { MemberRegistry } from './registry.ts';

export type RouteDecision =
  | { kind: 'deliver'; targets: Member[]; text: string }
  | { kind: 'send_key'; targets: Member[]; keySpec: string }
  | { kind: 'dismiss'; target: Member }
  | { kind: 'rename'; target: Member; newName: string }
  | { kind: 'dismissed_reply'; alias: string }
  | { kind: 'ambiguous'; groupMembers: Member[] }
  | { kind: 'no_members' }
  | { kind: 'ignore' };

const QUICK_DISMISS_RE = /^(\/leave|(?:退下|退出|退群|下去|离开)(?:吧|啦|了)?)$/i;
const SOLO_QUICK_DISMISS_RE =
  /^(\/(?:leave|end)|(?:退下|退出|退群|下去|离开|结束(?:单聊|对话|聊天)?|收工|散会)(?:吧|啦|了)?)$/i;
const QUICK_RENAME_RE = /^(?:\/rename|改名叫?|更名为?|叫)\s+(.+)$/i;
const QUICK_KEY_RE = /^[!！]([a-zA-Z0-9_^+\- ]{1,36})$/;

function matchQuickRename(text: string): string | null {
  const m = QUICK_RENAME_RE.exec(text.trim());
  const name = m?.[1]?.trim();
  return name ? name : null;
}

function matchQuickKey(text: string): string | null {
  const m = QUICK_KEY_RE.exec(text.trim());
  const spec = m?.[1]?.trim();
  return spec ? spec : null;
}

/** 剥离路由用的 Discord `<@&roleId>` 提及标签。 */
function stripRoleMentions(text: string, roleIds: string[]): string {
  let out = text;
  for (const rid of roleIds) {
    out = out.replace(new RegExp(`<@&${rid}>`, 'g'), '');
  }
  return out.trim();
}

export function routeInboundMessage(msg: InboundMessage, registry: MemberRegistry): RouteDecision {
  const rawText = msg.text.trim();
  const hasAttachments = msg.attachments.length > 0;

  // P0: 单聊专属子区/频道
  if (msg.threadId) {
    const solo = registry.findByThread(msg.threadId);
    if (!solo) return { kind: 'ignore' };
    if (!hasAttachments && SOLO_QUICK_DISMISS_RE.test(rawText)) {
      return { kind: 'dismiss', target: solo };
    }
    const rn = !hasAttachments ? matchQuickRename(rawText) : null;
    if (rn) return { kind: 'rename', target: solo, newName: rn };
    const keySpec = !hasAttachments ? matchQuickKey(rawText) : null;
    if (keySpec) return { kind: 'send_key', targets: [solo], keySpec };
    if (!rawText && !hasAttachments) return { kind: 'ignore' };
    return { kind: 'deliver', targets: [solo], text: rawText };
  }

  // P1: Reply 某条历史消息
  if (msg.replyToMessageId) {
    const hit = registry.lookupMessage(msg.replyToMessageId);
    if (hit.active) {
      const cleaned = stripRoleMentions(rawText, hit.active.roleId ? [hit.active.roleId] : []);
      if (!hasAttachments && QUICK_DISMISS_RE.test(cleaned)) {
        return { kind: 'dismiss', target: hit.active };
      }
      const rn = !hasAttachments ? matchQuickRename(cleaned) : null;
      if (rn) return { kind: 'rename', target: hit.active, newName: rn };
      const keySpec = !hasAttachments ? matchQuickKey(cleaned) : null;
      if (keySpec) return { kind: 'send_key', targets: [hit.active], keySpec };
      if (!cleaned && !hasAttachments) return { kind: 'ignore' };
      return { kind: 'deliver', targets: [hit.active], text: cleaned };
    }
    if (hit.dismissedAlias) {
      return { kind: 'dismissed_reply', alias: hit.dismissedAlias };
    }
  }

  // P2: @Role 提及（支持一次点名多个小弟）
  if (msg.mentionedRoleIds.length) {
    const matched: Member[] = [];
    const matchedRoleIds: string[] = [];
    for (const rid of msg.mentionedRoleIds) {
      const m = registry.findByRole(rid);
      if (m && !matched.some((x) => x.id === m.id)) {
        matched.push(m);
        matchedRoleIds.push(rid);
      }
    }
    if (matched.length) {
      const cleaned = stripRoleMentions(rawText, matchedRoleIds);
      if (matched.length === 1 && !hasAttachments && QUICK_DISMISS_RE.test(cleaned)) {
        return { kind: 'dismiss', target: matched[0]! };
      }
      const rn = matched.length === 1 && !hasAttachments ? matchQuickRename(cleaned) : null;
      if (rn) return { kind: 'rename', target: matched[0]!, newName: rn };
      const keySpec = !hasAttachments ? matchQuickKey(cleaned) : null;
      if (keySpec) return { kind: 'send_key', targets: matched, keySpec };
      if (!cleaned && !hasAttachments) return { kind: 'ignore' };
      return { kind: 'deliver', targets: matched, text: cleaned };
    }
  }

  // P3: 文本前缀 @alias（兼容无 Role 降级或手打）
  const atMatch = /^@([\p{L}\p{N}_-]+)(?:\s+([\s\S]*))?$/u.exec(rawText);
  if (atMatch) {
    const alias = atMatch[1] ?? '';
    const rest = (atMatch[2] ?? '').trim();
    const m = registry.findByTarget(alias);
    if (m) {
      if (!hasAttachments && QUICK_DISMISS_RE.test(rest)) {
        return { kind: 'dismiss', target: m };
      }
      const rn = !hasAttachments ? matchQuickRename(rest) : null;
      if (rn) return { kind: 'rename', target: m, newName: rn };
      const keySpec = !hasAttachments ? matchQuickKey(rest) : null;
      if (keySpec) return { kind: 'send_key', targets: [m], keySpec };
      if (!rest && !hasAttachments) return { kind: 'ignore' };
      return { kind: 'deliver', targets: [m], text: rest };
    }
  }

  // P4: 主群无指定目标
  if (!rawText && !hasAttachments) return { kind: 'ignore' };
  const groupMembers = registry.listByScope('group');
  if (groupMembers.length === 0) return { kind: 'no_members' };
  if (groupMembers.length === 1) {
    const only = groupMembers[0]!;
    if (!hasAttachments && QUICK_DISMISS_RE.test(rawText)) {
      return { kind: 'dismiss', target: only };
    }
    const rn = !hasAttachments ? matchQuickRename(rawText) : null;
    if (rn) return { kind: 'rename', target: only, newName: rn };
    const keySpec = !hasAttachments ? matchQuickKey(rawText) : null;
    if (keySpec) return { kind: 'send_key', targets: [only], keySpec };
    return { kind: 'deliver', targets: [only], text: rawText };
  }
  return { kind: 'ambiguous', groupMembers };
}
