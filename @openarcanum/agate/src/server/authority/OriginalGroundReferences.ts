// SPDX-License-Identifier: GPL-3.0-or-later
import {
  captureOriginalGroundSourcesPlanningLifetime,
  assertOriginalGroundSourcesPlanningLifetime,
  disposeOriginalGroundSourcesPlanningLifetime,
  type OriginalGroundSourcesPlanningLifetime,
} from './OriginalGroundSources'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  ORIGINAL_OBJECT_SCHEMAS,
  type OriginalFieldValue,
  type OriginalObjectId,
  type OriginalObjectRecord,
} from '@openarcanum/original-formats/maps/OriginalObject'
import { restoreOriginalObjectReferences } from '@openarcanum/original-formats/maps/OriginalObjectReferences'
import { OriginalPermanentIdCache } from '@openarcanum/original-formats/maps/OriginalPermanentIdCache'
import { resolveOriginalNativeEntityFields } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { VerifiedOriginalGroundObject } from '@openarcanum/original-formats/maps/OriginalGroundCensus'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import type { AuthorityEntity } from './AuthorityTypes'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesWorld,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import { matchesOriginalSourceEntity } from './OriginalSourceEntity'

export interface OriginalGroundReferenceTarget {
  readonly key: string
  readonly mapId: string
  readonly guid: string | null
  readonly allocationIndex: number | null
  readonly epoch: number | null
  readonly active: boolean
  readonly type: string
  readonly prototypeId: number
  readonly sourceEntry: string
  readonly sourceSha256: string
  /** null means a real source allocation outside the hydrated ECS selection. */
  readonly sourcePath: string | null
}
export interface OriginalGroundOutsideReference {
  readonly outsideAdmittedScope: true
  readonly guid: string
}
export interface OriginalGroundReferenceEntry {
  readonly slot: number | null
  readonly rawId: OriginalObjectId
  readonly target: OriginalGroundReferenceTarget | OriginalGroundOutsideReference | null
}
export interface OriginalGroundReferenceField {
  readonly id: number
  readonly name: string
  readonly own: boolean
  readonly state: 'absent' | 'null-pointer' | 'scalar' | 'array'
  readonly entries: readonly OriginalGroundReferenceEntry[]
}
export interface OriginalGroundReferences {
  readonly profile: 'source-reference-bindings-v1'
  readonly version: 1
  readonly identity: string
  readonly summary: Readonly<{
    maps: number
    sourceAllocations: number
    activeAllocations: number
    retiredAllocations: number
    selectedBindings: number
    staticTargets: number
    sourceOnlyTargets: number
    referenceEdges: number
    outsideAdmittedScope: number
    unresolved: 0
    unsupported: 0
  }>
  readonly targets: readonly OriginalGroundReferenceTarget[]
  readonly maps: readonly {
    readonly mapId: string
    readonly sourceVersion: 1 | 2 | 3
    readonly completeMobileUniverse: boolean
    readonly allocations: number
    readonly active: number
    readonly selected: number
    readonly references: number
    readonly outsideAdmittedScope: number
  }[]
  /** Immutable ORIGINAL baseline facts, never the current value after a transfer. */
  fields(sourcePath: string): readonly OriginalGroundReferenceField[]
  scalar(sourcePath: string, fieldId: number): OriginalGroundReferenceEntry | null | undefined
  array(sourcePath: string, fieldId: number): readonly OriginalGroundReferenceEntry[] | null | undefined
  assertProjected(entity: AuthorityEntity): void
  assertBindings(sources: OriginalGroundSources, manager: Manager, entities: readonly AuthorityEntity[]): void
  dispose(): void
}
interface Subject {
  readonly target: OriginalGroundReferenceTarget
  readonly record: OriginalObjectRecord
  readonly own: Readonly<Record<string, OriginalFieldValue>>
  readonly effective: Readonly<Record<string, OriginalFieldValue>> | null
  readonly prototype: OriginalObjectRecord | null
  readonly selected: VerifiedOriginalGroundObject | null
}
interface Selected {
  readonly entity: AuthorityEntity
  readonly source: VerifiedOriginalGroundObject
  readonly identity: () => boolean
}
interface Binding {
  readonly sources: OriginalGroundSources
  readonly manager: Manager
  readonly entities: Set<AuthorityEntity>
  readonly selected: Map<string, Selected>
  readonly fieldViews: Map<string, readonly OriginalGroundReferenceField[]>
  readonly caches: OriginalPermanentIdCache[]
}
const captures = new WeakMap<object, Binding>()
const fail = (message: string): never => {
  throw new Error(`Original ground references: ${message}`)
}
function check(value: unknown, message: string): asserts value {
  if (!value) fail(message)
}
const sourceKey = (record: OriginalObjectRecord) =>
  JSON.stringify([record.sourceEntry, record.source.offset, record.source.length])
