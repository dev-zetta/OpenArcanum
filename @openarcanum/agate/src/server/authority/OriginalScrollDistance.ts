// SPDX-License-Identifier: GPL-3.0-or-later
/**40E8B0 / SCR90. The range is controlled by effective Perception, not pixels.
 * Ports confer no actor, stat or world ownership; the caller supplies those. */
export interface OriginalScrollDistanceHost<T> {
  guard<R>(body: () => R): R
  enabled(): number
  controlledObject(): T | null
  perception(actor: T): number
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original scroll distance: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_SCROLL_DISTANCE',
  })
}
function synchronous(value: unknown): unknown {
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
export function readOriginalScrollDistance<T>(host: OriginalScrollDistanceHost<T>): number {
  let open = true,
    called = false,
    computed: number | undefined
  try {
    const result = synchronous(
      host.guard(() => {
        if (!open || called) fail('native guard expired or replayed')
        called = true
        const enabled = synchronous(host.enabled())
        if (typeof enabled !== 'number' || !Number.isInteger(enabled) || enabled < 0 || enabled > 0xffffffff)
          fail('enable DWORD required')
        if (enabled === 0) return (computed = 0)
        const actor = synchronous(host.controlledObject()) as T | null
        if (actor === null) return (computed = 0)
        if (actor === undefined) fail('controlled object or explicit null required')
        const perception = synchronous(host.perception(actor))
        if (
          typeof perception !== 'number' ||
          !Number.isInteger(perception) ||
          perception < -0x80000000 ||
          perception > 0x7fffffff
        )
          fail('effective signed Perception required')
        return (computed = Math.trunc(perception / 2) + 3)
      }),
    )
    if (!called || computed === undefined || result !== computed) fail('actual synchronous native guard required')
    return computed
  } finally {
    open = false
  }
}
