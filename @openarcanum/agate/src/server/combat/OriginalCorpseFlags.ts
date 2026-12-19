// SPDX-License-Identifier: GPL-3.0-or-later
/** Reached43D0E0(404h) /4430B0 path. The caller owns object words,
 * loaded-list operations, viewport rectangles and their shared transaction. */
export interface OriginalCorpseFlagsHost {
  guard<T>(body: () => T): T
  flags(): number
  setFlags(word: number): void
  renderFlags(): number
  setRenderFlags(word: number): void
  rectangle(): readonly [number, number, number, number]
  invalidate(rect: readonly [number, number, number, number]): void
  /**4430B0 unlinks/reinserts only a loaded object, after its Flat write. */
  reorderLoaded(): void
}
export const ORIGINAL_HEADLESS_CORPSE_VIEWPORT = Object.freeze({
  profile: 'headless-empty-native-viewport-v1',
  left: 0,
  top: 0,
  width: 0,
  height: 0,
} as const)
export function applyOriginalCorpseFlags(host: OriginalCorpseFlagsHost): void {
  let entered = false,
    finished = false
  const word = (v: number) => {
      if (!Number.isInteger(v) || v < 0 || v > 0xffffffff) throw Error('Original corpse flags require DWORD words')
      return v >>> 0
    },
    rect = () => {
      const r = host.rectangle()
      if (
        !Array.isArray(r) ||
        r.length !== 4 ||
        !r.every(v => Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff)
      )
        throw Error('Original corpse rectangle requires signed32 coordinates')
      return Object.freeze([...r]) as unknown as readonly [number, number, number, number]
    }
  const result = host.guard(() => {
    if (entered) throw Error('Original corpse guard replay')
    entered = true
    const nothing = (value: unknown) => {
      if (value !== undefined) throw Error('Original corpse native writes must finish synchronously with no result')
    }
    const flatRect = rect()
    nothing(host.setFlags((word(host.flags()) | 4) >>> 0))
    nothing(host.reorderLoaded())
    nothing(host.invalidate(flatRect))
    const before = rect()
    nothing(host.invalidate(before))
    // Both reads precede both writes.43D0E0 preserves the complete147 word
    // for this mask, including the native equal-value write.
    const flags = word(host.flags()),
      render = word(host.renderFlags())
    nothing(host.setFlags((flags | 0x400) >>> 0))
    nothing(host.setRenderFlags(render))
    nothing(host.invalidate(rect()))
    finished = true
  })
  if (result !== undefined || !entered || !finished) throw Error('Original corpse guard must finish synchronously')
}
