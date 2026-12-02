/**
 * Discord 消息排版工具：
 *  - 2000 字限制智能切片，跨片保持 ``` 代码块闭合；
 *  - 超长内容（> 6000 字）转为 `.md` 附件；
 *  - Webhook 用户名清洗（Discord 禁止 webhook username 含 "discord" / "clyde" 字样）。
 */

export const DISCORD_MAX_CONTENT = 1950;
export const DISCORD_EMBED_MAX = 3900;
export const ATTACHMENT_THRESHOLD = 12000;

/**
 * 清洗 Discord 不支持的 Markdown 语法：
 *  - `[foo.ts](file:///abs/path#L10-L20)` → `` `foo.ts` ``（Discord 不渲染 file:// 协议，原样显示特别乱）
 */
export function cleanDiscordMarkdown(text: string): string {
  return text.replace(/\[([^\]]+)\]\(file:\/\/[^)]+\)/g, '`$1`').trim();
}

export function formatWebhookUsername(emoji: string, alias: string): string {
  // Discord 规则：webhook username 不允许包含 "clyde" 或 "discord"（不区分大小写）
  const safeAlias = alias
    .replace(/discord/gi, 'dc')
    .replace(/clyde/gi, 'clyd')
    .trim();
  const combined = `${emoji} ${safeAlias || 'agent'}`.trim();
  return combined.slice(0, 80);
}

/**
 * 按行与段落边界切分长文本，若切分点落在围栏代码块内，自动闭合并在下一片重开。
 */
export function splitDiscordMessage(text: string, limit = DISCORD_MAX_CONTENT): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= limit) return [normalized];

  const lines = normalized.split('\n');
  const chunks: string[] = [];
  let buf: string[] = [];
  let bufLen = 0;
  let openFence: string | null = null;

  const fenceMatch = (line: string): string | null => {
    const m = /^(`{3,})(\S*)/.exec(line.trim());
    return m ? `${m[1]}${m[2] ?? ''}` : null;
  };

  const flush = () => {
    if (!buf.length) return;
    let body = buf.join('\n');
    if (openFence) body += '\n```';
    chunks.push(body);
    buf = [];
    bufLen = 0;
    if (openFence) {
      buf.push(openFence);
      bufLen = openFence.length;
    }
  };

  for (const line of lines) {
    const reserve = openFence ? 10 : 0;
    // 单行本身就超限：硬切
    if (line.length > limit - 20) {
      flush();
      let rest = line;
      while (rest.length > limit - 20) {
        chunks.push(rest.slice(0, limit - 20));
        rest = rest.slice(limit - 20);
      }
      if (rest) {
        buf.push(rest);
        bufLen = rest.length;
      }
      continue;
    }

    const addLen = (buf.length ? 1 : 0) + line.length;
    if (buf.length && bufLen + addLen + reserve > limit) {
      flush();
    }

    const fm = fenceMatch(line);
    if (fm) {
      if (openFence) openFence = null;
      else openFence = fm;
    }

    buf.push(line);
    bufLen += (buf.length > 1 ? 1 : 0) + line.length;
  }

  if (buf.length) {
    let body = buf.join('\n');
    if (openFence) body += '\n```';
    chunks.push(body);
  }
  return chunks;
}
