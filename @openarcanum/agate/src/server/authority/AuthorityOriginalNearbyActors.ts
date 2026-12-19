// SPDX-License-Identifier: GPL-3.0-or-later
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import { registryMapValues } from '../../shared/entity/OwnedRegistryGeneration'
import type { ScriptInvocation, ScriptObject, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityScripts from './AuthorityScripts'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder from './AuthoritySourceGroundOrder'
import { originalStockFixedVicinityBounds, originalStockTileInVicinity } from '../trade/OriginalStockVicinity'
import type { AuthorityEntity, AuthorityMap, Position } from './AuthorityTypes'

const assertQueryWorld = AuthorityScripts.prototype.assertCurrentQueryWorld
const assertGroundWorld = AuthoritySourceGroundOrder.prototype.assertWorld
const find = AuthoritySourceGroundOrder.prototype.queryFind
const readGround = AuthoritySourceGroundOrder.prototype.read
const groundRevision = AuthoritySourceGroundOrder.prototype.queryRevision
const referenceRevision = AuthorityRuntimeReferences.prototype.allocationRevision
const reviewPopulation = AuthorityRuntimeReferences.prototype.assertCurrentPopulation
const handleFor = AuthorityRuntimeReferences.prototype.handleFor
const allocationRow = AuthorityRuntimeReferences.prototype.allocationRow
const registryValues = registryMapValues
const mapGet = Map.prototype.get
const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1]
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value)
    throw Object.assign(new Error('Original nearby actors: ' + detail), { code: 'ORIGINAL_NEARBY_ACTORS_UNSUPPORTED' })
}
interface Options {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly player: AuthorityEntity
  readonly references: AuthorityRuntimeReferences
  readonly ground: AuthoritySourceGroundOrder
  readonly scripts: AuthorityScripts
}
/** 44B4E0 selectors8/9: Find order, PC/NPC mask0x18000, first100.
 * Geometry is the same explicit fixed1280x900 authority policy as stock refresh;
 * it does not claim to observe a retail window or a client camera. Current-world
 * reads only: prepared generated/restore registries and pending travel refuse.
 * Nothing is installed, and no native handle or source allocation is minted. */
