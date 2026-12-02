/**
 * Claude Code Hook JSON（snake_case）→ NormalizedHookEvent。
 *
 * 字段以 Claude Code 2.1.334 实际回调为准：
 *  - SessionStart      { source, model, session_title }
 *  - UserPromptSubmit  { prompt }
 *  - PostToolUse       { tool_name, tool_input, tool_response, tool_use_id }
 *  - Notification      { message, title, notification_type }
 *  - Stop              { stop_hook_active, last_assistant_message }
 *  - StopFailure       { error, error_details, last_assistant_message }
 *  - SessionEnd        { reason }
 */
import type { NormalizedHookEvent } from '../types.ts';
import { parseClaudeAskQuestions } from './history.ts';

type ClaudeHookRaw = {
  hook_event_name?: string;
  session_id?: string;
  transcript_path?: string;
  cwd?: string;
  message?: string;
  title?: string;
  notification_type?: string;
  reason?: string;
  tool_name?: string;
  tool_input?: unknown;
  error?: string;
  error_details?: string;
  last_assistant_message?: string;
  paneId?: string;
};

const PERMISSION_HINT = /permission|approve|allow|授权|权限/i;
/** 需要老大批准的弹窗 */
const PERMISSION_TYPES = new Set(['permission_prompt', 'worker_permission_prompt', 'computer_use_approval']);
/** 停下来等老大输入 */
const WAITING_TYPES = new Set(['idle_prompt', 'elicitation_dialog', 'agent_needs_input']);

function firstLine(s: string | undefined, max = 120): string {
  if (!s) return '';
  const line = s.split('\n').map((l) => l.trim()).find(Boolean) ?? '';
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

export function normalizeClaudeHook(raw: unknown): NormalizedHookEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as ClaudeHookRaw;
  if (!r.hook_event_name) return null;

  const base = {
    providerId: 'claude',
    paneId: r.paneId,
    sessionId: r.session_id,
    transcriptPath: r.transcript_path,
    cwd: r.cwd,
    ts: new Date().toISOString(),
  };

  switch (r.hook_event_name) {
    case 'SessionStart':
      return { ...base, type: 'session_start' };
    case 'UserPromptSubmit':
      return { ...base, type: 'user_prompt' };
    case 'PreToolUse':
    case 'PermissionRequest': {
      // Claude Code 在 AskUserQuestion 弹窗阻塞期间不会把 tool_use 写入 .jsonl，
      // 必须靠 PreToolUse / PermissionRequest 的 tool_input.questions 实时拿到题目与选项。
      if (r.tool_name === 'AskUserQuestion') {
        const questions = parseClaudeAskQuestions(r.tool_input);
        if (questions.length) {
          return { ...base, type: 'question', summary: 'AskUserQuestion', questions };
        }
      }
      return null;
    }
    case 'PostToolUse':
    case 'PostToolUseFailure':
      return { ...base, type: 'tool_use', summary: r.tool_name };
    case 'Stop':
      return { ...base, type: 'turn_done' };
    case 'StopFailure': {
      // 本轮因 API 错误（限流 / 断流 / 鉴权等）收尾
      const detail = firstLine(r.error_details) || firstLine(r.last_assistant_message);
      const kind = r.error?.trim();
      const summary = [kind ? `API 失败（${kind}）` : 'API 失败', detail].filter(Boolean).join('：');
      return { ...base, type: 'error', summary };
    }
    case 'Notification': {
      const msg = firstLine(r.message);
      const kind = r.notification_type?.trim();
      if (kind) {
        if (PERMISSION_TYPES.has(kind)) return { ...base, type: 'permission', summary: msg || '等待授权' };
        if (WAITING_TYPES.has(kind)) return { ...base, type: 'waiting', summary: msg || '等待输入' };
        return null; // auth_success / elicitation_complete / computer_use_* 等纯提示，不打扰
      }
      if (msg && PERMISSION_HINT.test(msg)) {
        return { ...base, type: 'permission', summary: msg };
      }
      return { ...base, type: 'waiting', summary: msg || '等待输入' };
    }
    case 'SessionEnd': {
      // /clear 与 /resume 只是同一进程内换会话（随后会有 SessionStart 带来新 session_id），不是退场
      const reason = r.reason?.trim();
      if (reason === 'clear' || reason === 'resume') return null;
      return { ...base, type: 'session_end', summary: firstLine(reason) || undefined };
    }
    default:
      return null;
  }
}
