// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { parseOriginalEffectRule } from '../../shared/character/OriginalEffectRules'
import {
  originalNpcHealSkillFacts,
  type OriginalNpcHealSkillFacts,
} from '../../shared/character/OriginalNpcHealingRules'
import type { OriginalResourceEffect } from '../../shared/character/OriginalCritterResources'
import Entity from '../../shared/entity/Entity'
import type Manager from '../../shared/entity/Manager'
import GameMap from '../../shared/map/GameMap'
import {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import {
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import InventoryOwnership, { assertInventoryOwnershipBindings } from './InventoryOwnership'
import AuthorityGold, { assertOriginalGoldBirthSourceMember, type OriginalGoldBirthSourceMember } from './AuthorityGold'
import {
  assertOriginalSocialCatalog,
  originalSocialActor,
  originalSocialIntCell,
  originalSocialIntEntries,
  originalSocialReference,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentItem,
} from './OriginalNpcEquipmentContent'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningArray,
  pinAuthorityRawPlanningAccessor,
  readAuthorityRawPlanningMap,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningPoint,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { OriginalGroundSources } from './OriginalGroundSources'
import type { ActorEntity, AuthorityEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'

export interface OriginalNpcHealingBindings {
  readonly sources: OriginalGroundSources
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly actor: AuthorityEntity
  readonly player: ActorEntity
  readonly scripts: ScriptEngine
  readonly ownership: InventoryOwnership
  readonly catalog: OriginalSocialCatalog
  readonly metadata: OriginalNpcEquipmentContent
}
declare const inputsBrand: unique symbol
/** Source and read lifetime only; this grants no queue, payment or item write. */
export interface OriginalNpcHealingInputs {
  readonly [inputsBrand]: true
}
export interface OriginalNpcHealingSkill extends OriginalNpcHealSkillFacts {
  readonly profile: 'source-npc17102-heal-v1'
}
export interface OriginalNpcHealingKit {
  readonly id: string
  readonly sourcePath: string
  readonly type: 14
  readonly genericFlags: number
  readonly usageBonus: number
  readonly usageCountRemaining: number
  readonly listSlot: number
  readonly healthDamage: number
  readonly maxHealth: number
  readonly currentHealth: number
}
export type OriginalNpcHealingKnownKit = Omit<OriginalNpcHealingKit, 'listSlot'>
interface Held {
  readonly entity: WeakRef<ItemEntity>
  readonly source: OriginalNpcEquipmentItem
  readonly id: string
  readonly generic?: Readonly<{
    genericFlags: number
    usageBonus: number
    usageCountRemaining: number
    healthDamage: number
    maxHealth: number
    currentHealth: number
  }>
}
interface Binding {
  readonly sources: WeakRef<OriginalGroundSources>
  readonly manager: WeakRef<Manager>
  readonly map: WeakRef<AuthorityMap>
  readonly actor: WeakRef<AuthorityEntity>
  readonly player: WeakRef<ActorEntity>
  readonly scripts: WeakRef<ScriptEngine>
  readonly ownership: WeakRef<InventoryOwnership>
  readonly catalog: OriginalSocialCatalog
  readonly metadata: OriginalNpcEquipmentContent
  readonly shape: AuthorityRawPlanningData
  readonly packed: number
  readonly intelligence: number
  readonly statEffects: readonly OriginalResourceEffect[]
  readonly skillEffects: readonly OriginalResourceEffect[]
  readonly held: ReadonlyMap<string, Held>
  busy: boolean
  reviewingKnown: boolean
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  prototypeOf = Object.getPrototypeOf,
  NativeWeakRef = WeakRef,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  weakDelete = WeakMap.prototype.delete,
  deref = WeakRef.prototype.deref,
  mapGet = Map.prototype.get,
  mapValues = Map.prototype.values,
  mapNext = Object.getPrototypeOf(new Map().values()).next,
  assertDraft = ScriptEngine.prototype.assertDraft,
  validateInventory = InventoryOwnership.prototype.validateCurrent,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  supplementaryGoldReview = AuthorityGold.prototype.reviewGold,
  supplementaryGoldMember = AuthorityGold.prototype.sourceMember,
  supplementaryGoldActive = AuthorityGold.prototype.isActive,
  bindings = new WeakMap<object, Binding>(),
  keys = ['sources', 'manager', 'map', 'actor', 'player', 'scripts', 'ownership', 'catalog', 'metadata'] as const,
  expectedEffects = [
    [82, 2],
    [158, 5],
    [64, 0],
  ] as const,
  effectHashes = new Map([
    [82, 'f4837a5e489c9a68df64d2376a91ead1d3caaec4625c798e257ff460032af7b7'],
    [158, '4bdc2a5a0544c0011dc05f43c6cf6ab4dee105e98719d33ddf7b44b4975d2a95'],
    [64, 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ])
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC Healing inputs: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_INPUTS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function integer(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
}
function number(value: unknown): number {
  check(integer(value), 'native signed32 field required')
  return value
}
function live<T extends object>(value: WeakRef<T>): T {
  const result = apply(deref, value, []) as T | undefined
  check(result, 'source owner expired')
  return result
}
function own(input: object, key: PropertyKey): unknown {
  const d = descriptor(input, key)
  check(d && hasOwn(d, 'value'), 'own DATA bindings required')
  return d.value
}
function rawInt(source: OriginalNpcEquipmentItem, name: string): number {
  return number(source.fields[name])
}
function names(field: string): readonly string[] {
  const result: string[] = []
  for (let bit = 0; bit < 32; bit++) {
    try {
      const name = projectOriginalFlags(field, (2 ** bit) | 0)[0]
      check(name, 'native flag name required')
      result.push(name)
    } catch (error) {
      if (bit === 0) throw error
      break
    }
  }
  return freeze(result)
}
const genericNames = names('GENERIC_FLAGS'),
  baseNames = names('FLAGS'),
  mapManagerGetter = descriptor(GameMap.prototype, 'entityManager')!.get!
function assertMapManager(shape: AuthorityRawPlanningData, map: AuthorityMap, manager: Manager): void {
  if (descriptor(map, 'entityManager')) {
    check(readAuthorityRawPlanningOwn(shape, map, 'entityManager') === manager, 'actual map Manager DATA differs')
    return
  }
  check(prototypeOf(map) === GameMap.prototype, 'genuine GameMap Manager getter required')
  pinAuthorityRawPlanningAccessor(shape, GameMap.prototype, 'entityManager', mapManagerGetter)
  readAuthorityRawPlanningOwn(shape, map, 'entityManager')
  check(
    readAuthorityRawPlanningOwn(shape, readAuthorityRawPlanningOwn(shape, map, 'world'), 'entityManager') === manager,
    'actual world Manager DATA differs',
  )
}
function registry(manager: Manager, raw: AuthorityRawPlanningData): ReadonlyMap<string, Entity> {
  check(!types.isProxy(manager), 'genuine source Manager required')
  return (
    readOwnedRegistryProperty<string, Entity>(manager, 'entities') ??
    (readAuthorityRawPlanningOwn(raw, manager, 'entities') as ReadonlyMap<string, Entity>)
  )
}
function observe<T>(raw: AuthorityRawPlanningData, body: () => T): T {
  assertAuthorityRawPlanningData(raw)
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
    assertAuthorityRawPlanningData(raw)
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'NPC Healing provider and DATA close failed')
    throw error
  }
  if (failed) throw fault
  return result as T
}
function current(input: OriginalNpcHealingInputs, draft?: ScriptTransactionDraft) {
  const b =
    input && typeof input === 'object' && !types.isProxy(input)
      ? (apply(weakGet, bindings, [input]) as Binding | undefined)
      : undefined
  check(b, 'uncaptured or disposed source inputs')
  const sources = live(b.sources),
    manager = live(b.manager),
    map = live(b.map),
    actor = live(b.actor),
    player = live(b.player),
    scripts = live(b.scripts),
    ownership = live(b.ownership)
  assertAuthorityRawPlanningData(b.shape)
  assertOriginalSocialCatalog(b.catalog)
  observe(b.shape, () => assertOriginalNpcEquipmentContent(b.metadata, { sources, manager, map, actor }))
  observe(b.shape, () => assertInventoryOwnershipBindings(ownership, map, player))
  if (draft !== undefined) observe(b.shape, () => apply(assertDraft, scripts, [draft]))
  check(apply(weakGet, bindings, [input]) === b, 'source inputs disposed during review')
  assertAuthorityRawPlanningData(b.shape)
  return { b, sources, manager, map, actor, player, scripts, ownership }
}
/** Capture after genuine byte-backed equipment metadata, before any Source
 * skill/Generic input writes. The NPC profile is deliberately17102 only. */
export function captureOriginalNpcHealingInputs(expected: OriginalNpcHealingBindings): OriginalNpcHealingInputs {
  check(
    expected &&
      typeof expected === 'object' &&
      !types.isProxy(expected) &&
      [Object.prototype, null].includes(prototypeOf(expected)) &&
      Reflect.ownKeys(expected).length === keys.length &&
      keys.every(key => descriptor(expected, key) && hasOwn(descriptor(expected, key)!, 'value')),
    'exact ordinary bindings required',
  )
  const { sources, manager, map, actor, player, scripts, ownership, catalog, metadata } = Object.fromEntries(
      keys.map(key => [key, own(expected, key)]),
    ) as unknown as OriginalNpcHealingBindings,
    shape = createAuthorityRawPlanningData(),
    read = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(shape, value, key)
  let input: OriginalNpcHealingInputs | undefined
  try {
    assertOriginalSocialCatalog(catalog)
    assertOriginalNpcEquipmentContent(metadata, { sources, manager, map, actor })
    assertInventoryOwnershipBindings(ownership, map, player)
    assertMapManager(shape, map, manager)
    const path = read(actor, 'sourcePath'),
      base = read(actor, 'base'),
      critter = read(actor, 'critter'),
      stats = read(critter, 'stats')
    check(typeof path === 'string', 'actual Source path required')
    const source = originalSocialActor(catalog, path),
      a = metadata.actorSource
    check(
      read(actor, 'manager') === manager &&
        read(actor, 'map') === map &&
        read(player, 'manager') === manager &&
        read(player, 'map') === map &&
        player !== actor &&
        read(read(player, 'base'), 'type') === 'Pc' &&
        read(read(player, 'base'), 'prototype') === 16086 &&
        read(player, 'id') === '0' &&
        source.role === 'source' &&
        source.type === 'Npc' &&
        source.prototype === 17102 &&
        read(base, 'type') === 'Npc' &&
        read(base, 'prototype') === 17102 &&
        a.sourcePath === path &&
        source.sourcePath === path &&
        source.mapId === read(map, 'id') &&
        a.mobile.sha256 === source.source.sourceSha256 &&
        a.prototype.sha256 === source.prototypeSource.sourceSha256,
      'actual fixed NPC17102 Source tuple required',
    )
    const packed = originalSocialIntCell(source, 'CRITTER_BASIC_SKILL_IDX', 10),
      intelligence = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 4),
      race = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 27),
      ids = originalSocialIntEntries(source, 'CRITTER_EFFECTS_IDX'),
      causes = originalSocialIntEntries(source, 'CRITTER_EFFECT_CAUSE_IDX')
    check(
      packed.kind === 'value' &&
        packed.value === 0xc5 &&
        intelligence.kind === 'value' &&
        intelligence.value === 19 &&
        race.kind === 'value' &&
        race.value === 0 &&
        read(stats, 'intelligence') === 19 &&
        read(stats, 'race') === 'Human',
      'reviewed NPC17102 packed Heal/Human Intelligence required',
    )
    check(
      ids.length === 3 &&
        causes.length === 3 &&
        expectedEffects.every(
          ([id, cause], index) =>
            ids[index]!.slot === index &&
            ids[index]!.value === id &&
            causes[index]!.slot === index &&
            causes[index]!.value === cause,
        ),
      'ordered NPC17102 effects differ',
    )
    const parsed = expectedEffects.map(([id]) => {
      const row = catalog.effectRules.rows.find(row => row.id === id),
        hash = effectHashes.get(id)
      check(
        row && row.textSha256 === hash && createHash('sha256').update(row.text).digest('hex') === hash,
        'reviewed whole effect row differs',
      )
      return parseOriginalEffectRule(row.text)
    })
    const statEffects = freeze(
        parsed.map((row, index) => freeze({ cause: expectedEffects[index]![1], changes: row.stats })),
      ),
      skillEffects = freeze(
        parsed.map((row, index) => freeze({ cause: expectedEffects[index]![1], changes: row.basicSkills })),
      ),
      held = new Map<string, Held>(),
      byPath = new Map<string, ItemEntity>(),
      all = registryMapValues(registry(manager, shape))
    const initial = createAuthorityRawPlanningData()
    try {
      for (;;) {
        const next = apply(mapNext, all, []) as IteratorResult<Entity, undefined>
        if (next.done) break
        const entity = next.value,
          path = readAuthorityRawPlanningField(initial, entity, 'sourcePath')
        check(typeof path === 'string' && !byPath.has(path), 'duplicate or absent Source path')
        byPath.set(path, entity as unknown as ItemEntity)
      }
      assertAuthorityRawPlanningData(initial)
    } finally {
      disposeAuthorityRawPlanningData(initial)
    }
    check(metadata.items.length === 7, 'complete seven-item source inventory required')
    for (const source of metadata.items) {
      const entity = byPath.get(source.sourcePath)
      check(
        entity && readOriginalNpcEquipmentItem(metadata, entity) === source,
        'actual initial held Source allocation required',
      )
      const id = read(entity, 'id')
      check(
        typeof id === 'string' && registryMapGet(registry(manager, shape), id) === entity,
        'actual held registry identity required',
      )
      let generic: Held['generic']
      if (source.typeId === 14) {
        check(source.prototypeId === 15199, 'only reviewed source kit15199 is supported')
        const component = read(entity, 'generic'),
          flags = readAuthorityRawPlanningFlags(shape, read(component, 'flags'), genericNames),
          bonus = number(read(component, 'usageBonus')),
          uses = number(read(component, 'usageCountRemaining')),
          health = read(read(entity, 'base'), 'health'),
          points = number(read(health, 'points')),
          adjustment = number(read(health, 'adjustment')),
          damage = number(read(health, 'damage')),
          max = (points + adjustment) | 0
        check(
          flags === rawInt(source, 'GENERIC_FLAGS') >>> 0 &&
            bonus === rawInt(source, 'GENERIC_USAGE_BONUS') &&
            uses === rawInt(source, 'GENERIC_USAGE_COUNT_REMAINING') &&
            points === rawInt(source, 'HP_PTS') &&
            adjustment === rawInt(source, 'HP_ADJ') &&
            damage === rawInt(source, 'HP_DAMAGE') &&
            damage === 0,
          'immutable current Source kit inputs differ',
        )
        generic = freeze({
          genericFlags: flags,
          usageBonus: bonus,
          usageCountRemaining: uses,
          healthDamage: damage,
          maxHealth: max,
          currentHealth: (max - damage) | 0,
        })
      }
      held.set(source.sourcePath, { entity: new NativeWeakRef(entity), source, id, generic })
    }
    const binding: Binding = {
      sources: new NativeWeakRef(sources),
      manager: new NativeWeakRef(manager),
      map: new NativeWeakRef(map),
      actor: new NativeWeakRef(actor),
      player: new NativeWeakRef(player),
      scripts: new NativeWeakRef(scripts),
      ownership: new NativeWeakRef(ownership),
      catalog,
      metadata,
      shape,
      packed: packed.value,
      intelligence: intelligence.value,
      statEffects,
      skillEffects,
      held,
      busy: false,
      reviewingKnown: false,
    }
    input = freeze({}) as OriginalNpcHealingInputs
    apply(weakSet, bindings, [input, binding])
    current(input)
    return input
  } catch (error) {
    if (input) apply(weakDelete, bindings, [input])
    disposeAuthorityRawPlanningData(shape)
    throw error
  }
}
function read<T>(
  input: OriginalNpcHealingInputs,
  draft: ScriptTransactionDraft | undefined,
  body: (scope: ReturnType<typeof current>) => T,
): T {
  const b =
    input && typeof input === 'object' && !types.isProxy(input)
      ? (apply(weakGet, bindings, [input]) as Binding | undefined)
      : undefined
  check(b && !b.busy, 'uncaptured, disposed or reentrant Source healing read')
  b.busy = true
  let stamp: EntitySpatialAllocationStamp | undefined, manager: Manager | undefined
  try {
    const scope = current(input, draft)
    manager = scope.manager
    stamp = captureManagerSpatialAllocation(manager, scope.actor as unknown as Entity)
    const run = () => {
      const result = body(scope)
      assertManagerSpatialAllocation(scope.manager, stamp!, scope.actor as unknown as Entity)
      assertAuthorityRawPlanningData(b.shape)
      return result
    }
    return draft ? draft.guard(run) : run()
  } finally {
    if (stamp && manager) disposeManagerSpatialAllocation(manager, stamp)
    b.busy = false
  }
}
/** Ownership invokes this identity reviewer while an outer selected-kit read
 * is validating the same inventory. That genuine nested metadata review is
 * distinct from reentering selection/skill/query orchestration. Keep busy set
 * throughout, so the identity lane cannot open any of those outer readers. */
function reviewKnownIdentity<T>(input: OriginalNpcHealingInputs, body: (scope: ReturnType<typeof current>) => T): T {
  const b =
    input && typeof input === 'object' && !types.isProxy(input)
      ? (apply(weakGet, bindings, [input]) as Binding | undefined)
      : undefined
  check(b && !b.reviewingKnown, 'uncaptured, disposed or recursive known Source identity review')
  const previousBusy = b.busy
  b.busy = true
  b.reviewingKnown = true
  let stamp: EntitySpatialAllocationStamp | undefined, manager: Manager | undefined
  try {
    const scope = current(input)
    manager = scope.manager
    stamp = captureManagerSpatialAllocation(manager, scope.actor as unknown as Entity)
    const result = body(scope)
    assertManagerSpatialAllocation(scope.manager, stamp, scope.actor as unknown as Entity)
    assertAuthorityRawPlanningData(b.shape)
    return result
  } finally {
    try {
      if (stamp && manager) disposeManagerSpatialAllocation(manager, stamp)
    } finally {
      b.busy = previousBusy
      b.reviewingKnown = false
    }
  }
}
export function readOriginalNpcHealingSkill(
  input: OriginalNpcHealingInputs,
  draft?: ScriptTransactionDraft,
): OriginalNpcHealingSkill {
  return read(input, draft, ({ b }) => {
    const result = freeze({
      profile: 'source-npc17102-heal-v1' as const,
      ...originalNpcHealSkillFacts({
        packed: b.packed,
        rawIntelligence: b.intelligence,
        statEffects: b.statEffects,
        basicSkillEffects: b.skillEffects,
      }),
    })
    current(input, draft)
    return result
  })
}
/** Native4C91F0/462760 own-inventory branch only. No Off, worn, quantity or
 * uses filter: an exhausted first match is still the native selected object. */
export function readOriginalNpcHealingKit(
  input: OriginalNpcHealingInputs,
  draft: ScriptTransactionDraft,
): OriginalNpcHealingKit {
  check(draft !== undefined, 'actual same-engine draft required for kit selection')
  return read(input, draft, ({ b, ownership, actor, map, manager }) => {
    const raw = createAuthorityRawPlanningData(),
      field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      ownField = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, value, key),
      candidates = ownField(ownership, 'candidates'),
      candidate = apply(weakGet, candidates, [draft]) as object | undefined,
      stamps: readonly [Entity, EntitySpatialAllocationStamp][] = []
    try {
      // Observe actual selected private storage as well as ordinary public
      // views. A later callback cannot replace/mutate a valid candidate and
      // leave an earlier detached view looking current.
      const ownerId = actor.sourcePath,
        ownerRows = readAuthorityRawPlanningMap(raw, ownField(ownership, 'owners')),
        ownerRecord = ownerRows.find(([key]) => key === ownerId)?.[1]
      check(ownerRecord && ownField(ownerRecord, 'entity') === actor, 'actual selected canonical owner required')
      const component = ownField(ownerRecord, 'component')
      check(component === field(actor, 'critter'), 'selected native inventory component differs')
      let expectedCount = field(component, 'inventoryIndex'),
        expectedEntries = readAuthorityRawPlanningArray(raw, field(component, 'inventory'))
      for (const entry of expectedEntries) {
        ownField(entry, 'id')
        ownField(entry, 'slot')
      }
      for (const key of ['items', 'destroyed']) readAuthorityRawPlanningMap(raw, ownField(ownership, key))
      if (candidate) {
        const snapshot = ownField(candidate, 'snapshot')
        for (const key of ['owners', 'items', 'destroyed']) {
          const rows = readAuthorityRawPlanningArray(raw, ownField(snapshot, key))
          for (const row of rows) {
            const id = ownField(row, 'id')
            check(typeof id === 'string', 'current Ownership row identity required')
            if (key === 'owners') {
              const entries = readAuthorityRawPlanningArray(raw, ownField(row, 'items')),
                count = ownField(row, 'inventoryIndex')
              for (const entry of entries) {
                ownField(entry, 'id')
                ownField(entry, 'slot')
              }
              if (id === ownerId) {
                expectedCount = count
                expectedEntries = entries
              }
            } else
              for (const name of key === 'items'
                ? ['parent', 'groundLocation', 'groundMapId', 'inventoryLocation', 'nativePose']
                : ['mapId', 'location'])
                ownField(row, name)
          }
        }
        for (const key of ['owners', 'records', 'removed', 'forced'])
          readAuthorityRawPlanningMap(raw, ownField(candidate, key))
      }
      observe(raw, () => apply(validateInventory, ownership, []))
      const owner = observe(raw, () => apply(ownerView, ownership, [actor.sourcePath, draft])) as ReturnType<
          InventoryOwnership['inventoryOwnerView']
        >,
        count = ownField(owner, 'inventoryIndex'),
        entries = readAuthorityRawPlanningArray(raw, ownField(owner, 'entries'))
      check(
        ownField(owner, 'entity') === actor &&
          integer(count) &&
          count >= 0 &&
          count <= 1024 &&
          entries.length === count &&
          count === expectedCount &&
          entries.length === expectedEntries.length,
        'actual current counted NPC inventory required',
      )
      let selected: OriginalNpcHealingKit | undefined
      const seen = new Set<string>()
      for (let index = 0; index < count; index++) {
        const entry = entries[index],
          id = ownField(entry, 'id')
        check(
          typeof id === 'string' &&
            !seen.has(id) &&
            ownField(entry, 'slot') === index &&
            id === ownField(expectedEntries[index], 'id') &&
            index === ownField(expectedEntries[index], 'slot'),
          'dense native current inventory order required',
        )
        seen.add(id)
        const held = b.held.get(id)
        check(held, 'current item is outside captured NPC source inventory')
        const entity = live(held.entity),
          base = field(entity, 'base')
        readAuthorityRawPlanningPoint(raw, field(base, 'location'))
        readAuthorityRawPlanningFlags(raw, field(base, 'flags'), baseNames)
        const stamp = observe(raw, () => captureManagerSpatialAllocation(manager, entity as unknown as Entity))
        ;(stamps as [Entity, EntitySpatialAllocationStamp][]).push([entity as unknown as Entity, stamp])
        const source = observe(raw, () => readOriginalNpcEquipmentItem(b.metadata, entity)),
          view = observe(raw, () => apply(itemView, ownership, [id, draft])) as ReturnType<
            InventoryOwnership['itemView']
          >
        check(
          source === held.source &&
            view &&
            ownField(view, 'entity') === entity &&
            ownField(view, 'parent') === actor.sourcePath &&
            ownField(view, 'map') === map &&
            ownField(view, 'destroyed') === false &&
            ownField(view, 'projectedInventory') === true &&
            field(field(entity, 'base'), 'type') === source.type &&
            registryMapGet(registry(manager, raw), held.id) === entity,
          'current reciprocal Source held item differs',
        )
        ownField(view, 'invLocation')
        if (source.typeId === 14 && held.generic && (held.generic.genericFlags & 8) !== 0) {
          selected = freeze({ id: held.id, sourcePath: id, type: 14, ...held.generic, listSlot: index })
          break
        }
      }
      check(selected, 'own healing kit missing; substitute-inventory fallback is unsupported')
      observe(raw, () => apply(validateInventory, ownership, []))
      current(input, draft)
      check(apply(weakGet, candidates, [draft]) === candidate, 'current Ownership draft changed')
      for (const [entity, stamp] of stamps) assertManagerSpatialAllocation(manager, stamp, entity)
      assertAuthorityRawPlanningData(raw)
      assertAuthorityRawPlanningData(b.shape)
      return selected
    } finally {
      for (const [, stamp] of stamps) disposeManagerSpatialAllocation(manager, stamp)
      disposeAuthorityRawPlanningData(raw)
    }
  })
}
/** Menu query only: validate the whole dense actual list, including native
 * Gold, while retaining the first Generic8 match. A genuine empty result is
 * permitted only when the Source and current substitute-inventory reference
 * are both NULL. The strict queued/effect selector above remains unchanged. */
