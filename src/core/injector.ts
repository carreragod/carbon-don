/**
 * 安全向 tmux pane 注入老大在 Discord 里发来的文本。
 * 注入前执行四重校验（paneAlive → panePid 指纹 → 前台作业校验 → 回声登记）。
 */
import { paneStorageKey } from '../cluster/protocol.ts';
import { sendKeys } from '../infra/tmux.ts';
import { getProvider } from '../providers/registry.ts';
import type { Member } from '../transports/types.ts';
import { verifyMemberPresence, type PresenceState } from './discover.ts';
import type { EchoGuard } from './echo-guard.ts';

export type InjectResult =
  | { ok: true; paneId: string }
  | {
      ok: false;
      code: Exclude<PresenceState, 'ok'> | 'send_failed';
      error: string;
    };

export type InjectorDeps = {
  echoGuard: EchoGuard;
  verifyPresence?: (member: Member) => Promise<PresenceState>;
  sendKeysFn?: typeof sendKeys;
  /** 是否在 Agent 忙碌时走原生立即发送（如 agy 的 Alt+M send-immediately） */
  immediate?: boolean;
};

export async function injectToMember(
  member: Member,
  text: string,
  deps: InjectorDeps,
): Promise<InjectResult> {
  const verify = deps.verifyPresence ?? verifyMemberPresence;
  const state = await verify(member);
  if (state === 'node_offline') {
    return {
      ok: false,
      code: 'node_offline',
      error: `节点 ${member.nodeId ?? 'remote'} 当前离线（设备可能休眠或断网），恢复连线后再试`,
    };
  }
  if (state === 'pane_dead') {
    return { ok: false, code: 'pane_dead', error: `pane ${member.paneId} 已关闭` };
  }
  if (state === 'fingerprint_mismatch') {
    return {
      ok: false,
      code: 'fingerprint_mismatch',
      error: `pane ${member.paneId} 已被其他进程占用（指纹不符）`,
    };
  }
  if (state === 'agent_gone') {
    return {
      ok: false,
      code: 'agent_gone',
      error: `pane ${member.paneId} 前台已不是 ${member.displayName}（可能已退回 shell）`,
    };
  }

  const provider = getProvider(member.providerId);
  const formatted = provider?.formatInput?.(text, { immediate: deps.immediate }) ?? {
    keys: text,
    enter: true,
  };

  // 先记入回声守卫再发送，防止极快写盘的会话文件抢在 remember 之前被 watcher 读到
  deps.echoGuard.remember(paneStorageKey(member.paneId, member.nodeId), text);

  const send = deps.sendKeysFn ?? sendKeys;
  try {
    await send(member.paneId, formatted.keys, {
      enter: formatted.enter ?? true,
      enterDelayMs: formatted.enterDelayMs ?? 150,
      bracketedPaste: true,
      ...(formatted.submitKeys?.length ? { submitKeys: formatted.submitKeys } : {}),
    });
  } catch (err) {
    return {
      ok: false,
      code: 'send_failed',
      error: err instanceof Error ? err.message : String(err),
    };
  }

  return { ok: true, paneId: member.paneId };
}
