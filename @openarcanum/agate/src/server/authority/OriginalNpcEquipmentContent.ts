// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { OriginalFieldValue } from '@openarcanum/original-formats/maps/OriginalObject'
import {
  decodeOriginalScriptSlots,
  type OriginalScriptSlot,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { VerifiedOriginalGroundObject } from '@openarcanum/original-formats/maps/OriginalGroundCensus'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
import Entity from '../../shared/entity/Entity'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import { originalCanonicalPrototypeSourceDocumentIdentity } from './OriginalInventoryRecipePrototypes'
import type AuthorityOriginalSourceAttackInputs from './AuthorityOriginalSourceAttackInputs'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesInitialManager,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { AuthorityEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'

export interface OriginalNpcEquipmentContentBindings {
  readonly sources: OriginalGroundSources
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly actor: AuthorityEntity
}
export interface OriginalNpcEquipmentSource {
  readonly sourcePath: string
  readonly type: string
  readonly typeId: number
  readonly prototypeId: number
  readonly mobile: Readonly<{ sourceEntry: string; sha256: string }>
  readonly prototype: Readonly<{ sourceEntry: string; sha256: string }>
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly raw: RawEntityDocument
  readonly scriptSlots: Readonly<Record<string, OriginalScriptSlot>>
}
export interface OriginalNpcEquipmentItem extends OriginalNpcEquipmentSource {
  /** Native dense-list index, independent of the mutable equipment/grid slot. */
  readonly listSlot: number
  readonly sourceInvLocation: number
  readonly nativeInventoryAid: number
  readonly sourceWeight: Readonly<{ base: number; magicAdjustment: number }>
}
/** Immutable byte-backed metadata only. It does not admit an equipment write,
 * select an item/slot, attest current mutable fields or execute a script/effect. */
export interface OriginalNpcEquipmentContent {
  readonly profile: 'source-npc-equipment-content-v1'
  readonly version: 1
  readonly identity: string
  readonly mapId: string
  readonly actorSource: OriginalNpcEquipmentSource
  readonly items: readonly OriginalNpcEquipmentItem[]
  dispose(): void
}
interface Member {
  readonly entity: WeakRef<Entity>
  readonly prototype: WeakRef<Entity>
  readonly lease: EntityAllocationLease
  readonly id: string
  readonly path: string
  readonly type: string
  readonly prototypeId: number
  readonly sourceDocument: string
  readonly prototypeDocument: string
}
interface Binding {
  readonly sources: WeakRef<OriginalGroundSources>
  readonly manager: WeakRef<Manager>
  readonly map: WeakRef<AuthorityMap>
  readonly actor: Member
  readonly shape: AuthorityRawPlanningData
  readonly items: WeakMap<object, Readonly<{ member: Member; source: OriginalNpcEquipmentItem }>>
}
const physicalSame = Object.is,
  physicalArray = Array.isArray,
  physicalDefine = Object.defineProperty,
  physicalString = String
const NativeMap = Map,
  NativeSet = Set,
  NativeWeakMap = WeakMap,
  NativeWeakRef = WeakRef,
  apply = Reflect.apply,
  freeze = Object.freeze,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  weakDelete = WeakMap.prototype.delete,
  mapGet = Map.prototype.get,
  mapSet = Map.prototype.set,
  mapHas = Map.prototype.has,
  mapValues = Map.prototype.values,
  mapNext = Object.getPrototypeOf(new Map().values()).next,
  setHas = Set.prototype.has,
  setAdd = Set.prototype.add,
  weakDeref = WeakRef.prototype.deref,
  descriptor = Object.getOwnPropertyDescriptor,
  prototypeOf = Object.getPrototypeOf,
  hasOwn = Object.hasOwn,
  allocation = Manager.prototype.captureEntityAllocation,
  documentIdentity = Manager.prototype.sourceDocumentIdentity,
  canonicalDocumentIdentity = originalCanonicalPrototypeSourceDocumentIdentity
const equipmentOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  equipmentOwnedRegistryProperty = readOwnedRegistryProperty,
  equipmentRegistryGet = registryMapGet,
  equipmentRegistryValues = registryMapValues
const bindings = new NativeWeakMap<object, Binding>()
const itemTypes = new Set(['Weapon', 'Ammo', 'Armor', 'Gold', 'Food', 'Scroll', 'Key', 'KeyRing', 'Written', 'Generic'])
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC equipment content: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_EQUIPMENT_CONTENT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function own(value: object, key: PropertyKey): unknown {
  const d = descriptor(value, key)
  check(d && hasOwn(d, 'value'), 'own DATA required: ' + String(key))
  return d.value
}
function plain(value: unknown): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    [Object.prototype, null].includes(prototypeOf(value))
  )
}
function tuple(value: OriginalNpcEquipmentContentBindings): OriginalNpcEquipmentContentBindings {
  check(
    plain(value) &&
      Reflect.ownKeys(value).length === 4 &&
      ['sources', 'manager', 'map', 'actor'].every(
        key => descriptor(value, key) && hasOwn(descriptor(value, key)!, 'value'),
      ),
    'exact own DATA source bindings required',
  )
  return {
    sources: own(value, 'sources') as OriginalGroundSources,
    manager: own(value, 'manager') as Manager,
    map: own(value, 'map') as AuthorityMap,
    actor: own(value, 'actor') as AuthorityEntity,
  }
}
function integer(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
}
function detached<T>(value: T): T {
  const copy = structuredClone(value)
  const visit = (v: unknown): void => {
    if (v && typeof v === 'object') {
      for (const child of Object.values(v)) visit(child)
      freeze(v)
    }
  }
  visit(copy)
  return copy
}
function observe<T>(recipe: AuthorityRawPlanningData, body: () => T): T {
  assertAuthorityRawPlanningData(recipe)
  let result: T | undefined,
    fault: unknown,
    failed = false
  try {
    result = body()
  } catch (error) {
    fault = error
    failed = true
  }
  try {
    assertAuthorityRawPlanningData(recipe)
  } catch (error) {
    if (failed)
      throw new AggregateError([fault, error], 'Original NPC equipment Source provider and closing DATA review failed')
    throw error
  }
  if (failed) throw fault
  return result as T
}
function registry(manager: Manager): ReadonlyMap<string, Entity> {
  check(!types.isProxy(manager), 'native current Manager registry required')
  const owned = equipmentOwnedRegistryProperty<string, Entity>(manager, 'entities')
  if (owned) return owned
  const value = own(manager, 'entities'),
    getDescriptor = descriptor(Map.prototype, 'get')
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      prototypeOf(value) === Map.prototype &&
      descriptor(value, 'get') === undefined &&
      getDescriptor &&
      hasOwn(getDescriptor, 'value') &&
      getDescriptor.value === mapGet,
    'native current Manager registry required',
  )
  return value as Map<string, Entity>
}
function registryGet(value: ReadonlyMap<string, Entity>, key: string): Entity | undefined {
  return equipmentOwnedRegistryMetadata(value)
    ? equipmentRegistryGet(value, key)
    : (apply(mapGet, value, [key]) as Entity | undefined)
}
function registryValues(value: ReadonlyMap<string, Entity>): MapIterator<Entity> {
  return equipmentOwnedRegistryMetadata(value)
    ? equipmentRegistryValues(value)
    : (apply(mapValues, value, []) as MapIterator<Entity>)
}
function sourceRow(sources: OriginalGroundSources, mapId: string, path: string): VerifiedOriginalGroundObject {
  const maps = sources.maps.filter(row => row.mapId === mapId)
  check(maps.length === 1, 'one genuine source map required')
  const found = maps[0]!.proof.objects.filter(row => row.census.relativePath === path)
  check(found.length === 1, 'one exact source object required')
  return found[0]!
}
function guid(value: OriginalFieldValue | undefined): string | null {
  if (value === null || (plain(value) && value.kind === 'null')) return null
  check(plain(value) && value.kind === 'guid' && typeof value.id === 'string', 'native GUID field required')
  return value.id
}
function metadata(row: VerifiedOriginalGroundObject): OriginalNpcEquipmentSource {
  return detached({
    sourcePath: row.census.relativePath,
    type: row.census.type,
    typeId: row.census.typeId,
    prototypeId: row.census.prototypeId,
    mobile: { sourceEntry: row.record.sourceEntry, sha256: row.record.sourceSha256 },
    prototype: { sourceEntry: row.prototype.sourceEntry, sha256: row.prototype.sourceSha256 },
    fields: row.effectiveFields,
    raw: row.projectedDocument,
    scriptSlots: decodeOriginalScriptSlots(row.effectiveFields.SCRIPTS_IDX),
  })
}
function member(
  shape: AuthorityRawPlanningData,
  sources: OriginalGroundSources,
  manager: Manager,
  map: AuthorityMap,
  entity: AuthorityEntity,
  row: VerifiedOriginalGroundObject,
): Member {
  check(!types.isProxy(entity) && entity instanceof Entity, 'genuine source allocation required')
  const read = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(shape, value, key),
    id = read(entity, 'id'),
    path = read(entity, 'sourcePath'),
    base = read(entity, 'base')
  check(
    typeof id === 'string' &&
      path === row.census.relativePath &&
      read(entity, 'manager') === manager &&
      read(entity, 'map') === map &&
      base &&
      typeof base === 'object' &&
      read(base, 'type') === row.census.type &&
      read(base, 'prototype') === row.census.prototypeId &&
      registryGet(registry(manager), id) === entity,
    'exact live source allocation differs',
  )
  const componentNames = row.census.type === 'Npc' ? ['critter', 'npc'] : ['item']
  for (const name of componentNames)
    check(read(entity, name) && typeof read(entity, name) === 'object', 'source component required: ' + name)
  const tokens = read(entity, 'components')
  readAuthorityRawPlanningArray(shape, tokens)
  const prototypes = read(manager, 'prototypes'),
    canonical = apply(mapGet, prototypes, [String(row.census.prototypeId)]) as Entity | undefined,
    witness = sources.prototypeDocument(map.id!, row.census.prototypeId)
  check(
    !types.isProxy(canonical) &&
      canonical instanceof Entity &&
      read(canonical, 'manager') === manager &&
      read(read(canonical, 'base'), 'prototype') === row.census.prototypeId &&
      witness,
    'actual canonical source PRO required',
  )
  check(read(prototypes, 'get') === mapGet, 'native canonical PRO lookup required')
  const sourceDocument = entitySourceDocumentIdentity(row.projectedDocument)
  const actualDocument = observe(shape, () => apply(documentIdentity, manager, [entity])),
    actualPrototype = observe(shape, () => apply(canonicalDocumentIdentity, undefined, [manager, canonical]))
  check(
    actualDocument === sourceDocument && actualPrototype === witness.sourceDocumentIdentity,
    'loader MOB/PRO source document differs',
  )
  const lease = observe(shape, () => apply(allocation, manager, [entity])) as EntityAllocationLease
  return {
    entity: new NativeWeakRef(entity),
    prototype: new NativeWeakRef(canonical),
    lease,
    id,
    path: path as string,
    type: row.census.type,
    prototypeId: row.census.prototypeId,
    sourceDocument,
    prototypeDocument: witness.sourceDocumentIdentity,
  }
}
function reviewMember(binding: Binding, member: Member, manager: Manager, map: AuthorityMap): Entity {
  const entity = apply(weakDeref, member.entity, []) as Entity | undefined,
    canonical = apply(weakDeref, member.prototype, []) as Entity | undefined
  check(entity && canonical, 'original source allocation expired')
  const currentRegistry = registry(manager)
  check(
    observe(binding.shape, () => member.lease.isCurrent()),
    'original source allocation expired',
  )
  check(
    registryGet(currentRegistry, member.id) === entity &&
      entity.manager === manager &&
      entity.id === member.id &&
      entity.sourcePath === member.path &&
      entity.map === map &&
      entity.base.type === member.type &&
      entity.base.prototype === member.prototypeId &&
      apply(mapGet, manager.prototypes, [String(member.prototypeId)]) === canonical,
    'source allocation/canonical loader binding changed',
  )
  const actualDocument = observe(binding.shape, () => apply(documentIdentity, manager, [entity])),
    actualPrototype = observe(binding.shape, () => apply(canonicalDocumentIdentity, undefined, [manager, canonical]))
  check(
    actualDocument === member.sourceDocument && actualPrototype === member.prototypeDocument,
    'source allocation/canonical loader binding changed',
  )
  assertAuthorityRawPlanningData(binding.shape)
  return entity
}
function scope(
  content: OriginalNpcEquipmentContent,
): Readonly<{ binding: Binding; sources: OriginalGroundSources; manager: Manager; map: AuthorityMap; actor: Entity }> {
  const binding =
    content && typeof content === 'object' && !types.isProxy(content)
      ? (apply(weakGet, bindings, [content]) as Binding | undefined)
      : undefined
  check(binding, 'uncaptured or disposed content')
  const sources = apply(weakDeref, binding.sources, []) as OriginalGroundSources | undefined,
    manager = apply(weakDeref, binding.manager, []) as Manager | undefined,
    map = apply(weakDeref, binding.map, []) as AuthorityMap | undefined
  check(sources && manager && map, 'source content owner expired')
  assertOriginalGroundSources(sources)
  assertAuthorityRawPlanningData(binding.shape)
  const actor = reviewMember(binding, binding.actor, manager, map)
  return { binding, sources, manager, map, actor }
}
function disposeContent(this: OriginalNpcEquipmentContent): void {
  const binding = apply(weakGet, bindings, [this]) as Binding | undefined
  if (!binding) return
  apply(weakDelete, bindings, [this])
  disposeAuthorityRawPlanningData(binding.shape)
}
export function assertOriginalNpcEquipmentContent(
  content: OriginalNpcEquipmentContent,
  expected: OriginalNpcEquipmentContentBindings,
): void {
  const actual = tuple(expected),
    current = scope(content)
  check(
    current.sources === actual.sources &&
      current.manager === actual.manager &&
      current.map === actual.map &&
      current.actor === actual.actor,
    'equipment Source tuple differs',
  )
}
/** Defining captured tuple/lifetime only. No Source provider is invoked and
 * this neither selects equipment nor authenticates a current numeric field. */
