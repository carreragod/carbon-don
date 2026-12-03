# carbon-don

> **One carbon boss, a crew of silicon agents.**

🌐 **项目主页 / Landing Page**：[https://fingergohappy.github.io/carbon-don/](https://fingergohappy.github.io/carbon-don/)

把运行在单台或多台机器 `tmux` 里的编码 Agent（**Claude Code** / **`agy`**）统一接入私人 Discord 作战室（Warroom），随时随地在手机或桌面端远程指挥、监工、切模型、传图和操控 `tmux`。

## 核心特性

- **100% 原生 Harness 直连（Native Harness）**：不重写 Agent 循环、不走无头 API 套壳，直接桥接 `tmux` 里运行中的真实 **Claude Code** / **`agy`** 交互 TUI。完整保留原生 MCP、Skills、Subagents、Hooks、`/model`、`/effort` 与 `AskUserQuestion`，直接复用本机订阅额度零额外 API 费用；桌面 tmux 与手机 Discord 共享同一活体会话，随时无缝接力。
- **群聊大厅（`#warroom`）**：多个 Agent 以各自独立头像、颜色与 `@Role` 在同一频道发言，Reply 或 `@小弟` 直接精准注入对应 tmux pane，零多 Bot 池维护成本。
- **独立单聊频道（`💬 单聊`）**：点 `+ 单聊` 或执行 `carbon-don join --solo`，自动在侧栏 `💬 单聊` 分组下创建独立文字频道（退场自动清理；若未开「管理频道」权限自动无感降级为子区）。
- **多机集群（单包双角色）**：一台主控台跑 `carbon-don daemon`（连接 Discord），其余 macOS / Linux 机器跑轻量 `carbon-don node`（**无需 Discord Bot Token**），通过 Tailscale 内网 HMAC 鉴权 WebSocket 实时汇聚；支持笔记本合盖离线保护与开盖自动重连。
- **开箱即用的开机自启**：内置 `carbon-don setup --autostart` 与 `carbon-don service`，自动托管 Linux `systemd --user` 与 macOS `launchd` LaunchAgent。
- **全套手机端遥控面板**：
  - `/agents`：两级联动筛选（机器切换按钮 + tmux session 下拉框），一键预览上下文、拉入群聊/单聊或退场。
  - `/tmux`：跨机远程新建 session / 新建 window / 执行命令并截屏回显 / 发 `Ctrl+C` / 关闭窗格，建完一键拉进作战室。
  - `/keys`：免打字热切模型与思考强度（Effort），发送 `Esc` / `Alt+M` / `Shift+Tab` / 自定义快捷键。
  - **交互式提问表单**：原生 Discord Modal 承载 `ask_question` / `AskUserQuestion`，手机端本地零延迟选完一次提交。
  - **双向传图 / 传文件**：Discord 发图自动跨机落盘并注入本地路径；终端 `carbon-don send <file>` 直接发回 Discord。

## 环境要求

- **Node.js `>= 20.12.0`**（安装预构建 Release 包）；若直接从源码运行/测试（`npm run daemon` / `npm test`），需 **Node.js `>= 22.18.0`**（推荐 `24+`）
- **`tmux`**、**`jq`**、**`curl`**、**`openssl`**（Linux / macOS 均原生支持）
- 已安装 **Claude Code** 或 **`agy`**

## 安装（免登录 npm，GitHub 直装）

```bash
# 方式 1（推荐）：安装最新正式 Release 预构建包（纯 HTTPS，免 git/SSH/tsc）
npm install -g https://github.com/fingergohappy/carbon-don/releases/download/v0.1.1/carbon-don-0.1.1.tgz

# 方式 2：安装 main 分支最新自动构建包（每次 push main 由 GitHub Actions 自动测试并打包）
npm install -g https://github.com/fingergohappy/carbon-don/releases/download/nightly/carbon-don-nightly.tgz

# 方式 3：本地源码构建并打包安装
git clone https://github.com/fingergohappy/carbon-don.git
cd carbon-don
npm install && npm run build
npm pack && npm install -g ./carbon-don-*.tgz
```

> 主控台（Hub）与远端工作节点（Node）共用同一个 `carbon-don` 包：通过子命令 `carbon-don daemon` / `carbon-don node` 区分角色，`node` 模式下按需懒加载、不会加载 `discord.js`，且天然避免 Hub 与 Node 协议版本错配。

---

## 完整配置指南（从零到跑通）

### Step 1：创建 Discord Bot 并获取 4 个必填参数

1. **创建私人服务器与频道**：在 Discord 新建一个私人服务器，保留或创建一个文字频道（如 `#warroom`）。
2. **创建 Bot 并获取 Token（`DISCORD_BOT_TOKEN`）**：
   - 打开 [Discord Developer Portal](https://discord.com/developers/applications) → **New Application** → 起名（如 `Carbon Don`）。
   - 进入左侧 **Bot** → 点击 **Reset Token** 复制并妥善保存（即 `DISCORD_BOT_TOKEN`）。
   - 在同一页面向下滚动找到 **Privileged Gateway Intents**，**务必开启 `MESSAGE CONTENT INTENT`**（否则 Bot 收不到聊天正文）。
3. **邀请 Bot 进你的服务器**：
   - 进入左侧 **OAuth2 → URL Generator**：
     - **Scopes** 勾选：`bot`、`applications.commands`
     - **Bot Permissions** 勾选：
       - `View Channels`
       - `Manage Channels`（用于独立单聊频道；不勾会自动无感降级为 Thread 子区）
       - `Manage Roles`、`Manage Webhooks`、`Manage Messages`
       - `Send Messages`、`Send Messages in Threads`、`Create Public Threads`、`Manage Threads`
       - `Embed Links`、`Attach Files`、`Read Message History`、`Add Reactions`
   - 复制页面底部的 Generated URL 在浏览器打开，把 Bot 邀请进刚才建的私人服务器。
4. **获取 3 个 ID**：
   - 在 Discord 客户端进入 **设置 → 高级（Advanced）→ 开启「开发者模式（Developer Mode）」**。
   - 右键服务器图标 → **复制服务器 ID** → `DISCORD_GUILD_ID`
   - 右键 `#warroom` 频道 → **复制频道 ID** → `DISCORD_CHANNEL_ID`
   - 右键你自己的头像 → **复制用户 ID** → `ALLOWED_USERS`（白名单，只允许你在群里指挥 Agent）

### Step 2：初始化主控台（Hub）与分层配置（`.env` / `.env.local`）

```bash
# 一次性完成初始化（建配置目录、装 Hook 与 Skill）+ 写入开机自启服务
carbon-don setup --autostart

# 若暂不需要开机自启，可只运行：
carbon-don setup
```

`carbon-don` 按以下优先级加载 `~/.config/carbon-don/` 下的配置（高 → 低）：
1. 进程环境变量（`process.env`）
2. **`~/.config/carbon-don/.env.local`**（推荐存放敏感密钥与本机代理，权限 `chmod 600`）
3. **`~/.config/carbon-don/.env`**（基础配置；`setup` 首次运行时自动生成并填入随机 `HUB_SECRET`）

仓库内置三份脱敏模板可供参考：
- [.env.example](.env.example)：主控台（Hub）基础配置模板
- [.env.local.example](.env.local.example)：本机敏感密钥与代理覆盖模板
- [.env.node.example](.env.node.example)：远端工作节点（Node）极简模板

推荐填写示例：

```bash
# 1. 编辑 ~/.config/carbon-don/.env（基础非敏感项）
cat > ~/.config/carbon-don/.env <<'EOF'
DISCORD_GUILD_ID=你的服务器ID
DISCORD_CHANNEL_ID=你的warroom频道ID
ALLOWED_USERS=你的Discord用户ID
HUB_HOST=127.0.0.1
HUB_PORT=7390
EOF

# 2. 编辑 ~/.config/carbon-don/.env.local（敏感密钥与可选代理）
cat > ~/.config/carbon-don/.env.local <<'EOF'
DISCORD_BOT_TOKEN=你的BotToken
HUB_SECRET=自行生成或保留setup生成的随机密钥
# 如需代理访问 Discord，取消下行注释：
# HTTPS_PROXY=http://127.0.0.1:7890
EOF
chmod 600 ~/.config/carbon-don/.env ~/.config/carbon-don/.env.local
```

#### 完整配置项速查表

| 变量名 | 适用角色 | 必填 | 说明 |
|---|---|:---:|---|
| `DISCORD_BOT_TOKEN` | Hub | 是 | Discord Bot Token（建议放 `.env.local`） |
| `DISCORD_GUILD_ID` | Hub | 是 | 私人 Discord 服务器 ID |
| `DISCORD_CHANNEL_ID` | Hub | 是 | 默认群聊大厅频道 ID（如 `#warroom`） |
| `ALLOWED_USERS` | Hub | 是 | 允许发号施令的 Discord 用户 ID（逗号分隔） |
| `HUB_SECRET` | Hub & Node | 是 | 本机 Hook/CLI 鉴权与集群节点共享密钥（两端必须一致） |
| `HUB_HOST` / `HUB_PORT` | Hub & Node | 否 | 本机控制面地址，默认 `127.0.0.1:7390` |
| `HTTPS_PROXY` | Hub | 否 | 访问 Discord Gateway/REST 的 HTTP(S) 代理（如 `http://127.0.0.1:7890`） |
| `NODE_NAME` | Hub & Node | 集群必填 | 节点显示名（如 `hub` / `mbp` / `gpu`，不填默认取短主机名） |
| `CLUSTER_HOST` / `CLUSTER_PORT` | Hub | 集群必填 | 主 Hub 集群 WebSocket 监听地址与端口（建议绑 Tailscale IP，默认端口 `7391`） |
| `HUB_URL` | Node | 节点必填 | 远端节点连接主 Hub 的 WS 地址（如 `ws://100.64.0.10:7391/ws/node`） |
| `SESSION_ALLOWLIST` | Hub & Node | 否 | 限制允许被发现/注入的 tmux session 名（逗号分隔，空表示不限） |
| `AVATAR_POOL_URLS` | Hub | 否 | 自定义随机头像公网 URL（逗号分隔；也可直接把图片放进 `~/.config/carbon-don/avatars/`） |
| `COLLAB_CHANNEL_ID` | Hub | 否 | 共享协作频道 ID（`#agent-collab`），仅显式派入的小弟可在此与朋友/外部 Bot 互 `@` |
| `COLLAB_GUILD_ID` | Hub | 否 | 共享协作频道所在服务器 ID（留空默认同主服；填独立共享服务器 ID 可与私人 `#warroom` 物理隔离） |
| `COLLAB_MAX_HOPS` | Hub | 否 | 协作群连续自动互 `@` 熔断轮数（默认 `4`；`0` 表示不限轮数，也可在 `/collab trust` 实时调整） |
| `COLLAB_ALIAS_PREFIX` | Hub | 否 | 派驻进协作群时的 Role 名称前缀（可选，防止与朋友的小弟重名） |
| `CARBON_DON_CLAUDE_DIRS` | Hub & Node | 否 | 显式指定要接入的 Claude 配置目录（冒号或逗号分隔，用于排除不需要的 `~/.claude-*`） |
| `CARBON_DON_HOME` | Hub & Node | 否 | 覆盖默认配置与状态目录（默认 `~/.config/carbon-don`） |

### Step 3：启动、开机自启管理与自检

填完 `.env` / `.env.local` 后启动并自检：

```bash
# 加载/启动开机自启服务（Linux systemd --user / macOS launchd）
carbon-don service install
carbon-don service status

# 日常管理命令
carbon-don service restart
carbon-don service uninstall

# 或者前台调试运行
carbon-don daemon

# 自检配置、守护进程连通性与本机可发现的 tmux Agent
carbon-don doctor
```

**常用日志与开机自启提示**：
- **Linux（`systemd --user`）**：
  - 查看实时日志：`journalctl --user -u carbon-don.service -f`
  - 若希望机器重启后**未登录桌面**也自动拉起，执行一次：`sudo loginctl enable-linger $USER`
- **macOS（`launchd`）**：
  - 查看实时日志：`tail -f ~/.config/carbon-don/daemon.log`（节点机为 `node.log`）

### Step 4（可选）：接入第二台机器（多机集群 Worker Node）

1. 在**主 Hub** 的 `~/.config/carbon-don/.env` 中开启集群监听（强烈建议绑定 Tailscale 内网 IP）并重启：
   ```env
   NODE_NAME=hub
   CLUSTER_HOST=100.64.0.10
   CLUSTER_PORT=7391
   ```
   ```bash
   carbon-don service restart
   ```
2. 在**第二台机器**（如 macOS 笔记本 / Mac mini / 远端 Linux）安装并初始化节点模式：
   ```bash
   npm install -g https://github.com/fingergohappy/carbon-don/releases/download/v0.1.1/carbon-don-0.1.1.tgz
   carbon-don setup --node --autostart
   ```
3. 编辑节点机的 `~/.config/carbon-don/.env` 与 `.env.local`（**不需要 Discord Bot Token**）：
   ```env
   # ~/.config/carbon-don/.env
   NODE_NAME=laptop
   HUB_URL=ws://100.64.0.10:7391/ws/node
   ```
   ```env
   # ~/.config/carbon-don/.env.local（与主 Hub 的 HUB_SECRET 完全一致）
   HUB_SECRET=你的共享HUB_SECRET
   ```
4. 加载自启并验证：
   ```bash
   carbon-don service install --node
   carbon-don service status --node
   carbon-don doctor
   ```
   看到 `node: 🟢 已连上主 Hub` 即可在 Discord 的 `/agents` 与 `/tmux` 面板里看到并遥控该机器。

---

## 日常使用速查

### Discord 常用斜杠指令

| 指令 | 说明 |
|---|---|
| `/agents` | 浏览集群所有运行中的 Agent，按机器 + session 筛选、预览上下文、一键拉入群聊/单聊或退下 |
| `/tmux list\|new-session\|new-window\|run\|kill` | 跨机远程操控任意节点的 tmux 会话、窗口、执行命令与实时看屏 |
| `/keys [target] [key]` | 打开遥控面板：热切模型与思考强度、发送快捷键（聊天直接发 `!esc`、`!alt-m` 同样生效） |
| `/mode <level> [target]` | 切换推送级别（选完 `/mode` 直接弹 3 档下拉列表：`verbose` 实时过程 / `reply` 仅推答复 / `quiet` 静音；单聊内默认锁定当前小弟） |
| `/crew` | 查看当前在场小弟花名册与快捷退场按钮 |
| `/collab bind\|unbind\|join\|back\|trust\|status` | 在 Discord 内直接热绑定/解绑共享协作频道（免改 `.env`、免重启）、派驻/撤回小弟、原生下拉框点选信任朋友/Bot 与调熔断轮数 |
| `/end` | 在单聊频道/子区一键结束当前单聊并清理房间（不杀终端进程；也可直接发 `结束`） |
| `/rename` / `/leave` / `/history` / `/all` / `/clear` / `/ping` | 改名、请出、拉取原生历史、群聊广播、清屏、集群健康检查 |

### 终端 CLI / Skill 口头指令

在已安装 Skill 的 `agy` / `Claude Code` 终端里直接对 Agent 说：
- 「**加入 don**」 / 「**单聊加入 don**」 → `carbon-don join [--solo] [--name <代号>]`
- 「**把这张图发到 don**」 → `carbon-don send /path/to/image.png [--text "说明"]`
- 「**don 改名叫阿强**」 → `carbon-don rename 阿强`
- 「**退出 don**」 → `carbon-don leave`

---

## 自动打包发版（GitHub Actions）与平滑升级

仓库已配置 [.github/workflows/release.yml](.github/workflows/release.yml)：
- **每次 `git push origin main`**：自动在 GitHub Runner 上执行 `npm ci` → `npm run check`（TypeScript 类型检查 + 全量单元测试）→ `npm pack` → 全局安装冒烟测试，并自动上传 Actions Artifact 及更新滚动预发布版 **`nightly`**（固定下载地址：`releases/download/nightly/carbon-don-nightly.tgz`）。
- **推送版本标签（如 `git tag v0.2.0 && git push origin v0.2.0`）**：自动通过全量检查与打包，创建正式 GitHub Release，附带 `carbon-don-<ver>.tgz`、`carbon-don-latest.tgz`、`SHA256SUMS.txt` 与自动生成的 Release Notes。

### 平滑升级已有机器（不覆盖 `.env`）

```bash
# 主 Hub 机器升级：
npm install -g https://github.com/fingergohappy/carbon-don/releases/download/nightly/carbon-don-nightly.tgz
carbon-don setup --autostart

# 远端工作节点升级：
npm install -g https://github.com/fingergohappy/carbon-don/releases/download/nightly/carbon-don-nightly.tgz
carbon-don setup --node --autostart
```

---

## 常见问题（FAQ）

- **本机无法直连 Discord？** 在 `~/.config/carbon-don/.env.local` 写入 `HTTPS_PROXY=http://127.0.0.1:7890` 后执行 `carbon-don service restart`。
- **点 `+ 单聊` 建的是子区而不是独立频道？** 检查 Discord 服务器中 Bot 角色是否开启了 `Manage Channels`（管理频道）权限；未开启时会自动无感降级为 Thread 子区。
- **本机有多套 `~/.claude-*` 配置目录，只想接入其中几套？** 运行 `setup` 与服务时传入 `CARBON_DON_CLAUDE_DIRS=~/.claude:~/.claude-team`，`setup --autostart` 会把该环境变量一并写入系统服务配置。
- **想自定义小弟随机头像？** 将 PNG/JPG/WEBP 图片（≤ 256 KB）放入 `~/.config/carbon-don/avatars/` 后重启主 Hub，系统会自动托管到 Discord CDN。

## 架构概览

```text
src/
  providers/    AgentProvider 适配器（claude / agy，可扩展）
  core/         核心编排（Hub / Router / Watcher / Reaper / EchoGuard，零平台 SDK 依赖）
  cluster/      Tailscale WebSocket 集群协议（Hub 服务端 + 轻量 Node 运行器）
  transports/   ChatTransport 适配器（Discord Bot + Webhook + Components V2）
  infra/        tmux / 进程树（Linux & macOS）/ 原子状态存储
  service.ts    跨平台开机自启服务管理（Linux systemd --user / macOS launchd）
```

详细架构设计见 [docs/design.md](docs/design.md)。

## License

[MIT](LICENSE)
