/**
 * Application-Owned Webhook 管理与发言封装。
 * 只需在作战频道维护 1 个 Webhook，即可逐条覆盖 username / avatarURL、发进子区并带交互按钮。
 */
import {
  AttachmentBuilder,
  EmbedBuilder,
  type ActionRowBuilder,
  type ButtonBuilder,
  type MessageActionRowComponentBuilder,
  type TextChannel,
  type Webhook,
} from 'discord.js';
import { isImageFile } from '../../core/media.ts';
import { formatUsageCompact } from '../../core/usage.ts';
import { logger } from '../../infra/logger.ts';
import type { Member, OutboundMessage, OutboundReplyRef, OutboundStyle } from '../types.ts';
import type { ProviderIconMap } from './avatars.ts';
import {
  buildCollabQuickRow,
  buildLiveControlsRow,
  buildLiveQueueOnlyRow,
  buildLiveQueueQuickRow,
  buildMemberReplyRow,
  buildPermissionPromptView,
  buildQuestionPromptView,
} from './commands.ts';
import {
  ATTACHMENT_THRESHOLD,
  cleanDiscordMarkdown,
  DISCORD_EMBED_MAX,
  formatWebhookUsername,
  splitDiscordMessage,
} from './format.ts';

const log = logger('discord:webhook');
const WEBHOOK_NAME = 'SiliCo Relay';

export type WebhookOwnerProfile = {
  name: string;
  avatarUrl?: string;
};

export function resolveWebhookIdentity(
  member: Member,
  msg: OutboundMessage,
  owner?: WebhookOwnerProfile,
): { username: string; avatarURL?: string } {
  if ((msg.style ?? 'reply') === 'user_echo') {
    const label = owner?.name?.trim() ? `${owner.name.trim()}（终端）` : '我（终端）';
    return {
      username: formatWebhookUsername('💻', label),
      avatarURL: owner?.avatarUrl,
    };
  }
  return {
    username: formatWebhookUsername(member.emoji, member.alias),
    avatarURL: member.avatarUrl,
  };
}

function resolveEmbedColor(member: Member, msg: OutboundMessage): number {
  if (msg.accentColor !== undefined) return msg.accentColor;
  const style: OutboundStyle = msg.style ?? 'reply';
  switch (style) {
    case 'user_echo':
      return 0x3fb950; // 绿色：老大终端输入
    case 'tool':
      return 0x4e5058; // 深灰：工具调用摘要
    case 'system':
      return 0x6e7681; // 浅灰：状态通知
    case 'error':
      return 0xf85149; // 红色：报错/阻塞
    case 'reply':
    default:
      return member.roleColor || 0x58a6ff; // Provider / 小弟专属色
  }
}

export function formatReplyQuoteBanner(replyTo?: OutboundReplyRef, guildId?: string): string {
  if (!replyTo) return '';
  const cleaned = cleanDiscordMarkdown(replyTo.text).replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const clipped = cleaned.length > 88 ? `${cleaned.slice(0, 87)}…` : cleaned;
  const effectiveGuildId = replyTo.guildId ?? guildId;
  if (replyTo.source === 'terminal') {
    return `> 💻 终端提问：${clipped}`;
  }
  if (replyTo.source === 'question') {
    return `> ❓ 选择回答：${clipped}`;
  }
  if (replyTo.source === 'agent' || replyTo.source === 'peer') {
    const who = replyTo.fromAlias ? `@${replyTo.fromAlias}` : '队友';
    if (effectiveGuildId && replyTo.channelId && replyTo.messageId) {
      const url = `https://discord.com/channels/${effectiveGuildId}/${replyTo.channelId}/${replyTo.messageId}`;
      return `> 🔗 [来自 ${who}](${url})：${clipped}`;
    }
    return `> 🔗 来自 ${who}：${clipped}`;
  }
  if (effectiveGuildId && replyTo.channelId && replyTo.messageId) {
    const url = `https://discord.com/channels/${effectiveGuildId}/${replyTo.channelId}/${replyTo.messageId}`;
    return `> ↳ [响应消息](${url})：${clipped}`;
  }
  return `> ↳ 响应消息：${clipped}`;
}

