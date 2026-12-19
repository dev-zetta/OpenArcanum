// SPDX-License-Identifier: GPL-3.0-or-later
import Manager, {
  captureManagerPlanningAllocationFromLease,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
  type EntityAllocationLease,
  type StagedEntityAllocation,
} from '../../shared/entity/Manager'
import { types } from 'node:util'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import Entity from '../../shared/entity/Entity'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import Flags from '../../shared/Flags'
import {
  buildOriginalInventoryOccupancy,
  checkOriginalInventoryInsertion,
  originalInventoryFootprint,
  originalInventoryItemWeight,
  type OriginalInventoryFootprint,
  type OriginalInventoryGridEntry,
} from '../trade/OriginalInventoryGrid'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import { assertOriginalGoldBirthSourceMember, type OriginalGoldBirthSourceMember } from './AuthorityGold'
import { originalItemBirthBaseFlags } from './OriginalItemBirthTerrain'
import { prepareExactWrites } from './InventoryOwnership'
import type { ActorEntity, AuthorityEntity, ItemEntity, OwnWrite } from './AuthorityTypes'
import type {
  CreatedStartingItem,
  OriginalStartingClothing,
  OriginalStartingInventoryContent,
  OriginalStartingInventoryHost,
  OriginalStartingInventoryMarker,
} from './OriginalStartingInventory'

export interface OriginalStartingInventoryArtProof {
  readonly rawId: number
  readonly sourceSha256: string
  readonly width: number
  readonly height: number
}
/** The startup loader verifies exact source bytes/projection provenance. This
 * adapter additionally checks the executable-facing facts against real ECS. */
export interface OriginalStartingInventoryEcsTemplate {
  readonly prototypeId: 9076 | 8069 | 8130
  readonly basicPrototypeId: 9056 | 8049 | 8110
  readonly sourceSha256: string
  readonly fields: Readonly<Record<string, unknown>>
  readonly raw: RawEntityDocument
  readonly inventoryArt: OriginalStartingInventoryArtProof
}
export interface OriginalStartingInventoryEcsTemplates {
  readonly gold: OriginalStartingInventoryEcsTemplate
  readonly clothing: OriginalStartingInventoryEcsTemplate
  readonly fallbackClothing: OriginalStartingInventoryEcsTemplate
}
export interface CapturedOriginalStartingInventoryEcsTemplate extends OriginalStartingInventoryEcsTemplate {
  readonly footprint: OriginalInventoryFootprint
}
export interface CapturedOriginalStartingInventoryEcsTemplates {
  readonly gold: CapturedOriginalStartingInventoryEcsTemplate
  readonly clothing: CapturedOriginalStartingInventoryEcsTemplate
  readonly fallbackClothing: CapturedOriginalStartingInventoryEcsTemplate
}
export interface OriginalStartingInventoryEcsOptions {
  readonly actor: ActorEntity
  readonly manager: Pick<
    Manager,
    'stageEntity' | 'prepareStagedEntities' | 'entities' | 'dynamicEntities' | 'captureEntityAllocation' | 'prototypes'
  >
  readonly content: OriginalStartingInventoryContent
  readonly templates: OriginalStartingInventoryEcsTemplates
  /** A reviewed effective source carry capacity, never an assumed default. */
  readonly carryCapacity: number
}
export interface OriginalStartingInventoryAllocationMember {
  readonly profile: 'original-startup-allocation-v1'
  readonly contentIdentity: string
  readonly ordinal: number
  readonly prototypeId: number
  readonly sourceSha256: string
  readonly rejectedAtStartup: boolean
  assertCurrent(review?: OriginalStartingInventorySupplierReview): void
}
interface StartupAllocationProof {
  readonly manager: WeakRef<Manager>
  readonly entity: WeakRef<Entity>
  readonly id: string
  readonly sourcePath: string
  readonly base: WeakRef<Entity['base']>
  readonly prototype: WeakRef<Entity>
  readonly components: WeakRef<Entity['components']>
  readonly tokens: readonly Entity['components'][number][]
  readonly componentObjects: readonly WeakRef<object>[]
  readonly aliases: readonly (WeakRef<object> | undefined)[]
  readonly lease: EntityAllocationLease
  readonly metadata: Omit<OriginalStartingInventoryAllocationMember, 'assertCurrent'>
  revoked: boolean
}
const startupAllocations = new WeakMap<Entity, StartupAllocationProof>()
export type OriginalStartingInventorySupplierReview = <T>(body: () => T) => T
const startupApply = Reflect.apply,
  startupWeakGet = WeakMap.prototype.get,
  startupDeref = WeakRef.prototype.deref,
  startupFreeze = Object.freeze,
  startupString = String,
  StartupAggregate = AggregateError,
  StartupIterator: typeof Symbol.iterator = Symbol.iterator,
  startupIsPromise = types.isPromise,
  startupPromise = Promise,
  startupPromisePrototype = Promise.prototype,
  startupThen = Promise.prototype.then,
  startupDescriptor = Object.getOwnPropertyDescriptor,
  startupPrototype = Object.getPrototypeOf,
  startupHasOwn = Object.hasOwn,
  startupSpecies = Symbol.species,
  startupSpeciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function startupFaults(first: unknown, second: unknown): AggregateError {
  const values = [first, second],
    iterable = {
      __proto__: null,
      [StartupIterator]() {
        let index = 0
        return {
          __proto__: null,
          next() {
            return index < 2
              ? { __proto__: null, value: values[index++], done: false as const }
              : { __proto__: null, value: undefined, done: true as const }
          },
        }
      },
    }
  return new StartupAggregate(iterable, 'Startup supplier and independent DATA close failed')
}
function startupDiscardPromise(value: object): void {
  if (!startupIsPromise(value) || startupPrototype(value) !== startupPromisePrototype) return
  const own = startupDescriptor(value, 'constructor'),
    base = startupDescriptor(startupPromisePrototype, 'constructor'),
    species = startupDescriptor(startupPromise, startupSpecies)
  if (
    (!own || (startupHasOwn(own, 'value') && own.value === startupPromise)) &&
    base &&
    startupHasOwn(base, 'value') &&
    base.value === startupPromise &&
    species &&
    startupHasOwn(species, 'get') &&
    species.get === startupSpeciesGetter
  )
    startupApply(startupThen, value, [undefined, () => {}])
}
/** The optional path never saves the review. Capture the actual result/fault,
 * revoke escaped continuations and refuse asynchronous supplier results. */
