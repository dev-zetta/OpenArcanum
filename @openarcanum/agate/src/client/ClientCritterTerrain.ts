// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from '../shared/entity/Entity'
import type Manager from '../shared/entity/Manager'
import { effectiveWading } from '../shared/entity/EntityTerrain'
import { captureProjectionCollection } from './ClientProjectionCollections'

export interface CritterTerrainObject {
  readonly id: string
  readonly wading: boolean
}
export interface CritterTerrainSnapshot {
  readonly version: 1
  readonly objects: readonly CritterTerrainObject[]
}
export interface PublishedCritterRoster {
  readonly actors: readonly { readonly id: string }[]
  readonly npcs: readonly { readonly id: string }[]
  readonly managedNpcs: { readonly objects: readonly { readonly id: string }[] }
  readonly generatedNpcs: { readonly objects: readonly { readonly id: string }[] }
}
const MAX_CRITTERS = 16384
const id = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value)
function invalid(detail: string): never {
  throw new Error(`Invalid authoritative critter terrain ${detail}`)
}
function record(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    return false
  return (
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
    Object.getPrototypeOf(value) === Array.prototype &&
    value.length <= maximum &&
    Reflect.ownKeys(value).length === value.length + 1 &&
    Array.from({ length: value.length }, (_, index) => {
      const field = Object.getOwnPropertyDescriptor(value, String(index))
      return field && Object.hasOwn(field, 'value')
    }).every(Boolean)
  )
}
/** The wire discloses no additional identities beyond its already-public
 * actor/NPC rosters. Pose and managed/generated rows may name the same NPC. */
export function publishedCritterTerrainIds(frame: PublishedCritterRoster): ReadonlySet<string> {
  const all = new Set<string>(),
    actors = new Set<string>()
  const add = (rows: readonly { readonly id: string }[], actor: boolean) => {
    if (!array(rows, 4096)) invalid('bounded public roster required')
    const seen = new Set<string>()
    for (const row of rows) {
      const field = row && typeof row === 'object' ? Object.getOwnPropertyDescriptor(row, 'id') : undefined
      const identity: unknown = field && Object.hasOwn(field, 'value') ? field.value : undefined
      if (!id(identity) || seen.has(identity) || (!actor && actors.has(identity))) invalid('ambiguous public identity')
      seen.add(identity)
      all.add(identity)
      if (actor) actors.add(identity)
    }
  }
  add(frame.actors, true)
  add(frame.npcs, false)
  add(frame.managedNpcs.objects, false)
  add(frame.generatedNpcs.objects, false)
  if (all.size > MAX_CRITTERS) invalid('public roster bound')
  return all
}
export function readCritterTerrainSnapshot(value: unknown, published?: ReadonlySet<string>): CritterTerrainSnapshot {
  if (!record(value, ['version', 'objects']) || value.version !== 1 || !array(value.objects, MAX_CRITTERS))
    invalid('snapshot')
  const ids = new Set<string>(),
    objects: CritterTerrainObject[] = []
  for (const row of value.objects) {
    if (
      !record(row, ['id', 'wading']) ||
      !id(row.id) ||
      typeof row.wading !== 'boolean' ||
      ids.has(row.id) ||
      (published && !published.has(row.id))
    )
      invalid('object or undisclosed identity')
    ids.add(row.id)
    objects.push(Object.freeze({ id: row.id, wading: row.wading }))
  }
  if (published && (published.size !== ids.size || [...published].some(key => !ids.has(key))))
    invalid('incomplete published roster')
  return Object.freeze({ version: 1, objects: Object.freeze(objects) })
}
export interface CritterTerrainDraft {
  readonly changed: ReadonlySet<Entity>
  apply(): void
  preflightRollback(): void
  rollback(): void
}
/** Fixed NPCs and the controlled PC share the accepted snapshot transaction.
 * Source Base flags stay byte-backed and unchanged. Generated replicas stage
 * the same instance override within their own allocation participant. Nothing
 * emits events or owns allocations here; drawing follows the complete commit. */
