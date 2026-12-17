import { useCallback, useEffect, useRef, useState } from 'react'
import { db, realtime } from '@/lib/cloudbase'
import { EMOJIS } from '@/lib/emojis'

interface UseRealtimeChatProps {
  roomName: string
  username: string
}

export interface ChatMessage {
  id: string
  content: string
  username: string
  createdAt: string
  replayed: boolean
}

export interface Reaction {
  id: string
  index: number
  createdAt: number
}

const EVENT_MESSAGE_TYPE = 'message'
const EVENT_EMOJI_TYPE = 'emoji'
const REACTION_TTL_MS = 2500
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000

function parseEmojiIndex(rawPayload: unknown): number | null {
  // 兼容二进制载荷（vsn 2.0.0）与 JSON 载荷（CloudBase 默认 vsn 1.0.0）
  if (rawPayload instanceof ArrayBuffer && rawPayload.byteLength >= 1) {
    return new Uint8Array(rawPayload)[0]
  }
  if (ArrayBuffer.isView(rawPayload) && rawPayload.byteLength >= 1) {
    return new Uint8Array(rawPayload.buffer, rawPayload.byteOffset, 1)[0]
  }
  if (typeof rawPayload === 'object' && rawPayload !== null && 'index' in rawPayload) {
    const idx = Number((rawPayload as { index: unknown }).index)
    return Number.isInteger(idx) ? idx : null
  }
  return null
}

export function useRealtimeChat({ roomName, username }: UseRealtimeChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [reactions, setReactions] = useState<Reaction[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [channelError, setChannelError] = useState<string | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)

  const channelRef = useRef<ReturnType<typeof realtime.channel> | null>(null)
  const sinceRef = useRef<number>(Date.now() - TWELVE_HOURS_MS)
  const reactionTimeouts = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const pushReaction = useCallback((reaction: Reaction) => {
    setReactions((current) => [...current, reaction])
    const timeout = setTimeout(() => {
      setReactions((current) => current.filter((r) => r.id !== reaction.id))
      reactionTimeouts.current.delete(reaction.id)
    }, REACTION_TTL_MS)
    reactionTimeouts.current.set(reaction.id, timeout)
  }, [])

  useEffect(() => {
    let active = true
    let newChannel: ReturnType<typeof realtime.channel> | null = null
    setChannelError(null)

    const timer = setTimeout(() => {
      if (!active) return
      newChannel = realtime.channel(roomName, {
        config: {
          private: true,
          broadcast: {
            replay: {
              since: sinceRef.current,
              limit: 10,
            },
          },
        },
      })
      channelRef.current = newChannel

      newChannel
        .on(
          'broadcast',
          { event: EVENT_MESSAGE_TYPE },
          (envelope: { payload?: Partial<ChatMessage>; meta?: { replayed?: boolean } }) => {
            const raw = envelope.payload
            if (!raw?.id || typeof raw.content !== 'string') return

            const chatMessage: ChatMessage = {
              id: raw.id,
              content: raw.content,
              username: raw.username || 'anonymous',
              createdAt: raw.createdAt || new Date().toISOString(),
              replayed: Boolean(envelope.meta?.replayed),
            }
            setMessages((current) => {
              if (current.some((m) => m.id === chatMessage.id)) return current
              return [...current, chatMessage]
            })
          }
        )
        .on('broadcast', { event: EVENT_EMOJI_TYPE }, (envelope: { payload?: unknown }) => {
          const index = parseEmojiIndex(envelope.payload)
          if (index === null || index < 0 || index >= EMOJIS.length) return
          pushReaction({ id: crypto.randomUUID(), index, createdAt: Date.now() })
        })
        .subscribe((status: string, err?: Error) => {
          if (!active) return
          if (status === 'SUBSCRIBED') {
            setIsConnected(true)
            setChannelError(null)
          } else {
            setIsConnected(false)
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              const rawMsg = err?.message || ''
              const hint =
                '请先在项目目录执行 tcb db pg migration up -e <envId> 应用 cloudbase/migrations/ 数据库迁移，以初始化消息表与 realtime.messages 私有频道 RLS 策略。'
              setChannelError(rawMsg ? `${rawMsg}（${hint}）` : hint)
            }
          }
        })
    }, 0)

    return () => {
      active = false
      clearTimeout(timer)
      channelRef.current = null
      setIsConnected(false)
      if (newChannel) {
        void realtime.removeChannel(newChannel)
      }
      reactionTimeouts.current.forEach((t) => clearTimeout(t))
      reactionTimeouts.current.clear()
    }
  }, [roomName, pushReaction])

  const sendMessage = useCallback(
    async (content: string) => {
      if (!channelRef.current || !isConnected) return
      setSendError(null)

      const message: ChatMessage = {
        id: crypto.randomUUID(),
        content: content.slice(0, 100),
        username,
        createdAt: new Date().toISOString(),
        replayed: false,
      }

      // 乐观更新本地消息气泡；实时广播与数据库触发回推均按 id 去重
      setMessages((current) => [...current, message])

      // 1) 通过私有频道实时广播给当前在线成员（低延迟）
      void channelRef.current.send({
        type: 'broadcast',
        event: EVENT_MESSAGE_TYPE,
        payload: message,
      })

      // 2) 持久化写入业务表，由 PG 触发器调用 realtime.send() 写入 realtime.messages 供 Broadcast Replay 回放
      const { error } = await db.from('multiplayer_messages').insert([
        {
          id: message.id,
          content: message.content,
          username,
          room: roomName,
        },
      ])

      if (error) {
        setSendError(
          `写入 multiplayer_messages 失败（${error.message}），请确认已执行 tcb db pg migration up -e <envId> 应用数据库迁移。`
        )
      }
    },
    [isConnected, roomName, username]
  )

  const sendEmoji = useCallback(
    (index: number) => {
      if (!channelRef.current || !isConnected) return
      if (index < 0 || index >= EMOJIS.length) return

      const payload =
        realtime.vsn === '2.0.0' ? new Uint8Array([index]).buffer : { index }

      void channelRef.current.send({
        type: 'broadcast',
        event: EVENT_EMOJI_TYPE,
        payload,
      })

      pushReaction({ id: crypto.randomUUID(), index, createdAt: Date.now() })
    },
    [isConnected, pushReaction]
  )

  return {
    messages,
    sendMessage,
    isConnected,
    channelError,
    sendError,
    reactions,
    sendEmoji,
  }
}
