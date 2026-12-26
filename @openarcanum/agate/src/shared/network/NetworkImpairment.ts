// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Deterministic in-process UDP network simulator / impairment layer for testing
 * real-world latency, jitter, late/out-of-order delivery, bursty packet loss
 * (2-state Gilbert-Elliott Markov chain), packet duplication, bandwidth caps,
 * and periodic connection blackouts across client, server, and bot runners.
 *
 * Zero-overhead fast path when disabled (direct synchronous delivery, no copies/timers).
 */

export type NetworkImpairmentPresetName = 'lan' | 'good-wifi' | 'bad-wifi' | 'mobile-4g' | 'transatlantic' | 'blackout'

export type NetworkImpairmentSide = 'client' | 'server' | 'both'

export interface NetworkImpairmentDirectionConfig {
  /** Base one-way delay in milliseconds (>= 0). */
  latencyMs: number
  /** Maximum +/- jitter in milliseconds (triangular distribution, >= 0). */
  jitterMs: number
  /** Target steady-state packet loss probability in [0, 1]. */
  lossRate: number
  /** Mean burst loss length in packets (>= 1). Values > 1 use a 2-state Gilbert-Elliott model. */
  burstLength?: number
  /** Probability [0, 1] of delivering a duplicate copy with extra delay. */
  duplicateRate?: number
  /** Probability [0, 1] of adding extra late-delivery delay (25..90 ms) to force reordering. */
  reorderRate?: number
  /** Optional periodic blackout interval in milliseconds (0 = disabled). */
  blackoutIntervalMs?: number
  /** Optional blackout stall duration in milliseconds (0 = disabled). */
  blackoutDurationMs?: number
  /** Optional bandwidth cap in bytes/sec (0 or undefined = unlimited). */
  bandwidthBytesPerSec?: number
}

export interface NetworkImpairmentConfig {
  enabled: boolean
  preset?: NetworkImpairmentPresetName
  seed?: number
  uplink: NetworkImpairmentDirectionConfig
  downlink: NetworkImpairmentDirectionConfig
}

export interface NetworkImpairmentStats {
  enabled: boolean
  preset: NetworkImpairmentPresetName | 'custom'
  sent: number
  sentDropped: number
  sentDelayed: number
  sentDuplicated: number
  sentReordered: number
  received: number
  receivedDropped: number
  receivedDelayed: number
  receivedDuplicated: number
  receivedReordered: number
  inFlight: number
  avgDelayMs: number
}

export const NETWORK_IMPAIRMENT_PRESET_NAMES: readonly NetworkImpairmentPresetName[] = [
  'lan',
  'good-wifi',
  'bad-wifi',
  'mobile-4g',
  'transatlantic',
  'blackout',
]

