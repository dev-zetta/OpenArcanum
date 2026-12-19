// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import Prototype from '../../shared/entity/Prototype'
import { Entity as NativeEntityTypes } from '../../shared/entity/Enums'
import Flags from '../../shared/Flags'
import { effectiveWading } from '../../shared/entity/EntityTerrain'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesWorld,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import {
  assertOriginalPositionTerrainContent,
  type OriginalPositionTerrainContent,
} from './OriginalPositionTerrainContent'

export interface PreparedPositionTerrain extends PreparedScriptParticipant {
  readonly changed: boolean
}
interface Binding {
  readonly content: OriginalPositionTerrainContent
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly entries: readonly (readonly [string, AuthorityMap])[]
  readonly manager: Manager
  readonly player: AuthorityEntity
  readonly playerLease: EntityAllocationLease
  readonly playerBase: AuthorityEntity['base']
  readonly playerBasePrototype: unknown
  readonly playerPrototypeId: number
  readonly playerPrototype: unknown
  readonly bindingMap: AuthorityMap
  readonly epochs: WeakMap<object, number>
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value)
    throw Object.assign(new Error(`Original position terrain: ${detail}`), {
      code: 'UNSUPPORTED_ORIGINAL_POSITION_TERRAIN',
    })
}
function point(value: unknown): readonly [number, number] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype,
    'plain captured location required',
  )
  check(
    Reflect.ownKeys(value).length === 3 && Object.getOwnPropertyDescriptor(value, 'length')?.value === 2,
    'exact captured location required',
  )
  const coordinates = [0, 1].map(index => {
    const field = Object.getOwnPropertyDescriptor(value, String(index))
    check(
      field &&
        Object.hasOwn(field, 'value') &&
        Number.isSafeInteger(field.value) &&
        field.value >= 0 &&
        field.value <= 0x7fffffff,
      'captured location data coordinates required',
    )
    return field.value as number
  })
  return Object.freeze(coordinates) as unknown as readonly [number, number]
}
function flagValues(flags: Flags): readonly string[] {
  const values = [...flags]
  check(
    values.length <= 256 && values.every(value => typeof value === 'string') && new Set(values).size === values.length,
    'invalid Base flags',
  )
  return Object.freeze(values)
}
function sameFlags(flags: Flags, expected: readonly string[]): boolean {
  const values = flagValues(flags)
  return values.length === expected.length && values.every((value, index) => value === expected[index])
}
const sameDescriptor = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean =>
  a === undefined || b === undefined
    ? a === b
    : a.value === b.value &&
      a.get === b.get &&
      a.set === b.set &&
      a.writable === b.writable &&
      a.configurable === b.configurable &&
      a.enumerable === b.enumerable
function live(binding: Binding): void {
  check(
    binding.manager.gameEngine.options.headless === true && binding.manager.systems.size === 0,
    'headless authority world required',
  )
  check(
    binding.playerLease.isCurrent() &&
      binding.player.base === binding.playerBase &&
      binding.player.base.type === 'Pc' &&
      binding.player.base.prototype === binding.playerPrototypeId &&
      Reflect.get(binding.player.base, '_prototype') === binding.playerBasePrototype &&
      binding.manager.prototypes.get(String(binding.playerPrototypeId)) === binding.playerPrototype,
    'controlled player allocation was superseded',
  )
  check(
    binding.maps.size === binding.entries.length &&
      binding.entries.every(
        ([id, map]) =>
          binding.maps.get(id) === map &&
          map.id === id &&
          map.entityManager === (binding.manager as unknown) &&
          sameAuthorityWorld(binding.bindingMap, map),
      ),
    'canonical world map registry changed',
  )
  check(
    binding.maps.get(binding.player.map.id!) === binding.player.map &&
      sameAuthorityWorld(binding.bindingMap, binding.player.map),
    'controlled player left its authority world',
  )
}
/** Exact effective Wading refresh at a registered object's captured position.
 * Terrain metadata bit2 is the shared byte-backed 004D71A0/004EBB30 result.
 * The instance override preserves imported Base.flags as a source baseline.
 * Native444270 performs this before its Pc/Npc-only tile-script gate. Other
 * native types therefore use the same Base-only terrain operation; this grants
 * no broader gameplay component, persistence, public wire or type32 admission.
 * This is not a movement permission or water-walking policy. */
