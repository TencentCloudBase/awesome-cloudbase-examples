import { useCallback, useEffect, useRef, useState } from 'react'
import { realtime } from '@/lib/cloudbase'

const EVENT_NAME = 'realtime-cursor-move'

export type CursorEventPayload = {
  position: {
    x: number
    y: number
  }
  user: {
    id: string
  }
  color: string
  timestamp: number
}

function useThrottleCallback<Params extends unknown[]>(
  callback: (...args: Params) => void,
  delay: number
) {
  const lastCall = useRef(0)
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timeout.current) {
        clearTimeout(timeout.current)
        timeout.current = null
      }
    }
  }, [])

  return useCallback(
    (...args: Params) => {
      const now = Date.now()
      const remainingTime = delay - (now - lastCall.current)

      if (remainingTime <= 0) {
        if (timeout.current) {
          clearTimeout(timeout.current)
          timeout.current = null
        }
        lastCall.current = now
        callback(...args)
      } else if (!timeout.current) {
        timeout.current = setTimeout(() => {
          lastCall.current = Date.now()
          timeout.current = null
          callback(...args)
        }, remainingTime)
      }
    },
    [callback, delay]
  )
}

export function useRealtimeCursors({
  roomName,
  userId,
  throttleMs,
  color,
}: {
  roomName: string
  userId: string
  throttleMs: number
  color: string
}) {
  const [cursors, setCursors] = useState<Record<string, CursorEventPayload>>({})
  const cursorPayload = useRef<CursorEventPayload | null>(null)
  const channelRef = useRef<ReturnType<typeof realtime.channel> | null>(null)

  const sendCursor = useCallback(
    (event: MouseEvent) => {
      const payload: CursorEventPayload = {
        position: {
          x: event.clientX,
          y: event.clientY,
        },
        user: {
          id: userId,
        },
        color,
        timestamp: Date.now(),
      }

      cursorPayload.current = payload

      void channelRef.current?.send({
        type: 'broadcast',
        event: EVENT_NAME,
        payload,
      })
    },
    [color, userId]
  )

  const handleMouseMove = useThrottleCallback(sendCursor, throttleMs)

  useEffect(() => {
    let active = true
    let channel: ReturnType<typeof realtime.channel> | null = null

    const timer = setTimeout(() => {
      if (!active) return
      channel = realtime.channel(roomName, {
        config: {
          broadcast: { ack: false, self: false },
          presence: { key: userId },
        },
      })
      channelRef.current = channel

      channel
        .on(
          'presence',
          { event: 'leave' },
          ({ key, leftPresences }: { key?: string; leftPresences?: Array<{ key?: string }> }) => {
            setCursors((prev) => {
              const next = { ...prev }
              if (key && next[key]) {
                delete next[key]
              }
              leftPresences?.forEach((item) => {
                if (item.key && next[item.key]) {
                  delete next[item.key]
                }
              })
              return next
            })
          }
        )
        .on('presence', { event: 'join' }, () => {
          if (!cursorPayload.current) return
          void channelRef.current?.send({
            type: 'broadcast',
            event: EVENT_NAME,
            payload: cursorPayload.current,
          })
        })
        .on('broadcast', { event: EVENT_NAME }, (data) => {
          const incoming = data.payload as CursorEventPayload | undefined
          if (!incoming?.user?.id || incoming.user.id === userId) return

          setCursors((prev) => ({
            ...prev,
            [incoming.user.id]: incoming,
          }))
        })
        .subscribe(async (status: string) => {
          if (!active || !channel) return
          if (status === 'SUBSCRIBED') {
            await channel.track({ key: userId, color })
            window.addEventListener('mousemove', handleMouseMove)
          } else {
            setCursors({})
            window.removeEventListener('mousemove', handleMouseMove)
          }
        })
    }, 0)

    return () => {
      active = false
      clearTimeout(timer)
      setCursors({})
      window.removeEventListener('mousemove', handleMouseMove)
      channelRef.current = null
      if (channel) {
        void realtime.removeChannel(channel)
      }
    }
  }, [roomName, userId, color, handleMouseMove])

  return { cursors }
}
