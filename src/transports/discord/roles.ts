/** 群聊临时可提及 Role 生命周期（入群建、退群删、启动清理孤儿）。 */
import type { Guild } from 'discord.js';
import { logger } from '../../infra/logger.ts';
import type { Member } from '../types.ts';

const log = logger('discord:roles');

export async function createMemberRole(
  guild: Guild,
  member: Member,
  opts?: { mentionable?: boolean; roleName?: string },
): Promise<string | undefined> {
  try {
    const role = await guild.roles.create({
      name: (opts?.roleName ?? member.alias).slice(0, 100),
      colors: { primaryColor: member.roleColor },
      mentionable: opts?.mentionable ?? true,
      reason: `carbon-don member ${member.alias} (${member.paneId})`,
    });
    return role.id;
  } catch (err) {
    log.warn('创建临时 Role 失败，自动降级为仅 Reply/文本 @ 路由', {
      alias: member.alias,
      err: String(err),
    });
    return undefined;
  }
}

export async function renameMemberRole(
  guild: Guild,
  roleId: string | undefined,
  newName: string,
): Promise<void> {
  if (!roleId) return;
  try {
    await guild.roles.edit(roleId, { name: newName, reason: 'carbon-don member renamed' });
  } catch (err) {
    log.warn('更新临时 Role 名称失败', { roleId, newName, err: String(err) });
  }
}

export async function deleteMemberRole(guild: Guild, roleId: string | undefined): Promise<boolean> {
  if (!roleId) return true;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await guild.roles.delete(roleId, 'carbon-don member dismissed');
      return true;
    } catch (err) {
      const msg = String(err);
      if (/Unknown Role|10011/i.test(msg)) return true;
      log.warn(`删除临时 Role 失败（第 ${attempt}/3 次）`, { roleId, err: msg });
      if (attempt < 3) await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  return false;
}

export async function cleanupOrphanGuildRoles(
  guildsOrGuild: Guild | Guild[],
  activeRoleIds: Set<string>,
  knownRoleIds: Set<string>,
): Promise<string[]> {
  const guilds = Array.isArray(guildsOrGuild) ? guildsOrGuild : [guildsOrGuild];
  const resolved: string[] = [];
  for (const roleId of knownRoleIds) {
    if (activeRoleIds.has(roleId)) continue;
    let foundGuild: Guild | null = null;
    for (const g of guilds) {
      try {
        const role = g.roles.cache.get(roleId) ?? (await g.roles.fetch(roleId).catch(() => null));
        if (role) {
          foundGuild = g;
          break;
        }
      } catch {
        /* 继续查下一个服务器 */
      }
    }
    if (!foundGuild) {
      resolved.push(roleId);
      continue;
    }
    try {
      const ok = await deleteMemberRole(foundGuild, roleId);
      if (ok) resolved.push(roleId);
    } catch (err) {
      log.debug('清理孤儿 Role 跳过', { roleId, err: String(err) });
    }
  }
  return resolved;
}
