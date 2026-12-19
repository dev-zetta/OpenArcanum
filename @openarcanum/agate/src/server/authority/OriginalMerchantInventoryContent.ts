// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { readOwnedRegistryGenerationMetadata, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import { isDeepStrictEqual } from 'node:util'
import {
  parseOriginalMobile,
  parseOriginalPrototype,
  type OriginalObjectRecord,
  type OriginalFieldValue,
} from '@openarcanum/original-formats/maps/OriginalObject'
import {
  projectOriginalEntity,
  resolveOriginalEntityFields,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { OriginalSocialWorldEntry } from '../dialogue/OriginalSocialCatalog'
import {
  originalInventoryFootprint,
  type OriginalInventoryFootprint,
  type OriginalInventoryItemType,
} from '../trade/OriginalInventoryGrid'
import type { OriginalBarterItemFacts } from '../trade/OriginalBarterRules'
import type { AuthorityEntity } from './AuthorityTypes'
import {
  loadOriginalGenerators,
  matchesOriginalGeneratorDocument,
  type OriginalGeneratorsContent,
  type OriginalGeneratorsDocument,
  type OriginalGeneratorMemberDocument,
  type OriginalGeneratorPrototypeDocument,
} from './OriginalGenerators'
import { loadOriginalInventorySources, type OriginalInventorySourcesDocument } from './OriginalInventorySources'
import type { OriginalNpcCopyMember } from './OriginalNpcCopyEcs'
import { captureOriginalItemIdentification } from './OriginalItemIdentification'
import type { OriginalMerchantItemSaleSource } from './OriginalInventoryRecipeContent'

export interface OriginalMerchantInventoryFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalMerchantInventoryDocument {
  readonly format: 'openarcanum-original-merchant-inventory'
  readonly version: 1
  readonly profile: 'source-gaylin-merchant-inventory-v1'
  readonly sourceProfile: 'archive-editor-mob-v1'
  readonly mapId: string
  readonly sourceNpcId: string
  readonly stockId: string
  readonly generators: OriginalMerchantInventoryFile
  readonly inventorySources: OriginalMerchantInventoryFile
  readonly stockItems: readonly OriginalGeneratorMemberDocument[]
  readonly prototypes: readonly OriginalGeneratorPrototypeDocument[]
  readonly visualSources: {
    readonly itemGround: OriginalMerchantInventoryFile
    readonly itemInventory: OriginalMerchantInventoryFile
    readonly container: OriginalMerchantInventoryFile
    readonly arts: readonly {
      readonly rawId: number
      readonly sourceEntry: string
      readonly file: OriginalMerchantInventoryFile
    }[]
  }
}
export interface OriginalMerchantInventoryReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
  readonly world: readonly OriginalSocialWorldEntry[]
  readonly entities: ReadonlyMap<string, AuthorityEntity>
  readonly generator: OriginalGeneratorsContent
  readonly inventorySources: ReadonlyMap<string, number>
}
export interface OriginalMerchantInventoryItem {
  readonly sourceId: string
  readonly ownerId: string
  readonly listSlot: number
  readonly type: OriginalInventoryItemType
  readonly prototypeId: number
  readonly sourceSha256: string
  readonly prototypeSha256: string
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly raw: RawEntityDocument
  readonly slots: OriginalNpcCopyMember['slots']
  readonly sourceFlags: readonly string[]
  readonly inventoryArt: Readonly<{
    rawId: number
    sourceEntry: string
    sha256: string
    rotation: number
    frame: number
    width: number
    height: number
  }>
  readonly footprint: OriginalInventoryFootprint
  readonly weight: Readonly<{ base: number; magicAdjustment: number }>
  readonly barter: OriginalBarterItemFacts
  readonly sale: OriginalMerchantItemSaleSource
}
export interface OriginalMerchantInventoryContent {
  readonly profile: 'source-gaylin-merchant-inventory-v1'
  readonly identity: string
  readonly sourceNpcId: string
  readonly stockId: string
  readonly stockRecipe: 5
  readonly generatorIdentity: string
  readonly fixedItems: readonly OriginalMerchantInventoryItem[]
  readonly copiedItems: readonly OriginalMerchantInventoryItem[]
  readonly stockRaw: RawEntityDocument
  readonly initialStockGold: Readonly<{ sourceId: string; quantity: 1143 }>
  readonly stockArt: Readonly<{
    rawId: number
    sourceEntry: string
    sha256: string
    rotation: number
    frame: number
    palette: number
    originalFlags: number
    flipped: boolean
    width: number
    height: number
    hotspot: readonly [number, number]
    offset: readonly [number, number]
    scale: number
    blitFlags: number
    alpha: number
    color: number
  }>
  readonly sourceHashes: Readonly<Record<string, string>>
}
const branded = new WeakSet<object>()
const generatorBindings = new WeakMap<OriginalMerchantInventoryContent, OriginalGeneratorsContent>()
const worldBindings = new WeakMap<OriginalMerchantInventoryContent, readonly OriginalSocialWorldEntry[]>()
const itemTypes = new Set<string>([
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
])
const hash = (value: string | Uint8Array): string => createHash('sha256').update(value).digest('hex')
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v))
const exact = (v: unknown, keys: readonly string[]): v is Record<string, unknown> =>
  record(v) && Reflect.ownKeys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k))