export const NETWORK_IMPAIRMENT_PRESETS: Record<NetworkImpairmentPresetName, NetworkImpairmentConfig> = {
  lan: {
    enabled: false,
    preset: 'lan',
    uplink: { latencyMs: 0, jitterMs: 0, lossRate: 0 },
    downlink: { latencyMs: 0, jitterMs: 0, lossRate: 0 },
  },
  'good-wifi': {
    enabled: true,
    preset: 'good-wifi',
    uplink: { latencyMs: 18, jitterMs: 6, lossRate: 0.005, burstLength: 1.2 },
    downlink: { latencyMs: 17, jitterMs: 6, lossRate: 0.005, burstLength: 1.2 },
  },
  'bad-wifi': {
    enabled: true,
    preset: 'bad-wifi',
    uplink: { latencyMs: 40, jitterMs: 20, lossRate: 0.03, burstLength: 3, reorderRate: 0.02, duplicateRate: 0.005 },
    downlink: { latencyMs: 40, jitterMs: 20, lossRate: 0.03, burstLength: 3, reorderRate: 0.02, duplicateRate: 0.005 },
  },
  'mobile-4g': {
    enabled: true,
    preset: 'mobile-4g',
    uplink: { latencyMs: 55, jitterMs: 30, lossRate: 0.02, burstLength: 2.5, reorderRate: 0.015, duplicateRate: 0.01 },
    downlink: {
      latencyMs: 55,
      jitterMs: 30,
      lossRate: 0.02,
      burstLength: 2.5,
      reorderRate: 0.015,
      duplicateRate: 0.01,
    },
  },
  transatlantic: {
    enabled: true,
    preset: 'transatlantic',
    uplink: { latencyMs: 80, jitterMs: 12, lossRate: 0.01, burstLength: 1.5, reorderRate: 0.005 },
    downlink: { latencyMs: 80, jitterMs: 12, lossRate: 0.01, burstLength: 1.5, reorderRate: 0.005 },
  },
  blackout: {
    enabled: true,
    preset: 'blackout',
    uplink: {
      latencyMs: 20,
      jitterMs: 8,
      lossRate: 0.005,
      blackoutIntervalMs: 10_000,
      blackoutDurationMs: 3_000,
    },
    downlink: {
      latencyMs: 20,
      jitterMs: 8,
      lossRate: 0.005,
      blackoutIntervalMs: 10_000,
      blackoutDurationMs: 3_000,
    },
  },
}

export function isNetworkImpairmentPreset(value: string): value is NetworkImpairmentPresetName {
  return Object.prototype.hasOwnProperty.call(NETWORK_IMPAIRMENT_PRESETS, value)
}

export function createNetworkImpairmentPreset(
  preset: NetworkImpairmentPresetName,
  seed?: number,
): NetworkImpairmentConfig {
  const base = NETWORK_IMPAIRMENT_PRESETS[preset]
  return {
    enabled: base.enabled,
    preset: base.preset,
    seed,
    uplink: { ...base.uplink },
    downlink: { ...base.downlink },
  }
}

export function resolveNetworkImpairmentConfig(
  input?: NetworkImpairmentConfig | NetworkImpairmentPresetName | null,
  seed?: number,
): NetworkImpairmentConfig | null {
  if (!input) return null
  if (typeof input === 'string') {
    if (!isNetworkImpairmentPreset(input)) {
      throw new Error(
        `Unknown network impairment preset '${input}' (expected one of: ${NETWORK_IMPAIRMENT_PRESET_NAMES.join(', ')})`,
      )
    }
    return createNetworkImpairmentPreset(input, seed)
  }
  return {
    enabled: input.enabled,
    preset: input.preset,
    seed: input.seed ?? seed,
    uplink: { ...input.uplink },
    downlink: { ...input.downlink },
  }
}

/**
 * Parse impairment configuration from environment variables:
 * - OPENARCANUM_NET_PROFILE: lan | good-wifi | bad-wifi | mobile-4g | transatlantic | blackout
 * - OPENARCANUM_NET_LATENCY_MS: one-way base delay override in ms
 * - OPENARCANUM_NET_JITTER_MS: +/- jitter override in ms
 * - OPENARCANUM_NET_LOSS_PCT: packet loss percentage override (0..100)
 * - OPENARCANUM_NET_BANDWIDTH_KBPS: optional bandwidth cap in KB/s (1000 bytes/s)
 * - OPENARCANUM_NET_SEED: deterministic PRNG seed
 * - OPENARCANUM_NET_SIDE: client | server | both (default: 'client' to avoid double-impairment on localhost)
 */
