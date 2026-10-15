// SPDX-License-Identifier: GPL-3.0-or-later
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import { originalGeneratorInitialDelay } from './OriginalGenerator'

export interface OriginalNpcAiDefinition {
  readonly contentIdentity: string
  readonly objectId: string
  readonly sourceId: string
  readonly profile: 'source-gaylin79-330-66'
}
export interface OriginalNpcAiLifecycle {
  readonly dead: boolean; readonly turnBased: boolean; readonly off: boolean; readonly dontDraw: boolean
  readonly stoned: boolean; readonly unconscious: boolean; readonly dialogue: boolean; readonly busy: boolean; readonly sleeping: boolean
}
export interface OriginalNpcAiRuntime { readonly npcFlags: number; readonly lifecycle: OriginalNpcAiLifecycle }
export interface OriginalNpcAiContext extends OriginalNpcAiRuntime {
  readonly clockGameMs: number
  readonly hour: number
  readonly nearestDistance: number | null
  readonly sameMap: boolean
  /** Every retained server map is loaded. Unlike native sector eviction, a far
   * callback is rescheduled; the host proves interrupt-priority4 is a no-op. */
  readonly regionPolicy: 'server-loaded-region-v1'
}
export interface OriginalNpcAiSnapshot extends OriginalNpcAiDefinition {
  readonly version: 1
  readonly clockGameMs: number
  readonly nextDueGameMs: number
  readonly callbacks: number
  readonly npcFlags: number
}
export interface OriginalNpcAiHost {
  /** Pin actual identities and physical inputs through apply and rollback.
   * Expected flags are supplied for both sides of the reversible transaction. */
  assertCurrent(expected: OriginalNpcAiSnapshot): void
  assertFarIdle(): void
  /** Execute the real staged Heartbeat19 and preserve its default decision. */
  heartbeat(): boolean
  /** Read AFTER Heartbeat19, including staged Off and NPC flag changes. */
  readRuntime(): OriginalNpcAiRuntime
  assertCheckWieldUnchanged(mode: 'all' | 'weapon'): void
  assertHealthyNoFollowers(): void
  assertPeacefulTargets(): void
  /** Native004ACDB0 rechecks standpoint distance even after WaypointsBed512.
   * The reviewed idle branch cannot replace a required movement/path goal. */
  assertStandpoint(): void
  assertNoBed(): void
  assertNoAutoAnimates(): void
  assertNoOverlap(): void
  /** Prove both the radius ground-item scan and basic-prototype3023 fallback
   * cannot create a Pickup goal. This does not grant stock access. */
  assertNoPickup(): void
  /** The enclosing ScriptDraft owns the saved world RNG and its rollback. */
  random(minimum: number, maximum: number): number
  prepareNpcFlags(before: number, after: number): PreparedScriptParticipant
}
export interface PreparedOriginalNpcAi extends PreparedScriptParticipant {
  readonly state: OriginalNpcAiSnapshot
  /** Verified far callback with no Heartbeat and unchanged physical flags.
   * Its private deadline/count must save, but cannot expire unrelated dialogue.
   * Near callbacks remain conservatively observable even with an empty hook. */
  readonly schedulingOnly: boolean
  discard(): void
  publish(): void
}
export class OriginalNpcAiError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_AI'
  constructor(readonly operation: string, detail: string, options?: ErrorOptions) {
    super(`Original NPC AI ${operation}: ${detail}`, options); this.name = 'OriginalNpcAiError'
  }
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> => record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value)
const clock = (value: unknown): value is number => integer(value) && value >= 0
const identity = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 1024 && value.trim() === value && !/[\x00-\x1f\x7f\\:]/.test(value) && value.split('/').every(part => !!part && part !== '.' && part !== '..')
const lifecycleKeys = ['dead', 'turnBased', 'off', 'dontDraw', 'stoned', 'unconscious', 'dialogue', 'busy', 'sleeping'] as const
const definitionKeys = ['contentIdentity', 'objectId', 'sourceId', 'profile'] as const
const stateKeys = [...definitionKeys, 'version', 'clockGameMs', 'nextDueGameMs', 'callbacks', 'npcFlags']
const immutableFlags = 0x700002, mutableFlags = 0x2c0
const flags = (value: unknown): value is number => integer(value) && value >= 0 && value <= 0xffffffff && ((value >>> 0) & ~mutableFlags) === immutableFlags
const lifecycle = (value: unknown): value is OriginalNpcAiLifecycle => exact(value, lifecycleKeys) && lifecycleKeys.every(key => typeof value[key] === 'boolean')
function fail(operation: string, detail: string): never { throw new OriginalNpcAiError(operation, detail) }
function frozen<T>(value: T): T {
  const copy = structuredClone(value), freeze = (item: unknown): void => { if (item && typeof item === 'object') { Object.values(item).forEach(freeze); Object.freeze(item) } }
  freeze(copy); return copy
}
function observe(value: unknown, resolved?: (value: unknown) => void): boolean {
  if (!value || !['object', 'function'].includes(typeof value) || typeof Reflect.get(value as object, 'then') !== 'function') return false
  void Promise.resolve(value).then(resolved).catch(() => {}); return true
}
function sync(operation: string, action: () => unknown): unknown {
  let value: unknown
  try { value = action() } catch (cause) { if (cause instanceof OriginalNpcAiError) throw cause; throw new OriginalNpcAiError(operation, cause instanceof Error ? cause.message : String(cause), { cause }) }
  if (observe(value)) fail(operation, 'host operation must finish synchronously')
  return value
}
function noResult(operation: string, action: (() => unknown) | undefined): void {
  if (action && sync(operation, action) !== undefined) fail(operation, 'host proof/participant must return no value')
}
function runtime(value: unknown): OriginalNpcAiRuntime {
  if (!exact(value, ['npcFlags', 'lifecycle']) || !flags(value.npcFlags) || !lifecycle(value.lifecycle)) fail('runtime', 'unsupported copied NPC flags or lifecycle')
  return frozen(value) as unknown as OriginalNpcAiRuntime
}
function captureContext(value: OriginalNpcAiContext): OriginalNpcAiContext {
  if (!exact(value, ['npcFlags', 'lifecycle', 'clockGameMs', 'hour', 'nearestDistance', 'sameMap', 'regionPolicy']) || !clock(value.clockGameMs) ||
    !integer(value.hour) || value.hour < 0 || value.hour > 23 || value.nearestDistance !== null && (!integer(value.nearestDistance) || value.nearestDistance < 0) ||
    typeof value.sameMap !== 'boolean' || value.regionPolicy !== 'server-loaded-region-v1') fail('context', 'invalid source clock/calendar/region context')
  runtime({ npcFlags: value.npcFlags, lifecycle: value.lifecycle }); return frozen(value)
}
function definition(value: OriginalNpcAiDefinition): OriginalNpcAiDefinition {
  if (!exact(value, definitionKeys) || typeof value.contentIdentity !== 'string' || !/^[a-f0-9]{64}$/.test(value.contentIdentity) || !identity(value.objectId) ||
    !identity(value.sourceId) || value.objectId === value.sourceId || value.profile !== 'source-gaylin79-330-66') fail('definition', 'unreviewed NPC source identity/profile')
  return frozen(value)
}
const delays = new Set(Array.from({ length: 31 }, (_, distance) => originalGeneratorInitialDelay(distance)))

