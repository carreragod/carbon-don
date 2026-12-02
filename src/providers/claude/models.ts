/**
 * Claude Code 模型与思考强度适配器：
 *  - 提供标准别名（Opus / Sonnet / Haiku / Default），并读取会话所属配置目录（`~/.claude` 或
 *    `~/.claude-team` 等，由 transcriptPath 反推）的 settings.json 中的型号展示名与默认强度；
 *  - 从终端状态栏（如 `Opus 5.5/high`）或会话 `.jsonl` 识别当前模型与思考强度；
 *  - 构造 `/model <alias>` 与 `/effort <level>` TUI 热切换命令。
 */
import { existsSync, openSync, readFileSync, readSync, closeSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ModelFamilyOption, ModelStateSnapshot } from '../types.ts';
import { claudeConfigDirFromEnv, claudeConfigDirFromTranscript } from './config-dirs.ts';

// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;
const CLAUDE_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
const CLAUDE_HAIKU_EFFORTS = ['low', 'medium', 'high'] as const;
const VALID_EFFORTS = new Set<string>(['low', 'medium', 'high', 'xhigh', 'max', 'auto']);
const STATUS_SEG_RE =
  /^(?:Claude\s+)?(Opus|Sonnet|Haiku)(?:\s+[\d.]+)?(?:\s*\([^)]*\))?(?:\s*\/\s*(low|medium|high|xhigh|max|auto))?$/i;
const BANNER_RE =
  /(?:Claude\s+)?(Opus|Sonnet|Haiku)(?:\s+[\d.]+)?(?:\s*\([^)]*\))?\s+with\s+(low|medium|high|xhigh|max|auto)\s+effort/i;

type ClaudeSettingsPartial = {
  model?: string;
  effortLevel?: string;
  modelSettings?: Record<string, { effortLevel?: string }>;
};

/** 会话所属配置目录：优先由 transcriptPath 反推，其次 CLAUDE_CONFIG_DIR，缺省 ~/.claude。 */
export function resolveClaudeSettingsPath(
  env: NodeJS.ProcessEnv = process.env,
  transcriptPath?: string,
): string {
  const configDir = claudeConfigDirFromTranscript(transcriptPath) ?? claudeConfigDirFromEnv(env);
  return join(configDir, 'settings.json');
}

export function readClaudeSettings(
  env: NodeJS.ProcessEnv = process.env,
  transcriptPath?: string,
): ClaudeSettingsPartial {
  const path = resolveClaudeSettingsPath(env, transcriptPath);
  if (!existsSync(path)) return {};
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as ClaudeSettingsPartial)
      : {};
  } catch {
    return {};
  }
}

function prettifyModelKey(key: string): string {
  // claude-opus-5-5 -> Claude Opus 5.5
  const m = /^claude-(opus|sonnet|haiku)-(\d+)-(\d+)/i.exec(key);
  if (m) {
    const tier = m[1]![0]!.toUpperCase() + m[1]!.slice(1).toLowerCase();
    return `Claude ${tier} ${m[2]}.${m[3]}`;
  }
  return key;
}

export function listClaudeModelFamilies(
  env: NodeJS.ProcessEnv = process.env,
  settings: ClaudeSettingsPartial = readClaudeSettings(env),
): ModelFamilyOption[] {
  const settingKeys = Object.keys(settings.modelSettings ?? {});

  const opusKey = settingKeys.find((k) => /opus/i.test(k));
  const sonnetKey = settingKeys.find((k) => /sonnet/i.test(k));
  const haikuKey = settingKeys.find((k) => /haiku/i.test(k));

  return [
    {
      id: 'opus',
      label: opusKey ? prettifyModelKey(opusKey) : 'Claude Opus',
      description: '深度架构与复杂推理（/model opus）',
      efforts: CLAUDE_EFFORTS,
      defaultEffort: 'high',
    },
    {
      id: 'sonnet',
      label: sonnetKey ? prettifyModelKey(sonnetKey) : 'Claude Sonnet',
      description: '均衡速度与质量（/model sonnet）',
      efforts: CLAUDE_EFFORTS,
      defaultEffort: 'high',
    },
    {
      id: 'haiku',
      label: haikuKey ? prettifyModelKey(haikuKey) : 'Claude Haiku',
      description: '轻量极速（/model haiku）',
      efforts: CLAUDE_HAIKU_EFFORTS,
      defaultEffort: 'medium',
    },
    {
      id: 'default',
      label: 'Default（账号默认）',
      description: '恢复账号默认模型（/model default）',
      efforts: CLAUDE_EFFORTS,
      defaultEffort: 'high',
    },
  ];
}

function readLastClaudeModelFromTranscript(transcriptPath?: string): string | undefined {
  if (!transcriptPath || !existsSync(transcriptPath)) return undefined;
  try {
    const size = statSync(transcriptPath).size;
    if (!size) return undefined;
    const readLen = Math.min(size, 65536);
    const buf = Buffer.alloc(readLen);
    const fd = openSync(transcriptPath, 'r');
    try {
      readSync(fd, buf, 0, readLen, size - readLen);
    } finally {
      closeSync(fd);
    }
    const text = buf.toString('utf8');
    const matches = [...text.matchAll(/"model"\s*:\s*"(claude-[^"]+)"/gi)];
    return matches[matches.length - 1]?.[1];
  } catch {
    return undefined;
  }
}

