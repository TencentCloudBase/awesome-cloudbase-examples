import { cn } from '@/lib/utils'
import type { ChatMessage } from '@/hooks/use-realtime-chat'

interface ChatMessageItemProps {
  message: ChatMessage
  isOwnMessage: boolean
}

export const ChatMessageItem = ({ message, isOwnMessage }: ChatMessageItemProps) => {
  return (
    <div className={cn('mt-2 flex', isOwnMessage ? 'justify-end' : 'justify-start')}>
      <div className={cn('flex w-fit max-w-[75%] flex-col gap-1', isOwnMessage && 'items-end')}>
        <div
          title={message.replayed ? '来自 Broadcast Replay 历史回放' : undefined}
          className={cn(
            'w-fit break-words rounded-xl px-3 py-2 text-sm',
            isOwnMessage
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-foreground',
            message.replayed && 'opacity-50'
          )}
        >
          {(message.content ?? '').slice(0, 100)}
        </div>
      </div>
    </div>
  )
}
