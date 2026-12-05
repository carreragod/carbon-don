import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  AVATAR_KEY_EMOJI,
  DEFAULT_AVATAR_POOL,
  filterAvatarPoolByProvider,
  listLocalAvatarFiles,
  loadAvatarPool,
  pickRandomAvatar,
  resolveAvatarEmoji,
  resolveEmojiForAvatarUrl,
} from '../src/core/avatars.ts';
import { EchoGuard } from '../src/core/echo-guard.ts';
import { MemberRegistry } from '../src/core/registry.ts';
import { routeInboundMessage } from '../src/core/router.ts';
import { agyProvider } from '../src/providers/agy/index.ts';
import { claudeProvider } from '../src/providers/claude/index.ts';
import { resolveKeySpec } from '../src/providers/shortcuts.ts';
import { buildAvatarEmojiName } from '../src/transports/discord/avatars.ts';
import type { Member } from '../src/transports/types.ts';

function makeMember(partial: Partial<Member> & Pick<Member, 'id' | 'alias' | 'paneId'>): Member {
  return {
    providerId: 'claude',
    displayName: 'Claude Code',
    emoji: '🟠',
    roleColor: 0xfb6f5f,
    scope: 'group',
    notifyMode: 'reply',
    panePid: 100,
    paneTty: '/dev/pts/1',
    paneDisplay: 'main:1.0',
    cwd: '/tmp/proj',
    joinedAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
    ...partial,
  };
}

describe('Router', () => {
  it('routes P0 solo thread, P1 reply, P2 multi-role mention, P4 single vs ambiguous, and quick dismiss', () => {
    const reg = new MemberRegistry();
    const m1 = reg.upsert(makeMember({ id: 'm1', alias: 'auth', paneId: '%1', roleId: 'r1' }));
    const m2 = reg.upsert(makeMember({ id: 'm2', alias: 'design', paneId: '%2', roleId: 'r2' }));
    const mSolo = reg.upsert(
      makeMember({ id: 'm3', alias: 'solo-agy', paneId: '%3', scope: 'solo', threadId: 'th3' }),
    );
    reg.recordMessages(m1.id, ['msg100']);

    // P0: solo thread
    const p0 = routeInboundMessage(
      {
        userId: 'u1',
        channelId: 'ch1',
        threadId: 'th3',
        messageId: 'x1',
        mentionedRoleIds: [],
        text: '直接打字',
        attachments: [],
      },
      reg,
    );
    assert.equal(p0.kind, 'deliver');
    if (p0.kind === 'deliver') assert.equal(p0.targets[0]?.id, mSolo.id);

    // P0 quick dismiss (supports 退下吧 / 退出吧)
    const p0Dismiss = routeInboundMessage(
      {
        userId: 'u1',
        channelId: 'ch1',
        threadId: 'th3',
        messageId: 'x2',
        mentionedRoleIds: [],
        text: '退下吧',
        attachments: [],
      },
      reg,
    );
    assert.equal(p0Dismiss.kind, 'dismiss');

    // P1: reply
    const p1 = routeInboundMessage(
      {
        userId: 'u1',
        channelId: 'ch1',
        messageId: 'x3',
        replyToMessageId: 'msg100',
        mentionedRoleIds: [],
        text: '继续修',
        attachments: [],
      },
      reg,
    );
    assert.equal(p1.kind, 'deliver');
    if (p1.kind === 'deliver') assert.equal(p1.targets[0]?.id, m1.id);

    // P1: quick rename
    const p1Rename = routeInboundMessage(
      {
        userId: 'u1',
        channelId: 'ch1',
        messageId: 'x3b',
        replyToMessageId: 'msg100',
        mentionedRoleIds: [],
        text: '改名叫 阿强',
        attachments: [],
      },
      reg,
    );
    assert.equal(p1Rename.kind, 'rename');
    if (p1Rename.kind === 'rename') {
      assert.equal(p1Rename.target.id, m1.id);
      assert.equal(p1Rename.newName, '阿强');
    }

    // P2: multi @Role
    const p2 = routeInboundMessage(
      {
        userId: 'u1',
        channelId: 'ch1',
        messageId: 'x4',
        mentionedRoleIds: ['r1', 'r2'],
        text: '<@&r1> <@&r2> 一起看下',
        attachments: [],
      },
      reg,
    );
    assert.equal(p2.kind, 'deliver');
    if (p2.kind === 'deliver') {
      assert.deepEqual(
        p2.targets.map((t) => t.id),
        [m1.id, m2.id],
      );
      assert.equal(p2.text, '一起看下');
    }

    // P4: ambiguous when 2 group members active
    const p4 = routeInboundMessage(
      {
        userId: 'u1',
        channelId: 'ch1',
        messageId: 'x5',
        mentionedRoleIds: [],
        text: '谁帮我跑测试',
        attachments: [],
      },
      reg,
    );
    assert.equal(p4.kind, 'ambiguous');

    // Dismiss m1 -> replying to msg100 reports dismissed_reply, and m2 becomes sole group member (direct deliver)
    reg.remove(m1.id);
    const dismissed = routeInboundMessage(
      {
        userId: 'u1',
        channelId: 'ch1',
        messageId: 'x6',
        replyToMessageId: 'msg100',
        mentionedRoleIds: [],
        text: '还在吗',
        attachments: [],
      },
      reg,
    );
    assert.equal(dismissed.kind, 'dismissed_reply');

    const sole = routeInboundMessage(
      {
        userId: 'u1',
        channelId: 'ch1',
        messageId: 'x7',
        mentionedRoleIds: [],
        text: '只剩你一个了',
        attachments: [],
      },
      reg,
    );
    assert.equal(sole.kind, 'deliver');
    if (sole.kind === 'deliver') assert.equal(sole.targets[0]?.id, m2.id);
  });
});

