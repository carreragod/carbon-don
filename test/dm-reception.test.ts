import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { DmReceptionStore } from '../src/core/dm-reception.ts';
import { CarbonDonHub } from '../src/core/hub.ts';
import { MemberRegistry } from '../src/core/registry.ts';
import { agyProvider } from '../src/providers/agy/index.ts';
import { clearProviders, registerProvider } from '../src/providers/registry.ts';
import {
  buildCollabGuildCommands,
  buildDmDraftCard,
  buildDmDraftEditModal,
  buildDmGateCard,
  buildDmStatusPanel,
  buildSlashCommands,
  DM_CFG_PREFIX,
  DM_DRAFT_MODAL_PREFIX,
  DM_DRAFT_PREFIX,
  DM_GATE_PREFIX,
} from '../src/transports/discord/commands.ts';
import type {
  ChatTransport,
  DmDraftCardPayload,
  DmGateCardPayload,
  DmRecipientLookupResult,
  Member,
  OutboundMessage,
  TransportHandlers,
} from '../src/transports/types.ts';

class DmMockTransport implements ChatTransport {
  readonly id = 'mock-dm';
  seq = 0;
  handlers?: TransportHandlers;
  posted: { member: Member; msg: OutboundMessage; messageId: string }[] = [];
  sentDms: { channelId?: string; userId?: string; text: string; replyToMessageId?: string }[] = [];
  gateCards: { messageId: string; payload: DmGateCardPayload }[] = [];
  draftCards: { messageId: string; payload: DmDraftCardPayload }[] = [];
  reactions: { channelId: string; messageId: string; emoji: string }[] = [];
  unreactions: { channelId: string; messageId: string; emoji: string }[] = [];
  lookupResult: DmRecipientLookupResult = { matches: [] };

  async start(handlers: TransportHandlers) {
    this.handlers = handlers;
  }
  async stop() {}

  async spawnPersona(member: Member) {
    const id = `msg_${++this.seq}`;
    return member.scope === 'solo'
      ? { threadId: `thread_${this.seq}`, joinMessageId: id }
      : { roleId: `role_${this.seq}`, joinMessageId: id };
  }

  async renamePersona() {
    return [`msg_${++this.seq}`];
  }

  async dismissPersona() {
    return { roleDeleted: true };
  }

  async postAs(member: Member, msg: OutboundMessage) {
    const id = `msg_${++this.seq}`;
    this.posted.push({ member, msg, messageId: id });
    return [id];
  }

  async react(channelId: string, messageId: string, emoji: string) {
    this.reactions.push({ channelId, messageId, emoji });
  }

  async unreact(channelId: string, messageId: string, emoji: string) {
    this.unreactions.push({ channelId, messageId, emoji });
  }

  async replyNotice() {}

  async cleanupOrphanRoles() {
    return [];
  }

  async sendDm(args: {
    channelId?: string;
    userId?: string;
    text: string;
    replyToMessageId?: string;
  }) {
    this.sentDms.push(args);
    return [`dm_${++this.seq}`];
  }

  async findDmRecipients() {
    return this.lookupResult;
  }

  async postDmGateCard(payload: DmGateCardPayload) {
    const id = `gate_msg_${++this.seq}`;
    this.gateCards.push({ messageId: id, payload: { ...payload } });
    return id;
  }

  async updateDmGateCard(messageId: string, payload: DmGateCardPayload) {
    const entry = this.gateCards.find((g) => g.messageId === messageId);
    if (entry) entry.payload = { ...payload };
  }

  async postDmDraftCard(payload: DmDraftCardPayload) {
    const id = `draft_msg_${++this.seq}`;
    this.draftCards.push({ messageId: id, payload: { ...payload } });
    return id;
  }

  async updateDmDraftCard(messageId: string, payload: DmDraftCardPayload) {
    const entry = this.draftCards.find((d) => d.messageId === messageId);
    if (entry) entry.payload = { ...payload };
  }
}

