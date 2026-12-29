// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  BetaAudioCueEvent,
  BetaEpilogueSnapshot,
  GameplaySnapshot,
  BetaWorldTargetInfo,
  CalledShotZoneKind,
  CombatModeKind,
} from '../shared/AuthorityProtocol'
import { ALL_COLLEGE_SPELLS, MAGICK_COLLEGES, type MagickCollegeId } from '../shared/magic/MagickCollegesMatrix'
import { ALL_SCHEMATICS, TECH_DISCIPLINES } from '../shared/magic/TechDisciplinesAndCrafting'
import {
  CHARACTER_BACKGROUNDS,
  CHARACTER_PRESETS,
  STARTING_SHOP_CATALOG,
} from '../shared/character/CharacterBackgrounds'
import { AUTO_LEVEL_SCHEMES } from '../shared/character/SkillTrainingAndSchemes'
import type { AudioCategory, AudioMixerSettings } from '../shared/audio/AudioMixerPolicy'
import MultiplayerClientSession from './MultiplayerClientSession'
import ClientAudioEngine from './ClientAudioEngine'

export type ArcanumWindowId =
  | 'none'
  | 'character'
  | 'inventory'
  | 'spells'
  | 'schematics'
  | 'records'
  | 'merchant'
  | 'dialogue'
  | 'overland'
  | 'rest'
  | 'saves'
  | 'party'
  | 'audio'
  | 'epilogue'

export type LobbyMode = 'singleplayer' | 'host' | 'join'

export interface LobbyConfig {
  readonly mode: LobbyMode
  readonly displayName: string
  readonly serverUrl: string
  readonly bindHost: string
  readonly port: number
  readonly maxPlayers: number
  readonly serverName: string
  readonly password: string
  readonly asObserver: boolean
}

export interface HotbarSlotEntry {
  readonly slotIndex: number
  readonly kind: 'empty' | 'spell' | 'schematic' | 'item' | 'skill'
  readonly targetId: string | null
  readonly label: string
}

export interface VialGaugeView {
  readonly current: number
  readonly max: number
  readonly fillPercent: number
}

export interface ArcanumHudViewModel {
  readonly activeWindow: ArcanumWindowId
  readonly selectedTarget: BetaWorldTargetInfo | null
  readonly healthVial: VialGaugeView
  readonly fatigueVial: VialGaugeView
  readonly aptitude: number
  readonly aptitudeDialPercent: number
  readonly aptitudeLabel: string
  readonly combatMode: CombatModeKind
  readonly inTurnBasedCombat: boolean
  readonly activeTurnActorId: string | null
  readonly remainingAp: number
  readonly maxAp: number
  readonly apPips: readonly { readonly index: number; readonly filled: boolean }[]
  readonly calledShot: CalledShotZoneKind
  readonly prowling: boolean
  readonly clockText: string
  readonly daylightLabel: string
  readonly shopsOpen: boolean
  readonly hotbar: readonly HotbarSlotEntry[]
  readonly snapshot: GameplaySnapshot | null
  readonly epilogue: BetaEpilogueSnapshot | null
  readonly audioMixer: AudioMixerSettings
  readonly statusMessage: string
}

