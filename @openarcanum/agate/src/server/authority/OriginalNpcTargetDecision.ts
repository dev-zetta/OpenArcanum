// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalNpcAgendaContext, OriginalNpcAgendaHandle } from './OriginalNpcAgenda'
type Handle = OriginalNpcAgendaHandle
type Mode = OriginalNpcAgendaContext['state']
interface Guard {
  guard(body: () => void): void
}
export interface OriginalNpcTargetDecisionHost extends Guard {
  sleeping(actor: Handle): boolean
  nearbyTarget(actor: Handle): Handle | null
  combatFocus(actor: Handle): Handle | null
  eligible(actor: Handle, target: Handle | null): boolean
  invalidFocusCleanup(actor: Handle): void
  lastAttacker(actor: Handle): Handle | null
  hostileTarget(actor: Handle): Handle | null
  chooseAction(context: OriginalNpcAgendaContext): void
  changeMode(actor: Handle, mode: 0 | 1, target: Handle | null): Readonly<{ mode: Mode; soundId: number | null }>
  fleeing(context: OriginalNpcAgendaContext): void
  healthPercentage(actor: Handle): number
  random(minimum: number, maximum: number): number
}
export interface OriginalNpcTargetEligibilityHost<Actor extends object> extends Guard {
  intField(actor: Actor, field: number): number
  leader(actor: Actor): Actor | null
  dead(actor: Actor): boolean
  unconscious(actor: Actor): boolean
  nearbyTarget(actor: Actor): Actor | null
  visible(observer: Actor, target: Actor): boolean //45A580
  intelligence(actor: Actor): number
  destroyedNoncritter(actor: Actor): boolean //43F630
  distance(observer: Actor, target: Actor): bigint
  sneaking(actor: Actor): boolean
  prowlingTraining(actor: Actor): number
  perceptionBlocked(observer: Actor, target: Actor): boolean //4AF260
}
export interface OriginalNpcTargetVisibilityHost<Actor extends object> {
  intField(actor: Actor, field: number): number
  targetException(actor: Actor, selector: 0x13 | 0x1b, zero: 0): boolean //44E830(actor,selector,0)
  combatModeActive(actor: Actor): boolean
}
export interface OriginalNpcTargetActionHost extends Guard {
  intField(actor: Handle, field: 0x13 | 0xdb): number
  spellsEnabled(): boolean
  healthPercentage(actor: Handle): number
  targetWorthSpells(actor: Handle, target: Handle | null): boolean //4ABEB0
  packet(actor: Handle): readonly number[] //actual17 DWORDs
  random(minimum: number, maximum: number): number
  followerCount(actor: Handle): number //45E3F0(actor,0)
  trySpell(context: OriginalNpcAgendaContext, category: 1 | 2 | 3): boolean
}
export interface OriginalNpcFleeDecisionHost extends Guard {
  critterFlags(actor: Handle): number
  setCritterFlags(actor: Handle, value: number): void
  trySpell(context: OriginalNpcAgendaContext, category: 0): boolean
}
const apply = Reflect.apply,
  own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  freeze = Object.freeze,
  keys = Reflect.ownKeys
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC target decision: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_TARGET_DECISION',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function integer(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed32 result required',
  )
  return value
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff,
    'DWORD required',
  )
  return value >>> 0
}
function truth(value: unknown): boolean {
  check(typeof value === 'boolean', 'boolean result required')
  return value
}
function data(value: unknown, key: PropertyKey): unknown {
  check(!!value && typeof value === 'object' && !types.isProxy(value), 'own DATA required')
  const d = own(value, key)
  check(d && has(d, 'value'), 'own DATA field required: ' + String(key))
  return d.value
}
function handle(value: unknown): Handle | null {
  if (value === null) return null
  const low = word(data(value, 'low')),
    high = word(data(value, 'high'))
  check(low !== 0 || high !== 0, 'nonzero handle required')
  return value as Handle
}
function actor<Actor extends object>(value: Actor | null): Actor | null {
  check(
    value === null || (!!value && typeof value === 'object' && !types.isProxy(value)),
    'actual object or NULL required',
  )
  return value
}
const contextKeys = ['actor', 'target', 'state', 'action', 'spell', 'category', 'item', 'leader', 'targetMode'] as const
function context(value: OriginalNpcAgendaContext, expected?: Handle): Handle {
  check(value && typeof value === 'object' && !types.isProxy(value), 'own native context required')
  check(keys(value).length === contextKeys.length, 'exact native context required')
  for (const key of contextKeys) data(value, key)
  const actual = handle(value.actor)
  check(actual, 'actual context actor required')
  if (expected) check(actual.low === expected.low && actual.high === expected.high, 'context actor changed')
  handle(value.target)
  handle(value.item)
  handle(value.leader)
  check(
    Number.isInteger(value.state) &&
      value.state >= 0 &&
      value.state <= 3 &&
      Number.isInteger(value.action) &&
      value.action >= 0 &&
      value.action <= 3,
    'native context state/action required',
  )
  integer(value.spell)
  integer(value.category)
  integer(value.targetMode)
  return actual
}
/** Captured synchronous own ports and one actual guard. Any caught port or
 * body fault stays fatal; replay/escaped ports cannot acquire another turn. */
