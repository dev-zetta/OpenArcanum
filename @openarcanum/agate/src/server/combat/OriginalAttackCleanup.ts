// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalCombatObjectId } from './OriginalCombatContext'
/**42B090 numeric cleanup only. Its Source/native writer and real common Work
 * remain the caller's obligations; no actor permission is minted here. */
export interface OriginalAttackCleanupHost {
  guard<T>(body: () => T): T
  processingMode(): number //410060 /5D1208, independently owned from combat mode
  legacyNetworkFlags(): number //62AC6C; each original read remains fresh
  sourceId(): OriginalCombatObjectId
  slotFlags(): number
  intField(id: OriginalCombatObjectId, field: 1 | 0x14f): number
  concealed(id: OriginalCombatObjectId): number //45EDE0, type15/16 and DA bit0
  setCurrentAid(id: OriginalCombatObjectId, word: number): void //43EB30, includes equal writes
  setScreenOffset(id: OriginalCombatObjectId, x: 0, y: 0): void //430490/43EAF0
  sendLegacyUpdate(id: OriginalCombatObjectId, word: number): void
  assertionFailed(address: '0042B090', line: number, expression: string): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original attack cleanup: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_ATTACK_CLEANUP' })
}
function integer(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD required')
  return value >>> 0
}
function source(value: unknown): OriginalCombatObjectId {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('native object identity required')
  return value as OriginalCombatObjectId
}
function nothing(value: unknown): void {
  if (value !== undefined) fail('synchronous void native effect required')
}
/**503E50 followed by502C40(frame0). Frame0 performs no ART metadata lookup. */
export function originalAttackStandingWord(input: number, animation: 0 | 5): number {
  input = integer(input)
  if (animation !== 0 && animation !== 5) fail('native standing animation0/5 required')
  const type = input >>> 28,
    animated = type === 2 || type === 12 || type === 13 ? ((input & 0xfffff83f) | (animation << 6)) >>> 0 : input
  if (type === 0 || type === 1 || type === 6) return animated
  const mask =
    type === 5 || type === 8
      ? 0xffff00ff
      : type === 11
        ? 0xfffff801
        : type === 9 || type === 14
          ? 0xfff80fff
          : 0xfff83fff
  return (animated & mask) >>> 0
}
export function originalAttackCleanup(host: OriginalAttackCleanupHost): 0 | 1 {
  return host.guard(() => {
    if (integer(host.processingMode()) !== 0) return 1
    if ((integer(host.legacyNetworkFlags()) & 1) !== 0 && (integer(host.legacyNetworkFlags()) & 2) === 0) return 1
    const actor = source(host.sourceId())
    if (actor === null) nothing(host.assertionFailed('0042B090', 0x1f84, 'obj != OBJ_HANDLE_NULL'))
    if ((integer(host.slotFlags()) & 0x8000) !== 0) return 0
    if (integer(host.processingMode()) !== 0 || actor === null) return 0
    const type = integer(host.intField(actor, 0x14f))
    let word = integer(host.intField(actor, 1))
    if (type === 15 || type === 16) {
      word = originalAttackStandingWord(word, integer(host.concealed(actor)) === 0 ? 0 : 5)
      nothing(host.setCurrentAid(actor, word))
      nothing(host.setScreenOffset(actor, 0, 0))
    }
    if ((integer(host.legacyNetworkFlags()) & 1) !== 0 && (integer(host.legacyNetworkFlags()) & 2) !== 0)
      nothing(host.sendLegacyUpdate(actor, word))
    return 1
  })
}