/** Native event10 (004AD200), param1=0, for the reviewed peaceful Gaylin copy.
 * This is separate from authored Utility AI and original Sogg FOLLOW. Source
 * proofs reject unsupported goals/effects rather than manufacture inert AI. */
export default class OriginalNpcAi {
  readonly definition: OriginalNpcAiDefinition
  private state: OriginalNpcAiSnapshot
  private pending: { cancel?: () => void } | null = null
  private closed = false
  constructor(value: OriginalNpcAiDefinition, initial: { readonly clockGameMs: number; readonly nextDueGameMs: number; readonly npcFlags: number }) {
    this.definition = definition(value)
    if (!exact(initial, ['clockGameMs', 'nextDueGameMs', 'npcFlags']) || !clock(initial.clockGameMs) || !clock(initial.nextDueGameMs) ||
      !flags(initial.npcFlags) || !delays.has(initial.nextDueGameMs - initial.clockGameMs)) fail('initial-schedule', 'invalid native birth deadline/flags')
    this.state = frozen({ ...this.definition, version: 1, ...initial, callbacks: 0 })
  }
  snapshot(): OriginalNpcAiSnapshot { return structuredClone(this.state) }
  validateCheckpoint(value: unknown, clockGameMs: number): OriginalNpcAiSnapshot {
    if (!clock(clockGameMs) || !exact(value, stateKeys) || value.version !== 1 || definitionKeys.some(key => value[key] !== this.definition[key]) ||
      !clock(value.clockGameMs) || value.clockGameMs > clockGameMs || !clock(value.nextDueGameMs) || !delays.has(value.nextDueGameMs - value.clockGameMs) ||
      !clock(value.callbacks) || !flags(value.npcFlags)) fail('checkpoint', 'saved content/state/deadline differs')
    return frozen(value) as unknown as OriginalNpcAiSnapshot
  }
  prepare(context: OriginalNpcAiContext, host: OriginalNpcAiHost): PreparedOriginalNpcAi | null {
    if (this.closed || this.pending) fail('state', 'closed or pending NPC AI')
    const c = captureContext(context), before = this.state
    if (c.clockGameMs < before.clockGameMs || c.npcFlags !== before.npcFlags) fail('state', 'source clock or flags were superseded')
    if (c.clockGameMs < before.nextDueGameMs) return null
    const methods = ['assertCurrent', 'assertFarIdle', 'heartbeat', 'readRuntime', 'assertCheckWieldUnchanged', 'assertHealthyNoFollowers', 'assertPeacefulTargets',
      'assertStandpoint', 'assertNoBed', 'assertNoAutoAnimates', 'assertNoOverlap', 'assertNoPickup', 'random', 'prepareNpcFlags'] as const
    const callbacks = Object.fromEntries(methods.map(name => { const method = host?.[name]; if (typeof method !== 'function') fail(name, 'missing source host operation'); return [name, method.bind(host)] })) as unknown as OriginalNpcAiHost
    const reservation: { cancel?: () => void } = {}; this.pending = reservation
    let participant: PreparedScriptParticipant | undefined
    try {
      noResult('current-source', () => callbacks.assertCurrent(before))
      let nextFlags = before.npcFlags
      const random = (maximum: number): number => { const value = sync('random', () => callbacks.random(1, maximum)); if (!integer(value) || value < 1 || value > maximum) fail('random', 'value outside native inclusive range'); return value }
      if (c.nearestDistance === null || c.nearestDistance > 30 || c.lifecycle.dead || c.lifecycle.turnBased) {
        if (!c.lifecycle.dead && !c.lifecycle.turnBased) noResult('far-interrupt', () => callbacks.assertFarIdle())
      } else {
        const allow = sync('heartbeat19', () => callbacks.heartbeat())
        if (typeof allow !== 'boolean') fail('heartbeat19', 'default outcome must be boolean')
        const current = runtime(sync('runtime', () => callbacks.readRuntime())), life = current.lifecycle; nextFlags = current.npcFlags
        if (allow && !life.dead && !(!life.sleeping && (life.off || life.dontDraw)) && !life.stoned && !life.dialogue && !life.busy && !life.unconscious) {
          if (life.sleeping || life.turnBased) fail('sleep-or-turn-based', 'physical branch is not reviewed')
          if ((nextFlags & 0x40) !== 0) { noResult('check-wield', () => callbacks.assertCheckWieldUnchanged('all')); nextFlags &= ~0xc0 }
          else if ((nextFlags & 0x80) !== 0) { noResult('check-weapon', () => callbacks.assertCheckWieldUnchanged('weapon')); nextFlags &= ~0x80 }
          noResult('healthy-no-followers', () => callbacks.assertHealthyNoFollowers())
          noResult('peaceful-targets', () => callbacks.assertPeacefulTargets())
          // Native null-waypoint branch. At 06/21 the throttled standpoint can
          // return false, but the subsequent idle/item-search branch still runs.
          if (c.sameMap && (!(c.hour === 6 || c.hour === 21) || random(1000) === 1)) {
            noResult('standpoint', () => callbacks.assertStandpoint())
            if ((nextFlags & 0x200) === 0) { nextFlags |= 0x200; noResult('standpoint-bed', () => callbacks.assertNoBed()) }
          }
          noResult('auto-animates', () => callbacks.assertNoAutoAnimates())
          noResult('tile-overlap', () => callbacks.assertNoOverlap())
          if (random(100) === 1) noResult('pickup-scan', () => callbacks.assertNoPickup())
        }
      }
      const nextDueGameMs = c.clockGameMs + originalGeneratorInitialDelay(c.nearestDistance)
      if (!clock(nextDueGameMs) || !clock(before.callbacks + 1)) fail('schedule', 'native deadline/callback count overflow')
      const after = frozen({ ...before, clockGameMs: c.clockGameMs, nextDueGameMs, callbacks: before.callbacks + 1, npcFlags: nextFlags })
      const prepared: unknown = callbacks.prepareNpcFlags(before.npcFlags, nextFlags)
      if (observe(prepared, value => { if (value && typeof value === 'object' && typeof Reflect.get(value, 'discard') === 'function') observe(Reflect.apply(Reflect.get(value, 'discard'), value, [])) })) fail('npc-flags', 'flag preparation must finish synchronously')
      if (!prepared || typeof prepared !== 'object') fail('npc-flags', 'missing reversible flag participant')
      participant = prepared as PreparedScriptParticipant
      const schedulingOnly = (c.nearestDistance === null || c.nearestDistance > 30) && nextFlags === before.npcFlags
      const transaction = this.transaction(before, after, reservation, participant, callbacks.assertCurrent, schedulingOnly)
      reservation.cancel = transaction.rollback; return transaction
    } catch (error) {
      try { if (participant?.discard) noResult('discard', participant.discard.bind(participant)) } finally { if (this.pending === reservation) this.pending = null }
      throw error
    }
  }
  prepareRestore(value: unknown, clockGameMs: number): PreparedOriginalNpcAi {
    if (this.closed || this.pending) fail('state', 'closed or pending NPC AI')
    const after = this.validateCheckpoint(value, clockGameMs), reservation: { cancel?: () => void } = {}; this.pending = reservation
    const tx = this.transaction(this.state, after, reservation); reservation.cancel = tx.rollback; return tx
  }
  dispose(): void { if (this.closed) return; try { this.pending?.cancel?.() } finally { this.closed = true } }
  private transaction(before: OriginalNpcAiSnapshot, after: OriginalNpcAiSnapshot, reservation: object, participant?: PreparedScriptParticipant,
    assertCurrent?: OriginalNpcAiHost['assertCurrent'], schedulingOnly = false): PreparedOriginalNpcAi {
    const capture = (name: keyof PreparedScriptParticipant, required = false): (() => unknown) | undefined => {
      const method = participant?.[name]; if (method === undefined && !required) return undefined
      if (typeof method !== 'function') fail(`npc-flags-${name}`, 'missing participant method'); return method.bind(participant)
    }
    const discardHost = capture('discard'), applyHost = capture('apply', !!participant), rollbackHost = capture('rollback', !!participant), preflightHost = capture('preflightRollback'), publishHost = capture('publish')
    let applied = false, finished = false, published = false, discarded = false
    const current = (expected: OriginalNpcAiSnapshot) => {
      if (this.closed || this.pending !== reservation || this.state !== expected) fail('stale-state', 'NPC AI transaction was superseded')
      noResult('current-source', assertCurrent && (() => assertCurrent(expected)))
    }
    const discard = () => { if (discarded) return; if (applied) fail('discard', 'roll back committed NPC AI before disposal'); discarded = true
      try { noResult('discard', discardHost) } finally { if (this.pending === reservation) this.pending = null } }
    const preflightRollback = () => { if (published) fail('rollback', 'published NPC AI cannot rewind'); if (applied) { current(after); noResult('rollback-preflight', preflightHost) } }
    return { state: after, get schedulingOnly() { return schedulingOnly }, discard, preflightRollback,
      apply: () => { if (applied || finished) fail('replay', 'NPC AI participant was already used'); let started = false
        try { current(before); started = !!participant; noResult('npc-flags-apply', applyHost); this.state = after; applied = true; current(after) }
        catch (error) { finished = true; try { if (started) noResult('npc-flags-rollback', rollbackHost) } finally { this.state = before; applied = false; discard() }; throw error } },
      rollback: () => { preflightRollback(); if (applied) { noResult('npc-flags-rollback', rollbackHost); this.state = before; applied = false }; finished = true; discard() },
      publish: () => { if (!applied || finished) fail('publish', 'NPC AI must commit before publishing once'); current(after); finished = true; published = true; this.pending = null; noResult('publish', publishHost) },
    }
  }
}