function guarded<Host extends Guard>(host: Host, names: readonly (keyof Host)[], body: (ports: Host) => void): void {
  check(host && typeof host === 'object' && !types.isProxy(host), 'own synchronous host required')
  const ports = Object.create(null) as Host
  let entered = false,
    running = false,
    completed = false,
    failed = false,
    fault: unknown
  const poison = (error: unknown): never => {
    if (!failed) {
      failed = true
      fault = error
    }
    throw fault
  }
  for (const name of names) {
    const method = data(host, name)
    check(
      typeof method === 'function' && !types.isProxy(method) && !types.isAsyncFunction(method),
      'synchronous own port required: ' + String(name),
    )
    Object.defineProperty(ports, name, {
      value: (...args: unknown[]) => {
        if (failed) throw fault
        try {
          check(running && !completed, 'port escaped its guard')
          return apply(method, host, args)
        } catch (error) {
          return poison(error)
        }
      },
    })
  }
  const guard = data(host, 'guard')
  check(
    typeof guard === 'function' && !types.isProxy(guard) && !types.isAsyncFunction(guard),
    'synchronous own guard required',
  )
  const result = apply(guard, host, [
    () => {
      if (failed) throw fault
      try {
        check(!entered, 'guard replay')
        entered = true
        running = true
        body(ports)
        completed = true
      } catch (error) {
        return poison(error)
      } finally {
        running = false
      }
    },
  ])
  if (failed) throw fault
  check(entered && completed && result === undefined, 'actual completed synchronous guard required')
}
function nothing(value: unknown): void {
  check(value === undefined, 'native void result required')
}
/**4AAF50: consume the preceding defensive-cast marker without another spell
 * query, otherwise try category0 and set that marker only on success. The
 * actual spell-pool owner must release its query on success or failure. */
export function runOriginalNpcFleeDecision(
  host: OriginalNpcFleeDecisionHost,
  value: OriginalNpcAgendaContext,
): boolean {
  let result = false
  guarded(host, ['critterFlags', 'setCritterFlags', 'trySpell'], h => {
    const who = context(value),
      expected = freeze({ low: who.low, high: who.high }),
      validate = () => context(value, expected),
      flags = word(h.critterFlags(who))
    validate()
    if (flags & 0x10000) {
      nothing(h.setCritterFlags(who, (flags & 0xfffeffff) >>> 0))
      validate()
      return
    }
    result = truth(h.trySpell(value, 0))
    validate()
    if (result) {
      nothing(h.setCritterFlags(who, (flags | 0x10000) >>> 0))
      validate()
    }
  })
  return result
}
/**4A92D0 plus4ABBC0. Preserve the original selected-focus local across
 * action selection, except the explicit mutable hostile-fallback branch. */
