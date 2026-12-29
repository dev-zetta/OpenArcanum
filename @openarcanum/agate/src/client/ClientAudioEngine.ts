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

export type AcousticZoneKind = 'outdoor-street' | 'wooden-interior' | 'stone-mansion' | 'cave-sewer'

export function inferAcousticZoneFromArea(areaOrMapName: string, isUnderground = false): AcousticZoneKind {
  const norm = areaOrMapName.trim().toLowerCase()
  if (
    isUnderground ||
    /cave|mine|sewer|crypt|pit|catacomb|tunnel|dungeon|dredge|clan|bmc|void|lair|tomb|ruin/i.test(norm)
  ) {
    return 'cave-sewer'
  }
  if (/mansion|castle|palace|temple|cathedral|hall|museum|university|factory|station|bank|prison/i.test(norm)) {
    return 'stone-mansion'
  }
  if (/inn|tavern|shop|store|pub|house|cottage|cabin|shack|office|bar|parlor|clinic|herbalist/i.test(norm)) {
    return 'wooden-interior'
  }
  return 'outdoor-street'
}

export interface AudioBusBackend {
  unlock(): Promise<void>
  setSpatialReverb?(options: { readonly enabled: boolean; readonly zone: AcousticZoneKind }): void
  playToneOrBuffer(options: {
    readonly category: AudioCategory
    readonly soundId: string
    readonly gain: number
    readonly pan: number
    readonly url?: string
  }): Promise<boolean>
  playLoopingTrack?(options: {
    readonly category: 'music' | 'ambient'
    readonly soundId: string
    readonly gain: number
    readonly url?: string
  }): Promise<boolean>
  stopLoopingTrack?(category: 'music' | 'ambient'): void
  stopVoice?(): void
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
  #activeLoops = new Map<
    'music' | 'ambient',
    { readonly soundId: string; readonly stop: () => void; readonly setGain?: (gain: number) => void }
  >()
  #activeVoiceStop: (() => void) | null = null
  #convolver: ConvolverNode | null = null
  #reverbWetGain: GainNode | null = null
  #impulseCache = new Map<AcousticZoneKind, AudioBuffer>()
  #reverbEnabled = true
  #convolverConnected = false
  #acousticZone: AcousticZoneKind = 'outdoor-street'
  #disposed = false

