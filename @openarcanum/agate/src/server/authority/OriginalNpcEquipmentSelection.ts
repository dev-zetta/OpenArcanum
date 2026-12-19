// SPDX-License-Identifier: GPL-3.0-or-later
/** Numeric 4654F0/465170 control only. A port result grants no Source actor,
 * inventory, equipment slot, ART, ScriptDraft or allocation authority. Actual
 * owners must freshly authenticate every read/write and roll back the entire
 * synchronous guard on failure, including an asynchronous port refusal. */
export interface NativeEquipmentHandle {
  readonly low: number
  readonly high: number
}
export interface NativeEquipmentSigned64 {
  readonly low: number
  readonly high: number
}
export type NativeEquipmentSlot = 1000 | 1001 | 1002 | 1003 | 1004 | 1005 | 1006 | 1007 | 1008
export interface OriginalNpcEquipmentSelectionHost {
  guard<T>(body: () => T): T
  inventoryCount(actor: NativeEquipmentHandle): number
  currentSlot(actor: NativeEquipmentHandle, slot: NativeEquipmentSlot): NativeEquipmentHandle | null
  /** Native464D20: zero accepts; any other signed result rejects. */
  eligible(item: NativeEquipmentHandle, slot: NativeEquipmentSlot, actor: NativeEquipmentHandle): number
  /** Normal return values are ignored natively. Async work is unsupported. */
  unequip(actor: NativeEquipmentHandle, slot: NativeEquipmentSlot): unknown
  inventoryItem(actor: NativeEquipmentHandle, index: number): NativeEquipmentHandle
  inventoryLocation(item: NativeEquipmentHandle): number
  nonweaponScore(item: NativeEquipmentHandle): number
  weaponGateKind(item: NativeEquipmentHandle): number
  actorGateValue(actor: NativeEquipmentHandle, kind: number): number
  weaponGateMinimum(item: NativeEquipmentHandle): number
  weaponCategory(item: NativeEquipmentHandle): number
  damageRange(
    item: NativeEquipmentHandle,
    actor: NativeEquipmentHandle,
    channel: 0 | 1 | 2 | 3 | 4,
    category: number,
    zero: 0,
  ): Readonly<{ first: number; second: number }>
  basicSkillAvailable(actor: NativeEquipmentHandle, category: number): number
  basicMultiplier(actor: NativeEquipmentHandle, category: number, target: NativeEquipmentHandle | null): number
  technicalSkillAvailable(actor: NativeEquipmentHandle, categoryMinus12: number): number
  technicalMultiplier(
    actor: NativeEquipmentHandle,
    categoryMinus12: number,
    target: NativeEquipmentHandle | null,
  ): number
  targetDistance(actor: NativeEquipmentHandle, target: NativeEquipmentHandle): NativeEquipmentSigned64
  weaponRange(item: NativeEquipmentHandle, actor: NativeEquipmentHandle): number
  equip(item: NativeEquipmentHandle, slot: NativeEquipmentSlot): unknown
}
const freeze = Object.freeze,
  integer = Number.isInteger,
  imul = Math.imul,
  trunc = Math.trunc
const minimum = -0x80000000
function fail(detail: string): never {
  throw new Error('Original NPC equipment selection: ' + detail)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function bounded(value: unknown, low: number, high: number): number {
  check(typeof value === 'number' && integer(value) && value >= low && value <= high, 'bounded integer required')
  return value
}
const signed = (value: unknown) => bounded(value, minimum, 0x7fffffff),
  dword = (value: unknown) => bounded(value, 0, 0xffffffff)
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value as object, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('ports must finish synchronously')
  }
  return value
}
function handle(value: NativeEquipmentHandle): NativeEquipmentHandle {
  check(value && typeof value === 'object', 'numeric nonzero handle required')
  const result = freeze({ low: dword(value.low), high: dword(value.high) })
  check(result.low !== 0 || result.high !== 0, 'numeric nonzero handle required')
  return result
}
function nullable(value: NativeEquipmentHandle | null): NativeEquipmentHandle | null {
  if (value === null) return null
  check(value && typeof value === 'object', 'numeric handle or null required')
  const low = dword(value.low),
    high = dword(value.high)
  return low === 0 && high === 0 ? null : freeze({ low, high })
}
function greater(left: NativeEquipmentHandle, right: NativeEquipmentHandle | null): boolean {
  if (!right) return (left.high | 0) > 0 || (left.high === 0 && left.low > 0)
  return (left.high | 0) > (right.high | 0) || (left.high === right.high && left.low > right.low)
}
function rangeReaches(range: number, distance: NativeEquipmentSigned64): boolean {
  const high = range < 0 ? -1 : 0,
    other = distance.high | 0
  return high > other || (high === other && range >>> 0 >= distance.low)
}
function guarded(host: OriginalNpcEquipmentSelectionHost, body: () => void): void {
  check(host && typeof host.guard === 'function', 'synchronous rollback guard required')
  let accepting = true,
    calls = 0,
    completed = false
  try {
    sync(
      host.guard(() => {
        check(accepting && calls++ === 0, 'guard must invoke its body exactly once synchronously')
        body()
        completed = true
      }),
    )
    check(completed && calls === 1, 'guard must invoke its body exactly once synchronously')
  } finally {
    accepting = false
  }
}
/** One actual native function invocation. Count is read once before current
 * slot/unequip, while each reached index is freshly read from the live list.
 * Inventory count above1024 is explicitly outside this bounded numeric port. */
