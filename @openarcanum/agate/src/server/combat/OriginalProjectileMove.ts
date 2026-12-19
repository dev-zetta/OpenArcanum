// SPDX-License-Identifier: GPL-3.0-or-later
/** Goal36's original straight-line callbacks. Numeric state and these ports
 * grant no Source, allocation, projectile, collision or transaction authority. */
import { types } from 'node:util'
import type { OriginalCombatLocation, OriginalCombatObjectId } from './OriginalCombatContext'
import type { OriginalAnimationPhysicalScratch } from '../authority/OriginalAnimationScheduler'

type Path = OriginalAnimationPhysicalScratch['path']
type Offset = Readonly<{ x: number; y: number }>
type Screen = Readonly<{ x: bigint; y: bigint }>
export interface OriginalProjectileCrossing {
  readonly projectileId: string
  readonly attackerId: OriginalCombatObjectId
  readonly targetId: OriginalCombatObjectId
  readonly originalTargetId: OriginalCombatObjectId
  readonly targetLocation: OriginalCombatLocation
  readonly nextLocation: OriginalCombatLocation
  readonly travelled: number
}
export interface OriginalProjectileMoveHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  targetId(): OriginalCombatObjectId
  parentId(): OriginalCombatObjectId
  originalTargetId(): OriginalCombatObjectId
  goalLocation(): OriginalCombatLocation
  setGoalLocation(at: OriginalCombatLocation): void
  startLocation(): OriginalCombatLocation
  setStartLocation(at: OriginalCombatLocation): void
  setGoalAux88(value: 0): void
  weaponValue(): number
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  offset(id: string): Offset
  currentAid(id: string): number
  artInfo(aid: number): Readonly<{ status: number; fps: number }>
  reportArtFailure(aid: number): void
  slotFlags(): number
  setSlotFlags(value: number): void
  setFrameIntervalMs(value: number): void
  path(): Path
  setPath(value: Path): void
  /** Full200-byte destination, including unchanged history and partial writes
   * on native failure. Count0 is a normal false callback result. */
  makePath(
    from: OriginalCombatLocation,
    to: OriginalCombatLocation,
    prior: readonly number[],
  ): Readonly<{ bytes: readonly number[]; count: number }>
  trajectoryDirection(from: OriginalCombatLocation, to: OriginalCombatLocation): number
  orientAid(aid: number, direction: number): number
  setDefaultDelayMs(value: 35): void
  nextArtFrame(aid: number): number
  installAid(id: string, aid: number): void
  locationXY(at: OriginalCombatLocation): Screen
  locationAt(point: Screen): OriginalCombatLocation | null
  locationInDirection(at: OriginalCombatLocation, direction: number): OriginalCombatLocation | null
  distance(from: OriginalCombatLocation, to: OriginalCombatLocation): bigint
  crossing(request: OriginalProjectileCrossing): void
  baseFlags(id: string): number
  move(id: string, at: OriginalCombatLocation, offset: Offset): void
}
const own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  apply = Reflect.apply,
  NativePromise = Promise,
  then = Promise.prototype.then,
  promisePrototype = Promise.prototype,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original projectile move: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_PROJECTILE_MOVE',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function sync(value: unknown): unknown {
  if (types.isPromise(value)) {
    if (!types.isProxy(value) && Object.getPrototypeOf(value) === promisePrototype) {
      const c = own(value, 'constructor'),
        base = own(promisePrototype, 'constructor'),
        s = own(NativePromise, species)
      if (
        (!c || (has(c, 'value') && c.value === NativePromise)) &&
        base &&
        has(base, 'value') &&
        base.value === NativePromise &&
        s?.get === speciesGetter
      )
        apply(then, value, [undefined, () => {}])
    }
    fail('synchronous native result required')
  }
  return value
}
function data(value: unknown, key: PropertyKey): unknown {
  sync(value)
  check(value && typeof value === 'object' && !types.isProxy(value), 'own numeric DATA required')
  const d = own(value, key)
  check(d && has(d, 'value'), 'own numeric field required: ' + String(key))
  return d.value
}
function call(
  h: OriginalProjectileMoveHost,
  key: keyof OriginalProjectileMoveHost,
  args: readonly unknown[] = [],
): unknown {
  const fn = data(h, key)
  check(
    typeof fn === 'function' && !types.isProxy(fn) && !types.isAsyncFunction(fn),
    'synchronous native port required: ' + key,
  )
  return sync(apply(fn, h, args))
}
function write(
  h: OriginalProjectileMoveHost,
  key: keyof OriginalProjectileMoveHost,
  args: readonly unknown[] = [],
): void {
  check(call(h, key, args) === undefined, 'void mutation required: ' + key)
}
function integer(value: unknown, min: number, max: number): number {
  sync(value)
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max,
    'bounded native integer required',
  )
  return value
}
const word = (v: unknown) => integer(v, -0x80000000, 0xffffffff) >>> 0,
  signed = (v: unknown) => integer(v, -0x80000000, 0x7fffffff)
