// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { isDeepStrictEqual, types } from 'node:util'
import { parseOriginalPrototype, type OriginalFieldValue } from '@openarcanum/original-formats/maps/OriginalObject'
import { projectOriginalEntity } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import { ORIGINAL_AMMO_TYPES, type OriginalAmmoType } from '../trade/OriginalAmmunition'
import { originalInventoryFootprint } from '../trade/OriginalInventoryGrid'
import { captureOriginalItemIdentification } from './OriginalItemIdentification'
import {
  loadOriginalItemBirthTerrains,
  assertOriginalItemBirthTerrains,
  type OriginalItemBirthTerrains,
} from './OriginalItemBirthTerrain'
import type { OriginalInventoryRecipeTemplate, OriginalInventoryRecipeArt } from './OriginalInventoryRecipeContent'
import type { RawEntityDocument } from '../../shared/entity/EntityData'

export interface OriginalAmmoBirthFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalAmmoBirthDocument {
  readonly format: 'openarcanum-original-ammo-birth-content'
  readonly version: 1
  readonly profile: 'native-ammo-basic-prototypes-v1'
  readonly prototypes: readonly {
    readonly ammoType: OriginalAmmoType
    readonly basicPrototypeId: number
    readonly prototypeId: number
    readonly source: OriginalAmmoBirthFile
    readonly facts: OriginalAmmoBirthFile
  }[]
  readonly visualSources: {
    readonly itemGround: OriginalAmmoBirthFile
    readonly itemInventory: OriginalAmmoBirthFile
    readonly itemPaper: OriginalAmmoBirthFile
    readonly itemSchematic: OriginalAmmoBirthFile
    readonly arts: readonly {
      readonly rawId: number
      readonly sourceEntry: string
      readonly file: OriginalAmmoBirthFile
    }[]
  }
  readonly terrain: OriginalAmmoBirthFile
}
/** A separate defining-owner proof, never an inventory-recipe5 template. The
 * complete prototype quantity remains immutable; each birth records the actual
 *465A40 construction override separately before an ItemRecord is minted. */
export interface OriginalAmmoBirthTemplate extends OriginalInventoryRecipeTemplate {
  readonly type: 'Ammo'
  readonly ammoType: OriginalAmmoType
}
export interface OriginalAmmoBirthContent {
  readonly profile: 'native-ammo-basic-prototypes-v1'
  readonly identity: string
  readonly templates: readonly OriginalAmmoBirthTemplate[]
  readonly terrain: OriginalItemBirthTerrains
  readonly sourceHashes: Readonly<Record<string, string>>
}
export interface OriginalAmmoBirthReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
}
const contents = new WeakSet<object>(),
  templates = new WeakMap<object, OriginalAmmoBirthContent>()
