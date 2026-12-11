import * as React from 'react'
import { cn } from '@/lib/utils'

export interface AvatarStackProps extends React.HTMLAttributes<HTMLDivElement> {
  avatars: Array<{ id: string; name: string; color: string }>
}

export const AvatarStack = ({ className, avatars, ...props }: AvatarStackProps) => {
  return (
    <div
      className={cn('flex items-center -space-x-2', className)}
      title={`当前在线 ${avatars.length} 人`}
      {...props}
    >
      {avatars.map(({ id, name, color }) => (
        <div
          key={id}
          title={name}
          className="relative flex h-8 w-8 items-center justify-center rounded-full border-2 border-background shadow-md transition-transform hover:z-10 hover:scale-110"
          style={{ background: color }}
        >
          <span
            style={{ background: color }}
            className="pointer-events-none absolute inset-0 rounded-full animate-ping-once"
          />
        </div>
      ))}
    </div>
  )
}
