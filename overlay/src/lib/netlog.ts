export type NetLogStatus = 'ok' | 'error'

export interface NetLogEntry {
  id: number
  at: number
  method: string
  url: string
  host: string
  purpose: string
  status: NetLogStatus
  code?: number
  bytes?: number
  ms: number
  note?: string
}

const MAX_ENTRIES = 200
let seq = 0
let entries: NetLogEntry[] = []
const listeners = new Set<() => void>()

const SENSITIVE = new Set([
  'authorization',
  'x-millida-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-curseforge-key',
])

export function redactHeaders(headers?: HeadersInit): Record<string, string> | undefined {
  if (!headers) return undefined
  const out: Record<string, string> = {}
  const h = new Headers(headers)
  h.forEach((value, key) => {
    out[key] = SENSITIVE.has(key.toLowerCase()) ? '[redacted]' : value
  })
  return Object.keys(out).length ? out : undefined
}

function emit() {
  for (const fn of listeners) fn()
}

export function pushNetLog(entry: Omit<NetLogEntry, 'id' | 'at' | 'host'> & { at?: number; host?: string }): void {
  const url = entry.url
  let host = entry.host || ''
  try { host = host || new URL(url).host } catch { host = host || url }
  const row: NetLogEntry = {
    id: ++seq,
    at: entry.at ?? Date.now(),
    host,
    ...entry,
  }
  entries = [row, ...entries].slice(0, MAX_ENTRIES)
  emit()
}

export function getNetLog(): NetLogEntry[] {
  return entries
}

export function clearNetLog(): void {
  entries = []
  emit()
}

export function subscribeNetLog(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function formatNetLogLine(e: NetLogEntry): string {
  const time = new Date(e.at).toISOString()
  const code = e.code ? ` ${e.code}` : ''
  const bytes = typeof e.bytes === 'number' ? ` ${e.bytes}B` : ''
  const note = e.note ? ` (${e.note})` : ''
  return `[${time}] ${e.status.toUpperCase()}${code} ${e.method} ${e.url} - ${e.purpose}${bytes} ${e.ms}ms${note}`
}
