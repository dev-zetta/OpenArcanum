// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import {
  parseOriginalPrototype,
  type OriginalObjectRecord,
  type OriginalFieldValue,
  type OriginalSourceSpan,
} from '@openarcanum/original-formats/maps/OriginalObject'
import {
  projectOriginalEntity,
  type OriginalScriptSlot,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import type { RawEntityDocument } from '../../shared/entity/EntityData'

export interface OriginalContainerBirthFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalContainerBirthDocument {
  readonly format: 'openarcanum-original-container-birth-content'
  readonly version: 1
  readonly profile: 'original-junk-pile-3023-v1'
  readonly prototype: {
    readonly basicPrototypeId: 3023
    readonly prototypeId: 3043
    readonly source: OriginalContainerBirthFile
    readonly facts: OriginalContainerBirthFile
  }
  readonly visualSources: {
    readonly container: OriginalContainerBirthFile
    readonly arts: readonly {
      readonly rawId: number
      readonly sourceEntry: string
      readonly file: OriginalContainerBirthFile
    }[]
  }
}
export interface OriginalContainerBirthReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
}
export interface OriginalContainerBirthArt {
  readonly rawId: number
  readonly sourceEntry: string
  readonly sha256: string
  readonly rotation: number
  readonly frame: number
  readonly palette: number
  readonly width: number
  readonly height: number
  readonly hotspot: Readonly<{ x: number; y: number }>
  readonly motion: Readonly<{ x: number; y: number }>
  readonly sourceHeaderOffset: number
  readonly sourcePayloadOffset: number
  readonly provenance: Readonly<Record<string, unknown>>
}
export interface OriginalContainerBirthTemplate {
  readonly contentIdentity: string
  readonly basicPrototypeId: 3023
  readonly prototypeId: 3043
  readonly type: 'Container'
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly sourceRecord: OriginalObjectRecord
  /** Complete native values/spans remain available even when the shared ECS
   * projection has no representation for a serialized padding/overlay field. */
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  /** Complete shared prototype projection, with only native null LOCATION and
   * null inventory-list aliases made explicit. No Dynamic/Wading, access or
   * lifecycle permission is added here; allocation must reject stale extras. */
  readonly sourceRaw: RawEntityDocument
  readonly slots: Readonly<Record<string, OriginalScriptSlot>>
  readonly sourceFlags: readonly string[]
  readonly containerFlags: readonly string[]
  readonly attachmentProof: Readonly<{
    kind: 'native-null'
    sourceSpan: OriginalSourceSpan & { readonly presence?: 0 | 1 }
  }>
  readonly inventoryProof: Readonly<{
    kind: 'native-null-empty'
    count: 0
    source: 0
    listSpan: OriginalSourceSpan & { readonly presence?: 0 | 1 }
    countSpan: OriginalSourceSpan
    sourceSpan: OriginalSourceSpan
  }>
  readonly lightProof: Readonly<{
    kind: 'native-inactive'
    aid: -1
    flags: 0
    aidSpan: OriginalSourceSpan
    flagsSpan: OriginalSourceSpan
  }>
  readonly currentArt: OriginalContainerBirthArt
  readonly arts: readonly OriginalContainerBirthArt[]
}
export interface OriginalContainerBirthContent {
  readonly profile: 'original-junk-pile-3023-v1'
  readonly identity: string
  readonly template: OriginalContainerBirthTemplate
  readonly sourceHashes: Readonly<Record<string, string>>
}
const contents = new WeakSet<object>(),
  templates = new WeakMap<object, OriginalContainerBirthContent>()
const hash = (value: Uint8Array | string): string => createHash('sha256').update(value).digest('hex')
const integer = (value: unknown, low = -0x80000000, high = 0x7fffffff): value is number =>
  Number.isSafeInteger(value) && (value as number) >= low && (value as number) <= high