describe('EchoGuard', () => {
  it('consumes matching echo once and expires after TTL', () => {
    const g = new EchoGuard(1000);
    g.remember('%1', '帮我跑   一下测试', 100);
    assert.equal(g.consumeIfEcho('%1', '帮我跑 一下测试', 500), true);
    assert.equal(g.consumeIfEcho('%1', '帮我跑 一下测试', 501), false);

    g.remember('%1', '过期的消息', 100);
    assert.equal(g.consumeIfEcho('%1', '过期的消息', 1200), false);
  });

  it('retains queued follow-up echoes across multi-minute turns by default', () => {
    const g = new EchoGuard();
    g.remember('%1', '第一条任务', 1000);
    g.remember('%1', '第二条排队追问', 2000);
    // 5 分钟后出队仍应准确命中去重，不误当成终端敲入
    assert.equal(g.consumeIfEcho('%1', '第一条任务', 1000 + 3 * 60_000), true);
    assert.equal(g.consumeIfEcho('%1', '第二条排队追问', 2000 + 5 * 60_000), true);
  });
});

describe('MemberRegistry color allocation', () => {
  it('assigns distinct border colors to multiple same-provider agents and recycles on leave', () => {
    const reg = new MemberRegistry();
    const a1 = reg.allocateAppearance(0x58a6ff, '🔵');
    assert.equal(a1.roleColor, 0x58a6ff);
    reg.upsert(makeMember({ id: 'm1', alias: '阿强1', paneId: '%1', roleColor: a1.roleColor, emoji: a1.emoji }));

    const a2 = reg.allocateAppearance(0x58a6ff, '🔵');
    assert.notEqual(a2.roleColor, a1.roleColor);
    reg.upsert(makeMember({ id: 'm2', alias: '阿强2', paneId: '%2', roleColor: a2.roleColor, emoji: a2.emoji }));

    const a3 = reg.allocateAppearance(0x58a6ff, '🔵');
    assert.notEqual(a3.roleColor, a1.roleColor);
    assert.notEqual(a3.roleColor, a2.roleColor);

    // 退场后首色归还池子
    reg.remove('m1');
    const a4 = reg.allocateAppearance(0x58a6ff, '🔵');
    assert.equal(a4.roleColor, 0x58a6ff);
  });
});

