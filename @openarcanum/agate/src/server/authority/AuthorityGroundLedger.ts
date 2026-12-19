// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { readOwnedRegistryGenerationMetadata } from '../../shared/entity/OwnedRegistryGeneration'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { OwnershipTransaction } from './InventoryOwnership'
import {
  insertOriginalGroundObject,
  originalGroundObjectOrderKey,
  queryOriginalLoadedGroundObjects,
  type OriginalGroundOrderObject,
} from './OriginalGroundObjectOrder'

export interface AuthorityGroundTile {
  readonly mapId: string
  readonly location: readonly [number, number]
}
export interface AuthorityGroundSector {
  readonly mapId: string
  readonly sector: readonly [number, number]
}
export type AuthorityGroundEvent =
  | { readonly kind: 'loaded-insert' | 'loaded-move'; readonly id: string; readonly tile: AuthorityGroundTile }
  | { readonly kind: 'loaded-unlink'; readonly id: string }
  | { readonly kind: 'find-attach' | 'find-relocate'; readonly id: string; readonly sector: AuthorityGroundSector }
  | { readonly kind: 'find-detach'; readonly id: string }
export interface AuthorityGroundResolveContext {
  readonly token?: object
  readonly registry?: ReadonlyMap<string, Entity>
  readonly phase: 'candidate' | 'live'
}
export interface AuthorityGroundResolved {
  readonly entity: AuthorityEntity
  readonly facts: OriginalGroundOrderObject
  readonly pose: AuthorityGroundTile
  /** An allocation/source witness, valid after synchronous draft preparation. */
  assertCurrent(): void
}
export interface AuthorityGroundInitializer {
  readonly profile: 'owned-explicit-history-v1'
  readonly identity: string
  readonly loadedSectors: readonly AuthorityGroundSector[]
  readonly events: readonly AuthorityGroundEvent[]
  /** Review the explicit owned initializer, never derive membership from ECS. */
  assertCurrent(): void
}
export interface AuthorityGroundLedgerOptions {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  resolve(id: string, context: AuthorityGroundResolveContext): AuthorityGroundResolved | null
  readonly initializer: AuthorityGroundInitializer
}
export interface AuthorityGroundLedgerSnapshot {
  readonly format: 'openarcanum-authority-ground-ledger'
  readonly version: 1
  readonly profile: 'owned-explicit-history-v1'
  readonly identity: string
  readonly loadedSectors: readonly AuthorityGroundSector[]
  readonly loaded: readonly { readonly tile: AuthorityGroundTile; readonly ids: readonly string[] }[]
  readonly find: readonly { readonly sector: AuthorityGroundSector; readonly ids: readonly string[] }[]
}

export interface AuthorityGroundMembership {
  readonly loaded: AuthorityGroundTile | null
  readonly find: AuthorityGroundSector | null
}

const LIMIT = 200000,
  SECTORS = 65536,
  EVENTS = 400000,
  SECTOR_SIZE = 64