function id(value: unknown, required = false): OriginalCombatObjectId {
  sync(value)
  check(
    (value === null && !required) || (typeof value === 'string' && value.length > 0 && value.length <= 2048),
    'object identity required',
  )
  return value as OriginalCombatObjectId
}
function point(value: unknown): OriginalCombatLocation {
  return Object.freeze({ low: word(data(value, 'low')), high: word(data(value, 'high')) })
}
function screen(value: unknown): Screen {
  const x = data(value, 'x'),
    y = data(value, 'y')
  check(
    typeof x === 'bigint' && BigInt.asIntN(64, x) === x && typeof y === 'bigint' && BigInt.asIntN(64, y) === y,
    'signed64 projection required',
  )
  return { x, y }
}
function bytes(value: unknown): number[] {
  check(
    Array.isArray(value) &&
      !types.isProxy(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      data(value, 'length') === 200 &&
      Reflect.ownKeys(value).length === 201,
    'full200-byte path DATA required',
  )
  return Array.from({ length: 200 }, (_, i) => integer(data(value, String(i)), -128, 255))
}
function path(h: OriginalProjectileMoveHost): Path {
  const p = call(h, 'path')
  return {
    flags: word(data(p, 'flags')),
    directions: bytes(data(p, 'directions')),
    index: integer(data(p, 'index'), 0, 200),
    count: integer(data(p, 'count'), 0, 200),
    ownerDepth: integer(data(p, 'ownerDepth'), -1, 7),
    from: point(data(p, 'from')),
    target: point(data(p, 'target')),
    maximumSteps: integer(data(p, 'maximumSteps'), 0, 200),
    maximumLimit: integer(data(p, 'maximumLimit'), 0, 200),
    capacity: integer(data(p, 'capacity'), 200, 200),
  }
}
function guarded(h: OriginalProjectileMoveHost, body: () => 0 | 1): 0 | 1 {
  let invoked = false,
    accepted: 0 | 1 | undefined
  const result = call(h, 'guard', [
    () => {
      check(!invoked, 'native guard replay')
      invoked = true
      return (accepted = body())
    },
  ])
  check(invoked && result === accepted && (result === 0 || result === 1), 'actual synchronous guard result required')
  return result
}
const same = (a: OriginalCombatLocation, b: OriginalCombatLocation) => a.low === b.low && a.high === b.high

/**424D90: compare the actual object LOCATION with selector5's goal LOCATION. */
export function originalProjectileAtGoal(h: OriginalProjectileMoveHost): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'), true)
    return same(point(call(h, 'location', [source])), point(call(h, 'goalLocation'))) ? 1 : 0
  })
}
/**424BC0 intentionally discards4B6B10's ART result. It calls no AID setter. */
export function orientOriginalProjectileTowardTarget(h: OriginalProjectileMoveHost): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'), true)!,
      target = id(call(h, 'targetId')),
      parent = id(call(h, 'parentId'), true),
      to = target === null ? point(call(h, 'goalLocation')) : point(call(h, 'location', [target])),
      aid = word(call(h, 'currentAid', [source])),
      from = point(call(h, 'location', [parent])),
      direction = signed(call(h, 'trajectoryDirection', [from, to]))
    word(call(h, 'orientAid', [aid, direction]))
    return 1
  })
}
/**4269D0 writes path ownership before validating the target LOCATION. */
export function prepareOriginalProjectilePath(h: OriginalProjectileMoveHost): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'), true),
      to = point(call(h, 'goalLocation')),
      before = path(h)
    write(h, 'setPath', [{ ...before, ownerDepth: 0 }])
    if ((to.low === 0 && to.high === 0) || (to.low & to.high) >>> 0 === 0xffffffff) return 0
    const built = call(h, 'makePath', [point(call(h, 'location', [source])), to, before.directions]),
      count = integer(data(built, 'count'), 0, 200),
      directions = bytes(data(built, 'bytes'))
    check(count % 2 === 0, 'even straight-path byte count required')
    write(h, 'setPath', [
      { ...before, ownerDepth: 0, directions, count, ...(count ? { index: 0, flags: (before.flags & ~3) >>> 0 } : {}) },
    ])
    return count ? 1 : 0
  })
}
/**42F5C0 starts the real movement animation and records its initial LOCATION. */
export function beginOriginalProjectileMove(h: OriginalProjectileMoveHost): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'), true)!,
      aid = word(call(h, 'currentAid', [source])),
      art = call(h, 'artInfo', [aid]),
      status = signed(data(art, 'status'))
    let interval = 100
    if (status === 0) {
      const fps = word(data(art, 'fps'))
      check(fps !== 0, 'original ART FPS division by zero')
      interval = Math.floor(1000 / fps)
    } else write(h, 'reportArtFailure', [aid])
    write(h, 'setFrameIntervalMs', [interval])
    const p = path(h)
    write(h, 'setPath', [{ ...p, index: 0, flags: (p.flags & ~1) >>> 0 }])
    write(h, 'setGoalAux88', [0])
    write(h, 'setStartLocation', [point(call(h, 'location', [source]))])
    write(h, 'setSlotFlags', [(word(call(h, 'slotFlags')) | 0x10) >>> 0])
    return 1
  })
}
/**42F6A0: advance each signed-byte screen pair, invoke2870 BEFORE a tile
 * crossing's physical placement, then preserve its signed32 offset correction.
 * A fault must roll back the entire callback, including earlier pairs. */
