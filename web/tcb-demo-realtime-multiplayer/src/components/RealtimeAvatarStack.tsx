import { useMemo } from 'react'
import { AvatarStack } from '@/components/AvatarStack'
import { useRealtimePresenceRoom } from '@/hooks/use-realtime-presence-room'

export const RealtimeAvatarStack = ({
  roomName,
  userId,
  color,
}: {
  roomName: string
  userId: string
  color: string
}) => {
  const { users: usersMap } = useRealtimePresenceRoom(roomName, userId, color)

  const avatars = useMemo(() => {
    return Object.values(usersMap).map((user) => ({
      id: user.id,
      name: user.name,
      color: user.color,
    }))
  }, [usersMap])

  return <AvatarStack avatars={avatars} />
}