const TYPE_NAMES = [
  'Wall',
  'Portal',
  'Container',
  'Scenery',
  'Projectile',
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
  'Pc',
  'Npc',
  'Trap',
]
function fail(detail: string): never {
  throw new Error(`Authority ground ledger: ${detail}`)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function id(value: unknown): asserts value is string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 2048 && !/[\x00-\x1f\x7f]/.test(value),
    'invalid stable identity',
  )
}
function record(value: unknown): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain data record required',
  )
}
function own(value: object, key: PropertyKey): unknown {
  const field = Object.getOwnPropertyDescriptor(value, key)
  check(field && Object.hasOwn(field, 'value'), 'own data fields required')
  return field.value
}
function keys(value: object, expected: readonly string[]): void {
  const actual = Reflect.ownKeys(value)
  check(
    actual.length === expected.length && actual.every(key => typeof key === 'string' && expected.includes(key)),
    'unexpected data fields',
  )
}
function array(value: unknown, limit: number): readonly unknown[] {
  check(
    Array.isArray(value) && !types.isProxy(value) && Object.getPrototypeOf(value) === Array.prototype,
    'plain dense array required',
  )
  const length = own(value, 'length')
  check(
    typeof length === 'number' && length <= limit && Reflect.ownKeys(value).length === length + 1,
    'bounded dense array required',
  )
  for (let n = 0; n < length; n++) own(value, String(n))
  return value
}
function pair(value: unknown): readonly [number, number] {
  const point = array(value, 2)
  check(point.length === 2, 'coordinate pair required')
  const x = own(point, '0'),
    y = own(point, '1')
  check(Number.isSafeInteger(x) && Number.isSafeInteger(y), 'integer coordinates required')
  return Object.freeze([x as number, y as number])
}
const tileKey = (tile: AuthorityGroundTile): string => JSON.stringify([tile.mapId, ...tile.location])
const sectorKey = (sector: AuthorityGroundSector): string => JSON.stringify([sector.mapId, ...sector.sector])
const sectorAt = (tile: AuthorityGroundTile): AuthorityGroundSector => ({
  mapId: tile.mapId,
  sector: [Math.floor(tile.location[0] / SECTOR_SIZE), Math.floor(tile.location[1] / SECTOR_SIZE)],
})
const sameTile = (a: AuthorityGroundTile, b: AuthorityGroundTile): boolean => tileKey(a) === tileKey(b)
const sameSector = (a: AuthorityGroundSector, b: AuthorityGroundSector): boolean => sectorKey(a) === sectorKey(b)
function registry(value: ReadonlyMap<string, Entity>): ReadonlyMap<string, Entity> {
  const owned = readOwnedRegistryGenerationMetadata(value)
  if (owned) {
    check(owned.size <= LIMIT, 'bounded real entity registry required')
    return value
  }
  check(value instanceof Map && !types.isProxy(value) && value.size <= LIMIT, 'bounded real entity registry required')
  return value
}
interface Witness {
  readonly entity: Entity
  readonly runtimeId: string
  readonly sourceId: string
  readonly assertIdentity: () => void
}
interface LedgerState {
  readonly loaded: Map<string, readonly string[]>
  readonly tiles: Map<string, AuthorityGroundTile>
  readonly find: Map<string, readonly string[]>
  readonly sectors: Map<string, AuthorityGroundSector>
  readonly known: Map<string, Witness>
}
interface Captured {
  readonly witness: Witness
  readonly facts: OriginalGroundOrderObject
  readonly pose: AuthorityGroundTile
}
interface Candidate {
  readonly base: LedgerState
  state: LedgerState
  status: 'open' | 'sealed' | 'applied' | 'closed' | 'failed'
  readonly token: object
}
function empty(): LedgerState {
  return { loaded: new Map(), tiles: new Map(), find: new Map(), sectors: new Map(), known: new Map() }
}
function copy(state: LedgerState): LedgerState {
  return {
    loaded: new Map(state.loaded),
    tiles: new Map(state.tiles),
    find: new Map(state.find),
    sectors: new Map(state.sectors),
    known: new Map(state.known),
  }
}
function active(state: LedgerState): Set<string> {
  return new Set([...state.tiles.keys(), ...state.sectors.keys()])
}
function sameFacts(a: OriginalGroundOrderObject, b: OriginalGroundOrderObject): boolean {
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.baseFlags === b.baseFlags &&
    a.currentArtId === b.currentArtId &&
    a.sceneryFlags === b.sceneryFlags &&
    a.screenOffset[0] === b.screenOffset[0] &&
    a.screenOffset[1] === b.screenOffset[1]
  )
}

/** World-owned link history. Initial membership is reviewed explicit content;
 * neither physical pose, flags, ownership nor a source census creates links.
 * The host writes physical pose/registries before apply(). Rollback restores
 * only this ledger, before the host rewinds its own physical participants. */
