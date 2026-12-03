(() => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const I18N = {
    zh: {
      'nav.harness': '原生 Harness',
      'nav.features': '核心能力',
      'nav.crew': '黑帮小弟',
      'nav.cluster': '指挥拓扑',
      'nav.quickstart': '快速上手',
      'hero.telemetry': 'SYS // NATIVE HARNESS · ZERO API WRAPPER · MIT',
      'hero.harnessCallout':
        '<strong>原生 Harness 直连</strong> — 不重写 Agent、不走 API 套壳，100% 保留 Claude Code &amp; agy 原生 TUI、MCP、Skills、Subagents 与订阅额度。',
      'hero.sub':
        '把运行在单台或多台机器 <code>tmux</code> 里的活体编码 Agent 接入你的私人 Discord 作战室。出门用手机指挥监工、热切模型、批复提问、收发截图，回到桌前继续在原终端无缝接力。',
      'hero.ctaStart': '<span>3 分钟部署作战室</span>',
      'hero.ctaTopology': '查看指挥拓扑',
      'deploy.modalTitle': '⚡ 3 分钟部署你的私人作战室',
      'deploy.modalSub': '原地查看安装命令 · 纯 HTTPS 直装，免登录 npm',
      'deploy.jumpFull': '或跳至页底完整说明 ↓',
      'common.copy': '复制',
      'common.copied': '已复制 ✓',
      'demo.tabVideo': '▶ 同步视频',
      'demo.tabSolo': '单聊 + /mode',
      'demo.replay': '重放同步',
      'demo.ch1': '01 发令',
      'demo.ch2': '02 回传',
      'demo.ch3': '03 镜像',
      'demo.ch4': '04 /mode',
      'demo.expand': '放大',
      'demo.modalTitle': 'Discord ⇄ 原生 tmux 实时双向同步演示',
      'demo.modalClose': '关闭',
      'demo.catLobby': '文字频道',
      'demo.catSolo': '💬 单聊',
      'demo.warroomTopic': '多小弟同屏 · Reply / @Role 精准路由',
      'demo.msg1': '用原生 MCP 查下线上日志，修完直接跑全量测试',
      'demo.liveTitle': '⚡ 正在处理 · Native MCP + 2 工具完成',
      'demo.replyTitle': '✅ 桌面终端续聊已自动镜像（EchoGuard 零重复）',
      'demo.replyBody': '原生 Claude Code 子代理已完成代码审查，PR 已就绪。',
      'demo.soloJoinTitle': '🟢 专属单聊已就绪 · 自动回放最近 2 轮',
      'demo.soloJoinBody':
        '直接打字注入远端 mbp 原生终端；<code>/mode</code> 秒弹 3 档列表；<code>/end</code> 或「结束」收工清频道。',
      'demo.modeV': '实时过程：单卡滚动刷新思考与工具',
      'demo.modeR': '仅推答复：按需点 👀 临时追看',
      'demo.modeQ': '静音：仅报错或需拍板时提醒',
      'demo.agentsTopic': '跨机集群发现 · 一键拉入 / 预览 / 退下',
      'demo.agentsHead': '🛰️ 集群运行中的原生 Harness（26 个）',
      'demo.inSolo': '单聊中',
      'demo.keysTopic': '热切原生模型 · 思考强度 · 快捷键 · 表单',
      'demo.askTitle': '❓ 原生 AskUserQuestion → Discord Modal',
      'demo.askDesc': '手机端零延迟一次性选完所有单选/多选题，自动发送 Esc 关闭终端弹窗并精准注入答案。',
      'demo.askBtn': '打开表单作答',
      'demo.askSkip': '跳过',
      'harness.kicker': 'CORE ARCHITECTURE // 100% NATIVE HARNESS',
      'harness.title': '不重写 Agent，不走 API 套壳 —— 直接接管你的原生 Harness',
      'harness.sub':
        '市面上大多数聊天机器人都在重写简陋的 Agent 循环或调无头 API，把你精心调教的本地环境全扔了。carbon-don 直接桥接 tmux 里正在运行的真实 Claude Code &amp; agy。',
      'harness.badTitle': '传统套壳 Bot / 自建 Agent 循环',
      'harness.bad1': '丢掉原生 Claude Code / agy 交互 TUI，只能用阉割版对话循环',
      'harness.bad2': '本地配好的 MCP、Skills、Subagents、Hooks、权限策略全失效',
      'harness.bad3': '必须填 API Key 按 Token 烧钱，无法复用 Pro / Max / CLI 订阅额度',
      'harness.bad4': '手机聊天与电脑终端彻底割裂，回到工位无法接手同一个上下文',
      'harness.goodTitle': '直接桥接真实 tmux 原生 Harness',
      'harness.good1': '原汁原味运行官方 Claude Code &amp; agy TUI，上游升级自动享受全部新能力',
      'harness.good2':
        '100% 保留原生 MCP、Skills、Subagents、Hooks、<code>/model</code>、<code>/effort</code> 与 <code>AskUserQuestion</code>',
      'harness.good3':
        '零额外 API 费用：直接跑在你本机已登录的订阅账号与多套 <code>~/.claude-*</code> 配置上',
      'harness.good4':
        '桌面 tmux ⇄ 手机 Discord 共享同一活体会话，离开工位切手机、回来继续敲键盘，EchoGuard 零重复',
      'harness.p1': '零重写运行时',
      'harness.p2': '零额外 API 账单',
      'harness.p3': '全原生 MCP &amp; Skills',
      'harness.p4': '桌面 ⇄ 手机无缝接力',
      'feat.kicker': 'CAPABILITIES // TACTICAL BENTO',
      'feat.title': '为真实多 Agent 开发工作流打造',
      'feat.sub': '不折腾多个 Discord Bot，不装胶水插件，一台手机指挥所有开发机的原生编码助手。',
      'feat.c1Title': '100% 原生 Harness · 桌面手机实时双工',
      'feat.c1Desc':
        '通过原生 Hook + 增量 JSONL 游标 + tmux 稳定主键 <code>%pane_id</code> 双向同步，完整保留 Claude Code 与 agy 的原生推理体验。离开电脑切手机，回到工位直接敲终端，EchoGuard 自动去重。',
      'feat.c2Title': '单 Bot 群聊大厅',
      'feat.c2Desc':
        '基于 Application Webhook 拟人化多角色：独立头像、左边框色与 <code>@Role</code>。Reply 或 <code>@小弟</code> 精准路由到对应 pane，零多 Bot 维护成本。',
      'feat.c3Title': '独立单聊频道',
      'feat.c3Desc':
        '侧栏独立文字频道，入群自动回放最近 1–2 轮历史；<code>/mode</code> 立刻弹三档列表（过程 / 答复 / 静音），<code>/end</code> 或发「结束」收工清频道。',
      'feat.c4Title': '手机全功能遥控（/agents · /keys · /tmux）',
      'feat.c4Desc':
        '无需连 SSH：按机器 + session 筛选全部 Agent、热切原生模型与思考强度，远程新建/关闭 tmux 会话。试着按下面任意快捷键体验：',
      'feat.keyHint': '← 点按键试发 tmux 信号',
      'feat.c5Title': '原生 Modal 表单 &amp; 双向传图',
      'feat.c5Desc':
        '<code>AskUserQuestion</code> 转为 Discord 原生弹窗一次选完提交；发图自动跨机落盘注入路径，终端 <code>carbon-don send</code> 直接传回。',
      'feat.c6Title': '内置 tmux 引擎，零第三方 Skill',
      'feat.c6Desc':
        '全部 tmux 通信与多目录 PID 会话反查内置在项目中，只需装 <code>carbon-don</code> 一个包即可开箱运行。',
      'feat.c7Title': '开机自启 &amp; 工业级稳态',
      'feat.c7Desc':
        '一行 <code>setup --autostart</code> 托管 Linux <code>systemd --user</code> 与 macOS <code>launchd</code>；自带心跳看门狗、原子落盘与孤儿资源回收。',
      'crew.kicker': 'THE SILICON SYNDICATE // 12 BUILT-IN PORTRAITS',
      'crew.title': '一位碳基教父，十二位赛博硅基打手',
      'crew.desc':
        '每个入群小弟自动分配不重复的赛博黑帮头像与彩色徽章，自动托管到 Discord CDN；也可把自定义图片丢进 <code>~/.config/carbon-don/avatars/</code>。点击任意角色查看档案：',
      'crew.donQuote': '「我只发号施令，剩下交给 tmux 里的硅基兄弟们。」',
      'cluster.kicker': 'COMMAND TOPOLOGY // BOSS → DISCORD → HUB → TMUX',
      'cluster.title': '从老大一声令下，到全集群原生终端执行',
      'cluster.sub':
        '手机或桌面在 Discord 作战室发消息、传截图、点按钮；唯一持 Token 的主 Hub 实时调度本机与 Tailscale 远端节点，合盖保护不丢频道。',
      'topo.legOnline': '在线绿线 · 指令/WS',
      'topo.legSleep': '合盖离线保护',
      'topo.legLocal': '本机直连 tmux',
      'topo.btnLid': '模拟 mbp 合盖',
      'topo.btnLidWake': '模拟 mbp 开盖重连',
      'topo.btnPulse': '派发跨机指令',
      'topo.pillBoss': '老大 (YOU)',
      'topo.pillDiscord': 'Discord 作战室',
      'cluster.p1Title': '零公网暴露',
      'cluster.p1Desc': '集群 WS 绑定 Tailscale 内网 IP，握手全程 HMAC-SHA256 签名校验。',
      'cluster.p2Title': '合盖离线保护',
      'cluster.p2Desc': '节点离线时保留已入群成员与单聊频道不误删，开盖重连无缝续聊。',
      'cluster.p3Title': '协议零错配',
      'cluster.p3Desc': 'Hub 与 Node 共用同一个 npm 包，一行命令双端同步平滑升级。',
      'qs.kicker': 'DEPLOY IN 3 MINUTES',
      'qs.title': '纯 HTTPS 直装，免登录 npm，开箱即自启',
      'qs.tabHub': '1. 主控台部署 (Hub)',
      'qs.tabNode': '2. 接入第二台机器 (Node)',
      'qs.tabCmds': '3. 高频指令速查',
      'qs.hubStep1': '安装预构建包并初始化（自动装 Hook、Skill 与开机自启）',
      'qs.hubStep2': '填写配置（基础项放 .env，Token 与代理放 .env.local）并启动自检',
      'qs.nodeStep1': '在第二台机器（macOS / Linux）安装并初始化 Node 模式（无需 Bot Token）',
      'qs.nodeStep2': '填写主 Hub Tailscale WS 地址与共享 HUB_SECRET，加载自启',
      'qs.cmdAgents': '按机器 + session 筛选全部原生 Agent，预览上下文、一键拉入群聊/单聊或退下',
      'qs.cmdKeys': '遥控面板：热切原生模型与思考强度、发 Esc / Alt+M / S-Tab / Ctrl+C',
      'qs.cmdMode': '选完命令直接弹 3 档列表（verbose / reply / quiet），单聊内自动锁定当前小弟',
      'qs.cmdEnd': '在单聊频道一键收工并清理频道（也可直接发「结束」，绝不杀终端进程）',
      'qs.cmdTmux': '跨机新建 tmux session / window、执行命令看屏、发 Ctrl+C 或关闭窗格',
      'qs.cmdCli': '在终端对 Agent 说「加入 don」「单聊加入 don」「把这张图发到 don」即可触发',
    },
    en: {
      'nav.harness': 'Native Harness',
      'nav.features': 'Capabilities',
      'nav.crew': 'The Crew',
      'nav.cluster': 'Topology',
      'nav.quickstart': 'Quick Start',
      'hero.telemetry': 'SYS // NATIVE HARNESS · ZERO API WRAPPER · MIT',
      'hero.harnessCallout':
        '<strong>100% Native Harness</strong> — No re-implemented agent loop, no headless API wrapper. Keep your real Claude Code &amp; agy TUI, native MCP, Skills, Subagents, and subscription quota.',
      'hero.sub':
        'Bridge live <code>tmux</code> coding agents across one or many machines into your private Discord warroom. Command, monitor, switch models, and ship screenshots from your phone — then walk back to your desk and keep typing in the exact same terminal.',
      'hero.ctaStart': '<span>Deploy in 3 Minutes</span>',
      'hero.ctaTopology': 'View Command Topology',
      'deploy.modalTitle': '⚡ Deploy Your Warroom in 3 Minutes',
      'deploy.modalSub': 'Stay right here · Direct HTTPS install, no npm login',
      'deploy.jumpFull': 'Or jump to full section below ↓',
      'common.copy': 'Copy',
      'common.copied': 'Copied ✓',
      'demo.tabVideo': '▶ Sync Video',
      'demo.tabSolo': 'Solo + /mode',
      'demo.replay': 'Replay Video',
      'demo.ch1': '01 Order',
      'demo.ch2': '02 Stream',
      'demo.ch3': '03 Mirror',
      'demo.ch4': '04 /mode',
      'demo.expand': 'Expand',
      'demo.modalTitle': 'Discord ⇄ Native tmux Live Sync Demo',
      'demo.modalClose': 'Close',
      'demo.catLobby': 'TEXT CHANNELS',
      'demo.catSolo': '💬 SOLO',
      'demo.warroomTopic': 'Multi-agent lobby · Reply / @Role routing',
      'demo.msg1': 'Use native MCP to inspect prod logs, patch it, and run all tests.',
      'demo.liveTitle': '⚡ Running · Native MCP + 2 tools completed',
      'demo.replyTitle': '✅ Desktop terminal handoff mirrored (EchoGuard zero dupes)',
      'demo.replyBody': 'Native Claude Code subagent finished review — PR is green.',
      'demo.soloJoinTitle': '🟢 Solo channel ready · Replayed last 2 turns',
      'demo.soloJoinBody':
        'Type straight into remote mbp tmux; <code>/mode</code> opens instant 3-level dropdown; <code>/end</code> cleans up.',
      'demo.modeV': 'Live progress: streaming thoughts & tools in one card',
      'demo.modeR': 'Replies only: react 👀 on your message to watch live',
      'demo.modeQ': 'Quiet: only alert on errors or approval prompts',
      'demo.agentsTopic': 'Cluster discovery · Join / Peek / Dismiss',
      'demo.agentsHead': '🛰️ Active Native Harnesses Across Cluster (26)',
      'demo.inSolo': 'In Solo',
      'demo.keysTopic': 'Hot-switch native model · Effort · Keys · Modals',
      'demo.askTitle': '❓ Native AskUserQuestion → Discord Modal',
      'demo.askDesc': 'Complete all single/multi-select questions in one native modal; auto-sends Esc and injects answers.',
      'demo.askBtn': 'Open Form',
      'demo.askSkip': 'Skip',
      'harness.kicker': 'CORE ARCHITECTURE // 100% NATIVE HARNESS',
      'harness.title': "Don't wrap an API. Command the REAL Native Harness.",
      'harness.sub':
        'Most chat bots re-implement stripped-down agent loops over raw APIs, throwing away everything you configured locally. carbon-don bridges your real, live Claude Code &amp; agy inside tmux.',
      'harness.badTitle': 'API Wrapper Bots / Custom Agent Loops',
      'harness.bad1': 'Discards the real Claude Code / agy interactive TUI for a stripped-down loop',
      'harness.bad2': 'Breaks your local MCP servers, Skills, Subagents, Hooks, and permission rules',
      'harness.bad3': 'Forces pay-per-token API keys instead of reusing Pro / Max / CLI OAuth quota',
      'harness.bad4': 'Splits phone chat and desktop terminal into two disconnected sessions',
      'harness.goodTitle': 'Direct Bridge to Your Live tmux Native Harness',
      'harness.good1': 'Runs official unmodified Claude Code &amp; agy TUIs — upstream updates work day one',
      'harness.good2':
        'Preserves 100% of native MCP, Skills, Subagents, Hooks, <code>/model</code>, <code>/effort</code>, and <code>AskUserQuestion</code>',
      'harness.good3':
        'Zero extra API billing: runs directly on your logged-in CLI accounts &amp; multi-dir <code>~/.claude-*</code> setups',
      'harness.good4':
        'Desk tmux ⇄ Phone Discord share one live session with EchoGuard deduplication and zero context split',
      'harness.p1': 'Zero Runtime Rewrite',
      'harness.p2': 'Zero Extra API Billing',
      'harness.p3': '100% Native MCP &amp; Skills',
      'harness.p4': 'Desk ⇄ Phone Handoff',
      'feat.kicker': 'CAPABILITIES // TACTICAL BENTO',
      'feat.title': 'Built for real multi-agent dev workflows',
      'feat.sub': 'One Discord Bot, zero third-party glue skills, total command over every dev machine.',
      'feat.c1Title': '100% Native Harness · Full-Duplex Sync',
      'feat.c1Desc':
        'Native hooks + incremental JSONL cursors + immutable tmux <code>%pane_id</code> keep desktop tmux and mobile Discord in lockstep with EchoGuard deduplication.',
      'feat.c2Title': 'Single-Bot Group Lobby',
      'feat.c2Desc':
        'Application-owned Webhooks give each agent its own portrait, accent border, and <code>@Role</code>. Reply or <code>@mention</code> routes with zero cross-talk.',
      'feat.c3Title': 'Dedicated Solo Channels',
      'feat.c3Desc':
        'Private sidebar channel with 1–2 turn history replay on join, instant <code>/mode</code> 3-level dropdown (verbose / reply / quiet), and zero-arg <code>/end</code> cleanup.',
      'feat.c4Title': 'Full Mobile Remote (/agents · /keys · /tmux)',
      'feat.c4Desc':
        'No SSH needed: filter cluster agents, hot-switch native models &amp; effort, and manage remote tmux windows. Press any tactile keycap below:',
      'feat.keyHint': '← Tap a keycap to test tmux signal',
      'feat.c5Title': 'Native Modals &amp; Two-Way Media',
      'feat.c5Desc':
        '<code>AskUserQuestion</code> becomes a native Discord Modal. Drop screenshots to save across nodes and inject local paths; run <code>carbon-don send</code> to ship files back.',
      'feat.c6Title': 'Built-in tmux Engine, Zero Extra Skills',
      'feat.c6Desc':
        'All tmux control and multi-dir PID session resolution are built straight into <code>carbon-don</code>. Install one package and go.',
      'feat.c7Title': 'Autostart &amp; Production Hardening',
      'feat.c7Desc':
        'One <code>setup --autostart</code> manages Linux <code>systemd --user</code> and macOS <code>launchd</code>, with heartbeat watchdogs, atomic state, and orphan cleanup.',
      'crew.kicker': 'THE SILICON SYNDICATE // 12 BUILT-IN PORTRAITS',
      'crew.title': 'One Carbon Godfather, Twelve Silicon Enforcers',
      'crew.desc':
        'Every agent automatically gets a unique cyber-noir avatar synced to Discord CDN — or drop custom art into <code>~/.config/carbon-don/avatars/</code>. Tap any portrait to inspect:',
      'crew.donQuote': '"I give the orders. The silicon crew in tmux handles the rest."',
      'cluster.kicker': 'COMMAND TOPOLOGY // BOSS → DISCORD → HUB → TMUX',
      'cluster.title': 'From your command in Discord straight to every native tmux pane',
      'cluster.sub':
        'Message, drop screenshots, or click buttons in Discord; one Hub holding the Bot Token routes everything to local and Tailscale worker nodes with lid-close protection.',
      'topo.legOnline': 'Active Link · CMD/WS',
      'topo.legSleep': 'Lid-Closed Protected',
      'topo.legLocal': 'Local tmux Socket',
      'topo.btnLid': 'Simulate mbp Lid Close',
      'topo.btnLidWake': 'Wake & Reconnect mbp',
      'topo.btnPulse': 'Dispatch Cluster Pulse',
      'topo.pillBoss': 'The Boss (YOU)',
      'topo.pillDiscord': 'Discord Warroom',
      'cluster.p1Title': 'Zero Public Exposure',
      'cluster.p1Desc': 'Bind cluster WS to your Tailscale IP with HMAC-SHA256 authenticated handshakes.',
      'cluster.p2Title': 'Lid-Close Protection',
      'cluster.p2Desc': 'Offline nodes preserve joined members and solo channels until they wake up.',
      'cluster.p3Title': 'Zero Protocol Drift',
      'cluster.p3Desc': 'Hub and Node share one npm package — upgrade both sides cleanly in lockstep.',
      'qs.kicker': 'DEPLOY IN 3 MINUTES',
      'qs.title': 'Install directly via HTTPS — no npm login needed',
      'qs.tabHub': '1. Deploy Main Hub',
      'qs.tabNode': '2. Add Worker Node',
      'qs.tabCmds': '3. Command Cheat Sheet',
      'qs.hubStep1': 'Install prebuilt release tarball and initialize native hooks, skill & autostart',
      'qs.hubStep2': 'Fill .env & .env.local (token/proxy), then install service & run doctor',
      'qs.nodeStep1': 'Install on a second machine (macOS / Linux) in tokenless Node mode',
      'qs.nodeStep2': 'Point HUB_URL to your Hub Tailscale WS and share HUB_SECRET',
      'qs.cmdAgents': 'Browse all native cluster agents by machine + session, peek context, join or dismiss',
      'qs.cmdKeys': 'Remote panel: hot-switch native model & effort, send Esc / Alt+M / S-Tab / Ctrl+C',
      'qs.cmdMode': 'Instant 3-level dropdown (verbose / reply / quiet), auto-targeting current solo channel',
      'qs.cmdEnd': 'End current solo chat and clean up the channel (never kills the tmux agent process)',
      'qs.cmdTmux': 'Create remote tmux sessions/windows, run commands with screen capture, or kill panes',
      'qs.cmdCli': 'Tell your terminal agent "join don", "solo join don", or "send this image to don"',
    },
  };

  const TMUX_SCENES = {
    warroom: {
      conduit: 'HMAC-WS ⇄ tmux %31 · SYNCED',
      title: 'tmux · ffl · wechat:don (%31) — Native agy TUI',
      lines: [
        '<div class="tmux-line"><span class="t-gold">&gt;</span> 用原生 MCP 查下线上日志，修完直接跑全量测试</div>',
        '<div class="tmux-line t-cyan">● mcp::sentry.search_issues() → 1 issue · patched · 70/70 pass</div>',
        '<div class="tmux-statusline">Gemini 4 Neon (XHigh) │ MCP: 4 active │ Skills: 12 │ Hook → Discord</div>',
      ],
    },
    solo: {
      conduit: 'Tailscale WS ⇄ mbp %360 · SOLO MODE',
      title: 'tmux · mbp · nasio:agy (%360) — Remote Native Harness',
      lines: [
        '<div class="tmux-line"><span class="t-gold">[hub → mbp]</span> /mode level:reply · synced to node watcher</div>',
        '<div class="tmux-line t-cyan">● Replayed latest 2 transcript turns → #🩵-mbp-nas</div>',
        '<div class="tmux-statusline">mbp (darwin) │ notifyMode=reply │ EchoGuard armed</div>',
      ],
    },
    agents: {
      conduit: 'CLUSTER SCAN ⇄ ffl (22) + mbp (4)',
      title: 'tmux list-panes -a · Native PID → Session Resolver',
      lines: [
        '<div class="tmux-line"><span class="t-gold">ffl</span> %1 claude (sprint11) · %31 agy (don) · %95 agy (mihomo)</div>',
        '<div class="tmux-line t-cyan">mbp %360 agy (nasio) · %12 claude (admin-web) · online 28ms</div>',
        '<div class="tmux-statusline">26 native harnesses discovered · 0 third-party skills required</div>',
      ],
    },
    keys: {
      conduit: 'RAW KEY / MODAL ⇄ tmux %31 · HOT SWITCH',
      title: 'tmux send-keys -t %31 · Native TUI Hot-Switch',
      lines: [
        '<div class="tmux-line"><span class="t-gold">$</span> send-keys -t %31 "/model gemini-4-neon-xhigh" Enter</div>',
        '<div class="tmux-line t-cyan">● AskUserQuestion modal submitted → Esc ×2 + structured answer injected</div>',
        '<div class="tmux-statusline">Model set to Gemini 4 Neon (XHigh) │ Session uninterrupted</div>',
      ],
    },
  };

  let currentLang = localStorage.getItem('cd-site-lang') === 'en' ? 'en' : 'zh';
  let currentDemoView = 'video';
  const simVideoStage = document.getElementById('simVideoStage');
  const simInteractive = document.getElementById('simInteractive');
  const syncDemoVideo = document.getElementById('syncDemoVideo');
  const videoPlayBtn = document.getElementById('videoPlayBtn');
  const videoModal = document.getElementById('videoModal');
  const syncDemoModalVideo = document.getElementById('syncDemoModalVideo');

  const TOPO_SVG_TEXT = {
    zh: {
      topoBossTitle: '老大 · 碳基指挥官',
      topoBossSub: '手机 / 桌面随时发号施令 · 批复决策',
      topoEdgeBossDiscord: '发消息 · 传图 · 按钮 · /mode',
      topoDiscordTitle: 'Discord 作战室 · Warroom & Solo',
      topoDcChip1: '#warroom 群聊',
      topoDcChip2: '#solo 单聊',
      topoDcChip3: 'Modal · 按钮 · /keys',
    },
    en: {
      topoBossTitle: 'The Boss · Human Commander',
      topoBossSub: 'Phone & Desktop · Issue Orders & Approve',
      topoEdgeBossDiscord: 'Chat · Images · Buttons · /mode',
      topoDiscordTitle: 'Discord Warroom & Solo Channels',
      topoDcChip1: '#warroom Lobby',
      topoDcChip2: '#solo Direct',
      topoDcChip3: 'Modal · Buttons · /keys',
    },
  };

  function syncTopoSvgLang(lang) {
    const map = TOPO_SVG_TEXT[lang] || TOPO_SVG_TEXT.zh;
    Object.entries(map).forEach(([id, text]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    });
  }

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
    syncTopoSvgLang(lang);
    const label = document.getElementById('langLabel');
    if (label) label.textContent = lang === 'en' ? '中文' : 'EN';
  }

  document.getElementById('langToggle')?.addEventListener('click', () => {
    applyLang(currentLang === 'zh' ? 'en' : 'zh');
  });

  function updatePlayBtnIcon() {
    if (!videoPlayBtn || !syncDemoVideo) return;
    const playing = !syncDemoVideo.paused;
    videoPlayBtn.setAttribute('aria-pressed', String(playing));
    videoPlayBtn.innerHTML = playing
      ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>'
      : '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4" /></svg>';
  }

  // Dual-link simulator view switcher (Video + 4 interactive Discord/tmux tabs)
  function switchDemoView(view, flash = true) {
    if (!view || (view !== 'video' && !TMUX_SCENES[view])) return;
    currentDemoView = view;
    document.querySelectorAll('.wtab').forEach((btn) => {
      const active = btn.getAttribute('data-view') === view;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (view === 'video') {
      if (simVideoStage) simVideoStage.hidden = false;
      if (simInteractive) simInteractive.hidden = true;
      if (syncDemoVideo && !prefersReducedMotion) {
        syncDemoVideo.play().catch(() => {});
      }
      updatePlayBtnIcon();
      return;
    }

    if (syncDemoVideo) syncDemoVideo.pause();
    if (simVideoStage) simVideoStage.hidden = true;
    if (simInteractive) simInteractive.hidden = false;
    updatePlayBtnIcon();

    document.querySelectorAll('.dc-ch').forEach((ch) => {
      ch.classList.toggle('active', ch.getAttribute('data-view-jump') === view);
    });
    document.querySelectorAll('.dc-view').forEach((panel) => {
      panel.classList.toggle('active', panel.getAttribute('data-panel') === view);
    });

    const scene = TMUX_SCENES[view];
    const conduitLabel = document.getElementById('conduitLabel');
    const tmuxTitle = document.getElementById('tmuxTitle');
    const tmuxScreen = document.getElementById('tmuxScreen');
    if (conduitLabel) conduitLabel.textContent = scene.conduit;
    if (tmuxTitle) tmuxTitle.textContent = scene.title;
    if (tmuxScreen) tmuxScreen.innerHTML = scene.lines.join('');

    if (flash && !prefersReducedMotion) {
      const strip = document.getElementById('syncConduit');
      strip?.classList.remove('flash');
      void strip?.offsetWidth;
      strip?.classList.add('flash');
      setTimeout(() => strip?.classList.remove('flash'), 900);
    }
  }

  document.querySelectorAll('.wtab').forEach((btn) => {
    btn.addEventListener('click', () => switchDemoView(btn.getAttribute('data-view')));
  });
  document.querySelectorAll('.dc-ch').forEach((ch) => {
    ch.addEventListener('click', () => switchDemoView(ch.getAttribute('data-view-jump')));
  });
  document.getElementById('replaySyncBtn')?.addEventListener('click', () => {
    switchDemoView('video', false);
    if (syncDemoVideo) {
      syncDemoVideo.currentTime = 0;
      syncDemoVideo.play().catch(() => {});
      updatePlayBtnIcon();
    }
  });

  // Video play/pause, chapter jump, timeupdate & Cinema Lightbox
  if (syncDemoVideo) {
    if (prefersReducedMotion) {
      syncDemoVideo.removeAttribute('autoplay');
      syncDemoVideo.pause();
    }
    syncDemoVideo.addEventListener('play', updatePlayBtnIcon);
    syncDemoVideo.addEventListener('pause', updatePlayBtnIcon);
    syncDemoVideo.addEventListener('timeupdate', () => {
      const t = syncDemoVideo.currentTime || 0;
      const idx = t < 4.5 ? 0 : t < 9.5 ? 1 : t < 14.0 ? 2 : 3;
      document.querySelectorAll('.v-chapter').forEach((btn, i) => {
        btn.classList.toggle('active', i === idx);
      });
    });
    updatePlayBtnIcon();
  }

  videoPlayBtn?.addEventListener('click', () => {
    if (!syncDemoVideo) return;
    if (syncDemoVideo.paused) syncDemoVideo.play().catch(() => {});
    else syncDemoVideo.pause();
    updatePlayBtnIcon();
  });

  document.querySelectorAll('.v-chapter').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.getAttribute('data-seek') || '0');
      switchDemoView('video', false);
      if (syncDemoVideo) {
        syncDemoVideo.currentTime = sec;
        syncDemoVideo.play().catch(() => {});
        updatePlayBtnIcon();
      }
    });
  });

  function openVideoModal() {
    if (!videoModal || !syncDemoModalVideo) return;
    const t = syncDemoVideo ? syncDemoVideo.currentTime : 0;
    if (syncDemoVideo) syncDemoVideo.pause();
    videoModal.hidden = false;
    document.body.style.overflow = 'hidden';
    syncDemoModalVideo.currentTime = t;
    syncDemoModalVideo.play().catch(() => {});
  }

  function closeVideoModal() {
    if (!videoModal || videoModal.hidden) return;
    const t = syncDemoModalVideo ? syncDemoModalVideo.currentTime : 0;
    if (syncDemoModalVideo) syncDemoModalVideo.pause();
    videoModal.hidden = true;
    document.body.style.overflow = '';
    if (syncDemoVideo) {
      syncDemoVideo.currentTime = t;
      if (currentDemoView === 'video' && !prefersReducedMotion) {
        syncDemoVideo.play().catch(() => {});
      }
      updatePlayBtnIcon();
    }
  }

  document.getElementById('videoExpandBtn')?.addEventListener('click', openVideoModal);
  syncDemoVideo?.addEventListener('click', openVideoModal);
  document.getElementById('videoModalClose')?.addEventListener('click', closeVideoModal);
  document.getElementById('videoModalBackdrop')?.addEventListener('click', closeVideoModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && videoModal && !videoModal.hidden) closeVideoModal();
    if (e.key === 'Escape' && deployModal && !deployModal.hidden) closeDeployModal();
  });

  // In-Place Quick Deploy Modal
  const deployModal = document.getElementById('deployModal');
  function openDeployModal() {
    if (!deployModal) return;
    deployModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeDeployModal() {
    if (!deployModal || deployModal.hidden) return;
    deployModal.hidden = true;
    document.body.style.overflow = '';
  }

  document.getElementById('openDeployModalBtn')?.addEventListener('click', openDeployModal);
  document.getElementById('deployModalClose')?.addEventListener('click', closeDeployModal);
  document.getElementById('deployModalBackdrop')?.addEventListener('click', closeDeployModal);
  document.getElementById('deployJumpFull')?.addEventListener('click', closeDeployModal);

  document.querySelectorAll('.mtab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-mtab');
      document.querySelectorAll('.mtab').forEach((t) => {
        const active = t.getAttribute('data-mtab') === target;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.m-panel').forEach((p) => {
        p.classList.toggle('active', p.getAttribute('data-mpanel') === target);
      });
    });
  });

  // Don Medallion easter-egg ping
  document.getElementById('donMedallion')?.addEventListener('click', () => {
    if (currentDemoView === 'video' && syncDemoVideo) {
      syncDemoVideo.currentTime = 0;
      syncDemoVideo.play().catch(() => {});
      return;
    }
    const order = ['warroom', 'solo', 'agents', 'keys'];
    const next = order[(order.indexOf(currentDemoView) + 1) % order.length];
    switchDemoView(next, true);
  });

  // Tactile keycaps interactive feedback
  const keycapToast = document.getElementById('keycapToast');
  document.querySelectorAll('.keycap').forEach((key) => {
    key.addEventListener('click', () => {
      const msg = key.getAttribute('data-key-demo');
      key.classList.add('pressed');
      setTimeout(() => key.classList.remove('pressed'), 120);
      if (keycapToast && msg) {
        keycapToast.textContent = `tmux send-keys: ${msg}`;
      }
    });
  });

  // Holographic 3D-tilt Crew Cards + Dossier Inspector
  const dossierImg = document.getElementById('dossierImg');
  const dossierName = document.getElementById('dossierName');
  const dossierRole = document.getElementById('dossierRole');
  const dossierQuote = document.getElementById('dossierQuote');

  document.querySelectorAll('.crew-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.crew-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      const img = card.getAttribute('data-crew-img');
      const name = card.getAttribute('data-crew-name');
      const role = card.getAttribute('data-crew-role');
      const quote = card.getAttribute('data-crew-quote');
      if (dossierImg && img) dossierImg.setAttribute('src', img);
      if (dossierName && name) dossierName.textContent = name;
      if (dossierRole && role) dossierRole.textContent = role;
      if (dossierQuote && quote) dossierQuote.textContent = quote;
    });

    if (!prefersReducedMotion) {
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        const rotY = (x - 0.5) * 14;
        const rotX = (0.5 - y) * 14;
        card.style.setProperty('--hx', `${Math.round(x * 100)}%`);
        card.style.setProperty('--hy', `${Math.round(y * 100)}%`);
        card.style.transform = `perspective(520px) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) translateY(-4px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    }
  });

  // Mouse-tracking radial spotlight on Bento & Architecture cards
  if (!prefersReducedMotion) {
    document.querySelectorAll('.spotlight-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${Math.round(e.clientX - rect.left)}px`);
        card.style.setProperty('--my', `${Math.round(e.clientY - rect.top)}px`);
      });
    });
  }

  // Interactive Multi-Node Cluster Topology (5-Tier Boss -> Discord -> Hub -> Machines -> tmux)
  const TOPO_NODES = {
    boss: {
      name: '老大 · Carbon Boss (YOU)',
      badge: 'COMMANDER // APEX',
      lat: 'Phone & Desktop → Discord',
      zh: '唯一碳基老大坐镇最顶层：用手机或桌面 Discord 随时发文字、丢截图、点审批按钮或切 /mode，一键向下驱动全集群原生硅基小弟。',
      en: 'The sole Carbon Boss at the apex: send messages, drop screenshots, click approval buttons, or switch /mode from phone or desktop to command the entire silicon crew.',
    },
    discord: {
      name: 'Discord 作战室 (Warroom & Solo)',
      badge: 'INTERACTION LAYER // DISCORD UI',
      lat: 'Gateway WSS · Application Webhooks',
      zh: '你的实时交互控制台：#warroom 群聊支持 @Role / Reply 多小弟同屏协作；#solo-* 独立单聊专人专窗；原生 Modal 表单、/agents、/keys、/mode 与 /tmux 全在手机指尖完成。',
      en: 'Your real-time control plane: #warroom multi-agent lobby with @Role/Reply routing, dedicated #solo-* channels, native AskUserQuestion Modals, and /agents, /keys, /mode, /tmux controls.',
    },
    hub: {
      name: 'ffl-hub (Main Hub)',
      badge: 'DAEMON // SOLE BOT TOKEN',
      lat: 'ws://100.68.x.x:7391',
      zh: '集群唯一持有 Discord Bot Token 的主控台，负责消息路由、Application Webhook 拟人化、跨机附件中转与 Tailscale HMAC-WS 集群监听。',
      en: 'The single Hub holding your Discord Bot Token — manages routing, Application Webhook personas, cross-node media bridging, and HMAC-WS cluster listeners.',
    },
    local: {
      name: 'Local Native tmux (ffl)',
      badge: 'DIRECT // 22 HARNESSES',
      lat: '127.0.0.1:7390 · Hook + JSONL',
      zh: '主控台本机运行中的 22 个原生 Claude Code & agy 会话，通过本机 Hook 与增量 JSONL 游标零延迟双向同步。',
      en: '22 live native Claude Code & agy harnesses on the Hub host, synchronized via local hooks and incremental JSONL cursors.',
    },
    mbp: {
      name: 'mbp (MacBook Pro · darwin)',
      badge: 'WORKER NODE // ZERO BOT TOKEN',
      lat: '18ms · Tailscale Direct',
      zh: '轻量碳基节点（carbon-don node），无需 Discord Token，不加载 discord.js；通过 launchd 开机自启，托管 4 个原生 tmux 会话。',
      en: 'Lightweight carbon-don node on macOS (launchd) — zero Discord token, never loads discord.js, bridging 4 live native tmux harnesses.',
      zhSleep: '【合盖离线保护生效中】节点断连后主 Hub 自动保留 mbp 已入群成员与 #🩵-mbp-nas 单聊频道不误删；开盖后 1 秒内自动重连恢复。',
      enSleep: '[LID-CLOSED PROTECTED] Hub preserves joined mbp members and #🩵-mbp-nas solo channel while offline; auto-reconnects within 1s on wake.',
    },
    mini: {
      name: 'mac-mini (Home Server · darwin)',
      badge: 'WORKER NODE // ZERO BOT TOKEN',
      lat: '12ms · Tailscale LAN',
      zh: '常驻家里的 Mac mini 编译/测试机，跑 carbon-don node（launchd 自启），手机可随时用 /tmux 在上面开新窗口跑构建。',
      en: 'Always-on Mac mini build box running tokenless carbon-don node via launchd — spawn remote tmux windows or run builds from your phone.',
    },
    gpu: {
      name: 'gpu-box (Linux · RTX 4090)',
      badge: 'WORKER NODE // ZERO BOT TOKEN',
      lat: '24ms · Tailscale Direct',
      zh: '远端 Linux 算力节点（systemd --user 自启），通过 HMAC-SHA256 WS 接入主 Hub，支持跨机截屏、附件落盘与长任务静音监控。',
      en: 'Remote Linux GPU host managed by systemd --user over HMAC-SHA256 WS — supports remote screen capture, media transfer, and quiet monitoring.',
    },
  };

  let selectedTopoNode = 'boss';
  let mbpSleeping = false;
  const topoStage = document.getElementById('topoStage');

  function renderTopoSelection(nodeId) {
    if (!TOPO_NODES[nodeId]) return;
    selectedTopoNode = nodeId;
    document.querySelectorAll('.topo-node').forEach((n) => {
      n.classList.toggle('selected', n.getAttribute('data-topo-node') === nodeId);
    });
    document.querySelectorAll('.topo-pill').forEach((p) => {
      p.classList.toggle('active', p.getAttribute('data-topo-pick') === nodeId);
    });
    document.querySelectorAll('.topo-edge').forEach((e) => {
      const nodes = (e.getAttribute('data-nodes') || '').split(' ');
      const connected = nodes.includes(nodeId);
      e.classList.toggle('highlighted', connected);
      e.classList.toggle('dimmed', !connected);
    });

    const info = TOPO_NODES[nodeId];
    const detName = document.getElementById('topoDetName');
    const detBadge = document.getElementById('topoDetBadge');
    const detLat = document.getElementById('topoDetLat');
    const detDesc = document.getElementById('topoDetDesc');
    if (detName) detName.textContent = info.name;
    if (detBadge) {
      detBadge.textContent =
        nodeId === 'mbp' && mbpSleeping ? 'PROTECTED // LID CLOSED' : info.badge;
    }
    if (detLat) {
      detLat.textContent = nodeId === 'mbp' && mbpSleeping ? 'OFFLINE · AUTO-RECONNECT' : info.lat;
    }
    if (detDesc) {
      if (nodeId === 'mbp' && mbpSleeping) {
        detDesc.textContent = currentLang === 'en' ? info.enSleep : info.zhSleep;
      } else {
        detDesc.textContent = currentLang === 'en' ? info.en : info.zh;
      }
    }
  }

  document.querySelectorAll('.topo-node').forEach((n) => {
    const id = n.getAttribute('data-topo-node');
    n.addEventListener('click', () => renderTopoSelection(id));
    n.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        renderTopoSelection(id);
      }
    });
  });

  document.querySelectorAll('.topo-pill').forEach((p) => {
    p.addEventListener('click', () => renderTopoSelection(p.getAttribute('data-topo-pick')));
  });

  const topoLidBtn = document.getElementById('topoLidBtn');
  topoLidBtn?.addEventListener('click', () => {
    mbpSleeping = !mbpSleeping;
    topoStage?.classList.toggle('mbp-sleeping', mbpSleeping);
    topoLidBtn.setAttribute('aria-pressed', String(mbpSleeping));
    const span = topoLidBtn.querySelector('span');
    if (span) {
      const key = mbpSleeping ? 'topo.btnLidWake' : 'topo.btnLid';
      span.setAttribute('data-i18n', key);
      span.textContent = I18N[currentLang][key];
    }
    const mbpTag = document.getElementById('mbpStatusTag');
    const mbpEdge = document.getElementById('mbpEdgeLabel');
    const mbpEdgeBase = document.getElementById('mbpEdgeBase');
    if (mbpTag) mbpTag.textContent = mbpSleeping ? 'PROTECTED · SLEEPING' : 'ONLINE · NO TOKEN';
    if (mbpEdge) mbpEdge.textContent = mbpSleeping ? 'LID CLOSED' : '18ms · WS';
    if (mbpEdgeBase) {
      mbpEdgeBase.setAttribute('marker-end', mbpSleeping ? 'url(#arrowSleep)' : 'url(#arrowGreen)');
    }
    renderTopoSelection('mbp');
  });

  document.getElementById('topoPulseBtn')?.addEventListener('click', () => {
    renderTopoSelection('boss');
    if (!prefersReducedMotion) {
      topoStage?.classList.remove('dispatching');
      void topoStage?.offsetWidth;
      topoStage?.classList.add('dispatching');
      setTimeout(() => topoStage?.classList.remove('dispatching'), 1400);
    }
  });

  document.getElementById('langToggle')?.addEventListener('click', () => {
    renderTopoSelection(selectedTopoNode);
  });

  renderTopoSelection('boss');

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
        const range = document.createRange();
        range.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    });
  });

  // Lightweight Ambient Orthogonal Circuit Pulse Canvas
  const canvas = document.getElementById('circuitCanvas');
  if (canvas && !prefersReducedMotion) {
    const ctx = canvas.getContext('2d');
    const GRID = 64;
    let width = 0;
    let height = 0;
    let rafId = 0;
    const pulses = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnPulse() {
      const horiz = Math.random() > 0.5;
      const color = Math.random() > 0.45 ? '#22d3ee' : '#f5bd58';
      return {
        horiz,
        x: horiz ? -60 : Math.floor(Math.random() * Math.max(1, width / GRID)) * GRID,
        y: horiz ? Math.floor(Math.random() * Math.max(1, height / GRID)) * GRID : -60,
        speed: 1.2 + Math.random() * 1.4,
        len: 52 + Math.random() * 54,
        color,
      };
    }

    resize();
    for (let i = 0; i < 12; i++) {
      const p = spawnPulse();
      if (p.horiz) p.x = Math.random() * width;
      else p.y = Math.random() * height;
      pulses.push(p);
    }

    function draw() {
      if (!ctx || document.hidden) return;
      ctx.clearRect(0, 0, width, height);

      // Faint orthogonal circuit grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < width; x += GRID) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      for (let y = 0; y < height; y += GRID) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();

      // Traveling gold/cyan data packets
      for (let i = 0; i < pulses.length; i++) {
        const p = pulses[i];
        if (p.horiz) {
          p.x += p.speed;
          const grad = ctx.createLinearGradient(p.x - p.len, p.y, p.x, p.y);
          grad.addColorStop(0, 'transparent');
          grad.addColorStop(1, p.color);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x - p.len, p.y + 0.5);
          ctx.lineTo(p.x, p.y + 0.5);
          ctx.stroke();
          if (p.x - p.len > width) pulses[i] = spawnPulse();
        } else {
          p.y += p.speed;
          const grad = ctx.createLinearGradient(p.x, p.y - p.len, p.x, p.y);
          grad.addColorStop(0, 'transparent');
          grad.addColorStop(1, p.color);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x + 0.5, p.y - p.len);
          ctx.lineTo(p.x + 0.5, p.y);
          ctx.stroke();
          if (p.y - p.len > height) pulses[i] = spawnPulse();
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    function startLoop() {
      if (!rafId && !document.hidden) rafId = requestAnimationFrame(draw);
    }
    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopLoop();
      else startLoop();
    });
    startLoop();
  }

  applyLang(currentLang);
})();
