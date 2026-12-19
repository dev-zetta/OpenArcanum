// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { performance } from 'node:perf_hooks'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { findOriginalRunPath, type OriginalRunPlannerResult, type OriginalRunPlannerHost } from './OriginalRunPlanner'
import type { OriginalGreedyPathRequest } from './OriginalGreedyPath'
import type { OriginalRetreatPathRequest } from './OriginalRetreatPath'
import {
  originalSpellLocationInDirection,
  originalSpellLocationAdvance,
  originalSpellRotationBetween,
  type OriginalSpellGeometryContext,
} from './OriginalSpellGeometry'
import {
  originalActorCollisionFlags,
  originalActorCollisionTraversal,
  originalActorCollisionBlocked,
  originalActorCollisionPortalBlocker,
  firstOriginalActorRestriction,
  originalActorObjectRestricts,
  firstOriginalActorSpecialRestriction,
  type OriginalActorCollisionHost,
} from './OriginalActorCollision'
import { originalPortalPermission } from './OriginalPortalPermission'
import { originalAttackNearCollision } from '../combat/OriginalAttackNearCollision'
import { queryOriginalActorScenery } from './OriginalActorScenery'

type Point = readonly [number, number]
/** Scalar inputs only. The authority adapter must independently authenticate
 * their owners and keep passive reservations until its pre-Motion finalizer.
 * These values, and the result below, grant no world or movement authority. */
export interface OriginalNpcPlanningRow {
  readonly handle: OriginalObjectHandle
  readonly type: number
  readonly baseFlags: number
  readonly currentArt: number | null
  readonly spellFlags: number | null
  readonly dead: boolean | null
  readonly portal: Readonly<{ flags: number; open: boolean; unlock: 'unbound' | 'bound' | 'unavailable' }> | null
  readonly sceneryGoals: 'empty' | 'unsupported' | 'unavailable'
}
export interface OriginalNpcPlanningData {
  /** Native low/high upper limits, exclusive, as used by4B8FF0. */
  readonly limits: Point
  /** Complete already-loaded native low/high sector coordinates. */
  readonly coverage: readonly Point[]
  readonly rows: readonly OriginalNpcPlanningRow[]
  /** Exact loaded-link order. An omitted bucket in covered space is empty. */
  readonly loaded: readonly Readonly<{ location: Point; rows: readonly number[] }>[]
  /** Materialized immutable terrain for the native search window and target.
   * Missing cells refuse only when reached; they never become walkable. */
  readonly terrain: readonly Readonly<{ location: Point; blocked: 0 | 1; ignoreBlocked: 0 | 1 }>[]
  readonly pcLeader: OriginalObjectHandle | null
}
export interface OriginalNpcPlanningBudget {
  readonly window: number
  readonly count: number
  readonly elapsed: number
  readonly initialized?: boolean
}
/** PC15 has its own restriction-mode operand and never consumes the NPC16
 * weighted-search throttle. Scalar data grants no authority to move a PC. */
export interface OriginalPcPortalPermission {
  readonly portal: OriginalObjectHandle
  readonly rotation: number
  readonly code: number
}
export interface OriginalPcPlanningData extends OriginalNpcPlanningData {
  readonly restrictionMode: number
  readonly portalPermissions?: readonly OriginalPcPortalPermission[]
}
/** Read-only service dependency. The actual PC image may resolve an absent
 * Unlock default outside the closed solver, then replay unchanged scalar data. */