export default class AuthorityGroundLedger {
  #state: LedgerState = empty()
  #scopes = new WeakMap<object, Candidate>()
  #retired = new WeakSet<object>()
  #pending = new Set<Candidate>()
  #disposed = false
  readonly #manager: Manager
  readonly #maps: ReadonlyMap<string, AuthorityMap>
  readonly #world: (() => void)[] = []
  readonly #resolve: AuthorityGroundLedgerOptions['resolve']
  readonly #identity: string
  readonly #coverage = new Map<string, AuthorityGroundSector>()

  constructor(options: AuthorityGroundLedgerOptions) {
    check(
      options?.manager instanceof Manager &&
        options.manager.gameEngine.options.headless === true &&
        options.manager.systems.size === 0,
      'headless authoritative Manager required',
    )
    this.#manager = options.manager
    this.#maps = options.maps
    this.#resolve = options.resolve
    check(
      typeof this.#resolve === 'function' && this.#maps && this.#maps.size > 0 && this.#maps.size <= 256,
      'bounded world and resolver required',
    )
    const maps = [...this.#maps]
    for (const [mapId, map] of maps) {
      id(mapId)
      check(
        map &&
          map.id === mapId &&
          map.entityManager === this.#manager &&
          Number.isSafeInteger(map.width) &&
          map.width > 0 &&
          Number.isSafeInteger(map.height) &&
          map.height > 0,
        'invalid bound map',
      )
      const width = map.width,
        height = map.height,
        lookup = map.getTile
      this.#world.push(() =>
        check(
          this.#maps.size === maps.length &&
            this.#maps.get(mapId) === map &&
            map.id === mapId &&
            map.entityManager === this.#manager &&
            map.width === width &&
            map.height === height &&
            map.getTile === lookup,
          'world map allocation changed',
        ),
      )
    }
    const initializer = options.initializer
    check(
      initializer?.profile === 'owned-explicit-history-v1' && typeof initializer.assertCurrent === 'function',
      'reviewed explicit owned history required',
    )
    id(initializer.identity)
    this.#identity = initializer.identity
    initializer.assertCurrent()
    for (const input of array(initializer.loadedSectors, SECTORS)) {
      const sector = this.#sector(input)
      check(!this.#coverage.has(sectorKey(sector)), 'duplicate loaded sector coverage')
      this.#coverage.set(sectorKey(sector), sector)
    }
    const scope: Candidate = { base: this.#state, state: copy(this.#state), status: 'open', token: {} }
    for (const event of array(initializer.events, EVENTS)) this.#event(scope, event, 'live')
    this.#validate(scope.state, { phase: 'live' })
    initializer.assertCurrent()
    this.#state = scope.state
  }

  #check(): void {
    check(!this.#disposed, 'disposed')
    check(
      this.#manager.gameEngine.options.headless === true && this.#manager.systems.size === 0,
      'authoritative Manager changed',
    )
    for (const validate of this.#world) validate()
  }
  #tile(input: unknown): AuthorityGroundTile {
    record(input)
    keys(input, ['mapId', 'location'])
    const mapId = own(input, 'mapId')
    id(mapId)
    const location = pair(own(input, 'location')),
      map = this.#maps.get(mapId)
    // GameMap dimensions count sectors; object LOCATION counts tiles.
    check(
      map &&
        location[0] >= 0 &&
        location[1] >= 0 &&
        location[0] < map.width * SECTOR_SIZE &&
        location[1] < map.height * SECTOR_SIZE,
      'tile outside bound world',
    )
    return Object.freeze({ mapId, location })
  }
  #sector(input: unknown): AuthorityGroundSector {
    record(input)
    keys(input, ['mapId', 'sector'])
    const mapId = own(input, 'mapId')
    id(mapId)
    const sector = pair(own(input, 'sector')),
      map = this.#maps.get(mapId)
    check(
      map && sector[0] >= 0 && sector[1] >= 0 && sector[0] < map.width && sector[1] < map.height,
      'sector outside bound world',
    )
    return Object.freeze({ mapId, sector })
  }
  #covered(tile: AuthorityGroundTile): void {
    check(this.#coverage.has(sectorKey(sectorAt(tile))), 'tile is outside reviewed loaded sectors')
  }
  #facts(input: OriginalGroundOrderObject, sourceId: string): OriginalGroundOrderObject {
    record(input)
    const screenOffset = pair(own(input, 'screenOffset'))
    const value = {
      id: own(input, 'id'),
      type: own(input, 'type'),
      baseFlags: own(input, 'baseFlags'),
      screenOffset,
      currentArtId: own(input, 'currentArtId'),
      ...(Object.hasOwn(input, 'sceneryFlags') ? { sceneryFlags: own(input, 'sceneryFlags') } : {}),
    } as OriginalGroundOrderObject
    check(value.id === sourceId, 'resolved ordering identity differs')
    originalGroundObjectOrderKey(value)
    return Object.freeze(value)
  }
  #capture(sourceId: string, context: AuthorityGroundResolveContext, old?: Witness): Captured {
    id(sourceId)
    const resolved = this.#resolve(sourceId, context)
    check(resolved && typeof resolved.assertCurrent === 'function', 'unresolved object allocation')
    resolved.assertCurrent()
    const entity = resolved.entity as unknown as Entity,
      pose = this.#tile(resolved.pose),
      facts = this.#facts(resolved.facts, sourceId)
    check(
      entity instanceof Entity &&
        entity.manager === this.#manager &&
        entity.sourcePath === sourceId &&
        typeof entity.id === 'string' &&
        entity.base &&
        entity.base.type === TYPE_NAMES[facts.type] &&
        Number.isSafeInteger(entity.base.prototype),
      'invalid resolved entity allocation',
    )
    const members = context.registry ?? this.#manager.entities,
      installed = members.get(entity.id)
    check(
      installed === entity || (context.phase === 'candidate' && !context.registry && installed === undefined),
      'object not in exact entity registry',
    )
    if (context.phase === 'live')
      check(
        entity.map === this.#maps.get(pose.mapId) &&
          entity.base.location.x === pose.location[0] &&
          entity.base.location.y === pose.location[1],
        'live physical pose differs',
      )
    if (old) {
      old.assertIdentity()
      check(old.entity === entity, 'stable identity rebound to another allocation')
      return { witness: old, pose, facts }
    }
    const runtimeId = entity.id,
      base = entity.base,
      type = base.type,
      prototypeId = base.prototype,
      prototype = this.#manager.prototypes.get(String(prototypeId)),
      tokens = entity.components,
      constructors = [...tokens],
      components = constructors.map(token => {
        const name = Entity.componentToName(token),
          value = Reflect.get(entity, name)
        return {
          name,
          value,
          prototype: value && typeof value === 'object' ? Reflect.get(value, '_prototype') : undefined,
        }
      })
    check(
      prototype &&
        prototype.manager === this.#manager &&
        prototype.base.prototype === prototypeId &&
        constructors.length > 0 &&
        constructors.length <= 32,
      'canonical prototype and components required',
    )
    const review = resolved.assertCurrent.bind(resolved),
      prototypeBase = prototype.base,
      prototypeTokens = prototype.components,
      prototypeConstructors = [...prototypeTokens],
      prototypeComponents = prototypeConstructors.map(token => {
        const name = Entity.componentToName(token)
        return { name, value: Reflect.get(prototype, name) }
      })
    const assertIdentity = () => {
      review()
      check(
        entity.manager === this.#manager &&
          entity.id === runtimeId &&
          entity.sourcePath === sourceId &&
          entity.base === base &&
          base.type === type &&
          base.prototype === prototypeId &&
          this.#manager.prototypes.get(String(prototypeId)) === prototype &&
          prototype.manager === this.#manager &&
          prototype.base === prototypeBase &&
          prototypeBase.prototype === prototypeId &&
          prototype.components === prototypeTokens &&
          prototypeTokens.length === prototypeConstructors.length &&
          prototypeTokens.every((token, index) => token === prototypeConstructors[index]) &&
          prototypeComponents.every(row => Reflect.get(prototype, row.name) === row.value) &&
          entity.components === tokens &&
          tokens.length === constructors.length &&
          tokens.every((token, index) => token === constructors[index]) &&
          components.every(row => {
            const value = Reflect.get(entity, row.name)
            return (
              value === row.value &&
              (!value || typeof value !== 'object' || Reflect.get(value, '_prototype') === row.prototype)
            )
          }),
        'object allocation witness changed',
      )
    }
    assertIdentity()
    return { witness: { entity, runtimeId, sourceId, assertIdentity }, pose, facts }
  }
  #scope(token: object, create = false): Candidate {
    check(token && typeof token === 'object' && !types.isProxy(token), 'opaque transaction token required')
    check(!this.#retired.has(token), 'stale or sealed ground transaction')
    let scope = this.#scopes.get(token)
    if (!scope && create) {
      check(this.#pending.size < 256, 'too many pending ground transactions')
      scope = { base: this.#state, state: copy(this.#state), status: 'open', token }
      this.#scopes.set(token, scope)
      this.#pending.add(scope)
    }
    check(scope && scope.base === this.#state && scope.status === 'open', 'stale or sealed ground transaction')
    return scope
  }
  #event(scope: Candidate, input: unknown, phase: 'live' | 'candidate'): void {
    record(input)
    const kind = own(input, 'kind'),
      sourceId = own(input, 'id')
    id(sourceId)
    check(
      ['loaded-insert', 'loaded-move', 'loaded-unlink', 'find-attach', 'find-relocate', 'find-detach'].includes(
        kind as string,
      ),
      'unknown link event',
    )
    keys(input, [
      'kind',
      'id',
      ...(['loaded-insert', 'loaded-move'].includes(kind as string)
        ? ['tile']
        : ['find-attach', 'find-relocate'].includes(kind as string)
          ? ['sector']
          : []),
    ])
    const next = scope.state,
      capture = this.#capture(
        sourceId,
        { phase, ...(phase === 'candidate' ? { token: scope.token } : {}) },
        next.known.get(sourceId),
      )
    check(next.known.has(sourceId) || next.known.size < LIMIT, 'object witness limit exceeded')
    next.known.set(sourceId, capture.witness)
    if (kind === 'loaded-insert' || kind === 'loaded-move') {
      const tile = this.#tile(own(input, 'tile'))
      this.#covered(tile)
      const before = next.tiles.get(sourceId)
      check(
        kind === 'loaded-move' ? before : !before,
        kind === 'loaded-move' ? 'loaded move requires existing membership' : 'duplicate loaded membership',
      )
      if (before) this.#unlinkLoaded(next, sourceId, before)
      const bucket = (next.loaded.get(tileKey(tile)) ?? []).map(
        other =>
          this.#capture(
            other,
            { phase, ...(phase === 'candidate' ? { token: scope.token } : {}) },
            next.known.get(other),
          ).facts,
      )
      const inserted = insertOriginalGroundObject(bucket, capture.facts)
      next.loaded.set(tileKey(tile), Object.freeze(inserted.map(row => row.id)))
      next.tiles.set(sourceId, tile)
    } else if (kind === 'loaded-unlink') {
      const tile = next.tiles.get(sourceId)
      check(tile, 'loaded unlink requires existing membership')
      this.#unlinkLoaded(next, sourceId, tile)
    } else if (kind === 'find-attach' || kind === 'find-relocate') {
      const sector = this.#sector(own(input, 'sector')),
        before = next.sectors.get(sourceId)
      check(
        kind === 'find-relocate' ? before : !before,
        kind === 'find-relocate' ? 'Find relocation requires existing membership' : 'duplicate Find membership',
      )
      if (before && sameSector(before, sector)) return
      if (before) this.#unlinkFind(next, sourceId, before)
      const prior = next.find.get(sectorKey(sector)) ?? []
      check(prior.length < 4096, 'Find bucket exceeds admission bound')
      next.find.set(sectorKey(sector), Object.freeze([sourceId, ...prior]))
      next.sectors.set(sourceId, sector)
    } else {
      const sector = next.sectors.get(sourceId)
      check(sector, 'Find detach requires existing membership')
      this.#unlinkFind(next, sourceId, sector)
    }
  }
  #unlinkLoaded(state: LedgerState, sourceId: string, tile: AuthorityGroundTile): void {
    const key = tileKey(tile),
      next = state.loaded.get(key)!.filter(id => id !== sourceId)
    if (next.length) state.loaded.set(key, Object.freeze(next))
    else state.loaded.delete(key)
    state.tiles.delete(sourceId)
  }
  #unlinkFind(state: LedgerState, sourceId: string, sector: AuthorityGroundSector): void {
    const key = sectorKey(sector),
      next = state.find.get(key)!.filter(id => id !== sourceId)
    if (next.length) state.find.set(key, Object.freeze(next))
    else state.find.delete(key)
    state.sectors.delete(sourceId)
  }
  #validate(state: LedgerState, context: AuthorityGroundResolveContext): Map<string, Captured> {
    this.#check()
    const values = new Map<string, Captured>()
    for (const sourceId of active(state)) {
      const value = this.#capture(sourceId, context, state.known.get(sourceId)),
        tile = state.tiles.get(sourceId),
        sector = state.sectors.get(sourceId)
      if (tile) check(sameTile(tile, value.pose), 'loaded link differs from final physical pose')
      if (sector) check(sameSector(sector, sectorAt(value.pose)), 'Find link differs from final physical sector')
      values.set(sourceId, value)
    }
    return values
  }

  stage(token: object, event: AuthorityGroundEvent): void {
    this.#check()
    const scope = this.#scope(token, true)
    try {
      this.#event(scope, event, 'candidate')
    } catch (error) {
      scope.status = 'failed'
      this.#pending.delete(scope)
      throw error
    }
  }
  membership(sourceId: string, token?: object): AuthorityGroundMembership {
    this.#check()
    id(sourceId)
    const state = token === undefined ? this.#state : this.#scope(token, true).state
    if (state.tiles.has(sourceId) || state.sectors.has(sourceId))
      this.#capture(
        sourceId,
        token === undefined ? { phase: 'live' } : { phase: 'candidate', token },
        state.known.get(sourceId),
      )
    return Object.freeze({ loaded: state.tiles.get(sourceId) ?? null, find: state.sectors.get(sourceId) ?? null })
  }
  queryLoaded(input: AuthorityGroundTile, typeMask: number, exclusionMask: number, token?: object): readonly string[] {
    this.#check()
    const tile = this.#tile(input)
    this.#covered(tile)
    const state = token === undefined ? this.#state : this.#scope(token, true).state,
      context: AuthorityGroundResolveContext = token === undefined ? { phase: 'live' } : { phase: 'candidate', token }
    const rows = (state.loaded.get(tileKey(tile)) ?? []).map(sourceId => {
      const value = this.#capture(sourceId, context, state.known.get(sourceId))
      check(sameTile(tile, value.pose), 'loaded link differs from physical pose')
      return value.facts
    })
    return queryOriginalLoadedGroundObjects(rows, typeMask, exclusionMask)
  }
  findIds(input: AuthorityGroundSector, token?: object): readonly string[] {
    this.#check()
    const sector = this.#sector(input),
      state = token === undefined ? this.#state : this.#scope(token, true).state
    const context: AuthorityGroundResolveContext =
      token === undefined ? { phase: 'live' } : { phase: 'candidate', token }
    const ids = state.find.get(sectorKey(sector)) ?? []
    for (const sourceId of ids)
      check(
        sameSector(sector, sectorAt(this.#capture(sourceId, context, state.known.get(sourceId)).pose)),
        'Find link differs from physical sector',
      )
    return Object.freeze([...ids])
  }
  validateCurrent(): void {
    this.#validate(this.#state, { phase: 'live' })
  }

  /** Seal against the exact registry the host will install. preflight(false)
   * runs before physical writes; apply() checks only the FINAL physical world.
   * preflight(true) precedes all rollback writes; rollback() rewinds no ECS. */
  prepare(token: object, candidateRegistry: ReadonlyMap<string, Entity>): OwnershipTransaction {
    this.#check()
    const scope = this.#scope(token, true),
      candidate = registry(candidateRegistry),
      entries = [...candidate],
      baseline = this.#state,
      beforeRegistry = registry(this.#manager.entities),
      beforeEntries = [...beforeRegistry]
    this.#validate(baseline, { phase: 'live' })
    const expected = this.#validate(scope.state, { phase: 'candidate', token, registry: candidate })
    scope.status = 'sealed'
    const exactRegistry = () =>
      check(
        candidate.size === entries.length &&
          [...candidate].every(([key, entity], index) => key === entries[index][0] && entity === entries[index][1]),
        'sealed candidate registry changed',
      )
    const candidateLive = () => {
      check(this.#manager.entities === candidate, 'sealed candidate registry is not installed')
      const actual = this.#validate(scope.state, { phase: 'live', registry: candidate })
      for (const [sourceId, value] of expected)
        check(sameFacts(value.facts, actual.get(sourceId)!.facts), 'candidate ordering facts changed before commit')
    }
    const preflight = (after: boolean) => {
      this.#check()
      exactRegistry()
      check(
        scope.status === (after ? 'applied' : 'sealed') && this.#state === (after ? scope.state : baseline),
        'ground transaction was superseded',
      )
      if (after) candidateLive()
      else {
        check(
          this.#manager.entities === beforeRegistry &&
            beforeRegistry.size === beforeEntries.length &&
            [...beforeRegistry].every(
              ([key, entity], index) => key === beforeEntries[index][0] && entity === beforeEntries[index][1],
            ),
          'baseline entity registry changed',
        )
        this.#validate(baseline, { phase: 'live' })
      }
    }
    return Object.freeze({
      preflight,
      apply: () => {
        this.#check()
        exactRegistry()
        check(scope.status === 'sealed' && this.#state === baseline, 'ground transaction was superseded')
        candidateLive()
        this.#state = scope.state
        scope.status = 'applied'
        this.#pending.delete(scope)
      },
      rollback: () => {
        this.#check()
        if (scope.status === 'applied') {
          check(this.#state === scope.state, 'ground rollback was superseded')
          this.#state = baseline
        } else check(scope.status === 'sealed', 'ground transaction is terminal')
        scope.status = 'closed'
        this.#pending.delete(scope)
        this.#scopes.delete(token)
        this.#retired.add(token)
      },
    })
  }
  discard(token: object): void {
    this.#check()
    const scope = this.#scopes.get(token)
    if (!scope) return
    // Publication releases a used handle without rewinding installed history.
    // A published/closed handle can no longer authorize rollback.
    scope.status = 'closed'
    this.#pending.delete(scope)
    this.#scopes.delete(token)
    this.#retired.add(token)
  }

  snapshot(): AuthorityGroundLedgerSnapshot {
    this.validateCurrent()
    const loaded = [...this.#state.loaded]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, ids]) => Object.freeze({ tile: this.#state.tiles.get(ids[0])!, ids: Object.freeze([...ids]) }))
    const find = [...this.#state.find]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, ids]) => Object.freeze({ sector: this.#state.sectors.get(ids[0])!, ids: Object.freeze([...ids]) }))
    return Object.freeze({
      format: 'openarcanum-authority-ground-ledger',
      version: 1,
      profile: 'owned-explicit-history-v1',
      identity: this.#identity,
      loadedSectors: Object.freeze([...this.#coverage.values()]),
      loaded: Object.freeze(loaded),
      find: Object.freeze(find),
    })
  }

  /** Restore the saved links directly, never replay their current order as an
   * insertion history (Wall/Portal/UnderAll insertion is not a total sort). */
  prepareRestore(
    input: AuthorityGroundLedgerSnapshot,
    candidateRegistry: ReadonlyMap<string, Entity>,
    token: object = {},
  ): OwnershipTransaction {
    this.#check()
    check(!this.#scopes.has(token) && !this.#retired.has(token), 'restore requires a fresh transaction token')
    record(input)
    keys(input, ['format', 'version', 'profile', 'identity', 'loadedSectors', 'loaded', 'find'])
    check(
      own(input, 'format') === 'openarcanum-authority-ground-ledger' &&
        own(input, 'version') === 1 &&
        own(input, 'profile') === 'owned-explicit-history-v1' &&
        own(input, 'identity') === this.#identity,
      'incompatible ground snapshot',
    )
    const coverage = new Set<string>()
    for (const row of array(own(input, 'loadedSectors'), SECTORS)) {
      const value = sectorKey(this.#sector(row))
      check(!coverage.has(value) && this.#coverage.has(value), 'snapshot sector coverage differs')
      coverage.add(value)
    }
    check(coverage.size === this.#coverage.size, 'snapshot sector coverage differs')
    const scope = this.#scope(token, true),
      restored = empty()
    // Retain prior allocation witnesses across complete unlink/relink cycles.
    for (const [sourceId, witness] of this.#state.known) restored.known.set(sourceId, witness)
    try {
      for (const kind of ['loaded', 'find'] as const)
        for (const row of array(own(input, kind), LIMIT)) {
          record(row)
          keys(row, [kind === 'loaded' ? 'tile' : 'sector', 'ids'])
          const address = kind === 'loaded' ? this.#tile(own(row, 'tile')) : this.#sector(own(row, 'sector'))
          if (kind === 'loaded') this.#covered(address as AuthorityGroundTile)
          const bucket = kind === 'loaded' ? restored.loaded : restored.find,
            key =
              kind === 'loaded' ? tileKey(address as AuthorityGroundTile) : sectorKey(address as AuthorityGroundSector)
          check(!bucket.has(key), 'duplicate snapshot bucket')
          const ids: string[] = []
          for (const sourceId of array(own(row, 'ids'), 4096)) {
            id(sourceId)
            const membership = kind === 'loaded' ? restored.tiles : restored.sectors
            check(
              !membership.has(sourceId) && (restored.known.has(sourceId) || restored.known.size < LIMIT),
              'duplicate or excessive snapshot membership',
            )
            const captured = this.#capture(
              sourceId,
              { phase: 'candidate', token, registry: candidateRegistry },
              restored.known.get(sourceId),
            )
            restored.known.set(sourceId, captured.witness)
            if (kind === 'loaded') restored.tiles.set(sourceId, address as AuthorityGroundTile)
            else restored.sectors.set(sourceId, address as AuthorityGroundSector)
            ids.push(sourceId)
          }
          check(ids.length > 0, 'empty snapshot bucket')
          bucket.set(key, Object.freeze(ids))
        }
      scope.state = restored
      return this.prepare(token, candidateRegistry)
    } catch (error) {
      scope.status = 'failed'
      this.#pending.delete(scope)
      throw error
    }
  }
  dispose(): void {
    if (this.#disposed) return
    this.#disposed = true
    for (const scope of this.#pending) scope.status = 'closed'
    this.#pending.clear()
    this.#scopes = new WeakMap()
    this.#retired = new WeakSet()
    this.#state = empty()
    this.#coverage.clear()
    this.#world.length = 0
  }
}

export { AuthorityGroundLedger }