export function updateOriginalProjectileMove(h: OriginalProjectileMoveHost): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'), true)!,
      target = id(call(h, 'targetId')),
      rawSpeed = signed(call(h, 'weaponValue')),
      speed = rawSpeed === 0 ? 4 : rawSpeed
    write(h, 'setDefaultDelayMs', [35])
    const parent = id(call(h, 'parentId')),
      targetLocation = point(call(h, 'goalLocation')),
      originalTarget = id(call(h, 'originalTargetId'))
    if ((path(h).flags & 1) !== 0 || speed <= 0) return 1
    check(speed <= 16384, 'projectile callback operation budget exceeded')
    for (let step = 0; step < speed; step++) {
      const offset = call(h, 'offset', [source]),
        oldX = signed(data(offset, 'x')),
        oldY = signed(data(offset, 'y')),
        old = point(call(h, 'location', [source]))
      const aid = word(call(h, 'currentAid', [source])),
        nextAid = word(call(h, 'nextArtFrame', [aid]))
      write(h, 'installAid', [source, nextAid])
      let p = path(h)
      check(
        p.count % 2 === 0 && p.index % 2 === 0 && p.index + 1 < p.count,
        'actual current straight-path pair required',
      )
      const delta = (n: number) => (n << 24) >> 24
      let x = (oldX + delta(p.directions[p.index]!)) | 0,
        y = (oldY + delta(p.directions[p.index + 1]!)) | 0
      const projected = screen(call(h, 'locationXY', [old])),
        candidate = call(h, 'locationAt', [
          { x: BigInt.asIntN(64, projected.x + BigInt(x) + 40n), y: BigInt.asIntN(64, projected.y + BigInt(y) + 20n) },
        ])
      check(candidate !== null, '4B8730 failed without writing a projectile LOCATION')
      const next = point(candidate)
      if (!same(old, next)) {
        const travelled = call(h, 'distance', [point(call(h, 'startLocation')), point(call(h, 'location', [source]))])
        check(
          typeof travelled === 'bigint' && BigInt.asIntN(64, travelled) === travelled,
          'native signed64 travel distance required',
        )
        write(h, 'crossing', [
          Object.freeze({
            projectileId: source,
            attackerId: parent,
            targetId: target,
            originalTargetId: originalTarget,
            targetLocation,
            nextLocation: next,
            travelled: Number(BigInt.asIntN(32, travelled)),
          }),
        ])
        const flags = word(call(h, 'slotFlags'))
        if ((flags & 2) !== 0 || (flags & 1) === 0) return 0
        if ((word(call(h, 'baseFlags', [source])) & 3) !== 0) return 0
        const after = screen(call(h, 'locationXY', [next]))
        x = Number(BigInt.asIntN(32, BigInt(x) + projected.x - after.x))
        y = Number(BigInt.asIntN(32, BigInt(y) + projected.y - after.y))
      }
      write(h, 'move', [source, next, Object.freeze({ x, y })])
      p = path(h)
      const index = p.index + 2
      if (index >= p.count) {
        const direction = delta(p.directions[0]!),
          following = call(h, 'locationInDirection', [next, direction])
        write(h, 'setGoalLocation', [following === null ? next : point(following)])
        write(h, 'setPath', [{ ...p, index: 0 }])
      } else write(h, 'setPath', [{ ...p, index }])
    }
    return 1
  })
}