export function validateLobbyConfig(
  input: Partial<LobbyConfig>,
): { readonly ok: true; readonly config: LobbyConfig } | { readonly ok: false; readonly message: string } {
  const mode: LobbyMode = input.mode === 'host' || input.mode === 'join' ? input.mode : 'singleplayer'
  const displayName = (input.displayName ?? 'Living One').trim().slice(0, 32) || 'Living One'
  const bindHost = (input.bindHost ?? '0.0.0.0').trim() || '127.0.0.1'
  const port = typeof input.port === 'number' && Number.isSafeInteger(input.port) ? input.port : 7777
  const maxPlayers =
    typeof input.maxPlayers === 'number' && Number.isSafeInteger(input.maxPlayers) ? input.maxPlayers : 4
  const serverName = (input.serverName ?? 'OpenArcanum Co-op').trim().slice(0, 48) || 'OpenArcanum Co-op'
  const password = (input.password ?? '').slice(0, 64)
  const serverUrl = (input.serverUrl ?? 'http://127.0.0.1:7777').trim()
  const asObserver = input.asObserver === true

  if (mode === 'host') {
    if (port < 1024 || port > 65535) return { ok: false, message: 'Host port must be between 1024 and 65535' }
    if (maxPlayers < 2 || maxPlayers > 16) return { ok: false, message: 'Co-op max players must be between 2 and 16' }
  }
  if (mode === 'join') {
    if (!/^https?:\/\/[^/\s]+/i.test(serverUrl)) {
      return { ok: false, message: 'Server URL must start with http:// or https://' }
    }
  }
  return {
    ok: true,
    config: Object.freeze({
      mode,
      displayName,
      serverUrl,
      bindHost,
      port,
      maxPlayers,
      serverName,
      password,
      asObserver,
    }),
  }
}

export type HudHotkeyAction =
  | { readonly kind: 'hotbar'; readonly slotIndex: number }
  | { readonly kind: 'cycle-combat-mode' }
  | { readonly kind: 'end-turn' }
  | { readonly kind: 'toggle-run' }
  | { readonly kind: 'toggle-window'; readonly windowId: ArcanumWindowId }
  | { readonly kind: 'quicksave' }
  | { readonly kind: 'quickload' }
  | { readonly kind: 'toggle-presentation-preset' }
  | { readonly kind: 'close-window' }

export function resolveHotkeyAction(
  key: string,
  options: {
    readonly ctrlKey?: boolean
    readonly altKey?: boolean
    readonly metaKey?: boolean
    readonly inTurnBasedCombat?: boolean
  } = {},
): HudHotkeyAction | null {
  if (options.ctrlKey || options.altKey || options.metaKey) return null
  if (key >= '1' && key <= '9') return { kind: 'hotbar', slotIndex: Number(key) - 1 }
  if (key === '0') return { kind: 'hotbar', slotIndex: 9 }
  if (key === ' ') return { kind: 'cycle-combat-mode' }
  if (key === 'Enter' && options.inTurnBasedCombat) return { kind: 'end-turn' }
  if (key === 'F7') return { kind: 'quicksave' }
  if (key === 'F8') return { kind: 'quickload' }
  if (key === 'F9' || key === 'F11') return { kind: 'toggle-presentation-preset' }
  if (key === 'Escape') return { kind: 'close-window' }
  switch (key.toLowerCase()) {
    case 'i':
      return { kind: 'toggle-window', windowId: 'inventory' }
    case 'c':
      return { kind: 'toggle-window', windowId: 'character' }
    case 's':
      return { kind: 'toggle-window', windowId: 'spells' }
    case 't':
      return { kind: 'toggle-window', windowId: 'schematics' }
    case 'w':
    case 'm':
      return { kind: 'toggle-window', windowId: 'overland' }
    case 'r':
      return { kind: 'toggle-run' }
    case 'z':
      return { kind: 'toggle-window', windowId: 'rest' }
    case 'l':
      return { kind: 'toggle-window', windowId: 'records' }
    case 'p':
      return { kind: 'toggle-window', windowId: 'party' }
    case 'o':
      return { kind: 'toggle-window', windowId: 'saves' }
    default:
      return null
  }
}

/**
 * Framework-agnostic view-model controller for the authentic original Arcanum UI.
 * Works identically in Ember, React, or headless tests without Node APIs.
 */
export default class ArcanumHudController {
  readonly session: MultiplayerClientSession
  readonly audio: ClientAudioEngine
  #activeWindow: ArcanumWindowId = 'none'
  #selectedTarget: BetaWorldTargetInfo | null = null
  #calledShot: CalledShotZoneKind = 'none'
  #snapshot: GameplaySnapshot | null = null
  #epilogue: BetaEpilogueSnapshot | null = null
  #statusMessage = 'Ready in Arcanum.'
  readonly #hotbar: HotbarSlotEntry[]
  #cachedViewModel: ArcanumHudViewModel | null = null
  #cachedAudioMixerRef: AudioMixerSettings | null = null

