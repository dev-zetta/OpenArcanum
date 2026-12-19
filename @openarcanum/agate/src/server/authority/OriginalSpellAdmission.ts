// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'

/** Native LOCATION words, not an object handle or an authority capability. */
export type OriginalSpellLocation = OriginalObjectHandle
export interface OriginalSpellScreenPoint {
  readonly x: bigint
  readonly y: bigint
}
export interface OriginalSpellTraversal<Actor extends object> {
  readonly cost: number
  readonly blocker: Actor | null
  readonly blockerType: number | null
}
export interface OriginalSpellAdmissionHost<Actor extends object, Query extends object> {
  /** Native64 handle equality, including independently materialized query
   * handles. JS wrapper identity must not decide whether a blocker is target. */
  sameActor(left: Actor, right: Actor): boolean
  objectType(actor: Actor): number
  objectFlags(actor: Actor): number
  objectLocation(actor: Actor): OriginalSpellLocation
  objectOffsetX(actor: Actor): number
  objectOffsetY(actor: Actor): number
  currentArt(actor: Actor): number
  spellFlags(actor: Actor): number
  isDead(actor: Actor): boolean
  /** Actual4F08C0 portal state, not an inferred artwork or locked flag. */
  portalOpen(actor: Actor): boolean
  /** Actual4612A0(target,0), reached only for native item types5..14. */
  inventoryOwner(actor: Actor, mode: 0): Actor | null
  artRotation(aid: number): number
  wallPiece(aid: number): number
  portalDamage(aid: number): number
  /** Actual4D7180: native tile metadata bit20, not footstep sound type. */
  terrainSoundDamping?(location: OriginalSpellLocation): 0 | 0x20
  /** Actual4201C0 output bytes. The source routine produces even counts<=200.
   * No generic line algorithm or final-roster selector is supplied here. */
  pathMakeStraight(from: OriginalSpellLocation, to: OriginalSpellLocation): Uint8Array
  locationXY(location: OriginalSpellLocation): OriginalSpellScreenPoint
  /** A host must reject a failed4B8730 which left its out-parameter unwritten;
   * fabricating a location for that branch would change native behavior. */
  locationAt(point: OriginalSpellScreenPoint): OriginalSpellLocation
  rotationBetween(from: OriginalSpellLocation, to: OriginalSpellLocation): number
  locationInDirection(location: OriginalSpellLocation, direction: number): OriginalSpellLocation | null
  /** Genuine ordered loaded-object query. Source-only handles may supply
   * current facts but acquire no execution permission from this kernel. */
  queryLocation(location: OriginalSpellLocation, mask: 3 | 0x3801f): Query
  handles(query: Query): readonly Actor[]
  cleanupQuery(query: Query): void
}
export class OriginalSpellAdmissionError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_SPELL_ADMISSION'
  constructor(detail: string) {
    super(`Original spell admission: ${detail}`)
    this.name = 'OriginalSpellAdmissionError'
  }
}
function fail(detail: string): never {
  throw new OriginalSpellAdmissionError(detail)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    fail('exact own data required')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    if (!d || !Object.hasOwn(d, 'value')) fail('data accessor is unsupported')
    result[key] = d.value
  }
  return result
}
function uint(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffffff)
    fail('unsigned DWORD required')
  return value
}
function sint(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed DWORD required')
  return value
}
function bool(value: unknown): boolean {
  if (typeof value !== 'boolean') fail('synchronous boolean required')
  return value
}
function actor<Actor extends object>(value: unknown): Actor | null {
  if (value !== null && (!value || typeof value !== 'object' || types.isProxy(value))) fail('object or NULL required')
  return value as Actor | null
}
function location(value: unknown): OriginalSpellLocation {
  const d = data(value, ['low', 'high'])
  return Object.freeze({ low: uint(d.low), high: uint(d.high) })
}
function point(value: unknown): OriginalSpellScreenPoint {
  const d = data(value, ['x', 'y'])
  if (
    typeof d.x !== 'bigint' ||
    typeof d.y !== 'bigint' ||
    BigInt.asIntN(64, d.x) !== d.x ||
    BigInt.asIntN(64, d.y) !== d.y
  )
    fail('signed64 screen coordinates required')
  return Object.freeze({ x: d.x, y: d.y })
}
function rotation(value: unknown): number {
  const n = sint(value)
  if (n < 0 || n > 7) fail('selected rotation0..7 required')
  return n
}
const same = (a: OriginalSpellLocation, b: OriginalSpellLocation) => a.low === b.low && a.high === b.high
const zero = (a: OriginalSpellLocation) => a.low === 0 && a.high === 0
const critter = (type: number) => type === 15 || type === 16
const windowPieces = new Set([10, 13, 14, 17, 18, 19, 22, 25, 26, 29, 30, 31, 32])
const smallWindows = new Set([10, 13, 14, 17, 18, 19])
const typed = Object.getPrototypeOf(Uint8Array.prototype),
  typedKind = Object.getOwnPropertyDescriptor(typed, Symbol.toStringTag)!.get!,
  typedLength = Object.getOwnPropertyDescriptor(typed, 'byteLength')!.get!,
  typedBuffer = Object.getOwnPropertyDescriptor(typed, 'buffer')!.get!,
  typedSet = Uint8Array.prototype.set
