// SPDX-License-Identifier: GPL-3.0-or-later
import {
  DEFAULT_AUDIO_MIXER,
  VoiceLineController,
  effectiveCategoryVolume,
  normalizeAudioMixer,
  positionalSfxVolume,
  type AudioCategory,
  type AudioMixerSettings,
} from '../shared/audio/AudioMixerPolicy'
import type { BetaAudioCueEvent } from '../shared/AuthorityProtocol'

export interface AudioBusBackend {
  unlock(): Promise<void>
  playToneOrBuffer(options: {
    readonly category: AudioCategory
    readonly soundId: string
    readonly gain: number
    readonly pan: number
    readonly url?: string
  }): Promise<boolean>
  setCategoryGain(category: AudioCategory, gain: number): void
  dispose(): void
}

const ALL_CATEGORIES: readonly AudioCategory[] = ['music', 'ambient', 'sfx', 'voice']

function toAudioCategory(cat: BetaAudioCueEvent['category']): AudioCategory {
  return cat === 'ui' ? 'sfx' : cat
}

/**
 * Browser WebAudio backend using per-category GainNodes and StereoPannerNodes.
 * Gracefully degrades when AudioContext is unavailable or an audio file is absent.
 */
export class WebAudioBusBackend implements AudioBusBackend {
  #context: AudioContext | null = null
  #buses = new Map<AudioCategory, GainNode>()
  #buffers = new Map<string, AudioBuffer>()
  #disposed = false