export default class AuthorityOriginalNearbyActors {
  #options: Readonly<Options> | null
  #reading = false
  constructor(options: Options) {
    check(
      options.manager instanceof Manager &&
        options.scripts instanceof AuthorityScripts &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.ground instanceof AuthoritySourceGroundOrder,
      'genuine world owners required',
    )
    this.#options = Object.freeze({ ...options })
    assertGroundWorld.call(options.ground, options.manager, options.maps, options.references)
  }
  /** Identity pairing only; actual queries retain their complete live guards. */
  assertBindings(
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    player: AuthorityEntity,
    references: AuthorityRuntimeReferences,
    scripts: AuthorityScripts,
    ground: AuthoritySourceGroundOrder,
  ): void {
    const o = this.#options
    check(
      o &&
        o.manager === manager &&
        o.maps === maps &&
        o.player === player &&
        o.references === references &&
        o.scripts === scripts &&
        o.ground === ground,
      'foreign nearby world owner',
    )
    assertGroundWorld.call(o.ground, manager, maps, references)
  }
  select(
    selector: number,
    invocation: Readonly<ScriptInvocation>,
    draft: ScriptTransactionDraft,
  ): readonly ScriptObject[] {
    return this.#query(selector, invocation, false, draft)
  }
  /** 0044B1F0's mask0x8000 query around the invocation triggerer. Type15 is
   * selected before any result limit; filtering selector8's first100 is wrong.
   * NULL/missing centers remain unsupported until native LOCATION is closed. */
  firstPcAround(aroundId: string | null | undefined, draft: ScriptTransactionDraft): ScriptObject | null {
    return this.#query(8, aroundId, true, draft)[0] ?? null
  }
  #query(
    selector: number,
    input: Readonly<ScriptInvocation> | string | null | undefined,
    firstPc: boolean,
    draft: ScriptTransactionDraft,
  ): readonly ScriptObject[] {
    return draft.guard(() => {
      const o = this.#options
      check(o && !this.#reading, 'disposed or reentrant query')
      check(selector === 8 || selector === 9, 'only selectors8/9 are admitted')
      this.#reading = true
      try {
        const engine = o.scripts.engine,
          registry = o.manager.entities
        const current = () => {
          check(
            this.#options === o && o.scripts.engine === engine && o.manager.entities === registry,
            'query world changed',
          )
          assertQueryWorld.call(o.scripts, o.player, draft)
          assertGroundWorld.call(o.ground, o.manager, o.maps, o.references)
        }
        current()
        reviewPopulation.call(o.references)
        const refBefore = referenceRevision.call(o.references),
          groundBefore = groundRevision.call(o.ground)
        const id = firstPc ? (input as string | null | undefined) : (input as Readonly<ScriptInvocation>).attacheeId
        if (id === null || id === undefined) {
          check(!firstPc, 'first-PC query requires a non-NULL center')
          current()
          return Object.freeze([])
        }
        check(typeof id === 'string' && id.length > 0, 'invalid attachee identity')
        const matches = [...registryValues(registry)].filter(actor => actor.id === id || actor.sourcePath === id)
        check(matches.length <= 1, 'ambiguous attachee allocation')
        if (!matches.length) {
          check(!firstPc, 'first-PC query center has no current allocation')
          current()
          return Object.freeze([])
        }
        const attachee = matches[0]! as unknown as AuthorityEntity,
          handle = handleFor.call(o.references, attachee)
        check(handle, 'attachee has no current native allocation')
        const centerRow = readGround.call(o.ground, handle),
          member = allocationRow.call(o.references, handle)
        check(
          member?.actor === attachee && member.row.active && member.row.key === centerRow.key,
          'attachee allocation changed',
        )
        const poseFor = (actor: AuthorityEntity, actorId: string) => {
          const pose = draft.stationaryObjectPose(actorId)
          if (actor === o.player && o.player.sourcePath !== actorId) {
            // Engine.object keeps requested IDs exact. Until the whole host has
            // canonical alias cells, neither PC alias may hide a draft change.
            const alias = draft.stationaryObjectPose(o.player.sourcePath)
            check(
              alias.mapId === pose.mapId &&
                same(alias.location, pose.location) &&
                draft.objectIsOff(actorId) === draft.objectIsOff(o.player.sourcePath),
              'PC source alias draft prefix differs',
            )
          }
          return pose
        }
        const centerId = attachee === o.player ? o.player.id : attachee.sourcePath,
          center = poseFor(attachee, centerId),
          map = mapGet.call(o.maps, center.mapId) as AuthorityMap | undefined
        check(
          map &&
            (map.entityManager as unknown) === o.manager &&
            attachee.map === map &&
            centerRow.pose.mapId === center.mapId &&
            same(centerRow.pose.location, center.location),
          'attachee pose or map differs from current Find world',
        )
        const limits: Position = [map.width * 64, map.height * 64],
          bounds = originalStockFixedVicinityBounds(center.location, limits)
        const result: ScriptObject[] = [],
          seen = new Set<string>(),
          witnesses: (() => void)[] = []
        const centerWitness = () => {
          const next = poseFor(attachee, centerId)
          check(next.mapId === center.mapId && same(next.location, center.location), 'attachee draft pose changed')
          check(allocationRow.call(o.references, handle)?.actor === attachee, 'attachee allocation was retired')
        }
        if (bounds) {
          // Native4D0090 visits raw LOCATION high-axis rows before low-axis
          // columns. Runtime coordinates are [high,low], hence x then y here.
          const x1 = Math.floor(bounds.x1 / 64),
            x2 = Math.floor(bounds.x2 / 64),
            y1 = Math.floor(bounds.y1 / 64),
            y2 = Math.floor(bounds.y2 / 64)
          check((x2 - x1 + 1) * (y2 - y1 + 1) <= 9, 'vicinity exceeds bounded native rectangle')
          for (let x = x1; x <= x2; x++)
            for (let y = y1; y <= y2; y++) {
              for (const item of find.call(o.ground, { mapId: center.mapId, sector: [x, y] })) {
                const row = readGround.call(o.ground, item)
                if (row.facts.type !== 15 && (firstPc || row.facts.type !== 16)) continue
                const entry = allocationRow.call(o.references, item),
                  actor = entry?.actor
                check(
                  actor &&
                    entry.row.active &&
                    entry.row.key === row.key &&
                    entry.row.incarnation === row.incarnation &&
                    actor.map === map &&
                    entry.row.typeId === row.facts.type,
                  'Find actor has no exact executable allocation',
                )
                const actorId = actor === o.player ? o.player.id : actor.sourcePath,
                  pose = poseFor(actor, actorId),
                  off = draft.objectIsOff(actorId)
                check(
                  pose.mapId === row.pose.mapId && same(pose.location, row.pose.location),
                  'pending actor pose differs from current Find membership',
                )
                check(!seen.has(actorId), 'duplicate actor in Find rectangle')
                seen.add(actorId)
                witnesses.push(() => {
                  const next = poseFor(actor, actorId)
                  check(
                    next.mapId === pose.mapId &&
                      same(next.location, pose.location) &&
                      draft.objectIsOff(actorId) === off,
                    'actor draft prefix changed during query',
                  )
                  const live = allocationRow.call(o.references, item)
                  check(
                    live?.actor === actor && live.row.key === row.key && live.row.incarnation === row.incarnation,
                    'Find actor allocation was superseded',
                  )
                })
                // 440B40's Find path also excludes Inventory. Dead/unconscious,
                // NAME, visibility and rendering do not filter this native list.
                if ((row.facts.baseFlags & 0x1001) !== 0 || off || !originalStockTileInVicinity(pose.location, bounds))
                  continue
                if (result.length < (firstPc ? 1 : 100))
                  result.push(
                    Object.freeze({
                      id: actorId,
                      type: row.facts.type === 15 ? 'Pc' : 'Npc',
                      prototype: entry.row.prototypeId,
                      mapId: center.mapId,
                      location: Object.freeze([...pose.location]) as Position,
                    }),
                  )
              }
            }
        }
        // No query approval is cached. Fresh reference/ground generations and
        // every reached draft pose/Off witness are checked again before return.
        for (const witness of witnesses) witness()
        centerWitness()
        reviewPopulation.call(o.references)
        current()
        check(
          referenceRevision.call(o.references) === refBefore && groundRevision.call(o.ground) === groundBefore,
          'Find or allocation generation changed during query',
        )
        return Object.freeze(result)
      } finally {
        this.#reading = false
      }
    })
  }
  dispose(): void {
    check(!this.#reading, 'dispose during query')
    this.#options = null
  }
}

const nearbyBindings = AuthorityOriginalNearbyActors.prototype.assertBindings,
  nearbyBindingsApply = Reflect.apply
export function assertAuthorityOriginalNearbyActorsBindings(
  owner: AuthorityOriginalNearbyActors,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  player: AuthorityEntity,
  references: AuthorityRuntimeReferences,
  scripts: AuthorityScripts,
  ground: AuthoritySourceGroundOrder,
): void {
  nearbyBindingsApply(nearbyBindings, owner, [manager, maps, player, references, scripts, ground])
}
