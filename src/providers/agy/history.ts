/**
 * agy 原生会话增量读取：
 *   ~/.gemini/antigravity-cli/brain/<conversationId>/.system_generated/logs/transcript.jsonl
 *
 * 当紧凑版 transcript.jsonl 的 truncated_fields 含 "content" 时，按 step_index
 * 回读同目录的 transcript_full.jsonl 拿回未截断正文。
 */
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import type { ChatEntry, PromptQuestion, TranscriptPollResult, TranscriptRef } from '../types.ts';

const execFileAsync = promisify(execFile);
import {
  findRecordsByStepIndex,
  readIncremental,
  readTailLines,
  type StreamCursor,
} from '../transcript-io.ts';

type AgyRecord = {
  step_index?: number;
  source?: string;
  type?: string;
  status?: string;
  created_at?: string;
  thinking?: string;
  content?: string;
  tool_calls?: { name?: string; args?: Record<string, unknown> }[];
  truncated_fields?: string[];
};

const TOOL_ARG_KEYS: Record<string, string> = {
  run_command: 'CommandLine',
  read_file: 'Path',
  write_file: 'Path',
  edit_file: 'Path',
  search_web: 'query',
};

export function resolveAgyTranscript(
  ref: TranscriptRef,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  if (ref.transcriptPath && existsSync(ref.transcriptPath)) return ref.transcriptPath;
  if (ref.sessionId) {
    const base = join(env.HOME || homedir(), '.gemini', 'antigravity-cli', 'brain', ref.sessionId);
    const compact = join(base, '.system_generated', 'logs', 'transcript.jsonl');
    if (existsSync(compact)) return compact;
    const full = join(base, '.system_generated', 'logs', 'transcript_full.jsonl');
    if (existsSync(full)) return full;
  }
  return null;
}

const AGY_FD_UUID_RE =
  /antigravity-cli\/(?:presence|conversations)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(?:lock|db)$/i;

/** 从 macOS `lsof -Fn -p <pid>` 输出中提取打开的绝对文件路径（跳过 socket / pipe）。 */
export function parseLsofPaths(raw: string): string[] {
  const paths: string[] = [];
  for (const line of raw.split('\n')) {
    if (line.startsWith('n') && line.length > 1) {
      const p = line.slice(1).trim();
      if (p.startsWith('/')) paths.push(p);
    }
  }
  return paths;
}

