// SPDX-License-Identifier: GPL-3.0-or-later
import { originalFollowerRotation, type OriginalNearTraversal } from './OriginalFollowerPolicy'
import type { Position } from './AuthorityTypes'
import {
  orderOriginalGroundObjects,
  queryOriginalLoadedGroundObjects,
  OriginalGroundObjectOrderError,
} from './OriginalGroundObjectOrder'

/** Raw original identities are needed here: a converted rendering layer or a
 * combined tile collision mask loses the distinction made by the Near test. */
export interface OriginalNearObject {
  readonly id: string
  readonly type: number
  readonly baseFlags: number
  readonly spellFlags: number
  readonly screenOffset: Position
  readonly currentArtId: number | null
  readonly sceneryFlags?: number
  readonly dead?: boolean
  readonly portalOpen?: boolean
}
export interface OriginalNearActor {
  readonly id: string
  readonly location: Position
  readonly spellFlags: number
  readonly canOpen: boolean
  readonly canJump: boolean
}
export type OriginalNearPortalPermission = 'allow' | 'deny' | 'unsupported'
export interface OriginalNearServices {
  /** Floor/facade and native tile blocking only; exclude object collision. */
  targetTileBlocked(location: Position): boolean
  inBounds(location: Position): boolean
  /** Full tile insertion sequence, before type/Destroyed/Off filtering. Equal
   * native keys preserve this order. Runtime load order is an explicit modern
   * loading policy when the original sector insertion history is unavailable. */
  objectsAt(location: Position): readonly OriginalNearObject[]
  /** Complete, already-maintained physical loaded bucket in current link order.
   * When supplied, this takes precedence over objectsAt and is queried without
   * replaying insertion. Its provenance and membership belong to the host. */
  loadedObjectsAt?(location: Position): readonly OriginalNearObject[]
  /** Native permission runs Unlock (slot3) before portal flags/keys. Inject an
   * authoritative, transactional capability; never substitute a LOS check or
   * silently skip an unsupported attachment. This does not open the portal. */
  portalPermission(actor: OriginalNearActor, portal: OriginalNearObject, rotation: number): OriginalNearPortalPermission
}
export class OriginalNearUnsupportedError extends Error {
  readonly code = 'ORIGINAL_NEAR_UNSUPPORTED'
  constructor(
    readonly objectId: string | null,
    detail: string,
  ) {
    super(`Original follower Near${objectId === null ? '' : ` (${objectId})`}: ${detail}`)
    this.name = 'OriginalNearUnsupportedError'
  }
}

const WALL = 0,
  PORTAL = 1,
  SCENERY = 3,
  PC = 15,
  NPC = 16
const DESTROYED_OR_OFF = 3,
  FLAT = 4,
  NO_BLOCK = 0x400
const POLYMORPHED = 0x20000,
  PASS_WALLED = 0x100000
const DESTINATION_TYPES = new Set([WALL, PORTAL, 2, SCENERY, 4, PC, NPC, 17])
const PANES = new Set([10, 13, 14, 17, 18, 19])
const OPENINGS = new Set([22, 25, 26, 29, 30, 31, 32])
const DIRECTIONS: readonly Position[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
]
const clear = (): OriginalNearTraversal => ({ targetBlocked: false, cost: 0, blockerPresent: false, blockerType: -1 })

export interface OriginalNearPortalBypass {
  readonly actorType: 'pc' | 'npc'
  /** Native permission checks the ultimate PC leader, not just NPC_LEADER. */
  readonly hasPcLeader?: boolean
  readonly alwaysLocked: boolean
  readonly portalRotation: number
  readonly traversalRotation: number
  readonly portalOutdoor: boolean
  readonly adjacentOutdoor: boolean
}
function checkedRotation(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 7)
    throw new OriginalNearUnsupportedError(null, 'invalid portal traversal rotation')
  return value
}
/** The directional permission query uses the raw portal ART rotation, without
 * the even-to-odd edge normalization used by the traversal blocker test. */
