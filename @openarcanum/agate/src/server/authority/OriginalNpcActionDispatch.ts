// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalNpcAgendaContext, OriginalNpcAgendaHandle } from './OriginalNpcAgenda'
import type { OriginalRetreatPathRequest, OriginalRetreatPathResult } from './OriginalRetreatPath'
type Handle = OriginalNpcAgendaHandle
type Location = Readonly<{ low: number; high: number }>
interface Guard {
  guard(body: () => void): void
}
export interface OriginalNpcActionDispatchHost extends Guard {
  turnBased(): boolean
  activeActor(): Handle | null
  npcFlags(actor: Handle): number
  retreat(context: OriginalNpcAgendaContext): void
  spell(context: OriginalNpcAgendaContext): void
  actionTwo(context: OriginalNpcAgendaContext): void
  item(context: OriginalNpcAgendaContext): void
  idle(context: OriginalNpcAgendaContext): void
  fighting(context: OriginalNpcAgendaContext): void
  fleeing(context: OriginalNpcAgendaContext): void
  surrendered(context: OriginalNpcAgendaContext): void
}
export interface OriginalNpcFightingActionHost extends Guard {
  packet(actor: Handle): readonly number[]
  npcFlags(actor: Handle): number
  setNpcFlags(actor: Handle, value: number): void
  distance(actor: Handle, target: Handle | null): bigint
  random(minimum: 1, maximum: 20): number
  retreat(context: OriginalNpcAgendaContext): void
  tacticalThrow(context: OriginalNpcAgendaContext, distance: bigint): boolean
  requestAttack(actor: Handle, target: Handle | null, sound: number): number
}
export interface OriginalNpcTacticalThrowHost extends Guard {
  npcFlags(actor: Handle): number
  setNpcFlags(actor: Handle, value: number): void
  throwingInvestment(actor: Handle): number //4C5FA0(actor,3), raw low6 bits
  findThrowItem(actor: Handle): Handle | null //462760(actor,0x10)
  throwRadius(item: Handle): number //466230
  targetLocation(target: Handle | null): Location
  pathBlocker(actor: Handle, target: Location): Handle | null //4ADE00 out-handle
  withNearbyActors<T>(target: Handle | null, radius: number, mask: 0x10000, body: (rows: readonly Handle[]) => T): T
  dead(actor: Handle): boolean
  blocksThrow(actor: Handle, other: Handle): boolean //4AE3A0, opaque native predicate
  throwAt(actor: Handle, item: Handle, target: Location): number //434F80
}
export interface OriginalNpcRetreatActionHost extends Guard {
  packet(actor: Handle): readonly number[]
  npcFlags(actor: Handle): number
  setNpcFlags(actor: Handle, value: number): void
  distance(actor: Handle, target: Handle | null): bigint
  location(actor: Handle | null): Location
  findPath(request: OriginalRetreatPathRequest): OriginalRetreatPathResult
  requestMove(actor: Handle, target: Location): number //433C80, not an immediate pose write
}
export interface OriginalNpcFleeActionHost extends Guard {
  changeMode(actor: Handle, mode: 3, target: Handle | null): void
  requestGoal(actor: Handle, target: Handle | null): number
}
const apply = Reflect.apply,
  own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  freeze = Object.freeze
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC action dispatch: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_ACTION_DISPATCH',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !types.isProxy(value), 'own DATA required')
  const d = own(value, key)
  check(d && has(d, 'value'), 'own DATA field required: ' + String(key))
  return d.value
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
function nothing(value: unknown): void {
  check(value === undefined, 'native void result required')
}
function handle(value: unknown): Handle | null {
  if (value === null) return null
  const low = word(data(value, 'low')),
    high = word(data(value, 'high'))
  check(low !== 0 || high !== 0, 'nonzero handle required')
  return value as Handle
}
function location(value: Location): Location {
  return freeze({ low: word(data(value, 'low')), high: word(data(value, 'high')) })
}
function signed64(value: unknown): bigint {
  check(typeof value === 'bigint' && BigInt.asIntN(64, value) === value, 'signed64 distance required')
  return value
}
function context(c: OriginalNpcAgendaContext, expected?: Handle): Handle {
  check(
    c && typeof c === 'object' && !types.isProxy(c) && Reflect.ownKeys(c).length === 9,
    'exact native context required',
  )
  for (const key of ['actor', 'target', 'state', 'action', 'spell', 'category', 'item', 'leader', 'targetMode'])
    data(c, key)
  const who = handle(c.actor)
  check(who, 'actual context actor required')
  if (expected) check(who.low === expected.low && who.high === expected.high, 'context actor changed')
  handle(c.target)
  handle(c.item)
  handle(c.leader)
  check(
    Number.isInteger(c.state) &&
      c.state >= 0 &&
      c.state <= 3 &&
      Number.isInteger(c.action) &&
      c.action >= 0 &&
      c.action <= 3,
    'native state/action required',
  )
  integer(c.spell)
  integer(c.category)
  integer(c.targetMode)
  return who
}
function guarded<Host extends Guard>(host: Host, names: readonly (keyof Host)[], body: (ports: Host) => void): void {
  check(host && typeof host === 'object' && !types.isProxy(host), 'own synchronous host required')
  const ports = Object.create(null) as Host
  let entered = false,
    running = false,
    completed = false,
    failed = false,
    fault: unknown
  const poison = (e: unknown): never => {
    if (!failed) {
      failed = true
      fault = e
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
        } catch (e) {
          return poison(e)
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
      } catch (e) {
        return poison(e)
      } finally {
        running = false
      }
    },
  ])
  if (failed) throw fault
  check(entered && completed && result === undefined, 'actual completed synchronous guard required')
}
/**4AC180 only. Action precedence is above ordinary mode dispatch, and the
 * NPC10000000 retreat override precedes both. These ports grant no goal role. */
