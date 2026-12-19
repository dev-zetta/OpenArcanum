// SPDX-License-Identifier: GPL-3.0-or-later
/** Saved agenda content includes the native loose selector and actual read-only
 *66510 probe. Constructor/effect owners independently authorize every write. */
export const ORIGINAL_NPC_PICKUP_CARRY_POLICY =
  'initial-source-native-a8f90-loose-readonly66510-same-draft4356c0-v1' as const
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Prototype from '../../shared/entity/Prototype'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import { types } from 'node:util'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity } from './AuthorityTypes'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import type AuthorityStaticReferenceQueries from './AuthorityStaticReferenceQueries'
import {
  captureAuthorityStaticReferenceRouteScope,
  assertAuthorityStaticReferenceRouteScope,
  queryAuthorityStaticReferenceRouteScopeRows,
  queryAuthorityStaticReferenceRouteScopeRectangleRows,
  disposeAuthorityStaticReferenceRouteScope,
  withAuthorityStaticReferenceRouteIdentityBorrow,
  readAuthorityStaticReferenceRoutePairingDiagnostics,
  type AuthorityStaticReferenceRouteScope,
} from './AuthorityStaticReferenceQueries'
import AuthoritySourceGroundOrder from './AuthoritySourceGroundOrder'
import { readAuthorityOriginalNpcAnimationPumpClock } from './AuthorityOriginalNpcAnimationPump'
import { interruptAuthorityOriginalNpcRunQueue } from './AuthorityOriginalNpcRunQueue'
import {
  assertAuthorityOriginalNpcRouteStationaryDraft,
  readAuthorityOriginalNpcRouteStaticQueries,
} from './AuthorityOriginalNpcRouteWorld'
import type AuthorityOriginalNpcRouteWorld from './AuthorityOriginalNpcRouteWorld'
import type AuthorityOriginalNpcAgenda from './AuthorityOriginalNpcAgenda'
import {
  readAuthorityOriginalNpcAgendaInvocation,
  assertAuthorityOriginalNpcAgendaNativeKernel,
  recordAuthorityOriginalNpcAgendaHeartbeat,
  readAuthorityOriginalNpcAgendaStoredMap,
  type AuthorityOriginalNpcAgendaExpected,
  type AuthorityOriginalNpcAgendaInvocation,
} from './AuthorityOriginalNpcAgenda'
import { invokeAuthorityScriptsNpcAgendaHeartbeat } from './AuthorityScripts'
import { readAuthorityOriginalNpcMotionInputs } from './AuthorityOriginalNpcMotionInputs'
import { readAuthorityResourceActor } from './AuthorityResources'
import { assertOriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import {
  maintainAuthorityOriginalNpcEquipment,
  probeAuthorityOriginalNpcEquipmentInsertion,
} from './AuthorityOriginalNpcEquipment'
import {
  readOriginalSocialNpcAgendaDraftFlags,
  stageOriginalSocialNpcAgendaFlags,
  stageOriginalSocialNpcEquipmentFlags,
  readOriginalSocialCurrentInterlocutor,
  readOriginalSocialNpcAgendaStat,
  readOriginalSocialNpcAgendaReaction,
} from './OriginalConversationState'
import OriginalConversationState from './OriginalConversationState'
import AuthorityOriginalActorMetadata from './AuthorityOriginalActorMetadata'
import {
  readAuthorityOriginalNpcActorPriority,
  readAuthorityOriginalNpcRouteEditor,
  requestAuthorityOriginalNpcAgendaMove,
  requestAuthorityOriginalNpcPickup,
} from './AuthorityOriginalSpellWorld'
import {
  findOriginalNpcAgendaTarget,
  originalNpcPerceptionRadius,
  type OriginalNpcTargetHost,
  type OriginalNpcTargetContext,
} from './OriginalNpcAgendaTargets'
import {
  tryOriginalNpcAgendaLooseItemPickup,
  originalNpcAgendaPickupContainerPassesPreliminaryFilter,
} from './OriginalNpcAgendaPickup'
import { originalSpellRotationBetween } from './OriginalSpellGeometry'
import { readAuthorityOriginalNpcAgendaPerception } from './AuthorityEditorSpellAdmissionWorld'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningArray,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type OriginalNpcAgenda from './OriginalNpcAgenda'
import {
  isOriginalNpcAgendaNativeCallback,
  processOriginalNpcAgendaStandpoint,
  type OriginalNpcAgendaHost,
  type OriginalNpcAgendaContext,
  type OriginalNpcAgendaHandle,
  type OriginalNpcAgendaPoint,
} from './OriginalNpcAgenda'
import { tryOriginalNpcRecovery, originalNpcHpPercentage } from './OriginalNpcRecovery'
import { findOriginalNpcRecoveryHealingItem, tryOriginalNpcRecoveryEmptySpellPool } from './OriginalNpcRecoveryQueries'

const diagnosticTiming = process.env.OPENARCANUM_SOURCE_NPC_TIMING === '1',
  monotonicNow = process.hrtime.bigint,
  nativeNumber = Number,
  pairingDiagnostics = readAuthorityStaticReferenceRoutePairingDiagnostics,
  nativeSetHas = Set.prototype.has,
  nativeSetSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!,
  nativeSetPrototype = Set.prototype,
  nativeWeakMap = WeakMap,
  nativeWeakGet = WeakMap.prototype.get,
  nativeWeakSet = WeakMap.prototype.set,
  nativeOwn = Object.getOwnPropertyDescriptor,
  nativePrototype = Object.getPrototypeOf,
  nativeHas = Object.hasOwn,
  nativeWeakRef = WeakRef,
  nativeDeref = WeakRef.prototype.deref,
  freeze = Object.freeze,
  isProxy = types.isProxy,
  nativeDefine = Object.defineProperty,
  nullPrototype = Object.setPrototypeOf,
  structureTarget = Prototype.componentStructureTarget,
  currentNativeMap = AuthorityRuntimeReferences.prototype.currentNativeMap,
  groundRead = AuthoritySourceGroundOrder.prototype.read,
  pumpClock = readAuthorityOriginalNpcAnimationPumpClock,
  apply = Reflect.apply,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  leaderId = OriginalConversationState.prototype.leaderId,
  readSocialFlags = OriginalConversationState.prototype.readFlags,
  requireUnbound = ScriptEngine.prototype.requireUnboundAttachment,
  followers = OriginalConversationState.prototype.activeFollowers,
  standpoint = AuthorityOriginalActorMetadata.prototype.standpoint,
  baseNames = freeze(projectOriginalFlags('FLAGS', 0x7fffffff)),
  critterNames = freeze(projectOriginalFlags('CRITTER_FLAGS', -1)),
  critter2Names = freeze(projectOriginalFlags('CRITTER_FLAGS2', 0x7ffffff)),
  spellNames = freeze(projectOriginalFlags('SPELL_FLAGS', -1)),
  itemNames = freeze(projectOriginalFlags('ITEM_FLAGS', 0x7fffff))
export interface AuthorityOriginalNpcAgendaHostDiagnostics {
  readonly nativeAdmitted: boolean
  readonly closed: boolean
  readonly fullOpenings: number
  readonly reusedOpenings: number
  readonly successfulClosings: number
  readonly poisoned: boolean
  readonly reentries: number
  readonly operation: string | null
  readonly checking: 'opening' | 'closing' | 'explicit' | null
  readonly proofStage: 'none' | 'current' | 'content' | 'input' | 'route'
  readonly passivePhysical: boolean
  readonly flagWords: number
  /** Deltas for genuine Static-owner calls during this guard, including nested
   * use. Baseline follows capture; previous guards/capture are excluded. These
   * are observation counters, never a query, Source or semantic approval. */
  readonly pairingShared: number
  readonly pairingFallback: number
  readonly pairingFaults: number
  /** Preparation-only exclusive microseconds at Host callsite boundaries.
   * A nested measured scope replaces its parent's bucket until it returns.
   * Live reads omit the currently running interval. The Service retains the
   * final preparation snapshot, before participant preflight/apply/undo. */
  readonly timingEnabled: boolean
  readonly timingClockFailures: number
  readonly timingSaturated: boolean
  readonly timingMicros: number
  readonly timingCurrentCalls: number
  readonly timingCurrentMicros: number
  readonly timingContentCalls: number
  readonly timingContentMicros: number
  readonly timingInputCalls: number
  readonly timingInputMicros: number
  readonly timingRouteCalls: number
  readonly timingRouteMicros: number
  readonly timingFlagsCalls: number
  readonly timingFlagsMicros: number
  readonly timingPhysicalCalls: number
  readonly timingPhysicalMicros: number
  readonly timingBodyCalls: number
  readonly timingBodyMicros: number
  readonly timingOtherCalls: number
  readonly timingOtherMicros: number
}
type HostWork = {
  -readonly [K in keyof AuthorityOriginalNpcAgendaHostDiagnostics]: AuthorityOriginalNpcAgendaHostDiagnostics[K]
}
type TimingKind = 'Current' | 'Content' | 'Input' | 'Route' | 'Flags' | 'Physical' | 'Body' | 'Other'
type TimingMicrosKey = `timing${TimingKind}Micros`
type TimingCallsKey = `timing${TimingKind}Calls`
const diagnosticHosts = new nativeWeakMap<object, HostWork>()
/** Defining-owner scalar observation only. It cannot mint a Host, driver,
 * callback, Script permission or physical proof, and calls no world provider. */
export function readAuthorityOriginalNpcAgendaHostDiagnostics(
  host: OriginalNpcAgendaHost,
): AuthorityOriginalNpcAgendaHostDiagnostics {
  const row = apply(nativeWeakGet, diagnosticHosts, [host]) as HostWork | undefined
  check(row, 'genuine Source agenda Host diagnostics required')
  return freeze({
    nativeAdmitted: row.nativeAdmitted,
    closed: row.closed,
    fullOpenings: row.fullOpenings,
    reusedOpenings: row.reusedOpenings,
    successfulClosings: row.successfulClosings,
    poisoned: row.poisoned,
    reentries: row.reentries,
    operation: row.operation,
    checking: row.checking,
    proofStage: row.proofStage,
    passivePhysical: row.passivePhysical,
    flagWords: row.flagWords,
    pairingShared: row.pairingShared,
    pairingFallback: row.pairingFallback,
    pairingFaults: row.pairingFaults,
    timingEnabled: row.timingEnabled,
    timingClockFailures: row.timingClockFailures,
    timingSaturated: row.timingSaturated,
    timingMicros: row.timingMicros,
    timingCurrentCalls: row.timingCurrentCalls,
    timingCurrentMicros: row.timingCurrentMicros,
    timingContentCalls: row.timingContentCalls,
    timingContentMicros: row.timingContentMicros,
    timingInputCalls: row.timingInputCalls,
    timingInputMicros: row.timingInputMicros,
    timingRouteCalls: row.timingRouteCalls,
    timingRouteMicros: row.timingRouteMicros,
    timingFlagsCalls: row.timingFlagsCalls,
    timingFlagsMicros: row.timingFlagsMicros,
    timingPhysicalCalls: row.timingPhysicalCalls,
    timingPhysicalMicros: row.timingPhysicalMicros,
    timingBodyCalls: row.timingBodyCalls,
    timingBodyMicros: row.timingBodyMicros,
    timingOtherCalls: row.timingOtherCalls,
    timingOtherMicros: row.timingOtherMicros,
  })
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original Source NPC agenda host: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_AGENDA_HOST',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function number(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'native signed DWORD required',
  )
  return value
}
function raw<T>(body: (recipe: AuthorityRawPlanningData) => T): T {
  const recipe = createAuthorityRawPlanningData()
  try {
    const result = body(recipe)
    assertAuthorityRawPlanningData(recipe)
    return result
  } finally {
    disposeAuthorityRawPlanningData(recipe)
  }
}
function point(actor: AuthorityEntity): OriginalNpcAgendaPoint {
  return raw(r => {
    const base = readAuthorityRawPlanningField(r, actor, 'base'),
      at = readAuthorityRawPlanningPoint(r, readAuthorityRawPlanningField(r, base, 'location'))
    return freeze({ low: at[1] >>> 0, high: at[0] >>> 0 })
  })
}
interface FlagWord {
  readonly input: WeakRef<object>
  readonly target: WeakRef<object>
  readonly prototype: WeakRef<object> | null
  readonly names: readonly string[]
  readonly auxiliary: readonly string[]
  readonly attributes: Readonly<{
    writable: boolean | undefined
    configurable: boolean | undefined
    enumerable: boolean | undefined
  }>
  readonly expected: number
}
function flagWord(row: FlagWord): number {
  const input = apply(nativeDeref, row.input, []) as object | undefined,
    target = apply(nativeDeref, row.target, []) as object | undefined
  check(input && target, 'native flag allocation expired')
  const actual = isProxy(input) ? apply(structureTarget, Prototype, [input]) : input
  const prototype = row.prototype === null ? null : (apply(nativeDeref, row.prototype, []) as object | undefined)
  check(
    actual === target && !isProxy(target) && prototype !== undefined && nativePrototype(target) === prototype,
    'native flags alias/prototype changed',
  )
  const d = nativeOwn(target, '_set')
  check(
    d &&
      nativeHas(d, 'value') &&
      d.writable === row.attributes.writable &&
      d.configurable === row.attributes.configurable &&
      d.enumerable === row.attributes.enumerable,
    'native flag Set DATA shape changed',
  )
  const set = d.value
  check(
    set && typeof set === 'object' && !isProxy(set) && nativePrototype(set) === nativeSetPrototype,
    'native flag Set required',
  )
  let result = 0,
    count = 0
  for (let i = 0; i < row.names.length; i++)
    if (apply(nativeSetHas, set, [row.names[i]])) {
      result = (result | (2 ** i)) >>> 0
      count++
    }
  for (let i = 0; i < row.auxiliary.length; i++) if (apply(nativeSetHas, set, [row.auxiliary[i]])) count++
  check(apply(nativeSetSize, set, []) === count, 'unrecognized native flag name')
  return result
}
/** Preparing-only, actual Source owner host. Every native port observes the
 * same genuine physical recipe before and after its callback. This draft
 * preserves the native target and default dispatch ordering. Reached effects
 * without genuine owners remain explicit refusals; no Source acceptance is inferred. */