const isId = (value: OriginalFieldValue | undefined): value is OriginalObjectId =>
  !!value && typeof value === 'object' && 'raw' in value
function nullDefault(value: OriginalFieldValue | undefined, array: boolean): boolean {
  return (
    value === undefined ||
    value === null ||
    (!array && isId(value) && value.kind === 'null') ||
    (array && typeof value === 'object' && value.kind === 'sparse-array' && value.entries.length === 0)
  )
}
export function assertOriginalGroundReferences(
  value: unknown,
  sources: OriginalGroundSources,
  manager: Manager,
): asserts value is OriginalGroundReferences {
  check(value && typeof value === 'object' && !types.isProxy(value), 'unminted baseline binding')
  const binding = captures.get(value)
  check(binding && binding.sources === sources && binding.manager === manager, 'foreign or unminted baseline binding')
}

function live(cap: OriginalGroundReferences): Binding {
  const binding = captures.get(cap)
  check(binding, 'disposed baseline binding')
  return binding
}
function referenceFields(cap: OriginalGroundReferences, path: string): readonly OriginalGroundReferenceField[] {
  const value = live(cap).fieldViews.get(path)
  check(value, 'unknown active source reference identity')
  return value
}
function referenceScalar(
  cap: OriginalGroundReferences,
  path: string,
  id: number,
): OriginalGroundReferenceEntry | null | undefined {
  const field = referenceFields(cap, path).find(row => row.id === id)
  if (!field || field.state === 'absent') return undefined
  if (field.state === 'null-pointer') return null
  check(field.state === 'scalar', 'field is not a scalar reference')
  return field.entries[0]
}
function referenceArray(
  cap: OriginalGroundReferences,
  path: string,
  id: number,
): readonly OriginalGroundReferenceEntry[] | null | undefined {
  const field = referenceFields(cap, path).find(row => row.id === id)
  if (!field || field.state === 'absent') return undefined
  if (field.state === 'null-pointer') return null
  check(field.state === 'array', 'field is not an array reference')
  return field.entries
}
function pathOf(entry: OriginalGroundReferenceEntry | null | undefined): string | null | undefined {
  if (entry === undefined) return undefined
  if (entry === null || entry.target === null) return null
  check(
    !('outsideAdmittedScope' in entry.target) && entry.target.sourcePath,
    'projected reference target is outside hydrated source selection',
  )
  return entry.target.sourcePath
}
function assertProjected(cap: OriginalGroundReferences, entity: AuthorityEntity): void {
  const binding = live(cap),
    row = binding.selected.get(entity.sourcePath),
    manager = binding.manager
  check(
    row?.entity === entity &&
      row.identity() &&
      manager.entities.get(entity.id) === entity &&
      entity.map.entityManager === manager &&
      matchesOriginalSourceEntity(entity, row.source.projectedDocument as unknown as RawEntityDocument),
    'selected source allocation or original fields changed',
  )
  const projected = row.source.projectedDocument as unknown as RawEntityDocument
  const absentAlias = (component: string, name: string) => {
    const value = projected[component]
    return !value || typeof value !== 'object' || !Object.hasOwn(value, name)
  }
  if (entity.item) {
    const expected = pathOf(referenceScalar(cap, entity.sourcePath, 88))
    check(
      entity.item.parent === expected ||
        (entity.item.parent === undefined && expected == null && absentAlias('Item', 'parent')),
      'projected item parent contradicts source reference',
    )
  }
  const component =
    entity.base.type === 'Container'
      ? entity.container
      : ['Npc', 'Pc'].includes(entity.base.type)
        ? entity.critter
        : undefined
  if (component) {
    const rows = referenceArray(cap, entity.sourcePath, entity.base.type === 'Container' ? 60 : 238)
    // Compare bounded scalar membership without inspecting ECS graph or
    // tracking state.
    if (rows !== undefined) {
      const expected = rows ?? [],
        actual = component.inventory
      const omittedEmpty =
        actual === undefined &&
        expected.length === 0 &&
        absentAlias(entity.base.type === 'Container' ? 'Container' : 'Critter', 'inventory')
      check(
        omittedEmpty ||
          (Array.isArray(actual) &&
            actual.length === expected.length &&
            expected.every(
              (entry, index) => actual[index]?.slot === entry.slot && actual[index]?.id === pathOf(entry),
            )),
        'projected inventory membership contradicts source references',
      )
    }
  }
  for (const [field, name, component] of [
    [232, 'goldId', entity.critter],
    [233, 'arrowsId', entity.critter],
    [234, 'bulletsId', entity.critter],
    [235, 'powerCellsId', entity.critter],
    [236, 'fuelId', entity.critter],
    [294, 'substituteInventoryId', entity.npc],
  ] as const) {
    const value = referenceScalar(cap, entity.sourcePath, field)
    if (component && value !== undefined) {
      const actual = Reflect.get(component, name),
        expected = pathOf(value)
      check(
        actual === expected ||
          (actual === undefined && expected === null && absentAlias(field === 294 ? 'Npc' : 'Critter', name)),
        'projected cache contradicts source reference',
      )
    }
  }
}