export function selectOriginalNpcTargetDecision(
  host: OriginalNpcTargetDecisionHost,
  value: OriginalNpcAgendaContext,
): void {
  guarded(
    host,
    [
      'sleeping',
      'nearbyTarget',
      'combatFocus',
      'eligible',
      'invalidFocusCleanup',
      'lastAttacker',
      'hostileTarget',
      'chooseAction',
      'changeMode',
      'fleeing',
      'healthPercentage',
      'random',
    ],
    h => {
      const who = context(value),
        expected = freeze({ low: who.low, high: who.high }),
        validate = () => context(value, expected)
      const mode = (requested: 0 | 1, focus: Handle | null) => {
          const result = h.changeMode(who, requested, focus)
          validate()
          const next = integer(data(result, 'mode')),
            sound = data(result, 'soundId')
          check(next >= 0 && next <= 3, 'returned combat mode required')
          value.state = next as Mode
          if (sound !== null) value.targetMode = integer(sound)
          validate()
        },
        action = () => {
          nothing(h.chooseAction(value))
          validate()
        },
        start = (focus: Handle) => {
          value.target = focus
          action()
          mode(1, focus)
        }
      if (truth(h.sleeping(who))) {
        validate()
        return
      }
      validate()
      if (value.state === 0) {
        const focus = handle(h.nearbyTarget(who))
        validate()
        if (focus) start(focus)
        return
      }
      if (value.state === 1) {
        let focus = handle(h.combatFocus(who))
        validate()
        if (!truth(h.eligible(who, focus))) {
          validate()
          nothing(h.invalidFocusCleanup(who))
          validate()
          focus = handle(h.nearbyTarget(who))
          validate()
        } else validate()
        if (focus) {
          start(focus)
          return
        }
        focus = handle(h.lastAttacker(who))
        validate()
        value.target = focus
        if (truth(h.eligible(who, focus))) {
          validate()
          action()
          mode(1, focus)
          return
        }
        validate()
        value.target = handle(h.hostileTarget(who))
        validate()
        if (value.target === null) {
          mode(0, null)
          return
        }
        action()
        mode(1, value.target)
        return
      }
      if (value.state === 2) {
        nothing(h.fleeing(value))
        validate()
        return
      }
      if (integer(h.healthPercentage(who)) > 79) {
        validate()
        const draw = integer(h.random(1, 500))
        check(draw >= 1 && draw <= 500, 'native1..500 draw required')
        validate()
        if (draw === 1) mode(0, null)
      } else validate()
    },
  )
}
/**45A580 invisibility/exception gates. The opaque44E830 selectors
 * and their short circuit remain in native order. No visual capability is
 * implied by the returned scalar. */
export function originalNpcTargetVisible<Actor extends object>(
  h: OriginalNpcTargetVisibilityHost<Actor>,
  observer: Actor,
  target: Actor,
): boolean {
  check(actor(observer) && actor(target), 'actual visibility pair required')
  if ((word(h.intField(target, 0x14)) & 1) !== 0 && (word(h.intField(observer, 0x14)) & 0x200) === 0) {
    if ((word(h.intField(target, 0x13)) & 0x200) !== 0) return false
    if (
      integer(h.intField(target, 0x14f)) === 15 &&
      !truth(h.targetException(target, 0x13, 0)) &&
      !truth(h.targetException(target, 0x1b, 0)) &&
      !truth(h.combatModeActive(target))
    )
      return false
  }
  return true
}
/**4AB990. Actual health, leaders, intelligence, distance and perception are
 * supplied by their defining world owners; a scalar result grants no attack. */
