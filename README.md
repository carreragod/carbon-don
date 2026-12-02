# carbon-don

> **One carbon boss, a crew of silicon agents.**

把运行在单台或多台机器 `tmux` 里的编码 Agent（**Claude Code** / **`agy`**）统一接入私人 Discord 作战室（Warroom），随时随地在手机或桌面端远程指挥、监工、切模型、传图和操控 `tmux`。

## 核心特性

- **群聊大厅（`#warroom`）**：多个 Agent 以各自独立头像、颜色与 `@Role` 在同一频道发言，Reply 或 `@小弟` 直接精准注入对应 tmux pane，零多 Bot 池维护成本。
- **独立单聊频道（`💬 单聊`）**：点 `+ 单聊` 或执行 `carbon-don join --solo`，自动在侧栏 `💬 单聊` 分组下创建独立文字频道（退场自动清理；若未开「管理频道」权限自动无感降级为子区）。
- **多机集群（单包双角色）**：一台主控台跑 `carbon-don daemon`（连接 Discord），其余 macOS / Linux 机器跑轻量 `carbon-don node`（**无需 Discord Bot Token**），通过 Tailscale 内网 HMAC 鉴权 WebSocket 实时汇聚；支持笔记本合盖离线保护与开盖自动重连。
- **全套手机端遥控面板**：
  - `/agents`：两级联动筛选（机器切换按钮 + tmux session 下拉框），一键预览上下文、拉入群聊/单聊或退场。
  - `/tmux`：跨机远程新建 session / 新建 window / 执行命令并截屏回显 / 发 `Ctrl+C` / 关闭窗格，建完一键拉进作战室。
  - `/keys`：免打字热切模型与思考强度（Effort），发送 `Esc` / `Alt+M` / `Shift+Tab` / 自定义快捷键。
  - **交互式提问表单**：原生 Discord Modal 承载 `ask_question` / `AskUserQuestion`，手机端本地零延迟选完一次提交。
  - **双向传图 / 传文件**：Discord 发图自动跨机落盘并注入本地路径；终端 `carbon-don send <file>` 直接发回 Discord。

## 环境要求

- **Node.js `>= 20.12.0`**
- **`tmux`**、**`jq`**、**`curl`**、**`openssl`**（Linux / macOS 均原生支持）

## 安装（支持 GitHub 一键安装，无需 npm 账号）

```bash
# 方式 1：直接从 GitHub Release 一键全局安装（免登录 npm、免 git/SSH、开箱即用）
npm install -g https://github.com/fingergohappy/carbon-don/releases/download/v0.1.1/carbon-don-0.1.1.tgz

# 或安装 main 分支最新自动构建包（每次 push main 由 GitHub Actions 自动测试并打包）：
npm install -g https://github.com/fingergohappy/carbon-don/releases/download/nightly/carbon-don-nightly.tgz

# 方式 2：本地源码构建并打包安装
git clone https://github.com/fingergohappy/carbon-don.git
cd carbon-don
npm install && npm run build
npm pack && npm install -g ./carbon-don-*.tgz
```

> 主控台（Hub）与远端工作节点（Node）共用同一个 `carbon-don` 包：通过子命令 `carbon-don daemon` / `carbon-don node` 区分角色，`node` 模式下按需懒加载、不会加载 `discord.js`，且天然避免 Hub 与 Node 协议版本错配。

## 快速上手

### 1. 配置主控台（Hub 机器）

```bash
# 基础初始化（生成 .env、安装 Hook 与 Skill）
carbon-don setup

# 同时配置开机自启（Linux systemd --user / macOS launchd）
carbon-don setup --autostart
```

`setup` 会自动完成：
- 初始化 `~/.config/carbon-don/.env`（并自动生成随机 `HUB_SECRET`）
- 将 Hook 脚本与 Skill 同步到 `~/.config/carbon-don/` 稳定路径，并幂等写入 Claude Code / `agy` 配置
- 传 `--autostart` 时自动写入并启用系统开机自启服务（若 `.env` 尚未填写密钥，会先写入自启配置并提示填完后 `carbon-don service restart`）

#### `.env` 与 `.env.local` 分层配置

`carbon-don` 按以下优先级加载 `~/.config/carbon-don/` 下的配置（高 → 低）：
1. 进程环境变量（`process.env`）
2. **`~/.config/carbon-don/.env.local`**（推荐存放敏感密钥：`DISCORD_BOT_TOKEN`、`HUB_SECRET`、`HTTPS_PROXY`，权限 `chmod 600`）
3. **`~/.config/carbon-don/.env`**（基础配置：Guild/Channel ID、白名单、集群监听地址等）

