/**
 * agy 全局 Hook 安装/卸载（~/.gemini/config/hooks.json）。
 *
 * 严格遵循 agy hooks.json 规范：
 *  - 顶层 key 为命名 hook（这里独占 "carbon-don"，绝不碰其他命名 hook）；
 *  - SessionStart / PreInvocation / Stop 为平铺数组；
 *  - PostToolUse 为带 matcher 的分组数组。
 */
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { backupAndWriteJson, formatHookCommand, loadJsonObject } from '../hook-fs.ts';
import type { HookInstallContext, HookInstallReport } from '../types.ts';

const HOOK_KEY = 'carbon-don';

function hooksPath(env: NodeJS.ProcessEnv = process.env): string {
  return join(env.HOME || homedir(), '.gemini', 'config', 'hooks.json');
}

export function installAgyHook(ctx: HookInstallContext): HookInstallReport {
  const path = hooksPath(ctx.env);
  const doc = loadJsonObject(path);
  if (!doc) {
    return { providerId: 'agy', path, action: 'skipped', note: '文件不是合法 JSON，未修改' };
  }
  const existed = existsSync(path);
  const command = formatHookCommand(ctx.hookScriptPath, 'agy');
  const handler = { type: 'command', command, timeout: 5 };

  const spec = {
    enabled: true,
    SessionStart: [handler],
    PreInvocation: [handler],
    PostToolUse: [{ matcher: '*', hooks: [handler] }],
    Stop: [handler],
  };

  const before = JSON.stringify(doc[HOOK_KEY]);
  if (JSON.stringify(spec) === before) {
    return { providerId: 'agy', path, action: 'unchanged' };
  }
  doc[HOOK_KEY] = spec;
  backupAndWriteJson(path, doc);
  return { providerId: 'agy', path, action: existed ? 'updated' : 'created' };
}

export function uninstallAgyHook(ctx: HookInstallContext): HookInstallReport {
  const path = hooksPath(ctx.env);
  if (!existsSync(path)) return { providerId: 'agy', path, action: 'unchanged' };
  const doc = loadJsonObject(path);
  if (!doc) {
    return { providerId: 'agy', path, action: 'skipped', note: '文件不是合法 JSON，未修改' };
  }
  if (!(HOOK_KEY in doc)) {
    return { providerId: 'agy', path, action: 'unchanged' };
  }
  delete doc[HOOK_KEY];
  backupAndWriteJson(path, doc);
  return { providerId: 'agy', path, action: 'removed' };
}
