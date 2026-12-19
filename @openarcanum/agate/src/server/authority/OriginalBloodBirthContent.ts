// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { isDeepStrictEqual, types } from 'node:util'
import {
  parseOriginalPrototype,
  type OriginalObjectRecord,
  type OriginalFieldValue,
} from '@openarcanum/original-formats/maps/OriginalObject'
import { projectOriginalEntity } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import type { RawEntityDocument } from '../../shared/entity/EntityData'

export interface OriginalBloodBirthFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalBloodBirthDocument {
  readonly format: 'openarcanum-original-blood-birth-content'
  readonly version: 1
  readonly profile: 'native-blood4028-v1'
  readonly prototype: {
    readonly basicPrototypeId: 4028
    readonly prototypeId: 4048
    readonly source: OriginalBloodBirthFile
    readonly facts: OriginalBloodBirthFile
    readonly runtime: OriginalBloodBirthFile
  }
  readonly visual: {
    readonly scenery: OriginalBloodBirthFile
    readonly arts: readonly {
      readonly rawId: number
      readonly sourceEntry: string
      readonly file: OriginalBloodBirthFile
    }[]
  }
}
export interface OriginalBloodBirthTemplate {
  readonly type: 'Scenery'
  readonly basicPrototypeId: 4028
  readonly prototypeId: 4048
  readonly contentIdentity: string
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly sourceRecord: OriginalObjectRecord
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly sourceRaw: RawEntityDocument
  readonly slots: Readonly<Record<string, unknown>>
}
/** Definition provenance only. A captured template never grants allocation,
 * ownership, registration, Source membership or a native reference handle. */
export interface OriginalBloodBirthContent {
  readonly profile: 'native-blood4028-v1'
  readonly identity: string
  readonly template: OriginalBloodBirthTemplate
  readonly sourceHashes: Readonly<Record<string, string>>
}
export interface OriginalBloodBirthReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
}
export interface OriginalBloodArtFrame {
  readonly aid: number
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly fps: number
  readonly actionFrame: number
  readonly framesPerRotation: number
  readonly width: number
  readonly height: number
  readonly hotspot: Readonly<{ x: number; y: number }>
  readonly motion: Readonly<{ x: number; y: number }>
  readonly visual: Readonly<Record<string, unknown>>
}
const artReaders = new WeakMap<object, (aid: number) => OriginalBloodArtFrame>()
export function readOriginalBloodArtFrame(content: OriginalBloodBirthContent, aid: number): OriginalBloodArtFrame {
  assertOriginalBloodBirthContent(content)
  const read = artReaders.get(content)
  check(read, 'actual blood ART closure required')
  return read(aid)
}
const contents = new WeakSet<object>(),
  templates = new WeakMap<object, OriginalBloodBirthContent>(),
  hash = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex')
