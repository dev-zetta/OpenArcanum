import Location from '../../shared/Location'
import type AuthorityScripts from './AuthorityScripts'
import {
  failure,
  near,
  position,
  samePosition,
  type ActorEntity,
  type PendingUse,
  type Position,
  type PreparedUse,
  type Outcome,
} from './AuthorityTypes'
/** Scenery Use hooks (including original stairs) have no invented default
 * action. Their script must explicitly suppress the scenery default. */
export default class ScriptUseInteractions {
  constructor(private readonly scripts: AuthorityScripts) {}
  snapshots() {
    return this.scripts.useObjects().map(entity => ({
      id: entity.sourcePath,
      kind: 'script',
      label: 'Use',
      location: position(entity),
      usable: true,
    }))
  }
  has(id: string) {
    return this.scripts.useObjects().some(entity => entity.sourcePath === id)
  }
  prepare(id: string, actor: ActorEntity): Outcome<PreparedUse> {
    const entity = this.scripts.useObjects().find(entity => entity.sourcePath === id && entity.map === actor.map)
    if (!entity) return failure('UNKNOWN_TARGET', 'No supported visible scripted object has that identity')
    const location = position(entity),
      origin = position(actor)
    let path: Position[] | undefined = near(origin, location) ? [origin] : undefined
    if (!path)
      for (const point of [
        [location[0] - 1, location[1]],
        [location[0], location[1] - 1],
        [location[0], location[1] + 1],
        [location[0] + 1, location[1]],
      ] as Position[]) {
        const route = actor.map.pathFind
          .findPath(actor.base.location, new Location(point))
          .map((row): Position => [row.x, row.y])
        if (route.length && (!path || route.length < path.length)) path = route
      }
    return path
      ? { path, pending: { targetId: id, entity, location } }
      : failure('NO_PATH', 'No walkable path reaches the scripted object')
  }
  validate(pending: PendingUse, actor: ActorEntity) {
    return (
      this.scripts.useObjects().includes(pending.entity) &&
      pending.entity.map === actor.map &&
      samePosition(position(pending.entity), pending.location) &&
      near(position(actor), pending.location)
    )
  }
}
