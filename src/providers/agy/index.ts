/** agy（Antigravity CLI）Provider 适配器入口。 */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { COMMON_NAV_SHORTCUTS } from '../shortcuts.ts';
import type { AgentProvider, ProviderShortcut } from '../types.ts';
import { AGY_SLASH_COMMANDS, discoverAgySlashCommands } from './commands.ts';
import { detectAgy } from './detect.ts';
import { fetchAgyHistory, pollAgyTranscript, resolveAgySessionByPidAsync } from './history.ts';
import { installAgyHook, uninstallAgyHook } from './hook-config.ts';
import {
  buildAgySwitchEffortCommand,
  buildAgySwitchModelCommand,
  inspectAgyModelState,
  warmAgyModelCatalog,
} from './models.ts';
import { normalizeAgyHook } from './normalize.ts';

const AGY_HEAVY_LEN = 400;

/** 读取 agy 的 queuedMessages 配置（缺省为 'queue'，此时 Alt+M = 立即发送 send-immediately）。 */
export function readAgyQueuedMessagesMode(
  env: NodeJS.ProcessEnv = process.env,
): 'queue' | 'send-immediately' {
  try {
    const file = join(env.HOME || homedir(), '.gemini', 'antigravity-cli', 'settings.json');
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { queuedMessages?: unknown };
    if (raw.queuedMessages === 'send-immediately') return 'send-immediately';
  } catch {
    /* 配置文件不存在或解析失败时按默认 queue 模式处理 */
  }
  return 'queue';
}

export function formatAgyInput(
  text: string,
  opts?: { immediate?: boolean },
  env: NodeJS.ProcessEnv = process.env,
): { keys: string; enter: boolean; enterDelayMs: number; submitKeys?: readonly string[] } {
  const normalized = text.replace(/\r\n?/g, '\n');
  const keys = normalized || text;
  const heavy = keys.includes('\n') || keys.length > AGY_HEAVY_LEN;
  const enterDelayMs = heavy ? 300 : 150;
  if (opts?.immediate && readAgyQueuedMessagesMode(env) !== 'send-immediately') {
    return { keys, enter: true, enterDelayMs, submitKeys: ['M-m'] };
  }
  return { keys, enter: true, enterDelayMs };
}

const AGY_SHORTCUTS: readonly ProviderShortcut[] = [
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
    id: 'alt_m',
    label: 'Alt+M',
    description: '立即发送/切排队',
    tone: 'secondary',
    group: 'primary',
    tmuxKeys: ['M-m'],
    aliases: ['alt-m', 'alt+m', 'm-m', 'immediate', 'send-now', 'model'],
  },
  {
    id: 'shift_tab',
    label: 'S-Tab',
    description: '切模式',
    tone: 'secondary',
    group: 'primary',
    tmuxKeys: ['BTab'],
    aliases: ['shift-tab', 'shift+tab', 's-tab', 'btab', 'mode'],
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

export const agyProvider: AgentProvider = {
  id: 'agy',
  displayName: 'agy',
  emoji: '🔵',
  roleColor: 0x58a6ff,
  shortcuts: AGY_SHORTCUTS,
  slashCommands: AGY_SLASH_COMMANDS,
  discoverSlashCommands: discoverAgySlashCommands,
  detect: detectAgy,
  normalizeHook: normalizeAgyHook,
  pollTranscript: pollAgyTranscript,
  fetchHistory: fetchAgyHistory,
  resolveNativeSession: ({ agentPid, env }) => resolveAgySessionByPidAsync(agentPid, env),
  installHook: installAgyHook,
  uninstallHook: uninstallAgyHook,
  globalSkillDirs: (env = process.env) => [join(env.HOME || homedir(), '.gemini', 'config', 'skills')],
  formatInput: (text, opts) => formatAgyInput(text, opts),
  dismissQuestionEscCount: (questionCount) => Math.max(1, questionCount),
  inspectModelState: inspectAgyModelState,
  buildSwitchModelCommand: buildAgySwitchModelCommand,
  buildSwitchEffortCommand: buildAgySwitchEffortCommand,
  warmModelCatalog: warmAgyModelCatalog,
};
