/**
 * 通用 JSONL 会话文件读取工具（不含任何 Provider 私有格式）。
 */
import { createReadStream } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { createInterface } from 'node:readline';

const MAX_TAIL_BYTES = 4 * 1024 * 1024;

export type StreamCursor = { file: string; offset: number };

export type IncrementalRead = {
  cursor: StreamCursor;
  lines: string[];
  /** 首次见到该文件或文件被截断：调用方应仅记录游标、不回放历史 */
  fresh: boolean;
};

export async function readTailLines(path: string, maxLines: number): Promise<string[]> {
  let size: number;
  try {
    size = (await stat(path)).size;
  } catch {
    return [];
  }
  if (size === 0) return [];

  const start = Math.max(0, size - MAX_TAIL_BYTES);
  const length = size - start;

  const fh = await open(path, 'r');
  let text: string;
  try {
    const buf = Buffer.alloc(length);
    await fh.read(buf, 0, length, start);
    text = buf.toString('utf8');
  } finally {
    await fh.close();
  }

  const lines = text.split('\n');
  if (start > 0 && lines.length) lines.shift();
  return lines.filter((l) => l.trim().length > 0).slice(-maxLines);
}

export async function readIncremental(
  file: string,
  cursor: StreamCursor | undefined,
): Promise<IncrementalRead | null> {
  let size: number;
  try {
    size = (await stat(file)).size;
  } catch {
    return null;
  }

  const sameFile = cursor?.file === file;
  if (!sameFile || cursor === undefined || cursor.offset > size) {
    return { cursor: { file, offset: size }, lines: [], fresh: true };
  }
  if (cursor.offset === size) {
    return { cursor, lines: [], fresh: false };
  }

  const length = size - cursor.offset;
  const fh = await open(file, 'r');
  let text: string;
  try {
    const buf = Buffer.alloc(length);
    await fh.read(buf, 0, length, cursor.offset);
    text = buf.toString('utf8');
  } finally {
    await fh.close();
  }

  const lastNewline = text.lastIndexOf('\n');
  if (lastNewline < 0) {
    return { cursor, lines: [], fresh: false };
  }

  const complete = text.slice(0, lastNewline);
  const consumed = Buffer.byteLength(text.slice(0, lastNewline + 1), 'utf8');

  return {
    cursor: { file, offset: cursor.offset + consumed },
    lines: complete.split('\n').filter((l) => l.trim().length > 0),
    fresh: false,
  };
}

/**
 * 流式扫描大 JSONL（如 transcript_full.jsonl），按目标 step_index 集合提取完整记录，
 * 避免一次性把几十 MB 的完整日志读进内存。
 */
export async function findRecordsByStepIndex(
  file: string,
  wanted: Set<number>,
): Promise<Map<number, Record<string, unknown>>> {
  const found = new Map<number, Record<string, unknown>>();
  if (!wanted.size) return found;
  try {
    await stat(file);
  } catch {
    return found;
  }

  const rl = createInterface({
    input: createReadStream(file, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  try {
    for await (const line of rl) {
      if (!line.trim()) continue;
      // 快速前缀预筛，跳过不含目标 step_index 的巨型行
      const m = /"step_index"\s*:\s*(\d+)/.exec(line.slice(0, 200));
      if (!m) continue;
      const idx = Number(m[1]);
      if (!wanted.has(idx)) continue;
      try {
        found.set(idx, JSON.parse(line) as Record<string, unknown>);
      } catch {
        /* 忽略损坏行 */
      }
      if (found.size >= wanted.size) break;
    }
  } finally {
    rl.close();
  }
  return found;
}
