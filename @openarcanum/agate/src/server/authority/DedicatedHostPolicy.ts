// SPDX-License-Identifier: GPL-3.0-or-later
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import {
  parseMultiplayerModSummariesStrict,
  type MultiplayerModSummary,
} from '../../shared/modules/MultiplayerModHandshake'
import { normalizeMasterServerUrl } from './MasterDirectoryPublisher'

export const MAX_DEDICATED_PLAYERS = 32 as const
export const DEFAULT_AOI_RADIUS_TILES = 192 as const
const SHA256_HEX = /^[a-f0-9]{64}$/
const BIND_HOST_PATTERN = /^[A-Za-z0-9.:[\]-]{1,253}$/
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/
const CONTROL_CHARS = /[\x00-\x1f\x7f]/

export interface DedicatedMasterServerInput {
  readonly masterUrl?: string
  readonly serverToken?: string
  readonly publicEndpoint?: string
  readonly serverId?: string
  readonly arenaId?: string
  readonly arenaName?: string
  readonly region?: string
  readonly moduleName?: string
  readonly gameVersion?: string
  readonly heartbeatIntervalMs?: number
  readonly ticketsRequired?: boolean
  readonly ticketIssuer?: string
  readonly tags?: readonly string[]
}

export interface DedicatedMasterServerPolicy {
  readonly masterUrl: string
  readonly serverToken: string | null
  readonly publicEndpoint: string | null
  readonly serverId: string
  readonly arenaId: string
  readonly arenaName: string
  readonly region: string
  readonly moduleName: string
  readonly gameVersion: string
  readonly heartbeatIntervalMs: number
  readonly ticketsRequired: boolean
  readonly ticketIssuer: string | null
  readonly tags: readonly string[]
}

export interface DedicatedHostPolicyInput {
  readonly bindHost?: string
  readonly maxPlayers?: number
  readonly allowObservers?: boolean
  readonly serverName?: string
  readonly password?: string
  readonly pvpEnabled?: boolean
  readonly friendlyFire?: boolean
  readonly saveOnShutdown?: boolean
  readonly maxLevel?: number
  readonly noXpPerHit?: boolean
  readonly masterEducator?: boolean
  readonly manualFollowerLeveling?: boolean
  /** Spatial Area-of-Interest culling radius in tiles for remote peers (0 disables culling; default 192 = 3x3 sectors). */
  readonly aoiRadiusTiles?: number
  readonly manifestHash?: string
  readonly baseManifestHash?: string
  readonly activeMods?: readonly MultiplayerModSummary[]
  readonly playerTokens?: Readonly<Record<string, string>>
  readonly masterServer?: DedicatedMasterServerInput
}

export interface DedicatedHostPolicy {
  readonly bindHost: string
  readonly maxPlayers: number
  readonly allowObservers: boolean
  readonly serverName: string
  readonly passwordProtected: boolean
  readonly pvpEnabled: boolean
  readonly friendlyFire: boolean
  readonly saveOnShutdown: boolean
  readonly maxLevel: number
  readonly noXpPerHit: boolean
  readonly masterEducator: boolean
  readonly manualFollowerLeveling: boolean
  readonly aoiRadiusTiles: number
  readonly manifestHash: string | null
  readonly baseManifestHash: string | null
  readonly activeMods: readonly MultiplayerModSummary[]
  readonly playerTokens: ReadonlyMap<string, string>
  readonly masterServer: DedicatedMasterServerPolicy | null
  verifyPassword(candidate: unknown): boolean
}