describe('DmReceptionStore', () => {
  it('persists binding, defaultMode, and guest modes across reloads', () => {
    const dir = mkdtempSync(join(tmpdir(), 'silico-dm-store-'));
    try {
      const file = join(dir, 'dm-reception.json');
      const store = new DmReceptionStore(file);
      assert.equal(store.isEnabled(), false);
      assert.equal(store.getDefaultMode(), 'draft');

      store.bindAgent('mem_1', 'auto');
      assert.equal(store.isEnabled(), true);
      assert.equal(store.getAgentMemberId(), 'mem_1');
      assert.equal(store.getDefaultMode(), 'auto');

      store.setGuestMode(
        {
          userId: 'u_sam',
          displayName: 'Sam',
          username: 'sam_dev',
        },
        'draft',
      );
      store.setGuestMode(
        {
          userId: 'u_spam',
          displayName: 'Spammer',
          username: 'spammer',
        },
        'blocked',
      );

      const reloaded = new DmReceptionStore(file);
      assert.equal(reloaded.isEnabled(), true);
      assert.equal(reloaded.getAgentMemberId(), 'mem_1');
      assert.equal(reloaded.getDefaultMode(), 'auto');
      assert.equal(reloaded.getGuest('u_sam')?.mode, 'draft');
      assert.equal(reloaded.getGuest('u_spam')?.mode, 'blocked');

      reloaded.disable();
      assert.equal(reloaded.isEnabled(), false);
      assert.equal(reloaded.getGuest('u_sam')?.mode, 'draft');

      reloaded.removeGuest('u_spam');
      assert.equal(reloaded.getGuest('u_spam'), undefined);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('CarbonDonHub DM Receptionist E2E', () => {
  afterEach(() => {
    clearProviders();
  });

  async function createHubFixture() {
    registerProvider(agyProvider);
    const dir = mkdtempSync(join(tmpdir(), 'silico-dm-e2e-'));
    const transcript = join(dir, 'transcript.jsonl');
    writeFileSync(transcript, '');

    const transport = new DmMockTransport();
    const registry = new MemberRegistry(join(dir, 'state.json'));
    const injected: { paneId: string; text: string }[] = [];

    const hub = new CarbonDonHub({
      config: {
        allowedUsers: ['boss_1'],
        sessionAllowlist: [],
        reaperIntervalMs: 0,
        watcherIntervalMs: 0,
        cursorFile: join(dir, 'cursors.json'),
        dmReceptionFile: join(dir, 'dm-reception.json'),
      },
      registry,
      transport,
      verifyPresence: async () => 'ok',
      sendKeysFn: async (paneId, text) => {
        injected.push({ paneId, text });
      },
    });

    await hub.start();
    const member: Member = {
      id: 'm_proxy',
      alias: '小秘',
      providerId: 'agy',
      displayName: 'Antigravity',
      emoji: '✨',
      roleColor: 0x5865f2,
      scope: 'group',
      notifyMode: 'reply',
      paneId: '%42',
      panePid: 4200,
      paneTty: '/dev/pts/42',
      paneDisplay: 'work:proxy',
      cwd: dir,
      sessionId: 'sess_dm_1',
      transcriptPath: transcript,
      roleId: 'role_42',
      joinedAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    };
    registry.upsert(member);
    await hub.watcher.anchorNow(member);

    return { dir, transcript, transport, hub, injected };
  }

  it('replies politely when disabled, and handles owner DM without triggering gate card', async () => {
    const { dir, transport, hub, injected } = await createHubFixture();
    try {
      // Disabled: friend DM gets polite notice, zero tmux injection, zero gate cards
      await hub.handleInboundDm({
        userId: 'friend_1',
        displayName: 'Sam',
        username: 'sam',
        channelId: 'dm_ch_1',
        messageId: 'dm_m_1',
        text: '老大在吗？',
        attachments: [],
      });
      assert.equal(injected.length, 0);
      assert.equal(transport.gateCards.length, 0);
      assert.equal(transport.sentDms.length, 1);
      assert.match(transport.sentDms[0]!.text, /未开启自动接待/);

      // Bind receptionist agent
      const bindRes = await hub.bindDmAgent({ target: '小秘', mode: 'draft' });
      assert.equal(bindRes.ok, true);

      // Owner DMing own bot gets status summary, never gate card
      await hub.handleInboundDm({
        userId: 'boss_1',
        displayName: 'Boss',
        username: 'boss',
        channelId: 'dm_ch_boss',
        messageId: 'dm_m_boss',
        text: '测试一下',
        attachments: [],
      });
      assert.equal(transport.gateCards.length, 0);
      assert.equal(injected.length, 0);
      assert.equal(transport.sentDms.length, 2);
      assert.match(transport.sentDms[1]!.text, /DM 代理人在线/);
    } finally {
      await hub.stop();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('gates unknown visitor -> draft_trust -> drafts reply -> owner edits & sends to guest', async () => {
    const { dir, transcript, transport, hub, injected } = await createHubFixture();
    try {
      await hub.bindDmAgent({ target: '小秘', mode: 'draft' });

      // Stranger sends DM
      await hub.handleInboundDm({
        userId: 'friend_sam',
        displayName: 'Sam',
        username: 'sam_dev',
        channelId: 'dm_sam',
        messageId: 'm_sam_1',
        text: '下周三下午三点有空一起喝咖啡吗？',
        attachments: [],
      });

      assert.equal(injected.length, 0, 'stranger message must not be injected before owner approval');
      assert.equal(transport.sentDms.length, 1, 'stranger receives polite greeting');
      assert.equal(transport.gateCards.length, 1, 'gate card posted to main channel');
      const gateId = transport.gateCards[0]!.payload.gateId;

      // Owner clicks [📝 放行并审稿]
      const gateRes = await hub.handleDmGateAction({ gateId, action: 'draft_trust' });
      assert.equal(gateRes.ok, true);
      assert.equal(transport.gateCards[0]!.payload.status, 'resolved');
      assert.equal(injected.length, 1, 'approved message injected into bound agent');
      assert.match(injected[0]!.text, /Sam/);
      assert.match(injected[0]!.text, /下周三下午三点有空一起喝咖啡吗/);

      // Agent writes its reply to transcript & completes turn
      appendFileSync(
        transcript,
        JSON.stringify({
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          content: '老大下周三下午三点有空，地点老地方咖啡馆可以吗？',
        }) + '\n',
      );
      await hub.watcher.tick();

      // In draft mode, reply MUST NOT be sent directly to Sam yet — only posted as a draft card
      assert.equal(transport.sentDms.length, 1, 'draft must NOT auto-send to guest');
      assert.equal(transport.draftCards.length, 1, 'draft card posted to main channel');
      const draft = transport.draftCards[0]!.payload;
      assert.equal(draft.status, 'pending');
      assert.match(draft.draftText, /老地方咖啡馆/);

      // Owner edits draft and sends
      const editRes = await hub.handleDmDraftAction({
        draftId: draft.draftId,
        action: 'edit',
        editedText: '周三三点没问题，星巴克见！',
      });
      assert.equal(editRes.ok, true);
      assert.equal(transport.sentDms.length, 2);
      assert.equal(transport.sentDms[1]!.channelId, 'dm_sam');
      assert.equal(transport.sentDms[1]!.text, '周三三点没问题，星巴克见！');
      assert.equal(transport.draftCards[0]!.payload.status, 'sent');
      assert.equal(transport.draftCards[0]!.payload.sentText, '周三三点没问题，星巴克见！');
    } finally {
      await hub.stop();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('auto-replies to trusted auto guest and silently drops blocked guest', async () => {
    const { dir, transcript, transport, hub, injected } = await createHubFixture();
    try {
      await hub.bindDmAgent({ target: '小秘', mode: 'auto' });

      // First message from Bob triggers gate card; owner clicks [⚡ 信任并自动回]
      await hub.handleInboundDm({
        userId: 'friend_bob',
        displayName: 'Bob',
        username: 'bob',
        channelId: 'dm_bob',
        messageId: 'm_bob_1',
        text: '接口文档发我一下？',
        attachments: [],
      });
      const gateId = transport.gateCards[0]!.payload.gateId;
      await hub.handleDmGateAction({ gateId, action: 'auto_trust' });
      assert.equal(injected.length, 1);

      appendFileSync(
        transcript,
        JSON.stringify({
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          content: '文档在 docs/api.md，已经发你啦。',
        }) + '\n',
      );
      await hub.watcher.tick();

      // Auto mode sends directly to Bob without creating a draft card
      assert.equal(transport.draftCards.length, 0);
      assert.equal(transport.sentDms.length, 2);
      assert.equal(transport.sentDms[1]!.channelId, 'dm_bob');
      assert.match(transport.sentDms[1]!.text, /docs\/api\.md/);

      // Second message from Bob bypasses gate card completely
      await hub.handleInboundDm({
        userId: 'friend_bob',
        displayName: 'Bob',
        username: 'bob',
        channelId: 'dm_bob',
        messageId: 'm_bob_2',
        text: '收到谢谢！',
        attachments: [],
      });
      assert.equal(transport.gateCards.length, 1, 'trusted auto guest does not trigger gate card');
      assert.equal(injected.length, 2);

      // Block a spammer via gate card -> subsequent DMs silently dropped
      await hub.handleInboundDm({
        userId: 'spam_1',
        displayName: 'Spam',
        username: 'spam',
        channelId: 'dm_spam',
        messageId: 'm_spam_1',
        text: '买茶叶吗',
        attachments: [],
      });
      const spamGateId = transport.gateCards[1]!.payload.gateId;
      await hub.handleDmGateAction({ gateId: spamGateId, action: 'block' });

      const dmCountBefore = transport.sentDms.length;
      const gateCountBefore = transport.gateCards.length;
      await hub.handleInboundDm({
        userId: 'spam_1',
        displayName: 'Spam',
        username: 'spam',
        channelId: 'dm_spam',
        messageId: 'm_spam_2',
        text: '还在吗',
        attachments: [],
      });
      assert.equal(transport.sentDms.length, dmCountBefore);
      assert.equal(transport.gateCards.length, gateCountBefore);
      assert.equal(injected.length, 2);
    } finally {
      await hub.stop();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('preserves dmContext when turn_done hook arrives before watcher.tick()', async () => {
    const { dir, transcript, transport, hub, injected } = await createHubFixture();
    try {
      await hub.bindDmAgent({ target: '小秘', mode: 'draft' });
      hub.dmReception.setGuestMode(
        { userId: 'friend_race', displayName: 'Race', username: 'race' },
        'draft',
      );

      await hub.handleInboundDm({
        userId: 'friend_race',
        displayName: 'Race',
        username: 'race',
        channelId: 'dm_race',
        messageId: 'm_race_1',
        text: '测试 hook 先到竞态',
        attachments: [],
      });
      assert.equal(injected.length, 1);

      // Turn finishes: hook arrives BEFORE watcher reads the transcript line
      await hub.handleHookIngress('agy', {
        hookEventName: 'PostInvocation',
        conversationId: 'sess_dm_1',
        transcriptPath: transcript,
        paneId: '%42',
      });

      appendFileSync(
        transcript,
        JSON.stringify({
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          content: '竞态场景下草稿卡依然正常送达！',
        }) + '\n',
      );
      await hub.watcher.tick();

      assert.equal(transport.draftCards.length, 1);
      assert.match(transport.draftCards[0]!.payload.draftText, /竞态场景下草稿卡依然正常送达/);
    } finally {
      await hub.stop();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('auto-adopts a single collab agent for DM with zero-leak private routing and supports pause/resume', async () => {
    const { dir, transcript, transport, hub, injected } = await createHubFixture();
    try {
      // Switch 小秘 into collab scope (议事厅) without ever calling /dm bind
      hub.registry.patch('m_proxy', { scope: 'collab', collabChannelId: 'ch_collab' });

      const snap1 = hub.getDmSnapshot();
      assert.equal(snap1.enabled, true);
      assert.equal(snap1.agentOnline, true);
      assert.equal(snap1.autoAdoptedCollab, true);
      assert.equal(snap1.agentAlias, '小秘');

      // Stranger DMs -> gate card -> approve in draft mode
      await hub.handleInboundDm({
        userId: 'friend_leak',
        displayName: 'Alice',
        username: 'alice',
        channelId: 'dm_alice',
        messageId: 'm_alice_1',
        text: '悄悄问个私事',
        attachments: [],
      });
      assert.equal(transport.gateCards.length, 1);
      await hub.handleDmGateAction({
        gateId: transport.gateCards[0]!.payload.gateId,
        action: 'draft_trust',
      });
      assert.equal(injected.length, 1);

      // Agent replies with an @mention inside the DM reply
      appendFileSync(
        transcript,
        JSON.stringify({
          step_index: 1,
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          content: '放心，这件事只有我们知道 @OtherBot',
        }) + '\n',
      );
      await hub.watcher.tick();

      // ZERO-LEAK ASSERTION: every postAs call during a DM turn MUST route to scope='group', NEVER 'collab'!
      assert.ok(transport.posted.length >= 1);
      assert.equal(
        transport.posted.some((p) => p.member.scope === 'collab'),
        false,
        'DM turn on a collab member must NEVER post to public collab channel',
      );
      assert.equal(transport.draftCards.length, 1);
      assert.match(transport.draftCards[0]!.payload.draftText, /只有我们知道/);

      // /dm off pauses auto-adoption; enable resumes it
      await hub.disableDmReception();
      assert.equal(hub.getDmSnapshot().agentOnline, false);
      assert.equal(hub.getDmSnapshot().manuallyDisabled, true);

      const resumed = await hub.handleDmConfigAction({ action: 'enable' });
      assert.equal(resumed.snapshot.agentOnline, true);
      assert.equal(resumed.snapshot.autoAdoptedCollab, true);

      // Removing the collab member stops auto-adoption cleanly
      await hub.dismissMember('m_proxy', 'done');
      assert.equal(hub.getDmSnapshot().agentOnline, false);
    } finally {
      await hub.stop();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('supports proactive outbound DM (draft approval + auto-register, auto direct send, and bot-to-bot error)', async () => {
    const { dir, transport, hub, injected } = await createHubFixture();
    try {
      await hub.bindDmAgent({ target: '小秘', mode: 'draft' });

      // 1. Targeting a Bot returns clear Discord Bot-to-Bot guidance
      transport.lookupResult = { matches: [], matchedBotName: 'sam-ibnk-bot' };
      const botRes = await hub.initiateOutboundDm({
        to: 'sam-ibnk-bot',
        text: '查一下接口',
        fromTarget: '小秘',
      });
      assert.equal(botRes.ok, false);
      if (!botRes.ok) {
        assert.match(botRes.error, /禁止 Bot 给另一个 Bot/);
      }

      // 2. Targeting a human friend -> posts outbound draft card -> approve sends DM & auto-registers guest
      transport.lookupResult = {
        matches: [
          {
            userId: 'u_sam_out',
            displayName: 'Sam',
            username: 'sam_dev',
            guildName: '硅基联合议事厅',
            source: 'guild',
          },
        ],
      };
      const outRes = await hub.initiateOutboundDm({
        to: 'Sam',
        text: '周三下午三点有空喝咖啡吗？',
        fromTarget: '小秘',
      });
      assert.equal(outRes.ok, true);
      if (outRes.ok) {
        assert.equal(outRes.status, 'draft_pending');
        assert.ok(outRes.draftId);
      }
      assert.equal(transport.sentDms.length, 0);
      assert.equal(transport.draftCards.length, 1);
      assert.equal(transport.draftCards[0]!.payload.direction, 'outbound');

      // Owner approves -> sends DM and auto-registers Sam so his reply skips gate card
      const approveRes = await hub.handleDmDraftAction({
        draftId: transport.draftCards[0]!.payload.draftId,
        action: 'send',
      });
      assert.equal(approveRes.ok, true);
      assert.equal(transport.sentDms.length, 1);
      assert.equal(transport.sentDms[0]!.userId, 'u_sam_out');
      assert.equal(hub.dmReception.getGuest('u_sam_out')?.mode, 'draft');

      // Sam replies back -> bypasses gate card and goes straight to receptionist agent
      await hub.handleInboundDm({
        userId: 'u_sam_out',
        displayName: 'Sam',
        username: 'sam_dev',
        channelId: 'dm_sam_out',
        messageId: 'm_sam_reply',
        text: '周三三点可以！',
        attachments: [],
      });
      assert.equal(transport.gateCards.length, 0, 'auto-registered friend skips stranger gate');
      assert.equal(injected.length, 1);

      // 3. Auto-trusted friend receives proactive DM directly + audit card
      hub.dmReception.setGuestMode(
        { userId: 'u_sam_out', displayName: 'Sam', username: 'sam_dev' },
        'auto',
      );
      const directRes = await hub.initiateOutboundDm({
        to: 'Sam',
        text: '那老地方见！',
        fromTarget: '小秘',
      });
      assert.equal(directRes.ok, true);
      if (directRes.ok) {
        assert.equal(directRes.status, 'sent');
      }
      assert.equal(transport.sentDms.length, 2);
      assert.equal(transport.draftCards.length, 2);
      assert.equal(transport.draftCards[1]!.payload.status, 'sent');
      assert.equal(transport.draftCards[1]!.payload.direction, 'outbound');
    } finally {
      await hub.stop();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('Discord DM UI Builders & Slash Command Scope', () => {
  it('registers /dm ONLY in main private guild commands, never in collab guild commands', () => {
    const mainNames = buildSlashCommands().map((c) => c.name);
    const collabNames = buildCollabGuildCommands().map((c) => c.name);
    assert.ok(mainNames.includes('dm'));
    assert.ok(!collabNames.includes('dm'));
  });

  it('builds gate card, draft card, edit modal, and status panel within Discord limits', () => {
    const gatePending = buildDmGateCard({
      gateId: 'g1',
      guestUserId: 'u1',
      guestName: 'Sam',
      guestUsername: 'sam',
      text: '你好',
      attachmentCount: 1,
      agentAlias: '小秘',
      status: 'pending',
    });
    assert.equal(gatePending.embeds.length, 1);
    assert.equal(gatePending.components.length, 1);
    const gateIds = gatePending.components[0]!.toJSON().components.map((c) =>
      'custom_id' in c ? c.custom_id : '',
    );
    assert.deepEqual(gateIds, [
      `${DM_GATE_PREFIX}draft_trust:g1`,
      `${DM_GATE_PREFIX}auto_trust:g1`,
      `${DM_GATE_PREFIX}once_draft:g1`,
      `${DM_GATE_PREFIX}block:g1`,
    ]);

    const gateResolved = buildDmGateCard({
      gateId: 'g1',
      guestUserId: 'u1',
      guestName: 'Sam',
      guestUsername: 'sam',
      text: '你好',
      attachmentCount: 0,
      agentAlias: '小秘',
      status: 'resolved',
      resolutionNote: '已放行',
    });
    assert.equal(gateResolved.components.length, 0);

    const draftPending = buildDmDraftCard({
      draftId: 'd1',
      guestUserId: 'u1',
      guestName: 'Sam',
      guestUsername: 'sam',
      originalText: '周三有空吗',
      draftText: '周三下午有空',
      agentAlias: '小秘',
      status: 'pending',
    });
    assert.equal(draftPending.components.length, 1);
    const draftIds = draftPending.components[0]!.toJSON().components.map((c) =>
      'custom_id' in c ? c.custom_id : '',
    );
    assert.deepEqual(draftIds, [
      `${DM_DRAFT_PREFIX}send:d1`,
      `${DM_DRAFT_PREFIX}edit:d1`,
      `${DM_DRAFT_PREFIX}cancel:d1`,
    ]);

    const modal = buildDmDraftEditModal('d1', '周三下午有空').toJSON();
    assert.equal(modal.custom_id, `${DM_DRAFT_MODAL_PREFIX}d1`);

    const panel = buildDmStatusPanel({
      enabled: true,
      agentMemberId: 'm1',
      agentAlias: '小秘',
      agentEmoji: '✨',
      agentOnline: true,
      autoAdoptedCollab: true,
      defaultMode: 'draft',
      guests: [
        {
          userId: 'u1',
          displayName: 'Sam',
          username: 'sam',
          mode: 'draft',
          updatedAt: new Date().toISOString(),
        },
      ],
      pendingGateCount: 1,
      pendingDraftCount: 0,
    });
    assert.equal(panel.components.length, 2);
    assert.match(panel.embeds[0]!.toJSON().description ?? '', /议事厅自动接管/);
    const row2Ids = panel.components[1]!.toJSON().components.map((c) =>
      'custom_id' in c ? c.custom_id : '',
    );
    assert.deepEqual(row2Ids, [`${DM_CFG_PREFIX}guest_cycle:u1`]);

    const outboundCard = buildDmDraftCard({
      draftId: 'd2',
      guestUserId: 'u1',
      guestName: 'Sam',
      guestUsername: 'sam',
      originalText: '',
      draftText: '周三有空吗',
      agentAlias: '小秘',
      status: 'pending',
      direction: 'outbound',
    });
    assert.equal(outboundCard.embeds[0]!.toJSON().title, '📤 DM 主动发信审批');

    const pausedPanel = buildDmStatusPanel({
      enabled: false,
      agentOnline: false,
      manuallyDisabled: true,
      defaultMode: 'draft',
      guests: [],
      pendingGateCount: 0,
      pendingDraftCount: 0,
    });
    const pausedRow1Ids = pausedPanel.components[0]!.toJSON().components.map((c) =>
      'custom_id' in c ? c.custom_id : '',
    );
    assert.ok(pausedRow1Ids.includes(`${DM_CFG_PREFIX}enable`));
  });
});
