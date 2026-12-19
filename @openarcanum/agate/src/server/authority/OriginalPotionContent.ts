// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { isDeepStrictEqual, types } from 'node:util'
import {
  parseOriginalPrototype,
  type OriginalObjectRecord,
  type OriginalFieldValue,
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
import { parseScript, type OriginalScript } from '@openarcanum/original-formats/scripts/BinaryScript'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import { originalInventoryFootprint, type OriginalInventoryFootprint } from '../trade/OriginalInventoryGrid'
import { parseOriginalDescriptionMessages } from './OriginalObjectDescription'
import { captureOriginalItemIdentification, type OriginalItemIdentificationProfile } from './OriginalItemIdentification'

export interface OriginalPotionFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalPotionSource extends OriginalPotionFile {
  readonly sourceEntry: string
}
export interface OriginalPotionDocument {
  readonly format: 'openarcanum-original-potions'
  readonly version: 1
  readonly profile: 'original-scripted-potions-v1'
  readonly script: { readonly id: string; readonly source: OriginalPotionSource }
  readonly description: OriginalPotionSource
  readonly prototypes: readonly { readonly prototypeId: number; readonly source: OriginalPotionSource }[]
  readonly visualSources: {
    readonly itemGround: OriginalPotionSource
    readonly itemInventory: OriginalPotionSource
    readonly arts: readonly { readonly rawId: number; readonly source: OriginalPotionSource }[]
  }
  /** Explicit modern placements of byte-backed Food templates. These are not
   * native MOB records or an assertion about an original acquisition order. */
  readonly items: readonly {
    readonly id: string
    readonly mapId: string
    readonly prototypeId: number
    readonly document: OriginalPotionFile
  }[]
}
export interface OriginalPotionReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
}
export interface OriginalPotionArt {
  readonly rawId: number
  readonly sourceEntry: string
  readonly sha256: string
  readonly rotation: number
  readonly frame: number
  readonly palette: number
  readonly width: number
  readonly height: number
  readonly provenance: Readonly<Record<string, unknown>>
}
export interface OriginalPotionTemplate {
  readonly prototypeId: number
  readonly type: 'Food'
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly label: string
  readonly sourceRecord: OriginalObjectRecord
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly sourceRaw: RawEntityDocument
  readonly documentIdentity: string
  readonly slots: Readonly<Record<string, OriginalScriptSlot>>
  readonly use: OriginalScriptSlot
  readonly complexity: number
  readonly weight: Readonly<{ base: number; magicAdjustment: number }>
  readonly footprint: OriginalInventoryFootprint
  readonly identification: OriginalItemIdentificationProfile
  readonly sourceFlags: readonly string[]
  readonly groundArt: OriginalPotionArt
  readonly inventoryArt: OriginalPotionArt
}
export interface OriginalPotionItem {
  readonly id: string
  readonly mapId: string
  readonly prototypeId: number
  readonly document: RawEntityDocument
  readonly documentIdentity: string
  readonly documentSha256: string
  readonly template: OriginalPotionTemplate
}
export interface OriginalPotionContent {
  readonly profile: 'original-scripted-potions-v1'
  readonly identity: string
  readonly script: Readonly<{ id: string; source: OriginalScript }>
  readonly templates: readonly OriginalPotionTemplate[]
  readonly items: readonly OriginalPotionItem[]
  readonly sourceHashes: Readonly<Record<string, string>>
}
const contents = new WeakSet<object>(),
  templates = new WeakMap<object, OriginalPotionContent>()