export function dispatchOriginalNpcAction(host: OriginalNpcActionDispatchHost, c: OriginalNpcAgendaContext): void {
  guarded(
    host,
    [
      'turnBased',
      'activeActor',
      'npcFlags',
      'retreat',
      'spell',
      'actionTwo',
      'item',
      'idle',
      'fighting',
      'fleeing',
      'surrendered',
    ],
    h => {
      const actor = context(c),
        expected = freeze({ low: actor.low, high: actor.high }),
        validate = () => context(c, expected)
      if (truth(h.turnBased())) {
        validate()
        const active = handle(h.activeActor())
        validate()
        if (active === null || active.low !== actor.low || active.high !== actor.high) return
      } else validate()
      const invoke = (
        name: 'retreat' | 'spell' | 'actionTwo' | 'item' | 'idle' | 'fighting' | 'fleeing' | 'surrendered',
      ) => {
        nothing(h[name](c))
        validate()
      }
      const flags = word(h.npcFlags(actor))
      validate()
      if (flags & 0x10000000) {
        invoke('retreat')
        return
      }
      if (c.action === 1) {
        invoke('spell')
        return
      }
      if (c.action === 2) {
        invoke('actionTwo')
        return
      }
      if (c.action === 3) {
        invoke('item')
        return
      }
      if (c.state === 0) invoke('idle')
      else if (c.state === 1) invoke('fighting')
      else if (c.state === 2) invoke('fleeing')
      else invoke('surrendered')
    },
  )
}
/**4AC620 ignores both normal returns. In particular, an adjusted mode does
 * not suppress434980 and does not rewrite the caller's AI packet state. */
export function runOriginalNpcFleeAction(host: OriginalNpcFleeActionHost, c: OriginalNpcAgendaContext): void {
  guarded(host, ['changeMode', 'requestGoal'], h => {
    const actor = context(c),
      expected = freeze({ low: actor.low, high: actor.high }),
      validate = () => context(c, expected)
    nothing(h.changeMode(actor, 3, c.target))
    validate()
    integer(h.requestGoal(actor, c.target))
    validate()
  })
}
/**4AC6E0. Its packet15 range is independent of spell chance. The attack
 * request's normal return is ignored; an unsupported owner must throw. */
export function runOriginalNpcFightingAction(host: OriginalNpcFightingActionHost, c: OriginalNpcAgendaContext): void {
  guarded(
    host,
    ['packet', 'npcFlags', 'setNpcFlags', 'distance', 'random', 'retreat', 'tacticalThrow', 'requestAttack'],
    h => {
      const actor = context(c),
        expected = freeze({ low: actor.low, high: actor.high }),
        validate = () => context(c, expected),
        packet = h.packet(actor)
      check(
        Array.isArray(packet) && !types.isProxy(packet) && packet.length === 17,
        'actual seventeen-DWORD packet required',
      )
      for (let i = 0; i < 17; i++) integer(data(packet, String(i)))
      validate()
      const minimum = packet[15]!,
        flags = word(h.npcFlags(actor))
      validate()
      const distance = signed64(h.distance(actor, c.target))
      validate()
      if (minimum > 1 && distance < BigInt(minimum)) {
        const draw = integer(h.random(1, 20))
        check(draw >= 1 && draw <= 20, 'native1..20 draw required')
        validate()
        if (draw === 1) {
          nothing(h.setNpcFlags(actor, (flags | 0x50000000) >>> 0))
          validate()
          nothing(h.retreat(c))
          validate()
          return
        }
      }
      if (truth(h.tacticalThrow(c, distance))) {
        validate()
        return
      }
      validate()
      integer(h.requestAttack(actor, c.target, c.targetMode))
      validate()
    },
  )
}
/**4AC7B0. Retreat's800 planner rewrites the target before433C80 queues a
 * move. An adequate distance or failed search clears only10000000 from the
 * captured NPC word. Normal queued-move refusal does not clear that bit. */
