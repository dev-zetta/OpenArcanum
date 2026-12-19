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

export interface OriginalProjectileBirthFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalProjectileBirthDocument {
  readonly format: 'openarcanum-original-projectile-birth-content'
  readonly version: 1
  readonly profile: 'native-projectile5028-v1'
  readonly prototype: {
    readonly basicPrototypeId: 5028
    readonly prototypeId: 5048
    readonly source: OriginalProjectileBirthFile
    readonly facts: OriginalProjectileBirthFile
    readonly runtime: OriginalProjectileBirthFile
  }
  readonly visual: {
    readonly scenery: OriginalProjectileBirthFile
    readonly arts: readonly {
      readonly rawId: number
      readonly sourceEntry: string
      readonly file: OriginalProjectileBirthFile
    }[]
  }
}
export interface OriginalProjectileBirthTemplate {
  readonly type: 'Projectile'
  readonly basicPrototypeId: 5028
  readonly prototypeId: 5048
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
export interface OriginalProjectileBirthContent {
  readonly profile: 'native-projectile5028-v1'
  readonly identity: string
  readonly template: OriginalProjectileBirthTemplate
  readonly sourceHashes: Readonly<Record<string, string>>
}
export interface OriginalProjectileBirthReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
}
const contents = new WeakSet<object>(),
  templates = new WeakMap<object, OriginalProjectileBirthContent>(),
  hash = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex')