export function createAuthorityOriginalNpcAgendaHost(
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  draft: ScriptTransactionDraft,
  route: AuthorityOriginalNpcRouteWorld,
  kernel: OriginalNpcAgenda,
): OriginalNpcAgendaHost {
  let queries: AuthorityStaticReferenceQueries | null = null,
    physical: AuthorityStaticReferenceRouteScope | null = null
  let nativeBody: (() => unknown) | null = null,
    nativeCredit = false,
    nativePoisoned = false,
    nativeDepth = 0
  const work: HostWork = {
    nativeAdmitted: false,
    closed: false,
    fullOpenings: 0,
    reusedOpenings: 0,
    successfulClosings: 0,
    poisoned: false,
    reentries: 0,
    operation: null,
    checking: null,
    proofStage: 'none',
    passivePhysical: false,
    flagWords: 0,
    pairingShared: 0,
    pairingFallback: 0,
    pairingFaults: 0,
    timingEnabled: diagnosticTiming,
    timingClockFailures: 0,
    timingSaturated: false,
    timingMicros: 0,
    timingCurrentCalls: 0,
    timingCurrentMicros: 0,
    timingContentCalls: 0,
    timingContentMicros: 0,
    timingInputCalls: 0,
    timingInputMicros: 0,
    timingRouteCalls: 0,
    timingRouteMicros: 0,
    timingFlagsCalls: 0,
    timingFlagsMicros: 0,
    timingPhysicalCalls: 0,
    timingPhysicalMicros: 0,
    timingBodyCalls: 0,
    timingBodyMicros: 0,
    timingOtherCalls: 0,
    timingOtherMicros: 0,
  }
  const timingMaximum = 9007199254740991
  let timingKind: TimingKind | null = null,
    timingMark: number | null = null
  const timingAdd = (left: number, right: number): number => {
    if (left > timingMaximum - right) {
      work.timingSaturated = true
      return timingMaximum
    }
    return left + right
  }
  const timingClock = (): number | null => {
    try {
      const value = apply(monotonicNow, undefined, []) as bigint
      if (typeof value === 'bigint' && value >= 0n) {
        const micros = value / 1000n
        if (micros <= 9007199254740991n) return nativeNumber(micros)
      }
    } catch {}
    work.timingClockFailures = timingAdd(work.timingClockFailures, 1)
    return null
  }
  const timingTick = () => {
    const at = timingClock()
    if (at !== null && timingMark !== null && timingKind !== null) {
      if (at >= timingMark) {
        const elapsed = at - timingMark,
          key = ('timing' + timingKind + 'Micros') as TimingMicrosKey
        work[key] = timingAdd(work[key], elapsed)
        work.timingMicros = timingAdd(work.timingMicros, elapsed)
      } else work.timingClockFailures = timingAdd(work.timingClockFailures, 1)
    }
    timingMark = at
  }
  // Captured Node hrtime.bigint calls its closed native binding and private
  // typed array, without a caller-controlled receiver or platform brand check.
  // No caller clock, capability, callback or asynchronous hook is invoked.
  // Disabled timing reads no clock. Clock faults never replace a gameplay fault.
  const timed = <T>(kind: TimingKind, body: () => T): T => {
    if (!diagnosticTiming) return body()
    const previous = timingKind
    timingTick()
    timingKind = kind
    const calls = ('timing' + kind + 'Calls') as TimingCallsKey
    work[calls] = timingAdd(work[calls], 1)
    try {
      return body()
    } finally {
      timingTick()
      timingKind = previous
      if (previous === null) timingMark = null
    }
  }
  const flagShape = createAuthorityRawPlanningData(),
    flagRows = nullPrototype([], null) as FlagWord[]
  let flagsRetired = false,
    flagsEnlisted = false
  const retireFlags = () => {
    if (flagsRetired) return
    flagsRetired = true
    flagRows.length = 0
    disposeAuthorityRawPlanningData(flagShape)
  }
  const reviewFlagsBody = () => {
    check(!flagsRetired, 'native flag read receipt expired')
    assertAuthorityRawPlanningData(flagShape)
    for (let i = 0; i < flagRows.length; i++)
      check(flagWord(flagRows[i]!) === flagRows[i]!.expected, 'reached native flag word changed')
  }
  const reviewFlags = diagnosticTiming ? () => timed('Flags', reviewFlagsBody) : reviewFlagsBody
  const flags = (actor: AuthorityEntity, component: 'base' | 'critter' | 'spell' | 'item'): number => {
    const value = readAuthorityRawPlanningField(flagShape, actor, component),
      input = readAuthorityRawPlanningField(flagShape, value, 'flags')
    check(input && typeof input === 'object', 'native Flags object required')
    const target = isProxy(input) ? apply(structureTarget, Prototype, [input]) : input
    check(target && typeof target === 'object' && !isProxy(target), 'genuine native Flags target required')
    const d = nativeOwn(target, '_set')
    check(d && nativeHas(d, 'value'), 'native flag Set DATA required')
    const names =
        component === 'base'
          ? baseNames
          : component === 'critter'
            ? critterNames
            : component === 'spell'
              ? spellNames
              : itemNames,
      auxiliary = component === 'critter' ? critter2Names : []
    let row: FlagWord | undefined
    for (let i = 0; i < flagRows.length; i++) {
      const saved = flagRows[i]!
      if (apply(nativeDeref, saved.input, []) === input && saved.names === names) {
        row = saved
        break
      }
    }
    if (!row) {
      const fresh = {
          input: new nativeWeakRef(input),
          target: new nativeWeakRef(target),
          prototype: nativePrototype(target) === null ? null : new nativeWeakRef(nativePrototype(target)!),
          names,
          auxiliary,
          attributes: freeze({ writable: d.writable, configurable: d.configurable, enumerable: d.enumerable }),
          expected: 0,
        },
        word = flagWord(fresh)
      row = freeze({ ...fresh, expected: word })
      nativeDefine(flagRows, String(flagRows.length), {
        __proto__: null,
        value: row,
        writable: true,
        enumerable: true,
        configurable: true,
      } as PropertyDescriptor)
      work.flagWords = flagRows.length
    }
    const word = flagWord(row)
    check(word === row.expected, 'same callback native flag word changed')
    return word
  }
  const currentBody = (): AuthorityOriginalNpcAgendaInvocation =>
    readAuthorityOriginalNpcAgendaInvocation(owner, expected, draft)
  const current = diagnosticTiming ? () => timed('Current', currentBody) : currentBody
  const passive = () => {
    reviewFlags()
    if (physical) {
      check(queries, 'actual Static read-scope owner required')
      const previous = work.passivePhysical
      work.passivePhysical = true
      try {
        timed('Physical', () => assertAuthorityStaticReferenceRouteScope(queries!, physical!))
      } finally {
        work.passivePhysical = previous
      }
    }
  }
  const providerAfter = <T>(body: () => T): T => {
    let result: T | undefined,
      fault: unknown,
      failed = false
    try {
      result = body()
    } catch (error) {
      fault = error
      failed = true
    }
    try {
      passive()
    } catch (error) {
      if (failed)
        throw new AggregateError([fault, error], 'Original NPC agenda provider and closing passive proof failed')
      throw error
    }
    if (failed) throw fault
    return result as T
  }
  const provider = <T>(body: () => T): T => {
    passive()
    return providerAfter(body)
  }
  const assertCurrent = () => {
    const previous = work.proofStage
    try {
      work.proofStage = 'current'
      const c = provider(current),
        r = c.root
      // Share only the immediately preceding Static closing proof. The frozen
      // invocation root is own DATA; successful reviewFlags uses captured native
      // reads only. Keep EVERY opening flag review: Static may call providers.
      work.proofStage = 'content'
      reviewFlags()
      providerAfter(() =>
        timed('Content', () =>
          assertOriginalNpcEquipmentContent(c.metadata, {
            sources: r.sources,
            manager: r.manager,
            map: r.map,
            actor: c.actor,
          }),
        ),
      )
      work.proofStage = 'input'
      reviewFlags()
      providerAfter(() =>
        timed('Input', () => readAuthorityOriginalNpcMotionInputs(c.owners.options.inputs, c.actor, draft)),
      )
      work.proofStage = 'route'
      reviewFlags()
      providerAfter(() =>
        timed('Route', () => assertAuthorityOriginalNpcRouteStationaryDraft(c.owners.options.route, draft)),
      )
    } finally {
      work.proofStage = previous
    }
  }
  // Only the initial Static opening is adjacent to the preceding physical
  // close. Semantic Current/Content/Input/Route reviews remain fresh: the last
  // Static provider could have changed a nonphysical operand after its census.
  const assertCurrentAfterPhysical = () => {
    const previous = work.proofStage
    try {
      work.proofStage = 'current'
      reviewFlags()
      const c = providerAfter(current),
        r = c.root
      work.proofStage = 'content'
      reviewFlags()
      providerAfter(() =>
        timed('Content', () =>
          assertOriginalNpcEquipmentContent(c.metadata, {
            sources: r.sources,
            manager: r.manager,
            map: r.map,
            actor: c.actor,
          }),
        ),
      )
      work.proofStage = 'input'
      reviewFlags()
      providerAfter(() =>
        timed('Input', () => readAuthorityOriginalNpcMotionInputs(c.owners.options.inputs, c.actor, draft)),
      )
      work.proofStage = 'route'
      reviewFlags()
      providerAfter(() =>
        timed('Route', () => assertAuthorityOriginalNpcRouteStationaryDraft(c.owners.options.route, draft)),
      )
    } finally {
      work.proofStage = previous
    }
  }
  const observeFull = <T>(body: () => T): T => {
    assertCurrent()
    let failed = false,
      fault: unknown,
      result: T | undefined
    try {
      result = timed('Body', body)
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      assertCurrent()
    } catch (error) {
      if (failed)
        throw new AggregateError([fault, error], 'Original NPC agenda provider and closing physical proof failed')
      throw error
    }
    if (failed) throw fault
    return result as T
  }
  // Only the captured native driver can bridge two adjacent physical proofs.
  // Every body and full ending check remains a real boundary. Reentry poisons
  // continuity before even the opening check/error constructor can run.
  const observeNative = <T>(body: () => T): T => {
    if (!nativeBody || !isOriginalNpcAgendaNativeCallback(kernel, host, nativeBody)) {
      nativeCredit = false
      work.fullOpenings++
      return observeFull(body)
    }
    if (nativeDepth !== 0) {
      nativePoisoned = true
      work.poisoned = true
      work.reentries++
    }
    const adjacent = nativeCredit && !nativePoisoned && nativeDepth === 0
    nativeCredit = false
    nativeDepth++
    let succeeded = false
    try {
      work.checking = 'opening'
      if (adjacent) {
        work.reusedOpenings++
        assertCurrentAfterPhysical()
      } else {
        work.fullOpenings++
        assertCurrent()
      }
      work.checking = null
      let failed = false,
        fault: unknown,
        result: T | undefined
      try {
        result = timed('Body', body)
      } catch (error) {
        failed = true
        fault = error
      }
      work.checking = 'closing'
      try {
        assertCurrent()
      } catch (error) {
        if (failed)
          throw new AggregateError([fault, error], 'Original NPC agenda provider and closing physical proof failed')
        throw error
      }
      work.successfulClosings++
      work.checking = null
      if (failed) throw fault
      succeeded = true
      return result as T
    } catch (error) {
      nativePoisoned = true
      work.poisoned = true
      throw error
    } finally {
      work.checking = null
      nativeDepth--
      nativeCredit =
        succeeded &&
        nativeDepth === 0 &&
        !nativePoisoned &&
        nativeBody !== null &&
        isOriginalNpcAgendaNativeCallback(kernel, host, nativeBody)
    }
  }
  const observe = <T>(operation: string, body: () => T): T => {
    const previous = work.operation
    work.operation = operation
    try {
      return observeNative(body)
    } finally {
      work.operation = previous
    }
  }
  const handle = (actor: AuthorityEntity): OriginalNpcAgendaHandle => {
    const c = current(),
      h = provider(() => apply(handleFor, c.root.references, [actor])),
      live = h && provider(() => apply(resolve, c.root.references, [h]))
    check(h && live?.entity === actor, 'actual current executable Reference required')
    return freeze({ low: h.low, high: h.high })
  }
  const npc = () => {
    const c = current()
    return provider(() => readOriginalSocialNpcAgendaDraftFlags(c.social, owner, expected, draft))
  }
  const readNpcFlags = () => npc().npcFlags
  const writeNpcFlags = (before: number, after: number) => {
    const c = current(),
      delta = (before ^ after) >>> 0
    if ((delta & ~0xc0) === 0)
      stageOriginalSocialNpcEquipmentFlags(c.social, c.equipment, expected, before, after, draft)
    else if ((delta & ~0x200) === 0) stageOriginalSocialNpcAgendaFlags(c.social, owner, expected, before, after, draft)
    else fail('reached native NPC flag writer is outside the two genuine enrolled roles')
  }
  const sleeping = () => !!(flags(current().actor, 'critter') & 0x1000)
  const actualLeader = (): OriginalNpcAgendaHandle | null => {
    const c = current(),
      id = provider(() => apply(leaderId, c.social, [c.actor.sourcePath, draft])) as string | null
    if (id === null) return null
    // A non-NULL actual leader requires the real native loaded handle relation,
    // not a DTO identifier or the controlled player chosen by default.
    fail('non-NULL native leader handle is not yet enrolled in the agenda host')
  }
  // Every selected target must be the actual current executable allocation;
  // canonical Ground supplies native loaded-list order, never Manager order.
  const actorType = (actor: AuthorityEntity): 15 | 16 =>
    raw(r => {
      const type = readAuthorityRawPlanningField(r, readAuthorityRawPlanningField(r, actor, 'base'), 'type')
      check(type === 'Pc' || type === 'Npc', 'reached non-critter target requires its actual native owner')
      return type === 'Pc' ? 15 : 16
    })
  const id = (actor: AuthorityEntity): string =>
    raw(r => {
      const value = readAuthorityRawPlanningField(r, actor, 'sourcePath')
      check(typeof value === 'string' && value.length > 0, 'actual target source identity required')
      return actorType(actor) === 15 ? current().root.player.id : value
    })
  const scalar = (actor: AuthorityEntity, component: 'base' | 'critter' | 'npc', key: string): number =>
    raw(r => number(readAuthorityRawPlanningField(r, readAuthorityRawPlanningField(r, actor, component), key)))
  const live = (actor: AuthorityEntity) => {
    handle(actor)
    return provider(() => readAuthorityResourceActor(current().root.resources, actor, draft))
  }
  const targetLeader = (actor: AuthorityEntity): AuthorityEntity | null => {
    const c = current(),
      leader = provider(() => apply(leaderId, c.social, [id(actor), draft])) as string | null
    if (leader === null) return null
    fail('reached non-NULL native leader requires genuine handle resolution')
  }
  const targetNpcFlags = (actor: AuthorityEntity) => {
    const c = current()
    return provider(() => apply(readSocialFlags, c.social, [id(actor), draft])) as Readonly<{
      npcFlags: number
      critterFlags2: number
    }>
  }
  const targetContext = (actor: AuthorityEntity): OriginalNpcTargetContext<AuthorityEntity> => {
    check(actorType(actor) === 16, 'native NPC context required')
    const critter = flags(actor, 'critter'),
      word = targetNpcFlags(actor).npcFlags
    check(
      (critter & 0x4010) === 0 && (word & 1) === 0,
      'reached danger/fleeing/fight context requires actual native target owner',
    )
    return { state: 0 as const, target: null }
  }
  const targetDistance = (left: AuthorityEntity, right: AuthorityEntity): bigint => {
    const a = point(left),
      b = point(right),
      x = BigInt(a.low) - BigInt(b.low),
      y = BigInt(a.high) - BigInt(b.high),
      ax = x < 0n ? -x : x,
      ay = y < 0n ? -y : y
    return ax > ay ? ax : ay
  }
  type AgendaMask = 4 | 8 | 0x3801f | 0x18000 | 0x7fe0
  const atRows = (where: OriginalNpcAgendaPoint, mask: AgendaMask) => {
    current()
    check(physical && queries, 'actual active physical read scope required')
    return provider(() => queryAuthorityStaticReferenceRouteScopeRows(queries!, physical!, where, mask))
  }
  const rectangleRows = (first: OriginalNpcAgendaPoint, last: OriginalNpcAgendaPoint, mask: AgendaMask) => {
    current()
    check(physical && queries, 'actual active physical read scope required')
    return provider(() => queryAuthorityStaticReferenceRouteScopeRectangleRows(queries!, physical!, first, last, mask))
  }
  const resolveRow = (row: ReturnType<typeof atRows>[number]): AuthorityEntity => {
    const c = current(),
      resolved = provider(() => apply(resolve, c.root.references, [row.handle]))
    check(row.executable && resolved && resolved.entity, 'reached native critter has no genuine executable owner')
    const actor = resolved.entity
    handle(actor)
    actorType(actor)
    return actor
  }
  const pickupRow = (
    row: ReturnType<typeof atRows>[number],
    kind: 'item' | 'container',
  ): Readonly<{ entity: AuthorityEntity; prototypeId: number }> => {
    const c = current(),
      resolved = provider(() => apply(resolve, c.root.references, [row.handle]))
    check(
      row.executable && resolved && resolved.entity && !isProxy(resolved.entity),
      'reached native pickup row has no genuine executable owner',
    )
    const entity = resolved.entity,
      h = handle(entity)
    check(
      resolved.key === row.key &&
        resolved.incarnation === row.incarnation &&
        resolved.mapId === c.root.map.id &&
        h.low === row.handle.low &&
        h.high === row.handle.high,
      'native pickup allocation differs from its canonical Ground row',
    )
    check(
      kind === 'item' ? resolved.typeId >= 5 && resolved.typeId <= 14 : resolved.typeId === 2,
      'native pickup row type differs from its query mask',
    )
    // The genuine Reference metadata authenticates the database prototype. Pin
    // the same live DATA field; appearance/description indexes are unrelated.
    if (kind === 'container') {
      const base = readAuthorityRawPlanningField(flagShape, entity, 'base'),
        prototype = readAuthorityRawPlanningField(flagShape, base, 'prototype')
      check(prototype === resolved.prototypeId, 'actual native pickup prototype changed')
    }
    return { entity, prototypeId: resolved.prototypeId }
  }
  const currentAid = (actor: AuthorityEntity): number => {
    const h = handle(actor),
      rows = atRows(point(actor), 0x3801f)
    let value: number | null = null,
      count = 0
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!
      if (row.handle.low === h.low && row.handle.high === h.high) {
        count++
        value = row.facts.currentArtId
      }
    }
    check(
      count === 1 && typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
      'actual canonical current ART word required',
    )
    return value
  }
  const stat = (actor: AuthorityEntity, index: 4 | 5 | 19) =>
    provider(() => readOriginalSocialNpcAgendaStat(current().social, id(actor), index, draft))
  const hearing = (observer: AuthorityEntity, target: AuthorityEntity, ordinary: boolean): number => {
    const word = flags(observer, 'critter')
    if ((word & 0x20) !== 0) return 1000
    if (live(observer).life === 'unconscious') return 1000
    const distance = targetDistance(observer, target)
    if (distance > 1000n) return 1000
    let perception = stat(observer, 5)
    if ((word & 0x1000) !== 0) perception = Math.trunc(perception / 2)
    if ((flags(target, 'critter') & 2) !== 0)
      fail('reached native MovingSilently skill/effect arithmetic is not enrolled')
    const radius = originalNpcPerceptionRadius((perception - 4) | 0),
      bias = ordinary ? 6 : 0,
      c = current(),
      editor = provider(() => readAuthorityOriginalNpcRouteEditor(c.root.world, c.owners.options)),
      ray = provider(() =>
        readAuthorityOriginalNpcAgendaPerception(
          editor,
          { parent: observer, target, kind: 'hearing', terrain: c.owners.options.terrain },
          draft,
        ),
      ),
      threshold = Math.trunc((radius + bias) / 2) - ray.cost
    return Number(distance) <= threshold ? 0 : (Number(distance) - threshold) | 0
  }
  const sight = (observer: AuthorityEntity, target: AuthorityEntity): number => {
    if ((flags(observer, 'critter') & 0x10a0) !== 0 || live(observer).life === 'unconscious') return 1000
    if (
      ((flags(target, 'base') & 0x200) !== 0 || (flags(target, 'spell') & 1) !== 0) &&
      stat(observer, 5) <= 19 &&
      (flags(observer, 'spell') & 0x200) === 0
    )
      return 1000
    const direction = originalSpellRotationBetween(point(observer), point(target)),
      rotation = (currentAid(observer) >>> 11) & 7,
      difference = (direction - rotation + 8) % 8
    if (difference !== 0 && difference !== 1 && difference !== 7 && difference !== 2 && difference !== 6) return 1000
    const perception = stat(observer, 5)
    if ((flags(target, 'critter') & 1) !== 0)
      fail('reached native concealed-target skill/effect arithmetic is not enrolled')
    const radius = originalNpcPerceptionRadius(perception),
      distance = targetDistance(observer, target)
    if (distance >= 1001n) return 1000
    const c = current(),
      editor = provider(() => readAuthorityOriginalNpcRouteEditor(c.root.world, c.owners.options)),
      ray = provider(() =>
        readAuthorityOriginalNpcAgendaPerception(
          editor,
          { parent: observer, target, kind: 'sight', terrain: c.owners.options.terrain },
          draft,
        ),
      )
    return Math.max(0, Number(distance) - radius) + (ray.blocker === null ? 0 : 1)
  }
  const eligible = (observer: AuthorityEntity, target: AuthorityEntity | null): boolean => {
    if (target === null) return false
    if ((flags(target, 'base') & 0x400103) !== 0 || target === observer) return false
    const leader = targetLeader(observer),
      type = actorType(target)
    if (type === 15 || type === 16) {
      if (live(target).life === 'dead') return false
      if (live(target).life === 'unconscious' && (flags(observer, 'critter') & 0x10000000) !== 0) return false
      // AB460 is already active, so its native recursion guard returns NULL for
      // the unconscious-target secondary scan. No second world scan is elided.
      if (leader === target) return false
      const other = targetLeader(target)
      if ((other !== null && other === leader) || other === observer) return false
      const spell = flags(target, 'spell')
      if ((spell & 0x10000) !== 0) return false
      // Genuine5A580: invisibility is the first target gate, not Base.FLAGS.
      if ((spell & 1) !== 0 && (flags(observer, 'spell') & 0x200) === 0) {
        if ((flags(target, 'base') & 0x200) !== 0) return false
        if (type === 15 && (flags(target, 'critter') & 0x40000) === 0)
          fail('reached native invisible-PC timed-event19/27 owner is unavailable')
      }
      if (stat(observer, 4) > 4 && scalar(target, 'base', 'nameIndex') === 6719) return false
    }
    if (targetDistance(observer, target) > 20n || (leader !== null && targetDistance(leader, target) > 20n))
      return false
    if ((flags(target, 'critter') & 1) !== 0) fail('reached native concealed-target training6 owner is unavailable')
    return true
  }
  const relation = (observer: AuthorityEntity, target: AuthorityEntity): boolean => {
    const first = actorType(observer),
      second = actorType(target)
    if (first === 15 && second === 15) return false
    const a = targetLeader(observer),
      b = targetLeader(target)
    if (first === 16 && second === 16) {
      if ((a !== null && a === b) || a === target || b === observer) return true
      const faction = scalar(observer, 'npc', 'faction')
      return faction !== 0 && faction === scalar(target, 'npc', 'faction')
    }
    if ((first === 16 && a === target) || (second === 16 && b === observer)) return true
    const npcActor = first === 16 ? observer : target
    if (scalar(npcActor, 'npc', 'faction') === 0) return false
    fail('reached native PC reputation-to-faction4C21E0 membership is unsupported')
  }
  const protection = (observer: AuthorityEntity, target: AuthorityEntity): number => {
    if (observer === target) return 4
    const leader = targetLeader(observer)
    if (leader === target) return 3
    if ((flags(observer, 'spell') & 0x8000000) === 0) {
      if (relation(observer, target)) return 1
      if (scalar(observer, 'npc', 'socialClass') === 5)
        fail('reached native guard-origin45D320 relation is unsupported')
    }
    return 0
  }
  const packet = (observer: AuthorityEntity): readonly number[] => {
    const c = current(),
      packetId = scalar(observer, 'npc', 'aiData'),
      rows = c.root.catalog.aiPackets.rows
    let values: readonly number[] | null = null,
      count = 0
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!
      if (row.id === packetId) {
        values = row.values
        count++
      }
    }
    check(count === 1 && values && values.length === 17, 'actual native seventeen-DWORD AI packet required')
    return values
  }
  const attackReason = (observer: AuthorityEntity, target: AuthorityEntity): number => {
    if (!eligible(observer, target)) return 0
    const leader = targetLeader(observer),
      type = actorType(target),
      c = current()
    // 441980 reads the observer's event22 script record. Its first argument is
    // the triggerer target; only the third/fourth handle owns SCRIPTS_IDX.
    const slot = nativeOwn(c.metadata.actorSource.scriptSlots, '22'),
      script = slot && nativeHas(slot, 'value') ? nativeOwn(slot.value, 'scriptId') : undefined
    check(
      observer === c.actor && (!slot || (script && nativeHas(script, 'value') && script.value === null)),
      'reached native WillKos22 script needs a genuine same-draft delegate',
    )
    provider(() => apply(requireUnbound, c.root.scripts.engine, [draft, id(observer) + '#22']))
    const context = targetContext(observer)
    if (context.state === 3 && context.target === target) return 0
    if (leader === null) {
      const word = targetNpcFlags(observer).npcFlags
      if ((word & 0x100) !== 0) {
        const critter = flags(observer, 'critter'),
          spell = flags(target, 'spell')
        if ((spell & 0x20000000) !== 0 && (critter & 4) !== 0) return 0
        if ((flags(target, 'critter') & 0x40000000) !== 0 && (critter & 8) !== 0) return 0
        if ((word & 0x800) === 0 && !relation(observer, target)) return 1
      }
      const values = packet(observer)
      if (
        type === 15 &&
        provider(() => readOriginalSocialNpcAgendaReaction(c.social, id(observer), draft)) <= values[10]!
      )
        return 2
      const alignment = (stat(observer, 19) - stat(target, 19)) | 0,
        absolute = alignment < 0 ? -alignment | 0 : alignment
      if (values[11]! <= absolute) return 3
      if (live(target).life !== 'dead' && stat(observer, 4) < 5 && scalar(target, 'base', 'nameIndex') === 6719)
        return 5
    }
    if (type === 16) {
      const other = targetContext(target)
      if (other.state === 1 && other.target !== null) {
        let allowed = protection(observer, other.target) !== 0
        if (
          !allowed &&
          scalar(observer, 'npc', 'socialClass') === 5 &&
          (flags(target, 'critter') & 0x2000800c) !== 0 &&
          targetLeader(target) === null
        )
          allowed = true
        if (allowed) fail('reached native leader-distance/assist4ADCC0 requires its genuine owner')
      }
    }
    return 0
  }
  const findTarget = (): AuthorityEntity | null => {
    const c = current(),
      targetHost: OriginalNpcTargetHost<AuthorityEntity> = {
        actor: c.actor,
        objectFlags: a => flags(a, 'base'),
        critterFlags: a => flags(a, 'critter'),
        critterFlags2: a => targetNpcFlags(a).critterFlags2,
        name: a => scalar(a, 'base', 'nameIndex'),
        type: actorType,
        dead: a => live(a).life === 'dead',
        unconscious: a => live(a).life === 'unconscious',
        stat: (a, index) => stat(a, index),
        leader: targetLeader,
        distance: targetDistance,
        hearing,
        sight,
        attackReason,
        context: targetContext,
        eligible,
        protection,
        socialClass: a => scalar(a, 'npc', 'socialClass'),
        combatFocus: a => fail('reached dead-NPC combatFocus owner is unavailable'),
        blockedByLeader: () => fail('reached native leader-distance/assist4ADCC0 requires its genuine owner'),
        face: () => fail('reached concealed-PC native facing writer is unavailable'),
        orderedRadius: (radius, mask) => {
          const at = point(c.actor),
            rows = nullPrototype([], null) as AuthorityEntity[]
          check(
            at.low >= radius && at.high >= radius && at.low + radius <= 0xffffffff && at.high + radius <= 0xffffffff,
            'native signed64 query rectangle crosses an unsupported tile boundary',
          )
          const selected = rectangleRows(
            { low: at.low - radius, high: at.high - radius },
            { low: at.low + radius, high: at.high + radius },
            mask,
          )
          for (let i = 0; i < selected.length; i++)
            nativeDefine(rows, String(rows.length), {
              __proto__: null,
              value: resolveRow(selected[i]!),
              writable: true,
              enumerable: true,
              configurable: true,
            } as PropertyDescriptor)
          return rows
        },
      }
    return findOriginalNpcAgendaTarget(targetHost)
  }
  const policy = () => {
    const value = current().runtimePolicy
    check(
      value.profile === 'source-npc-unimported-realtime-default-ai-v1' &&
        value.defaultAiEnabled === true &&
        value.combatActive === false,
      'fresh unimported realtime/default-AI policy changed',
    )
    return value
  }
  const host: OriginalNpcAgendaHost = {
    guard<T>(body: () => T): T {
      return timed('Other', () => {
        if (queries || physical) {
          nativeCredit = false
          nativePoisoned = true
          work.poisoned = true
          work.reentries++
        }
        check(!queries && !physical, 'agenda Host guard is nonreentrant')
        let queryOwner: AuthorityStaticReferenceQueries | null = null
        let pairingStart: ReturnType<typeof pairingDiagnostics> | null = null
        try {
          queryOwner = readAuthorityOriginalNpcRouteStaticQueries(route, draft)
          queries = queryOwner
          physical = captureAuthorityStaticReferenceRouteScope(queryOwner)
          // Pure copied scalars only; observation cannot replace a gameplay fault.
          try {
            pairingStart = apply(pairingDiagnostics, undefined, [queryOwner]) as ReturnType<typeof pairingDiagnostics>
          } catch {}
          return withAuthorityStaticReferenceRouteIdentityBorrow(queryOwner, physical, () => {
            const c = provider(current)
            check(c.owners.options.route === route, 'borrowed Static owner differs from the actual agenda Route')
            if (!flagsEnlisted)
              provider(() => {
                draft.enlist(
                  freeze({
                    preflightApply: reviewFlags,
                    apply: reviewFlags,
                    rollback() {},
                    publish() {
                      try {
                        reviewFlags()
                      } finally {
                        retireFlags()
                      }
                    },
                    discard: retireFlags,
                  }),
                )
                flagsEnlisted = true
              })
            if (isOriginalNpcAgendaNativeCallback(kernel, host, body)) {
              provider(() => assertAuthorityOriginalNpcAgendaNativeKernel(owner, expected, draft, kernel))
              check(
                isOriginalNpcAgendaNativeCallback(kernel, host, body),
                'native driver frame changed during physical opening',
              )
              nativeBody = body
              nativeCredit = false
              nativeDepth = 0
              work.nativeAdmitted = true
              return draft.guard(() => {
                try {
                  return apply(body, undefined, []) as T
                } catch (error) {
                  nativePoisoned = true
                  work.poisoned = true
                  throw error
                } finally {
                  nativeBody = null
                  nativeCredit = false
                  nativePoisoned = true
                }
              })
            }
            return draft.guard(body)
          })
        } catch (error) {
          nativePoisoned = true
          work.poisoned = true
          throw error
        } finally {
          work.closed = true
          nativeBody = null
          nativeCredit = false
          nativePoisoned = true
          try {
            if (physical && queryOwner) {
              if (pairingStart)
                try {
                  const end = apply(pairingDiagnostics, undefined, [queryOwner]) as ReturnType<
                    typeof pairingDiagnostics
                  >
                  work.pairingShared = end.shared - pairingStart.shared
                  work.pairingFallback = end.fallback - pairingStart.fallback
                  work.pairingFaults = end.faults - pairingStart.faults
                } catch {}
              disposeAuthorityStaticReferenceRouteScope(queryOwner, physical)
            }
          } finally {
            physical = null
            queries = null
            if (!flagsEnlisted) retireFlags()
          }
        }
      })
    },
    assertCurrent: () => {
      nativeCredit = false
      const previous = work.checking
      work.checking = 'explicit'
      try {
        assertCurrent()
      } finally {
        work.checking = previous
      }
    },
    dead: () =>
      observe('dead', () => {
        const c = current()
        return readAuthorityResourceActor(c.root.resources, c.actor, draft).life === 'dead'
      }),
    combatActive: () => observe('combatActive', () => policy().combatActive),
    nearestDistance: () =>
      observe('nearestDistance', () => {
        const c = current()
        if (c.actor.map !== c.root.player.map) return null
        const a = point(c.actor),
          p = point(c.root.player)
        return Math.max(Math.abs(a.low - p.low), Math.abs(a.high - p.high))
      }),
    heartbeat19: () =>
      observe('heartbeat19', () => {
        const c = current(),
          result = invokeAuthorityScriptsNpcAgendaHeartbeat(c.root.scripts, owner, expected, draft)
        recordAuthorityOriginalNpcAgendaHeartbeat(owner, expected, draft, result.scriptId, result.allowed)
        return result.allowed
      }),
    defaultAiEnabled: () => observe('defaultAiEnabled', () => policy().defaultAiEnabled),
    context: () =>
      observe('context', () => {
        const c = current(),
          critter = flags(c.actor, 'critter'),
          word = readNpcFlags()
        check(
          (critter & 0x4010) === 0 && (word & 1) === 0,
          'AAB00 reached a native danger/fleeing/combat-focus context',
        )
        return {
          actor: handle(c.actor),
          target: null,
          state: 0,
          action: 0,
          spell: 10000,
          category: -1,
          item: null,
          leader: actualLeader(),
          targetMode: -1,
        }
      }),
    preEquipment: context =>
      observe('preEquipment', () => {
        const c = current()
        if (readAuthorityResourceActor(c.root.resources, c.actor, draft).life === 'dead') return false
        if (!sleeping() && (flags(c.actor, 'base') & 0x102) !== 0) return false
        if (draft.objectIsOff(c.root.player.id)) return false
        if ((flags(c.actor, 'spell') & 0x10000) !== 0) return false
        // Native4C1110 is reaction slot0, including the real same-draft
        // dialogue close before SCR continuation. It is not dialogueTargetId.
        const talking = readOriginalSocialCurrentInterlocutor(c.social, c.actor.sourcePath, draft)
        if (talking !== null) {
          check(context.state === 0 || context.state === 3, 'non-idle current-interlocutor UI callback is not enrolled')
          return false
        }
        const critter = flags(c.actor, 'critter')
        check((critter & 0x40000) === 0, 'controlled native critter hooks are not enrolled')
        if (policy().combatActive) fail('native current combat-turn actor requires its genuine turn owner')
        if (readAuthorityOriginalNpcActorPriority(c.root.world, c.actor, draft) > 2) return false
        check((critter & 0x780) === 0, 'reached native Critter RNG-clear flag writer is not enrolled')
        check((critter & 0x20) === 0, 'reached native stunned timed-event branch is not enrolled')
        if (readAuthorityResourceActor(c.root.resources, c.actor, draft).life === 'unconscious') return false
        return (readNpcFlags() & 0x80000) === 0
      }),
    readNpcFlags: () => observe('readNpcFlags', readNpcFlags),
    maintain: (kind, target) =>
      observe('maintain', () => {
        check(target === null, 'native non-NULL equipment target is not enrolled')
        const c = current()
        maintainAuthorityOriginalNpcEquipment(c.equipment, c.actor.sourcePath, kind, null, draft)
      }),
    writeNpcFlags: (before, after) => observe('writeNpcFlags', () => writeNpcFlags(before, after)),
    postEquipment: () =>
      observe('postEquipment', () => {
        if ((readNpcFlags() & 0x1000000) !== 0)
          fail('reached native leader/SOURCE spell-pool cleanup branch requires its genuine writer')
        return true
      }),
    recovery: context =>
      observe('recovery', () => {
        const selected = (value: OriginalNpcAgendaHandle | null) => {
            const c = current(),
              actual = handle(c.actor)
            check(
              value !== null && value.low === actual.low && value.high === actual.high,
              'recovery target requires its genuine selected Source actor',
            )
            return c
          },
          resources = (value: OriginalNpcAgendaHandle | null) => {
            const c = selected(value)
            return readAuthorityResourceActor(c.root.resources, c.actor, draft)
          }
        return tryOriginalNpcRecovery(
          {
            guard: body => draft.guard(body),
            sleeping: value => {
              selected(value)
              return sleeping()
            },
            controlled: value => {
              const c = selected(value)
              return (flags(c.actor, 'critter') & 0x40000) !== 0
            },
            healingChance: () => fail('reached controlled recovery needs its original AI packet reader'),
            random: (minimum, maximum) => draft.random(minimum, maximum),
            critterFlags: value => flags(selected(value).actor, 'critter'),
            dead: value => resources(value).life === 'dead',
            currentHp: value => resources(value).hitPoints,
            maximumHp: value => resources(value).maxHitPoints,
            fatiguePercentage: value => {
              const state = resources(value)
              return originalNpcHpPercentage(state.fatiguePoints, state.maxFatigue)
            },
            poisonLevel: value => {
              const c = selected(value),
                poison = raw(r =>
                  number(
                    readAuthorityRawPlanningField(
                      r,
                      readAuthorityRawPlanningField(r, readAuthorityRawPlanningField(r, c.actor, 'critter'), 'stats'),
                      'poisonLevel',
                    ),
                  ),
                )
              // The admitted ordinary Source/effect profiles retain zero poison. A
              // positive level requires its actual effective poison/status owner.
              check(poison === 0, 'reached native poison recovery requires its effective status owner')
              return poison
            },
            healingItem: value => {
              const c = selected(value),
                r = c.root,
                item = findOriginalNpcRecoveryHealingItem(
                  { ...r, actor: c.actor, player: r.player, scripts: r.scripts.engine, metadata: c.metadata },
                  draft,
                )
              return item === null ? null : handle(item as unknown as AuthorityEntity)
            },
            healingItemStatus: (value, target, item) => {
              const c = selected(value)
              if (item === null) return 1
              const r = c.root,
                actual = findOriginalNpcRecoveryHealingItem(
                  { ...r, actor: c.actor, player: r.player, scripts: r.scripts.engine, metadata: c.metadata },
                  draft,
                )
              check(
                actual !== null &&
                  handle(actual as unknown as AuthorityEntity).low === item.low &&
                  handle(actual as unknown as AuthorityEntity).high === item.high,
                'actual selected healing item changed',
              )
              if (target === null) return 2
              selected(target)
              return (flags(c.actor, 'critter') & 0x20000004) !== 0 ? 2 : 0
            },
            trySpell: (_context, target, category) => {
              const c = selected(target),
                r = c.root
              return tryOriginalNpcRecoveryEmptySpellPool(
                { ...r, actor: c.actor, player: r.player, scripts: r.scripts.engine, metadata: c.metadata },
                draft,
                category,
              )
            },
            pcLeader: value => {
              selected(value)
              return actualLeader()
            },
            withFollowers: (value, body) => {
              const c = selected(value),
                ids = apply(followers, c.social, [c.actor.sourcePath, draft]) as readonly string[]
              check(ids.length === 0, 'reached party recovery requires actual follower processing')
              return body([])
            },
          },
          context,
        )
      }),
    consumables: () =>
      observe('consumables', () => {
        if (sleeping() || (flags(current().actor, 'critter') & 0x80) !== 0) return false
        check((readNpcFlags() & 0xe000000) === 0, 'reached native consumable/pickup action requires its genuine owner')
        return false
      }),
    targets: context =>
      observe('targets', () => {
        if (sleeping()) return
        check(context.state === 0, 'nonzero native target context is not enrolled')
        const target = findTarget()
        if (target !== null)
          fail('actual native threat selected; reached4ABC20/4AABE0 attack goals require their genuine owner')
      }),
    dispatch: context =>
      observe('dispatch', () => {
        const c = current()
        check(
          context.action === 0 && context.state === 0 && context.leader === null && (readNpcFlags() & 0x10000000) === 0,
          'reached native non-idle dispatch is not enrolled',
        )
        check(actualLeader() === null, 'actual leader dispatch is not enrolled')
        // B3F20 reads Controlled40000 before reaching its clear-control writer.
        check(
          (flags(c.actor, 'critter') & 0x40000) === 0,
          'native controlled-critter clear-control writer is not enrolled',
        )
        const waypoints = raw(r => {
          const list = readAuthorityRawPlanningField(r, readAuthorityRawPlanningField(r, c.actor, 'npc'), 'waypoints')
          return readAuthorityRawPlanningArray(r, readAuthorityRawPlanningField(r, list, 'waypoints'))
        })
        check(waypoints.length === 0, 'reached native waypoint index/goal writer is not enrolled')
        const at = () => point(c.actor),
          rows = atRows
        const moved = processOriginalNpcAgendaStandpoint({
          sleeping,
          objectFlags: () => flags(c.actor, 'base'),
          leader: actualLeader,
          hour: () => c.calendar.hour(),
          standpoint: kind => {
            const p = apply(standpoint, c.actorMetadata, [c.actor.sourcePath, kind, draft]) as readonly [number, number]
            return { low: p[1] >>> 0, high: p[0] >>> 0 }
          },
          storedMap: () => {
            return readAuthorityOriginalNpcAgendaStoredMap(owner, expected, draft)
          },
          currentMap: () => {
            const map = apply(currentNativeMap, c.root.references, [])
            check(map.mapId === c.root.map.id, 'actual native current map changed')
            return map.nativeMapId
          },
          location: at,
          readNpcFlags,
          writeNpcFlags,
          random: (min, max) => draft.random(min, max),
          bed: where => {
            const candidates = rows(where, 8)
            for (let i = 0; i < candidates.length; i++) {
              const row = candidates[i]!,
                aid = row.facts.currentArtId
              check(
                typeof aid === 'number' && Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff,
                'actual Scenery current ART word required',
              )
              if (aid >>> 28 === 4 && ((aid >>> 6) & 31) === 22)
                return freeze({ low: row.handle.low, high: row.handle.high })
            }
            return null
          },
          assignBed: () => fail('native bed assignment writer is not enrolled'),
          wake: () => fail('native wake goal is not enrolled'),
          wander: () => fail('native wander goal is not enrolled'),
          requestMoveNear: (where, operand) => {
            requestAuthorityOriginalNpcAgendaMove(c.root.world, c.actor, where, operand, draft)
          },
        })
        if (!moved) {
          check((npc().critterFlags2 & 2) === 0, 'native AutoAnimates goal is not enrolled')
          check(rows(at(), 0x18000).length < 2, 'native overlapping-actor PleaseMove goal is not enrolled')
        }
        if (!sleeping() && !policy().combatActive && draft.random(1, 100) === 1) {
          // A8F90 first tests45F730, then clamps the current PE-5 and acquires the
          // full native item query before its container fallback. Empty queries are
          // genuine current Ground evidence; no item or container is invented.
          if ((flags(c.actor, 'critter') & 0x2000800c) === 0) {
            const radius = originalNpcPerceptionRadius((stat(c.actor, 5) - 5) | 0),
              at = point(c.actor)
            check(
              at.low >= radius && at.high >= radius && at.low + radius <= 0xffffffff && at.high + radius <= 0xffffffff,
              'native pickup rectangle crosses unsupported tile boundary',
            )
            const first = { low: at.low - radius, high: at.high - radius },
              last = { low: at.low + radius, high: at.high + radius }
            // This logical cursor owns only the detached genuine Static rows. Native
            // linked-node/sector refcounts are not imported; the enclosing physical
            // scope remains guard-owned and closes in its existing finally path.
            const cursor = freeze({}),
              query = { rows: undefined as ReturnType<typeof rectangleRows> | undefined, index: 0, active: false }
            const picked = tryOriginalNpcAgendaLooseItemPickup<AuthorityEntity, object>({
              actor: c.actor,
              openLooseItems: () => {
                check(!query.active && !query.rows, 'one actual loose query required')
                query.rows = rectangleRows(first, last, 0x7fe0)
                query.active = true
                return cursor
              },
              nextLooseItem: token => {
                check(token === cursor && query.active && query.rows, 'actual open loose query required')
                return query.index < query.rows.length ? pickupRow(query.rows[query.index++]!, 'item').entity : null
              },
              itemFlags: item => provider(() => flags(item, 'item')),
              itemWorth: item =>
                provider(() =>
                  number(
                    readAuthorityRawPlanningField(
                      flagShape,
                      readAuthorityRawPlanningField(flagShape, item, 'item'),
                      'worth',
                    ),
                  ),
                ),
              checkInsertion: (item, actor, output) => {
                check(actor === c.actor && output === 0, 'native66510 item/actor/NULL output required')
                return provider(() => {
                  const itemPath = readAuthorityRawPlanningOwn(flagShape, item, 'sourcePath'),
                    actorPath = readAuthorityRawPlanningOwn(flagShape, actor, 'sourcePath')
                  check(
                    typeof itemPath === 'string' &&
                      itemPath.length > 0 &&
                      typeof actorPath === 'string' &&
                      actorPath.length > 0,
                    'native66510 canonical Source identity DATA required',
                  )
                  // Reuse actual Reference binding review after pinning both DATA paths.
                  // These are authority checks, not additional native selection gates.
                  handle(item)
                  handle(actor)
                  return probeAuthorityOriginalNpcEquipmentInsertion(c.equipment, itemPath, actorPath, draft)
                })
              },
              distance: (actor, item) => {
                check(actor === c.actor, 'actual pickup actor required')
                return provider(() => targetDistance(actor, item))
              },
              queuePickup: (actor, item) => {
                check(actor === c.actor, 'actual pickup actor required')
                return provider(() => requestAuthorityOriginalNpcPickup(c.root.world, actor, item, draft))
              },
              releaseLooseItems: token => {
                check(token === cursor && query.active, 'actual acquired loose query required')
                query.active = false
                query.rows = undefined
                query.index = 0
              },
            })
            // A8F90 releases the loose query after4356C0, before returning success
            // or acquiring its separate container fallback, including native false.
            check(!query.active && !query.rows, 'loose query must close before its continuation')
            if (picked) return
            const containers = rectangleRows(first, last, 4)
            for (let i = 0; i < containers.length; i++) {
              const container = pickupRow(containers[i]!, 'container')
              check(
                !originalNpcAgendaPickupContainerPassesPreliminaryFilter(container.prototypeId),
                'actual native pickup container prototype requires its full inventory/effect owner',
              )
            }
          }
        }
      }),
    far: () =>
      observe('far', () => {
        const c = current()
        if (!policy().combatActive && readAuthorityResourceActor(c.root.resources, c.actor, draft).life !== 'dead') {
          const clock = provider(() => apply(pumpClock, undefined, [c.owners.pump]))
          check(
            clock &&
              typeof clock.clockNative === 'number' &&
              Number.isSafeInteger(clock.clockNative) &&
              clock.clockNative >= 0,
            'actual shared animation clock required',
          )
          interruptAuthorityOriginalNpcRunQueue(c.owners.queue, clock.clockNative, draft)
        }
        // AD200 reads sector loaded state before AD4D0, but evaluates AD4D0 even
        // for a loaded sector. An actual maintained loaded Ground link proves the
        // positive sector branch. Missing links do not prove an unloaded sector.
        const row = provider(() => apply(groundRead, c.owners.options.ground, [handle(c.actor)])) as ReturnType<
            AuthoritySourceGroundOrder['read']
          >,
          loaded = row.loaded !== null
        const dead = readAuthorityResourceActor(c.root.resources, c.actor, draft).life === 'dead'
        if (!dead && !policy().combatActive)
          check(targetLeader(c.actor) === null, 'actual far follower catch-up/teleport writer is not enrolled')
        if (loaded) return 'reschedule'
        fail('actual unloaded sector/retirement state requires its genuine sector and removal owners')
      }),
  }
  apply(nativeWeakSet, diagnosticHosts, [host, work])
  return freeze(host)
}