/** A retained disposed capability keeps only scalar/frozen metadata. In
 * particular these methods do not close over a world, Manager or source proof. */
function capability(
  metadata: Pick<OriginalGroundReferences, 'summary' | 'identity' | 'targets' | 'maps'>,
): OriginalGroundReferences {
  const cap: OriginalGroundReferences = Object.freeze({
    ...metadata,
    profile: 'source-reference-bindings-v1',
    version: 1,
    fields(path: string) {
      return referenceFields(cap, path)
    },
    scalar(path: string, id: number) {
      return referenceScalar(cap, path, id)
    },
    array(path: string, id: number) {
      return referenceArray(cap, path, id)
    },
    assertProjected(entity: AuthorityEntity) {
      assertProjected(cap, entity)
    },
    assertBindings(sources: OriginalGroundSources, manager: Manager, entities: readonly AuthorityEntity[]) {
      const binding = live(cap)
      check(sources === binding.sources && manager === binding.manager, 'foreign source binding')
      assertOriginalGroundSourcesWorld(sources, entities)
      check(
        entities.length === binding.entities.size && entities.every(entity => binding.entities.has(entity)),
        'baseline source universe changed',
      )
      check(
        [...binding.selected.values()].every(row => row.identity()),
        'baseline source allocation changed',
      )
    },
    dispose() {
      const binding = captures.get(cap)
      if (!binding) return
      captures.delete(cap)
      binding.selected.clear()
      binding.entities.clear()
      binding.fieldViews.clear()
      try {
        for (const cache of binding.caches) cache.clear()
      } finally {
        binding.caches.length = 0
      }
    },
  })
  return cap
}

/** Bind immutable source identities to exact selected allocations. The private
 * low/high tokens below are ephemeral modern SOURCE-table indices, not native
 * pool slots/handles, and never escape this service or enter original bytes.
 * Source-scope cached resolution asserts no native loader timing/sector absence.
 * v1 retains only its selected baseline and labels unknown targets outside scope;
 * v2/v3 retain their complete mobile universe, including unselected allocations.
 */
