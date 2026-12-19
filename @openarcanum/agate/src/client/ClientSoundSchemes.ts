// SPDX-License-Identifier: GPL-3.0-or-later
import {
  assertSoundLoopPcmHeader,
  readSoundSchemeCatalog,
  readSoundSchemeSelection,
  selectSoundSchemeSlots,
  selectAmbientSounds,
  type SoundSchemeCatalog,
  type SoundSchemeSelection,
  type SoundScheme,
  type SoundTrack,
} from '../shared/audio/SoundSchemes'
export interface SoundVoice {
  stop(fadeMs: number): void
  readonly done?: Promise<void>
}
export interface SoundPlayback {
  unlock(): Promise<void>
  load(track: SoundTrack, url: string, alive: () => boolean): Promise<SoundVoice>
  dispose(): void
}
async function bytes(response: Response, limit: number): Promise<ArrayBuffer> {
  if (!response.ok) throw Error('Sound asset HTTP ' + response.status)
  if (Number(response.headers.get('content-length') ?? 0) > limit) throw Error('Sound asset exceeds bound')
  const b = await response.arrayBuffer()
  if (b.byteLength > limit) throw Error('Sound asset exceeds bound')
  return b
}
async function verify(b: ArrayBuffer, expected: string): Promise<void> {
  const actual = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), v =>
    v.toString(16).padStart(2, '0'),
  ).join('')
  if (actual !== expected) throw Error('Sound asset hash mismatch')
}
/** Actual WebAudio device. It is created/resumed only by a user gesture.
 * First profile: at most two hour-controlled loop tracks; no authoritative RNG. */
