// SPDX-License-Identifier: GPL-3.0-or-later
import { DEFAULT_AUDIO_MIXER, normalizeAudioMixer, type AudioMixerSettings } from '../shared/audio/AudioMixerPolicy'

export interface MultiplayerConnectionConfig {
  readonly url: string
  readonly displayName: string
  readonly role: 'owner' | 'player' | 'observer'
  readonly token?: string
  readonly password?: string
  readonly resumeToken?: string
  readonly manifestHash?: string
}

export interface ClientChatEntry {
  readonly id: number
  readonly senderId: string
  readonly senderName: string
  readonly channel: 'party' | 'global' | 'system'
  readonly text: string
  readonly sentAt: string
}

export interface ClientPlayerRosterRow {
  readonly playerId: string
  readonly actorId: string
  readonly displayName: string
  readonly role: 'owner' | 'player'
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly connected: boolean
}

export interface ClientSaveSlotRow {
  readonly slot: string
  readonly bytes: number
  readonly savedAt: string | null
  readonly modifiedMs: number
  readonly version: number | null
  readonly mapId: string | null
}

/**
 * Browser-safe client state model for Beta multiplayer lobby, chat, multi-slot
 * save manager, and audio mixer controls. Contains zero Node/Electron APIs so
 * it runs safely inside the sandboxed Electron renderer.
 */
export default class MultiplayerClientSession {
  #players: readonly ClientPlayerRosterRow[] = Object.freeze([])
  #chatLog: ClientChatEntry[] = []
  #saveSlots: readonly ClientSaveSlotRow[] = Object.freeze([])
  #audio: AudioMixerSettings = DEFAULT_AUDIO_MIXER
  #resumeToken: string | null = null
  #localActorId: string | null = null

  get players(): readonly ClientPlayerRosterRow[] {
    return this.#players
  }
  get chatLog(): readonly ClientChatEntry[] {
    return Object.freeze([...this.#chatLog])
  }
  get saveSlots(): readonly ClientSaveSlotRow[] {
    return this.#saveSlots
  }
  get audio(): AudioMixerSettings {
    return this.#audio
  }
  get resumeToken(): string | null {
    return this.#resumeToken
  }
  get localActorId(): string | null {
    return this.#localActorId
  }

  applyJoinAck(ack: {
    readonly actorId: string
    readonly resumeToken?: string
    readonly chatHistory?: readonly ClientChatEntry[]
    readonly snapshot?: { readonly players?: readonly ClientPlayerRosterRow[] }
  }): void {
    this.#localActorId = ack.actorId
    if (ack.resumeToken) this.#resumeToken = ack.resumeToken
    if (ack.chatHistory) this.#chatLog = [...ack.chatHistory].slice(-100)
    if (ack.snapshot?.players) this.#players = Object.freeze([...ack.snapshot.players])
  }

  applySnapshot(snapshot: { readonly players?: readonly ClientPlayerRosterRow[] }): void {
    if (snapshot.players) this.#players = Object.freeze([...snapshot.players])
  }

  appendChat(entry: ClientChatEntry): void {
    if (this.#chatLog.some(existing => existing.id === entry.id)) return
    this.#chatLog.push(entry)
    if (this.#chatLog.length > 100) this.#chatLog.splice(0, this.#chatLog.length - 100)
  }

  setSaveSlots(slots: readonly ClientSaveSlotRow[]): void {
    this.#saveSlots = Object.freeze([...slots])
  }

  updateAudio(patch: Parameters<typeof normalizeAudioMixer>[0]): AudioMixerSettings {
    this.#audio = normalizeAudioMixer({
      masterVolume: patch.masterVolume ?? this.#audio.masterVolume,
      muted: patch.muted ?? this.#audio.muted,
      categories: { ...this.#audio.categories, ...(patch.categories ?? {}) },
    })
    return this.#audio
  }
}
