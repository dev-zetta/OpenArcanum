// SPDX-License-Identifier: GPL-3.0-or-later
/** Post-authority portions of4F5090/50C0/51B0/5270. Modern server transport
 * owns command routing; these helpers never emit the legacy multiplayer packet.
 * Literal DWORD table5BC48C has12 entries, followed by unrelated strings. */
export type OriginalFateChoice = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11
const MASKS = Object.freeze([0, 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024])
export interface OriginalFateHost {
  guard<T>(body: () => T): T
  flags(): number
  writeFlags(value: number): void
  points(): number
  writePoints(value: number): void
  immediate(choice: 0): void
  /**603D48 is optional and runs only after a successful consume/immediate. */
  readonly notify: ((choice: OriginalFateChoice) => void) | null
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    throw Error('Original Fate DWORD required')
  return value >>> 0
}
function points(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    throw Error('Original Fate signed32 bank required')
  return value
}
function effect(body: () => unknown): void {
  if (body() !== undefined) throw Error('Original Fate operation must finish synchronously without a result')
}
export function originalFateMask(choice: unknown): number {
  if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice >= MASKS.length)
    throw Error('Original Fate choice0..11 required')
  return MASKS[choice]!
}
export function originalFateIsSelected(host: OriginalFateHost, choice: OriginalFateChoice): number {
  return host.guard(() => {
    const mask = originalFateMask(choice)
    return (word(host.flags()) & mask) >>> 0
  })
}
export function selectOriginalFate(host: OriginalFateHost, choice: OriginalFateChoice): 0 | 1 {
  return host.guard(() => {
    const mask = originalFateMask(choice),
      flags = word(host.flags())
    if (flags & mask) return 0
    const bank = points(host.points())
    if (bank < 1) return 0
    effect(() => host.writePoints((bank - 1) | 0))
    if (mask !== 0) effect(() => host.writeFlags((flags | mask) >>> 0))
    else {
      effect(() => host.immediate(0))
      if (host.notify !== null) effect(() => host.notify!(choice))
    }
    return 1
  })
}
export function cancelOriginalFate(host: OriginalFateHost, choice: OriginalFateChoice): 0 | 1 {
  return host.guard(() => {
    const mask = originalFateMask(choice),
      flags = word(host.flags())
    if ((flags & mask) === 0) return 0
    effect(() => host.writeFlags((flags & ~mask) >>> 0))
    effect(() => host.writePoints((points(host.points()) + 1) | 0))
    return 1
  })
}
export function useOriginalFate(host: OriginalFateHost, choice: OriginalFateChoice): 0 | 1 {
  return host.guard(() => {
    const mask = originalFateMask(choice),
      flags = word(host.flags())
    if ((flags & mask) === 0) return 0
    effect(() => host.writeFlags((flags & ~mask) >>> 0))
    if (host.notify !== null) effect(() => host.notify!(choice))
    return 1
  })
}