const IDS = [10094, 10154, 10155, 10156] as const
const COUNTERS: Readonly<Record<number, readonly number[]>> = {
  10094: [20, 35, 0, 50],
  10154: [80, 37, 0, 80],
  10155: [30, 39, 1, 50],
  10156: [70, 41, 1, 80],
}
const hash = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const int = (value: unknown, low = -0x80000000, high = 0x7fffffff): value is number =>
  Number.isSafeInteger(value) && (value as number) >= low && (value as number) <= high
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
function fail(detail: string): never {
  throw Object.assign(new Error(`Original potions: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_POTIONS' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function record(value: unknown): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    !Array.isArray(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
}
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return (
    record(value) &&
    Reflect.ownKeys(value).length === keys.length &&
    keys.every(key => {
      const field = Object.getOwnPropertyDescriptor(value, key)
      return field && Object.hasOwn(field, 'value')
    })
  )
}
function array(value: unknown, maximum: number): value is unknown[] {
  return (
    Array.isArray(value) &&
    !types.isProxy(value) &&
    Object.getPrototypeOf(value) === Array.prototype &&
    value.length <= maximum &&
    Reflect.ownKeys(value).length === value.length + 1 &&
    Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, String(index))).every(
      field => field && Object.hasOwn(field, 'value'),
    )
  )
}
const file = (value: unknown): value is OriginalPotionFile =>
  exact(value, ['path', 'sha256']) &&
  safePath(value.path) &&
  typeof value.sha256 === 'string' &&
  /^[a-f0-9]{64}$/.test(value.sha256)
const source = (value: unknown): value is OriginalPotionSource =>
  exact(value, ['path', 'sourceEntry', 'sha256']) &&
  safePath(value.path) &&
  safePath(value.sourceEntry) &&
  typeof value.sha256 === 'string' &&
  /^[a-f0-9]{64}$/.test(value.sha256)
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
function number(fields: Readonly<Record<string, OriginalFieldValue>>, key: string): number {
  const value = fields[key]
  check(int(value), `explicit signed native field ${key} required`)
  return value
}
function component(raw: RawEntityDocument, key: string): Record<string, unknown> {
  const value = raw[key]
  check(record(value), `complete ${key} component required`)
  return value
}
function point(value: unknown, signed = false): value is [number, number] {
  return (
    array(value, 2) &&
    value.length === 2 &&
    value.every(word => int(word, signed ? -0x80000000 : 0, signed ? 0x7fffffff : 0xffffffff))
  )
}

export function assertOriginalPotionContent(value: unknown): asserts value is OriginalPotionContent {
  check(!!value && typeof value === 'object' && contents.has(value), 'genuine captured content required')
}
export function assertOriginalPotionTemplate(
  value: unknown,
  content?: OriginalPotionContent,
): asserts value is OriginalPotionTemplate {
  check(!!value && typeof value === 'object' && templates.has(value), 'genuine captured Food template required')
  if (content) {
    assertOriginalPotionContent(content)
    check(templates.get(value) === content, 'Food template belongs to another content')
  }
}
export function originalPotionTemplate(content: OriginalPotionContent, prototypeId: number): OriginalPotionTemplate {
  assertOriginalPotionContent(content)
  const result = content.templates.find(row => row.prototypeId === prototypeId)
  check(result, 'prototype outside four-potion closure')
  return result
}

/** A source catalog, not a permission to execute an arbitrary same-numbered
 * script. The host must also join script.source.sha256 to its compiled SCR
 * manifest before granting Use. All counters here come from the raw PRO. */
export async function loadOriginalPotionContent(
  value: unknown,
  reader: OriginalPotionReader,
): Promise<OriginalPotionContent | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, ['format', 'version', 'profile', 'script', 'description', 'prototypes', 'visualSources', 'items']) &&
      value.format === 'openarcanum-original-potions' &&
      value.version === 1 &&
      value.profile === 'original-scripted-potions-v1' &&
      exact(value.script, ['id', 'source']) &&
      typeof value.script.id === 'string' &&
      /^[A-Za-z0-9_-]+:30282$/.test(value.script.id) &&
      source(value.script.source) &&
      /(?:^|\/)30282[^/]*\.scr$/i.test(value.script.source.sourceEntry) &&
      source(value.description) &&
      value.description.sourceEntry.toLowerCase() === 'mes/description.mes' &&
      array(value.prototypes, 4) &&
      value.prototypes.length === 4 &&
      value.prototypes.every(
        row => exact(row, ['prototypeId', 'source']) && int(row.prototypeId) && source(row.source),
      ) &&
      exact(value.visualSources, ['itemGround', 'itemInventory', 'arts']) &&
      source(value.visualSources.itemGround) &&
      value.visualSources.itemGround.sourceEntry.toLowerCase() === 'art/item/item_ground.mes' &&
      source(value.visualSources.itemInventory) &&
      value.visualSources.itemInventory.sourceEntry.toLowerCase() === 'art/item/item_inven.mes' &&
      array(value.visualSources.arts, 32) &&
      value.visualSources.arts.length > 0 &&
      value.visualSources.arts.every(
        row => exact(row, ['rawId', 'source']) && int(row.rawId, 0, 0xffffffff) && source(row.source),
      ) &&
      array(value.items, 1024) &&
      value.items.length > 0 &&
      value.items.every(
        row =>
          exact(row, ['id', 'mapId', 'prototypeId', 'document']) &&
          safePath(row.id) &&
          safePath(row.mapId) &&
          int(row.prototypeId) &&
          file(row.document),
      ),
    'invalid descriptor or unsupported source profile',
  )
  const d = structuredClone(value) as unknown as OriginalPotionDocument
  check(
    reader && typeof reader.readBytes === 'function' && typeof reader.readJson === 'function',
    'byte and JSON readers required',
  )
  const readBytes = reader.readBytes.bind(reader),
    readJson = reader.readJson.bind(reader),
    captured = new Map<string, { sha256: string; bytes: Buffer }>()
  let total = 0
  const bytes = async (ref: OriginalPotionFile, maximum = 4 * 1024 * 1024): Promise<Buffer> => {
    const old = captured.get(ref.path)
    if (old) {
      check(old.sha256 === ref.sha256 && old.bytes.length <= maximum, 'conflicting source reference')
      return old.bytes
    }
    const input = await readBytes(ref.path)
    check(
      types.isUint8Array(input) && input.byteLength > 0 && input.byteLength <= maximum,
      `missing or oversized ${ref.path}`,
    )
    const copy = Buffer.from(input)
    check(copy.length <= maximum && hash(copy) === ref.sha256, `source hash changed ${ref.path}`)
    total += copy.length
    check(total <= 64 * 1024 * 1024, 'supplier graph exceeds64MiB')
    captured.set(ref.path, { sha256: ref.sha256, bytes: copy })
    return copy
  }
  const descriptions = parseOriginalDescriptionMessages(await bytes(d.description))
  const script = parseScript(await bytes(d.script.source), d.script.source.sourceEntry)
  check(script.id === 30282, 'wrong source script identity')
  const artTables = new Map<string, ReadonlyMap<number, string>>()
  for (const ref of [d.visualSources.itemGround, d.visualSources.itemInventory])
    artTables.set(ref.sourceEntry.toLowerCase(), parseOriginalMes(await bytes(ref)))
  const arts = new Map<number, { visual: Readonly<Record<string, unknown>>; proof: OriginalPotionArt }>(),
    usedArts = new Set<number>(),
    entries = new Set<string>()
  for (const row of d.visualSources.arts) {
    check(!arts.has(row.rawId) && row.rawId >>> 28 === 6, 'duplicate or non-item ART identity')
    const resolved = resolveOriginalVisualArt(row.rawId, { mes: artTables })
    check(
      resolved.sourceEntry.toLowerCase() === row.source.sourceEntry.toLowerCase(),
      'ART source does not match exact MES selector',
    )
    // Several exact AIDs may select the same whole ART; a source path cannot
    // silently choose between two distinct case-folded suppliers.
    const entry = row.source.sourceEntry.toLowerCase(),
      oldSource = d.visualSources.arts.find(other => other !== row && other.source.sourceEntry.toLowerCase() === entry)
    check(
      !oldSource || (oldSource.source.path === row.source.path && oldSource.source.sha256 === row.source.sha256),
      'ambiguous ART supplier',
    )
    entries.add(entry)
    const art = parseArt(await bytes(row.source, 16 * 1024 * 1024), row.source.sourceEntry, {
      trailingData: 'preserve',
    })
    const presented = applyOriginalVisualArtPresentation(resolved, {
      sourceFlags: art.header.flags,
      storedRotations: art.storedRotations,
      framesPerRotation: art.header.framesPerRotation,
      paletteSlots: art.palettes.map(p => p.slot),
      sourceSha256: art.sha256,
    })
    const { rotation, frame, palette } = presented.visual
    check(
      int(rotation, 0, 7) && int(frame, 0, 4095) && int(palette, 0, 3) && art.palettes.some(p => p.slot === palette),
      'selected ART palette/frame unavailable',
    )
    const selected = art.frames.find(candidate => candidate.rotation === rotation && candidate.frame === frame)
    check(selected, 'selected ART frame unavailable')
    arts.set(row.rawId, {
      visual: presented.visual,
      proof: {
        rawId: row.rawId,
        sourceEntry: row.source.sourceEntry,
        sha256: art.sha256,
        rotation,
        frame,
        palette,
        width: selected.width,
        height: selected.height,
        provenance: presented.provenance,
      },
    })
  }
  const artFor = (id: number) => {
    const result = arts.get(id >>> 0)
    check(result, `undeclared item ART ${id >>> 0}`)
    usedArts.add(id >>> 0)
    return result
  }
  const detached: OriginalPotionTemplate[] = []
  for (const row of d.prototypes) {
    check(
      IDS.includes(row.prototypeId as (typeof IDS)[number]) &&
        !detached.some(other => other.prototypeId === row.prototypeId) &&
        /^proto\/\d{6}[^/]*\.pro$/i.test(row.source.sourceEntry) &&
        Number(/^proto\/(\d{6})/i.exec(row.source.sourceEntry)![1]) === row.prototypeId,
      'duplicate or wrong prototype source identity',
    )
    const native = parseOriginalPrototype(await bytes(row.source), row.source.sourceEntry),
      fields = native.fields
    check(
      native.type === 'Food' &&
        native.prototype === row.prototypeId &&
        fields.ITEM_PARENT === null &&
        fields.LOCATION === null,
      'complete Food PRO with native null initial pose/parent required',
    )
    check(
      number(fields, 'ITEM_FLAGS') === 3146113 &&
        number(fields, 'FOOD_FLAGS') === 0 &&
        number(fields, 'ITEM_SPELL_MANA_STORE') === 0 &&
        [1, 2, 3, 4, 5].every(index => number(fields, `ITEM_SPELL_${index}`) === 10000),
      'unsupported Food flags or default spell path',
    )
    const groundId = number(fields, 'CURRENT_AID') >>> 0,
      inventoryId = number(fields, 'ITEM_INV_AID') >>> 0
    check(
      groundId >>> 28 === 6 &&
        ((groundId >>> 12) & 3) === 0 &&
        inventoryId >>> 28 === 6 &&
        ((inventoryId >>> 12) & 3) === 1,
      'Food ART ground/inventory roles differ',
    )
    const groundArt = artFor(groundId),
      inventoryArt = artFor(inventoryId)
    const projected = projectOriginalEntity(native, native, {
        mapName: 'PotionTemplates',
        prototype: true,
        resolveArt: rawId => artFor(rawId).visual,
      }),
      raw = projected.document as RawEntityDocument
    component(raw, 'Base').location = [0, 0]
    component(raw, 'Item').parent = null
    const slots = structuredClone(projected.scriptSlots) as Record<string, OriginalScriptSlot>,
      use = slots['1']
    check(
      Object.keys(slots).length === 1 &&
        use &&
        use.scriptId === 'arcanum:30282' &&
        use.flags === 0 &&
        isDeepStrictEqual(use.counters, COUNTERS[row.prototypeId]),
      'Food Use attachment/counters differ from reviewed source profile',
    )
    slots['1'] = { ...use, scriptId: d.script.id }
    const sourceUse = slots['1']!
    const complexity = number(fields, 'ITEM_MAGIC_TECH_COMPLEXITY')
    check(complexity === sourceUse.counters[3], 'Food complexity differs from attachment threshold')
    const descriptionId = number(fields, 'DESCRIPTION')
    check(descriptions.has(descriptionId), 'source Food description is absent')
    const identification = captureOriginalItemIdentification(component(raw, 'Item').flags as string[])
    detached.push(
      freeze({
        prototypeId: row.prototypeId,
        type: 'Food',
        label: descriptions.get(descriptionId)!,
        sourceEntry: native.sourceEntry,
        sourceSha256: native.sourceSha256,
        sourceRecord: native,
        fields,
        sourceRaw: raw,
        documentIdentity: entitySourceDocumentIdentity(raw),
        slots,
        use: sourceUse,
        complexity,
        weight: { base: number(fields, 'ITEM_WEIGHT'), magicAdjustment: number(fields, 'ITEM_MAGIC_WEIGHT_ADJ') },
        footprint: originalInventoryFootprint(inventoryArt.proof),
        identification,
        sourceFlags: identification.sourceFlags,
        groundArt: groundArt.proof,
        inventoryArt: inventoryArt.proof,
      }),
    )
  }
  check(detached.length === 4 && usedArts.size === arts.size, 'missing Food or unused ART closure')
  const items: OriginalPotionItem[] = [],
    ids = new Set<string>()
  for (const row of d.items) {
    check(!ids.has(row.id) && row.id.startsWith(row.mapId + '/'), 'duplicate or foreign-map fixed item')
    ids.add(row.id)
    const template = detached.find(candidate => candidate.prototypeId === row.prototypeId)
    check(template, 'fixed item has unknown Food prototype')
    const documentBytes = await bytes(row.document)
    let raw: unknown
    try {
      raw = JSON.parse(documentBytes.toString('utf8'))
    } catch {
      fail('invalid fixed item JSON')
    }
    check(isDeepStrictEqual(raw, await readJson(row.document.path)) && record(raw), 'fixed JSON changed during capture')
    const document = raw as RawEntityDocument,
      base = component(document, 'Base'),
      item = component(document, 'Item'),
      expected = structuredClone(template.sourceRaw)
    check(
      point(base.location) &&
        point(base.offset, true) &&
        (item.parent === null || safePath(item.parent)) &&
        int(item.invLocation, 0, 119),
      'invalid fixed item initial pose/parent/grid',
    )
    component(expected, 'Base').location = [...base.location]
    component(expected, 'Base').offset = [...base.offset]
    component(expected, 'Item').parent = item.parent
    component(expected, 'Item').invLocation = item.invLocation
    const flags = component(expected, 'Base').flags
    check(
      Array.isArray(flags) && !flags.includes('Destroyed') && !flags.includes('Inventory'),
      'unsupported source Food initial Base flags',
    )
    if (item.parent !== null) flags.push('Inventory')
    check(
      isDeepStrictEqual(document, expected),
      'fixed item JSON differs from complete source template and explicit placement',
    )
    items.push(
      freeze({
        id: row.id,
        mapId: row.mapId,
        prototypeId: row.prototypeId,
        document,
        documentIdentity: entitySourceDocumentIdentity(document),
        documentSha256: row.document.sha256,
        template,
      }),
    )
  }
  const sourceHashes = Object.fromEntries(
    [...captured].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([name, captured]) => [name, captured.sha256]),
  )
  const result = freeze<OriginalPotionContent>({
    profile: d.profile,
    identity: hash(
      JSON.stringify([
        d.profile,
        d.script.id,
        d.script.source.sourceEntry,
        d.description.sourceEntry,
        d.visualSources.itemGround.sourceEntry,
        d.visualSources.itemInventory.sourceEntry,
        sourceHashes,
        detached
          .map(row => [row.prototypeId, row.sourceEntry, row.documentIdentity])
          .sort((a, b) => Number(a[0]) - Number(b[0])),
        [...arts.values()].map(row => row.proof).sort((a, b) => a.rawId - b.rawId),
        items.map(row => [row.id, row.mapId, row.prototypeId, row.documentSha256]).sort(),
      ]),
    ),
    script: { id: d.script.id, source: script },
    templates: detached.sort((a, b) => a.prototypeId - b.prototypeId),
    items,
    sourceHashes,
  })
  contents.add(result)
  for (const template of result.templates) templates.set(template, result)
  return result
}
