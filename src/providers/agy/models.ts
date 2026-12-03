/**
 * agy（Antigravity CLI）模型与思考强度适配器：
 *  - 通过 `agy models` 动态获取当前账号可用模型并按系列分组（带 5 分钟内存缓存）；
 *  - 从终端状态栏 / transcript.jsonl / settings.json 识别当前模型与思考强度；
 *  - 构造经实测可静默生效的 `/model <id>` 与 `/effort <level>` TUI 切换命令。
 */
import { execFile } from 'node:child_process';
import { existsSync, openSync, readFileSync, readSync, closeSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { ModelFamilyOption, ModelStateSnapshot } from '../types.ts';

const execFileAsync = promisify(execFile);

const EFFORT_ORDER = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
const EFFORT_RANK = new Map<string, number>(EFFORT_ORDER.map((e, i) => [e, i]));
const EFFORT_SUFFIX_RE = /^(.+?)\s*\((low|medium|high|xhigh|max)\)$/i;
// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;

export type RawAgyModel = {
  id: string;
  label: string;
};

const CATALOG_CACHE_TTL_MS = 15 * 60_000;
let catalogCache: { raw: RawAgyModel[]; families: ModelFamilyOption[]; at: number } | null = null;
let inflightCatalog: Promise<{ raw: RawAgyModel[]; families: ModelFamilyOption[] }> | null = null;

function stripTerminalNoise(raw: string): string {
  // 去掉 ANSI 颜色码，并处理 spinner 的 \r 覆盖（保留每行最后一个 \r 之后的内容）
  return raw
    .replace(ANSI_RE, '')
    .split('\n')
    .map((line) => {
      const parts = line.split('\r');
      return parts[parts.length - 1] ?? '';
    })
    .join('\n');
}

export function parseAgyModelsOutput(output: string): RawAgyModel[] {
  const clean = stripTerminalNoise(output);
  const items: RawAgyModel[] = [];
  const seen = new Set<string>();

  for (const rawLine of clean.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    // TTY 输出为 `<id>  +<label>`，非 TTY 管道输出为 `<id>\t<label>`
    const m = /^([a-z0-9][a-z0-9._-]{2,})(?:\t+|\s{2,})(.+)$/.exec(line);
    if (!m) continue;
    const id = m[1]!.trim();
    const label = m[2]!.trim();
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    items.push({ id, label });
  }
  return items;
}

function slugFamilyId(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function effortDisplayName(effort: string): string {
  switch (effort) {
    case 'low':
      return 'Low';
    case 'medium':
      return 'Med';
    case 'high':
      return 'High';
    case 'xhigh':
      return 'XHigh';
    case 'max':
      return 'Max';
    default:
      return effort;
  }
}

export function groupAgyModels(raw: readonly RawAgyModel[]): ModelFamilyOption[] {
  const families: ModelFamilyOption[] = [];
  const byFamilyKey = new Map<
    string,
    { id: string; label: string; variantIds: Record<string, string>; efforts: string[] }
  >();

  for (const item of raw) {
    const m = EFFORT_SUFFIX_RE.exec(item.label);
    if (m) {
      const baseLabel = m[1]!.trim();
      const effort = m[2]!.toLowerCase();
      const key = baseLabel.toLowerCase();
      let bucket = byFamilyKey.get(key);
      if (!bucket) {
        bucket = {
          id: slugFamilyId(baseLabel) || item.id,
          label: baseLabel,
          variantIds: {},
          efforts: [],
        };
        byFamilyKey.set(key, bucket);
        families.push(bucket as unknown as ModelFamilyOption);
      }
      bucket.variantIds[effort] = item.id;
      if (!bucket.efforts.includes(effort)) {
        bucket.efforts.push(effort);
      }
    } else {
      families.push({
        id: item.id,
        label: item.label,
        description: '固定推理预算',
        efforts: [],
        variantIds: { default: item.id },
      });
    }
  }

  return families.map((f) => {
    if (!f.efforts.length) return f;
    const sortedEfforts = [...f.efforts].sort(
      (a, b) => (EFFORT_RANK.get(a) ?? 99) - (EFFORT_RANK.get(b) ?? 99),
    );
    const defaultEffort = sortedEfforts.includes('high')
      ? 'high'
      : sortedEfforts.includes('medium')
        ? 'medium'
        : sortedEfforts[0];
    return {
      ...f,
      efforts: sortedEfforts,
      defaultEffort,
      description: `档位：${sortedEfforts.map(effortDisplayName).join(' / ')}`,
    };
  });
}

async function fetchAgyCatalog(
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ raw: RawAgyModel[]; families: ModelFamilyOption[] }> {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_CACHE_TTL_MS) {
    return { raw: catalogCache.raw, families: catalogCache.families };
  }
  if (inflightCatalog) return inflightCatalog;

  inflightCatalog = (async () => {
    try {
      const { stdout } = await execFileAsync('agy', ['models'], {
        timeout: 15_000,
        maxBuffer: 1024 * 1024,
        env,
      });
      const raw = parseAgyModelsOutput(stdout);
      if (raw.length) {
        const families = groupAgyModels(raw);
        catalogCache = { raw, families, at: Date.now() };
        return { raw, families };
      }
    } catch {
      /* 失败时回退上次缓存或空列表 */
    }
    return catalogCache
      ? { raw: catalogCache.raw, families: catalogCache.families }
      : { raw: [], families: [] };
  })().finally(() => {
    inflightCatalog = null;
  });

  return inflightCatalog;
}

/** 后台静默预热模型列表缓存，确保首次打开 /keys 遥控面板秒开不等待。 */
export function warmAgyModelCatalog(): void {
  void fetchAgyCatalog().catch(() => {});
}

/** 仅供测试清理模型目录缓存。 */
export function resetAgyModelCatalogCache(): void {
  catalogCache = null;
  inflightCatalog = null;
}

function readLastModelIdFromTranscript(transcriptPath?: string): string | undefined {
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
    const matches = [...text.matchAll(/"model"\s*:\s*"([^"]+)"/g)];
    return matches[matches.length - 1]?.[1];
  } catch {
    return undefined;
  }
}

