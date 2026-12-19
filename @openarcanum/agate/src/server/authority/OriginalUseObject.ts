// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalAttackGoalFrame, OriginalAttackHandle } from './OriginalAttackGoalRun'

/**54ED30's admitted offline, noncombat Portal interaction marks4000 after
 *44D520/436ED0 or supplies it to44D540. This is numeric constructor policy,
 * not local-PC selection, keyboard state, Source admission or a slot writer. */
export function originalInteractivePortalTaskFlags(flags: number): number {
  if (typeof flags !== 'number' || !Number.isInteger(flags) || flags < 0 || flags > 0xffffffff)
    throw Object.assign(new Error('Original Portal interaction: native slot DWORD required'), {
      code: 'UNSUPPORTED_ORIGINAL_USE_OBJECT',
    })
  return (flags | 0x4000) >>> 0
}

/**428930 and42BE50 numeric operands. These helpers grant no Source access,
 * Reference lease, selected-event permission or scheduler allocation. */
export interface OriginalUseRangeHost {
  guard<T>(body: () => T): T
  source(): OriginalAttackHandle
  target(): OriginalAttackHandle
  objectType(target: OriginalAttackHandle): number
  assertionFailed(line: 0x1890 | 0x1891, expression: string): void
}
export function setOriginalUseObjectRange(frame: OriginalAttackGoalFrame, host: OriginalUseRangeHost): 0 | 1 {
  return host.guard(() => {
    const source = host.source(),
      target = host.target(),
      sourceNull = source.low === 0 && source.high === 0,
      targetNull = target.low === 0 && target.high === 0
    if (sourceNull) host.assertionFailed(0x1890, 'sourceObj != OBJ_HANDLE_NULL')
    if (targetNull) host.assertionFailed(0x1891, 'targetObj != OBJ_HANDLE_NULL')
    if (sourceNull || targetNull) return 0
    const type = host.objectType(target)
    frame.rangeData = type === 2 || type === 15 || type === 16 ? 1 : 2
    return 1
  })
}
/**42BE50 copies selector1 to native frame+20/+24. No other operand changes. */
export function copyOriginalUseObjectTarget(frame: OriginalAttackGoalFrame, target: OriginalAttackHandle): 1 {
  frame.block = Object.freeze({ low: target.low, high: target.high })
  return 1
}
