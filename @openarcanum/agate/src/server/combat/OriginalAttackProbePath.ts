// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalCombatObjectId, OriginalCombatLocation } from './OriginalCombatContext'
import type { OriginalAttackPathData } from './OriginalAttackPath'
import { initializeOriginalAttackPath } from './OriginalAttackPathInitialization'
import type { OriginalRunPath } from '../authority/OriginalQueuedRun'
/** Invocation-local numeric bank. This is not the common animation path.
 * 4294F0 initializes00,D0,D4,D8,E0,E4 but leavesCC undefined in the retail
 * stack. Our managed-local-probe200-v1 owns a bounded200-byte output extent;
 * it deliberately does not import or pretend to reproduce stale stack bytes. */
export interface OriginalAttackProbePath {
  readonly capacity: 200
  flags: number
  readonly directions: number[]
  ownerDepth: number
  index: number
  count: number
  maximumSteps: number
  maximumLimit: number
  from?: OriginalCombatLocation
  target?: OriginalCombatLocation
}
export interface OriginalAttackProbeRequest extends OriginalAttackPathData {
  readonly directionOffset: 0 | 1
}
export interface OriginalAttackProbePathHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  targetLocation(): OriginalCombatLocation
  flags(): number
  location(source: OriginalCombatObjectId): OriginalCombatLocation
  intField(source: OriginalCombatObjectId, field: 1 | 3 | 4 | 0x14): number
  canOpenDoors(source: OriginalCombatObjectId): number //45F550
  isBiped(source: OriginalCombatObjectId): number //45F570
  concealed(source: OriginalCombatObjectId): number //45EDE0
  effectiveSneak(source: OriginalCombatObjectId): number //4C60C0 skill6
  nextLocation(from: OriginalCombatLocation, rotation: number): OriginalCombatLocation | null //4B8FF0
  pathCollisionFlags(flags: number): number //41F570
  terrainUnavailable(at: OriginalCombatLocation): number //4D7110
  collides(source: OriginalCombatObjectId, from: OriginalCombatLocation, rotation: number, flags: number): number //43FD70
  preparePath(request: OriginalAttackProbeRequest, mode: 1): number //425BF0
  findPath(request: OriginalAttackProbeRequest): number //41F3C0; writes only its private buffer
  isPc(source: OriginalCombatObjectId): number //40DA20
  stopAction(source: OriginalCombatObjectId): void //4B7C90
  assertionFailed(address: '00426500' | '00426560', line: 0x118d | 0x119f, expression: string): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original attack probe path: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_PROBE_PATH',
  })
}
function bits(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0xffffffff) fail('native DWORD required')
  return v >>> 0
}
function signed(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff)
    fail('native signed result required')
  return v
}
function nothing(v: unknown): void {
  if (v !== undefined) fail('native synchronous void effect required')
}
function point(v: OriginalCombatLocation): OriginalCombatLocation {
  return Object.freeze({ low: bits(v.low), high: bits(v.high) })
}
function rotation(aid: number): number {
  const type = aid >>> 28
  return type === 0 || type === 5 || type === 8 || type === 10 || type === 6 || type === 11
    ? 0
    : type === 9 || type === 14
      ? (aid >>> 9) & 7
      : (aid >>> 11) & 7
}
/**426500 LOCATION wrapper +426560. Source, actor and actual query permission
 * belong to the caller. No candidate common path or Source pose is mutated. */
export function originalAttackProbePath(host: OriginalAttackProbePathHost): 0 | 1 {
  return locationPath(host)
}
/** The same426500/426560 algorithm over the caller's actual candidate common
 * path bank. It preserves its retained extent, maxima, flags and byte suffix;
 * the defining Native owner must independently stage the changed scratch. */
export function originalAttackLocationPath(host: OriginalAttackProbePathHost, path: OriginalRunPath): 0 | 1 {
  return locationPath(host, path)
}
function locationPath(host: OriginalAttackProbePathHost, common?: OriginalRunPath): 0 | 1 {
  return host.guard(() => {
    const source = host.sourceId()
    if (source !== null && (typeof source !== 'string' || !source || source.length > 2048))
      fail('native source identity required')
    if (source === null) nothing(host.assertionFailed('00426500', 0x118d, 'obj != OBJ_HANDLE_NULL'))
    const from = point(host.location(source)),
      target = point(host.targetLocation())
    let flags = bits(host.flags())
    if (source === null) nothing(host.assertionFailed('00426560', 0x119f, 'obj != OBJ_HANDLE_NULL'))
    if (source === null) fail('NULL source cannot own the managed local path')
    const path: OriginalAttackProbePath | OriginalRunPath = common ?? {
      capacity: 200,
      flags: 0,
      directions: [],
      ownerDepth: 0,
      index: 0,
      count: 0,
      maximumSteps: 0,
      maximumLimit: 0,
    }
    let maximum = initializeOriginalAttackPath(path, from, target)
    if (flags & 0x1000) maximum = 200
    if (bits(host.intField(source, 0x14)) & 0x20000) flags |= 6
    if (signed(host.canOpenDoors(source)) === 0) flags |= 2
    if (signed(host.isBiped(source)) === 0) flags |= 4
    if (signed(host.concealed(source)) !== 0 && signed(host.effectiveSneak(source)) < 1) flags |= 0x200
    const direction = rotation(bits(host.intField(source, 1))),
      x = signed(host.intField(source, 3)),
      y = signed(host.intField(source, 4))
    let start = from,
      offset: 0 | 1 = 0
    if (x !== 0 || y !== 0) {
      maximum--
      offset = 1
      const value = host.nextLocation(from, direction)
      if (value === null) return 0
      const next = point(value),
        collisionFlags = bits(host.pathCollisionFlags(flags))
      if (
        signed(host.terrainUnavailable(next)) === 0 &&
        signed(host.collides(source, from, direction, collisionFlags)) === 0
      )
        start = next
      else if (from.low !== next.low || from.high !== next.high) return 0
    }
    const request: OriginalAttackProbeRequest = {
      sourceId: source,
      from: start,
      target,
      maximumSteps: maximum,
      directions: path.directions,
      directionOffset: offset,
      flags: flags >>> 0,
    }
    path.count = signed(host.preparePath(request, 1)) === 0 ? 0 : bits(host.findPath(request))
    if (path.count === 0) {
      if (signed(host.isPc(source)) === 0) nothing(host.stopAction(source))
      return 0
    }
    if (request.directions !== path.directions || request.sourceId !== source)
      fail('private probe output/source identity changed')
    path.index = 0
    path.flags = (path.flags & 0xfffffffc) >>> 0
    path.from = point(request.from)
    path.target = point(request.target)
    if (offset) path.directions[0] = direction
    return 1
  })
}
