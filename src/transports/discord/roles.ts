/** 群聊临时可提及 Role 生命周期（入群建、退群删、启动清理孤儿）。 */
import type { Guild } from 'discord.js';
import { logger } from '../../infra/logger.ts';
import type { Member } from '../types.ts';

const log = logger('discord:roles');

export async function createMemberRole(guild: Guild, member: Member): Promise<string | undefined> {
  try {
    const role = await guild.roles.create({
      name: member.alias,
      colors: { primaryColor: member.roleColor },
      mentionable: true,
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
  guild: Guild,
  activeRoleIds: Set<string>,
  knownRoleIds: Set<string>,
): Promise<string[]> {
  const resolved: string[] = [];
  for (const roleId of knownRoleIds) {
    if (activeRoleIds.has(roleId)) continue;
    try {
      const role = guild.roles.cache.get(roleId) ?? (await guild.roles.fetch(roleId).catch(() => null));
      if (!role) {
        resolved.push(roleId);
        continue;
      }
      const ok = await deleteMemberRole(guild, roleId);
      if (ok) resolved.push(roleId);
    } catch (err) {
      log.debug('清理孤儿 Role 跳过', { roleId, err: String(err) });
    }
  }
  return resolved;
}