function buildStyledEmbed(
  member: Member,
  msg: OutboundMessage,
  body: string,
  opts: {
    isFirst: boolean;
    isLast: boolean;
    pageTag?: string;
    inlineImageName?: string;
    providerIconUrl?: string;
    guildId?: string;
  },
): EmbedBuilder {
  const style: OutboundStyle = msg.style ?? 'reply';
  const embed = new EmbedBuilder().setColor(resolveEmbedColor(member, msg));

  const hasAuthorIcon = Boolean(
    (msg.title || style === 'tool') && style !== 'user_echo' && opts.providerIconUrl,
  );
  if (msg.title) {
    embed.setAuthor({
      name: msg.title,
      ...(style !== 'user_echo' && opts.providerIconUrl ? { iconURL: opts.providerIconUrl } : {}),
    });
  } else if (style === 'tool') {
    embed.setAuthor({
      name: '🛠️ 工具调用',
      ...(opts.providerIconUrl ? { iconURL: opts.providerIconUrl } : {}),
    });
  }

  const quoteBanner =
    opts.isFirst && style !== 'user_echo'
      ? formatReplyQuoteBanner(msg.replyTo, opts.guildId)
      : '';
  const fullDesc = quoteBanner ? (body ? `${quoteBanner}\n\n${body}` : quoteBanner) : body;
  if (fullDesc) {
    embed.setDescription(fullDesc.slice(0, 4090));
  }

  if (opts.inlineImageName) {
    embed.setImage(`attachment://${opts.inlineImageName}`);
  }

  const footerIcon = !hasAuthorIcon && style !== 'user_echo' && opts.providerIconUrl
    ? { iconURL: opts.providerIconUrl }
    : {};
  if (msg.footer && opts.isLast) {
    embed.setFooter({
      text: opts.pageTag ? `${msg.footer} · ${opts.pageTag}` : msg.footer,
      ...footerIcon,
    });
  } else if (opts.isLast && style !== 'tool') {
    const usageStr = style !== 'user_echo' ? formatUsageCompact(msg.usage) : '';
    const baseFooter =
      style === 'user_echo'
        ? `终端同步 → ${member.emoji} ${member.alias}`
        : usageStr
          ? `${member.alias} (${member.displayName}) · ${usageStr}`
          : `${member.alias} (${member.displayName}) · ${member.paneDisplay}`;
    embed.setFooter({
      text: opts.pageTag ? `${baseFooter} · ${opts.pageTag}` : baseFooter,
      ...footerIcon,
    });
  } else if (opts.pageTag) {
    embed.setFooter({ text: opts.pageTag });
  }

  return embed;
}

export async function ensureAppWebhook(channel: TextChannel, botUserId: string): Promise<Webhook> {
  const existing = await channel.fetchWebhooks();
  const mine = existing.find((w) => w.owner?.id === botUserId && w.name === WEBHOOK_NAME);
  if (mine) return mine;

  const anyMine = existing.find((w) => w.owner?.id === botUserId);
  if (anyMine) return anyMine;

  log.info('在作战频道创建应用归属 Webhook', { channelId: channel.id });
  return channel.createWebhook({ name: WEBHOOK_NAME, reason: 'silico multi-agent relay' });
}

function resolveWebhookThreadId(member: Member): string | undefined {
  // 独立单聊文字频道（soloRoomKind === 'channel'）直接使用该频道自身的 Webhook，不能传 threadId
  if (member.scope === 'solo' && member.soloRoomKind !== 'channel') {
    return member.threadId;
  }
  return undefined;
}

function resolveLiveScopeAction(
  member: Member,
  _collabEnabled: boolean,
): 'control' | 'group' | 'return_solo' | undefined {
  if (member.scope === 'group' || member.scope === 'solo') return 'control';
  if (member.scope === 'collab') return member.returnScope === 'solo' ? 'return_solo' : 'group';
  return undefined;
}

