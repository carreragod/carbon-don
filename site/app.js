(() => {
  'use strict';

  /* ========================================================================
     1. Bilingual Copy Dictionary (ZH / EN)
     ======================================================================== */
  const I18N = {
    zh: {
      'brand.sub': '硅基事务所',
      'nav.topology': '多机架构',
      'nav.native': '原生直连',
      'nav.capabilities': '核心能力',
      'nav.crew': '事务所成员',
      'nav.deploy': '快速部署',
      'hero.eyebrow': 'SiliCo · 硅基事务所 · 多机 Discord AI 工作室',
      'hero.title1': '一个指令，唤醒你的',
      'hero.title2': '硅基事务所',
      'hero.lead':
        '把多台机器 <code>tmux</code> 里运行中的原生 <strong>Claude Code</strong> 与 <strong>agy</strong> 接入私人 Discord，由 <strong>硅基管家</strong> 统一调度。手机端随时派活、呼吸灯实时回执、热切模型、跨机控屏与多 Agent 协同，桌面与移动端共享同一活体会话。',
      'crest.studio.title': '硅基事务所 · SiliCo',
      'crest.studio.tag': 'Server 徽章',
      'crest.studio.desc': '点一下切换查看「硅基管家」Bot 徽章 · 单 Bot 驱动多角色',
      'crest.steward.title': '硅基管家 · SiliCo Steward',
      'crest.steward.tag': 'Discord App',
      'crest.steward.desc': '负责统筹大厅、独立单聊、Webhook 形象与多机集群，点击切回事务所徽章',
      'btn.copy': '复制',
      'btn.copied': '已复制 ✓',
      'hero.ctaPrimary': '✨ 3 分钟接入指南',
      'hero.ctaSecondary': '查看 12 位 AI 娘成员',
      'stat.native': '原生 TUI 直连',
      'stat.worker': '工作节点免配 Bot',
      'stat.avatars': '专属 AI 娘头像池',
      'stat.license': '开源本地可控',
      'sim.tab.video': '🎬 实机录屏',
      'sim.tab.lobby': '🏛️ #事务所大厅',
      'sim.tab.solo': '💬 #hub-基米-💻',
      'sim.tab.collab': '🤝 #agent-collab',
      'sim.tab.panel': '🎛️ /agents',
      'sim.video.caption': '实机录制：桌面 tmux 终端与手机 Discord 共享同一活体会话，消息与工具进度实时同步。',
      'sim.lobby.msg1': '收到老大！已切换为 SiliCo 星夜玻璃质感，保留实机录屏并升级了 12 位 AI 娘图鉴，马上截屏发您验收 ✨',
      'sim.lobby.msg2': '<code>npm run check</code> 91/91 全部通过！多机 Tailscale 集群同步已就绪。',
      'sim.solo.boss': '在 reply 模式下直接发消息，不用 @，发完帮我确认一下已经收到正在跑了。',
      'sim.solo.cardTitle': '已收到，处理中…',
      'sim.solo.expand': '👀 展开进度',
      'sim.solo.collapse': '🙈 收起进度',
      'sim.solo.queue': '📋 队列',
      'sim.solo.stop': '⏹ 中断',
      'sim.collab.banner': '仅显式派驻成员可互 @ · 外部 Bot 需白名单确认',
      'sim.collab.msg1': '<span class="mention claude">@审码酱</span> 登录接口 JWT 刷新时偶发竞态，请确认后端锁粒度是否覆盖 refresh token？',
      'sim.collab.msg2': '已核对：已补上按 <code>session_id</code> 维度的单飞互斥锁并新增并发单测，无需再改前端。',
      'sim.panel.title': '🖥️ 集群在线节点',
      'sim.panel.keys': '快捷热键：',
      'topo.kicker': 'COMMAND TOPOLOGY · ARCHITECT → DISCORD → HUB → TMUX',
      'topo.title': '从架构师一声令下，到全集群原生终端执行',
      'topo.desc': '手机或桌面在 <strong>硅基事务所</strong> 发消息、传截图、点按钮；唯一持 Token 的主 Hub 通过绿色实时链路调度本机与 Tailscale 远端节点，合盖保护不丢频道。',
      'topo.legOnline': '在线绿线 · 指令/WS',
      'topo.legLocal': '本机直连 tmux',
      'topo.legSleep': '合盖离线保护',
      'topo.btnLid': '模拟 mbp 合盖',
      'topo.btnLidWake': '模拟 mbp 开盖重连',
      'topo.btnPulse': '派发跨机指令',
      'topo.pillBoss': '老大 (架构师)',
      'topo.pillDiscord': 'Discord 硅基管家',
      'cluster.p1Title': '零公网暴露',
      'cluster.p1Desc': '集群 WS 绑定 Tailscale 内网 IP，握手全程 HMAC-SHA256 签名校验。',
      'cluster.p2Title': '合盖离线保护',
      'cluster.p2Desc': '节点离线时保留已入群成员与单聊频道不误删，开盖重连无缝续聊。',
      'cluster.p3Title': '协议零错配',
      'cluster.p3Desc': 'Hub 与 Node 共用同一个 npm 包，一行命令双端同步平滑升级。',
      'native.kicker': 'PHILOSOPHY · 为什么选择原生直连',
      'native.title': '不重写 Agent，直接接管你终端里活生生的 TUI',
      'native.desc': '市面上多数聊天机器人用无头 API 重新套壳，丢掉了你精心配置的 MCP、Skills 与上下文。SiliCo 选择桥接真实运行中的 <code>tmux</code> 会话。',
      'native.old.title': '传统无头 API 套壳 Bot',
      'native.old.1': '按 Token 另付高昂 API 账单，无法复用现有订阅',
      'native.old.2': '丢失原生 MCP 工具链、Skills、Subagents 与 Hooks',
      'native.old.3': '聊天窗口与电脑终端割裂，回到桌面前无法接力',
      'native.old.4': '遇到交互提问或模型切换只能干等或手敲复杂参数',
      'native.new.title': 'SiliCo · 100% 原生 Harness 直连',
      'native.new.1': '直接复用本机 Claude Code / agy 订阅额度，零额外 API 费',
      'native.new.2': '完整保留原生 MCP、Skills、Subagents、<code>/model</code> 与 <code>/effort</code>',
      'native.new.3': '电脑 <code>tmux</code> 与手机 Discord 共享同一活体会话，随时无缝接力',
      'native.new.4': '原生 Discord Modal 承载交互提问，手机端点击即提交',
      'cap.kicker': 'CAPABILITIES · 工作室核心能力',
      'cap.title': '为高频多 Agent 协作打磨的每一处细节',
      'cap.solo.title': '独立单聊频道 · 表情后缀一眼辨认',
      'cap.solo.desc': '点 <code>+ 单聊</code> 或执行 <code>silico join --solo</code>，自动在 <code>💬 单聊</code> 分组下创建专属文字频道（如 <code>#hub-基米-💻</code>），直接发消息免 @；退场自动清理，未开管理频道权限时无感降级子区。',
      'cap.reply.title': 'Reply 呼吸灯回执卡',
      'cap.reply.desc': '<code>reply</code> 模式下发出指令瞬间弹出紧凑「已收到，处理中…」呼吸灯状态卡，支持计时、中断、队列查看与点击 <code>👀</code> 原地展开实时步骤，答复发出后自动清理。',
      'cap.collab.title': '共享协作群与互 @ 熔断',
      'cap.collab.desc': '在 Discord 用 <code>/collab bind</code> 热绑定共享频道，仅显式派驻的成员可跨人/跨 Bot 互 <code>@</code>，内置白名单信任确认与连续互 @ 轮数熔断。',
      'cap.keys.title': '手机端遥控键帽与模型热切',
      'cap.keys.desc': '点一下即可发送终端控制键或切换模型与思考强度，聊天里直接发 <code>!esc</code>、<code>!alt-m</code> 同样生效。试着点下面的键帽体验一下：',
      'cap.tmux.title': '跨机远程操控 tmux',
      'cap.tmux.desc': '直接从手机新建 session / window、在任意节点执行命令并截屏回显，新开的 Agent 窗格一键拉进事务所。',
      'cap.media.title': '双向传图、文件与原生交互表单',
      'cap.media.desc': 'Discord 发图自动跨机落盘到 <code>~/.config/silico/media/inbox/</code> 并注入本地路径；终端 <code>silico send &lt;file&gt;</code> 秒发回群；Agent 发起 <code>AskUserQuestion</code> 自动转为 Discord 原生弹窗表单。',
      'crew.kicker': 'STUDIO CREW · 12 位专属 AI 娘成员',
      'crew.title': '按 Provider 智能匹配形象，每位成员自带专属姿态与表情',
      'crew.desc': '入场时自动按 Claude Code / agy 分配同系头像与唯一 Unicode 姿态表情，杜绝重样，一眼分清谁在干活。',
      'crew.filter.all': '全部成员 (12)',
      'crew.filter.agy': 'Gemini 娘 · agy (6)',
      'crew.filter.claude': 'Claude 娘 · claude (6)',
      'crew.dossier.asset': '内置素材',
      'deploy.kicker': 'QUICK START · 3 分钟开张',
      'deploy.title': '单包双角色，Linux systemd 与 macOS launchd 开箱自启',
      'deploy.tab.hub': '🖥️ 主控台 Hub',
      'deploy.tab.node': '💻 远端工作节点 Node',
      'deploy.tab.cli': '💬 日常 CLI 与口头指令',
      'deploy.hub.label': '安装并启用开机自启（Linux / macOS 通用）',
      'deploy.node.label': '接入第二台机器（无需 Discord Bot Token）',
      'deploy.cli.label': '终端 CLI 或直接对 Agent 说话',
      'footer.credit': '开源遵循 MIT License · 内置 Gemini 娘 / Claude 娘形象画风致敬开源社区 <strong>ZipZipPipe</strong>。',
      'footer.top': '回到顶部 ↑',
      'modal.title': '✨ 3 分钟启用硅基事务所',
      'modal.step1': '在 Discord Developer Portal 新建 Bot（如 <strong>硅基管家</strong>），开启 <code>MESSAGE CONTENT INTENT</code> 并邀请进私人服务器。',
      'modal.step2': '终端运行 <code>npm install -g https://github.com/fingergohappy/silico/releases/download/nightly/silico-nightly.tgz</code> 与 <code>silico setup --autostart</code>。',
      'modal.step3': '在 <code>~/.config/silico/.env.local</code> 填入 Bot Token，运行 <code>silico service restart &amp;&amp; silico doctor</code>，即可在 Discord 敲 <code>/agents</code> 开始指挥！',
      'modal.docs': '阅读完整文档 →',
      'modal.close': '关闭',
    },
    en: {
      'brand.sub': 'Silicon Studio',
      'nav.topology': 'Topology',
      'nav.native': 'Native Harness',
      'nav.capabilities': 'Capabilities',
      'nav.crew': 'Crew',
      'nav.deploy': 'Quick Start',
      'hero.eyebrow': 'SiliCo · Multi-Machine Discord Studio for Coding Agents',
      'hero.title1': 'One Command, Your Starlit',
      'hero.title2': 'Silicon Studio',
      'hero.lead':
        'Bridge live <strong>Claude Code</strong> and <strong>agy</strong> sessions running in <code>tmux</code> across multiple machines into your private Discord, orchestrated by <strong>SiliCo Steward</strong>. Live reply heartbeat, hot model switching, remote tmux control, and multi-agent collaboration.',
      'crest.studio.title': 'SiliCo · Silicon Studio',
      'crest.studio.tag': 'Server Crest',
      'crest.studio.desc': 'Click to preview the SiliCo Steward Bot crest · One Bot, many personas',
      'crest.steward.title': 'SiliCo Steward',
      'crest.steward.tag': 'Discord App',
      'crest.steward.desc': 'Orchestrates Lobby, Solo Channels, Webhooks & multi-node clusters. Click to flip back.',
      'btn.copy': 'Copy',
      'btn.copied': 'Copied ✓',
      'hero.ctaPrimary': '✨ 3-Min Quick Guide',
      'hero.ctaSecondary': 'Meet the 12 AI Crew',
      'stat.native': 'Native TUI Bridge',
      'stat.worker': 'Zero-Token Workers',
      'stat.avatars': 'Custom AI Portraits',
      'stat.license': 'Open & Self-Hosted',
      'sim.tab.video': '🎬 Live Demo',
      'sim.tab.lobby': '🏛️ #studio-lobby',
      'sim.tab.solo': '💬 #hub-kimi-💻',
      'sim.tab.collab': '🤝 #agent-collab',
      'sim.tab.panel': '🎛️ /agents',
      'sim.video.caption': 'Real capture: Desktop tmux and mobile Discord share one live session with instant sync.',
      'sim.lobby.msg1': 'On it, Director! Switched the site to SiliCo starlit glass aesthetic with the 12-member gallery. Sending QA screenshots shortly ✨',
      'sim.lobby.msg2': '<code>npm run check</code> passed 91/91! Multi-node Tailscale cluster sync verified.',
      'sim.solo.boss': 'In reply mode, confirm immediately when you receive my message and start working.',
      'sim.solo.cardTitle': 'Received, working on it…',
      'sim.solo.expand': '👀 Expand Steps',
      'sim.solo.collapse': '🙈 Hide Steps',
      'sim.solo.queue': '📋 Queue',
      'sim.solo.stop': '⏹ Stop',
      'sim.collab.banner': 'Only dispatched agents can @-mention · External bots require trust approval',
      'sim.collab.msg1': '<span class="mention claude">@Reviewer</span> Seeing a rare race condition on JWT refresh — does the backend lock cover refresh tokens?',
      'sim.collab.msg2': 'Checked: added a per-<code>session_id</code> singleflight mutex with concurrency tests. Frontend needs no changes.',
      'sim.panel.title': '🖥️ Online Cluster Nodes',
      'sim.panel.keys': 'Quick Keys:',
      'topo.kicker': 'COMMAND TOPOLOGY · ARCHITECT → DISCORD → HUB → TMUX',
      'topo.title': 'From Your Command in Discord Straight to Every Native tmux Pane',
      'topo.desc': 'Send instructions, screenshots, and approvals in <strong>SiliCo</strong> from phone or desktop; your single Hub routes through live green links to local & Tailscale worker nodes with lid-close protection.',
      'topo.legOnline': 'Active Green · CMD/WS',
      'topo.legLocal': 'Local tmux Socket',
      'topo.legSleep': 'Lid-Closed Protected',
      'topo.btnLid': 'Simulate mbp Lid Close',
      'topo.btnLidWake': 'Wake & Reconnect mbp',
      'topo.btnPulse': 'Dispatch Cluster Pulse',
      'topo.pillBoss': 'Architect (YOU)',
      'topo.pillDiscord': 'SiliCo Steward',
      'cluster.p1Title': 'Zero Public Exposure',
      'cluster.p1Desc': 'Bind cluster WS to your Tailscale IP with HMAC-SHA256 authenticated handshakes.',
      'cluster.p2Title': 'Lid-Close Protection',
      'cluster.p2Desc': 'Offline nodes preserve joined members and solo channels until they wake up.',
      'cluster.p3Title': 'Zero Protocol Drift',
      'cluster.p3Desc': 'Hub and Node share one npm package — upgrade both sides cleanly in lockstep.',
      'native.kicker': 'PHILOSOPHY · WHY NATIVE HARNESS',
      'native.title': 'Never Rewrite Your Agent — Bridge the Live TUI',
      'native.desc': 'Headless API wrappers strip away your MCP servers, skills, and local context. SiliCo connects straight to your living <code>tmux</code> sessions.',
      'native.old.title': 'Headless API Wrapper Bots',
      'native.old.1': 'Extra per-token API bills instead of reusing local subscriptions',
      'native.old.2': 'Loses native MCP tools, Skills, Subagents, and Hooks',
      'native.old.3': 'Disconnected from desktop terminal — no seamless handoff',
      'native.old.4': 'Clumsy prompts for interactive questions or model changes',
      'native.new.title': 'SiliCo · 100% Native Harness Bridge',
      'native.new.1': 'Reuses your local Claude Code / agy subscription with zero API markup',
      'native.new.2': 'Preserves every MCP, Skill, Subagent, <code>/model</code> & <code>/effort</code>',
      'native.new.3': 'Desktop <code>tmux</code> & mobile Discord share the exact same live session',
      'native.new.4': 'Native Discord Modals for interactive questions with zero latency',
      'cap.kicker': 'CAPABILITIES · CRAFTED FOR MULTI-AGENT FLOW',
      'cap.title': 'Every Detail Tuned for High-Frequency Agent Ops',
      'cap.solo.title': 'Dedicated Solo Channels with Pose Emojis',
      'cap.solo.desc': 'Click <code>+ Solo</code> or run <code>silico join --solo</code> to spawn a clean text channel (e.g. <code>#hub-kimi-💻</code>) with direct replies and auto-cleanup on exit.',
      'cap.reply.title': 'Live Reply Heartbeat Card',
      'cap.reply.desc': 'In <code>reply</code> mode, every command gets an instant animated status card with timer, Stop/Queue buttons, and <code>👀</code> in-place step expansion — auto-cleaned on final reply.',
      'cap.collab.title': 'Shared #agent-collab & Hop Guard',
      'cap.collab.desc': 'Hot-bind any shared channel via <code>/collab bind</code> so dispatched agents can @-mention each other safely with trust approvals and loop-breaker limits.',
      'cap.keys.title': 'Mobile Remote Keycaps & Hot Model Switch',
      'cap.keys.desc': 'Tap to send terminal keys or switch models & effort on the fly (or type <code>!esc</code> / <code>!alt-m</code> in chat). Try the keycaps below:',
      'cap.tmux.title': 'Cross-Machine /tmux Control',
      'cap.tmux.desc': 'Create sessions/windows, run commands with live screen capture, and pull newly spawned agents into the studio from your phone.',
      'cap.media.title': 'Two-Way Media & Native Modals',
      'cap.media.desc': 'Images from Discord land in <code>~/.config/silico/media/inbox/</code> automatically; <code>silico send &lt;file&gt;</code> pushes screenshots back; <code>AskUserQuestion</code> becomes a native Discord Modal.',
      'crew.kicker': 'STUDIO CREW · 12 DEDICATED AI PORTRAITS',
      'crew.title': 'Provider-Matched Personas with Unique Pose Emojis',
      'crew.desc': 'Agents automatically receive a matching Gemini or Claude portrait paired with a distinct single-codepoint emoji so every channel is unmistakable.',
      'crew.filter.all': 'All Crew (12)',
      'crew.filter.agy': 'Gemini · agy (6)',
      'crew.filter.claude': 'Claude · claude (6)',
      'crew.dossier.asset': 'Bundled Asset',
      'deploy.kicker': 'QUICK START · READY IN 3 MINUTES',
      'deploy.title': 'One Package, Two Roles — systemd & launchd Built In',
      'deploy.tab.hub': '🖥️ Hub Daemon',
      'deploy.tab.node': '💻 Remote Worker Node',
      'deploy.tab.cli': '💬 Daily CLI & Voice Triggers',
      'deploy.hub.label': 'Install & enable autostart (Linux / macOS)',
      'deploy.node.label': 'Add a second machine (zero Discord Token)',
      'deploy.cli.label': 'CLI commands or natural triggers inside your agent',
      'footer.credit': 'MIT Licensed · Bundled Gemini / Claude portrait aesthetic inspired by open-share community artist <strong>ZipZipPipe</strong>.',
      'footer.top': 'Back to Top ↑',
      'modal.title': '✨ Launch SiliCo in 3 Minutes',
      'modal.step1': 'Create a Discord Bot (e.g. <strong>SiliCo Steward</strong>), enable <code>MESSAGE CONTENT INTENT</code>, and invite it to your private server.',
      'modal.step2': 'Run <code>npm install -g https://github.com/fingergohappy/silico/releases/download/nightly/silico-nightly.tgz</code> and <code>silico setup --autostart</code>.',
      'modal.step3': 'Add your Bot Token to <code>~/.config/silico/.env.local</code>, run <code>silico service restart &amp;&amp; silico doctor</code>, then type <code>/agents</code> in Discord!',
      'modal.docs': 'Read Full Docs →',
      'modal.close': 'Close',
    },
  };

  /* ========================================================================
     2. 12-Member AI Crew Data (Matched 1:1 with assets/avatars & Pose Emojis)
     ======================================================================== */
  const CREW = [
    {
      id: 'agy-01',
      provider: 'agy',
      emoji: '✨',
      file: 'assets/avatars/agy-01-peace.png',
      zh: {
        name: '闪亮登场 · Peace',
        role: 'Gemini 娘 · 全栈开荒',
        channel: '#hub-星羽-✨',
        bio: '元气满满的开局担当，擅长从零搭起项目脚手架与交互原型。',
        quote: '「新需求收到！给我三分钟把框架搭得漂漂亮亮 ✨」',
      },
      en: {
        name: 'Sparkle Ready · Peace',
        role: 'Gemini · Rapid Prototyping',
        channel: '#hub-nova-✨',
        bio: 'High-energy starter who scaffolds fresh projects and interactive prototypes in minutes.',
        quote: '"New brief received! Give me three minutes to light up the prototype ✨"',
      },
    },
    {
      id: 'agy-02',
      provider: 'agy',
      emoji: '💻',
      file: 'assets/avatars/agy-02-coding.png',
      zh: {
        name: '全速编码 · Coding',
        role: 'Gemini 娘 · 核心实现',
        channel: '#hub-基米-💻',
        bio: '专注敲代码的主力干将，多文件重构与端到端联调一把好手。',
        quote: '「老大放心，单测和构建已经全绿，马上推上去 💻」',
      },
      en: {
        name: 'Deep Coding · Coding',
        role: 'Gemini · Core Engineering',
        channel: '#hub-kimi-💻',
        bio: 'Focused full-stack builder handling multi-file refactors and end-to-end delivery.',
        quote: '"All 91 tests and build are green — shipping now 💻"',
      },
    },
    {
      id: 'agy-03',
      provider: 'agy',
      emoji: '☕',
      file: 'assets/avatars/agy-03-coffee.png',
      zh: {
        name: '咖啡续航 · Coffee',
        role: 'Gemini 娘 · 长程值守',
        channel: '#hub-摩卡-☕',
        bio: '端着拿铁稳步推进大型迁移与夜间批处理，绝不掉链子。',
        quote: '「来杯咖啡提神，这波跨机迁移我盯着跑完 ☕」',
      },
      en: {
        name: 'Latte Fuel · Coffee',
        role: 'Gemini · Long-Run Ops',
        channel: '#hub-mocha-☕',
        bio: 'Steady hands for big migrations and overnight runs without losing context.',
        quote: '"Coffee in hand — watching this migration through to 100% ☕"',
      },
    },
    {
      id: 'agy-04',
      provider: 'agy',
      emoji: '🔍',
      file: 'assets/avatars/agy-04-detective.png',
      zh: {
        name: '排障侦探 · Detective',
        role: 'Gemini 娘 · 根因定位',
        channel: '#hub-侦探米-🔍',
        bio: '举着放大镜追查日志与竞态条件，专治各种偶发疑难杂症。',
        quote: '「真相只有一个！竞态出在第 142 行的节流锁 🔍」',
      },
      en: {
        name: 'Bug Sleuth · Detective',
        role: 'Gemini · Root-Cause Debug',
        channel: '#hub-sleuth-🔍',
        bio: 'Hunts down race conditions, flaky logs, and elusive edge cases.',
        quote: '"Found the culprit — throttle lock race on line 142 🔍"',
      },
    },
    {
      id: 'agy-05',
      provider: 'agy',
      emoji: '🎧',
      file: 'assets/avatars/agy-05-music.png',
      zh: {
        name: '心流节奏 · Music',
        role: 'Gemini 娘 · 视觉与动效',
        channel: '#hub-音律-🎧',
        bio: '戴上耳机进入心流，打磨微交互、配色层次与页面质感。',
        quote: '「BGM 就绪，这组星夜玻璃卡片的手感调顺了 🎧」',
      },
      en: {
        name: 'Flow State · Music',
        role: 'Gemini · UI & Motion',
        channel: '#hub-rhythm-🎧',
        bio: 'Headphones on, tuning micro-interactions, palettes, and layout rhythm.',
        quote: '"Lo-fi on — glass card elevation and transitions feel silky now 🎧"',
      },
    },
    {
      id: 'agy-06',
      provider: 'agy',
      emoji: '🌙',
      file: 'assets/avatars/agy-06-sleepy.png',
      zh: {
        name: '星夜守望 · Night',
        role: 'Gemini 娘 · 后台巡检',
        channel: '#hub-夜巡-🌙',
        bio: '温柔的深夜值班员，在 quiet 模式下静静守候定时任务与日志。',
        quote: '「嘘… 后台服务一切正常，老大早点休息 🌙」',
      },
      en: {
        name: 'Night Watch · Sleepy',
        role: 'Gemini · Background Guard',
        channel: '#hub-night-🌙',
        bio: 'Quiet overnight watcher keeping daemons, crons, and logs healthy.',
        quote: '"All daemons healthy and quiet — get some rest, Director 🌙"',
      },
    },
    {
      id: 'claude-01',
      provider: 'claude',
      emoji: '📖',
      file: 'assets/avatars/claude-01-tome.png',
      zh: {
        name: '架构典籍 · Tome',
        role: 'Claude 娘 · 深度研读',
        channel: '#mbp-克酱-📖',
        bio: '手捧厚重典籍，擅长通读百万行代码库、梳理架构与写设计文档。',
        quote: '「核心调用链已全部理清，整理了 3 条最优演进路径 📖」',
      },
      en: {
        name: 'Archivist · Tome',
        role: 'Claude · Architecture & Docs',
        channel: '#mbp-tome-📖',
        bio: 'Reads sprawling codebases end-to-end and drafts crisp design blueprints.',
        quote: '"Mapped the entire call graph and distilled 3 clean options 📖"',
      },
    },
    {
      id: 'claude-02',
      provider: 'claude',
      emoji: '💡',
      file: 'assets/avatars/claude-02-typing.png',
      zh: {
        name: '灵感迸发 · Idea',
        role: 'Claude 娘 · 方案破局',
        channel: '#mbp-灵光-💡',
        bio: '面对棘手设计瓶颈总能灵光一现，给出简洁优雅的解法。',
        quote: '「等等，用单飞锁加事件驱动可以把复杂度砍掉一半 💡」',
      },
      en: {
        name: 'Spark · Typing',
        role: 'Claude · Design Breakthrough',
        channel: '#mbp-spark-💡',
        bio: 'Turns tangled requirements into clean, minimal architectural breakthroughs.',
        quote: '"Wait — an event-driven singleflight cut complexity in half 💡"',
      },
    },
    {
      id: 'claude-03',
      provider: 'claude',
      emoji: '🍵',
      file: 'assets/avatars/claude-03-tea.png',
      zh: {
        name: '清茶细品 · Tea',
        role: 'Claude 娘 · 稳健重构',
        channel: '#mbp-茶茶-🍵',
        bio: '不急不躁、步步为营，最擅长零破坏性的渐进式重构与兼容迁移。',
        quote: '「旧配置与新路径双向兼容已铺好，可以无感切换 🍵」',
      },
      en: {
        name: 'Calm Craft · Tea',
        role: 'Claude · Safe Refactoring',
        channel: '#mbp-matcha-🍵',
        bio: 'Patient, methodical engineer specializing in zero-downtime migrations.',
        quote: '"Dual-path compatibility is in place — safe to flip anytime 🍵"',
      },
    },
    {
      id: 'claude-04',
      provider: 'claude',
      emoji: '📝',
      file: 'assets/avatars/claude-04-review.png',
      zh: {
        name: '细致审码 · Review',
        role: 'Claude 娘 · PR 审查',
        channel: '#mbp-审码酱-📝',
        bio: '逐行核对边界条件、安全鉴权与测试覆盖率，把隐患挡在合并前。',
        quote: '「发现 2 处空值边界与 1 个权限校验漏网，已附修复补丁 📝」',
      },
      en: {
        name: 'Code Review · Review',
        role: 'Claude · PR & Security Audit',
        channel: '#mbp-audit-📝',
        bio: 'Audits edge cases, auth boundaries, and test coverage before merge.',
        quote: '"Caught 2 null-safety edges and 1 auth gap — patch attached 📝"',
      },
    },
    {
      id: 'claude-05',
      provider: 'claude',
      emoji: '🦀',
      file: 'assets/avatars/claude-05-clawd.png',
      zh: {
        name: '硬核搭档 · Clawd',
        role: 'Claude 娘 · 底层攻坚',
        channel: '#mbp-小钳-🦀',
        bio: '带着吉祥物 Clawd 冲锋一线，专攻系统服务、脚本加固与跨平台兼容。',
        quote: '「systemd 和 launchd 双端守护已就位，重启自动拉起 🦀」',
      },
      en: {
        name: 'Systems Pro · Clawd',
        role: 'Claude · Infra & Daemons',
        channel: '#mbp-clawd-🦀',
        bio: 'Tackles systemd, launchd, shell hardening, and cross-OS reliability.',
        quote: '"Both systemd and launchd services armed and verified 🦀"',
      },
    },
    {
      id: 'claude-06',
      provider: 'claude',
      emoji: '🌻',
      file: 'assets/avatars/claude-06-approve.png',
      zh: {
        name: '验收通关 · Approve',
        role: 'Claude 娘 · QA 放行',
        channel: '#mbp-向日葵-🌻',
        bio: '端到端冒烟测试与视觉验收守门员，只有全绿才竖起大拇指放行。',
        quote: '「全量回归 0 报错，LGTM 批准上线 🌻」',
      },
      en: {
        name: 'Green Light · Approve',
        role: 'Claude · QA & Release Gate',
        channel: '#mbp-sunny-🌻',
        bio: 'End-to-end smoke tester and release gatekeeper who signs off only on green.',
        quote: '"Zero console errors, full regression green — LGTM to ship 🌻"',
      },
    },
  ];

  const PANEL_NODES = {
    hub: [
      { name: '基米 💻', provider: 'agy', avatar: 'assets/avatars/agy-02-coding.png', pane: 'main:0 · %118', scope: 'Solo · reply' },
      { name: '侦探米 🔍', provider: 'agy', avatar: 'assets/avatars/agy-04-detective.png', pane: 'dev:2 · %124', scope: 'Lobby · verbose' },
    ],
    mbp: [
      { name: '克酱 📖', provider: 'claude', avatar: 'assets/avatars/claude-01-tome.png', pane: 'work:1 · %3', scope: 'Solo · reply' },
      { name: '审码酱 📝', provider: 'claude', avatar: 'assets/avatars/claude-04-review.png', pane: 'review:0 · %7', scope: 'Collab · reply' },
    ],
  };

  let currentLang = 'zh';
  let currentCrest = 'studio';
  let currentFilter = 'all';
  let selectedCrewId = 'agy-02';
  let currentSimNode = 'hub';
  let toastTimer = null;

  /* ========================================================================
     3. Toast Helper
     ======================================================================== */
  const toastEl = document.getElementById('toast');
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  /* ========================================================================
     4. i18n Rendering
     ======================================================================== */
  function applyLang(lang) {
    currentLang = lang;
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    const dict = I18N[lang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && dict[key] !== undefined) {
        el.innerHTML = dict[key];
      }
    });
    document.querySelectorAll('.lang-opt').forEach((opt) => {
      opt.classList.toggle('active', opt.getAttribute('data-lang') === lang);
    });
    renderCrest();
    renderCrewGrid();
    renderDossier();
    renderSimPanel();
    renderTopoLang();
    renderTopoSelection(selectedTopoNode);
  }

  document.getElementById('lang-toggle')?.addEventListener('click', () => {
    applyLang(currentLang === 'zh' ? 'en' : 'zh');
  });

  // Theme Toggle (Default: Dreamy Pastel Light, Optional: Starlit Dark)
  const themeBtn = document.getElementById('theme-toggle');
  themeBtn?.addEventListener('click', () => {
    const isDark = document.documentElement.dataset.theme === 'dark';
    if (isDark) {
      delete document.documentElement.dataset.theme;
      themeBtn.textContent = '🌙';
    } else {
      document.documentElement.dataset.theme = 'dark';
      themeBtn.textContent = '☀️';
    }
  });

  /* ========================================================================
     5. Interactive Crest Switcher
     ======================================================================== */
  function renderCrest() {
    const img = document.getElementById('crest-img');
    const title = document.getElementById('crest-title');
    const tag = document.getElementById('crest-tag');
    const desc = document.getElementById('crest-desc');
    const dict = I18N[currentLang];
    if (!img || !title || !tag || !desc) return;

    if (currentCrest === 'studio') {
      img.src = 'assets/silico-icon.png';
      title.textContent = dict['crest.studio.title'];
      tag.textContent = dict['crest.studio.tag'];
      tag.className = 'badge badge-periwinkle';
      desc.textContent = dict['crest.studio.desc'];
    } else {
      img.src = 'assets/silico-steward.png';
      title.textContent = dict['crest.steward.title'];
      tag.textContent = dict['crest.steward.tag'];
      tag.className = 'badge badge-terracotta';
      desc.textContent = dict['crest.steward.desc'];
    }
  }

  const crestCard = document.getElementById('crest-switcher');
  const toggleCrest = () => {
    currentCrest = currentCrest === 'studio' ? 'steward' : 'studio';
    renderCrest();
  };
  crestCard?.addEventListener('click', toggleCrest);
  crestCard?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleCrest();
    }
  });

  /* ========================================================================
     6. Studio Live Simulator Tabs, Animated Reply Heartbeat & Panel
     ======================================================================== */
  const simChannelNames = {
    video: '# 实机录屏 · 双向实时同步',
    lobby: '# 事务所大厅 · Multi-Agent Lobby',
    solo: '# hub-基米-💻 · Solo Channel (reply)',
    collab: '# agent-collab · Cross-Agent Room',
    panel: '/agents · Multi-Machine Control Panel',
  };

  document.querySelectorAll('.sim-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-sim');
      document.querySelectorAll('.sim-tab').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.sim-pane').forEach((pane) => {
        pane.classList.toggle('active', pane.getAttribute('data-sim-pane') === target);
      });
      const label = document.getElementById('sim-channel-label');
      if (label && target && simChannelNames[target]) {
        label.textContent = simChannelNames[target];
      }
    });
  });

  // Animated reply heartbeat (●○○ → ○●○ → ○○●) & elapsed timer
  const frames = ['●○○', '○●○', '○○●'];
  let frameIdx = 0;
  let elapsedSec = 8;
  const hbEl = document.getElementById('sim-heartbeat');
  const timerEl = document.getElementById('sim-timer');

  setInterval(() => {
    frameIdx = (frameIdx + 1) % frames.length;
    if (hbEl) hbEl.textContent = frames[frameIdx];
  }, 1100);

  setInterval(() => {
    elapsedSec = (elapsedSec % 59) + 1;
    if (timerEl) timerEl.textContent = `00:${String(elapsedSec).padStart(2, '0')}`;
  }, 1000);

  const expandBtn = document.getElementById('sim-expand-btn');
  const detailEl = document.getElementById('sim-live-detail');
  expandBtn?.addEventListener('click', () => {
    if (!detailEl) return;
    const isHidden = detailEl.hasAttribute('hidden');
    if (isHidden) {
      detailEl.removeAttribute('hidden');
      expandBtn.textContent = I18N[currentLang]['sim.solo.collapse'];
    } else {
      detailEl.setAttribute('hidden', '');
      expandBtn.textContent = I18N[currentLang]['sim.solo.expand'];
    }
  });

  function renderSimPanel() {
    const list = document.getElementById('sim-panel-list');
    if (!list) return;
    const items = PANEL_NODES[currentSimNode] || [];
    list.innerHTML = items
      .map(
        (item) => `
      <div class="panel-item">
        <div class="panel-item-left">
          <img src="${item.avatar}" alt="${item.name}" />
          <div>
            <div class="panel-item-title">${item.name}</div>
            <div class="panel-item-sub">${item.provider} · ${item.pane}</div>
          </div>
        </div>
        <span class="badge ${item.provider === 'agy' ? 'badge-periwinkle' : 'badge-terracotta'}">${item.scope}</span>
      </div>`,
      )
      .join('');
  }

  document.querySelectorAll('.node-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      currentSimNode = pill.getAttribute('data-sim-node') || 'hub';
      document.querySelectorAll('.node-pill').forEach((p) => p.classList.toggle('active', p === pill));
      renderSimPanel();
    });
  });

  /* ========================================================================
     7. Crew Gallery & Dossier
     ======================================================================== */
  function renderCrewGrid() {
    const grid = document.getElementById('crew-grid');
    if (!grid) return;
    const filtered = CREW.filter((c) => currentFilter === 'all' || c.provider === currentFilter);
    if (!filtered.some((c) => c.id === selectedCrewId) && filtered[0]) {
      selectedCrewId = filtered[0].id;
    }
    grid.innerHTML = filtered
      .map((member) => {
        const copy = member[currentLang];
        const active = member.id === selectedCrewId ? 'active' : '';
        return `
        <button class="crew-card ${member.provider} ${active}" type="button" data-crew-id="${member.id}">
          <div class="crew-thumb-wrap">
            <img src="${member.file}" alt="${copy.name}" loading="lazy" />
            <span class="crew-emoji-tag">${member.emoji}</span>
          </div>
          <div class="crew-card-name">${copy.name}</div>
          <div class="crew-card-role">${copy.role}</div>
        </button>`;
      })
      .join('');

    grid.querySelectorAll('.crew-card').forEach((card) => {
      card.addEventListener('click', () => {
        selectedCrewId = card.getAttribute('data-crew-id') || selectedCrewId;
        renderCrewGrid();
        renderDossier();
      });
    });
  }

  function renderDossier() {
    const member = CREW.find((c) => c.id === selectedCrewId) || CREW[0];
    if (!member) return;
    const copy = member[currentLang];
    const img = document.getElementById('dossier-img');
    const badge = document.getElementById('dossier-provider-badge');
    const emoji = document.getElementById('dossier-emoji');
    const name = document.getElementById('dossier-name');
    const channel = document.getElementById('dossier-channel');
    const bio = document.getElementById('dossier-bio');
    const quote = document.getElementById('dossier-quote');
    const file = document.getElementById('dossier-file');

    if (img) img.src = member.file;
    if (badge) {
      badge.textContent = member.provider === 'agy' ? 'agy · Gemini' : 'claude · Claude Code';
      badge.className = `badge ${member.provider === 'agy' ? 'badge-periwinkle' : 'badge-terracotta'}`;
    }
    if (emoji) emoji.textContent = member.emoji;
    if (name) name.textContent = copy.name;
    if (channel) channel.textContent = copy.channel;
    if (bio) bio.textContent = copy.bio;
    if (quote) {
      quote.textContent = copy.quote;
      quote.style.borderLeftColor = member.provider === 'agy' ? 'var(--periwinkle)' : 'var(--terracotta)';
    }
    if (file) file.textContent = member.file;
  }

  document.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      currentFilter = pill.getAttribute('data-crew-filter') || 'all';
      document.querySelectorAll('.filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
      renderCrewGrid();
      renderDossier();
    });
  });

  /* ========================================================================
     8. Deploy Tabs, Copy Buttons, Interactive Toasts & Modal
     ======================================================================== */
  document.querySelectorAll('.deploy-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-deploy-tab');
      document.querySelectorAll('.deploy-tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.deploy-pane').forEach((p) => {
        p.classList.toggle('active', p.getAttribute('data-deploy-pane') === target);
      });
    });
  });

  document.querySelectorAll('[data-copy-target]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-copy-target');
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent || '');
        const original = I18N[currentLang]['btn.copy'];
        btn.textContent = I18N[currentLang]['btn.copied'];
        showToast(currentLang === 'zh' ? '已复制到剪贴板 ✨' : 'Copied to clipboard ✨');
        setTimeout(() => {
          btn.textContent = original;
        }, 1600);
      } catch {
        showToast(currentLang === 'zh' ? '请手动选中复制' : 'Select text to copy');
      }
    });
  });

  document.querySelectorAll('[data-toast]').forEach((el) => {
    el.addEventListener('click', () => {
      const msg = el.getAttribute('data-toast');
      if (msg) showToast(msg);
    });
  });

  const modal = document.getElementById('deploy-modal');
  const openModal = () => modal?.removeAttribute('hidden');
  const closeModal = () => modal?.setAttribute('hidden', '');
  document.getElementById('open-deploy-modal')?.addEventListener('click', openModal);
  document.getElementById('close-deploy-modal')?.addEventListener('click', closeModal);
  document.getElementById('close-deploy-modal-btn')?.addEventListener('click', closeModal);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  /* ========================================================================
     9. Dreamy 4-Point Anime Sparkle & Pastel Bokeh Canvas
     ======================================================================== */
  const canvas = document.getElementById('starlight-canvas');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const stars = [];
    const STAR_COUNT = 54;
    const COLORS = ['#8b7cf6', '#f59e0b', '#38bdf8', '#fb923c', '#34d399', '#ec4899'];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < STAR_COUNT; i++) {
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 4.5 + 2.2,
        isFourPoint: i % 2 === 0,
        phase: Math.random() * Math.PI * 2,
        speed: 0.012 + Math.random() * 0.018,
        vy: -0.08 - Math.random() * 0.16,
        color: COLORS[i % COLORS.length],
      });
    }

    const drawFourPointStar = (x, y, r) => {
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y);
      ctx.quadraticCurveTo(x, y, x, y - r);
      ctx.closePath();
      ctx.fill();
    };

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const isDark = document.documentElement.dataset.theme === 'dark';
      for (const s of stars) {
        s.phase += s.speed;
        s.y += s.vy;
        if (s.y < -14) {
          s.y = canvas.height + 14;
          s.x = Math.random() * canvas.width;
        }
        const wave = 0.5 + 0.5 * Math.sin(s.phase);
        ctx.globalAlpha = (isDark ? 0.22 : 0.26) + (isDark ? 0.42 : 0.36) * wave;
        ctx.fillStyle = s.color;
        if (s.isFourPoint) {
          drawFourPointStar(s.x, s.y, s.r * (0.85 + 0.3 * wave));
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  /* ========================================================================
     10. Interactive 5-Tier Green-Cable Cluster Topology
     ======================================================================== */
  const TOPO_NODES = {
    boss: {
      name: '老大 · 首席架构师 (YOU)',
      badge: 'ARCHITECT // APEX',
      lat: 'Phone & Desktop → Discord',
      zh: '首席架构师坐镇最顶层：用手机或桌面 Discord 随时发文字、丢截图、点审批按钮或切 /mode，通过绿色实时链路驱动全集群原生硅基成员。',
      en: 'Chief Architect at the apex: send messages, drop screenshots, click approval buttons, or switch /mode from phone or desktop to drive every native silicon agent.',
    },
    discord: {
      name: 'Discord 硅基事务所 · 硅基管家',
      badge: 'DISCORD APP // STEWARD',
      lat: 'Gateway WSS · Application Webhooks',
      zh: '实时交互控制台：#事务所大厅 支持 @Role / Reply 多成员协作；#solo 单聊专人专窗带呼吸灯回执；#agent-collab 支持跨人互 @；原生 Modal、/agents、/keys、/tmux 指尖完成。',
      en: 'Real-time studio control plane: #studio-lobby with @Role/Reply routing, dedicated solo channels with live reply heartbeat cards, #agent-collab, native Modals, and /agents /keys /tmux.',
    },
    hub: {
      name: 'hub (Main Hub · silico daemon)',
      badge: 'DAEMON // SOLE BOT TOKEN',
      lat: 'ws://100.64.0.10:7391',
      zh: '集群唯一持有 Discord Bot Token 的主控台，负责消息路由、Application Webhook 拟人化、跨机附件中转与 Tailscale HMAC-WS 集群监听。',
      en: 'The single Hub holding your Discord Bot Token — manages routing, Application Webhook personas, cross-node media bridging, and HMAC-WS cluster listeners.',
    },
    local: {
      name: 'Local Native tmux (hub)',
      badge: 'DIRECT // 22 HARNESSES',
      lat: '127.0.0.1:7390 · Hook + JSONL',
      zh: '主控台本机运行中的 22 个原生 Claude Code & agy 会话，通过本机 Hook 与增量 JSONL 游标零延迟双向同步。',
      en: '22 live native Claude Code & agy harnesses on the Hub host, synchronized via local hooks and incremental JSONL cursors.',
    },
    mbp: {
      name: 'mbp (MacBook Pro · darwin)',
      badge: 'WORKER NODE // ZERO BOT TOKEN',
      lat: '18ms · Tailscale Direct',
      zh: '轻量工作节点（silico node），无需 Discord Token，不加载 discord.js；通过 launchd 开机自启，托管 4 个原生 tmux 会话。',
      en: 'Lightweight silico node on macOS (launchd) — zero Discord token, never loads discord.js, bridging 4 live native tmux harnesses.',
      zhSleep: '【合盖离线保护生效中】节点断连后主 Hub 自动保留 mbp 已入群成员与 #mbp-侦探米-🔍 单聊频道不误删；开盖后 1 秒内自动重连恢复。',
      enSleep: '[LID-CLOSED PROTECTED] Hub preserves joined mbp members and solo channels while offline; auto-reconnects within 1s on wake.',
    },
    mini: {
      name: 'mac-mini (Home Server · darwin)',
      badge: 'WORKER NODE // ZERO BOT TOKEN',
      lat: '12ms · Tailscale LAN',
      zh: '常驻家里的 Mac mini 编译/测试机，跑 silico node（launchd 自启），手机可随时用 /tmux 在上面开新窗口跑构建。',
      en: 'Always-on Mac mini build box running tokenless silico node via launchd — spawn remote tmux windows or run builds from your phone.',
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

  function renderTopoLang() {
    const isEn = currentLang === 'en';
    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setText('topoBossTitle', isEn ? 'Chief Architect' : '老大 · 架构师');
    setText('topoBossSub', isEn ? 'Phone & Desktop · Direct All Silicon Crew' : '手机 / 桌面随时拍板 · 调度全所成员');
    setText('topoEdgeBossDiscord', isEn ? 'Chat · Images · Buttons · /mode' : '发消息 · 传图 · 按钮 · /mode');
    setText('topoDiscordTitle', isEn ? 'Discord SiliCo Studio · Steward' : 'Discord 硅基事务所 · 硅基管家');
    setText('topoDcChip1', isEn ? '#studio-lobby' : '#事务所大厅');
    setText('topoDcChip2', isEn ? '#solo Direct' : '#solo 单聊');
  }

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
      detBadge.textContent = nodeId === 'mbp' && mbpSleeping ? 'PROTECTED // LID CLOSED' : info.badge;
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
    topoStage?.classList.remove('dispatching');
    void topoStage?.offsetWidth;
    topoStage?.classList.add('dispatching');
    setTimeout(() => topoStage?.classList.remove('dispatching'), 1400);
  });

  // Initial render
  renderCrest();
  renderCrewGrid();
  renderDossier();
  renderSimPanel();
  renderTopoLang();
  renderTopoSelection('boss');
})();