export function originalNearPortalAdjacent(location: Position, rotation: number): Position {
  const delta = DIRECTIONS[checkedRotation(rotation)]!
  return [location[0] + delta[0], location[1] + delta[1]]
}
/** Permission's lock bypass follows the Unlock hook and Jammed/MagicallyHeld
 * checks. This helper neither invokes that hook nor opens/changes a portal.
 * Source directional geometry swaps the two floors for opposite-facing
 * approaches, then permits an indoor-to-outdoor crossing. */
export function originalNearPortalLockBypass(value: OriginalNearPortalBypass): boolean {
  if (value.alwaysLocked) return false
  if (value.actorType !== 'pc' && value.actorType !== 'npc')
    throw new OriginalNearUnsupportedError(null, 'unreviewed portal actor type')
  if (value.actorType === 'npc') {
    if (typeof value.hasPcLeader !== 'boolean')
      throw new OriginalNearUnsupportedError(null, 'missing original ultimate PC leader state')
    if (!value.hasPcLeader) return true
  }
  const portalRotation = checkedRotation(value.portalRotation),
    traversalRotation = checkedRotation(value.traversalRotation)
  if (typeof value.portalOutdoor !== 'boolean' || typeof value.adjacentOutdoor !== 'boolean')
    throw new OriginalNearUnsupportedError(null, 'missing original portal floor type')
  const opposite = [3, 4, 5].some(offset => (traversalRotation + offset) % 8 === portalRotation)
  const firstOutdoor = opposite ? value.adjacentOutdoor : value.portalOutdoor
  const secondOutdoor = opposite ? value.portalOutdoor : value.adjacentOutdoor
  return !firstOutdoor && secondOutdoor
}

function rawArt(object: OriginalNearObject): number {
  const raw = object.currentArtId
  if (
    raw === null ||
    !Number.isSafeInteger(raw) ||
    raw < 0 ||
    raw > 0xffffffff ||
    (object.type === WALL ? raw >>> 28 !== 1 : raw >>> 28 !== 3)
  ) {
    throw new OriginalNearUnsupportedError(object.id, 'missing original wall/portal artwork identity')
  }
  return raw
}
function artRotation(object: OriginalNearObject): number {
  return (rawArt(object) >>> 11) & 7
}
function edgeRotation(object: OriginalNearObject): number {
  const rotation = artRotation(object)
  return rotation % 2 === 0 ? rotation + 1 : rotation
}
/** Reproduce tile-list insertion, rather than sorting by GUID or comparing
 * only walls. The Wall/Portal special case is insertion behavior, not a total
 * ordering relation; a generic comparator would produce different lists. */
export function orderOriginalNearObjects(sequence: readonly OriginalNearObject[]): OriginalNearObject[] {
  try {
    const ordered = orderOriginalGroundObjects(sequence)
    // Preserve Near's existing admission contract even when the insertion
    // happens to encounter no previous Flat row and would not read the field.
    for (const object of ordered)
      if ((object.baseFlags & FLAT) !== 0 && object.type === SCENERY && !Number.isSafeInteger(object.sceneryFlags)) {
        throw new OriginalNearUnsupportedError(object.id, 'missing original flat scenery ordering flags')
      }
    return ordered
  } catch (error) {
    if (error instanceof OriginalGroundObjectOrderError)
      throw new OriginalNearUnsupportedError(error.objectId, error.detail)
    throw error
  }
}

function step(location: Position, rotation: number, services: OriginalNearServices): Position {
  const delta = DIRECTIONS[rotation]!,
    next: Position = [location[0] + delta[0], location[1] + delta[1]]
  if (!services.inBounds(next)) {
    // The original edge-failure branch does not establish a blocker type for
    // the subsequent Near predicate. Keep this outside the reviewed slice.
    throw new OriginalNearUnsupportedError(null, 'edge leaves the reviewed map bounds')
  }
  return next
}
function blocker(object: OriginalNearObject): OriginalNearTraversal {
  return { targetBlocked: false, cost: 0, blockerPresent: true, blockerType: object.type }
}

/** The original Near predicate traverses one quantized edge at the actor, not
 * a full path to the leader. Diagonals inspect four ordered cardinal subedges;
 * the first blocker of ANY type ends traversal and may mask a later wall. */
