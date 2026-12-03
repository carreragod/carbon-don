/**
 * 定时巡检回收器（Reaper）：每 30s 检查所有在场小弟的 pane 与前台状态，
 * 终端关闭或 Agent 已退出时自动触发退群并回收 Role / 归档 Thread。
 */
import { logger } from '../infra/logger.ts';
import type { Member } from '../transports/types.ts';
import { verifyMemberPresence, type PresenceState } from './discover.ts';
import type { MemberRegistry } from './registry.ts';

const log = logger('reaper');

export type ReaperDeps = {
  registry: MemberRegistry;
  onOffline(member: Member, state: Exclude<PresenceState, 'ok'>): Promise<void>;
  onCleanupOrphans?(): Promise<void>;
  verifyPresence?: (member: Member) => Promise<PresenceState>;
  /** 可选：批量校验所有成员状态（单次采集 tmux/ps 快照，避免 N 次子进程扫描） */
  verifyBatch?: (members: Member[]) => Promise<Map<string, PresenceState>>;
};

export class Reaper {
  #deps: ReaperDeps;
  #timer?: NodeJS.Timeout;
  #running = false;

  constructor(deps: ReaperDeps) {
    this.#deps = deps;
  }

  start(intervalMs = 30_000): void {
    if (this.#timer || intervalMs <= 0) return;
    this.#timer = setInterval(() => void this.sweep(), intervalMs);
    this.#timer.unref?.();
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = undefined;
  }

  async sweep(): Promise<number> {
    if (this.#running) return 0;
    this.#running = true;
    let reaped = 0;
    const verify = this.#deps.verifyPresence ?? verifyMemberPresence;
    try {
      const members = this.#deps.registry.list();
      const batchStates =
        members.length && this.#deps.verifyBatch
          ? await this.#deps.verifyBatch(members).catch((err) => {
              log.warn('批量巡检成员状态失败，回退逐个校验', String(err));
              return null;
            })
          : null;

      for (const member of members) {
        try {
          const state = batchStates?.get(member.id) ?? (await verify(member));
          if (state === 'node_offline') {
            // 远端笔记本休眠或短暂断网时保留成员身份，等待节点自动重连
            continue;
          }
          if (state !== 'ok') {
            log.info('检测到离线小弟，自动回收', {
              alias: member.alias,
              nodeId: member.nodeId ?? 'local',
              paneId: member.paneId,
              state,
            });
            await this.#deps.onOffline(member, state);
            reaped++;
          }
        } catch (err) {
          log.warn('巡检小弟状态失败', { alias: member.alias, err: String(err) });
        }
      }
      if (this.#deps.onCleanupOrphans) {
        await this.#deps.onCleanupOrphans().catch((err) => {
          log.debug('巡检清理孤儿 Role 异常', String(err));
        });
      }
    } finally {
      this.#running = false;
    }
    return reaped;
  }
}