function select(
  host: OriginalNpcEquipmentSelectionHost,
  actor: NativeEquipmentHandle,
  slot: NativeEquipmentSlot,
  target: NativeEquipmentHandle | null,
): void {
  const count = bounded(sync(host.inventoryCount(actor)), minimum, 1024)
  let best = nullable(sync(host.currentSlot(actor, slot))),
    bestScore = minimum
  if (best) {
    if (signed(sync(host.eligible(best, slot, actor))) !== 0) {
      sync(host.unequip(actor, slot))
      best = null
    } else if (slot !== 1004) bestScore = signed(sync(host.nonweaponScore(best)))
    else best = null
  }
  let ranged: NativeEquipmentHandle | null = null,
    rangedScore = minimum,
    distance: NativeEquipmentSigned64 | null = null
  if (target) {
    const value = sync(host.targetDistance(actor, target))
    check(value && typeof value === 'object', 'signed64 distance required')
    distance = freeze({ low: dword(value.low), high: dword(value.high) })
  }
  for (let index = 0; index < count; index++) {
    const item = handle(sync(host.inventoryItem(actor, index)))
    if (signed(sync(host.eligible(item, slot, actor))) !== 0) continue
    if (slot !== 1004) {
      if (signed(sync(host.inventoryLocation(item))) >= 1000 && signed(sync(host.inventoryLocation(item))) <= 1008)
        continue
      const score = signed(sync(host.nonweaponScore(item)))
      if (score > bestScore) {
        bestScore = score
        best = item
      }
      continue
    }
    const kind = signed(sync(host.weaponGateKind(item)))
    if (kind !== 10000) {
      const actual = signed(sync(host.actorGateValue(actor, kind))),
        required = signed(sync(host.weaponGateMinimum(item)))
      if (actual < required) continue
    }
    const category = signed(sync(host.weaponCategory(item)))
    let sum = 0
    for (let channel = 0; channel < 5; channel++) {
      const pair = sync(host.damageRange(item, actor, channel as 0 | 1 | 2 | 3 | 4, category, 0))
      check(pair && typeof pair === 'object', 'damage pair required')
      const first = signed(pair.first),
        second = signed(pair.second)
      sum = (sum + trunc(((first + second) | 0) / 2)) | 0
    }
    let multiplier: number
    if (category < 12) {
      multiplier =
        category !== 2 && signed(sync(host.basicSkillAvailable(actor, category))) === 0
          ? -1
          : signed(sync(host.basicMultiplier(actor, category, target)))
    } else {
      const technical = category - 12
      multiplier =
        signed(sync(host.technicalSkillAvailable(actor, technical))) === 0
          ? -1
          : signed(sync(host.technicalMultiplier(actor, technical, target)))
    }
    if (multiplier === 0) multiplier = -1
    const score = trunc(imul(multiplier, sum) / 100)
    if (bestScore === minimum || score > bestScore || (score === bestScore && greater(item, best))) {
      bestScore = score
      best = item
    }
    if (
      target &&
      (rangedScore === minimum || score > rangedScore || (score === rangedScore && greater(item, ranged)))
    ) {
      const range = signed(sync(host.weaponRange(item, actor)))
      if (rangeReaches(range, distance!)) {
        rangedScore = score
        ranged = item
      }
    }
  }
  if (ranged) best = ranged
  if (best) sync(host.equip(best, slot))
  else if (slot === 1004) sync(host.unequip(actor, 1004))
}
/** Exact465170 selection. Equal nonweapon scores preserve current/earlier;
 * weapon ties compare signed high DWORD then unsigned low DWORD. */
export function selectOriginalNpcEquipmentSlot(
  host: OriginalNpcEquipmentSelectionHost,
  actor: NativeEquipmentHandle,
  slot: NativeEquipmentSlot,
  target: NativeEquipmentHandle | null,
): void {
  guarded(host, () => select(host, handle(actor), bounded(slot, 1000, 1008) as NativeEquipmentSlot, nullable(target)))
}
/**4654F0 forwards the SAME explicit target to all nine ascending slot calls.
 * Each call sees effects of prior real equips/removals inside one guard. */
export function maintainOriginalNpcEquipment(
  host: OriginalNpcEquipmentSelectionHost,
  actor: NativeEquipmentHandle,
  target: NativeEquipmentHandle | null,
): void {
  guarded(host, () => {
    const who = handle(actor),
      to = nullable(target)
    for (let slot = 1000; slot <= 1008; slot++) select(host, who, slot as NativeEquipmentSlot, to)
  })
}
