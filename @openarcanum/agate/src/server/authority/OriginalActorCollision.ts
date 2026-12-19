// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { originalSpellRotationBetween } from './OriginalSpellGeometry'

/** Native LOCATION low/high words; this value is neither an actor nor authority. */
export type OriginalActorCollisionLocation = OriginalObjectHandle
export type OriginalActorCollisionQueryMask = 3 | 0x3801f | 8 | 0x20000
export interface OriginalActorCollisionHost<Actor extends object, Query extends object> {
  /** Exact native loaded-link order, including exclusion3 at acquisition.
   * Query acquisition must refuse missing world/coverage proof. */
  queryLocation(location: OriginalActorCollisionLocation, mask: OriginalActorCollisionQueryMask): Query
  handles(query: Query): readonly Actor[]
  cleanupQuery(query: Query): void
  objectType(actor: Actor): number
  /** CURRENT_AID is reached only on actual Wall0/Portal1 rows. */
  currentArt(actor: Actor): number
  artRotation(aid: number): number
  wallPiece(aid: number): number
  spellFlags(actor: Actor): number
  portalDamage(aid: number): number
  portalOpen(actor: Actor): boolean
  /** Exact nonzero4AEB70 result, including same-draft Unlock3 and key checks.
   * Do not invoke Use/open or substitute a lock-flag approximation. */
  portalBlocks(mover: Actor, portal: Actor, direction: number): boolean
  objectFlags(actor: Actor): number
  isDead(actor: Actor): boolean
  /** Exact4B8FF0 with genuine native map limits; null is failure, not LOCATION0. */
  locationInDirection(
    location: OriginalActorCollisionLocation,
    direction: number,
  ): OriginalActorCollisionLocation | null
  /** Exact45DDA0 PC-leader result; reached only for an NPC restriction mover. */
  leader(actor: Actor): Actor | null
  /** Native0062AC6C. This read is reached only for PC/PC-led restrictions. */
  restrictionMode(): number
  /** Mandatory reached4BD430. This kernel does not invent that unclosed leaf. */
  pcLedRestriction(mover: Actor, object: Actor): number
  /** Exact goal4B/4D lookup with native last argument0. */
  hasGoal(actor: Actor, goal: 0x4b | 0x4d): number
}
export interface OriginalActorCollisionRequest<Actor extends object> {
  readonly mover: Actor
  readonly location: OriginalActorCollisionLocation
  readonly rotation: number
  /**43FDC0 initializes this to rotation; recursive43FE00 calls preserve it. */
  readonly originalRotation?: number
  /** Ordinary actor flags only:1 portal blocking,2 window blocking,4 critter bypass. */
  readonly flags: number
}
export interface OriginalActorCollisionResult<Actor extends object> {
  /** Native numeric return. A hard blocker usually has status0. */
  readonly status: number
  readonly blocker: Actor | null
  /** null means native class out-slot was not written. Wall0 is an actual write. */
  readonly blockerClass: number | null
  /** Last recursive call's optional soft out-slot, never a sum or classification. */
  readonly softPenalty: 0 | 1
}
export class OriginalActorCollisionError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_ACTOR_COLLISION'
  constructor(detail: string) {
    super(`Original actor collision: ${detail}`)
    this.name = 'OriginalActorCollisionError'
  }
}
function fail(detail: string): never {
  throw new OriginalActorCollisionError(detail)
}
function fields(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    fail('exact own DATA required')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    if (!d || !Object.hasOwn(d, 'value')) fail('own DATA accessor is unsupported')
    result[key] = d.value
  }
  return result
}
function uint(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffffff)
    fail('synchronous unsigned DWORD required')
  return value
}
function sint(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('synchronous signed DWORD required')
  return value
}
function boolean(value: unknown): boolean {
  if (typeof value !== 'boolean') fail('synchronous boolean required')
  return value
}
function object<T extends object>(value: unknown): T {
  if (!value || typeof value !== 'object' || types.isProxy(value)) fail('nonnull opaque actor/query object required')
  return value as T
}
function location(value: unknown): OriginalActorCollisionLocation {
  const d = fields(value, ['low', 'high'])
  return Object.freeze({ low: uint(d.low), high: uint(d.high) })
}
function rotation(value: unknown): number {
  const n = uint(value)
  if (n > 7) fail('native direction0..7 required')
  return n
}
function ordinary(value: unknown): number {
  const n = uint(value)
  if (n > 7) fail('ordinary collision flags0..7 required; projectile/sound are separate native profiles')
  return n
}
function call<Actor extends object, Query extends object>(
  host: OriginalActorCollisionHost<Actor, Query>,
  key: keyof OriginalActorCollisionHost<Actor, Query>,
  ...args: unknown[]
): unknown {
  const fn = host[key]
  if (typeof fn !== 'function') fail(`reached native ${key} port is required`)
  return Reflect.apply(fn, host, args)
}
interface Budget {
  nodes: number
}
/** Validate only the list representation here; current row facts remain lazy.
 * Cleanup is mandatory after successful acquisition even when a reached port
 * throws. The extra cleanup on a JS exception is a host lifetime guarantee. */