export function originalNpcTargetEligible<Actor extends object>(
  host: OriginalNpcTargetEligibilityHost<Actor>,
  observer: Actor,
  target: Actor | null,
): boolean {
  let result = false
  guarded(
    host,
    [
      'intField',
      'leader',
      'dead',
      'unconscious',
      'nearbyTarget',
      'visible',
      'intelligence',
      'destroyedNoncritter',
      'distance',
      'sneaking',
      'prowlingTraining',
      'perceptionBlocked',
    ],
    h => {
      check(actor(observer), 'actual observer required')
      if (actor(target) === null) return
      const other = target!
      if ((word(h.intField(other, 0x13)) & 0x400103) !== 0 || other === observer) return
      const leader = actor(h.leader(observer)),
        type = integer(h.intField(other, 0x14f)),
        critter = type === 15 || type === 16
      if (critter) {
        if (truth(h.dead(other))) return
        if (truth(h.unconscious(other))) {
          if ((word(h.intField(observer, 0xda)) & 0x10000000) !== 0) return
          const preferred = actor(h.nearbyTarget(observer))
          if (preferred !== null && preferred !== other) return
        }
        if (leader === other) return
        const otherLeader = actor(h.leader(other))
        if ((otherLeader !== null && leader === otherLeader) || otherLeader === observer) return
        if ((word(h.intField(other, 0x14)) & 0x10000) !== 0 || !truth(h.visible(observer, other))) return
        if (integer(h.intelligence(observer)) > 4 && integer(h.intField(other, 0x16)) === 0x1a3f) return
      } else if (type === 0 || truth(h.destroyedNoncritter(other))) return
      const distance = (a: Actor, b: Actor) => {
        const n = h.distance(a, b)
        check(typeof n === 'bigint' && BigInt.asIntN(64, n) === n, 'signed64 distance required')
        return n
      }
      if (distance(observer, other) > 20n || (leader !== null && distance(leader, other) > 20n)) return
      if (
        critter &&
        truth(h.sneaking(other)) &&
        integer(h.prowlingTraining(other)) > 2 &&
        truth(h.perceptionBlocked(observer, other))
      )
        return
      result = true
    },
  )
  return result
}
function packet(value: readonly number[]): readonly number[] {
  check(Array.isArray(value) && !types.isProxy(value) && value.length === 17, 'actual seventeen-DWORD packet required')
  for (let i = 0; i < 17; i++) integer(data(value, String(i)))
  return value
}
/**4ABC20/4ABC70/4ABE20: spell-choice gate, leader HP/target gate, both
 * draws, category1 then2 then3, and action0 fallback. Empty pools still
 * consume the exact reached RNG draws. */
export function chooseOriginalNpcTargetAction(
  host: OriginalNpcTargetActionHost,
  value: OriginalNpcAgendaContext,
): void {
  guarded(
    host,
    [
      'intField',
      'spellsEnabled',
      'healthPercentage',
      'targetWorthSpells',
      'packet',
      'random',
      'followerCount',
      'trySpell',
    ],
    h => {
      const who = context(value),
        expected = freeze({ low: who.low, high: who.high }),
        validate = () => context(value, expected),
        draw = () => {
          const n = integer(h.random(1, 100))
          check(n >= 1 && n <= 100, 'native1..100 draw required')
          validate()
          return n
        },
        trySpell = (category: 1 | 2 | 3) => {
          const accepted = truth(h.trySpell(value, category))
          validate()
          return accepted
        }
      if ((word(h.intField(who, 0x13)) & 0x400000) !== 0 || (word(h.intField(who, 0xdb)) & 0x200) !== 0) {
        validate()
        value.action = 0
        return
      }
      validate()
      if (truth(h.spellsEnabled())) {
        validate()
        let chance: number
        if (
          value.leader !== null &&
          integer(h.healthPercentage(who)) > 50 &&
          integer(h.healthPercentage(value.leader)) > 50 &&
          !truth(h.targetWorthSpells(who, value.target))
        )
          chance = 0
        else {
          chance = packet(h.packet(who))[15]! > 1 ? 50 : 25
          validate()
        }
        if (draw() <= chance) {
          const followers = integer(h.followerCount(who))
          validate()
          if (followers === 0 && trySpell(1)) return
          const preference = packet(h.packet(who))[13]!
          validate()
          if (draw() > preference && trySpell(2)) return
          if (trySpell(3)) return
        }
      } else validate()
      value.action = 0
      validate()
    },
  )
}