export function readOriginalNpcHealingSupplementary(
  input: OriginalNpcHealingInputs,
  draft: ScriptTransactionDraft,
  gold?: AuthorityGold,
): OriginalNpcHealingKit | null {
  check(draft !== undefined, 'actual same-engine draft required for supplementary query')
  return read(input, draft, ({ b, ownership, actor, map, manager }) => {
    const raw = createAuthorityRawPlanningData(),
      field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      ownField = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, value, key),
      candidates = ownField(ownership, 'candidates'),
      candidate = apply(weakGet, candidates, [draft]) as object | undefined,
      stamps: [Entity, EntitySpatialAllocationStamp][] = [],
      currencies: { entity: ItemEntity; member: OriginalGoldBirthSourceMember; record: object }[] = [],
      pendingRoles = new Map<ItemEntity, { drafts: object; currency: object }>()
    const provider = <T>(body: () => T): T => observe(b.shape, () => observe(raw, body))
    const goldReview = supplementaryGoldReview,
      goldMember = supplementaryGoldMember,
      goldActive = supplementaryGoldActive
    const goldBinding = () => {
      check(
        gold &&
          !types.isProxy(gold) &&
          prototypeOf(gold) === AuthorityGold.prototype &&
          ownField(gold, 'ownership') === ownership,
        'current Gold inventory needs its actual same-Ownership currency owner',
      )
      check(
        !descriptor(gold, 'reviewGold') &&
          !descriptor(gold, 'sourceMember') &&
          !descriptor(gold, 'isActive') &&
          descriptor(AuthorityGold.prototype, 'reviewGold')?.value === goldReview &&
          descriptor(AuthorityGold.prototype, 'sourceMember')?.value === goldMember &&
          descriptor(AuthorityGold.prototype, 'isActive')?.value === goldActive,
        'Gold source dispatch differs',
      )
      return gold
    }
    const reviewGold = (row: (typeof currencies)[number]) => {
      const service = goldBinding()
      check(provider(() => apply(goldReview, service, [row.entity])) === true, 'current Gold source differs')
      provider(() => assertOriginalGoldBirthSourceMember(row.member, row.entity))
      check(
        row.member.active === true &&
          row.member.declaration.id === field(row.entity, 'sourcePath') &&
          field(field(row.entity, 'base'), 'type') === 'Gold' &&
          field(field(row.entity, 'base'), 'prototype') === 9076 &&
          provider(() => apply(goldActive, service, [row.entity.sourcePath, draft])) === true,
        'actual active native Gold required',
      )
      goldBinding()
    }
    const pendingGold = (row: (typeof currencies)[number]) => {
      reviewGold(row)
      const service = goldBinding(),
        drafts = ownField(service, 'candidates'),
        currency = apply(weakGet, drafts, [draft]) as object | undefined
      check(
        currency &&
          ownField(currency, 'sealed') === false &&
          ownField(currency, 'applied') === false &&
          ownField(currency, 'discarded') === false,
        'actual unsealed pending currency draft required',
      )
      const previous = pendingRoles.get(row.entity)
      check(
        !previous || (previous.drafts === drafts && previous.currency === currency),
        'pending Gold draft identity changed',
      )
      if (!previous) pendingRoles.set(row.entity, { drafts: drafts as object, currency })
      const id = field(row.entity, 'sourcePath'),
        birth = readAuthorityRawPlanningMap(raw, ownField(currency, 'births')).find(([key]) => key === id)?.[1],
        retained = readAuthorityRawPlanningMap(raw, ownField(currency, 'retained')).find(([key]) => key === id)?.[1]
      check(
        birth && retained === birth && ownField(birth, 'record') === row.record,
        'actual pending Gold record differs',
      )
      const allocation = ownField(birth, 'allocation'),
        allocations = readAuthorityRawPlanningArray(raw, ownField(currency, 'allocations')),
        declaration = ownField(birth, 'declaration')
      check(
        allocation && ownField(allocation, 'entity') === row.entity && allocations.includes(allocation),
        'actual pending Gold allocation required',
      )
      for (const key of ['id', 'sequence', 'prototypeId', 'mapId', 'terrainIdentity'] as const)
        check(ownField(declaration, key) === row.member.declaration[key], 'pending Gold source declaration differs')
      const at = readAuthorityRawPlanningArray(raw, ownField(declaration, 'location'))
      check(
        at.length === 2 && at[0] === row.member.declaration.location[0] && at[1] === row.member.declaration.location[1],
        'pending Gold birth location differs',
      )
      check(apply(weakGet, drafts, [draft]) === currency, 'pending currency draft changed')
      assertAuthorityRawPlanningData(raw)
    }
    try {
      const ownerId = field(actor, 'sourcePath'),
        ownerRows = readAuthorityRawPlanningMap(raw, ownField(ownership, 'owners')),
        ownerRecord = ownerRows.find(([key]) => key === ownerId)?.[1],
        itemRecords = readAuthorityRawPlanningMap(raw, ownField(ownership, 'items'))
      check(
        typeof ownerId === 'string' && ownerRecord && ownField(ownerRecord, 'entity') === actor,
        'actual selected canonical owner required',
      )
      const component = ownField(ownerRecord, 'component')
      check(component === field(actor, 'critter'), 'selected native inventory component differs')
      let expectedCount = field(component, 'inventoryIndex'),
        expectedEntries = readAuthorityRawPlanningArray(raw, field(component, 'inventory')),
        candidateRecords: readonly (readonly [unknown, unknown])[] = []
      for (const entry of expectedEntries) {
        ownField(entry, 'id')
        ownField(entry, 'slot')
      }
      readAuthorityRawPlanningMap(raw, ownField(ownership, 'destroyed'))
      if (candidate) {
        const snapshot = ownField(candidate, 'snapshot')
        for (const key of ['owners', 'items', 'destroyed']) {
          const rows = readAuthorityRawPlanningArray(raw, ownField(snapshot, key))
          for (const row of rows) {
            const id = ownField(row, 'id')
            check(typeof id === 'string', 'current Ownership row identity required')
            if (key === 'owners') {
              const entries = readAuthorityRawPlanningArray(raw, ownField(row, 'items')),
                count = ownField(row, 'inventoryIndex')
              for (const entry of entries) {
                ownField(entry, 'id')
                ownField(entry, 'slot')
              }
              if (id === ownerId) {
                expectedCount = count
                expectedEntries = entries
              }
            } else
              for (const name of key === 'items'
                ? ['parent', 'groundLocation', 'groundMapId', 'inventoryLocation', 'nativePose']
                : ['mapId', 'location'])
                ownField(row, name)
          }
        }
        candidateRecords = readAuthorityRawPlanningMap(raw, ownField(candidate, 'records'))
        for (const key of ['owners', 'removed', 'forced']) readAuthorityRawPlanningMap(raw, ownField(candidate, key))
      }
      provider(() => apply(validateInventory, ownership, []))
      const owner = provider(() => apply(ownerView, ownership, [ownerId, draft])) as ReturnType<
          InventoryOwnership['inventoryOwnerView']
        >,
        count = ownField(owner, 'inventoryIndex'),
        entries = readAuthorityRawPlanningArray(raw, ownField(owner, 'entries'))
      check(
        ownField(owner, 'entity') === actor &&
          integer(count) &&
          count >= 0 &&
          count <= 1024 &&
          entries.length === count &&
          count === expectedCount &&
          entries.length === expectedEntries.length,
        'actual current counted NPC inventory required',
      )
      let selected: OriginalNpcHealingKit | null = null
      const seen = new Set<string>()
      for (let index = 0; index < count; index++) {
        const entry = entries[index],
          id = ownField(entry, 'id')
        check(
          typeof id === 'string' &&
            !seen.has(id) &&
            ownField(entry, 'slot') === index &&
            id === ownField(expectedEntries[index], 'id') &&
            index === ownField(expectedEntries[index], 'slot'),
          'dense native current inventory order required',
        )
        seen.add(id)
        const view = provider(() => apply(itemView, ownership, [id, draft])) as ReturnType<
          InventoryOwnership['itemView']
        >
        check(view, 'actual current inventory item required')
        const entity = ownField(view, 'entity') as ItemEntity,
          base = field(entity, 'base'),
          runtimeId = field(entity, 'id'),
          canonical = candidateRecords.find(([key]) => key === id)?.[1] ?? itemRecords.find(([key]) => key === id)?.[1]
        check(
          entity instanceof Entity &&
            !types.isProxy(entity) &&
            typeof runtimeId === 'string' &&
            field(entity, 'sourcePath') === id &&
            field(entity, 'manager') === manager &&
            field(entity, 'map') === map &&
            canonical &&
            ownField(canonical, 'entity') === entity,
          'actual current item allocation/record required',
        )
        readAuthorityRawPlanningRecord(raw, canonical)
        readAuthorityRawPlanningPoint(raw, field(base, 'location'))
        readAuthorityRawPlanningFlags(raw, field(base, 'flags'), baseNames)
        readAuthorityRawPlanningArray(raw, ownField(view, 'location'))
        ownField(view, 'invLocation')
        check(
          ownField(view, 'parent') === ownerId &&
            ownField(view, 'map') === map &&
            ownField(view, 'destroyed') === false &&
            ownField(view, 'projectedInventory') === true,
          'current reciprocal inventory item differs',
        )
        const stamp = provider(() => captureManagerSpatialAllocation(manager, entity as unknown as Entity))
        stamps.push([entity as unknown as Entity, stamp])
        const held = apply(mapGet, b.held, [id]) as Held | undefined,
          registered = registryMapGet(registry(manager, raw), runtimeId)
        if (held) {
          check(live(held.entity) === entity && registered === entity, 'current Source held allocation differs')
          const source = provider(() => readOriginalNpcEquipmentItem(b.metadata, entity))
          check(source === held.source && field(base, 'type') === source.type, 'current Source held item differs')
          if (selected === null && source.typeId === 14 && held.generic && (held.generic.genericFlags & 8) !== 0)
            selected = freeze({ id: held.id, sourcePath: id, type: 14, ...held.generic, listSlot: index })
        } else {
          check(
            field(base, 'type') === 'Gold' && field(base, 'prototype') === 9076,
            'current item is outside captured NPC Source inventory',
          )
          const service = goldBinding(),
            member = provider(() => apply(goldMember, service, [entity])) as OriginalGoldBirthSourceMember | null
          provider(() => assertOriginalGoldBirthSourceMember(member, entity))
          check(member, 'actual native Gold member required')
          const row = { entity, member, record: canonical as object }
          currencies.push(row)
          reviewGold(row)
          if (registered === undefined) pendingGold(row)
          else check(registered === entity, 'current native Gold registry differs')
        }
      }
      if (selected === null) {
        const source = originalSocialActor(b.catalog, ownerId)
        check(
          originalSocialReference(source, 'NPC_SUBSTITUTE_INVENTORY') === null,
          'native substitute inventory is unsupported',
        )
        const substitute = field(field(actor, 'npc'), 'substituteInventoryId')
        check(substitute === null || substitute === undefined, 'current native substitute inventory differs')
      }
      provider(() => apply(validateInventory, ownership, []))
      provider(() => current(input, draft))
      check(apply(weakGet, candidates, [draft]) === candidate, 'current Ownership draft changed')
      for (const row of currencies) reviewGold(row)
      for (const [entity, stamp] of stamps) {
        assertManagerSpatialAllocation(manager, stamp, entity)
        const registered = registryMapGet(registry(manager, raw), entity.id)
        if (registered === undefined) {
          const row = currencies.find(row => row.entity === entity)
          check(row, 'current inventory allocation left its registry')
          pendingGold(row)
        } else check(registered === entity, 'current inventory allocation changed')
      }
      check(apply(weakGet, candidates, [draft]) === candidate, 'current Ownership draft changed after Source closes')
      for (const role of pendingRoles.values())
        check(apply(weakGet, role.drafts, [draft]) === role.currency, 'pending Gold draft changed after Source closes')
      assertAuthorityRawPlanningData(raw)
      assertAuthorityRawPlanningData(b.shape)
      return selected
    } finally {
      try {
        for (const [, stamp] of stamps) disposeManagerSpatialAllocation(manager, stamp)
      } finally {
        disposeAuthorityRawPlanningData(raw)
      }
    }
  })
}
/** Genuine reader/world identity only; no selection, use or write grant. */
export function assertOriginalNpcHealingInputBindings(
  input: OriginalNpcHealingInputs,
  scripts: ScriptEngine,
  ownership: InventoryOwnership,
): void {
  read(input, undefined, actual => {
    check(
      actual.scripts === scripts && actual.ownership === ownership,
      'healing reader engine/Ownership binding differs',
    )
    current(input)
  })
}
/** Source-kit identity and immutable inputs, independent of its present parent
 * or first-match position. A Destroy2 hook may have moved this genuine kit.
 * Retirement/replacement still refuses; raw uses are the SOURCE baseline,
 * never a canonical mutable-use result. */
