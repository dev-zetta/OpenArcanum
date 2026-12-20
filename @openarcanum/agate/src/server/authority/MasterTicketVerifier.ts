// SPDX-License-Identifier: GPL-3.0-or-later
import { createPublicKey, verify, type KeyObject } from 'node:crypto'
import { normalizeMasterServerUrl, OPENARCANUM_MASTER_GAME_ID } from './MasterDirectoryPublisher'

const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1_000
const MIN_UNKNOWN_KID_REFRESH_MS = 15_000
const JWKS_FETCH_TIMEOUT_MS = 5_000
const CLOCK_SKEW_SECONDS = 60

export interface MasterTicketVerifierOptions {
  /** Base master server URL (e.g. `https://master.example.com`) or full `/.well-known/jwks.json` URL. */
  readonly jwksEndpoint: string
  readonly gameId?: string
  readonly issuer?: string
  readonly cacheTtlMs?: number
  readonly fetchImplementation?: typeof fetch
  readonly now?: () => number
}

export interface VerifiedMasterJoinTicket {
  readonly accountId: string
  readonly displayName: string
  readonly gameId: string
  readonly serverId: string | null
  readonly claims: Record<string, unknown>
  readonly issuedAt: number
  readonly expiresAt: number
}

interface Ed25519Jwk {
  readonly kty: 'OKP'
  readonly crv: 'Ed25519'
  readonly alg?: string
  readonly use?: string
  readonly kid: string
  readonly x: string
}

function resolveJwksUrl(endpoint: string): URL {
  const base = normalizeMasterServerUrl(endpoint)
  if (base.pathname.endsWith('/.well-known/jwks.json/')) {
    base.pathname = base.pathname.slice(0, -1)
    return base
  }
  return new URL('.well-known/jwks.json', base)
}

function isEd25519Jwk(value: unknown): value is Ed25519Jwk {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return (
    candidate.kty === 'OKP' &&
    candidate.crv === 'Ed25519' &&
    typeof candidate.kid === 'string' &&
    candidate.kid.trim().length > 0 &&
    typeof candidate.x === 'string' &&
    candidate.x.length > 0 &&
    (candidate.alg === undefined || candidate.alg === 'EdDSA') &&
    (candidate.use === undefined || candidate.use === 'sig')
  )
}

