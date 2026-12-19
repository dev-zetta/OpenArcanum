// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'

export interface OriginalGeneratorData {
  readonly flags: number
  readonly groupId: number
  readonly maxConcurrent: number
  readonly maxTotal: number
  readonly total: number
  readonly rate: number
  readonly generator: boolean
}
export interface OriginalGeneratorDateTime {
  readonly days: number
  readonly milliseconds: number
}
/** Original 005B5EC0 consists of eight-byte DateTimes, in game time. */
export const ORIGINAL_GENERATOR_RATES: readonly OriginalGeneratorDateTime[] = Object.freeze(
  [
    [0, 1000],
    [0, 30000],
    [0, 60000],
    [0, 3600000],
    [1, 0],
    [7, 0],
    [30, 0],
    [360, 0],
  ].map(([days, milliseconds]) => Object.freeze({ days: days!, milliseconds: milliseconds! })),
)
export const ORIGINAL_GENERATOR_FLAGS = Object.freeze({
  day: 1,
  night: 2,
  inactiveOnScreen: 4,
  spawnAll: 8,
  ignoreTotal: 16,
})

const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value)
const uint32 = (value: unknown): value is number => integer(value) && value >= 0 && value <= 0xffffffff
const int32 = (value: unknown): value is number => integer(value) && value >= -0x80000000 && value <= 0x7fffffff
const object = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  object(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const identifier = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  value === value.trim() &&
  !/[\x00-\x1f\x7f\\:]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const digest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const point = (value: unknown): value is readonly [number, number] =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every(coordinate => integer(coordinate) && coordinate >= 0 && coordinate <= 0x7fffffff)
const clock = (value: unknown): value is number => integer(value) && value >= 0
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original generator: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_GENERATOR' })
}
function frozen<T>(value: T): T {
  const copy = structuredClone(value)
  const freeze = (item: unknown): void => {
    if (item && typeof item === 'object') {
      Object.values(item).forEach(freeze)
      Object.freeze(item)
    }
  }
  freeze(copy)
  return copy
}
function addClock(now: number, delay: number): number {
  const result = now + delay
  if (!clock(result)) invalid('game deadline overflow')
  return result
}
/** Invalid async host code still owns its eventual rejection. Observe it
 * without awaiting or allowing a continuation to commit this transaction. */
function consumeThenable(value: unknown, resolved?: (value: unknown) => void): boolean {
  if (
    value === null ||
    (typeof value !== 'object' && typeof value !== 'function') ||
    typeof Reflect.get(value, 'then') !== 'function'
  )
    return false
  void Promise.resolve(value)
    .then(resolved)
    .catch(() => {})
  return true
}
function synchronousResult(value: unknown, detail: string): void {
  if (value === undefined) return
  consumeThenable(value)
  invalid(detail)
}
function discardLateParticipant(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  const discard = Reflect.get(value, 'discard')
  if (typeof discard === 'function') consumeThenable(Reflect.apply(discard, value, []))
}

/** Original 004BA500: the shared concurrent counter is not in this field. */
export function decodeOriginalGeneratorData(packedData: number, npcFlags: number): OriginalGeneratorData {
  if (!(int32(packedData) || uint32(packedData)) || !(int32(npcFlags) || uint32(npcFlags)))
    invalid('packed source fields')
  const packed = packedData >>> 0,
    flags = npcFlags >>> 0
  return Object.freeze({
    flags: (packed >>> 27) & 31,
    groupId: (packed >>> 19) & 255,
    maxConcurrent: (packed >>> 14) & 31,
    maxTotal: (packed >>> 7) & 127,
    total: packed & 127,
    rate: (flags >>> 21) & 7,
    generator: (flags & 0x80000) !== 0,
  })
}
export function originalGeneratorRate(rate: number): OriginalGeneratorDateTime {
  if (!integer(rate) || rate < 0 || rate >= ORIGINAL_GENERATOR_RATES.length) invalid('generator rate')
  return ORIGINAL_GENERATOR_RATES[rate]!
}
export function originalGeneratorRateGameMs(rate: number): number {
  const value = originalGeneratorRate(rate)
  return value.days * 86400000 + value.milliseconds
}
/** Original 004AD610 has an MP nearest-player branch. No player/invalid native
 * distance means thirty; the caller derives the distance using source rules. */
export function originalGeneratorInitialDelay(nearestDistance: number | null): number {
  if (nearestDistance !== null && !integer(nearestDistance)) invalid('nearest-player distance')
  const distance = nearestDistance !== null && nearestDistance >= 0 && nearestDistance <= 30 ? nearestDistance : 30
  return 250 + Math.trunc((4750 * distance) / 30)
}