export function parseNetworkImpairmentFromEnv(
  env: Record<string, string | undefined>,
  side?: 'client' | 'server',
): NetworkImpairmentConfig | null {
  const profileRaw = env.OPENARCANUM_NET_PROFILE?.trim().toLowerCase()
  const hasExplicitNumeric =
    env.OPENARCANUM_NET_LATENCY_MS !== undefined ||
    env.OPENARCANUM_NET_JITTER_MS !== undefined ||
    env.OPENARCANUM_NET_LOSS_PCT !== undefined ||
    env.OPENARCANUM_NET_BANDWIDTH_KBPS !== undefined
  if (!profileRaw && !hasExplicitNumeric) return null

  if (side) {
    const rawSide = env.OPENARCANUM_NET_SIDE?.trim().toLowerCase()
    const targetSide: NetworkImpairmentSide =
      rawSide === 'server' || rawSide === 'both' || rawSide === 'client' ? rawSide : 'client'
    if (targetSide !== 'both' && targetSide !== side) return null
  }

  const seed = env.OPENARCANUM_NET_SEED !== undefined ? Number(env.OPENARCANUM_NET_SEED) : undefined
  let config: NetworkImpairmentConfig
  if (profileRaw && isNetworkImpairmentPreset(profileRaw)) {
    config = createNetworkImpairmentPreset(profileRaw, Number.isFinite(seed) ? seed : undefined)
  } else {
    config = createNetworkImpairmentPreset('lan', Number.isFinite(seed) ? seed : undefined)
    config.enabled = hasExplicitNumeric
    config.preset = undefined
  }

  if (env.OPENARCANUM_NET_LATENCY_MS !== undefined) {
    const v = Math.max(0, Number(env.OPENARCANUM_NET_LATENCY_MS) || 0)
    config.uplink.latencyMs = v
    config.downlink.latencyMs = v
    if (v > 0) config.enabled = true
  }
  if (env.OPENARCANUM_NET_JITTER_MS !== undefined) {
    const v = Math.max(0, Number(env.OPENARCANUM_NET_JITTER_MS) || 0)
    config.uplink.jitterMs = v
    config.downlink.jitterMs = v
    if (v > 0) config.enabled = true
  }
  if (env.OPENARCANUM_NET_LOSS_PCT !== undefined) {
    const v = Math.max(0, Math.min(1, (Number(env.OPENARCANUM_NET_LOSS_PCT) || 0) / 100))
    config.uplink.lossRate = v
    config.downlink.lossRate = v
    if (v > 0) config.enabled = true
  }
  if (env.OPENARCANUM_NET_BANDWIDTH_KBPS !== undefined) {
    const kbps = Math.max(0, Number(env.OPENARCANUM_NET_BANDWIDTH_KBPS) || 0)
    const bps = Math.round(kbps * 1000)
    config.uplink.bandwidthBytesPerSec = bps > 0 ? bps : undefined
    config.downlink.bandwidthBytesPerSec = bps > 0 ? bps : undefined
    if (bps > 0) config.enabled = true
  }
  return config
}

/** Mulberry32 deterministic PRNG returning floats in [0, 1). */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function unrefTimer(timer: unknown): void {
  if (timer && typeof (timer as { unref?: () => void }).unref === 'function') {
    ;(timer as { unref: () => void }).unref()
  }
}

interface DirectionState {
  inBurstBad: boolean
  nextAvailableAtMs: number
}

export class NetworkImpairment {
  #config: NetworkImpairmentConfig
  #rng: () => number
  #startTimeMs: number
  readonly #nowFn: () => number
  readonly #timers = new Set<ReturnType<typeof setTimeout>>()
  readonly #upState: DirectionState = { inBurstBad: false, nextAvailableAtMs: 0 }
  readonly #downState: DirectionState = { inBurstBad: false, nextAvailableAtMs: 0 }

  #sent = 0
  #sentDropped = 0
  #sentDelayed = 0
  #sentDuplicated = 0
  #sentReordered = 0
  #received = 0
  #receivedDropped = 0
  #receivedDelayed = 0
  #receivedDuplicated = 0
  #receivedReordered = 0
  #totalDelayMs = 0
  #delaySamples = 0

  constructor(config?: NetworkImpairmentConfig | null, nowFn: () => number = () => Date.now()) {
    this.#nowFn = nowFn
    this.#startTimeMs = nowFn()
    this.#config = config
      ? {
          enabled: config.enabled,
          preset: config.preset,
          seed: config.seed,
          uplink: { ...config.uplink },
          downlink: { ...config.downlink },
        }
      : createNetworkImpairmentPreset('lan')
    this.#rng = createSeededRng(this.#config.seed ?? 0x9e3779b9)
  }

