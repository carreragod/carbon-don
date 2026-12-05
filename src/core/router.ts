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
import { extractMentions, resolveDiscordMentionTokens } from './mentions.ts';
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
const ESCAPED_SLASH_CMD_RE = /^\/\/([a-zA-Z][a-zA-Z0-9_:-]{0,48})(?:\s+([\s\S]*))?$/;

/** 将聊天里用于绕开 Discord 斜杠劫持的 `//compact ...` 还原为 `/compact ...`（不影响 `// 注释` 或 URL）。 */
function unescapeSlashCommand(text: string): string {
  const m = ESCAPED_SLASH_CMD_RE.exec(text.trim());
  if (!m) return text;
  const cmd = m[1]!;
  const rest = m[2]?.trim();
  return rest ? `/${cmd} ${rest}` : `/${cmd}`;
}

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

/** 剥离路由用的 Discord `<@&roleId>` 提及标签，并将非目标的 `<@&id>`/`<@id>` 翻译为可读 `@名称`。 */
function cleanMessageText(
  text: string,
  stripRoleIds: string[],
  mentionNames?: { roles: Record<string, string>; users: Record<string, string> },
): string {
  return resolveDiscordMentionTokens(text, {
    stripRoleIds,
    roleNames: mentionNames?.roles,
    userNames: mentionNames?.users,
  });
}

function decideForTargets(
  targets: Member[],
  cleaned: string,
  hasAttachments: boolean,
  allowCommands: boolean,
): RouteDecision {
  if (allowCommands) {
    if (targets.length === 1 && !hasAttachments && QUICK_DISMISS_RE.test(cleaned)) {
      return { kind: 'dismiss', target: targets[0]! };
    }
    const rn = targets.length === 1 && !hasAttachments ? matchQuickRename(cleaned) : null;
    if (rn) return { kind: 'rename', target: targets[0]!, newName: rn };
    const keySpec = !hasAttachments ? matchQuickKey(cleaned) : null;
    if (keySpec) return { kind: 'send_key', targets, keySpec };
  }
  if (!cleaned && !hasAttachments) return { kind: 'ignore' };
  const finalText = allowCommands ? unescapeSlashCommand(cleaned) : cleaned;
  return { kind: 'deliver', targets, text: finalText };
}

