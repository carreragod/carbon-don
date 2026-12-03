(() => {
  const I18N = {
    zh: {
      'nav.demo': '交互演示',
      'nav.features': '核心特性',
      'nav.cluster': '集群架构',
      'nav.quickstart': '快速上手',
      'hero.eyebrow': '开源 · MIT · 支持 Claude Code & agy',
      'hero.sub':
        '把运行在单台或多台机器 <code>tmux</code> 里的编码 Agent（Claude Code / agy）统一接入你的私人 Discord 作战室。手机随时指挥、监工、热切模型与思考强度、收发截图、跨机操控 tmux —— 只需一个 Bot，零多 Bot 维护成本。',
      'hero.ctaStart': '3 分钟快速部署',
      'hero.ctaGithub': '查看源码',
      'hero.ctaRelease': 'Releases',
      'common.copy': '复制',
      'common.copied': '已复制 ✓',
      'demo.tabSolo': '💬 单聊频道',
      'demo.catLobby': '文字频道',
      'demo.catSolo': '💬 单聊',
      'demo.warroomTopic': '多小弟同屏 · Reply / @Role 精准路由',
      'demo.msg1': '帮我看下 CI 为什么挂了，顺便把单测补上',
      'demo.liveTitle': '⚡ 正在处理 · 2/2 工具完成',
      'demo.replyTitle': '✅ 已完成重构并跑通 70/70 测试',
      'demo.replyBody': '已合并集群心跳看门狗与附件上限校验，准备随时推送。',
      'demo.soloJoinTitle': '🟢 专属单聊已就绪 · 自动回放最近 2 轮',
      'demo.soloJoinBody':
        '直接打字即注入远端 mbp 终端；发 <code>/mode</code> 切过程/答复/静音；发 <code>/end</code> 或「结束」一键收工清频道。',
      'demo.modeV': '实时过程：单卡滚动刷新思考与工具',
      'demo.modeR': '仅推答复：按需点 👀 临时追看',
      'demo.modeQ': '静音：仅报错或需拍板时提醒',
      'demo.agentsTopic': '跨机集群发现 · 一键拉入 / 预览 / 退下',
      'demo.agentsHead': '🛰️ 集群运行中的 Agent（26 个）',
      'demo.inSolo': '单聊中',
      'demo.keysTopic': '热切模型 · 思考强度 · 快捷键 · 交互提问',
      'demo.askTitle': '❓ 小弟发起交互提问（原生 Modal 表单）',
      'demo.askDesc': '手机端零延迟一次性选完多道单选/多选题，自动 Esc 关闭终端弹窗并精准注入答案。',
      'demo.askBtn': '📝 打开表单作答',
      'demo.askSkip': '跳过',
      'crew.kicker': '12 款内置赛博黑帮头像 · 自动同步 Discord CDN',
      'crew.desc':
        '每个入群的小弟自动分配不重复的专属头像、彩色左边框与 @Role 徽章，也支持放入 <code>~/.config/carbon-don/avatars/</code> 自定义。',
      'feat.kicker': '核心能力',
      'feat.title': '为真实多 Agent 开发工作流打造',
      'feat.sub': '不折腾多个 Discord Bot，不装一堆胶水插件，一台手机管完所有开发机的 tmux 编码助手。',
      'feat.c1Title': '单 Bot 群聊大厅（#warroom）',
      'feat.c1Desc':
        '基于 Application Webhook 拟人化多角色：每个 Agent 拥有独立头像、边框色与 <code>@Role</code>。直接 Reply 或 <code>@小弟</code> 精准注入对应 tmux pane，绝不串线误发。',
      'feat.c2Title': '独立单聊频道 · 回放 · /mode · /end',
      'feat.c2Desc':
        '一键在侧栏 <code>💬 单聊</code> 建专属频道，入群自动回放最近 1–2 轮历史上下文；<code>/mode</code> 立刻弹三档下拉（过程 / 答复 / 静音），<code>/end</code> 或发「结束」秒退场并清理频道。',
      'feat.c3Title': '手机全功能遥控（/agents · /keys · /tmux）',
      'feat.c3Desc':
        '无需连 SSH：按机器 + session 筛选全部 Agent、预览对话上下文、热切模型与思考强度、发 <code>Esc</code>/<code>Ctrl+C</code>，还能跨机远程新建/关闭 tmux 会话与实时看屏。',
      'feat.c4Title': '原生交互表单 & 双向传图',
      'feat.c4Desc':
        '<code>ask_question</code> / <code>AskUserQuestion</code> 自动转为 Discord 原生 Modal 表单一次提交；Discord 发图自动跨机落盘注入路径，终端 <code>carbon-don send</code> 直接发回。',
      'feat.c5Title': '全内置 tmux 引擎，零第三方 Skill',
      'feat.c5Desc':
        '以稳定主键 <code>%pane_id</code> 通信，原生支持多套 <code>~/.claude-*</code> 配置自动发现与 PID 会话反查。仅内置 1 个自动软链的自身 Skill，装完即可口头喊小弟进退群。',
      'feat.c6Title': '跨平台开机自启 & 工业级稳态',
      'feat.c6Desc':
        '一行 <code>carbon-don setup --autostart</code> 托管 Linux <code>systemd --user</code> 与 macOS <code>launchd</code>；自带心跳看门狗、原子状态落盘、代理隔离与孤儿资源自动回收。',
      'cluster.kicker': '多机集群架构',
      'cluster.title': '单包双角色，Tailscale 内网直连',
      'cluster.sub':
        '主控台连 Discord，笔记本 / Mac mini / 远端 GPU 机只跑轻量节点 —— 不需要填 Discord Bot Token，合盖离线自动保护，开盖秒级重连。',
      'cluster.n1': '私人服务器 · #warroom + 💬 单聊 + Slash 面板',
      'cluster.n2Title': '主控台（Linux / macOS）',
      'cluster.n2': '持有唯一 Bot Token · 路由 / 状态 / 附件桥接',
      'cluster.n3Title': '多台工作节点（免 Token）',
      'cluster.n3': 'MacBook / Mac mini / 云服务器 · 懒加载不引 discord.js',
      'cluster.p1Title': '🔐 零公网暴露',
      'cluster.p1Desc': '集群 WS 绑定 Tailscale 内网 IP，握手全程 HMAC-SHA256 签名校验。',
      'cluster.p2Title': '💤 合盖离线保护',
      'cluster.p2Desc': '节点离线时保留已入群成员与单聊频道不误删，开盖重连无缝续聊。',
      'cluster.p3Title': '📦 协议零错配',
      'cluster.p3Desc': 'Hub 与 Node 共用同一个 npm 包，一行命令双端同步平滑升级。',
      'qs.kicker': '3 分钟上手',
      'qs.title': '纯 HTTPS 直装，免登录 npm，开箱即自启',
      'qs.tabHub': '1. 主控台部署 (Hub)',
      'qs.tabNode': '2. 接入第二台机器 (Node)',
      'qs.tabCmds': '3. 高频指令速查',
      'qs.hubStep1': '安装预构建包并初始化（自动装 Hook、Skill 与开机自启）',
      'qs.hubStep2': '填写配置（基础项放 .env，Token 与代理放 .env.local）并启动自检',
      'qs.nodeStep1': '在第二台机器（macOS / Linux）安装并初始化 Node 模式（无需 Bot Token）',
      'qs.nodeStep2': '填写主 Hub Tailscale WS 地址与共享 HUB_SECRET，加载自启',
      'qs.cmdAgents': '按机器 + session 筛选全部 Agent，预览上下文、一键拉入群聊/单聊或退下',
      'qs.cmdKeys': '遥控面板：热切模型与思考强度、发 Esc / Alt+M / S-Tab / Ctrl+C',
      'qs.cmdMode': '直接弹 3 档列表（verbose / reply / quiet），单聊内自动锁定当前小弟',
      'qs.cmdEnd': '在单聊频道一键收工并清理频道（也可直接发「结束」，不杀终端进程）',
      'qs.cmdTmux': '跨机新建 tmux session / window、执行命令看屏、发 Ctrl+C 或关闭窗格',
      'qs.cmdCli': '在终端对 Agent 说「加入 don」「单聊加入 don」「把这张图发到 don」即可触发',
    },
    en: {
      'nav.demo': 'Demo',
      'nav.features': 'Features',
      'nav.cluster': 'Cluster',
      'nav.quickstart': 'Quick Start',
      'hero.eyebrow': 'Open Source · MIT · Claude Code & agy',
      'hero.sub':
        'Bridge your <code>tmux</code> coding agents (Claude Code &amp; agy) across one or many machines into a single private Discord warroom. Command, monitor live progress, hot-switch models &amp; effort, exchange screenshots, and control remote tmux from your phone — with just one Discord Bot.',
      'hero.ctaStart': '3-Min Quick Start',
      'hero.ctaGithub': 'View on GitHub',
      'hero.ctaRelease': 'Releases',
      'common.copy': 'Copy',
      'common.copied': 'Copied ✓',
      'demo.tabSolo': '💬 Solo Room',
      'demo.catLobby': 'TEXT CHANNELS',
      'demo.catSolo': '💬 SOLO',
      'demo.warroomTopic': 'Multi-agent lobby · Reply / @Role routing',
      'demo.msg1': 'Check why GitHub CI failed and add a regression test.',
      'demo.liveTitle': '⚡ Running · 2/2 tools completed',
      'demo.replyTitle': '✅ Refactor complete — 70/70 tests passing',
      'demo.replyBody': 'Added cluster heartbeat watchdog and attachment size guards. Ready to push.',
      'demo.soloJoinTitle': '🟢 Solo channel ready · Replayed last 2 turns',
      'demo.soloJoinBody':
        'Type directly to inject into remote mbp tmux; use <code>/mode</code> for verbose/reply/quiet; run <code>/end</code> to dismiss &amp; clean up.',
      'demo.modeV': 'Live progress: streaming thoughts & tools in one card',
      'demo.modeR': 'Replies only: react 👀 on your message to watch live',
      'demo.modeQ': 'Quiet: only alert on errors or approval prompts',
      'demo.agentsTopic': 'Cluster discovery · Join / Peek / Dismiss',
      'demo.agentsHead': '🛰️ Active Agents Across Cluster (26)',
      'demo.inSolo': 'In Solo',
      'demo.keysTopic': 'Hot-switch model · Effort · Keys · Prompts',
      'demo.askTitle': '❓ Interactive Agent Prompt (Native Modal)',
      'demo.askDesc':
        'Answer single/multi-select questions in one native Discord modal; auto-sends Esc and injects structured choices.',
      'demo.askBtn': '📝 Open Form',
      'demo.askSkip': 'Skip',
      'crew.kicker': '12 Built-in Cyber-Noir Avatars · Auto-Synced to Discord CDN',
      'crew.desc':
        'Every agent automatically gets a unique portrait, accent border, and @Role badge. Drop your own PNG/JPG/WEBP into <code>~/.config/carbon-don/avatars/</code> anytime.',
      'feat.kicker': 'Capabilities',
      'feat.title': 'Built for real multi-agent dev workflows',
      'feat.sub': 'No bot-pool sprawl, no brittle third-party skills — command every dev box from one pocket warroom.',
      'feat.c1Title': 'Single-Bot Group Lobby (#warroom)',
      'feat.c1Desc':
        'Application-owned Webhooks give every agent its own avatar, border color, and <code>@Role</code>. Reply or <code>@mention</code> routes straight to the exact tmux pane.',
      'feat.c2Title': 'Dedicated Solo Channels · Replay · /mode · /end',
      'feat.c2Desc':
        'One-click private text channel under <code>💬 Solo</code> with automatic 1–2 turn history replay, instant <code>/mode</code> dropdown (verbose / reply / quiet), and zero-arg <code>/end</code> cleanup.',
      'feat.c3Title': 'Full Mobile Remote (/agents · /keys · /tmux)',
      'feat.c3Desc':
        'No SSH required: filter agents by machine &amp; tmux session, peek context, hot-switch model &amp; effort, send <code>Esc</code>/<code>Ctrl+C</code>, or create &amp; inspect remote tmux windows.',
      'feat.c4Title': 'Native Question Modals & Two-Way Media',
      'feat.c4Desc':
        '<code>ask_question</code> / <code>AskUserQuestion</code> become native Discord modals. Drop images in Discord to save across machines and inject local paths; run <code>carbon-don send</code> to ship screenshots back.',
      'feat.c5Title': 'Built-in tmux Engine, Zero Extra Skills',
      'feat.c5Desc':
        'Anchored on immutable <code>%pane_id</code>, with multi-dir <code>~/.claude-*</code> discovery and PID session resolution. Only one built-in skill, symlinked automatically by setup.',
      'feat.c6Title': 'Autostart & Production Hardening',
      'feat.c6Desc':
        'One command <code>carbon-don setup --autostart</code> manages Linux <code>systemd --user</code> and macOS <code>launchd</code>, with heartbeat watchdogs, atomic state writes, and orphan cleanup.',
      'cluster.kicker': 'Multi-Machine Cluster',
      'cluster.title': 'One package, two roles, over Tailscale',
      'cluster.sub':
        'Only your Hub holds the Discord Bot Token. Laptops, Mac minis, and remote GPU servers run lightweight worker nodes with lid-close protection and automatic reconnect.',
      'cluster.n1': 'Private server · #warroom + 💬 Solo + Slash panels',
      'cluster.n2Title': 'Main Hub (Linux / macOS)',
      'cluster.n2': 'Holds the sole Bot Token · Routing / State / Media bridge',
      'cluster.n3Title': 'Worker Nodes (Tokenless)',
      'cluster.n3': 'MacBook / Mac mini / Cloud boxes · Lazy-loaded, no discord.js',
      'cluster.p1Title': '🔐 Zero Public Exposure',
      'cluster.p1Desc': 'Bind cluster WS to your Tailscale IP with HMAC-SHA256 authenticated handshakes.',
      'cluster.p2Title': '💤 Lid-Close Protection',
      'cluster.p2Desc': 'Offline nodes keep their joined members and solo channels intact until they reconnect.',
      'cluster.p3Title': '📦 Zero Protocol Drift',
      'cluster.p3Desc': 'Hub and Node share one npm package — upgrade both sides smoothly in lockstep.',
      'qs.kicker': 'Quick Start',
      'qs.title': 'Install directly via HTTPS — no npm login needed',
      'qs.tabHub': '1. Deploy Main Hub',
      'qs.tabNode': '2. Add Worker Node',
      'qs.tabCmds': '3. Command Cheat Sheet',
      'qs.hubStep1': 'Install prebuilt release tarball and initialize hooks, skill & autostart',
      'qs.hubStep2': 'Fill .env & .env.local (token/proxy), then install service & run doctor',
      'qs.nodeStep1': 'Install on a second machine (macOS / Linux) in tokenless Node mode',
      'qs.nodeStep2': 'Point HUB_URL to your Hub Tailscale WS and share HUB_SECRET',
      'qs.cmdAgents': 'Browse all cluster agents by machine + session, peek context, join group/solo, or dismiss',
      'qs.cmdKeys': 'Remote panel: hot-switch model & effort, send Esc / Alt+M / S-Tab / Ctrl+C',
      'qs.cmdMode': 'Instant 3-level dropdown (verbose / reply / quiet), auto-targeting current solo channel',
      'qs.cmdEnd': 'End current solo chat and clean up the channel (never kills the tmux agent process)',
      'qs.cmdTmux': 'Create remote tmux sessions/windows, run commands with screen capture, or kill panes',
      'qs.cmdCli': 'Tell your terminal agent "join don", "solo join don", or "send this image to don"',
    },
  };

  let currentLang = localStorage.getItem('cd-site-lang') === 'en' ? 'en' : 'zh';

  function applyLang(lang) {
    currentLang = lang;
    localStorage.setItem('cd-site-lang', lang);
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    const dict = I18N[lang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && dict[key]) {
        el.innerHTML = dict[key];
      }
    });
    const label = document.getElementById('langLabel');
    if (label) label.textContent = lang === 'en' ? '中文' : 'EN';
  }

  document.getElementById('langToggle')?.addEventListener('click', () => {
    applyLang(currentLang === 'zh' ? 'en' : 'zh');
  });

  // Interactive Discord Warroom View Switcher
  function switchDemoView(view) {
    document.querySelectorAll('.wtab').forEach((btn) => {
      const active = btn.getAttribute('data-view') === view;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.dc-ch').forEach((ch) => {
      ch.classList.toggle('active', ch.getAttribute('data-view-jump') === view);
    });
    document.querySelectorAll('.dc-view').forEach((panel) => {
      panel.classList.toggle('active', panel.getAttribute('data-panel') === view);
    });
  }

  document.querySelectorAll('.wtab').forEach((btn) => {
    btn.addEventListener('click', () => switchDemoView(btn.getAttribute('data-view')));
  });

  document.querySelectorAll('.dc-ch').forEach((ch) => {
    ch.addEventListener('click', () => switchDemoView(ch.getAttribute('data-view-jump')));
  });

  // Quick Start Tabs
  document.querySelectorAll('.qtab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-qtab');
      document.querySelectorAll('.qtab').forEach((t) => {
        const active = t.getAttribute('data-qtab') === target;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.qs-panel').forEach((p) => {
        p.classList.toggle('active', p.getAttribute('data-qpanel') === target);
      });
    });
  });

  // Copy Buttons
  document.querySelectorAll('.btn-copy').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetId = btn.getAttribute('data-copy-target');
      const el = targetId ? document.getElementById(targetId) : null;
      if (!el) return;
      const text = el.textContent?.trim() || '';
      try {
        await navigator.clipboard.writeText(text);
        btn.classList.add('copied');
        btn.textContent = I18N[currentLang]['common.copied'];
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.textContent = I18N[currentLang]['common.copy'];
        }, 1600);
      } catch {
        // Fallback selection
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    });
  });

  applyLang(currentLang);
})();
