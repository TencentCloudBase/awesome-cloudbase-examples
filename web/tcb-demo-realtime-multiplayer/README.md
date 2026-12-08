# CloudBase Multiplayer

[CloudBase PostgreSQL 实时推送（Realtime）](https://docs.cloudbase.net/database/postgresql/realtime) 的开源多人协作示例。同时打开多个浏览器标签页，即可实时看到其他访客的光标、在线头像、共享聊天室、飘屏表情与实时心跳延迟。

## 本示例展示了什么

- **Presence（在线状态）** – 右上角彩色头像栈实时展示当前在线访客。Realtime 自动追踪连接状态，并在有人加入、离开或意外掉线时通知频道内所有人。见 [Presence 文档](https://docs.cloudbase.net/api-reference/webv3/realtime/presence)。
- **Broadcast（瞬时广播）** – 全屏实时光标（50ms 节流）与飘屏表情互动通过低延迟 Broadcast 扇出到房间内所有人，不落业务库；左下角通过 `realtime.onHeartbeat()` 实时展示 WebSocket 心跳延迟（`Latency`）。见 [Broadcast 文档](https://docs.cloudbase.net/api-reference/webv3/realtime/broadcast)。
- **Broadcast from Database（数据库触发广播）** – 聊天消息写入 `public.multiplayer_messages` 表后，PostgreSQL 触发器调用 `realtime.send()` 写入 `realtime.messages`（并结合私有频道广播按消息 ID 去重）。见 [`sql/init-multiplayer.sql`](./sql/init-multiplayer.sql)。
- **Broadcast Replay（历史回放）** – 聊天频道开启了私有模式与历史回放（近 12 小时最多 10 条），新加入或刷新页面时自动回放最近消息，并以半透明气泡标识。
- **Authorization（私有频道鉴权）** – 聊天频道启用了 `private: true`，服务端默认拒绝未授权访问，必须通过 `realtime.messages` 表上的行级安全（RLS）策略放行才能订阅与收发消息。见 [Realtime 访问策略文档](https://docs.cloudbase.net/database/postgresql/realtime#authorization)。

> 快捷键：画布中按 `Enter` 快速聚焦聊天框，按 `ESC` 失焦；点击左上角 **双开体验** 可一键打开第二个窗口对比同步效果。

## 快速开始

1. 准备一个已开通 **PostgreSQL** 且已开启 **Realtime 实时推送** 的腾讯云开发环境（可在控制台 **PostgreSQL > 实时推送** 开启，或执行 `tcb db pg realtime enable -e <envId>`），并在 **SQL 编辑器** 执行 [`sql/init-multiplayer.sql`](./sql/init-multiplayer.sql) 初始化消息表、触发器与 `realtime.messages` RLS 策略。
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
> - 策略仅对 `multiplayer:chat-room` 频道放行，不影响同环境下其他私有频道业务；触发器内通过 `set_config('TimeZone', 'UTC', true)` 确保 `inserted_at` 与服务端 UTC Replay 窗口对齐。

## 技术栈与目录结构

- **技术栈**：React 19 · TypeScript · Vite 6 · Tailwind CSS · `@cloudbase/js-sdk`（`app.rdb()` + `app.realtime()`）
- **核心目录**：
  - `sql/init-multiplayer.sql` – 消息表、`realtime.send()` 触发器与 `realtime.messages` 私有频道 RLS 策略
  - `src/lib/cloudbase.ts` – CloudBase SDK 初始化
  - `src/hooks/` – `use-realtime-presence-room`、`use-realtime-cursors`、`use-realtime-chat`、`use-realtime-latency`
  - `src/components/` – 在线头像栈、实时光标、私有聊天室、飘屏表情、延迟指示器与主题切换

## 部署到云开发静态托管

```bash
npm run build
tcb hosting deploy dist -e <your-env-id>
```

## 了解更多

- [CloudBase PostgreSQL 实时推送（Realtime）产品文档](https://docs.cloudbase.net/database/postgresql/realtime) – 概念、控制台配置、权限与监控
- [Realtime 快速开始（Web SDK）](https://docs.cloudbase.net/api-reference/webv3/realtime/quick-start) – 初始化与连接管理
- [Broadcast 使用指南](https://docs.cloudbase.net/api-reference/webv3/realtime/broadcast) – 客户端广播、HTTP 广播与 Broadcast Replay
- [Presence 使用指南](https://docs.cloudbase.net/api-reference/webv3/realtime/presence) – 在线状态追踪与同步
- [私有频道访问策略（Authorization）](https://docs.cloudbase.net/database/postgresql/realtime#authorization) – 基于 `realtime.messages` RLS 的细粒度鉴权
- [开通 Realtime 服务（CLI）](https://docs.cloudbase.net/cli-v1/db/postgresql/realtime-enable) – `tcb db pg realtime enable` 命令参考

## 许可证

MIT
