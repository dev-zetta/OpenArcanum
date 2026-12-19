// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import { Entity as NativeEntityTypes } from '../../shared/entity/Enums'
import type { EntityAllocationLease, StagedEntityRegistration } from '../../shared/entity/Manager'
import { effectiveWading } from '../../shared/entity/EntityTerrain'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, AuthorityMap, OwnWrite } from './AuthorityTypes'
import { prepareExactWrites, readOwnershipTerrainFlags, type OwnershipTerrainFlags } from './InventoryOwnership'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import { readOmittedFutureNpcTerrain, type OmittedFutureNpcTerrain } from './AuthorityNpcBirths'
import { readOmittedFutureItemTerrain, type OmittedFutureItemTerrain } from './AuthorityItemBirths'
import { readOmittedFutureContainerTerrain, type OmittedFutureContainerTerrain } from './AuthorityContainerBirths'
import { readOmittedFutureGoldTerrain, type OmittedFutureGoldTerrain } from './AuthorityGold'
import {
  readAuthorityBloodOmittedFutureTerrain,
  type default as AuthorityBloodBirths,
  type AuthorityBloodBirthRestore,
} from './AuthorityBloodBirths'
import {
  readAuthorityProjectileOmittedFutureTerrain,
  type default as AuthorityProjectileBirths,
  type AuthorityProjectileBirthRestore,
} from './AuthorityProjectileBirths'

export interface CritterTerrainSnapshot {
  readonly version: 1
  readonly objects: readonly { readonly id: string; readonly wading: boolean }[]
}
/** Private persistence covers every native object type, including hidden
 * inventory and retained allocations. It is never a public audience DTO. */
export interface ObjectTerrainSnapshot {
  readonly version: 2
  readonly objects: readonly { readonly id: string; readonly wading: boolean }[]
}
export interface ObjectTerrainRestoreOptions {
  readonly omittedFutureNpcs?: OmittedFutureNpcTerrain
  readonly omittedFutureItems?: OmittedFutureItemTerrain
  readonly omittedFutureContainers?: OmittedFutureContainerTerrain
  readonly omittedFutureGold?: OmittedFutureGoldTerrain
  readonly ownershipFlags?: OwnershipTerrainFlags
  readonly omittedFutureBlood?: Readonly<{ owner: AuthorityBloodBirths; restore?: AuthorityBloodBirthRestore }>
  readonly omittedFutureProjectiles?: Readonly<{
    owner: AuthorityProjectileBirths
    restore?: AuthorityProjectileBirthRestore
  }>
}
export type ObjectTerrainSnapshotOptions = Omit<ObjectTerrainRestoreOptions, 'omittedFutureNpcs' | 'ownershipFlags'>
function omittedFutureRows(
  options: ObjectTerrainRestoreOptions,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
) {
  return [
    ...(options.omittedFutureNpcs === undefined
      ? []
      : readOmittedFutureNpcTerrain(options.omittedFutureNpcs, manager, registry)),
    ...(options.omittedFutureItems === undefined
      ? []
      : readOmittedFutureItemTerrain(options.omittedFutureItems, manager, registry)),
    ...(options.omittedFutureContainers === undefined
      ? []
      : readOmittedFutureContainerTerrain(options.omittedFutureContainers, manager, registry)),
    ...(options.omittedFutureGold === undefined
      ? []
      : readOmittedFutureGoldTerrain(options.omittedFutureGold, manager, registry)),
    ...(options.omittedFutureBlood === undefined
      ? []
      : readAuthorityBloodOmittedFutureTerrain(
          options.omittedFutureBlood.owner,
          manager,
          registry,
          options.omittedFutureBlood.restore,
        )),
    ...(options.omittedFutureProjectiles === undefined
      ? []
      : readAuthorityProjectileOmittedFutureTerrain(
          options.omittedFutureProjectiles.owner,
          manager,
          registry,
          options.omittedFutureProjectiles.restore,
        )),
  ]
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) throw new Error(`Critter terrain state: ${detail}`)
}
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const NATIVE_ENTITY_TYPE_KEYS = new Set<string>([
  ...NativeEntityTypes.enums.map(nativeType => nativeType.key),
  'KeyRing',
])
const compareObjectIds = ([a]: [string, AuthorityEntity], [b]: [string, AuthorityEntity]) => compare(a, b)
function fields(value: unknown, names: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain data record required',
  )
  check(
    Reflect.ownKeys(value).length === names.length &&
      names.every(name => {
        const descriptor = Object.getOwnPropertyDescriptor(value, name)
        return descriptor && Object.hasOwn(descriptor, 'value')
      }),
    'exact own data fields required',
  )
}
function read(value: unknown): ObjectTerrainSnapshot {
  fields(value, ['version', 'objects'])
  check(
    value.version === 2 &&
      !types.isProxy(value.objects) &&
      Array.isArray(value.objects) &&
      Object.getPrototypeOf(value.objects) === Array.prototype,
    'invalid terrain checkpoint',
  )
  const entries = value.objects
  check(
    entries.length <= 65536 && Reflect.ownKeys(entries).length === entries.length + 1,
    'bounded dense terrain array required',
  )
  let previous = ''
  const objects = Array.from({ length: entries.length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(entries, String(index))
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'dense terrain data entries required')
    const row: unknown = descriptor.value
    fields(row, ['id', 'wading'])
    check(
      typeof row.id === 'string' &&
        row.id.length > 0 &&
        row.id.length <= 1024 &&
        !/[\x00-\x1f\x7f]/.test(row.id) &&
        compare(previous, row.id) < 0 &&
        typeof row.wading === 'boolean',
      'ordered unique object identity and boolean required',
    )
    previous = row.id
    return Object.freeze({ id: row.id, wading: row.wading })
  })
  return Object.freeze({ version: 2, objects: Object.freeze(objects) })
}