function startupSupplier<T>(review: OriginalStartingInventorySupplierReview, body: () => T): T {
  let active = true,
    called = false,
    duplicate = false,
    failed = false,
    fault: unknown,
    result: T | undefined,
    actual: (() => T) | undefined = body
  try {
    review(() => {
      if (!active || called) {
        duplicate = true
        fail('startup supplier must run exactly once synchronously')
      }
      called = true
      try {
        result = actual!()
        return result
      } catch (error) {
        failed = true
        fault = error
        throw error
      }
    })
    if (!called || duplicate) fail('startup supplier must run exactly once synchronously')
    if (failed) throw fault
    if (startupIsPromise(result)) {
      startupDiscardPromise(result as object)
      fail('startup supplier requires a synchronous result')
    }
    return result as T
  } finally {
    active = false
    actual = undefined
    fault = undefined
    result = undefined
  }
}
/** Individual unknown suppliers inside this defining Source owner receive the
 * current caller fence. DATA reads and native private identity checks close
 * independently; the legacy ordinary path below keeps its original body. */
function reviewStartupAllocationWithSuppliers(
  proof: StartupAllocationProof,
  manager: Manager,
  review: OriginalStartingInventorySupplierReview,
): Entity {
  const raw = createAuthorityRawPlanningData()
  let stamp: EntityPlanningAllocationStamp | undefined
  try {
    const own = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, value, key),
      field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key)
    readAuthorityRawPlanningRecord(raw, proof)
    readAuthorityRawPlanningRecord(raw, proof.metadata)
    const entity = startupApply(startupDeref, proof.entity, []) as Entity | undefined,
      base = startupApply(startupDeref, proof.base, []) as Entity['base'] | undefined,
      prototype = startupApply(startupDeref, proof.prototype, []) as Entity | undefined,
      components = startupApply(startupDeref, proof.components, []) as Entity['components'] | undefined
    if (
      !entity ||
      !base ||
      !prototype ||
      !components ||
      proof.revoked ||
      startupApply(startupDeref, proof.manager, []) !== manager ||
      startupApply(startupWeakGet, startupAllocations, [entity]) !== proof
    )
      fail('startup allocation provenance was superseded')
    const registry = own(manager, 'entities') as ReadonlyMap<string, Entity>,
      canonical = own(manager, 'prototypes') as ReadonlyMap<string, Entity>,
      tokens = readAuthorityRawPlanningArray(raw, components),
      savedTokens = readAuthorityRawPlanningArray(raw, proof.tokens),
      savedObjects = readAuthorityRawPlanningArray(raw, proof.componentObjects),
      savedAliases = readAuthorityRawPlanningArray(raw, proof.aliases)
    if (
      own(entity, 'manager') !== manager ||
      own(entity, 'id') !== proof.id ||
      own(entity, 'sourcePath') !== proof.sourcePath ||
      own(entity, 'base') !== base ||
      own(entity, 'components') !== components ||
      field(base, 'prototype') !== proof.metadata.prototypeId ||
      tokens.length !== savedTokens.length ||
      savedObjects.length !== tokens.length ||
      savedAliases.length !== tokens.length
    )
      fail('startup allocation provenance was superseded')
    // Pin Entity links and EVERY original component alias before any supplier.
    // Later published member checks have no initial capture Raw scope to borrow.
    readAuthorityRawPlanningRecord(raw, entity)
    for (let index = 0; index < tokens.length; index++) {
      if (tokens[index] !== savedTokens[index]) fail('startup allocation provenance was superseded')
      const component = startupApply(startupDeref, savedObjects[index]!, []),
        alias = savedAliases[index] ? startupApply(startupDeref, savedAliases[index]!, []) : undefined
      if (!component || field(component, '_prototype') !== alias) fail('startup allocation provenance was superseded')
    }
    stamp = captureManagerPlanningAllocationFromLease(manager, entity, registry, proof.lease)
    const close = () => {
        let failed = false,
          fault: unknown
        try {
          assertAuthorityRawPlanningData(raw)
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          assertManagerPlanningAllocation(manager, stamp!, entity, registry)
        } catch (error) {
          fault = failed ? startupFaults(fault, error) : error
          failed = true
        }
        try {
          const revoked = startupDescriptor(proof, 'revoked')
          if (
            !revoked ||
            !startupHasOwn(revoked, 'value') ||
            revoked.value !== false ||
            startupApply(startupWeakGet, startupAllocations, [entity]) !== proof
          )
            fail('startup allocation provenance was superseded')
        } catch (error) {
          fault = failed ? startupFaults(fault, error) : error
          failed = true
        }
        if (failed) throw fault
      },
      observed = <T>(body: () => T): T =>
        startupSupplier(review, () => {
          close()
          let result: T | undefined,
            failed = false,
            fault: unknown
          try {
            result = body()
          } catch (error) {
            failed = true
            fault = error
          }
          try {
            close()
          } catch (error) {
            if (failed) throw startupFaults(fault, error)
            throw error
          }
          if (failed) throw fault
          return result as T
        }),
      call = <T>(receiver: object | Function, key: PropertyKey, args: readonly unknown[]): T => {
        const fn = field(receiver, key)
        if (typeof fn !== 'function') fail('startup supplier DATA method unavailable')
        return observed(() => startupApply(fn, receiver, args) as T)
      }
    close()
    if (!call<boolean>(proof.lease, 'isCurrent', [])) fail('startup allocation provenance was superseded')
    if (call<Entity | undefined>(canonical, 'get', [startupString(proof.metadata.prototypeId)]) !== prototype)
      fail('startup allocation provenance was superseded')
    for (let index = 0; index < tokens.length; index++) {
      const name = call<unknown>(Entity, 'componentToName', [tokens[index]])
      if (typeof name !== 'string') fail('startup component name must be a primitive')
      const component = own(entity, name),
        expected = startupApply(startupDeref, savedObjects[index]!, []),
        alias = savedAliases[index] ? startupApply(startupDeref, savedAliases[index]!, []) : undefined
      if (!expected || component !== expected || field(component, '_prototype') !== alias)
        fail('startup allocation provenance was superseded')
    }
    close()
    return entity
  } finally {
    try {
      if (stamp) disposeManagerPlanningAllocation(manager, stamp)
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
}
function startupObservedMember(proof: StartupAllocationProof): OriginalStartingInventoryAllocationMember {
  return startupFreeze({
    ...proof.metadata,
    assertCurrent(review?: OriginalStartingInventorySupplierReview) {
      const owner = startupApply(startupDeref, proof.manager, []) as Manager | undefined
      if (!owner) fail('startup allocation owner expired')
      if (review) reviewStartupAllocationWithSuppliers(proof, owner, review)
      else reviewStartupAllocation(proof, owner)
    },
  })
}
function reviewStartupAllocation(proof: StartupAllocationProof, manager: Manager): Entity {
  const entity = proof.entity.deref(),
    base = proof.base.deref(),
    prototype = proof.prototype.deref(),
    components = proof.components.deref()
  if (
    proof.revoked ||
    proof.manager.deref() !== manager ||
    !entity ||
    !base ||
    !prototype ||
    !components ||
    !proof.lease.isCurrent() ||
    startupAllocations.get(entity) !== proof ||
    entity.manager !== manager ||
    entity.id !== proof.id ||
    entity.sourcePath !== proof.sourcePath ||
    entity.base !== base ||
    base.prototype !== proof.metadata.prototypeId ||
    manager.prototypes.get(String(base.prototype)) !== prototype ||
    entity.components !== components ||
    components.length !== proof.tokens.length ||
    components.some((token, index) => token !== proof.tokens[index]) ||
    components.some((token, index) => {
      const component = Reflect.get(entity, Entity.componentToName(token)),
        expected = proof.componentObjects[index]!.deref()
      return (
        !expected || component !== expected || Reflect.get(component, '_prototype') !== proof.aliases[index]?.deref()
      )
    })
  )
    fail('startup allocation provenance was superseded')
  return entity
}
/** Exact initialized allocations only. Mutable ownership, quantity, pose and
 * flags are reviewed by their live hosts, rather than mistaken for creation
 * provenance. A stable ID or matching prototype cannot mint this witness. */
export function originalStartingInventoryAllocationMember(
  entity: Entity,
  manager: Manager,
  review?: OriginalStartingInventorySupplierReview,
): OriginalStartingInventoryAllocationMember | null {
  if (review) {
    const current = startupApply(startupWeakGet, startupAllocations, [entity]) as StartupAllocationProof | undefined
    if (!current) return null
    reviewStartupAllocationWithSuppliers(current, manager, review)
    return startupObservedMember(current)
  }
  const proof = startupAllocations.get(entity)
  if (!proof) return null
  reviewStartupAllocation(proof, manager)
  return Object.freeze({
    ...proof.metadata,
    assertCurrent() {
      const owner = proof.manager.deref()
      if (!owner) fail('startup allocation owner expired')
      reviewStartupAllocation(proof, owner)
    },
  })
}
const plain = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value))
const int = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
function fail(detail: string): never {
  throw new Error(`Original starting inventory ECS: ${detail}`)
}
function frozen<T>(input: T): T {
  const value = structuredClone(input)
  const visit = (row: unknown): void => {
    if (row && typeof row === 'object') {
      for (const child of Object.values(row)) visit(child)
      Object.freeze(row)
    }
  }
  visit(value)
  return value
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const SOURCE_BASE_FLAGS = ['Flat', 'SeeThrough', 'ShootThrough', 'NoBlock']
const ITEM_FIELDS = {
  weight: 'ITEM_WEIGHT',
  magicWeightAdj: 'ITEM_MAGIC_WEIGHT_ADJ',
  worth: 'ITEM_WORTH',
  manaStore: 'ITEM_MANA_STORE',
  magicTechComplexity: 'ITEM_MAGIC_TECH_COMPLEXITY',
  discipline: 'ITEM_DISCIPLINE',
  descriptionUnknown: 'ITEM_DESCRIPTION_UNKNOWN',
  descriptionEffects: 'ITEM_DESCRIPTION_EFFECTS',
  spellManaStore: 'ITEM_SPELL_MANA_STORE',
  aiAction: 'ITEM_AI_ACTION',
} as const
const ARMOR_FIELDS = {
  armorClassAdjustment: 'ARMOR_AC_ADJ',
  magicArmorClassAdjustment: 'ARMOR_MAGIC_AC_ADJ',
  silentMoveAdjustment: 'ARMOR_SILENT_MOVE_ADJ',
  magicSilentMoveAdjustment: 'ARMOR_MAGIC_SILENT_MOVE_ADJ',
  unarmedBonusDamage: 'ARMOR_UNARMED_BONUS_DAMAGE',
} as const
function component(raw: RawEntityDocument, name: string): Record<string, unknown> {
  const value = raw[name]
  return plain(value) ? value : fail(`missing converted ${name} component`)
}
function requireProjection(
  raw: Record<string, unknown>,
  fields: Readonly<Record<string, unknown>>,
  mapping: Readonly<Record<string, string>>,
): void {
  for (const [key, source] of Object.entries(mapping))
    if (!Object.hasOwn(fields, source) || !int(fields[source]) || raw[key] !== fields[source])
      fail(`changed source projection ${source}`)
}
function captureTemplate(
  input: OriginalStartingInventoryEcsTemplate,
  prototype: 9076 | 8069 | 8130,
  clothes?: OriginalStartingClothing,
): CapturedOriginalStartingInventoryEcsTemplate {
  const value = frozen(input),
    f = value.fields,
    raw = value.raw,
    gold = prototype === 9076,
    type = gold ? 'Gold' : 'Armor'
  const keys = [
    'basicPrototypeId',
    'fields',
    'inventoryArt',
    'prototypeId',
    'raw',
    'sourceSha256',
    ...(Object.hasOwn(value, 'footprint') ? ['footprint'] : []),
  ].sort()
  if (
    !plain(value) ||
    !same(Object.keys(value).sort(), keys) ||
    value.prototypeId !== prototype ||
    value.basicPrototypeId !== prototype - 20 ||
    !sha(value.sourceSha256) ||
    !plain(f) ||
    !plain(raw)
  )
    fail('invalid captured source template')
  if (clothes && (value.sourceSha256 !== clothes.sourceSha256 || !same(f, clothes.fields)))
    fail('clothing source differs from accepted initializer content')
  if (
    Object.keys(raw).some(key => !['Base', 'Item', type, 'Spell', 'Visual'].includes(key)) ||
    Object.keys(raw).length !== 5
  )
    fail('unreviewed converted components or scripts')
  const base = component(raw, 'Base'),
    item = component(raw, 'Item'),
    typed = component(raw, type),
    spell = component(raw, 'Spell'),
    visual = component(raw, 'Visual')
  if (
    f.FLAGS !== 0x434 ||
    !same(base.flags, SOURCE_BASE_FLAGS) ||
    base.type !== type ||
    base.prototype !== prototype ||
    f.ITEM_PARENT !== null ||
    f.SCRIPTS_IDX !== null ||
    f.SPELL_FLAGS !== 0 ||
    f.ITEM_FLAGS !== 0 ||
    !same(item.flags, []) ||
    !same(spell.flags, []) ||
    f.ITEM_INV_LOCATION !== 0 ||
    item.invLocation !== 0 ||
    (item.parent !== undefined && item.parent !== null) ||
    f.OFFSET_X !== 0 ||
    f.OFFSET_Y !== 0 ||
    !same(base.offset, [0, 0])
  )
    fail('unreviewed source flags, parent, scripts or initial placement')
  for (const source of [
    'ITEM_MAGIC_TECH_COMPLEXITY',
    'ITEM_MAGIC_WEIGHT_ADJ',
    'ITEM_MANA_STORE',
    'ITEM_SPELL_MANA_STORE',
    'ITEM_AI_ACTION',
  ])
    if (f[source] !== 0) fail('unreviewed source item effects')
  for (let slot = 1; slot <= 5; slot++) if (f[`ITEM_SPELL_${slot}`] !== 10000) fail('unreviewed source item spell')
  requireProjection(base, f, {
    nameIndex: 'NAME',
    descIndex: 'DESCRIPTION',
    armorClass: 'AC',
    material: 'MATERIAL',
    soundEffect: 'SOUND_EFFECT',
    category: 'CATEGORY',
    blockingMask: 'BLOCKING_MASK',
  })
  if (
    f.DESCRIPTION !== value.basicPrototypeId ||
    !plain(base.health) ||
    base.health.points !== f.HP_PTS ||
    base.health.adjustment !== f.HP_ADJ ||
    base.health.damage !== f.HP_DAMAGE ||
    !int(f.HP_PTS) ||
    f.HP_PTS <= 0 ||
    f.HP_ADJ !== 0 ||
    f.HP_DAMAGE !== 0
  )
    fail('unreviewed source item health/identity')
  requireProjection(item, f, ITEM_FIELDS)
  if (gold) {
    if (
      f.GOLD_FLAGS !== 0 ||
      f.GOLD_QUANTITY !== 1 ||
      f.ITEM_WEIGHT !== 1 ||
      f.ITEM_WORTH !== 1 ||
      typed.quantity !== 1 ||
      !same(typed.flags, [])
    )
      fail('unreviewed original Gold prototype')
  } else {
    requireProjection(typed, f, ARMOR_FIELDS)
    const flags = prototype === 8069 ? ['SizeMedium', 'MaleOnly'] : ['SizeMedium']
    if (
      f.ARMOR_FLAGS !== (prototype === 8069 ? 10 : 2) ||
      !same(typed.flags, flags) ||
      f.ARMOR_MAGIC_AC_ADJ !== 0 ||
      f.ARMOR_MAGIC_SILENT_MOVE_ADJ !== 0 ||
      f.ARMOR_UNARMED_BONUS_DAMAGE !== 0 ||
      f.ARMOR_MAGIC_RESISTANCE_ADJ_IDX !== null
    )
      fail('unreviewed original clothing effects/size')
  }
  const art = value.inventoryArt,
    classes = visual.classes
  if (
    !plain(art) ||
    !same(Object.keys(art).sort(), ['height', 'rawId', 'sourceSha256', 'width']) ||
    !sha(art.sourceSha256) ||
    !Number.isInteger(art.rawId) ||
    art.rawId < 0 ||
    art.rawId > 0xffffffff ||
    art.rawId !== f.ITEM_INV_AID ||
    art.rawId >>> 28 !== 6 ||
    !plain(classes) ||
    !plain(classes.current) ||
    classes.current.rawId !== f.CURRENT_AID ||
    classes.current.type !== 'Item' ||
    classes.current.artIdentityVersion !== 1
  )
    fail('missing exact original item/inventory artwork')
  const footprint = originalInventoryFootprint(art)
  if (
    (gold && !same(footprint, { columns: 2, rows: 1 })) ||
    (prototype === 8069 && !same(footprint, { columns: 2, rows: 2 }))
  )
    fail('unexpected original starter icon footprint')
  if (Object.hasOwn(value, 'footprint') && !same(Reflect.get(value, 'footprint'), footprint))
    fail('captured footprint differs from source ART')
  return frozen({ ...value, footprint })
}
export function captureOriginalStartingInventoryEcsTemplates(
  content: OriginalStartingInventoryContent,
  templates: OriginalStartingInventoryEcsTemplates,
): CapturedOriginalStartingInventoryEcsTemplates {
  if (
    !plain(templates) ||
    !same(Object.keys(templates).sort(), ['clothing', 'fallbackClothing', 'gold']) ||
    !sha(content.identity) ||
    content.goldQuantity !== 400 ||
    content.actorId !== '16086.json' ||
    content.backgroundId !== 0 ||
    ![0, 9].includes(content.clothingPermission) ||
    content.clothing.prototypeId !== 8069 ||
    content.fallbackClothing.prototypeId !== 8130
  )
    fail('invalid reviewed starter content/templates')
  return Object.freeze({
    gold: captureTemplate(templates.gold, 9076),
    clothing: captureTemplate(templates.clothing, 8069, content.clothing),
    fallbackClothing: captureTemplate(templates.fallbackClothing, 8130, content.fallbackClothing),
  })
}

function matches(raw: unknown, live: unknown): boolean {
  if (Array.isArray(raw))
    return (
      !!live && typeof live === 'object' && Symbol.iterator in live && same(raw, Array.from(live as Iterable<unknown>))
    )
  if (plain(raw))
    return (
      !!live &&
      typeof live === 'object' &&
      Object.entries(raw).every(([key, value]) => matches(value, Reflect.get(live, key)))
    )
  return raw === live
}
/** Shape review for subsequent source grid/carrying bindings. The caller also
 * pins retained instance/component identity and permitted mutable placement. */
export function originalStartingInventoryEcsItemMatches(
  entity: AuthorityEntity,
  template: CapturedOriginalStartingInventoryEcsTemplate,
  sourceItemFlags?: readonly string[],
  originalBirth?: OriginalGoldBirthSourceMember,
): boolean {
  if (
    !entity.item ||
    entity.base.type !== (template.prototypeId === 9076 ? 'Gold' : 'Armor') ||
    entity.base.prototype !== template.prototypeId
  )
    return false
  if (originalBirth !== undefined) {
    if (template.prototypeId !== 9076) return false
    try {
      assertOriginalGoldBirthSourceMember(originalBirth, entity)
    } catch {
      return false
    }
  }
  const components = (entity as unknown as Entity).components
  if (
    !Array.isArray(components) ||
    !same(
      components.map(Entity.componentToName).sort(),
      Object.keys(template.raw)
        .map(name => name[0]!.toLowerCase() + name.slice(1))
        .sort(),
    )
  )
    return false
  for (const [name, raw] of Object.entries(template.raw)) {
    if (!plain(raw)) return false
    const live = Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1))
    if (!live || typeof live !== 'object') return false
    for (const [key, value] of Object.entries(raw)) {
      if (
        (name === 'Base' && ['location', 'offset', 'flags'].includes(key)) ||
        (name === 'Item' && ['parent', 'invLocation'].includes(key)) ||
        (name === 'Gold' && key === 'quantity')
      )
        continue
      if (
        !matches(
          value,
          name === 'Item' && key === 'flags' && sourceItemFlags !== undefined
            ? sourceItemFlags
            : Reflect.get(live, key),
        )
      )
        return false
    }
  }
  return (
    same(
      [...entity.base.flags].filter(flag => !['Inventory', 'Destroyed'].includes(flag)),
      originalBirth === undefined
        ? SOURCE_BASE_FLAGS
        : originalItemBirthBaseFlags(SOURCE_BASE_FLAGS, originalBirth.terrain),
    ) &&
    (template.prototypeId !== 9076 || (!!entity.gold && int(entity.gold.quantity) && entity.gold.quantity >= 0))
  )
}

