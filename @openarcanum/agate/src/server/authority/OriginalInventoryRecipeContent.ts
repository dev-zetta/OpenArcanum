// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { parseOriginalInventorySourceRow, type OriginalInventorySourceRecipe } from '@openarcanum/original-formats'
import {
  parseOriginalPrototype,
  type OriginalObjectRecord,
  type OriginalFieldValue,
} from '@openarcanum/original-formats/maps/OriginalObject'
import { projectOriginalEntity } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import {
  originalInventoryFootprint,
  type OriginalInventoryFootprint,
  type OriginalInventoryItemType,
} from '../trade/OriginalInventoryGrid'
import type { OriginalBarterItemFacts } from '../trade/OriginalBarterRules'
import type { OriginalCopiedScriptSlot } from './OriginalNpcCopyEcs'
import { captureOriginalItemIdentification } from './OriginalItemIdentification'

export interface OriginalInventoryRecipeFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalInventoryRecipeDocument {
  readonly format: 'openarcanum-original-inventory-recipe-content'
  readonly version: 1 | 2 | 3
  readonly profile: 'original-inventory-recipes-v1'
  readonly sourceProfile: 'installed-inventory-ascii-v1'
  readonly recipes: {
    readonly source: OriginalInventoryRecipeFile
    readonly buySource: OriginalInventoryRecipeFile
    readonly selectedIds: readonly number[]
  }
  readonly prototypes: readonly {
    readonly basicPrototypeId: number
    readonly prototypeId: number
    readonly source: OriginalInventoryRecipeFile
    readonly facts: OriginalInventoryRecipeFile
  }[]
  /** Explicit byte-backed creation templates outside the selected stock recipe. */
  readonly birthOnlyPrototypes?: readonly number[]
  readonly visualSources: {
    readonly itemGround: OriginalInventoryRecipeFile
    readonly itemInventory: OriginalInventoryRecipeFile
    readonly itemPaper: OriginalInventoryRecipeFile
    readonly itemSchematic: OriginalInventoryRecipeFile
    readonly arts: readonly {
      readonly rawId: number
      readonly sourceEntry: string
      readonly file: OriginalInventoryRecipeFile
    }[]
  }
}
export interface OriginalInventoryRecipeReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
}
export interface OriginalInventoryRecipeMesRow {
  readonly id: number
  readonly text: string
  readonly sourceOffset: number
  readonly valueOffset: number
}
export interface OriginalInventoryRecipeMes {
  readonly sourceEntry: string
  readonly sha256: string
  readonly text: string
  readonly rows: readonly OriginalInventoryRecipeMesRow[]
}
export interface OriginalInventoryRecipeArt {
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
/**0043D690/0043D5A0/0043D600 item branch: maximum=points+adjustment,
 * current=maximum-damage, without clamping. This contains source facts only. */
export interface OriginalMerchantItemSaleSource {
  readonly currentAid: number
  readonly hpPoints: number
  readonly hpAdjustment: number
  readonly hpDamage: number
  readonly hpMaximum: number
  readonly hpCurrent: number
}
export interface OriginalInventoryRecipeTemplate {
  readonly contentIdentity: string
  readonly basicPrototypeId: number
  readonly prototypeId: number
  readonly type: OriginalInventoryItemType
  readonly sourceSha256: string
  readonly sourceEntry: string
  readonly sourceRecord: OriginalObjectRecord
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  /** Complete shared-reader projection plus native null-parent/zero-pose aliases.
   * Unmodeled native fields remain in fields/sourceRecord. A Manager must never
   * supply additional components or serialized properties from stale JSON. */
  readonly sourceRaw: RawEntityDocument
  readonly slots: Readonly<Record<string, OriginalCopiedScriptSlot>>
  readonly sourceFlags: readonly string[]
  readonly attachmentProof: Readonly<{
    kind: 'native-null' | 'native-array'
    sourceSpan: Readonly<{ offset: number; length: number; presence?: 0 | 1 }>
  }>
  readonly groundArt: OriginalInventoryRecipeArt
  readonly inventoryArt: OriginalInventoryRecipeArt
  readonly footprint: OriginalInventoryFootprint
  readonly weight: Readonly<{ base: number; magicAdjustment: number }>
  readonly barter: OriginalBarterItemFacts
  readonly sale: OriginalMerchantItemSaleSource
}
export interface OriginalInventoryRecipeContent {
  readonly profile: 'original-inventory-recipes-v1'
  readonly sourceProfile: 'installed-inventory-ascii-v1'
  readonly identity: string
  readonly source: OriginalInventoryRecipeMes
  readonly buySource: OriginalInventoryRecipeMes
  /** Complete source bytes/rows are retained; only these selected recipes and
   * their complete template closure are admitted by this captured definition. */
  readonly recipes: readonly OriginalInventorySourceRecipe[]
  readonly templates: readonly OriginalInventoryRecipeTemplate[]
  readonly sourceHashes: Readonly<Record<string, string>>
}
const brandedContents = new WeakSet<object>(),
  brandedTemplates = new WeakMap<object, OriginalInventoryRecipeContent>()
const hash = (value: Uint8Array | string): string => createHash('sha256').update(value).digest('hex')
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 1024 &&
  value === value.trim() &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const integer = (value: unknown, low = -0x80000000, high = 0x7fffffff): value is number =>
  Number.isSafeInteger(value) && (value as number) >= low && (value as number) <= high
const file = (value: unknown): value is OriginalInventoryRecipeFile =>
  exact(value, ['path', 'sha256']) &&
  path(value.path) &&
  typeof value.sha256 === 'string' &&
  /^[a-f0-9]{64}$/.test(value.sha256)
const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
function fail(detail: string): never {
  throw Object.assign(new Error(`Original inventory recipes: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_INVENTORY_RECIPES',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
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
function itemSale(fields: Readonly<Record<string, OriginalFieldValue>>): OriginalMerchantItemSaleSource {
  const hpPoints = int(fields, 'HP_PTS'),
    hpAdjustment = int(fields, 'HP_ADJ'),
    hpDamage = int(fields, 'HP_DAMAGE'),
    hpMaximum = hpPoints + hpAdjustment,
    hpCurrent = hpMaximum - hpDamage
  // Reject native signed overflow explicitly; do not clamp zero/negative HP or
  // confuse the separate CURRENT_AID destroyed selector with a tombstone flag.
  check(integer(hpMaximum) && integer(hpCurrent), 'source item HP arithmetic overflows signed int32')
  return { currentAid: int(fields, 'CURRENT_AID') >>> 0, hpPoints, hpAdjustment, hpDamage, hpMaximum, hpCurrent }
}
function component(raw: RawEntityDocument, key: string): Record<string, unknown> {
  const value = raw[key]
  check(record(value), `missing complete ${key} projection`)
  return value
}
// Original EXE 00468610 and tables005B37FC/005B384C, bound by the private
// installed-recipe census. This first profile contains precisely these families.
const ranges = Object.freeze({ Food: [10057, 10145], Written: [14062, 14130], Generic: [15065, 15213] } as const)
function basicRange(id: number): boolean {
  return Object.values(ranges).some(([low, high]) => id >= low && id < high)
}

/** A strict bounded brace profile for these source files, not a generic native
 * MES implementation. Values are exact bytes; headers/labels outside braces remain
 * in text. Native row semantics are handled by the shared original parser. */
function mes(input: Buffer, sourceEntry: string): OriginalInventoryRecipeMes {
  check(input.length > 0 && input.length <= 1024 * 1024 && !input.includes(0), 'empty/oversized/NUL MES')
  const text = input.toString('latin1')
  check(!/[\x80-\uffff]/.test(text), 'MES is outside the bounded ASCII source profile')
  const tokens: { text: string; offset: number }[] = []
  for (let cursor = 0; cursor < text.length; ) {
    if (text[cursor] === '/' && text[cursor + 1] === '/') {
      const end = text.indexOf('\n', cursor)
      cursor = end < 0 ? text.length : end + 1
      continue
    }
    check(text[cursor] !== '}', 'unmatched MES closing brace')
    if (text[cursor] !== '{') {
      cursor++
      continue
    }
    const end = text.indexOf('}', cursor + 1)
    check(end >= 0 && !text.slice(cursor + 1, end).includes('{'), 'malformed MES brace field')
    tokens.push({ text: text.slice(cursor + 1, end), offset: cursor })
    check(tokens.length <= 8192, 'oversized MES row count')
    cursor = end + 1
  }
  check(tokens.length > 0 && tokens.length % 2 === 0, 'incomplete MES key/value pair')
  const rows: OriginalInventoryRecipeMesRow[] = [],
    ids = new Set<number>()
  for (let index = 0; index < tokens.length; index += 2) {
    const key = tokens[index]!,
      value = tokens[index + 1]!
    check(/^\s*\d+\s*$/.test(key.text), 'invalid MES identity')
    const id = Number(key.text)
    check(integer(id, 0) && !ids.has(id) && value.text.length <= 1999, 'duplicate/oversized MES identity/value')
    ids.add(id)
    rows.push({ id, text: value.text, sourceOffset: key.offset, valueOffset: value.offset + 1 })
  }
  return { sourceEntry, sha256: hash(input), text, rows }
}
export function assertOriginalInventoryRecipeContent(value: unknown): asserts value is OriginalInventoryRecipeContent {
  check(!!value && typeof value === 'object' && brandedContents.has(value), 'uncaptured recipe content')
}
export function assertOriginalInventoryRecipeTemplate(
  value: unknown,
  content?: OriginalInventoryRecipeContent,
): asserts value is OriginalInventoryRecipeTemplate {
  check(!!value && typeof value === 'object' && brandedTemplates.has(value), 'uncaptured recipe template')
  if (content !== undefined) {
    assertOriginalInventoryRecipeContent(content)
    check(brandedTemplates.get(value as object) === content, 'template belongs to another captured recipe content')
  }
}
export function originalInventoryRecipeTemplate(
  content: OriginalInventoryRecipeContent,
  basicPrototypeId: number,
): OriginalInventoryRecipeTemplate {
  assertOriginalInventoryRecipeContent(content)
  const value = content.templates.find(row => row.basicPrototypeId === basicPrototypeId)
  check(value, 'basic prototype is outside the admitted recipe closure')
  assertOriginalInventoryRecipeTemplate(value, content)
  return value
}
export function originalInventoryRecipe(
  content: OriginalInventoryRecipeContent,
  id: number,
): OriginalInventorySourceRecipe {
  assertOriginalInventoryRecipeContent(content)
  const value = content.recipes.find(row => row.id === id)
  check(value, 'source recipe is outside the admitted selection')
  return value
}

/** Byte-backed content only. No runtime object, prototype flag, caller boolean,
 * or generated-looking identity receives ownership/birth permission here. */
export async function loadOriginalInventoryRecipes(
  value: unknown,
  reader: OriginalInventoryRecipeReader,
): Promise<OriginalInventoryRecipeContent | null> {
  if (value === null || value === undefined) return null
  const extras = record(value) && (value.version === 2 || value.version === 3) ? value.birthOnlyPrototypes : []
  check(
    Array.isArray(extras) &&
      extras.length <= 128 &&
      extras.every(id => integer(id, 1) && basicRange(id)) &&
      new Set(extras).size === extras.length,
    'invalid birth-only prototype selection',
  )
  check(
    exact(value, [
      'format',
      'version',
      'profile',
      'sourceProfile',
      'recipes',
      'prototypes',
      'visualSources',
      ...(record(value) && (value.version === 2 || value.version === 3) ? ['birthOnlyPrototypes'] : []),
    ]) &&
      value.format === 'openarcanum-original-inventory-recipe-content' &&
      (value.version === 1 || value.version === 2 || value.version === 3) &&
      value.profile === 'original-inventory-recipes-v1' &&
      value.sourceProfile === 'installed-inventory-ascii-v1' &&
      exact(value.recipes, ['source', 'buySource', 'selectedIds']) &&
      file(value.recipes.source) &&
      file(value.recipes.buySource) &&
      isDeepStrictEqual(value.recipes.selectedIds, [5]) &&
      Array.isArray(value.prototypes) &&
      value.prototypes.length === 39 + extras.length &&
      value.prototypes.every(
        row =>
          exact(row, ['basicPrototypeId', 'prototypeId', 'source', 'facts']) &&
          integer(row.basicPrototypeId, 1) &&
          integer(row.prototypeId, 1) &&
          file(row.source) &&
          file(row.facts),
      ) &&
      exact(value.visualSources, ['itemGround', 'itemInventory', 'itemPaper', 'itemSchematic', 'arts']) &&
      file(value.visualSources.itemGround) &&
      file(value.visualSources.itemInventory) &&
      file(value.visualSources.itemPaper) &&
      file(value.visualSources.itemSchematic) &&
      Array.isArray(value.visualSources.arts) &&
      value.visualSources.arts.length > 0 &&
      value.visualSources.arts.length <= 4 * (39 + extras.length) &&
      value.visualSources.arts.every(
        row =>
          exact(row, ['rawId', 'sourceEntry', 'file']) &&
          integer(row.rawId, 0, 0xffffffff) &&
          path(row.sourceEntry) &&
          file(row.file),
      ),
    'invalid descriptor or unsupported selected profile',
  )
  const d = structuredClone(value) as unknown as OriginalInventoryRecipeDocument
  const birthOnly = [...extras].sort((a, b) => a - b)
  check(
    reader && typeof reader.readBytes === 'function' && typeof reader.readJson === 'function',
    'source byte/JSON readers are required',
  )
  const readBytes = reader.readBytes.bind(reader),
    readJson = reader.readJson.bind(reader),
    captured = new Map<string, { hash: string; bytes: Buffer }>()
  let totalBytes = 0
  const bytes = async (ref: OriginalInventoryRecipeFile, maximum = 4 * 1024 * 1024): Promise<Buffer> => {
    const old = captured.get(ref.path)
    if (old) {
      check(old.hash === ref.sha256 && old.bytes.length <= maximum, 'conflicting source declaration')
      return old.bytes
    }
    const input = await readBytes(ref.path)
    check(input instanceof Uint8Array && input.length <= maximum, `missing/bounded ${ref.path}`)
    const copy = Buffer.from(input)
    check(hash(copy) === ref.sha256, `changed ${ref.path}`)
    totalBytes += copy.length
    check(totalBytes <= 64 * 1024 * 1024, 'captured content exceeds64MiB')
    captured.set(ref.path, { hash: ref.sha256, bytes: copy })
    return copy
  }
  const json = async (ref: OriginalInventoryRecipeFile): Promise<unknown> => {
    let result: unknown
    try {
      result = JSON.parse((await bytes(ref)).toString('utf8'))
    } catch {
      return fail(`invalid JSON ${ref.path}`)
    }
    check(isDeepStrictEqual(result, await readJson(ref.path)), 'JSON changed during capture')
    return result
  }
  const source = mes(await bytes(d.recipes.source, 1024 * 1024), 'rules/InvenSource.mes'),
    buySource = mes(await bytes(d.recipes.buySource, 1024 * 1024), 'rules/InvenSourceBuy.mes')
  check(
    source.rows.length === 123 && source.rows.every((row, index) => row.id === index + 1),
    'complete recipe source must contain continuous identities1..123',
  )
  const artTables = new Map<string, ReadonlyMap<number, string>>()
  for (const [entry, ref] of [
    ['art/item/item_ground.mes', d.visualSources.itemGround],
    ['art/item/item_inven.mes', d.visualSources.itemInventory],
    ['art/item/item_paper.mes', d.visualSources.itemPaper],
    ['art/item/item_schematic.mes', d.visualSources.itemSchematic],
  ] as const) {
    const parsed = mes(await bytes(ref, 1024 * 1024), entry)
    artTables.set(entry, new Map(parsed.rows.map(row => [row.id, row.text])))
  }
  const arts = new Map<number, { visual: Readonly<Record<string, unknown>>; proof: OriginalInventoryRecipeArt }>(),
    usedArts = new Set<number>()
  for (const row of d.visualSources.arts) {
    check(!arts.has(row.rawId) && row.rawId >>> 28 === 6, 'duplicate or unsupported item ART identity')
    const resolved = resolveOriginalVisualArt(row.rawId, { mes: artTables })
    check(
      resolved.sourceEntry.toLowerCase() === row.sourceEntry.toLowerCase(),
      'source ART filename differs from original selectors/MES',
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
      'unavailable ART rotation/frame/palette',
    )
    const selected = art.frames.find(row => row.rotation === rotation && row.frame === frame)
    check(selected, 'missing selected ART frame')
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
  const artFor = (rawId: number) => {
    const found = arts.get(rawId >>> 0)
    check(found, 'undeclared source ART')
    usedArts.add(rawId >>> 0)
    return found
  }
  const templates: Omit<OriginalInventoryRecipeTemplate, 'contentIdentity'>[] = [],
    byBasic = new Map<number, OriginalObjectRecord>(),
    serialized = new Set<number>()
  for (const row of d.prototypes) {
    check(
      !byBasic.has(row.basicPrototypeId) &&
        !serialized.has(row.prototypeId) &&
        row.prototypeId === row.basicPrototypeId + 20 &&
        basicRange(row.basicPrototypeId),
      'duplicate or invalid basic/serialized prototype mapping',
    )
    const facts = await json(row.facts)
    check(
      record(facts) &&
        path(facts.sourceEntry) &&
        /^proto\/\d{6}[^/]*\.pro$/i.test(facts.sourceEntry) &&
        Number(/^proto\/(\d{6})/i.exec(facts.sourceEntry)![1]) === row.prototypeId,
      'invalid native prototype source identity',
    )
    const native = parseOriginalPrototype(await bytes(row.source), facts.sourceEntry),
      limits = ranges[native.type as keyof typeof ranges]
    check(
      native.prototype === row.prototypeId &&
        isDeepStrictEqual(native, facts) &&
        limits &&
        row.basicPrototypeId >= limits[0] &&
        row.basicPrototypeId < limits[1],
      'complete native prototype bytes/facts/type differ',
    )
    // Version3 retains the complete native header array for explicit birth-only
    // templates. Stock recipe5 and older descriptors keep their null policy.
    // Never erase hooks to make a prototype fit a creation profile.
    const nativeAttachments = d.version === 3 && birthOnly.includes(row.basicPrototypeId)
    check(
      (nativeAttachments || native.fields.SCRIPTS_IDX === null) && native.fields.ITEM_PARENT === null,
      'selected profile requires native null script attachments and parent',
    )
    const groundId = int(native.fields, 'CURRENT_AID') >>> 0,
      inventoryId = int(native.fields, 'ITEM_INV_AID') >>> 0
    check(
      groundId >>> 28 === 6 &&
        ((groundId >>> 12) & 3) === 0 &&
        inventoryId >>> 28 === 6 &&
        ((inventoryId >>> 12) & 3) === 1,
      'native ground/inventory ART roles differ',
    )
    const groundArt = artFor(groundId),
      inventoryArt = artFor(inventoryId)
    for (const field of ['AID', 'DESTROYED_AID', 'SHADOW', 'LIGHT_AID']) {
      const rawId = int(native.fields, field) >>> 0
      if (rawId !== 0xffffffff) artFor(rawId)
    }
    for (const field of ['OVERLAY_FORE', 'OVERLAY_BACK', 'UNDERLAY', 'OVERLAY_LIGHT_AID']) {
      const array = native.fields[field]
      if (array === null) continue
      check(
        record(array) && array.kind === 'sparse-array' && array.elementSize === 4 && Array.isArray(array.entries),
        `invalid native ${field}`,
      )
      for (const entry of array.entries) {
        check(
          record(entry) && typeof entry.bytes === 'string' && /^[a-f0-9]{8}$/.test(entry.bytes),
          `invalid native ${field} entry`,
        )
        const rawId = Buffer.from(entry.bytes, 'hex').readUInt32LE()
        if (rawId !== 0xffffffff) artFor(rawId)
      }
    }
    const projected = projectOriginalEntity(native, native, {
        mapName: 'InventoryRecipes',
        prototype: true,
        resolveArt: rawId => artFor(rawId).visual,
      }),
      raw = projected.document as RawEntityDocument
    // Generic PRO projection omits the null Item parent and null LOCATION.
    // Native create starts with these explicit aliases, so stale loaded JSON
    // cannot provide a nonnull parent or pose through ordinary inheritance.
    component(raw, 'Item').parent = null
    if (native.fields.LOCATION === null) component(raw, 'Base').location = [0, 0]
    check(
      Array.isArray(component(raw, 'Base').location) &&
        Array.isArray(component(raw, 'Base').offset) &&
        (nativeAttachments || Object.keys(projected.scriptSlots).length === 0),
      'incomplete native template pose/attachments',
    )
    const sourceFlags = captureOriginalItemIdentification(component(raw, 'Item').flags as string[]).sourceFlags,
      span = native.fieldSpans.SCRIPTS_IDX
    check(span, 'missing native attachment source span')
    templates.push({
      basicPrototypeId: row.basicPrototypeId,
      prototypeId: row.prototypeId,
      type: native.type as OriginalInventoryItemType,
      sourceSha256: native.sourceSha256,
      sourceEntry: native.sourceEntry,
      sourceRecord: native,
      fields: native.fields,
      sourceRaw: raw,
      slots: projected.scriptSlots,
      sourceFlags,
      attachmentProof: { kind: native.fields.SCRIPTS_IDX === null ? 'native-null' : 'native-array', sourceSpan: span },
      groundArt: groundArt.proof,
      inventoryArt: inventoryArt.proof,
      footprint: originalInventoryFootprint(inventoryArt.proof),
      weight: { base: int(native.fields, 'ITEM_WEIGHT'), magicAdjustment: int(native.fields, 'ITEM_MAGIC_WEIGHT_ADJ') },
      barter: {
        type: native.typeId,
        magicTechComplexity: int(native.fields, 'ITEM_MAGIC_TECH_COMPLEXITY'),
        itemFlags: int(native.fields, 'ITEM_FLAGS') >>> 0,
        worth: int(native.fields, 'ITEM_WORTH'),
        inventoryLocation: int(native.fields, 'ITEM_INV_LOCATION'),
      },
      sale: itemSale(native.fields),
    })
    byBasic.set(row.basicPrototypeId, native)
    serialized.add(row.prototypeId)
  }
  const selected = source.rows.find(row => row.id === 5)
  check(selected, 'missing selected recipe5')
  const recipe = parseOriginalInventorySourceRow(selected, {
    sourceEntry: source.sourceEntry,
    validateBasicPrototype: basicRange,
    validateResolvedPrototype: id => byBasic.has(id),
  })
  const usedPrototypes = new Set(recipe.entries.map(row => row.prototype))
  check(
    recipe.entries.length === 46 &&
      usedPrototypes.size === 39 &&
      birthOnly.every(id => !usedPrototypes.has(id) && byBasic.has(id)) &&
      byBasic.size === usedPrototypes.size + birthOnly.length &&
      [...byBasic.keys()].every(id => usedPrototypes.has(id) || birthOnly.includes(id)) &&
      usedArts.size === arts.size,
    'incomplete or unused selected recipe/birth/prototype/ART closure',
  )
  const sourceHashes = Object.fromEntries(
    [...captured].sort(([a], [b]) => order(a, b)).map(([name, value]) => [name, value.hash]),
  )
  const identity = hash(
    JSON.stringify([
      d.profile,
      d.sourceProfile,
      sourceHashes,
      recipe,
      ...(d.version === 2 || d.version === 3 ? [{ birthOnlyPrototypes: birthOnly }] : []),
      ...(d.version === 3 ? ['native-item-attachments-v1'] : []),
    ]),
  )
  const capturedTemplates = templates
    .sort((a, b) => a.basicPrototypeId - b.basicPrototypeId)
    .map(row => freeze({ ...row, contentIdentity: identity }))
  const result = freeze<OriginalInventoryRecipeContent>({
    profile: d.profile,
    sourceProfile: d.sourceProfile,
    identity,
    source,
    buySource,
    recipes: [recipe],
    templates: capturedTemplates,
    sourceHashes,
  })
  brandedContents.add(result)
  for (const template of capturedTemplates) brandedTemplates.set(template, result)
  return result
}
