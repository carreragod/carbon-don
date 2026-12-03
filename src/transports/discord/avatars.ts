/**
 * 将本机头像库托管到 Discord Bot 自己的 Application Emojis CDN：
 *  - 每个 Discord Application 免费拥有 2,000 个应用级 Emoji 槽位，不占服务器名额、不在群里留消息；
 *  - CDN 链接格式 `https://cdn.discordapp.com/emojis/<id>.png?size=256`，永久有效、不会像附件链接那样 24h 过期；
 *  - 使用 `cd_av_<slug>_<hash6>` 命名：内容不变则启动秒复用不重复上传，替换图片或删图时自动清理旧资产。
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Client } from 'discord.js';
import { logger } from '../../infra/logger.ts';
import type { AvatarAssetFile, SyncedAvatarAsset } from '../types.ts';

const log = logger('discord:avatars');

const EMOJI_PREFIX = 'cd_av_';
const PROVIDER_EMOJI_PREFIX = 'cd_prov_';
const MAX_DISCORD_EMOJI_BYTES = 256 * 1024;

export type ProviderIconInfo = {
  id: string;
  name: string;
  /** Discord 文本 / Components V2 / Embed 内联渲染格式 `<:name:id>` */
  mention: string;
  /** 永久 PNG 直链（可用于 Embed author/footer iconURL） */
  url: string;
};

export type ProviderIconMap = Map<string, ProviderIconInfo>;

function buildPrefixedEmojiName(prefix: string, key: string, buf: Buffer): string {
  const hash = createHash('sha256').update(buf).digest('hex').slice(0, 6);
  const slug =
    key
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32 - prefix.length - 1 - hash.length) || 'icon';
  return `${prefix}${slug}_${hash}`;
}

export function buildAvatarEmojiName(key: string, buf: Buffer): string {
  return buildPrefixedEmojiName(EMOJI_PREFIX, key, buf);
}

export function buildProviderEmojiName(providerId: string, buf: Buffer): string {
  return buildPrefixedEmojiName(PROVIDER_EMOJI_PREFIX, providerId, buf);
}

export async function syncDiscordAvatarAssetEntries(
  client: Client,
  files: AvatarAssetFile[],
): Promise<SyncedAvatarAsset[]> {
  if (!files.length) return [];
  const app = client.application;
  if (!app) {
    log.warn('Discord ClientApplication 未就绪，跳过本机头像 CDN 同步');
    return [];
  }

  const existing = await app.emojis.fetch();
  const byName = new Map<string, (typeof existing extends Map<unknown, infer V> ? V : never)>();
  for (const emoji of existing.values()) {
    if (emoji.name) byName.set(emoji.name, emoji);
  }

  const wantedNames = new Set<string>();
  const entries: SyncedAvatarAsset[] = [];
  let uploaded = 0;

  for (const file of files) {
    let buf: Buffer;
    try {
      buf = readFileSync(file.path);
    } catch (err) {
      log.warn('读取本机头像文件失败，跳过', { path: file.path, err: String(err) });
      continue;
    }
    if (buf.length > MAX_DISCORD_EMOJI_BYTES) {
      log.warn('头像文件超过 Discord Application Emoji 256KB 上限，跳过（请先压缩到 256x256 以内）', {
        path: file.path,
        bytes: buf.length,
      });
      continue;
    }

    const name = buildAvatarEmojiName(file.key, buf);
    wantedNames.add(name);

    const hit = byName.get(name);
    if (hit) {
      entries.push({ key: file.key, url: hit.imageURL({ extension: 'png', size: 256 }) });
      continue;
    }

    try {
      const created = await app.emojis.create({ name, attachment: buf });
      entries.push({ key: file.key, url: created.imageURL({ extension: 'png', size: 256 }) });
      uploaded++;
    } catch (err) {
      log.warn('上传头像到 Discord CDN 失败，跳过', { key: file.key, err: String(err) });
    }
  }

  // 仅当至少有一个有效头像成功同步时，才清理已下线的旧 cd_av_* 资产
  if (entries.length > 0) {
    let removed = 0;
    for (const emoji of existing.values()) {
      if (emoji.name?.startsWith(EMOJI_PREFIX) && !wantedNames.has(emoji.name)) {
        try {
          await emoji.delete();
          removed++;
        } catch (err) {
          log.debug('清理旧头像资产失败（忽略）', { name: emoji.name, err: String(err) });
        }
      }
    }
    if (uploaded > 0 || removed > 0) {
      log.info('已同步本机头像库到 Discord CDN', { total: entries.length, uploaded, removed });
    } else {
      log.info('已复用 Discord CDN 头像库', { total: entries.length });
    }
  }

  return entries;
}

export async function syncDiscordAvatarAssets(
  client: Client,
  files: AvatarAssetFile[],
): Promise<string[]> {
  return (await syncDiscordAvatarAssetEntries(client, files)).map((e) => e.url);
}

/** 将各 Agent Provider 品牌图标（claude.png / agy.png 等）托管为 Application Emoji，供面板与卡片复用。 */
export async function syncDiscordProviderIcons(
  client: Client,
  files: AvatarAssetFile[],
): Promise<ProviderIconMap> {
  const result: ProviderIconMap = new Map();
  if (!files.length) return result;
  const app = client.application;
  if (!app) {
    log.warn('Discord ClientApplication 未就绪，跳过 Provider 图标同步');
    return result;
  }

  const existing = await app.emojis.fetch();
  const byName = new Map<string, (typeof existing extends Map<unknown, infer V> ? V : never)>();
  for (const emoji of existing.values()) {
    if (emoji.name) byName.set(emoji.name, emoji);
  }

  const wantedNames = new Set<string>();
  let uploaded = 0;

  for (const file of files) {
    let buf: Buffer;
    try {
      buf = readFileSync(file.path);
    } catch (err) {
      log.warn('读取 Provider 图标失败，跳过', { path: file.path, err: String(err) });
      continue;
    }
    if (buf.length > MAX_DISCORD_EMOJI_BYTES) {
      log.warn('Provider 图标超过 256KB 上限，跳过', { path: file.path, bytes: buf.length });
      continue;
    }

    const name = buildProviderEmojiName(file.key, buf);
    wantedNames.add(name);

    let emoji = byName.get(name);
    if (!emoji) {
      try {
        emoji = await app.emojis.create({ name, attachment: buf });
        uploaded++;
      } catch (err) {
        log.warn('上传 Provider 图标到 Discord 失败，跳过', { key: file.key, err: String(err) });
        continue;
      }
    }

    result.set(file.key.toLowerCase(), {
      id: emoji.id,
      name: emoji.name ?? name,
      mention: `<:${emoji.name ?? name}:${emoji.id}>`,
      url: emoji.imageURL({ extension: 'png', size: 128 }),
    });
  }

  if (result.size > 0) {
    let removed = 0;
    for (const emoji of existing.values()) {
      if (emoji.name?.startsWith(PROVIDER_EMOJI_PREFIX) && !wantedNames.has(emoji.name)) {
        try {
          await emoji.delete();
          removed++;
        } catch (err) {
          log.debug('清理旧 Provider 图标失败（忽略）', { name: emoji.name, err: String(err) });
        }
      }
    }
    if (uploaded > 0 || removed > 0) {
      log.info('已同步 Provider 品牌图标到 Discord', {
        providers: [...result.keys()],
        uploaded,
        removed,
      });
    } else {
      log.info('已复用 Discord Provider 品牌图标', { providers: [...result.keys()] });
    }
  }

  return result;
}
