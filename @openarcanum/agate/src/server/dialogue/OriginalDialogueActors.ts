// SPDX-License-Identifier: GPL-3.0-or-later
/**567460's actor sequence AFTER actual DLG/application preparation. The caller
 * owns admission, combat exit, DLG lifetime and every staged effect. This is
 * neither an opening permission nor a replacement for those earlier steps. */
export interface OriginalDialogueActorsHost {
  guard<T>(body: () => T): T
  interruptPlayer(priority: 3, secondary: 0, forced: 1): 0 | 1
  queuePlayerFacing(): void
  concealed(actor: 'player' | 'speaker'): 0 | 1
  clearGroupConcealment(actor: 'player' | 'speaker', mode: 0): void
}
function fail(message: string): never {
  throw Object.assign(new Error('Original dialogue actors: ' + message), {
    code: 'UNSUPPORTED_ORIGINAL_DIALOGUE_ACTORS',
  })
}
function synchronous<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value as object, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('synchronous provider required')
  }
  return value
}
function bit(value: 0 | 1): 0 | 1 {
  synchronous(value)
  if (value !== 0 && value !== 1) fail('native result0 or1 required')
  return value
}
function effect(value: void): void {
  synchronous(value)
  if (value !== undefined) fail('void effect required')
}
export function prepareOriginalDialogueActors(host: OriginalDialogueActorsHost): void {
  let entered = false,
    done = false,
    failed = false,
    fault: unknown
  const result = synchronous(
    host.guard(() => {
      try {
        if (failed) throw fault
        if (entered) fail('guard replay')
        entered = true
        // The original ignores the interruption result, then calls441B20/433440.
        bit(host.interruptPlayer(3, 0, 1))
        effect(host.queuePlayerFacing())
        // The speaker is read after the player's complete group change. Do not
        // prefetch both decisions or silently omit the actor/follower effects.
        if (bit(host.concealed('player'))) effect(host.clearGroupConcealment('player', 0))
        if (bit(host.concealed('speaker'))) effect(host.clearGroupConcealment('speaker', 0))
        done = true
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
  if (!entered || !done || result !== undefined) fail('completed synchronous guard required')
}