export function routeInboundMessage(
  msg: InboundMessage,
  registry: MemberRegistry,
  opts?: { allowCommands?: boolean },
): RouteDecision {
  const rawText = msg.text.trim();
  const hasAttachments = msg.attachments.length > 0;
  const allowCommands = opts?.allowCommands ?? !msg.senderPeer;

  // 共享协作频道（#agent-collab）：严格只匹配当前协作频道的 scope === 'collab'，绝不走 P4 无目标直通或刷屏提示
  if (msg.isCollab) {
    const inThisCollabChannel = (m: Member): boolean =>
      m.scope === 'collab' &&
      (!m.collabChannelId || !msg.channelId || m.collabChannelId === msg.channelId);

    // P1: Reply 我方协作群小弟发出的消息
    if (msg.replyToMessageId) {
      const hit = registry.lookupMessage(msg.replyToMessageId);
      if (hit.active && inThisCollabChannel(hit.active)) {
        const cleaned = cleanMessageText(
          rawText,
          hit.active.roleId ? [hit.active.roleId] : [],
          msg.mentionNames,
        );
        return decideForTargets([hit.active], cleaned, hasAttachments, allowCommands);
      }
      if (hit.dismissedAlias && allowCommands) {
        return { kind: 'dismissed_reply', alias: hit.dismissedAlias };
      }
    }

    // P2: @Role 提及（仅命中当前频道 scope === 'collab' 的我方小弟，混合提及时自动剥离非协作小弟）
    if (msg.mentionedRoleIds.length) {
      const matched: Member[] = [];
      const matchedRoleIds: string[] = [];
      for (const rid of msg.mentionedRoleIds) {
        const m = registry.findByRole(rid);
        if (m && inThisCollabChannel(m) && !matched.some((x) => x.id === m.id)) {
          matched.push(m);
          matchedRoleIds.push(rid);
        }
      }
      if (matched.length) {
        const cleaned = cleanMessageText(rawText, matchedRoleIds, msg.mentionNames);
        return decideForTargets(matched, cleaned, hasAttachments, allowCommands);
      }
    }

    // P3: 文本 @alias（支持行首前缀 `@alias ...` 或句中显式 `@alias`，仅命中当前频道 scope === 'collab'）
    const translated = cleanMessageText(rawText, [], msg.mentionNames);
    const atMatch = /^@([\p{L}\p{N}_-]+)(?:\s+([\s\S]*))?$/u.exec(translated);
    if (atMatch) {
      const alias = atMatch[1] ?? '';
      const rest = (atMatch[2] ?? '').trim();
      const m = registry.findByTarget(alias);
      if (m && inThisCollabChannel(m)) {
        return decideForTargets([m], rest, hasAttachments, allowCommands);
      }
    }

    const mentionedNames = extractMentions(translated);
    if (mentionedNames.length) {
      const matched: Member[] = [];
      for (const name of mentionedNames) {
        const m = registry.findByTarget(name);
        if (m && inThisCollabChannel(m) && !matched.some((x) => x.id === m.id)) {
          matched.push(m);
        }
      }
      if (matched.length) {
        return decideForTargets(matched, translated, hasAttachments, allowCommands);
      }
    }

    return { kind: 'ignore' };
  }

  // P0: 单聊专属子区/频道
  if (msg.threadId) {
    const solo = registry.findByThread(msg.threadId);
    if (!solo) return { kind: 'ignore' };
    const cleaned = cleanMessageText(rawText, [], msg.mentionNames);
    if (allowCommands) {
      if (!hasAttachments && SOLO_QUICK_DISMISS_RE.test(cleaned)) {
        return { kind: 'dismiss', target: solo };
      }
      const rn = !hasAttachments ? matchQuickRename(cleaned) : null;
      if (rn) return { kind: 'rename', target: solo, newName: rn };
      const keySpec = !hasAttachments ? matchQuickKey(cleaned) : null;
      if (keySpec) return { kind: 'send_key', targets: [solo], keySpec };
    }
    if (!cleaned && !hasAttachments) return { kind: 'ignore' };
    const finalText = allowCommands ? unescapeSlashCommand(cleaned) : cleaned;
    return { kind: 'deliver', targets: [solo], text: finalText };
  }

  // P1: Reply 某条历史消息（主群内只匹配 group 小弟）
  if (msg.replyToMessageId) {
    const hit = registry.lookupMessage(msg.replyToMessageId);
    if (hit.active && hit.active.scope === 'group') {
      const cleaned = cleanMessageText(
        rawText,
        hit.active.roleId ? [hit.active.roleId] : [],
        msg.mentionNames,
      );
      return decideForTargets([hit.active], cleaned, hasAttachments, allowCommands);
    }
    if (hit.dismissedAlias) {
      return { kind: 'dismissed_reply', alias: hit.dismissedAlias };
    }
  }

  // P2: @Role 提及（支持一次点名多个主群小弟）
  if (msg.mentionedRoleIds.length) {
    const matched: Member[] = [];
    const matchedRoleIds: string[] = [];
    for (const rid of msg.mentionedRoleIds) {
      const m = registry.findByRole(rid);
      if (m && m.scope === 'group' && !matched.some((x) => x.id === m.id)) {
        matched.push(m);
        matchedRoleIds.push(rid);
      }
    }
    if (matched.length) {
      const cleaned = cleanMessageText(rawText, matchedRoleIds, msg.mentionNames);
      return decideForTargets(matched, cleaned, hasAttachments, allowCommands);
    }
  }

  // P3: 文本前缀 @alias（兼容无 Role 降级或手打）
  const translated = cleanMessageText(rawText, [], msg.mentionNames);
  const atMatch = /^@([\p{L}\p{N}_-]+)(?:\s+([\s\S]*))?$/u.exec(translated);
  if (atMatch) {
    const alias = atMatch[1] ?? '';
    const rest = (atMatch[2] ?? '').trim();
    const m = registry.findByTarget(alias);
    if (m && m.scope === 'group') {
      return decideForTargets([m], rest, hasAttachments, allowCommands);
    }
  }

  // P4: 主群无指定目标
  if (!translated && !hasAttachments) return { kind: 'ignore' };
  const groupMembers = registry.listByScope('group');
  if (groupMembers.length === 0) return { kind: 'no_members' };
  if (groupMembers.length === 1) {
    const only = groupMembers[0]!;
    return decideForTargets([only], translated, hasAttachments, allowCommands);
  }
  return { kind: 'ambiguous', groupMembers };
}
