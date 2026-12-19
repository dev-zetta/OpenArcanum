// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
const define = Object.defineProperty,
  setPrototype = Object.setPrototypeOf,
  own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  isArray = Array.isArray,
  isProxy = types.isProxy
function list<T>(): T[] {
  return setPrototype([], null) as T[]
}
function append<T>(values: T[], value: T): void {
  define(values, String(values.length), {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
/** Native4AB460 control flow only. These ports grant no source actor, query,
 * attack or movement permission. The defining Source host owns every read. */
export interface OriginalNpcTargetContext<Actor> {
  readonly state: 0 | 1 | 2 | 3
  readonly target: Actor | null
}
export interface OriginalNpcTargetHost<Actor extends object> {
  actor: Actor
  objectFlags(actor: Actor): number
  critterFlags(actor: Actor): number
  critterFlags2(actor: Actor): number
  name(actor: Actor): number
  type(actor: Actor): number
  dead(actor: Actor): boolean
  unconscious(actor: Actor): boolean
  stat(actor: Actor, index: 4 | 5): number
  leader(actor: Actor): Actor | null
  orderedRadius(radius: number, mask: 0x18000): readonly Actor[]
  distance(left: Actor, right: Actor): bigint
  hearing(observer: Actor, target: Actor, ordinary: boolean): number
  sight(observer: Actor, target: Actor): number
  attackReason(observer: Actor, target: Actor): number
  context(actor: Actor): OriginalNpcTargetContext<Actor>
  combatFocus(actor: Actor): Actor | null
  eligible(observer: Actor, target: Actor | null): boolean
  protection(observer: Actor, target: Actor): number
  socialClass(actor: Actor): number
  blockedByLeader(observer: Actor, target: Actor, leader: Actor | null): boolean
  face(observer: Actor, target: Actor): void
}
function fail(detail: string): never {
  throw new Error('Original NPC targets: ' + detail)
}
function boolean(value: boolean): boolean {
  if (typeof value !== 'boolean') fail('boolean native port required')
  return value
}
function context<Actor extends object>(value: OriginalNpcTargetContext<Actor>): OriginalNpcTargetContext<Actor> {
  if (!value || typeof value !== 'object' || isProxy(value)) fail('native context own DATA required')
  const state = own(value, 'state'),
    target = own(value, 'target')
  if (
    !state ||
    !target ||
    !has(state, 'value') ||
    !has(target, 'value') ||
    !Number.isInteger(state.value) ||
    state.value < 0 ||
    state.value > 3 ||
    (target.value !== null && (!target.value || typeof target.value !== 'object' || isProxy(target.value)))
  )
    fail('native context own DATA required')
  return { state: state.value, target: target.value }
}
function signed(value: number): number {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed32 native port required')
  return value
}
function uint(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail('unsigned32 native port required')
  return value
}
function distance(value: bigint): bigint {
  if (typeof value !== 'bigint' || BigInt.asIntN(64, value) !== value) fail('signed64 native distance required')
  return value
}
export function originalNpcPerceptionRadius(value: number): number {
  return Math.max(1, Math.min(10, signed(value)))
}
/** AF800: the dead test precedes observer intelligence, and name6719 is read
 * only when the current observer Intelligence is below5. */
function special<Actor extends object>(h: OriginalNpcTargetHost<Actor>, target: Actor): boolean {
  if (!boolean(h.dead(target)) && signed(h.stat(h.actor, 4)) < 5) return signed(h.name(target)) === 6719
  return false
}
/**4AB460 stable first50 scan. Hearing ALWAYS precedes sight/hostility;
 * faction/reaction cannot be hoisted to omit real perception. */
export function findOriginalNpcAgendaTarget<Actor extends object>(h: OriginalNpcTargetHost<Actor>): Actor | null {
  const observer = h.actor
  if (!observer || typeof observer !== 'object' || isProxy(observer)) fail('actual non-Proxy observer required')
  if (
    (uint(h.objectFlags(observer)) & 0x400000) !== 0 ||
    (uint(h.critterFlags2(observer)) & 0x200) !== 0 ||
    signed(h.name(observer)) === 6719
  )
    return null
  const input = h.orderedRadius(originalNpcPerceptionRadius(h.stat(observer, 5)), 0x18000),
    rows = list<Actor>()
  if (!isArray(input) || isProxy(input)) fail('native ordered DATA rows required')
  const length = own(input, 'length')
  if (!length || !has(length, 'value') || !Number.isInteger(length.value)) fail('native ordered DATA rows required')
  for (let i = 0; i < length.value && i < 50; i++) {
    const d = own(input, String(i))
    if (!d || !has(d, 'value') || !d.value || typeof d.value !== 'object' || isProxy(d.value))
      fail('native ordered actor DATA required')
    append(rows, d.value)
  }
  if (rows.length === 0) return null
  const leader = h.leader(observer)
  if (rows.length > 1) {
    const ranked = list<{ actor: Actor; index: number; rank: bigint }>()
    for (let index = 0; index < rows.length; index++) {
      const actor = rows[index]!
      let rank = special(h, actor) ? 0n : distance(h.distance(observer, actor))
      if (boolean(h.unconscious(actor))) rank = BigInt.asIntN(64, rank + 1000n)
      append(ranked, { actor, index, rank })
    }
    // Native insertion-sort compares signedHIGH then unsignedLOW. BigInt
    // signed64 has that exact ordering; ties retain original loaded-list order.
    for (let i = 1; i < ranked.length; i++) {
      const value = ranked[i]!
      let n = i
      while (n > 0 && ranked[n - 1]!.rank > value.rank) {
        ranked[n] = ranked[n - 1]!
        n--
      }
      ranked[n] = value
    }
    for (let i = 0; i < rows.length; i++) rows[i] = ranked[i]!.actor
  }
  let concealedPc: Actor | null = null
  const perceived = (target: Actor) =>
    signed(h.hearing(observer, target, (uint(h.critterFlags(target)) & 1) === 0)) === 0 ||
    signed(h.sight(observer, target)) === 0
  for (let i = 0; i < rows.length; i++) {
    const target = rows[i]!
    if (perceived(target)) {
      const type = signed(h.type(target))
      if (type === 15 && (uint(h.critterFlags(target)) & 1) !== 0) concealedPc = target
      if (signed(h.attackReason(observer, target)) !== 0) return target
      if (type === 16) {
        const c = context(h.context(target))
        if (boolean(h.eligible(observer, c.target)) && (c.state === 1 || c.state === 2 || c.state === 3)) {
          let assist = signed(h.protection(observer, target)) !== 0
          if (!assist && signed(h.socialClass(observer)) === 5 && c.target) {
            const type = signed(h.type(c.target))
            if (
              (type === 15 || type === 16) &&
              (uint(h.critterFlags(c.target)) & 0x2000800c) !== 0 &&
              h.leader(c.target) === null
            )
              assist = true
          }
          if (assist && c.target && !boolean(h.blockedByLeader(observer, c.target, leader)) && perceived(c.target))
            return c.target
        }
      }
    }
    // AE450 returns a dead Npc's actual CombatFocus only after that focus passes
    // AB990 and the observer protects the dead Npc. A living candidate is NULL.
    if (boolean(h.dead(target)) && signed(h.type(target)) === 16) {
      const focus = h.combatFocus(target)
      if (
        focus &&
        boolean(h.eligible(observer, focus)) &&
        signed(h.protection(observer, target)) !== 0 &&
        perceived(focus)
      )
        return focus
    }
  }
  if (concealedPc && h.face(observer, concealedPc) !== undefined) fail('void synchronous facing port required')
  return null
}
