/** Claude Code 前台进程识别。 */
import { makeDetector } from '../detect-foreground.ts';

export const detectClaude = makeDetector({
  providerId: 'claude',
  label: 'Claude Code',
  comm: /^claude$/i,
  args: /(?:^|[/\s])claude(?:\s|$)|@anthropic-ai\/claude-code/i,
});