function fail(s: string): never {
  throw Object.assign(new Error('Original blood birth content: ' + s), {
    code: 'UNSUPPORTED_ORIGINAL_SCENERY_BIRTH_CONTENT',
  })
}
function check(v: unknown, s: string): asserts v {
  if (!v) fail(s)
}
function record(v: unknown): v is Record<string, unknown> {
  return (
    !!v && typeof v === 'object' && !types.isProxy(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v))
  )
}
function exact(v: unknown, keys: readonly string[]): v is Record<string, unknown> {
  return (
    record(v) &&
    Reflect.ownKeys(v).length === keys.length &&
    keys.every(k => {
      const d = Object.getOwnPropertyDescriptor(v, k)
      return !!d && Object.hasOwn(d, 'value')
    })
  )
}
function path(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    v.length > 0 &&
    v.length <= 1024 &&
    v === v.trim() &&
    !/[\\:\x00-\x1f\x7f]/.test(v) &&
    v.split('/').every(x => x && x !== '.' && x !== '..')
  )
}
function file(v: unknown): v is OriginalBloodBirthFile {
  return exact(v, ['path', 'sha256']) && path(v.path) && typeof v.sha256 === 'string' && /^[a-f0-9]{64}$/.test(v.sha256)
}
function freeze<T>(v: T): T {
  if (v && typeof v === 'object') {
    for (const x of Object.values(v)) freeze(x)
    Object.freeze(v)
  }
  return v
}
function word(v: unknown): number {
  check(
    typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff,
    'explicit signed source DWORD required',
  )
  return v
}
export function assertOriginalBloodBirthContent(v: unknown): asserts v is OriginalBloodBirthContent {
  check(!!v && typeof v === 'object' && contents.has(v), 'genuine byte-backed blood catalog required')
}
export function assertOriginalBloodBirthTemplate(
  v: unknown,
  content?: OriginalBloodBirthContent,
): asserts v is OriginalBloodBirthTemplate {
  check(!!v && typeof v === 'object' && templates.has(v), 'genuine byte-backed blood template required')
  if (content !== undefined) {
    assertOriginalBloodBirthContent(content)
    check(templates.get(v as object) === content, 'blood template belongs to another catalog')
  }
}
export async function loadOriginalBloodBirthContent(
  value: unknown,
  reader: OriginalBloodBirthReader,
): Promise<OriginalBloodBirthContent | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, ['format', 'version', 'profile', 'prototype', 'visual']) &&
      value.format === 'openarcanum-original-blood-birth-content' &&
      value.version === 1 &&
      value.profile === 'native-blood4028-v1' &&
      exact(value.prototype, ['basicPrototypeId', 'prototypeId', 'source', 'facts', 'runtime']) &&
      value.prototype.basicPrototypeId === 4028 &&
      value.prototype.prototypeId === 4048 &&
      file(value.prototype.source) &&
      file(value.prototype.facts) &&
      file(value.prototype.runtime) &&
      exact(value.visual, ['scenery', 'arts']) &&
      file(value.visual.scenery) &&
      Array.isArray(value.visual.arts) &&
      value.visual.arts.length > 0 &&
      value.visual.arts.length <= 32 &&
      value.visual.arts.every(
        a =>
          exact(a, ['rawId', 'sourceEntry', 'file']) &&
          Number.isInteger(a.rawId) &&
          (a.rawId as number) >= 0 &&
          (a.rawId as number) <= 0xffffffff &&
          path(a.sourceEntry) &&
          file(a.file),
      ),
    'invalid bounded blood descriptor',
  )
  check(
    reader && typeof reader.readBytes === 'function' && typeof reader.readJson === 'function',
    'byte and JSON readers required',
  )
  const d = structuredClone(value) as unknown as OriginalBloodBirthDocument,
    readBytes = reader.readBytes.bind(reader),
    readJson = reader.readJson.bind(reader),
    captured = new Map<string, { bytes: Buffer; sha256: string }>()
  let total = 0
  const bytes = async (ref: OriginalBloodBirthFile, maximum = 4 * 1024 * 1024): Promise<Buffer> => {
    const old = captured.get(ref.path)
    if (old) {
      check(old.sha256 === ref.sha256 && old.bytes.length <= maximum, 'conflicting blood supplier')
      return old.bytes
    }
    const v = await readBytes(ref.path)
    check(types.isUint8Array(v) && v.byteLength > 0 && v.byteLength <= maximum, 'missing/bounded ' + ref.path)
    const b = Buffer.from(v)
    total += b.length
    check(total <= 64 * 1024 * 1024, 'blood source closure exceeds64MiB')
    const sha256 = hash(b)
    check(sha256 === ref.sha256, 'source changed ' + ref.path)
    captured.set(ref.path, { bytes: b, sha256 })
    return b
  }
  const json = async (ref: OriginalBloodBirthFile): Promise<unknown> => {
    let v: unknown
    try {
      v = JSON.parse((await bytes(ref)).toString('utf8'))
    } catch {
      return fail('invalid JSON ' + ref.path)
    }
    check(isDeepStrictEqual(v, await readJson(ref.path)), 'JSON reader differs from captured bytes')
    return v
  }
  const scenery = parseOriginalMes(await bytes(d.visual.scenery)),
    arts = new Map<number, Readonly<Record<string, unknown>>>(),
    used = new Set<number>(),
    entries = new Map<string, OriginalBloodBirthFile>(),
    artSources = new Map<number, { art: ReturnType<typeof parseArt>; sourceEntry: string }>()
  for (const row of d.visual.arts) {
    check(!arts.has(row.rawId) && row.rawId >>> 28 === 4, 'duplicate or non-Scenery blood ART')
    const resolved = resolveOriginalVisualArt(row.rawId, { mes: new Map([['art/scenery/scenery.mes', scenery]]) })
    check(
      resolved.sourceEntry.toLowerCase() === row.sourceEntry.toLowerCase(),
      'blood ART differs from native MES selector',
    )
    const old = entries.get(row.sourceEntry.toLowerCase())
    check(!old || (old.path === row.file.path && old.sha256 === row.file.sha256), 'conflicting case-folded blood ART')
    entries.set(row.sourceEntry.toLowerCase(), row.file)
    const art = parseArt(await bytes(row.file, 16 * 1024 * 1024), row.sourceEntry, { trailingData: 'preserve' }),
      presented = applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: art.header.flags,
        storedRotations: art.storedRotations,
        framesPerRotation: art.header.framesPerRotation,
        paletteSlots: art.palettes.map(p => p.slot),
        sourceSha256: art.sha256,
      })
    check(
      art.palettes.some(p => p.slot === presented.visual.palette) &&
        art.frames.some(f => f.rotation === presented.visual.rotation && f.frame === presented.visual.frame),
      'missing selected blood ART frame/palette',
    )
    arts.set(row.rawId, presented.visual)
    const key = (row.rawId & 0xfff83fff) >>> 0,
      oldArt = artSources.get(key)
    check(!oldArt || oldArt.art.sha256 === art.sha256, 'conflicting blood frame sources')
    artSources.set(key, { art, sourceEntry: row.sourceEntry })
  }
  const artFor = (rawId: number) => {
      const result = arts.get(rawId >>> 0)
      check(result, 'undeclared blood ART')
      used.add(rawId >>> 0)
      return result
    },
    facts = await json(d.prototype.facts)
  check(
    record(facts) && path(facts.sourceEntry) && /^proto\/004048[^/]*\.pro$/i.test(facts.sourceEntry),
    'serialized blood PRO identity differs',
  )
  const native = parseOriginalPrototype(await bytes(d.prototype.source), facts.sourceEntry),
    f = native.fields
  check(
    native.type === 'Scenery' && native.typeId === 3 && native.prototype === 4048 && isDeepStrictEqual(native, facts),
    'complete blood PRO/facts differ',
  )
  check(
    f.LOCATION === null && f.SCRIPTS_IDX === null && word(f.SCENERY_RESPAWN_DELAY) === 0,
    'unsupported initial blood location/scripts/respawn state',
  )
  for (const k of ['CURRENT_AID', 'AID', 'DESTROYED_AID', 'SHADOW', 'LIGHT_AID']) {
    const id = word(f[k])
    if (id !== -1) artFor(id)
  }
  for (const k of ['OVERLAY_FORE', 'OVERLAY_BACK', 'UNDERLAY', 'OVERLAY_LIGHT_AID']) {
    const a = f[k]
    if (a === null) continue
    check(
      record(a) && a.kind === 'sparse-array' && a.elementSize === 4 && Array.isArray(a.entries),
      'invalid blood overlay array',
    )
    for (const e of a.entries) {
      check(record(e) && typeof e.bytes === 'string' && /^[a-f0-9]{8}$/.test(e.bytes), 'invalid blood overlay word')
      const id = Buffer.from(e.bytes, 'hex').readInt32LE()
      if (id !== -1) artFor(id)
    }
  }
  const projected = projectOriginalEntity(native, native, {
      mapName: 'SceneryBirths',
      prototype: true,
      resolveArt: artFor,
    }),
    raw = projected.document as RawEntityDocument,
    runtime = await json(d.prototype.runtime)
  check(
    isDeepStrictEqual(raw, runtime) &&
      Object.keys(projected.scriptSlots).length === 0 &&
      record(raw.Base) &&
      raw.Base.type === 'Scenery' &&
      record(raw.Scenery) &&
      raw.Item === undefined &&
      raw.Projectile === undefined &&
      raw.Critter === undefined,
    'runtime blood projection differs from complete PRO',
  )
  check(used.size === arts.size, 'unused blood ART closure')
  raw.Base.location = [0, 0] // native-null template LOCATION; each real birth supplies its actual point
  const sourceHashes = Object.fromEntries(
      [...captured].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([p, v]) => [p, v.sha256]),
    ),
    identity = hash(JSON.stringify([d.profile, sourceHashes])),
    template = freeze<OriginalBloodBirthTemplate>({
      type: 'Scenery',
      basicPrototypeId: 4028,
      prototypeId: 4048,
      contentIdentity: identity,
      sourceEntry: native.sourceEntry,
      sourceSha256: native.sourceSha256,
      sourceRecord: native,
      fields: f,
      sourceRaw: raw,
      slots: projected.scriptSlots,
    }),
    result = freeze<OriginalBloodBirthContent>({ profile: d.profile, identity, template, sourceHashes })
  contents.add(result)
  templates.set(template, result)
  const frames = new Map<number, OriginalBloodArtFrame>()
  artReaders.set(result, (aid: number) => {
    check(
      Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && aid >>> 28 === 4,
      'unsigned Scenery blood AID required',
    )
    const prior = frames.get(aid)
    if (prior) return prior
    const source = artSources.get((aid & 0xfff83fff) >>> 0)
    check(source, 'blood AID outside admitted source closure')
    const { art, sourceEntry } = source,
      resolved = resolveOriginalVisualArt(aid, { mes: new Map([['art/scenery/scenery.mes', scenery]]) })
    check(resolved.sourceEntry.toLowerCase() === sourceEntry.toLowerCase(), 'blood frame source identity changed')
    const visual = applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: art.header.flags,
        storedRotations: art.storedRotations,
        framesPerRotation: art.header.framesPerRotation,
        paletteSlots: art.palettes.map(p => p.slot),
        sourceSha256: art.sha256,
      }).visual,
      frame = art.frames.find(f => f.rotation === visual.rotation && f.frame === visual.frame)
    check(
      frame &&
        art.palettes.some(p => p.slot === visual.palette) &&
        art.header.framesPerRotation > 0 &&
        art.header.framesPerRotation <= 32,
      'blood frame/palette outside physical ART',
    )
    const value = freeze<OriginalBloodArtFrame>({
      aid,
      sourceEntry,
      sourceSha256: art.sha256,
      fps: art.header.fps,
      actionFrame: art.header.actionFrame,
      framesPerRotation: art.header.framesPerRotation,
      width: frame.width,
      height: frame.height,
      hotspot: { ...frame.hotspot },
      motion: { ...frame.motion },
      visual: { ...visual },
    })
    frames.set(aid, value)
    return value
  })
  return result
}