function pathBytes(value: unknown): Uint8Array {
  if (!value || typeof value !== 'object' || types.isProxy(value) || typedKind.call(value) !== 'Uint8Array')
    fail('native path byte array required')
  const count = typedLength.call(value) as number
  if (count > 200 || count % 2 !== 0 || types.isSharedArrayBuffer(typedBuffer.call(value)))
    fail('selected even path count<=200 required')
  const result = new Uint8Array(count)
  typedSet.call(result, value as Uint8Array)
  return result
}
const admissionQueryDefine = Object.defineProperty,
  admissionQueryDescriptor = Object.getOwnPropertyDescriptor,
  admissionQueryOwn = Object.hasOwn
interface Budget {
  nodes: number
}
function query<Actor extends object, Query extends object>(
  host: OriginalSpellAdmissionHost<Actor, Query>,
  at: OriginalSpellLocation,
  mask: 3 | 0x3801f,
  budget: Budget,
  visit: (rows: readonly Actor[]) => void,
): void {
  const token = actor<Query>(host.queryLocation(at, mask))
  if (!token) fail('query token required')
  let failed = false,
    primary: unknown
  try {
    const input = host.handles(token)
    if (!Array.isArray(input) || types.isProxy(input) || Object.getPrototypeOf(input) !== Array.prototype)
      fail('ordered own-data query handles required')
    const count = Object.getOwnPropertyDescriptor(input, 'length')?.value
    if (
      !Number.isInteger(count) ||
      count < 0 ||
      count > 100000 - budget.nodes ||
      Reflect.ownKeys(input).length !== count + 1
    )
      fail('selected query node budget exceeded')
    const rows: Actor[] = []
    for (let index = 0; index < count; index++) {
      const d = admissionQueryDescriptor(input, `${index}`)
      if (!d || !admissionQueryOwn(d, 'value')) fail('query handle accessor is unsupported')
      const row = actor<Actor>(d.value)
      if (!row) fail('NULL query node is unsupported')
      admissionQueryDefine(rows, `${index}`, {
        __proto__: null,
        value: row,
        enumerable: true,
        writable: true,
        configurable: true,
      } as PropertyDescriptor)
    }
    budget.nodes += count
    visit(rows)
  } catch (error) {
    failed = true
    primary = error
  }
  try {
    if (host.cleanupQuery(token) !== undefined) fail('synchronous query cleanup required')
  } catch (cleanup) {
    if (failed) throw new AggregateError([primary, cleanup], 'Original spell query failed and cleanup failed')
    throw cleanup
  }
  if (failed) throw primary
}
function result<Actor extends object>(
  cost: number,
  blocker: Actor | null = null,
  blockerType: number | null = null,
): OriginalSpellTraversal<Actor> {
  return Object.freeze({ cost: cost | 0, blocker, blockerType })
}
export type OriginalProjectileTraversalFlags = 0xc | 0xd | 0x1c
/** Exact selected43FE00 projectile paths: flagsC/1C for spell rays, flagsD
 * for4B2870 arrow traversal. Bit8 bypasses mover-specific Portal permission;
 * bit1 makes closed Portals immediate blockers, before projectile cover. */
