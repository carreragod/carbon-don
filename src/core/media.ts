/**
 * 媒体与附件工具：
 *  - 入站附件落盘目录（~/.config/carbon-don/media/inbox/YYYYMMDD/）与过期自动清理（默认 7 天）
 *  - 拼装清晰的「图片在: /path」「文件在: /path」注入文本
 *  - 出站文件校验（存在性、常规文件、单文件 ≤ 20MB、单次 ≤ 10 个）
 */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import type { InboundAttachment, OutboundFile } from '../transports/types.ts';

export const MAX_OUTBOUND_FILES = 10;
export const MAX_OUTBOUND_FILE_BYTES = 20 * 1024 * 1024; // Discord 免费上限 20 MiB
export const MAX_CLUSTER_FRAME_RAW_BYTES = 22 * 1024 * 1024; // base64 后约 29.3 MiB，安全低于 32 MiB WS 帧上限

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.avif', '.heic']);

export function isImageFile(name: string, contentType?: string): boolean {
  if (contentType && contentType.toLowerCase().startsWith('image/')) return true;
  return IMAGE_EXTS.has(extname(name || '').toLowerCase());
}

export function inboxRoot(homeDir: string): string {
  return join(homeDir, 'media', 'inbox');
}

export function saveInboundAttachment(
  homeDir: string,
  name: string,
  data: Buffer,
  now = new Date(),
): string {
  const day = now.toISOString().slice(0, 10).replace(/-/g, '');
  const dir = join(inboxRoot(homeDir), day);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const safeName = basename(name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileName = `${Date.now()}-${randomBytes(3).toString('hex')}-${safeName}`;
  const localPath = join(dir, fileName);
  writeFileSync(localPath, data, { mode: 0o600 });
  return localPath;
}

/** 清理超过 retentionDays 天的入站媒体日期目录，避免长期占满磁盘。 */
export function pruneOldInboxMedia(homeDir: string, retentionDays = 7, now = Date.now()): number {
  const root = inboxRoot(homeDir);
  if (!existsSync(root)) return 0;
  const cutoffMs = now - retentionDays * 24 * 60 * 60 * 1000;
  let removed = 0;

  let entries: string[];
  try {
    entries = readdirSync(root);
  } catch {
    return 0;
  }

  for (const name of entries) {
    const full = join(root, name);
    try {
      const st = statSync(full);
      if (st.mtimeMs < cutoffMs) {
        rmSync(full, { recursive: true, force: true });
        removed++;
      }
    } catch {
      /* ignore */
    }
  }
  return removed;
}

/**
 * 将 Discord 入站文字与落盘附件拼装为适合注入给 Claude Code / agy 的清晰文本。
 */
export function formatInboundWithAttachments(
  text: string,
  attachments: InboundAttachment[],
): { text: string; failedNames: string[] } {
  const lines: string[] = [];
  const trimmed = text.trim();
  if (trimmed) lines.push(trimmed);

  const failedNames: string[] = [];
  for (const att of attachments) {
    if (!att.localPath) {
      failedNames.push(att.name || '未命名附件');
      continue;
    }
    const label = att.isImage ? '图片在' : '文件在';
    lines.push(`${label}: ${att.localPath}`);
  }

  // 纯发图/发文件没有任何文字时，补一句简短指引，确保 Agent 直接读取查看
  if (!trimmed && lines.length > 0) {
    const hasImage = attachments.some((a) => a.localPath && a.isImage);
    lines.push(hasImage ? '请直接读取查看以上图片。' : '请直接读取查看以上文件。');
  }

  return { text: lines.join('\n'), failedNames };
}

export type ValidateFilesResult =
  | { ok: true; files: OutboundFile[] }
  | { ok: false; error: string };

/** 校验准备发送到 Discord 的本地文件列表（解析绝对路径、判存在性、判 20MB 与 10 个上限）。 */
export function validateOutboundFiles(paths: string[]): ValidateFilesResult {
  if (!paths.length) return { ok: true, files: [] };
  if (paths.length > MAX_OUTBOUND_FILES) {
    return { ok: false, error: `单次最多发送 ${MAX_OUTBOUND_FILES} 个文件（当前 ${paths.length} 个）` };
  }

  const out: OutboundFile[] = [];
  for (const raw of paths) {
    const abs = resolve(raw.trim());
    if (!existsSync(abs)) {
      return { ok: false, error: `文件不存在：${abs}` };
    }
    let st;
    try {
      st = statSync(abs);
    } catch {
      return { ok: false, error: `无法读取文件信息：${abs}` };
    }
    if (!st.isFile()) {
      return { ok: false, error: `不是普通文件：${abs}` };
    }
    if (st.size > MAX_OUTBOUND_FILE_BYTES) {
      const mb = (st.size / (1024 * 1024)).toFixed(1);
      return { ok: false, error: `文件超过 Discord 20MB 上限（${mb}MB）：${abs}` };
    }
    out.push({ path: abs, name: basename(abs) });
  }
  return { ok: true, files: out };
}

/** 校验内存附件（如远端节点经 WS 透传的 inlineFiles）的数量与单文件大小上限。 */
export function validateInlineFiles(files: OutboundFile[]): ValidateFilesResult {
  if (!files.length) return { ok: true, files: [] };
  if (files.length > MAX_OUTBOUND_FILES) {
    return { ok: false, error: `单次最多发送 ${MAX_OUTBOUND_FILES} 个文件（当前 ${files.length} 个）` };
  }
  for (const f of files) {
    const size =
      typeof f.content === 'string'
        ? Buffer.byteLength(f.content, 'utf8')
        : (f.content?.byteLength ?? 0);
    if (size > MAX_OUTBOUND_FILE_BYTES) {
      const mb = (size / (1024 * 1024)).toFixed(1);
      return { ok: false, error: `文件超过 Discord 20MB 上限（${mb}MB）：${f.name}` };
    }
  }
  return { ok: true, files };
}