export function assertOriginalNpcEquipmentContentPlanningMetadata(
  content: OriginalNpcEquipmentContent,
  expected: OriginalNpcEquipmentContentBindings,
): void {
  const binding =
    content && typeof content === 'object' && !types.isProxy(content)
      ? (apply(weakGet, bindings, [content]) as Binding | undefined)
      : undefined
  check(binding, 'uncaptured or disposed planning content')
  const actual = tuple(expected),
    manager = apply(weakDeref, binding.manager, []) as Manager | undefined,
    actor = apply(weakDeref, binding.actor.entity, []) as Entity | undefined
  check(
    manager === actual.manager &&
      actor === actual.actor &&
      apply(weakDeref, binding.map, []) === actual.map &&
      apply(weakDeref, binding.sources, []) === actual.sources,
    'planning content belongs to another captured tuple',
  )
  assertOriginalGroundSources(actual.sources)
  assertAuthorityRawPlanningData(binding.shape)
  check(
    apply(equipmentSelectionLeasePure, manager, [actor, binding.actor.lease]) === true,
    'planning actor allocation lease expired',
  )
}
/** Reads only immutable initial source metadata after genuine owner/lease joins.
 * Mutable parent, invLocation, dense order, flags and effects require the later
 * equipment/Ownership transaction; this function does not attest those values. */