  get enabled(): boolean {
    return this.#config.enabled
  }

  get preset(): NetworkImpairmentPresetName | 'custom' {
    return this.#config.preset ?? 'custom'
  }

  getConfig(): NetworkImpairmentConfig {
    return {
      enabled: this.#config.enabled,
      preset: this.#config.preset,
      seed: this.#config.seed,
      uplink: { ...this.#config.uplink },
      downlink: { ...this.#config.downlink },
    }
  }

  setConfig(config: NetworkImpairmentConfig): void {
    this.#config = {
      enabled: config.enabled,
      preset: config.preset,
      seed: config.seed,
      uplink: { ...config.uplink },
      downlink: { ...config.downlink },
    }
    this.#upState.inBurstBad = false
    this.#upState.nextAvailableAtMs = 0
    this.#downState.inBurstBad = false
    this.#downState.nextAvailableAtMs = 0
    this.#startTimeMs = this.#nowFn()
    if (config.seed !== undefined) {
      this.#rng = createSeededRng(config.seed)
    }
  }

  setPreset(preset: NetworkImpairmentPresetName, seed?: number): void {
    this.setConfig(createNetworkImpairmentPreset(preset, seed))
  }

  resetStats(): void {
    this.#sent = 0
    this.#sentDropped = 0
    this.#sentDelayed = 0
    this.#sentDuplicated = 0
    this.#sentReordered = 0
    this.#received = 0
    this.#receivedDropped = 0
    this.#receivedDelayed = 0
    this.#receivedDuplicated = 0
    this.#receivedReordered = 0
    this.#totalDelayMs = 0
    this.#delaySamples = 0
  }

  getStats(): NetworkImpairmentStats {
    return {
      enabled: this.#config.enabled,
      preset: this.#config.preset ?? 'custom',
      sent: this.#sent,
      sentDropped: this.#sentDropped,
      sentDelayed: this.#sentDelayed,
      sentDuplicated: this.#sentDuplicated,
      sentReordered: this.#sentReordered,
      received: this.#received,
      receivedDropped: this.#receivedDropped,
      receivedDelayed: this.#receivedDelayed,
      receivedDuplicated: this.#receivedDuplicated,
      receivedReordered: this.#receivedReordered,
      inFlight: this.#timers.size,
      avgDelayMs: this.#delaySamples > 0 ? Math.round((this.#totalDelayMs / this.#delaySamples) * 100) / 100 : 0,
    }
  }

  /**
   * Process an outbound packet. Direct pass-through when disabled.
   * When enabled, copies `payload` before scheduling so pooled buffers stay safe.
   */
  send(payload: Uint8Array, deliver: (bytes: Uint8Array) => void): void {
    if (!this.#config.enabled) {
      deliver(payload)
      return
    }
    this.#sent++
    this.#process('uplink', payload, deliver)
  }

  /**
   * Process an inbound packet. Direct pass-through when disabled.
   */
  receive(payload: Uint8Array, deliver: (bytes: Uint8Array) => void): void {
    if (!this.#config.enabled) {
      deliver(payload)
      return
    }
    this.#received++
    this.#process('downlink', payload, deliver)
  }

  /** Cancel all in-flight delayed/duplicated packets (call on socket disconnect/close). */
  clear(): void {
    for (const timer of this.#timers) {
      clearTimeout(timer)
    }
    this.#timers.clear()
  }

  #process(direction: 'uplink' | 'downlink', payload: Uint8Array, deliver: (bytes: Uint8Array) => void): void {
    const dirCfg = direction === 'uplink' ? this.#config.uplink : this.#config.downlink
    const state = direction === 'uplink' ? this.#upState : this.#downState

    if (this.#shouldDrop(dirCfg, state)) {
      if (direction === 'uplink') this.#sentDropped++
      else this.#receivedDropped++
      return
    }

    let delayMs = this.#sampleDelayMs(dirCfg)

    const bwBps = dirCfg.bandwidthBytesPerSec ?? 0
    if (bwBps > 0 && payload.byteLength > 0) {
      const now = this.#nowFn()
      const startAt = Math.max(now, state.nextAvailableAtMs)
      const serializationMs = (payload.byteLength / bwBps) * 1000
      state.nextAvailableAtMs = startAt + serializationMs
      delayMs += Math.max(0, state.nextAvailableAtMs - now)
    }

    let reordered = false
    const reorderRate = dirCfg.reorderRate ?? 0
    if (reorderRate > 0 && this.#rng() < reorderRate) {
      delayMs += 25 + this.#rng() * 65
      reordered = true
      if (direction === 'uplink') this.#sentReordered++
      else this.#receivedReordered++
    }

    const duplicateRate = dirCfg.duplicateRate ?? 0
    const duplicated = duplicateRate > 0 && this.#rng() < duplicateRate
    if (duplicated) {
      if (direction === 'uplink') this.#sentDuplicated++
      else this.#receivedDuplicated++
    }

    if (delayMs <= 0 && !reordered && !duplicated) {
      deliver(payload)
      return
    }

    if (delayMs > 0) {
      if (direction === 'uplink') this.#sentDelayed++
      else this.#receivedDelayed++
      this.#totalDelayMs += delayMs
      this.#delaySamples++
    }

    const copy = payload.slice()
    this.#schedule(delayMs, () => deliver(copy))
    if (duplicated) {
      const dupDelay = delayMs + 5 + this.#rng() * 20
      const dupCopy = payload.slice()
      this.#schedule(dupDelay, () => deliver(dupCopy))
    }
  }

