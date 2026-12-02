/** agy Hook JSON（camelCase protojson）→ NormalizedHookEvent。 */
import type { NormalizedHookEvent } from '../types.ts';

type AgyHookRaw = {
  hookEventName?: string;
  conversationId?: string;
  transcriptPath?: string;
  cwd?: string;
  terminationReason?: string;
  error?: string;
  toolCall?: { name?: string };
  paneId?: string;
};

export function normalizeAgyHook(raw: unknown): NormalizedHookEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as AgyHookRaw;
  if (!r.hookEventName) return null;

  const base = {
    providerId: 'agy',
    paneId: r.paneId,
    sessionId: r.conversationId,
    transcriptPath: r.transcriptPath,
    cwd: r.cwd,
    ts: new Date().toISOString(),
  };

  switch (r.hookEventName) {
    case 'SessionStart':
      return { ...base, type: 'session_start' };
    case 'PreInvocation':
      return { ...base, type: 'user_prompt' };
    case 'PostToolUse':
      return { ...base, type: 'tool_use', summary: r.toolCall?.name };
    case 'Stop':
      if (r.terminationReason === 'ERROR' || r.error) {
        return { ...base, type: 'error', summary: r.error || r.terminationReason };
      }
      return { ...base, type: 'turn_done', summary: r.terminationReason };
    default:
      return null;
  }
}