export function readOriginalNpcEquipmentItem(
  content: OriginalNpcEquipmentContent,
  item: ItemEntity,
): OriginalNpcEquipmentItem | null {
  const current = scope(content)
  if (!item || typeof item !== 'object' || types.isProxy(item)) return null
  const found = apply(weakGet, current.binding.items, [item]) as
    | { member: Member; source: OriginalNpcEquipmentItem }
    | undefined
  if (!found) return null
  reviewMember(current.binding, found.member, current.manager, current.map)
  return found.source
}
/** Capture before startup changes. Genuine Ground already reparsed every MOB
 * and canonical PRO from hash-checked bytes and matched loader documents. The
 * entire reciprocal native owner list is joined here, including non-equipment
 * entries; no actor/prototype literal selects a permission or source item. */
export function captureOriginalNpcEquipmentContent(
  expected: OriginalNpcEquipmentContentBindings,
): OriginalNpcEquipmentContent {
  const actual = tuple(expected),
    { sources, manager, map, actor } = actual
  check(
    !types.isProxy(manager) && manager instanceof Manager && !types.isProxy(actor) && actor instanceof Entity,
    'genuine Source Manager/actor required',
  )
  registry(manager)
  assertOriginalGroundSourcesInitialManager(sources, manager)
  const shape = createAuthorityRawPlanningData(),
    initial = createAuthorityRawPlanningData()
  try {
    const actorPath = readAuthorityRawPlanningField(shape, actor, 'sourcePath'),
      actorMap = readAuthorityRawPlanningField(shape, actor, 'map')
    check(typeof actorPath === 'string' && actorMap === map, 'actual Source actor/map required')
    const mapId = readAuthorityRawPlanningField(shape, map, 'id')
    check(typeof mapId === 'string', 'actual Source map identity required')
    const actorRow = sourceRow(sources, mapId, actorPath)
    check(
      actorRow.census.type === 'Npc' && actorRow.record.serializedId.kind === 'guid',
      'native ordinary NPC source required',
    )
    const capturedActor = member(shape, sources, manager, map, actor, actorRow),
      actorSource = metadata(actorRow),
      fields = actorRow.effectiveFields,
      count = fields.CRITTER_INVENTORY_NUM,
      list = fields.CRITTER_INVENTORY_LIST_IDX,
      rawCritter = actorRow.projectedDocument.Critter
    check(
      integer(count) &&
        count >= 0 &&
        count <= 1024 &&
        rawCritter &&
        Array.isArray(rawCritter.inventory) &&
        rawCritter.inventory.length === count &&
        rawCritter.inventoryIndex === count,
      'complete projected native owner list required',
    )
    check(
      (count === 0 && list === null) ||
        (plain(list) &&
          list.kind === 'sparse-array' &&
          list.elementSize === 24 &&
          Array.isArray(list.entries) &&
          list.entries.length === count),
      'complete native dense inventory required',
    )
    const nativeEntries =
        count === 0 && list === null
          ? []
          : (list as { entries: readonly { slot: number; value: OriginalFieldValue }[] }).entries,
      read = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(initial, value, key),
      critter = read(actor, 'critter'),
      actualInventory = readAuthorityRawPlanningArray(initial, read(critter, 'inventory'))
    check(
      actualInventory.length === count && read(critter, 'inventoryIndex') === count,
      'current initial owner list differs',
    )
    const all = new NativeMap<string, AuthorityEntity>(),
      iterator = registryValues(registry(manager))
    for (;;) {
      const next = apply(mapNext, iterator, []) as IteratorResult<Entity, undefined>
      if (next.done) break
      const entity = next.value as unknown as AuthorityEntity
      check(!types.isProxy(entity) && entity instanceof Entity, 'genuine source registry member required')
      const path = read(entity, 'sourcePath')
      check(typeof path === 'string' && !apply(mapHas, all, [path]), 'duplicate Source path')
      apply(mapSet, all, [path, entity])
    }
    const items: OriginalNpcEquipmentItem[] = [],
      itemBindings = new NativeWeakMap<object, Readonly<{ member: Member; source: OriginalNpcEquipmentItem }>>(),
      seen = new NativeSet<string>(),
      ownerGuid = actorRow.record.serializedId.id
    for (let index = 0; index < count; index++) {
      const native = nativeEntries[index]!,
        projected = rawCritter.inventory[index],
        entry = actualInventory[index]
      check(plain(projected), 'projected native inventory row required')
      const path = projected.id
      check(
        native.slot === index &&
          typeof path === 'string' &&
          !apply(setHas, seen, [path]) &&
          projected.slot === index &&
          read(entry, 'id') === path &&
          read(entry, 'slot') === index,
        'native dense list/order differs',
      )
      apply(setAdd, seen, [path])
      const row = sourceRow(sources, map.id!, path),
        item = apply(mapGet, all, [path]) as AuthorityEntity | undefined
      check(
        item &&
          apply(setHas, itemTypes, [row.census.type]) &&
          row.record.serializedId.kind === 'guid' &&
          guid(native.value) === row.record.serializedId.id &&
          guid(row.effectiveFields.ITEM_PARENT) === ownerGuid,
        'native reciprocal held item differs',
      )
      const location = row.effectiveFields.ITEM_INV_LOCATION,
        weight = row.effectiveFields.ITEM_WEIGHT,
        magic = row.effectiveFields.ITEM_MAGIC_WEIGHT_ADJ,
        aid = row.effectiveFields.ITEM_INV_AID,
        rawItem = row.projectedDocument.Item,
        part = read(item, 'item')
      check(
        rawItem &&
          rawItem.parent === actor.sourcePath &&
          integer(location) &&
          location >= 0 &&
          integer(weight) &&
          weight >= 0 &&
          integer(magic) &&
          integer(aid) &&
          read(part, 'parent') === actor.sourcePath &&
          read(part, 'invLocation') === location,
        'source initial held location/weight/ART fields differ',
      )
      const captured = member(shape, sources, manager, map, item, row),
        source = detached({
          ...metadata(row),
          listSlot: index,
          sourceInvLocation: location,
          nativeInventoryAid: aid >>> 0,
          sourceWeight: { base: weight, magicAdjustment: magic },
        })
      items.push(source)
      apply(weakSet, itemBindings, [item, { member: captured, source }])
    }
    const sourceMap = sources.maps.find(row => row.mapId === map.id)!
    for (const row of sourceMap.proof.objects)
      if (apply(setHas, itemTypes, [row.census.type]) && guid(row.effectiveFields.ITEM_PARENT) === ownerGuid)
        check(apply(setHas, seen, [row.census.relativePath]), 'held source item omitted from native owner list')
    assertAuthorityRawPlanningData(initial)
    assertAuthorityRawPlanningData(shape)
    assertOriginalGroundSourcesInitialManager(sources, manager)
    assertAuthorityRawPlanningData(initial)
    assertAuthorityRawPlanningData(shape)
    const core = {
        profile: 'source-npc-equipment-content-v1' as const,
        version: 1 as const,
        mapId: map.id!,
        actorSource,
        items: freeze(items),
      },
      content = freeze({
        ...core,
        identity: createHash('sha256')
          .update(JSON.stringify([sources.identity, core]))
          .digest('hex'),
        dispose: disposeContent,
      }),
      binding: Binding = {
        sources: new NativeWeakRef(sources),
        manager: new NativeWeakRef(manager),
        map: new NativeWeakRef(map),
        actor: capturedActor,
        shape,
        items: itemBindings,
      }
    apply(weakSet, bindings, [content, binding])
    try {
      assertOriginalNpcEquipmentContent(content, actual)
    } catch (error) {
      content.dispose()
      throw error
    }
    return content
  } catch (error) {
    disposeAuthorityRawPlanningData(shape)
    throw error
  } finally {
    disposeAuthorityRawPlanningData(initial)
  }
}

