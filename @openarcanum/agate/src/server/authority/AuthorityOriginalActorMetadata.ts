// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Location from '../../shared/Location'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import { prepareExactWrites } from './InventoryOwnership'
import type { AuthorityEntity, AuthorityMap, OwnWrite } from './AuthorityTypes'
import {
  assertOriginalSocialCatalog,
  originalSocialActor,
  originalSocialIntEntries,
  type OriginalSocialCatalog,
  type OriginalSocialActor,
} from '../dialogue/OriginalSocialCatalog'

type Point = readonly [number, number]
export type OriginalStandpointKind = 'day' | 'night'
interface Row {
  readonly id: string
  day: Point
  night: Point
}
export interface OriginalActorMetadataSnapshot {
  readonly version: 1
  readonly contentIdentity: string
  readonly standpoints: readonly Row[]
}
export interface PreparedOriginalActorMetadata extends PreparedScriptParticipant {
  readonly candidate: OriginalActorMetadataSnapshot
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
export interface AuthorityOriginalActorMetadataOptions {
  readonly scripts: AuthorityScripts
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly catalog: OriginalSocialCatalog
  /** Explicit initial source NPC roster, not a generated-object admission. */
  readonly npcIds: readonly string[]
}
interface Binding {
  /** Canonical full source/script identity; snapshot rows use this key. */
  readonly id: string
  readonly allocationId: string
  readonly entity: Entity
  readonly lease: EntityAllocationLease
  readonly sourcePath: string
  readonly base: Entity['base']
  readonly physicalLocation: Location
  readonly prototype: number
  readonly canonicalPrototype: unknown
  readonly baseAlias: object
  readonly npcAlias: object
  readonly npc: NonNullable<Entity['npc']>
  readonly day: Location
  readonly night: Location
  readonly fields: readonly FieldBinding[]
}
interface Pending {
  readonly before: readonly Row[]
  readonly revision: number
  rows: Row[]
  readonly queried: Map<Entity, QueriedBinding>
  prepared?: PreparedOriginalActorMetadata
}
interface FieldBinding {
  readonly owner: object
  readonly key: PropertyKey
  readonly descriptor: PropertyDescriptor | undefined
}
interface QueriedBinding {
  readonly entity: Entity
  readonly id: string
  readonly allocationId: string
  readonly sourcePath: string
  readonly lease: EntityAllocationLease
  readonly base: Entity['base']
  readonly location: Location
  readonly type: string
  readonly prototype: number
  readonly canonicalPrototype: object
  readonly fields: readonly FieldBinding[]
}
const captureAllocation = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft
const metadataOwnedRegistry = readOwnedRegistryGenerationMetadata,
  metadataOwnedProperty = readOwnedRegistryProperty,
  metadataOwnedGet = registryMapGet,
  metadataOwnedValues = registryMapValues,
  metadataIsProxy = types.isProxy
const mapGet = Map.prototype.get,
  mapHas = Map.prototype.has,
  mapValues = Map.prototype.values
function metadataRegistryGet<K, V>(registry: ReadonlyMap<K, V>, key: K): V | undefined {
  return metadataOwnedRegistry(registry) ? metadataOwnedGet(registry, key) : mapGet.call(registry, key)
}
function metadataRegistryHas<K, V>(registry: ReadonlyMap<K, V>, key: K): boolean {
  return metadataOwnedRegistry(registry) ? registry.has(key) : mapHas.call(registry, key)
}
function metadataRegistryValues<K, V>(registry: ReadonlyMap<K, V>): MapIterator<V> {
  return metadataOwnedRegistry(registry) ? metadataOwnedValues(registry) : mapValues.call(registry)
}
const i32 = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
const u32 = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 0xffffffff
function unsupported(detail: string): never {
  throw Object.assign(new Error(`Original actor metadata: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function data(object: object, key: PropertyKey): unknown {
  const owned = key === 'entities' && !metadataIsProxy(object) ? metadataOwnedProperty(object, key) : null
  if (owned) return owned
  const descriptor = Object.getOwnPropertyDescriptor(object, key)
  if (!descriptor || !Object.hasOwn(descriptor, 'value')) unsupported(`own data ${String(key)} required`)
  return descriptor.value
}
/** GameMap allocates by filename basename (possibly renamed on collision),
 * while script/source identities retain the full converted path. Resolve only
 * an unambiguous actual registered allocation; never derive its runtime ID. */
function currentEntity(manager: Manager, id: string): Entity {
  if (typeof id !== 'string' || !id) unsupported('native object identity required')
  const registry = data(manager, 'entities')
  if (!metadataOwnedRegistry(registry) && !(registry instanceof Map)) unsupported('native entity registry required')
  let found: Entity | undefined
  for (const actor of metadataRegistryValues(registry as ReadonlyMap<string, Entity>) as MapIterator<Entity>) {
    if (!(actor instanceof Entity)) unsupported('registered native allocation required')
    const allocation = Object.getOwnPropertyDescriptor(actor, 'id'),
      source = Object.getOwnPropertyDescriptor(actor, 'sourcePath')
    if (!allocation || !Object.hasOwn(allocation, 'value') || (source && !Object.hasOwn(source, 'value')))
      unsupported('native allocation identity DATA required')
    if (allocation.value !== id && source?.value !== id) continue
    if (
      found ||
      typeof allocation.value !== 'string' ||
      metadataRegistryGet(registry as ReadonlyMap<string, Entity>, allocation.value) !== actor
    )
      unsupported('ambiguous or unregistered native object identity')
    found = actor
  }
  if (!found) unsupported('current registered native object required')
  return found
}
function fieldBinding(object: object, key: PropertyKey, expected: unknown): FieldBinding {
  let owner = object,
    descriptor = Object.getOwnPropertyDescriptor(owner, key)
  if (!descriptor) {
    const inherited = data(object, '_prototype')
    if (!inherited || typeof inherited !== 'object') unsupported('native component data source required')
    owner = inherited
    descriptor = Object.getOwnPropertyDescriptor(owner, key)
  }
  if (!descriptor || !Object.hasOwn(descriptor, 'value') || !Object.is(descriptor.value, expected))
    unsupported('native queried scalar data required')
  return { owner, key, descriptor }
}
function currentField(field: FieldBinding): boolean {
  const descriptor = Object.getOwnPropertyDescriptor(field.owner, field.key),
    expected = field.descriptor
  if (!expected) return descriptor === undefined
  return (
    !!descriptor &&
    Object.hasOwn(descriptor, 'value') &&
    Object.is(descriptor.value, expected.value) &&
    descriptor.configurable === expected.configurable &&
    descriptor.enumerable === expected.enumerable &&
    descriptor.writable === expected.writable
  )
}
function scalarBindings(object: object, key: PropertyKey, expected: unknown): FieldBinding[] {
  const field = fieldBinding(object, key, expected)
  return field.owner === object
    ? [field]
    : [
        field,
        { owner: object, key, descriptor: undefined },
        fieldBinding(object, '_prototype', data(object, '_prototype')),
      ]
}
function shape(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    return false
  const actual = Reflect.ownKeys(value)
  return (
    actual.length === keys.length &&
    keys.every(key => actual.includes(key) && Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'))
  )
}
function point(value: unknown): value is Point {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    Reflect.ownKeys(value).length === 3 &&
    [0, 1].every(
      index => Object.hasOwn(Object.getOwnPropertyDescriptor(value, String(index)) ?? {}, 'value') && u32(value[index]),
    )
  )
}
function sourcePoint(actor: OriginalSocialActor, field: string): Point {
  const value = actor.fields[field]
  if (
    !value ||
    typeof value !== 'object' ||
    !('kind' in value) ||
    value.kind !== 'int64' ||
    !u32(value.low) ||
    !u32(value.high)
  )
    unsupported(`explicit ${field} words required`)
  // OriginalEntityProjection represents packed LOCATION as [high, low].
  return Object.freeze([value.high, value.low])
}
function rowsCopy(rows: readonly Row[]): Row[] {
  return rows.map(row => ({
    id: row.id,
    day: [...row.day] as [number, number],
    night: [...row.night] as [number, number],
  }))
}
function frozenRows(rows: readonly Row[]): readonly Row[] {
  return Object.freeze(
    rows.map(row =>
      Object.freeze({
        id: row.id,
        day: Object.freeze([...row.day]) as Point,
        night: Object.freeze([...row.night]) as Point,
      }),
    ),
  )
}

/** 004451B0/33 and 00447220/45,46. The source catalogue supplies immutable
 * reputation membership; the sole canonical standpoint owner changes the real
 * NPC Location values transactionally. Source seed objects are never replaced.
 * No reputation mutation, generated NPC, nil-handle or travel capability is
 * inferred from this adapter. */
export default class AuthorityOriginalActorMetadata {
  readonly contentIdentity: string
  readonly #identity: string
  readonly #options: Readonly<AuthorityOriginalActorMetadataOptions>
  readonly #manager: Manager
  readonly #engine: ScriptEngine
  readonly #player: Entity
  readonly #playerLease: EntityAllocationLease
  readonly #playerBase: Entity['base']
  readonly #playerLocation: Location
  readonly #pcPrototype: unknown
  readonly #pcBaseAlias: object
  readonly #pcFields: readonly FieldBinding[]
  readonly #prototypeRegistry: Manager['prototypes']
  readonly #bindings: readonly Binding[]
  readonly #reputations: readonly number[]
  readonly #pending = new WeakMap<ScriptTransactionDraft, Pending>()
  #state: readonly Row[]
  #reservation: Pending | object | null = null
  #revision = 0
  #disposed = false
  #reviewing = false
  constructor(options: AuthorityOriginalActorMetadataOptions) {
    if (
      !options ||
      !(options.scripts instanceof AuthorityScripts) ||
      !(options.player instanceof Entity) ||
      !(options.map.entityManager instanceof Manager) ||
      options.player.manager !== options.map.entityManager ||
      options.player.id !== '0' ||
      options.player.sourcePath !== '16086.json' ||
      options.player.base.type !== 'Pc' ||
      options.player.base.prototype !== 16086 ||
      options.player.map !== options.map
    )
      unsupported('genuine canonical source PC and Manager required')
    assertOriginalSocialCatalog(options.catalog)
    const engine = data(options.scripts, 'engine')
    if (
      !(engine instanceof ScriptEngine) ||
      readAuthorityScriptsBindingMap(options.scripts, options.player) !== options.map
    )
      unsupported('genuine script world required')
    if (!Array.isArray(options.npcIds) || new Set(options.npcIds).size !== options.npcIds.length)
      unsupported('unique explicit initial NPC roster required')
    this.#engine = engine
    this.#manager = options.map.entityManager
    this.#player = options.player
    this.#options = Object.freeze({ ...options, npcIds: Object.freeze([...options.npcIds]) })
    this.#playerLease = captureAllocation.call(this.#manager, this.#player)
    this.#playerBase = this.#player.base
    this.#playerLocation = this.#player.base.location
    this.#prototypeRegistry = this.#manager.prototypes
    this.#pcPrototype = mapGet.call(this.#prototypeRegistry, '16086')
    const pcAlias = data(this.#player.base, '_prototype')
    if (
      !this.#pcPrototype ||
      typeof this.#pcPrototype !== 'object' ||
      !pcAlias ||
      typeof pcAlias !== 'object' ||
      data(this.#pcPrototype, 'base') !== pcAlias
    )
      unsupported('canonical PC Base component source required')
    this.#pcBaseAlias = pcAlias
    this.#pcFields = [
      ...['id', 'sourcePath', 'manager', 'map', 'base'].map(key =>
        fieldBinding(this.#player, key, data(this.#player, key)),
      ),
      ...scalarBindings(this.#playerBase, 'type', 'Pc'),
      ...scalarBindings(this.#playerBase, 'prototype', 16086),
      fieldBinding(this.#playerBase, 'location', this.#playerLocation),
      fieldBinding(this.#playerBase, '_prototype', pcAlias),
      fieldBinding(this.#pcPrototype, 'base', pcAlias),
    ]
    const pc = originalSocialActor(options.catalog, '16086.json')
    if (pc.type !== 'Pc' || pc.role !== 'controlled-prototype' || pc.prototype !== 16086 || pc.mapId !== options.map.id)
      unsupported('source PC catalogue binding required')
    const reputations = originalSocialIntEntries(pc, 'PC_REPUTATION_IDX')
    if (reputations.some((row, index) => row.slot !== index)) unsupported('sparse reputation indexing is not admitted')
    this.#reputations = Object.freeze(reputations.map(row => row.value))
    const bindings: Binding[] = [],
      initial: Row[] = []
    for (const id of options.npcIds) {
      if (typeof id !== 'string' || !id) unsupported('source NPC id required')
      const entity = currentEntity(this.#manager, id),
        source = originalSocialActor(options.catalog, id)
      if (
        !(entity instanceof Entity) ||
        entity.manager !== this.#manager ||
        entity.map !== options.map ||
        entity.sourcePath !== id ||
        entity.base.type !== 'Npc' ||
        source.type !== 'Npc' ||
        source.role !== 'source' ||
        source.mapId !== options.map.id ||
        entity.base.prototype !== source.prototype ||
        !entity.npc ||
        !(entity.base.location instanceof Location)
      )
        unsupported('declared current source NPC allocation required')
      const day = entity.npc.standpointDay,
        night = entity.npc.standpointNight
      const sourceDay = sourcePoint(source, 'NPC_STANDPOINT_DAY'),
        sourceNight = sourcePoint(source, 'NPC_STANDPOINT_NIGHT')
      if (
        !(day instanceof Location) ||
        !(night instanceof Location) ||
        day === night ||
        day.x !== sourceDay[0] ||
        day.y !== sourceDay[1] ||
        night.x !== sourceNight[0] ||
        night.y !== sourceNight[1]
      )
        unsupported('physical source standpoint cells disagree')
      for (const cell of [day, night])
        for (const key of ['x', 'y']) if (!u32(data(cell, key))) unsupported('physical standpoint word required')
      const canonicalPrototype = mapGet.call(this.#prototypeRegistry, String(source.prototype))
      const baseAlias = data(entity.base, '_prototype'),
        npcAlias = data(entity.npc, '_prototype')
      if (
        !canonicalPrototype ||
        !baseAlias ||
        typeof baseAlias !== 'object' ||
        !npcAlias ||
        typeof npcAlias !== 'object' ||
        data(canonicalPrototype, 'base') !== baseAlias ||
        data(canonicalPrototype, 'npc') !== npcAlias
      )
        unsupported('canonical NPC component sources required')
      bindings.push({
        id,
        allocationId: entity.id,
        entity,
        lease: captureAllocation.call(this.#manager, entity),
        sourcePath: id,
        base: entity.base,
        physicalLocation: entity.base.location,
        prototype: source.prototype,
        canonicalPrototype,
        baseAlias,
        npcAlias,
        npc: entity.npc,
        day,
        night,
        fields: [
          ...['id', 'sourcePath', 'manager', 'map', 'base', 'npc'].map(key =>
            fieldBinding(entity, key, data(entity, key)),
          ),
          ...scalarBindings(entity.base, 'type', 'Npc'),
          ...scalarBindings(entity.base, 'prototype', source.prototype),
          fieldBinding(entity.base, 'location', entity.base.location),
          fieldBinding(entity.base, '_prototype', baseAlias),
          fieldBinding(entity.npc, '_prototype', npcAlias),
          fieldBinding(entity.npc, 'standpointDay', day),
          fieldBinding(entity.npc, 'standpointNight', night),
          fieldBinding(canonicalPrototype, 'base', baseAlias),
          fieldBinding(canonicalPrototype, 'npc', npcAlias),
        ],
      })
      initial.push({ id, day: sourceDay, night: sourceNight })
    }
    this.#bindings = Object.freeze(bindings)
    this.#state = frozenRows(initial)
    this.#identity = this.contentIdentity = createHash('sha256')
      .update(
        JSON.stringify({
          profile: 'original-fixed-source-actor-metadata-v1',
          catalog: options.catalog,
          npcIds: options.npcIds,
          reputations: this.#reputations,
        }),
      )
      .digest('hex')
    this.#live(this.#state)
  }
  #live(expected: readonly Row[], queried: Iterable<QueriedBinding> = []): void {
    if (this.#reviewing || this.#disposed) unsupported('metadata owner is disposed or reentered')
    this.#reviewing = true
    try {
      const { scripts, map, catalog } = this.#options,
        state = this.#state,
        revision = this.#revision
      assertOriginalSocialCatalog(catalog)
      if (
        this.#pcFields.some(field => !currentField(field)) ||
        this.#bindings.some(b => b.fields.some(field => !currentField(field)))
      )
        unsupported('source metadata DATA identity was superseded')
      if (
        data(this, 'contentIdentity') !== this.#identity ||
        readAuthorityScriptsBindingMap(scripts, this.#player as unknown as AuthorityEntity) !== map ||
        data(scripts, 'engine') !== this.#engine ||
        map.entityManager !== this.#manager ||
        this.#manager.prototypes !== this.#prototypeRegistry ||
        mapGet.call(this.#prototypeRegistry, '16086') !== this.#pcPrototype ||
        !this.#playerLease.isCurrent() ||
        this.#player.map !== map ||
        this.#player.base !== this.#playerBase ||
        this.#player.base.location !== this.#playerLocation ||
        this.#player.base.type !== 'Pc' ||
        this.#player.base.prototype !== 16086 ||
        this.#player.sourcePath !== '16086.json' ||
        data(this.#playerBase, '_prototype') !== this.#pcBaseAlias ||
        data(this.#pcPrototype as object, 'base') !== this.#pcBaseAlias ||
        expected.length !== this.#bindings.length
      )
        unsupported('source player/world binding was superseded')
      for (let index = 0; index < this.#bindings.length; index++) {
        const b = this.#bindings[index]!,
          row = expected[index]!
        if (
          row.id !== b.id ||
          !b.lease.isCurrent() ||
          b.entity.manager !== this.#manager ||
          b.entity.map !== map ||
          b.entity.id !== b.allocationId ||
          b.entity.sourcePath !== b.sourcePath ||
          b.entity.base !== b.base ||
          b.base.type !== 'Npc' ||
          b.base.prototype !== b.prototype ||
          b.base.location !== b.physicalLocation ||
          data(b.base, '_prototype') !== b.baseAlias ||
          data(b.npc, '_prototype') !== b.npcAlias ||
          data(b.canonicalPrototype as object, 'base') !== b.baseAlias ||
          data(b.canonicalPrototype as object, 'npc') !== b.npcAlias ||
          mapGet.call(this.#prototypeRegistry, String(b.prototype)) !== b.canonicalPrototype ||
          b.entity.npc !== b.npc ||
          b.npc.standpointDay !== b.day ||
          b.npc.standpointNight !== b.night ||
          data(b.day, 'x') !== row.day[0] ||
          data(b.day, 'y') !== row.day[1] ||
          data(b.night, 'x') !== row.night[0] ||
          data(b.night, 'y') !== row.night[1]
        )
          unsupported('source NPC standpoint allocation or value was superseded')
      }
      const operands = [...queried]
      for (const q of operands)
        if (
          !q.lease.isCurrent() ||
          q.entity.manager !== this.#manager ||
          q.entity.id !== q.allocationId ||
          q.entity.map !== map ||
          q.entity.sourcePath !== q.sourcePath ||
          q.entity.base !== q.base ||
          q.base.location !== q.location ||
          q.base.type !== q.type ||
          q.base.prototype !== q.prototype ||
          mapGet.call(this.#prototypeRegistry, String(q.prototype)) !== q.canonicalPrototype ||
          q.fields.some(field => !currentField(field))
        )
          unsupported('queried native object allocation was superseded')
      // Lease/script reviews can call current registry accessors. Finish with
      // the captured genuine cells' own DATA words, intrinsic membership and
      // private generation. Genuine component proxies have no descriptor trap;
      // no new lineage/source provider is invoked after this cell readback.
      const registry = data(this.#manager, 'entities')
      if (
        (!metadataOwnedRegistry(registry) && !(registry instanceof Map)) ||
        this.#state !== state ||
        this.#revision !== revision ||
        this.#disposed ||
        this.#manager.prototypes !== this.#prototypeRegistry ||
        mapGet.call(this.#prototypeRegistry, '16086') !== this.#pcPrototype ||
        this.#pcFields.some(field => !currentField(field)) ||
        map.entityManager !== this.#manager ||
        !metadataRegistryHas(registry as ReadonlyMap<string, Entity>, '0') ||
        metadataRegistryGet(registry as ReadonlyMap<string, Entity>, '0') !== this.#player ||
        operands.some(
          q =>
            metadataRegistryGet(registry as ReadonlyMap<string, Entity>, q.allocationId) !== q.entity ||
            data(q.entity, 'base') !== q.base ||
            data(q.entity, 'map') !== map ||
            data(q.entity, 'sourcePath') !== q.sourcePath ||
            data(q.base, 'location') !== q.location ||
            q.fields.some(field => !currentField(field)),
        ) ||
        this.#bindings.some(
          (b, index) =>
            metadataRegistryGet(registry as ReadonlyMap<string, Entity>, b.allocationId) !== b.entity ||
            data(b.entity, 'base') !== b.base ||
            mapGet.call(this.#prototypeRegistry, String(b.prototype)) !== b.canonicalPrototype ||
            b.fields.some(field => !currentField(field)) ||
            data(b.entity, 'npc') !== b.npc ||
            data(b.npc, 'standpointDay') !== b.day ||
            data(b.npc, 'standpointNight') !== b.night ||
            data(b.day, 'x') !== expected[index]!.day[0] ||
            data(b.day, 'y') !== expected[index]!.day[1] ||
            data(b.night, 'x') !== expected[index]!.night[0] ||
            data(b.night, 'y') !== expected[index]!.night[1],
        )
      )
        unsupported('source metadata generation was superseded')
    } finally {
      this.#reviewing = false
    }
  }
  #candidate(draft: ScriptTransactionDraft): Pending {
    assertDraft.call(this.#engine, draft)
    const previous = this.#pending.get(draft)
    if (previous) {
      if (previous.prepared || this.#reservation !== previous) unsupported('sealed or superseded metadata draft')
      this.#live(previous.before, previous.queried.values())
      return previous
    }
    if (this.#reservation) unsupported('metadata owner has an unresolved transaction')
    this.#live(this.#state)
    const pending: Pending = {
      before: this.#state,
      revision: this.#revision,
      rows: rowsCopy(this.#state),
      queried: new Map(),
    }
    this.#pending.set(draft, pending)
    this.#reservation = pending
    draft.enlist({
      preflightApply: () => {
        if (!pending.prepared) unsupported('unfinalized metadata draft')
        pending.prepared.preflightApply()
      },
      apply: () => {
        if (!pending.prepared) unsupported('unfinalized metadata draft')
        pending.prepared.apply()
      },
      preflightRollback: () => pending.prepared?.preflightRollback(),
      rollback: () => pending.prepared?.rollback(),
      publish: () => {
        if (!pending.prepared) unsupported('unfinalized metadata publication')
        pending.prepared.publish()
      },
      discard: () => {
        if (pending.prepared) pending.prepared.discard()
        else if (this.#reservation === pending) this.#reservation = null
      },
    })
    return pending
  }
  #query(id: string, pending: Pending): Entity {
    const entity = currentEntity(this.#manager, id)
    if (
      !(entity instanceof Entity) ||
      entity.manager !== this.#manager ||
      entity.map !== this.#options.map ||
      metadataRegistryGet(this.#manager.entities, entity.id) !== entity ||
      !(entity.base.location instanceof Location)
    )
      unsupported('current registered native object required')
    if (!pending.queried.has(entity)) {
      const base = entity.base,
        type = base.type,
        prototype = base.prototype,
        canonicalPrototype = mapGet.call(this.#prototypeRegistry, String(prototype)),
        baseAlias = data(base, '_prototype')
      if (
        !canonicalPrototype ||
        typeof canonicalPrototype !== 'object' ||
        data(canonicalPrototype, 'base') !== baseAlias
      )
        unsupported('queried canonical component source required')
      const fields = [
        ...scalarBindings(base, 'type', type),
        ...scalarBindings(base, 'prototype', prototype),
        ...['id', 'sourcePath', 'manager', 'map', 'base'].map(key => fieldBinding(entity, key, data(entity, key))),
        fieldBinding(base, 'location', base.location),
        fieldBinding(base, '_prototype', baseAlias),
        fieldBinding(canonicalPrototype, 'base', baseAlias),
      ]
      pending.queried.set(entity, {
        entity,
        id,
        allocationId: entity.id,
        sourcePath: entity.sourcePath,
        lease: captureAllocation.call(this.#manager, entity),
        base,
        location: base.location,
        type,
        prototype,
        canonicalPrototype,
        fields,
      })
    }
    this.#live(pending.before, pending.queried.values())
    return entity
  }
  hasReputation(id: string, reputationId: number, draft: ScriptTransactionDraft): boolean {
    return draft.guard(() => {
      const pending = this.#candidate(draft)
      if (!i32(reputationId)) unsupported('signed reputation id required')
      const entity = this.#query(id, pending)
      if (entity.base.type !== 'Pc') return false
      if (entity !== this.#player || pending.before !== this.#state) unsupported('unadmitted PC reputation profile')
      return this.#reputations.includes(reputationId)
    })
  }
  setStandpoint(
    id: string,
    kind: OriginalStandpointKind,
    first: number,
    second: number,
    draft: ScriptTransactionDraft,
  ): void {
    draft.guard(() => {
      const pending = this.#candidate(draft)
      if (!i32(first) || !i32(second) || (kind !== 'day' && kind !== 'night'))
        unsupported('signed native standpoint operands required')
      const entity = this.#query(id, pending)
      if (entity.base.type !== 'Npc') return
      const binding = this.#bindings.find(binding => binding.entity === entity)
      const row = pending.rows.find(row => row.id === binding?.id)
      if (!row) unsupported('NPC is outside the explicit source standpoint roster')
      // 00447220 sign-extends operand1 and ORs operand2 into its high word.
      row[kind] = [(second | (first >> 31)) >>> 0, first >>> 0]
    })
  }
  standpoint(id: string, kind: OriginalStandpointKind, draft?: ScriptTransactionDraft): Point {
    const read = () => {
      if (kind !== 'day' && kind !== 'night') unsupported('standpoint kind required')
      const rows = draft
        ? this.#candidate(draft).rows
        : this.#reservation
          ? unsupported('metadata read is reserved')
          : (this.#live(this.#state), this.#state)
      const row = rows.find(row => row.id === id)
      if (!row) unsupported('unadmitted standpoint actor')
      return Object.freeze([...row[kind]]) as Point
    }
    return draft ? draft.guard(read) : read()
  }
  finalizeDraft(draft: ScriptTransactionDraft): void {
    const pending = this.#pending.get(draft)
    if (!pending) return
    if (
      pending.prepared ||
      this.#reservation !== pending ||
      pending.before !== this.#state ||
      pending.revision !== this.#revision
    )
      unsupported('metadata finalization was superseded')
    pending.prepared = this.#prepare(frozenRows(pending.rows), pending, pending.queried.values())
  }
  #image(rows: readonly Row[]): OriginalActorMetadataSnapshot {
    return { version: 1, contentIdentity: this.#identity, standpoints: rowsCopy(rows) }
  }
  snapshot(): OriginalActorMetadataSnapshot {
    if (this.#reservation) unsupported('metadata snapshot is reserved')
    this.#live(this.#state)
    return this.#image(this.#state)
  }
  prepareRestore(value: unknown): PreparedOriginalActorMetadata {
    if (this.#reservation) unsupported('metadata restore is reserved')
    this.#live(this.#state)
    if (
      !shape(value, ['version', 'contentIdentity', 'standpoints']) ||
      value.version !== 1 ||
      value.contentIdentity !== this.#identity ||
      !Array.isArray(value.standpoints) ||
      value.standpoints.length !== this.#bindings.length ||
      Reflect.ownKeys(value.standpoints).length !== value.standpoints.length + 1
    )
      unsupported('checkpoint shape or content binding')
    const rows: Row[] = []
    for (let index = 0; index < value.standpoints.length; index++) {
      const entry = Object.getOwnPropertyDescriptor(value.standpoints, String(index))
      if (
        !entry ||
        !Object.hasOwn(entry, 'value') ||
        !shape(entry.value, ['id', 'day', 'night']) ||
        entry.value.id !== this.#bindings[index]!.id ||
        !point(entry.value.day) ||
        !point(entry.value.night)
      )
        unsupported('checkpoint ordered standpoint row')
      rows.push({
        id: entry.value.id as string,
        day: [...entry.value.day] as [number, number],
        night: [...entry.value.night] as [number, number],
      })
    }
    const token = {}
    this.#reservation = token
    try {
      return this.#prepare(frozenRows(rows), token)
    } catch (error) {
      if (this.#reservation === token) this.#reservation = null
      throw error
    }
  }
  #prepare(
    after: readonly Row[],
    token: object,
    queried: Iterable<QueriedBinding> = [],
  ): PreparedOriginalActorMetadata {
    const before = this.#state,
      epoch = this.#revision
    const operands = Object.freeze([...queried])
    let phase: 'prepared' | 'applied' | 'undone' | 'released' = 'prepared'
    const check = (installed: boolean) => {
      if (
        this.#reservation !== token ||
        this.#disposed ||
        this.#state !== (installed ? after : before) ||
        this.#revision !== (phase === 'undone' ? epoch + 2 : installed ? epoch + 1 : epoch)
      )
        unsupported('standpoint receipt generation was superseded')
      this.#live(installed ? after : before, operands)
    }
    const values: OwnWrite[] = []
    for (let index = 0; index < this.#bindings.length; index++) {
      const binding = this.#bindings[index]!,
        row = after[index]!
      values.push(
        [binding.day, 'x', row.day[0]],
        [binding.day, 'y', row.day[1]],
        [binding.night, 'x', row.night[0]],
        [binding.night, 'y', row.night[1]],
      )
    }
    const writes = prepareExactWrites(
      values,
      () => check(false),
      () => check(true),
    )
    return {
      candidate: this.#image(after),
      preflightApply: () => {
        if (phase !== 'prepared') unsupported('standpoint apply phase')
        writes.preflight(false)
      },
      apply: () => {
        if (phase !== 'prepared') unsupported('standpoint apply replay')
        writes.apply()
        this.#state = after
        this.#revision++
        phase = 'applied'
      },
      preflightRollback: () => {
        if (phase === 'applied') writes.preflight(true)
        else if (phase !== 'prepared') unsupported('standpoint undo phase')
      },
      rollback: () => {
        if (phase === 'prepared' || phase === 'undone') return
        if (phase !== 'applied') unsupported('standpoint undo replay')
        writes.rollback()
        this.#state = before
        this.#revision++
        phase = 'undone'
      },
      publish: () => {
        if (phase !== 'applied') unsupported('standpoint publication phase')
        writes.preflight(true)
        this.#reservation = null
        phase = 'released'
      },
      discard: () => {
        if (phase === 'released') return
        if (phase === 'applied') unsupported('applied standpoint cannot be discarded')
        // Unused/undone release writes no physical state. A superseded queried
        // no-op operand must not strand the owner after apply preflight fails.
        // Subsequent reads still perform the full fresh source/cell review.
        if (
          !this.#disposed &&
          (this.#reservation !== token ||
            this.#state !== before ||
            this.#revision !== (phase === 'undone' ? epoch + 2 : epoch))
        )
          unsupported('standpoint discard generation was superseded')
        this.#reservation = null
        phase = 'released'
      },
    }
  }
  dispose(): void {
    this.#disposed = true
    this.#reservation = null
  }
}