/** The class name is retained for the public critter projection. Private
 * persistence covers all 18 admitted native types. Save actual world-owned
 * bits, including DisallowWading's preserved bit and
 * poses awaiting a future native queued refresh. Never infer them from a saved
 * position or edit the immutable imported flag baseline. */
export default class AuthorityCritterTerrainState {
  readonly #manager: Manager
  readonly #maps: ReadonlyMap<string, AuthorityMap>
  readonly #player: AuthorityEntity
  readonly #bindingMap: AuthorityMap
  readonly #playerLease: EntityAllocationLease
  #disposed = false
  #verifiedRegistry: {
    readonly registry: WeakRef<ReadonlyMap<string, Entity>>
    readonly managerRevision: number
    readonly objects: ReadonlyMap<string, AuthorityEntity>
  } | null = null
  constructor(options: { manager: Manager; maps: ReadonlyMap<string, AuthorityMap>; player: AuthorityEntity }) {
    this.#manager = options.manager
    this.#maps = options.maps
    this.#player = options.player
    this.#bindingMap = options.player.map
    check(
      options.manager instanceof Manager &&
        options.player instanceof Entity &&
        options.manager.gameEngine.options.headless === true &&
        options.manager.systems.size === 0 &&
        options.player.base.type === 'Pc',
      'headless controlled-PC world required',
    )
    this.#playerLease = options.manager.captureEntityAllocation(options.player as unknown as Entity)
    this.#live()
  }
  #live(): void {
    check(
      !this.#disposed &&
        this.#manager.gameEngine.options.headless === true &&
        this.#manager.systems.size === 0 &&
        this.#playerLease.isCurrent() &&
        this.#player.base.type === 'Pc' &&
        sameAuthorityWorld(this.#bindingMap, this.#player.map) &&
        this.#maps.get(this.#player.map.id!) === this.#player.map &&
        this.#player.map.entityManager === (this.#manager as unknown),
      'authority world or controlled allocation was superseded',
    )
  }
  #objects(registry: ReadonlyMap<string, Entity>, staged: readonly Entity[] = []): Map<string, AuthorityEntity> {
    const found = new Map<string, AuthorityEntity>()
    check(registry.size <= 200000, 'bounded entity registry required')
    for (const [key, raw] of registry) {
      check(raw instanceof Entity, 'real entity allocation required')
      // Released pooled objects may already have no Base component. Validate
      // every published registration before selecting admitted native types.
      if (!staged.includes(raw)) this.#manager.assertEntityAllocation(raw)
      const type = raw.base?.type
      check(
        typeof type === 'string' && NATIVE_ENTITY_TYPE_KEYS.has(type),
        'registered object type is outside the native terrain universe',
      )
      const entity = raw as unknown as AuthorityEntity,
        id = entity === this.#player ? entity.id : entity.sourcePath
      check(
        raw.manager === this.#manager &&
          key === entity.id &&
          typeof id === 'string' &&
          id.length > 0 &&
          id.length <= 1024 &&
          !found.has(id),
        'ambiguous object allocation',
      )
      check(
        staged.includes(raw) ||
          (sameAuthorityWorld(this.#bindingMap, entity.map) &&
            this.#maps.get(entity.map.id!) === entity.map &&
            entity.map.entityManager === (this.#manager as unknown)),
        'object is outside its canonical world',
      )
      effectiveWading(entity)
      found.set(id, entity)
    }
    check(found.get(this.#player.id) === this.#player, 'controlled PC is absent')
    if (staged.length === 0 && registry === this.#manager.entities) {
      this.#verifiedRegistry = {
        registry: new WeakRef(registry),
        managerRevision: this.#manager.registryRevision,
        objects: found,
      }
    }
    return found
  }
  snapshot(options: ObjectTerrainSnapshotOptions = {}): ObjectTerrainSnapshot {
    this.#live()
    check(!Object.hasOwn(options, 'omittedFutureNpcs'), 'NPC future declarations remain part of private snapshots')
    const objects = this.#objects(this.#manager.entities),
      future = omittedFutureRows(
        {
          omittedFutureItems: options.omittedFutureItems,
          omittedFutureContainers: options.omittedFutureContainers,
          omittedFutureGold: options.omittedFutureGold,
          omittedFutureBlood: options.omittedFutureBlood,
          omittedFutureProjectiles: options.omittedFutureProjectiles,
        },
        this.#manager,
        this.#manager.entities,
      ),
      omitted = new Set(future.map(row => row.id))
    check(
      omitted.size === future.length && future.every(row => objects.get(row.id) === (row.entity as unknown)),
      'omitted future terrain does not identify unique current objects',
    )
    const selected = [...objects].filter(([id]) => !omitted.has(id)).sort(compareObjectIds)
    check(selected.length <= 65536, 'bounded terrain checkpoint object count required')
    return Object.freeze({
      version: 2,
      objects: Object.freeze(selected.map(([id, entity]) => Object.freeze({ id, wading: effectiveWading(entity) }))),
    })
  }
  /** Public state includes exactly the already-published critter audience. */
  projection(ids: readonly string[]): CritterTerrainSnapshot {
    this.#live()
    const objects = this.#objects(this.#manager.entities)
    return Object.freeze({
      version: 1,
      objects: Object.freeze(
        [...new Set(ids)].sort(compare).map(id => {
          const entity = objects.get(id)
          check(entity && ['Pc', 'Npc'].includes(entity.base.type), `published critter is unavailable: ${id}`)
          return Object.freeze({ id, wading: effectiveWading(entity) })
        }),
      ),
    })
  }
  /** Versioned Walk publication fast path: reuses a complete registry index
   * when the entity registry and revision match, still checking live world
   * invariants, roster version, and each published critter allocation/wading. */
  tryProjectionForVersionedWalk(
    ids: readonly string[],
    roster: import('./AuthorityRosterVersion').AuthorityRosterVersion,
  ): CritterTerrainSnapshot | null {
    const verified = this.#verifiedRegistry
    if (
      !verified ||
      verified.registry.deref() !== this.#manager.entities ||
      verified.managerRevision !== this.#manager.registryRevision
    )
      return null
    this.#live()
    roster.assertCurrent(this.#manager)
    return Object.freeze({
      version: 1,
      objects: Object.freeze(
        [...new Set(ids)].sort(compare).map(id => {
          const entity = verified.objects.get(id)
          check(entity && ['Pc', 'Npc'].includes(entity.base.type), `published critter is unavailable: ${id}`)
          this.#manager.assertEntityAllocation(entity as unknown as Entity)
          check(
            sameAuthorityWorld(this.#bindingMap, entity.map) &&
              this.#maps.get(entity.map.id!) === entity.map &&
              entity.map.entityManager === (this.#manager as unknown),
            'object is outside its canonical world',
          )
          return Object.freeze({ id, wading: effectiveWading(entity) })
        }),
      ),
    })
  }
  prepareRestore(
    value: unknown,
    registration?: StagedEntityRegistration,
    options: ObjectTerrainRestoreOptions = {},
  ): PreparedScriptParticipant {
    this.#live()
    const snapshot = read(value),
      originalRegistry = this.#manager.entities,
      registry = registration?.entityRegistry ?? originalRegistry
    registration?.preflight()
    const objects = this.#objects(registry, registration?.entities)
    const ownershipFlags = options.ownershipFlags,
      ownershipBefore =
        ownershipFlags === undefined ? undefined : readOwnershipTerrainFlags(ownershipFlags, this.#manager, registry)
    check(
      ownershipBefore === undefined || ownershipBefore.phase === 'before',
      'ownership terrain flags must be pending',
    )
    const flagTransitions = new Map(ownershipBefore?.rows.map(row => [row.entity, row]) ?? [])
    check(
      flagTransitions.size === (ownershipBefore?.rows.length ?? 0) &&
        [...flagTransitions].every(
          ([, row]) => objects.get(row.entity === this.#player ? row.entity.id : row.entity.sourcePath) === row.entity,
        ),
      'ownership terrain flags are outside the candidate object universe',
    )
    const npcProof = options.omittedFutureNpcs,
      itemProof = options.omittedFutureItems,
      containerProof = options.omittedFutureContainers,
      goldProof = options.omittedFutureGold,
      bloodProof = options.omittedFutureBlood,
      projectileProof = options.omittedFutureProjectiles
    const readFuture = () =>
      omittedFutureRows(
        {
          omittedFutureNpcs: npcProof,
          omittedFutureItems: itemProof,
          omittedFutureContainers: containerProof,
          omittedFutureGold: goldProof,
          omittedFutureBlood: bloodProof,
          omittedFutureProjectiles: projectileProof,
        },
        this.#manager,
        registry,
      )
    const future = readFuture()
    const savedIds = new Set(snapshot.objects.map(row => row.id)),
      futureIds = new Set(future.map(row => row.id))
    check(
      futureIds.size === future.length &&
        future.every(row => objects.get(row.id) === (row.entity as unknown) && !savedIds.has(row.id)),
      'omitted future terrain must be absent from saved objects',
    )
    check(
      snapshot.objects.length + future.length === objects.size && snapshot.objects.every(row => objects.has(row.id)),
      'checkpoint object universe differs',
    )
    const desired = new Map([...snapshot.objects, ...future].map(row => [row.id, row.wading]))
    const ordered = [...objects].sort(compareObjectIds)
    const identities = ordered.map(([id, entity]) => {
      const raw = entity as unknown as Entity,
        current = originalRegistry.get(entity.id) === raw
      check(current || registration?.entities.includes(raw), 'unowned pending object allocation')
      check(this.#manager.prototypes.has(String(entity.base.prototype)), 'object prototype is unavailable')
      const transition = flagTransitions.get(entity)
      check(
        !transition || (transition.base === entity.base && transition.before === entity.base.flags),
        'ownership terrain flag baseline differs',
      )
      return {
        id,
        entity,
        raw,
        runtimeId: entity.id,
        source: entity.sourcePath,
        base: entity.base,
        prototype: entity.base.prototype,
        basePrototype: Reflect.get(entity.base, '_prototype'),
        canonicalPrototype: this.#manager.prototypes.get(String(entity.base.prototype)),
        type: entity.base.type,
        flags: entity.base.flags,
        flagsText: JSON.stringify([...entity.base.flags]),
        lease: current ? this.#manager.captureEntityAllocation(raw) : (undefined as EntityAllocationLease | undefined),
      }
    })
    const guard = () => {
      this.#live()
      registration?.preflight()
      const ownership =
        ownershipFlags === undefined ? undefined : readOwnershipTerrainFlags(ownershipFlags, this.#manager, registry)
      check(
        !ownership || ownership.epoch === ownershipBefore!.epoch + (ownership.phase === 'after' ? 1 : 0),
        'ownership terrain flag transition was replayed',
      )
      const currentFuture = readFuture()
      check(
        currentFuture.length === future.length &&
          currentFuture.every(
            (row, index) =>
              row.id === future[index]!.id &&
              row.entity === future[index]!.entity &&
              row.wading === future[index]!.wading,
          ),
        'omitted future terrain proof was superseded',
      )
      check(
        this.#manager.entities === originalRegistry || (registration && this.#manager.entities === registry),
        'entity registry was superseded',
      )
      // A pending allocation may have no map before registration. Once its
      // exact registry is installed, every object must have a canonical map.
      const current = this.#objects(registry, this.#manager.entities === registry ? [] : registration?.entities)
      check(
        current.size === identities.length && identities.every(row => current.get(row.id) === row.entity),
        'candidate object universe was superseded',
      )
      for (const row of identities)
        check(
          row.entity.id === row.runtimeId &&
            row.entity.sourcePath === row.source &&
            row.entity.base === row.base &&
            row.base.type === row.type &&
            row.base.prototype === row.prototype &&
            row.base.flags ===
              (ownership?.phase === 'after' ? (flagTransitions.get(row.entity)?.after ?? row.flags) : row.flags) &&
            JSON.stringify([...row.flags]) === row.flagsText &&
            Reflect.get(row.base, '_prototype') === row.basePrototype &&
            this.#manager.prototypes.get(String(row.prototype)) === row.canonicalPrototype &&
            (!row.lease || row.lease.isCurrent()),
          'object source or allocation was superseded',
        )
    }
    const writes: OwnWrite[] = ordered.map(([id, entity]) => [entity, 'terrainWading', desired.get(id)!])
    const pending = prepareExactWrites(writes, guard, guard)
    let applied = false,
      finished = false
    return {
      preflightApply: () => {
        check(!finished && !applied, 'terrain restore was already used')
        guard()
        check(
          ownershipFlags === undefined ||
            readOwnershipTerrainFlags(ownershipFlags, this.#manager, registry).phase === 'before',
          'ownership terrain flags already applied',
        )
      },
      apply: () => {
        check(!finished && !applied, 'terrain restore was already used')
        check(this.#manager.entities === registry, 'pending registration must apply before terrain restoration')
        guard()
        check(
          ownershipFlags === undefined ||
            readOwnershipTerrainFlags(ownershipFlags, this.#manager, registry).phase === 'after',
          'ownership flags must apply before terrain restoration',
        )
        for (const row of identities) if (!row.lease) row.lease = this.#manager.captureEntityAllocation(row.raw)
        pending.apply()
        applied = true
      },
      preflightRollback: () => {
        if (applied) pending.preflight(true)
      },
      rollback: () => {
        if (applied) {
          pending.rollback()
          applied = false
        }
        finished = true
      },
      discard: () => {
        check(!applied, 'applied terrain state must roll back before disposal')
        finished = true
      },
    }
  }
  dispose(): void {
    this.#disposed = true
    this.#verifiedRegistry = null
  }
}