  #shouldDrop(cfg: NetworkImpairmentDirectionConfig, state: DirectionState): boolean {
    const interval = cfg.blackoutIntervalMs ?? 0
    const duration = cfg.blackoutDurationMs ?? 0
    if (interval > 0 && duration > 0) {
      const elapsed = Math.max(0, this.#nowFn() - this.#startTimeMs)
      const phase = elapsed % interval
      if (phase >= interval - duration) {
        return true
      }
    }

    const lossRate = Math.max(0, Math.min(1, cfg.lossRate))
    if (lossRate <= 0) return false
    if (lossRate >= 1) return true

    const burstLen = cfg.burstLength ?? 1
    if (burstLen <= 1) {
      return this.#rng() < lossRate
    }

    // 2-state Gilbert-Elliott Markov chain with steady-state P(bad) = lossRate
    // and mean burst length E[L_bad] = 1 / r = burstLen => r = 1 / burstLen,
    // p = (lossRate * r) / (1 - lossRate).
    const r = Math.min(1, 1 / burstLen)
    const p = Math.min(1, (lossRate * r) / Math.max(1e-6, 1 - lossRate))
    if (state.inBurstBad) {
      if (this.#rng() < r) state.inBurstBad = false
      return true
    }
    if (this.#rng() < p) {
      state.inBurstBad = true
      return true
    }
    return false
  }

  #sampleDelayMs(cfg: NetworkImpairmentDirectionConfig): number {
    const base = Math.max(0, cfg.latencyMs)
    const jitter = Math.max(0, cfg.jitterMs)
    if (jitter <= 0) return base
    // Triangular distribution in [-jitter, +jitter] centered at 0.
    const delta = (this.#rng() + this.#rng() - 1) * jitter
    return Math.max(0, Math.round(base + delta))
  }

  #schedule(delayMs: number, fn: () => void): void {
    const timer = setTimeout(
      () => {
        this.#timers.delete(timer)
        fn()
      },
      Math.max(0, Math.round(delayMs)),
    )
    unrefTimer(timer)
    this.#timers.add(timer)
  }
}