/** One fresh-world transaction before fixed ownership is captured. This host
 * never edits a prototype, equips clothing or publishes a partial allocation. */
export function createOriginalStartingInventoryEcsHost(
  options: OriginalStartingInventoryEcsOptions,
): OriginalStartingInventoryHost {
  const { actor, manager } = options,
    content = frozen(options.content),
    templates = captureOriginalStartingInventoryEcsTemplates(content, options.templates)
  const capacity = options.carryCapacity
  if (
    !(manager instanceof Manager) ||
    !int(capacity) ||
    capacity < 1 ||
    manager !== (actor.map.entityManager as unknown)
  )
    fail('reviewed actor/carry capacity and genuine Manager are required')
  return {
    actor,
    begin() {
      const map = actor.map,
        critter = actor.critter,
        point = [actor.base.location.x, actor.base.location.y] as [number, number]
      if (
        actor.id !== '0' ||
        actor.sourcePath !== '16086.json' ||
        actor.base.type !== 'Pc' ||
        actor.base.prototype !== 16086 ||
        manager.entities.get(actor.id) !== (actor as unknown) ||
        critter.inventorySource !== 0 ||
        critter.inventoryIndex !== 0 ||
        !Object.hasOwn(critter, 'inventory') ||
        !Array.isArray(critter.inventory) ||
        critter.inventory.length ||
        !Object.hasOwn(critter, 'goldId') ||
        critter.goldId !== null ||
        !map.getTile(...point)?.type ||
        !point.every(value => int(value) && value >= 0)
      )
        fail('PC is not the declared mutable empty source instance')
      const allocations: StagedEntityAllocation[] = [],
        plans: {
          handle: CreatedStartingItem
          entity: ItemEntity
          template: CapturedOriginalStartingInventoryEcsTemplate
          held: boolean
          destroyed: boolean
          location: number
        }[] = []
      let sealed = false,
        discarded = false
      const revokeAllocations = () => {
        for (const row of plans) {
          const entity = row.entity as unknown as Entity,
            proof = startupAllocations.get(entity)
          if (proof) {
            proof.revoked = true
            startupAllocations.delete(entity)
          }
        }
      }
      const captureAllocations = () => {
        for (const [index, row] of plans.entries()) {
          const entity = row.entity as unknown as Entity,
            components = entity.components,
            prototype = manager.prototypes.get(String(row.template.prototypeId))
          if (!prototype || startupAllocations.has(entity))
            fail('startup allocation already has provenance or has no canonical prototype')
          startupAllocations.set(entity, {
            manager: new WeakRef(manager),
            entity: new WeakRef(entity),
            id: entity.id,
            sourcePath: entity.sourcePath,
            base: new WeakRef(entity.base),
            prototype: new WeakRef(prototype),
            components: new WeakRef(components),
            tokens: Object.freeze([...components]),
            componentObjects: Object.freeze(
              components.map(token => new WeakRef(Reflect.get(entity, Entity.componentToName(token)) as object)),
            ),
            aliases: Object.freeze(
              components.map(token => {
                const alias = Reflect.get(Reflect.get(entity, Entity.componentToName(token)), '_prototype')
                return alias && typeof alias === 'object' ? new WeakRef(alias) : undefined
              }),
            ),
            lease: manager.captureEntityAllocation(entity),
            revoked: false,
            metadata: Object.freeze({
              profile: 'original-startup-allocation-v1',
              contentIdentity: content.identity,
              ordinal: index,
              prototypeId: row.template.prototypeId,
              sourceSha256: row.template.sourceSha256,
              rejectedAtStartup: row.destroyed,
            }),
          })
        }
      }
      const open = () => {
        if (sealed || discarded) fail('staged host is sealed or discarded')
      }
      const planFor = (handle: CreatedStartingItem) =>
        plans.find(row => row.handle === handle) ?? fail('unrecognized created item handle')
      const create = (
        template: CapturedOriginalStartingInventoryEcsTemplate,
        quantity?: number,
      ): CreatedStartingItem => {
        open()
        const id = `authority:starter:${content.identity}:${plans.length + 1}:${template.prototypeId}`,
          raw = structuredClone(template.raw)
        raw.Base = { ...raw.Base, location: [...point], offset: [0, 0] }
        raw.Item = { ...component(raw, 'Item'), parent: null }
        if (quantity !== undefined) raw.Gold = { ...component(raw, 'Gold'), quantity }
        const allocation = manager.stageEntity(id, raw)
        allocations.push(allocation)
        const entity = allocation.entity as unknown as ItemEntity
        entity.sourcePath = id
        entity.map = map
        if (!originalStartingInventoryEcsItemMatches(entity, template))
          fail('real staged item differs from its captured source template')
        const handle = Object.freeze({
          id,
          prototypeId: template.prototypeId,
          type: template.prototypeId === 9076 ? ('Gold' as const) : ('Armor' as const),
        })
        plans.push({ handle, entity, template, held: false, destroyed: false, location: 0 })
        return handle
      }
      const entries = (): OriginalInventoryGridEntry[] =>
        plans
          .filter(row => row.held)
          .map(row => ({ id: row.handle.id, inventoryLocation: row.location, footprint: () => row.template.footprint }))
      const weight = (row: (typeof plans)[number]) =>
        originalInventoryItemWeight({
          type: row.handle.type,
          baseWeight: row.entity.item.weight!,
          effectiveMagicWeightAdjustment: row.entity.item.magicWeightAdj!,
          ammoQuantity: null,
        })
      const checkItems = () => {
        if (
          actor.map !== map ||
          actor.critter !== critter ||
          map.entityManager !== (manager as unknown) ||
          actor.sourcePath !== '16086.json' ||
          actor.base.location.x !== point[0] ||
          actor.base.location.y !== point[1]
        )
          fail('starter actor/map/pose was superseded')
        for (const row of plans)
          if (
            row.entity.sourcePath !== row.handle.id ||
            row.entity.map !== map ||
            !originalStartingInventoryEcsItemMatches(row.entity, row.template) ||
            row.entity.base.location.x !== point[0] ||
            row.entity.base.location.y !== point[1] ||
            row.entity.base.offset?.x !== 0 ||
            row.entity.base.offset?.y !== 0 ||
            (row.handle.type === 'Gold' && row.entity.gold!.quantity !== content.goldQuantity)
          )
            fail('staged source item content changed')
      }
      return {
        createGold(basic, quantity) {
          if (basic !== 9056 || quantity !== content.goldQuantity || plans.length)
            fail('unsupported starting Gold creation order')
          return create(templates.gold, quantity)
        },
        createClothing(source) {
          if (source.prototypeId === 8069 && plans.length === 1 && plans[0]!.held && same(source, content.clothing))
            return create(templates.clothing)
          if (
            source.prototypeId === 8130 &&
            plans.length === 2 &&
            plans[1]!.destroyed &&
            same(source, content.fallbackClothing)
          )
            return create(templates.fallbackClothing)
          return fail('unsupported starting clothing creation order/source')
        },
        transfer(handle) {
          open()
          const row = planFor(handle)
          if (row.held || row.destroyed || plans.at(-1) !== row) fail('replayed or out-of-order starter insertion')
          checkItems()
          const result = checkOriginalInventoryInsertion({
            itemId: handle.id,
            itemType: handle.type,
            holderType: 'Pc',
            keyRingPresent: () => false,
            readCurrentWeight: () => plans.filter(row => row.held).reduce((total, row) => total + weight(row), 0),
            readIncomingWeight: () => weight(row),
            readCarryCapacity: () => capacity,
            readMagicTechComplexity: () => row.entity.item.magicTechComplexity!,
            readBackgroundId: () => content.backgroundId,
            findMatchingStack: () =>
              plans.find(
                candidate => candidate !== row && candidate.held && candidate.handle.prototypeId === handle.prototypeId,
              )?.handle.id ?? null,
            readEntries: entries,
            readIncomingFootprint: () => row.template.footprint,
          })
          if (result.code !== 0) return false
          row.held = true
          row.location = result.inventoryLocation
          return true
        },
        clothingPermission(handle, category) {
          open()
          const row = planFor(handle)
          if (row.handle.prototypeId !== 8069 || !row.held || category !== 1006)
            fail('unsupported clothing permission request')
          return content.clothingPermission
        },
        destroyRejectedClothing(handle) {
          open()
          const row = planFor(handle)
          if (row.handle.prototypeId !== 8069 || !row.held || content.clothingPermission !== 9)
            fail('unreviewed rejected-clothing destruction')
          row.held = false
          row.destroyed = true
          row.location = -1
        },
        finish() {
          open()
          checkItems()
          sealed = true
          const held = plans.filter(row => row.held),
            expected = content.clothingPermission === 0 ? 2 : 3
          if (
            plans.length !== expected ||
            held.length !== 2 ||
            held[0]!.handle.type !== 'Gold' ||
            held[1]!.handle.prototypeId !== (content.clothingPermission === 0 ? 8069 : 8130)
          )
            fail('incomplete source initialization sequence')
          const registration = manager.prepareStagedEntities(allocations),
            sectors = new AuthoritySectorPlacement(),
            values: OwnWrite[] = [],
            tile = map.getTile(...point)!
          const sector = sectors.at(map, point)
          if (
            sector.previous.get(actor.id) !== (actor as unknown) ||
            (tile.Pc as Record<string, AuthorityEntity> | undefined)?.[actor.id] !== actor
          )
            fail('PC spatial membership is inconsistent')
          for (const row of plans) {
            if (sector.next.has(row.entity.id)) fail('starter sector identity collision')
            sector.next.set(row.entity.id, row.entity)
          }
          const sectorTransaction = sectors.prepare()
          for (const type of ['Gold', 'Armor']) {
            const original = tile[type],
              bucket = original === undefined ? {} : original
            if (!plain(bucket)) fail('starter tile bucket is unavailable')
            const next = { ...bucket }
            for (const row of plans.filter(row => row.handle.type === type)) {
              if (Object.hasOwn(next, row.entity.id)) fail('starter tile identity collision')
              next[row.entity.id] = row.entity
            }
            values.push([tile, type, next])
          }
          values.push(
            [critter, 'inventory', held.map((row, slot) => ({ id: row.handle.id, slot }))],
            [critter, 'inventoryIndex', 2],
            [critter, 'goldId', held[0]!.handle.id],
          )
          for (const row of plans) {
            const flags = new Flags()
            flags.add([...SOURCE_BASE_FLAGS, row.destroyed ? 'Destroyed' : 'Inventory'])
            values.push(
              [row.entity.item, 'parent', row.held ? actor.sourcePath : null],
              [row.entity.item, 'invLocation', row.location],
              [row.entity.base, 'flags', flags],
            )
          }
          const writes = prepareExactWrites(values, checkItems, checkItems)
          let state: 'prepared' | 'applied' | 'finished' | 'published' = 'prepared'
          const preflight = () => {
            registration.preflight()
            sectorTransaction.preflight(state === 'applied')
            writes.preflight(state === 'applied')
          }
          return {
            preflight,
            apply() {
              if (state !== 'prepared') fail('starter batch cannot be replayed')
              preflight()
              let registered = false,
                located = false,
                written = false
              try {
                registration.apply()
                registered = true
                sectorTransaction.apply()
                located = true
                writes.apply()
                written = true
                captureAllocations()
                state = 'applied'
              } catch (error) {
                revokeAllocations()
                if (written) writes.rollback()
                if (located) sectorTransaction.rollback()
                if (registered) registration.rollback()
                state = 'finished'
                throw error
              }
            },
            rollback() {
              if (state === 'published') fail('published starter batch cannot roll back')
              if (state !== 'applied') {
                state = 'finished'
                return
              }
              preflight()
              revokeAllocations()
              writes.rollback()
              sectorTransaction.rollback()
              registration.rollback()
              state = 'finished'
            },
            publish() {
              if (state !== 'applied') fail('only committed starter batch may publish')
              preflight()
              state = 'published'
              registration.publish()
            },
          }
        },
        assertApplied(marker: OriginalStartingInventoryMarker) {
          checkItems()
          const held = plans.filter(row => row.held),
            rejected = plans.find(row => row.destroyed)
          if (
            marker.contentIdentity !== content.identity ||
            marker.goldId !== held[0]?.handle.id ||
            marker.clothingId !== held[1]?.handle.id ||
            marker.rejectedClothingId !== (rejected?.handle.id ?? null) ||
            marker.clothingPrototypeId !== held[1]?.handle.prototypeId ||
            critter.goldId !== marker.goldId ||
            critter.inventoryIndex !== held.length ||
            !same(
              critter.inventory,
              held.map((row, slot) => ({ id: row.handle.id, slot })),
            )
          )
            fail('committed marker/inventory/cache mismatch')
          buildOriginalInventoryOccupancy('Pc', entries())
          for (const row of plans)
            if (
              manager.entities.get(row.entity.id) !== (row.entity as unknown) ||
              row.entity.item.parent !== (row.held ? actor.sourcePath : null) ||
              row.entity.item.invLocation !== row.location ||
              !same([...row.entity.base.flags], [...SOURCE_BASE_FLAGS, row.destroyed ? 'Destroyed' : 'Inventory']) ||
              (map.getTile(...point)?.[row.handle.type] as Record<string, AuthorityEntity> | undefined)?.[
                row.entity.id
              ] !== row.entity
            )
              fail('committed real item ownership/placement mismatch')
        },
        discard() {
          if (discarded) return
          for (const allocation of allocations)
            if (manager.entities.get(allocation.entity.id) === allocation.entity)
              fail('roll back registered starter objects before discarding')
          revokeAllocations()
          for (const allocation of allocations) allocation.dispose()
          discarded = true
        },
      }
    },
  }
}
