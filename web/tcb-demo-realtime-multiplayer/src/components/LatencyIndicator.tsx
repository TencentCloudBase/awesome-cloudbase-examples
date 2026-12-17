import { useRealtimeLatency } from '@/hooks/use-realtime-latency'
import { cn } from '@/lib/utils'

export const LatencyIndicator = () => {
  const { latency, status } = useRealtimeLatency()

  const latencyDisplay = latency > 0 ? `${latency.toFixed(0)}ms` : '...'

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold shadow-sm transition-colors select-none',
        status === 'connected' && 'border-transparent bg-primary text-primary-foreground',
        status === 'error' && 'border-transparent bg-destructive text-destructive-foreground',
        status === 'disconnected' && 'border-transparent bg-secondary text-secondary-foreground'
      )}
    >
      {status === 'connected' ? `Latency: ${latencyDisplay}` : status}
    </span>
  )
}
