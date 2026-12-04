/**
 * 对外 DM 接待 / 个人代理人配置与访客信任存储（DmReceptionStore）：
 *  - 持久化在 ~/.config/silico/dm-reception.json（0600 原子写）；
 *  - 默认关闭（enabled = false），需由老大显式执行 `/dm bind <agent>` 开启；
 *  - 支持每位访客独立模式：
 *    - draft：先由代理小弟起草回复，发到老大私人大厅弹审批卡（可一键发出 / 改两句再发 / 取消）；
 *    - auto：代理小弟生成回复后直接通过 Bot DM 回复访客，同时在私人大厅同步留档；
 *    - blocked：静默忽略，零打扰。
 */
import { readJson, writeJsonAtomic } from '../infra/state-fs.ts';
import type { DmGuestMode, DmGuestRecord } from '../transports/types.ts';

export const DEFAULT_DM_GREETING =
  '你好！我是老大的硅基管家 ✨ 已把你的消息转告老大，请稍等片刻～';

export const DEFAULT_DM_SYSTEM_HINT =
  '你是老大的对外个人代理人，正在通过 Discord 私信替老大接待朋友。请用自然友好、简洁的口吻直接回复对方；绝不泄露本机路径、密钥或未公开信息；涉及排期拍板或拿不准的事项，请说明先向老大确认。';

type PersistedDmReception = {
  version: 1;
  enabled: boolean;
  manuallyDisabled?: boolean;
  agentMemberId?: string;
  defaultMode: 'draft' | 'auto';
  greeting: string;
  systemHint: string;
  guests: Record<string, DmGuestRecord>;
};

export class DmReceptionStore {
  #file?: string;
  #enabled = false;
  #manuallyDisabled = false;
  #agentMemberId?: string;
  #defaultMode: 'draft' | 'auto' = 'draft';
  #greeting = DEFAULT_DM_GREETING;
  #systemHint = DEFAULT_DM_SYSTEM_HINT;
  #guests = new Map<string, DmGuestRecord>();

  constructor(filePath?: string) {
    this.#file = filePath;
    if (filePath) {
      const empty: PersistedDmReception = {
        version: 1,
        enabled: false,
        defaultMode: 'draft',
        greeting: DEFAULT_DM_GREETING,
        systemHint: DEFAULT_DM_SYSTEM_HINT,
        guests: {},
      };
      const loaded = readJson<PersistedDmReception>(filePath, empty);
      this.#enabled = Boolean(loaded.enabled && loaded.agentMemberId);
      this.#manuallyDisabled = Boolean(loaded.manuallyDisabled);
      this.#agentMemberId = loaded.agentMemberId?.trim() || undefined;
      this.#defaultMode = loaded.defaultMode === 'auto' ? 'auto' : 'draft';
      this.#greeting = loaded.greeting?.trim() || DEFAULT_DM_GREETING;
      this.#systemHint = loaded.systemHint?.trim() || DEFAULT_DM_SYSTEM_HINT;
      for (const g of Object.values(loaded.guests ?? {})) {
        if (!g?.userId) continue;
        const mode: DmGuestMode =
          g.mode === 'auto' || g.mode === 'blocked' ? g.mode : 'draft';
        this.#guests.set(g.userId, {
          userId: g.userId,
          displayName: g.displayName || g.username || g.userId,
          username: g.username || g.userId,
          mode,
          updatedAt: g.updatedAt || new Date().toISOString(),
        });
      }
    }
  }

  #persist(): void {
    if (!this.#file) return;
    const guestsObj: Record<string, DmGuestRecord> = {};
    for (const [k, v] of this.#guests.entries()) {
      guestsObj[k] = v;
    }
    const payload: PersistedDmReception = {
      version: 1,
      enabled: this.#enabled,
      ...(this.#manuallyDisabled ? { manuallyDisabled: true } : {}),
      ...(this.#agentMemberId ? { agentMemberId: this.#agentMemberId } : {}),
      defaultMode: this.#defaultMode,
      greeting: this.#greeting,
      systemHint: this.#systemHint,
      guests: guestsObj,
    };
    writeJsonAtomic(this.#file, payload, 0o600);
  }

  isEnabled(): boolean {
    return this.#enabled && Boolean(this.#agentMemberId);
  }

  isManuallyDisabled(): boolean {
    return this.#manuallyDisabled;
  }

  getAgentMemberId(): string | undefined {
    return this.#agentMemberId;
  }

  getDefaultMode(): 'draft' | 'auto' {
    return this.#defaultMode;
  }

  getGreeting(): string {
    return this.#greeting;
  }

  getSystemHint(): string {
    return this.#systemHint;
  }

  bindAgent(memberId: string, mode?: 'draft' | 'auto'): void {
    this.#agentMemberId = memberId;
    this.#enabled = true;
    this.#manuallyDisabled = false;
    if (mode === 'draft' || mode === 'auto') {
      this.#defaultMode = mode;
    }
    this.#persist();
  }

  disable(): void {
    this.#enabled = false;
    this.#manuallyDisabled = true;
    this.#persist();
  }

  enableAuto(): void {
    this.#manuallyDisabled = false;
    if (this.#agentMemberId) {
      this.#enabled = true;
    }
    this.#persist();
  }

  setDefaultMode(mode: 'draft' | 'auto'): void {
    this.#defaultMode = mode;
    this.#persist();
  }

  getGuest(userId: string): DmGuestRecord | undefined {
    return this.#guests.get(userId);
  }

  listGuests(): DmGuestRecord[] {
    return [...this.#guests.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  setGuestMode(
    guest: { userId: string; displayName: string; username: string },
    mode: DmGuestMode,
  ): DmGuestRecord {
    const rec: DmGuestRecord = {
      userId: guest.userId,
      displayName: guest.displayName || guest.username || guest.userId,
      username: guest.username || guest.userId,
      mode,
      updatedAt: new Date().toISOString(),
    };
    this.#guests.set(guest.userId, rec);
    this.#persist();
    return rec;
  }

  removeGuest(userId: string): boolean {
    const ok = this.#guests.delete(userId);
    if (ok) this.#persist();
    return ok;
  }
}
