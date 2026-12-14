import { useState } from 'react'
import { ExternalLink, Github } from 'lucide-react'
import { nanoid } from 'nanoid'
import { LatencyIndicator } from '@/components/LatencyIndicator'
import { RealtimeAvatarStack } from '@/components/RealtimeAvatarStack'
import { RealtimeChat } from '@/components/RealtimeChat'
import { RealtimeCursors } from '@/components/RealtimeCursors'
import { ThemeSwitcher } from '@/components/ThemeSwitcher'
import { isConfigured } from '@/lib/cloudbase'

const PRESENCE_ROOM = 'multiplayer:presence-room'
const CURSOR_ROOM = 'multiplayer:cursor-room'
const CHAT_ROOM = 'multiplayer:chat-room'

const generateRandomColor = () => `hsl(${Math.floor(Math.random() * 360)}, 95%, 65%)`

function IconMenuRealtime({ width = 23, height = 23, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      width={width}
      height={height}
      viewBox="0 0 16 16"
      fill="none"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.85669 1.07837C6.13284 1.07837 6.35669 1.30223 6.35669 1.57837V4.07172C6.35669 4.34786 6.13284 4.57172 5.85669 4.57172C5.58055 4.57172 5.35669 4.34786 5.35669 4.07172V1.57837C5.35669 1.30223 5.58055 1.07837 5.85669 1.07837ZM1.51143 1.51679C1.70961 1.32449 2.02615 1.32925 2.21845 1.52743L4.3494 3.72353C4.5417 3.9217 4.53694 4.23825 4.33876 4.43055C4.14058 4.62285 3.82403 4.61809 3.63173 4.41991L1.50078 2.22381C1.30848 2.02564 1.31325 1.70909 1.51143 1.51679ZM5.10709 6.49114C4.74216 5.65659 5.59204 4.80844 6.42584 5.17508L14.3557 8.66199C15.2287 9.04582 15.1201 10.3175 14.1948 10.5478L11.1563 11.3041L10.4159 14.1716C10.1783 15.0916 8.91212 15.1928 8.53142 14.3222L5.10709 6.49114ZM13.9532 9.5774L6.02332 6.09049L9.44766 13.9216L10.2625 10.7658C10.3083 10.5882 10.4478 10.4499 10.6258 10.4056L13.9532 9.5774ZM1.04663 5.79688C1.04663 5.52073 1.27049 5.29688 1.54663 5.29688H3.99057C4.26671 5.29688 4.49057 5.52073 4.49057 5.79688C4.49057 6.07302 4.26671 6.29688 3.99057 6.29688H1.54663C1.27049 6.29688 1.04663 6.07302 1.04663 5.79688Z"
        fill="currentColor"
      />
    </svg>
  )
}

function SetupGuide() {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <IconMenuRealtime width={24} height={24} />
          <h1 className="text-lg font-semibold">CloudBase Multiplayer 配置指引</h1>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          检测到当前尚未配置 CloudBase 环境环境变量。请完成以下 2 步后刷新页面：
        </p>
        <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed">
          <li>
            复制 <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">.env.example</code>{' '}
            为 <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">.env.local</code>
            ，填入您的 PostgreSQL 模式环境 ID 与 Publishable Key：
            <pre className="mt-2 overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
{`VITE_ENV_ID=your-env-id
VITE_PUBLISHABLE_KEY=your-publishable-key`}
            </pre>
          </li>
          <li>
            通过 CloudBase CLI 应用数据库迁移（自动初始化消息表、
            <code className="font-mono text-xs">realtime.send()</code> 触发器与{' '}
            <code className="font-mono text-xs">realtime.messages</code> 私有频道 RLS 策略）：
            <pre className="mt-2 overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
{`tcb db pg migration up -e <envId> --dry-run
tcb db pg migration up -e <envId>`}
            </pre>
          </li>
        </ol>
      </div>
    </div>
  )
}

export default function App() {
  const [color] = useState(() => generateRandomColor())
  const [userId] = useState(() => nanoid())

  if (!isConfigured) {
    return <SetupGuide />
  }

  return (
    <div className="relative flex h-screen max-h-screen w-screen max-w-screen flex-col justify-between overflow-hidden p-4">
      {/* 16px Subtle Grid Canvas */}
      <div
        className="pointer-events-none absolute left-0 top-0 h-full w-full opacity-[0.04] dark:opacity-[0.06]"
        style={{
          backgroundSize: '16px 16px',
          backgroundImage:
            'linear-gradient(to right, gray 1px, transparent 1px), linear-gradient(to bottom, gray 1px, transparent 1px)',
        }}
      />

      <div className="relative z-10 flex h-full flex-col justify-between">
        {/* Top Bar: Realtime Icon + Dual-Window Button (left) & Online Avatar Stack (right) */}
        <div className="flex flex-row-reverse items-center justify-between">
          <RealtimeAvatarStack roomName={PRESENCE_ROOM} userId={userId} color={color} />
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2" title="CloudBase PostgreSQL Realtime Multiplayer">
              <IconMenuRealtime width={23} height={23} />
              <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
                CloudBase Realtime
              </span>
            </div>
            <button
              type="button"
              onClick={() => window.open(window.location.href, '_blank', 'noopener')}
              title="打开第二个窗口，体验实时多光标、在线头像、聊天与表情互动"
              className="inline-flex items-center gap-1 rounded-md border border-border bg-background/80 px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <span>双开体验</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Bottom Bar: Latency + Theme + GitHub (left) & Private Chat + Replay + Emoji Reactions (right) */}
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center space-x-3">
            <LatencyIndicator />
            <ThemeSwitcher />
            <a
              href="https://github.com/TencentCloudBase/awesome-cloudbase-examples/tree/main/web/tcb-demo-realtime-multiplayer"
              target="_blank"
              rel="noreferrer"
              title="View on GitHub (awesome-cloudbase-examples)"
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Github size={18} />
            </a>
          </div>
          <div className="flex justify-end">
            <RealtimeChat roomName={CHAT_ROOM} username={userId} />
          </div>
        </div>
      </div>

      {/* Centered Subtle Keyboard Shortcut Hints */}
      <div className="pointer-events-none absolute left-0 top-0 flex h-full w-full items-center justify-center space-x-2">
        <div className="flex items-center justify-center space-x-2 rounded-md border border-foreground/80 px-3 py-2 opacity-20">
          <p className="cursor-default text-sm">Chat</p>
          <code className="flex h-6 items-center justify-center rounded-sm bg-foreground/15 px-1.5 text-xs">
            ↩
          </code>
        </div>
        <div className="flex items-center justify-center space-x-2 rounded-md border border-foreground/80 px-3 py-2 opacity-20">
          <p className="cursor-default text-sm">Escape</p>
          <code className="flex h-6 items-center justify-center rounded-sm bg-foreground/15 px-1.5 text-xs">
            ESC
          </code>
        </div>
      </div>

      {/* Full-Screen Live Cursors */}
      <RealtimeCursors roomName={CURSOR_ROOM} userId={userId} color={color} />
    </div>
  )
}