export function resolveOutboundComponents(
  member: Member,
  msg: OutboundMessage,
  explicitComponents?: ActionRowBuilder<ButtonBuilder>[],
  opts?: { collabEnabled?: boolean },
): ActionRowBuilder<MessageActionRowComponentBuilder>[] | undefined {
  if (explicitComponents) return explicitComponents;
  const collabEnabled = Boolean(opts?.collabEnabled);
  const liveScopeAction = resolveLiveScopeAction(member, collabEnabled);
  const queued = msg.queuedCount ?? 0;
  if (msg.quickActions === 'live_controls') {
    const rows: ActionRowBuilder<MessageActionRowComponentBuilder>[] = [
      buildLiveControlsRow(member.id, queued, liveScopeAction, msg.watchToggle),
    ];
    if (queued > 0) rows.push(buildLiveQueueQuickRow(member.id, member.providerId));
    return rows;
  }
  if (msg.quickActions === 'queue_only') {
    const queueScope =
      member.scope === 'collab'
        ? member.returnScope === 'solo'
          ? 'return_solo'
          : 'group'
        : member.scope === 'group'
          ? 'solo'
          : collabEnabled
            ? 'collab'
            : undefined;
    return queued > 0
      ? [
          buildLiveQueueOnlyRow(member.id, queued, queueScope, collabEnabled),
          buildLiveQueueQuickRow(member.id, member.providerId),
        ]
      : undefined;
  }
  if (msg.quickActions === 'clear') return undefined;
  if ((msg.style ?? 'reply') !== 'system' && msg.style !== 'user_echo') {
    if (member.scope === 'group' || member.scope === 'solo') {
      return [buildMemberReplyRow(member.id)];
    }
    if (member.scope === 'collab') {
      return [buildCollabQuickRow(member.id, member.returnScope)];
    }
  }
  return undefined;
}