  constructor(options?: {
    readonly session?: MultiplayerClientSession
    readonly audio?: ClientAudioEngine
  }) {
    this.session = options?.session ?? new MultiplayerClientSession()
    this.audio = options?.audio ?? new ClientAudioEngine()
    this.#hotbar = Array.from({ length: 10 }, (_, i) => ({
      slotIndex: i,
      kind: 'empty' as const,
      targetId: null,
      label: `${(i + 1) % 10}`,
    }))
  }

  static get catalogs() {
    return Object.freeze({
      backgrounds: CHARACTER_BACKGROUNDS,
      presets: CHARACTER_PRESETS,
      startingShop: STARTING_SHOP_CATALOG,
      autoLevelSchemes: AUTO_LEVEL_SCHEMES,
      colleges: MAGICK_COLLEGES,
      spells: ALL_COLLEGE_SPELLS,
      disciplines: TECH_DISCIPLINES,
      schematics: ALL_SCHEMATICS,
    })
  }

  spellsForCollege(college: MagickCollegeId) {
    return ALL_COLLEGE_SPELLS.filter(s => s.college === college)
  }

  toggleWindow(windowId: ArcanumWindowId): ArcanumWindowId {
    this.#activeWindow = this.#activeWindow === windowId ? 'none' : windowId
    this.#cachedViewModel = null
    return this.#activeWindow
  }

  openWindow(windowId: ArcanumWindowId): void {
    if (this.#activeWindow !== windowId) {
      this.#activeWindow = windowId
      this.#cachedViewModel = null
    }
  }

  closeWindows(): void {
    if (this.#activeWindow !== 'none') {
      this.#activeWindow = 'none'
      this.#cachedViewModel = null
    }
  }

  setCalledShot(zone: CalledShotZoneKind): void {
    if (this.#calledShot !== zone) {
      this.#calledShot = zone
      this.#cachedViewModel = null
    }
  }

  setSelectedTarget(target: BetaWorldTargetInfo | null): void {
    if (this.#selectedTarget !== target) {
      this.#selectedTarget = target
      this.#cachedViewModel = null
    }
  }

  assignHotbarSlot(slotIndex: number, entry: Omit<HotbarSlotEntry, 'slotIndex'>): void {
    if (!Number.isSafeInteger(slotIndex) || slotIndex < 0 || slotIndex > 9) return
    this.#hotbar[slotIndex] = Object.freeze({ slotIndex, ...entry })
    this.#cachedViewModel = null
  }

  clearHotbarSlot(slotIndex: number): void {
    if (!Number.isSafeInteger(slotIndex) || slotIndex < 0 || slotIndex > 9) return
    this.#hotbar[slotIndex] = Object.freeze({
      slotIndex,
      kind: 'empty',
      targetId: null,
      label: `${(slotIndex + 1) % 10}`,
    })
    this.#cachedViewModel = null
  }

  applySnapshot(snapshot: GameplaySnapshot, statusMessage?: string): void {
    this.#snapshot = snapshot
    if (snapshot.epilogue) {
      this.#epilogue = snapshot.epilogue
      this.#activeWindow = 'epilogue'
    } else if (snapshot.activeDialogue) {
      this.#activeWindow = 'dialogue'
    } else if (this.#activeWindow === 'dialogue') {
      this.#activeWindow = 'none'
    }
    if (statusMessage) this.#statusMessage = statusMessage
    this.#cachedViewModel = null
  }

  applyEpilogue(epilogue: BetaEpilogueSnapshot): void {
    this.#epilogue = epilogue
    this.#activeWindow = 'epilogue'
    this.#statusMessage = `Campaign Epilogue: ${epilogue.title}`
    this.#cachedViewModel = null
  }

  async receiveAudioCue(cue: BetaAudioCueEvent) {
    return this.audio.handleCue(cue)
  }

  updateAudioMixer(
    patch: Omit<Partial<AudioMixerSettings>, 'categories'> & {
      readonly categories?: Partial<Record<AudioCategory, number>>
    },
  ): AudioMixerSettings {
    const next = this.audio.updateMixer(patch)
    this.session.updateAudio(next)
    this.#cachedViewModel = null
    return next
  }

  setStatus(message: string): void {
    if (this.#statusMessage !== message) {
      this.#statusMessage = message
      this.#cachedViewModel = null
    }
  }

  get viewModel(): ArcanumHudViewModel {
    const curMixer = this.audio.mixer
    if (this.#cachedViewModel !== null && this.#cachedAudioMixerRef === curMixer) {
      return this.#cachedViewModel
    }
    const snap = this.#snapshot
    const actor = snap?.actor
    const hp = actor?.hitPoints ?? 40
    const maxHp = Math.max(1, actor?.maxHitPoints ?? 40)
    const fatigue = actor?.fatiguePoints ?? 40
    const maxFatigue = Math.max(1, actor?.maxFatigue ?? 40)
    const aptitude = actor?.aptitude ?? 0
    const aptitudeDialPercent = Math.round(((aptitude + 100) / 200) * 100)
    const aptitudeLabel =
      aptitude >= 10 ? `Magick +${aptitude}` : aptitude <= -10 ? `Tech ${Math.abs(aptitude)}` : 'Neutral 0'

    const combat = snap?.combat
    const remainingAp = combat?.remainingAp ?? 0
    const maxAp = Math.min(24, Math.max(0, combat?.maxAp ?? 0))
    const apPips =
      maxAp === 0
        ? EMPTY_AP_PIPS
        : Array.from({ length: maxAp }, (_, index) => Object.freeze({ index, filled: index < remainingAp }))

    const wc = snap?.worldClock
    const hourStr = String(wc?.hour ?? 10).padStart(2, '0')
    const minStr = String(wc?.minute ?? 0).padStart(2, '0')
    const clockText = `Day ${wc?.day ?? 1}, 1885 · ${hourStr}:${minStr}`
    const ambient = wc?.ambientLight ?? 100
    const daylightLabel = ambient >= 75 ? 'Daylight' : ambient >= 40 ? 'Dusk / Dawn' : 'Night'

    this.#cachedAudioMixerRef = curMixer
    this.#cachedViewModel = Object.freeze({
      activeWindow: this.#activeWindow,
      selectedTarget: this.#selectedTarget,
      healthVial: Object.freeze({
        current: hp,
        max: maxHp,
        fillPercent: Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100))),
      }),
      fatigueVial: Object.freeze({
        current: fatigue,
        max: maxFatigue,
        fillPercent: Math.max(0, Math.min(100, Math.round((fatigue / maxFatigue) * 100))),
      }),
      aptitude,
      aptitudeDialPercent,
      aptitudeLabel,
      combatMode: combat?.mode ?? 'realtime',
      inTurnBasedCombat: Boolean(combat?.active && combat.mode !== 'realtime'),
      activeTurnActorId: combat?.activeActorId ?? null,
      remainingAp,
      maxAp,
      apPips: apPips === EMPTY_AP_PIPS ? EMPTY_AP_PIPS : Object.freeze(apPips),
      calledShot: this.#calledShot,
      prowling: actor?.prowling ?? false,
      clockText,
      daylightLabel,
      shopsOpen: wc?.shopsOpen ?? true,
      hotbar: Object.freeze([...this.#hotbar]),
      snapshot: snap,
      epilogue: this.#epilogue,
      audioMixer: curMixer,
      statusMessage: this.#statusMessage,
    })
    return this.#cachedViewModel
  }
}

const EMPTY_AP_PIPS: readonly { readonly index: number; readonly filled: boolean }[] = Object.freeze([])