export interface OriginalGeneratorRect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}
export interface OriginalGeneratorContext {
  /** The same saved, pause-aware elapsed game clock used by the authority. */
  readonly clockGameMs: number
  readonly nearestDistance: number | null
  readonly day: boolean
  readonly generatorDisabled: boolean
  readonly sourceRect: OriginalGeneratorRect
  readonly viewports: readonly OriginalGeneratorRect[]
  /** The original has one screen rectangle. Server-approved interest regions
   * deliberately extend its visibility gate to every connected observer. */
  readonly visibility: 'original-single-viewport' | 'approved-interest-regions-v1'
}
export type OriginalGeneratorGateReason =
  'eligible' | 'not-generator' | 'concurrent-limit' | 'disabled' | 'time-of-day' | 'visible' | 'total-limit'
export interface OriginalGeneratorGate {
  readonly reason: OriginalGeneratorGateReason
  readonly count: number
}
function rect(value: unknown): value is OriginalGeneratorRect {
  return (
    exact(value, ['x', 'y', 'width', 'height']) &&
    [value.x, value.y, value.width, value.height].every(integer) &&
    (value.width as number) >= 0 &&
    (value.height as number) >= 0 &&
    integer((value.x as number) + (value.width as number)) &&
    integer((value.y as number) + (value.height as number))
  )
}
function captureContext(value: OriginalGeneratorContext): OriginalGeneratorContext {
  if (
    !exact(value, [
      'clockGameMs',
      'nearestDistance',
      'day',
      'generatorDisabled',
      'sourceRect',
      'viewports',
      'visibility',
    ]) ||
    !clock(value.clockGameMs) ||
    typeof value.day !== 'boolean' ||
    typeof value.generatorDisabled !== 'boolean' ||
    !rect(value.sourceRect) ||
    !Array.isArray(value.viewports) ||
    value.viewports.length > 1024 ||
    !value.viewports.every(rect) ||
    !['original-single-viewport', 'approved-interest-regions-v1'].includes(value.visibility) ||
    (value.visibility === 'original-single-viewport' && value.viewports.length !== 1)
  )
    invalid('explicit source/game/visibility context')
  originalGeneratorInitialDelay(value.nearestDistance)
  return frozen(value)
}
/** Original strict rectangle intersections: merely touching an edge is off
 * screen. Empty approved interest sets have no viewer, rather than a fake PC. */
export function originalGeneratorRectsIntersect(a: OriginalGeneratorRect, b: OriginalGeneratorRect): boolean {
  if (!rect(a) || !rect(b)) invalid('visibility rectangle')
  return a.x < b.x + b.width && a.y < b.y + b.height && b.x < a.x + a.width && b.y < a.y + a.height
}
/** Pure original 004BA790 policy, including SpawnAll and IgnoreTotal. */
export function originalGeneratorGate(
  data: OriginalGeneratorData,
  counts: Readonly<{ concurrent: number; total: number }>,
  context: OriginalGeneratorContext,
): OriginalGeneratorGate {
  if (
    !exact(data, ['flags', 'groupId', 'maxConcurrent', 'maxTotal', 'total', 'rate', 'generator']) ||
    !integer(data.flags) ||
    data.flags < 0 ||
    data.flags > 31 ||
    !integer(data.groupId) ||
    data.groupId < 0 ||
    data.groupId > 255 ||
    !integer(data.maxConcurrent) ||
    data.maxConcurrent < 0 ||
    data.maxConcurrent > 31 ||
    !integer(data.maxTotal) ||
    data.maxTotal < 0 ||
    data.maxTotal > 127 ||
    !integer(data.total) ||
    data.total < 0 ||
    data.total > 127 ||
    !integer(data.rate) ||
    data.rate < 0 ||
    data.rate > 7 ||
    typeof data.generator !== 'boolean' ||
    !exact(counts, ['concurrent', 'total']) ||
    !integer(counts.concurrent) ||
    counts.concurrent < 0 ||
    counts.concurrent > 31 ||
    !integer(counts.total) ||
    counts.total < 0 ||
    counts.total > 127
  )
    invalid('generator configuration/counts')
  const checked = captureContext(context),
    result = (reason: OriginalGeneratorGateReason, count = 0): OriginalGeneratorGate => Object.freeze({ reason, count })
  if (!data.generator) return result('not-generator')
  let count = data.maxConcurrent - counts.concurrent
  if (count <= 0) return result('concurrent-limit')
  if (checked.generatorDisabled) return result('disabled')
  if ((data.flags & (checked.day ? 1 : 2)) === 0) return result('time-of-day')
  if (
    (data.flags & 4) !== 0 &&
    checked.viewports.some(viewport => originalGeneratorRectsIntersect(checked.sourceRect, viewport))
  )
    return result('visible')
  if ((data.flags & 16) === 0) {
    const remaining = data.maxTotal - counts.total
    if (remaining <= 0) return result('total-limit')
    count = Math.min(count, remaining)
  }
  return result('eligible', (data.flags & 8) !== 0 ? count : 1)
}