function traverse<Actor extends object, Query extends object>(
  at: OriginalSpellLocation,
  dir: number,
  original: number,
  flags: OriginalProjectileTraversalFlags,
  host: OriginalSpellAdmissionHost<Actor, Query>,
  budget: Budget,
): OriginalSpellTraversal<Actor> {
  if ((dir & 1) === 0) {
    const ccw = (dir + 7) % 8,
      cw = dir + 1,
      a = traverse(at, ccw, original, flags, host, budget)
    if (a.blocker) return a
    const one = host.locationInDirection(at, ccw)
    if (one === null) return result<Actor>(1)
    const b = traverse(location(one), cw, original, flags, host, budget),
      ab = (a.cost + b.cost) | 0
    if (b.blocker) return result<Actor>(ab, b.blocker, b.blockerType)
    const c = traverse(at, cw, original, flags, host, budget),
      abc = (ab + c.cost) | 0
    if (c.blocker) return result<Actor>(abc, c.blocker, c.blockerType)
    const two = host.locationInDirection(at, cw)
    if (two === null) return result<Actor>(1)
    const d = traverse(location(two), ccw, original, flags, host, budget)
    return result<Actor>((abc + d.cost) | 0, d.blocker, d.blockerType)
  }
  let cost = 0,
    blocker: Actor | null = null,
    blockerType: number | null = null
  const block = (row: Actor, type: number) => {
    blocker = row
    blockerType = type
  }
  const cover = (row: Actor, type: number) => {
    const bits = uint(host.objectFlags(row))
    if (!(bits & 0x20)) {
      block(row, type)
      return
    }
    if (!(bits & 0x10)) cost = (cost + 50) | 0
    else if (bits & 0x4000) cost = (cost + 20) | 0
  }
  const wallOrPortal = (row: Actor, type: number, aid: number): boolean => {
    if (type === 0) {
      const piece = sint(host.wallPiece(aid))
      if (windowPieces.has(piece)) {
        // In this selected call flags2 is clear. Diagonal original directions
        // block the six actual window pieces; orthogonal calls do not.
        if (!(original & 1) && smallWindows.has(piece)) block(row, 0)
        return false
      }
      if (!(uint(host.spellFlags(row)) & 0x100000)) {
        block(row, 0)
        return false
      }
      return true
    }
    const closed = sint(host.portalDamage(aid)) !== 0x200 && !bool(host.portalOpen(row))
    if (closed && flags & 1) {
      block(row, 1)
      return false
    }
    return closed
  }
  query(host, at, 3, budget, rows => {
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
      const row = rows[rowIndex]!
      const type = sint(host.objectType(row)),
        aid = uint(host.currentArt(row)),
        raw = rotation(host.artRotation(aid)),
        facing = raw & 1 ? raw : raw + 1
      if (facing !== dir) continue
      const obstacle = wallOrPortal(row, type, aid)
      if (blocker) break
      if (obstacle) cover(row, type)
      if (blocker) break
    }
  })
  if (blocker) return result<Actor>(cost, blocker, blockerType)
  const next = host.locationInDirection(at, dir)
  if (next === null) return result<Actor>(1)
  query(host, location(next), 0x3801f, budget, rows => {
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
      const row = rows[rowIndex]!
      const type = sint(host.objectType(row))
      let obstacle = false
      if (type !== 0 && type !== 1) {
        if (flags & 0x10) continue
        obstacle = true
        if (!critter(type)) {
          const bits = uint(host.objectFlags(row))
          if (!(bits & 0x400) && !(bits & 0x20)) {
            block(row, type)
            break
          }
        }
        // flags4 bypasses the direct critter obstruction, but the projectile
        // cover pass below still reaches living critters, exactly as native.
      } else {
        const aid = uint(host.currentArt(row)),
          raw = rotation(host.artRotation(aid)),
          facing = ((raw & 1 ? raw : raw + 1) + 4) % 8
        if (facing === dir) obstacle = wallOrPortal(row, type, aid)
        if (blocker) break
      }
      if (obstacle && (!critter(type) || !bool(host.isDead(row)))) cover(row, type)
      if (blocker) break
    }
  })
  return result<Actor>(cost, blocker, blockerType)
}
export function originalSpellProjectileTraversal<Actor extends object, Query extends object>(
  input: {
    readonly location: OriginalSpellLocation
    readonly rotation: number
    readonly originalRotation?: number
    readonly flags: OriginalProjectileTraversalFlags
  },
  host: OriginalSpellAdmissionHost<Actor, Query>,
): OriginalSpellTraversal<Actor> {
  if (!input || typeof input !== 'object' || types.isProxy(input)) fail('exact own traversal data required')
  const fields = data(
      input,
      Object.hasOwn(input, 'originalRotation')
        ? ['location', 'rotation', 'originalRotation', 'flags']
        : ['location', 'rotation', 'flags'],
    ),
    at = location(fields.location),
    dir = rotation(fields.rotation),
    original = fields.originalRotation === undefined ? dir : rotation(fields.originalRotation)
  if (fields.flags !== 0xc && fields.flags !== 0xd && fields.flags !== 0x1c)
    fail('selected projectile flagsC/D/1C required')
  return traverse(at, dir, original, fields.flags, host, { nodes: 0 })
}
/**4ADE00. Geometry is mandatory native host work; this function implements
 * its exact offset wrapping, screen64 additions, query sequence and stop rule. */
