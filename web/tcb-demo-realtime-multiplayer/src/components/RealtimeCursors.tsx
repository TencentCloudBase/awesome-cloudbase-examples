import { Cursor } from '@/components/Cursor'
import { useRealtimeCursors } from '@/hooks/use-realtime-cursors'

const THROTTLE_MS = 50

export const RealtimeCursors = ({
  roomName,
  userId,
  color,
}: {
  roomName: string
  userId: string
  color: string
}) => {
  const { cursors } = useRealtimeCursors({
    roomName,
    userId,
    color,
    throttleMs: THROTTLE_MS,
  })

  return (
    <div>
      {Object.keys(cursors).map((id) => (
        <Cursor
          key={id}
          className="fixed z-50 transition-transform ease-in-out"
          style={{
            transitionDuration: '100ms',
            top: 0,
            left: 0,
            transform: `translate(${cursors[id].position.x}px, ${cursors[id].position.y}px)`,
          }}
          color={cursors[id].color}
        />
      ))}
    </div>
  )
}
