/**
 * 小弟随机头像库：
 *  1. 最高优先：用户自定义 URL（`.env` 的 `AVATAR_POOL_URLS` 或 `~/.config/carbon-don/avatars.txt` 每行一个 URL）
 *  2. 本机自定义图片目录：`~/.config/carbon-don/avatars/*.{png,jpg,jpeg,webp}`（启动时自动同步到平台永久 CDN）
 *  3. 内置定制暗黑特工头像包：`<repo>/assets/avatars/*.{png,jpg,jpeg,webp}`（同 Carbon Don 画风，启动自动托管到 CDN）
 *  4. 兜底：若平台不支持本机资产托管且无自定义 URL，回退内置公开 URL 列表
 *
 * 入场时优先从当前在场小弟未占用的头像中随机抽取，退场自动归还池子。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import type { AvatarAssetFile } from '../transports/types.ts';

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

const BOT_SEEDS = [
  'silicon-alpha',
  'silicon-bravo',
  'silicon-cyber',
  'silicon-delta',
  'silicon-echo',
  'silicon-flux',
  'silicon-ghost',
  'silicon-hyper',
  'silicon-ion',
  'silicon-jimi',
  'silicon-kilo',
  'silicon-laser',
  'silicon-matrix',
  'silicon-neon',
  'silicon-orbit',
  'silicon-pulse',
  'silicon-quark',
  'silicon-rover',
  'silicon-spark',
  'silicon-turbo',
  'silicon-ultra',
  'silicon-volt',
  'silicon-warp',
  'silicon-zero',
] as const;

const DARK_BGS = ['1e293b', '1f2937', '1e1b4b', '172554', '1c1917', '18181b'] as const;

export const DEFAULT_AVATAR_POOL: readonly string[] = BOT_SEEDS.map((seed, idx) => {
  const bg = DARK_BGS[idx % DARK_BGS.length]!;
  return `https://api.dicebear.com/9.x/bottts/png?seed=${encodeURIComponent(seed)}&size=256&backgroundColor=${bg}`;
});

export const BUNDLED_AVATARS_DIR = resolve(import.meta.dirname, '../../assets/avatars');
export const BUNDLED_PROVIDERS_DIR = resolve(import.meta.dirname, '../../assets/providers');

function scanImageDir(dir: string): AvatarAssetFile[] {
  if (!existsSync(dir)) return [];
  try {
    return readdirSync(dir)
      .filter((name) => !name.startsWith('.') && IMAGE_EXTS.has(extname(name).toLowerCase()))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((name) => ({
        key: basename(name, extname(name)),
        path: join(dir, name),
      }));
  } catch {
    return [];
  }
}

/** 发现本机头像文件：优先 `~/.config/carbon-don/avatars/`，否则使用内置 `assets/avatars/`。 */
export function listLocalAvatarFiles(opts: {
  homeDir?: string;
  bundledDir?: string;
}): AvatarAssetFile[] {
  if (opts.homeDir) {
    const userFiles = scanImageDir(join(opts.homeDir, 'avatars'));
    if (userFiles.length) return userFiles;
  }
  return scanImageDir(opts.bundledDir ?? BUNDLED_AVATARS_DIR);
}

/** 发现 Provider 品牌图标（如 claude.png / agy.png）：内置 `assets/providers/` 为底，允许 `~/.config/carbon-don/providers/` 按同名覆盖或追加。 */
export function listLocalProviderIcons(opts: {
  homeDir?: string;
  bundledDir?: string;
}): AvatarAssetFile[] {
  const byKey = new Map<string, AvatarAssetFile>();
  for (const f of scanImageDir(opts.bundledDir ?? BUNDLED_PROVIDERS_DIR)) {
    byKey.set(f.key.toLowerCase(), { ...f, key: f.key.toLowerCase() });
  }
  if (opts.homeDir) {
    for (const f of scanImageDir(join(opts.homeDir, 'providers'))) {
      byKey.set(f.key.toLowerCase(), { ...f, key: f.key.toLowerCase() });
    }
  }
  return [...byKey.values()];
}

export function loadCustomAvatarUrls(opts: {
  homeDir?: string;
  envUrls?: string[];
}): string[] {
  const custom: string[] = [];

  if (opts.envUrls?.length) {
    for (const u of opts.envUrls) {
      const t = u.trim();
      if (/^https?:\/\//i.test(t)) custom.push(t);
    }
  }

  if (opts.homeDir) {
    const file = join(opts.homeDir, 'avatars.txt');
    if (existsSync(file)) {
      try {
        for (const raw of readFileSync(file, 'utf8').split('\n')) {
          const line = raw.trim();
          if (!line || line.startsWith('#')) continue;
          if (/^https?:\/\//i.test(line)) custom.push(line);
        }
      } catch {
        /* 忽略读文件失败 */
      }
    }
  }

  return [...new Set(custom)];
}

export function loadAvatarPool(opts: {
  homeDir?: string;
  envUrls?: string[];
  syncedUrls?: string[];
}): string[] {
  const custom = loadCustomAvatarUrls(opts);
  if (custom.length) return custom;
  if (opts.syncedUrls?.length) return [...new Set(opts.syncedUrls)];
  return [...DEFAULT_AVATAR_POOL];
}

export const AVATAR_KEY_EMOJI: Readonly<Record<string, string>> = {
  'agy-01-peace': '✨',
  'agy-02-coding': '💻',
  'agy-03-coffee': '☕',
  'agy-04-detective': '🔍',
  'agy-05-music': '🎧',
  'agy-06-sleepy': '🌙',
  'claude-01-tome': '📖',
  'claude-02-typing': '💡',
  'claude-03-tea': '🍵',
  'claude-04-review': '📝',
  'claude-05-clawd': '🦀',
  'claude-06-approve': '🌻',
};

export function resolveAvatarEmoji(key?: string): string | undefined {
  const normalized = key?.trim().toLowerCase();
  if (!normalized) return undefined;
  return AVATAR_KEY_EMOJI[normalized];
}

export function resolveEmojiForAvatarUrl(
  entries: readonly { key: string; url: string }[],
  avatarUrl?: string,
): string | undefined {
  if (!avatarUrl || !entries.length) return undefined;
  const hit = entries.find((e) => e.url === avatarUrl);
  return hit ? resolveAvatarEmoji(hit.key) : undefined;
}

export function filterAvatarPoolByProvider(
  entries: readonly { key: string; url: string }[],
  providerId?: string,
): string[] {
  if (!entries.length) return [];
  const prefix = providerId?.trim().toLowerCase();
  if (prefix) {
    const matched = entries.filter((e) => {
      const k = e.key.toLowerCase();
      return k.startsWith(`${prefix}-`) || k.startsWith(`${prefix}_`);
    });
    if (matched.length) {
      return [...new Set(matched.map((e) => e.url))];
    }
  }
  return [...new Set(entries.map((e) => e.url))];
}

export function pickRandomAvatar(
  usedUrls: Set<string>,
  pool: readonly string[],
  rand: () => number = Math.random,
): string | undefined {
  if (!pool.length) return undefined;
  const available = pool.filter((u) => !usedUrls.has(u));
  const candidates = available.length ? available : pool;
  const idx = Math.floor(rand() * candidates.length) % candidates.length;
  return candidates[idx];
}