function listOpenPathsByPid(agentPid: number): string[] {
  if (process.platform === 'darwin') {
    try {
      const out = execFileSync('lsof', ['-Fn', '-p', String(agentPid)], {
        encoding: 'utf8',
        timeout: 2500,
        maxBuffer: 4 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return parseLsofPaths(out);
    } catch {
      return [];
    }
  }

  const fdDir = `/proc/${agentPid}/fd`;
  let entries: string[];
  try {
    entries = readdirSync(fdDir);
  } catch {
    return [];
  }
  const paths: string[] = [];
  for (const name of entries) {
    try {
      paths.push(readlinkSync(join(fdDir, name)));
    } catch {
      /* fd 可能瞬时关闭，跳过 */
    }
  }
  return paths;
}

async function listOpenPathsByPidAsync(agentPid: number): Promise<string[]> {
  if (process.platform === 'darwin') {
    try {
      const { stdout } = await execFileAsync('lsof', ['-Fn', '-p', String(agentPid)], {
        encoding: 'utf8',
        timeout: 2500,
        maxBuffer: 4 * 1024 * 1024,
      });
      return parseLsofPaths(stdout);
    } catch {
      return [];
    }
  }
  return listOpenPathsByPid(agentPid);
}

/** 异步版 PID → agy 原生会话反查：macOS 下异步调 lsof，不阻塞事件循环。 */
export async function resolveAgySessionByPidAsync(
  agentPid: number | undefined,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ sessionId: string; transcriptPath?: string } | null> {
  if (!agentPid || agentPid <= 1) return null;
  for (const target of await listOpenPathsByPidAsync(agentPid)) {
    const m = AGY_FD_UUID_RE.exec(target);
    if (m?.[1]) {
      const sessionId = m[1];
      const transcriptPath =
        resolveAgyTranscript({ paneId: '', sessionId }, env) ?? undefined;
      return { sessionId, transcriptPath };
    }
  }
  return null;
}

/**
 * 通过 Linux `/proc/<pid>/fd` 或 macOS `lsof -Fn -p <pid>` 精准反查正在运行的 agy 进程对应的 conversationId 与 transcript 路径。
 * 即使该 agy 在装 hook 之前就已启动、或者同目录开了多个 agy，也能 100% 精确命中不串线。
 */
export function resolveAgySessionByPid(
  agentPid: number | undefined,
  env: NodeJS.ProcessEnv = process.env,
): { sessionId: string; transcriptPath?: string } | null {
  if (!agentPid || agentPid <= 1) return null;
  for (const target of listOpenPathsByPid(agentPid)) {
    const m = AGY_FD_UUID_RE.exec(target);
    if (m?.[1]) {
      const sessionId = m[1];
      const transcriptPath =
        resolveAgyTranscript({ paneId: '', sessionId }, env) ?? undefined;
      return { sessionId, transcriptPath };
    }
  }
  return null;
}

export function extractAgyUserRequests(raw: string): string[] {
  const matches = [...raw.matchAll(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/g)]
    .map((m) => (m[1] ?? '').trim())
    .filter(Boolean);
  if (matches.length) return matches;
  // 跳过纯系统消息
  if (/^\s*<SYSTEM_MESSAGE>/i.test(raw)) return [];
  const trimmed = raw.trim();
  return trimmed ? [trimmed] : [];
}

export function extractAgyUserRequest(raw: string): string {
  return extractAgyUserRequests(raw).join('\n\n');
}

function summarizeAgyTool(call: { name?: string; args?: Record<string, unknown> }): string {
  const name = call.name || 'tool';
  const args = call.args;
  if (!args || typeof args !== 'object') return name;
  const preferred = TOOL_ARG_KEYS[name];
  let val = preferred && typeof args[preferred] === 'string' ? args[preferred] : undefined;
  if (!val) {
    for (const v of Object.values(args)) {
      if (typeof v === 'string' && v.trim()) {
        val = v;
        break;
      }
    }
  }
  if (!val) return name;
  const oneLine = val.replace(/\s+/g, ' ').trim();
  const clipped = oneLine.length > 80 ? `${oneLine.slice(0, 79)}…` : oneLine;
  return `${name}(${clipped})`;
}

function summarizeAgyToolResult(raw: string): { text: string; isError: boolean } | null {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^(Created At|Completed At|Log output):/i.test(l));
  if (!lines.length) return null;

  const joined = lines.join('\n');
  const exitMatch = /Command exited with code (\d+)/i.exec(joined);
  const exitCode = exitMatch ? Number(exitMatch[1]) : undefined;
  const isError =
    (exitCode !== undefined && exitCode !== 0) ||
    /Encountered error|Error:|TypeError:|SyntaxError:|FAIL\b/i.test(lines[0] ?? '');

  if (exitCode !== undefined) {
    const outIdx = lines.findIndex((l) => /^Command output:/i.test(l));
    const detail = outIdx >= 0 ? lines.slice(outIdx + 1).find((l) => l && !/^>/.test(l)) : undefined;
    const base = `exit ${exitCode}`;
    const combined = detail ? `${base} · ${detail}` : base;
    return {
      text: combined.length > 100 ? `${combined.slice(0, 99)}…` : combined,
      isError,
    };
  }

  const first = lines[0]!;
  return {
    text: first.length > 100 ? `${first.slice(0, 99)}…` : first,
    isError,
  };
}

function summarizeThinking(raw: string): string {
  const oneLine = raw.replace(/\s+/g, ' ').trim();
  return oneLine.length > 140 ? `${oneLine.slice(0, 139)}…` : oneLine;
}

function parseAgyAskQuestions(args: Record<string, unknown> | undefined): PromptQuestion[] {
  const raw = args?.questions;
  if (!Array.isArray(raw)) return [];
  const out: PromptQuestion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const question = typeof obj.question === 'string' ? obj.question.trim() : '';
    if (!question) continue;
    const rawOpts = Array.isArray(obj.options) ? obj.options : [];
    const options = rawOpts
      .map((o) => {
        if (typeof o === 'string' && o.trim()) return { label: o.trim() };
        if (o && typeof o === 'object') {
          const rec = o as Record<string, unknown>;
          const label = typeof rec.label === 'string' ? rec.label.trim() : '';
          const description = typeof rec.description === 'string' ? rec.description.trim() : undefined;
          if (label) return { label, ...(description ? { description } : {}) };
        }
        return null;
      })
      .filter((x): x is { label: string; description?: string } => Boolean(x));
    if (!options.length) continue;
    out.push({
      question,
      multiSelect: Boolean(obj.is_multi_select ?? obj.multiSelect),
      options,
    });
  }
  return out;
}