function readSettingsDefaultModel(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const home = env.HOME || homedir();
  const settingsPath = join(home, '.gemini', 'antigravity-cli', 'settings.json');
  if (!existsSync(settingsPath)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(settingsPath, 'utf8')) as { model?: unknown };
    return typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model.trim() : undefined;
  } catch {
    return undefined;
  }
}

function matchModelFromLabelOrId(
  query: string,
  raw: readonly RawAgyModel[],
  families: readonly ModelFamilyOption[],
): {
  currentModelLabel?: string;
  currentFamilyId?: string;
  currentModelId?: string;
  currentEffort?: string;
  availableEfforts?: readonly string[];
} | null {
  const q = query.trim();
  if (!q) return null;
  const qLower = q.toLowerCase();

  // 1. 精确匹配 model id 或完整 label
  const exactRaw = raw.find(
    (r) => r.id.toLowerCase() === qLower || r.label.toLowerCase() === qLower,
  );
  if (exactRaw) {
    const em = EFFORT_SUFFIX_RE.exec(exactRaw.label);
    if (em) {
      const baseLabel = em[1]!.trim();
      const effort = em[2]!.toLowerCase();
      const fam = families.find((f) => f.label.toLowerCase() === baseLabel.toLowerCase());
      return {
        currentModelLabel: fam?.label ?? baseLabel,
        currentFamilyId: fam?.id,
        currentModelId: exactRaw.id,
        currentEffort: effort,
        availableEfforts: fam?.efforts ?? [],
      };
    }
    const fam = families.find(
      (f) => f.id.toLowerCase() === exactRaw.id.toLowerCase() || f.label.toLowerCase() === exactRaw.label.toLowerCase(),
    );
    return {
      currentModelLabel: fam?.label ?? exactRaw.label,
      currentFamilyId: fam?.id ?? exactRaw.id,
      currentModelId: exactRaw.id,
      currentEffort: undefined,
      availableEfforts: fam?.efforts ?? [],
    };
  }

  // 2. 解析形如 "Gemini 4 Neon (XHigh)" 的展示名（即便 agy models 尚未命中缓存）
  const suffixMatch = EFFORT_SUFFIX_RE.exec(q);
  if (suffixMatch) {
    const baseLabel = suffixMatch[1]!.trim();
    const effort = suffixMatch[2]!.toLowerCase();
    const fam = families.find((f) => f.label.toLowerCase() === baseLabel.toLowerCase());
    return {
      currentModelLabel: fam?.label ?? baseLabel,
      currentFamilyId: fam?.id,
      currentModelId: fam?.variantIds?.[effort],
      currentEffort: effort,
      availableEfforts: fam?.efforts ?? ['low', 'medium', 'high'],
    };
  }

  return null;
}