export default class AuthorityPositionTerrain {
  #binding: Binding | null
  readonly #identity: string
  constructor(options: {
    content: OriginalPositionTerrainContent
    maps: ReadonlyMap<string, AuthorityMap>
    manager: Manager
    player: AuthorityEntity
    sources?: OriginalGroundSources
  }) {
    assertOriginalPositionTerrainContent(options.content)
    check(
      options.manager instanceof Manager && options.player instanceof Entity && options.player.base.type === 'Pc',
      'real Manager and controlled PC required',
    )
    const entries = [...options.maps]
    check(
      entries.length > 0 &&
        entries.length <= 64 &&
        new Set(entries.map(row => row[1])).size === entries.length &&
        entries.every(
          ([id, map]) =>
            typeof id === 'string' &&
            id.length > 0 &&
            map.id === id &&
            map.entityManager === (options.manager as unknown),
        ),
      'canonical map registry required',
    )
    check(
      options.maps.get(options.player.map.id!) === options.player.map,
      'controlled PC belongs to another map registry',
    )
    const binding: Binding = {
      content: options.content,
      maps: options.maps,
      entries,
      manager: options.manager,
      player: options.player,
      playerLease: options.manager.captureEntityAllocation(options.player as unknown as Entity),
      playerBase: options.player.base,
      playerBasePrototype: Reflect.get(options.player.base, '_prototype'),
      playerPrototypeId: options.player.base.prototype,
      playerPrototype: options.manager.prototypes.get(String(options.player.base.prototype)),
      bindingMap: options.player.map,
      epochs: new WeakMap(),
    }
    check(binding.playerPrototype, 'controlled player prototype is unavailable')
    live(binding)
    for (const sector of options.content.sectors)
      check(options.maps.has(sector.mapId), 'terrain sector map is not in the authority world')
    if (options.sources) {
      assertOriginalGroundSources(options.sources)
      assertOriginalGroundSourcesWorld(options.sources, [
        ...options.manager.entities.values(),
      ] as unknown as AuthorityEntity[])
      const expected = options.sources.maps.flatMap(map =>
        map.scriptSectors.map(sector => ({ mapId: map.mapId, sector })),
      )
      check(
        expected.length === options.content.sectors.length &&
          expected.every(row =>
            options.content.sectors.some(
              sector =>
                sector.mapId === row.mapId &&
                sector.sectorSourceEntry === row.sector.sourceEntry &&
                sector.sectorSha256 === row.sector.sourceSha256 &&
                sector.sector.x === row.sector.sector.x &&
                sector.sector.y === row.sector.sector.y,
            ),
          ),
        'terrain SEC coverage differs from admitted source sectors',
      )
    }
    this.#identity = options.content.identity
    this.#binding = binding
  }
  get identity(): string {
    return this.#identity
  }
  #live(): Binding {
    const binding = this.#binding
    check(binding, 'disposed')
    live(binding)
    return binding
  }
  prepareRefresh(actor: AuthorityEntity, capturedLocation: readonly [number, number]): PreparedPositionTerrain {
    const binding = this.#live(),
      location = point(capturedLocation),
      ecs = actor as unknown as Entity
    check(
      ecs instanceof Entity && NativeEntityTypes.enums.some(type => type.key === actor.base?.type),
      'registered native Entity type required',
    )
    const isCritter = actor.base.type === 'Pc' || actor.base.type === 'Npc'
    check(!isCritter || ecs.critter, 'PC or NPC Critter component required')
    const lease = binding.manager.captureEntityAllocation(ecs),
      id = actor.id,
      sourcePath = actor.sourcePath,
      map = actor.map,
      mapId = map.id!,
      base = ecs.base,
      basePrototype = Reflect.get(base, '_prototype'),
      critter = isCritter ? ecs.critter : undefined,
      critterPrototype = critter ? Reflect.get(critter, '_prototype') : undefined,
      prototypeId = base.prototype,
      prototype = binding.manager.prototypes.get(String(prototypeId)),
      type = base.type,
      pose = base.location,
      flags = base.flags,
      epoch = binding.epochs.get(ecs) ?? 0
    check(
      flags instanceof Flags &&
        Number.isSafeInteger(prototypeId) &&
        prototypeId > 0 &&
        prototypeId <= 0xffffffff &&
        prototype instanceof Prototype &&
        prototype.manager === binding.manager &&
        prototype.base?.prototype === prototypeId,
      'canonical Base and prototype required',
    )
    const canonicalBase = prototype.base
    const sourceFlags = flagValues(flags),
      before = Object.getOwnPropertyDescriptor(ecs, 'terrainWading')
    check(
      before === undefined
        ? ecs.terrainWading === undefined
        : Object.hasOwn(before, 'value') && (before.value === undefined || typeof before.value === 'boolean'),
      'own instance Wading data required',
    )
    const beforeWading = effectiveWading(ecs)
    const identity = () => {
      check(
        this.#live() === binding &&
          lease.isCurrent() &&
          ecs.manager === binding.manager &&
          actor.id === id &&
          actor.sourcePath === sourcePath &&
          actor.map === map &&
          map.id === mapId &&
          binding.maps.get(mapId) === map &&
          sameAuthorityWorld(binding.bindingMap, map) &&
          ecs.base === base &&
          Reflect.get(base, '_prototype') === basePrototype &&
          base.type === type &&
          base.prototype === prototypeId &&
          binding.manager.prototypes.get(String(prototypeId)) === prototype &&
          prototype.manager === binding.manager &&
          prototype.base === canonicalBase &&
          canonicalBase.prototype === prototypeId &&
          (!isCritter || (ecs.critter === critter && Reflect.get(critter!, '_prototype') === critterPrototype)) &&
          base.location === pose &&
          pose.x === location[0] &&
          pose.y === location[1] &&
          base.flags === flags,
        'prepared object allocation, pose or component was superseded',
      )
    }
    identity()
    // DisallowWading is independent of source coverage and preserves a stale
    // Wading bit exactly; do not even query a missing map/sector in this branch.
    const wet = sourceFlags.includes('DisallowWading')
      ? beforeWading
      : binding.content.terrainAt(mapId, location).wading
    const changed = wet !== beforeWading
    check(
      !changed || (before ? before.configurable && before.writable : Object.isExtensible(ecs)),
      'instance Wading state is not reversibly writable',
    )
    const after = changed
      ? { value: wet, writable: true, configurable: true, enumerable: before?.enumerable ?? true }
      : before
    let state: 'prepared' | 'applied' | 'rolled-back' | 'discarded' = 'prepared',
      appliedEpoch = epoch
    const guard = (expected: PropertyDescriptor | undefined, expectedEpoch: number) => {
      identity()
      check(
        (binding.epochs.get(ecs) ?? 0) === expectedEpoch &&
          sameFlags(flags, sourceFlags) &&
          sameDescriptor(Object.getOwnPropertyDescriptor(ecs, 'terrainWading'), expected),
        'prepared terrain Wading or source Base flags were superseded',
      )
    }
    guard(before, epoch)
    return Object.freeze({
      changed,
      apply: () => {
        check(state === 'prepared', 'position participant is not pending')
        guard(before, epoch)
        if (changed) Object.defineProperty(ecs, 'terrainWading', after!)
        appliedEpoch = epoch + 1
        binding.epochs.set(ecs, appliedEpoch)
        state = 'applied'
      },
      preflightRollback: () => {
        if (state === 'applied') guard(after, appliedEpoch)
      },
      rollback: () => {
        if (state !== 'applied') return
        guard(after, appliedEpoch)
        if (changed) {
          if (before) Object.defineProperty(ecs, 'terrainWading', before)
          else delete ecs.terrainWading
        }
        binding.epochs.set(ecs, appliedEpoch + 1)
        state = 'rolled-back'
      },
      discard: () => {
        if (state === 'prepared' || state === 'rolled-back') state = 'discarded'
      },
    })
  }
  dispose(): void {
    this.#binding = null
  }
}