describe('Avatar pool', () => {
  it('picks non-repeating random avatars and respects custom/synced/default precedence', () => {
    assert.ok(DEFAULT_AVATAR_POOL.length >= 20);
    const pool = ['https://a.test/1.png', 'https://a.test/2.png'];
    const p1 = pickRandomAvatar(new Set(), pool, () => 0);
    assert.equal(p1, 'https://a.test/1.png');
    const p2 = pickRandomAvatar(new Set([p1!]), pool, () => 0);
    assert.equal(p2, 'https://a.test/2.png');

    // syncedUrls 优先于 DEFAULT_AVATAR_POOL
    const synced = ['https://cdn.discordapp.com/emojis/111.png?size=256'];
    assert.deepEqual(loadAvatarPool({ syncedUrls: synced }), synced);

    const dir = mkdtempSync(join(tmpdir(), 'cd-av-'));
    try {
      // 用户本地 avatars/ 优先于 bundledDir
      const bundled = join(dir, 'bundled');
      const userAv = join(dir, 'avatars');
      mkdirSync(bundled);
      mkdirSync(userAv);
      writeFileSync(join(bundled, '01-default.png'), 'x');
      assert.equal(listLocalAvatarFiles({ homeDir: dir, bundledDir: bundled }).length, 1);
      assert.equal(listLocalAvatarFiles({ homeDir: dir, bundledDir: bundled })[0]!.key, '01-default');

      writeFileSync(join(userAv, 'my-boss.png'), 'y');
      const found = listLocalAvatarFiles({ homeDir: dir, bundledDir: bundled });
      assert.equal(found.length, 1);
      assert.equal(found[0]!.key, 'my-boss');

      // avatars.txt URL 覆盖 syncedUrls
      writeFileSync(
        join(dir, 'avatars.txt'),
        '# comment\nhttps://cdn.example.com/one.png\nhttps://cdn.example.com/two.png\n',
      );
      const loaded = loadAvatarPool({ homeDir: dir, syncedUrls: synced });
      assert.deepEqual(loaded, ['https://cdn.example.com/one.png', 'https://cdn.example.com/two.png']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('filters synced avatars by provider prefix and falls back to full pool for unknown providers', () => {
    const entries = [
      { key: 'agy-01-wave', url: 'https://cdn.test/agy1.png' },
      { key: 'agy-02-typing', url: 'https://cdn.test/agy2.png' },
      { key: 'claude-01-book', url: 'https://cdn.test/cl1.png' },
      { key: 'claude-02-tea', url: 'https://cdn.test/cl2.png' },
    ];
    assert.deepEqual(filterAvatarPoolByProvider(entries, 'agy'), [
      'https://cdn.test/agy1.png',
      'https://cdn.test/agy2.png',
    ]);
    assert.deepEqual(filterAvatarPoolByProvider(entries, 'claude'), [
      'https://cdn.test/cl1.png',
      'https://cdn.test/cl2.png',
    ]);
    assert.deepEqual(filterAvatarPoolByProvider(entries, 'codex'), [
      'https://cdn.test/agy1.png',
      'https://cdn.test/agy2.png',
      'https://cdn.test/cl1.png',
      'https://cdn.test/cl2.png',
    ]);
  });

  it('maps every bundled avatar key to a unique single-codepoint full-color emoji and resolves by URL', () => {
    const bundled = listLocalAvatarFiles({});
    assert.equal(bundled.length, 12);
    const seen = new Set<string>();
    for (const file of bundled) {
      const emoji = resolveAvatarEmoji(file.key);
      assert.ok(emoji, `missing emoji mapping for bundled avatar ${file.key}`);
      assert.ok(!emoji.includes('\uFE0F'), `emoji for ${file.key} must not depend on U+FE0F`);
      assert.equal([...emoji].length, 1, `emoji for ${file.key} should be a single codepoint`);
      assert.ok(!seen.has(emoji), `duplicate emoji ${emoji} for ${file.key}`);
      seen.add(emoji);
    }
    assert.equal(Object.keys(AVATAR_KEY_EMOJI).length, 12);

    const synced = [
      { key: 'agy-04-detective', url: 'https://cdn.test/detective.png' },
      { key: 'claude-05-clawd', url: 'https://cdn.test/clawd.png' },
      { key: 'custom-unknown', url: 'https://cdn.test/custom.png' },
    ];
    assert.equal(resolveEmojiForAvatarUrl(synced, 'https://cdn.test/detective.png'), '🔍');
    assert.equal(resolveEmojiForAvatarUrl(synced, 'https://cdn.test/clawd.png'), '🦀');
    assert.equal(resolveEmojiForAvatarUrl(synced, 'https://cdn.test/custom.png'), undefined);
    assert.equal(resolveEmojiForAvatarUrl(synced, 'https://cdn.test/missing.png'), undefined);
    assert.equal(resolveAvatarEmoji('nonexistent'), undefined);
  });

  it('builds valid content-hashed Discord emoji names for local avatars', () => {
    const n1 = buildAvatarEmojiName('01-very-long-syndicate-fedora-agent-name', Buffer.from('img-v1'));
    const n2 = buildAvatarEmojiName('01-very-long-syndicate-fedora-agent-name', Buffer.from('img-v2'));
    assert.match(n1, /^cd_av_[a-z0-9_]+$/);
    assert.ok(n1.length <= 32);
    assert.notEqual(n1, n2);
  });
});

describe('Provider shortcuts & !key routing', () => {
  it('resolves provider-specific and custom keys safely and rejects invalid tokens', () => {
    const agyAltM = resolveKeySpec('alt-m', agyProvider.shortcuts);
    assert.equal(agyAltM.ok, true);
    if (agyAltM.ok) assert.deepEqual(agyAltM.tmuxKeys, ['M-m']);

    const claudeCtrlO = resolveKeySpec('ctrl-o', claudeProvider.shortcuts);
    assert.equal(claudeCtrlO.ok, true);
    if (claudeCtrlO.ok) assert.deepEqual(claudeCtrlO.tmuxKeys, ['C-o']);

    const combo = resolveKeySpec('up enter', agyProvider.shortcuts);
    assert.equal(combo.ok, true);
    if (combo.ok) assert.deepEqual(combo.tmuxKeys, ['Up', 'Enter']);

    const num = resolveKeySpec('2', agyProvider.shortcuts);
    assert.equal(num.ok, true);
    if (num.ok) assert.deepEqual(num.tmuxKeys, ['2']);

    const bad = resolveKeySpec('rm -rf /', agyProvider.shortcuts);
    assert.equal(bad.ok, false);
  });

  it('routes !esc / ！alt-m chat shortcuts to target members', () => {
    const reg = new MemberRegistry();
    reg.upsert(makeMember({ id: 'm1', alias: '阿强', paneId: '%1', roleId: 'r1' }));

    const r1 = routeInboundMessage(
      {
        userId: 'u1',
        channelId: 'c1',
        messageId: 'msg1',
        mentionedRoleIds: [],
        text: '！alt-m',
        attachments: [],
      },
      reg,
    );
    assert.equal(r1.kind, 'send_key');
    if (r1.kind === 'send_key') {
      assert.equal(r1.targets[0]?.id, 'm1');
      assert.equal(r1.keySpec, 'alt-m');
    }
  });

  it('unescapes //command chat passthrough to /command for owner in solo & group while leaving comments and external peers untouched', () => {
    const reg = new MemberRegistry();
    reg.upsert(makeMember({ id: 'm_g', alias: '阿强', paneId: '%1', roleId: 'r1', scope: 'group' }));
    reg.upsert(
      makeMember({ id: 'm_s', alias: '单聊克', paneId: '%2', scope: 'solo', threadId: 'ch_solo' }),
    );
    reg.upsert(
      makeMember({
        id: 'm_c',
        alias: '议事员',
        paneId: '%3',
        roleId: 'r3',
        scope: 'collab',
        collabChannelId: 'ch_collab',
      }),
    );

    const soloCompact = routeInboundMessage(
      {
        userId: 'u_boss',
        channelId: 'ch_solo',
        threadId: 'ch_solo',
        messageId: 'm1',
        mentionedRoleIds: [],
        text: '//compact 保留核心结论',
        attachments: [],
      },
      reg,
    );
    assert.deepEqual(
      soloCompact.kind === 'deliver' ? soloCompact.text : null,
      '/compact 保留核心结论',
    );

    const grpNew = routeInboundMessage(
      {
        userId: 'u_boss',
        channelId: 'ch_main',
        messageId: 'm2',
        mentionedRoleIds: ['r1'],
        text: '<@&r1> //new',
        attachments: [],
      },
      reg,
    );
    assert.deepEqual(grpNew.kind === 'deliver' ? grpNew.text : null, '/new');

    const jsComment = routeInboundMessage(
      {
        userId: 'u_boss',
        channelId: 'ch_solo',
        threadId: 'ch_solo',
        messageId: 'm3',
        mentionedRoleIds: [],
        text: '// todo fix this comment',
        attachments: [],
      },
      reg,
    );
    assert.deepEqual(
      jsComment.kind === 'deliver' ? jsComment.text : null,
      '// todo fix this comment',
    );

    const extPeer = routeInboundMessage(
      {
        userId: 'u_ext',
        channelId: 'ch_collab',
        isCollab: true,
        senderPeer: { id: 'user:u_ext', kind: 'user', discordId: 'u_ext', displayName: 'Sam' },
        messageId: 'm4',
        mentionedRoleIds: ['r3'],
        text: '<@&r3> //clear',
        attachments: [],
      },
      reg,
    );
    assert.deepEqual(extPeer.kind === 'deliver' ? extPeer.text : null, '//clear');
  });
});
