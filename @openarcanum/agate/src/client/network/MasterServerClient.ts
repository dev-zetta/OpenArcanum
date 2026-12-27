// SPDX-License-Identifier: GPL-3.0-or-later
import { AUTHORITY_PROTOCOL_VERSION, type CombatModeKind } from '../../shared/AuthorityProtocol'
import {
  normalizeMultiplayerModSummaries,
  type MultiplayerModSummary,
} from '../../shared/modules/MultiplayerModHandshake'

export const OPENARCANUM_GAME_ID = 'openarcanum' as const

export interface MasterAccountSummary {
  readonly id: string
  readonly username: string
  readonly displayName: string
  readonly roles: readonly string[]
  readonly revision: number
}

export interface MasterAuthSession {
  readonly accessToken: string
  readonly refreshToken: string
  readonly tokenType: 'Bearer'
  readonly expiresInSeconds: number
  readonly account: MasterAccountSummary
}

export interface MasterJoinTicket {
  readonly ticket: string
  readonly gameId: string
  readonly serverId: string | null
  readonly expiresAt: number
}

export interface OpenArcanumDirectoryServer {
  readonly id: string
  readonly arenaId: string
  readonly arenaName: string
  readonly name: string
  readonly region: string
  readonly endpoint: string
  readonly transport: string
  readonly gameVersion: string
  readonly protocolVersion: number
  readonly compatible: boolean
  readonly players: number
  readonly bots: number
  readonly capacity: number
  readonly state: string
  readonly privateSession: boolean
  readonly ticketsRequired: boolean
  readonly tags: readonly string[]
  readonly mapId: string
  readonly moduleName: string
  readonly manifestHash: string | null
  readonly activeMods: readonly MultiplayerModSummary[]
  readonly isMapOnlyModStack: boolean
  readonly allowObservers: boolean
  readonly pvpEnabled: boolean
  readonly friendlyFire: boolean
  readonly combatMode: CombatModeKind
  readonly updatedAt: number
}

export interface OpenArcanumDirectorySnapshot {
  readonly gameId: string
  readonly servers: readonly OpenArcanumDirectoryServer[]
}

export interface MasterDirectoryFilter {
  readonly arenaId?: string
  readonly region?: string
  readonly tag?: string
  readonly hasSlots?: boolean
  readonly protocolVersion?: number
}

export interface MasterServerClientOptions {
  readonly accessToken?: () => string | null
  readonly fetchImplementation?: typeof fetch
}

export class MasterServerClientError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.name = 'MasterServerClientError'
    this.status = status
    this.code = code
  }
}

function isLoopbackHost(hostname: string): boolean {
  const normalized = hostname.replace(/^\[|\]$/g, '').toLowerCase()
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1'
}

export function normalizeMasterClientBaseUrl(endpoint: string): URL {
  const url = new URL(endpoint.trim())
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Master server URL must use HTTP or HTTPS')
  }
  if (url.username || url.password) {
    throw new Error('Master server URL cannot contain embedded credentials')
  }
  if (url.protocol === 'http:' && !isLoopbackHost(url.hostname)) {
    throw new Error('Remote master server URL must use HTTPS (HTTP is allowed only for loopback)')
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  return url
}

function normalizeServerEntry(raw: Record<string, unknown>): OpenArcanumDirectoryServer {
  const metadata =
    raw.metadata && typeof raw.metadata === 'object' && !Array.isArray(raw.metadata)
      ? (raw.metadata as Record<string, unknown>)
      : {}
  const protocolVersion = typeof raw.protocolVersion === 'number' ? raw.protocolVersion : 0
  const combatMode =
    metadata.combatMode === 'turn-based' || metadata.combatMode === 'fast-turn-based' ? metadata.combatMode : 'realtime'
  return {
    id: String(raw.id ?? ''),
    arenaId: String(raw.arenaId ?? 'arcanum-coop'),
    arenaName: String(raw.arenaName ?? 'Arcanum Co-op'),
    name: String(raw.name ?? 'OpenArcanum Server'),
    region: String(raw.region ?? 'global'),
    endpoint: String(raw.endpoint ?? ''),
    transport: String(raw.transport ?? 'socketio'),
    gameVersion: String(raw.gameVersion ?? '1.0.0'),
    protocolVersion,
    compatible: protocolVersion === AUTHORITY_PROTOCOL_VERSION,
    players: typeof raw.players === 'number' ? raw.players : 0,
    bots: typeof raw.bots === 'number' ? raw.bots : 0,
    capacity: typeof raw.capacity === 'number' ? raw.capacity : 1,
    state: String(raw.state ?? 'waiting'),
    privateSession: raw.privateSession === true,
    ticketsRequired: raw.ticketsRequired === true,
    tags: Array.isArray(raw.tags) ? raw.tags.map(t => String(t)) : [],
    mapId: typeof metadata.mapId === 'string' && metadata.mapId ? metadata.mapId : 'Unknown',
    moduleName: typeof metadata.moduleName === 'string' && metadata.moduleName ? metadata.moduleName : 'Arcanum',
    manifestHash: typeof metadata.manifestHash === 'string' ? metadata.manifestHash : null,
    activeMods: normalizeMultiplayerModSummaries(metadata.activeMods),
    isMapOnlyModStack: metadata.isMapOnlyModStack === true,
    allowObservers: metadata.allowObservers !== false,
    pvpEnabled: metadata.pvpEnabled === true,
    friendlyFire: metadata.friendlyFire === true,
    combatMode,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
  }
}

