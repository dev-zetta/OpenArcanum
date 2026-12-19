// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalCombatContext, OriginalCombatObjectId } from './OriginalCombatContext'

export interface OriginalDamageAnimFxRequest {
  readonly list: 'anim'
  readonly targetId: string
  readonly index: number
  readonly cause: -1
  /** CCD20 descriptor words7/8, at byte offsets1C/20, not light-output slots. */
  readonly animate: 1
  readonly duplicateLimit: 3
  readonly flags: 0
  readonly requestedScale: 4
}
export interface OriginalDamageEffectsHost {
  guard<T>(body: () => T): T
  processingMode(): number
  intField(id: OriginalCombatObjectId, field: number): number
  controlledPc(): OriginalCombatObjectId
  violenceFilter(): number
  allocate(request: OriginalDamageAnimFxRequest): void
  statusEffects(target: string, context: OriginalCombatContext): void
}
const word = (value: number) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    throw Error('Original damage effects require native DWORD reads')
  return value | 0
}
/**433020, including the reached local PC read and the unconditional459A30
 * tail after CCF70. The World adapter must authenticate its real retained
 * combat context before entering; a request DTO grants no allocation rights. */
export function originalDamageEffects(
  host: OriginalDamageEffectsHost,
  target: OriginalCombatObjectId,
  kind: number,
  context: OriginalCombatContext,
): void {
  host.guard(() => {
    if (target === null || kind === 0) return
    if (!Number.isInteger(kind) || kind < -0x80000000 || kind > 0x7fffffff)
      throw Error('Original damage effect kind must be signed32')
    const mode = word(host.processingMode())
    if ((mode & 1) !== 0 && (mode & 2) === 0) return
    if ((word(host.intField(target, 0x13)) & 3) !== 0) return
    const type = word(host.intField(target, 0x14f))
    if (type !== 15 && type !== 16) return
    if ((word(host.intField(target, 0xdb)) & 0x100) !== 0) return
    let index = (kind - 1) | 0
    if (kind === 1) {
      word(host.intField(host.controlledPc(), 0xfd))
      const critter = word(host.intField(target, 0xda)),
        spell = word(host.intField(target, 0x14))
      if (word(host.violenceFilter()) === 0 && (spell & 0x10000) === 0) {
        if ((critter & 4) !== 0) index = 6
        else if ((critter & 0x20000000) !== 0) index = 7
      } else index = 7
    }
    const total = word(context.totalDamage)
    if (total > 5 && index === 0) index = total < 10 ? 8 : total >= 15 ? 10 : 9
    if (index < 0 || index >= 11) throw Error('Original damage effect index exceeds the fixed native list')
    host.allocate(
      Object.freeze({
        list: 'anim',
        targetId: target,
        index,
        cause: -1,
        animate: 1,
        duplicateLimit: 3,
        flags: 0,
        requestedScale: 4,
      }),
    )
    host.statusEffects(target, context)
  })
}
