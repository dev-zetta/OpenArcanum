import type { AuthorityEntity, AuthorityMap, AuthorityWorldScope } from './AuthorityTypes'

/** Loaded maps share one entity universe and retain their instances on return.
 * The active geometry changes; the world and actor ledgers do not. */
export function bindAuthorityWorld(
  maps: ReadonlyMap<string, AuthorityMap>,
  activeMap: AuthorityMap,
): AuthorityWorldScope {
  const entries = [...maps]
  if (
    !entries.length ||
    entries.length > 64 ||
    !entries.some(([, map]) => map === activeMap) ||
    entries.some(
      ([id, map]) => map.id !== id || map.entityManager !== activeMap.entityManager || map.authorityWorld !== undefined,
    )
  ) {
    throw new Error('Invalid authoritative world map registry')
  }
  const registry = new Map(entries)
  const scope: AuthorityWorldScope = { maps: registry, activeMap }
  for (const [, map] of entries)
    Object.defineProperty(map, 'authorityWorld', { value: scope, enumerable: false, configurable: true })
  return scope
}

export function enrollAuthorityWorldMap(
  maps: Map<string, AuthorityMap>,
  rootMap: AuthorityMap,
  targetMap: AuthorityMap,
  activate = true,
): AuthorityWorldScope {
  if (!targetMap.id || targetMap.entityManager !== rootMap.entityManager) {
    throw new Error('Invalid dynamic sub-map authority enrollment')
  }
  maps.set(targetMap.id, targetMap)
  const existing = rootMap.authorityWorld
  if (!existing) {
    return bindAuthorityWorld(maps, activate ? targetMap : rootMap)
  }
  ;(existing.maps as Map<string, AuthorityMap>).set(targetMap.id, targetMap)
  if (targetMap.authorityWorld !== existing) {
    Object.defineProperty(targetMap, 'authorityWorld', { value: existing, enumerable: false, configurable: true })
  }
  if (activate) {
    existing.activeMap = targetMap
  }
  return existing
}

export function authorityMaps(map: AuthorityMap): readonly AuthorityMap[] {
  return map.authorityWorld ? [...map.authorityWorld.maps.values()] : [map]
}
export function sameAuthorityWorld(map: AuthorityMap, candidate: AuthorityMap): boolean {
  return authorityMaps(map).includes(candidate)
}
export function activeAuthorityMap(map: AuthorityMap): AuthorityMap {
  return map.authorityWorld?.activeMap ?? map
}
export function authorityEntities(map: AuthorityMap): AuthorityEntity[] {
  const maps = new Set(authorityMaps(map))
  return [...map.entityManager.entities.values()].filter(entity => maps.has(entity.map))
}
export function authorityMapId(map: AuthorityMap): string | null {
  if (typeof map.id === 'string' && map.id.length) return map.id
  return null
}
