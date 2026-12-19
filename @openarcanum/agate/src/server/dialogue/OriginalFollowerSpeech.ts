// SPDX-License-Identifier: GPL-3.0-or-later
import {
  evaluateOriginalDialogueAdmission,
  dialogueAdmission,
  type OriginalDialogueAdmissionHost,
} from './OriginalDialogueAdmission'
import type { OriginalDialogueProgram } from './OriginalDialogueSyntax'
import type {
  OriginalDialogueTextFacts,
  OriginalDialogueTextRandom,
  OriginalDialogueTextResolver,
  ResolvedOriginalDialogueText,
} from './OriginalDialogueText'

/**00413360 captures speaker/listener object contexts before the reason switch. Generic text
 * inputs are lazy: invalid reasons must not read overrides, genders or RNG. */
export interface OriginalFollowerSpeechContext {
  override(): OriginalDialogueProgram | null
  facts(): OriginalDialogueTextFacts
}
export interface OriginalFollowerSpeechHost<Actor> extends OriginalDialogueAdmissionHost<Actor> {
  initializeContext(speaker: Actor, listener: Actor): OriginalFollowerSpeechContext
  readonly text: OriginalDialogueTextResolver
  readonly random: OriginalDialogueTextRandom
}
/** Reasons retain signed32 native identities, including0 (no complaint).
 * This kernel selects text only. Its caller owns the float callback/active
 * gate, common transaction, queued facing, bubble lifetime and audio. A null
 * result represents native empty text/speechId-1, not an exception and not
 * permission to omit the caller's float callback. Unsupported content faults. */
export function resolveOriginalFollowerSpeech<Actor>(
  host: OriginalFollowerSpeechHost<Actor>,
  speaker: Actor,
  listener: Actor,
  kind: 'warning' | 'departure',
  reason: number,
): ResolvedOriginalDialogueText | null {
  return sync(
    host.guard(() => {
      if (
        (kind !== 'warning' && kind !== 'departure') ||
        !Number.isInteger(reason) ||
        reason < -0x80000000 ||
        reason > 0x7fffffff
      ) {
        return fail('signed32 reason and warning/departure selector required')
      }
      // Native passes1: omit AI mode and priority2 interruption only. Physical,
      // spell and interlocutor admission still run against the actual actors.
      if (sync(evaluateOriginalDialogueAdmission(host, speaker, listener, 1)) !== dialogueAdmission.allowed) return null
      const context = sync(host.initializeContext(speaker, listener))
      if (!context) return fail('initialized text context required')
      if (reason < 1 || reason > (kind === 'warning' ? 3 : 7)) return null
      const override = sync(context.override()),
        facts = sync(context.facts()),
        random: OriginalDialogueTextRandom = (min, max) => sync(host.random(min, max))
      return sync(
        kind === 'warning'
          ? host.text.followerWarning(reason as 1 | 2 | 3, facts, override, random)
          : host.text.refusal(reason as 1 | 2 | 3 | 4 | 5 | 6 | 7, facts, override, random),
      )
    }),
  )
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original follower speech: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_FOLLOWER_SPEECH',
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