export function createDedicatedHostPolicy(input: DedicatedHostPolicyInput = {}): DedicatedHostPolicy {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Dedicated host policy must be an object')
  }

  const bindHost = input.bindHost ?? '127.0.0.1'
  if (typeof bindHost !== 'string' || !BIND_HOST_PATTERN.test(bindHost)) {
    throw new Error('bindHost must be a valid hostname or IP address')
  }

  const maxPlayers = input.maxPlayers ?? 1
  if (!Number.isSafeInteger(maxPlayers) || maxPlayers < 1 || maxPlayers > MAX_DEDICATED_PLAYERS) {
    throw new Error(`maxPlayers must be an integer between 1 and ${MAX_DEDICATED_PLAYERS}`)
  }

  const allowObservers = input.allowObservers ?? true
  if (typeof allowObservers !== 'boolean') throw new Error('allowObservers must be a boolean')

  const serverName = input.serverName ?? 'OpenArcanum Server'
  if (
    typeof serverName !== 'string' ||
    serverName.trim().length < 1 ||
    serverName.length > 80 ||
    CONTROL_CHARS.test(serverName)
  ) {
    throw new Error('serverName must be a printable string between 1 and 80 characters')
  }

  const pvpEnabled = input.pvpEnabled ?? false
  if (typeof pvpEnabled !== 'boolean') throw new Error('pvpEnabled must be a boolean')

  const friendlyFire = input.friendlyFire ?? false
  if (typeof friendlyFire !== 'boolean') throw new Error('friendlyFire must be a boolean')

  const saveOnShutdown = input.saveOnShutdown ?? false
  if (typeof saveOnShutdown !== 'boolean') throw new Error('saveOnShutdown must be a boolean')

  const maxLevel = input.maxLevel ?? 50
  if (!Number.isSafeInteger(maxLevel) || maxLevel < 50 || maxLevel > 100) {
    throw new Error('maxLevel must be an integer between 50 and 100')
  }

  const noXpPerHit = input.noXpPerHit ?? false
  if (typeof noXpPerHit !== 'boolean') throw new Error('noXpPerHit must be a boolean')

  const masterEducator = input.masterEducator ?? false
  if (typeof masterEducator !== 'boolean') throw new Error('masterEducator must be a boolean')

  const manualFollowerLeveling = input.manualFollowerLeveling ?? false
  if (typeof manualFollowerLeveling !== 'boolean') throw new Error('manualFollowerLeveling must be a boolean')

  const aoiRadiusTiles = input.aoiRadiusTiles ?? DEFAULT_AOI_RADIUS_TILES
  if (
    !Number.isSafeInteger(aoiRadiusTiles) ||
    (aoiRadiusTiles !== 0 && (aoiRadiusTiles < 32 || aoiRadiusTiles > 4096))
  ) {
    throw new Error('aoiRadiusTiles must be 0 (disabled) or an integer between 32 and 4096')
  }

  let manifestHash: string | null = null
  if (input.manifestHash !== undefined) {
    if (typeof input.manifestHash !== 'string' || !SHA256_HEX.test(input.manifestHash)) {
      throw new Error('manifestHash must be a lowercase 64-character SHA-256 hex digest')
    }
    manifestHash = input.manifestHash
  }

  let baseManifestHash: string | null = null
  if (input.baseManifestHash !== undefined) {
    if (typeof input.baseManifestHash !== 'string' || !SHA256_HEX.test(input.baseManifestHash)) {
      throw new Error('baseManifestHash must be a lowercase 64-character SHA-256 hex digest')
    }
    baseManifestHash = input.baseManifestHash
  }

  const parsedMods = parseMultiplayerModSummariesStrict(input.activeMods ?? [])
  if (!parsedMods.ok) {
    throw new Error(`Invalid DedicatedHostPolicy.activeMods: ${parsedMods.error}`)
  }
  const activeMods = parsedMods.mods

  const playerTokens = new Map<string, string>()
  if (input.playerTokens !== undefined) {
    if (!input.playerTokens || typeof input.playerTokens !== 'object' || Array.isArray(input.playerTokens)) {
      throw new Error('playerTokens must be an object mapping playerId to token')
    }
    const entries = Object.entries(input.playerTokens)
    if (entries.length > MAX_DEDICATED_PLAYERS) {
      throw new Error(`playerTokens cannot declare more than ${MAX_DEDICATED_PLAYERS} players`)
    }
    const usedTokens = new Set<string>()
    for (const [playerId, token] of entries) {
      if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(playerId) || playerId === 'owner') {
        throw new Error(`Invalid pre-authorized playerId: ${playerId}`)
      }
      if (typeof token !== 'string' || token.length < 32 || usedTokens.has(token)) {
        throw new Error(`Player token for ${playerId} must be a distinct string of at least 32 characters`)
      }
      usedTokens.add(token)
      playerTokens.set(playerId, token)
    }
  }

  let salt: Buffer | null = null
  let derived: Buffer | null = null
  if (input.password !== undefined && input.password !== '') {
    if (typeof input.password !== 'string' || input.password.length > 256 || CONTROL_CHARS.test(input.password)) {
      throw new Error('Server password must be a printable string up to 256 characters')
    }
    salt = randomBytes(16)
    derived = scryptSync(input.password, salt, 32)
  }

  const passwordProtected = derived !== null
  const verifyPassword = (candidate: unknown): boolean => {
    if (!passwordProtected) return true
    if (typeof candidate !== 'string' || candidate.length === 0 || candidate.length > 256) return false
    const check = scryptSync(candidate, salt!, 32)
    return check.length === derived!.length && timingSafeEqual(check, derived!)
  }

  let masterServer: DedicatedMasterServerPolicy | null = null
  if (input.masterServer !== undefined) {
    if (!input.masterServer || typeof input.masterServer !== 'object' || Array.isArray(input.masterServer)) {
      throw new Error('masterServer must be an object')
    }
    const raw = input.masterServer
    if (typeof raw.masterUrl !== 'string' || raw.masterUrl.trim().length === 0) {
      throw new Error('masterServer.masterUrl must be a non-empty URL')
    }
    const normalizedMasterUrl = normalizeMasterServerUrl(raw.masterUrl.trim()).toString().replace(/\/$/, '')

    let serverToken: string | null = null
    if (raw.serverToken !== undefined && raw.serverToken !== '') {
      if (typeof raw.serverToken !== 'string' || raw.serverToken.trim().length < 8 || raw.serverToken.length > 512) {
        throw new Error('masterServer.serverToken must be a string between 8 and 512 characters')
      }
      serverToken = raw.serverToken.trim()
    }

    let publicEndpoint: string | null = null
    if (raw.publicEndpoint !== undefined && raw.publicEndpoint !== '') {
      if (typeof raw.publicEndpoint !== 'string') throw new Error('masterServer.publicEndpoint must be a URL string')
      const parsedPublic = new URL(raw.publicEndpoint.trim())
      if (!['http:', 'https:', 'ws:', 'wss:'].includes(parsedPublic.protocol)) {
        throw new Error('masterServer.publicEndpoint must use http://, https://, ws://, or wss://')
      }
      if (parsedPublic.username || parsedPublic.password) {
        throw new Error('masterServer.publicEndpoint cannot contain embedded credentials')
      }
      publicEndpoint = parsedPublic.toString().replace(/\/$/, '')
    }

    const serverId =
      raw.serverId !== undefined && raw.serverId !== ''
        ? String(raw.serverId).trim()
        : `oa-${randomBytes(8).toString('hex')}`
    if (serverId.length < 1 || serverId.length > 80 || CONTROL_CHARS.test(serverId)) {
      throw new Error('masterServer.serverId must be 1 to 80 printable characters')
    }

    const arenaId = (raw.arenaId ?? 'arcanum-coop').trim()
    if (!SLUG_PATTERN.test(arenaId)) {
      throw new Error('masterServer.arenaId must be a lowercase slug (1-40 chars)')
    }

    const arenaName = (raw.arenaName ?? 'Arcanum Co-op').trim()
    if (arenaName.length < 1 || arenaName.length > 64 || CONTROL_CHARS.test(arenaName)) {
      throw new Error('masterServer.arenaName must be 1 to 64 printable characters')
    }

    const region = (raw.region ?? 'global').trim()
    if (region.length < 1 || region.length > 32 || CONTROL_CHARS.test(region)) {
      throw new Error('masterServer.region must be 1 to 32 printable characters')
    }

    const moduleName = (raw.moduleName ?? 'Arcanum').trim()
    if (moduleName.length < 1 || moduleName.length > 80 || CONTROL_CHARS.test(moduleName)) {
      throw new Error('masterServer.moduleName must be 1 to 80 printable characters')
    }

    const gameVersion = (raw.gameVersion ?? '1.0.0').trim()
    if (gameVersion.length < 1 || gameVersion.length > 32 || CONTROL_CHARS.test(gameVersion)) {
      throw new Error('masterServer.gameVersion must be 1 to 32 printable characters')
    }

    const heartbeatIntervalMs = raw.heartbeatIntervalMs ?? 10_000
    if (!Number.isSafeInteger(heartbeatIntervalMs) || heartbeatIntervalMs < 1_000 || heartbeatIntervalMs > 60_000) {
      throw new Error('masterServer.heartbeatIntervalMs must be an integer between 1000 and 60000')
    }

    const ticketsRequired = raw.ticketsRequired === true
    const ticketIssuer =
      typeof raw.ticketIssuer === 'string' && raw.ticketIssuer.trim().length > 0 ? raw.ticketIssuer.trim() : null

    const tags: string[] = []
    if (raw.tags !== undefined) {
      if (!Array.isArray(raw.tags) || raw.tags.length > 16) {
        throw new Error('masterServer.tags must be an array of up to 16 strings')
      }
      for (const tag of raw.tags) {
        if (typeof tag !== 'string' || tag.trim().length < 1 || tag.trim().length > 32 || CONTROL_CHARS.test(tag)) {
          throw new Error('Each masterServer.tags entry must be 1 to 32 printable characters')
        }
        tags.push(tag.trim())
      }
    }

    masterServer = Object.freeze({
      masterUrl: normalizedMasterUrl,
      serverToken,
      publicEndpoint,
      serverId,
      arenaId,
      arenaName,
      region,
      moduleName,
      gameVersion,
      heartbeatIntervalMs,
      ticketsRequired,
      ticketIssuer,
      tags: Object.freeze(tags),
    })
  }

  return Object.freeze({
    bindHost,
    maxPlayers,
    allowObservers,
    serverName: serverName.trim(),
    passwordProtected,
    pvpEnabled,
    friendlyFire,
    saveOnShutdown,
    maxLevel,
    noXpPerHit,
    masterEducator,
    manualFollowerLeveling,
    aoiRadiusTiles,
    manifestHash,
    baseManifestHash,
    activeMods,
    playerTokens,
    masterServer,
    verifyPassword,
  })
}