export async function parseAgyLines(lines: string[], transcriptFile?: string): Promise<ChatEntry[]> {
  const parsed: AgyRecord[] = [];
  const needFull = new Set<number>();

  for (const line of lines) {
    if (!line.trim()) continue;
    let rec: AgyRecord;
    try {
      rec = JSON.parse(line) as AgyRecord;
    } catch {
      continue;
    }
    parsed.push(rec);
    if (
      typeof rec.step_index === 'number' &&
      Array.isArray(rec.truncated_fields) &&
      rec.truncated_fields.includes('content') &&
      (rec.type === 'PLANNER_RESPONSE' || rec.type === 'USER_INPUT')
    ) {
      needFull.add(rec.step_index);
    }
  }

  const fullRecords =
    needFull.size && transcriptFile
      ? await findRecordsByStepIndex(join(dirname(transcriptFile), 'transcript_full.jsonl'), needFull)
      : new Map<number, Record<string, unknown>>();

  const out: ChatEntry[] = [];
  for (const rec of parsed) {
    const full = typeof rec.step_index === 'number' ? fullRecords.get(rec.step_index) : undefined;
    const content =
      typeof full?.content === 'string'
        ? full.content
        : typeof rec.content === 'string'
          ? rec.content
          : '';
    const ts = typeof rec.created_at === 'string' ? rec.created_at : undefined;

    if (rec.type === 'USER_INPUT' && rec.source === 'USER_EXPLICIT') {
      for (const text of extractAgyUserRequests(content)) {
        out.push({ role: 'user', text, ...(ts ? { ts } : {}) });
      }
      continue;
    }

    if (rec.type === 'PLANNER_RESPONSE' && rec.source === 'MODEL') {
      const thinking = typeof rec.thinking === 'string' ? summarizeThinking(rec.thinking) : '';
      if (thinking) {
        out.push({ role: 'thinking', text: thinking, ...(ts ? { ts } : {}) });
      }
      const calls = Array.isArray(rec.tool_calls) ? rec.tool_calls : [];
      const hasTools = calls.length > 0;
      const trimmed = content.trim();
      const askCall = calls.find((c) => c.name === 'ask_question');
      const askQuestions = askCall ? parseAgyAskQuestions(askCall.args) : [];

      if (trimmed && !askQuestions.length) {
        out.push({
          role: 'assistant',
          text: trimmed,
          isFinal: !hasTools,
          ...(ts ? { ts } : {}),
        });
      }
      for (const call of calls) {
        if (call.name === 'ask_question' && askQuestions.length) {
          out.push({
            role: 'question',
            text: trimmed,
            questions: askQuestions,
            ...(ts ? { ts } : {}),
          });
          continue;
        }
        const label = summarizeAgyTool(call);
        out.push({ role: 'tool', text: label, toolLabel: label, ...(ts ? { ts } : {}) });
      }
      continue;
    }

    if (rec.type === 'GENERIC' && rec.source === 'MODEL' && content.trim()) {
      const res = summarizeAgyToolResult(content);
      if (res) {
        out.push({
          role: 'tool_result',
          text: res.text,
          isError: res.isError,
          ...(ts ? { ts } : {}),
        });
      }
    }
  }

  return out;
}

export async function pollAgyTranscript(
  ref: TranscriptRef,
  cursor: unknown,
  env: NodeJS.ProcessEnv = process.env,
): Promise<TranscriptPollResult | null> {
  if (!ref.sessionId && !ref.transcriptPath) return null;
  const file = resolveAgyTranscript(ref, env);
  if (!file) return null;

  const read = await readIncremental(file, cursor as StreamCursor | undefined);
  if (!read) return null;
  if (read.fresh || !read.lines.length) {
    return { nextCursor: read.cursor, entries: [], source: file };
  }

  const entries = await parseAgyLines(read.lines, file);
  return { nextCursor: read.cursor, entries, source: file };
}

export async function fetchAgyHistory(
  ref: TranscriptRef,
  limit: number,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ entries: ChatEntry[]; source?: string }> {
  const file = resolveAgyTranscript(ref, env);
  if (!file) return { entries: [] };
  const lines = await readTailLines(file, Math.max(limit * 16, 400));
  const entries = (await parseAgyLines(lines, file)).filter(
    (e) => e.role === 'user' || (e.role === 'assistant' && e.isFinal !== false),
  );
  return { entries: entries.slice(-limit), source: file };
}
