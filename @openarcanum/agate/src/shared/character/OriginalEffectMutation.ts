// SPDX-License-Identifier: GPL-3.0-or-later
/** Native 4E9F70/4EA100/4EA520 consequences, after the world's authority gate.
 * These synchronous ports must all observe/stage the same transaction. This
 * kernel grants no object, effect-content, damage-setter or animation authority.
 * The adapter must authenticate those owners and reject unsupported effects
 * before calling it. Original network packet56 belongs to the adapter too. */
export interface OriginalEffectMutationHost {
  objectType(): number
  strength(): number
  carryState(): number
  maximumHitPoints(): number
  maximumFatigue(): number
  effectCount(): number
  effectId(index: number): number
  /** Append E4 ID and E5 cause together, preserving both original orders. */
  appendEffect(effectId: number, cause: number): void
  /** Shift the two arrays together and truncate, preserving remaining order. */
  removeEffectAt(index: number): void
  refreshCarry(previousCarryState: number): void
  hitPointDamage(): number
  setHitPointDamage(value: number): void
  fatigueDamage(): number
  setFatigueDamage(value: number): void
  /** Actual436FA0, including misses; not the larger466D60 inventory/UI tail. */
  notifyInventorySpeed(): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original effect mutation: ' + detail), { code: 'UNSUPPORTED_OPERATION' })
}
function rejectAsync(value: unknown): void {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  )
    void Promise.resolve(value).catch(() => {})
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
    rejectAsync(value)
    fail('synchronous signed32 port value required')
  }
  return value
}
function completed(value: unknown): void {
  if (value !== undefined) {
    rejectAsync(value)
    fail('synchronous void mutation required')
  }
}
function critter(host: OriginalEffectMutationHost): boolean {
  // Preserve the second TYPE read for NPCs and noncritters.
  return word(host.objectType()) === 15 || word(host.objectType()) === 16
}
function mutate(host: OriginalEffectMutationHost, write: () => void): void {
  const strength = word(host.strength()),
    carry = word(host.carryState()),
    hitPoints = word(host.maximumHitPoints()),
    fatigue = word(host.maximumFatigue())
  write()
  if (word(host.strength()) !== strength) completed(host.refreshCarry(carry))
  const hitPointDelta = (word(host.maximumHitPoints()) - hitPoints) | 0
  if (hitPointDelta !== 0) completed(host.setHitPointDamage((word(host.hitPointDamage()) + hitPointDelta) | 0))
  const fatigueDelta = (word(host.maximumFatigue()) - fatigue) | 0
  if (fatigueDelta !== 0) completed(host.setFatigueDamage((word(host.fatigueDamage()) + fatigueDelta) | 0))
}
/** Duplicates and causes survive unchanged. No stacking/deduplication policy. */
export function addOriginalEffect(host: OriginalEffectMutationHost, effectId: number, cause: number): void {
  word(effectId)
  word(cause)
  if (!critter(host)) return
  mutate(host, () => completed(host.appendEffect(effectId, cause)))
  completed(host.notifyInventorySpeed())
}
/** Remove the FIRST matching ID, independently of its cause. The public native
 * remove always calls436FA0, even with an empty list or a missing ID. */
export function removeOriginalEffect(host: OriginalEffectMutationHost, effectId: number): void {
  word(effectId)
  if (!critter(host)) return
  const count = host.effectCount()
  // The original count is signed. A corrupt/unbounded supplier is not an
  // invitation for an unbounded JS loop; authoritative adapters bound intake.
  if (!Number.isInteger(count) || count < 0 || count > 4096) fail('effect list exceeds the supported bound')
  for (let index = 0; index < count; index++) {
    if (word(host.effectId(index)) === effectId) {
      //4EA520 repeats the TYPE guard after4EA100 found the index.
      if (critter(host)) mutate(host, () => completed(host.removeEffectAt(index)))
      break
    }
  }
  completed(host.notifyInventorySpeed())
}
