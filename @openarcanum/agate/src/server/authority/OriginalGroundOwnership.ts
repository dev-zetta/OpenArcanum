// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { VerifiedOriginalGroundObject } from '@openarcanum/original-formats/maps/OriginalGroundCensus'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type { ReviewedUnlistedInventoryItem } from './InventoryOwnership'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesWorld,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import { matchesOriginalSourceEntity } from './OriginalSourceEntity'
import {
  captureOriginalGroundReferences,
  assertOriginalGroundReferences,
  type OriginalGroundReferences,
} from './OriginalGroundReferences'
import { assertOriginalRuntimeReferences, type OriginalRuntimeReferences } from './OriginalRuntimeReferences'

/** Source inventory IDs and quarantined instances admit an unchanged baseline.
 * They authorize neither recipe execution nor access, transfer or ground use. */
export interface OriginalGroundOwnership {
  readonly inventorySources: ReadonlyMap<string, number>
  readonly reviewedUnlistedItems: readonly ReviewedUnlistedInventoryItem[]
}
const profiles = new WeakSet<object>()
const itemTypes = new Set(['Weapon', 'Ammo', 'Armor', 'Gold', 'Food', 'Scroll', 'Key', 'KeyRing', 'Written', 'Generic'])
const positive = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0 && (value as number) <= 0x7fffffff
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part.trim() === part && part !== '.' && part !== '..')
function fail(detail: string): never {
  throw new Error(`Original ground ownership: ${detail}`)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function readonlyMap<K, V>(source: ReadonlyMap<K, V>): ReadonlyMap<K, V> {
  const values = new Map(source)
  const view: ReadonlyMap<K, V> = Object.freeze({
    size: values.size,
    [Symbol.toStringTag]: 'ReadonlyMap',
    get: (key: K) => values.get(key),
    has: (key: K) => values.has(key),
    entries: () => values.entries(),
    keys: () => values.keys(),
    values: () => values.values(),
    [Symbol.iterator]: () => values[Symbol.iterator](),
    forEach(callback: (value: V, key: K, map: ReadonlyMap<K, V>) => void, thisArg?: unknown) {
      for (const [key, value] of values) callback.call(thisArg, value, key, view)
    },
  })
  return view
}
function profile(
  sources: ReadonlyMap<string, number>,
  items: readonly ReviewedUnlistedInventoryItem[],
): OriginalGroundOwnership {
  const value = Object.freeze({
    inventorySources: readonlyMap(sources),
    reviewedUnlistedItems: Object.freeze([...items]),
  })
  profiles.add(value)
  return value
}
function assertProfile(value: OriginalGroundOwnership): void {
  check(value && typeof value === 'object' && profiles.has(value), 'uncaptured baseline profile')
}

/** Derive baseline exceptions only from a minted source census. Every source
 * identity resolves to the current authoritative Manager; callbacks retain the
 * item aliases while allowing its owner's reciprocal inventory to evolve. */
export function captureOriginalGroundOwnership(
  sources: OriginalGroundSources | null,
  manager: Manager,
  entities: readonly AuthorityEntity[],
  references?: OriginalGroundReferences,
  runtime?: OriginalRuntimeReferences,
): OriginalGroundOwnership {
  if (sources === null) return profile(new Map(), [])
  assertOriginalGroundSources(sources)
  check(
    manager instanceof Manager &&
      manager.gameEngine.options.headless === true &&
      manager.systems.size === 0 &&
      Array.isArray(entities) &&
      !types.isProxy(entities) &&
      entities.length <= 200000,
    'authoritative Manager and bounded source universe required',
  )
  assertOriginalGroundSourcesWorld(sources, entities)
  const referenceBindings = references ?? captureOriginalGroundReferences(sources, manager, entities)
  assertOriginalGroundReferences(referenceBindings, sources, manager)
  referenceBindings.assertBindings(sources, manager, entities)
  if (runtime) {
    assertOriginalRuntimeReferences(runtime, sources, referenceBindings, manager)
    runtime.assertBindings(sources, manager, entities)
  }
  const byPath = new Map<string, AuthorityEntity>(),
    mapObjects = new Map<string, AuthorityEntity['map']>()
  for (const entity of entities) {
    const ecs = entity as unknown as Entity
    check(
      entity &&
        safePath(entity.sourcePath) &&
        !byPath.has(entity.sourcePath) &&
        ecs.manager === manager &&
        manager.entities.get(entity.id) === ecs &&
        entity.map?.entityManager === manager &&
        safePath(entity.map.id),
      'invalid or duplicate live source identity',
    )
    const previousMap = mapObjects.get(entity.map.id)
    check(!previousMap || previousMap === entity.map, 'aliased map identity')
    mapObjects.set(entity.map.id, entity.map)
    byPath.set(entity.sourcePath, entity)
  }
  const inventorySources = new Map<string, number>(),
    items: ReviewedUnlistedInventoryItem[] = [],
    unlisted = new Set<string>()
  const identity = (entity: AuthorityEntity): (() => boolean) => {
    const ecs = entity as unknown as Entity,
      allocation = manager.captureEntityAllocation(ecs),
      id = entity.id,
      sourcePath = entity.sourcePath,
      map = entity.map,
      mapId = map.id,
      base = entity.base,
      type = base.type,
      prototypeId = base.prototype,
      prototype = manager.prototypes.get(String(prototypeId)),
      tokens = ecs.components,
      constructors = [...tokens],
      components = constructors.map(token => {
        const name = Entity.componentToName(token),
          value: unknown = Reflect.get(ecs, name)
        return {
          name,
          value,
          prototype: value && typeof value === 'object' ? Reflect.get(value, '_prototype') : undefined,
        }
      })
    check(
      prototype && prototype.manager === manager && prototype.base.prototype === prototypeId,
      'missing canonical numeric prototype',
    )
    return () =>
      allocation.isCurrent() &&
      (!runtime || runtime.isBound(entity)) &&
      ecs.manager === manager &&
      entity.id === id &&
      entity.sourcePath === sourcePath &&
      entity.map === map &&
      map.id === mapId &&
      map.entityManager === manager &&
      manager.entities.get(id) === ecs &&
      entity.base === base &&
      base.type === type &&
      base.prototype === prototypeId &&
      manager.prototypes.get(String(prototypeId)) === prototype &&
      ecs.components === tokens &&
      tokens.length === constructors.length &&
      tokens.every((token, index) => token === constructors[index]) &&
      components.every(row => {
        const current: unknown = Reflect.get(ecs, row.name)
        return (
          current === row.value &&
          (!current || typeof current !== 'object' || Reflect.get(current, '_prototype') === row.prototype)
        )
      })
  }
  for (const sourceMap of sources.maps) {
    const proof = sourceMap.proof,
      byGuid = new Map<string, VerifiedOriginalGroundObject>()
    for (const object of proof.objects) {
      const entity = byPath.get(object.census.relativePath)
      check(
        entity &&
          entity.map.id === sourceMap.mapId &&
          entity.base.type === object.census.type &&
          entity.base.prototype === object.census.prototypeId,
        'complete current source census differs',
      )
      referenceBindings.assertProjected(entity)
      runtime?.assertProjected(entity)
      const oid = object.record.serializedId
      if (oid.kind === 'guid') {
        check(!byGuid.has(oid.id), 'ambiguous source GUID')
        byGuid.set(oid.id, object)
      }
      const ownerName =
        object.census.type === 'Container' ? 'Container' : ['Npc', 'Pc'].includes(object.census.type) ? 'Critter' : null
      if (!ownerName) continue
      const field = ownerName === 'Container' ? 'CONTAINER_INVENTORY_SOURCE' : 'CRITTER_INVENTORY_SOURCE',
        value = object.effectiveFields[field]
      check(
        Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= 0x7fffffff,
        'unsupported native inventory source ID',
      )
      if (value === 0) continue
      const raw = object.projectedDocument as unknown as RawEntityDocument,
        projected = raw[ownerName] as Record<string, unknown> | undefined,
        component = ownerName === 'Container' ? entity.container : entity.critter
      check(
        projected &&
          Object.hasOwn(projected, 'inventory') &&
          projected.inventorySource === value &&
          component &&
          Object.hasOwn(component, 'inventory') &&
          component.inventorySource === value &&
          matchesOriginalSourceEntity(entity, raw),
        'positive inventory source lacks a complete source owner baseline',
      )
      check(!inventorySources.has(entity.sourcePath), 'duplicate inventory source owner')
      inventorySources.set(entity.sourcePath, value as number)
    }
    for (const declaration of proof.census.reviewedUnlistedItems) {
      const itemSource = byGuid.get(declaration.itemId),
        ownerSource = byGuid.get(declaration.ownerId)
      check(
        itemSource && ownerSource && itemSource.record.sourceSha256 === declaration.sourceSha256,
        'unresolved reviewed unlisted source',
      )
      const entity = byPath.get(itemSource.census.relativePath),
        owner = byPath.get(ownerSource.census.relativePath)
      check(
        entity?.item &&
          owner &&
          itemTypes.has(entity.base.type) &&
          (owner.base.type === 'Container'
            ? owner.container
            : ['Npc', 'Pc'].includes(owner.base.type)
              ? owner.critter
              : undefined) &&
          entity.map === owner.map &&
          !unlisted.has(entity.sourcePath) &&
          entity.item.parent === owner.sourcePath &&
          entity.base.flags.has('Inventory') &&
          !entity.base.flags.hasAny(['Off', 'Destroyed']) &&
          matchesOriginalSourceEntity(entity, itemSource.projectedDocument as unknown as RawEntityDocument) &&
          matchesOriginalSourceEntity(owner, ownerSource.projectedDocument as unknown as RawEntityDocument),
        'reviewed unlisted live baseline differs',
      )
      const itemIdentity = identity(entity),
        ownerIdentity = identity(owner),
        raw = itemSource.projectedDocument as unknown as RawEntityDocument
      const review = () => {
        try {
          return itemIdentity() && ownerIdentity() && matchesOriginalSourceEntity(entity, raw)
        } catch {
          return false
        }
      }
      check(review(), 'reviewed unlisted allocation changed')
      unlisted.add(entity.sourcePath)
      items.push(Object.freeze({ entity: entity as ItemEntity, owner, review }))
    }
  }
  return profile(inventorySources, items)
}

/** Merge baseline IDs without granting the earlier recipe/merchant intake any
 * additional source profile. Conflicting declarations cannot pick a winner. */
export function mergeOriginalGroundInventorySources(
  existing: ReadonlyMap<string, number>,
  ground: OriginalGroundOwnership,
): ReadonlyMap<string, number> {
  assertProfile(ground)
  const result = new Map<string, number>()
  const add = (rows: ReadonlyMap<string, number>) => {
    check(rows && typeof rows[Symbol.iterator] === 'function', 'inventory source map required')
    for (const [id, value] of rows) {
      check(
        safePath(id) && positive(value) && (result.size < 200000 || result.has(id)),
        'invalid inventory source merge',
      )
      check(!result.has(id) || result.get(id) === value, 'conflicting inventory source baselines')
      result.set(id, value)
    }
  }
  add(existing)
  add(ground.inventorySources)
  return readonlyMap(result)
}

/** A duplicate source must name the same live item and owner and satisfy both
 * reviews. Preserve failures rather than replacing one profile with another. */
export function mergeOriginalGroundUnlistedInventory(
  existing: readonly ReviewedUnlistedInventoryItem[],
  ground: OriginalGroundOwnership,
): readonly ReviewedUnlistedInventoryItem[] {
  assertProfile(ground)
  check(
    Array.isArray(existing) &&
      !types.isProxy(existing) &&
      existing.length + ground.reviewedUnlistedItems.length <= 8192,
    'bounded unlisted profiles required',
  )
  const rows = new Map<string, { entity: ItemEntity; owner: AuthorityEntity; reviews: (() => boolean)[] }>()
  for (const input of [...existing, ...ground.reviewedUnlistedItems]) {
    const entity = input?.entity,
      owner = input?.owner
    check(
      entity?.item && owner && safePath(entity.sourcePath) && typeof input.review === 'function',
      'invalid unlisted profile merge',
    )
    const review = input.review.bind(input),
      old = rows.get(entity.sourcePath)
    check(!old || (old.entity === entity && old.owner === owner), 'conflicting unlisted source baselines')
    if (old) old.reviews.push(review)
    else {
      check(rows.size < 4096, 'unlisted profiles exceed bound')
      rows.set(entity.sourcePath, { entity, owner, reviews: [review] })
    }
  }
  return Object.freeze(
    [...rows.values()].map(({ entity, owner, reviews }) =>
      Object.freeze({
        entity,
        owner,
        review: () => {
          try {
            return reviews.every(review => review() === true)
          } catch {
            return false
          }
        },
      }),
    ),
  )
}