function matchFamilyId(text: string): 'opus' | 'sonnet' | 'haiku' | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('opus')) return 'opus';
  if (lower.includes('sonnet')) return 'sonnet';
  if (lower.includes('haiku')) return 'haiku';
  return undefined;
}

export function detectClaudeModelFromScreen(
  screenTail: string,
  families: readonly ModelFamilyOption[],
): {
  currentModelLabel?: string;
  currentFamilyId?: string;
  currentEffort?: string;
} | null {
  const lines = screenTail
    .replace(ANSI_RE, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .reverse();

  let detectedLabel: string | undefined;
  let detectedFamilyId: string | undefined;
  let detectedEffort: string | undefined;

  for (const line of lines.slice(0, 14)) {
    // 状态栏（cl / clt 的 statusline-command.sh 同格式）：~/repo | main | Opus 5.5/high | ctx 90%
    // 1M 上下文时 display_name 形如 "Opus 5.5 (1M context)"
    const segs = line.split(/[|│]/).map((s) => s.trim());
    for (const seg of segs) {
      const m = STATUS_SEG_RE.exec(seg);
      if (m) {
        const famId = m[1]!.toLowerCase();
        const fam = families.find((f) => f.id === famId);
        return {
          currentModelLabel: seg.split('/')[0]?.trim() || fam?.label,
          currentFamilyId: fam?.id ?? famId,
          currentEffort: m[2]?.toLowerCase() ?? detectedEffort,
        };
      }
    }

    // 启动横幅：Opus 5.5 with high effort · Claude Ultra
    const banner = BANNER_RE.exec(line);
    if (banner) {
      const famId = banner[1]!.toLowerCase();
      const fam = families.find((f) => f.id === famId);
      return {
        currentModelLabel: banner[0].replace(/\s+with\s+\w+\s+effort$/i, '').trim() || fam?.label,
        currentFamilyId: fam?.id ?? famId,
        currentEffort: detectedEffort ?? banner[2]!.toLowerCase(),
      };
    }

    // 兜底匹配刚执行的 `/effort` / `/model` 终端回显
    if (!detectedEffort) {
      const effM = /effort(?:\s+level)?\s+(?:set\s+to|is)\s+(low|medium|high|xhigh|max|auto)\b/i.exec(
        line,
      );
      if (effM?.[1]) detectedEffort = effM[1].toLowerCase();
    }
    if (!detectedFamilyId) {
      const modM = /(?:set\s+model\s+to|switched\s+to)\s+([^\n]+)/i.exec(line);
      if (modM?.[1]) {
        const famId = matchFamilyId(modM[1]);
        if (famId) {
          detectedFamilyId = famId;
          detectedLabel = families.find((f) => f.id === famId)?.label ?? modM[1].trim();
        }
      }
    }
  }

  if (detectedLabel || detectedFamilyId || detectedEffort) {
    return {
      currentModelLabel: detectedLabel,
      currentFamilyId: detectedFamilyId,
      currentEffort: detectedEffort,
    };
  }
  return null;
}

export async function inspectClaudeModelState(ctx: {
  paneId: string;
  screenTail: string;
  transcriptPath?: string;
  env?: NodeJS.ProcessEnv;
}): Promise<ModelStateSnapshot> {
  const settings = readClaudeSettings(ctx.env, ctx.transcriptPath);
  const families = listClaudeModelFamilies(ctx.env, settings);

  const fromScreen = detectClaudeModelFromScreen(ctx.screenTail, families);
  let currentFamilyId = fromScreen?.currentFamilyId;
  let currentModelLabel = fromScreen?.currentModelLabel;
  let currentEffort = fromScreen?.currentEffort;
  let currentModelId: string | undefined;

  if (!currentFamilyId) {
    const transcriptModel = readLastClaudeModelFromTranscript(ctx.transcriptPath) ?? settings.model;
    if (transcriptModel) {
      currentModelId = transcriptModel;
      currentFamilyId = matchFamilyId(transcriptModel);
      currentModelLabel =
        families.find((f) => f.id === currentFamilyId)?.label ?? prettifyModelKey(transcriptModel);
    }
  }

  if (!currentEffort) {
    // 按 modelSettings 匹配对应型号的默认 effortLevel，否则回退全局 effortLevel
    const matchedSettingKey = currentFamilyId
      ? Object.keys(settings.modelSettings ?? {}).find((k) =>
          k.toLowerCase().includes(currentFamilyId!),
        )
      : undefined;
    const rawEff =
      (matchedSettingKey ? settings.modelSettings?.[matchedSettingKey]?.effortLevel : undefined) ??
      settings.effortLevel;
    if (rawEff && VALID_EFFORTS.has(rawEff.toLowerCase())) {
      currentEffort = rawEff.toLowerCase();
    }
  }

  const matchedFamily = families.find((f) => f.id === currentFamilyId);
  const availableEfforts = matchedFamily?.efforts ?? CLAUDE_EFFORTS;

  return {
    currentModelLabel,
    currentFamilyId,
    currentModelId,
    currentEffort,
    models: families,
    availableEfforts,
    supportsModelSwitch: true,
    supportsEffortSwitch: true,
  };
}

export function buildClaudeSwitchModelCommand(args: { family: ModelFamilyOption }): string | null {
  const id = args.family.id.trim();
  return id ? `/model ${id}` : null;
}

export function buildClaudeSwitchEffortCommand(effort: string): string | null {
  const clean = effort.trim().toLowerCase();
  if (!VALID_EFFORTS.has(clean)) return null;
  return `/effort ${clean}`;
}