export class WebSoundPlayback implements SoundPlayback {
  #context: AudioContext | null = null
  #voices = new Set<AudioBufferSourceNode>()
  #decodedBytes = 0
  async unlock(): Promise<void> {
    if (!this.#context) this.#context = new AudioContext()
    if (this.#context.state !== 'running') await this.#context.resume()
  }
  async load(track: SoundTrack, url: string, alive: () => boolean): Promise<SoundVoice> {
    const context = this.#context
    if (!context || context.state !== 'running') throw Error('Audio device has not been enabled')
    const raw = await bytes(await fetch(url), 64 * 1024 * 1024)
    if (!alive()) throw Error('Audio request retired')
    await verify(raw, track.sha256)
    assertSoundLoopPcmHeader(new Uint8Array(raw, 0, Math.min(44, raw.byteLength)), raw.byteLength)
    if (!alive()) throw Error('Audio request retired')
    const buffer = await context.decodeAudioData(raw)
    if (this.#context !== context || !alive()) throw Error('Audio device retired during decode')
    const size = buffer.length * buffer.numberOfChannels * 4
    if (!Number.isSafeInteger(size) || size < 0 || size + this.#decodedBytes > 128 * 1024 * 1024)
      throw Error('Decoded sound budget exceeded')
    this.#decodedBytes += size
    const source = context.createBufferSource(),
      gain = context.createGain(),
      pan = context.createStereoPanner()
    source.buffer = buffer
    source.loop = track.loop
    source.connect(gain)
    gain.connect(pan)
    pan.connect(context.destination)
    pan.pan.setValueAtTime((track.balance - 63) / (track.balance <= 63 ? 63 : 64), context.currentTime)
    gain.gain.setValueAtTime(0, context.currentTime)
    gain.gain.linearRampToValueAtTime(track.volume / 127, context.currentTime + 0.025)
    let finish!: () => void
    const done = new Promise<void>(resolve => {
      finish = resolve
    })
    this.#voices.add(source)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      pan.disconnect()
      this.#voices.delete(source)
      source.buffer = null
      this.#decodedBytes -= size
      finish()
    }
    source.start()
    let stopped = false
    return {
      done,
      stop: (fadeMs: number) => {
        if (stopped) return
        stopped = true
        const at = context.currentTime
        gain.gain.cancelScheduledValues(at)
        gain.gain.setValueAtTime(gain.gain.value, at)
        gain.gain.linearRampToValueAtTime(0, at + fadeMs / 1000)
        source.stop(at + fadeMs / 1000)
      },
    }
  }
  dispose(): void {
    const c = this.#context
    this.#context = null
    for (const v of this.#voices)
      try {
        v.stop()
      } catch {}
    this.#voices.clear()
    if (c) void c.close().catch(() => {})
  }
}
/** Latest committed owner projection. Reset revokes pending fetch/decode;
 * source buffers from stale worlds never survive asynchronously. */
export default class ClientSoundSchemes {
  #playback: SoundPlayback
  #fetch: typeof fetch
  #catalog: SoundSchemeCatalog | null = null
  #catalogId = ''
  #scope = ''
  #serial = 0
  #unlocked = false
  #disposed = false
  #latest: { selection: SoundSchemeSelection; url: string } | null = null
  #slots: readonly (SoundScheme | null)[] = [null, null]
  #voices: Map<SoundTrack, SoundVoice>[] = [new Map(), new Map()]
  #ambientVoices = new Set<SoundVoice>()
  #ambientCancel: (() => void) | null = null
  #lifetime = 0
  #ambient: AmbientSoundClock
  error: string | null = null
  constructor(
    playback: SoundPlayback = new WebSoundPlayback(),
    fetcher: typeof fetch = fetch,
    ambient: AmbientSoundClock = defaultAmbientClock,
  ) {
    this.#playback = playback
    this.#fetch = fetcher.bind(globalThis)
    this.#ambient = ambient
  }
  async unlock(): Promise<void> {
    if (this.#disposed || this.#unlocked) return
    try {
      await this.#playback.unlock()
      if (this.#disposed) return
      this.#unlocked = true
      if (this.#latest) await this.#apply()
    } catch (e) {
      this.error = String(e)
    }
  }
  update(input: SoundSchemeSelection, url: string, scope: string): void {
    const selection = readSoundSchemeSelection(input)
    if (this.#disposed) return
    if (scope !== this.#scope || selection.catalogId !== this.#catalogId) {
      this.reset()
      this.#scope = scope
      this.#catalogId = selection.catalogId
    }
    if (
      this.#latest &&
      this.#latest.selection.music === selection.music &&
      this.#latest.selection.ambient === selection.ambient &&
      this.#latest.selection.hour === selection.hour &&
      this.#latest.url === url &&
      !this.error
    )
      return
    this.#latest = { selection, url }
    if (this.#unlocked)
      void this.#apply().catch(e => {
        this.error = String(e)
      })
  }
  async #apply(): Promise<void> {
    const pending = this.#latest
    if (!pending || this.#disposed) return
    const serial = ++this.#serial,
      alive = () => !this.#disposed && serial === this.#serial
    try {
      if (!this.#catalog) {
        const raw = await bytes(await this.#fetch(new URL('/sound/catalog.json', pending.url)), 1048576)
        await verify(raw, pending.selection.catalogId)
        if (!alive()) return
        this.#catalog = readSoundSchemeCatalog(JSON.parse(new TextDecoder().decode(raw)))
      }
      const get = (id: number) => {
          const s = this.#catalog!.schemes.find(s => s.id === id)
          if (!s) throw Error('Sound selection not in catalog')
          return s
        },
        next = selectSoundSchemeSlots(this.#slots, get(pending.selection.music), get(pending.selection.ambient))
      const eligible = (scheme: SoundScheme | null) =>
        scheme?.tracks.filter(
          t => t.loop && pending.selection.hour >= t.timeStart && pending.selection.hour <= t.timeEnd,
        ) ?? []
      for (let slot = 0; slot < 2; slot++)
        for (const [track, voice] of this.#voices[slot]!)
          if (next[slot] !== this.#slots[slot] || !eligible(next[slot] ?? null).includes(track)) {
            voice.stop(25)
            this.#voices[slot]!.delete(track)
          }
      this.#slots = next
      try {
        for (let slot = 0; slot < 2; slot++)
          for (const track of eligible(next[slot] ?? null))
            if (!this.#voices[slot]!.has(track)) {
              const voice = await this.#playback.load(track, new URL('/sound/' + track.file, pending.url).href, alive)
              if (!alive()) {
                voice.stop(0)
                return
              }
              this.#voices[slot]!.set(track, voice)
            }
      } catch (e) {
        if (!alive()) return
        for (const voices of this.#voices) {
          for (const voice of voices.values()) voice.stop(0)
          voices.clear()
        }
        throw e
      }
      this.error = null
      this.#armAmbient()
    } catch (e) {
      if (alive()) throw e
    }
  }
  #armAmbient(): void {
    if (
      this.#ambientCancel ||
      this.#disposed ||
      !this.#unlocked ||
      !this.#latest ||
      !this.#slots.some(s => s?.tracks.some(t => !t.loop))
    )
      return
    const lifetime = this.#lifetime
    this.#ambientCancel = this.#ambient.schedule(() => {
      this.#ambientCancel = null
      void this.#fireAmbient(lifetime)
    }, 251)
  }
  async #fireAmbient(lifetime: number): Promise<void> {
    const alive = () => !this.#disposed && this.#lifetime === lifetime,
      pending = this.#latest
    if (!alive() || !pending) return
    try {
      for (const { track, volume, balance } of selectAmbientSounds(
        this.#slots,
        pending.selection.hour,
        this.#ambient.random,
      )) {
        if (this.#ambientVoices.size >= 16) throw Error('Ambient voice budget exceeded')
        const voice = await this.#playback.load(
          { ...track, volume, balance },
          new URL('/sound/' + track.file, pending.url).href,
          alive,
        )
        if (!alive()) {
          voice.stop(0)
          return
        }
        this.#ambientVoices.add(voice)
        void voice.done?.then(() => this.#ambientVoices.delete(voice))
      }
    } catch (e) {
      if (alive()) this.error = String(e)
    } finally {
      if (alive()) this.#armAmbient()
    }
  }
  reset(): void {
    this.#serial++
    this.#lifetime++
    this.#ambientCancel?.()
    this.#ambientCancel = null
    for (const voices of this.#voices) for (const v of voices.values()) v.stop(0)
    for (const v of this.#ambientVoices) v.stop(0)
    this.#ambientVoices.clear()
    this.#voices = [new Map(), new Map()]
    this.#slots = [null, null]
    this.#latest = null
    this.#catalog = null
    this.error = null
  }
  dispose(): void {
    if (this.#disposed) return
    this.reset()
    this.#disposed = true
    this.#playback.dispose()
  }
  diagnostics() {
    return {
      scope: this.#scope,
      unlocked: this.#unlocked,
      slots: this.#slots.map(s => s?.id ?? 0),
      voices: this.#voices.reduce((n, v) => n + v.size, 0),
      ambientVoices: this.#ambientVoices.size,
      error: this.error,
      disposed: this.#disposed,
    }
  }
}
/** GSOUND pings only after more than250 real milliseconds. Presentation
 * timers are retired with the client world and never advance game RNG. */
export interface AmbientSoundClock {
  random(lo: number, hi: number): number
  schedule(callback: () => void, delay: number): () => void
}
const defaultAmbientClock: AmbientSoundClock = {
  random: (lo, hi) => {
    const span = hi - lo + 1,
      limit = 4294967296 - (4294967296 % span),
      raw = new Uint32Array(1)
    do {
      crypto.getRandomValues(raw)
    } while (raw[0]! >= limit)
    return lo + (raw[0]! % span)
  },
  schedule: (callback, delay) => {
    const timer = setTimeout(callback, delay)
    ;(timer as unknown as { unref?: () => void }).unref?.()
    return () => clearTimeout(timer)
  },
}
