// SPDX-License-Identifier: GPL-3.0-or-later

/** Distinct calls to native004AEB70. Feedback deliberately ignores its result;
 * it can still execute Unlock3 and must share the caller's script draft. */
export type OriginalPortalPermissionStage =
  'outer-probe' | 'outer-feedback' | 'attempt-actor' | 'attempt-probe' | 'attempt-feedback' | 'post-use'

export interface OriginalPortalGoalHost {
  /** Native004284A0: prove Portal type before callbacks that assume it. */
  isPortal(): boolean
  /** Native004284F0: closed and idle; this is not just the current ART frame. */
  isClosedIdle(): boolean
  /** Only native Off/Destroyed. Other permission predicates belong below. */
  isAvailable(): boolean
  /** Native00428690's actor checks, preceding its unguarded permission call. */
  actorCanOpen(): boolean
  permission(stage: OriginalPortalPermissionStage): boolean
  /** Native00428A10, including its own source preconditions and Use1. */
  use(): boolean
  /** Native00428620: null/Off/Destroyed/MagicallyHeld checks. Occupancy, when
   * enforced, is the authority's separate default-action guard. */
  canClose(): boolean
  /** Stage the authority's existing instant-frame default for goal004246E0.
   * Native animation queue capacity/failure and duration are not implemented. */
  queueAnimation(open: boolean): void
}

export type OriginalPortalGoalStop =
  | 'queued'
  | 'outer-not-portal'
  | 'outer-not-closed'
  | 'outer-closed'
  | 'outer-denied'
  | 'attempt-not-portal'
  | 'attempt-not-closed'
  | 'attempt-closed'
  | 'actor-denied'
  | 'attempt-permission-denied'
  | 'attempt-probe-denied'
  | 'use-veto'
  | 'post-unavailable'
  | 'post-denied'
  | 'close-denied'
export interface OriginalPortalGoalResult {
  readonly goal: 'open' | 'close'
  readonly outcome: 'queued' | 'blocked'
  readonly stop: OriginalPortalGoalStop
  readonly permissionCalls: number
  readonly useCalls: number
}

const methods = [
  'isPortal',
  'isClosedIdle',
  'isAvailable',
  'actorCanOpen',
  'permission',
  'use',
  'canClose',
  'queueAnimation',
] as const
function capture(host: OriginalPortalGoalHost): OriginalPortalGoalHost {
  const callbacks: Partial<Record<(typeof methods)[number], (...args: never[]) => unknown>> = {}
  for (const name of methods) {
    const callback = host?.[name]
    if (typeof callback !== 'function') throw new TypeError(`Original portal goal requires ${name}`)
    callbacks[name] = callback.bind(host) as (...args: never[]) => unknown
  }
  return callbacks as unknown as OriginalPortalGoalHost
}
function synchronous(name: string, operation: () => unknown): unknown {
  const value = operation()
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    throw new TypeError(`Original portal goal ${name} must finish synchronously`)
  }
  return value
}
function boolean(name: string, operation: () => boolean): boolean {
  const value = synchronous(name, operation)
  if (typeof value !== 'boolean') throw new TypeError(`Original portal goal ${name} must return a boolean`)
  return value
}

/** Native outer OPEN11 and attempt-open goal tables (005A71D0).
 *
 * These named branches preserve callback side effects, including repeated
 * Unlock checks and ignored feedback results. The caller owns one synchronous
 * ScriptEngine draft and decides commit versus fault rollback. This kernel
 * neither commits nor publishes, and does not implement animation duration. */
export function runOriginalPortalOpenGoal(input: OriginalPortalGoalHost): OriginalPortalGoalResult {
  const host = capture(input)
  let permissionCalls = 0,
    useCalls = 0
  const finish = (stop: OriginalPortalGoalStop): OriginalPortalGoalResult =>
    Object.freeze({ goal: 'open', outcome: stop === 'queued' ? 'queued' : 'blocked', stop, permissionCalls, useCalls })
  const permission = (stage: OriginalPortalPermissionStage) => {
    permissionCalls++
    return boolean(`permission:${stage}`, () => host.permission(stage))
  }
  // Native00428750 is inverted. An unavailable portal returns false, taking
  // the allowed branch without invoking permission; do not simplify to deny.
  const deniedProbe = (stage: 'outer-probe' | 'attempt-probe') =>
    boolean('isAvailable', () => host.isAvailable()) && !permission(stage)
  // Native004287E0 always returns false. Its permission result is irrelevant,
  // but its Unlock side effects remain part of the action before termination.
  const feedback = (stage: 'outer-feedback' | 'attempt-feedback') => {
    if (boolean('isAvailable', () => host.isAvailable())) permission(stage)
  }
  if (!boolean('isPortal', () => host.isPortal())) return finish('outer-not-portal')
  if (!boolean('isClosedIdle', () => host.isClosedIdle())) return finish('outer-not-closed')
  if (deniedProbe('outer-probe')) {
    feedback('outer-feedback')
    return finish('outer-denied')
  }

  if (!boolean('isPortal', () => host.isPortal())) return finish('attempt-not-portal')
  if (!boolean('isClosedIdle', () => host.isClosedIdle())) return finish('attempt-not-closed')
  if (!boolean('actorCanOpen', () => host.actorCanOpen())) return finish('actor-denied')
  // Unlike the inverted probes, 00428690 does not guard this call with Off.
  // Its false branch kills the attempt directly, without feedback004287E0.
  if (!permission('attempt-actor')) return finish('attempt-permission-denied')
  if (deniedProbe('attempt-probe')) {
    feedback('attempt-feedback')
    return finish('attempt-probe-denied')
  }
  useCalls++
  if (!boolean('use', () => host.use())) return finish('use-veto')
  // Native00428550 guards availability after Use, before its final permission.
  if (!boolean('isAvailable', () => host.isAvailable())) return finish('post-unavailable')
  if (!permission('post-use')) return finish('post-denied')
  if (synchronous('queueAnimation', () => host.queueAnimation(true)) !== undefined) {
    throw new TypeError('Original portal goal queueAnimation must return no value')
  }
  return finish('queued')
}

/** Native outer CLOSE49 and attempt-close50 tables. Closing does not dispatch
 * Unlock3 or Use1; its availability/held predicate is native00428620. */
export function runOriginalPortalCloseGoal(input: OriginalPortalGoalHost): OriginalPortalGoalResult {
  const host = capture(input)
  const finish = (stop: OriginalPortalGoalStop): OriginalPortalGoalResult =>
    Object.freeze({
      goal: 'close',
      outcome: stop === 'queued' ? 'queued' : 'blocked',
      stop,
      permissionCalls: 0,
      useCalls: 0,
    })
  if (!boolean('isPortal', () => host.isPortal())) return finish('outer-not-portal')
  if (boolean('isClosedIdle', () => host.isClosedIdle())) return finish('outer-closed')
  if (!boolean('isPortal', () => host.isPortal())) return finish('attempt-not-portal')
  if (boolean('isClosedIdle', () => host.isClosedIdle())) return finish('attempt-closed')
  if (!boolean('canClose', () => host.canClose())) return finish('close-denied')
  if (synchronous('queueAnimation', () => host.queueAnimation(false)) !== undefined) {
    throw new TypeError('Original portal goal queueAnimation must return no value')
  }
  return finish('queued')
}
