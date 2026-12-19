// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import {
  captureAuthorityReferenceUniverse,
  readAuthorityReferenceUniverse,
  type AuthorityReferenceInitialWorld,
  type AuthorityReferenceUniverseMember,
} from './AuthorityReferenceUniverse'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import type { SourceGroundInsertion } from './AuthoritySourceGroundOrder'
import { readOriginalSourceHistory, type OriginalSourceHistory } from './OriginalSourceHistory'
import type { OriginalRuntimeInitialRows } from './OriginalRuntimeReferences'
import { readAuthorityEditorSpatialOrder, type AuthorityEditorSpatialOrder } from './AuthorityEditorSpatialOrder'
import OriginalStartingInventory from './OriginalStartingInventory'
import { originalStartingInventoryAllocationMember } from './OriginalStartingInventoryEcs'
import { sameAuthorityWorld } from './AuthorityWorldScope'

type Point = readonly [number, number]
export interface AuthorityInitialSpatialOrder {
  readonly profile: 'authority-initial-spatial-order-v1'
  readonly version: 1
  /** One synchronous final admission after startup and live references exist.
   * Success or failure consumes the capture; this is never a live scanner. */
  finish(
    references: AuthorityRuntimeReferences,
    startup?: OriginalStartingInventory | null,
  ): readonly SourceGroundInsertion[]
  dispose(): void
}
export interface AuthorityInitialSpatialOrderBase {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly player: Entity
  readonly initial: AuthorityReferenceInitialWorld
  readonly initialRows: OriginalRuntimeInitialRows
}
export type AuthorityInitialSpatialOrderOptions = AuthorityInitialSpatialOrderBase &
  (
    | { readonly history: OriginalSourceHistory; readonly editor?: never }
    | { readonly editor: AuthorityEditorSpatialOrder; readonly history?: never }
  )
interface Scope extends AuthorityInitialSpatialOrderBase {
  readonly history?: OriginalSourceHistory
  readonly editor?: AuthorityEditorSpatialOrder
  readonly mapRows: readonly {
    id: string
    map: AuthorityMap
    width: number
    height: number
    region: AuthorityMap['loadedSectorRegion']
    regionSignature: string
  }[]
  readonly members: ReadonlyMap<Entity, string>
  readonly lease: EntityAllocationLease
  readonly map: AuthorityMap
  readonly base: Entity['base']
  readonly location: Entity['base']['location']
  readonly offset: NonNullable<Entity['base']['offset']>
  readonly point: Point
  readonly sourceOffset: Point
  readonly flags: Entity['base']['flags']
  readonly flagNames: string
  readonly coverage: ReadonlySet<string>
}
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error(`Initial spatial order: ${detail}`), { code: 'UNSUPPORTED_INITIAL_SPATIAL_ORDER' })
}
const samePoint = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
const sectorKey = (mapId: string, point: Point) =>
  JSON.stringify([mapId, Math.floor(point[0] / 64), Math.floor(point[1] / 64)])
