import type DoorInteractions from './DoorInteractions'
import type { AuthorityMap, AuthorityEntity } from './AuthorityTypes'

/** Owned-module vision policy. This intentionally has no claim to retail
 * Perception, facing, lighting, invisibility or prowling semantics. Navigation
 * blockers (actors, crates and NoBlock) are independent of vision opacity. */
export function isAuthorityTileOpaque(
  map: AuthorityMap,
  doors: Pick<DoorInteractions, 'states'>,
  x: number,
  y: number,
): boolean {
  const tile = map.getTile(x, y)
  if (!tile?.type || tile.opaque === true) return true
  for (const type of ['Wall', 'Portal']) {
    const bucket = tile[type]
    if (!bucket || typeof bucket !== 'object') continue
    for (const entity of Object.values(bucket) as AuthorityEntity[]) {
      if (
        map.entityManager.entities.get(entity.id) !== entity ||
        entity.map !== map ||
        entity.base.type !== type ||
        entity.base.location.x !== x ||
        entity.base.location.y !== y ||
        entity.base.flags.hasAny(['Inventory', 'Destroyed']) ||
        (entity.scriptOff ?? entity.base.flags.has('Off'))
      )
        continue
      if (type === 'Wall') return true
      const door = doors.states.get(entity.sourcePath)
      // An unfamiliar portal is opaque until its visual/open-state contract
      // has been reviewed. Read authority state rather than client art frames.
      if (!door || door.entity !== entity || !door.artSupported || !door.open) return true
    }
  }
  return false
}
