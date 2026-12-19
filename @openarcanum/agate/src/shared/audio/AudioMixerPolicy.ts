// SPDX-License-Identifier: GPL-3.0-or-later

export type AudioCategory = 'music' | 'ambient' | 'sfx' | 'voice'

export interface AudioMixerSettings {
  readonly masterVolume: number // 0..1
  readonly muted: boolean
  readonly categories: Readonly<Record<AudioCategory, number>> // 0..1 each
}

export const DEFAULT_AUDIO_MIXER: AudioMixerSettings = Object.freeze({
  masterVolume: 0.85,
  muted: false,
  categories: Object.freeze({ music: 0.75, ambient: 0.8, sfx: 0.9, voice: 1.0 }),
})

const clamp01 = (value: number): number => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0)

export function normalizeAudioMixer(
  input: Omit<Partial<AudioMixerSettings>, 'categories'> & {
    readonly categories?: Partial<Record<AudioCategory, number>>
  },
): AudioMixerSettings {
  return Object.freeze({
    masterVolume: clamp01(input.masterVolume ?? DEFAULT_AUDIO_MIXER.masterVolume),
    muted: Boolean(input.muted ?? DEFAULT_AUDIO_MIXER.muted),
    categories: Object.freeze({
      music: clamp01(input.categories?.music ?? DEFAULT_AUDIO_MIXER.categories.music),
      ambient: clamp01(input.categories?.ambient ?? DEFAULT_AUDIO_MIXER.categories.ambient),
      sfx: clamp01(input.categories?.sfx ?? DEFAULT_AUDIO_MIXER.categories.sfx),
      voice: clamp01(input.categories?.voice ?? DEFAULT_AUDIO_MIXER.categories.voice),
    }),
  })
}

export function effectiveCategoryVolume(settings: AudioMixerSettings, category: AudioCategory): number {
  if (settings.muted) return 0
  return Number((settings.masterVolume * settings.categories[category]).toFixed(4))
}

/** Computes linear-rolloff positional audio volume for a world SFX event. */
export function positionalSfxVolume(
  settings: AudioMixerSettings,
  listenerLocation: readonly [number, number],
  sourceLocation: readonly [number, number],
  maxHearingTiles = 25,
): number {
  const base = effectiveCategoryVolume(settings, 'sfx')
  if (base <= 0) return 0
  const dist = Math.hypot(sourceLocation[0] - listenerLocation[0], sourceLocation[1] - listenerLocation[1])
  if (dist >= maxHearingTiles) return 0
  return Number((base * (1 - dist / maxHearingTiles)).toFixed(4))
}

export interface VoicePlaybackQueueState {
  readonly activeLineId: string | null
  readonly interruptedCount: number
  readonly missingAssetFallbacks: readonly string[]
}

/**
 * Browser-safe voiced dialogue queue controller (F43): handles clean voice
 * interruption on fast reply advance and records missing-asset fallbacks
 * without throwing renderer exceptions.
 */
export class VoiceLineController {
  #activeLineId: string | null = null
  #interruptedCount = 0
  readonly #missing: string[] = []

  playLine(
    lineId: string,
    assetAvailable: boolean,
  ): { readonly playing: boolean; readonly interruptedPrevious: boolean } {
    const interruptedPrevious = this.#activeLineId !== null && this.#activeLineId !== lineId
    if (interruptedPrevious) this.#interruptedCount += 1
    if (!assetAvailable) {
      this.#activeLineId = null
      if (!this.#missing.includes(lineId)) this.#missing.push(lineId)
      return Object.freeze({ playing: false, interruptedPrevious })
    }
    this.#activeLineId = lineId
    return Object.freeze({ playing: true, interruptedPrevious })
  }

  finishLine(lineId: string): void {
    if (this.#activeLineId === lineId) this.#activeLineId = null
  }

  state(): VoicePlaybackQueueState {
    return Object.freeze({
      activeLineId: this.#activeLineId,
      interruptedCount: this.#interruptedCount,
      missingAssetFallbacks: Object.freeze([...this.#missing]),
    })
  }
}