export class OriginalPcPortalPermissionRequired extends Error {
  readonly code = 'ORIGINAL_PC_PORTAL_PERMISSION_REQUIRED'
  constructor(
    readonly portal: OriginalObjectHandle,
    readonly rotation: number,
  ) {
    super('Original PC planning requires its actual Portal permission services')
  }
}
export interface OriginalNpcPlanningPolicy {
  readonly npcSearchCountLimit: number
  readonly npcSearchElapsedLimit: number
}
export interface OriginalNpcPlanningSearchResult {
  readonly path: OriginalRunPlannerResult
  readonly budget: OriginalNpcPlanningBudget
  readonly reachedRows: readonly number[]
  /** Per-port consumption, so a boundary review cannot eagerly demand a
   * service that the native branch skipped (for example a damaged Portal). */
  readonly spellRows: readonly number[]
  readonly lifeRows: readonly number[]
  readonly portalStateRows: readonly number[]
  readonly portalPermissionRows: readonly number[]
  readonly sceneryGoalRows: readonly number[]
  readonly leaderRead: boolean
  /** The real ScriptEngine must reserve these absent Unlock3 attachments
   * before accepting the result. Bound hooks are an execution boundary. */
  readonly absentUnlockRows: readonly number[]
  readonly queries: number
}
export interface OriginalPcNearCollisionRequest {
  readonly actor: OriginalObjectHandle
  readonly targetHandle: OriginalObjectHandle
  readonly from: Point
  readonly target: Point
  readonly rotation: number
  readonly collisionFlags: number
}
export type OriginalPcNearCollisionResult = Omit<OriginalNpcPlanningSearchResult, 'path' | 'budget'> & {
  readonly blocked: 0 | 1
}
export interface OriginalPcProbeCollisionRequest {
  readonly actor: OriginalObjectHandle
  readonly from: Point
  readonly rotation: number
  readonly collisionFlags: number
}
export type OriginalPcProbeCollisionResult = OriginalPcNearCollisionResult & { readonly softPenalty: 0 | 1 }
export interface OriginalPcMovementGeometryRequest {
  readonly actor: OriginalObjectHandle
  readonly from: Point
  readonly direction: number
}
export type OriginalPcMovementGeometryResult = Omit<OriginalNpcPlanningSearchResult, 'path' | 'budget'> & {
  readonly matched: 0 | 1
  readonly target: OriginalObjectHandle | null
}
/** Original4F08C0 ->502B50 reads the frame of an actual Window word.
 * Interactive Doors require their maintained controller state instead. */
export function originalNpcPlanningWindowOpen(aid: number | null): boolean | null {
  return aid !== null && aid >>> 28 === 3 && (aid & 0x400) === 0 ? ((aid >>> 14) & 31) !== 0 : null
}
const descriptor = Object.getOwnPropertyDescriptor,
  keys = Reflect.ownKeys,
  prototype = Object.getPrototypeOf,
  freeze = Object.freeze,
  mapGet = Map.prototype.get,
  mapSet = Map.prototype.set,
  mapHas = Map.prototype.has,
  mapDelete = Map.prototype.delete,
  now = performance.now.bind(performance)
const clock = () => Math.floor(now()) >>> 0
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC planning image: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_PLANNING_IMAGE',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function fields(input: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      [Object.prototype, null].includes(prototype(input)) &&
      keys(input).length === names.length,
    'exact scalar DATA record required',
  )
  const output: Record<string, unknown> = Object.create(null)
  for (const name of names) {
    const d = descriptor(input, name)
    check(d && Object.hasOwn(d, 'value'), 'accessor refused: ' + name)
    output[name] = d.value
  }
  return output
}
function list(input: unknown, maximum: number): readonly unknown[] {
  check(
    Array.isArray(input) && !types.isProxy(input) && prototype(input) === Array.prototype,
    'ordinary dense DATA array required',
  )
  const length = descriptor(input, 'length')?.value
  check(
    Number.isInteger(length) && length >= 0 && length <= maximum && keys(input).length === length + 1,
    'bounded dense DATA array required',
  )
  const out: unknown[] = []
  for (let index = 0; index < length; index++) {
    const d = descriptor(input, String(index))
    check(d && Object.hasOwn(d, 'value'), 'array accessor refused')
    out.push(d.value)
  }
  return out
}
function integer(value: unknown, maximum = 0xffffffff): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= maximum,
    'unsigned scalar required',
  )
  return value
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed scalar required',
  )
  return value
}
function bool(value: unknown): boolean {
  check(typeof value === 'boolean', 'boolean scalar required')
  return value
}
function point(value: unknown): Point {
  const a = list(value, 2)
  check(a.length === 2, 'native point required')
  return freeze([integer(a[0], 0x7fffffff), integer(a[1], 0x7fffffff)])
}
function handle(value: unknown): OriginalObjectHandle {
  const d = fields(value, ['low', 'high'])
  return freeze({ low: integer(d.low), high: integer(d.high) })
}
const handleKey = (value: OriginalObjectHandle) => value.low + ':' + value.high,
  pointKey = (value: Point) => value[0] + ':' + value[1],
  packed = (value: Point): OriginalObjectHandle => freeze({ low: value[0], high: value[1] }),
  pair = (value: OriginalObjectHandle): Point => freeze([value.low, value.high]),
  nullHandle = freeze({ low: 0, high: 0 })