function query<Actor extends object, Query extends object>(
  host: OriginalActorCollisionHost<Actor, Query>,
  at: OriginalActorCollisionLocation,
  mask: OriginalActorCollisionQueryMask,
  budget: Budget,
  visit: (rows: readonly Actor[]) => void,
): void {
  const token = object<Query>(call(host, 'queryLocation', at, mask))
  let failed = false,
    primary: unknown
  try {
    const input = call(host, 'handles', token)
    if (!Array.isArray(input) || types.isProxy(input) || Object.getPrototypeOf(input) !== Array.prototype)
      fail('ordinary ordered query list required')
    const count = Object.getOwnPropertyDescriptor(input, 'length')?.value
    if (
      !Number.isInteger(count) ||
      count < 0 ||
      count > 100000 - budget.nodes ||
      Reflect.ownKeys(input).length !== count + 1
    )
      fail('bounded dense own DATA query list required')
    const rows: Actor[] = []
    for (let index = 0; index < count; index++) {
      const d = Object.getOwnPropertyDescriptor(input, String(index))
      if (!d || !Object.hasOwn(d, 'value')) fail('query row accessor is unsupported')
      rows.push(object<Actor>(d.value))
    }
    budget.nodes += count
    visit(rows)
  } catch (error) {
    failed = true
    primary = error
  }
  try {
    if (call(host, 'cleanupQuery', token) !== undefined) fail('synchronous void query cleanup required')
  } catch (cleanup) {
    if (failed) throw new AggregateError([primary, cleanup], 'Original actor collision query and cleanup failed')
    throw cleanup
  }
  if (failed) throw primary
}
interface Scratch<Actor extends object> {
  blocker: Actor | null
  blockerClass: number | null
  softPenalty: 0 | 1
}
const windowPieces = new Set([10, 13, 14, 17, 18, 19, 22, 25, 26, 29, 30, 31, 32])
const smallWindows = new Set([10, 13, 14, 17, 18, 19])
function traverse<Actor extends object, Query extends object>(
  mover: Actor,
  at: OriginalActorCollisionLocation,
  dir: number,
  original: number,
  flags: number,
  host: OriginalActorCollisionHost<Actor, Query>,
  scratch: Scratch<Actor>,
  budget: Budget,
): number {
  //43FE00 initializes blocker and soft on EACH recursive entry, but does not
  // initialize class. A failed location helper retains the current scratch.
  scratch.blocker = null
  scratch.softPenalty = 0
  if ((dir & 1) === 0) {
    const ccw = (dir + 7) % 8,
      cw = dir + 1,
      a = traverse(mover, at, ccw, original, flags, host, scratch, budget)
    if (scratch.blocker !== null) return a
    const one = call(host, 'locationInDirection', at, ccw)
    if (one === null) return 1
    const b = traverse(mover, location(one), cw, original, flags, host, scratch, budget)
    if (scratch.blocker !== null) return (a + b) | 0
    const c = traverse(mover, at, cw, original, flags, host, scratch, budget),
      abc = (a + b + c) | 0
    if (scratch.blocker !== null) return abc
    const two = call(host, 'locationInDirection', at, cw)
    if (two === null) return 1
    return (abc + traverse(mover, location(two), ccw, original, flags, host, scratch, budget)) | 0
  }
  const block = (row: Actor, type: number) => {
    scratch.blocker = row
    scratch.blockerClass = type
  }
  const edge = (row: Actor, type: number, aid: number) => {
    if (type === 0) {
      const piece = sint(call(host, 'wallPiece', aid))
      if (windowPieces.has(piece)) {
        if ((flags & 2) === 0 && (original & 1) !== 0) {
          if (smallWindows.has(piece)) scratch.softPenalty = 1
        } else if (smallWindows.has(piece)) block(row, 0)
      } else if ((uint(call(host, 'spellFlags', row)) & 0x100000) === 0) block(row, 0)
    } else if (
      sint(call(host, 'portalDamage', aid)) !== 0x200 &&
      !boolean(call(host, 'portalOpen', row)) &&
      ((flags & 1) !== 0 || boolean(call(host, 'portalBlocks', mover, row, dir)))
    )
      block(row, 1)
  }
  query(host, at, 3, budget, rows => {
    for (const row of rows) {
      const type = sint(call(host, 'objectType', row))
      if (type !== 0 && type !== 1) fail('mask3 requires actual Wall0/Portal1 before CURRENT_AID')
      const aid = uint(call(host, 'currentArt', row)),
        raw = rotation(call(host, 'artRotation', aid)),
        facing = raw & 1 ? raw : raw + 1
      if (facing === dir) edge(row, type, aid)
      if (scratch.blocker !== null) break
    }
  })
  if (scratch.blocker !== null) return 0
  const next = call(host, 'locationInDirection', at, dir)
  if (next === null) return 1
  query(host, location(next), 0x3801f, budget, rows => {
    for (const row of rows) {
      const type = sint(call(host, 'objectType', row))
      if (type !== 0 && type !== 1) {
        if (type === 15 || type === 16) {
          if ((flags & 4) === 0 && !boolean(call(host, 'isDead', row))) block(row, type)
        } else if ((uint(call(host, 'objectFlags', row)) & 0x400) === 0) block(row, type)
      } else {
        const aid = uint(call(host, 'currentArt', row)),
          raw = rotation(call(host, 'artRotation', aid)),
          facing = ((raw & 1 ? raw : raw + 1) + 4) % 8
        if (facing === dir) edge(row, type, aid)
      }
      if (scratch.blocker !== null) break
    }
  })
  return 0
}
/** Full ordinary non-NULL-mover43FE00 control flow. No Source enrollment,
 * collision-query authority, permission approximation or modern grid fallback.
 * Source adapters must guard this whole call in the genuine current draft. */
