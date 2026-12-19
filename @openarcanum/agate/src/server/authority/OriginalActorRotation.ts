// SPDX-License-Identifier: GPL-3.0-or-later
import { originalCurrentAidRotation } from '../../shared/entity/OriginalCurrentAid'
/** Pure42C440/42C650 control only. Source identity, native mode4B8040,
 * ART existence/composition and current-word ownership belong to the host.
 * No LOCATION, offset, frame reset, goal push/pop or timer is supplied here. */
export type OriginalActorRotationDirection = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type OriginalActorRotationMode = 'ordinary' | 'immediate' | 'cleanup'
export interface OriginalActorRotationPlan {
  readonly mode: OriginalActorRotationMode
  readonly current: OriginalActorRotationDirection
  readonly requested: OriginalActorRotationDirection
  readonly next: OriginalActorRotationDirection | null
  readonly nativeReturn: 0 | 1
}
export interface OriginalActorRotationHost {
  /** The SAME genuine synchronous ScriptDraft guard as every reached setter. */
  guard<T>(action: () => T): T
  /** Native field14 is SPELL_FLAGS; Base.flags is the distinct field13. */
  spellFlags(actorId: string): number
  objectType(actorId: string): number
  critterFlags(actorId: string): number
  currentAid(actorId: string): number
  /** Actual4B6D70, then4B6D80 identity comparison only when nonzero. */
  combatMode(): number
  isActiveActor(actorId: string): boolean
  /** Actual4B8040 result: zero is one-octant rotation, nonzero immediate.
   * This module does not infer it from combat labels or initial Stand. */
  rotationMode(actorId: string): number
  /** Optional capabilities may be absent on a host that only reaches a no-op.
   * A reached write requires ALL four; absence never means ART is valid.
   * Full00502930 includes family1/3 adjustments and family9 bit0 sentinel;
   * do not replace this port with a generic mask outside a proved ART family. */
  withRotation?(currentAid: number, rotation: OriginalActorRotationDirection): number
  /** Full00502220: zero validates; every nonzero result refuses the write. */
  validateArt?(currentAid: number): number
  /** Genuine43EB30 current-word setter, followed by current goal+48 storage.
   * Their synchronous return values are ignored, just as in the native body. */
  setCurrentAid?(actorId: string, currentAid: number): unknown
  storeGoalAid?(currentAid: number): unknown
}
export interface OriginalActorRotationResult {
  readonly status: 'null-actor' | 'flags-blocked' | 'at-target' | 'waiting-active-actor' | 'art-refused' | 'written'
  readonly nativeReturn: 0 | 1
  readonly plan?: OriginalActorRotationPlan
  readonly writtenWord?: number
}
function invalid(detail: string): never {
  throw Object.assign(new Error('Original actor rotation: ' + detail), { code: 'UNSUPPORTED_OPERATION' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    invalid('capabilities must complete synchronously')
  }
  return value
}
function integer(value: unknown, min: number, max: number, detail: string): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) invalid(detail)
  return value
}
function direction(value: unknown): OriginalActorRotationDirection {
  return integer(value, 0, 7, 'rotation0..7 required') as OriginalActorRotationDirection
}
function word(value: unknown): number {
  return integer(value, 0, 0xffffffff, 'unsigned32 current word/flags required')
}
function signed(value: unknown): number {
  return integer(value, -0x80000000, 0x7fffffff, 'native signed32 mode/status required')
}
/** Native uses signed current-requested BEFORE wrapping. Exact half turns
 * therefore choose decrease at+4 and increase at-4. A successful ordinary last
 * octant still returns1; only the NEXT equal-at-entry step returns0. */
