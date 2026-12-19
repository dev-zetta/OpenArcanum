// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/**4AE120 reasons, also consulted by412FD0 after reaction.begin. */
export const npcHostility = Object.freeze({
  none: 0,
  killOnSight: 1,
  reaction: 2,
  alignment: 3,
  otherCombat: 4,
  decoy: 5,
} as const)
export type OriginalNpcHostilityReason = (typeof npcHostility)[keyof typeof npcHostility]
export interface OriginalNpcHostilityHost<Actor extends object> {
  guard(body: () => void): void
  eligible(observer: Actor, target: Actor): boolean //4AB990
  pcLeader(actor: Actor): Actor | null //45DDA0
  intField(actor: Actor, field: 0x14f | 0x118 | 0xda | 0x14): number
  willKillOnSight(target: Actor, observer: Actor): boolean //441980(target,observer,NULL,22,0)
  threat(actor: Actor): Readonly<{ mode: number; focus: Actor | null }> //4AAB00
  killOnSightExempt(observer: Actor, target: Actor): boolean //45D110
  packet(actor: Actor): readonly number[] //4AAA60, seventeen signed DWORDs
  reaction(observer: Actor, target: Actor): number //4C0CE0, flags1
  alignment(actor: Actor): number //4B0490 stat19
  fooledByDecoy(observer: Actor, target: Actor): boolean //4AF800
  threatensObserver(observer: Actor, focus: Actor): boolean //4AE3A0
  classification(actor: Actor): number //45D010
  monstrous(actor: Actor): boolean //45F730
  leader(actor: Actor): Actor | null //45DE00
  followedThreatHandled(observer: Actor, target: Actor, leader: Actor | null): boolean //4ADCC0
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC hostility: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NPC_HOSTILITY' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function signed(value: unknown): number {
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
function actor<Actor extends object>(value: Actor | null): Actor | null {
  check(value === null || (typeof value === 'object' && !types.isProxy(value)), 'actual object or NULL required')
  return value
}
function own(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !types.isProxy(value), 'own DATA required')
  const d = Object.getOwnPropertyDescriptor(value, key)
  check(d && Object.hasOwn(d, 'value'), 'own DATA field required: ' + String(key))
  return d.value
}
function synchronous<T>(value: T): T {
  if (types.isPromise(value)) {
    void Promise.prototype.then.call(value, undefined, () => {})
    fail('synchronous port result required')
  }
  return value
}
const names = [
  'eligible',
  'pcLeader',
  'intField',
  'willKillOnSight',
  'threat',
  'killOnSightExempt',
  'packet',
  'reaction',
  'alignment',
  'fooledByDecoy',
  'threatensObserver',
  'classification',
  'monstrous',
  'leader',
  'followedThreatHandled',
] as const
/** Literal branch order, including the script hook before surrender checking.
 * Host effects belong to the enclosing transaction; this scalar grants no
 * actor admission or permission to attack/open a conversation. */
export function evaluateOriginalNpcHostility<Actor extends object>(
  host: OriginalNpcHostilityHost<Actor>,
  observer: Actor,
  target: Actor,
): OriginalNpcHostilityReason {
  check(actor(observer) && actor(target), 'actual nonnull hostility pair required')
  const ports = Object.create(null) as OriginalNpcHostilityHost<Actor>
  let entered = false,
    running = false,
    done = false,
    failed = false,
    fault: unknown,
    result: OriginalNpcHostilityReason = 0
  const poison = (error: unknown): never => {
    if (!failed) {
      failed = true
      fault = error
    }
    throw fault
  }
  for (const name of names) {
    const method = own(host, name)
    check(
      typeof method === 'function' && !types.isProxy(method) && !types.isAsyncFunction(method),
      'synchronous own port required: ' + name,
    )
    Object.defineProperty(ports, name, {
      value: (...args: unknown[]) => {
        if (failed) throw fault
        try {
          check(running && !done, 'port escaped its guard')
          return synchronous(Reflect.apply(method, host, args))
        } catch (error) {
          return poison(error)
        }
      },
    })
  }
  const guard = own(host, 'guard')
  check(
    typeof guard === 'function' && !types.isProxy(guard) && !types.isAsyncFunction(guard),
    'synchronous own guard required',
  )
  const execute = (): OriginalNpcHostilityReason => {
    const h = ports
    if (!truth(h.eligible(observer, target))) return 0
    const pcLeader = actor(h.pcLeader(observer)),
      type = signed(h.intField(target, 0x14f))
    if (!truth(h.willKillOnSight(target, observer))) return 0
    const threat = (who: Actor) => {
      const value = h.threat(who)
      return { mode: signed(own(value, 'mode')), focus: actor(own(value, 'focus') as Actor | null) }
    }
    const current = threat(observer)
    if (current.mode === 3 && current.focus === target) return 0
    if (pcLeader === null) {
      const flags = word(h.intField(observer, 0x118))
      if (flags & 0x100) {
        const critter = word(h.intField(observer, 0xda)),
          spells = word(h.intField(target, 0x14))
        if (spells & 0x20000000 && critter & 4) return 0
        if (word(h.intField(target, 0xda)) & 0x40000000 && critter & 8) return 0
        if (!(flags & 0x800) && !truth(h.killOnSightExempt(observer, target))) return 1
      }
      const packet = h.packet(observer)
      check(Array.isArray(packet) && !types.isProxy(packet) && packet.length === 17, 'seventeen-DWORD packet required')
      //4AAA60 copies every cell even when the PC reaction branch returns early.
      const values = Array.from({ length: 17 }, (_, index) => signed(own(packet, String(index))))
      if (type === 15 && signed(h.reaction(observer, target)) <= values[10]!) return 2
      const difference = (signed(h.alignment(observer)) - signed(h.alignment(target))) | 0
      // Native signed subtraction and NEG wrap at INT_MIN. Math.abs would change
      // the comparison for that exact word, even though ordinary AL is bounded.
      const magnitude = difference < 0 ? -difference | 0 : difference
      if (values[11]! <= magnitude) return 3
      if (truth(h.fooledByDecoy(observer, target))) return 5
    }
    if (type === 16) {
      const other = threat(target)
      if (other.mode === 1 && other.focus !== null) {
        if (!truth(h.threatensObserver(observer, other.focus))) {
          if (signed(h.classification(observer)) !== 5) return 0
          if (!truth(h.monstrous(target))) return 0
          if (actor(h.leader(target)) !== null) return 0
        }
        const leader = actor(h.leader(observer))
        if (!truth(h.followedThreatHandled(observer, target, leader))) return 4
      }
    }
    return 0
  }
  const returned = synchronous(
    Reflect.apply(guard, host, [
      () => {
        if (failed) throw fault
        try {
          check(!entered, 'guard replay')
          entered = true
          running = true
          result = execute()
          done = true
        } catch (error) {
          return poison(error)
        } finally {
          running = false
        }
      },
    ]),
  )
  if (failed) throw fault
  check(entered && done && returned === undefined, 'completed synchronous guard required')
  return result
}
