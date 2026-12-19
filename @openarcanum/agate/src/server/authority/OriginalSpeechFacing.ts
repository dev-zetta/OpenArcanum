// SPDX-License-Identifier: GPL-3.0-or-later
/** Physical prelude of00568540 only. The caller owns networking, bubble
 * replacement/lifetime and audio, and supplies actual actors/current services.
 * Both reached mutations must share its synchronous authority transaction. */
export interface OriginalSpeechFacingHost<Actor> {
  guard<T>(body: () => T): T
  isDead(speaker: Actor): boolean
  hasMainGoal(speaker: Actor): boolean
  interrupt(speaker: Actor, priority: 3, secondary: 0, forced: 1): unknown
  rotationBetween(speaker: Actor, listener: Actor): number
  requestTurn(speaker: Actor, rotation: number): unknown
}
export type OriginalSpeechFacingResult =
  | Readonly<{ kind: 'no-listener' | 'dead-speaker' | 'main-goal' }>
  | Readonly<{ kind: 'turn-requested'; rotation: number }>
function fail(detail: string): never {
  throw Object.assign(new Error('Original speech facing: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_SPEECH_FACING' })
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
function boolean(value: boolean): boolean {
  sync(value)
  if (typeof value !== 'boolean') fail('synchronous boolean required')
  return value
}
/** Preserve native short circuits and order. Neither a refused priority3
 * interruption nor a refused433440 request suppresses the caller's speech.
 * A turn-requested result records a call, not successful slot registration. */
export function stageOriginalSpeechFacing<Actor>(
  host: OriginalSpeechFacingHost<Actor>,
  speaker: Actor,
  listener: Actor | null,
): OriginalSpeechFacingResult {
  return sync(
    host.guard(() => {
      if (listener === null) return Object.freeze({ kind: 'no-listener' })
      if (boolean(host.isDead(speaker))) return Object.freeze({ kind: 'dead-speaker' })
      if (boolean(host.hasMainGoal(speaker))) return Object.freeze({ kind: 'main-goal' })
      sync(host.interrupt(speaker, 3, 0, 1))
      const rotation = sync(host.rotationBetween(speaker, listener))
      if (!Number.isInteger(rotation) || rotation < 0 || rotation > 7) return fail('native rotation0..7 required')
      sync(host.requestTurn(speaker, rotation))
      return Object.freeze({ kind: 'turn-requested', rotation })
    }),
  )
}
