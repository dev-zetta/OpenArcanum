// SPDX-License-Identifier: GPL-3.0-or-later
import type { CombatModeKind } from '../../shared/AuthorityProtocol'

const DEFAULT_HEARTBEAT_INTERVAL_MS = 10_000
const HEARTBEAT_TIMEOUT_MS = 5_000
export const OPENARCANUM_MASTER_GAME_ID = 'openarcanum' as const

export interface OpenArcanumHeartbeatMetadata {
  readonly mapId: string
  readonly moduleName: string
  readonly manifestHash?: string | null
  readonly allowObservers: boolean
  readonly pvpEnabled: boolean
  readonly friendlyFire: boolean
  readonly combatMode: CombatModeKind
}

export interface OpenArcanumHeartbeatPayload {
  readonly id: string
  readonly arenaId: string
  readonly arenaName: string
  readonly name: string
  readonly region: string
  readonly endpoint: string
  readonly transport: 'socketio'
  readonly gameVersion: string
  readonly protocolVersion: number
  readonly players: number
  readonly bots: number
  readonly capacity: number
  readonly state: 'waiting' | 'countdown' | 'running' | 'finished'
  readonly privateSession: boolean
  readonly ticketsRequired: boolean
  readonly tags: readonly string[]
  readonly metadata: OpenArcanumHeartbeatMetadata
}

export interface MasterDirectoryPublisherOptions {
  readonly masterUrl: string
  readonly serverToken: string
  readonly gameId?: string
  readonly heartbeat: () => OpenArcanumHeartbeatPayload
  readonly intervalMs?: number
  readonly fetchImplementation?: typeof fetch
  readonly onWarn?: (message: string) => void
}

function isLoopbackHost(hostname: string): boolean {
  const normalized = hostname.replace(/^\[|\]$/g, '').toLowerCase()
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1'
}

export function normalizeMasterServerUrl(endpoint: string): URL {
  const base = new URL(endpoint)
  if (base.username || base.password) {
    throw new Error('Master server URL cannot contain embedded credentials')
  }
  if (base.protocol !== 'https:' && !(base.protocol === 'http:' && isLoopbackHost(base.hostname))) {
    throw new Error('Remote master server URL must use HTTPS (HTTP is allowed only for loopback)')
  }
  if (!base.pathname.endsWith('/')) base.pathname += '/'
  return base
}

/**
 * Retry-safe TTL heartbeat publisher and clean deregistration lifecycle for
 * advertising an OpenArcanum authority server to a Unified Game Master Server
 * (`/v1/games/openarcanum/servers/heartbeat`).
 */
export class MasterDirectoryPublisher {
  readonly #baseUrl: URL
  readonly #gameId: string
  readonly #heartbeatUrl: URL
  readonly #serverToken: string
  readonly #heartbeat: () => OpenArcanumHeartbeatPayload
  readonly #intervalMs: number
  readonly #fetchImpl: typeof fetch
  readonly #onWarn: (message: string) => void
  #timer: ReturnType<typeof setTimeout> | null = null
  #inFlight: Promise<void> | null = null
  #lastPublishedServerId: string | null = null
  #active = false

  constructor(options: MasterDirectoryPublisherOptions) {
    this.#baseUrl = normalizeMasterServerUrl(options.masterUrl)
    const gameId = (options.gameId ?? OPENARCANUM_MASTER_GAME_ID).trim()
    if (!gameId) throw new RangeError('Master directory gameId must be non-empty')
    this.#gameId = gameId
    this.#heartbeatUrl = new URL(`v1/games/${encodeURIComponent(gameId)}/servers/heartbeat`, this.#baseUrl)
    const token = options.serverToken.trim()
    if (token.length < 8 || token.length > 512) {
      throw new RangeError('Master server token must be between 8 and 512 characters')
    }
    this.#serverToken = token
    this.#heartbeat = options.heartbeat
    const intervalMs = options.intervalMs ?? DEFAULT_HEARTBEAT_INTERVAL_MS
    if (!Number.isInteger(intervalMs) || intervalMs < 1_000 || intervalMs > 60_000) {
      throw new RangeError('Master directory heartbeat interval must be between 1000 and 60000 ms')
    }
    this.#intervalMs = intervalMs
    this.#fetchImpl = options.fetchImplementation ?? ((input, init) => globalThis.fetch(input, init))
    this.#onWarn = options.onWarn ?? (message => console.warn(message))
  }

  start(): void {
    if (this.#active) return
    this.#active = true
    void this.publishNow().finally(() => this.#schedule())
  }

  async stop(): Promise<void> {
    this.#active = false
    if (this.#timer) {
      clearTimeout(this.#timer)
      this.#timer = null
    }
    await this.#inFlight
    this.#inFlight = null
    const serverId = this.#lastPublishedServerId
    this.#lastPublishedServerId = null
    if (!serverId) return
    try {
      const deregisterUrl = new URL(
        `v1/games/${encodeURIComponent(this.#gameId)}/servers/${encodeURIComponent(serverId)}`,
        this.#baseUrl,
      )
      const response = await this.#fetchImpl(deregisterUrl, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${this.#serverToken}` },
        signal: AbortSignal.timeout(HEARTBEAT_TIMEOUT_MS),
      })
      await response.body?.cancel().catch(() => undefined)
      if (!response.ok && response.status !== 404) {
        this.#onWarn(`Master server deregister failed (HTTP ${response.status})`)
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      this.#onWarn(`Master server deregister failed: ${detail}`)
    }
  }

  async publishNow(): Promise<void> {
    if (!this.#active) return
    if (this.#inFlight) return this.#inFlight
    const op = this.#send()
    this.#inFlight = op
    try {
      await op
    } finally {
      if (this.#inFlight === op) this.#inFlight = null
    }
  }

  #schedule(): void {
    if (!this.#active || this.#timer) return
    this.#timer = setTimeout(() => {
      this.#timer = null
      void this.publishNow().finally(() => this.#schedule())
    }, this.#intervalMs)
    this.#timer.unref()
  }

  async #send(): Promise<void> {
    try {
      const payload = this.#heartbeat()
      const response = await this.#fetchImpl(this.#heartbeatUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.#serverToken}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(HEARTBEAT_TIMEOUT_MS),
      })
      await response.body?.cancel().catch(() => undefined)
      if (!response.ok) {
        this.#onWarn(`Master server heartbeat rejected (HTTP ${response.status})`)
        return
      }
      this.#lastPublishedServerId = payload.id
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      this.#onWarn(`Master server heartbeat failed: ${detail}`)
    }
  }
}
