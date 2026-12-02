/**
 * `carbon-don setup`（与 `--uninstall`）：
 *  - 初始化 ~/.config/carbon-don/.env（若不存在）
 *  - 遍历所有已注册的 AgentProvider，分别调用 provider.installHook / uninstallHook（零硬编码）
 *  - 将 skills/carbon-don 软链到各 Agent 自报的全局 skills 目录（provider.globalSkillDirs，可多个）
 *  - 安装 ~/.local/bin/carbon-don 入口脚本，供任意目录下的 Agent 直接调用 CLI
 */
import { randomBytes } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveHomeDir } from './config.ts';
import { listProviders } from './providers/registry.ts';
import type { HookInstallReport } from './providers/types.ts';
import {
  installService,
  uninstallService,
  type ServiceExec,
  type ServiceReport,
} from './service.ts';

export type SkillLinkReport = {
  path: string;
  action: 'linked' | 'removed' | 'unchanged' | 'skipped';
  note?: string;
};

export type SetupResult = {
  envPath: string;
  envAction: 'created' | 'unchanged';
  hooks: HookInstallReport[];
  skills: SkillLinkReport[];
  bin: { path: string; action: 'installed' | 'removed' | 'unchanged' };
  service?: ServiceReport;
};

export function repoRoot(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  return resolve(here, '..');
}

function ensureEnvFile(
  env: NodeJS.ProcessEnv,
  isNode = false,
): { path: string; action: 'created' | 'unchanged' } {
  const home = resolveHomeDir(env);
  const envPath = join(home, '.env');
  if (existsSync(envPath)) return { path: envPath, action: 'unchanged' };

  mkdirSync(home, { recursive: true, mode: 0o700 });
  const templateName = isNode ? '.env.node.example' : '.env.example';
  const examplePath = join(repoRoot(), templateName);
  let content = existsSync(examplePath)
    ? readFileSync(examplePath, 'utf8')
    : isNode
      ? 'NODE_NAME=laptop\nHUB_URL=ws://100.64.0.10:7391/ws/node\nHUB_SECRET=\n'
      : 'DISCORD_BOT_TOKEN=\nDISCORD_GUILD_ID=\nDISCORD_CHANNEL_ID=\nALLOWED_USERS=\nHUB_SECRET=\n';
  if (!isNode) {
    const secret = randomBytes(24).toString('hex');
    content = content.includes('HUB_SECRET=')
      ? content.replace(/^HUB_SECRET=.*$/m, `HUB_SECRET=${secret}`)
      : `${content}\nHUB_SECRET=${secret}\n`;
  }
  writeFileSync(envPath, content, { mode: 0o600 });
  return { path: envPath, action: 'created' };
}

