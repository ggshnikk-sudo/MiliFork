import { describe, expect, test } from 'bun:test'
import { liveBeatPayload, telemetryEnabled, track } from './telemetry'

describe('MiliFork telemetry stub', () => {
  test('usage reporting stays off', async () => {
    expect(telemetryEnabled()).toBe(false)
    expect(track('app_start')).toBeUndefined()
    expect(await liveBeatPayload('idle')).toBeNull()
  })
})
