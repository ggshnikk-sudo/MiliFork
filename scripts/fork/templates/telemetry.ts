import { classifyError, type ErrorKind } from './errorKind'

// MiliFork sends no usage data. These exports keep the existing call sites building.

export type TelemetryEventType =
  | 'app_start'
  | 'app_exit'
  | 'game_launch'
  | 'game_exit'
  | 'game_crash'
  | 'build_create'
  | 'build_import'
  | 'build_delete'
  | 'content_install'
  | 'content_update'
  | 'modpack_install'
  | 'screen_view'
  | 'server_join'
  | 'skin_apply'
  | 'account_link'
  | 'hosting_open'
  | 'hosting_create'
  | 'pvp_client_open'
  | 'hosting_action'
  | 'rating_open'
  | 'store_open'
  | 'pack_buy_click'
  | 'pack_picker_open'
  | 'pack_bought'
  | 'pay_step_open'
  | 'pay_step_done'
  | 'pay_item_open'
  | 'pay_item_done'
  | 'pay_qr_open'
  | 'afford_notice_shown'
  | 'afford_notice_click'
  | 'ui_click'
  | 'impression'
  | 'catalog_search'
  | 'catalog_install'
  | 'mode_open'
  | 'purchase_start'
  | 'purchase_result'
  | 'feedback_send'
  | 'update_applied'
  | 'error'
  | 'perf'
  | 'lag_detected'
  | 'lag_fixed'
  | 'crash_guard'

export type LiveBeatPayload = {
  installId: string
  status: 'idle' | 'playing'
  os?: string
  appVersion?: string
  locale?: string
  timezone?: string
  build?: string
  mc?: string
  server?: string
}

export const TELEMETRY_PAUSE_CAP_MS = 30 * 60_000

export function telemetryEnabled(): boolean {
  return false
}

export async function forgetSentTelemetry(): Promise<void> {}

export function setTelemetryEnabled(_on: boolean): void {}

export function installId(): string {
  return ''
}

export function setInventory(_buildsCount: number, _modsCount: number): void {}

export function flushTelemetry(): Promise<void> {
  return Promise.resolve()
}

export async function liveBeatPayload(
  _status: 'idle' | 'playing',
  _meta?: { build?: string | null; mc?: string | null; server?: string | null },
  _force = false,
): Promise<LiveBeatPayload | null> {
  return null
}

export async function rememberLiveBeat(
  _status: 'idle' | 'playing',
  _meta?: { build?: string | null; mc?: string | null; server?: string | null },
): Promise<void> {}

export async function realtimeClientInfo(): Promise<{ installId: string | null; version: string; os: string }> {
  return { installId: null, version: '', os: '' }
}

export async function liveBeat(
  _status: 'idle' | 'playing',
  _meta?: { build?: string | null; mc?: string | null; server?: string | null },
  _force = false,
): Promise<void> {}

export function track(
  _type: TelemetryEventType,
  _data?: Record<string, string | number | boolean>,
  _extra?: { durationMs?: number; ok?: boolean },
): void {}

export async function reportDiskKind(): Promise<void> {}

export function trackAppExit(_opts?: { maybeCancelled?: boolean; flush?: boolean }): void {}

export function cancelAppExit(): void {}

export function trackTimed(
  _type: TelemetryEventType,
  _startedAt: number,
  _data?: Record<string, string | number | boolean>,
  _ok = true,
): void {}

export function trackFailure(
  where: string,
  err: unknown,
  _extra?: Record<string, string | number | boolean | null | undefined>,
): ErrorKind | null {
  return classifyError(`${where}: ${String(err)}`)
}

export function __resetTelemetryForTests(): void {}

export async function initTelemetry(_bootMs: number, _reopened = false): Promise<void> {}
