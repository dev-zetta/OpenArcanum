// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'

export const ORIGINAL_DAY_MILLISECONDS = 86400000
export interface OriginalDateTime {
  readonly days: number
  readonly milliseconds: number
}
export interface OriginalCalendarDescriptor {
  readonly format: 'openarcanum-original-calendar'
  readonly version: 1
  readonly profile: 'source-arcanum-calendar-v1'
  readonly sourceEntry: 'rules/gameinit.mes'
  readonly source: { readonly path: string; readonly sha256: string }
}
export interface OriginalCalendarReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
}
export interface OriginalCalendarContent {
  readonly identity: string
  readonly profile: 'source-arcanum-calendar-v1'
  readonly startYear: 1885
  readonly startHour: 15
  readonly origin: OriginalDateTime
  readonly source: OriginalCalendarDescriptor['source']
}
export interface OriginalCalendarSnapshot extends OriginalDateTime {
  readonly version: 1
  readonly contentIdentity: string
  /** Elapsed authoritative game time. It already includes the engine's time scale. */
  readonly clockGameMs: number
}
export interface PreparedOriginalCalendar extends PreparedScriptParticipant {
  readonly candidate: OriginalCalendarSnapshot
  preflightRollback(): void
  discard(): void
  publish(): void
}
const capturedContents = new WeakSet<OriginalCalendarContent>()
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 0xffffffff
const clock = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original calendar: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_CALENDAR' })
}
function check(condition: unknown, detail: string): asserts condition {
  if (!condition) invalid(detail)
}
function dateTime(value: unknown): asserts value is OriginalDateTime {
  check(
    exact(value, ['days', 'milliseconds']) && uint(value.days) && uint(value.milliseconds),
    'invalid native DateTime',
  )
}

/** Original0045A950: the native zero interval is represented by one millisecond.
 * This constructor does not normalize values larger than a day. */
export function originalDateTimeFromMilliseconds(milliseconds: number): OriginalDateTime {
  check(uint(milliseconds), 'invalid native milliseconds')
  return Object.freeze({ days: 0, milliseconds: milliseconds || 1 })
}
/** Original0045AA10 uses UINT32 addition and strictly greater-than a day.
 * Preserve the native exact-midnight representation and overflow in this pure
 * wire-arithmetic helper; the world service rejects overflowing clock advances. */
export function originalDateTimeAddMilliseconds(value: OriginalDateTime, milliseconds: number): OriginalDateTime {
  dateTime(value)
  check(uint(milliseconds), 'invalid native interval')
  const sum = (value.milliseconds + milliseconds) >>> 0
  return Object.freeze(
    sum > ORIGINAL_DAY_MILLISECONDS
      ? {
          days: (value.days + Math.floor(sum / ORIGINAL_DAY_MILLISECONDS)) >>> 0,
          milliseconds: sum % ORIGINAL_DAY_MILLISECONDS,
        }
      : { days: value.days, milliseconds: sum },
  )
}
/** Original0045AA50 adds the day words, then performs the same native millisecond
 * addition. No JavaScript Date, Gregorian calendar or host timezone is involved. */
export function originalDateTimeAdd(value: OriginalDateTime, other: OriginalDateTime): OriginalDateTime {
  dateTime(value)
  dateTime(other)
  return originalDateTimeAddMilliseconds(
    { days: (value.days + other.days) >>> 0, milliseconds: value.milliseconds },
    other.milliseconds,
  )
}
/** Original0045A870/0045AAA0. */
export function originalDateTimeHour(value: OriginalDateTime): number {
  dateTime(value)
  return Math.floor(value.milliseconds / 3600000) % 24
}
/** Original0045ACF0: day starts at06:00 and ends at18:00. The special06/21
 * NPC standpoint checks are separate from this general day/night predicate. */
export function originalDateTimeIsDay(value: OriginalDateTime): boolean {
  const hour = originalDateTimeHour(value)
  return hour >= 6 && hour < 18
}

