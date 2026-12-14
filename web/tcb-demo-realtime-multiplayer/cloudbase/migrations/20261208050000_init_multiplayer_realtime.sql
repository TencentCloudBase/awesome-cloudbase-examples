-- ============================================================================
-- CloudBase Multiplayer（基于 CloudBase PostgreSQL & Realtime）
-- 版本化迁移文件：由 `tcb db pg migration up -e <envId>` 或 `tcb deploy` 自动执行
-- 功能：
--   1. Broadcast from Database：写入业务表后由触发器调用 realtime.send() 推送至私有频道
--   2. Broadcast Replay：私有频道订阅时自动回放最近 12 小时内最多 10 条历史广播
--   3. Private Channel Authorization：通过 realtime.messages RLS 控制私有频道收发权限
-- 说明：
--   采用无 DROP 的幂等创建写法，避免触发破坏性迁移拦截，同时避免影响同环境其他私有频道业务。
-- ============================================================================

-- 1. 聊天消息表（前端写入此表，由数据库触发器推送到 Realtime 私有频道）
CREATE TABLE IF NOT EXISTS public.multiplayer_messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  content    TEXT NOT NULL CHECK (char_length(content) <= 500),
  username   TEXT NOT NULL,
  room       TEXT NOT NULL
);

-- 2. 数据库触发器函数：插入消息后通过 realtime.send() 推送 Broadcast（供实时接收与 Replay 回放）
CREATE OR REPLACE FUNCTION public.send_multiplayer_message_to_realtime()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, realtime
AS $$
BEGIN
  -- CloudBase PG 默认时区为 Asia/Shanghai，而 Realtime Broadcast Replay 按 UTC 窗口检索 inserted_at；
  -- 在当前事务内临时切为 UTC，确保 realtime.messages.inserted_at 与 Replay 查询窗口一致。
  PERFORM set_config('TimeZone', 'UTC', true);

  PERFORM realtime.send(
    jsonb_build_object(
      'id', NEW.id,
      'content', NEW.content,
      'username', NEW.username,
      'createdAt', to_char(NEW.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ),
    'message',
    NEW.room,
    true
  );
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'send_multiplayer_message_to_realtime'
      AND tgrelid = 'public.multiplayer_messages'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER send_multiplayer_message_to_realtime
      AFTER INSERT ON public.multiplayer_messages
      FOR EACH ROW
      EXECUTE FUNCTION public.send_multiplayer_message_to_realtime();
  END IF;
END $$;

-- 3. 授予前端角色表权限
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT INSERT, SELECT ON public.multiplayer_messages TO anon, authenticated;

-- 4. 业务表 RLS 策略
ALTER TABLE public.multiplayer_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'multiplayer_messages'
      AND policyname = 'multiplayer_messages_insert'
  ) THEN
    CREATE POLICY "multiplayer_messages_insert"
      ON public.multiplayer_messages
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (room = 'multiplayer:chat-room');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'multiplayer_messages'
      AND policyname = 'multiplayer_messages_select'
  ) THEN
    CREATE POLICY "multiplayer_messages_select"
      ON public.multiplayer_messages
      FOR SELECT
      TO anon, authenticated
      USING (room = 'multiplayer:chat-room');
  END IF;
END $$;

-- 5. realtime.messages 私有频道 RLS 策略（仅放行 multiplayer:chat-room 的聊天与表情反应）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'realtime'
      AND tablename = 'messages'
      AND policyname = 'multiplayer_chat_realtime_select'
  ) THEN
    CREATE POLICY "multiplayer_chat_realtime_select"
      ON realtime.messages
      FOR SELECT
      TO anon, authenticated
      USING (
        realtime.messages.extension = 'broadcast'
        AND (
          realtime.topic() = 'multiplayer:chat-room'
          OR replace(realtime.topic(), 'realtime:', '') = 'multiplayer:chat-room'
          OR realtime.messages.topic = 'multiplayer:chat-room'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'realtime'
      AND tablename = 'messages'
      AND policyname = 'multiplayer_chat_realtime_insert'
  ) THEN
    CREATE POLICY "multiplayer_chat_realtime_insert"
      ON realtime.messages
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (
        realtime.messages.extension = 'broadcast'
        AND (
          realtime.messages.topic = 'multiplayer:chat-room'
          OR realtime.topic() = 'multiplayer:chat-room'
          OR replace(realtime.topic(), 'realtime:', '') = 'multiplayer:chat-room'
        )
      );
  END IF;
END $$;
