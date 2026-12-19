import {
  originalJumpExitId,
  type TravelProjection,
  type TravelRules,
  type TravelExitDefinition,
} from '../../shared/travel/Travel'
import type {
  PreparedScriptParticipant,
  ScriptObjectWrite,
  ScriptTravelWrite,
  ScriptTransactionDraft,
} from '../../shared/scripting/ScriptApi'
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import {
  position,
  samePosition,
  type ActorEntity,
  type AuthorityMap,
  type Position,
  type Transaction,
} from './AuthorityTypes'
import { preparePartyPlacement } from './AuthorityPartyPlacement'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import { assertOriginalJumpPointContent, type OriginalJumpPointContent } from './OriginalJumpPointContent'

function unavailable(message: string): never {
  throw Object.assign(new Error(message), { code: 'TRAVEL_UNAVAILABLE' })
}
/** Direct travel has the same publication boundary as ScriptEngine. Once
 * publication starts, delivery failures must never rewind committed placement. */
function completeTravel(participant: PreparedScriptParticipant): void {
  let started = false,
    publishing = false
  const errors: unknown[] = []
  try {
    participant.preflightApply?.()
    started = true
    participant.apply()
    publishing = true
    participant.publish?.()
  } catch (error) {
    errors.push(error)
    if (started && !publishing) {
      try {
        participant.preflightRollback?.()
        participant.rollback()
      } catch (cleanup) {
        errors.push(cleanup)
      }
    }
  } finally {
    try {
      participant.discard?.()
    } catch (cleanup) {
      errors.push(cleanup)
    }
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1)
    throw new AggregateError(errors, 'Travel failed and cleanup reported additional errors', { cause: errors[0] })
}
/** Single-actor travel uses the same checked placement primitive as world
 * restoration and future party transfers, without legacy event callbacks. */
export function prepareActorPlacement(actor: ActorEntity, destination: AuthorityMap, point: Position): Transaction {
  return preparePartyPlacement([{ entity: actor, destination, position: point }])
}
interface Options {
  activeMap(): AuthorityMap
  blocked(map: AuthorityMap, point: Position, pendingOff: Readonly<Record<string, boolean>>): boolean
  activate(map: AuthorityMap): Transaction
  canTravel(): boolean
  jumpPoints?: OriginalJumpPointContent | null
  preparePartyTravel?(
    map: AuthorityMap,
    point: Position,
    pendingOff: Readonly<Record<string, boolean>>,
    draft?: ScriptTransactionDraft,
  ): PreparedScriptParticipant
}
export interface OriginalJumpReservation {
  readonly id: string
  complete(): void
  cancel(): void
}
interface PendingOriginalJump {
  readonly id: string
  readonly source: AuthorityMap
  readonly base: ActorEntity['base']
  readonly location: ActorEntity['base']['location']
  readonly point: Position
  state: 'reserved' | 'completing' | 'finished'
}
/** Declared map identities resolve original numeric MapList keys exactly once.
 * Geometry and all world services remain loaded throughout the session. */