export function traceOriginalSpellProjectileRay<Actor extends object, Query extends object>(
  parent: Actor,
  targetLocation: OriginalSpellLocation,
  host: OriginalSpellAdmissionHost<Actor, Query>,
): OriginalSpellTraversal<Actor> {
  const target = location(targetLocation),
    source = actor<Actor>(parent)
  if (!source) fail('nonnull ray source required')
  let at = location(host.objectLocation(source))
  if (same(at, target)) return result<Actor>(0)
  const bytes = pathBytes(host.pathMakeStraight(at, target))
  if (bytes.length === 0) return result<Actor>(100)
  let x = sint(host.objectOffsetX(source)),
    y = sint(host.objectOffsetY(source)),
    cost = 0
  const screen = point(host.locationXY(at)),
    budget: Budget = { nodes: 0 }
  for (let index = 0; index < bytes.length && !same(at, target); index += 2) {
    x = (x + ((bytes[index]! << 24) >> 24)) | 0
    y = (y + ((bytes[index + 1]! << 24) >> 24)) | 0
    const next = location(
      host.locationAt(
        Object.freeze({
          x: BigInt.asIntN(64, screen.x + BigInt(x) + 40n),
          y: BigInt.asIntN(64, screen.y + BigInt(y) + 20n),
        }),
      ),
    )
    if (same(at, next)) continue
    const dir = rotation(host.rotationBetween(at, next)),
      value = traverse(at, dir, dir, same(next, target) ? 0x1c : 0xc, host, budget)
    cost = (cost + value.cost) | 0
    at = next
    if (value.blocker) return result<Actor>(cost, value.blocker, value.blockerType)
  }
  return result<Actor>(cost)
}
/** Selected43FE00 SOUND flags20/30. Walls add2 and a closed undamaged
 * Portal adds1; objects and critters do not block sound. D7180 is reached
 * between the two native buckets and adds8 for tile metadata bit20. */
function soundTraverse<Actor extends object, Query extends object>(
  at: OriginalSpellLocation,
  dir: number,
  host: OriginalSpellAdmissionHost<Actor, Query>,
  budget: Budget,
): number {
  if ((dir & 1) === 0) {
    const ccw = (dir + 7) % 8,
      cw = dir + 1,
      a = soundTraverse(at, ccw, host, budget),
      one = host.locationInDirection(at, ccw)
    if (one === null) return 1
    const b = soundTraverse(location(one), cw, host, budget),
      c = soundTraverse(at, cw, host, budget),
      two = host.locationInDirection(at, cw)
    if (two === null) return 1
    return (a + b + c + soundTraverse(location(two), ccw, host, budget)) | 0
  }
  let cost = 0
  const facingCost = (row: Actor, facing: number) => {
    const type = sint(host.objectType(row))
    if (type !== 0 && type !== 1) return
    const aid = uint(host.currentArt(row)),
      raw = rotation(host.artRotation(aid)),
      actual = raw & 1 ? raw : raw + 1
    if ((actual + facing) % 8 !== dir) return
    if (type === 0) cost = (cost + 2) | 0
    else if (sint(host.portalDamage(aid)) !== 0x200 && !bool(host.portalOpen(row))) cost = (cost + 1) | 0
  }
  query(host, at, 3, budget, rows => {
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) facingCost(rows[rowIndex]!, 0)
  })
  const next = host.locationInDirection(at, dir)
  if (next === null) return 1
  const destination = location(next),
    damping = host.terrainSoundDamping
  if (typeof damping !== 'function') fail('actual native sound-damping terrain reader required')
  const terrain = damping.call(host, destination)
  if (terrain !== 0 && terrain !== 0x20) fail('native sound-damping bit20 required')
  if (terrain !== 0) cost = (cost + 8) | 0
  query(host, destination, 0x3801f, budget, rows => {
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) facingCost(rows[rowIndex]!, 4)
  })
  return cost
}
/** Exact4AF640 geometry/offset loop. Flags30 at the target has the same
 * SOUND behavior as20: both skip non-Wall/Portal rows in the second bucket. */
