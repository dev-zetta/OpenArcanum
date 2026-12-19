// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatContext, OriginalCombatObjectId } from './OriginalCombatContext'

/** Native42A630 and4B3BB0. These ports must be supplied by the owner of the
 * currently executing attack callback and its transaction. A frame description
 * or a context object does not grant Source, wield, ammunition or damage access. */
export interface OriginalAttackReleaseHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  targetId(): OriginalCombatObjectId
  frameHitLocation(): number
  targetFlags(targetId: string): number
  assertion(line: 0x1db4 | 0x1db5 | 0x1db6, role: 'source' | 'target' | 'hitLocation'): unknown
  debugBreak(): unknown
  /** Actual4B2210, including its unwritten/unavailable cells. */
  initializeContext(sourceId: OriginalCombatObjectId, targetId: OriginalCombatObjectId): OriginalCombatContext
  /** Actual4B3170. Its scalar return is ignored by4B3BB0. */
  resolveContext(context: OriginalCombatContext): number
}

const descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  isProxy = types.isProxy
function fail(detail: string): never {
  throw Object.assign(new Error('Original attack release: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_ATTACK_RELEASE' })
}
function scalar(value: unknown): void {
  // Do not inspect thenables or dispatch their accessors. The ports are native
  // synchronous operations; objects/functions cannot be their ignored result.
  if (value !== null && (typeof value === 'object' || typeof value === 'function'))
    fail('synchronous primitive port result required')
}
function signed(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 operand required')
  return value
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('DWORD operand required')
  return value >>> 0
}
function identity(value: unknown): OriginalCombatObjectId {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('bounded object identity required')
  return value as OriginalCombatObjectId
}
function assertion(
  host: OriginalAttackReleaseHost,
  line: 0x1db4 | 0x1db5 | 0x1db6,
  role: 'source' | 'target' | 'hitLocation',
): void {
  scalar(host.assertion(line, role))
  scalar(host.debugBreak())
}

/**4B3BB0: the caller's hit-location and50000 flags reach3170 together. The
 * context remains the same mutable invocation, including cells2210 did not
 * initialize. There is no invented hit result or ammunition refund here. */
export function releaseOriginalAttack(
  sourceId: OriginalCombatObjectId,
  targetId: OriginalCombatObjectId,
  hitLocation: number,
  host: OriginalAttackReleaseHost,
): void {
  host.guard(() => {
    identity(sourceId)
    identity(targetId)
    signed(hitLocation)
    const context = host.initializeContext(sourceId, targetId)
    if (!context || typeof context !== 'object' || isProxy(context)) fail('initialized native context required')
    const flags = descriptor(context, 'flags'),
      hit = descriptor(context, 'hitLocation')
    if (!flags || !hit || !hasOwn(flags, 'value') || !hasOwn(hit, 'value') || !flags.writable || !hit.writable)
      fail('native context requires writable DATA cells')
    const bits = word(flags.value)
    context.hitLocation = hitLocation
    context.flags = (bits | 0x50000) >>> 0
    signed(host.resolveContext(context))
  })
}

/**42A630: capture persistent frame hit-location before assertions. A valid
 * callback returns1 even when targetflags suppress release or3170 returns0. */
export function releaseOriginalAttackFromFrame(host: OriginalAttackReleaseHost): 0 | 1 {
  return host.guard(() => {
    const source = identity(host.sourceId()),
      target = identity(host.targetId()),
      hit = signed(host.frameHitLocation())
    if (source === null) assertion(host, 0x1db4, 'source')
    if (target === null) assertion(host, 0x1db5, 'target')
    if (hit === -1) assertion(host, 0x1db6, 'hitLocation')
    if (source === null || target === null || hit === -1) return 0
    if ((word(host.targetFlags(target)) & 3) === 0) releaseOriginalAttack(source, target, hit, host)
    return 1
  })
}