const equipmentSelectionLeasePure = Manager.prototype.isEntityAllocationLeaseCallbackFree
/** Exact captured members only. This chooses an invocation-local read path;
 * every normal Source/lease/field review still executes during acquisition. */
export function canProjectOriginalNpcEquipmentContent(
  content: OriginalNpcEquipmentContent,
  selected: readonly ItemEntity[],
): boolean {
  const binding =
    content && typeof content === 'object' ? (apply(weakGet, bindings, [content]) as Binding | undefined) : undefined
  if (!binding || !Array.isArray(selected)) return false
  const manager = apply(weakDeref, binding.manager, []) as Manager | undefined,
    actor = apply(weakDeref, binding.actor.entity, []) as Entity | undefined
  if (!manager || !actor || apply(equipmentSelectionLeasePure, manager, [actor, binding.actor.lease]) !== true)
    return false
  for (let index = 0; index < selected.length; index++) {
    const item = selected[index]!,
      row = apply(weakGet, binding.items, [item]) as { member: Member; source: OriginalNpcEquipmentItem } | undefined
    if (row && apply(equipmentSelectionLeasePure, manager, [item, row.member.lease]) !== true) return false
  }
  return true
}

const actorObjectFlagNames = Object.freeze(projectOriginalFlags('FLAGS', 0x7fffffff))
let actorOverlayReader:
  | typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalSourceAttackOwnedOverlayBits
  | undefined