export interface OriginalGeneratorDefinition {
  readonly contentIdentity: string
  readonly sourceId: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly packedData: number
  readonly npcFlags: number
}
export interface OriginalGeneratorBirth {
  readonly sequence: number
  readonly id: string
  readonly sourceId: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly createdAtGameMs: number
  readonly initialAiDueGameMs: number
}
export interface OriginalGeneratorSnapshot {
  readonly version: 1
  readonly contentIdentity: string
  readonly sourceId: string
  /** Original source instance total count in the low seven bits. */
  readonly packedData: number
  /** The original group byte's low-five-bit alive count; not total births. */
  readonly concurrent: number
  readonly nextCheckGameMs: number
  readonly nextBirthSequence: number
  readonly births: readonly OriginalGeneratorBirth[]
}
export interface OriginalGeneratorBirthParticipant extends PreparedScriptParticipant {
  /** Validate real retained objects, source fields, ownership and scheduling
   * after apply, before the kernel commits its counts/deadline/identity. */
  assertApplied(state: OriginalGeneratorSnapshot): void
}
export interface OriginalGeneratorHost {
  /** Synchronous staging only. Null means original object duplication failed;
   * the host must dispose any failed allocation before returning null. */
  prepareBirth(
    birth: OriginalGeneratorBirth,
    state: OriginalGeneratorSnapshot,
  ): OriginalGeneratorBirthParticipant | null
}
export interface PreparedOriginalGenerator extends PreparedScriptParticipant {
  readonly gate: OriginalGeneratorGate | null
  readonly birth: OriginalGeneratorBirth | null
  readonly state: OriginalGeneratorSnapshot
  discard(): void
  publish(): void
}
function definition(value: OriginalGeneratorDefinition): OriginalGeneratorDefinition {
  if (
    !exact(value, ['contentIdentity', 'sourceId', 'mapId', 'location', 'packedData', 'npcFlags']) ||
    !digest(value.contentIdentity) ||
    !identifier(value.sourceId) ||
    !identifier(value.mapId) ||
    value.mapId.includes('/') ||
    !point(value.location)
  )
    invalid('source definition identity/location')
  const data = decodeOriginalGeneratorData(value.packedData, value.npcFlags)
  // Multiple seeds sharing a native group counter and randomized placement
  // require a separate reviewed service, never independent per-seed counters.
  if (!data.generator || data.groupId !== 14 || data.maxConcurrent !== 1)
    invalid('only the reviewed isolated generator14/single-location group is supported')
  return frozen({ ...value, packedData: value.packedData | 0, npcFlags: value.npcFlags | 0 })
}
function birthId(source: OriginalGeneratorDefinition, sequence: number): string {
  const hash = createHash('sha256')
    .update(JSON.stringify([source.contentIdentity, source.sourceId, sequence]))
    .digest('hex')
  return `${source.mapId}/Sector/${Math.floor(source.location[0] / 64)}/${Math.floor(source.location[1] / 64)}/Npc/generated-${hash}.json`
}

/** One isolated reviewed native generator group per world. This module owns
 * policy/state only; the host owns the actual eight-object copy transaction.
 * Killed-copy counter notifications remain an explicit integration boundary,
 * not an inference from Off, Destroyed, missing sectors or rendered sprites. */
