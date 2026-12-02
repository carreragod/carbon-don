/** agy（Antigravity CLI）前台进程识别。 */
import { makeDetector } from '../detect-foreground.ts';

export const detectAgy = makeDetector({
  providerId: 'agy',
  label: 'agy',
  comm: /^agy$/i,
  args: /(?:^|[/\s])agy(?:\s|$)|antigravity-cli/i,
});
