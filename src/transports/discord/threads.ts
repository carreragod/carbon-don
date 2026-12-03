/**
 * 单聊专属房间生命周期：
 *  - 优先在「💬 单聊」分组下创建独立文字频道（侧栏一键直达，退场直接删除）
 *  - 若 Bot 尚未开启「管理频道（Manage Channels）」权限，自动无感降级为 #warroom 下的公开子区（Thread）
 */
import {
  ChannelType,
  PermissionFlagsBits,
  ThreadAutoArchiveDuration,
  type CategoryChannel,
  type Guild,
  type TextChannel,
} from 'discord.js';
import { logger } from '../../infra/logger.ts';
import type { Member } from '../types.ts';

const log = logger('discord:threads');

export const SOLO_CATEGORY_NAME = '💬 单聊';

/** 构造符合 Discord 频道命名规范的独立单聊频道名（如 `mbp-ios-💻`、`ffl-sprint11-🌻`）。 */
export function formatSoloChannelName(
  member: Pick<Member, 'emoji' | 'alias' | 'nodeId'>,
  defaultNodeName?: string,
): string {
  const cleanAlias = member.alias
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const rawNode = (member.nodeId?.trim() || defaultNodeName?.trim() || '').toLowerCase();
  const nodeLower = rawNode
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const nodePrefix =
    nodeLower && !cleanAlias.startsWith(`${nodeLower}-`) && cleanAlias !== nodeLower
      ? `${nodeLower}-`
      : '';
  const suffix = `-${member.emoji}`;
  const base = `${nodePrefix}${cleanAlias || 'agent'}`;
  return `${base.slice(0, Math.max(1, 96 - suffix.length))}${suffix}`;
}

/** 构造降级单聊子区（Thread）名（带节点/主机名前缀，emoji 置尾）。 */
export function formatSoloThreadName(
  member: Pick<Member, 'emoji' | 'alias' | 'nodeId'>,
  defaultNodeName?: string,
): string {
  const node = member.nodeId?.trim() || defaultNodeName?.trim() || '';
  const alias = member.alias.trim() || 'agent';
  const hasPrefix =
    Boolean(node) &&
    (alias.toLowerCase() === node.toLowerCase() ||
      alias.toLowerCase().startsWith(`${node.toLowerCase()}-`) ||
      alias.toLowerCase().startsWith(`${node.toLowerCase()} `));
  const label = node && !hasPrefix ? `${node} · ${alias}` : alias;
  const suffix = ` ${member.emoji}`;
  return `${label.slice(0, Math.max(1, 100 - suffix.length))}${suffix}`;
}

export function formatSoloChannelTopic(
  member: Pick<Member, 'displayName' | 'paneDisplay' | 'cwd' | 'task'>,
): string {
  const parts = [`${member.displayName} · ${member.paneDisplay}`, `📁 ${member.cwd}`];
  if (member.task) parts.push(`🎯 ${member.task}`);
  return parts.join(' | ').slice(0, 1024);
}

async function hasManageChannelsPerm(guild: Guild): Promise<boolean> {
  const me = guild.members.me ?? (await guild.members.fetchMe().catch(() => null));
  return Boolean(me?.permissions.has(PermissionFlagsBits.ManageChannels));
}

async function ensureSoloCategory(guild: Guild): Promise<CategoryChannel | null> {
  const cached = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildCategory && c.name === SOLO_CATEGORY_NAME,
  );
  if (cached && cached.type === ChannelType.GuildCategory) return cached;

  const all = await guild.channels.fetch().catch(() => null);
  const fetched = all?.find(
    (c) => c?.type === ChannelType.GuildCategory && c.name === SOLO_CATEGORY_NAME,
  );
  if (fetched && fetched.type === ChannelType.GuildCategory) return fetched;

  try {
    return await guild.channels.create({
      name: SOLO_CATEGORY_NAME,
      type: ChannelType.GuildCategory,
      reason: 'carbon-don solo agent channels category',
    });
  } catch (err) {
    log.warn('创建「💬 单聊」分组失败，将在顶层尝试建频道', String(err));
    return null;
  }
}

/**
 * 尝试在「💬 单聊」分组下创建独立单聊文字频道；
 * 若缺少 ManageChannels 权限则返回 null，由调用方自动降级为子区。
 */