  async unlock(): Promise<void> {
    if (this.#disposed || typeof AudioContext === 'undefined') return
    if (!this.#context) {
      this.#context = new AudioContext()
      this.#convolver = this.#context.createConvolver()
      this.#reverbWetGain = this.#context.createGain()
      this.#convolver.connect(this.#reverbWetGain)
      this.#reverbWetGain.connect(this.#context.destination)
      for (const category of ALL_CATEGORIES) {
        const gain = this.#context.createGain()
        gain.connect(this.#context.destination)
        this.#buses.set(category, gain)
      }
      this.#syncReverbImpulse()
    }
    if (this.#context.state !== 'running') {
      await this.#context.resume()
    }
  }

  setSpatialReverb(options: { readonly enabled: boolean; readonly zone: AcousticZoneKind }): void {
    const changed = this.#reverbEnabled !== options.enabled || this.#acousticZone !== options.zone
    this.#reverbEnabled = options.enabled
    this.#acousticZone = options.zone
    if (changed) this.#syncReverbImpulse()
  }

  #syncReverbImpulse(): void {
    if (!this.#context || !this.#convolver || !this.#reverbWetGain) return
    const zoneSpecs: Record<AcousticZoneKind, { readonly decaySec: number; readonly wet: number; readonly damp: number }> = {
      'outdoor-street': { decaySec: 0.36, wet: 0.08, damp: 0.45 },
      'wooden-interior': { decaySec: 0.65, wet: 0.16, damp: 0.62 },
      'stone-mansion': { decaySec: 1.25, wet: 0.25, damp: 0.48 },
      'cave-sewer': { decaySec: 2.05, wet: 0.36, damp: 0.35 },
    }
    const spec = zoneSpecs[this.#acousticZone]
    const wetTarget = this.#reverbEnabled ? spec.wet : 0
    this.#reverbWetGain.gain.setValueAtTime(wetTarget, this.#context.currentTime)
    if (!this.#reverbEnabled) {
      if (this.#convolverConnected) {
        for (const cat of ['sfx', 'voice'] as const) {
          const bus = this.#buses.get(cat)
          if (bus) {
            try {
              bus.disconnect(this.#convolver)
            } catch {
              /* ignore if not connected */
            }
          }
        }
        this.#convolverConnected = false
      }
      return
    }
    if (!this.#convolverConnected) {
      for (const cat of ['sfx', 'voice'] as const) {
        this.#buses.get(cat)?.connect(this.#convolver)
      }
      this.#convolverConnected = true
    }

    let buf = this.#impulseCache.get(this.#acousticZone)
    if (!buf) {
      const rate = this.#context.sampleRate || 44100
      const len = Math.max(256, Math.floor(rate * spec.decaySec))
      buf = this.#context.createBuffer(2, len, rate)
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch)
        let lp = 0
        let seed = (ch + 1) * 0x6d2b79f5
        for (let i = 0; i < len; i++) {
          seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0
          const white = ((seed >>> 0) / 0xffffffff) * 2 - 1
          lp = lp * spec.damp + white * (1 - spec.damp)
          const t = i / len
          const env = Math.pow(1 - t, 2.6)
          data[i] = lp * env
        }
      }
      this.#impulseCache.set(this.#acousticZone, buf)
    }
    if (this.#convolver.buffer !== buf) {
      this.#convolver.buffer = buf
    }
  }

  setCategoryGain(category: AudioCategory, gain: number): void {
    const clamped = Math.max(0, Math.min(1, gain))
    const node = this.#buses.get(category)
    if (node && this.#context) {
      node.gain.setValueAtTime(clamped, this.#context.currentTime)
    }
    if (category === 'music' || category === 'ambient') {
      this.#activeLoops.get(category)?.setGain?.(clamped)
    }
  }

  stopVoice(): void {
    if (this.#activeVoiceStop) {
      const stopFn = this.#activeVoiceStop
      this.#activeVoiceStop = null
      stopFn()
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
      if (options.category === 'voice') {
        // Arcanum.exe 0x005688d0 -> 0x005689b0: stop any active speech stream before starting the next line.
        this.stopVoice()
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
      let cleaned = false
      const cleanup = () => {
        if (cleaned) return
        cleaned = true
        try {
          source.disconnect()
          gainNode.disconnect()
          panner.disconnect()
        } catch {}
      }
      if (options.category === 'voice') {
        const stopThisVoice = () => {
          try {
            source.stop()
          } catch {}
          cleanup()
        }
        this.#activeVoiceStop = stopThisVoice
        source.onended = () => {
          if (this.#activeVoiceStop === stopThisVoice) {
            this.#activeVoiceStop = null
          }
          cleanup()
        }
      } else {
        source.onended = cleanup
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
        sid.includes('levelup') || sid.includes('victory') || sid.includes('mastery')
          ? { freqs: [392, 493.88, 587.33, 783.99], type: 'triangle', durSec: 0.34, amp: 0.14 }
          : sid.includes('fate') || sid.includes('reputation')
            ? { freqs: [440, 554.37, 659.25], type: 'sine', durSec: 0.32, amp: 0.13 }
            : sid.includes('spell') || sid.includes('resurrect') || sid.includes('heal') || sid.includes('summon')
              ? { freqs: [523.25, 659.25, 783.99], type: 'sine', durSec: 0.26, amp: 0.12 }
              : sid.includes('gold') || sid.includes('coin')
                ? { freqs: [1318.5, 1760], type: 'sine', durSec: 0.11, amp: 0.1 }
                : sid.includes('guard-alert') || sid.includes('alarm')
                  ? { freqs: [311.13, 233.08], type: 'sawtooth', durSec: 0.22, amp: 0.09 }
                  : sid.includes('melee') || sid.includes('crit') || sid.includes('gun') || sid.includes('explos')
                    ? { freqs: [155.56, 98], type: 'triangle', durSec: 0.14, amp: 0.14 }
                    : sid.includes('clockwork') || sid.includes('salve') || sid.includes('trap')
                      ? { freqs: [293.66, 369.99], type: 'triangle', durSec: 0.16, amp: 0.1 }
                      : sid.includes('train')
                        ? { freqs: [146.83, 220], type: 'sawtooth', durSec: 0.38, amp: 0.09 }
                        : sid.includes('ship')
                          ? { freqs: [110, 164.81], type: 'triangle', durSec: 0.42, amp: 0.11 }
                          : sid.includes('repair') || sid.includes('door') || sid.includes('lock')
                            ? { freqs: [261.63, 196], type: 'square', durSec: 0.12, amp: 0.08 }
                            : { freqs: [329.63], type: 'triangle', durSec: 0.07, amp: 0.07 }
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

  async playLoopingTrack(options: {
    readonly category: 'music' | 'ambient'
    readonly soundId: string
    readonly gain: number
    readonly url?: string
  }): Promise<boolean> {
    if (this.#disposed || !this.#context || this.#context.state !== 'running') return false
    const bus = this.#buses.get(options.category)
    if (!bus || options.gain <= 0) return false
    const existing = this.#activeLoops.get(options.category)
    if (existing?.soundId === options.soundId) return true
    this.stopLoopingTrack(options.category)

    if (options.url) {
      // Stream looping music/ambient tracks via HTMLAudioElement to avoid blocking
      // main-thread decodeAudioData on large 20-30 MiB retail .wav soundtrack files.
      if (typeof Audio !== 'undefined') {
        try {
          const el = new Audio(options.url)
          el.loop = true
          el.volume = Math.max(0, Math.min(1, options.gain))
          const playPromise = el.play()
          if (playPromise && typeof playPromise.catch === 'function') {
            void playPromise.catch(() => {})
          }
          this.#activeLoops.set(options.category, {
            soundId: options.soundId,
            setGain: nextGain => {
              try {
                el.volume = Math.max(0, Math.min(1, nextGain))
              } catch {}
            },
            stop: () => {
              try {
                el.pause()
                el.currentTime = 0
                el.src = ''
              } catch {}
            },
          })
          return true
        } catch {
          // Fall through to WebAudio procedural pad
        }
      }
    }

    // Subtle procedural Arcanum-style chamber string drone when no external track file is mounted
    try {
      const ctx = this.#context
      const now = ctx.currentTime
      const sid = options.soundId.toLowerCase()
      const chord = sid.includes('void')
        ? [110, 130.81, 164.81]
        : sid.includes('tarant')
          ? [146.83, 220, 261.63]
          : sid.includes('caladon')
            ? [164.81, 246.94, 329.63]
            : [130.81, 196, 246.94]
      const oscs: OscillatorNode[] = []
      const loopGain = ctx.createGain()
      loopGain.gain.setValueAtTime(0.0001, now)
      loopGain.gain.linearRampToValueAtTime(Math.max(0.002, Math.min(0.04, options.gain * 0.035)), now + 0.6)
      loopGain.connect(bus)
      for (const freq of chord) {
        const osc = ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, now)
        osc.connect(loopGain)
        osc.start(now)
        oscs.push(osc)
      }
      this.#activeLoops.set(options.category, {
        soundId: options.soundId,
        stop: () => {
          for (const osc of oscs) {
            try {
              osc.stop()
              osc.disconnect()
            } catch {}
          }
          try {
            loopGain.disconnect()
          } catch {}
        },
      })
      return true
    } catch {
      return false
    }
  }

  stopLoopingTrack(category: 'music' | 'ambient'): void {
    const existing = this.#activeLoops.get(category)
    if (existing) {
      existing.stop()
      this.#activeLoops.delete(category)
    }
  }

  dispose(): void {
    this.#disposed = true
    this.stopVoice()
    this.stopLoopingTrack('music')
    this.stopLoopingTrack('ambient')
    this.#buffers.clear()
    this.#impulseCache.clear()
    this.#buses.clear()
    this.#convolver = null
    this.#reverbWetGain = null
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
  #urlResolver: (soundId: string) => string | undefined
  readonly #recent: PlayedAudioRecord[] = []
  #activeMusicTrack: string | null = null
  #activeAmbientTrack: string | null = null
  #listenerTile: readonly [number, number] = [0, 0]
  #spatialReverbEnabled = true
  #acousticZone: AcousticZoneKind = 'outdoor-street'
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

  get activeMusicTrack(): string | null {
    return this.#activeMusicTrack
  }

  get activeAmbientTrack(): string | null {
    return this.#activeAmbientTrack
  }

  setUrlResolver(resolver: (soundId: string) => string | undefined): void {
    this.#urlResolver = resolver
  }

  async setMusicTheme(themeId: string): Promise<boolean> {
    const clean = themeId.trim()
    if (!clean) {
      this.#activeMusicTrack = null
      this.#backend.stopLoopingTrack?.('music')
      return false
    }
    this.#activeMusicTrack = clean
    const gain = effectiveCategoryVolume(this.#mixer, 'music')
    if (!this.#unlocked || !this.#backend.playLoopingTrack) return false
    if (gain <= 0) {
      this.#backend.stopLoopingTrack?.('music')
      return false
    }
    return this.#backend.playLoopingTrack({
      category: 'music',
      soundId: clean,
      gain,
      url: this.#urlResolver(clean),
    })
  }

  async setAmbientLoop(ambientId: string): Promise<boolean> {
    const clean = ambientId.trim()
    if (!clean) {
      this.#activeAmbientTrack = null
      this.#backend.stopLoopingTrack?.('ambient')
      return false
    }
    this.#activeAmbientTrack = clean
    const gain = effectiveCategoryVolume(this.#mixer, 'ambient')
    if (!this.#unlocked || !this.#backend.playLoopingTrack) return false
    if (gain <= 0) {
      this.#backend.stopLoopingTrack?.('ambient')
      return false
    }
    return this.#backend.playLoopingTrack({
      category: 'ambient',
      soundId: clean,
      gain,
      url: this.#urlResolver(clean),
    })
  }

  stopVoice(): void {
    const active = this.#voice.state().activeLineId
    if (active) this.#voice.finishLine(active)
    this.#backend.stopVoice?.()
  }

  setListenerTile(tile: readonly [number, number]): void {
    this.#listenerTile = [tile[0], tile[1]]
  }

  get spatialReverbEnabled(): boolean {
    return this.#spatialReverbEnabled
  }

  get acousticZone(): AcousticZoneKind {
    return this.#acousticZone
  }

  setSpatialReverbEnabled(enabled: boolean): void {
    this.#spatialReverbEnabled = enabled
    this.#backend.setSpatialReverb?.({ enabled: this.#spatialReverbEnabled, zone: this.#acousticZone })
  }

  setAcousticZone(zone: AcousticZoneKind): void {
    this.#acousticZone = zone
    this.#backend.setSpatialReverb?.({ enabled: this.#spatialReverbEnabled, zone: this.#acousticZone })
  }

  async unlock(): Promise<void> {
    await this.#backend.unlock()
    this.#unlocked = true
    this.#backend.setSpatialReverb?.({ enabled: this.#spatialReverbEnabled, zone: this.#acousticZone })
    this.#applyMixerGains()
    if (this.#activeMusicTrack) {
      await this.setMusicTheme(this.#activeMusicTrack)
    }
    if (this.#activeAmbientTrack) {
      await this.setAmbientLoop(this.#activeAmbientTrack)
    }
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
    if (this.#unlocked) {
      if (this.#activeMusicTrack && effectiveCategoryVolume(this.#mixer, 'music') > 0) {
        void this.setMusicTheme(this.#activeMusicTrack)
      }
      if (this.#activeAmbientTrack && effectiveCategoryVolume(this.#mixer, 'ambient') > 0) {
        void this.setAmbientLoop(this.#activeAmbientTrack)
      }
      if (effectiveCategoryVolume(this.#mixer, 'voice') <= 0) {
        this.stopVoice()
      }
    }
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
      const dy = cue.sourceTile[1] - this.#listenerTile[1]
      if (category === 'sfx') {
        effectiveGain = positionalSfxVolume(this.#mixer, this.#listenerTile, cue.sourceTile, 25)
      }
      // Isometric screen-space horizontal projection: screenX = (dx - dy) * 40
      pan = Math.max(-1, Math.min(1, (dx - dy) / 14))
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