export function planOriginalActorRotation(
  current: number,
  requested: number,
  mode: OriginalActorRotationMode,
): OriginalActorRotationPlan {
  const from = direction(current),
    to = direction(requested)
  if (mode !== 'ordinary' && mode !== 'immediate' && mode !== 'cleanup')
    invalid('explicit native rotation mode required')
  if (from === to)
    return Object.freeze({ mode, current: from, requested: to, next: null, nativeReturn: mode === 'cleanup' ? 1 : 0 })
  const difference = from - to,
    next =
      mode === 'ordinary'
        ? (((from + ((difference >= 1 && difference <= 4) || difference < -4 ? 7 : 1)) &
            7) as OriginalActorRotationDirection)
        : to
  return Object.freeze({
    mode,
    current: from,
    requested: to,
    next,
    nativeReturn: mode === 'ordinary' || mode === 'cleanup' ? 1 : 0,
  })
}
function install(
  host: OriginalActorRotationHost,
  actorId: string,
  raw: number,
  plan: OriginalActorRotationPlan,
): OriginalActorRotationResult {
  if (plan.next === null) invalid('rotation write requires a nonempty plan')
  if (
    typeof host.withRotation !== 'function' ||
    typeof host.validateArt !== 'function' ||
    typeof host.setCurrentAid !== 'function' ||
    typeof host.storeGoalAid !== 'function'
  )
    invalid('reached rotation requires native ART composition, validation and genuine word/goal setters')
  const selected = word(sync(host.withRotation(raw, plan.next)))
  if (signed(sync(host.validateArt(selected))) !== 0)
    return Object.freeze({ status: 'art-refused', nativeReturn: plan.mode === 'cleanup' ? 1 : 0, plan })
  sync(host.setCurrentAid(actorId, selected))
  sync(host.storeGoalAid(selected))
  return Object.freeze({ status: 'written', nativeReturn: plan.nativeReturn, plan, writtenWord: selected })
}
function rotate(
  host: OriginalActorRotationHost,
  actorId: string | null,
  requested: number,
  cleanup: boolean,
): OriginalActorRotationResult {
  if (!host || typeof host.guard !== 'function') invalid('shared script draft guard required')
  return sync(
    host.guard<OriginalActorRotationResult>(() => {
      const target = direction(requested)
      // Native assertion diagnostics are not reproduced. A NULL actor still
      // returns0, after bounded rotation validation, without reading host facts.
      if (actorId === null) return Object.freeze({ status: 'null-actor', nativeReturn: 0 })
      if (typeof actorId !== 'string' || !actorId || actorId.length > 2048 || /[\x00-\x1f\x7f]/.test(actorId))
        invalid('actor identity required')
      if ((word(sync(host.spellFlags(actorId))) & 0x10000) !== 0)
        return Object.freeze({ status: 'flags-blocked', nativeReturn: 0 })
      const type = word(sync(host.objectType(actorId)))
      if ((type === 15 || type === 16) && (word(sync(host.critterFlags(actorId))) & 0x60) !== 0)
        return Object.freeze({ status: 'flags-blocked', nativeReturn: 0 })
      const raw = word(sync(host.currentAid(actorId))),
        current = direction(originalCurrentAidRotation(raw))
      if (current === target) return Object.freeze({ status: 'at-target', nativeReturn: cleanup ? 1 : 0 })
      if (cleanup) return install(host, actorId, raw, planOriginalActorRotation(current, target, 'cleanup'))
      if (signed(sync(host.combatMode())) !== 0) {
        const active = sync(host.isActiveActor(actorId))
        if (typeof active !== 'boolean') invalid('native active-actor identity result required')
        if (!active) return Object.freeze({ status: 'waiting-active-actor', nativeReturn: 1 })
      }
      return install(
        host,
        actorId,
        raw,
        planOriginalActorRotation(
          current,
          target,
          signed(sync(host.rotationMode(actorId))) === 0 ? 'ordinary' : 'immediate',
        ),
      )
    }),
  )
}
/** Exact42C440 callback return/control. Caller owns the goal0x35 true-edge30ms
 * continuation; this function neither schedules that edge nor grants a goal. */
export function stepOriginalActorRotation(
  host: OriginalActorRotationHost,
  actorId: string | null,
  requested: number,
): OriginalActorRotationResult {
  return rotate(host, actorId, requested, false)
}
/** Distinct42C650 cleanup: exact target rotation, no combat/mode wait, and1
 * after allowed actor gates even when ART validation prevents the write. */
export function cleanupOriginalActorRotation(
  host: OriginalActorRotationHost,
  actorId: string | null,
  requested: number,
): OriginalActorRotationResult {
  return rotate(host, actorId, requested, true)
}
