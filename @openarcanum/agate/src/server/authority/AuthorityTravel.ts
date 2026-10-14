import Location from '../../shared/Location'
import type { TravelProjection, TravelRules, TravelExitDefinition } from '../../shared/travel/Travel'
import type { ScriptObjectWrite, ScriptTravelWrite } from '../../shared/scripting/ScriptApi'
import { failure, position, samePosition, type ActorEntity, type AuthorityMap, type OwnWrite, type Position, type Transaction } from './AuthorityTypes'
import { prepareOwnWrites } from './InventoryOwnership'

function unavailable(message: string): never { throw Object.assign(new Error(message), { code: 'TRAVEL_UNAVAILABLE' }) }
interface SectorRegistry { entities: Map<string, unknown> }
interface PlacementMap extends AuthorityMap { getSectorFromLocation?(location: Location): SectorRegistry | null | undefined }
/** Stage occupancy, sector membership and the same actor's location without
 * emitting legacy renderer hooks in the middle of an authoritative commit. */
export function prepareActorPlacement(actor: ActorEntity, destination: AuthorityMap, point: Position): Transaction {
  const source = actor.map, origin = position(actor), sourceTile = source.getTile(...origin), targetTile = destination.getTile(...point)
  if (!sourceTile?.Pc || sourceTile.Pc[actor.id] !== actor || !targetTile?.type) unavailable('Actor occupancy or destination geometry changed')
  if (source === destination && samePosition(origin, point)) return { apply() {}, rollback() {} }
  if (targetTile.Pc?.[actor.id]) unavailable('Actor already occupies the destination')
  const sourcePlayers = { ...sourceTile.Pc }; delete sourcePlayers[actor.id]
  const targetPlayers = { ...targetTile.Pc, [actor.id]: actor }
  const writes: OwnWrite[] = [[sourceTile, 'Pc', sourcePlayers], [targetTile, 'Pc', targetPlayers],
    [actor, 'map', destination], [actor.base.location, 'x', point[0]], [actor.base.location, 'y', point[1]]]
  const sourceSector = (source as PlacementMap).getSectorFromLocation?.(new Location(origin))
  const targetSector = (destination as PlacementMap).getSectorFromLocation?.(new Location(point))
  if (sourceSector && targetSector && sourceSector !== targetSector) {
    if (sourceSector.entities.get(actor.id) !== actor || targetSector.entities.has(actor.id)) unavailable('Actor sector membership changed')
    const from = new Map(sourceSector.entities), to = new Map(targetSector.entities)
    from.delete(actor.id); to.set(actor.id, actor)
    writes.push([sourceSector, 'entities', from], [targetSector, 'entities', to])
  }
  return prepareOwnWrites(writes)
}
interface Options {
  activeMap(): AuthorityMap
  blocked(map: AuthorityMap, point: Position, pendingOff: Readonly<Record<string, boolean>>): boolean
  activate(map: AuthorityMap): Transaction
  canTravel(): boolean
}
/** Declared map identities resolve original numeric MapList keys exactly once.
 * Geometry and all world services remain loaded throughout the session. */
export default class AuthorityTravel {
  private readonly exits = new Map<string, TravelExitDefinition>()
  constructor(readonly rules: TravelRules, readonly maps: ReadonlyMap<string, AuthorityMap>, private readonly actor: ActorEntity, private readonly options: Options) {
    if (rules.maps.some(row => maps.get(row.id)?.id !== row.id) || maps.size !== rules.maps.length) unavailable('Travel maps do not match the loaded world')
    for (const exit of rules.exits) {
      for (const [mapId, point] of [[exit.mapId, exit.location], [exit.destinationMapId, exit.destination]] as const) {
        const map = maps.get(mapId)!, tile = map.getTile(...point)
        if (!tile?.type || tile.blocked) unavailable(`Exit ${exit.id} requires loaded walkable geometry`)
      }
      this.exits.set(exit.id, exit)
    }
  }
  projection(): TravelProjection {
    return { mapIds: this.rules.maps.map(row => row.id), targets: this.rules.exits.filter(row => this.maps.get(row.mapId) === this.options.activeMap())
      .map(row => ({ id: row.id, label: row.label, location: [...row.location], destinationMapId: row.destinationMapId })) }
  }
  at(point: Position): TravelExitDefinition | null {
    return this.rules.exits.find(row => this.maps.get(row.mapId) === this.options.activeMap() && samePosition(row.location as Position, point)) || null
  }
  target(id: string) {
    const exit = this.exits.get(id)
    return exit && this.maps.get(exit.mapId) === this.options.activeMap() ? exit : null
  }
  prepareExit(exit: TravelExitDefinition): Transaction {
    if (this.target(exit.id) !== exit || !samePosition(position(this.actor), exit.location as Position)) unavailable('Reach this exit tile before travelling')
    return this.prepare({ targetId: this.actor.id, mapId: exit.destinationMapId, location: exit.destination, coordinates: 'runtime' }, {})
  }
  prepareTeleports(writes: readonly ScriptTravelWrite[], objectWrites: readonly ScriptObjectWrite[]): Transaction {
    if (writes.length !== 1) unavailable('Only one controlled-actor teleport is supported per script transaction')
    return this.prepare(writes[0], Object.fromEntries(objectWrites.map(row => [row.targetId, row.off])))
  }
  private prepare(write: ScriptTravelWrite, pendingOff: Readonly<Record<string, boolean>>): Transaction {
    if (write.targetId !== this.actor.id || this.actor.map !== this.options.activeMap() || !this.options.canTravel()) unavailable('Only the available controlled actor can currently travel')
    const id = typeof write.mapId === 'number' ? write.mapId === 4998 ? this.options.activeMap().id :
      this.rules.maps.find(row => row.mapListId === write.mapId)?.id : write.mapId
    const map = id ? this.maps.get(id) : undefined
    const point: Position = write.coordinates === 'original' ? [write.location[1], write.location[0]] : [...write.location]
    if (!map || this.options.blocked(map, point, pendingOff)) unavailable('Travel destination is unavailable or blocked')
    const placement = prepareActorPlacement(this.actor, map, point), activation = this.options.activate(map)
    return { apply() { try { placement.apply(); activation.apply() } catch (error) { activation.rollback(); placement.rollback(); throw error } },
      rollback() { activation.rollback(); placement.rollback() } }
  }
}
