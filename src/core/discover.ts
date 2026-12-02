/**
 * 发现本机 tmux 中正在运行已注册 Provider 的 pane，以及发送前在场校验。
 */
import { snapshotProcesses, subtree } from '../infra/process-tree.ts';
import { getPane, listPanes, panePid, type TmuxPane } from '../infra/tmux.ts';
import { isBareShell } from '../providers/detect-foreground.ts';
import { getProvider, listProviders } from '../providers/registry.ts';
import type { AgentProvider } from '../providers/types.ts';
import type { Member } from '../transports/types.ts';

export type DetectedPane = {
  pane: TmuxPane;
  provider: AgentProvider;
  confidence: number;
  agentPid?: number;
};

export type PresenceState =
  | 'ok'
  | 'pane_dead'
  | 'fingerprint_mismatch'
  | 'agent_gone'
  | 'node_offline';

export async function discoverAgentPanes(sessionAllowlist: string[] = []): Promise<DetectedPane[]> {
  const panes = await listPanes();
  if (!panes.length) return [];

  const allow = sessionAllowlist.length ? new Set(sessionAllowlist) : null;
  const snap = await snapshotProcesses();
  const providers = listProviders();
  const out: DetectedPane[] = [];

  for (const pane of panes) {
    if (allow && !allow.has(pane.session)) continue;
    const tree = subtree(snap, pane.pid);
    let best: { provider: AgentProvider; confidence: number; agentPid?: number } | null = null;
    for (const provider of providers) {
      const hit = provider.detect({
        paneId: pane.paneId,
        panePid: pane.pid,
        paneTty: pane.tty,
        fgCommand: pane.fg,
        cwd: pane.cwd,
        processTree: tree,
      });
      if (hit && (!best || hit.confidence > best.confidence)) {
        best = { provider, confidence: hit.confidence, agentPid: hit.pid };
      }
    }
    if (best) {
      out.push({
        pane,
        provider: best.provider,
        confidence: best.confidence,
        agentPid: best.agentPid,
      });
    }
  }
  return out;
}

/** 识别单个指定 pane 当前前台运行着哪家 Provider（供 CLI join / 校验用）。 */
export async function detectSinglePane(paneId: string): Promise<DetectedPane | null> {
  const pane = await getPane(paneId);
  if (!pane) return null;
  const snap = await snapshotProcesses();
  const tree = subtree(snap, pane.pid);
  let best: { provider: AgentProvider; confidence: number; agentPid?: number } | null = null;

  for (const provider of listProviders()) {
    const hit = provider.detect({
      paneId: pane.paneId,
      panePid: pane.pid,
      paneTty: pane.tty,
      fgCommand: pane.fg,
      cwd: pane.cwd,
      processTree: tree,
    });
    if (hit && (!best || hit.confidence > best.confidence)) {
      best = { provider, confidence: hit.confidence, agentPid: hit.pid };
    }
  }
  return best
    ? { pane, provider: best.provider, confidence: best.confidence, agentPid: best.agentPid }
    : null;
}

/**
 * 发送与巡检前的在场校验：
 *  1. pane 必须存在
 *  2. pane_pid 指纹一致（防 paneId 被新建窗口复用）
 *  3. 前台确为对应 provider（或者未知 provider 时至少未退回裸 shell）
 */
export async function verifyMemberPresence(member: Member): Promise<PresenceState> {
  const curPid = await panePid(member.paneId);
  if (curPid === null) return 'pane_dead';
  if (curPid !== member.panePid) return 'fingerprint_mismatch';

  const pane = await getPane(member.paneId);
  if (!pane) return 'pane_dead';

  const snap = await snapshotProcesses();
  const tree = subtree(snap, pane.pid);
  const provider = getProvider(member.providerId);
  if (provider) {
    const hit = provider.detect({
      paneId: pane.paneId,
      panePid: pane.pid,
      paneTty: pane.tty,
      fgCommand: pane.fg,
      cwd: pane.cwd,
      processTree: tree,
    });
    if (hit) return 'ok';
    return 'agent_gone';
  }

  return isBareShell(pane.fg, tree, pane.tty) ? 'agent_gone' : 'ok';
}