function fail(s: string): never {
  throw Object.assign(new Error('Original projectile birth content: ' + s), {
    code: 'UNSUPPORTED_ORIGINAL_PROJECTILE_BIRTH_CONTENT',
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
function file(v: unknown): v is OriginalProjectileBirthFile {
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
export function assertOriginalProjectileBirthContent(v: unknown): asserts v is OriginalProjectileBirthContent {
  check(!!v && typeof v === 'object' && contents.has(v), 'genuine byte-backed projectile catalog required')
}
export function assertOriginalProjectileBirthTemplate(
  v: unknown,
  content?: OriginalProjectileBirthContent,
): asserts v is OriginalProjectileBirthTemplate {
  check(!!v && typeof v === 'object' && templates.has(v), 'genuine byte-backed projectile template required')
  if (content !== undefined) {
    assertOriginalProjectileBirthContent(content)
    check(templates.get(v as object) === content, 'projectile template belongs to another catalog')
  }
}
export async function loadOriginalProjectileBirthContent(
  value: unknown,
  reader: OriginalProjectileBirthReader,
): Promise<OriginalProjectileBirthContent | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, ['format', 'version', 'profile', 'prototype', 'visual']) &&
      value.format === 'openarcanum-original-projectile-birth-content' &&
      value.version === 1 &&
      value.profile === 'native-projectile5028-v1' &&
      exact(value.prototype, ['basicPrototypeId', 'prototypeId', 'source', 'facts', 'runtime']) &&
      value.prototype.basicPrototypeId === 5028 &&
      value.prototype.prototypeId === 5048 &&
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
    'invalid bounded projectile descriptor',
  )
  check(
    reader && typeof reader.readBytes === 'function' && typeof reader.readJson === 'function',
    'byte and JSON readers required',
  )
  const d = structuredClone(value) as unknown as OriginalProjectileBirthDocument,
    readBytes = reader.readBytes.bind(reader),
    readJson = reader.readJson.bind(reader),
    captured = new Map<string, { bytes: Buffer; sha256: string }>()
  let total = 0
  const bytes = async (ref: OriginalProjectileBirthFile, maximum = 4 * 1024 * 1024): Promise<Buffer> => {
    const old = captured.get(ref.path)
    if (old) {
      check(old.sha256 === ref.sha256 && old.bytes.length <= maximum, 'conflicting projectile supplier')
      return old.bytes
    }
    const v = await readBytes(ref.path)
    check(types.isUint8Array(v) && v.byteLength > 0 && v.byteLength <= maximum, 'missing/bounded ' + ref.path)
    const b = Buffer.from(v)
    total += b.length
    check(total <= 64 * 1024 * 1024, 'projectile source closure exceeds64MiB')
    const sha256 = hash(b)
    check(sha256 === ref.sha256, 'source changed ' + ref.path)
    captured.set(ref.path, { bytes: b, sha256 })
    return b
  }
  const json = async (ref: OriginalProjectileBirthFile): Promise<unknown> => {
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
    entries = new Map<string, OriginalProjectileBirthFile>()
  for (const row of d.visual.arts) {
    check(!arts.has(row.rawId) && row.rawId >>> 28 === 4, 'duplicate or non-Scenery projectile ART')
    const resolved = resolveOriginalVisualArt(row.rawId, { mes: new Map([['art/scenery/scenery.mes', scenery]]) })
    check(
      resolved.sourceEntry.toLowerCase() === row.sourceEntry.toLowerCase(),
      'projectile ART differs from native MES selector',
    )
    const old = entries.get(row.sourceEntry.toLowerCase())
    check(
      !old || (old.path === row.file.path && old.sha256 === row.file.sha256),
      'conflicting case-folded projectile ART',
    )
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
      'missing selected projectile ART frame/palette',
    )
    arts.set(row.rawId, presented.visual)
  }
  const artFor = (rawId: number) => {
      const result = arts.get(rawId >>> 0)
      check(result, 'undeclared projectile ART')
      used.add(rawId >>> 0)
      return result
    },
    facts = await json(d.prototype.facts)
  check(
    record(facts) && path(facts.sourceEntry) && /^proto\/005048[^/]*\.pro$/i.test(facts.sourceEntry),
    'serialized projectile PRO identity differs',
  )
  const native = parseOriginalPrototype(await bytes(d.prototype.source), facts.sourceEntry),
    f = native.fields
  check(
    native.type === 'Projectile' &&
      native.typeId === 4 &&
      native.prototype === 5048 &&
      isDeepStrictEqual(native, facts),
    'complete projectile PRO/facts differ',
  )
  check(
    f.LOCATION === null &&
      f.SCRIPTS_IDX === null &&
      f.PROJECTILE_PARENT_WEAPON === null &&
      word(f.PROJECTILE_FLAGS_COMBAT) === 0 &&
      word(f.PROJECTILE_FLAGS_COMBAT_DAMAGE) === 0 &&
      word(f.PROJECTILE_HIT_LOC) === 0,
    'unsupported initial projectile state/attachments',
  )
  for (const k of ['PROJECTILE_PAD_I_1', 'PROJECTILE_PAD_I_2'])
    check(word(f[k]) === 0, 'nonzero projectile reserved word')
  for (const k of ['PROJECTILE_PAD_IAS_1', 'PROJECTILE_PAD_I64AS_1'])
    check(f[k] === null, 'nonempty projectile reserved array')
  for (const k of ['CURRENT_AID', 'AID', 'DESTROYED_AID', 'SHADOW', 'LIGHT_AID']) {
    const id = word(f[k])
    if (id !== -1) artFor(id)
  }
  for (const k of ['OVERLAY_FORE', 'OVERLAY_BACK', 'UNDERLAY', 'OVERLAY_LIGHT_AID']) {
    const a = f[k]
    if (a === null) continue
    check(
      record(a) && a.kind === 'sparse-array' && a.elementSize === 4 && Array.isArray(a.entries),
      'invalid projectile overlay array',
    )
    for (const e of a.entries) {
      check(
        record(e) && typeof e.bytes === 'string' && /^[a-f0-9]{8}$/.test(e.bytes),
        'invalid projectile overlay word',
      )
      const id = Buffer.from(e.bytes, 'hex').readInt32LE()
      if (id !== -1) artFor(id)
    }
  }
  const projected = projectOriginalEntity(native, native, {
      mapName: 'ProjectileBirths',
      prototype: true,
      resolveArt: artFor,
    }),
    raw = projected.document as RawEntityDocument,
    runtime = await json(d.prototype.runtime)
  check(
    isDeepStrictEqual(raw, runtime) &&
      Object.keys(projected.scriptSlots).length === 0 &&
      record(raw.Base) &&
      raw.Base.type === 'Projectile' &&
      record(raw.Projectile) &&
      raw.Item === undefined,
    'runtime projectile projection differs from complete PRO',
  )
  check(used.size === arts.size, 'unused projectile ART closure')
  raw.Base.location = [0, 0] // native-null template LOCATION; each real birth supplies its actual point
  const sourceHashes = Object.fromEntries(
      [...captured].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([p, v]) => [p, v.sha256]),
    ),
    identity = hash(JSON.stringify([d.profile, sourceHashes])),
    template = freeze<OriginalProjectileBirthTemplate>({
      type: 'Projectile',
      basicPrototypeId: 5028,
      prototypeId: 5048,
      contentIdentity: identity,
      sourceEntry: native.sourceEntry,
      sourceSha256: native.sourceSha256,
      sourceRecord: native,
      fields: f,
      sourceRaw: raw,
      slots: projected.scriptSlots,
    }),
    result = freeze<OriginalProjectileBirthContent>({ profile: d.profile, identity, template, sourceHashes })
  contents.add(result)
  templates.set(template, result)
  return result
}