export async function createSoloChannel(
  guild: Guild,
  member: Member,
  defaultNodeName?: string,
  opts?: { privateForUsers?: string[]; botUserId?: string },
): Promise<TextChannel | null> {
  if (!(await hasManageChannelsPerm(guild))) {
    log.info('Bot 暂未拥有 ManageChannels 权限，单聊自动降级为子区（开启管理频道权限后自动升级为独立频道）', {
      alias: member.alias,
    });
    return null;
  }

  const category = await ensureSoloCategory(guild);
  const overwrites =
    opts?.privateForUsers?.length
      ? [
          {
            id: guild.roles.everyone.id,
            deny: [PermissionFlagsBits.ViewChannel],
          },
          ...(opts.botUserId
            ? [
                {
                  id: opts.botUserId,
                  allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.ManageWebhooks,
                    PermissionFlagsBits.ManageChannels,
                  ],
                },
              ]
            : []),
          ...opts.privateForUsers.map((uid) => ({
            id: uid,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory,
            ],
          })),
        ]
      : undefined;

  try {
    const ch = await guild.channels.create({
      name: formatSoloChannelName(member, defaultNodeName),
      type: ChannelType.GuildText,
      parent: category?.id,
      topic: formatSoloChannelTopic(member),
      ...(overwrites ? { permissionOverwrites: overwrites } : {}),
      reason: `carbon-don solo channel for ${member.alias} (${member.paneDisplay})`,
    });
    return ch;
  } catch (err) {
    if (overwrites) {
      log.warn('设置私有单聊频道权限失败，回退普通单聊频道创建', {
        alias: member.alias,
        err: String(err),
      });
      try {
        return await guild.channels.create({
          name: formatSoloChannelName(member, defaultNodeName),
          type: ChannelType.GuildText,
          parent: category?.id,
          topic: formatSoloChannelTopic(member),
          reason: `carbon-don solo channel for ${member.alias} (${member.paneDisplay})`,
        });
      } catch (err2) {
        log.warn('创建独立单聊频道失败，回退为子区', { alias: member.alias, err: String(err2) });
        return null;
      }
    }
    log.warn('创建独立单聊频道失败，回退为子区', { alias: member.alias, err: String(err) });
    return null;
  }
}

export async function renameSoloChannel(
  guild: Guild,
  channelId: string | undefined,
  member: Member,
  defaultNodeName?: string,
): Promise<void> {
  if (!channelId) return;
  try {
    const ch = await guild.channels.fetch(channelId);
    if (ch && ch.type === ChannelType.GuildText) {
      const nextName = formatSoloChannelName(member, defaultNodeName);
      const nextTopic = formatSoloChannelTopic(member);
      if (ch.name === nextName && (ch.topic ?? '') === nextTopic) return;
      await ch.edit({
        name: nextName,
        topic: nextTopic,
        reason: 'carbon-don member renamed',
      });
    }
  } catch (err) {
    log.warn('更新单聊独立频道名称失败', { channelId, alias: member.alias, err: String(err) });
  }
}

export async function deleteSoloChannel(
  guild: Guild,
  channelId: string | undefined,
  reason = 'carbon-don solo member dismissed',
): Promise<boolean> {
  if (!channelId) return true;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const ch = await guild.channels.fetch(channelId);
      if (!ch) return true;
      if (ch.type === ChannelType.GuildText) {
        await ch.delete(reason);
      }
      return true;
    } catch (err) {
      const msg = String(err);
      if (/Unknown Channel|10003/i.test(msg)) return true;
      log.warn(`删除单聊独立频道失败（第 ${attempt}/3 次）`, { channelId, err: msg });
      if (attempt < 3) await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  return false;
}

export async function cleanupOrphanSoloChannels(
  guild: Guild,
  activeChannelIds: Set<string>,
  knownChannelIds: Set<string>,
): Promise<string[]> {
  const resolved: string[] = [];
  for (const channelId of knownChannelIds) {
    if (activeChannelIds.has(channelId)) continue;
    try {
      const ok = await deleteSoloChannel(guild, channelId, 'carbon-don orphan solo channel cleanup');
      if (ok) resolved.push(channelId);
    } catch (err) {
      log.debug('清理孤儿单聊频道跳过', { channelId, err: String(err) });
    }
  }
  return resolved;
}

export async function createSoloThread(
  channel: TextChannel,
  member: Member,
  defaultNodeName?: string,
): Promise<string> {
  const name = formatSoloThreadName(member, defaultNodeName);
  const thread = await channel.threads.create({
    name,
    type: ChannelType.PublicThread,
    autoArchiveDuration: ThreadAutoArchiveDuration.OneDay,
    reason: `carbon-don solo room for ${member.alias} (${member.paneId})`,
  });
  return thread.id;
}

export async function renameSoloThread(
  guild: Guild,
  threadId: string | undefined,
  member: Member,
  defaultNodeName?: string,
): Promise<void> {
  if (!threadId) return;
  try {
    const ch = await guild.channels.fetch(threadId);
    if (ch && ch.isThread()) {
      const nextName = formatSoloThreadName(member, defaultNodeName);
      if (ch.name === nextName) return;
      await ch.setName(nextName, 'carbon-don member renamed');
    }
  } catch (err) {
    log.warn('更新单聊子区名称失败', { threadId, alias: member.alias, err: String(err) });
  }
}

export async function archiveSoloThread(guild: Guild, threadId: string | undefined): Promise<void> {
  if (!threadId) return;
  try {
    const ch = await guild.channels.fetch(threadId);
    if (ch && ch.isThread()) {
      await ch.edit({
        archived: true,
        locked: true,
        reason: 'carbon-don solo member dismissed',
      });
    }
  } catch (err) {
    log.warn('归档单聊子区失败', { threadId, err: String(err) });
  }
}