function copyRow(input: unknown): OriginalNpcPlanningRow {
  const d = fields(input, [
      'handle',
      'type',
      'baseFlags',
      'currentArt',
      'spellFlags',
      'dead',
      'portal',
      'sceneryGoals',
    ]),
    h = handle(d.handle)
  check(h.low !== 0 || h.high !== 0, 'nonnull image handle required')
  let portal: OriginalNpcPlanningRow['portal'] = null
  if (d.portal !== null) {
    const p = fields(d.portal, ['flags', 'open', 'unlock'])
    check(
      p.unlock === 'unbound' || p.unlock === 'bound' || p.unlock === 'unavailable',
      'explicit Unlock availability required',
    )
    portal = freeze({ flags: integer(p.flags), open: bool(p.open), unlock: p.unlock })
  }
  check(
    d.sceneryGoals === 'empty' || d.sceneryGoals === 'unsupported' || d.sceneryGoals === 'unavailable',
    'explicit Scenery availability required',
  )
  return freeze({
    handle: h,
    type: integer(d.type, 17),
    baseFlags: integer(d.baseFlags),
    currentArt: d.currentArt === null ? null : integer(d.currentArt),
    spellFlags: d.spellFlags === null ? null : integer(d.spellFlags),
    dead: d.dead === null ? null : bool(d.dead),
    portal,
    sceneryGoals: d.sceneryGoals,
  })
}
/** A fixed host over a private scalar copy. No caller callbacks, entities,
 * components, scripts, RNG or mutable owner services run inside the solver.
 * Native algorithms, query order, reached refusals and clock points remain
 * those of41F3C0/41F840/41F9F0 and43FE00. */
export function searchOriginalNpcPlanningImage(
  data: OriginalNpcPlanningData,
  input: OriginalGreedyPathRequest | OriginalRetreatPathRequest,
  budget: OriginalNpcPlanningBudget,
  policy: OriginalNpcPlanningPolicy,
): OriginalNpcPlanningSearchResult {
  return searchActorImage(data, input, budget, policy, 16) as OriginalNpcPlanningSearchResult
}
export function searchOriginalPcPlanningImage(
  data: OriginalPcPlanningData,
  input: OriginalGreedyPathRequest | OriginalRetreatPathRequest,
  budget: OriginalNpcPlanningBudget,
  policy: OriginalNpcPlanningPolicy,
): OriginalNpcPlanningSearchResult {
  return searchActorImage(data, input, budget, policy, 15) as OriginalNpcPlanningSearchResult
}
/**425840 over the same detached collision image. The target NoBlock bracket
 * exists only inside this synchronous numeric query; no Source flag is written. */
export function queryOriginalPcNearCollision(
  data: OriginalPcPlanningData,
  input: OriginalPcNearCollisionRequest,
): OriginalPcNearCollisionResult {
  const d = fields(input, ['actor', 'targetHandle', 'from', 'target', 'rotation', 'collisionFlags']),
    near = freeze({
      actor: handle(d.actor),
      targetHandle: handle(d.targetHandle),
      from: point(d.from),
      target: point(d.target),
      rotation: integer(d.rotation, 7),
      collisionFlags: integer(d.collisionFlags, 3),
    })
  return searchActorImage(
    data,
    { actor: near.actor, from: near.from, target: near.target, flags: 0, maximumSteps: 1 },
    { window: 0, count: 0, elapsed: 0 },
    { npcSearchCountLimit: 0, npcSearchElapsedLimit: 0 },
    15,
    near,
  ) as OriginalPcNearCollisionResult
}
/**4273B0 and440700 share the captured ordered population, without searching,
 * charging an NPC budget or granting a live actor/Portal mutation. */
