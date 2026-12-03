/**
 * 配置加载优先级（高 → 低）：
 *  1. 进程环境变量（process.env）
 *  2. `~/.config/carbon-don/.env.local`（本机敏感/私有覆盖，如 Token、HUB_SECRET、代理）
 *  3. `~/.config/carbon-don/.env`（基础配置；遵循 XDG，可由 CARBON_DON_HOME 覆盖）
 */
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export type Config = {
  homeDir: string;
  discordBotToken: string;
  discordGuildId: string;
  discordChannelId: string;
  allowedUsers: string[];
  hubHost: string;
  hubPort: number;
  hubSecret: string;
  /** 集群本机节点名称（如 hub / laptop；主 Hub 缺省为本机短主机名，工作节点必填或取短主机名） */
  nodeName?: string;
  /** 可选：主 Hub 监听集群 WebSocket 的绑定地址（如 Tailscale IP `100.64.0.10`）；未配置时不开放集群端口 */
  clusterHost?: string;
  /** 主 Hub 集群 WebSocket 端口（默认 7391） */
  clusterPort: number;
  /** 工作节点（`carbon-don node`）主动连接主 Hub 的 WS 地址（如 `ws://100.64.0.10:7391/ws/node`） */
  hubUrl?: string;
  sessionAllowlist: string[];
  avatarBaseUrl?: string;
  avatarPoolUrls: string[];
  httpsProxy?: string;
  reaperIntervalMs: number;
  watcherIntervalMs: number;
  /** 可选：共享协作频道所在服务器 ID（缺省复用 discordGuildId，填独立服务器 ID 可实现跨服完全隔离） */
  collabGuildId?: string;
  /** 可选：共享协作频道 ID（#agent-collab，配置后启用跨人/跨 Bot 协作群） */
  collabChannelId?: string;
  /** 协作群连续自动互 @ 熔断上限（默认 4；0 表示不限轮数） */
  collabMaxHops: number;
  /** 可选：派驻到协作群时的 Role / 展示名前缀（防止双方重名混淆） */
  collabAliasPrefix?: string;
  /** 可选：预置信任的外部 Discord User/Bot ID（逗号分隔；日常无需手填，可在 Discord 点按钮动态信任） */
  collabTrustedPeers: string[];
};

export function resolveHomeDir(env: NodeJS.ProcessEnv = process.env): string {
  if (env.CARBON_DON_HOME?.trim()) return env.CARBON_DON_HOME.trim();
  const xdg = env.XDG_CONFIG_HOME?.trim() || join(env.HOME || homedir(), '.config');
  return join(xdg, 'carbon-don');
}

export function parseEnvFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

export function loadMergedEnv(env: NodeJS.ProcessEnv = process.env): {
  homeDir: string;
  envPath: string;
  localEnvPath: string;
  values: Record<string, string | undefined>;
} {
  const homeDir = resolveHomeDir(env);
  const envPath = join(homeDir, '.env');
  const localEnvPath = join(homeDir, '.env.local');
  const baseValues = existsSync(envPath) ? parseEnvFile(readFileSync(envPath, 'utf8')) : {};
  const localValues = existsSync(localEnvPath)
    ? parseEnvFile(readFileSync(localEnvPath, 'utf8'))
    : {};
  const merged: Record<string, string | undefined> = { ...baseValues, ...localValues };
  for (const [k, v] of Object.entries(env)) {
    if (v !== undefined && v !== '') merged[k] = v;
  }
  return { homeDir, envPath, localEnvPath, values: merged };
}

function splitCsv(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parsePort(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n <= 65535 ? n : fallback;
}

function parseMs(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw.trim());
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const { homeDir, values: v } = loadMergedEnv(env);
  return {
    homeDir,
    discordBotToken: (v.DISCORD_BOT_TOKEN ?? '').trim(),
    discordGuildId: (v.DISCORD_GUILD_ID ?? '').trim(),
    discordChannelId: (v.DISCORD_CHANNEL_ID ?? '').trim(),
    allowedUsers: splitCsv(v.ALLOWED_USERS),
    hubHost: (v.HUB_HOST ?? '127.0.0.1').trim() || '127.0.0.1',
    hubPort: parsePort(v.HUB_PORT, 7390),
    hubSecret: (v.HUB_SECRET ?? '').trim(),
    nodeName: v.NODE_NAME?.trim() || undefined,
    clusterHost: v.CLUSTER_HOST?.trim() || undefined,
    clusterPort: parsePort(v.CLUSTER_PORT, 7391),
    hubUrl: v.HUB_URL?.trim() || undefined,
    sessionAllowlist: splitCsv(v.SESSION_ALLOWLIST),
    avatarBaseUrl: v.AVATAR_BASE_URL?.trim() || undefined,
    avatarPoolUrls: splitCsv(v.AVATAR_POOL_URLS),
    httpsProxy: v.HTTPS_PROXY?.trim() || v.https_proxy?.trim() || undefined,
    reaperIntervalMs: parseMs(v.REAPER_INTERVAL_MS, 30_000),
    watcherIntervalMs: parseMs(v.WATCHER_INTERVAL_MS, 20_000),
    collabGuildId: v.COLLAB_GUILD_ID?.trim() || undefined,
    collabChannelId: v.COLLAB_CHANNEL_ID?.trim() || undefined,
    collabMaxHops: parseNonNegativeInt(v.COLLAB_MAX_HOPS, 4),
    collabAliasPrefix: v.COLLAB_ALIAS_PREFIX?.trim() || undefined,
    collabTrustedPeers: splitCsv(v.COLLAB_TRUSTED_PEERS),
  };
}

export function assertDaemonConfig(cfg: Config): void {
  const missing: string[] = [];
  if (!cfg.discordBotToken) missing.push('DISCORD_BOT_TOKEN');
  if (!cfg.discordGuildId) missing.push('DISCORD_GUILD_ID');
  if (!cfg.discordChannelId) missing.push('DISCORD_CHANNEL_ID');
  if (!cfg.allowedUsers.length) missing.push('ALLOWED_USERS');
  if (!cfg.hubSecret) missing.push('HUB_SECRET');
  if (missing.length) {
    throw new Error(
      `配置缺失（请检查 ${join(cfg.homeDir, '.env')} 或 .env.local）：${missing.join(', ')}`,
    );
  }
}

export function assertNodeConfig(cfg: Config): void {
  const missing: string[] = [];
  if (!cfg.hubUrl) missing.push('HUB_URL');
  if (!cfg.hubSecret) missing.push('HUB_SECRET');
  if (missing.length) {
    throw new Error(
      `节点配置缺失（请检查 ${join(cfg.homeDir, '.env')} 或 .env.local）：${missing.join(', ')}`,
    );
  }
}
