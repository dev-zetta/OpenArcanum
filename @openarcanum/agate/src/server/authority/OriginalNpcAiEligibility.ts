// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Original4A8570 before equipment maintenance. These ports observe the
 * defining world and stage its effects; this kernel grants no actor ownership. */
export interface OriginalNpcAiEligibilityHost<Actor extends object> {
  guard<T>(body: () => T): T
  dead(actor: Actor): boolean
  sleeping(actor: Actor): boolean
  objectFlags(actor: Actor | null): number
  localPc(): Actor | null
  spellFlags(actor: Actor): number
  critterFlags(actor: Actor): number
  interlocutor(actor: Actor): Actor | null
  dialogueCallbackEnabled(): boolean
  closeDialogue(pc: Actor): void
  combatMode(actor: Actor): boolean
  turnBased(): boolean
  combatScript(actor: Actor, target: Actor | null, slot: 15 | 16): void
  activeActor(): Actor | null
  goalPriority(actor: Actor): number
  random(minimum: 1, maximum: 160 | 8000): number
  setCritterFlags(actor: Actor, flags: number): void
  hasStunGoal(actor: Actor): boolean
  unconscious(actor: Actor): boolean
  npcFlags(actor: Actor): number
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC AI eligibility: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_AI_ELIGIBILITY',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff,
    'native DWORD required',
  )
  return value >>> 0
}
function truth(value: unknown): boolean {
  check(typeof value === 'boolean', 'native boolean required')
  return value
}
function actor<T extends object>(value: T | null): T | null {
  check(value === null || (typeof value === 'object' && !types.isProxy(value)), 'actual actor or NULL required')
  return value
}
const own = Object.getOwnPropertyDescriptor,
  apply = Reflect.apply,
  has = Object.hasOwn

/** Captures only own synchronous methods. A caught provider failure poisons
 * the invocation; guards cannot replay it or retain a usable effect port. */
export function admitOriginalNpcAi<Actor extends object>(
  host: OriginalNpcAiEligibilityHost<Actor>,
  subject: Actor,
  target: Actor | null,
  state: 0 | 1 | 2 | 3,
): boolean {
  check(host && typeof host === 'object' && !types.isProxy(host), 'ordinary eligibility host required')
  check(
    actor(subject) !== null && actor(target) === target && Number.isInteger(state) && state >= 0 && state <= 3,
    'actual subject, target and mode required',
  )
  const names = [
      'dead',
      'sleeping',
      'objectFlags',
      'localPc',
      'spellFlags',
      'critterFlags',
      'interlocutor',
      'dialogueCallbackEnabled',
      'closeDialogue',
      'combatMode',
      'turnBased',
      'combatScript',
      'activeActor',
      'goalPriority',
      'random',
      'setCritterFlags',
      'hasStunGoal',
      'unconscious',
      'npcFlags',
    ] as const,
    ports = Object.create(null) as OriginalNpcAiEligibilityHost<Actor>
  let entered = false,
    running = false,
    finished = false,
    failed = false,
    fault: unknown,
    result = false
  const poison = (error: unknown): never => {
    if (!failed) {
      failed = true
      fault = error
    }
    throw fault
  }
  for (const name of names) {
    const d = own(host, name)
    check(
      d &&
        has(d, 'value') &&
        typeof d.value === 'function' &&
        !types.isProxy(d.value) &&
        !types.isAsyncFunction(d.value),
      'synchronous own port required: ' + name,
    )
    const method = d.value
    Object.defineProperty(ports, name, {
      value: (...args: unknown[]) => {
        if (failed) throw fault
        try {
          check(running && !finished, 'port outside eligibility guard')
          return apply(method, host, args)
        } catch (error) {
          return poison(error)
        }
      },
    })
  }
  const guard = own(host, 'guard')
  check(
    guard &&
      has(guard, 'value') &&
      typeof guard.value === 'function' &&
      !types.isProxy(guard.value) &&
      !types.isAsyncFunction(guard.value),
    'synchronous own guard required',
  )
  const nothing = (value: unknown) => check(value === undefined, 'native void port required')
  const run = (): boolean => {
    if (truth(ports.dead(subject))) return false
    if (!truth(ports.sleeping(subject)) && (word(ports.objectFlags(subject)) & 0x102) !== 0) return false
    const pc = actor(ports.localPc())
    if ((word(ports.objectFlags(pc)) & 2) !== 0) return false
    if ((word(ports.spellFlags(subject)) & 0x10000) !== 0) return false
    // Native retains this word across dialogue and combat script callbacks.
    let flags = word(ports.critterFlags(subject))
    const interlocutor = actor(ports.interlocutor(subject))
    if (interlocutor !== null) {
      if (pc === interlocutor && truth(ports.dialogueCallbackEnabled()) && state !== 0 && state !== 3)
        nothing(ports.closeDialogue(pc))
      return false
    }
    if (truth(ports.combatMode(subject))) {
      if (!truth(ports.turnBased())) nothing(ports.combatScript(subject, target, 16))
      nothing(ports.combatScript(subject, target, 15))
    }
    if (truth(ports.turnBased()) && actor(ports.activeActor()) !== subject) return false
    const priority = ports.goalPriority(subject)
    check(
      Number.isInteger(priority) && priority >= -0x80000000 && priority <= 0x7fffffff,
      'signed goal priority required',
    )
    if (priority > 2) return false
    const draw = (maximum: 160 | 8000) => {
      const value = ports.random(1, maximum)
      check(Number.isInteger(value) && value >= 1 && value <= maximum, 'native injury draw required')
      return value
    }
    if ((flags & 0x80) !== 0 && draw(160) < 2) {
      flags = (flags & ~0x80) >>> 0
      nothing(ports.setCritterFlags(subject, flags))
    }
    if ((flags & 0x700) !== 0 && draw(8000) < 2) {
      flags = (flags & ~0x700) >>> 0
      nothing(ports.setCritterFlags(subject, flags))
    }
    if ((flags & 0x20) !== 0) {
      if (!truth(ports.hasStunGoal(subject))) nothing(ports.setCritterFlags(subject, (flags & ~0x20) >>> 0))
      return false
    }
    if (truth(ports.unconscious(subject))) return false
    return (word(ports.npcFlags(subject)) & 0x80000) === 0
  }
  const returned = apply(guard.value, host, [
    () => {
      if (failed) throw fault
      try {
        check(!entered, 'eligibility guard replay')
        entered = true
        running = true
        result = run()
        finished = true
        return result
      } catch (error) {
        return poison(error)
      } finally {
        running = false
      }
    },
  ])
  if (failed) throw fault
  check(entered && finished && returned === result, 'actual completed synchronous eligibility guard required')
  return result
}