export async function sendViaWebhook(
  webhook: Webhook,
  member: Member,
  msg: OutboundMessage,
  components?: ActionRowBuilder<ButtonBuilder>[],
  providerIcons?: ProviderIconMap,
  guildId?: string,
  ownerProfile?: WebhookOwnerProfile,
  collabEnabled?: boolean,
): Promise<string[]> {
  const { username, avatarURL } = resolveWebhookIdentity(member, msg, ownerProfile);
  const threadId = resolveWebhookThreadId(member);

  if (msg.questionPrompt) {
    const view = buildQuestionPromptView(member, msg.questionPrompt, providerIcons);
    const sent = await webhook.send({
      username,
      avatarURL,
      threadId,
      embeds: view.embeds,
      ...(view.components.length ? { components: view.components, withComponents: true } : {}),
    });
    return [sent.id];
  }

  if (msg.permissionPrompt) {
    const view = buildPermissionPromptView(member, msg.permissionPrompt, providerIcons);
    const sent = await webhook.send({
      username,
      avatarURL,
      threadId,
      embeds: view.embeds,
      ...(view.components.length ? { components: view.components, withComponents: true } : {}),
    });
    return [sent.id];
  }

  const resolvedComponents = resolveOutboundComponents(member, msg, components, { collabEnabled });
  const withComponents = Boolean(resolvedComponents?.length);
  const mentionPayload = msg.mentionContent
    ? {
        content: msg.mentionContent.slice(0, 2000),
        allowedMentions: {
          parse: [] as ('roles' | 'users' | 'everyone')[],
          roles: msg.allowedMentionIds?.roles ?? [],
          users: msg.allowedMentionIds?.users ?? [],
        },
      }
    : {};
  const text = cleanDiscordMarkdown(msg.text ?? '');
  const providerIconUrl = providerIcons?.get(member.providerId.toLowerCase())?.url;
  const quoteBanner =
    (msg.style ?? 'reply') !== 'user_echo' ? formatReplyQuoteBanner(msg.replyTo, guildId) : '';
  const embedLimit = quoteBanner
    ? Math.max(1000, DISCORD_EMBED_MAX - quoteBanner.length - 4)
    : DISCORD_EMBED_MAX;

  // 带显式文件/图片附件
  if (msg.files?.length) {
    const files = msg.files.slice(0, 10);
    const builders = files.map((f) => {
      if (f.path) return new AttachmentBuilder(f.path, { name: f.name });
      const data =
        typeof f.content === 'string'
          ? Buffer.from(f.content, 'utf8')
          : (f.content ?? Buffer.alloc(0));
      return new AttachmentBuilder(data, { name: f.name });
    });

    // 单张图片直接嵌进卡片内渲染大图，多图则卡片放文字 + 下方原生多图画廊
    const singleImageName =
      files.length === 1 && isImageFile(files[0]!.name) ? files[0]!.name : undefined;

    if (text.length > embedLimit) {
      const chunks = splitDiscordMessage(text, embedLimit);
      const ids: string[] = [];
      for (let i = 0; i < chunks.length; i++) {
        const isLast = i === chunks.length - 1;
        const embed = buildStyledEmbed(member, msg, chunks[i]!, {
          isFirst: i === 0,
          isLast,
          pageTag: `${i + 1}/${chunks.length}`,
          inlineImageName: isLast ? singleImageName : undefined,
          providerIconUrl,
          guildId,
        });
        const sent = await webhook.send({
          username,
          avatarURL,
          threadId,
          ...(i === 0 ? mentionPayload : {}),
          embeds: [embed],
          ...(isLast ? { files: builders } : {}),
          ...(isLast && withComponents
            ? { components: resolvedComponents, withComponents: true }
            : {}),
        });
        ids.push(sent.id);
      }
      return ids;
    }

    const embed = buildStyledEmbed(member, msg, text, {
      isFirst: true,
      isLast: true,
      inlineImageName: singleImageName,
      providerIconUrl,
      guildId,
    });
    const sent = await webhook.send({
      username,
      avatarURL,
      threadId,
      ...mentionPayload,
      embeds: [embed],
      files: builders,
      ...(withComponents ? { components: resolvedComponents, withComponents: true } : {}),
    });
    return [sent.id];
  }

  if (!text) return [];

  // 超长文本（> 12000 字）：卡片摘要 + .md 附件
  if (text.length > ATTACHMENT_THRESHOLD) {
    const preview = `${text.slice(0, 1200).trim()}\n\n…（共 ${text.length} 字，完整内容见附件）`;
    const file = new AttachmentBuilder(Buffer.from(text, 'utf8'), {
      name: `${member.alias}-${Date.now()}.md`,
    });
    const embed = buildStyledEmbed(member, msg, preview, {
      isFirst: true,
      isLast: true,
      providerIconUrl,
      guildId,
    });
    const sent = await webhook.send({
      username,
      avatarURL,
      threadId,
      ...mentionPayload,
      embeds: [embed],
      files: [file],
      ...(withComponents ? { components: resolvedComponents, withComponents: true } : {}),
    });
    return [sent.id];
  }

  // Embed 单卡片支持 3900 字，绝大多数回复一张完整卡片搞定、边界清晰不粘连
  const chunks = splitDiscordMessage(text, embedLimit);
  const ids: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const isLast = i === chunks.length - 1;
    const embed = buildStyledEmbed(member, msg, chunks[i]!, {
      isFirst: i === 0,
      isLast,
      pageTag: chunks.length > 1 ? `${i + 1}/${chunks.length}` : undefined,
      providerIconUrl,
      guildId,
    });
    const sent = await webhook.send({
      username,
      avatarURL,
      threadId,
      ...(i === 0 ? mentionPayload : {}),
      embeds: [embed],
      ...(isLast && withComponents
        ? { components: resolvedComponents, withComponents: true }
        : {}),
    });
    ids.push(sent.id);
  }
  return ids;
}

