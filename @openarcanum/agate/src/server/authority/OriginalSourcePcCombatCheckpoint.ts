// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { initializeOriginalActorGoalData, type OriginalInitializedActorGoalData } from './OriginalActorGoalData'
import { readOriginalFidgetGoalState, type OriginalFidgetGoalState } from './OriginalFidgetGoalRun'
import type { OriginalAnimationSavedCell, OriginalAnimationSchedulerView } from './OriginalAnimationScheduler'
import type { OriginalNotificationWrites } from './OriginalNotificationReferences'
import type { OriginalPcDeathCheckpoint } from './OriginalPcDeathCheckpoint'

export interface OriginalSourcePcStationaryAid {
  readonly word: number
  readonly revision: number
  readonly fidget: OriginalAnimationSavedCell | null
}
export interface OriginalSourcePcFidgetCheckpoint {
  readonly cell: OriginalAnimationSavedCell
  readonly state: OriginalFidgetGoalState
  readonly initialData: OriginalInitializedActorGoalData
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly initialDueNative: number
}
/** Saved numeric state only. Source generation and actual allocation owners
 * rebuild the PC, common cell key, current-word provenance and runtime pins. */
export interface OriginalSourcePcCombatCheckpoint {
  readonly version: 2
  readonly flags: number
  readonly itemTriggerSource: Readonly<{ low: number; high: number }>
  readonly aid: OriginalSourcePcStationaryAid
  readonly fidgets: readonly OriginalSourcePcFidgetCheckpoint[]
}
function check(v: unknown, detail: string): asserts v {
  if (!v)
    throw Object.assign(Error('Source PC combat checkpoint: ' + detail), {
      code: 'INVALID_SOURCE_PC_COMBAT_CHECKPOINT',
    })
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
    'exact fields required',
  )
}
function equal(a: any, b: any): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && equal(a[k], b[k]))
}
function cell(c: any): void {
  fields(c, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
  integer(c.slot, 215)
  check(
    integer(c.generation) > 0 &&
      integer(c.allocationSerial) >= 0 &&
      c.lane === 'fidget' &&
      typeof c.subject === 'string' &&
      c.subject.length > 0,
    'actual numeric PC fidget allocation required',
  )
}
export function readOriginalSourcePcCombatCheckpoint(
  input: unknown,
  death?: OriginalPcDeathCheckpoint,
): OriginalSourcePcCombatCheckpoint {
  const s = clone(input)
  fields(s, ['version', 'flags', 'itemTriggerSource', 'aid', 'fidgets'])
  check(s.version === 2 && (s.flags === 0 || s.flags === 0x40000), 'standalone PC stance flags required')
  fields(s.itemTriggerSource, ['low', 'high'])
  integer(s.itemTriggerSource.low, 0xffffffff)
  integer(s.itemTriggerSource.high, 0xffffffff)
  fields(s.aid, ['word', 'revision', 'fidget'])
  const word = integer(s.aid.word, 0xffffffff)
  integer(s.aid.revision)
  check(Array.isArray(s.fidgets) && s.fidgets.length <= 1, 'one controlled PC idle required')
  check((word & 1) === ((s.flags >>> 18) & 1), 'PC word/stance differs')
  if (death) {
    check(
      word === death.currentAid &&
        s.aid.revision === death.aidRevision &&
        s.aid.fidget === null &&
        s.fidgets.length === 0,
      'dead PC word must match its defining death image',
    )
    return s as OriginalSourcePcCombatCheckpoint
  }
  check((word & ~0x7f801) >>> 0 === 0x28000000, 'standing PC word differs')
  if (s.aid.fidget !== null) {
    cell(s.aid.fidget)
    check(s.flags === 0x40000, 'PC fidget word requires combat stance')
  }
  check(((word >>> 14) & 31) === 0 || s.aid.fidget !== null, 'PC frame requires its idle word provenance')
  for (const f of s.fidgets) {
    fields(f, ['cell', 'state', 'initialData', 'notifications', 'initialDueNative'])
    cell(f.cell)
    integer(f.initialDueNative)
    const d = f.initialData
    fields(d, ['nativeByteLength', 'goalType', 'self', 'knownWords'])
    fields(d.self, ['low', 'high'])
    integer(d.self.low, 0xffffffff)
    integer(d.self.high, 0xffffffff)
    check(d.self.low !== 0 || d.self.high !== 0, 'nonnull PC self required')
    check(equal(d, initializeOriginalActorGoalData(d.self, 2)), 'canonical initialized goal2 DATA required')
    fields(f.state, [
      'profile',
      'actorId',
      'data',
      'active',
      'flags',
      'currentState',
      'frameIntervalMs',
      'dueNative',
      'process',
    ])
    fields(f.state.data, ['nativeByteLength', 'goalType', 'self', 'knownWords'])
    fields(f.state.data.knownWords, Object.keys(d.knownWords))
    const state = readOriginalFidgetGoalState(f.state)
    check(
      state.actorId === f.cell.subject && state.active && state.process === null && equal(state.data.self, d.self),
      'complete-event active PC idle required',
    )
    check(state.dueNative >= f.initialDueNative, 'PC idle deadline predates its allocation')
    // The frame48 AID is mutable callback state; the remaining initialized
    // operands retain the actual PC and NULL reference slots.
    for (const key of Object.keys(d.knownWords))
      if (key !== '18')
        check(state.data.knownWords[Number(key)] === d.knownWords[key], 'PC idle initialized operand differs')
    check(Array.isArray(f.notifications) && f.notifications.length === 5, 'five captured notifications required')
    for (let i = 0; i < 5; i++) {
      const n = f.notifications[i]
      fields(n, ['currentHandle', 'knownBytes'])
      fields(n.currentHandle, ['low', 'high'])
      check(
        n.currentHandle.low === d.knownWords[2 + i * 2] && n.currentHandle.high === d.knownWords[3 + i * 2],
        'notification handle differs',
      )
      for (const key of Object.keys(n.knownBytes)) {
        check(/^(0|[1-9][0-9]?)$/.test(key) && Number(key) < 36, 'notification byte offset required')
        integer(n.knownBytes[key], 255)
      }
    }
    check(s.flags === 0x40000, 'PC idle requires combat stance')
    if (s.aid.fidget !== null) check(equal(s.aid.fidget, f.cell), 'PC idle provenance allocation differs')
  }
  check(s.aid.fidget === null || s.fidgets.length === 1, 'PC idle provenance lost its payload')
  return s as OriginalSourcePcCombatCheckpoint
}
export function assertOriginalSourcePcCombatScheduler(
  s: OriginalSourcePcCombatCheckpoint,
  v: OriginalAnimationSchedulerView,
  playerId: string,
): void {
  const cells = v.cells.filter(c => c.subject === playerId && c.lane === 'fidget')
  check(cells.length === s.fidgets.length, 'PC idle payload/common roster differs')
  for (const f of s.fidgets) {
    check(f.cell.subject === playerId && cells.some(c => equal(c, f.cell)), 'PC idle has no matching common allocation')
    const events = [...v.main, ...v.pending].filter(
      e =>
        e.slot === f.cell.slot && e.generation === f.cell.generation && e.allocationSerial === f.cell.allocationSerial,
    )
    check(events.length === 1 && events[0]!.dueNative === f.state.dueNative, 'PC idle must retain its exact due event')
    check(
      v.physicalScratch[f.cell.slot]?.frameIntervalMs === f.state.frameIntervalMs,
      'PC idle physical timing differs',
    )
  }
}

/**4CBD40 leaves the temporary source set when no worn items are notified.
 * Standalone player attacks may retain NULL or this world's actual PC handle;
 * parsing numeric data alone must never select another actor on restoration. */
export function assertOriginalSourcePcCombatTrigger(
  s: OriginalSourcePcCombatCheckpoint,
  player: Readonly<{ low: number; high: number }>,
): void {
  integer(player.low, 0xffffffff)
  integer(player.high, 0xffffffff)
  check(player.low !== 0 || player.high !== 0, 'nonnull actual PC trigger handle required')
  const t = s.itemTriggerSource
  check(
    (t.low === 0 && t.high === 0) || (t.low === player.low && t.high === player.high),
    'item-trigger source differs from actual PC Reference',
  )
}
