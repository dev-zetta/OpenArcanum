// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  initializeOriginalActorGoalData,
  patchOriginalTurnGoalDirection,
  type OriginalInitializedActorGoalData,
} from './OriginalActorGoalData'
import { readOriginalAttackGoalState, type OriginalAttackGoalState } from './OriginalAttackGoalRun'
import type { OriginalAnimationSavedCell, OriginalAnimationSchedulerView } from './OriginalAnimationScheduler'
import type { OriginalNotificationWrites } from './OriginalNotificationReferences'
/** Numeric continuation only. The actual World/Source generation supplies the
 * controlled PC, Reference allocation, current word and runtime pin on Load. */
export interface OriginalSourcePcTurnCheckpoint {
  readonly cell: OriginalAnimationSavedCell
  readonly state: OriginalAttackGoalState
  readonly initialData: OriginalInitializedActorGoalData
  readonly notifications: readonly OriginalNotificationWrites[]
}
function check(v: unknown, detail: string): asserts v {
  if (!v)
    throw Object.assign(Error('Source PC turn checkpoint: ' + detail), { code: 'INVALID_SOURCE_PC_TURN_CHECKPOINT' })
}
function integer(v: unknown, max = Number.MAX_SAFE_INTEGER): number {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max, 'bounded integer required')
  return v
}
function clone(v: unknown, budget = { nodes: 8192 }, depth = 0): any {
  check(--budget.nodes >= 0 && depth <= 20, 'bounded DATA required')
  if (v === null || typeof v === 'boolean') return v
  if (typeof v === 'number') {
    check(Number.isFinite(v), 'finite scalar required')
    return v
  }
  if (typeof v === 'string') {
    check(v.length <= 4096, 'bounded string required')
    return v
  }
  check(v && typeof v === 'object' && !types.isProxy(v), 'own DATA required')
  const array = Array.isArray(v),
    proto = Object.getPrototypeOf(v),
    keys = Reflect.ownKeys(v)
  check(array ? proto === Array.prototype : proto === Object.prototype || proto === null, 'ordinary DATA required')
  const out: any = array ? [] : Object.create(null)
  if (array) {
    const n = Object.getOwnPropertyDescriptor(v, 'length')!.value
    integer(n, 1024)
    check(
      keys.length === n + 1 && Array.from({ length: n }, (_, i) => Object.hasOwn(v, i)).every(Boolean),
      'dense ordinary array required',
    )
  }
  for (const key of keys) {
    if (array && key === 'length') continue
    check(typeof key === 'string' && key.length <= 128, 'bounded DATA key required')
    const d = Object.getOwnPropertyDescriptor(v, key)
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'enumerable own DATA required')
    Object.defineProperty(out, key, { value: clone(d.value, budget, depth + 1), enumerable: true })
  }
  return Object.freeze(out)
}
function fields(v: any, keys: readonly string[]): void {
  check(
    v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      Reflect.ownKeys(v).length === keys.length &&
      keys.every(k => Object.hasOwn(v, k)),
    'exact turn fields required',
  )
}
const equal = (a: unknown, b: unknown): boolean => {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const x = Object.keys(a),
    y = Object.keys(b)
  return x.length === y.length && x.every(k => Object.hasOwn(b, k) && equal((a as any)[k], (b as any)[k]))
}
export function readOriginalSourcePcTurns(input: unknown): readonly OriginalSourcePcTurnCheckpoint[] {
  const rows = clone(input)
  check(Array.isArray(rows) && rows.length <= 1, 'one controlled PC main turn required')
  return Object.freeze(
    rows.map(row => {
      fields(row, ['cell', 'state', 'initialData', 'notifications'])
      const c = row.cell,
        d = row.initialData
      fields(c, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
      integer(c.slot, 215)
      check(
        integer(c.generation) > 0 &&
          integer(c.allocationSerial) >= 0 &&
          c.lane === 'pc-turn' &&
          typeof c.subject === 'string' &&
          c.subject.length > 0,
        'actual numeric PC turn allocation required',
      )
      fields(d, ['nativeByteLength', 'goalType', 'self', 'knownWords'])
      fields(d.self, ['low', 'high'])
      integer(d.self.low, 0xffffffff)
      integer(d.self.high, 0xffffffff)
      check(d.self.low !== 0 || d.self.high !== 0, 'nonnull PC self required')
      const direction = integer(d.knownWords?.[30], 7),
        initialData = patchOriginalTurnGoalDirection(initializeOriginalActorGoalData(d.self, 53), direction)
      check(equal(d, initialData), 'canonical initialized goal53 DATA required')
      const state = readOriginalAttackGoalState(row.state)
      check(
        state.actorId === c.subject &&
          state.active &&
          state.process === null &&
          state.frames.length === 1 &&
          state.frames[0]!.goal === 53,
        'complete-event active turn required',
      )
      const frame = state.frames[0]!
      check(frame.turnDirection === direction && equal(frame.self, d.self), 'PC turn request direction/self differs')
      for (const h of [frame.target, frame.block, frame.scratch, frame.parent])
        check(!h || (h.low === 0 && h.high === 0), 'PC turn has no foreign operands')
      check(Array.isArray(row.notifications) && row.notifications.length === 5, 'five captured notifications required')
      for (let i = 0; i < 5; i++) {
        const n = row.notifications[i]
        fields(n, ['currentHandle', 'knownBytes'])
        fields(n.currentHandle, ['low', 'high'])
        check(
          n.currentHandle.low === d.knownWords[2 + i * 2] && n.currentHandle.high === d.knownWords[3 + i * 2],
          'notification handle differs',
        )
        for (const k of Object.keys(n.knownBytes)) {
          check(/^(0|[1-9][0-9]?)$/.test(k) && Number(k) < 36, 'notification byte offset required')
          integer(n.knownBytes[k], 255)
        }
      }
      return Object.freeze({ cell: c, state, initialData, notifications: row.notifications })
    }),
  )
}
export function assertOriginalSourcePcTurnsScheduler(
  rows: readonly OriginalSourcePcTurnCheckpoint[],
  scheduler: OriginalAnimationSchedulerView,
  playerId: string,
  withCombatIdle = false,
  withDeath = false,
): void {
  const cells = scheduler.cells.filter(
    c =>
      c.subject === playerId &&
      c.lane !== 'spell' &&
      (!withCombatIdle || c.lane !== 'fidget') &&
      (!withDeath || c.lane !== 'death'),
  )
  check(cells.length === rows.length, 'PC turn payload/common roster differs')
  for (const row of rows) {
    check(
      row.cell.subject === playerId && cells.some(c => equal(c, row.cell)),
      'PC turn has no matching actual common allocation',
    )
    const events = [...scheduler.main, ...scheduler.pending].filter(
      e =>
        e.slot === row.cell.slot &&
        e.generation === row.cell.generation &&
        e.allocationSerial === row.cell.allocationSerial,
    )
    check(
      events.length === 1 && events[0]!.dueNative === row.state.dueNative,
      'PC turn must retain its exact due event',
    )
    check(
      scheduler.physicalScratch[row.cell.slot]?.frameIntervalMs === row.state.frameIntervalMs,
      'PC turn physical timing differs',
    )
  }
}
