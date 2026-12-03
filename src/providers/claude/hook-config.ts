/**
 * Claude Code 全局 Hook 安装/卸载：对发现的每个配置目录（~/.claude、~/.claude-team、
 * 自定义 CLAUDE_CONFIG_DIR……）的 settings.json 分别幂等处理，绝不碰用户原有其他 hooks 与字段。
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { backupAndWriteJson, formatHookCommand, loadJsonObject } from '../hook-fs.ts';
import type { HookInstallContext, HookInstallReport } from '../types.ts';
import { resolveClaudeConfigDirs } from './config-dirs.ts';

type ClaudeHookHandler = { type: 'command'; command: string; timeout?: number };
type ClaudeMatcherGroup = { matcher?: string; hooks: ClaudeHookHandler[] };
type ClaudeHooksMap = Record<string, ClaudeMatcherGroup[]>;

const OUR_CMD_RE = /carbon-don-hook\.sh['"]?\s+--provider\s+claude(?:\s|$)/;
export const CLAUDE_OBSERVE_EVENTS = [
  'SessionStart',
  'UserPromptSubmit',
  'PreToolUse',
  'PostToolUse',
  'Notification',
  'Stop',
  'StopFailure',
  'SessionEnd',
] as const;

/** PreToolUse 仅拦截 AskUserQuestion，既能在弹窗前秒收完整题目选项，又避免常规工具调用多一次 Hook 子进程开销。 */
const EVENT_MATCHERS: Partial<Record<(typeof CLAUDE_OBSERVE_EVENTS)[number], string>> = {
  PreToolUse: 'AskUserQuestion',
};

function stripOurs(hooks: ClaudeHooksMap): ClaudeHooksMap {
  const out: ClaudeHooksMap = {};
  for (const [event, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) {
      out[event] = groups;
      continue;
    }
    const kept: ClaudeMatcherGroup[] = [];
    for (const g of groups) {
      if (!g || typeof g !== 'object' || !Array.isArray(g.hooks)) {
        kept.push(g);
        continue;
      }
      const rest = g.hooks.filter((h) => !OUR_CMD_RE.test(h?.command ?? ''));
      if (rest.length) kept.push(rest.length === g.hooks.length ? g : { ...g, hooks: rest });
    }
    if (kept.length) out[event] = kept;
  }
  return out;
}

function installInto(configDir: string, hookScriptPath: string): HookInstallReport {
  const path = join(configDir, 'settings.json');
  const doc = loadJsonObject(path);
  if (!doc) {
    return { providerId: 'claude', path, action: 'skipped', note: '文件不是合法 JSON，未修改' };
  }
  const existed = existsSync(path);
  const rawHooks = doc.hooks;
  if (rawHooks !== undefined && (typeof rawHooks !== 'object' || rawHooks === null || Array.isArray(rawHooks))) {
    return { providerId: 'claude', path, action: 'skipped', note: 'hooks 字段不是对象，未修改' };
  }
  const current = (rawHooks ?? {}) as ClaudeHooksMap;
  const before = JSON.stringify(current);

  const next = stripOurs(current);
  const command = formatHookCommand(hookScriptPath, 'claude');
  for (const event of CLAUDE_OBSERVE_EVENTS) {
    const groups = Array.isArray(next[event]) ? next[event]! : [];
    const matcher = EVENT_MATCHERS[event];
    const entry: ClaudeMatcherGroup = matcher
      ? { matcher, hooks: [{ type: 'command', command, timeout: 5 }] }
      : { hooks: [{ type: 'command', command, timeout: 5 }] };
    next[event] = [...groups, entry];
  }

  if (JSON.stringify(next) === before) {
    return { providerId: 'claude', path, action: 'unchanged' };
  }
  doc.hooks = next;
  backupAndWriteJson(path, doc);
  return { providerId: 'claude', path, action: existed ? 'updated' : 'created' };
}

function uninstallFrom(configDir: string): HookInstallReport {
  const path = join(configDir, 'settings.json');
  if (!existsSync(path)) return { providerId: 'claude', path, action: 'unchanged' };
  const doc = loadJsonObject(path);
  if (!doc) {
    return { providerId: 'claude', path, action: 'skipped', note: '文件不是合法 JSON，未修改' };
  }
  const rawHooks = doc.hooks;
  if (!rawHooks || typeof rawHooks !== 'object' || Array.isArray(rawHooks)) {
    return { providerId: 'claude', path, action: 'unchanged' };
  }
  const current = rawHooks as ClaudeHooksMap;
  const before = JSON.stringify(current);
  const next = stripOurs(current);
  if (JSON.stringify(next) === before) {
    return { providerId: 'claude', path, action: 'unchanged' };
  }
  if (Object.keys(next).length) doc.hooks = next;
  else delete doc.hooks;
  backupAndWriteJson(path, doc);
  return { providerId: 'claude', path, action: 'removed' };
}

export function installClaudeHook(ctx: HookInstallContext): HookInstallReport[] {
  return resolveClaudeConfigDirs(ctx.env).map((dir) => installInto(dir, ctx.hookScriptPath));
}

export function uninstallClaudeHook(ctx: HookInstallContext): HookInstallReport[] {
  return resolveClaudeConfigDirs(ctx.env).map((dir) => uninstallFrom(dir));
}