function parseJsonBase64Url(segment: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * Offline Ed25519 (`EdDSA`) JWT join-ticket verifier backed by a master server's
 * `/.well-known/jwks.json` endpoint with bounded caching and unknown-`kid` refresh throttling.
 */
export class MasterTicketVerifier {
  readonly jwksUrl: URL
  readonly gameId: string
  readonly #issuer: string | null
  readonly #cacheTtlMs: number
  readonly #fetchImpl: typeof fetch
  readonly #now: () => number
  #keys = new Map<string, KeyObject>()
  #lastRefreshMs = 0
  #lastRefreshAttemptMs = 0
  #inFlightRefresh: Promise<void> | null = null

  constructor(options: MasterTicketVerifierOptions) {
    this.jwksUrl = resolveJwksUrl(options.jwksEndpoint)
    const gameId = (options.gameId ?? OPENARCANUM_MASTER_GAME_ID).trim()
    if (!gameId) throw new RangeError('MasterTicketVerifier gameId must be non-empty')
    this.gameId = gameId
    this.#issuer = options.issuer?.trim() || null
    this.#cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS
    if (!Number.isFinite(this.#cacheTtlMs) || this.#cacheTtlMs < 1_000) {
      throw new RangeError('MasterTicketVerifier cacheTtlMs must be at least 1000ms')
    }
    this.#fetchImpl = options.fetchImplementation ?? ((input, init) => globalThis.fetch(input, init))
    this.#now = options.now ?? (() => Date.now())
  }

  get loadedKeyCount(): number {
    return this.#keys.size
  }

  async refreshKeys(): Promise<void> {
    if (this.#inFlightRefresh) {
      await this.#inFlightRefresh
      return
    }
    this.#inFlightRefresh = this.#fetchAndStoreKeys().finally(() => {
      this.#inFlightRefresh = null
    })
    await this.#inFlightRefresh
  }

  async verifyTicket(token: string, expectedServerId?: string): Promise<VerifiedMasterJoinTicket | null> {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const headerPart = parts[0]
    if (!headerPart) return null
    const header = parseJsonBase64Url(headerPart)
    if (header?.alg !== 'EdDSA') return null
    const kid = typeof header.kid === 'string' ? header.kid.trim() : ''
    if (!kid) return null

    const nowMs = this.#now()
    const cooldownElapsed =
      this.#lastRefreshAttemptMs === 0 || nowMs - this.#lastRefreshAttemptMs >= MIN_UNKNOWN_KID_REFRESH_MS
    const cacheExpired = (this.#keys.size === 0 || nowMs - this.#lastRefreshMs >= this.#cacheTtlMs) && cooldownElapsed
    const unknownKidNeedsRefresh = !this.#keys.has(kid) && cooldownElapsed

    if (cacheExpired || unknownKidNeedsRefresh) {
      try {
        await this.refreshKeys()
      } catch {
        if (this.#keys.size === 0) return null
      }
    }
    return this.verifyTicketWithLoadedKeys(token, expectedServerId)
  }

  verifyTicketWithLoadedKeys(token: string, expectedServerId?: string): VerifiedMasterJoinTicket | null {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const [headerPart, payloadPart, signaturePart] = parts
    if (!headerPart || !payloadPart || !signaturePart) return null

    const header = parseJsonBase64Url(headerPart)
    if (header?.alg !== 'EdDSA') return null
    const kid = typeof header.kid === 'string' ? header.kid.trim() : ''
    if (!kid) return null
    const matchedKey = this.#keys.get(kid)
    if (!matchedKey) return null

    const signingInput = Buffer.from(`${headerPart}.${payloadPart}`, 'utf8')
    const signature = Buffer.from(signaturePart, 'base64url')
    let signatureValid = false
    try {
      signatureValid = verify(null, signingInput, matchedKey, signature)
    } catch {
      signatureValid = false
    }
    if (!signatureValid) return null

    const payload = parseJsonBase64Url(payloadPart)
    if (!payload) return null
    if (payload.purpose !== 'join-ticket') return null
    if (this.#issuer !== null && payload.iss !== this.#issuer) return null
    if (payload.gameId !== this.gameId) return null
    if (typeof payload.sub !== 'string' || payload.sub.trim().length === 0) return null
    if (typeof payload.displayName !== 'string' || payload.displayName.trim().length === 0) return null

    const nowSeconds = Math.floor(this.#now() / 1_000)
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSeconds) return null
    if (
      typeof payload.iat !== 'number' ||
      !Number.isFinite(payload.iat) ||
      payload.iat > nowSeconds + CLOCK_SKEW_SECONDS
    ) {
      return null
    }

    const tokenServerId =
      typeof payload.serverId === 'string' && payload.serverId.trim().length > 0 ? payload.serverId : null
    if (expectedServerId && tokenServerId !== null && tokenServerId !== expectedServerId) return null

    const claims =
      payload.claims && typeof payload.claims === 'object' && !Array.isArray(payload.claims)
        ? (payload.claims as Record<string, unknown>)
        : {}

    return {
      accountId: payload.sub,
      displayName: payload.displayName,
      gameId: payload.gameId,
      serverId: tokenServerId,
      claims,
      issuedAt: payload.iat * 1_000,
      expiresAt: payload.exp * 1_000,
    }
  }

  async #fetchAndStoreKeys(): Promise<void> {
    this.#lastRefreshAttemptMs = this.#now()
    const response = await this.#fetchImpl(this.jwksUrl, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(JWKS_FETCH_TIMEOUT_MS),
    })
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined)
      throw new Error(`JWKS fetch failed with HTTP ${response.status}`)
    }
    const body: unknown = await response.json()
    if (!body || typeof body !== 'object' || !Array.isArray((body as { keys?: unknown }).keys)) {
      throw new Error('JWKS payload missing keys array')
    }
    const nextKeys = new Map<string, KeyObject>()
    for (const rawKey of (body as { keys: unknown[] }).keys) {
      if (!isEd25519Jwk(rawKey)) continue
      try {
        const publicKey = createPublicKey({
          key: { kty: rawKey.kty, crv: rawKey.crv, x: rawKey.x },
          format: 'jwk',
        })
        nextKeys.set(rawKey.kid, publicKey)
      } catch {
        // Skip invalid JWK entries rather than failing the whole keyset.
      }
    }
    if (nextKeys.size === 0) throw new Error('JWKS payload contained no valid Ed25519 keys')
    this.#keys = nextKeys
    this.#lastRefreshMs = this.#now()
  }
}