  async unlock(): Promise<void> {
    if (this.#disposed || typeof AudioContext === 'undefined') return
    if (!this.#context) {
      this.#context = new AudioContext()
      for (const category of ALL_CATEGORIES) {
        const gain = this.#context.createGain()
        gain.connect(this.#context.destination)
        this.#buses.set(category, gain)
      }
    }
    if (this.#context.state !== 'running') {
      await this.#context.resume()
    }
  }

  setCategoryGain(category: AudioCategory, gain: number): void {
    const node = this.#buses.get(category)
    if (node && this.#context) {
      node.gain.setValueAtTime(Math.max(0, Math.min(1, gain)), this.#context.currentTime)
    }
  }

  async playToneOrBuffer(options: {
    readonly category: AudioCategory
    readonly soundId: string
    readonly gain: number
    readonly pan: number
    readonly url?: string
  }): Promise<boolean> {
    if (this.#disposed || !this.#context || this.#context.state !== 'running') return false
    const bus = this.#buses.get(options.category)
    if (!bus || !options.url) return false
    try {
      let buffer = this.#buffers.get(options.url)
      if (!buffer) {
        const res = await fetch(options.url)
        if (!res.ok) return false
        const bytes = await res.arrayBuffer()
        if (bytes.byteLength > 16 * 1024 * 1024) return false
        buffer = await this.#context.decodeAudioData(bytes)
        if (this.#buffers.size > 64) {
          const oldest = this.#buffers.keys().next().value
          if (oldest) this.#buffers.delete(oldest)
        }
        this.#buffers.set(options.url, buffer)
      }
      const source = this.#context.createBufferSource()
      const gainNode = this.#context.createGain()
      const panner = this.#context.createStereoPanner()
      source.buffer = buffer
      gainNode.gain.setValueAtTime(Math.max(0, Math.min(1, options.gain)), this.#context.currentTime)
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, options.pan)), this.#context.currentTime)
      source.connect(gainNode)
      gainNode.connect(panner)
      panner.connect(bus)
      source.onended = () => {
        source.disconnect()
        gainNode.disconnect()
        panner.disconnect()
      }
      source.start()
      return true
    } catch {
      return false
    }
  }

  dispose(): void {
    this.#disposed = true
    this.#buffers.clear()
    this.#buses.clear()
    if (this.#context) {
      void this.#context.close().catch(() => {})
      this.#context = null
    }
  }
}

export interface PlayedAudioRecord {
  readonly category: AudioCategory
  readonly soundId: string
  readonly effectiveGain: number
  readonly pan: number
  readonly played: boolean
  readonly fallbackUsed: boolean
}

export default class ClientAudioEngine {
  #mixer: AudioMixerSettings
  readonly #backend: AudioBusBackend
  readonly #voice = new VoiceLineController()
  readonly #urlResolver: (soundId: string) => string | undefined
  readonly #recent: PlayedAudioRecord[] = []
  #listenerTile: readonly [number, number] = [0, 0]
  #unlocked = false

  constructor(options?: {
    readonly backend?: AudioBusBackend
    readonly initialMixer?: AudioMixerSettings
    readonly resolveSoundUrl?: (soundId: string) => string | undefined
  }) {
    this.#backend = options?.backend ?? new WebAudioBusBackend()
    this.#mixer = normalizeAudioMixer(options?.initialMixer ?? DEFAULT_AUDIO_MIXER)
    this.#urlResolver = options?.resolveSoundUrl ?? (() => undefined)
  }

  get mixer(): AudioMixerSettings {
    return this.#mixer
  }

  get activeVoiceLine(): { readonly lineId: string } | null {
    const id = this.#voice.state().activeLineId
    return id ? { lineId: id } : null
  }

  get recentCues(): readonly PlayedAudioRecord[] {
    return Object.freeze([...this.#recent])
  }

  setListenerTile(tile: readonly [number, number]): void {
    this.#listenerTile = [tile[0], tile[1]]
  }

  async unlock(): Promise<void> {
    await this.#backend.unlock()
    this.#unlocked = true
    this.#applyMixerGains()
  }

  updateMixer(patch: Omit<Partial<AudioMixerSettings>, 'categories'> & { readonly categories?: Partial<Record<AudioCategory, number>> }): AudioMixerSettings {
    this.#mixer = normalizeAudioMixer({
      ...this.#mixer,
      ...patch,
      categories: { ...this.#mixer.categories, ...(patch.categories ?? {}) },
    })
    this.#applyMixerGains()
    return this.#mixer
  }

  #applyMixerGains(): void {
    for (const cat of ALL_CATEGORIES) {
      this.#backend.setCategoryGain(cat, effectiveCategoryVolume(this.#mixer, cat))
    }
  }

  async handleCue(cue: BetaAudioCueEvent): Promise<PlayedAudioRecord> {
    const category = toAudioCategory(cue.category)
    let effectiveGain = effectiveCategoryVolume(this.#mixer, category)
    let pan = 0
    if (cue.sourceTile) {
      const dx = cue.sourceTile[0] - this.#listenerTile[0]
      if (category === 'sfx') {
        effectiveGain = positionalSfxVolume(this.#mixer, this.#listenerTile, cue.sourceTile, 25)
      }
      pan = Math.max(-1, Math.min(1, dx / 12))
    }

    const url = this.#urlResolver(cue.soundId)
    if (category === 'voice') {
      const voiceRes = this.#voice.playLine(cue.soundId, Boolean(url))
      let played = false
      if (effectiveGain > 0 && voiceRes.playing && url && this.#unlocked) {
        played = await this.#backend.playToneOrBuffer({ category: 'voice', soundId: cue.soundId, gain: effectiveGain, pan, url })
      }
      const record: PlayedAudioRecord = {
        category: 'voice',
        soundId: cue.soundId,
        effectiveGain,
        pan,
        played,
        fallbackUsed: !voiceRes.playing || !played,
      }
      this.#recordCue(record)
      return record
    }

    let played = false
    if (effectiveGain > 0 && url && this.#unlocked) {
      played = await this.#backend.playToneOrBuffer({ category, soundId: cue.soundId, gain: effectiveGain, pan, url })
    }
    const record: PlayedAudioRecord = {
      category,
      soundId: cue.soundId,
      effectiveGain,
      pan,
      played,
      fallbackUsed: !played,
    }
    this.#recordCue(record)
    return record
  }

  #recordCue(record: PlayedAudioRecord): void {
    this.#recent.push(record)
    if (this.#recent.length > 40) this.#recent.shift()
  }

  dispose(): void {
    const active = this.#voice.state().activeLineId
    if (active) this.#voice.finishLine(active)
    this.#backend.dispose()
  }
}