export function prepareCritterTerrain(
  input: CritterTerrainSnapshot,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  options: {
    readonly actorIds: ReadonlySet<string>
    readonly generatedIds?: ReadonlySet<string>
    readonly deferActors?: boolean
    readonly remoteActorIds?: ReadonlySet<string>
  },
): CritterTerrainDraft {
  const snapshot = readCritterTerrainSnapshot(input),
    changed = new Set<Entity>()
  const bySource = new Map<string, Entity[]>(),
    byId = new Map<string, Entity[]>()
  for (const entity of registry.values()) {
    if (entity.base?.type === 'Npc') {
      const rows = bySource.get(entity.sourcePath) ?? []
      rows.push(entity)
      bySource.set(entity.sourcePath, rows)
    }
    if (entity.base?.type === 'Pc') {
      const rows = byId.get(entity.id) ?? []
      rows.push(entity)
      byId.set(entity.id, rows)
    }
  }
  const rows: { entity: Entity; valid(): boolean; before?: PropertyDescriptor; after: PropertyDescriptor }[] = []
  for (const row of snapshot.objects) {
    if (options.generatedIds?.has(row.id)) continue
    const actor = options.actorIds.has(row.id)
    const matches = (actor ? byId.get(row.id) : bySource.get(row.id)) ?? []
    if (actor && (options.deferActors || options.remoteActorIds?.has(row.id)) && matches.length === 0) continue
    if (matches.length !== 1) invalid('allocated identity')
    const entity = matches[0]!,
      base = entity.base,
      flags = base.flags,
      flagSet = flags?._set
    if (!(flagSet instanceof Set)) invalid('flag Set')
    const before = Object.getOwnPropertyDescriptor(entity, 'terrainWading')
    if (
      before
        ? !Object.hasOwn(before, 'value') || !before.writable || typeof before.value !== 'boolean'
        : !Object.isExtensible(entity) || 'terrainWading' in entity
    )
      invalid('writable instance override')
    const lease = manager.captureEntityAllocation(entity),
      source = entity.sourcePath,
      entityId = entity.id,
      prototype = base.prototype,
      type = base.type
    if (effectiveWading(entity) !== row.wading) changed.add(entity)
    const flagGuard = captureProjectionCollection(flagSet)!
    rows.push({
      entity,
      before,
      after: before
        ? { ...before, value: row.wading }
        : { value: row.wading, writable: true, configurable: true, enumerable: true },
      valid: () =>
        lease.isCurrent() &&
        manager.entities.get(entityId) === entity &&
        entity.id === entityId &&
        entity.sourcePath === source &&
        entity.base === base &&
        base.prototype === prototype &&
        base.type === type &&
        base.flags === flags &&
        flags._set === flagSet &&
        flagGuard(),
    })
  }
  let applied = false,
    finished = false
  const check = (after: boolean) => {
    for (const row of rows) {
      const current = Object.getOwnPropertyDescriptor(row.entity, 'terrainWading'),
        expected = after ? row.after : row.before
      if (
        !row.valid() ||
        (expected
          ? !current ||
            current.value !== expected.value ||
            current.writable !== expected.writable ||
            current.configurable !== expected.configurable ||
            current.enumerable !== expected.enumerable
          : current !== undefined)
      )
        invalid('superseded allocation or flags')
    }
  }
  return {
    changed,
    apply() {
      if (finished || applied) invalid('replayed participant')
      check(false)
      let count = 0
      try {
        for (const row of rows) {
          Object.defineProperty(row.entity, 'terrainWading', row.after)
          count++
        }
        applied = true
      } catch (error) {
        for (const row of rows.slice(0, count).reverse()) {
          if (row.before) Object.defineProperty(row.entity, 'terrainWading', row.before)
          else Reflect.deleteProperty(row.entity, 'terrainWading')
        }
        finished = true
        throw error
      }
    },
    preflightRollback() {
      if (applied) check(true)
    },
    rollback() {
      if (applied) {
        check(true)
        for (const row of [...rows].reverse()) {
          if (row.before) Object.defineProperty(row.entity, 'terrainWading', row.before)
          else Reflect.deleteProperty(row.entity, 'terrainWading')
        }
      }
      applied = false
      finished = true
    },
  }
}