function fail(detail: string): never {
  throw Object.assign(new Error(`Original Container births: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_CONTAINER_BIRTH_CONTENT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
  Reflect.ownKeys(value).every(
    key => typeof key === 'string' && Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'),
  )
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const file = (value: unknown): value is OriginalContainerBirthFile =>
  exact(value, ['path', 'sha256']) &&
  path(value.path) &&
  typeof value.sha256 === 'string' &&
  /^[a-f0-9]{64}$/.test(value.sha256)
function denseArray(value: unknown, maximum: number): value is unknown[] {
  return (
    Array.isArray(value) &&
    Object.getPrototypeOf(value) === Array.prototype &&
    value.length <= maximum &&
    Reflect.ownKeys(value).length === value.length + 1 &&
    Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, String(index))).every(
      row => !!row && Object.hasOwn(row, 'value'),
    )
  )
}
function jsonData(value: unknown): void {
  let count = 0
  const visit = (value: unknown, depth: number): void => {
    check(++count <= 50000 && depth <= 64, 'bounded plain JSON facts')
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))
    )
      return
    if (Array.isArray(value)) {
      check(denseArray(value, 65536), 'plain dense JSON array')
      for (const child of value) visit(child, depth + 1)
      return
    }
    check(record(value), 'plain JSON facts without accessors')
    for (const child of Object.values(value)) visit(child, depth + 1)
  }
  visit(value, 0)
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
function int(fields: Readonly<Record<string, OriginalFieldValue>>, key: string): number {
  const value = fields[key]
  check(integer(value), `explicit native ${key} is required`)
  return value
}
function component(raw: RawEntityDocument, name: string): Record<string, unknown> {
  const value = raw[name]
  check(record(value), `missing complete ${name} projection`)
  return value
}
function span(record: OriginalObjectRecord, field: string): OriginalSourceSpan & { readonly presence?: 0 | 1 } {
  const value = record.fieldSpans[field]
  check(value, `missing ${field} source span`)
  return value
}

/** Bounded ASCII brace intake for this source table, not a general native MES
 * implementation. The resolver, rather than a caller filename, selects ART. */
function mes(bytes: Buffer): ReadonlyMap<number, string> {
  check(bytes.length > 0 && bytes.length <= 1024 * 1024 && !bytes.includes(0), 'bounded non-NUL Container MES')
  const text = bytes.toString('latin1')
  check(!/[^\x00-\x7f]/.test(text), 'Container MES requires the captured ASCII profile')
  const tokens: string[] = []
  for (let at = 0; at < text.length; ) {
    if (text[at] === '/' && text[at + 1] === '/') {
      const end = text.indexOf('\n', at)
      at = end < 0 ? text.length : end + 1
      continue
    }
    check(text[at] !== '}', 'unmatched MES closing brace')
    if (text[at] !== '{') {
      at++
      continue
    }
    const end = text.indexOf('}', at + 1)
    check(end >= 0 && !text.slice(at + 1, end).includes('{'), 'malformed Container MES braces')
    tokens.push(text.slice(at + 1, end))
    check(tokens.length <= 8192, 'bounded Container MES rows')
    at = end + 1
  }
  check(tokens.length > 0 && tokens.length % 2 === 0, 'complete Container MES pairs')
  const rows = new Map<number, string>()
  for (let at = 0; at < tokens.length; at += 2) {
    const key = tokens[at]!,
      text = tokens[at + 1]!
    check(/^\s*\d+\s*$/.test(key), 'invalid Container MES key')
    const id = Number(key)
    check(integer(id, 0) && !rows.has(id) && text.length <= 1999, 'duplicate/oversized Container MES row')
    rows.set(id, text)
  }
  return rows
}
export function assertOriginalContainerBirthContent(value: unknown): asserts value is OriginalContainerBirthContent {
  check(!!value && typeof value === 'object' && contents.has(value), 'uncaptured Container birth content')
}
export function assertOriginalContainerBirthTemplate(
  value: unknown,
  content?: OriginalContainerBirthContent,
): asserts value is OriginalContainerBirthTemplate {
  check(!!value && typeof value === 'object' && templates.has(value), 'uncaptured Container birth template')
  if (content !== undefined) {
    assertOriginalContainerBirthContent(content)
    check(templates.get(value as object) === content, 'template belongs to another captured Container content')
  }
}
export function originalContainerBirthTemplate(
  content: OriginalContainerBirthContent,
  basicPrototypeId: number,
): OriginalContainerBirthTemplate {
  assertOriginalContainerBirthContent(content)
  check(basicPrototypeId === 3023, 'basic prototype is outside the captured Container closure')
  assertOriginalContainerBirthTemplate(content.template, content)
  return content.template
}

/** Source-byte intake only. Native basic3023/runtime3043 is independently
 * established by 00468860 (+20) and 0049B290 (-20). This captured first profile
 * has no hooks/light/inventory generation; Container flags9 are retained data,
 * never a grant of access, insertion, destruction or decay permission. */
export async function loadOriginalContainerBirthContent(
  value: unknown,
  reader: OriginalContainerBirthReader,
): Promise<OriginalContainerBirthContent | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, ['format', 'version', 'profile', 'prototype', 'visualSources']) &&
      value.format === 'openarcanum-original-container-birth-content' &&
      value.version === 1 &&
      value.profile === 'original-junk-pile-3023-v1' &&
      exact(value.prototype, ['basicPrototypeId', 'prototypeId', 'source', 'facts']) &&
      value.prototype.basicPrototypeId === 3023 &&
      value.prototype.prototypeId === 3043 &&
      file(value.prototype.source) &&
      file(value.prototype.facts) &&
      exact(value.visualSources, ['container', 'arts']) &&
      file(value.visualSources.container) &&
      denseArray(value.visualSources.arts, 1) &&
      value.visualSources.arts.length === 1 &&
      value.visualSources.arts.every(
        row =>
          exact(row, ['rawId', 'sourceEntry', 'file']) &&
          row.rawId === 0x70000000 &&
          path(row.sourceEntry) &&
          file(row.file),
      ),
    'invalid descriptor or unsupported source profile',
  )
  const d = structuredClone(value) as unknown as OriginalContainerBirthDocument
  check(
    reader && typeof reader.readBytes === 'function' && typeof reader.readJson === 'function',
    'source byte/JSON readers are required',
  )
  const readBytes = reader.readBytes.bind(reader),
    readJson = reader.readJson.bind(reader),
    captured = new Map<string, { sha256: string; bytes: Buffer }>()
  let totalBytes = 0
  const bytes = async (ref: OriginalContainerBirthFile, maximum = 4 * 1024 * 1024): Promise<Buffer> => {
    const old = captured.get(ref.path)
    if (old) {
      check(old.sha256 === ref.sha256 && old.bytes.length <= maximum, 'conflicting source declaration')
      return old.bytes
    }
    const input = await readBytes(ref.path)
    check(input instanceof Uint8Array && input.length <= maximum, `missing/bounded ${ref.path}`)
    const copy = Buffer.from(input)
    check(hash(copy) === ref.sha256, `changed ${ref.path}`)
    totalBytes += copy.length
    check(totalBytes <= 32 * 1024 * 1024, 'captured Container content exceeds32MiB')
    captured.set(ref.path, { sha256: ref.sha256, bytes: copy })
    return copy
  }
  let facts: unknown
  try {
    facts = JSON.parse((await bytes(d.prototype.facts)).toString('utf8'))
  } catch {
    fail('invalid native prototype facts JSON')
  }
  jsonData(facts)
  const reread = await readJson(d.prototype.facts.path)
  jsonData(reread)
  check(isDeepStrictEqual(facts, reread), 'JSON facts changed during capture')
  check(
    record(facts) && path(facts.sourceEntry) && /^proto\/003043[^/]*\.pro$/i.test(facts.sourceEntry),
    'native prototype source identity',
  )
  const native = parseOriginalPrototype(await bytes(d.prototype.source), facts.sourceEntry)
  check(
    native.prototype === 3043 && native.typeId === 2 && native.type === 'Container' && isDeepStrictEqual(native, facts),
    'complete native prototype bytes/facts/type differ',
  )
  const fields = native.fields
  check(
    int(fields, 'FLAGS') === 0x404430 && int(fields, 'CONTAINER_FLAGS') === 9,
    'captured native Base/Container flags differ',
  )
  check(
    fields.LOCATION === null && int(fields, 'OFFSET_X') === 0 && int(fields, 'OFFSET_Y') === 0,
    'captured native null/zero prototype pose differs',
  )
  check(
    fields.SCRIPTS_IDX === null && int(fields, 'SPELL_FLAGS') === 0,
    'captured Container requires native null attachments and no spell flags',
  )
  check(
    int(fields, 'CONTAINER_INVENTORY_NUM') === 0 &&
      fields.CONTAINER_INVENTORY_LIST_IDX === null &&
      int(fields, 'CONTAINER_INVENTORY_SOURCE') === 0,
    'captured Container requires explicit empty native inventory and source0',
  )
  check(
    [
      'CONTAINER_LOCK_DIFFICULTY',
      'CONTAINER_KEY_ID',
      'CONTAINER_NOTIFY_NPC',
      'CONTAINER_PAD_I_1',
      'CONTAINER_PAD_I_2',
      'LIGHT_FLAGS',
    ].every(field => int(fields, field) === 0) &&
      [
        'PAD_IAS_1',
        'PAD_I64AS_1',
        'CONTAINER_PAD_IAS_1',
        'CONTAINER_PAD_I64AS_1',
        'OVERLAY_LIGHT_FLAGS',
        'OVERLAY_LIGHT_COLOR',
      ].every(field => fields[field] === null),
    'captured inactive native Container fields differ',
  )
  check(
    ['SHADOW', 'DESTROYED_AID', 'LIGHT_AID'].every(field => int(fields, field) === -1) &&
      int(fields, 'CURRENT_AID') === 0x70000000 &&
      int(fields, 'AID') === 0x70000000,
    'captured Container ART/light roles differ',
  )
  for (const field of ['OVERLAY_FORE', 'OVERLAY_BACK', 'UNDERLAY', 'OVERLAY_LIGHT_AID']) {
    const array = fields[field]
    if (array === null) continue
    check(
      record(array) &&
        array.kind === 'sparse-array' &&
        array.elementSize === 4 &&
        Array.isArray(array.entries) &&
        array.entries.every(row => record(row) && row.bytes === 'ffffffff' && row.value === 'ffffffff'),
      `captured ${field} contains an active/unreviewed overlay`,
    )
  }
  const table = mes(await bytes(d.visualSources.container, 1024 * 1024)),
    row = d.visualSources.arts[0]!
  const resolved = resolveOriginalVisualArt(row.rawId, { mes: new Map([['art/container/container.mes', table]]) })
  check(
    resolved.sourceEntry.toLowerCase() === row.sourceEntry.toLowerCase(),
    'source ART filename differs from native selectors/MES',
  )
  const art = parseArt(await bytes(row.file, 16 * 1024 * 1024), row.sourceEntry, { trailingData: 'preserve' })
  const presented = applyOriginalVisualArtPresentation(resolved, {
    sourceFlags: art.header.flags,
    storedRotations: art.storedRotations,
    framesPerRotation: art.header.framesPerRotation,
    paletteSlots: art.palettes.map(row => row.slot),
    sourceSha256: art.sha256,
  })
  const rotation = presented.visual.rotation,
    frame = presented.visual.frame,
    palette = presented.visual.palette
  check(
    integer(rotation, 0, 7) &&
      integer(frame, 0, 4095) &&
      integer(palette, 0, 3) &&
      art.palettes.some(row => row.slot === palette),
    'unavailable Container ART rotation/frame/palette',
  )
  const selected = art.frames.find(row => row.rotation === rotation && row.frame === frame)
  check(selected, 'missing actual Container ART frame')
  const currentArt: OriginalContainerBirthArt = {
    rawId: row.rawId,
    sourceEntry: row.sourceEntry,
    sha256: art.sha256,
    rotation,
    frame,
    palette,
    width: selected.width,
    height: selected.height,
    hotspot: selected.hotspot,
    motion: selected.motion,
    sourceHeaderOffset: selected.sourceHeaderOffset,
    sourcePayloadOffset: selected.sourcePayloadOffset,
    provenance: presented.provenance,
  }
  const projected = projectOriginalEntity(native, native, {
      mapName: 'ContainerBirths',
      prototype: true,
      resolveArt: rawId => {
        check(rawId === row.rawId, 'undeclared Container projection ART')
        return presented.visual
      },
    }),
    raw = projected.document as RawEntityDocument
  component(raw, 'Base').location = [0, 0]
  component(raw, 'Container').inventory = []
  check(
    Object.keys(raw).sort().join(',') === 'Base,Container,Spell,Visual' &&
      Object.keys(projected.scriptSlots).length === 0,
    'incomplete or expanded native Container projection',
  )
  const sourceFlags = component(raw, 'Base').flags,
    containerFlags = component(raw, 'Container').flags
  check(
    Array.isArray(sourceFlags) &&
      sourceFlags.every(flag => typeof flag === 'string') &&
      Array.isArray(containerFlags) &&
      isDeepStrictEqual(containerFlags, ['Locked', 'NeverLocked']),
    'native flag projection differs',
  )
  const sourceHashes = Object.fromEntries(
    [...captured].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([name, row]) => [name, row.sha256]),
  )
  const identity = hash(JSON.stringify([d.profile, sourceHashes]))
  const template = freeze<OriginalContainerBirthTemplate>({
    contentIdentity: identity,
    basicPrototypeId: 3023,
    prototypeId: 3043,
    type: 'Container',
    sourceEntry: native.sourceEntry,
    sourceSha256: native.sourceSha256,
    sourceRecord: native,
    fields,
    sourceRaw: raw,
    slots: projected.scriptSlots,
    sourceFlags: sourceFlags as string[],
    containerFlags: containerFlags as string[],
    attachmentProof: { kind: 'native-null', sourceSpan: span(native, 'SCRIPTS_IDX') },
    inventoryProof: {
      kind: 'native-null-empty',
      count: 0,
      source: 0,
      listSpan: span(native, 'CONTAINER_INVENTORY_LIST_IDX'),
      countSpan: span(native, 'CONTAINER_INVENTORY_NUM'),
      sourceSpan: span(native, 'CONTAINER_INVENTORY_SOURCE'),
    },
    lightProof: {
      kind: 'native-inactive',
      aid: -1,
      flags: 0,
      aidSpan: span(native, 'LIGHT_AID'),
      flagsSpan: span(native, 'LIGHT_FLAGS'),
    },
    currentArt,
    arts: [currentArt],
  })
  const content = freeze<OriginalContainerBirthContent>({ profile: d.profile, identity, template, sourceHashes })
  contents.add(content)
  templates.set(template, content)
  return content
}
