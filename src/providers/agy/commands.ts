/**
 * agy（Antigravity CLI）内置斜杠命令清单与本地 Skills 扫描。
 *  - 内置命令（/compact、/new、/plan 等）直接由 Provider 提供，无需用户手动注册；
 *  - 本地 Skills 扫描 `~/.gemini/config/skills/*\/SKILL.md` 与 `<cwd>/.gemini/skills/*\/SKILL.md`。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { AgentSlashCommand } from '../types.ts';

export const AGY_SLASH_COMMANDS: readonly AgentSlashCommand[] = [
  { command: '/compact', emoji: '🗜️', description: '压缩上下文，释放窗口空间', source: 'builtin' },
  { command: '/new', emoji: '✨', description: '开启新对话，清空当前上下文', source: 'builtin' },
  { command: '/plan', emoji: '📋', description: '切换规划模式', source: 'builtin' },
  { command: '/boost', emoji: '🚀', description: '深度思考与严谨验证模式', source: 'builtin' },
  { command: '/goal', emoji: '🎯', description: '长程自主目标模式', source: 'builtin' },
  { command: '/grill-me', emoji: '🎤', description: '交互式访谈对齐方案细节', source: 'builtin' },
  { command: '/learn', emoji: '📝', description: '总结经验并持久化规则', source: 'builtin' },
  { command: '/schedule', emoji: '⏰', description: '设置定时任务或提醒', source: 'builtin' },
  { command: '/teamwork', emoji: '🤝', description: '启动多智能体协作', source: 'builtin' },
  { command: '/help', emoji: '❓', description: '查看全部可用斜杠命令', source: 'builtin' },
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

function scanAgySkillsDir(skillsRoot: string, out: AgentSlashCommand[], seen: Set<string>): void {
  if (!existsSync(skillsRoot)) return;
  let entries: string[];
  try {
    entries = readdirSync(skillsRoot).sort();
  } catch {
    return;
  }
  for (const name of entries) {
    if (name.startsWith('.')) continue;
    const skillFile = join(skillsRoot, name, 'SKILL.md');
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

export function discoverAgySlashCommands(ctx: {
  cwd?: string;
  transcriptPath?: string;
  env?: NodeJS.ProcessEnv;
}): AgentSlashCommand[] {
  const out: AgentSlashCommand[] = [];
  const seen = new Set<string>();
  const home = ctx.env?.HOME || homedir();
  if (ctx.cwd) {
    scanAgySkillsDir(join(ctx.cwd, '.gemini', 'skills'), out, seen);
  }
  scanAgySkillsDir(join(home, '.gemini', 'config', 'skills'), out, seen);
  return out;
}
