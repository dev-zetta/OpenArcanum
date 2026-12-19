// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseArt, type DecodedArt } from '@openarcanum/original-formats/art/BinaryArt'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'

interface FileRef {
  readonly path: string
  readonly sha256: string
}
export interface OriginalProjectileArtDocument {
  readonly format: 'openarcanum-original-projectile-art'
  readonly version: 1
  readonly scenery: FileRef
  readonly arts: readonly Readonly<{ sourceEntry: string; file: FileRef }>[]
}
/** Immutable definitions only; this capability grants no world/object write. */
export interface OriginalProjectileArtContent {
  readonly profile: 'byte-backed-projectile-scenery-art-v1'
  readonly identity: string
  readonly sourceHashes: Readonly<Record<string, string>>
}
export interface OriginalProjectileArtFrame {
  readonly aid: number
  readonly visual: Readonly<Record<string, unknown>>
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly requestedRotation: number
  readonly physicalRotation: number
  readonly palette: number
  readonly frame: number
  readonly fps: number
  readonly framesPerRotation: number
  readonly actionFrame: number
  readonly motion: Readonly<{ x: number; y: number }>
  /** Relative to the sprite anchor. Camera, map projection, scale, overlays
   * and native rectangle-cache state belong to the presentation/Source owner. */
  readonly bounds: Readonly<{ left: number; top: number; width: number; height: number }>
}
export interface OriginalProjectileArtReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
}
interface Binding {
  readonly scenery: ReturnType<typeof parseOriginalMes>
  readonly arts: ReadonlyMap<string, DecodedArt>
}
const contents = new WeakMap<object, Binding>(),
  hash = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex')