let attackPoseReader:
  | typeof import('./AuthorityOriginalSourceAttackInputs').readAuthorityOriginalSourceAttackInputPhysicalPose
  | undefined
/** Complete original actor component comparison. The sole mutable physical
 * fields are LOCATION and pool-owned overlay flags, joined to their defining
 * Native/World placement and effect producers here;
 * a detached pose DTO cannot be supplied in place of this defining join. */
export function assertOriginalNpcEquipmentAttackActorPhysical(
  content: OriginalNpcEquipmentContent,
  inputs: AuthorityOriginalSourceAttackInputs,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft | undefined,
  raw: AuthorityRawPlanningData,
): void {
  const c = scope(content)
  check(c.actor === actor, 'foreign Source attack actor')
  const read = (attackPoseReader ??= (
      require('./AuthorityOriginalSourceAttackInputs') as typeof import('./AuthorityOriginalSourceAttackInputs')
    ).readAuthorityOriginalSourceAttackInputPhysicalPose),
    pose = apply(read, undefined, [inputs, content, world, actor, draft]) as ReturnType<typeof read>
  const append = (rows: string[], value: string) =>
    physicalDefine(rows, physicalString(rows.length), {
      __proto__: null,
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    } as PropertyDescriptor)
  const compare = (actual: unknown, expected: unknown, component: string, key: string, depth: number): void => {
    check(depth <= 24, 'bounded Source physical shape required')
    if (component === 'Base' && key === 'flags' && depth === 1) {
      const read = (actorOverlayReader ??= (
          require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
        ).readAuthorityOriginalSourceAttackOwnedOverlayBits),
        bits = read(world, inputs, actor)
      if (bits !== undefined) {
        const actualFlags = readAuthorityRawPlanningFlags(raw, actual, actorObjectFlagNames),
          sourceFlags = content.actorSource.fields.FLAGS
        check(
          typeof sourceFlags === 'number' &&
            (actualFlags & ~0x18000) === (sourceFlags & ~0x18000) &&
            (actualFlags & 0x18000) === bits,
          'physical Source flags differ from their genuine overlay owner',
        )
        return
      }
    }
    if (component === 'Base' && key === 'location' && depth === 1) {
      const point = readAuthorityRawPlanningPoint(raw, actual)
      check(
        point[0] === pose.physicalLocation.high && point[1] === pose.physicalLocation.low,
        'physical Source actor placement differs',
      )
      return
    }
    if (expected === null || typeof expected !== 'object') {
      check(physicalSame(actual, expected), 'physical Source scalar differs')
      return
    }
    check(actual !== null && typeof actual === 'object', 'physical Source node required')
    if (physicalArray(expected)) {
      const source = readAuthorityRawPlanningArray(raw, expected)
      if (physicalArray(actual)) {
        const value = readAuthorityRawPlanningArray(raw, actual)
        check(value.length === source.length, 'physical Source array length differs')
        for (let i = 0; i < source.length; i++) compare(value[i], source[i], component, physicalString(i), depth + 1)
        return
      }
      if (source.length === 2 && typeof source[0] === 'number' && typeof source[1] === 'number') {
        const point = readAuthorityRawPlanningPoint(raw, actual)
        check(point[0] === source[0] && point[1] === source[1], 'physical Source point differs')
        return
      }
      const names: string[] = []
      for (let i = 0; i < source.length; i++) {
        check(typeof source[i] === 'string', 'Source Flags names required')
        append(names, source[i] as string)
      }
      const value = readAuthorityRawPlanningFlags(raw, actual, names),
        mask = names.length === 32 ? 0xffffffff : 2 ** names.length - 1
      check(value === mask, 'physical Source Flags differ')
      return
    }
    readAuthorityRawPlanningRecord(raw, actual)
    const rows = readAuthorityRawPlanningRecord(raw, expected)
    for (let i = 0; i < rows.length; i++) {
      const pair = rows[i]!
      compare(
        readAuthorityRawPlanningField(raw, actual, pair[0]),
        pair[1],
        component,
        physicalString(pair[0]),
        depth + 1,
      )
    }
  }
  const source = content.actorSource.raw,
    parts = ['Base', 'Critter', 'Spell', 'Visual'],
    keys = ['base', 'critter', 'spell', 'visual']
  for (let i = 0; i < parts.length; i++) {
    const name = parts[i]!,
      expected = readAuthorityRawPlanningField(raw, source, name)
    check(expected, 'complete physical actor Source component required')
    compare(readAuthorityRawPlanningField(raw, actor, keys[i]!), expected, name, '', 0)
  }
  assertAuthorityRawPlanningData(raw)
}