export function probeOriginalFollowerNear(
  actor: OriginalNearActor,
  leader: { readonly id: string; readonly location: Position },
  direction: Position,
  services: OriginalNearServices,
): OriginalNearTraversal {
  if (!services.inBounds(actor.location) || !services.inBounds(leader.location)) {
    throw new OriginalNearUnsupportedError(null, 'actor or leader is outside the reviewed map bounds')
  }
  if (services.targetTileBlocked(leader.location)) return { ...clear(), targetBlocked: true }
  const requested = originalFollowerRotation(direction)
  const cannotOpen = !actor.canOpen || (actor.spellFlags & POLYMORPHED) !== 0
  const cannotJump = !actor.canJump || (actor.spellFlags & POLYMORPHED) !== 0
  const objectsAt = (location: Position): OriginalNearObject[] => {
    try {
      const ordered = services.loadedObjectsAt
        ? services.loadedObjectsAt(location)
        : orderOriginalNearObjects(services.objectsAt(location))
      // Materialize the entire current bucket before a permission hook runs.
      // Later hook edits to the service's sequence cannot change these links.
      const ids = queryOriginalLoadedGroundObjects(ordered, 0x3ffff, DESTROYED_OR_OFF)
      const byId = new Map(ordered.map(object => [object.id, object]))
      return ids.map(id => byId.get(id)!)
    } catch (error) {
      if (error instanceof OriginalGroundObjectOrderError)
        throw new OriginalNearUnsupportedError(error.objectId, error.detail)
      throw error
    }
  }

  function wallOrPortal(object: OriginalNearObject, rotation: number): OriginalNearTraversal | null {
    if (object.type === WALL) {
      const piece = (rawArt(object) >>> 14) & 63
      if (PANES.has(piece)) return cannotJump || requested % 2 === 0 ? blocker(object) : null
      if (OPENINGS.has(piece)) return null
      return (object.spellFlags & PASS_WALLED) !== 0 ? null : blocker(object)
    }
    const raw = rawArt(object)
    if ((raw & 0x200) !== 0 || object.portalOpen === true) return null
    if (object.portalOpen !== false)
      throw new OriginalNearUnsupportedError(object.id, 'missing authoritative portal open state')
    if (cannotOpen) return blocker(object)
    const permission = services.portalPermission(actor, object, rotation)
    if (permission !== 'allow' && permission !== 'deny')
      throw new OriginalNearUnsupportedError(object.id, 'portal Unlock/flags/key permission is not implemented')
    return permission === 'deny' ? blocker(object) : null
  }
  function cardinal(location: Position, rotation: number): OriginalNearTraversal {
    for (const object of objectsAt(location)) {
      if ((object.type === WALL || object.type === PORTAL) && edgeRotation(object) === rotation) {
        const result = wallOrPortal(object, rotation)
        if (result) return result
      }
    }
    const destination = step(location, rotation, services)
    for (const object of objectsAt(destination)) {
      if (!DESTINATION_TYPES.has(object.type)) continue
      if (object.type === WALL || object.type === PORTAL) {
        if ((edgeRotation(object) + 4) % 8 !== rotation) continue
        const result = wallOrPortal(object, rotation)
        if (result) return result
      } else if (object.type === PC || object.type === NPC) {
        if (typeof object.dead !== 'boolean')
          throw new OriginalNearUnsupportedError(object.id, 'missing authoritative critter life state')
        // Native critter collision does not use Base.NoBlock here.
        if (!object.dead) return blocker(object)
      } else if (((object.baseFlags | (object.id === leader.id ? NO_BLOCK : 0)) & NO_BLOCK) === 0)
        return blocker(object)
    }
    return clear()
  }
  if (requested % 2 !== 0) return cardinal(actor.location, requested)
  const ccw = (requested + 7) % 8,
    cw = requested + 1
  let result = cardinal(actor.location, ccw)
  if (result.blockerPresent) return result
  result = cardinal(step(actor.location, ccw, services), cw)
  if (result.blockerPresent) return result
  result = cardinal(actor.location, cw)
  if (result.blockerPresent) return result
  return cardinal(step(actor.location, cw, services), ccw)
}
