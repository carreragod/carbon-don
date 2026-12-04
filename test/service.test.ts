import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { agyProvider } from '../src/providers/agy/index.ts';
import { clearProviders, registerProvider } from '../src/providers/registry.ts';
import {
  hasReadyServiceConfig,
  installService,
  resolveServiceRole,
  restartService,
  statusService,
  uninstallService,
  type ServiceExec,
} from '../src/service.ts';
import { runSetup } from '../src/setup.ts';

function makeMockExec(handler?: (cmd: string, args: string[]) => { ok: boolean; stdout: string; stderr: string }): {
  calls: { cmd: string; args: string[] }[];
  exec: ServiceExec;
} {
  const calls: { cmd: string; args: string[] }[] = [];
  const exec: ServiceExec = (cmd, args) => {
    calls.push({ cmd, args });
    if (handler) return handler(cmd, args);
    if (cmd === 'systemctl' && args.includes('is-active')) return { ok: true, stdout: 'active\n', stderr: '' };
    if (cmd === 'systemctl' && args.includes('is-enabled')) return { ok: true, stdout: 'enabled\n', stderr: '' };
    if (cmd === 'loginctl') return { ok: true, stdout: 'Linger=yes\n', stderr: '' };
    if (cmd === 'launchctl' && args[0] === 'print') return { ok: true, stdout: 'state = running\n', stderr: '' };
    return { ok: true, stdout: '', stderr: '' };
  };
  return { calls, exec };
}

