# CloudBase Multiplayer

[CloudBase PostgreSQL 实时推送（Realtime）](https://docs.cloudbase.net/database/postgresql/realtime) 的开源多人协作示例。同时打开多个浏览器标签页，即可实时看到其他访客的光标、在线头像、共享聊天室、飘屏表情与实时心跳延迟。

## 本示例展示了什么

- **Presence（在线状态）** – 右上角彩色头像栈实时展示当前在线访客。Realtime 自动追踪连接状态，并在有人加入、离开或意外掉线时通知频道内所有人。见 [Presence 文档](https://docs.cloudbase.net/api-reference/webv3/realtime/presence)。
- **Broadcast（瞬时广播）** – 全屏实时光标（50ms 节流）与飘屏表情互动通过低延迟 Broadcast 扇出到房间内所有人，不落业务库；左下角通过 `realtime.onHeartbeat()` 实时展示 WebSocket 心跳延迟（`Latency`）。见 [Broadcast 文档](https://docs.cloudbase.net/api-reference/webv3/realtime/broadcast)。
- **Broadcast from Database（数据库触发广播）** – 聊天消息写入 `public.multiplayer_messages` 表后，PostgreSQL 触发器调用 `realtime.send()` 写入 `realtime.messages`（并结合私有频道广播按消息 ID 去重）。见 [`cloudbase/migrations/20261208050000_init_multiplayer_realtime.sql`](./cloudbase/migrations/20261208050000_init_multiplayer_realtime.sql)。
- **Broadcast Replay（历史回放）** – 聊天频道开启了私有模式与历史回放（近 12 小时最多 10 条），新加入或刷新页面时自动回放最近消息，并以半透明气泡标识。
- **Authorization（私有频道鉴权）** – 聊天频道启用了 `private: true`，服务端默认拒绝未授权访问，必须通过 `realtime.messages` 表上的行级安全（RLS）策略放行才能订阅与收发消息。见 [Realtime 访问策略文档](https://docs.cloudbase.net/database/postgresql/realtime#authorization)。

> 快捷键：画布中按 `Enter` 快速聚焦聊天框，按 `ESC` 失焦；点击左上角 **双开体验** 可一键打开第二个窗口对比同步效果。

## 效果预览与功能对照

以下截图均连接真实 CloudBase PostgreSQL + Realtime 环境多端实测截取，逐一对应不同实时推送能力：

### 1. 双窗同屏实时同步总览（Presence + Broadcast + 私有聊天 + 心跳测速）

![双窗同屏实时同步对比](./docs/screenshots/05-dual-window-sync.png)

- **对应功能点**：
  - **Presence（在线状态同步）**：左右两窗右上角同步展示 4 位在线访客的彩色头像栈，任一窗口加入、关闭或断网均由服务端自动广播更新（见 [`src/hooks/use-realtime-presence-room.ts`](./src/hooks/use-realtime-presence-room.ts)）。
  - **Broadcast（多端瞬时广播）**：左侧浅色窗口发消息、移动鼠标，右侧深色窗口毫秒级同步呈现对应光标与聊天气泡。
  - **Heartbeat 实时延迟监测**：左下角通过 `realtime.onHeartbeat()` 监听 WebSocket 心跳 RTT，双端实测分别为 `32ms` 与 `35ms`（见 [`src/hooks/use-realtime-latency.ts`](./src/hooks/use-realtime-latency.ts)）。

### 2. 全景首屏：在线头像栈、50ms 节流多光标与私有聊天室

![全景首屏多人协作效果](./docs/screenshots/01-overview-multiplayer.png)

- **对应功能点**：
  - **Presence（`multiplayer:presence-room`）**：3 位访客同时在线，右上角实时渲染对应颜色的在线头像。
  - **Broadcast 实时光标（`multiplayer:cursor-room`）**：以 50ms 节流广播鼠标坐标（`ack: false, self: false`），并在新成员加入时自动补发自身光标位置、成员离开时即时清理残留光标（见 [`src/hooks/use-realtime-cursors.ts`](./src/hooks/use-realtime-cursors.ts)）。
  - **Authorization（私有频道鉴权）**：聊天频道 `multiplayer:chat-room` 启用 `private: true`，必须通过 [`cloudbase/migrations/20261208050000_init_multiplayer_realtime.sql`](./cloudbase/migrations/20261208050000_init_multiplayer_realtime.sql) 中 `realtime.messages` 的 RLS 策略校验后方可订阅与收发消息。

### 3. Broadcast 瞬时广播：低延迟飘屏表情互动

![飘屏表情瞬时广播](./docs/screenshots/02-emoji-reactions.png)

- **对应功能点**：
  - **Broadcast（纯内存低延迟扇出）**：点击聊天框下方 8 种表情按钮后，通过私有频道直接广播 `emoji` 事件（兼容二进制 `ArrayBuffer` 与 JSON 载荷），触发房间内所有在线端同步飘屏动画，不落业务表、无数据库写入开销（见 [`src/hooks/use-realtime-chat.ts`](./src/hooks/use-realtime-chat.ts) 与 [`src/components/FloatingReactions.tsx`](./src/components/FloatingReactions.tsx)）。

### 4. Broadcast from Database + Broadcast Replay：新成员自动回放历史消息

![数据库触发广播与历史消息回放](./docs/screenshots/03-broadcast-replay.png)

- **对应功能点**：
  - **Broadcast from Database（数据库触发广播）**：发送聊天消息时先写入 `public.multiplayer_messages` 表，由 PostgreSQL `AFTER INSERT` 触发器调用 `realtime.send()` 写入 `realtime.messages` 并推送至私有频道，前端按消息 `id` 自动去重（见 [`cloudbase/migrations/20261208050000_init_multiplayer_realtime.sql`](./cloudbase/migrations/20261208050000_init_multiplayer_realtime.sql)）。
  - **Broadcast Replay（历史广播回放）**：`multiplayer:chat-room` 订阅时配置了近 12 小时最多 10 条的 `replay` 窗口；第 4 位新访客进入房间后无需额外调用查库接口，即可自动收到历史消息（**图中上方半透明气泡**，`meta.replayed === true`），与刚发出的实时消息（**下方实心黑色气泡**）清晰区分。

### 5. 深色模式与多端交互细节

![深色模式多人在线协作](./docs/screenshots/04-dark-mode-multiplayer.png)

- **对应功能点**：
  - 展示深色主题（支持 `Light / Dark / System` 三态切换，见 [`src/components/ThemeSwitcher.tsx`](./src/components/ThemeSwitcher.tsx)）下 4 人在线头像、3 路远端彩色光标、历史回放气泡与实时消息气泡以及 `Latency: 35ms` 心跳指示器的完整视觉效果。

## 快速开始

1. 准备一个已开通 **PostgreSQL** 的腾讯云开发环境，安装并登录 [CloudBase CLI](https://docs.cloudbase.net/cli-v1/intro)（`npm i -g @cloudbase/cli && tcb login`），在项目目录下通过 CLI 直接开启 Realtime 并应用版本化数据库迁移（无需手动在控制台粘贴 SQL）：

   ```bash
   # ① 若尚未开启 Realtime，先一键开通
   tcb db pg realtime enable -e <envId>

   # ② 预览待执行的数据库迁移计划（初始化消息表、realtime.send() 触发器与 realtime.messages 私有频道 RLS）
   tcb db pg migration up -e <envId> --dry-run

   # ③ 应用迁移并核对远端迁移记录
   tcb db pg migration up -e <envId>
   tcb db pg migration list -e <envId>
   ```

   > 若需在已存在同名业务表的环境中做排查，可先用 `tcb db execute -e <envId> --sql "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'multiplayer_messages'"` 核对表结构。

2. 复制 `.env.example` 为 `.env.local`，填入环境 ID 与客户端 Publishable Key（在控制台 **环境管理 > API Key 配置** 获取）：

   ```bash
   cp .env.example .env.local
   ```

3. 安装依赖并启动开发服务（默认 `http://127.0.0.1:5175`）：

   ```bash
   npm install
   npm run dev
   ```

> **CloudBase 适配说明**
> - `realtime.messages` 已由系统自动创建并开启 RLS，无需执行 `ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY`。
> - 迁移脚本采用无 `DROP` 的幂等创建写法，仅对 `multiplayer:chat-room` 频道放行，不影响同环境下其他私有频道业务；触发器内通过 `set_config('TimeZone', 'UTC', true)` 确保 `inserted_at` 与服务端 UTC Replay 窗口对齐。

## 技术栈与目录结构

- **技术栈**：React 19 · TypeScript · Vite 6 · Tailwind CSS · `@cloudbase/js-sdk`（`app.rdb()` + `app.realtime()`）
- **核心目录**：
  - `cloudbaserc.json` – 声明式部署配置（声明 `database.migrations` 与 `hosting`）
  - `cloudbase/migrations/20261208050000_init_multiplayer_realtime.sql` – 版本化数据库迁移（消息表、`realtime.send()` 触发器与 `realtime.messages` 私有频道 RLS 策略）
  - `src/lib/cloudbase.ts` – CloudBase SDK 初始化
  - `src/hooks/` – `use-realtime-presence-room`、`use-realtime-cursors`、`use-realtime-chat`、`use-realtime-latency`
  - `src/components/` – 在线头像栈、实时光标、私有聊天室、飘屏表情、延迟指示器与主题切换

## 声明式部署到云开发

项目根目录已内置 [`cloudbaserc.json`](./cloudbaserc.json)，可通过 `tcb deploy` 按依赖顺序自动编排 **数据库迁移（`database`）→ 静态托管（`hosting`）**：

```bash
# 1. 本地构建前端产物
npm run build

# 2. 预览完整变更计划（含数据库迁移与静态托管）
tcb deploy -e <your-env-id> --dry-run

# 3. 执行声明式部署
tcb deploy -e <your-env-id>
```

> 如仅需单独上传静态托管，也可执行 `tcb hosting deploy dist -e <your-env-id>`。

## 了解更多

- [CloudBase PostgreSQL 实时推送（Realtime）产品文档](https://docs.cloudbase.net/database/postgresql/realtime) – 概念、控制台配置、权限与监控
- [Realtime 快速开始（Web SDK）](https://docs.cloudbase.net/api-reference/webv3/realtime/quick-start) – 初始化与连接管理
- [Broadcast 使用指南](https://docs.cloudbase.net/api-reference/webv3/realtime/broadcast) – 客户端广播、HTTP 广播与 Broadcast Replay
- [Presence 使用指南](https://docs.cloudbase.net/api-reference/webv3/realtime/presence) – 在线状态追踪与同步
- [私有频道访问策略（Authorization）](https://docs.cloudbase.net/database/postgresql/realtime#authorization) – 基于 `realtime.messages` RLS 的细粒度鉴权
- [PostgreSQL 版本化迁移（CLI）](https://docs.cloudbase.net/cli-v1/db/postgresql/migration-up) – `tcb db pg migration up` 命令参考
- [执行 SQL（CLI）](https://docs.cloudbase.net/cli-v1/db/postgresql/execute) – `tcb db execute` 命令参考
- [声明式部署（CLI）](https://docs.cloudbase.net/cli-v1/declarative-deploy/deploy) – `cloudbaserc.json` 与 `tcb deploy` 命令参考
- [开通 Realtime 服务（CLI）](https://docs.cloudbase.net/cli-v1/db/postgresql/realtime-enable) – `tcb db pg realtime enable` 命令参考

## 许可证

MIT
