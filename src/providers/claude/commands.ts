/**
 * Claude Code 内置斜杠命令清单与本地自定义命令/Skills 扫描。
 *  - 内置命令（/compact、/clear 等）直接由 Provider 提供，无需用户手动注册；
 *  - 自定义命令扫描 `<configDir>/commands/**\/*.md` 与 `<cwd>/.claude/commands/**\/*.md`；
 *  - Skills 扫描 `<configDir>/skills/*\/SKILL.md` 与 `<cwd>/.claude/skills/*\/SKILL.md`。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { AgentSlashCommand } from '../types.ts';
import { claudeConfigDirFromEnv, claudeConfigDirFromTranscript } from './config-dirs.ts';

export const CLAUDE_SLASH_COMMANDS: readonly AgentSlashCommand[] = [
  { command: '/compact', emoji: '🗜️', description: '压缩上下文，释放窗口空间', source: 'builtin' },
  { command: '/clear', emoji: '🧹', description: '清空当前会话，重开干净上下文', source: 'builtin' },
  { command: '/context', emoji: '📊', description: '查看当前上下文各部分占用', source: 'builtin' },
  { command: '/cost', emoji: '💰', description: '查看本会话 Token 消耗与费用', source: 'builtin' },
  { command: '/plan', emoji: '📋', description: '切换规划模式', source: 'builtin' },
  { command: '/review', emoji: '🔍', description: '审查当前代码变更', source: 'builtin' },
  { command: '/rewind', emoji: '⏪', description: '回退到上一个检查点', source: 'builtin' },
  { command: '/usage', emoji: '📈', description: '查看账号额度使用情况', source: 'builtin' },
  { command: '/status', emoji: 'ℹ️', description: '查看当前会话与配置状态', source: 'builtin' },
  { command: '/memory', emoji: '🧠', description: '查看或管理记忆文件', source: 'builtin' },
  { command: '/resume', emoji: '📂', description: '恢复历史会话', source: 'builtin' },
];

function extractFrontmatterDescription(filePath: string): string | undefined {
  try {
    const raw = readFileSync(filePath, 'utf8').slice(0, 2000);
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
    if (!fm) return undefined;
    const body = fm[1] ?? '';
    const lineMatch = /^description:\s*(.*)$/m.exec(body);
    if (!lineMatch) return undefined;
    let desc = (lineMatch[1] ?? '').trim();
    if (desc === '|' || desc === '>' || desc === '|-' || desc === '>-') {
      const idx = body.indexOf(lineMatch[0]) + lineMatch[0].length;
      const rest = body.slice(idx).split(/\r?\n/);
      const collected: string[] = [];
      for (const l of rest) {
        if (!l.trim()) continue;
        if (!/^[ \t]+/.test(l)) break;
        collected.push(l.trim());
        if (collected.join(' ').length >= 80) break;
      }
      desc = collected.join(' ');
    }
    desc = desc.replace(/^['"]|['"]$/g, '').replace(/\s+/g, ' ').trim();
    if (!desc) return undefined;
    return desc.length > 70 ? `${desc.slice(0, 69)}…` : desc;
  } catch {
    return undefined;
  }
}

function scanCommandMarkdownDir(
  rootDir: string,
  prefixSegments: string[],
  depth: number,
  out: AgentSlashCommand[],
  seen: Set<string>,
): void {
  if (depth > 3 || !existsSync(rootDir)) return;
  let entries: string[];
  try {
    entries = readdirSync(rootDir).sort();
  } catch {
    return;
  }
  for (const name of entries) {
    if (name.startsWith('.')) continue;
    const full = join(rootDir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      scanCommandMarkdownDir(full, [...prefixSegments, name], depth + 1, out, seen);
    } else if (st.isFile() && name.endsWith('.md')) {
      const stem = basename(name, '.md').trim();
      if (!stem || stem.toLowerCase() === 'readme') continue;
      const cmd = `/${[...prefixSegments, stem].join(':')}`;
      const key = cmd.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const desc = extractFrontmatterDescription(full);
      out.push({
        command: cmd,
        emoji: '🧩',
        ...(desc ? { description: desc } : { description: '自定义命令' }),
        source: 'discovered',
      });
    }
  }
}

function scanSkillsDir(
  skillsRoot: string,
  out: AgentSlashCommand[],
  seen: Set<string>,
): void {
  if (!existsSync(skillsRoot)) return;
  let entries: string[];
  try {
    entries = readdirSync(skillsRoot).sort();
  } catch {
    return;
  }
  for (const name of entries) {
    if (name.startsWith('.')) continue;
    const skillDir = join(skillsRoot, name);
    const skillFile = join(skillDir, 'SKILL.md');
    if (!existsSync(skillFile)) continue;
    const cmd = `/${name}`;
    const key = cmd.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const desc = extractFrontmatterDescription(skillFile);
    out.push({
      command: cmd,
      emoji: '🧩',
      ...(desc ? { description: desc } : { description: 'Skill 快捷命令' }),
      source: 'discovered',
    });
  }
}

export function discoverClaudeSlashCommands(ctx: {
  cwd?: string;
  transcriptPath?: string;
  env?: NodeJS.ProcessEnv;
}): AgentSlashCommand[] {
  const out: AgentSlashCommand[] = [];
  const seen = new Set<string>();
  const configDir =
    claudeConfigDirFromTranscript(ctx.transcriptPath) ?? claudeConfigDirFromEnv(ctx.env);

  // 项目级优先，其次全局配置目录
  if (ctx.cwd) {
    scanCommandMarkdownDir(join(ctx.cwd, '.claude', 'commands'), [], 0, out, seen);
    scanSkillsDir(join(ctx.cwd, '.claude', 'skills'), out, seen);
  }
  scanCommandMarkdownDir(join(configDir, 'commands'), [], 0, out, seen);
  scanSkillsDir(join(configDir, 'skills'), out, seen);
  return out;
}