function fail(s: string): never {
  throw Object.assign(new Error('Original projectile ART content: ' + s), {
    code: 'UNSUPPORTED_ORIGINAL_PROJECTILE_ART_CONTENT',
  })
}
function check(v: unknown, s: string): asserts v {
  if (!v) fail(s)
}
function exact(v: unknown, names: readonly string[]): asserts v is Record<string, unknown> {
  check(
    v &&
      typeof v === 'object' &&
      !types.isProxy(v) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(v)) &&
      Reflect.ownKeys(v).length === names.length &&
      names.every(k => {
        const d = Object.getOwnPropertyDescriptor(v, k)
        return d && Object.hasOwn(d, 'value')
      }),
    'exact own DATA declaration required',
  )
}
function safePath(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    v.length > 0 &&
    v.length <= 1024 &&
    !/[\\:\x00-\x1f\x7f]/.test(v) &&
    v.split('/').every(p => p && p !== '.' && p !== '..')
  )
}
function ref(v: unknown): asserts v is FileRef {
  exact(v, ['path', 'sha256'])
  check(
    safePath(v.path) && typeof v.sha256 === 'string' && /^[a-f0-9]{64}$/.test(v.sha256),
    'bounded source file/hash required',
  )
}
export function assertOriginalProjectileArtContent(v: unknown): asserts v is OriginalProjectileArtContent {
  check(v && typeof v === 'object' && contents.has(v), 'genuine byte-backed projectile ART content required')
}
export async function loadOriginalProjectileArtContent(
  value: unknown,
  reader: OriginalProjectileArtReader,
): Promise<OriginalProjectileArtContent | null> {
  if (value === null || value === undefined) return null
  exact(value, ['format', 'version', 'scenery', 'arts'])
  check(value.format === 'openarcanum-original-projectile-art' && value.version === 1, 'unsupported format/version')
  ref(value.scenery)
  check(
    Array.isArray(value.arts) &&
      !types.isProxy(value.arts) &&
      Object.getPrototypeOf(value.arts) === Array.prototype &&
      value.arts.length > 0 &&
      value.arts.length <= 128 &&
      Reflect.ownKeys(value.arts).length === value.arts.length + 1,
    'bounded own ART closure required',
  )
  for (let i = 0; i < value.arts.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value.arts, String(i))
    check(d && Object.hasOwn(d, 'value'), 'own ART rows required')
    exact(d.value, ['sourceEntry', 'file'])
    ref(d.value.file)
    check(
      safePath(d.value.sourceEntry) && /^art\/scenery\/[^/]+\.art$/i.test(d.value.sourceEntry),
      'Scenery ART source entry required',
    )
  }
  const document = structuredClone(value) as unknown as OriginalProjectileArtDocument
  check(reader && typeof reader.readBytes === 'function', 'byte reader required')
  const read = reader.readBytes.bind(reader),
    captured = new Map<string, { bytes: Buffer; sha256: string }>()
  let total = 0,
    decoded = 0
  const bytes = async (file: FileRef, max: number) => {
    const old = captured.get(file.path)
    if (old) {
      check(old.sha256 === file.sha256 && old.bytes.length <= max, 'conflicting source supplier')
      return old.bytes
    }
    const raw = await read(file.path)
    check(types.isUint8Array(raw) && raw.byteLength > 0 && raw.byteLength <= max, 'missing/bounded source ' + file.path)
    const b = Buffer.from(raw)
    total += b.length
    check(total <= 64 * 1024 * 1024, 'source closure exceeds64MiB')
    const sha256 = hash(b)
    check(sha256 === file.sha256, 'source hash differs ' + file.path)
    captured.set(file.path, { bytes: b, sha256 })
    return b
  }
  const scenery = parseOriginalMes(await bytes(document.scenery, 1024 * 1024)),
    arts = new Map<string, DecodedArt>()
  for (const row of document.arts) {
    const key = row.sourceEntry.toLowerCase()
    check(!arts.has(key), 'duplicate case-folded ART entry')
    const art = parseArt(await bytes(row.file, 16 * 1024 * 1024), row.sourceEntry, { trailingData: 'preserve' })
    decoded += art.decodedBytes
    check(decoded <= 64 * 1024 * 1024, 'decoded closure exceeds64MiB')
    arts.set(key, art)
  }
  // Every supplied file must be reachable from a native Scenery MES selector.
  // The descriptor does not replace or reorder the original table.
  const reachable = new Set<string>()
  for (let subtype = 0; subtype < 32; subtype++)
    for (let number = 0; number < 512; number++) {
      const aid = (0x40000000 | (subtype << 6) | (number << 19)) >>> 0
      try {
        const resolved = resolveOriginalVisualArt(aid, { mes: new Map([['art/scenery/scenery.mes', scenery]]) })
        if (arts.has(resolved.sourceEntry.toLowerCase())) reachable.add(resolved.sourceEntry.toLowerCase())
      } catch {}
    }
  check(reachable.size === arts.size, 'undeclared native MES ART identity')
  const sourceHashes = Object.freeze(
      Object.fromEntries([...captured].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([p, v]) => [p, v.sha256])),
    ),
    content = Object.freeze({
      profile: 'byte-backed-projectile-scenery-art-v1' as const,
      identity: hash(JSON.stringify(['projectile-art-v1', sourceHashes])),
      sourceHashes,
    })
  contents.set(content, { scenery, arts })
  return content
}
export function readOriginalProjectileArtFrame(
  content: OriginalProjectileArtContent,
  aid: number,
): OriginalProjectileArtFrame {
  assertOriginalProjectileArtContent(content)
  check(
    typeof aid === 'number' && Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && aid >>> 28 === 4,
    'unsigned Scenery projectile ART required',
  )
  const binding = contents.get(content)!,
    resolved = resolveOriginalVisualArt(aid, { mes: new Map([['art/scenery/scenery.mes', binding.scenery]]) }),
    art = binding.arts.get(resolved.sourceEntry.toLowerCase())
  check(art, 'requested ART is outside the captured closure')
  const presented = applyOriginalVisualArtPresentation(resolved, {
      sourceFlags: art.header.flags,
      storedRotations: art.storedRotations,
      framesPerRotation: art.header.framesPerRotation,
      paletteSlots: art.palettes.map(p => p.slot),
      sourceSha256: art.sha256,
    }),
    rotation = presented.visual.rotation as number,
    frame = presented.visual.frame as number,
    selected = art.frames[rotation * art.header.framesPerRotation + frame]
  check(selected && selected.rotation === rotation && selected.frame === frame, 'actual selected source frame required')
  return Object.freeze({
    aid,
    visual: presented.visual,
    sourceEntry: art.sourceEntry,
    sourceSha256: art.sha256,
    requestedRotation: (aid >>> 11) & 7,
    physicalRotation: rotation,
    palette: presented.visual.palette as number,
    frame,
    fps: art.header.fps,
    framesPerRotation: art.header.framesPerRotation,
    actionFrame: art.header.actionFrame,
    motion: Object.freeze({ ...selected.motion }),
    bounds: Object.freeze({
      left: 0 - selected.hotspot.x,
      top: 0 - selected.hotspot.y,
      width: selected.width,
      height: selected.height,
    }),
  })
}