export function runOriginalNpcRetreatAction(host: OriginalNpcRetreatActionHost, c: OriginalNpcAgendaContext): void {
  guarded(host, ['packet', 'npcFlags', 'setNpcFlags', 'distance', 'location', 'findPath', 'requestMove'], h => {
    const actor = context(c),
      expected = freeze({ low: actor.low, high: actor.high }),
      validate = () => context(c, expected),
      packet = h.packet(actor)
    check(
      Array.isArray(packet) && !types.isProxy(packet) && packet.length === 17,
      'actual seventeen-DWORD packet required',
    )
    for (let i = 0; i < 17; i++) integer(data(packet, String(i)))
    validate()
    const flags = word(h.npcFlags(actor))
    validate()
    if ((flags & 0x10000000) === 0) return
    const range = packet[15]! < 2 ? 5 : packet[15]!,
      distance = signed64(h.distance(actor, c.target))
    validate()
    const clear = () => {
      nothing(h.setNpcFlags(actor, (flags & 0xefffffff) >>> 0))
      validate()
    }
    if (BigInt(range) <= distance) {
      clear()
      return
    }
    const from = location(h.location(actor))
    validate()
    const threat = location(h.location(c.target))
    validate()
    const request: OriginalRetreatPathRequest = freeze({
        actor: expected,
        from: freeze([from.low, from.high] as const),
        target: freeze([threat.low, threat.high] as const),
        flags: 0x800,
        maximumSteps: 100,
        retreatDistance: range,
      }),
      result = h.findPath(request)
    validate()
    if (word(data(result, 'count')) === 0) {
      clear()
      return
    }
    const target = data(result, 'target')
    check(
      Array.isArray(target) && !types.isProxy(target) && target.length === 2,
      'rewritten native retreat destination required',
    )
    const destination = freeze({ low: word(data(target, '0')), high: word(data(target, '1')) })
    integer(h.requestMove(actor, destination))
    validate()
  })
}
/**4C5FA0 is the stored low6-bit investment, without effects or stat caps. */
export function originalNpcRawBasicSkill<Actor>(
  host: { objectType(actor: Actor): number; skillWord(actor: Actor, index: number): number },
  actor: Actor,
  skill: number,
): number {
  const type = integer(host.objectType(actor)),
    index = integer(skill)
  if ((type !== 15 && type !== 16) || index < 0 || index >= 12) return 0
  return word(host.skillWord(actor, index)) & 0x3f
}
/**4AC910. The one-shot40000000 flag is cleared BEFORE the raw skill read,
 * even if no item is found. Nearby list disposal precedes any throw request. */
export function tryOriginalNpcTacticalThrow(
  host: OriginalNpcTacticalThrowHost,
  c: OriginalNpcAgendaContext,
  distance: bigint,
): boolean {
  let accepted = false
  guarded(
    host,
    [
      'npcFlags',
      'setNpcFlags',
      'throwingInvestment',
      'findThrowItem',
      'throwRadius',
      'targetLocation',
      'pathBlocker',
      'withNearbyActors',
      'dead',
      'blocksThrow',
      'throwAt',
    ],
    h => {
      const actor = context(c),
        expected = freeze({ low: actor.low, high: actor.high }),
        validate = () => context(c, expected),
        rangeToTarget = signed64(distance),
        flags = word(h.npcFlags(actor))
      validate()
      if ((flags & 0x40000000) === 0 || (flags & 0x10000000) !== 0) return
      nothing(h.setNpcFlags(actor, (flags & 0xbfffffff) >>> 0))
      validate()
      if (integer(h.throwingInvestment(actor)) === 0) {
        validate()
        return
      }
      validate()
      const item = handle(h.findThrowItem(actor))
      validate()
      if (item === null) return
      const radius = integer(h.throwRadius(item))
      validate()
      if (rangeToTarget <= BigInt(radius)) return
      const targetLocation = location(h.targetLocation(c.target))
      validate()
      const blocker = handle(h.pathBlocker(actor, targetLocation))
      validate()
      if (blocker !== null) return
      let entered = false,
        completed = false,
        blocked = false
      const result = h.withNearbyActors(c.target, radius, 0x10000, rows => {
        check(!entered, 'nearby list replay')
        entered = true
        check(
          Array.isArray(rows) && !types.isProxy(rows) && rows.length <= 65536,
          'bounded native nearby list required',
        )
        for (let i = 0; i < rows.length; i++) {
          const other = handle(data(rows, String(i)))
          check(other, 'actual nearby actor required')
          if (!truth(h.dead(other)) && truth(h.blocksThrow(actor, other))) {
            blocked = true
            break
          }
          validate()
        }
        completed = true
        return blocked
      })
      check(entered && completed && result === blocked, 'actual completed nearby list required')
      validate()
      if (blocked) return
      const fresh = location(h.targetLocation(c.target))
      validate()
      integer(h.throwAt(actor, item, fresh))
      validate()
      accepted = true
    },
  )
  return accepted
}