function pair(x: number, y: number, nonnegative = false): Point {
  check(
    [x, y].every(value => Number.isInteger(value) && value >= (nonnegative ? 0 : -0x80000000) && value <= 0x7fffffff),
    'exact signed32 pose or offset required',
  )
  return Object.freeze([x, y])
}
function members(options: AuthorityInitialSpatialOrderBase): readonly AuthorityReferenceUniverseMember[] {
  const universe = captureAuthorityReferenceUniverse({ initial: options.initial })
  try {
    return readAuthorityReferenceUniverse(universe, options.manager, options.manager.entities)
  } finally {
    universe.dispose()
  }
}
function current(scope: Scope): void {
  check(
    scope.manager.entities.get(scope.player.id) === scope.player &&
      scope.lease.isCurrent() &&
      scope.player.map === (scope.map as unknown) &&
      scope.player.base === scope.base &&
      scope.base.location === scope.location &&
      scope.base.offset === scope.offset &&
      samePoint(scope.point, [scope.location.x, scope.location.y]) &&
      samePoint(scope.sourceOffset, [scope.offset.x, scope.offset.y]) &&
      scope.base.flags === scope.flags &&
      JSON.stringify([...scope.flags].sort()) === scope.flagNames,
    'controlled acquisition pose, flags or allocation changed',
  )
  check(
    scope.maps.size === scope.mapRows.length &&
      scope.mapRows.every(
        row =>
          scope.maps.get(row.id) === row.map &&
          row.map.id === row.id &&
          row.map.entityManager === (scope.manager as unknown) &&
          row.map.width === row.width &&
          row.map.height === row.height &&
          row.map.loadedSectorRegion === row.region &&
          JSON.stringify(row.region) === row.regionSignature,
      ),
    'canonical source map geometry changed',
  )
  if (scope.history) readOriginalSourceHistory(scope.history, scope.initialRows, scope.manager)
  else {
    check(scope.editor, 'missing editor placement boundary')
    readAuthorityEditorSpatialOrder(scope.editor, scope.initialRows, scope.manager, scope.player)
  }
}
function insertion(scope: Scope, actor: Entity, loaded: boolean): SourceGroundInsertion {
  const point = pair(actor.base.location.x, actor.base.location.y, true),
    map = actor.map as unknown as AuthorityMap,
    mapId = map.id!
  check(
    scope.maps.get(mapId) === map && scope.coverage.has(sectorKey(mapId, point)),
    'acquisition lies outside complete source coverage',
  )
  return Object.freeze({
    actor: actor as unknown as AuthorityEntity,
    loaded: loaded ? Object.freeze({ mapId, location: point }) : null,
    find: Object.freeze({
      mapId,
      sector: Object.freeze([Math.floor(point[0] / 64), Math.floor(point[1] / 64)]) as Point,
    }),
  })
}
class InitialSpatialOrder implements AuthorityInitialSpatialOrder {
  readonly profile = 'authority-initial-spatial-order-v1' as const
  readonly version = 1 as const
  #scope: Scope | null
  constructor(scope: Scope) {
    this.#scope = scope
  }
  dispose(): void {
    this.#scope = null
  }
  finish(
    references: AuthorityRuntimeReferences,
    startup?: OriginalStartingInventory | null,
  ): readonly SourceGroundInsertion[] {
    const scope = this.#scope
    check(scope, 'capture was disposed or already consumed')
    this.#scope = null
    current(scope)
    check(
      references instanceof AuthorityRuntimeReferences && (!startup || startup instanceof OriginalStartingInventory),
      'genuine reference and startup services required',
    )
    const all = members(scope),
      snapshot = references.snapshot(),
      liveRows = snapshot.rows.filter(row => row.memberKey !== null)
    check(
      liveRows.length === all.length && liveRows.every(row => row.active),
      'reference table has a different initial execution universe',
    )
    const rows = new Map(liveRows.map(row => [row.memberKey, row])),
      acquired: { entity: Entity; ordinal: number; rejected: boolean; prototypeId: number; contentIdentity: string }[] =
        []
    for (const member of all) {
      const row = rows.get(member.key),
        handle = references.handleFor(member.entity as unknown as AuthorityEntity),
        execution = handle && references.resolve(handle)
      check(
        member.active &&
          row &&
          row.originKind === member.lineage.kind &&
          row.originKey === member.lineage.key &&
          row.sourceRowKey === (member.lineage.sourceRowKey ?? null) &&
          execution &&
          execution.entity === (member.entity as unknown) &&
          execution.key === row.key,
        'reference allocation or lineage differs from the captured initial world',
      )
      if (scope.members.has(member.entity)) {
        check(scope.members.get(member.entity) === member.key, 'initial allocation lineage changed')
        continue
      }
      check(member.lineage.kind === 'startup', 'unknown modern acquisition has no startup chronology')
      const proof = originalStartingInventoryAllocationMember(member.entity, scope.manager)
      check(
        proof && Number.isInteger(proof.ordinal) && proof.ordinal >= 0 && proof.ordinal <= 2,
        'startup acquisition has no genuine ordinal',
      )
      proof.assertCurrent()
      acquired.push({
        entity: member.entity,
        ordinal: proof.ordinal,
        rejected: proof.rejectedAtStartup,
        prototypeId: proof.prototypeId,
        contentIdentity: proof.contentIdentity,
      })
    }
    check(
      all.filter(member => scope.members.has(member.entity)).length === scope.members.size,
      'initial allocation was omitted',
    )
    const marker = startup?.snapshot() ?? null
    check(!startup || marker, 'declared startup has not completed')
    check(
      marker ? acquired.length === (marker.rejectedClothingId === null ? 2 : 3) : acquired.length === 0,
      'startup marker and acquired allocation count differ',
    )
    if (marker) {
      startup!.validateCheckpoint(marker)
      check(marker.contentIdentity === startup!.content.identity, 'startup content identity changed')
      acquired.sort((a, b) => a.ordinal - b.ordinal)
      const expected = [
        { id: marker.goldId, prototypeId: 9076, rejected: false },
        {
          id: marker.rejectedClothingId ?? marker.clothingId,
          prototypeId: 8069,
          rejected: marker.rejectedClothingId !== null,
        },
        ...(marker.rejectedClothingId === null ? [] : [{ id: marker.clothingId, prototypeId: 8130, rejected: false }]),
      ]
      acquired.forEach((row, index) => {
        const expectedRow = expected[index]!,
          actor = row.entity
        check(
          row.ordinal === index &&
            row.contentIdentity === marker.contentIdentity &&
            actor.sourcePath === expectedRow.id &&
            row.prototypeId === expectedRow.prototypeId &&
            row.rejected === expectedRow.rejected &&
            actor.base.prototype === row.prototypeId &&
            actor.base.type === (index === 0 ? 'Gold' : 'Armor') &&
            actor.map === (scope.map as unknown) &&
            samePoint(scope.point, [actor.base.location.x, actor.base.location.y]) &&
            actor.base.offset?.x === 0 &&
            actor.base.offset?.y === 0 &&
            actor.item?.parent === (row.rejected ? null : scope.player.sourcePath) &&
            JSON.stringify([...actor.base.flags].sort()) ===
              JSON.stringify(
                ['Flat', 'SeeThrough', 'ShootThrough', 'NoBlock', row.rejected ? 'Destroyed' : 'Inventory'].sort(),
              ),
          'startup creation order, initial ownership or pose changed',
        )
      })
    }
    current(scope)
    // This explicit modern acquisition policy starts after the certified
    // source baseline. Pickup removes only its own temporary loaded node and
    // leaves Find in creation order. A rejected suit's later drop reinserts it
    // before Destroy marking, which does not change this insertion key. These
    // final-array equivalents do not replay native startup hooks/bootstrap.
    return Object.freeze([
      insertion(scope, scope.player, true),
      ...acquired.map(row => insertion(scope, row.entity, row.rejected)),
    ])
  }
}
/** Capture once immediately after the controlled PC acquisition, BEFORE the
 * starter host allocates anything. Native history or a separately branded
 * observed editor boundary supplies the source order. A declared modern initial allocation has
 * reference provenance but no spatial chronology, so it is rejected here. */