export function captureOriginalGroundReferences(
  sources: OriginalGroundSources,
  manager: Manager,
  entities: readonly AuthorityEntity[],
): OriginalGroundReferences {
  assertOriginalGroundSources(sources)
  check(
    manager instanceof Manager &&
      manager.gameEngine.options.headless === true &&
      manager.systems.size === 0 &&
      !types.isProxy(entities) &&
      Array.isArray(entities) &&
      entities.length <= 200000,
    'authoritative Manager and source universe required',
  )
  assertOriginalGroundSourcesWorld(sources, entities)
  const boundEntities = new Set(entities),
    byPath = new Map(entities.map(entity => [entity.sourcePath, entity])),
    selected = new Map<string, Selected>()
  const targets: OriginalGroundReferenceTarget[] = [],
    maps: OriginalGroundReferences['maps'][number][] = [],
    fieldViews = new Map<string, readonly OriginalGroundReferenceField[]>()
  const digest = createHash('sha256').update('source-reference-bindings-v1'),
    caches: OriginalPermanentIdCache[] = []
  for (const sourceMap of sources.maps) {
    const proof = sourceMap.proof,
      objects = new Map(proof.objects.map(object => [sourceKey(object.record), object]))
    const subjects: Subject[] = [],
      active: Subject[] = [],
      tokens = new Map<number, OriginalGroundReferenceTarget>(),
      complete = proof.census.version !== 1
    digest.update(JSON.stringify([sourceMap.mapId, proof.identity, proof.census.version, complete]))
    const add = (
      record: OriginalObjectRecord,
      own: Readonly<Record<string, OriginalFieldValue>>,
      effective: Readonly<Record<string, OriginalFieldValue>> | null,
      allocationIndex: number | null,
      epoch: number | null,
      live: boolean,
      sourcePrototype: OriginalObjectRecord | null = null,
    ) => {
      const projection = live ? (objects.get(sourceKey(record)) ?? null) : null
      const guid = record.serializedId.kind === 'guid' ? record.serializedId.id : null
      const target = Object.freeze({
        key: JSON.stringify([
          sourceMap.mapId,
          proof.identity,
          record.storage,
          allocationIndex,
          epoch,
          sourceKey(record),
        ]),
        mapId: sourceMap.mapId,
        guid,
        allocationIndex,
        epoch,
        active: live,
        type: record.type,
        prototypeId: record.prototype,
        sourceEntry: record.sourceEntry,
        sourceSha256: record.sourceSha256,
        sourcePath: projection?.census.relativePath ?? null,
      })
      const subject = { target, record, own, effective, prototype: sourcePrototype, selected: projection }
      subjects.push(subject)
      targets.push(target)
      if (live) active.push(subject)
      if (projection) {
        const entity = byPath.get(projection.census.relativePath)
        check(
          entity &&
            entity.map.id === sourceMap.mapId &&
            manager.entities.get(entity.id) === entity &&
            entity.map.entityManager === manager,
          'selected source allocation is missing or foreign',
        )
        check(!selected.has(entity.sourcePath), 'duplicate selected source allocation')
        const allocation = manager.captureEntityAllocation(entity as unknown as Entity),
          runtimeId = entity.id,
          sourcePath = entity.sourcePath,
          map = entity.map,
          mapId = map.id,
          base = entity.base,
          type = base.type,
          prototypeId = base.prototype,
          ecs = entity as unknown as Entity,
          components = ecs.components,
          tokens = [...components],
          parts = tokens.map(token => {
            const name = Entity.componentToName(token),
              value: unknown = Reflect.get(ecs, name)
            return {
              name,
              value,
              prototype: value && typeof value === 'object' ? Reflect.get(value, '_prototype') : undefined,
            }
          }),
          prototype = manager.prototypes.get(String(base.prototype))
        const identity = () =>
          allocation.isCurrent() &&
          manager.entities.get(runtimeId) === ecs &&
          entity.id === runtimeId &&
          entity.sourcePath === sourcePath &&
          entity.map === map &&
          map.id === mapId &&
          entity.base === base &&
          base.type === type &&
          base.prototype === prototypeId &&
          ecs.manager === manager &&
          ecs.components === components &&
          components.length === tokens.length &&
          components.every((token, index) => token === tokens[index]) &&
          parts.every(row => {
            const value: unknown = Reflect.get(ecs, row.name)
            return (
              value === row.value &&
              (!value || typeof value !== 'object' || Reflect.get(value, '_prototype') === row.prototype)
            )
          }) &&
          manager.prototypes.get(String(prototypeId)) === prototype
        selected.set(entity.sourcePath, { entity, source: projection, identity })
      }
    }
    if ('mobileState' in proof) {
      for (const row of proof.mobileState.allocations)
        add(row.record, row.ownFields, row.effectiveFields, row.index, row.epoch, row.terminal === null)
    } else if ('mobileAggregate' in proof) {
      const prototypes = new Map(proof.prototypeRecords.map(record => [record.prototype, record]))
      for (const row of proof.mobileAggregate.objects) {
        const prototype = prototypes.get(row.prototype)
        check(prototype, 'complete mobile prototype is missing')
        add(row, row.fields, null, row.ordinal, 0, true, prototype)
      }
    } else
      for (const object of proof.objects)
        if (object.record.storage === 'mobile')
          add(object.record, object.record.fields, object.effectiveFields, null, null, true)
    for (const object of proof.objects)
      if (object.record.storage === 'static')
        add(object.record, object.record.fields, object.effectiveFields, null, null, true)
    const cache = new OriginalPermanentIdCache({
      isValidHandle: token => token.high === 0 && tokens.get(token.low)?.active === true,
    })
    caches.push(cache)
    const knownGuids = new Set<string>()
    for (const subject of active) {
      const oid = subject.record.serializedId
      if (oid.kind !== 'guid') continue
      check(!knownGuids.has(oid.id), 'ambiguous active source GUID')
      knownGuids.add(oid.id)
      const token = tokens.size + 1
      tokens.set(token, subject.target)
      cache.set(Buffer.from(oid.raw, 'hex'), { low: token, high: 0 })
    }
    let references = 0,
      outside = 0
    const resolve = (oid: OriginalObjectId): OriginalGroundReferenceEntry['target'] => {
      if (oid.kind === 'null') return null
      check(oid.kind === 'guid', 'unsupported non-GUID source reference profile')
      const token = cache.lookupCached(Buffer.from(oid.raw, 'hex')),
        target = token ? tokens.get(token.low) : undefined
      if (target) return target
      check(!complete, 'GUID target is outside the supplied active source scope')
      return Object.freeze({ outsideAdmittedScope: true as const, guid: oid.id })
    }
    for (const subject of active) {
      // v2 resolves one record at a time; keeping the full resolved aggregate
      // would duplicate thousands of source field graphs for no binding need.
      const effective = subject.effective ?? resolveOriginalNativeEntityFields(subject.record, subject.prototype!)
      const definitions = ORIGINAL_OBJECT_SCHEMAS[subject.record.typeId]!.sections.flatMap(section => section.fields)
        .filter(field => field.storage === 'h' || field.storage === 'ah')
        .sort((a, b) => (a.storage === 'h' ? 0 : 1) - (b.storage === 'h' ? 0 : 1) || a.id - b.id)
      for (const field of definitions)
        if (!Object.hasOwn(subject.own, field.name))
          check(
            nullDefault(effective[field.name], field.storage === 'ah'),
            'nonnull inherited reference default is outside this profile',
          )
      // Execute the actual admitted own-field pass, retaining only the small
      // baseline edge view. Do not duplicate complete source/restored worlds.
      restoreOriginalObjectReferences(
        { typeId: subject.record.typeId, ownFields: subject.own, internalFlags: 1 },
        oid => {
          const target = resolve(oid)
          if (target && !('outsideAdmittedScope' in target)) {
            const token = cache.lookupCached(Buffer.from(oid.raw, 'hex'))
            check(token, 'resolved source token disappeared')
            return token
          }
          return null
        },
      )
      const fields = definitions.map<OriginalGroundReferenceField>(field => {
        const own = Object.hasOwn(subject.own, field.name),
          value = own ? subject.own[field.name] : effective[field.name]
        if (value === undefined || value === null)
          return Object.freeze({
            id: field.id,
            name: field.name,
            own,
            state: value === undefined ? 'absent' : 'null-pointer',
            entries: Object.freeze([]),
          })
        const make = (id: OriginalObjectId, slot: number | null): OriginalGroundReferenceEntry => {
          const target = resolve(id)
          if (id.kind !== 'null') references++
          if (target && 'outsideAdmittedScope' in target) outside++
          return Object.freeze({ slot, rawId: Object.freeze(id), target })
        }
        if (field.storage === 'h') {
          check(isId(value), 'invalid scalar source reference')
          return Object.freeze({
            id: field.id,
            name: field.name,
            own,
            state: 'scalar',
            entries: Object.freeze([make(value, null)]),
          })
        }
        check(typeof value === 'object' && value.kind === 'sparse-array', 'invalid sparse source reference')
        const rows = value.entries.map(row => {
          check(typeof row.value !== 'string', 'invalid sparse ObjectID')
          return make(row.value, row.slot)
        })
        return Object.freeze({ id: field.id, name: field.name, own, state: 'array', entries: Object.freeze(rows) })
      })
      fieldViews.set(subject.target.key, Object.freeze(fields))
      if (subject.target.sourcePath) fieldViews.set(subject.target.sourcePath, Object.freeze(fields))
      digest.update(
        JSON.stringify([
          subject.target.key,
          fields.map(field => [
            field.id,
            field.own,
            field.state,
            field.entries.map(entry => [
              entry.slot,
              entry.rawId.raw,
              entry.target &&
                ('outsideAdmittedScope' in entry.target ? ['outside', entry.target.guid] : entry.target.key),
            ]),
          ]),
        ]),
      )
    }
    maps.push(
      Object.freeze({
        mapId: sourceMap.mapId,
        sourceVersion: proof.census.version,
        completeMobileUniverse: complete,
        allocations: subjects.filter(row => row.record.storage === 'mobile').length,
        active: active.filter(row => row.record.storage === 'mobile').length,
        selected: proof.objects.length,
        references,
        outsideAdmittedScope: outside,
      }),
    )
  }
  check(
    selected.size === sources.maps.reduce((count, map) => count + map.proof.objects.length, 0),
    'selected source census differs',
  )
  for (const target of targets) digest.update(JSON.stringify(target))
  const summary = Object.freeze({
    maps: maps.length,
    sourceAllocations: maps.reduce((n, row) => n + row.allocations, 0),
    activeAllocations: maps.reduce((n, row) => n + row.active, 0),
    retiredAllocations: maps.reduce((n, row) => n + row.allocations - row.active, 0),
    selectedBindings: selected.size,
    staticTargets: targets.filter(
      row =>
        row.allocationIndex === null &&
        row.sourcePath !== null &&
        selected.get(row.sourcePath)?.source.record.storage === 'static',
    ).length,
    sourceOnlyTargets: targets.filter(row => row.active && row.sourcePath === null).length,
    referenceEdges: maps.reduce((n, row) => n + row.references, 0),
    outsideAdmittedScope: maps.reduce((n, row) => n + row.outsideAdmittedScope, 0),
    unresolved: 0 as const,
    unsupported: 0 as const,
  })
  const cap = capability({
    summary,
    identity: digest.digest('hex'),
    targets: Object.freeze(targets),
    maps: Object.freeze(maps),
  })
  captures.set(cap, { sources, manager, entities: boundEntities, selected, fieldViews, caches })
  for (const { entity } of selected.values()) cap.assertProjected(entity)
  return cap
}

