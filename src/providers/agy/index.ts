/** agy（Antigravity CLI）Provider 适配器入口。 */
import { homedir } from 'node:os';
import { join } from 'node:path';
import { COMMON_NAV_SHORTCUTS } from '../shortcuts.ts';
import type { AgentProvider, ProviderShortcut } from '../types.ts';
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
    description: '切模型',
    tone: 'secondary',
    group: 'primary',
    tmuxKeys: ['M-m'],
    aliases: ['alt-m', 'alt+m', 'm-m', 'model'],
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
  detect: detectAgy,
  normalizeHook: normalizeAgyHook,
  pollTranscript: pollAgyTranscript,
  fetchHistory: fetchAgyHistory,
  resolveNativeSession: ({ agentPid, env }) => resolveAgySessionByPidAsync(agentPid, env),
  installHook: installAgyHook,
  uninstallHook: uninstallAgyHook,
  globalSkillDirs: (env = process.env) => [join(env.HOME || homedir(), '.gemini', 'config', 'skills')],
  dismissQuestionEscCount: (questionCount) => Math.max(1, questionCount),
  inspectModelState: inspectAgyModelState,
  buildSwitchModelCommand: buildAgySwitchModelCommand,
  buildSwitchEffortCommand: buildAgySwitchEffortCommand,
  warmModelCatalog: warmAgyModelCatalog,
};
