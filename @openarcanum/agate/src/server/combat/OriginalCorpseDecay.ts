// SPDX-License-Identifier: GPL-3.0-or-later
/**45EB50, indexed TimeEvent24. Numeric/native orchestration only; the host
 * must supply the same actual object and full43CCA0 destruction ownership. */
export interface OriginalCorpseDecayCallbackHost {
  guard<T>(body: () => T): T
  objectType(object: string): number
  isDead(object: string): number
  spillInventory(object: string, mode: 1): void
  destroy(object: string): void
  nullTargetDiagnostic(): void
  livingCritterDiagnostic(object: string): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original corpse decay: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_CORPSE_DECAY' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('synchronous native result required')
  }
  return value
}
function integer(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 native result required')
  return value
}
function write(value: unknown): void {
  if (sync(value) !== undefined) fail('void native result required')
}
/** The result is the original callback result. No queue/removal behavior is
 * inferred here. Noncritters skip dead/loot checks;43CCA0 owns Destroy hooks. */
export function dispatchOriginalCorpseDecay(host: OriginalCorpseDecayCallbackHost, object: string | null): 0 | 1 {
  let entered = false,
    finished = false
  const result = sync(
    host.guard(() => {
      if (entered) fail('guard replay')
      entered = true
      if (object === null) {
        write(host.nullTargetDiagnostic())
        finished = true
        return 1 as const
      }
      if (typeof object !== 'string' || !object || object.length > 2048 || /[\x00-\x1f\x7f]/.test(object))
        fail('bounded object identity required')
      if (integer(host.objectType(object)) === 15 || integer(host.objectType(object)) === 16) {
        if (integer(host.isDead(object)) === 0) {
          write(host.livingCritterDiagnostic(object))
          finished = true
          return 0 as const
        }
        write(host.spillInventory(object, 1))
      }
      write(host.destroy(object))
      finished = true
      return 1 as const
    }),
  )
  if (!entered || !finished || (result !== 0 && result !== 1)) fail('actual synchronous guard required')
  return result
}
