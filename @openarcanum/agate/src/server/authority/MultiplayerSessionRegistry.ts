// SPDX-License-Identifier: GPL-3.0-or-later
import { randomBytes, timingSafeEqual } from 'node:crypto'

export type SessionRole = 'owner' | 'player' | 'observer'
export type ChatChannel = 'party' | 'global' | 'system'

export const MAX_CHAT_MESSAGE_LENGTH = 500
export const MAX_CHAT_HISTORY = 100
const CONTROL_CHARS = /[\x00-\x1f\x7f]/
const DISPLAY_NAME_MAX = 32

export interface ChatMessage {
  readonly id: number
  readonly senderId: string
  readonly senderName: string
  readonly channel: ChatChannel
  readonly text: string
  readonly sentAt: string
  readonly revision: number
}

export interface PlayerSessionRecord {
  readonly playerId: string
  readonly actorId: string
  readonly role: 'owner' | 'player'
  readonly resumeToken: string
  displayName: string
  mapId: string
  location: [number, number]
  connected: boolean
  socketId: string | null
  lastCommandId: number
  joinedAtMs: number
  disconnectedAtMs: number | null
  kicked: boolean
  banned: boolean
}

export interface PublicPlayerSummary {
  readonly playerId: string
  readonly actorId: string
  readonly displayName: string
  readonly role: 'owner' | 'player'
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly connected: boolean
}

function safeTokenEquals(actual: unknown, expected: string): boolean {
  if (typeof actual !== 'string') return false
  const left = Buffer.from(actual, 'utf8')
  const right = Buffer.from(expected, 'utf8')
  return left.length === right.length && timingSafeEqual(left, right)
}

export function sanitizeDisplayName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim().replace(/\s+/g, ' ')
  if (!trimmed || trimmed.length > DISPLAY_NAME_MAX || CONTROL_CHARS.test(trimmed)) return fallback
  return trimmed
}

export function validateChatText(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > MAX_CHAT_MESSAGE_LENGTH || CONTROL_CHARS.test(trimmed)) return null
  return trimmed
}

/**
 * Authoritative multiplayer player roster, reconnect token manager, moderation
 * (kick/ban), and bounded chat log. Owned strictly by AuthorityServer.
 */
export default class MultiplayerSessionRegistry {
  readonly maxPlayers: number
  readonly #players = new Map<string, PlayerSessionRecord>()
  readonly #byActorId = new Map<string, PlayerSessionRecord>()
  readonly #bySocketId = new Map<string, PlayerSessionRecord>()
  readonly #bannedPlayerIds = new Set<string>()
  readonly #bannedTokens = new Set<string>()
  readonly #chatHistory: ChatMessage[] = []
  #nextGuestSlot = 2
  #nextChatId = 1

  constructor(maxPlayers: number, defaultMapId: string, spawnLocation: readonly [number, number]) {
    this.maxPlayers = maxPlayers
    const owner: PlayerSessionRecord = {
      playerId: 'owner',
      actorId: '0',
      role: 'owner',
      resumeToken: randomBytes(32).toString('hex'),
      displayName: 'Host',
      mapId: defaultMapId,
      location: [spawnLocation[0], spawnLocation[1]],
      connected: false,
      socketId: null,
      lastCommandId: 0,
      joinedAtMs: Date.now(),
      disconnectedAtMs: null,
      kicked: false,
      banned: false,
    }
    this.#players.set(owner.playerId, owner)
    this.#byActorId.set(owner.actorId, owner)
  }

  get owner(): PlayerSessionRecord {
    return this.#players.get('owner')!
  }

  syncOwnerPose(mapId: string, location: readonly [number, number], lastCommandId: number): void {
    const owner = this.owner
    owner.mapId = mapId
    owner.location = [location[0], location[1]]
    owner.lastCommandId = lastCommandId
  }

