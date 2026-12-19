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

  synthesizeProceduralCue(options: {
    readonly category: AudioCategory
    readonly soundId: string
    readonly gain: number
    readonly pan: number
  }): boolean {
    if (this.#disposed || !this.#context || this.#context.state !== 'running') return false
    const bus = this.#buses.get(options.category)
    if (!bus || options.gain <= 0) return false
    try {
      const ctx = this.#context
      const now = ctx.currentTime
      const sid = options.soundId.toLowerCase()
      const spec: {
        readonly freqs: readonly number[]
        readonly type: OscillatorType
        readonly durSec: number
        readonly amp: number
      } =
        sid.includes('levelup') || sid.includes('victory')
          ? { freqs: [392, 493.88, 587.33], type: 'triangle', durSec: 0.34, amp: 0.16 }
          : sid.includes('fate')
            ? { freqs: [440, 554.37, 659.25], type: 'sine', durSec: 0.32, amp: 0.15 }
            : sid.includes('spell') || sid.includes('resurrect') || sid.includes('heal')
              ? { freqs: [523.25, 659.25], type: 'sine', durSec: 0.26, amp: 0.13 }
              : sid.includes('train')
                ? { freqs: [146.83, 220], type: 'sawtooth', durSec: 0.38, amp: 0.09 }
                : sid.includes('ship')
                  ? { freqs: [110, 164.81], type: 'triangle', durSec: 0.42, amp: 0.11 }
                  : sid.includes('repair') || sid.includes('door')
                    ? { freqs: [261.63, 196], type: 'square', durSec: 0.12, amp: 0.08 }
                    : { freqs: [329.63], type: 'triangle', durSec: 0.08, amp: 0.08 }
      const panner = ctx.createStereoPanner()
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, options.pan)), now)
      panner.connect(bus)
      spec.freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        const t0 = now + idx * 0.055
        const t1 = t0 + spec.durSec
        osc.type = spec.type
        osc.frequency.setValueAtTime(freq, t0)
        const peak = Math.max(0.001, Math.min(0.35, options.gain * spec.amp))
        g.gain.setValueAtTime(0.0001, t0)
        g.gain.exponentialRampToValueAtTime(peak, t0 + 0.015)
        g.gain.exponentialRampToValueAtTime(0.0001, t1)
        osc.connect(g)
        g.connect(panner)
        osc.start(t0)
        osc.stop(t1 + 0.01)
      })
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

  updateMixer(
    patch: Omit<Partial<AudioMixerSettings>, 'categories'> & {
      readonly categories?: Partial<Record<AudioCategory, number>>
    },
  ): AudioMixerSettings {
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
        played = await this.#backend.playToneOrBuffer({
          category: 'voice',
          soundId: cue.soundId,
          gain: effectiveGain,
          pan,
          url,
        })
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
    if (!played && effectiveGain > 0 && this.#unlocked && this.#backend instanceof WebAudioBusBackend) {
      this.#backend.synthesizeProceduralCue({ category, soundId: cue.soundId, gain: effectiveGain, pan })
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
