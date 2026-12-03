/** 供各 Provider hook 安装器复用的 JSON 安全备份与写入工具。 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function loadJsonObject(path: string): Record<string, unknown> | null {
  if (!existsSync(path)) return {};
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function backupAndWriteJson(path: string, doc: Record<string, unknown>): void {
  if (existsSync(path)) {
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    copyFileSync(path, `${path}.bak-carbon-don-${stamp}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
  }
  writeFileSync(path, JSON.stringify(doc, null, 2) + '\n', 'utf8');
}

/** 构造安全的 Hook 命令行：仅当脚本路径含空白或 shell 元字符时加单引号，保持常规路径向后兼容。 */
export function formatHookCommand(hookScriptPath: string, providerId: string): string {
  const needsQuote = /[\s'"$`\\]/.test(hookScriptPath);
  const cmd = needsQuote ? `'${hookScriptPath.replace(/'/g, "'\\''")}'` : hookScriptPath;
  return `${cmd} --provider ${providerId}`;
}