function sourceRows(bytes: Uint8Array): ReadonlyMap<number, string> {
  const text = Buffer.from(bytes).toString('latin1'),
    tokens: string[] = []
  for (let at = 0; at < text.length; ) {
    if (/\s/.test(text[at]!)) {
      at++
      continue
    }
    if (text.slice(at, at + 2) === '//') {
      const end = text.indexOf('\n', at + 2)
      at = end < 0 ? text.length : end + 1
      continue
    }
    check(text[at] === '{', 'malformed GameInit MES')
    const end = text.indexOf('}', at + 1)
    check(end >= 0 && !text.slice(at + 1, end).includes('{'), 'malformed GameInit MES field')
    tokens.push(text.slice(at + 1, end))
    check(tokens.length <= 131072, 'oversized GameInit MES')
    at = end + 1
  }
  check(tokens.length % 2 === 0, 'unpaired GameInit MES field')
  const rows = new Map<number, string>()
  for (let at = 0; at < tokens.length; at += 2) {
    check(/^\s*\d+\s*$/.test(tokens[at]!), 'invalid GameInit row identity')
    const id = Number(tokens[at])
    check(Number.isSafeInteger(id) && id <= 0x7fffffff && !rows.has(id), 'duplicate/invalid GameInit row')
    rows.set(id, tokens[at + 1]!)
  }
  return rows
}
/** Original004B9C30 reads GameInit rows4/5; 0045AD10/0045AD20 bind year and
 * starting game/animation clocks. This explicit source profile accepts the
 * actual Arcanum module's1885/15, never the executable's pre-module10h default. */
export async function loadOriginalCalendar(
  value: unknown,
  reader: OriginalCalendarReader,
): Promise<OriginalCalendarContent | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, ['format', 'version', 'profile', 'sourceEntry', 'source']) &&
      value.format === 'openarcanum-original-calendar' &&
      value.version === 1 &&
      value.profile === 'source-arcanum-calendar-v1' &&
      value.sourceEntry === 'rules/gameinit.mes' &&
      exact(value.source, ['path', 'sha256']) &&
      safePath(value.source.path) &&
      typeof value.source.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.source.sha256),
    'invalid explicit source declaration',
  )
  const descriptor = structuredClone(value) as unknown as OriginalCalendarDescriptor,
    input = await reader.readBytes(descriptor.source.path)
  check(
    input instanceof Uint8Array && input.length > 0 && input.length <= 1024 * 1024,
    'missing/bounded GameInit source',
  )
  const bytes = Buffer.from(input)
  check(hash(bytes) === descriptor.source.sha256, 'changed GameInit source')
  const rows = sourceRows(bytes),
    year = rows.get(4),
    hour = rows.get(5)
  check(
    year !== undefined &&
      hour !== undefined &&
      /^\s*\d+\s*$/.test(year) &&
      /^\s*\d+\s*$/.test(hour) &&
      Number(year) === 1885 &&
      Number(hour) === 15,
    'unreviewed or missing source calendar origin',
  )
  const content: OriginalCalendarContent = Object.freeze({
    identity: hash(JSON.stringify([descriptor, hash(bytes)])),
    profile: descriptor.profile,
    startYear: 1885,
    startHour: 15,
    origin: originalDateTimeFromMilliseconds(15 * 3600000),
    source: Object.freeze({ ...descriptor.source }),
  })
  capturedContents.add(content)
  return content
}

/** One saved world calendar, advanced explicitly with the existing elapsed
 * ScriptEngine game clock. Reads are pure: pause, checkpoint and tick partition
 * cannot change calendar state by reading the hour. Exact native DateTime must
 * be saved because its midnight representation depends on tick boundaries. */
