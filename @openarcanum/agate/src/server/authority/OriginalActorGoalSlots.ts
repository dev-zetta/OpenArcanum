// SPDX-License-Identifier: GPL-3.0-or-later
/** Numeric native slot queries/control only. These DTOs and answers grant no
 * Source actor, physical allocation, private Core key, Motion or cleanup role.
 * A genuine owner must authenticate its actual candidate registry at EVERY
 * port, join physical slot/generation/subject/key and execute real callbacks. */
export interface OriginalActorGoalHandle {
  readonly low: number
  readonly high: number
}
export interface OriginalActorGoalSlot {
  readonly slot: number
  /** Native slot+0. Eligibility tests only !=-1; actual key/lease review is
   * separate. Do not mislabel native weak checks as modern generation proof. */
  readonly idSlot: number
  readonly flags: number
  readonly goalDepth: number
  readonly actor: OriginalActorGoalHandle
  readonly rootGoal: number
  readonly currentGoal: number
}
export interface OriginalActorGoalHeader {
  readonly goal: number
  readonly priority: number
  readonly header8: number
  /** EXACT three header+14 DWORDs, -1 terminates this one query's list. No
   * recursive/transitive compatibility, and no search of later actor slots. */
  readonly aliases: readonly [number, number, number]
}
export interface OriginalActorGoalInterruptDecision {
  readonly nativeReturn: 0 | 1
  readonly action:
    | 'refuse-inactive'
    | 'keep-header8'
    | 'refuse-priority'
    | 'mark-current'
    | 'cancel-and-cleanup'
    | 'cancel-without-cleanup'
  readonly flags: number
}
export interface OriginalActorGoalInterruptHost {
  /** Only reached for original forced0. Nonzero network flags need packet ownership. */
  legacyNetworkFlags?(): number
  guard<T>(body: () => T): T
  /** Read the actual LIVE candidate again after each interruption, including
   * its staged flags/removals. An earlier frozen actor list is not this port. */
  slots(): readonly OriginalActorGoalSlot[]
  /** The view is not a capability. Rejoin actual private key/generation and
   * same-draft payload before using4E2C0's decision and typed cleanup adapter.
   * Native false keeps earlier successful interruptions staged. */
  interrupt(slot: OriginalActorGoalSlot, priority: number): number
}
export interface OriginalActorGoalCancellationHost {
  guard<T>(body: () => T): T
  /** Actual4A7FB0 DWORD. Any nonzero value bypasses the entire scan. */
  cancellationMode(): number
  /** Fresh candidate registry after each forced abort, not an initial list. */
  slots(): readonly OriginalActorGoalSlot[]
  /** Genuine44E160 AnimID resolution and cleanup belong to the slot owner. */
  abort(slot: OriginalActorGoalSlot): number
}
const freeze = Object.freeze
function fail(detail: string): never {
  throw new Error('Original actor goal slots: ' + detail)
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
function integer(v: unknown, low: number, high: number): number {
  check(typeof v === 'number' && Number.isInteger(v) && v >= low && v <= high, 'bounded integer required')
  return v
}
const signed = (v: unknown) => integer(v, -0x80000000, 0x7fffffff),
  dword = (v: unknown) => integer(v, 0, 0xffffffff),
  goal = (v: unknown) => integer(v, -1, 0x56)
function sync<T>(v: T): T {
  if (
    v &&
    (typeof v === 'object' || typeof v === 'function') &&
    typeof Reflect.get(v as object, 'then') === 'function'
  ) {
    void Promise.resolve(v).catch(() => {})
    fail('ports must finish synchronously')
  }
  return v
}
function handle(v: OriginalActorGoalHandle): OriginalActorGoalHandle {
  check(v && typeof v === 'object', 'numeric actor handle required')
  return freeze({ low: dword(v.low), high: dword(v.high) })
}
function same(a: OriginalActorGoalHandle, b: OriginalActorGoalHandle): boolean {
  return a.low === b.low && a.high === b.high
}
function slots(input: readonly OriginalActorGoalSlot[]): readonly OriginalActorGoalSlot[] {
  check(Array.isArray(input) && input.length <= 216, 'physical slot array maximum216 required')
  const seen = new Set<number>(),
    out: OriginalActorGoalSlot[] = []
  for (let i = 0; i < input.length; i++) {
    check(Object.hasOwn(input, i), 'dense slot array required')
    const row = input[i]
    check(row && typeof row === 'object', 'slot DTO required')
    const slot = integer(row.slot, 0, 215)
    check(!seen.has(slot), 'duplicate physical slot')
    seen.add(slot)
    out.push(
      freeze({
        slot,
        idSlot: signed(row.idSlot),
        flags: dword(row.flags),
        goalDepth: integer(row.goalDepth, -1, 7),
        actor: handle(row.actor),
        rootGoal: goal(row.rootGoal),
        currentGoal: goal(row.currentGoal),
      }),
    )
  }
  return freeze(out)
}
function headers(input: readonly OriginalActorGoalHeader[]): ReadonlyMap<number, OriginalActorGoalHeader> {
  check(Array.isArray(input) && input.length <= 87, 'bounded goal header table required')
  const out = new Map<number, OriginalActorGoalHeader>()
  for (let i = 0; i < input.length; i++) {
    check(Object.hasOwn(input, i), 'dense header array required')
    const row = input[i]
    check(row && typeof row === 'object', 'goal header DTO required')
    const id = integer(row.goal, 0, 0x56)
    check(!out.has(id), 'duplicate goal header')
    check(
      Array.isArray(row.aliases) && row.aliases.length === 3 && [0, 1, 2].every(n => Object.hasOwn(row.aliases, n)),
      'three native alias DWORDs required',
    )
    out.set(
      id,
      freeze({
        goal: id,
        priority: signed(row.priority),
        header8: signed(row.header8),
        aliases: freeze(row.aliases.map(goal)) as unknown as readonly [number, number, number],
      }),
    )
  }
  return out
}
function eligible(row: OriginalActorGoalSlot, actor: OriginalActorGoalHandle): boolean {
  return (
    (row.flags & 1) !== 0 && (row.flags & 2) === 0 && row.goalDepth >= 0 && row.idSlot !== -1 && same(row.actor, actor)
  )
}
function next(
  rows: readonly OriginalActorGoalSlot[],
  actor: OriginalActorGoalHandle,
  after: number,
): OriginalActorGoalSlot | null {
  let result: OriginalActorGoalSlot | null = null
  for (const row of rows)
    if (row.slot > after && eligible(row, actor) && (!result || row.slot < result.slot)) result = row
  return result
}
/** Exact44D2F0/44D340 eligibility and ascending physical index. No array-order,
 * allocation serial or event order is substituted for native slot order. */
export function findOriginalActorGoalSlot(
  input: readonly OriginalActorGoalSlot[],
  actor: OriginalActorGoalHandle,
  after = -1,
): OriginalActorGoalSlot | null {
  return next(slots(input), handle(actor), integer(after, -1, 215))
}
/**44E160 differs from priority interruption: no header or priority gate,
 * flags8002 rather than2, and current-slot cleanup is deferred. Numeric DTOs
 * do not replace the owner's actual AnimID/key/generation resolution. */
export function decideOriginalActorGoalAbort(
  input: OriginalActorGoalSlot,
  executingSlot: number,
): OriginalActorGoalInterruptDecision {
  const row = slots([input])[0]!,
    current = integer(executingSlot, -1, 215)
  return freeze(
    (row.flags & 1) === 0
      ? { nativeReturn: 0, action: 'refuse-inactive', flags: row.flags }
      : {
          nativeReturn: 1,
          action: row.slot === current ? 'mark-current' : 'cancel-and-cleanup',
          flags: (row.flags | 0x8002) >>> 0,
        },
  )
}
/**423FF0: bypass under4A7FB0; otherwise scan ascending physical actor slots
 * through44D2F0/340 and force-abort each through44E160. A native false stops
 * immediately without undoing earlier callbacks. The real draft owns rollback.
 * Do not restart at a lower slot newly allocated by a cleanup callback. */
export function cancelOriginalActorGoalSlots(
  actor: OriginalActorGoalHandle,
  host: OriginalActorGoalCancellationHost,
): 0 | 1 {
  let open = true,
    called = false,
    answer: 0 | 1 | undefined
  try {
    const result = sync(
      host.guard(() => {
        check(open && !called, 'cancellation guard expired or replayed')
        called = true
        if (dword(sync(host.cancellationMode())) !== 0) return (answer = 1)
        const who = handle(actor)
        let row = findOriginalActorGoalSlot(sync(host.slots()), who),
          prior = -1
        for (let count = 0; row; count++) {
          check(count < 216, 'physical cancellation scan did not advance')
          if (row.slot === prior) return (answer = 0)
          if (signed(sync(host.abort(row))) === 0) return (answer = 0)
          prior = row.slot
          row = findOriginalActorGoalSlot(sync(host.slots()), who, prior)
        }
        return (answer = 1)
      }),
    )
    check(called && answer !== undefined && result === answer, 'actual synchronous cancellation guard required')
    return answer
  } finally {
    open = false
  }
}
/**44E830 uses ONLY the first eligible actor slot, even when a later slot has
 * a compatible root. Header aliases belong to the requested type only. */
export function findOriginalActorCompatibleGoal(
  input: readonly OriginalActorGoalSlot[],
  actor: OriginalActorGoalHandle,
  query: number,
  metadata: readonly OriginalActorGoalHeader[],
): OriginalActorGoalSlot | null {
  const who = handle(actor)
  if (who.low === 0 && who.high === 0) return null
  const id = goal(query)
  if (id === -1) return null
  const first = next(slots(input), who, -1)
  if (!first) return null
  const header = headers(metadata).get(id)
  check(header, 'requested native goal header unavailable')
  if (first.rootGoal === id) return first
  for (const alias of header.aliases) {
    if (alias === -1) break
    if (first.rootGoal === alias) return first
  }
  return null
}
/**423300 scans all eligible actor slots and examines each ROOT header+8. It
 * differs from44E830's first-only compatibility and4E2C0's TOP-frame header. */
export function findOriginalActorHeader8ZeroGoal(
  input: readonly OriginalActorGoalSlot[],
  actor: OriginalActorGoalHandle,
  metadata: readonly OriginalActorGoalHeader[],
): OriginalActorGoalSlot | null {
  const rows = slots(input),
    who = handle(actor),
    table = headers(metadata)
  let prior = -1
  for (;;) {
    const row = next(rows, who, prior)
    if (!row) return null
    const header = table.get(row.rootGoal)
    check(header, 'root native goal header unavailable')
    if (header.header8 === 0) return row
    prior = row.slot
  }
}
/** Native233D0 returns the FIRST eligible physical slot's ROOT priority whose
 * header+8 is zero, or0. It does not compute a maximum, inspect the TOP frame,
 * follow aliases or grant ownership from these numeric DTOs. */
export function readOriginalActorGoalPriority(
  input: readonly OriginalActorGoalSlot[],
  actor: OriginalActorGoalHandle,
  metadata: readonly OriginalActorGoalHeader[],
): number {
  const rows = slots(input),
    who = handle(actor),
    table = headers(metadata)
  let prior = -1
  for (;;) {
    const row = next(rows, who, prior)
    if (!row) return 0
    const header = table.get(row.rootGoal)
    check(header, 'root native goal header unavailable')
    if (header.header8 === 0) return header.priority
    prior = row.slot
  }
}
/** Exact ordinary4E2C0 priority decision AFTER genuine AnimID/key validation.
 * Header8!=0 succeeds without flags/cleanup below6; priority2/3 permit equality,
 * other priorities require strictly greater. rawCleanupMode bypasses header
 * policy AND skips reverse cleanup while retaining cancellation/free. Current
 * means the real executing physical slot, not any owned slot. */
export function decideOriginalActorGoalInterrupt(
  input: OriginalActorGoalSlot,
  requested: number,
  rawCleanupMode: number,
  executingSlot: number,
  metadata: readonly OriginalActorGoalHeader[],
): OriginalActorGoalInterruptDecision {
  const row = slots([input])[0]!,
    priority = integer(requested, 0, 6),
    mode = signed(rawCleanupMode),
    current = integer(executingSlot, -1, 215),
    result = (nativeReturn: 0 | 1, action: OriginalActorGoalInterruptDecision['action'], flags = row.flags) =>
      freeze({ nativeReturn, action, flags })
  if ((row.flags & 1) === 0) return result(0, 'refuse-inactive')
  if (mode === 0 && row.goalDepth !== -1) {
    const header = headers(metadata).get(row.currentGoal)
    check(header, 'current native goal header unavailable')
    if (priority < 6) {
      if (header.header8 !== 0) return result(1, 'keep-header8')
      if (header.priority === 5) return result(0, 'refuse-priority')
    }
    if (header.priority === 3) {
      if (priority < 3) return result(0, 'refuse-priority')
    } else if (header.priority === 2) {
      if (priority < 2) return result(0, 'refuse-priority')
    } else if (priority <= header.priority) return result(0, 'refuse-priority')
  }
  return result(
    1,
    row.slot === current ? 'mark-current' : mode === 0 ? 'cancel-and-cleanup' : 'cancel-without-cleanup',
    (row.flags | 2) >>> 0,
  )
}
/** Native424070: forced1 bypasses the network branch; forced0 requires a
 * verified offline host. Secondary!=0 forces
 * effective priority0. Read LIVE slots after every actual4E2C0 callback; stop
 * first refusal, retaining earlier staged changes, and never restart at lower
 * slots allocated by callbacks. The surrounding genuine transaction owns undo. */
export function interruptOriginalActorGoalSlots(
  actor: OriginalActorGoalHandle,
  requested: number,
  secondary: number,
  forced: 0 | 1,
  host: OriginalActorGoalInterruptHost,
): 0 | 1 {
  return sync(
    host.guard(() => {
      const who = handle(actor),
        priority = integer(requested, 0, 6)
      signed(secondary)
      check(forced === 0 || forced === 1, 'original forced0/1 required')
      if (forced === 0) {
        check(
          typeof host.legacyNetworkFlags === 'function' && dword(sync(host.legacyNetworkFlags())) === 0,
          'forced0 requires actual offline policy; network packet owner unavailable',
        )
      }
      const effective = secondary !== 0 ? 0 : priority
      let row = findOriginalActorGoalSlot(sync(host.slots()), who),
        prior = -1
      for (let count = 0; row; count++) {
        check(count < 216, 'physical actor scan did not advance')
        if (row.slot === prior) return 0
        if (signed(sync(host.interrupt(row, effective))) === 0) return 0
        prior = row.slot
        row = findOriginalActorGoalSlot(sync(host.slots()), who, prior)
      }
      return 1
    }),
  )
}
/**44E4D0. Match the requested ROOT or CURRENT goal, never compatibility
 * aliases or an intermediate frame. -1 replacement requests priority6;
 * otherwise use its real header, with header8 forcing priority0. */
export function interruptOriginalActorGoalsOfType(
  actor: OriginalActorGoalHandle,
  type: number,
  replacement: number,
  metadata: readonly OriginalActorGoalHeader[],
  host: OriginalActorGoalInterruptHost,
): 0 | 1 {
  return sync(
    host.guard(() => {
      const who = handle(actor),
        wanted = goal(type),
        nextType = goal(replacement)
      let priority = 6
      if (nextType !== -1) {
        const header = headers(metadata).get(nextType)
        check(header, 'replacement native goal header unavailable')
        priority = integer(header.priority, 0, 6)
        if (header.header8 !== 0) priority = 0
      }
      let row = findOriginalActorGoalSlot(sync(host.slots()), who),
        prior = -1
      for (let count = 0; row; count++) {
        check(count < 216, 'physical actor scan did not advance')
        if (row.slot === prior) return 0
        if (
          (row.rootGoal === wanted || row.currentGoal === wanted) &&
          signed(sync(host.interrupt(row, priority))) === 0
        )
          return 0
        prior = row.slot
        row = findOriginalActorGoalSlot(sync(host.slots()), who, prior)
      }
      return 1
    }),
  )
}