export function queryOriginalPcMovementGeometry(
  data: OriginalPcPlanningData,
  input: OriginalPcMovementGeometryRequest,
  kind: 'scenery' | 'blocker',
): OriginalPcMovementGeometryResult {
  check(kind === 'scenery' || kind === 'blocker', 'original PC movement geometry operation required')
  const d = fields(input, ['actor', 'from', 'direction']),
    actor = handle(d.actor),
    from = point(d.from),
    direction = integer(d.direction, 7)
  return searchActorImage(
    data,
    { actor, from, target: from, flags: 0, maximumSteps: 1 },
    { window: 0, count: 0, elapsed: 0 },
    { npcSearchCountLimit: 0, npcSearchElapsedLimit: 0 },
    15,
    undefined,
    { kind, direction },
  ) as OriginalPcMovementGeometryResult
}
/** Actual43FD70 for426560, without the target NoBlock bracket used by425840.
 * This numeric result grants no PC origin or movement permission. */
export function queryOriginalPcProbeCollision(
  data: OriginalPcPlanningData,
  input: OriginalPcProbeCollisionRequest,
): OriginalPcProbeCollisionResult {
  const d = fields(input, ['actor', 'from', 'rotation', 'collisionFlags']),
    collision = {
      actor: handle(d.actor),
      from: point(d.from),
      rotation: integer(d.rotation, 7),
      collisionFlags: integer(d.collisionFlags, 7),
    }
  return searchActorImage(
    data,
    { actor: collision.actor, from: collision.from, target: collision.from, flags: 0, maximumSteps: 1 },
    { window: 0, count: 0, elapsed: 0 },
    { npcSearchCountLimit: 0, npcSearchElapsedLimit: 0 },
    15,
    undefined,
    undefined,
    collision,
  ) as OriginalPcProbeCollisionResult
}
function searchActorImage(
  data: OriginalNpcPlanningData,
  input: OriginalGreedyPathRequest | OriginalRetreatPathRequest,
  budget: OriginalNpcPlanningBudget,
  policy: OriginalNpcPlanningPolicy,
  moverType: 15 | 16,
  near?: OriginalPcNearCollisionRequest,
  movement?: { readonly kind: 'scenery' | 'blocker'; readonly direction: number },
  probe?: OriginalPcProbeCollisionRequest,
):
  | OriginalNpcPlanningSearchResult
  | OriginalPcNearCollisionResult
  | OriginalPcMovementGeometryResult
  | OriginalPcProbeCollisionResult {
  const hasPermissions =
      moverType === 15 &&
      !!(data && typeof data === 'object' && !types.isProxy(data) && descriptor(data, 'portalPermissions')),
    d = fields(data, [
      'limits',
      'coverage',
      'rows',
      'loaded',
      'terrain',
      'pcLeader',
      ...(moverType === 15 ? ['restrictionMode'] : []),
      ...(hasPermissions ? ['portalPermissions'] : []),
    ]),
    limits = point(d.limits),
    rows = freeze(list(d.rows, 100000).map(copyRow)),
    byHandle = new Map<string, number>(),
    coverage = new Map<string, true>(),
    loaded = new Map<string, readonly number[]>(),
    terrain = new Map<string, Readonly<{ blocked: 0 | 1; ignoreBlocked: 0 | 1 }>>()
  check(limits[0] > 0 && limits[1] > 0, 'positive map limits required')
  for (let index = 0; index < rows.length; index++) {
    const key = handleKey(rows[index]!.handle)
    check(!mapHas.call(byHandle, key), 'duplicate image handle')
    mapSet.call(byHandle, key, index)
  }
  for (const raw of list(d.coverage, 4096)) {
    const p = point(raw),
      key = pointKey(p)
    check(!mapHas.call(coverage, key), 'duplicate covered sector')
    mapSet.call(coverage, key, true)
  }
  const covered = (p: Point) => {
    check(
      p[0] < limits[0] &&
        p[1] < limits[1] &&
        mapHas.call(coverage, Math.floor(p[0] / 64) + ':' + Math.floor(p[1] / 64)),
      'query outside complete loaded coverage',
    )
  }
  for (const raw of list(d.loaded, 100000)) {
    const b = fields(raw, ['location', 'rows']),
      p = point(b.location),
      indices = list(b.rows, 4096).map(v => integer(v, rows.length - 1)),
      seen = new Set<number>()
    covered(p)
    check(!mapHas.call(loaded, pointKey(p)), 'duplicate loaded bucket')
    for (const index of indices) {
      check(index < rows.length && !seen.has(index), 'unknown or repeated loaded row')
      seen.add(index)
    }
    mapSet.call(loaded, pointKey(p), freeze(indices))
  }
  for (const raw of list(d.terrain, 8192)) {
    const t = fields(raw, ['location', 'blocked', 'ignoreBlocked']),
      p = point(t.location),
      key = pointKey(p)
    check(!mapHas.call(terrain, key), 'duplicate terrain cell')
    mapSet.call(
      terrain,
      key,
      freeze({ blocked: integer(t.blocked, 1) as 0 | 1, ignoreBlocked: integer(t.ignoreBlocked, 1) as 0 | 1 }),
    )
  }
  const hasRetreat = !!(
      input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      descriptor(input, 'retreatDistance')
    ),
    leader = d.pcLeader === null ? null : handle(d.pcLeader),
    r = fields(
      input,
      hasRetreat
        ? ['actor', 'from', 'target', 'flags', 'maximumSteps', 'retreatDistance']
        : ['actor', 'from', 'target', 'flags', 'maximumSteps'],
    ),
    actor = handle(r.actor),
    request: OriginalGreedyPathRequest | OriginalRetreatPathRequest = freeze({
      actor,
      from: point(r.from),
      target: point(r.target),
      flags: integer(r.flags),
      maximumSteps: integer(r.maximumSteps, 4096),
      ...(hasRetreat ? { retreatDistance: signed(r.retreatDistance) } : {}),
    }),
    hasInitialized = !!(
      budget &&
      typeof budget === 'object' &&
      !types.isProxy(budget) &&
      descriptor(budget, 'initialized')
    ),
    b = fields(budget, hasInitialized ? ['window', 'count', 'elapsed', 'initialized'] : ['window', 'count', 'elapsed']),
    p = fields(policy, ['npcSearchCountLimit', 'npcSearchElapsedLimit']),
    state = {
      window: integer(b.window),
      count: signed(b.count),
      elapsed: signed(b.elapsed),
      ...(hasInitialized ? { initialized: bool(b.initialized) } : {}),
    },
    countLimit = integer(p.npcSearchCountLimit, 0x7fffffff),
    elapsedLimit = integer(p.npcSearchElapsedLimit, 0x7fffffff)
  check(((request.flags & 0x800) !== 0) === hasRetreat, 'native retreat flag and input distance must be paired')
  const selected = mapGet.call(byHandle, handleKey(actor)) as number | undefined
  check(
    selected !== undefined && rows[selected]!.type === moverType,
    moverType === 15 ? 'native PC mover required' : 'native NPC mover required',
  )
  const restrictionMode = moverType === 15 ? integer(d.restrictionMode) : null
  if (moverType === 15) check(leader === null, 'PC planning must not substitute an NPC leader')
  if (leader !== null) {
    const index = mapGet.call(byHandle, handleKey(leader)) as number | undefined
    check(index !== undefined && rows[index]!.type === 15, 'actual PC leader row required')
  }
  const permissions = new Map<string, number>()
  if (hasPermissions)
    for (const input of list(d.portalPermissions, 256)) {
      const p = fields(input, ['portal', 'rotation', 'code']),
        h = handle(p.portal),
        index = mapGet.call(byHandle, handleKey(h)) as number | undefined,
        key = handleKey(h) + ':' + integer(p.rotation, 7)
      check(
        index !== undefined && rows[index]!.type === 1 && !mapHas.call(permissions, key),
        'known unique Portal permission required',
      )
      mapSet.call(permissions, key, integer(p.code, 5))
    }
  const reached = new Set<number>(),
    absentUnlock = new Set<number>(),
    spellRows = new Set<number>(),
    lifeRows = new Set<number>(),
    portalStateRows = new Set<number>(),
    portalPermissionRows = new Set<number>(),
    sceneryGoalRows = new Set<number>(),
    queries = new Map<object, readonly OriginalObjectHandle[]>()
  let queryCount = 0,
    leaderRead = false,
    targetFlags: number | undefined
  const fact = (h: OriginalObjectHandle) => {
      const index = mapGet.call(byHandle, handleKey(h)) as number | undefined
      check(index !== undefined, 'unknown image object')
      reached.add(index)
      return rows[index]!
    },
    consume = (set: Set<number>, h: OriginalObjectHandle) => {
      const row = fact(h)
      set.add(mapGet.call(byHandle, handleKey(h)) as number)
      return row
    },
    geometry: OriginalSpellGeometryContext = freeze({
      mode: 'isometric',
      origin: freeze({ x: 0n, y: 0n }),
      limits: freeze({ x: BigInt(limits[0]), y: BigInt(limits[1]) }),
      zoom: 1,
    }),
    adjacent = (at: OriginalObjectHandle, dir: number) => originalSpellLocationInDirection(at, dir, geometry),
    acquire = (at: OriginalObjectHandle, mask: number) => {
      const p = pair(at)
      covered(p)
      const indices = (mapGet.call(loaded, pointKey(p)) ?? []) as readonly number[],
        selected: OriginalObjectHandle[] = []
      for (const index of indices) {
        const row = rows[index]!
        if ((row.baseFlags & 3) === 0 && (mask & (2 ** row.type)) !== 0) selected.push(row.handle)
      }
      const token = freeze({})
      mapSet.call(queries, token, freeze(selected))
      queryCount++
      return token
    },
    handles = (token: object) => {
      const value = mapGet.call(queries, token) as readonly OriginalObjectHandle[] | undefined
      check(value, 'query expired')
      return value
    },
    cleanup = (token: object) => {
      check(mapHas.call(queries, token), 'query cleanup replay')
      mapDelete.call(queries, token)
    },
    finishQuery = <T>(at: Point, mask: number, visit: (values: readonly OriginalObjectHandle[]) => T) => {
      const token = acquire(packed(at), mask)
      try {
        return visit(handles(token))
      } finally {
        cleanup(token)
      }
    }
  const host: OriginalActorCollisionHost<OriginalObjectHandle, object> = {
    queryLocation: acquire,
    handles,
    cleanupQuery: cleanup,
    objectType: h => fact(h).type,
    objectFlags: h =>
      near && handleKey(h) === handleKey(near.targetHandle) && targetFlags !== undefined
        ? targetFlags
        : fact(h).baseFlags,
    currentArt: h => {
      const row = fact(h)
      check(
        (row.type === 0 || row.type === 1) && row.currentArt !== null,
        'reached Wall/Portal CURRENT_AID unavailable',
      )
      return row.currentArt
    },
    artRotation: aid => {
      check(aid >>> 28 === 1 || aid >>> 28 === 3, 'native Wall/Portal family required')
      return (aid >>> 11) & 7
    },
    wallPiece: aid => {
      check(aid >>> 28 === 1, 'native Wall family required')
      return (aid >>> 14) & 63
    },
    portalDamage: aid => {
      check(aid >>> 28 === 3, 'native Portal family required')
      return aid & 0x200
    },
    spellFlags: h => {
      const value = consume(spellRows, h).spellFlags
      check(value !== null, 'reached Spell flags unavailable')
      return value
    },
    portalOpen: h => {
      const row = consume(portalStateRows, h)
      check(row.type === 1, 'native Portal required')
      if (row.portal) return row.portal.open
      // Source windows have no interactive Door owner. Original4F08C0 reads
      // CURRENT_AID->502B50 only; Ground retains that actual word separately.
      // Do not infer an unavailable interactive Door's maintained state.
      const open = originalNpcPlanningWindowOpen(row.currentArt)
      check(open !== null, 'reached Portal state unavailable at handle ' + row.handle.low + ':' + row.handle.high)
      return open
    },
    portalBlocks: (mover, h, rotation) => {
      check(handleKey(mover) === handleKey(actor), 'another planning mover supplied')
      const row = consume(portalPermissionRows, h),
        portal = row.portal
      check(
        row.type === 1 && portal,
        'reached Portal permission unavailable at handle ' + row.handle.low + ':' + row.handle.high,
      )
      const cached = freeze({}),
        code = mapGet.call(permissions, handleKey(h) + ':' + rotation) as number | undefined,
        service = (detail: string): never => {
          if (moverType !== 15) fail(detail)
          if (code !== undefined) throw cached
          throw new OriginalPcPortalPermissionRequired(h, rotation)
        }
      try {
        return (
          originalPortalPermission({
            readFlags: () => portal.flags,
            actorType: () => fact(mover).type,
            unlock: () => {
              check(portal.unlock !== 'unavailable', 'reached original Unlock3 source slot unavailable')
              check(portal.unlock === 'unbound', 'reached Unlock3 requires script execution')
              absentUnlock.add(mapGet.call(byHandle, handleKey(h)) as number)
              return true
            },
            hasPcLeader: () => {
              leaderRead = true
              return leader !== null
            },
            indoorToOutdoorBypass: () => service('reached directional Portal permission unavailable'),
            hour: () => service('reached Portal hour unavailable'),
            readKeyID: () => service('reached Portal key ID unavailable'),
            hasKey: () => service('reached Portal keyring unavailable'),
          }) !== 0
        )
      } catch (error) {
        if (error === cached) return code !== 0
        throw error
      }
    },
    isDead: h => {
      const row = consume(lifeRows, h)
      check(
        (row.type === 15 || row.type === 16) && row.dead !== null,
        'reached canonical life unavailable at handle ' + row.handle.low + ':' + row.handle.high,
      )
      return row.dead
    },
    locationInDirection: adjacent,
    leader: h => {
      check(handleKey(h) === handleKey(actor), 'restriction mover differs')
      fact(h)
      leaderRead = true
      return leader
    },
    restrictionMode: () => {
      check(restrictionMode !== null, 'reached PC-led restriction mode unavailable')
      return restrictionMode
    },
    pcLedRestriction: () => fail('reached PC-led restriction unavailable'),
    hasGoal: h => {
      const row = consume(sceneryGoalRows, h)
      check(row.type === 3 && row.sceneryGoals === 'empty', 'reached Scenery fire goals unavailable')
      return 0
    },
  }
  const terrainBlocked = (at: Point, ignore: boolean) => {
      covered(at)
      const value = mapGet.call(terrain, pointKey(at)) as { blocked: 0 | 1; ignoreBlocked: 0 | 1 } | undefined
      check(value, 'reached terrain cell unavailable')
      return ignore ? value.ignoreBlocked : value.blocked
    },
    common = {
      collisionFlags: originalActorCollisionFlags,
      terrainBlocked,
      restrictionObject: (p: Point) => firstOriginalActorRestriction(packed(p), host) ?? nullHandle,
      objectRestricts: (a: OriginalObjectHandle, h: OriginalObjectHandle) => originalActorObjectRestricts(a, h, host),
      specialRestriction: (p: Point) => firstOriginalActorSpecialRestriction(packed(p), host) ?? nullHandle,
    }
  const indices = (set: Set<number>) => freeze([...set].sort((a, b) => a - b)),
    consumption = () => ({
      reachedRows: indices(reached),
      spellRows: indices(spellRows),
      lifeRows: indices(lifeRows),
      portalStateRows: indices(portalStateRows),
      portalPermissionRows: indices(portalPermissionRows),
      sceneryGoalRows: indices(sceneryGoalRows),
      absentUnlockRows: indices(absentUnlock),
      leaderRead,
      queries: queryCount,
    })
  if (movement) {
    const from = packed(request.from),
      result =
        movement.kind === 'scenery'
          ? queryOriginalActorScenery<OriginalObjectHandle>(from, movement.direction, {
              withObjects: (at, mask, body) => finishQuery(pair(at), mask, body),
              currentArt: h => {
                const row = fact(h)
                check(row.type === 0 && row.currentArt !== null, 'reached scenery Wall CURRENT_AID unavailable')
                return row.currentArt
              },
              validatePortal: h => check(fact(h).type === 1, 'reached scenery Portal required'),
              locationInDirection: adjacent,
            })
          : (() => {
              const r = originalActorCollisionPortalBlocker(
                { mover: actor, location: from, rotation: movement.direction, flags: 0 },
                host,
              )
              return { matched: r.matched, target: r.matched ? r.blocker : null }
            })()
    check(queries.size === 0, 'PC movement geometry query borrow leaked')
    return freeze({ matched: result.matched, target: result.target, ...consumption() })
  }
  if (probe) {
    const result = originalActorCollisionBlocked(
      { mover: actor, location: packed(probe.from), rotation: probe.rotation, flags: probe.collisionFlags },
      host,
    )
    check(queries.size === 0, 'PC probe collision query borrow leaked')
    return freeze({ ...result, ...consumption() })
  }
  if (near) {
    check(mapHas.call(byHandle, handleKey(near.targetHandle)), 'near-target handle is outside the captured image')
    let originalFlags: number | undefined
    const blocked = originalAttackNearCollision({
      guard: body => body(),
      collisionFlags: () => near.collisionFlags,
      terrainBlocked: () => terrainBlocked(near.target, false),
      targetFlags: () => (targetFlags = originalFlags = fact(near.targetHandle).baseFlags),
      setTargetNoBlock: () => {
        check(targetFlags !== undefined, 'near-target flag bracket missing')
        targetFlags = (targetFlags | 0x400) >>> 0
      },
      clearTargetNoBlock: () => {
        check(targetFlags !== undefined, 'near-target flag bracket missing')
        targetFlags = (targetFlags & ~0x400) >>> 0
      },
      traverse: flags => {
        const r = originalActorCollisionTraversal(
          { mover: actor, location: packed(near.from), rotation: near.rotation, flags },
          host,
        )
        return freeze({ status: r.status, hasBlocker: r.blocker !== null, blockerClass: r.blockerClass })
      },
    })
    check(targetFlags === originalFlags && queries.size === 0, 'near-target bracket or query borrow leaked')
    return freeze({ blocked, ...consumption() })
  }
  const planner: OriginalRunPlannerHost = {
    advanceInDirection: (from, direction, distance) =>
      pair(originalSpellLocationAdvance(packed(from), direction, distance, geometry).location),
    greedy: {
      ...common,
      directionToward: (a, b) => originalSpellRotationBetween(packed(a), packed(b)),
      adjacent: (p, d) => {
        const result = adjacent(packed(p), d)
        check(result, 'greedy adjacent outside native map limits')
        return pair(result)
      },
      collision: (mover, p, d, f) =>
        originalActorCollisionBlocked({ mover, location: packed(p), rotation: d, flags: f }, host),
    },
    weighted: {
      ...common,
      beginSearch: () => {
        //41F9F0 reads type first. Only NPC16 samples/updates the global budget;
        // PC15 bypasses even an exhausted or expired NPC window unchanged.
        if (moverType === 15) {
          let complete = false
          return freeze({
            admitted: true,
            finish() {
              check(!complete, 'search clock completion replay')
              complete = true
            },
          })
        }
        const time = clock()
        if (!(hasInitialized ? state.initialized : state.window !== 0) || ((time - state.window) | 0) > 999) {
          state.window = time
          if (hasInitialized) state.initialized = true
          state.count = 0
          state.elapsed = 0
        }
        if (state.count > countLimit || state.elapsed > elapsedLimit) return freeze({ admitted: false })
        state.count = (state.count + 1) | 0
        const start = clock()
        let complete = false
        return freeze({
          admitted: true,
          finish() {
            check(!complete, 'search clock completion replay')
            complete = true
            if (start !== 0) state.elapsed = (state.elapsed + ((clock() - start) | 0)) | 0
          },
        })
      },
      adjacent: (p, d) => {
        const result = adjacent(packed(p), d)
        return result === null ? null : pair(result)
      },
      collision: (mover, p, d, f) => {
        const result = originalActorCollisionTraversal({ mover, location: packed(p), rotation: d, flags: f }, host)
        if (result.blocker && (d & 1) !== 0)
          check(result.blockerClass !== null, 'native blocker class is indeterminate')
        return {
          status: result.status,
          blocker: result.blocker ?? nullHandle,
          classification: result.blockerClass ?? 0,
          softPenalty: result.softPenalty,
        }
      },
      lightValue: () => fail('reached native light numeric query unavailable'),
    },
    destinationBlocked: at =>
      finishQuery(at, 0x1800c, values => {
        for (const h of values) {
          if (host.objectFlags(h) & 0x400) continue
          const type = host.objectType(h)
          if ((type !== 15 && type !== 16) || !host.isDead(h)) return 1
        }
        return 0
      }),
  }
  const path = findOriginalRunPath(request, planner)
  check(queries.size === 0, 'planning query leaked')
  return freeze({ path, budget: freeze({ ...state }), ...consumption() })
}