export function readOriginalNpcHealingKnownKit(
  input: OriginalNpcHealingInputs,
  sourcePath: string,
): OriginalNpcHealingKnownKit | null {
  check(typeof sourcePath === 'string', 'actual source kit path required')
  return read(input, undefined, ({ b, manager }) => {
    const held = apply(mapGet, b.held, [sourcePath]) as Held | undefined
    if (!held?.generic) {
      current(input)
      return null
    }
    const entity = live(held.entity),
      stamp = captureManagerSpatialAllocation(manager, entity as unknown as Entity)
    try {
      check(
        observe(b.shape, () => readOriginalNpcEquipmentItem(b.metadata, entity)) === held.source,
        'actual captured source kit differs',
      )
      const result = freeze({ id: held.id, sourcePath, type: 14 as const, ...held.generic })
      current(input)
      assertManagerSpatialAllocation(manager, stamp, entity as unknown as Entity)
      assertAuthorityRawPlanningData(b.shape)
      return result
    } finally {
      disposeManagerSpatialAllocation(manager, stamp)
    }
  })
}
/** Identity review for the existing ItemLifecycle delegate. It deliberately
 * does not require the kit to remain carried, selected or undepleted. */
export function reviewOriginalNpcHealingKnownKit(input: OriginalNpcHealingInputs, item: ItemEntity): boolean {
  return reviewKnownIdentity(input, ({ b, manager }) => {
    if (!item || typeof item !== 'object' || types.isProxy(item)) {
      current(input)
      return false
    }
    let found: Held | undefined
    const iterator = apply(mapValues, b.held, [])
    for (;;) {
      const next = apply(mapNext, iterator, []) as IteratorResult<Held, undefined>
      if (next.done) break
      const held = next.value
      if (held.generic && apply(deref, held.entity, []) === item) {
        found = held
        break
      }
    }
    if (!found) {
      current(input)
      return false
    }
    const stamp = captureManagerSpatialAllocation(manager, item as unknown as Entity)
    try {
      check(
        observe(b.shape, () => readOriginalNpcEquipmentItem(b.metadata, item)) === found.source,
        'actual captured source kit differs',
      )
      current(input)
      assertManagerSpatialAllocation(manager, stamp, item as unknown as Entity)
      assertAuthorityRawPlanningData(b.shape)
      return true
    } finally {
      disposeManagerSpatialAllocation(manager, stamp)
    }
  })
}
export function disposeOriginalNpcHealingInputs(input: OriginalNpcHealingInputs): void {
  const b = input && typeof input === 'object' ? (apply(weakGet, bindings, [input]) as Binding | undefined) : undefined
  if (b) {
    apply(weakDelete, bindings, [input])
    disposeAuthorityRawPlanningData(b.shape)
  }
}
