// SPDX-License-Identifier: GPL-3.0-or-later
import Location from '../../shared/Location'

export const AUTHORITY_INTEREST_PROFILE = 'approved-interest-regions-v1' as const
export const AUTHORITY_INTEREST_REGION_WIDTH = 1280 as const
export const AUTHORITY_INTEREST_REGION_HEIGHT = 900 as const
export interface AuthorityInterestActorPose {
  readonly actorId: string
  readonly mapId: string
  readonly location: readonly [number, number]
}
export interface AuthorityInterestRegion {
  readonly x: number
  readonly y: number
  readonly width: typeof AUTHORITY_INTEREST_REGION_WIDTH
  readonly height: typeof AUTHORITY_INTEREST_REGION_HEIGHT
}
function invalid(detail: string): never {
  throw Object.assign(new Error(`Authority interest regions: ${detail}`), {
    code: 'UNSUPPORTED_AUTHORITY_INTEREST_REGIONS',
  })
}
const identity = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value)
const coordinate = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= 0x7fffffff
function plainPose(value: unknown): value is AuthorityInterestActorPose {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    return false
  const keys = Reflect.ownKeys(value)
  if (
    keys.length !== 3 ||
    !['actorId', 'mapId', 'location'].every(
      key => keys.includes(key) && Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'),
    )
  )
    return false
  const pose = value as AuthorityInterestActorPose,
    point = pose.location
  return (
    identity(pose.actorId) &&
    identity(pose.mapId) &&
    Array.isArray(point) &&
    point.length === 2 &&
    Reflect.ownKeys(point).length === 3 &&
    [0, 1].every(
      index =>
        Object.hasOwn(point, index) &&
        Object.hasOwn(Object.getOwnPropertyDescriptor(point, String(index))!, 'value') &&
        coordinate(point[index]),
    )
  )
}

/** Modern authority policy, shared by local and remote servers. The caller
 * supplies only its server-controlled actors, with exact authoritative map and
 * pending poses; this pure projection does not attest actor/map admission.
 * Observers share those actors' regions and never supply additional poses.
 * Client cameras and native single-screen visibility are not inputs. */
export function authorityInterestRegions(
  mapId: string,
  actors: readonly AuthorityInterestActorPose[],
): readonly AuthorityInterestRegion[] {
  if (
    !identity(mapId) ||
    !Array.isArray(actors) ||
    Object.getPrototypeOf(actors) !== Array.prototype ||
    actors.length > 4096
  )
    invalid('bounded plain authoritative actor projection required')
  const length = actors.length
  if (Reflect.ownKeys(actors).length !== length + 1) invalid('bounded plain authoritative actor projection required')
  const entries: unknown[] = []
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(actors, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) invalid('plain authoritative actor array required')
    entries.push(descriptor.value)
  }
  const ids = new Set<string>(),
    regions = new Map<string, AuthorityInterestRegion>()
  for (const actor of entries) {
    if (!plainPose(actor) || ids.has(actor.actorId)) invalid('invalid or duplicate authoritative actor pose')
    ids.add(actor.actorId)
    if (actor.mapId !== mapId) continue
    const screen = new Location(actor.location[0], actor.location[1]).worldToScreen(),
      x = screen.x - 640,
      y = screen.y - 450
    if (![x, y, x + 1280, y + 900].every(Number.isSafeInteger))
      invalid('projected region exceeds exact coordinate bounds')
    regions.set(
      `${x},${y}`,
      Object.freeze({ x, y, width: AUTHORITY_INTEREST_REGION_WIDTH, height: AUTHORITY_INTEREST_REGION_HEIGHT }),
    )
  }
  return Object.freeze([...regions.values()].sort((first, second) => first.x - second.x || first.y - second.y))
}