export function originalActorCollisionTraversal<Actor extends object, Query extends object>(
  input: OriginalActorCollisionRequest<Actor>,
  host: OriginalActorCollisionHost<Actor, Query>,
): OriginalActorCollisionResult<Actor> {
  const hasOriginal = !!input && Object.hasOwn(input, 'originalRotation'),
    d = fields(
      input,
      hasOriginal
        ? ['mover', 'location', 'rotation', 'originalRotation', 'flags']
        : ['mover', 'location', 'rotation', 'flags'],
    ),
    mover = object<Actor>(d.mover),
    at = location(d.location),
    dir = rotation(d.rotation),
    original = hasOriginal ? rotation(d.originalRotation) : dir,
    flags = ordinary(d.flags),
    scratch: Scratch<Actor> = { blocker: null, blockerClass: null, softPenalty: 0 },
    status = traverse(mover, at, dir, original, flags, host, scratch, { nodes: 0 })
  return Object.freeze({
    status,
    blocker: scratch.blocker,
    blockerClass: scratch.blockerClass,
    softPenalty: scratch.softPenalty,
  })
}
/** Exact440700: preserve traversal scratch, force flags5, and classify only
 * a nonnull Portal1 blocker. Numeric status and Wall0 are not truth verdicts. */
export function originalActorCollisionPortalBlocker<Actor extends object, Query extends object>(
  input: OriginalActorCollisionRequest<Actor>,
  host: OriginalActorCollisionHost<Actor, Query>,
): Readonly<OriginalActorCollisionResult<Actor> & { matched: 0 | 1 }> {
  const d = fields(input, ['mover', 'location', 'rotation', 'flags']),
    result = originalActorCollisionTraversal(
      {
        mover: object<Actor>(d.mover),
        location: location(d.location),
        rotation: rotation(d.rotation),
        flags: ordinary(d.flags) | 5,
      },
      host,
    )
  return Object.freeze({ ...result, matched: result.blocker !== null && result.blockerClass === 1 ? 1 : 0 })
}
/**41F570 projects only path2/4/10hex into ordinary collision1/2/4. */
export function originalActorCollisionFlags(pathFlags: number): number {
  const value = uint(pathFlags)
  return (value & 2 ? 1 : 0) | (value & 4 ? 2 : 0) | (value & 0x10 ? 4 : 0)
}
/**43FD70 result is status OR blocker, not the class or soft-penalty channel. */
export function originalActorCollisionBlocked<Actor extends object, Query extends object>(
  input: Omit<OriginalActorCollisionRequest<Actor>, 'originalRotation'>,
  host: OriginalActorCollisionHost<Actor, Query>,
): Readonly<{ blocked: 0 | 1; softPenalty: 0 | 1 }> {
  const d = fields(input, ['mover', 'location', 'rotation', 'flags']),
    result = originalActorCollisionTraversal(
      {
        mover: object<Actor>(d.mover),
        location: location(d.location),
        rotation: rotation(d.rotation),
        flags: ordinary(d.flags),
      },
      host,
    )
  return Object.freeze({
    blocked: result.status !== 0 || result.blocker !== null ? 1 : 0,
    softPenalty: result.softPenalty,
  })
}
/** Convenience direction bridge uses actual4B8D50, including half-slope ties
 * and same-location5. This is a one-direction test, not a segment sweep. */
