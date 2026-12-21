import { describe, expect, test } from 'bun:test'
import { autostartOn, setAutostart } from './autostart'

describe('MiliFork autostart stub', () => {
  test('never enables system startup', async () => {
    expect(await autostartOn()).toBe(false)
    expect(await setAutostart(true)).toBe(false)
  })
})
