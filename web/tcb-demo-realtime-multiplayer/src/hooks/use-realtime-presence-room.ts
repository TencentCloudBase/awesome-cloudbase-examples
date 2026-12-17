import { useEffect, useState } from 'react'
import { realtime } from '@/lib/cloudbase'

export type RealtimeUser = {
  id: string
  name: string
  color: string
}

export function useRealtimePresenceRoom(
  roomName: string,
  userId: string,
  currentUserColor: string
) {
  const [users, setUsers] = useState<Record<string, RealtimeUser>>({})

  useEffect(() => {
    let active = true
    let room: ReturnType<typeof realtime.channel> | null = null

    const timer = setTimeout(() => {
      if (!active) return
      room = realtime.channel(roomName, {
        config: {
          presence: { key: userId },
        },
      })

      room
        .on('presence', { event: 'sync' }, () => {
          if (!room) return
          const newState = room.presenceState<{ name: string; color: string }>()
          const newUsers: Record<string, RealtimeUser> = {}

          for (const [key, values] of Object.entries(newState)) {
            if (!Array.isArray(values) || values.length === 0) continue
            const latest = values[values.length - 1]
            newUsers[key] = {
              id: key,
              name: latest.name || key.slice(0, 6),
              color: latest.color || '#3b82f6',
            }
          }
          setUsers(newUsers)
        })
        .subscribe(async (status: string) => {
          if (!active || !room) return
          if (status !== 'SUBSCRIBED') {
            if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              setUsers({})
            }
            return
          }

          await room.track({
            name: `Guest-${userId.slice(0, 4)}`,
            color: currentUserColor,
          })
        })
    }, 0)

    return () => {
      active = false
      clearTimeout(timer)
      if (room) {
        void realtime.removeChannel(room)
      }
    }
  }, [roomName, userId, currentUserColor])

  return { users }
}