export function originalActorCollisionToward<Actor extends object, Query extends object>(
  input: {
    readonly mover: Actor
    readonly from: OriginalActorCollisionLocation
    readonly target: OriginalActorCollisionLocation
    readonly flags: number
  },
  host: OriginalActorCollisionHost<Actor, Query>,
): OriginalActorCollisionResult<Actor> {
  const d = fields(input, ['mover', 'from', 'target', 'flags']),
    from = location(d.from),
    target = location(d.target)
  return originalActorCollisionTraversal(
    {
      mover: object<Actor>(d.mover),
      location: from,
      rotation: originalSpellRotationBetween(from, target),
      flags: ordinary(d.flags),
    },
    host,
  )
}
/**4BCAB0 returns ONLY the first native ordered Trap query row. */
export function firstOriginalActorRestriction<Actor extends object, Query extends object>(
  at: OriginalActorCollisionLocation,
  host: OriginalActorCollisionHost<Actor, Query>,
): Actor | null {
  let result: Actor | null = null
  query(host, location(at), 0x20000, { nodes: 0 }, rows => {
    result = rows[0] ?? null
  })
  return result
}
/**4BBFE0. The non-PC-led NPC branch does not read the mode global/4BD430.
 * A reached unclosed4BD430 must be supplied authentically or throw. */
export function originalActorObjectRestricts<Actor extends object, Query extends object>(
  mover: Actor | null,
  target: Actor,
  host: OriginalActorCollisionHost<Actor, Query>,
): number {
  if (mover === null) return 0
  const actor = object<Actor>(mover),
    type = sint(call(host, 'objectType', actor))
  if (type !== 15 && type !== 16) return 0
  const flags = uint(call(host, 'objectFlags', object<Actor>(target)))
  if (type === 15 || callLeader(host, actor) !== null) {
    if ((uint(call(host, 'restrictionMode')) & 1) !== 0) return sint(call(host, 'pcLedRestriction', actor, target))
    return (flags & 0x3000000) !== 0 ? 1 : 0
  }
  return (flags & 0x1000000) === 0 ? 1 : 0
}
function callLeader<Actor extends object, Query extends object>(
  host: OriginalActorCollisionHost<Actor, Query>,
  actor: Actor,
): Actor | null {
  const value = call(host, 'leader', actor)
  return value === null ? null : object<Actor>(value)
}
/**444500 tests each ordered Scenery's goal4B BEFORE goal4D, returns first hit. */
export function firstOriginalActorSpecialRestriction<Actor extends object, Query extends object>(
  at: OriginalActorCollisionLocation,
  host: OriginalActorCollisionHost<Actor, Query>,
): Actor | null {
  let result: Actor | null = null
  query(host, location(at), 8, { nodes: 0 }, rows => {
    for (const row of rows)
      if (sint(call(host, 'hasGoal', row, 0x4b)) !== 0 || sint(call(host, 'hasGoal', row, 0x4d)) !== 0) {
        result = row
        break
      }
  })
  return result
}