export default class OriginalCalendar {
  readonly #origin: OriginalDateTime
  private state: OriginalCalendarSnapshot
  private revision = 0
  private closed = false
  constructor(readonly content: OriginalCalendarContent) {
    check(capturedContents.has(content), 'unreviewed source content')
    this.#origin = content.origin
    this.state = Object.freeze({ version: 1, contentIdentity: content.identity, clockGameMs: 0, ...content.origin })
  }
  private alive(): void {
    check(!this.closed, 'disposed world')
  }
  snapshot(): OriginalCalendarSnapshot {
    this.alive()
    return Object.freeze({ ...this.state })
  }
  hour(): number {
    this.alive()
    return originalDateTimeHour({ days: this.state.days, milliseconds: this.state.milliseconds })
  }
  isDay(): boolean {
    this.alive()
    return originalDateTimeIsDay({ days: this.state.days, milliseconds: this.state.milliseconds })
  }
  /** Project the current script draft's clock without advancing live state.
   * Due handlers run before the authority commits the calendar tick. */
  dateTimeAt(clockGameMs: number): OriginalDateTime {
    const candidate = this.advanceCandidate(clockGameMs)
    return Object.freeze({ days: candidate.days, milliseconds: candidate.milliseconds })
  }
  /** Observe a saved timer's elapsed clock from the immutable module origin.
   * This canonical DateTime is for timestamp comparison, not a clock advance:
   * an old timer remains readable after ticks or restore. Exact midnight may
   * differ from the live tick partition, but native total seconds are equal. */
  dateTimeAtElapsed(clockGameMs: number): OriginalDateTime {
    this.alive()
    check(clock(clockGameMs), 'invalid elapsed game clock')
    const day = BigInt(ORIGINAL_DAY_MILLISECONDS)
    const total = BigInt(this.#origin.days) * day + BigInt(this.#origin.milliseconds) + BigInt(clockGameMs)
    const days = Number(total / day)
    check(uint(days), 'unreviewed overflowing elapsed day')
    return Object.freeze({ days, milliseconds: Number(total % day) })
  }
  prepareAdvance(clockGameMs: number): PreparedOriginalCalendar {
    return this.prepare(this.advanceCandidate(clockGameMs))
  }
  private advanceCandidate(clockGameMs: number): OriginalCalendarSnapshot {
    this.alive()
    check(clock(clockGameMs) && clockGameMs >= this.state.clockGameMs, 'elapsed game clock moved backwards')
    const elapsed = clockGameMs - this.state.clockGameMs,
      sum = this.state.milliseconds + elapsed
    // Modern fail-closed policy: the world service never loses elapsed time
    // through UINT32 overflow. Ordinary simulation advances are bounded2000ms.
    check(uint(elapsed) && sum <= 0xffffffff, 'unreviewed overflowing clock advance')
    const next = originalDateTimeAddMilliseconds(
      { days: this.state.days, milliseconds: this.state.milliseconds },
      elapsed,
    )
    check(next.days >= this.state.days, 'unreviewed overflowing day advance')
    return Object.freeze({ version: 1, contentIdentity: this.content.identity, clockGameMs, ...next })
  }
  validateCheckpoint(value: unknown, clockGameMs: number): OriginalCalendarSnapshot {
    this.alive()
    check(
      exact(value, ['version', 'contentIdentity', 'clockGameMs', 'days', 'milliseconds']) &&
        value.version === 1 &&
        value.contentIdentity === this.content.identity &&
        clock(clockGameMs) &&
        value.clockGameMs === clockGameMs &&
        uint(value.days) &&
        uint(value.milliseconds) &&
        value.milliseconds <= ORIGINAL_DAY_MILLISECONDS,
      'invalid checkpoint identity/clock/DateTime',
    )
    const expected =
      BigInt(this.content.origin.days) * BigInt(ORIGINAL_DAY_MILLISECONDS) +
      BigInt(this.content.origin.milliseconds) +
      BigInt(clockGameMs)
    const actual = BigInt(value.days) * BigInt(ORIGINAL_DAY_MILLISECONDS) + BigInt(value.milliseconds)
    check(actual === expected, 'checkpoint calendar/elapsed clock disagreement')
    return Object.freeze({
      version: 1,
      contentIdentity: this.content.identity,
      clockGameMs,
      days: value.days,
      milliseconds: value.milliseconds,
    })
  }
  prepareRestore(value: unknown, clockGameMs: number): PreparedOriginalCalendar {
    return this.prepare(this.validateCheckpoint(value, clockGameMs))
  }
  private prepare(candidate: OriginalCalendarSnapshot): PreparedOriginalCalendar {
    const previous = this.state,
      revision = this.revision
    let applied = false,
      finished = false,
      published = false
    const checkState = (after: boolean) => {
      this.alive()
      check(
        this.state === (after ? candidate : previous) && this.revision === revision + (after ? 1 : 0),
        'superseded calendar transaction',
      )
    }
    return {
      candidate,
      apply: () => {
        check(!applied && !finished && !published, 'replayed calendar transaction')
        checkState(false)
        this.state = candidate
        this.revision++
        applied = true
      },
      preflightRollback: () => {
        check(applied && !finished && !published, 'calendar is not reversible')
        checkState(true)
      },
      rollback: () => {
        check(!published, 'published calendar cannot roll back')
        if (applied) {
          checkState(true)
          this.state = previous
          this.revision++
          applied = false
        }
        finished = true
      },
      publish: () => {
        check(applied && !finished && !published, 'calendar is not committed')
        checkState(true)
        published = true
      },
      discard: () => {
        check(!applied || published, 'unreverted calendar transaction')
        finished = true
      },
    }
  }
  dispose(): void {
    this.closed = true
  }
}

const dateTimeAtElapsed = OriginalCalendar.prototype.dateTimeAtElapsed
export function readOriginalCalendarDateTimeAtElapsed(
  calendar: OriginalCalendar,
  clockGameMs: number,
): OriginalDateTime {
  return Reflect.apply(dateTimeAtElapsed, calendar, [clockGameMs])
}
