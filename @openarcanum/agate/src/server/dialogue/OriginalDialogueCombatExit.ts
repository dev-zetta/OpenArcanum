// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { readOriginalNpcThreatMode, type OriginalNpcThreatStateHost } from '../combat/OriginalNpcImpactReaction'

/**4AAAA0 calls4AAB00 with no focus-output pointer. Fleeing takes precedence
 * over Surrender, and both suppress Fighting even with NPC_FLAGS bit0 set. */
export function isOriginalDialogueNpcFighting(
  host: Pick<OriginalNpcThreatStateHost, 'guard' | 'intField'>,
  npc: string | null,
): 0 | 1 {
  return readOriginalNpcThreatMode(host, npc) === 1 ? 1 : 0
}

/**4B3D90's read-only decision. Providers belong to the enclosing transaction.
 * In particular, a non-null combat focus does not imply Fighting mode. */
export interface OriginalDialogueCombatExitHost<Actor> {
  guard<T>(body: () => T): T
  combatMode(actor: Actor): 0 | 1
  canAct(actor: Actor): 0 | 1
  hasCompatibleGoal(actor: Actor, goal: 19): 0 | 1
  /**441260: direct prefix, then each child's complete recursive list. */
  recursiveFollowers(actor: Actor): readonly Actor[]
  /**440FC0/440FF0 with NPC type mask0x10000. The caller owns the query
   * region and loaded-object ordering; this kernel never invents a radius. */
  nearbyNpcs(actor: Actor, typeMask: 0x10000): readonly Actor[]
  combatFocus(npc: Actor): Actor | null
  isFighting(npc: Actor): 0 | 1
  sameObject(left: Actor | null, right: Actor): boolean
  /** Release native query leases, when present. Nearby is released first. */
  releaseList(list: readonly Actor[]): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original dialogue combat exit: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_DIALOGUE_COMBAT_EXIT',
  })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value as object, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('providers must finish synchronously')
  }
  return value
}
function bit(value: 0 | 1): 0 | 1 {
  sync(value)
  if (value !== 0 && value !== 1) fail('native result must be0 or1')
  return value
}
function same(value: boolean): boolean {
  sync(value)
  if (typeof value !== 'boolean') fail('synchronous identity comparison required')
  return value
}
function entries<Actor>(value: readonly Actor[]): readonly Actor[] {
  sync(value)
  if (
    !Array.isArray(value) ||
    types.isProxy(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > 100000
  )
    fail('bounded ordinary query list required')
  const result: Actor[] = []
  for (let index = 0; index < value.length; index++) {
    const row = Object.getOwnPropertyDescriptor(value, String(index))
    if (!row || !Object.hasOwn(row, 'value')) fail('dense own query list DATA required')
    result.push(row.value)
  }
  return result
}

/** Literal4B3D90, including lazy provider order and repeated checks for
 * duplicate followers. Goal19 uses44E830's first eligible physical slot;
 * neither the current goal nor an unordered scan is an equivalent predicate.
 * This returns eligibility only;4B3F20 performs the subsequent mode change. */
export function canOriginalDialogueExitCombat<Actor>(host: OriginalDialogueCombatExitHost<Actor>, actor: Actor): 0 | 1 {
  let invoked = false,
    finished = false,
    value: 0 | 1 | undefined,
    failed = false,
    fault: unknown
  const result = sync(
    host.guard(() => {
      try {
        if (failed) throw fault
        if (invoked) fail('guard replay')
        invoked = true
        const decide = (): 0 | 1 => {
          if (bit(host.combatMode(actor)) === 0) return 1
          if (bit(host.canAct(actor)) === 0) return 1
          if (bit(host.hasCompatibleGoal(actor, 19)) !== 0) return 0
          const followers = sync(host.recursiveFollowers(actor))
          try {
            const followerEntries = entries(followers),
              nearby = sync(host.nearbyNpcs(actor, 0x10000))
            try {
              for (const npc of entries(nearby)) {
                // Native reads focus even when this NPC later proves inactive.
                const focus = sync(host.combatFocus(npc))
                if (same(host.sameObject(focus, actor))) {
                  if (bit(host.canAct(npc)) && bit(host.isFighting(npc))) return 0
                } else {
                  for (const follower of followerEntries) {
                    if (same(host.sameObject(focus, follower)) && bit(host.canAct(npc)) && bit(host.isFighting(npc)))
                      return 0
                  }
                }
              }
              return 1
            } finally {
              sync(host.releaseList(nearby))
            }
          } finally {
            sync(host.releaseList(followers))
          }
        }
        value = decide()
        finished = true
        return value
      } catch (error) {
        if (!failed) {
          failed = true
          fault = error
        }
        throw fault
      }
    }),
  )
  if (failed) throw fault
  if (!invoked || !finished || result !== value) fail('completed synchronous combat-exit guard required')
  return value!
}