const path = (v: unknown): v is string =>
  typeof v === 'string' &&
  !!v &&
  v.length <= 1024 &&
  v.trim() === v &&
  !/[\\:\x00-\x1f\x7f]/.test(v) &&
  v.split('/').every(p => !!p && p !== '.' && p !== '..')
const integer = (v: unknown, low = -0x80000000, high = 0x7fffffff): v is number =>
  Number.isSafeInteger(v) && (v as number) >= low && (v as number) <= high
const file = (v: unknown): v is OriginalMerchantInventoryFile =>
  exact(v, ['path', 'sha256']) && path(v.path) && typeof v.sha256 === 'string' && /^[a-f0-9]{64}$/.test(v.sha256)
const member = (v: unknown): v is OriginalGeneratorMemberDocument =>
  exact(v, ['sourceId', 'source', 'facts', 'runtime']) &&
  path(v.sourceId) &&
  file(v.source) &&
  file(v.facts) &&
  file(v.runtime)
const prototype = (v: unknown): v is OriginalGeneratorPrototypeDocument =>
  exact(v, ['prototypeId', 'source', 'facts', 'runtime']) &&
  integer(v.prototypeId, 1) &&
  file(v.source) &&
  file(v.facts) &&
  file(v.runtime)
function fail(detail: string): never {
  throw Object.assign(new Error(`Original merchant inventory: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_MERCHANT_INVENTORY',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function frozen<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) frozen(child)
    Object.freeze(value)
  }
  return value
}
const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
function int(fields: Readonly<Record<string, OriginalFieldValue>>, name: string): number {
  const value = fields[name]
  check(integer(value), `explicit native ${name} is required`)
  return value
}
function itemSale(fields: Readonly<Record<string, OriginalFieldValue>>): OriginalMerchantItemSaleSource {
  const hpPoints = int(fields, 'HP_PTS'),
    hpAdjustment = int(fields, 'HP_ADJ'),
    hpDamage = int(fields, 'HP_DAMAGE'),
    hpMaximum = hpPoints + hpAdjustment,
    hpCurrent = hpMaximum - hpDamage
  // Primary0043D690/0043D5A0/0043D600 has no item HP clamp. Signed overflow
  // rejection is an explicit authority policy; zero/negative facts stay intact.
  check(integer(hpMaximum) && integer(hpCurrent), 'source item HP arithmetic overflows signed int32')
  return { currentAid: int(fields, 'CURRENT_AID') >>> 0, hpPoints, hpAdjustment, hpDamage, hpMaximum, hpCurrent }
}
function component(raw: RawEntityDocument, name: string): Record<string, unknown> {
  const value = raw[name]
  check(record(value), `missing source ${name}`)
  return value
}
function guid(fields: Readonly<Record<string, OriginalFieldValue>>, name: string): string | null {
  const v = fields[name]
  if (v === null || (record(v) && v.kind === 'null')) return null
  check(record(v) && v.kind === 'guid' && typeof v.id === 'string', `unsupported native ${name}`)
  return v.id
}
function mes(bytes: Uint8Array): ReadonlyMap<number, string> {
  const result = new Map<number, string>()
  for (const row of Buffer.from(bytes)
    .toString('latin1')
    .matchAll(/\{\s*(\d+)\s*\}\s*\{([^}]*)\}/g)) {
    const id = Number(row[1])
    check(integer(id, 0) && !result.has(id), 'duplicate or invalid ART MES row')
    result.set(id, row[2]!)
  }
  check(result.size > 0 && result.size <= 65536, 'empty or oversized ART MES')
  return result
}
/** A captured definition is immutable authority content, never an assertion by
 * a caller or a newly captured view of mutable live inventory. */
export function assertOriginalMerchantInventoryContent(
  value: unknown,
): asserts value is OriginalMerchantInventoryContent {
  check(!!value && typeof value === 'object' && branded.has(value), 'uncaptured merchant definition')
}
export function assertOriginalMerchantInventoryGenerator(
  content: OriginalMerchantInventoryContent,
  generator: OriginalGeneratorsContent,
): void {
  assertOriginalMerchantInventoryContent(content)
  check(generatorBindings.get(content) === generator, 'merchant generator source binding differs')
}
export function assertOriginalMerchantInventoryWorld(
  content: OriginalMerchantInventoryContent,
  world: readonly OriginalSocialWorldEntry[],
): void {
  assertOriginalMerchantInventoryContent(content)
  const projection = (rows: readonly OriginalSocialWorldEntry[]) =>
    rows
      .map(row => [row.sourcePath, row.mapId, row.type, row.prototype, row.role])
      .sort((a, b) => order(a[0] as string, b[0] as string))
  const captured = worldBindings.get(content)
  check(
    captured && isDeepStrictEqual(projection(captured), projection(world)),
    'merchant complete source world binding differs',
  )
}

/** Full byte-backed intake for one reviewed source merchant. This grants no
 * container access, item transfer, currency, use, equipment or script capability.
 * Native ordered owner lists and grid locations remain separate identities. */
export async function loadOriginalMerchantInventory(
  value: unknown,
  reader: OriginalMerchantInventoryReader,
): Promise<OriginalMerchantInventoryContent | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, [
      'format',
      'version',
      'profile',
      'sourceProfile',
      'mapId',
      'sourceNpcId',
      'stockId',
      'generators',
      'inventorySources',
      'stockItems',
      'prototypes',
      'visualSources',
    ]) &&
      value.format === 'openarcanum-original-merchant-inventory' &&
      value.version === 1 &&
      value.profile === 'source-gaylin-merchant-inventory-v1' &&
      value.sourceProfile === 'archive-editor-mob-v1' &&
      path(value.mapId) &&
      !value.mapId.includes('/') &&
      path(value.sourceNpcId) &&
      path(value.stockId) &&
      file(value.generators) &&
      file(value.inventorySources) &&
      Array.isArray(value.stockItems) &&
      value.stockItems.length === 28 &&
      value.stockItems.every(member) &&
      Array.isArray(value.prototypes) &&
      value.prototypes.length > 0 &&
      value.prototypes.length <= 35 &&
      value.prototypes.every(prototype) &&
      exact(value.visualSources, ['itemGround', 'itemInventory', 'container', 'arts']) &&
      file(value.visualSources.itemGround) &&
      file(value.visualSources.itemInventory) &&
      file(value.visualSources.container) &&
      Array.isArray(value.visualSources.arts) &&
      value.visualSources.arts.length > 0 &&
      value.visualSources.arts.length <= 128 &&
      value.visualSources.arts.every(
        row =>
          exact(row, ['rawId', 'sourceEntry', 'file']) &&
          integer(row.rawId, 0, 0xffffffff) &&
          path(row.sourceEntry) &&
          file(row.file),
      ),
    'invalid descriptor',
  )
  const d = structuredClone(value) as unknown as OriginalMerchantInventoryDocument
  check(
    reader.entities instanceof Map && reader.inventorySources instanceof Map && Array.isArray(reader.world),
    'loaded source services unavailable',
  )
  const entities = reader.entities,
    registryRows = [...entities],
    sourceWorld = reader.world,
    world = structuredClone(sourceWorld),
    generator = reader.generator,
    recipes = reader.inventorySources,
    recipeRows = [...recipes]
  check(
    generator &&
      generator.sourceProfile === d.sourceProfile &&
      generator.mapId === d.mapId &&
      generator.copySource.npc.sourceId === d.sourceNpcId &&
      component(generator.copySource.npc.raw, 'Npc').substituteInventoryId === d.stockId,
    'source generator/substitute binding differs',
  )
  const captured = new Map<string, { hash: string; bytes: Buffer }>()
  const bytes = async (ref: OriginalMerchantInventoryFile, maximum = 4 * 1024 * 1024): Promise<Buffer> => {
    const old = captured.get(ref.path)
    if (old) {
      check(old.hash === ref.sha256 && old.bytes.length <= maximum, 'conflicting source declaration')
      return old.bytes
    }
    const input = await reader.readBytes(ref.path)
    check(input instanceof Uint8Array && input.length <= maximum, `missing/bounded ${ref.path}`)
    const copy = Buffer.from(input)
    check(hash(copy) === ref.sha256, `changed ${ref.path}`)
    captured.set(ref.path, { hash: ref.sha256, bytes: copy })
    return copy
  }
  const json = async (ref: OriginalMerchantInventoryFile): Promise<unknown> => {
    let result: unknown
    try {
      result = JSON.parse((await bytes(ref)).toString('utf8'))
    } catch {
      return fail(`invalid JSON ${ref.path}`)
    }
    check(isDeepStrictEqual(result, await reader.readJson(ref.path)), `JSON changed during capture ${ref.path}`)
    return result
  }
  const generatorDocument = (await json(d.generators)) as OriginalGeneratorsDocument,
    inventoryDocument = (await json(d.inventorySources)) as OriginalInventorySourcesDocument
  // The prior services are not accepted as caller-supplied proof: reparse their
  // complete hashed declarations and compare their resulting identities.
  const delegated = {
    world,
    entities,
    readBytes: async (filename: string) => {
      const old = captured.get(filename)
      if (old) return Buffer.from(old.bytes)
      const input = await reader.readBytes(filename)
      if (!(input instanceof Uint8Array)) return undefined
      check(input.length <= 64 * 1024 * 1024, `oversized delegated source ${filename}`)
      const copy = Buffer.from(input)
      captured.set(filename, { hash: hash(copy), bytes: copy })
      return Buffer.from(copy)
    },
    readJson: (filename: string) => reader.readJson(filename),
  }
  const verifiedGenerator = await loadOriginalGenerators(generatorDocument, delegated),
    verifiedRecipes = await loadOriginalInventorySources(inventoryDocument, delegated)
  check(
    verifiedGenerator &&
      verifiedGenerator.identity === generator.identity &&
      isDeepStrictEqual(verifiedGenerator.copySource, generator.copySource) &&
      isDeepStrictEqual(
        [...verifiedRecipes].sort(([a], [b]) => order(a, b)),
        [...recipes].sort(([a], [b]) => order(a, b)),
      ) &&
      recipes.get(d.stockId) === 5,
    'loaded generator or complete recipe catalogue differs',
  )
  const stock = inventoryDocument.owners.find(row => row.sourceId === d.stockId)
  check(stock && stock.inventorySource === 5 && stock.mapId === d.mapId, 'source stock recipe is not five')
  const byPath = new Map<string, OriginalSocialWorldEntry>(),
    byGuid = new Map<string, OriginalSocialWorldEntry>()
  for (const row of world) {
    check(!byPath.has(row.sourcePath), 'duplicate source world identity')
    byPath.set(row.sourcePath, row)
    const id = row.sourcePath.match(/\/([A-F0-9]{8}(?:-[A-F0-9]{4}){3}-[A-F0-9]{12})\.json$/)?.[1]
    if (id) {
      check(!byGuid.has(id), 'ambiguous source GUID')
      byGuid.set(id, row)
    }
  }
  const arts = new Map<
      number,
      {
        visual: Record<string, unknown>
        proof: OriginalMerchantInventoryItem['inventoryArt']
        hotspot: readonly [number, number]
      }
    >(),
    usedArts = new Set<number>()
  const artOptions = {
    mes: new Map([
      ['art/item/item_ground.mes', mes(await bytes(d.visualSources.itemGround))],
      ['art/item/item_inven.mes', mes(await bytes(d.visualSources.itemInventory))],
      ['art/container/container.mes', mes(await bytes(d.visualSources.container))],
    ]),
  }
  for (const row of d.visualSources.arts) {
    check(!arts.has(row.rawId) && [6, 7].includes(row.rawId >>> 28), 'duplicate or unreviewed ART identity')
    const resolved = resolveOriginalVisualArt(row.rawId, artOptions)
    check(
      resolved.sourceEntry.toLowerCase() === row.sourceEntry.toLowerCase(),
      'source ART filename differs from original selectors/MES',
    )
    const art = parseArt(await bytes(row.file, 64 * 1024 * 1024), row.sourceEntry, { trailingData: 'preserve' })
    const presented = applyOriginalVisualArtPresentation(resolved, {
      sourceFlags: art.header.flags,
      storedRotations: art.storedRotations,
      framesPerRotation: art.header.framesPerRotation,
      paletteSlots: art.palettes.map(p => p.slot),
      sourceSha256: art.sha256,
    })
    const rotation = presented.visual.rotation,
      frame = presented.visual.frame
    check(integer(rotation, 0, 7) && integer(frame, 0, 4095), 'invalid ART selection')
    const selected = art.frames.find(row => row.rotation === rotation && row.frame === frame)
    check(selected, 'missing selected ART frame')
    arts.set(row.rawId, {
      visual: presented.visual as Record<string, unknown>,
      proof: {
        rawId: row.rawId,
        sourceEntry: row.sourceEntry,
        sha256: art.sha256,
        rotation,
        frame,
        width: selected.width,
        height: selected.height,
      },
      hotspot: [selected.hotspot.x, selected.hotspot.y],
    })
  }
  const resolveArt = (id: number): Record<string, unknown> => {
    const raw = id >>> 0,
      art = arts.get(raw)
    check(art, 'undeclared source ART')
    usedArts.add(raw)
    return art.visual
  }
  const prototypes = new Map<number, { record: OriginalObjectRecord; raw: RawEntityDocument }>(),
    usedPrototypes = new Set<number>()
  for (const row of [...d.prototypes, stock.prototype]) {
    check(!prototypes.has(row.prototypeId), 'duplicate prototype declaration')
    const facts = await json(row.facts)
    check(record(facts) && typeof facts.sourceEntry === 'string', 'invalid complete PRO facts')
    const source = parseOriginalPrototype(await bytes(row.source), facts.sourceEntry)
    check(
      source.prototype === row.prototypeId &&
        isDeepStrictEqual(source, facts) &&
        (itemTypes.has(source.type) ||
          (source.type === 'Container' && row.prototypeId === stock.prototype.prototypeId)),
      'native PRO bytes/facts differ',
    )
    const projected = projectOriginalEntity(source, source, { mapName: d.mapId, prototype: true, resolveArt }),
      runtime = await json(row.runtime)
    // The source-backed startup template explicitly exposes the native null
    // Item parent. Older converter output omits this alias on PRO documents.
    // Accept exactly that one alias, only after proving the native null field.
    if (
      itemTypes.has(source.type) &&
      record(runtime) &&
      record(runtime.Item) &&
      Object.hasOwn(runtime.Item, 'parent') &&
      runtime.Item.parent === null &&
      guid(source.fields, 'ITEM_PARENT') === null
    )
      component(projected.document, 'Item').parent = null
    check(
      projected.relativePath === row.runtime.path && isDeepStrictEqual(projected.document, runtime),
      'complete prototype projection differs',
    )
    prototypes.set(row.prototypeId, { record: source, raw: projected.document })
  }
  const reviewed: (() => boolean)[] = [],
    usedItems = new Set<string>()
  const inspectLoaded = (id: string, raw: RawEntityDocument, source: OriginalObjectRecord) => {
    const entry = byPath.get(id),
      entity = entities.get(id)
    check(
      entry?.role === 'source' &&
        entry.mapId === d.mapId &&
        entry.type === source.type &&
        entry.prototype === source.prototype &&
        entity &&
        typeof entity.id === 'string' &&
        entity.id.length > 0 &&
        entity.id.length <= 1024 &&
        entity.id.trim() === entity.id &&
        !/[\x00-\x1f\x7f]/.test(entity.id) &&
        entity.sourcePath === id &&
        entity.map.id === d.mapId &&
        matchesOriginalGeneratorDocument(entity, raw),
      `loaded source object ${id} differs`,
    )
    const map = entity.map,
      manager = map.entityManager,
      registry = manager.entities,
      ownedRegistry = readOwnedRegistryGenerationMetadata(registry),
      prototype = entity.prototype,
      components = entity.components,
      tokens = [...components]
    const runtimeId = entity.id
    check(
      (ownedRegistry || registry instanceof Map) &&
        (ownedRegistry ? registryMapGet(registry, runtimeId) : registry.get(runtimeId)) === entity,
      `loaded source object ${id} has no exact runtime registration`,
    )
    const refs = Object.keys(raw).map(name => {
      const key = name[0]!.toLowerCase() + name.slice(1),
        value = Reflect.get(entity, key)
      return { key, value, proto: value && typeof value === 'object' ? Object.getPrototypeOf(value) : null }
    })
    reviewed.push(
      () =>
        entities.get(id) === entity &&
        entity.id === runtimeId &&
        entity.sourcePath === id &&
        entity.map === map &&
        map.id === d.mapId &&
        map.entityManager === manager &&
        manager.entities === registry &&
        (ownedRegistry ? registryMapGet(registry, runtimeId) : registry.get(runtimeId)) === entity &&
        entity.prototype === prototype &&
        entity.components === components &&
        components.length === tokens.length &&
        components.every((v: unknown, i: number) => v === tokens[i]) &&
        refs.every(
          row =>
            Reflect.get(entity, row.key) === row.value &&
            (!row.value || typeof row.value !== 'object' || Object.getPrototypeOf(row.value) === row.proto),
        ) &&
        matchesOriginalGeneratorDocument(entity, raw),
    )
  }
  const readObject = async (
    row: OriginalGeneratorMemberDocument,
    format: string,
    ownerId: string | null,
    slot: number,
  ): Promise<{
    source: OriginalObjectRecord
    fields: Readonly<Record<string, OriginalFieldValue>>
    raw: RawEntityDocument
    slots: OriginalNpcCopyMember['slots']
  }> => {
    check(!usedItems.has(row.sourceId), 'duplicate source object declaration')
    usedItems.add(row.sourceId)
    const facts = await json(row.facts)
    check(
      exact(facts, [
        'format',
        'version',
        'sourcePath',
        'type',
        'prototypeId',
        'mobile',
        'prototype',
        'effectiveFields',
      ]) &&
        facts.format === format &&
        facts.version === 1 &&
        facts.sourcePath === row.sourceId &&
        record(facts.mobile) &&
        typeof facts.mobile.sourceEntry === 'string',
      'invalid complete MOB facts',
    )
    const source = parseOriginalMobile(await bytes(row.source), facts.mobile.sourceEntry),
      proto = prototypes.get(source.prototype)
    check(
      proto &&
        facts.type === source.type &&
        facts.prototypeId === source.prototype &&
        isDeepStrictEqual(source, facts.mobile) &&
        isDeepStrictEqual(proto.record, facts.prototype),
      'complete native MOB/PRO facts differ',
    )
    const fields = resolveOriginalEntityFields(source, proto.record)
    check(isDeepStrictEqual(fields, facts.effectiveFields), 'native effective inheritance differs')
    usedPrototypes.add(source.prototype)
    const projected = projectOriginalEntity(source, proto.record, { mapName: d.mapId, resolveArt }),
      raw = projected.document
    check(projected.relativePath === row.sourceId, 'noncanonical source object path')
    if (ownerId !== null) {
      check(itemTypes.has(source.type), 'owner list includes a nonitem')
      const parent = guid(fields, 'ITEM_PARENT'),
        expected = byGuid.get(parent ?? '')
      check(
        expected?.sourcePath === ownerId &&
          expected.role === 'source' &&
          expected.mapId === d.mapId &&
          (component(raw, 'Base').flags as string[]).includes('Inventory'),
        'native parent/Inventory relationship differs',
      )
      component(raw, 'Item').parent = ownerId
      check(Number.isSafeInteger(slot) && slot >= 0, 'invalid original list slot')
    } else if (source.type === 'Container') {
      const list = fields.CONTAINER_INVENTORY_LIST_IDX
      check(
        record(list) && list.kind === 'sparse-array' && Array.isArray(list.entries),
        'missing native container inventory',
      )
      component(raw, 'Container').inventory = list.entries.map((entry: unknown, index: number) => {
        check(
          record(entry) &&
            entry.slot === index &&
            record(entry.value) &&
            entry.value.kind === 'guid' &&
            typeof entry.value.id === 'string',
          'non-dense native container inventory',
        )
        const child = byGuid.get(entry.value.id)
        check(
          child?.role === 'source' && child.mapId === d.mapId && itemTypes.has(child.type),
          'unresolved native container child',
        )
        return { id: child.sourcePath, slot: index }
      })
    }
    const runtime = await json(row.runtime)
    check(isDeepStrictEqual(runtime, raw), 'complete runtime source projection differs')
    inspectLoaded(row.sourceId, raw, source)
    return { source, fields, raw, slots: projected.scriptSlots }
  }
  const stockObject = await readObject(stock, 'openarcanum-original-inventory-source-facts', null, 0),
    stockFields = stockObject.fields
  const stockArtId = int(stockFields, 'CURRENT_AID') >>> 0,
    selectedStockArt = arts.get(stockArtId)
  check(stockArtId >>> 28 === 7 && selectedStockArt, 'stock current Container ART is unavailable')
  const stockArt: OriginalMerchantInventoryContent['stockArt'] = {
    ...selectedStockArt.proof,
    palette: selectedStockArt.visual.palette as number,
    originalFlags: selectedStockArt.visual.originalFlags as number,
    flipped: selectedStockArt.visual.flipped as boolean,
    hotspot: selectedStockArt.hotspot,
    offset: [int(stockFields, 'OFFSET_X'), int(stockFields, 'OFFSET_Y')],
    scale: int(stockFields, 'BLIT_SCALE'),
    blitFlags: int(stockFields, 'BLIT_FLAGS') >>> 0,
    alpha: int(stockFields, 'BLIT_ALPHA'),
    color: int(stockFields, 'BLIT_COLOR') >>> 0,
  }
  check(
    stockObject.source.type === 'Container' &&
      int(stockFields, 'CONTAINER_INVENTORY_SOURCE') === 5 &&
      int(stockFields, 'CONTAINER_INVENTORY_NUM') === 28,
    'native stock source/count differs',
  )
  const list = stockFields.CONTAINER_INVENTORY_LIST_IDX
  check(
    record(list) && list.kind === 'sparse-array' && Array.isArray(list.entries) && list.entries.length === 28,
    'missing complete native stock owner list',
  )
  const ids = list.entries.map((row: unknown, slot: number) => {
    check(
      record(row) &&
        row.slot === slot &&
        record(row.value) &&
        row.value.kind === 'guid' &&
        typeof row.value.id === 'string',
      'non-dense native stock list',
    )
    const found = byGuid.get(row.value.id)
    check(
      found?.role === 'source' && found.mapId === d.mapId && itemTypes.has(found.type),
      'unresolved original stock child',
    )
    return found.sourcePath
  })
  check(
    new Set(ids).size === 28 && d.stockItems.every((row, slot) => row.sourceId === ids[slot]),
    'stock declarations differ from native ordered inventory',
  )
  const convert = (
    row: OriginalGeneratorMemberDocument,
    object: Awaited<ReturnType<typeof readObject>>,
    ownerId: string,
    listSlot: number,
  ): OriginalMerchantInventoryItem => {
    const { source, fields, raw, slots } = object,
      invId = int(fields, 'ITEM_INV_AID') >>> 0
    check(invId >>> 28 === 6 && ((invId >>> 12) & 3) === 1, 'footprint must use native inventory ART')
    const art = arts.get(invId)
    check(art, 'missing source inventory ART')
    usedArts.add(invId)
    const sourceFlags = captureOriginalItemIdentification(component(raw, 'Item').flags as string[]).sourceFlags
    const proto = prototypes.get(source.prototype)!
    return {
      sourceId: row.sourceId,
      ownerId,
      listSlot,
      type: source.type as OriginalInventoryItemType,
      prototypeId: source.prototype,
      sourceSha256: source.sourceSha256,
      prototypeSha256: proto.record.sourceSha256,
      fields,
      raw,
      slots,
      sourceFlags,
      inventoryArt: art.proof,
      footprint: originalInventoryFootprint(art.proof),
      weight: { base: int(fields, 'ITEM_WEIGHT'), magicAdjustment: int(fields, 'ITEM_MAGIC_WEIGHT_ADJ') },
      barter: {
        type: source.typeId,
        magicTechComplexity: int(fields, 'ITEM_MAGIC_TECH_COMPLEXITY'),
        itemFlags: int(fields, 'ITEM_FLAGS') >>> 0,
        worth: int(fields, 'ITEM_WORTH'),
        inventoryLocation: int(fields, 'ITEM_INV_LOCATION'),
      },
      sale: itemSale(fields),
    }
  }
  const fixedItems: OriginalMerchantInventoryItem[] = [],
    copiedItems: OriginalMerchantInventoryItem[] = []
  for (const [slot, row] of d.stockItems.entries())
    fixedItems.push(
      convert(row, await readObject(row, 'openarcanum-original-merchant-item-facts', d.stockId, slot), d.stockId, slot),
    )
  for (const [slot, row] of generatorDocument.children.entries()) {
    const object = await readObject(row, 'openarcanum-original-generator-object-facts', d.sourceNpcId, slot),
      original = generator.copySource.children[slot]
    check(
      original?.sourceId === row.sourceId &&
        original.sourceSha256 === object.source.sourceSha256 &&
        isDeepStrictEqual(original.raw, object.raw) &&
        isDeepStrictEqual(original.slots, object.slots),
      'copied source child differs from generator proof',
    )
    copiedItems.push(convert(row, object, d.sourceNpcId, slot))
  }
  const piles = fixedItems.filter(row => row.type === 'Gold')
  check(
    piles.length === 1 && piles[0]!.prototypeId === 9076 && int(piles[0]!.fields, 'GOLD_QUANTITY') === 1143,
    'initial stock Gold must be the original retained 1143 pile',
  )
  check(
    usedArts.size === arts.size && usedPrototypes.size === prototypes.size,
    'unused or incomplete ART/prototype declaration',
  )
  const currentRows = [...entities]
  check(
    reader.entities === entities &&
      reader.world === sourceWorld &&
      isDeepStrictEqual(reader.world, world) &&
      reader.generator === generator &&
      reader.inventorySources === recipes &&
      isDeepStrictEqual([...recipes], recipeRows) &&
      currentRows.length === registryRows.length &&
      currentRows.every(
        ([id, entity], index) => id === registryRows[index]![0] && entity === registryRows[index]![1],
      ) &&
      reviewed.every(fn => fn()),
    'loaded source registry or aliases changed during capture',
  )
  // Delegated loaders hash their own entire inputs into the proven service
  // identities. The merchant's new inputs are sorted independently of read or
  // world iteration order; ordered owner lists remain in fixedItems/copiedItems.
  const sourceHashes = Object.fromEntries(
    [...captured].sort(([a], [b]) => order(a, b)).map(([filename, row]) => [filename, row.hash]),
  )
  const worldIdentity = world
    .map(row => [row.sourcePath, row.mapId, row.type, row.prototype, row.role])
    .sort((a, b) => order(a[0] as string, b[0] as string))
  const identity = hash(
    JSON.stringify([
      d.profile,
      d.sourceProfile,
      d.mapId,
      d.sourceNpcId,
      d.stockId,
      generator.identity,
      sourceHashes,
      worldIdentity,
      fixedItems.map(row => row.sourceId),
      copiedItems.map(row => row.sourceId),
    ]),
  )
  const result = frozen<OriginalMerchantInventoryContent>({
    profile: d.profile,
    identity,
    sourceNpcId: d.sourceNpcId,
    stockId: d.stockId,
    stockRecipe: 5,
    generatorIdentity: generator.identity,
    fixedItems,
    copiedItems,
    stockRaw: stockObject.raw,
    stockArt,
    initialStockGold: { sourceId: piles[0]!.sourceId, quantity: 1143 },
    sourceHashes,
  })
  branded.add(result)
  generatorBindings.set(result, generator)
  worldBindings.set(result, frozen(world))
  return result
}