/** 将 hooks/carbon-don-hook.sh 与 skills/carbon-don/ 同步到 ~/.config/carbon-don/ 固定目录，避免全局包升级或 npx 缓存清理后断链。 */
function syncRuntimeAssets(
  root: string,
  homeDir: string,
  uninstall: boolean,
): { hookScriptPath: string; skillSrc: string; cleanup(): void } {
  const stagedHookPath = join(homeDir, 'bin', 'carbon-don-hook.sh');
  const stagedSkillDir = join(homeDir, 'skills', 'carbon-don');
  const stagedSkillMd = join(stagedSkillDir, 'SKILL.md');
  const pkgHookPath = join(root, 'hooks', 'carbon-don-hook.sh');
  const pkgSkillMd = join(root, 'skills', 'carbon-don', 'SKILL.md');

  if (!uninstall) {
    if (existsSync(pkgHookPath)) {
      const content = readFileSync(pkgHookPath, 'utf8');
      mkdirSync(dirname(stagedHookPath), { recursive: true, mode: 0o755 });
      if (!existsSync(stagedHookPath) || readFileSync(stagedHookPath, 'utf8') !== content) {
        writeFileSync(stagedHookPath, content, { mode: 0o755 });
      }
      chmodSync(stagedHookPath, 0o755);
    }
    if (existsSync(pkgSkillMd)) {
      const content = readFileSync(pkgSkillMd, 'utf8');
      mkdirSync(stagedSkillDir, { recursive: true, mode: 0o755 });
      if (!existsSync(stagedSkillMd) || readFileSync(stagedSkillMd, 'utf8') !== content) {
        writeFileSync(stagedSkillMd, content, { mode: 0o644 });
      }
    }
  }

  return {
    hookScriptPath: existsSync(stagedHookPath) ? stagedHookPath : pkgHookPath,
    skillSrc: existsSync(stagedSkillDir) ? stagedSkillDir : join(root, 'skills', 'carbon-don'),
    cleanup() {
      if (!uninstall) return;
      try {
        if (existsSync(stagedHookPath)) unlinkSync(stagedHookPath);
      } catch {
        /* ignore */
      }
      try {
        if (existsSync(stagedSkillDir)) rmSync(stagedSkillDir, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    },
  };
}

function linkSkill(sourceDir: string, targetPath: string, uninstall: boolean): SkillLinkReport {
  if (uninstall) {
    try {
      const st = lstatSync(targetPath);
      if (st.isSymbolicLink() && readlinkSync(targetPath) === sourceDir) {
        unlinkSync(targetPath);
        return { path: targetPath, action: 'removed' };
      }
      return { path: targetPath, action: 'unchanged' };
    } catch {
      return { path: targetPath, action: 'unchanged' };
    }
  }

  try {
    const st = lstatSync(targetPath);
    if (st.isSymbolicLink()) {
      if (readlinkSync(targetPath) === sourceDir) return { path: targetPath, action: 'unchanged' };
      unlinkSync(targetPath);
    } else {
      return { path: targetPath, action: 'skipped', note: '目标已存在且非软链，未覆盖' };
    }
  } catch {
    /* 不存在 */
  }
  mkdirSync(dirname(targetPath), { recursive: true });
  symlinkSync(sourceDir, targetPath);
  return { path: targetPath, action: 'linked' };
}

function manageBinWrapper(
  root: string,
  env: NodeJS.ProcessEnv,
  uninstall: boolean,
): { path: string; action: 'installed' | 'removed' | 'unchanged' } {
  const binDir = join(env.HOME || homedir(), '.local', 'bin');
  const binPath = join(binDir, 'carbon-don');
  const distEntry = join(root, 'dist', 'cli.js');
  const cliEntry = existsSync(distEntry) ? distEntry : join(root, 'src', 'cli.ts');
  const marker = '# carbon-don managed wrapper';

  if (uninstall) {
    if (existsSync(binPath)) {
      const content = readFileSync(binPath, 'utf8');
      if (content.includes(marker)) {
        unlinkSync(binPath);
        return { path: binPath, action: 'removed' };
      }
    }
    return { path: binPath, action: 'unchanged' };
  }

  const script = `#!/usr/bin/env bash\n${marker}\nexec node "${cliEntry}" "$@"\n`;
  if (existsSync(binPath) && readFileSync(binPath, 'utf8') === script) {
    return { path: binPath, action: 'unchanged' };
  }
  mkdirSync(binDir, { recursive: true });
  writeFileSync(binPath, script, { mode: 0o755 });
  chmodSync(binPath, 0o755);
  return { path: binPath, action: 'installed' };
}

export function flattenHookReports(
  res: HookInstallReport | HookInstallReport[],
): HookInstallReport[] {
  return Array.isArray(res) ? res : [res];
}

function realDir(p: string): string | undefined {
  try {
    return realpathSync(p);
  } catch {
    return undefined;
  }
}

/**
 * 在多个 skills 目录下建/拆 carbon-don 软链。
 * 若某目录本身（或其软链）与前面已处理的目录指向同一真实位置（如 ~/.claude-team/skills → ~/.claude/skills），
 * 则只记一条 unchanged，不重复建链，也绝不破坏该目录软链。
 */
export function manageSkillLinks(
  sourceDir: string,
  skillDirs: readonly string[],
  uninstall: boolean,
): SkillLinkReport[] {
  const out: SkillLinkReport[] = [];
  const handled = new Map<string, string>();
  for (const dir of skillDirs) {
    const target = join(dir, 'carbon-don');
    const real = realDir(dir) ?? resolve(dir);
    const first = handled.get(real);
    if (first !== undefined) {
      if (first !== dir) {
        out.push({ path: target, action: 'unchanged', note: `与 ${first} 为同一目录（软链共享），无需重复处理` });
      }
      continue;
    }
    handled.set(real, dir);
    out.push(linkSkill(sourceDir, target, uninstall));
  }
  return out;
}

export function runSetup(
  opts: {
    uninstall?: boolean;
    providerId?: string;
    node?: boolean;
    autostart?: boolean;
    env?: NodeJS.ProcessEnv;
    serviceExec?: ServiceExec;
  } = {},
): SetupResult {
  const env = opts.env ?? process.env;
  const uninstall = Boolean(opts.uninstall);
  const filter = opts.providerId?.trim() || undefined;
  const root = repoRoot();
  const homeDir = resolveHomeDir(env);

  const envRes = uninstall
    ? { path: join(homeDir, '.env'), action: 'unchanged' as const }
    : ensureEnvFile(env, Boolean(opts.node));

  const staged = syncRuntimeAssets(root, homeDir, uninstall);
  const { hookScriptPath, skillSrc } = staged;

  const providers = listProviders().filter((p) => !filter || p.id === filter);
  const hooks: HookInstallReport[] = [];
  for (const provider of providers) {
    const res = uninstall
      ? provider.uninstallHook({ hookScriptPath, env })
      : provider.installHook({ hookScriptPath, env });
    hooks.push(...flattenHookReports(res));
  }

  const skillDirs = providers.flatMap((p) => p.globalSkillDirs?.(env) ?? []);
  const skills = manageSkillLinks(skillSrc, skillDirs, uninstall);
  const bin = manageBinWrapper(root, env, uninstall);

  let service: ServiceReport | undefined;
  const role = opts.node ? 'node' : 'hub';
  if (uninstall) {
    const removed = uninstallService({ role, env, rootDir: root, exec: opts.serviceExec });
    if (removed.action !== 'unchanged') service = removed;
  } else if (opts.autostart) {
    service = installService({ role, env, rootDir: root, exec: opts.serviceExec });
  }

  staged.cleanup();

  return {
    envPath: envRes.path,
    envAction: envRes.action,
    hooks,
    skills,
    bin,
    ...(service ? { service } : {}),
  };
}
