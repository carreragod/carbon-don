/**
 * 进程树采集：一次 `ps` 全量快照后建树，供前台识别与父进程反查 tmux pane 共用。
 * 兼容 Linux（`-eo pid=,ppid=,stat=,tty=,comm=,args=`）与 macOS（`-axo pid=,ppid=,stat=,tty=,ucomm=,args=`）。
 */
import { execFile } from 'node:child_process';
import { basename } from 'node:path';

export type ProcNode = {
  pid: number;
  ppid: number;
  stat: string;
  tty: string;
  comm: string;
  args: string;
};

export type ProcessSnapshot = {
  byPid: Map<number, ProcNode>;
  children: Map<number, number[]>;
};

export function parsePsSnapshot(raw: string): ProcessSnapshot {
  const byPid = new Map<number, ProcNode>();
  const children = new Map<number, number[]>();

  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const m = /^(\d+)\s+(\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s*(.*)$/.exec(trimmed);
    if (!m) continue;
    const pid = Number(m[1]);
    const ppid = Number(m[2]);
    const stat = m[3] ?? '';
    const tty = m[4] ?? '?';
    // macOS 某些场景 comm 可能带路径前缀，统一取 basename 便于匹配
    const rawComm = m[5] ?? '';
    const comm = rawComm.includes('/') ? basename(rawComm) : rawComm;
    const args = m[6] ?? '';
    byPid.set(pid, { pid, ppid, stat, tty, comm, args });
    const list = children.get(ppid);
    if (list) list.push(pid);
    else children.set(ppid, [pid]);
  }

  return { byPid, children };
}

export async function snapshotProcesses(): Promise<ProcessSnapshot> {
  const psArgs =
    process.platform === 'darwin'
      ? ['-axo', 'pid=,ppid=,stat=,tty=,ucomm=,args=']
      : ['-eo', 'pid=,ppid=,stat=,tty=,comm=,args='];

  const raw = await new Promise<string>((resolve) => {
    execFile(
      'ps',
      psArgs,
      { timeout: 5000, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' },
      (err, stdout) => resolve(err && !stdout ? '' : (stdout ?? '')),
    );
  });

  return parsePsSnapshot(raw);
}

/** BFS 取以 pid 为根的子树（含自身）。 */
export function subtree(snap: ProcessSnapshot, pid: number, maxNodes = 80): ProcNode[] {
  const out: ProcNode[] = [];
  const seen = new Set<number>();
  const queue: number[] = [pid];

  while (queue.length && out.length < maxNodes) {
    const cur = queue.shift()!;
    if (seen.has(cur)) continue;
    seen.add(cur);
    const node = snap.byPid.get(cur);
    if (node) out.push(node);
    for (const child of snap.children.get(cur) ?? []) {
      if (!seen.has(child)) queue.push(child);
    }
  }
  return out;
}

/**
 * 沿 ppid 向上走，返回从 pid 到根进程的所有祖先 pid 列表（含自身）。
 * 当 Agent 剥离了 TMUX_PANE 环境变量时，用它与 tmux list-panes 的 pane_pid 交叉即可精准定位 pane。
 */
export function ancestorPids(snap: ProcessSnapshot, startPid: number, maxHops = 40): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  let cur = startPid;
  for (let i = 0; i < maxHops && cur > 1 && !seen.has(cur); i++) {
    seen.add(cur);
    out.push(cur);
    const node = snap.byPid.get(cur);
    if (!node || node.ppid === cur) break;
    cur = node.ppid;
  }
  return out;
}