export async function editViaWebhook(
  webhook: Webhook,
  member: Member,
  messageId: string,
  msg: OutboundMessage,
  providerIcons?: ProviderIconMap,
  guildId?: string,
  collabEnabled?: boolean,
): Promise<boolean> {
  const threadId = resolveWebhookThreadId(member);
  if (msg.questionPrompt) {
    const view = buildQuestionPromptView(member, msg.questionPrompt, providerIcons);
    try {
      await webhook.editMessage(messageId, {
        threadId,
        embeds: view.embeds,
        components: view.components,
        withComponents: true,
      });
      return true;
    } catch (err) {
      log.warn('原地刷新提问卡片失败', { alias: member.alias, messageId, err: String(err) });
      return false;
    }
  }

  if (msg.permissionPrompt) {
    const view = buildPermissionPromptView(member, msg.permissionPrompt, providerIcons);
    try {
      await webhook.editMessage(messageId, {
        threadId,
        embeds: view.embeds,
        components: view.components,
        withComponents: true,
      });
      return true;
    } catch (err) {
      log.warn('原地刷新授权卡片失败', { alias: member.alias, messageId, err: String(err) });
      return false;
    }
  }

  const quoteBanner =
    (msg.style ?? 'reply') !== 'user_echo' ? formatReplyQuoteBanner(msg.replyTo, guildId) : '';
  const bodyLimit = quoteBanner
    ? Math.max(1000, DISCORD_EMBED_MAX - quoteBanner.length - 4)
    : DISCORD_EMBED_MAX;
  const text = cleanDiscordMarkdown(msg.text ?? '').slice(0, bodyLimit);
  const providerIconUrl = providerIcons?.get(member.providerId.toLowerCase())?.url;
  const embed = buildStyledEmbed(member, msg, text, {
    isFirst: true,
    isLast: true,
    providerIconUrl,
    guildId,
  });
  const isCollabEnabled = Boolean(collabEnabled);
  const liveScopeAction = resolveLiveScopeAction(member, isCollabEnabled);
  const queued = msg.queuedCount ?? 0;
  const quickComponents =
    msg.quickActions === 'live_controls'
      ? {
          components:
            queued > 0
              ? [
                  buildLiveControlsRow(member.id, queued, liveScopeAction, msg.watchToggle),
                  buildLiveQueueQuickRow(member.id, member.providerId),
                ]
              : [buildLiveControlsRow(member.id, 0, liveScopeAction, msg.watchToggle)],
          withComponents: true,
        }
      : msg.quickActions === 'queue_only' && queued > 0
        ? {
            components: [
              buildLiveQueueOnlyRow(
                member.id,
                queued,
                member.scope === 'collab'
                  ? member.returnScope === 'solo'
                    ? 'return_solo'
                    : 'group'
                  : member.scope === 'group'
                    ? 'solo'
                    : isCollabEnabled
                      ? 'collab'
                      : undefined,
                isCollabEnabled,
              ),
              buildLiveQueueQuickRow(member.id, member.providerId),
            ],
            withComponents: true,
          }
        : msg.quickActions === 'clear' || msg.quickActions === 'queue_only'
          ? { components: [], withComponents: true }
          : {};
  try {
    await webhook.editMessage(messageId, {
      threadId,
      embeds: [embed],
      ...quickComponents,
    });
    return true;
  } catch (err) {
    log.warn('原地刷新 Webhook 卡片失败', { alias: member.alias, messageId, err: String(err) });
    return false;
  }
}

export async function deleteViaWebhook(
  webhook: Webhook,
  member: Member,
  messageId: string,
): Promise<boolean> {
  const threadId = resolveWebhookThreadId(member);
  try {
    await webhook.deleteMessage(messageId, threadId);
    return true;
  } catch (err) {
    const msg = String(err);
    if (/Unknown Message|10008/i.test(msg)) return true;
    log.warn('删除临时 Webhook 卡片失败（忽略）', { alias: member.alias, messageId, err: msg });
    return false;
  }
}

export async function clearWebhookMessageComponents(
  webhook: Webhook,
  member: Member,
): Promise<void> {
  if (!member.joinMessageId) return;
  try {
    await webhook.editMessage(member.joinMessageId, {
      threadId: resolveWebhookThreadId(member),
      components: [],
      withComponents: true,
    });
  } catch {
    /* 消息可能已被手动删除，忽略 */
  }
}