const hash = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex')
function fail(detail: string): never {
  throw Object.assign(new Error('Original Ammo birth content: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_AMMO_BIRTH_CONTENT',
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
function integer(v: unknown, lo = -0x80000000, hi = 0x7fffffff): v is number {
  return Number.isSafeInteger(v) && (v as number) >= lo && (v as number) <= hi
}
function file(v: unknown): v is OriginalAmmoBirthFile {
  return exact(v, ['path', 'sha256']) && path(v.path) && typeof v.sha256 === 'string' && /^[a-f0-9]{64}$/.test(v.sha256)
}
function freeze<T>(v: T): T {
  if (v && typeof v === 'object') {
    for (const x of Object.values(v)) freeze(x)
    Object.freeze(v)
  }
  return v
}
function word(f: Readonly<Record<string, OriginalFieldValue>>, key: string): number {
  const v = f[key]
  check(integer(v), 'explicit signed native ' + key + ' required')
  return v
}
function component(raw: RawEntityDocument, key: string): Record<string, unknown> {
  const v = raw[key]
  check(record(v), 'missing complete ' + key + ' component')
  return v
}
export function assertOriginalAmmoBirthContent(v: unknown): asserts v is OriginalAmmoBirthContent {
  check(!!v && typeof v === 'object' && contents.has(v), 'genuine captured Ammo birth content required')
  assertOriginalItemBirthTerrains((v as OriginalAmmoBirthContent).terrain)
}
export function assertOriginalAmmoBirthTemplate(
  v: unknown,
  content?: OriginalAmmoBirthContent,
): asserts v is OriginalAmmoBirthTemplate {
  check(!!v && typeof v === 'object' && templates.has(v), 'genuine captured Ammo template required')
  if (content !== undefined) {
    assertOriginalAmmoBirthContent(content)
    check(templates.get(v as object) === content, 'Ammo template belongs to another content')
  }
}
export function originalAmmoBirthTemplate(
  content: OriginalAmmoBirthContent,
  basicPrototypeId: number,
): OriginalAmmoBirthTemplate {
  assertOriginalAmmoBirthContent(content)
  const v = content.templates.find(x => x.basicPrototypeId === basicPrototypeId)
  check(v, 'basic prototype outside four-type Ammo closure')
  assertOriginalAmmoBirthTemplate(v, content)
  return v
}

/** Complete byte-backed PRO/ART/SEC intake. No loaded prototype, numeric kind,
 * caller flag or copied shape can mint normal-create permission. */
export async function loadOriginalAmmoBirthContent(
  value: unknown,
  reader: OriginalAmmoBirthReader,
): Promise<OriginalAmmoBirthContent | null> {
  if (value === undefined || value === null) return null
  check(
    exact(value, ['format', 'version', 'profile', 'prototypes', 'visualSources', 'terrain']) &&
      value.format === 'openarcanum-original-ammo-birth-content' &&
      value.version === 1 &&
      value.profile === 'native-ammo-basic-prototypes-v1' &&
      Array.isArray(value.prototypes) &&
      value.prototypes.length === 4 &&
      value.prototypes.every(
        x =>
          exact(x, ['ammoType', 'basicPrototypeId', 'prototypeId', 'source', 'facts']) &&
          integer(x.ammoType, 0, 3) &&
          integer(x.basicPrototypeId, 1) &&
          integer(x.prototypeId, 1) &&
          file(x.source) &&
          file(x.facts),
      ) &&
      exact(value.visualSources, ['itemGround', 'itemInventory', 'itemPaper', 'itemSchematic', 'arts']) &&
      ['itemGround', 'itemInventory', 'itemPaper', 'itemSchematic'].every(k =>
        file((value.visualSources as Record<string, unknown>)[k]),
      ) &&
      Array.isArray(value.visualSources.arts) &&
      value.visualSources.arts.length > 0 &&
      value.visualSources.arts.length <= 32 &&
      value.visualSources.arts.every(
        x =>
          exact(x, ['rawId', 'sourceEntry', 'file']) &&
          integer(x.rawId, 0, 0xffffffff) &&
          path(x.sourceEntry) &&
          file(x.file),
      ) &&
      file(value.terrain),
    'invalid finite Ammo descriptor',
  )
  check(
    reader && typeof reader.readBytes === 'function' && typeof reader.readJson === 'function',
    'byte/JSON readers required',
  )
  const d = structuredClone(value) as unknown as OriginalAmmoBirthDocument,
    readBytes = reader.readBytes.bind(reader),
    readJson = reader.readJson.bind(reader),
    captured = new Map<string, { bytes: Buffer; sha256: string }>()
  let total = 0
  const capture = async (name: string, maximum: number): Promise<Buffer> => {
    check(path(name), 'unsafe source path')
    const old = captured.get(name)
    if (old) {
      check(old.bytes.length <= maximum, 'conflicting source bound')
      return old.bytes
    }
    const v = await readBytes(name)
    check(types.isUint8Array(v) && v.byteLength > 0 && v.byteLength <= maximum, 'missing/bounded ' + name)
    const b = Buffer.from(v)
    total += b.length
    check(total <= 128 * 1024 * 1024, 'complete Ammo/terrain supplier closure exceeds128MiB')
    captured.set(name, { bytes: b, sha256: hash(b) })
    return b
  }
  const bytes = async (ref: OriginalAmmoBirthFile, maximum = 4 * 1024 * 1024) => {
    const b = await capture(ref.path, maximum)
    check(hash(b) === ref.sha256, 'source changed ' + ref.path)
    return b
  }
  const json = async (ref: OriginalAmmoBirthFile): Promise<unknown> => {
    let v: unknown
    try {
      v = JSON.parse((await bytes(ref)).toString('utf8'))
    } catch {
      return fail('invalid source JSON ' + ref.path)
    }
    check(isDeepStrictEqual(v, await readJson(ref.path)), 'JSON provider differs from captured bytes')
    return v
  }
  const tables = new Map<string, ReadonlyMap<number, string>>()
  for (const [entry, ref] of [
    ['art/item/item_ground.mes', d.visualSources.itemGround],
    ['art/item/item_inven.mes', d.visualSources.itemInventory],
    ['art/item/item_paper.mes', d.visualSources.itemPaper],
    ['art/item/item_schematic.mes', d.visualSources.itemSchematic],
  ] as const)
    tables.set(entry, parseOriginalMes(await bytes(ref, 4 * 1024 * 1024)))
  const arts = new Map<number, { visual: Readonly<Record<string, unknown>>; proof: OriginalInventoryRecipeArt }>(),
    used = new Set<number>(),
    entries = new Map<string, OriginalAmmoBirthFile>()
  for (const row of d.visualSources.arts) {
    check(!arts.has(row.rawId) && row.rawId >>> 28 === 6, 'duplicate/non-item ART identity')
    const resolved = resolveOriginalVisualArt(row.rawId, { mes: tables })
    check(
      resolved.sourceEntry.toLowerCase() === row.sourceEntry.toLowerCase(),
      'ART path differs from actual native selectors/MES',
    )
    const old = entries.get(row.sourceEntry.toLowerCase())
    check(!old || (old.path === row.file.path && old.sha256 === row.file.sha256), 'ambiguous case-folded ART supplier')
    entries.set(row.sourceEntry.toLowerCase(), row.file)
    const art = parseArt(await bytes(row.file, 16 * 1024 * 1024), row.sourceEntry, { trailingData: 'preserve' }),
      presented = applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: art.header.flags,
        storedRotations: art.storedRotations,
        framesPerRotation: art.header.framesPerRotation,
        paletteSlots: art.palettes.map(x => x.slot),
        sourceSha256: art.sha256,
      }),
      { rotation, frame, palette } = presented.visual
    check(
      integer(rotation, 0, 7) &&
        integer(frame, 0, 4095) &&
        integer(palette, 0, 3) &&
        art.palettes.some(x => x.slot === palette),
      'unavailable ART frame/palette',
    )
    const selected = art.frames.find(x => x.rotation === rotation && x.frame === frame)
    check(selected, 'missing exact ART frame')
    arts.set(row.rawId, {
      visual: presented.visual,
      proof: {
        rawId: row.rawId,
        sourceEntry: row.sourceEntry,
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
      const x = arts.get(id >>> 0)
      check(x, 'undeclared item ART')
      used.add(id >>> 0)
      return x
    },
    rows: Omit<OriginalAmmoBirthTemplate, 'contentIdentity'>[] = [],
    seen = new Set<number>()
  for (const row of d.prototypes) {
    const table = ORIGINAL_AMMO_TYPES[row.ammoType]
    check(
      table &&
        !seen.has(row.ammoType) &&
        row.basicPrototypeId === table.prototype &&
        row.prototypeId === table.prototype + 20,
      'wrong/duplicate literal native Ammo prototype mapping',
    )
    seen.add(row.ammoType)
    const facts = await json(row.facts)
    check(
      record(facts) &&
        path(facts.sourceEntry) &&
        /^proto\/\d{6}[^/]*\.pro$/i.test(facts.sourceEntry) &&
        Number(/^proto\/(\d{6})/i.exec(facts.sourceEntry)![1]) === row.prototypeId,
      'wrong serialized PRO source identity',
    )
    const native = parseOriginalPrototype(await bytes(row.source), facts.sourceEntry),
      fields = native.fields
    check(
      native.type === 'Ammo' &&
        native.typeId === 6 &&
        native.prototype === row.prototypeId &&
        isDeepStrictEqual(native, facts),
      'complete Ammo PRO/facts differ',
    )
    check(
      word(fields, 'AMMO_TYPE') === row.ammoType &&
        word(fields, 'AMMO_FLAGS') === 0 &&
        fields.SCRIPTS_IDX === null &&
        fields.ITEM_PARENT === null &&
        fields.LOCATION === null,
      'unsupported Ammo type/flags/attachments/initial aliases',
    )
    word(fields, 'AMMO_QUANTITY')
    const ground = word(fields, 'CURRENT_AID') >>> 0,
      inventory = word(fields, 'ITEM_INV_AID') >>> 0
    check(
      ground >>> 28 === 6 && ((ground >>> 12) & 3) === 0 && inventory >>> 28 === 6 && ((inventory >>> 12) & 3) === 1,
      'wrong ground/inventory ART roles',
    )
    const groundArt = artFor(ground),
      inventoryArt = artFor(inventory)
    for (const key of ['AID', 'DESTROYED_AID', 'SHADOW', 'LIGHT_AID']) {
      const id = word(fields, key) >>> 0
      if (id !== 0xffffffff) artFor(id)
    }
    for (const key of ['OVERLAY_FORE', 'OVERLAY_BACK', 'UNDERLAY', 'OVERLAY_LIGHT_AID']) {
      const a = fields[key]
      if (a === null) continue
      check(record(a) && a.kind === 'sparse-array' && a.elementSize === 4 && Array.isArray(a.entries), 'invalid ' + key)
      for (const e of a.entries) {
        check(record(e) && typeof e.bytes === 'string' && /^[a-f0-9]{8}$/.test(e.bytes), 'invalid overlay word')
        const id = Buffer.from(e.bytes, 'hex').readUInt32LE()
        if (id !== 0xffffffff) artFor(id)
      }
    }
    const projected = projectOriginalEntity(native, native, {
        mapName: 'AmmoBirths',
        prototype: true,
        resolveArt: id => artFor(id).visual,
      }),
      raw = projected.document as RawEntityDocument
    component(raw, 'Item').parent = null
    component(raw, 'Base').location = [0, 0]
    check(
      Array.isArray(component(raw, 'Base').offset) && Object.keys(projected.scriptSlots).length === 0,
      'incomplete source pose/attachments',
    )
    const span = native.fieldSpans.SCRIPTS_IDX
    check(span, 'missing actual attachment source span')
    const hpPoints = word(fields, 'HP_PTS'),
      hpAdjustment = word(fields, 'HP_ADJ'),
      hpDamage = word(fields, 'HP_DAMAGE'),
      hpMaximum = hpPoints + hpAdjustment,
      hpCurrent = hpMaximum - hpDamage
    check(integer(hpMaximum) && integer(hpCurrent), 'source HP arithmetic overflows')
    rows.push({
      type: 'Ammo',
      ammoType: row.ammoType,
      basicPrototypeId: row.basicPrototypeId,
      prototypeId: row.prototypeId,
      sourceSha256: native.sourceSha256,
      sourceEntry: native.sourceEntry,
      sourceRecord: native,
      fields,
      sourceRaw: raw,
      slots: projected.scriptSlots,
      sourceFlags: captureOriginalItemIdentification(component(raw, 'Item').flags as string[]).sourceFlags,
      attachmentProof: { kind: 'native-null', sourceSpan: span },
      groundArt: groundArt.proof,
      inventoryArt: inventoryArt.proof,
      footprint: originalInventoryFootprint(inventoryArt.proof),
      weight: { base: word(fields, 'ITEM_WEIGHT'), magicAdjustment: word(fields, 'ITEM_MAGIC_WEIGHT_ADJ') },
      barter: {
        type: 6,
        magicTechComplexity: word(fields, 'ITEM_MAGIC_TECH_COMPLEXITY'),
        itemFlags: word(fields, 'ITEM_FLAGS') >>> 0,
        worth: word(fields, 'ITEM_WORTH'),
        inventoryLocation: word(fields, 'ITEM_INV_LOCATION'),
      },
      sale: { currentAid: ground, hpPoints, hpAdjustment, hpDamage, hpMaximum, hpCurrent },
    })
  }
  check(seen.size === 4 && used.size === arts.size, 'incomplete four-type or unused ART closure')
  const terrain = await loadOriginalItemBirthTerrains(await json(d.terrain), {
    readBytes: name => capture(name, 16 * 1024 * 1024),
  })
  check(terrain, 'actual birth terrain catalog required')
  assertOriginalItemBirthTerrains(terrain)
  const sourceHashes = Object.fromEntries(
      [...captured].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([name, v]) => [name, v.sha256]),
    ),
    identity = hash(JSON.stringify([d.profile, sourceHashes, terrain.identity]))
  const capturedTemplates = rows
      .sort((a, b) => a.ammoType - b.ammoType)
      .map(x => freeze({ ...x, contentIdentity: identity })),
    result = freeze<OriginalAmmoBirthContent>({
      profile: d.profile,
      identity,
      templates: capturedTemplates,
      terrain,
      sourceHashes,
    })
  contents.add(result)
  for (const x of capturedTemplates) templates.set(x, result)
  return result
}
