/** Claude Code Provider 适配器入口（同时适配 cl = ~/.claude 与 clt = CLAUDE_CONFIG_DIR=~/.claude-team）。 */
import { join } from 'node:path';
import { COMMON_NAV_SHORTCUTS } from '../shortcuts.ts';
import type { AgentProvider, ProviderShortcut } from '../types.ts';
import { CLAUDE_SLASH_COMMANDS, discoverClaudeSlashCommands } from './commands.ts';
import { resolveClaudeConfigDirs } from './config-dirs.ts';
import { detectClaude } from './detect.ts';
import {
  fetchClaudeHistory,
  pollClaudeTranscript,
  resolveClaudeSessionByPidAsync,
  resolveClaudeTranscript,
} from './history.ts';
import { installClaudeHook, uninstallClaudeHook } from './hook-config.ts';
import {
  buildClaudeSwitchEffortCommand,
  buildClaudeSwitchModelCommand,
  inspectClaudeModelState,
} from './models.ts';
import { normalizeClaudeHook } from './normalize.ts';

/** 多行 / 长文本走 bracketed paste，Claude Code 需要稍长时间吞下粘贴内容后再回车，否则回车可能被吃掉。 */
const PASTE_ENTER_DELAY_MS = 400;
const PASTE_HEAVY_LEN = 400;

export function formatClaudeInput(text: string): { keys: string; enter: boolean; enterDelayMs: number } {
  const normalized = text.replace(/\r\n?/g, '\n').replace(/\s+$/, '');
  const keys = normalized || text;
  const heavy = keys.includes('\n') || keys.length > PASTE_HEAVY_LEN;
  return { keys, enter: true, enterDelayMs: heavy ? PASTE_ENTER_DELAY_MS : 150 };
}

const CLAUDE_SHORTCUTS: readonly ProviderShortcut[] = [
  {
    id: 'esc',
    label: 'Esc',
    description: '中断生成',
    tone: 'danger',
    group: 'primary',
    tmuxKeys: ['Escape'],
    aliases: ['esc', 'escape', 'stop'],
  },
  {
    id: 'shift_tab',
    label: 'S-Tab',
    description: '切权限模式',
    tone: 'secondary',
    group: 'primary',
    tmuxKeys: ['BTab'],
    aliases: ['shift-tab', 'shift+tab', 's-tab', 'btab', 'mode'],
  },
  {
    id: 'ctrl_o',
    label: 'Ctrl+O',
    description: '展开详情',
    tone: 'secondary',
    group: 'primary',
    tmuxKeys: ['C-o'],
    aliases: ['ctrl-o', 'ctrl+o', 'c-o'],
  },
  {
    id: 'ctrl_c',
    label: 'Ctrl+C',
    description: '强制中断',
    tone: 'danger',
    group: 'primary',
    tmuxKeys: ['C-c'],
    aliases: ['ctrl-c', 'ctrl+c', 'c-c'],
  },
  ...COMMON_NAV_SHORTCUTS,
];

export const claudeProvider: AgentProvider = {
  id: 'claude',
  displayName: 'Claude Code',
  emoji: '🟠',
  roleColor: 0xfb6f5f,
  shortcuts: CLAUDE_SHORTCUTS,
  slashCommands: CLAUDE_SLASH_COMMANDS,
  discoverSlashCommands: discoverClaudeSlashCommands,
  detect: detectClaude,
  normalizeHook: normalizeClaudeHook,
  pollTranscript: pollClaudeTranscript,
  fetchHistory: fetchClaudeHistory,
  resolveNativeSession: async ({ paneId, agentPid, cwd, allowCwdFallback, env }) => {
    // 严格模式也能凭 PID 精准命中 cl / clt 会话（/proc/<pid>/environ + sessions/<pid>.json 或 fd）
    const byPid = await resolveClaudeSessionByPidAsync(agentPid, env);
    if (byPid) return byPid;
    if (!allowCwdFallback) return null;
    const transcriptPath = resolveClaudeTranscript({ paneId, cwd }, env, { strict: false });
    return transcriptPath ? { transcriptPath } : null;
  },
  installHook: installClaudeHook,
  uninstallHook: uninstallClaudeHook,
  globalSkillDirs: (env) => resolveClaudeConfigDirs(env).map((d) => join(d, 'skills')),
  formatInput: formatClaudeInput,
  dismissQuestionEscCount: () => 1,
  inspectModelState: inspectClaudeModelState,
  buildSwitchModelCommand: buildClaudeSwitchModelCommand,
  buildSwitchEffortCommand: buildClaudeSwitchEffortCommand,
};