describe('Autostart Service Management (systemd --user & launchd)', () => {
  afterEach(() => {
    clearProviders();
  });

  it('auto-detects role and readiness from merged .env + .env.local', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cd-svc-role-'));
    try {
      const env: NodeJS.ProcessEnv = { SILICO_HOME: dir };
      writeFileSync(join(dir, '.env'), 'NODE_NAME=laptop\nHUB_URL=ws://100.64.0.10:7391/ws/node\nHUB_SECRET=\n');
      assert.equal(resolveServiceRole(undefined, env), 'node');
      assert.equal(hasReadyServiceConfig('node', env), false);

      writeFileSync(join(dir, '.env.local'), 'HUB_SECRET=real-secret-123\n');
      assert.equal(hasReadyServiceConfig('node', env), true);

      writeFileSync(
        join(dir, '.env'),
        'DISCORD_BOT_TOKEN=tok-1\nDISCORD_GUILD_ID=111\nDISCORD_CHANNEL_ID=222\nHUB_SECRET=sec\n',
      );
      assert.equal(resolveServiceRole(undefined, env), 'hub');
      assert.equal(hasReadyServiceConfig('hub', env), true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('installs, restarts, checks status, and uninstalls Linux systemd --user service', () => {
    const fakeHome = mkdtempSync(join(tmpdir(), 'cd-svc-linux-'));
    const cdHome = join(fakeHome, '.config', 'silico');
    const fakeRoot = join(fakeHome, 'pkg');
    mkdirSync(join(fakeRoot, 'dist'), { recursive: true });
    writeFileSync(join(fakeRoot, 'dist', 'cli.js'), '#!/usr/bin/env node\n');
    mkdirSync(cdHome, { recursive: true });
    writeFileSync(
      join(cdHome, '.env'),
      'DISCORD_BOT_TOKEN=tok\nDISCORD_GUILD_ID=111\nDISCORD_CHANNEL_ID=222\nHUB_SECRET=sec\n',
    );

    const env: NodeJS.ProcessEnv = {
      HOME: fakeHome,
      USER: 'devuser',
      SILICO_HOME: cdHome,
      SILICO_CLAUDE_DIRS: `${fakeHome}/.claude:${fakeHome}/.claude-team`,
    };
    const { calls, exec } = makeMockExec((cmd, args) => {
      if (cmd === 'loginctl') return { ok: true, stdout: 'Linger=no\n', stderr: '' };
      if (cmd === 'systemctl' && args.includes('is-active')) return { ok: true, stdout: 'active\n', stderr: '' };
      if (cmd === 'systemctl' && args.includes('is-enabled')) return { ok: true, stdout: 'enabled\n', stderr: '' };
      return { ok: true, stdout: '', stderr: '' };
    });

    try {
      const res = installService({
        role: 'hub',
        env,
        platform: 'linux',
        nodeBin: '/usr/local/bin/node',
        rootDir: fakeRoot,
        exec,
      });
      assert.equal(res.action, 'installed');
      assert.equal(res.name, 'silico.service');
      assert.equal(res.enabled, true);
      assert.equal(res.running, true);
      assert.match(res.note ?? '', /enable-linger devuser/);

      const unit = readFileSync(res.path, 'utf8');
      assert.match(unit, /# silico managed service/);
      assert.match(unit, /ExecStart=\/usr\/local\/bin\/node .*dist\/cli\.js daemon/);
      assert.match(unit, /Environment=SILICO_CLAUDE_DIRS=/);
      assert.match(unit, /OOMScoreAdjust=0/);
      assert.match(unit, /OOMPolicy=continue/);
      assert.match(unit, /ManagedOOMMemoryPressure=none/);
      assert.match(unit, /Restart=always/);

      const st = statusService({ role: 'hub', env, platform: 'linux', rootDir: fakeRoot, exec });
      assert.equal(st.enabled, true);
      assert.equal(st.running, true);

      const rr = restartService({ role: 'hub', env, platform: 'linux', rootDir: fakeRoot, exec });
      assert.equal(rr.action, 'restarted');
      assert.equal(rr.running, true);

      const un = uninstallService({ role: 'hub', env, platform: 'linux', rootDir: fakeRoot, exec });
      assert.equal(un.action, 'removed');
      assert.equal(existsSync(res.path), false);
      assert.ok(calls.some((c) => c.cmd === 'systemctl' && c.args.includes('disable')));
    } finally {
      rmSync(fakeHome, { recursive: true, force: true });
    }
  });

  it('defers starting Linux service when .env is still a fresh template', () => {
    const fakeHome = mkdtempSync(join(tmpdir(), 'cd-svc-unready-'));
    const cdHome = join(fakeHome, '.config', 'silico');
    mkdirSync(cdHome, { recursive: true });
    writeFileSync(join(cdHome, '.env'), 'DISCORD_BOT_TOKEN=your_bot_token_here\nHUB_SECRET=\n');

    const { calls, exec } = makeMockExec();
    try {
      const res = installService({
        role: 'hub',
        env: { HOME: fakeHome, SILICO_HOME: cdHome },
        platform: 'linux',
        exec,
      });
      assert.equal(res.action, 'installed');
      assert.equal(res.running, false);
      assert.match(res.note ?? '', /service restart/);
      assert.equal(
        calls.some((c) => c.cmd === 'systemctl' && c.args.includes('--now')),
        false,
      );
    } finally {
      rmSync(fakeHome, { recursive: true, force: true });
    }
  });

  it('installs and uninstalls macOS launchd LaunchAgent plist for node role', () => {
    const fakeHome = mkdtempSync(join(tmpdir(), 'cd-svc-mac-'));
    const cdHome = join(fakeHome, '.config', 'silico');
    const fakeRoot = join(fakeHome, 'pkg');
    mkdirSync(join(fakeRoot, 'dist'), { recursive: true });
    writeFileSync(join(fakeRoot, 'dist', 'cli.js'), '#!/usr/bin/env node\n');
    mkdirSync(cdHome, { recursive: true });
    writeFileSync(
      join(cdHome, '.env'),
      'NODE_NAME=laptop\nHUB_URL=ws://100.64.0.10:7391/ws/node\nHUB_SECRET=shared-secret\n',
    );

    const env: NodeJS.ProcessEnv = { HOME: fakeHome, SILICO_HOME: cdHome };
    const { calls, exec } = makeMockExec();
    try {
      const res = installService({
        role: 'node',
        env,
        platform: 'darwin',
        uid: 501,
        nodeBin: '/opt/homebrew/bin/node',
        rootDir: fakeRoot,
        exec,
      });
      assert.equal(res.action, 'installed');
      assert.equal(res.name, 'com.silico.node');
      assert.equal(res.running, true);
      assert.ok(res.path.endsWith('Library/LaunchAgents/com.silico.node.plist'));

      const plist = readFileSync(res.path, 'utf8');
      assert.match(plist, /<!-- silico managed service -->/);
      assert.match(plist, /<string>com\.silico\.node<\/string>/);
      assert.match(plist, /<string>node<\/string>/);
      assert.match(plist, /<key>RunAtLoad<\/key>\s*<true\/>/);
      assert.match(plist, /<key>KeepAlive<\/key>\s*<true\/>/);
      assert.ok(calls.some((c) => c.cmd === 'launchctl' && c.args[0] === 'bootstrap'));
      assert.ok(calls.some((c) => c.cmd === 'launchctl' && c.args[0] === 'kickstart'));

      const st = statusService({ role: 'node', env, platform: 'darwin', uid: 501, rootDir: fakeRoot, exec });
      assert.equal(st.enabled, true);
      assert.equal(st.running, true);

      const un = uninstallService({ role: 'node', env, platform: 'darwin', uid: 501, rootDir: fakeRoot, exec });
      assert.equal(un.action, 'removed');
      assert.equal(existsSync(res.path), false);
    } finally {
      rmSync(fakeHome, { recursive: true, force: true });
    }
  });

  it('wires runSetup --node --autostart and cleans up on --uninstall', () => {
    registerProvider(agyProvider);
    const fakeHome = mkdtempSync(join(tmpdir(), 'cd-setup-auto-'));
    const cdHome = join(fakeHome, '.config', 'silico');
    const env: NodeJS.ProcessEnv = { HOME: fakeHome, SILICO_HOME: cdHome };
    const { exec } = makeMockExec();
    try {
      const res = runSetup({ node: true, autostart: true, providerId: 'agy', env, serviceExec: exec });
      assert.ok(res.service);
      assert.equal(res.service.role, 'node');
      if (process.platform === 'linux' || process.platform === 'darwin') {
        assert.equal(res.service.action, 'installed');
        assert.equal(existsSync(res.service.path), true);
      }

      const un = runSetup({ uninstall: true, node: true, providerId: 'agy', env, serviceExec: exec });
      if (process.platform === 'linux' || process.platform === 'darwin') {
        assert.equal(un.service?.action, 'removed');
        assert.equal(existsSync(res.service.path), false);
      }
    } finally {
      rmSync(fakeHome, { recursive: true, force: true });
    }
  });
});
