import cloudbase from '@cloudbase/js-sdk'

export const ENV_ID = (import.meta.env.VITE_ENV_ID || '').trim()
export const PUBLISHABLE_KEY = (import.meta.env.VITE_PUBLISHABLE_KEY || '').trim()

export const isConfigured =
  Boolean(ENV_ID) &&
  ENV_ID !== 'your-env-id' &&
  Boolean(PUBLISHABLE_KEY) &&
  PUBLISHABLE_KEY !== 'your-publishable-key'

export const app = cloudbase.init({
  env: ENV_ID || 'your-env-id',
  accessKey: PUBLISHABLE_KEY || undefined,
  timeout: 15000,
})

/** CloudBase PostgreSQL 客户端（PostgREST 风格） */
export const db = app.rdb()

/** CloudBase PostgreSQL Realtime 客户端（支持 Broadcast / Presence / Replay / Heartbeat） */
export const realtime = app.realtime()
