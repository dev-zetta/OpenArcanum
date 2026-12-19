// SPDX-License-Identifier: GPL-3.0-or-later
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export const MAX_DEDICATED_PLAYERS = 16 as const
const SHA256_HEX = /^[a-f0-9]{64}$/
const BIND_HOST_PATTERN = /^[A-Za-z0-9.:\[\]-]{1,253}$/
const CONTROL_CHARS = /[\x00-\x1f\x7f]/

export interface DedicatedHostPolicyInput {
  readonly bindHost?: string
  readonly maxPlayers?: number
  readonly allowObservers?: boolean
  readonly serverName?: string
  readonly password?: string
  readonly pvpEnabled?: boolean
  readonly friendlyFire?: boolean
  readonly saveOnShutdown?: boolean
  readonly manifestHash?: string
  readonly playerTokens?: Readonly<Record<string, string>>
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
  readonly manifestHash: string | null
  readonly playerTokens: ReadonlyMap<string, string>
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

  let manifestHash: string | null = null
  if (input.manifestHash !== undefined) {
    if (typeof input.manifestHash !== 'string' || !SHA256_HEX.test(input.manifestHash)) {
      throw new Error('manifestHash must be a lowercase 64-character SHA-256 hex digest')
    }
    manifestHash = input.manifestHash
  }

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

  return Object.freeze({
    bindHost,
    maxPlayers,
    allowObservers,
    serverName: serverName.trim(),
    passwordProtected,
    pvpEnabled,
    friendlyFire,
    saveOnShutdown,
    manifestHash,
    playerTokens,
    verifyPassword,
  })
}