仓库提供三份脱敏模板：
- [.env.example](.env.example)：主控台（Hub）基础配置模板
- [.env.local.example](.env.local.example)：本机敏感覆盖配置模板
- [.env.node.example](.env.node.example)：远端工作节点（Node）极简模板

#### Discord Bot 权限清单

在 [Discord Developer Portal](https://discord.com/developers/applications) 创建 Bot 后：
- **Bot → Privileged Gateway Intents**：开启 **`MESSAGE CONTENT INTENT`**
- **服务器角色权限**：`View Channels`、`Manage Channels`（独立单聊频道）、`Manage Roles`、`Manage Webhooks`、`Manage Messages`、`Send Messages`、`Send Messages in Threads`、`Create Public Threads`、`Manage Threads`、`Embed Links`、`Attach Files`、`Read Message History`、`Add Reactions`

启动主控台并自检：

```bash
# 前台调试运行
carbon-don daemon

# 或通过系统自启服务管理（Linux systemd --user / macOS launchd）
carbon-don service install
carbon-don service status
carbon-don service restart
carbon-don service uninstall

# 另开终端检查状态
carbon-don doctor
```

### 2. 接入远端工作节点（多机集群，可选）

1. 在主控台 `~/.config/carbon-don/.env` 中开启集群监听（建议绑定在 Tailscale 内网 IP）：
   ```env
   NODE_NAME=hub
   CLUSTER_HOST=100.64.0.10
   CLUSTER_PORT=7391
   ```
2. 在第二台机器（如 macOS 笔记本 / Mac mini / 远端 Linux）上安装并初始化节点模式（可加 `--autostart` 一并配置开机自启）：
   ```bash
   npm install -g https://github.com/fingergohappy/carbon-don/releases/download/v0.1.1/carbon-don-0.1.1.tgz
   carbon-don setup --node --autostart
   ```
3. 编辑 `~/.config/carbon-don/.env`（无需 Discord Token，只需填节点名、主 Hub WS 地址与共享密钥）：
   ```env
   NODE_NAME=laptop
   HUB_URL=ws://100.64.0.10:7391/ws/node
   HUB_SECRET=<与主 Hub 相同的 HUB_SECRET>
   ```
4. 启动工作节点：
   ```bash
   # 若已通过 --autostart 配置开机自启，填完 .env 后直接加载/重启即可：
   carbon-don service install --node
   carbon-don service status --node

   # 或前台调试运行：
   carbon-don node
   ```
   （内置支持 macOS `launchd` LaunchAgent 与 Linux `systemd --user`，实现开机自启与断网重连。）

## Discord 常用指令

| 指令 | 说明 |
|---|---|
| `/agents` | 浏览集群所有运行中的 Agent，按机器 + session 筛选、预览上下文、一键拉入群聊/单聊或退下 |
| `/tmux list\|new-session\|new-window\|run\|kill` | 跨机远程操控任意节点的 tmux 会话、窗口、执行命令与实时看屏 |
| `/keys [target] [key]` | 打开遥控面板：热切模型与思考强度、发送快捷键（聊天直接发 `!esc`、`!alt-m` 同样生效） |
| `/mode [target] [level]` | 切换推送级别：`verbose`（实时进展单卡）、`reply`（仅推答复，点 👀 临时追看）、`quiet` |
| `/crew` | 查看当前在场小弟花名册与快捷退场按钮 |
| `/rename` / `/leave` / `/history` / `/all` / `/clear` / `/ping` | 改名、请出、拉取原生历史、群聊广播、清屏、集群健康检查 |

## 终端 CLI / Skill 口头指令

在已安装 Skill 的 `agy` / `Claude Code` 终端里直接对 Agent 说：
- 「**加入 don**」 / 「**单聊加入 don**」 → `carbon-don join [--solo] [--name <代号>]`
- 「**把这张图发到 don**」 → `carbon-don send /path/to/image.png [--text "说明"]`
- 「**don 改名叫阿强**」 → `carbon-don rename 阿强`
- 「**退出 don**」 → `carbon-don leave`

## 架构概览

```text
src/
  providers/    AgentProvider 适配器（claude / agy，可扩展）
  core/         核心编排（Hub / Router / Watcher / Reaper / EchoGuard，零平台 SDK 依赖）
  cluster/      Tailscale WebSocket 集群协议（Hub 服务端 + 轻量 Node 运行器）
  transports/   ChatTransport 适配器（Discord Bot + Webhook + Components V2）
  infra/        tmux / 进程树（Linux & macOS）/ 原子状态存储
```

详细架构设计见 [docs/design.md](docs/design.md)。

## License

[MIT](LICENSE)
