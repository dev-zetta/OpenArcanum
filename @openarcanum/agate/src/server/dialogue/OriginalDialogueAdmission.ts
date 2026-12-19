// SPDX-License-Identifier: GPL-3.0-or-later
import { originalCritterIsDead, originalCritterIsUnconscious } from '../../shared/scripting/OriginalCritterConditions'

/** Original4AD800 outcomes. These are not party-join refusal codes. */
export const dialogueAdmission = Object.freeze({
  allowed: 0,
  deadWithoutSpeech: 1,
  fightingOrFleeing: 2,
  interruptionRefused: 3,
  anotherInterlocutor: 4,
  unavailable: 5,
  asleepOrUnconscious: 6,
} as const)
export type OriginalDialogueAdmissionCode = (typeof dialogueAdmission)[keyof typeof dialogueAdmission]
export interface OriginalDialogueAdmissionHost<Actor> {
  guard<T>(body: () => T): T
  objectFlags(actor: Actor): number
  objectType(actor: Actor): number
  critterFlags(actor: Actor): number
  spellFlags(actor: Actor): number
  hasActiveSpell(actor: Actor, definitionId: 58): boolean
  currentHitPoints(actor: Actor): number
  currentFatigue(actor: Actor): number
  aiMode(actor: Actor): number
  /** This executes424070. It is not a read-only busy predicate. */
  interrupt(actor: Actor, priority: 2, secondary: 0, forced: 0): 0 | 1
  currentInterlocutor(actor: Actor): Actor | null
  sameObject(left: Actor, right: Actor): boolean
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original dialogue admission: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_DIALOGUE_ADMISSION',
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
function signed(value: number): number {
  sync(value)
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed32 result required')
  return value
}
function word(value: number): number {
  sync(value)
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail('native DWORD result required')
  return value >>> 0
}
function boolean(value: boolean): boolean {
  sync(value)
  if (typeof value !== 'boolean') fail('synchronous boolean result required')
  return value
}

/** Literal4AD800. Preserve short circuits, repeated TYPE/DA reads and the
 * dead-speaker SpeakWithDead bit25 exception. Only NPC16 reaches the spell,
 * liveness, AI, interruption and interlocutor branches. The caller must bind
 * actual actors and stage interruption in the enclosing world transaction. */
export function evaluateOriginalDialogueAdmission<Actor>(
  host: OriginalDialogueAdmissionHost<Actor>,
  speaker: Actor,
  listener: Actor,
  skipAiAndInterruption = 0,
): OriginalDialogueAdmissionCode {
  return host.guard(() => {
    signed(skipAiAndInterruption)
    if (word(host.objectFlags(speaker)) & 3) return dialogueAdmission.unavailable
    if (word(host.objectType(speaker)) !== 16) return dialogueAdmission.allowed
    const flags = word(host.critterFlags(speaker))
    if (flags & 0x2060) return dialogueAdmission.unavailable
    if (flags & 0x1000) return dialogueAdmission.asleepOrUnconscious
    if (boolean(host.hasActiveSpell(speaker, 58))) return dialogueAdmission.unavailable
    const spells = word(host.spellFlags(speaker))
    if (spells & 0x10000) return dialogueAdmission.unavailable
    if (originalCritterIsDead(signed(host.currentHitPoints(speaker)))) return ((~spells >>> 25) & 1) as 0 | 1
    if (
      originalCritterIsUnconscious(speaker, {
        guard: body => host.guard(body),
        objectType: actor => word(host.objectType(actor)),
        critterFlags: actor => word(host.critterFlags(actor)),
        currentFatigue: actor => signed(host.currentFatigue(actor)),
      })
    )
      return dialogueAdmission.asleepOrUnconscious
    if (skipAiAndInterruption === 0) {
      const mode = signed(host.aiMode(speaker))
      if (mode === 1 || mode === 2) return dialogueAdmission.fightingOrFleeing
      const interrupted = sync(host.interrupt(speaker, 2, 0, 0))
      if (interrupted !== 0 && interrupted !== 1) fail('native interruption result must be0 or1')
      if (interrupted === 0) return dialogueAdmission.interruptionRefused
    }
    const current = sync(host.currentInterlocutor(speaker))
    if (current !== null && !boolean(host.sameObject(current, listener))) return dialogueAdmission.anotherInterlocutor
    return dialogueAdmission.allowed
  })
}