export interface OriginalGroundReferencesPlanningLifetime {
  readonly profile: 'original-ground-references-planning-lifetime-v1'
  readonly version: 1
}
interface ReferencesPlanningLifetime {
  readonly value: WeakRef<OriginalGroundReferences>
  readonly binding: WeakRef<Binding>
  readonly source: WeakRef<OriginalGroundSources>
  readonly manager: WeakRef<Manager>
  readonly child: OriginalGroundSourcesPlanningLifetime
}
const groundReferencePlanning = new WeakMap<object, ReferencesPlanningLifetime>(),
  groundReferencePlanningGet = WeakMap.prototype.get,
  groundReferencePlanningSet = WeakMap.prototype.set,
  groundReferencePlanningDelete = WeakMap.prototype.delete,
  groundReferencePlanningDeref = WeakRef.prototype.deref
const groundReferencePlanningApply = Reflect.apply
export function captureOriginalGroundReferencesPlanningLifetime(
  value: OriginalGroundReferences,
  sources: OriginalGroundSources,
  manager: Manager,
): OriginalGroundReferencesPlanningLifetime {
  const binding =
    value && typeof value === 'object'
      ? (groundReferencePlanningGet.call(captures, value) as Binding | undefined)
      : undefined
  check(
    binding && binding.sources === sources && binding.manager === manager,
    'planning baseline reference binding is foreign or disposed',
  )
  const child = captureOriginalGroundSourcesPlanningLifetime(sources, manager),
    cap: OriginalGroundReferencesPlanningLifetime = Object.freeze({
      profile: 'original-ground-references-planning-lifetime-v1',
      version: 1,
    })
  groundReferencePlanningSet.call(groundReferencePlanning, cap, {
    value: new WeakRef(value),
    binding: new WeakRef(binding),
    source: new WeakRef(sources),
    manager: new WeakRef(manager),
    child,
  })
  return cap
}
export function assertOriginalGroundReferencesPlanningLifetime(
  stamp: OriginalGroundReferencesPlanningLifetime,
  value: OriginalGroundReferences,
  sources: OriginalGroundSources,
  manager: Manager,
): void {
  const saved =
      stamp && typeof stamp === 'object'
        ? (groundReferencePlanningApply(groundReferencePlanningGet, groundReferencePlanning, [stamp]) as
            | ReferencesPlanningLifetime
            | undefined)
        : undefined,
    binding =
      value && typeof value === 'object'
        ? (groundReferencePlanningApply(groundReferencePlanningGet, captures, [value]) as Binding | undefined)
        : undefined
  check(
    saved &&
      binding &&
      groundReferencePlanningApply(groundReferencePlanningDeref, saved.value, []) === value &&
      groundReferencePlanningApply(groundReferencePlanningDeref, saved.binding, []) === binding &&
      groundReferencePlanningApply(groundReferencePlanningDeref, saved.source, []) === sources &&
      groundReferencePlanningApply(groundReferencePlanningDeref, saved.manager, []) === manager &&
      binding.sources === sources &&
      binding.manager === manager,
    'planning baseline reference binding expired or changed',
  )
  assertOriginalGroundSourcesPlanningLifetime(saved.child, sources, manager)
}
export function disposeOriginalGroundReferencesPlanningLifetime(stamp: OriginalGroundReferencesPlanningLifetime): void {
  const saved =
    stamp && typeof stamp === 'object'
      ? (groundReferencePlanningGet.call(groundReferencePlanning, stamp) as ReferencesPlanningLifetime | undefined)
      : undefined
  if (!saved) return
  disposeOriginalGroundSourcesPlanningLifetime(saved.child)
  groundReferencePlanningDelete.call(groundReferencePlanning, stamp)
}
