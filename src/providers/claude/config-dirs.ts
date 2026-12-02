/**
 * Claude Code 多配置目录发现（同时覆盖 `cl` = ~/.claude、`clt` = CLAUDE_CONFIG_DIR=~/.claude-team
 * 以及任意自定义 CLAUDE_CONFIG_DIR）。
 *
 * 每个配置目录各自拥有 settings.json / projects/ / sessions/ / skills/，互不相通。
 */
import { existsSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

const PROFILE_DIR_RE = /^\.claude-[^/]+$/;

function userHome(env: NodeJS.ProcessEnv): string {
  return env.HOME || homedir();
}

function expandTilde(p: string, home: string): string {
  if (p === '~') return home;
  if (p.startsWith('~/')) return join(home, p.slice(2));
  return p;
}

function identity(p: string): string {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}

/** 某个进程（或当前环境）实际使用的 Claude 配置目录：CLAUDE_CONFIG_DIR 优先，缺省 ~/.claude。 */
export function claudeConfigDirFromEnv(env: NodeJS.ProcessEnv = process.env): string {
  const home = userHome(env);
  const custom = env.CLAUDE_CONFIG_DIR?.trim();
  return custom ? resolve(expandTilde(custom, home)) : join(home, '.claude');
}

/**
 * 发现本机所有 Claude 配置目录（去重，默认 ~/.claude 永远排第一）：
 *  1. ~/.claude（即使尚不存在，安装 hook 时也以它为默认落点）；
 *  2. env.CLAUDE_CONFIG_DIR（若设置）；
 *  3. $HOME 下存在 settings.json 或 .claude.json 的 ~/.claude-* 目录（如 ~/.claude-team）。
 * 软链到同一真实目录的条目只保留首个。
 */
export function resolveClaudeConfigDirs(env: NodeJS.ProcessEnv = process.env): string[] {
  const home = userHome(env);
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (p: string) => {
    const abs = resolve(p);
    const id = identity(abs);
    if (seen.has(id)) return;
    seen.add(id);
    out.push(abs);
  };

  // 允许通过 CARBON_DON_CLAUDE_DIRS 显式指定要接入的 Claude 配置目录（冒号或逗号分隔），排除废弃目录
  const explicit = env.CARBON_DON_CLAUDE_DIRS?.trim();
  if (explicit) {
    for (const part of explicit.split(/[:,]/)) {
      const trimmed = part.trim();
      if (trimmed) add(expandTilde(trimmed, home));
    }
    if (out.length) return out;
  }

  add(join(home, '.claude'));
  if (env.CLAUDE_CONFIG_DIR?.trim()) add(claudeConfigDirFromEnv(env));

  let names: string[] = [];
  try {
    names = readdirSync(home).filter((n) => PROFILE_DIR_RE.test(n)).sort();
  } catch {
    /* HOME 不可读 */
  }
  for (const name of names) {
    const dir = join(home, name);
    try {
      if (!statSync(dir).isDirectory()) continue;
    } catch {
      continue;
    }
    if (existsSync(join(dir, 'settings.json')) || existsSync(join(dir, '.claude.json'))) add(dir);
  }
  return out;
}

/** 所有配置目录下的 projects/ 根（会话 .jsonl 所在处）。 */
export function claudeProjectsRoots(env: NodeJS.ProcessEnv = process.env): string[] {
  return resolveClaudeConfigDirs(env).map((d) => join(d, 'projects'));
}

/**
 * 由会话文件路径反推所属配置目录：
 *   <configDir>/projects/<cwd-slug>/<sessionId>.jsonl
 *   <configDir>/projects/<cwd-slug>/<sessionId>/subagents/agent-x.jsonl
 */
export function claudeConfigDirFromTranscript(transcriptPath: string | undefined): string | undefined {
  if (!transcriptPath) return undefined;
  let cur = dirname(resolve(transcriptPath));
  for (let i = 0; i < 6; i++) {
    const parent = dirname(cur);
    if (parent === cur) return undefined;
    if (basename(parent) === 'projects') return dirname(parent);
    cur = parent;
  }
  return undefined;
}