export default class OriginalGenerator {
  readonly definition: OriginalGeneratorDefinition
  private state: OriginalGeneratorSnapshot
  private pending: { cancel?: () => void } | null = null
  private closed = false
  constructor(
    value: OriginalGeneratorDefinition,
    initial: Readonly<{ clockGameMs: number; nearestDistance: number | null; concurrent: 0 }>,
  ) {
    this.definition = definition(value)
    if (
      !exact(initial, ['clockGameMs', 'nearestDistance', 'concurrent']) ||
      !clock(initial.clockGameMs) ||
      initial.concurrent !== 0
    )
      invalid('fresh group state')
    this.state = frozen({
      version: 1,
      contentIdentity: this.definition.contentIdentity,
      sourceId: this.definition.sourceId,
      packedData: this.definition.packedData,
      concurrent: 0,
      nextCheckGameMs: addClock(initial.clockGameMs, originalGeneratorInitialDelay(initial.nearestDistance)),
      nextBirthSequence: 1,
      births: [],
    })
  }
  snapshot(): OriginalGeneratorSnapshot {
    return structuredClone(this.state)
  }
  validateCheckpoint(value: unknown, clockGameMs: number): OriginalGeneratorSnapshot {
    const source = this.definition,
      data = decodeOriginalGeneratorData(source.packedData, source.npcFlags)
    if (
      !clock(clockGameMs) ||
      !exact(value, [
        'version',
        'contentIdentity',
        'sourceId',
        'packedData',
        'concurrent',
        'nextCheckGameMs',
        'nextBirthSequence',
        'births',
      ]) ||
      value.version !== 1 ||
      value.contentIdentity !== source.contentIdentity ||
      value.sourceId !== source.sourceId ||
      !int32(value.packedData) ||
      ((value.packedData >>> 0) & 0xffffff80) !== ((source.packedData >>> 0) & 0xffffff80) ||
      !integer(value.concurrent) ||
      value.concurrent < 0 ||
      value.concurrent > 1 ||
      !clock(value.nextCheckGameMs) ||
      value.nextCheckGameMs > addClock(clockGameMs, Math.max(5000, originalGeneratorRateGameMs(data.rate))) ||
      !integer(value.nextBirthSequence) ||
      value.nextBirthSequence < 1 ||
      !Array.isArray(value.births) ||
      value.births.length > 4096 ||
      value.nextBirthSequence !== value.births.length + 1 ||
      value.concurrent > value.births.length
    )
      invalid('checkpoint envelope/content/counters/deadline')
    const total = value.packedData & 127
    if (
      (data.flags & 16) !== 0
        ? total !== data.total
        : total !== data.total + value.births.length || total > data.maxTotal
    )
      invalid('saved original total count')
    const possibleDelays = new Set(Array.from({ length: 31 }, (_, distance) => originalGeneratorInitialDelay(distance)))
    for (const [index, row] of value.births.entries()) {
      if (
        !exact(row, ['sequence', 'id', 'sourceId', 'mapId', 'location', 'createdAtGameMs', 'initialAiDueGameMs']) ||
        row.sequence !== index + 1 ||
        row.id !== birthId(source, index + 1) ||
        row.sourceId !== source.sourceId ||
        row.mapId !== source.mapId ||
        !point(row.location) ||
        row.location.some((coordinate, axis) => coordinate !== source.location[axis]) ||
        !clock(row.createdAtGameMs) ||
        row.createdAtGameMs > clockGameMs ||
        !clock(row.initialAiDueGameMs) ||
        !possibleDelays.has(row.initialAiDueGameMs - row.createdAtGameMs) ||
        (index > 0 && row.createdAtGameMs < value.births[index - 1].createdAtGameMs)
      )
        invalid('saved birth identity/location/initial schedule')
    }
    return frozen(value) as unknown as OriginalGeneratorSnapshot
  }
  prepare(context: OriginalGeneratorContext, host: OriginalGeneratorHost): PreparedOriginalGenerator | null {
    if (this.closed || this.pending) invalid('closed or pending generator')
    const captured = captureContext(context),
      before = this.state
    if (captured.clockGameMs < before.nextCheckGameMs) return null
    const data = decodeOriginalGeneratorData(before.packedData, this.definition.npcFlags)
    const gate = originalGeneratorGate(data, { concurrent: before.concurrent, total: data.total }, captured)
    let birth: OriginalGeneratorBirth | null = null
    let after = frozen({
      ...before,
      nextCheckGameMs: addClock(captured.clockGameMs, originalGeneratorRateGameMs(data.rate)),
    })
    const reservation: { cancel?: () => void } = {}
    this.pending = reservation
    let participant: OriginalGeneratorBirthParticipant | null = null
    try {
      if (gate.count !== 0) {
        if (gate.count !== 1 || before.births.length >= 4096)
          invalid('unsupported allocation count or retained birth limit')
        birth = frozen({
          sequence: before.nextBirthSequence,
          id: birthId(this.definition, before.nextBirthSequence),
          sourceId: this.definition.sourceId,
          mapId: this.definition.mapId,
          location: this.definition.location,
          createdAtGameMs: captured.clockGameMs,
          initialAiDueGameMs: addClock(captured.clockGameMs, originalGeneratorInitialDelay(captured.nearestDistance)),
        })
        const total = data.total + ((data.flags & 16) === 0 ? 1 : 0)
        after = frozen({
          ...after,
          packedData: (before.packedData & ~127) | total | 0,
          concurrent: before.concurrent + 1,
          nextBirthSequence: before.nextBirthSequence + 1,
          births: [...before.births, birth],
        })
        if (!host || typeof host.prepareBirth !== 'function') invalid('missing synchronous staged birth host')
        const prepared: unknown = host.prepareBirth(birth, after)
        if (consumeThenable(prepared, discardLateParticipant)) invalid('birth preparation must finish synchronously')
        participant = prepared as OriginalGeneratorBirthParticipant | null
        if (participant === null) {
          birth = null
          after = frozen({ ...before, nextCheckGameMs: after.nextCheckGameMs })
        }
      }
      const prepared = this.transaction(before, after, reservation, participant, gate, birth)
      reservation.cancel = prepared.rollback
      return prepared
    } catch (error) {
      try {
        consumeThenable(participant?.discard?.())
      } finally {
        if (this.pending === reservation) this.pending = null
      }
      throw error
    }
  }
  /** Compose this state participant with the host's retained-roster/ECS restore
   * participant. The host must validate actual live counts/lineage before any
   * participant applies; a structurally valid counter is not that proof. */
  prepareRestore(value: unknown, clockGameMs: number): PreparedOriginalGenerator {
    if (this.closed || this.pending) invalid('closed or pending generator')
    const after = this.validateCheckpoint(value, clockGameMs),
      before = this.state,
      reservation: { cancel?: () => void } = {}
    this.pending = reservation
    const prepared = this.transaction(before, after, reservation, null, null, null)
    reservation.cancel = prepared.rollback
    return prepared
  }
  dispose(): void {
    if (this.closed) return
    try {
      this.pending?.cancel?.()
    } finally {
      this.closed = true
    }
  }
  private transaction(
    before: OriginalGeneratorSnapshot,
    after: OriginalGeneratorSnapshot,
    reservation: object,
    participant: OriginalGeneratorBirthParticipant | null,
    gate: OriginalGeneratorGate | null,
    birth: OriginalGeneratorBirth | null,
  ): PreparedOriginalGenerator {
    const capture = (key: keyof OriginalGeneratorBirthParticipant, required = false): (() => unknown) | undefined => {
      const method = participant?.[key]
      if (method === undefined && !required) return undefined
      if (typeof method !== 'function') invalid(`invalid synchronous birth participant ${key}`)
      return (method as () => unknown).bind(participant)
    }
    // Capture cleanup first, including when another callback is malformed.
    const discardHost = capture('discard', participant !== null)
    const applyHost = capture('apply', participant !== null),
      rollbackHost = capture('rollback', participant !== null)
    const preflightHost = capture('preflightRollback'),
      publishHost = capture('publish')
    const assertHost = participant?.assertApplied
    if (participant !== null && typeof assertHost !== 'function') invalid('missing committed birth validation')
    const assertApplied = assertHost?.bind(participant)
    let applied = false,
      finished = false,
      published = false,
      discarded = false
    const current = (expected: OriginalGeneratorSnapshot): void => {
      if (this.closed || this.pending !== reservation || this.state !== expected)
        invalid('stale generator state/reservation')
    }
    const synchronous = (method: (() => unknown) | undefined): void => {
      if (method) synchronousResult(method(), 'birth participant must finish synchronously')
    }
    const discard = (): void => {
      if (discarded) return
      if (applied) invalid('roll back committed generator before discarding')
      discarded = true
      try {
        synchronous(discardHost)
      } finally {
        if (this.pending === reservation) this.pending = null
      }
    }
    const preflightRollback = (): void => {
      if (published) invalid('published generator transaction cannot be rolled back')
      if (applied) {
        current(after)
        synchronous(preflightHost)
      }
    }
    return {
      gate,
      birth,
      state: after,
      discard,
      preflightRollback,
      apply: () => {
        if (applied || finished) invalid('stale/replayed generator transaction')
        let started = false
        try {
          current(before)
          started = participant !== null
          synchronous(applyHost)
          if (assertApplied)
            synchronousResult(assertApplied(after), 'committed birth validation must finish synchronously')
          current(before)
          this.state = after
          applied = true
        } catch (error) {
          finished = true
          try {
            if (started) synchronous(rollbackHost)
          } finally {
            discard()
          }
          throw error
        }
      },
      rollback: () => {
        preflightRollback()
        if (applied) {
          synchronous(rollbackHost)
          this.state = before
          applied = false
        }
        finished = true
        discard()
      },
      publish: () => {
        if (!applied || finished) invalid('only committed generator transaction may publish once')
        current(after)
        finished = true
        published = true
        this.pending = null
        synchronous(publishHost)
      },
    }
  }
}