export default class AuthorityTravel {
  private readonly exits = new Map<string, TravelExitDefinition>()
  private readonly advertised: TravelExitDefinition[] = []
  private readonly jumpFailures = new Map<string, string>()
  private readonly originalExitIds = new Set<string>()
  private readonly jumpContent: OriginalJumpPointContent | null
  private readonly assertJumpBinding: () => void
  private pendingOriginalJump: PendingOriginalJump | null = null
  private disposed = false
  constructor(
    readonly rules: TravelRules,
    readonly maps: ReadonlyMap<string, AuthorityMap>,
    private readonly actor: ActorEntity,
    private readonly options: Options,
  ) {
    if (rules.maps.some(row => maps.get(row.id)?.id !== row.id) || maps.size !== rules.maps.length)
      unavailable('Travel maps do not match the loaded world')
    for (const exit of rules.exits) {
      for (const [mapId, point] of [
        [exit.mapId, exit.location],
        [exit.destinationMapId, exit.destination],
      ] as const) {
        const map = maps.get(mapId)!,
          tile = map.getTile(...point)
        if (!tile?.type || tile.blocked) unavailable(`Exit ${exit.id} requires loaded walkable geometry`)
      }
      this.exits.set(exit.id, exit)
      this.advertised.push(exit)
    }
    this.jumpContent = options.jumpPoints ?? null
    this.assertJumpBinding = this.jumpContent ? this.bindJumpPoints(this.jumpContent) : () => {}
  }
  private live(): void {
    if (this.disposed) unavailable('Travel service was disposed')
    this.assertJumpBinding()
  }
  private bindJumpPoints(content: OriginalJumpPointContent): () => void {
    assertOriginalJumpPointContent(content)
    if (
      content.maps.length !== this.rules.maps.length ||
      !this.rules.maps.every(row => content.map(row.id)?.mapListKey === row.mapListId)
    )
      unavailable('Jump-point source coverage differs from the declared travel world')
    const ecs = this.actor as unknown as Entity,
      bindingMap = this.actor.map,
      manager = bindingMap.entityManager as unknown as Manager
    if (
      !(ecs instanceof Entity) ||
      !(manager instanceof Manager) ||
      ecs.base.type !== 'Pc' ||
      !ecs.critter ||
      manager.gameEngine.options.headless !== true ||
      manager.systems.size !== 0
    )
      unavailable('Original jump points require the real controlled PC and headless Manager')
    const lease = manager.captureEntityAllocation(ecs),
      entries = [...this.maps],
      base = ecs.base,
      critter = ecs.critter,
      sourcePath = ecs.sourcePath,
      id = ecs.id,
      prototypeId = base.prototype,
      basePrototype = Reflect.get(base, '_prototype'),
      prototype = manager.prototypes.get(String(prototypeId))
    const guard = () => {
      if (
        !lease.isCurrent() ||
        ecs.manager !== manager ||
        ecs.id !== id ||
        ecs.sourcePath !== sourcePath ||
        ecs.base !== base ||
        ecs.critter !== critter ||
        base.type !== 'Pc' ||
        base.prototype !== prototypeId ||
        Reflect.get(base, '_prototype') !== basePrototype ||
        !prototype ||
        manager.prototypes.get(String(prototypeId)) !== prototype ||
        this.maps.size !== entries.length ||
        !entries.every(
          ([mapId, map]) =>
            this.maps.get(mapId) === map &&
            map.id === mapId &&
            map.entityManager === (manager as unknown) &&
            sameAuthorityWorld(bindingMap, map),
        ) ||
        this.maps.get(this.actor.map.id!) !== this.actor.map ||
        this.options.activeMap() !== this.actor.map
      )
        unavailable('Original jump-point player allocation or authority world was superseded')
    }
    guard()
    const geometry = (map: AuthorityMap | undefined, point: readonly [number, number]) => {
      if (!map || point[0] >= map.width * 64 || point[1] >= map.height * 64) return false
      const tile = map.getTile(point[0], point[1])
      return !!tile?.type && !tile.blocked
    }
    for (const source of content.maps) {
      const seen = new Set<string>(),
        map = this.maps.get(source.mapId)!
      for (const point of source.points) {
        const key = `${point.location[0]},${point.location[1]}`
        if (seen.has(key)) continue
        seen.add(key)
        if (
          this.rules.exits.some(
            exit => exit.mapId === source.mapId && samePosition(exit.location as Position, point.location as Position),
          )
        ) {
          unavailable('An authored exit conflicts with an original first-match jump point')
        }
        const jumpId = originalJumpExitId(source.runtimeMapId, point.index)
        if (this.exits.has(jumpId)) unavailable('An authored exit conflicts with an original jump-point identity')
        this.originalExitIds.add(jumpId)
        // JMP uses runtime IDs already. -1 is its current-map sentinel, whereas
        // SCR teleport operands use a MapList key and the separate value 4998.
        const destinationId =
          point.destinationRuntimeMapId === -1
            ? source.mapId
            : this.rules.maps.find(row => row.mapListId - 4999 === point.destinationRuntimeMapId)?.id
        const destination = destinationId ? this.maps.get(destinationId) : undefined
        if (!geometry(map, point.location) || !geometry(destination, point.destinationLocation)) {
          this.jumpFailures.set(
            jumpId,
            `Original jump ${jumpId} destination runtime map ${point.destinationRuntimeMapId} or its geometry is not loaded`,
          )
          continue
        }
        const exit: TravelExitDefinition = Object.freeze({
          id: jumpId,
          mapId: source.mapId,
          location: point.location,
          destinationMapId: destinationId!,
          destination: point.destinationLocation,
          activation: 'tile',
          label: `Travel to ${destinationId!.slice(0, 118)}`,
        })
        this.exits.set(jumpId, exit)
        this.advertised.push(exit)
      }
    }
    return guard
  }
  projection(): TravelProjection {
    this.live()
    return {
      mapIds: this.rules.maps.map(row => row.id),
      targets: this.advertised
        .filter(row => this.maps.get(row.mapId) === this.options.activeMap())
        .map(row => ({
          id: row.id,
          label: row.label,
          location: [...row.location],
          destinationMapId: row.destinationMapId,
        })),
    }
  }
  at(point: Position): TravelExitDefinition | null {
    this.live()
    const source = this.jumpContent?.lookup(this.options.activeMap().id!, point)
    if (source?.covered && source.point) {
      const id = originalJumpExitId(source.map.runtimeMapId, source.point.index),
        exit = this.exits.get(id)
      if (!exit) unavailable(this.jumpFailures.get(id) || 'Original jump-point destination is unavailable')
      return exit
    }
    return (
      this.rules.exits.find(
        row => this.maps.get(row.mapId) === this.options.activeMap() && samePosition(row.location as Position, point),
      ) || null
    )
  }
  isOriginalExit(id: string): boolean {
    this.live()
    return this.originalExitIds.has(id)
  }
  private assertOriginalReservation(pending: PendingOriginalJump): void {
    this.live()
    if (this.pendingOriginalJump !== pending || pending.state !== 'reserved')
      unavailable('Original jump reservation is no longer current')
    if (
      this.actor.map !== pending.source ||
      this.actor.base !== pending.base ||
      pending.base.location !== pending.location ||
      pending.location.x !== pending.point[0] ||
      pending.location.y !== pending.point[1]
    )
      unavailable('Original jump source pose changed before completion')
  }
  /** Reserve the first raw LOCATION match before source position callbacks.
   * Destination geometry and party formation are deliberately prepared only
   * by complete(), after those callbacks have committed. This is a modern
   * synchronous boundary, not the native pending teleport pump. */
  reserveOriginalJump(point: Position): OriginalJumpReservation | null {
    this.live()
    if (this.pendingOriginalJump) unavailable('An original PC jump arrival is already reserved')
    const source = this.options.activeMap(),
      found = this.jumpContent?.lookup(source.id!, point)
    if (!found?.covered || !found.point) return null
    if (!samePosition(position(this.actor), point))
      unavailable('Original jump reservation requires the completed source arrival')
    const pending: PendingOriginalJump = {
      id: originalJumpExitId(found.map.runtimeMapId, found.point.index),
      source,
      base: this.actor.base,
      location: this.actor.base.location,
      point: [point[0], point[1]],
      state: 'reserved',
    }
    this.pendingOriginalJump = pending
    return Object.freeze({
      id: pending.id,
      complete: () => {
        if (this.pendingOriginalJump !== pending || pending.state !== 'reserved')
          unavailable('Original jump reservation was consumed or cancelled')
        try {
          this.assertOriginalReservation(pending)
          pending.state = 'completing'
          const exit = this.exits.get(pending.id)
          if (!exit) unavailable(this.jumpFailures.get(pending.id) || 'Original jump-point destination is unavailable')
          completeTravel(this.prepareExit(exit))
        } finally {
          pending.state = 'finished'
          if (this.pendingOriginalJump === pending) this.pendingOriginalJump = null
        }
      },
      cancel: () => {
        pending.state = 'finished'
        if (this.pendingOriginalJump === pending) this.pendingOriginalJump = null
      },
    })
  }
  private prepareSuppressedTeleport(pending: PendingOriginalJump): PreparedScriptParticipant {
    this.assertOriginalReservation(pending)
    let state: 'prepared' | 'applied' | 'finished' = 'prepared'
    return {
      apply: () => {
        if (state !== 'prepared') unavailable('Stale or replayed suppressed teleport transaction')
        this.assertOriginalReservation(pending)
        state = 'applied'
      },
      preflightRollback: () => {
        if (state === 'applied') this.assertOriginalReservation(pending)
      },
      rollback: () => {
        if (state === 'applied') this.assertOriginalReservation(pending)
        state = 'finished'
      },
      discard: () => {
        state = 'finished'
      },
    }
  }
  target(id: string) {
    this.live()
    const exit = this.exits.get(id)
    return exit && this.maps.get(exit.mapId) === this.options.activeMap() ? exit : null
  }
  prepareExit(exit: TravelExitDefinition): PreparedScriptParticipant {
    if (this.target(exit.id) !== exit || !samePosition(position(this.actor), exit.location as Position))
      unavailable('Reach this exit tile before travelling')
    return this.prepare(
      { targetId: this.actor.id, mapId: exit.destinationMapId, location: exit.destination, coordinates: 'runtime' },
      {},
    )
  }
  prepareTeleports(
    writes: readonly ScriptTravelWrite[],
    objectWrites: readonly ScriptObjectWrite[],
    draft?: ScriptTransactionDraft,
  ): PreparedScriptParticipant {
    this.live()
    // Native first pending-PC request wins. Ignore later script requests before
    // applying this host's controlled-target/destination admission, while the
    // draft's unrelated writes and effects can still commit independently.
    if (this.pendingOriginalJump) return this.prepareSuppressedTeleport(this.pendingOriginalJump)
    if (writes.length !== 1) unavailable('Only one controlled-actor teleport is supported per script transaction')
    return this.prepare(writes[0], Object.fromEntries(objectWrites.map(row => [row.targetId, row.off])), draft)
  }
  private prepare(
    write: ScriptTravelWrite,
    pendingOff: Readonly<Record<string, boolean>>,
    draft?: ScriptTransactionDraft,
  ): PreparedScriptParticipant {
    this.live()
    if (write.targetId !== this.actor.id || this.actor.map !== this.options.activeMap() || !this.options.canTravel())
      unavailable('Only the available controlled actor can currently travel')
    const id =
      typeof write.mapId === 'number'
        ? write.mapId === 4998
          ? this.options.activeMap().id
          : this.rules.maps.find(row => row.mapListId === write.mapId)?.id
        : write.mapId
    const map = id ? this.maps.get(id) : undefined
    const point: Position =
      write.coordinates === 'original' ? [write.location[1], write.location[0]] : [...write.location]
    if (!map) unavailable('Travel destination is unavailable')
    if (this.options.preparePartyTravel) {
      const pending = this.options.preparePartyTravel(map, point, pendingOff, draft)
      return {
        apply: () => {
          this.live()
          pending.apply()
        },
        rollback: () => {
          this.live()
          pending.rollback()
        },
        ...(pending.rollbackBarrier ? { rollbackBarrier: true } : {}),
        ...(pending.preflightApply
          ? {
              preflightApply: () => {
                this.live()
                pending.preflightApply!()
              },
            }
          : {}),
        preflightRollback: () => {
          this.live()
          pending.preflightRollback?.()
        },
        ...(pending.publish ? { publish: () => pending.publish!() } : {}),
        ...(pending.discard ? { discard: () => pending.discard!() } : {}),
      }
    }
    if (this.options.blocked(map, point, pendingOff)) unavailable('Travel destination is unavailable or blocked')
    const placement = prepareActorPlacement(this.actor, map, point),
      activation = this.options.activate(map)
    const guard = () => this.live()
    let applied = false,
      finished = false
    return {
      apply() {
        guard()
        if (applied || finished) unavailable('Stale or replayed travel transaction')
        try {
          placement.apply()
          activation.apply()
          applied = true
        } catch (error) {
          finished = true
          activation.rollback()
          placement.rollback()
          throw error
        }
      },
      rollback() {
        guard()
        if (!applied) {
          finished = true
          return
        }
        activation.rollback()
        placement.rollback()
        applied = false
        finished = true
      },
    }
  }
  dispose(): void {
    this.disposed = true
    if (this.pendingOriginalJump) this.pendingOriginalJump.state = 'finished'
    this.pendingOriginalJump = null
  }
}
