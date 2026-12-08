import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Send } from 'lucide-react'
import { ChatMessageItem } from '@/components/ChatMessageItem'
import { EmojiPicker } from '@/components/EmojiPicker'
import { FloatingReactions } from '@/components/FloatingReactions'
import { useChatScroll } from '@/hooks/use-chat-scroll'
import { type ChatMessage, useRealtimeChat } from '@/hooks/use-realtime-chat'
import { containsProfanity } from '@/lib/profanity-filter'
import { cn } from '@/lib/utils'

interface RealtimeChatProps {
  roomName: string
  username: string
  messages?: ChatMessage[]
}

export const RealtimeChat = ({
  roomName,
  username,
  messages: initialMessages = [],
}: RealtimeChatProps) => {
  const { containerRef, scrollToBottom } = useChatScroll()
  const {
    messages: realtimeMessages,
    sendMessage,
    isConnected,
    channelError,
    sendError,
    reactions,
    sendEmoji,
  } = useRealtimeChat({
    roomName,
    username,
  })

  const [newMessage, setNewMessage] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const allMessages = useMemo(() => {
    const merged = [...initialMessages, ...realtimeMessages]
    const seen = new Set<string>()
    const unique: ChatMessage[] = []
    for (const msg of merged) {
      if (seen.has(msg.id)) continue
      seen.add(msg.id)
      unique.push(msg)
    }
    return unique.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }, [initialMessages, realtimeMessages])

  useEffect(() => {
    scrollToBottom()
  }, [allMessages, scrollToBottom])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && document.activeElement !== inputRef.current) {
        e.preventDefault()
        inputRef.current?.focus()
      } else if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        inputRef.current?.blur()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleSendMessage = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (!newMessage.trim() || !isConnected) return

      if (containsProfanity(newMessage)) {
        setNewMessage('')
        return
      }

      void sendMessage(newMessage.trim())
      setNewMessage('')
    },
    [newMessage, isConnected, sendMessage]
  )

  const errorBanner = channelError || sendError

  return (
    <div className="flex max-h-[55vh] w-[360px] max-w-[calc(100vw-2rem)] flex-col bg-background/85 text-foreground antialiased backdrop-blur-sm">
      {/* Messages + Floating Reactions */}
      <div
        ref={containerRef}
        className="relative flex-1 overflow-y-auto px-4 pt-4 pb-2 min-h-[140px]"
      >
        <div className="space-y-1">
          {allMessages.slice(-10).map((message) => (
            <div key={message.id} className="animate-msg-in">
              <ChatMessageItem
                message={message}
                isOwnMessage={message.username === username}
              />
            </div>
          ))}
        </div>
        <FloatingReactions reactions={reactions} />
      </div>

      {errorBanner && (
        <div className="mx-4 mb-2 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="leading-relaxed">{errorBanner}</span>
        </div>
      )}

      <EmojiPicker onPick={sendEmoji} disabled={!isConnected} />

      <form
        onSubmit={handleSendMessage}
        className="flex w-full items-center gap-2 border-t border-border p-4"
      >
        {isConnected && (
          <button
            type="submit"
            disabled={!isConnected}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
        <input
          ref={inputRef}
          type="text"
          value={newMessage}
          maxLength={100}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder={isConnected ? 'Type a message...' : 'Connecting to chat room...'}
          disabled={!isConnected}
          className={cn(
            'h-9 w-full rounded-full border border-input bg-background px-3.5 text-sm text-foreground shadow-sm transition-all',
            'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
            'disabled:cursor-not-allowed disabled:opacity-50'
          )}
        />
      </form>
    </div>
  )
}
