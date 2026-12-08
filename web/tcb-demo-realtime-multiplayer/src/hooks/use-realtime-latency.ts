import { useEffect, useRef, useState } from 'react'
import { realtime } from '@/lib/cloudbase'

export type LatencyStatus = 'connected' | 'disconnected' | 'error'

export function useRealtimeLatency() {
  const [latency, setLatency] = useState<number>(0)
  const [status, setStatus] = useState<LatencyStatus>('connected')
  const probeSentRef = useRef(false)
  const heartbeatInFlightRef = useRef(false)

  useEffect(() => {
    probeSentRef.current = false
    heartbeatInFlightRef.current = false

    realtime.onHeartbeat((heartbeatStatus: string, heartbeatLatency?: number) => {
      if (heartbeatStatus === 'sent') {
        heartbeatInFlightRef.current = true
      } else if (heartbeatStatus === 'ok' && heartbeatLatency !== undefined) {
        heartbeatInFlightRef.current = false
        probeSentRef.current = true
        setLatency(heartbeatLatency)
        setStatus('connected')
      } else if (heartbeatStatus === 'error' || heartbeatStatus === 'timeout') {
        heartbeatInFlightRef.current = false
        setStatus('error')
      } else if (heartbeatStatus === 'disconnected') {
        heartbeatInFlightRef.current = false
        setStatus('disconnected')
        setLatency(0)
      }
    })

    // 建连并完成初始 join 后仅主动触发一次心跳测速，快速展示实时 RTT
    let probeTimeout: ReturnType<typeof setTimeout> | null = null
    const waitConnectedTimer = setInterval(() => {
      if (probeSentRef.current) {
        clearInterval(waitConnectedTimer)
        return
      }
      if (realtime.isConnected() && !heartbeatInFlightRef.current) {
        probeSentRef.current = true
        clearInterval(waitConnectedTimer)
        probeTimeout = setTimeout(() => {
          if (realtime.isConnected() && !heartbeatInFlightRef.current) {
            void realtime.sendHeartbeat().catch(() => {})
          }
        }, 1200)
      }
    }, 500)

    return () => {
      clearInterval(waitConnectedTimer)
      if (probeTimeout) clearTimeout(probeTimeout)
      realtime.onHeartbeat(() => {})
    }
  }, [])

  return { latency, status }
}