export function detectAgyModelFromScreen(
  screenTail: string,
  raw: readonly RawAgyModel[],
  families: readonly ModelFamilyOption[],
): ReturnType<typeof matchModelFromLabelOrId> {
  const lines = stripTerminalNoise(screenTail)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .reverse();

  // 按长度降序尝试完整匹配已知 variant label（避免短名称误命中）
  const sortedRaw = [...raw].sort((a, b) => b.label.length - a.label.length);

  for (const line of lines.slice(0, 16)) {
    // 优先认底部 statusline 左侧（如 "Gemini 4 Neon (XHigh) │ ctx ..."）或刚切换成功的 "Model set to ..."
    const setMatch = /Model set to\s+(.+)$/i.exec(line);
    if (setMatch?.[1]) {
      const hit = matchModelFromLabelOrId(setMatch[1], raw, families);
      if (hit) return hit;
    }

    const head = line.split(/[│|]/)[0]?.trim() ?? '';
    if (head) {
      for (const item of sortedRaw) {
        if (head.toLowerCase() === item.label.toLowerCase()) {
          return matchModelFromLabelOrId(item.label, raw, families);
        }
      }
      const generic = /^([A-Za-z0-9][A-Za-z0-9 ._-]{2,40})\s*\((low|medium|high|xhigh|max)\)$/i.exec(
        head,
      );
      if (generic) {
        return matchModelFromLabelOrId(`${generic[1]!.trim()} (${generic[2]!})`, raw, families);
      }
    }
  }

  return null;
}

export async function inspectAgyModelState(ctx: {
  paneId: string;
  screenTail: string;
  transcriptPath?: string;
  env?: NodeJS.ProcessEnv;
}): Promise<ModelStateSnapshot> {
  const { raw, families } = await fetchAgyCatalog(ctx.env);

  let detected = detectAgyModelFromScreen(ctx.screenTail, raw, families);
  if (!detected) {
    const transcriptModel = readLastModelIdFromTranscript(ctx.transcriptPath);
    if (transcriptModel) {
      detected = matchModelFromLabelOrId(transcriptModel, raw, families);
    }
  }
  if (!detected) {
    const defaultModel = readSettingsDefaultModel(ctx.env);
    if (defaultModel) {
      detected = matchModelFromLabelOrId(defaultModel, raw, families);
    }
  }

  const availableEfforts =
    detected?.availableEfforts ??
    (detected?.currentFamilyId
      ? (families.find((f) => f.id === detected.currentFamilyId)?.efforts ?? [])
      : ['low', 'medium', 'high']);

  return {
    currentModelLabel: detected?.currentModelLabel,
    currentFamilyId: detected?.currentFamilyId,
    currentModelId: detected?.currentModelId,
    currentEffort: detected?.currentEffort,
    models: families,
    availableEfforts,
    supportsModelSwitch: families.length > 0,
    supportsEffortSwitch: availableEfforts.length > 0,
  };
}

export function buildAgySwitchModelCommand(args: {
  family: ModelFamilyOption;
  effort?: string;
}): string | null {
  const { family, effort } = args;
  if (!family.efforts.length) {
    const id = family.variantIds?.default ?? family.id;
    return id ? `/model ${id}` : null;
  }
  const chosen =
    effort && family.variantIds?.[effort]
      ? effort
      : family.defaultEffort && family.variantIds?.[family.defaultEffort]
        ? family.defaultEffort
        : family.efforts[0];
  const targetId = chosen ? family.variantIds?.[chosen] : undefined;
  return targetId ? `/model ${targetId}` : `/model ${family.id}`;
}

export function buildAgySwitchEffortCommand(effort: string): string | null {
  const clean = effort.trim().toLowerCase();
  if (!EFFORT_RANK.has(clean)) return null;
  return `/effort ${clean}`;
}