export function captureAuthorityInitialSpatialOrder(
  options: AuthorityInitialSpatialOrderOptions,
): AuthorityInitialSpatialOrder {
  const { manager, maps, player } = options
  check(
    manager instanceof Manager &&
      manager.gameEngine.options.headless === true &&
      manager.systems.size === 0 &&
      maps instanceof Map &&
      !types.isProxy(maps) &&
      maps.size > 0 &&
      maps.size <= 64 &&
      player instanceof Entity &&
      player.manager === manager &&
      manager.entities.get(player.id) === player &&
      player.base.type === 'Pc',
    'genuine controlled authority world required',
  )
  const map = player.map as unknown as AuthorityMap
  check(
    maps.get(map.id!) === map && player.base.offset && !player.base.flags.hasAny(['Inventory', 'Destroyed']),
    'controlled acquisition must be a current ground PC with explicit offsets',
  )
  check(!!options.history !== !!options.editor, 'exactly one genuine initial placement boundary required')
  const boundary = options.history ?? options.editor!,
    history = options.history
      ? readOriginalSourceHistory(options.history, options.initialRows, manager)
      : readAuthorityEditorSpatialOrder(options.editor!, options.initialRows, manager, player),
    sourceKeys = new Set(boundary.objects.map(row => row.key)),
    seed = members(options),
    controlled = seed.filter(row => row.lineage.kind === 'controlled')
  check(
    controlled.length === 1 &&
      controlled[0]!.entity === player &&
      seed.every(
        row =>
          row.active &&
          (row.entity === player ||
            (row.lineage.kind === 'initial-source' && sourceKeys.has(row.lineage.sourceRowKey!))),
      ),
    'unknown initial-modern allocation or startup already began',
  )
  const mapRows = [...maps].map(([id, row]) => {
      check(
        row.id === id && row.entityManager === (manager as unknown) && sameAuthorityWorld(map, row),
        'canonical shared source map required',
      )
      return {
        id,
        map: row,
        width: row.width,
        height: row.height,
        region: row.loadedSectorRegion,
        regionSignature: JSON.stringify(row.loadedSectorRegion),
      }
    }),
    coverage = new Set(
      history.flatMap(row => row.sectors.map(sector => JSON.stringify([row.mapId, ...sector.sector]))),
    ),
    scope: Scope = {
      ...options,
      mapRows,
      members: new Map(seed.map(row => [row.entity, row.key])),
      lease: manager.captureEntityAllocation(player),
      map,
      base: player.base,
      location: player.base.location,
      offset: player.base.offset,
      point: pair(player.base.location.x, player.base.location.y, true),
      sourceOffset: pair(player.base.offset.x, player.base.offset.y),
      flags: player.base.flags,
      flagNames: JSON.stringify([...player.base.flags].sort()),
      coverage,
    }
  check(coverage.has(sectorKey(map.id!, scope.point)), 'controlled acquisition lies outside source coverage')
  return Object.freeze(new InitialSpatialOrder(scope))
}
