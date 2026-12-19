// SPDX-License-Identifier: GPL-3.0-or-later
/** Client presentation identifiers, separate from authoritative world RNG. */
export interface SoundSchemeSelection {
  readonly catalogId: string
  readonly music: number
  readonly ambient: number
  readonly hour: number
}
export interface SoundTrack {
  readonly sha256: string
  readonly file: string
  readonly volume: number
  readonly loop: boolean
  readonly volumeMax: number
  readonly balance: number
  readonly balanceMax: number
  readonly frequency: number
  readonly timeStart: number
  readonly timeEnd: number
}
export interface SoundScheme {
  readonly id: number
  readonly base: number | null
  readonly tracks: readonly SoundTrack[]
}
export interface SoundSchemeCatalog {
  readonly version: 1
  readonly schemes: readonly SoundScheme[]
}
const own = Object.hasOwn,
  exact = (v: unknown, keys: readonly string[]): v is Record<string, unknown> =>
    !!v &&
    typeof v === 'object' &&
    !Array.isArray(v) &&
    Reflect.ownKeys(v).length === keys.length &&
    keys.every(k => own(v, k)),
  integer = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n),
  i32 = (n: unknown): n is number => integer(n) && n >= -2147483648 && n <= 2147483647,
  hash = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)
export function readSoundSchemeSelection(v: unknown): SoundSchemeSelection {
  if (
    !exact(v, ['catalogId', 'music', 'ambient', 'hour']) ||
    !hash(v.catalogId) ||
    !i32(v.music) ||
    !i32(v.ambient) ||
    !integer(v.hour) ||
    v.hour < 0 ||
    v.hour > 23
  )
    throw Error('Invalid sound-scheme selection')
  return Object.freeze({ catalogId: v.catalogId, music: v.music, ambient: v.ambient, hour: v.hour })
}
export function readSoundSchemeCatalog(v: unknown): SoundSchemeCatalog {
  if (!exact(v, ['version', 'schemes']) || v.version !== 1 || !Array.isArray(v.schemes) || v.schemes.length > 4096)
    throw Error('Invalid sound-scheme catalog')
  const ids = new Set<number>(),
    schemes: SoundScheme[] = []
  for (const row of v.schemes) {
    if (
      !exact(row, ['id', 'base', 'tracks']) ||
      !i32(row.id) ||
      row.id < 0 ||
      ids.has(row.id) ||
      (row.base !== null && (!integer(row.base) || row.base <= 0)) ||
      !Array.isArray(row.tracks) ||
      row.tracks.length > 25
    )
      throw Error('Invalid sound scheme')
    ids.add(row.id)
    const tracks: SoundTrack[] = []
    for (const t of row.tracks) {
      if (
        !exact(t, [
          'sha256',
          'file',
          'volume',
          'loop',
          'timeStart',
          'timeEnd',
          'volumeMax',
          'balance',
          'balanceMax',
          'frequency',
        ]) ||
        !hash(t.sha256) ||
        typeof t.file !== 'string' ||
        !new RegExp('^' + t.sha256 + '\\.(wav)$').test(t.file) ||
        !integer(t.volume) ||
        t.volume < 0 ||
        t.volume > 127 ||
        typeof t.loop !== 'boolean' ||
        !integer(t.volumeMax) ||
        t.volumeMax < t.volume ||
        t.volumeMax > 127 ||
        !integer(t.balance) ||
        !integer(t.balanceMax) ||
        t.balance < 0 ||
        t.balanceMax < t.balance ||
        t.balanceMax > 127 ||
        !i32(t.frequency) ||
        !i32(t.timeStart) ||
        !i32(t.timeEnd)
      )
        throw Error('Unsupported sound-scheme track')
      tracks.push(
        Object.freeze({
          sha256: t.sha256,
          file: t.file,
          volume: t.volume,
          loop: t.loop,
          volumeMax: t.volumeMax,
          balance: t.balance,
          balanceMax: t.balanceMax,
          frequency: t.frequency,
          timeStart: t.timeStart,
          timeEnd: t.timeEnd,
        }),
      )
    }
    if (row.base === null && tracks.length) throw Error('Inactive scheme cannot contain tracks')
    schemes.push(Object.freeze({ id: row.id, base: row.base as number | null, tracks: Object.freeze(tracks) }))
  }
  if (!ids.has(0) || schemes.find(s => s.id === 0)?.base !== null)
    throw Error('Sound catalog requires native zero/no-load')
  return Object.freeze({ version: 1, schemes: Object.freeze(schemes) })
}
/** Literal41BD50/41BD10: active means scheme_num!=0. Keep matching slots;
 * equal requested IDs turn the ambient operand into native0. Only genuinely
 * loaded rows occupy either of the two slots. */
