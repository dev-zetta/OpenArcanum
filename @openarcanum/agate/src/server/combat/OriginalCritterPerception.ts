// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalCombatObjectId } from './OriginalCombatContext'

export interface OriginalCritterPerceptionHost {
  guard<T>(body: () => T): T
  critterFlags(actor: OriginalCombatObjectId): number
  unconscious(actor: OriginalCombatObjectId): boolean
  objectFlags(actor: OriginalCombatObjectId): number
  spellFlags(actor: OriginalCombatObjectId): number
  minimumPerception(actor: OriginalCombatObjectId): number
  facesTarget(observer: OriginalCombatObjectId, subject: OriginalCombatObjectId): boolean
  perception(actor: OriginalCombatObjectId): number
  prowling(actor: OriginalCombatObjectId): boolean
  prowlingChance(subject: OriginalCombatObjectId, observer: OriginalCombatObjectId): number
  prowlingModifier(subject: OriginalCombatObjectId, observer: OriginalCombatObjectId, kind: 'sight' | 'hearing'): number
  distance(observer: OriginalCombatObjectId, subject: OriginalCombatObjectId): bigint
  sightRay(
    observer: OriginalCombatObjectId,
    subject: OriginalCombatObjectId,
  ): Readonly<{ cost: number; blocked: boolean }>
  hearingAdjustment(index: number): number
  soundPathCost(observer: OriginalCombatObjectId, subject: OriginalCombatObjectId): number
}
const signed = (value: unknown): number => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
      throw Error('Original perception requires signed32')
    return value
  },
  word = (value: unknown): number => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
      throw Error('Original perception requires DWORD')
    return value >>> 0
  },
  boolean = (value: unknown): boolean => {
    if (typeof value !== 'boolean') throw Error('Original perception requires a synchronous Boolean')
    return value
  },
  add = (a: number, b: number) => (a + b) | 0,
  distance = (value: unknown): bigint => {
    if (typeof value !== 'bigint' || value < 0n || value > 0x7fffffffffffffffn)
      throw Error('Original perception requires nonnegative signed64 distance')
    return value
  }
/**4AF240. This is a range conversion, not an effective stat clamp. */
export function originalPerceptionRange(value: number): number {
  return Math.max(1, Math.min(10, signed(value)))
}
/**45EFF0 accepts the five forward directions after native modulo8. */
export function originalCritterFacesDirection(direction: number, rotation: number): boolean {
  signed(direction)
  signed(rotation)
  if (direction < 0 || direction > 7 || rotation < 0 || rotation > 7)
    throw Error('Original perception requires native directions0..7')
  const relative = (direction - rotation + 8) % 8
  return relative === 0 || relative === 1 || relative === 7 || relative === 2 || relative === 6
}
/** Exact signed high-multiply/shift sequence in4AF260/470; it subtracts
 * the clamped concealment percentage without replacing native overflow. */
function reducedPerception(value: number, chance: number, modifier: number): number {
  const difference = Math.max(0, Math.min(100, add(signed(chance), -signed(modifier)))),
    product = Math.imul(difference, value),
    high = Number(BigInt.asIntN(64, BigInt(product) * -0x51eb851fn) >> 32n),
    adjustment = (high >> 5) - (high >> 31)
  return add(value, adjustment)
}
/**4AF260 returns0 when seen, positive distance shortfall otherwise. */
export function originalCritterSightDistance(
  observer: OriginalCombatObjectId,
  subject: OriginalCombatObjectId,
  host: OriginalCritterPerceptionHost,
): number {
  return host.guard(() => {
    if (word(host.critterFlags(observer)) & 0x10a0) return 1000
    if (boolean(host.unconscious(observer))) return 1000
    if (
      ((word(host.objectFlags(subject)) & 0x200) !== 0 || (word(host.spellFlags(subject)) & 1) !== 0) &&
      signed(host.minimumPerception(observer)) === 0 &&
      (word(host.spellFlags(observer)) & 0x200) === 0
    )
      return 1000
    if (!boolean(host.facesTarget(observer, subject))) return 1000
    let perception = signed(host.perception(observer))
    if (boolean(host.prowling(subject)))
      perception = reducedPerception(
        perception,
        host.prowlingChance(subject, observer),
        host.prowlingModifier(subject, observer, 'sight'),
      )
    const range = originalPerceptionRange(perception),
      apart = distance(host.distance(observer, subject))
    if (apart > 1000n) return 1000
    let shortfall = Math.max(0, add(Number(apart), -range))
    const ray = host.sightRay(observer, subject)
    if (!ray || typeof ray !== 'object' || typeof ray.blocked !== 'boolean')
      throw Error('Original perception requires actual ray result')
    if (signed(ray.cost) !== 0 || ray.blocked) shortfall = add(shortfall, 1)
    return shortfall
  })
}
/**4AF470. Sleep/FT and distance gates precede PE. The caller supplies the
 * original5B50C0[index]-5B50C0[0] term, not a replacement hearing radius. */
export function originalCritterHearingDistance(
  observer: OriginalCombatObjectId,
  subject: OriginalCombatObjectId,
  index: number,
  host: OriginalCritterPerceptionHost,
): number {
  return host.guard(() => {
    const flags = word(host.critterFlags(observer))
    if (flags & 0x20) return 1000
    if (boolean(host.unconscious(observer))) return 1000
    const apart = distance(host.distance(observer, subject))
    if (apart > 1000n) return 1000
    let perception = signed(host.perception(observer))
    if (flags & 0x1000) perception = Math.trunc(perception / 2) | 0
    if (word(host.critterFlags(subject)) & 2)
      perception = reducedPerception(
        perception,
        host.prowlingChance(subject, observer),
        host.prowlingModifier(subject, observer, 'hearing'),
      )
    const range = originalPerceptionRange(add(perception, -4)),
      adjustment = signed(host.hearingAdjustment(signed(index))),
      reach = add(Math.trunc(add(range, adjustment) / 2) | 0, -signed(host.soundPathCost(observer, subject)))
    return apart <= BigInt(reach) ? 0 : add(Number(apart), -reach)
  })
}