  isBanned(playerId?: string, token?: string): boolean {
    if (playerId && this.#bannedPlayerIds.has(playerId)) return true
    if (token) {
      for (const banned of this.#bannedTokens) {
        if (safeTokenEquals(token, banned)) return true
      }
    }
    return false
  }

  getBySocket(socketId: string): PlayerSessionRecord | undefined {
    return this.#bySocketId.get(socketId)
  }

  getByPlayerId(playerId: string): PlayerSessionRecord | undefined {
    return this.#players.get(playerId)
  }

  getByActorId(actorId: string): PlayerSessionRecord | undefined {
    return this.#byActorId.get(actorId)
  }

  findByResumeToken(token: unknown): PlayerSessionRecord | undefined {
    if (typeof token !== 'string' || token.length < 32) return undefined
    for (const player of this.#players.values()) {
      if (player.role !== 'player') continue
      if (safeTokenEquals(token, player.resumeToken)) return player
    }
    return undefined
  }

  activePlayerCount(): number {
    let count = 0
    for (const player of this.#players.values()) {
      if (player.connected && !player.banned) count++
    }
    return count
  }

  totalAdmittedPlayers(): number {
    let count = 0
    for (const player of this.#players.values()) {
      if (!player.banned) count++
    }
    return count
  }

  bindOwner(socketId: string, displayName?: unknown): PlayerSessionRecord {
    const owner = this.owner
    if (owner.socketId && owner.socketId !== socketId) {
      this.#bySocketId.delete(owner.socketId)
    }
    owner.connected = true
    owner.socketId = socketId
    owner.disconnectedAtMs = null
    if (displayName !== undefined) owner.displayName = sanitizeDisplayName(displayName, owner.displayName)
    this.#bySocketId.set(socketId, owner)
    return owner
  }

  admitOrResumeGuest(options: {
    socketId: string
    requestedPlayerId?: string
    resumeToken?: unknown
    displayName?: unknown
    defaultMapId: string
    spawnLocation: readonly [number, number]
  }): { ok: true; player: PlayerSessionRecord; resumed: boolean } | { ok: false; code: string; message: string } {
    if (this.maxPlayers <= 1) {
      return { ok: false, code: 'MULTIPLAYER_DISABLED', message: 'This server only accepts the local owner session' }
    }

    const resumedByToken = this.findByResumeToken(options.resumeToken)
    if (resumedByToken) {
      if (resumedByToken.banned || this.#bannedPlayerIds.has(resumedByToken.playerId)) {
        return { ok: false, code: 'BANNED', message: 'This player is banned from the server' }
      }
      if (resumedByToken.connected && resumedByToken.socketId && resumedByToken.socketId !== options.socketId) {
        return {
          ok: false,
          code: 'ALREADY_CONNECTED',
          message: 'This character is already connected on another socket',
        }
      }
      resumedByToken.connected = true
      resumedByToken.socketId = options.socketId
      resumedByToken.disconnectedAtMs = null
      resumedByToken.kicked = false
      if (options.displayName !== undefined) {
        resumedByToken.displayName = sanitizeDisplayName(options.displayName, resumedByToken.displayName)
      }
      this.#bySocketId.set(options.socketId, resumedByToken)
      return { ok: true, player: resumedByToken, resumed: true }
    }

    if (options.requestedPlayerId) {
      if (this.#bannedPlayerIds.has(options.requestedPlayerId)) {
        return { ok: false, code: 'BANNED', message: 'This player is banned from the server' }
      }
      const existing = this.#players.get(options.requestedPlayerId)
      if (existing) {
        if (existing.banned) return { ok: false, code: 'BANNED', message: 'This player is banned from the server' }
        if (existing.connected && existing.socketId && existing.socketId !== options.socketId) {
          return { ok: false, code: 'ALREADY_CONNECTED', message: 'This player is already connected' }
        }
        existing.connected = true
        existing.socketId = options.socketId
        existing.disconnectedAtMs = null
        existing.kicked = false
        if (options.displayName !== undefined) {
          existing.displayName = sanitizeDisplayName(options.displayName, existing.displayName)
        }
        this.#bySocketId.set(options.socketId, existing)
        return { ok: true, player: existing, resumed: true }
      }
    }

    if (this.totalAdmittedPlayers() >= this.maxPlayers) {
      return { ok: false, code: 'SERVER_FULL', message: `Server player limit (${this.maxPlayers}) reached` }
    }

    const slotNumber = this.#nextGuestSlot++
    const playerId = options.requestedPlayerId ?? `player-${slotNumber}`
    const actorId = `pc-${slotNumber}`
    const player: PlayerSessionRecord = {
      playerId,
      actorId,
      role: 'player',
      resumeToken: randomBytes(32).toString('hex'),
      displayName: sanitizeDisplayName(options.displayName, `Adventurer ${slotNumber}`),
      mapId: options.defaultMapId,
      location: [options.spawnLocation[0], options.spawnLocation[1]],
      connected: true,
      socketId: options.socketId,
      lastCommandId: 0,
      joinedAtMs: Date.now(),
      disconnectedAtMs: null,
      kicked: false,
      banned: false,
    }
    this.#players.set(player.playerId, player)
    this.#byActorId.set(player.actorId, player)
    this.#bySocketId.set(options.socketId, player)
    return { ok: true, player, resumed: false }
  }

  disconnectSocket(socketId: string): PlayerSessionRecord | null {
    const player = this.#bySocketId.get(socketId)
    if (!player) return null
    this.#bySocketId.delete(socketId)
    if (player.socketId === socketId) {
      player.connected = false
      player.socketId = null
      player.disconnectedAtMs = Date.now()
    }
    return player
  }

  kickPlayer(
    playerId: string,
  ): { ok: true; socketId: string | null; player: PlayerSessionRecord } | { ok: false; code: string; message: string } {
    if (playerId === 'owner') return { ok: false, code: 'FORBIDDEN', message: 'Cannot kick the server host' }
    const player = this.#players.get(playerId)
    if (!player) return { ok: false, code: 'UNKNOWN_PLAYER', message: 'No player matches that playerId' }
    const socketId = player.socketId
    if (socketId) this.#bySocketId.delete(socketId)
    player.connected = false
    player.socketId = null
    player.disconnectedAtMs = Date.now()
    player.kicked = true
    return { ok: true, socketId, player }
  }

  banPlayer(
    playerId: string,
  ): { ok: true; socketId: string | null; player: PlayerSessionRecord } | { ok: false; code: string; message: string } {
    const kicked = this.kickPlayer(playerId)
    if (!kicked.ok) return kicked
    kicked.player.banned = true
    this.#bannedPlayerIds.add(kicked.player.playerId)
    this.#bannedTokens.add(kicked.player.resumeToken)
    return kicked
  }

  recordChat(senderId: string, senderName: string, channel: ChatChannel, text: string, revision: number): ChatMessage {
    const message: ChatMessage = Object.freeze({
      id: this.#nextChatId++,
      senderId,
      senderName,
      channel,
      text,
      sentAt: new Date().toISOString(),
      revision,
    })
    this.#chatHistory.push(message)
    if (this.#chatHistory.length > MAX_CHAT_HISTORY) {
      this.#chatHistory.splice(0, this.#chatHistory.length - MAX_CHAT_HISTORY)
    }
    return message
  }

  recentChat(): readonly ChatMessage[] {
    return Object.freeze([...this.#chatHistory])
  }

  listPlayers(): readonly PublicPlayerSummary[] {
    const rows: PublicPlayerSummary[] = []
    for (const player of this.#players.values()) {
      if (player.banned) continue
      rows.push(
        Object.freeze({
          playerId: player.playerId,
          actorId: player.actorId,
          displayName: player.displayName,
          role: player.role,
          mapId: player.mapId,
          location: Object.freeze([player.location[0], player.location[1]] as const),
          connected: player.connected,
        }),
      )
    }
    return Object.freeze(rows)
  }

  interestPoses(): readonly {
    readonly actorId: string
    readonly mapId: string
    readonly location: readonly [number, number]
  }[] {
    const poses: { readonly actorId: string; readonly mapId: string; readonly location: readonly [number, number] }[] =
      []
    for (const player of this.#players.values()) {
      if (player.banned) continue
      if (player.role !== 'owner' && !player.connected) continue
      poses.push(
        Object.freeze({
          actorId: player.actorId,
          mapId: player.mapId,
          location: Object.freeze([player.location[0], player.location[1]] as const),
        }),
      )
    }
    return Object.freeze(poses)
  }

  checkpoint(): readonly {
    readonly playerId: string
    readonly actorId: string
    readonly displayName: string
    readonly mapId: string
    readonly location: readonly [number, number]
    readonly resumeToken: string
  }[] {
    const guests: {
      readonly playerId: string
      readonly actorId: string
      readonly displayName: string
      readonly mapId: string
      readonly location: readonly [number, number]
      readonly resumeToken: string
    }[] = []
    for (const player of this.#players.values()) {
      if (player.role !== 'player' || player.banned) continue
      guests.push(
        Object.freeze({
          playerId: player.playerId,
          actorId: player.actorId,
          displayName: player.displayName,
          mapId: player.mapId,
          location: Object.freeze([player.location[0], player.location[1]] as const),
          resumeToken: player.resumeToken,
        }),
      )
    }
    return Object.freeze(guests)
  }

  restoreGuests(
    guests: readonly {
      readonly playerId: string
      readonly actorId: string
      readonly displayName: string
      readonly mapId: string
      readonly location: readonly [number, number]
      readonly resumeToken: string
    }[],
  ): void {
    // Preserve active socket bindings for matching players while restoring saved poses.
    const activeByPlayerId = new Map<string, string>()
    for (const [socketId, player] of this.#bySocketId) {
      if (player.role === 'player') activeByPlayerId.set(player.playerId, socketId)
    }
    for (const [id, player] of [...this.#players.entries()]) {
      if (player.role === 'player') {
        this.#players.delete(id)
        this.#byActorId.delete(player.actorId)
        if (player.socketId) this.#bySocketId.delete(player.socketId)
      }
    }
    let maxSlot = 1
    for (const row of guests) {
      const match = /^pc-(\d+)$/.exec(row.actorId)
      if (match) maxSlot = Math.max(maxSlot, Number(match[1]))
      const boundSocket = activeByPlayerId.get(row.playerId) ?? null
      const restored: PlayerSessionRecord = {
        playerId: row.playerId,
        actorId: row.actorId,
        role: 'player',
        resumeToken: row.resumeToken,
        displayName: row.displayName,
        mapId: row.mapId,
        location: [row.location[0], row.location[1]],
        connected: boundSocket !== null,
        socketId: boundSocket,
        lastCommandId: 0,
        joinedAtMs: Date.now(),
        disconnectedAtMs: boundSocket ? null : Date.now(),
        kicked: false,
        banned: false,
      }
      this.#players.set(restored.playerId, restored)
      this.#byActorId.set(restored.actorId, restored)
      if (boundSocket) this.#bySocketId.set(boundSocket, restored)
    }
    this.#nextGuestSlot = Math.max(this.#nextGuestSlot, maxSlot + 1)
  }
}
