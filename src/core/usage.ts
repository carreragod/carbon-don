/**
 * 终端底栏上下文与额度快照解析与格式化（无外部依赖）：
 *  - 兼容 agy statusline（`ctx ███░░░░░ 32% (330k/1M) │ 5h ████████ 97% (2h33m) │ week █████░░░ 68% (5d15h)`）
 *  - 兼容 Claude Code statusline（`... | Opus 5.5/high | ctx 68% | 5h 91%/2h27m | 7d 66%/4d3h`）
 *  - 统一口径：`contextUsedPct` 永远为「已用%」（Claude 底栏的剩余%自动换算为 100 - remaining），
 *    `fiveHour` / `weekly` 为「剩余%」+ 重置倒计时。
 *  - 未开启自定义状态栏或抓不到任何字段时静默返回 undefined，不报错、不刷噪。
 */
import type { UsageSnapshot, UsageWindowSnapshot } from '../transports/types.ts';

// eslint-disable-next-line no-control-regex
const ANSI_RE = /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><~]/g;

const CTX_USED_EXPLICIT_RE = /\bctx\b[^\d%]*\bused\b[^\d%]*(\d{1,3})%(?:\s*\(([^)]+)\))?/i;
const CTX_RE = /\bctx\b[\s:█▓▒░⣿⣾⣽⣻⢿⡿⣟⣯]*(\d{1,3})%(?:\s*\(([^)]+)\))?/i;
const FIVE_HOUR_RE =
  /\b5h\b[\s:█▓▒░⣿⣾⣽⣻⢿⡿⣟⣯]*(\d{1,3})%(?:\s*(?:\(([^)]+)\)|\/\s*([0-9a-zA-Z<>]+)))?/i;
const WEEKLY_RE =
  /\b(?:week|7d)\b[\s:█▓▒░⣿⣾⣽⣻⢿⡿⣟⣯]*(\d{1,3})%(?:\s*(?:\(([^)]+)\)|\/\s*([0-9a-zA-Z<>]+)))?/i;

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function parseWindow(re: RegExp, text: string): UsageWindowSnapshot | undefined {
  const m = re.exec(text);
  if (!m?.[1]) return undefined;
  const pct = Number(m[1]);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return undefined;
  const resetIn = (m[2] || m[3])?.trim() || undefined;
  return {
    remainingPct: clampPct(pct),
    ...(resetIn ? { resetIn } : {}),
  };
}

export function parseUsageFromScreen(
  screenTail: string,
  providerId?: string,
): UsageSnapshot | undefined {
  if (!screenTail) return undefined;
  const lines = screenTail
    .replace(ANSI_RE, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return undefined;

  const isClaude = providerId?.toLowerCase() === 'claude';
  const candidates = lines.slice(-8).reverse();

  for (const line of candidates) {
    let contextUsedPct: number | undefined;
    let contextTokens: string | undefined;
    let fiveHour: UsageWindowSnapshot | undefined;
    let weekly: UsageWindowSnapshot | undefined;

    const segs = line.split(/[|│]/).map((s) => s.trim());
    const scanTargets = segs.length > 1 ? [...segs, line] : [line];

    for (const seg of scanTargets) {
      if (contextUsedPct === undefined) {
        const expUsed = CTX_USED_EXPLICIT_RE.exec(seg);
        if (expUsed?.[1]) {
          const pct = Number(expUsed[1]);
          if (pct >= 0 && pct <= 100) {
            contextUsedPct = clampPct(pct);
            contextTokens = expUsed[2]?.trim() || undefined;
          }
        } else {
          const m = CTX_RE.exec(seg);
          if (m?.[1]) {
            const pct = Number(m[1]);
            if (pct >= 0 && pct <= 100) {
              const hasTokens = Boolean(m[2]?.trim());
              const hasBar = /[█▓▒░⣿⣾⣽⣻⢿⡿⣟⣯]/.test(seg);
              contextUsedPct = isClaude && !hasTokens && !hasBar ? clampPct(100 - pct) : clampPct(pct);
              contextTokens = m[2]?.trim() || undefined;
            }
          }
        }
      }

      if (!fiveHour) {
        fiveHour = parseWindow(FIVE_HOUR_RE, seg);
      }
      if (!weekly) {
        weekly = parseWindow(WEEKLY_RE, seg);
      }
    }

    if (contextUsedPct !== undefined || fiveHour || weekly) {
      return {
        ...(contextUsedPct !== undefined ? { contextUsedPct } : {}),
        ...(contextTokens ? { contextTokens } : {}),
        ...(fiveHour ? { fiveHour } : {}),
        ...(weekly ? { weekly } : {}),
      };
    }
  }

  return undefined;
}

function ctxDot(usedPct: number): string {
  if (usedPct >= 85) return '🔴';
  if (usedPct >= 65) return '🟡';
  return '🟢';
}

function remDot(remPct: number): string {
  if (remPct < 20) return '🔴';
  if (remPct < 40) return '🟡';
  return '🟢';
}

/** 单行紧凑摘要（适用于正式答复卡片 Footer 与 /crew 列表）。 */
export function formatUsageCompact(usage?: UsageSnapshot): string {
  if (!usage) return '';
  const parts: string[] = [];
  if (usage.contextUsedPct !== undefined) {
    parts.push(`${ctxDot(usage.contextUsedPct)}ctx ${usage.contextUsedPct}%`);
  }
  if (usage.fiveHour) {
    const r = usage.fiveHour.resetIn ? `(${usage.fiveHour.resetIn})` : '';
    parts.push(`${remDot(usage.fiveHour.remainingPct)}5h剩${usage.fiveHour.remainingPct}%${r}`);
  }
  if (usage.weekly) {
    const r = usage.weekly.resetIn ? `(${usage.weekly.resetIn})` : '';
    parts.push(`${remDot(usage.weekly.remainingPct)}7d剩${usage.weekly.remainingPct}%${r}`);
  }
  return parts.join(' · ');
}

/** 详细额度行（适用于 /keys 遥控面板顶部）。 */
export function formatUsageDetailLine(usage?: UsageSnapshot): string {
  if (!usage) return '';
  const parts: string[] = [];
  if (usage.contextUsedPct !== undefined) {
    const tok = usage.contextTokens ? ` (${usage.contextTokens})` : '';
    parts.push(`${ctxDot(usage.contextUsedPct)} 上下文 **${usage.contextUsedPct}%**${tok}`);
  }
  if (usage.fiveHour) {
    const r = usage.fiveHour.resetIn ? ` \`${usage.fiveHour.resetIn}\`` : '';
    parts.push(`${remDot(usage.fiveHour.remainingPct)} 5h剩 **${usage.fiveHour.remainingPct}%**${r}`);
  }
  if (usage.weekly) {
    const r = usage.weekly.resetIn ? ` \`${usage.weekly.resetIn}\`` : '';
    parts.push(`${remDot(usage.weekly.remainingPct)} 7d剩 **${usage.weekly.remainingPct}%**${r}`);
  }
  return parts.length ? `📊 额度：${parts.join(' · ')}` : '';
}