export function selectSoundSchemeSlots(
  current: readonly (SoundScheme | null)[],
  music: SoundScheme,
  ambient: SoundScheme,
): readonly (SoundScheme | null)[] {
  if (current.length !== 2) throw Error('Two native sound-scheme slots required')
  const a = music.id === ambient.id ? null : ambient,
    find = (s: SoundScheme | null) => (s === null ? -1 : current.findIndex(c => c?.base !== null && c?.id === s.id)),
    m = find(music),
    n = find(a)
  const next = [...current]
  const load = (s: SoundScheme | null) => {
    if (s?.base !== null && s) {
      const slot = next.findIndex(c => c === null || c.base === null)
      if (slot !== -1) next[slot] = s
    }
  }
  if (m === -1 && n === -1) {
    next[0] = next[1] = null
    load(music)
    load(a)
  } else if (m !== -1 && n === -1) {
    next[1 - m] = null
    load(a)
  } else if (m === -1 && n !== -1) {
    next[1 - n] = null
    load(music)
  }
  return Object.freeze(next)
}

/** First enabled backend is bounded uncompressed PCM; compressed WAV codecs
 * must not expand an apparently small asset into an unbounded audio buffer. */
export function assertSoundLoopPcmHeader(bytes: Uint8Array, total: number): void {
  if (bytes.byteLength < 44 || total > 64 * 1024 * 1024) throw Error('Bounded PCM sound required')
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4))
  if (
    tag(0) !== 'RIFF' ||
    tag(8) !== 'WAVE' ||
    tag(12) !== 'fmt ' ||
    d.getUint16(20, true) !== 1 ||
    ![1, 2].includes(d.getUint16(22, true)) ||
    ![22050, 44100, 48000].includes(d.getUint32(24, true)) ||
    d.getUint16(34, true) !== 16 ||
    d.getUint16(32, true) !== 2 * d.getUint16(22, true) ||
    d.getUint32(4, true) !== total - 8
  )
    throw Error('Unsupported sound PCM format')
}

/** Literal41BF70/41C290 fields for PCM loops and ambient SFX. Native19-0
 * remains19..0: update41BAF0 never wraps or repairs that impossible window. */
export function parseSoundEntry(entry: string): Omit<SoundTrack, 'sha256' | 'file'> & { path: string } {
  const parts = entry.toLowerCase().trim().split(/\s+/),
    path = parts.shift()!
  if (!path || !path.endsWith('.wav')) throw Error('Only referenced PCM WAV entries are supported')
  const options = new Map<string, string>()
  for (const part of parts) {
    const m = part.match(/^\/(loop|vol|time|freq|bal|scatter)(?::(-?\d+(?:[,-]-?\d+)?))?$/)
    if (!m || options.has(m[1]!) || (m[1] === 'loop' ? m[2] !== undefined : m[2] === undefined))
      throw Error('Unsupported sound option ' + part)
    options.set(m[1]!, m[2] ?? '')
  }
  const range = (name: string, defaults: readonly [number, number]): [number, number] => {
      const text = options.get(name)
      if (text === undefined) return [...defaults]
      const m = text.match(/^(-?\d+)(?:[,-](-?\d+))?$/)!
      const a = Number(m[1]),
        b = Number(m[2] ?? m[1])
      if (!i32(a) || !i32(b)) throw Error('Sound parameter outside signed32')
      return [a, b]
    },
    loop = options.has('loop'),
    time = range('time', [0, 23]),
    vol = range('vol', [100, 100]),
    bal = range('bal', [50, 50]),
    frequency = range('freq', [5, 5])[0],
    scatter = range('scatter', [-1, -1])[0]
  if (!loop && scatter >= 0) {
    vol[0] = 100 - scatter
    vol[1] = 100
    bal[0] = 50 - Math.trunc(scatter / 2)
    bal[1] = 50 + Math.trunc(scatter / 2)
  }
  vol[1] = Math.max(vol[0], vol[1])
  bal[1] = Math.max(bal[0], bal[1])
  const raw = (n: number) => Math.min(127, Math.max(0, Math.trunc(Math.imul(n, 127) / 100)))
  return {
    path,
    loop,
    timeStart: time[0],
    timeEnd: time[1],
    frequency,
    volume: raw(vol[0]),
    volumeMax: raw(vol[1]),
    balance: raw(bal[0]),
    balanceMax: raw(bal[1]),
  }
}
/** 41BAF0: per slot, first eligible winning ambient only. Frequency draw,
 * then volume, then balance. Upper range endpoint is excluded. RNG belongs
 * to client presentation, separate from the authoritative world stream. */
export function selectAmbientSounds(
  slots: readonly (SoundScheme | null)[],
  hour: number,
  random: (lo: number, hi: number) => number,
): readonly { track: SoundTrack; volume: number; balance: number }[] {
  if (!integer(hour) || hour < 0 || hour > 23) throw Error('Invalid ambient hour')
  const draw = (lo: number, hi: number) => {
      const n = random(lo, hi)
      if (!integer(n) || n < lo || n > hi) throw Error('Invalid ambient RNG result')
      return n
    },
    selected: { track: SoundTrack; volume: number; balance: number }[] = []
  for (const slot of slots)
    for (const track of slot?.tracks ?? [])
      if (!track.loop && hour >= track.timeStart && hour <= track.timeEnd && draw(0, 999) < track.frequency) {
        const volume =
            track.volume < track.volumeMax ? track.volume + draw(0, track.volumeMax - track.volume - 1) : track.volume,
          balance =
            track.balance < track.balanceMax
              ? track.balance + draw(0, track.balanceMax - track.balance - 1)
              : track.balance
        selected.push({ track, volume, balance })
        break
      }
  return selected
}
