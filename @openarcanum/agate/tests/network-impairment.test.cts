// SPDX-License-Identifier: GPL-3.0-or-later
const assert = require('node:assert/strict')
const test = require('node:test')
const {
  NetworkImpairment,
  createNetworkImpairmentPreset,
  isNetworkImpairmentPreset,
  parseNetworkImpairmentFromEnv,
  resolveNetworkImpairmentConfig,
  NETWORK_IMPAIRMENT_PRESET_NAMES,
} = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')

test('NetworkImpairment LAN preset passes packets synchronously with zero overhead', () => {
  const imp = new NetworkImpairment(createNetworkImpairmentPreset('lan'))
  assert.equal(imp.enabled, false)
  const payload = new Uint8Array([1, 2, 3, 4])
  let received: Uint8Array | null = null
  imp.send(payload, bytes => {
    received = bytes
  })
  assert.equal(received, payload)
  assert.equal(imp.getStats().inFlight, 0)
})

test('NetworkImpairment deterministic seed reproduces identical drop/delay/dup/reorder stats', () => {
  const runOnce = () => {
    const imp = new NetworkImpairment(createNetworkImpairmentPreset('bad-wifi', 1337))
    const buf = new Uint8Array([9, 8, 7])
    for (let i = 0; i < 400; i++) {
      imp.send(buf, () => {})
    }
    const stats = imp.getStats()
    imp.clear()
    return stats
  }
  const a = runOnce()
  const b = runOnce()
  assert.deepEqual(a, b)
  assert.equal(a.sent, 400)
  assert.ok(a.sentDropped > 0 && a.sentDropped < 60, `expected realistic bad-wifi drops, got ${a.sentDropped}`)
  assert.ok(a.sentDelayed > 300)
  assert.ok(a.sentReordered > 0)
  assert.ok(a.avgDelayMs >= 30 && a.avgDelayMs <= 55, `unexpected avgDelayMs=${a.avgDelayMs}`)
})

test('NetworkImpairment clones payload so caller buffer reuse never corrupts in-flight packets', async () => {
  const imp = new NetworkImpairment({
    enabled: true,
    seed: 7,
    uplink: { latencyMs: 15, jitterMs: 0, lossRate: 0 },
    downlink: { latencyMs: 0, jitterMs: 0, lossRate: 0 },
  })
  const shared = new Uint8Array([42, 43])
  const delivered = await new Promise<Uint8Array>(resolve => {
    imp.send(shared, bytes => resolve(bytes))
    shared[0] = 99
    shared[1] = 100
  })
  assert.deepEqual(Array.from(delivered), [42, 43])
  imp.clear()
})

test('NetworkImpairment blackout window drops all packets during stall and recovers after', () => {
  let now = 0
  const imp = new NetworkImpairment(createNetworkImpairmentPreset('blackout', 99), () => now)
  const buf = new Uint8Array([1])

  now = 1000
  for (let i = 0; i < 20; i++) imp.send(buf, () => {})
  const beforeBlackoutDrops = imp.getStats().sentDropped
  assert.ok(beforeBlackoutDrops < 5)

  now = 8000
  for (let i = 0; i < 20; i++) imp.send(buf, () => {})
  assert.equal(imp.getStats().sentDropped - beforeBlackoutDrops, 20)

  now = 10500
  const dropsBeforeRecovery = imp.getStats().sentDropped
  for (let i = 0; i < 20; i++) imp.send(buf, () => {})
  assert.ok(imp.getStats().sentDropped - dropsBeforeRecovery < 5)
  imp.clear()
})

test('NetworkImpairment bandwidth cap paces bursty packets', () => {
  const now = 1000
  const imp = new NetworkImpairment(
    {
      enabled: true,
      seed: 1,
      uplink: { latencyMs: 0, jitterMs: 0, lossRate: 0, bandwidthBytesPerSec: 10_000 },
      downlink: { latencyMs: 0, jitterMs: 0, lossRate: 0 },
    },
    () => now,
  )
  // 5 x 1000-byte packets at 10,000 B/s => delays of 100ms, 200ms, 300ms, 400ms, 500ms (avg 300ms)
  const chunk = new Uint8Array(1000)
  for (let i = 0; i < 5; i++) imp.send(chunk, () => {})
  const stats = imp.getStats()
  assert.equal(stats.sentDelayed, 5)
  assert.equal(stats.avgDelayMs, 300)
  imp.clear()
})

test('NetworkImpairment clear() cancels all pending timers cleanly', async () => {
  const imp = new NetworkImpairment({
    enabled: true,
    seed: 1,
    uplink: { latencyMs: 40, jitterMs: 0, lossRate: 0 },
    downlink: { latencyMs: 0, jitterMs: 0, lossRate: 0 },
  })
  let fired = 0
  imp.send(new Uint8Array([1]), () => {
    fired++
  })
  assert.equal(imp.getStats().inFlight, 1)
  imp.clear()
  assert.equal(imp.getStats().inFlight, 0)
  await new Promise(r => setTimeout(r, 60))
  assert.equal(fired, 0)
})

test('parseNetworkImpairmentFromEnv parses presets, overrides, and side scoping', () => {
  assert.equal(parseNetworkImpairmentFromEnv({}), null)
  for (const name of NETWORK_IMPAIRMENT_PRESET_NAMES) {
    assert.equal(isNetworkImpairmentPreset(name), true)
    assert.ok(resolveNetworkImpairmentConfig(name))
  }
  const env = {
    OPENARCANUM_NET_PROFILE: 'transatlantic',
    OPENARCANUM_NET_LOSS_PCT: '4',
    OPENARCANUM_NET_BANDWIDTH_KBPS: '120',
    OPENARCANUM_NET_SEED: '123',
  }
  const clientCfg = parseNetworkImpairmentFromEnv(env, 'client')
  assert.ok(clientCfg)
  assert.equal(clientCfg.enabled, true)
  assert.equal(clientCfg.preset, 'transatlantic')
  assert.equal(clientCfg.seed, 123)
  assert.equal(clientCfg.uplink.latencyMs, 80)
  assert.equal(clientCfg.uplink.lossRate, 0.04)
  assert.equal(clientCfg.uplink.bandwidthBytesPerSec, 120_000)

  // Default side is 'client', so server does not double-impair on localhost
  assert.equal(parseNetworkImpairmentFromEnv(env, 'server'), null)

  // Explicit 'both' enables both sides
  const serverCfg = parseNetworkImpairmentFromEnv({ ...env, OPENARCANUM_NET_SIDE: 'both' }, 'server')
  assert.ok(serverCfg)
  assert.equal(serverCfg.enabled, true)
})
