// SPDX-License-Identifier: GPL-3.0-or-later
/** Ordered45D5A0 driver. This does not admit an actor or own a Resource write,
 * spell, item, goal or timer. Reached operations belong to the caller's one
 * authoritative transaction; a missing operation must fault that transaction. */
type ActorId = string | null
export interface OriginalFatigueDamageHost {
  guard<T>(body: () => T): T
  objectType(actor: ActorId): number //406CA0 field14F
  unconscious(actor: ActorId): number //45D800, not the HP/dead predicate
  setDamage(actor: ActorId, damage: number): void //406D40 fieldE2
  notify(actor: ActorId): void //460260, including equal and zero writes
  isPrototype(actor: ActorId): number //405BC0, NOT a death test
  scheduleRecovery(actor: ActorId, subtype: 0, delayMs: 80000): number //45E820
  stopUnconsciousSpells(actor: ActorId): void //457450
  triggerWornUnconsciousEffects(attacker: null, victim: ActorId): void //4CBBF0
  requestKnockdown(actor: ActorId): number //435A90
  endTurn(actor: ActorId): void //4B7C90
}

function fail(detail: string): never {
  throw Object.assign(new Error('Original fatigue setter: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_FATIGUE_SETTER' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('host operations must complete synchronously')
  }
  return value
}
function signed(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 value required')
  return value
}

/** Return the clamped absolute damage, not a success boolean. A failed timer
 * or knockdown request does not suppress the remaining native operations.
 * Recovery of an already unconscious actor does not repeat the fall request;
 * the separate goal62/63 and explicit healing/wake callers own getting up. */
export function setOriginalCritterFatigueDamage(
  host: OriginalFatigueDamageHost,
  actor: ActorId,
  requestedDamage: number,
): number {
  let entered = false,
    finished = false
  const result = sync(
    host.guard(() => {
      if (entered) fail('transaction guard replay')
      entered = true
      if (
        actor !== null &&
        (typeof actor !== 'string' || !actor || actor.length > 2048 || /[\x00-\x1f\x7f]/.test(actor))
      )
        fail('bounded actor identity required')
      const requested = signed(requestedDamage)
      const run = () => {
        // Native code queries type again when the first result is not PC15.
        if (signed(host.objectType(actor)) !== 15 && signed(host.objectType(actor)) !== 16) return 0
        const wasUnconscious = signed(host.unconscious(actor)),
          damage = Math.max(0, requested)
        sync(host.setDamage(actor, damage))
        sync(host.notify(actor))
        if (damage !== 0 && signed(host.isPrototype(actor)) === 0) {
          signed(host.scheduleRecovery(actor, 0, 80000))
          if (wasUnconscious === 0 && signed(host.unconscious(actor)) !== 0) {
            sync(host.stopUnconsciousSpells(actor))
            sync(host.triggerWornUnconsciousEffects(null, actor))
            signed(host.requestKnockdown(actor))
            sync(host.endTurn(actor))
          }
        }
        return damage
      }
      const value = run()
      finished = true
      return value
    }),
  )
  if (!entered || !finished) fail('actual synchronous transaction guard required')
  return signed(result)
}