/**
 * Browser-safe typed client for the Unified Multi-Game Master Server
 * (`/v1/games/openarcanum/*` and `/v1/auth/*`). Zero Node.js imports so it runs
 * safely inside the sandboxed Electron renderer.
 */
export class MasterServerClient {
  readonly #baseUrl: URL
  readonly #fetchImpl: typeof fetch
  readonly #getAccessToken: () => string | null

  constructor(endpoint: string, options: MasterServerClientOptions = {}) {
    this.#baseUrl = normalizeMasterClientBaseUrl(endpoint)
    this.#fetchImpl = options.fetchImplementation ?? ((input, init) => globalThis.fetch(input, init))
    this.#getAccessToken = options.accessToken ?? (() => null)
  }

  async health(): Promise<{ readonly status: string; readonly service: string; readonly games: readonly string[] }> {
    return this.#request('GET', 'health')
  }

  async directory(filter?: MasterDirectoryFilter): Promise<OpenArcanumDirectorySnapshot> {
    const params = new URLSearchParams()
    if (filter?.arenaId) params.set('arenaId', filter.arenaId)
    if (filter?.region) params.set('region', filter.region)
    if (filter?.tag) params.set('tag', filter.tag)
    if (filter?.hasSlots !== undefined) params.set('hasSlots', String(filter.hasSlots))
    if (filter?.protocolVersion !== undefined) params.set('protocolVersion', String(filter.protocolVersion))
    const query = params.toString()
    const raw = await this.#request<{
      readonly gameId?: string
      readonly servers?: readonly Record<string, unknown>[]
    }>('GET', `v1/games/${OPENARCANUM_GAME_ID}/directory${query ? `?${query}` : ''}`)
    const servers = Array.isArray(raw.servers) ? raw.servers.map(normalizeServerEntry) : []
    return {
      gameId: raw.gameId ?? OPENARCANUM_GAME_ID,
      servers,
    }
  }

  async register(input: {
    readonly username: string
    readonly password: string
    readonly displayName: string
  }): Promise<MasterAuthSession> {
    return this.#request('POST', 'v1/auth/register', { body: input })
  }

  async login(input: { readonly username: string; readonly password: string }): Promise<MasterAuthSession> {
    return this.#request('POST', 'v1/auth/login', { body: input })
  }

  async refresh(refreshToken: string): Promise<MasterAuthSession> {
    return this.#request('POST', 'v1/auth/refresh', { body: { refreshToken } })
  }

  async mintTicket(
    input: { readonly serverId?: string; readonly claims?: Record<string, unknown> } = {},
  ): Promise<MasterJoinTicket> {
    return this.#request('POST', `v1/games/${OPENARCANUM_GAME_ID}/tickets`, {
      auth: 'player',
      body: input,
    })
  }

  async #request<T>(
    method: string,
    path: string,
    options: { readonly auth?: 'player'; readonly body?: unknown } = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      accept: 'application/json',
      'cache-control': 'no-store',
    }
    if (options.auth === 'player') {
      const token = this.#getAccessToken()
      if (!token) {
        throw new MasterServerClientError('Sign in to the master server first', 401, 'unauthorized')
      }
      headers.authorization = `Bearer ${token}`
    }
    let bodyString: string | undefined
    if (options.body !== undefined) {
      headers['content-type'] = 'application/json'
      bodyString = JSON.stringify(options.body)
    }
    const response = await this.#fetchImpl(new URL(path, this.#baseUrl), {
      method,
      headers,
      ...(bodyString !== undefined ? { body: bodyString } : {}),
    })
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null)
      const code =
        payload &&
        typeof payload === 'object' &&
        'code' in payload &&
        typeof payload.code === 'string' &&
        payload.code.trim().length > 0
          ? payload.code.trim()
          : 'master_server_request_failed'
      const message =
        payload &&
        typeof payload === 'object' &&
        'message' in payload &&
        typeof payload.message === 'string' &&
        payload.message.trim().length > 0
          ? payload.message.trim()
          : `${method} ${path} failed with HTTP ${response.status}`
      throw new MasterServerClientError(message, response.status, code)
    }
    return (await response.json()) as T
  }
}