export function traceOriginalSpellSoundRay<Actor extends object, Query extends object>(
  parent: Actor,
  targetLocation: OriginalSpellLocation,
  host: OriginalSpellAdmissionHost<Actor, Query>,
): number {
  const target = location(targetLocation),
    source = actor<Actor>(parent)
  if (!source) fail('nonnull sound source required')
  let at = location(host.objectLocation(source))
  if (same(at, target)) return 0
  const bytes = pathBytes(host.pathMakeStraight(at, target))
  if (bytes.length === 0) return 100
  let x = sint(host.objectOffsetX(source)),
    y = sint(host.objectOffsetY(source)),
    cost = 0
  const screen = point(host.locationXY(at)),
    budget: Budget = { nodes: 0 }
  for (let index = 0; index < bytes.length && !same(at, target); index += 2) {
    x = (x + ((bytes[index]! << 24) >> 24)) | 0
    y = (y + ((bytes[index + 1]! << 24) >> 24)) | 0
    const next = location(
      host.locationAt(
        Object.freeze({
          x: BigInt.asIntN(64, screen.x + BigInt(x) + 40n),
          y: BigInt.asIntN(64, screen.y + BigInt(y) + 20n),
        }),
      ),
    )
    if (same(at, next)) continue
    const dir = rotation(host.rotationBetween(at, next))
    cost = (cost + soundTraverse(at, dir, host, budget)) | 0
    at = next
  }
  return cost
}
/**454700: the initial first argument is LOCATION, not a parent object. The
 * unsigned-word Chebyshev distance is compared as signed64 to the signed range. */
export function originalSpellRangeAllows<Actor extends object, Query extends object>(
  input: {
    readonly from: OriginalSpellLocation
    readonly target: Actor | null
    readonly targetLocation: OriginalSpellLocation
    readonly range: number
  },
  host: OriginalSpellAdmissionHost<Actor, Query>,
): boolean {
  const fields = data(input, ['from', 'target', 'targetLocation', 'range']),
    from = location(fields.from),
    target = actor<Actor>(fields.target)
  let at = location(fields.targetLocation)
  if (zero(from)) return true
  if (target) {
    if (uint(host.objectFlags(target)) & 0x1000) return true
    at = location(host.objectLocation(target))
  }
  if (zero(at)) return false
  const range = sint(fields.range),
    dx = BigInt(from.low) - BigInt(at.low),
    dy = BigInt(from.high) - BigInt(at.high),
    ax = dx < 0n ? -dx : dx,
    ay = dy < 0n ? -dy : dy
  return (ax > ay ? ax : ay) <= BigInt(range)
}
/**456BC0 initial ray wrapper. A NULL target and zero captured LOCATION reads
 * an uninitialized native out-slot; that unselected branch is rejected rather
 * than being blessed with an invented clear ray. */
export function originalSpellRayAllows<Actor extends object, Query extends object>(
  input: {
    readonly parent: Actor | null
    readonly target: Actor | null
    readonly targetLocation: OriginalSpellLocation
  },
  host: OriginalSpellAdmissionHost<Actor, Query>,
): boolean {
  const fields = data(input, ['parent', 'target', 'targetLocation']),
    parent = actor<Actor>(fields.parent),
    target = actor<Actor>(fields.target)
  let at = location(fields.targetLocation)
  if (parent === null || (target !== null && bool(host.sameActor(parent, target)))) return true
  if (zero(at)) {
    if (!target) fail('NULL target/zero LOCATION has indeterminate native stack state')
    const type = sint(host.objectType(target))
    if (type >= 5 && type <= 14 && actor(host.inventoryOwner(target, 0)) !== null) return true
    at = location(host.objectLocation(target))
  }
  if (zero(at)) return true
  const ray = traceOriginalSpellProjectileRay(parent, at, host)
  if (ray.cost > 99) return false
  return (
    !ray.blocker ||
    !!(uint(host.objectFlags(ray.blocker)) & 0x20) ||
    (target !== null && bool(host.sameActor(ray.blocker, target)))
  )
}
