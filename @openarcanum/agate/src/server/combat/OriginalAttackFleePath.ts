// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatLocation, OriginalCombatObjectId } from './OriginalCombatContext'
import type { OriginalAttackPathData } from './OriginalAttackPath'
import { initializeOriginalAttackPath } from './OriginalAttackPathInitialization'
import type { OriginalRunPath } from '../authority/OriginalQueuedRun'

/**426A80 numeric control. The caller owns the selected Source view, common
 * bank, actual map geometry, planner and all effects. No immediate movement. */
export interface OriginalAttackFleeRequest extends OriginalAttackPathData {
  readonly directionOffset: 0 | 1
}
export interface OriginalAttackFleePathHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  targetId(): OriginalCombatObjectId
  legacyNetworkFlags(): number
  clientPath(): void
  range(): number
  depth(): number
  slotFlags(): number
  intField(id: OriginalCombatObjectId, key: 0x13 | 0x14 | 1 | 3 | 4): number
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  direction(from: OriginalCombatLocation, to: OriginalCombatLocation): number
  nextLocation(from: OriginalCombatLocation, direction: number): OriginalCombatLocation | null
  setFrameTarget(target: OriginalCombatLocation): void
  preparePath(request: OriginalAttackFleeRequest, mode: 1): number
  findPath(request: OriginalAttackFleeRequest): number
  artRotation(aid: number): number
  withRotation(aid: number, direction: number): number
  installAid(id: OriginalCombatObjectId, aid: number): void
  isPc(id: OriginalCombatObjectId): number
  stopAction(id: OriginalCombatObjectId): void
  refreshAi(id: OriginalCombatObjectId): void //4AF1D0, only positive partial output
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original flee path: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_FLEE_PATH' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function i32(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'native signed32 required',
  )
  return value
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff,
    'native DWORD required',
  )
  return value >>> 0
}
function effect(value: unknown): void {
  check(value === undefined, 'synchronous native void result required')
}
function point(value: OriginalCombatLocation): OriginalCombatLocation {
  check(value && typeof value === 'object' && !types.isProxy(value), 'actual packed LOCATION DATA required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  check(low && high && Object.hasOwn(low, 'value') && Object.hasOwn(high, 'value'), 'LOCATION DATA required')
  return Object.freeze({ low: word(low.value), high: word(high.value) })
}
export function originalAttackFleePath(h: OriginalAttackFleePathHost, path: OriginalRunPath): 0 | 1 {
  return h.guard(() => {
    const actor = h.sourceId(),
      target = h.targetId()
    check(
      typeof actor === 'string' && actor.length > 0 && typeof target === 'string' && target.length > 0,
      'actual non-NULL flee operands required',
    )
    const network = word(h.legacyNetworkFlags())
    if ((network & 1) !== 0 && (network & 2) === 0) {
      effect(h.clientPath())
      return 1
    }
    const range = (i32(h.range()) + 1) | 0,
      from = point(h.location(actor))
    let destination = point(h.location(target))
    if (word(h.intField(target, 0x13)) & 3) return 0
    const direction = i32(h.direction(destination, from))
    check(direction >= 0 && direction < 8, 'native direction0..7 required')
    check(range <= 1024, 'flee target projection exceeds supported execution budget')
    for (let step = 0; step < range; step++) {
      const next = h.nextLocation(destination, direction)
      check(next !== null, 'native map-edge assertion/exit requires its real owner')
      destination = point(next)
    }
    effect(h.setFrameTarget(destination))
    const depth = i32(h.depth())
    check(depth >= 0 && depth < 8, 'actual native frame depth required')
    path.ownerDepth = depth
    const maximum = initializeOriginalAttackPath(path, from, destination)
    let flags = (word(h.intField(actor, 0x14)) & 0x20000) !== 0 ? 6 : 0
    if (word(h.slotFlags()) & 0x400) flags |= 0x78
    const x = i32(h.intField(actor, 3)),
      y = i32(h.intField(actor, 4))
    const directionOffset = x === 0 && y === 0 ? 0 : 1
    //The original solver writes at path+5 between centers, reserving byte0.
    //Its count remains the solver's count; it is never incremented for byte0.
    const request: OriginalAttackFleeRequest = {
      sourceId: actor,
      from: point(h.location(actor)),
      target: destination,
      maximumSteps: directionOffset ? (maximum - 1) | 0 : maximum,
      directions: path.directions,
      directionOffset,
      flags,
    }
    const stop = () => {
      if (i32(h.isPc(actor)) === 0) effect(h.stopAction(actor))
    }
    //A refused425BF0 preserves the previous count/index/locations and bytes.
    if (i32(h.preparePath(request, 1)) === 0) {
      stop()
      return 0
    }
    const count = word(h.findPath(request))
    check(count <= path.capacity, 'flee route exceeds its actual bank')
    check(
      request.sourceId === actor && request.directions === path.directions,
      'flee planner replaced its actual operands/output bank',
    )
    path.count = count
    path.from = point(request.from)
    path.target = destination
    if (count === 0) {
      stop()
      return 0
    }
    if (i32(request.partialCount) !== 0) {
      path.flags = (path.flags | 0x20) >>> 0
      effect(h.refreshAi(actor))
    }
    path.index = 0
    path.flags = (path.flags & 0xfffffffc) >>> 0
    if (directionOffset) {
      const aid = word(h.intField(actor, 1)),
        rotation = i32(h.artRotation(aid)),
        first = word(path.directions[1])
      check(rotation >= 0 && rotation < 8 && first <= 255, 'actual ART rotation and signed path byte required')
      if (rotation === (first << 24) >> 24) path.index = 1
      else {
        const opposite = (rotation + 4) & 7
        //426DFB discards502930's return.426E00 reloads the ORIGINAL AID for
        //43EB30, then426E13 writes the opposite direction into reserved byte0.
        word(h.withRotation(aid, opposite))
        effect(h.installAid(actor, aid))
        path.directions[0] = opposite
      }
    }
    return 1
  })
}
