// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Flags from '../../shared/Flags'
import OriginalMerchantInventoryHost, {
  canProjectOriginalFixedNpcEquipmentSource,
  readOriginalOrdinaryInventorySourceFacts,
  readOriginalOrdinaryInventoryFootprint,
  readOriginalCapturedKeyInventoryFootprint,
} from './OriginalMerchantInventoryHost'
import { originalSocialActor, originalSocialIntCell } from '../dialogue/OriginalSocialCatalog'
import {
  checkOriginalInventoryInsertion,
  type OriginalInventoryInsertResult,
  type OriginalInventoryFootprint,
} from '../trade/OriginalInventoryGrid'
import { originalEncumbranceLevel } from '../../shared/character/OriginalEncumbrance'
import type { AuthorityServer } from './AuthorityServer'
import type {
  AuthorityOriginalNpcScriptMovementRoot,
  AuthorityOriginalNpcScriptMovementOwners,
} from './AuthorityOriginalNpcScriptMovement'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import type AuthorityItemLifecycle from './AuthorityItemLifecycle'
import OriginalConversationState from './OriginalConversationState'
import InventoryOwnership, {
  captureInventoryOriginalNpcEquipmentSelection,
  type InventoryOriginalNpcEquipmentSelection,
  removeInventoryOriginalNpcEquipment,
  insertInventoryOriginalNpcEquipment,
  readInventoryOriginalNpcEquipmentSpatialPlan,
} from './InventoryOwnership'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import type { Transaction } from './AuthorityTypes'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  readAuthorityOriginalNpcMotionInputs,
  withAuthorityOriginalNpcPickupCarryInputs,
} from './AuthorityOriginalNpcMotionInputs'
import { readAuthorityOriginalNpcCurrentAid } from './AuthorityOriginalNpcMotion'
import { assertOriginalNpcMotionRotationWord, type OriginalNpcMotionContent } from './OriginalNpcMotionContent'
import {
  readOriginalSocialNpcEquipmentDraftFlags,
  stageOriginalSocialNpcEquipmentFlags,
} from './OriginalConversationState'
import { assertAuthoritySourceSpellItemRemovalExcluded } from './AuthorityOriginalSpellRuns'
import { readAuthorityOriginalNpcActorPriority } from './AuthorityOriginalSpellWorld'
import {
  notifyAuthorityOriginalNpcRunEquipmentChanged,
  readAuthorityOriginalNpcPickupEffectOperand,
  reviewAuthorityOriginalNpcPickupEffectSupplier,
  notifyAuthorityOriginalNpcPickupInsertionCompleted,
  type AuthorityOriginalNpcPickupEffect,
} from './AuthorityOriginalNpcRunQueue'
import type AuthorityOriginalNpcRunQueue from './AuthorityOriginalNpcRunQueue'
import {
  maintainOriginalNpcEquipment,
  selectOriginalNpcEquipmentSlot,
  type NativeEquipmentHandle,
  type NativeEquipmentSlot,
  type OriginalNpcEquipmentSelectionHost,
} from './OriginalNpcEquipmentSelection'
import {
  captureOriginalNpcEquipmentFacts,
  originalNpcEquipmentSlot,
  originalNpcEquipmentNonweaponScore,
  originalNpcEquipmentEligibility,
  type OriginalNpcEquipmentFacts,
} from './OriginalNpcEquipmentFacts'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningRecord,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import AuthorityRuntimeReferences, {
  isAuthorityRuntimeReferenceAllocationTableMetadataCurrent,
} from './AuthorityRuntimeReferences'
import { readAuthorityResourceRevision } from './AuthorityResources'
import { composeOriginalNpcEquipmentBodyAid } from './OriginalNpcEquipmentFacts'
import type { OriginalNpcMovementSnapshot } from './OriginalNpcMovementCheckpoint'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type { AuthorityItemSpatialPlan, AuthorityItemSpatialOperation } from './AuthorityItemSpatialOperations'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  canProjectOriginalNpcEquipmentContent,
  type OriginalNpcEquipmentContent,
} from './OriginalNpcEquipmentContent'

// Development-only process configuration. Missing or non-1 values retain the
// fully validated legacy selector; a live world cannot change this choice.
const experimentalEquipmentProjection = process.env.OPENARCANUM_EXPERIMENTAL_NPC_EQUIPMENT_PROJECTION === '1'

export interface AuthorityOriginalNpcEquipmentExpected {
  readonly root: AuthorityOriginalNpcScriptMovementRoot
  readonly actor: AuthorityEntity
  readonly metadata: OriginalNpcEquipmentContent
}
export interface AuthorityOriginalNpcEquipmentEnrollment {
  readonly root: AuthorityOriginalNpcScriptMovementRoot
  readonly owners: AuthorityOriginalNpcScriptMovementOwners
  readonly social: OriginalConversationState
  readonly transactions: AuthorityItemTransactions
  readonly lifecycle: AuthorityItemLifecycle
  readonly metadata: OriginalNpcEquipmentContent
}
/** The defining Server creates this view from private startup rows. The shape
 * is descriptive; a structurally equal object cannot enroll an equipment role. */
export interface AuthorityOriginalNpcEquipmentServerContext {
  readonly root: AuthorityOriginalNpcScriptMovementRoot
  readonly rows: readonly Readonly<{
    actor: AuthorityEntity
    metadata: OriginalNpcEquipmentContent
    owners: AuthorityOriginalNpcScriptMovementOwners
    content: OriginalNpcMotionContent
  }>[]
  readonly social: OriginalConversationState
  readonly transactions: AuthorityItemTransactions
  readonly lifecycle: AuthorityItemLifecycle
  readonly spellRuns: import('./AuthorityOriginalSpellRuns').default
  readonly merchant: OriginalMerchantInventoryHost | null
  readonly restoreSnapshot: unknown
  readonly restoreTransaction: Transaction | null
  readonly restoreMovement: OriginalNpcMovementSnapshot | null
}
declare const pickupCompletionBrand: unique symbol
export interface AuthorityOriginalNpcEquipmentPickupCompletion {
  readonly [pickupCompletionBrand]: true
}
interface SelectionSourceFacts {
  readonly kind: 'original' | 'ordinary'
  readonly fields: Readonly<Record<string, unknown>>
  readonly facts: OriginalNpcEquipmentFacts
}
interface SelectionAcquisition {
  readonly inventory: InventoryOriginalNpcEquipmentSelection
  readonly sources: Map<ItemEntity, SelectionSourceFacts>
  observe<T>(body: () => T): T
}
interface EquipmentOperationProjection {
  readonly inventory: InventoryOriginalNpcEquipmentSelection
  readonly sources: ReadonlyMap<ItemEntity, SelectionSourceFacts>
  readonly handles: ReadonlyMap<ItemEntity, NativeEquipmentHandle>
  readonly byHandle: ReadonlyMap<string, ItemEntity>
  readonly actorSpell: Readonly<{ ok: true; value: number } | { ok: false; fault: unknown }>
  review(): void
  reviewProviders(): void
  dispose(reason?: 'end' | 'effect' | 'provider'): void
}
interface InsertionProof {
  actor: AuthorityEntity
  item: ItemEntity
  location: number
  phase: 'checked' | 'inserting' | 'inserted'
  oldTier: number | null
}
interface PickupExecution {
  readonly expected: AuthorityOriginalNpcEquipmentExpected
  readonly queue: AuthorityOriginalNpcRunQueue
  readonly permit: AuthorityOriginalNpcPickupEffect
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly item: WeakRef<AuthorityEntity>
  readonly itemId: string
}
let pickupServerExecute: typeof import('./AuthorityServer').performAuthorityOriginalNpcPickupEffect | undefined
const pickupInsertionGet = Map.prototype.get,
  pickupCompletionBrandHas = WeakSet.prototype.has,
  pickupCompletionDraftHas = Set.prototype.has,
  pickupCompletionDeref = WeakRef.prototype.deref
function pickupCompletionLive<T extends object>(ref: WeakRef<T>): T | undefined {
  return apply(pickupCompletionDeref, ref, []) as T | undefined
}
declare const restoreIdentity: unique symbol
export interface AuthorityOriginalNpcEquipmentOwnershipRestore {
  readonly [restoreIdentity]: true
}
interface Restore {
  readonly snapshot: unknown
  readonly rows: readonly Readonly<{ item: ItemEntity; holder: AuthorityEntity; location: number }>[]
  binding?: Readonly<{
    world: AuthorityOriginalSpellWorld
    generation: AuthorityOriginalSourceRestoreGeneration
    transaction: Transaction
    proof: object
  }>
}
const freeze = Object.freeze,
  apply = Reflect.apply,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  rootKeys = [
    'manager',
    'map',
    'player',
    'scripts',
    'resources',
    'references',
    'world',
    'ownership',
    'catalog',
    'sources',
  ] as const
const brand = new WeakSet<object>()
const nativeItem = InventoryOwnership.prototype.isNativeItem,
  assertDraft = ScriptEngine.prototype.assertDraft,
  validateInventory = InventoryOwnership.prototype.validateCurrent,
  inventoryOwner = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  identityFlags = InventoryOwnership.prototype.itemFlagsForIdentity,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve
const merchantItemSpellSource = OriginalMerchantInventoryHost.prototype.itemSpellSource,
  merchantWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorld
const equipmentSourceDefine = Object.defineProperty,
  equipmentSourceIterator = Array.prototype[Symbol.iterator],
  equipmentSourceIteratorKey = Symbol.iterator,
  EquipmentSourceAggregateError = AggregateError
const selectionFreeGlobals = {
    global: globalThis,
    Object,
    Array,
    Map,
    Set,
    WeakMap,
    WeakSet,
    WeakRef,
    Reflect,
    JSON,
    Number,
    Math,
    Buffer,
    String,
    Promise,
    Function,
    Symbol,
    Error,
    TypeError,
    AggregateError,
    isNaN,
    isFinite,
  },
  selectionDescriptor = Object.getOwnPropertyDescriptor,
  selectionPrototype = Object.getPrototypeOf,
  selectionGlobalBufferDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'Buffer'),
  selectionArraySpeciesKey = Symbol.species,
  selectionArraySpeciesDescriptor = Object.getOwnPropertyDescriptor(Array, Symbol.species),
  SelectionMap = Map,
  selectionMapGet = Map.prototype.get,
  selectionMapSet = Map.prototype.set,
  selectionMapClear = Map.prototype.clear,
  selectionReferenceRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  selectionArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  selectionMapIteratorPrototype = Object.getPrototypeOf(new Map()[Symbol.iterator]()),
  selectionSetIteratorPrototype = Object.getPrototypeOf(new Set()[Symbol.iterator]()),
  selectionIntrinsicRows: readonly (readonly [object, PropertyKey, unknown])[] = Object.freeze([
    [globalThis, 'JSON', JSON],
    [globalThis, 'Error', Error],
    [globalThis, 'TypeError', TypeError],
    [globalThis, 'AggregateError', AggregateError],
    [globalThis, 'Function', Function],
    [Function.prototype, 'call', Function.prototype.call],
    [Function.prototype, 'apply', Function.prototype.apply],
    [globalThis, 'Symbol', Symbol],
    [globalThis, 'String', String],
    [globalThis, 'Promise', Promise],
    [Promise, 'resolve', Promise.resolve],
    [Object, 'assign', Object.assign],
    [globalThis, 'Array', Array],
    [globalThis, 'structuredClone', structuredClone],
    [globalThis, 'Map', Map],
    [globalThis, 'Set', Set],
    [globalThis, 'WeakMap', WeakMap],
    [globalThis, 'WeakSet', WeakSet],
    [globalThis, 'WeakRef', WeakRef],
    [globalThis, 'Object', Object],
    [globalThis, 'Reflect', Reflect],
    [globalThis, 'Number', Number],
    [globalThis, 'Math', Math],
    [Object, 'freeze', Object.freeze],
    [Object, 'getOwnPropertyDescriptor', Object.getOwnPropertyDescriptor],
    [Object, 'getPrototypeOf', Object.getPrototypeOf],
    [String.prototype, 'toLowerCase', String.prototype.toLowerCase],
    [String.prototype, 'slice', String.prototype.slice],
    [Object, 'is', Object.is],
    [Object, 'values', Object.values],
    [Object, 'fromEntries', Object.fromEntries],
    [Object, 'keys', Object.keys],
    [Object, 'entries', Object.entries],
    [Object, 'hasOwn', Object.hasOwn],
    [Object, 'isFrozen', Object.isFrozen],
    [Reflect, 'apply', Reflect.apply],
    [Reflect, 'get', Reflect.get],
    [Reflect, 'ownKeys', Reflect.ownKeys],
    [Number, 'isInteger', Number.isInteger],
    [Number, 'isSafeInteger', Number.isSafeInteger],
    [globalThis, 'isNaN', isNaN],
    [globalThis, 'isFinite', isFinite],
    [Math, 'round', Math.round],
    [Math, 'floor', Math.floor],
    [Math, 'imul', Math.imul],
    [Math, 'trunc', Math.trunc],
    [Array, 'from', Array.from],
    [Array.prototype, 'constructor', Array],
    [Array.prototype, 'flatMap', Array.prototype.flatMap],
    [Array, 'isArray', Array.isArray],
    [Array.prototype, 'push', Array.prototype.push],
    [Array.prototype, 'includes', Array.prototype.includes],
    [Array.prototype, 'sort', Array.prototype.sort],
    [Array.prototype, 'map', Array.prototype.map],
    [Array.prototype, 'find', Array.prototype.find],
    [Array.prototype, 'filter', Array.prototype.filter],
    [Array.prototype, 'some', Array.prototype.some],
    [Array.prototype, 'every', Array.prototype.every],
    [Array.prototype, Symbol.iterator, Array.prototype[Symbol.iterator]],
    [Map.prototype, 'get', Map.prototype.get],
    [Map.prototype, 'set', Map.prototype.set],
    [Map.prototype, 'values', Map.prototype.values],
    [Map.prototype, 'keys', Map.prototype.keys],
    [Map.prototype, 'delete', Map.prototype.delete],
    [Map.prototype, 'entries', Map.prototype.entries],
    [Map.prototype, 'has', Map.prototype.has],
    [Map.prototype, 'forEach', Map.prototype.forEach],
    [Map.prototype, Symbol.iterator, Map.prototype[Symbol.iterator]],
    [WeakMap.prototype, 'get', WeakMap.prototype.get],
    [WeakMap.prototype, 'has', WeakMap.prototype.has],
    [WeakSet.prototype, 'has', WeakSet.prototype.has],
    [Flags.prototype, 'has', Flags.prototype.has],
    [Flags.prototype, 'hasAny', Flags.prototype.hasAny],
    [Flags.prototype, 'toPlainObject', Flags.prototype.toPlainObject],
    [Flags.prototype, Symbol.iterator, Flags.prototype[Symbol.iterator]],
    [Set.prototype, Symbol.iterator, Set.prototype[Symbol.iterator]],
    [Set.prototype, 'keys', Set.prototype.keys],
    [Set.prototype, 'entries', Set.prototype.entries],
    [Set.prototype, 'values', Set.prototype.values],
    [Set.prototype, 'delete', Set.prototype.delete],
    [Set.prototype, 'has', Set.prototype.has],
    [Set.prototype, 'add', Set.prototype.add],
    [Set.prototype, 'clear', Set.prototype.clear],
    [Set.prototype, 'forEach', Set.prototype.forEach],
    [Map.prototype, 'clear', Map.prototype.clear],
    [types, 'isProxy', types.isProxy],
    [WeakRef.prototype, 'deref', WeakRef.prototype.deref],
    [Buffer, 'from', Buffer.from],
    [Buffer.prototype, 'readInt32LE', Buffer.prototype.readInt32LE],
    [JSON, 'stringify', JSON.stringify],
  ])
const selectionIteratorRows: readonly (readonly [object, PropertyKey, unknown])[] = Object.freeze(
  [selectionArrayIteratorPrototype, selectionMapIteratorPrototype, selectionSetIteratorPrototype].flatMap(prototype =>
    ['next', Symbol.iterator, 'return'].map(key =>
      Object.freeze([prototype, key, Reflect.get(prototype, key)] as const),
    ),
  ),
)
function selectionIntrinsicValue(object: object, key: PropertyKey): Readonly<{ value: unknown }> | null {
  let current: object | null = object
  for (let depth = 0; current && depth < 8; depth++, current = selectionPrototype(current)) {
    if (types.isProxy(current)) return null
    const d = selectionDescriptor(current, key)
    if (d) return hasOwn(d, 'value') ? { value: d.value } : null
  }
  return current === null ? { value: undefined } : null
}
function selectionDefaultsCurrent(): boolean {
  // Node24 retains its native global Buffer accessor after reads. Pin this
  // one descriptor before the existing consumed free-binding identity check;
  // an unknown replacement must decline without invoking its getter/setter.
  const expectedBuffer = selectionGlobalBufferDescriptor,
    currentBuffer = selectionDescriptor(selectionFreeGlobals.global, 'Buffer')
  if (
    !expectedBuffer ||
    !currentBuffer ||
    currentBuffer.enumerable !== expectedBuffer.enumerable ||
    currentBuffer.configurable !== expectedBuffer.configurable ||
    hasOwn(currentBuffer, 'value') !== hasOwn(expectedBuffer, 'value')
  )
    return false
  if (hasOwn(expectedBuffer, 'value')) {
    if (currentBuffer.value !== expectedBuffer.value || currentBuffer.writable !== expectedBuffer.writable) return false
  } else if (currentBuffer.get !== expectedBuffer.get || currentBuffer.set !== expectedBuffer.set) return false
  // Census uses native filter on a generated array; its constructor/species
  // dispatch must stay exact before the callback-free close consumes it.
  const expectedSpecies = selectionArraySpeciesDescriptor,
    currentSpecies = selectionDescriptor(selectionFreeGlobals.Array, selectionArraySpeciesKey)
  if (
    !expectedSpecies ||
    !currentSpecies ||
    currentSpecies.enumerable !== expectedSpecies.enumerable ||
    currentSpecies.configurable !== expectedSpecies.configurable ||
    hasOwn(currentSpecies, 'value') !== hasOwn(expectedSpecies, 'value')
  )
    return false
  if (hasOwn(expectedSpecies, 'value')) {
    if (currentSpecies.value !== expectedSpecies.value || currentSpecies.writable !== expectedSpecies.writable)
      return false
  } else if (currentSpecies.get !== expectedSpecies.get || currentSpecies.set !== expectedSpecies.set) return false
  for (let index = 0; index < selectionIntrinsicRows.length; index++) {
    const row = selectionIntrinsicRows[index]!,
      d = selectionDescriptor(row[0], row[1])
    if (!d || !hasOwn(d, 'value') || d.value !== row[2]) return false
  }
  const f = selectionFreeGlobals
  if (
    globalThis !== f.global ||
    Object !== f.Object ||
    Array !== f.Array ||
    Map !== f.Map ||
    Set !== f.Set ||
    WeakMap !== f.WeakMap ||
    WeakSet !== f.WeakSet ||
    WeakRef !== f.WeakRef ||
    Reflect !== f.Reflect ||
    JSON !== f.JSON ||
    Number !== f.Number ||
    Math !== f.Math ||
    Buffer !== f.Buffer ||
    String !== f.String ||
    Promise !== f.Promise ||
    Function !== f.Function ||
    Symbol !== f.Symbol ||
    Error !== f.Error ||
    TypeError !== f.TypeError ||
    AggregateError !== f.AggregateError ||
    isNaN !== f.isNaN ||
    isFinite !== f.isFinite
  )
    return false
  for (let index = 0; index < selectionIteratorRows.length; index++) {
    const row = selectionIteratorRows[index]!,
      value = selectionIntrinsicValue(row[0], row[1])
    if (!value || value.value !== row[2]) return false
  }
  return (
    selectionPrototype(Object.prototype) === null &&
    selectionDescriptor(Object.prototype, 'then') === undefined &&
    selectionDescriptor(Object.prototype, 'toJSON') === undefined &&
    selectionDescriptor(Array.prototype, 'toJSON') === undefined
  )
}
const selectionKey = (handle: NativeEquipmentHandle) => `${handle.high}:${handle.low}`
function equipmentSourceFaults(first: unknown, second: unknown): AggregateError {
  const values = [first, second]
  equipmentSourceDefine(values, equipmentSourceIteratorKey, {
    __proto__: null,
    value: equipmentSourceIterator,
  } as PropertyDescriptor)
  return new EquipmentSourceAggregateError(
    values,
    'Equipment Source provider and current ordinary item DATA close failed',
  )
}
const markCheckWield = OriginalConversationState.prototype.stageNpcCheckWield
const flagNames = new Map<string, readonly string[]>()
function names(field: string): readonly string[] {
  const old = flagNames.get(field)
  if (old) return old
  const result: string[] = []
  for (let i = 0; i < 32; i++) {
    try {
      const name = projectOriginalFlags(field, (2 ** i) | 0)[0]
      check(name, 'one native flag name required')
      result.push(name)
    } catch (error) {
      if (i === 0) throw error
      break
    }
  }
  const value = freeze(result)
  flagNames.set(field, value)
  return value
}
function number(value: unknown, label: string): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'native signed field required: ' + label,
  )
  return value
}
/** Invocation-local complete raw projection read. The genuine loader's Flags
 * and points use captured DATA readers; arbitrary accessors never execute. */
function rawProjection(
  recipe: AuthorityRawPlanningData,
  actual: unknown,
  expected: unknown,
  component: string,
  key: string,
): void {
  if (Array.isArray(expected)) {
    if (key === 'flags') {
      const field =
          component === 'Base' ? 'FLAGS' : component === 'Visual' ? 'BLIT_FLAGS' : component.toUpperCase() + '_FLAGS',
        word = readAuthorityRawPlanningFlags(recipe, actual, names(field))
      const projected = projectOriginalFlags(field, word | 0)
      check(
        projected.length === expected.length && projected.every((name, i) => name === expected[i]),
        'current raw flags differ: ' + component,
      )
      return
    }
    if (expected.length === 2 && expected.every(n => typeof n === 'number')) {
      const point = readAuthorityRawPlanningPoint(recipe, actual)
      check(point[0] === expected[0] && point[1] === expected[1], 'current raw point differs')
      return
    }
    const rows = readAuthorityRawPlanningArray(recipe, actual)
    check(rows.length === expected.length, 'current raw array differs')
    for (let i = 0; i < rows.length; i++) rawProjection(recipe, rows[i], expected[i], component, String(i))
    return
  }
  if (expected && typeof expected === 'object') {
    for (const [name, value] of Object.entries(expected))
      rawProjection(recipe, readAuthorityRawPlanningField(recipe, actual, name), value, component, name)
    return
  }
  check(actual === expected, 'current raw field differs: ' + component + '.' + key)
}
let contextReader: typeof import('./AuthorityServer').readAuthorityOriginalNpcEquipmentServerContext | undefined
let worldRestoreReader:
  | typeof import('./AuthorityOriginalSpellWorld').assertAuthorityOriginalNpcEquipmentWorldRestore
  | undefined
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC equipment: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NPC_EQUIPMENT' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function own(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !types.isProxy(value), 'own DATA record required')
  const d = descriptor(value, key)
  check(d && hasOwn(d, 'value'), 'own DATA field required: ' + String(key))
  return d.value
}
function expectedTuple(value: AuthorityOriginalNpcEquipmentExpected): AuthorityOriginalNpcEquipmentExpected {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && Reflect.ownKeys(value).length === 3,
    'exact equipment tuple required',
  )
  return {
    root: own(value, 'root') as AuthorityOriginalNpcScriptMovementRoot,
    actor: own(value, 'actor') as AuthorityEntity,
    metadata: own(value, 'metadata') as OriginalNpcEquipmentContent,
  }
}
function context(
  server: AuthorityServer,
  owner: AuthorityOriginalNpcEquipment | null,
): AuthorityOriginalNpcEquipmentServerContext {
  const read = (contextReader ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .readAuthorityOriginalNpcEquipmentServerContext)
  return read(server, owner)
}
/** Retains actual Source factories, rather than accepting a profile, resolver,
 * callback or DTO as permission to alter ordinary NPC equipment. This identity
 * reader deliberately does not call Input/Ownership semantic readers: those
 * owners use it to authenticate their own private roles without recursion. */
const insertionWeakGet = WeakMap.prototype.get,
  insertionMapEach = Map.prototype.forEach,
  maintenanceWeakSet = WeakMap.prototype.set,
  maintenanceWeakDelete = WeakMap.prototype.delete,
  maintenancePlan = readInventoryOriginalNpcEquipmentSpatialPlan,
  MaintenanceWeakRef = WeakRef,
  maintenanceDeref = WeakRef.prototype.deref,
  maintenanceDefine = Object.defineProperty
export default class AuthorityOriginalNpcEquipment {
  #server: WeakRef<AuthorityServer> | null
  readonly #root: WeakRef<AuthorityOriginalNpcScriptMovementRoot>
  readonly #engine: WeakRef<ScriptEngine>
  readonly #rows: readonly Readonly<{
    actor: WeakRef<AuthorityEntity>
    metadata: OriginalNpcEquipmentContent
    owners: WeakRef<AuthorityOriginalNpcScriptMovementOwners>
    content: WeakRef<OriginalNpcMotionContent>
  }>[]
  readonly #transactions: WeakRef<AuthorityItemTransactions>
  readonly #lifecycle: WeakRef<AuthorityItemLifecycle>
  readonly #spellRuns: WeakRef<import('./AuthorityOriginalSpellRuns').default>
  readonly #merchant: WeakRef<OriginalMerchantInventoryHost> | null
  readonly #drafts = new WeakSet<ScriptTransactionDraft>()
  readonly #openDrafts = new Set<ScriptTransactionDraft>()
  readonly #insertions = new WeakMap<ScriptTransactionDraft, Map<string, InsertionProof>>()
  readonly #maintenancePlans = new WeakMap<
    ScriptTransactionDraft,
    { nonce: object; rows: { actor: WeakRef<AuthorityEntity>; operation: AuthorityItemSpatialOperation }[] }
  >()
  #pickupExecution: PickupExecution | null = null
  #pickupCompletion: Readonly<{
    token: AuthorityOriginalNpcEquipmentPickupCompletion
    execution: PickupExecution
    proof: InsertionProof
    location: number
  }> | null = null
  readonly #completionTail = freeze({ profile: 'fresh-headless-601f0-null-v1', callback: null } as const)
  #busy = false
  readonly #restores = new Map<AuthorityOriginalNpcEquipmentOwnershipRestore, Restore>()
  constructor(server: AuthorityServer) {
    const current = context(server, null)
    check(current.rows.length > 0, 'complete ready Source roster required')
    this.#server = new WeakRef(server)
    this.#root = new WeakRef(current.root)
    this.#engine = new WeakRef(current.root.scripts.engine)
    this.#rows = freeze(
      current.rows.map(row =>
        freeze({
          actor: new WeakRef(row.actor),
          metadata: row.metadata,
          owners: new WeakRef(row.owners),
          content: new WeakRef(row.content),
        }),
      ),
    )
    this.#transactions = new WeakRef(current.transactions)
    this.#lifecycle = new WeakRef(current.lifecycle)
    this.#spellRuns = new WeakRef(current.spellRuns)
    this.#merchant = current.merchant ? new WeakRef(current.merchant) : null
    brand.add(this)
  }
  #current(): AuthorityOriginalNpcEquipmentServerContext {
    check(brand.has(this), 'disposed or foreign equipment owner')
    const server = this.#server?.deref()
    check(server, 'Source equipment Server expired')
    const current = context(server, this)
    check(
      current.root === this.#root.deref() &&
        current.root.scripts.engine === this.#engine.deref() &&
        current.rows.length === this.#rows.length &&
        current.transactions === this.#transactions.deref() &&
        current.lifecycle === this.#lifecycle.deref() &&
        current.spellRuns === this.#spellRuns.deref() &&
        current.merchant === (this.#merchant?.deref() ?? null),
      'Source equipment root/roster/services replaced',
    )
    for (let i = 0; i < this.#rows.length; i++) {
      const old = this.#rows[i]!,
        row = current.rows[i]!
      check(
        row.actor === old.actor.deref() &&
          row.metadata === old.metadata &&
          row.owners === old.owners.deref() &&
          row.content === old.content.deref(),
        'Source equipment factory replaced',
      )
      for (const key of rootKeys)
        check(row.owners.options[key] === current.root[key], 'Source equipment row has a foreign root')
      check(
        row.owners.options.actor === row.actor && row.owners.options.social === current.social,
        'Source equipment actor/social owner replaced',
      )
    }
    return current
  }
  readEnrollment(expected: AuthorityOriginalNpcEquipmentExpected): AuthorityOriginalNpcEquipmentEnrollment {
    return this.#enrollment(expected)
  }
  #enrollment(expected: AuthorityOriginalNpcEquipmentExpected): AuthorityOriginalNpcEquipmentEnrollment {
    const tuple = expectedTuple(expected),
      current = this.#current()
    check(tuple.root === current.root, 'equipment enrollment has a foreign root')
    const found = current.rows.filter(row => row.actor === tuple.actor && row.metadata === tuple.metadata)
    check(found.length === 1, 'equipment enrollment is not an actual ready Source row')
    assertOriginalNpcEquipmentContent(tuple.metadata, {
      sources: current.root.sources,
      manager: current.root.manager,
      map: current.root.map,
      actor: tuple.actor,
    })
    // Close after Source document/allocation providers, without entering any
    // semantic Input or inventory validation from this identity-only API.
    const closing = this.#current()
    check(closing.root === current.root, 'equipment root changed during enrollment')
    return freeze({
      root: current.root,
      owners: found[0]!.owners,
      social: current.social,
      transactions: current.transactions,
      lifecycle: current.lifecycle,
      metadata: tuple.metadata,
    })
  }
  #item(
    expected: AuthorityOriginalNpcEquipmentExpected,
    item: ItemEntity,
    draft?: ScriptTransactionDraft,
    acquisition?: SelectionAcquisition,
  ): OriginalNpcEquipmentFacts {
    const enrollment = acquisition ? acquisition.observe(() => this.#enrollment(expected)) : this.#enrollment(expected),
      r = enrollment.root,
      source = acquisition
        ? acquisition.observe(() => readOriginalNpcEquipmentItem(expected.metadata, item))
        : readOriginalNpcEquipmentItem(expected.metadata, item)
    if (!source) return this.#ordinaryItem(expected, item, draft, acquisition)

    if (acquisition) acquisition.inventory.review()
    else apply(validateInventory, r.ownership, [])
    const live = (
        acquisition
          ? acquisition.observe(() => apply(itemView, r.ownership, [item.sourcePath]))
          : apply(itemView, r.ownership, [item.sourcePath])
      ) as ReturnType<InventoryOwnership['itemView']>,
      candidate = (
        acquisition
          ? acquisition.observe(() => apply(itemView, r.ownership, [item.sourcePath, draft]))
          : apply(itemView, r.ownership, [item.sourcePath, draft])
      ) as ReturnType<InventoryOwnership['itemView']>
    check(
      live?.entity === item &&
        candidate?.entity === item &&
        !live.destroyed &&
        !candidate.destroyed &&
        live.parent === expected.actor.sourcePath &&
        candidate.parent === expected.actor.sourcePath,
      'equipment item left its actual original holder',
    )
    const shape = createAuthorityRawPlanningData()
    try {
      // The genuine content owner supplies a detached, recursively frozen Source
      // template. Only the root and Item overlay below are written; all nested
      // fields remain read-only inputs to the complete fresh Raw projection.
      const raw = { ...source.raw },
        component = readAuthorityRawPlanningField(shape, item, 'item'),
        flags = readAuthorityRawPlanningField(shape, component, 'flags'),
        actualFlags = readAuthorityRawPlanningFlags(shape, flags, names('ITEM_FLAGS')),
        original = apply(identityFlags, r.ownership, [item]) as readonly string[]
      const rawItem = raw.Item
      check(rawItem && typeof rawItem === 'object' && !Array.isArray(rawItem), 'original item projection required')
      const originalFlags = (rawItem as Record<string, unknown>).flags
      check(
        Array.isArray(originalFlags) &&
          originalFlags.length === original.length &&
          originalFlags.every((name, i) => name === original[i]),
        'original item flag identities differ from Source',
      )
      raw.Item = {
        ...rawItem,
        parent: live.parent,
        invLocation: live.invLocation,
        flags: [...projectOriginalFlags('ITEM_FLAGS', actualFlags | 0)],
      }
      for (const [componentName, value] of Object.entries(raw))
        rawProjection(
          shape,
          readAuthorityRawPlanningField(shape, item, componentName[0]!.toLowerCase() + componentName.slice(1)),
          value,
          componentName,
          '',
        )
      const fields = source.fields,
        field = (name: string) => number(fields[name], name),
        facts = captureOriginalNpcEquipmentFacts({
          typeId: source.typeId,
          currentAid: field('CURRENT_AID') >>> 0,
          inventoryAid: source.nativeInventoryAid,
          itemFlags: actualFlags,
          genericFlags: source.typeId === 14 ? field('GENERIC_FLAGS') >>> 0 : 0,
          complexity: field('ITEM_MAGIC_TECH_COMPLEXITY'),
          worth: field('ITEM_WORTH'),
        })
      if (acquisition) {
        acquisition.observe(() => this.#enrollment(expected))
        acquisition.inventory.review()
        apply(selectionMapSet, acquisition.sources, [
          item,
          freeze({ kind: 'original' as const, fields: source.fields, facts }),
        ])
      } else {
        this.#enrollment(expected)
        apply(validateInventory, r.ownership, [])
      }
      assertAuthorityRawPlanningData(shape)
      return facts
    } finally {
      disposeAuthorityRawPlanningData(shape)
    }
  }
  /** Newly acquired ordinary items retain their real Merchant fixed/birth
   * Source proof. Do not pretend they were born in this NPC's original list or
   * reapply that list's old LOCATION. The old original-item branch stays exact. */
  #ordinaryItem(
    expected: AuthorityOriginalNpcEquipmentExpected,
    item: ItemEntity,
    draft?: ScriptTransactionDraft,
    acquisition?: SelectionAcquisition,
  ): OriginalNpcEquipmentFacts {
    const enrollment = acquisition ? acquisition.observe(() => this.#enrollment(expected)) : this.#enrollment(expected),
      r = enrollment.root,
      merchant = this.#merchant?.deref()
    check(merchant, 'new ordinary equipment facts require the actual same-world inventory Source host')
    if (acquisition) acquisition.observe(() => apply(merchantWorld, merchant, [r.ownership]))
    else apply(merchantWorld, merchant, [r.ownership])
    const shape = createAuthorityRawPlanningData(),
      field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(shape, object, key)
    const observed = <T>(body: () => T): T => {
      assertAuthorityRawPlanningData(shape)
      let value: T | undefined,
        failed = false,
        fault: unknown
      try {
        value = acquisition ? acquisition.observe(body) : body()
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        assertAuthorityRawPlanningData(shape)
      } catch (error) {
        if (failed) throw equipmentSourceFaults(fault, error)
        throw error
      }
      if (failed) throw fault
      return value as T
    }
    try {
      const base = field(item, 'base'),
        part = field(item, 'item'),
        type = field(base, 'type'),
        visual = field(item, 'visual'),
        current = field(field(visual, 'classes'), 'current')
      check(
        type === 'Food' || type === 'Generic' || type === 'Written',
        'new equipment item has no admitted ordinary Source family',
      )
      field(item, 'manager')
      field(item, 'map')
      field(item, 'id')
      field(item, 'sourcePath')
      field(base, 'prototype')
      readAuthorityRawPlanningFlags(shape, field(base, 'flags'), names('FLAGS'))
      readAuthorityRawPlanningPoint(shape, field(base, 'location'))
      readAuthorityRawPlanningPoint(shape, field(base, 'offset'))
      field(part, 'parent')
      field(part, 'invLocation')
      field(part, 'worth')
      field(part, 'magicTechComplexity')
      field(part, 'weight')
      field(part, 'magicWeightAdj')
      const itemFlags = readAuthorityRawPlanningFlags(shape, field(part, 'flags'), names('ITEM_FLAGS'))
      // Current ART rawId is an actual Source selector; retain every selector
      // DATA field so the Source callback cannot hide an intermediate rewrite.
      readAuthorityRawPlanningRecord(shape, current)
      if (type === 'Generic')
        readAuthorityRawPlanningFlags(shape, field(field(item, 'generic'), 'flags'), names('GENERIC_FLAGS'))
      observed(() => (acquisition ? acquisition.inventory.review() : apply(validateInventory, r.ownership, [])))
      const live = observed(() => apply(itemView, r.ownership, [item.sourcePath])) as ReturnType<
          InventoryOwnership['itemView']
        >,
        candidate = observed(() => apply(itemView, r.ownership, [item.sourcePath, draft])) as ReturnType<
          InventoryOwnership['itemView']
        >
      check(
        live?.entity === item &&
          candidate?.entity === item &&
          !live.destroyed &&
          !candidate.destroyed &&
          live.parent === expected.actor.sourcePath &&
          candidate.parent === expected.actor.sourcePath,
        'new ordinary equipment item left the actual holder',
      )
      const token = observed(() => apply(merchantItemSpellSource, merchant, [item, undefined, observed]))
      check(token, 'ordinary item lacks a genuine current Source proof')
      const source = observed(() => readOriginalOrdinaryInventorySourceFacts(token, item, r.ownership, observed))
      const fields = source.fields,
        native = (name: string) => number(fields[name], name),
        facts = captureOriginalNpcEquipmentFacts({
          typeId: type === 'Food' ? 9 : type === 'Written' ? 13 : 14,
          currentAid: native('CURRENT_AID') >>> 0,
          inventoryAid: source.inventoryAid,
          itemFlags,
          genericFlags: type === 'Generic' ? native('GENERIC_FLAGS') >>> 0 : 0,
          complexity: native('ITEM_MAGIC_TECH_COMPLEXITY'),
          worth: native('ITEM_WORTH'),
        })
      observed(() => this.#enrollment(expected))
      observed(() => (acquisition ? acquisition.inventory.review() : apply(validateInventory, r.ownership, [])))
      assertAuthorityRawPlanningData(shape)
      if (acquisition)
        apply(selectionMapSet, acquisition.sources, [
          item,
          freeze({ kind: 'ordinary' as const, fields: source.fields, facts }),
        ])
      return facts
    } finally {
      disposeAuthorityRawPlanningData(shape)
    }
  }
  #selection(
    expected: AuthorityOriginalNpcEquipmentExpected,
    draft: ScriptTransactionDraft,
  ): EquipmentOperationProjection | null {
    if (!experimentalEquipmentProjection) return null
    if (!selectionDefaultsCurrent()) return null
    const r = expected.root,
      resourceRevision = readAuthorityResourceRevision(r.resources),
      referenceRevision = apply(selectionReferenceRevision, r.references, [])
    let acquired: InventoryOriginalNpcEquipmentSelection | null = null,
      failed = false,
      fault: unknown
    try {
      acquired = captureInventoryOriginalNpcEquipmentSelection(r.ownership, this, expected, draft)
    } catch (error) {
      failed = true
      fault = error
    }
    // The semantic census itself runs real Source suppliers. Its entire acquire
    // is bracketed by full Reference/History and Resource checks, even on throw.
    const record = (error: unknown) => {
      if (failed) fault = equipmentSourceFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    try {
      check(
        apply(selectionReferenceRevision, r.references, []) === referenceRevision,
        'selection acquisition Reference epoch changed',
      )
    } catch (error) {
      record(error)
    }
    try {
      acquired?.review()
    } catch (error) {
      record(error)
    }
    try {
      check(
        readAuthorityResourceRevision(r.resources) === resourceRevision,
        'selection acquisition Resource epoch changed',
      )
    } catch (error) {
      record(error)
    }
    if (failed) {
      acquired?.dispose()
      throw fault
    }
    if (!acquired) return null
    const inventory = acquired
    let active = true
    const sources = new SelectionMap<ItemEntity, SelectionSourceFacts>(),
      handles = new SelectionMap<ItemEntity, NativeEquipmentHandle>(),
      byHandle = new SelectionMap<string, ItemEntity>(),
      selected: ItemEntity[] = [],
      ordinary: ItemEntity[] = []
    const merchant = this.#merchant?.deref()
    if (!isAuthorityRuntimeReferenceAllocationTableMetadataCurrent(r.references, referenceRevision)) {
      try {
        inventory.review()
      } finally {
        inventory.dispose()
      }
      return null
    }
    const review = () => {
      check(
        active &&
          selectionDefaultsCurrent() &&
          isAuthorityRuntimeReferenceAllocationTableMetadataCurrent(r.references, referenceRevision),
        'selection intrinsic, Reference table or lifetime changed',
      )
      inventory.review()
      check(
        canProjectOriginalNpcEquipmentContent(expected.metadata, selected),
        'selection original allocation closure changed',
      )
      for (let index = 0; index < ordinary.length; index++)
        check(
          merchant && canProjectOriginalFixedNpcEquipmentSource(merchant, ordinary[index]!, r.ownership),
          'selection ordinary allocation closure changed',
        )
      check(readAuthorityResourceRevision(r.resources) === resourceRevision, 'selection Resource epoch changed')
      inventory.review()
    }
    const reviewProviders = () => {
      let failed = false,
        fault: unknown
      const record = (error: unknown) => {
        if (failed) fault = equipmentSourceFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        review()
      } catch (error) {
        record(error)
      }
      try {
        check(
          apply(selectionReferenceRevision, r.references, []) === referenceRevision,
          'selection Reference allocation epoch changed',
        )
      } catch (error) {
        record(error)
      }
      try {
        inventory.review()
      } catch (error) {
        record(error)
      }
      try {
        check(readAuthorityResourceRevision(r.resources) === resourceRevision, 'selection Resource epoch changed')
      } catch (error) {
        record(error)
      }
      try {
        review()
      } catch (error) {
        record(error)
      }
      if (failed) throw fault
    }
    const dispose = (reason: 'end' | 'effect' | 'provider' = 'end') => {
      if (!active) return
      active = false
      inventory.dispose(reason)
      apply(selectionMapClear, sources, [])
      apply(selectionMapClear, handles, [])
      apply(selectionMapClear, byHandle, [])
    }
    const observe = <T>(body: () => T): T => {
      reviewProviders()
      let value: T | undefined,
        failed = false,
        fault: unknown
      try {
        value = body()
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        reviewProviders()
      } catch (error) {
        if (failed) throw equipmentSourceFaults(fault, error)
        throw error
      }
      if (failed) throw fault
      return value as T
    }
    try {
      for (let index = 0; index < inventory.rows.length; index++) selected.push(inventory.rows[index]!.entity)
      if (!canProjectOriginalNpcEquipmentContent(expected.metadata, selected)) {
        inventory.review()
        dispose()
        return null
      }
      for (let index = 0; index < selected.length; index++) {
        const item = selected[index]!,
          source = observe(() => readOriginalNpcEquipmentItem(expected.metadata, item))
        if (!source) {
          if (!merchant || !canProjectOriginalFixedNpcEquipmentSource(merchant, item, r.ownership)) {
            review()
            dispose()
            return null
          }
          ordinary.push(item)
        }
      }
      const acquisition: SelectionAcquisition = { inventory, sources, observe }
      for (let index = 0; index < inventory.rows.length; index++) {
        const item = inventory.rows[index]!.entity
        this.#item(expected, item, draft, acquisition)
        const h = observe(() => apply(handleFor, r.references, [item]) as NativeEquipmentHandle | null)
        check(h, 'selection item has no current native handle')
        const resolved = observe(
          () => apply(resolve, r.references, [h]) as ReturnType<AuthorityRuntimeReferences['resolve']>,
        )
        check(resolved?.entity === item, 'selection native handle changed')
        const key = selectionKey(h)
        check(!apply(selectionMapGet, byHandle, [key]), 'selection native handle duplicated')
        apply(selectionMapSet, handles, [item, freeze({ low: h.low, high: h.high })])
        apply(selectionMapSet, byHandle, [key, item])
      }
      const recipe = createAuthorityRawPlanningData()
      let actorSpell: EquipmentOperationProjection['actorSpell']
      // Freeze the semantic result, including an unsupported field fault. An
      // empty inventory never reaches464D20 and must not reject that unused read.
      // The actor's underlying current fields were already fenced before providers.
      try {
        actorSpell = freeze({
          ok: true as const,
          value: readAuthorityRawPlanningFlags(
            recipe,
            readAuthorityRawPlanningField(
              recipe,
              readAuthorityRawPlanningField(recipe, expected.actor, 'spell'),
              'flags',
            ),
            names('SPELL_FLAGS'),
          ),
        })
        assertAuthorityRawPlanningData(recipe)
      } catch (fault) {
        actorSpell = freeze({ ok: false as const, fault })
      } finally {
        disposeAuthorityRawPlanningData(recipe)
      }
      review()
      reviewProviders()
      return freeze({ inventory, sources, handles, byHandle, actorSpell, review, reviewProviders, dispose })
    } catch (error) {
      dispose()
      throw error
    }
  }

  #holdDraft(draft: ScriptTransactionDraft): void {
    if (this.#openDrafts.has(draft)) return
    check(
      this.#openDrafts.size === 0 && this.#restores.size === 0,
      'finish the current equipment transaction before starting another',
    )
    this.#openDrafts.add(draft)
    try {
      draft.enlist(AuthorityOriginalNpcEquipment.#draftReceipt(new WeakRef(this), new WeakRef(draft)))
    } catch (error) {
      this.#openDrafts.delete(draft)
      this.#insertions.delete(draft)
      throw error
    }
  }
  /** A retained terminal receipt holds no strong Draft/Engine/World. The
   * active owner's Set keeps its actual Draft alive until publication/discard. */
  static #draftReceipt(owner: WeakRef<AuthorityOriginalNpcEquipment>, weakDraft: WeakRef<ScriptTransactionDraft>) {
    const live = () => {
      const self = owner.deref(),
        draft = weakDraft.deref()
      check(self && draft && brand.has(self) && self.#openDrafts.has(draft), 'equipment transaction owner expired')
      return self
    }
    const release = () => {
      const self = owner.deref(),
        draft = weakDraft.deref()
      if (self && draft) {
        self.#openDrafts.delete(draft)
        self.#insertions.delete(draft)
        apply(maintenanceWeakDelete, self.#maintenancePlans, [draft])
      }
    }
    const ready = () => {
      const self = live(),
        draft = weakDraft.deref()
      check(draft, 'equipment draft expired')
      self.#current()
      self.#assertInsertionCompletion(draft)
    }
    return freeze({
      preflightApply: ready,
      apply: ready,
      rollback: () => {
        live()
      },
      publish: release,
      discard: release,
    })
  }

  #assertInsertionCompletion(draft: ScriptTransactionDraft): void {
    const pending = apply(insertionWeakGet, this.#insertions, [draft]) as
      | Map<string, { phase: 'checked' | 'inserting' | 'inserted' }>
      | undefined
    if (pending)
      apply(insertionMapEach, pending, [
        (proof: { phase: 'checked' | 'inserting' | 'inserted' }) =>
          check(proof.phase === 'checked', 'NPC native insertion completion was omitted'),
      ])
  }
  /** Fresh66510 with a retained location for the existing transfer path.
   * Keep its later45F820 same-tier admission and private checked proof. */
  checkInsertion(itemId: string, actorId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertResult {
    return this.#checkInsertion(itemId, actorId, draft, true)
  }
  /** A8F90 calls66510 with NULL location output. Compute the same native
   * carrying/metadata/grid result, but retain no chosen cell or effect proof.
   * Later45F820 encumbrance effects do not belong to this eligibility read. */
  probeInsertion(
    itemId: string,
    actorId: string,
    draft: ScriptTransactionDraft,
  ): OriginalInventoryInsertResult['code'] {
    return this.#checkInsertion(itemId, actorId, draft, false).code
  }
  #checkInsertion(
    itemId: string,
    actorId: string,
    draft: ScriptTransactionDraft,
    reserve: boolean,
  ): OriginalInventoryInsertResult {
    const current = this.#current(),
      r = current.root
    apply(assertDraft, r.scripts.engine, [draft])
    return draft.guard(() => {
      check(!this.#busy, 'NPC insertion metadata is nonreentrant')
      if (reserve) this.#holdDraft(draft)
      this.#busy = true
      try {
        const row = current.rows.find(value => value.actor.sourcePath === actorId || value.actor.id === actorId)
        check(row, 'NPC insertion recipient is not an actual declared Source actor')
        const actor = row.actor,
          expected = { root: r, actor, metadata: row.metadata },
          enrollment = this.#enrollment(expected),
          options = enrollment.owners.options,
          incoming = apply(itemView, r.ownership, [itemId, draft]) as ReturnType<InventoryOwnership['itemView']>
        check(
          incoming && !incoming.destroyed && incoming.entity.sourcePath === itemId,
          'NPC insertion requires the actual current incoming item',
        )
        const item = incoming.entity,
          type = item.base.type
        check(
          type === 'Food' || type === 'Generic' || type === 'Written',
          'NPC insertion supports only proved ordinary Food/Generic/Written',
        )
        return withAuthorityOriginalNpcPickupCarryInputs(options.inputs, actor, item, draft, ports => {
          const review = ports.review
          const selected = () => {
            this.#enrollment(expected)
            const view = apply(inventoryOwner, r.ownership, [actor.sourcePath, draft]) as ReturnType<
              InventoryOwnership['inventoryOwnerView']
            >
            check(
              view.entity === actor && view.inventoryIndex === view.entries.length && view.entries.length <= 1024,
              'NPC insertion owner/count changed',
            )
            return view
          }
          const actualItem = (id: string) => {
            const view = apply(itemView, r.ownership, [id, draft]) as ReturnType<InventoryOwnership['itemView']>
            check(view && !view.destroyed && view.entity.sourcePath === id, 'NPC insertion item disappeared')
            return view
          }
          const merchant = () => {
            const owner = this.#merchant?.deref()
            check(owner, 'NPC inventory ART requires its actual same-world Source host')
            apply(merchantWorld, owner, [r.ownership])
            return owner
          }
          const ordinarySource = (entity: ItemEntity) => {
            const owner = merchant(),
              token = apply(merchantItemSpellSource, owner, [entity, undefined, review])
            check(token, 'ordinary inventory ART/source declaration is missing for ' + entity.sourcePath)
            return { token, source: readOriginalOrdinaryInventorySourceFacts(token, entity, r.ownership, review) }
          }
          const footprint = (entity: ItemEntity): OriginalInventoryFootprint => {
            if (entity.base.type === 'Key')
              return readOriginalCapturedKeyInventoryFootprint(merchant(), entity, r.ownership, review)
            check(
              entity.base.type === 'Food' || entity.base.type === 'Generic' || entity.base.type === 'Written',
              'reached held inventory ART family needs its actual declaration: ' +
                entity.base.type +
                ' ' +
                entity.sourcePath,
            )
            const source = ordinarySource(entity)
            return readOriginalOrdinaryInventoryFootprint(source.token, entity, r.ownership, review)
          }
          let weight: number | undefined, incomingWeight: number | undefined, capacity: number | undefined
          const unsupported = (): never => fail('reached NPC insertion family/stack continuation is not implemented')
          const outcome = checkOriginalInventoryInsertion({
            itemId,
            itemType: type,
            holderType: 'Npc',
            keyRingPresent: unsupported,
            readCurrentWeight: () => (weight = ports.readCurrentWeight()),
            readIncomingWeight: () => (incomingWeight = ports.readIncomingWeight()),
            readCarryCapacity: () => (capacity = ports.readCarryCapacity()),
            readMagicTechComplexity: () =>
              review(() =>
                number(
                  ordinarySource(actualItem(itemId).entity).source.fields.ITEM_MAGIC_TECH_COMPLEXITY,
                  'ITEM_MAGIC_TECH_COMPLEXITY',
                ),
              ),
            // Native NPC background is0; this branch is reached only after the real
            // declared Npc/World/Input join, never from a caller-selected type DTO.
            readBackgroundId: () =>
              review(() => {
                selected()
                return 0
              }),
            findMatchingStack: unsupported,
            readEntries: () =>
              review(() => {
                const inventory = selected(),
                  entries = inventory.entries.map((entry, index) => {
                    const view = actualItem(entry.id)
                    check(
                      entry.slot === index && view.parent === actor.sourcePath && view.projectedInventory,
                      'NPC grid requires its complete dense reciprocal current list',
                    )
                    const entity = view.entity,
                      location = view.invLocation
                    return freeze({
                      id: entry.id,
                      inventoryLocation: location,
                      footprint: () =>
                        review(() => {
                          selected()
                          const now = actualItem(entry.id)
                          check(
                            now.entity === entity &&
                              now.parent === actor.sourcePath &&
                              now.projectedInventory &&
                              now.invLocation === location,
                            'NPC grid entry changed before inventory ART read',
                          )
                          return footprint(entity)
                        }),
                    })
                  })
                return freeze(entries)
              }),
            readIncomingFootprint: () =>
              review(() => {
                selected()
                const now = actualItem(itemId)
                check(now.entity === item, 'incoming NPC item allocation changed')
                return footprint(item)
              }),
          })
          if (reserve && outcome.code === 0) {
            check(
              weight !== undefined && incomingWeight !== undefined && capacity !== undefined,
              'complete carrying operands required for successful NPC insertion',
            )
            check(
              originalEncumbranceLevel(weight, capacity) ===
                originalEncumbranceLevel(weight + incomingWeight, capacity),
              'NPC insertion encumbrance transition needs its native speed/effect owner',
            )
          }
          review(() => this.#enrollment(expected))
          if (reserve && outcome.code === 0) {
            let pending = this.#insertions.get(draft)
            if (!pending) {
              pending = new Map()
              this.#insertions.set(draft, pending)
            }
            check(!pending.has(itemId), 'finish the earlier checked NPC insertion for this item')
            pending.set(itemId, { actor, item, location: outcome.inventoryLocation, phase: 'checked', oldTier: null })
          }
          return outcome
        })
      } finally {
        this.#busy = false
      }
    })
  }

  /** Actual66640 boundary. Get4/Remove28 may have changed inventory since66510,
   * so45F790 is read here immediately before the sole writer, not replayed
   * from an earlier carrying DTO. This owner supports only45F820's unchanged
   * tier fast return; its effect/speed/UI transition remains a refusal. */
  reviewInsertion(
    phase: 'before' | 'after',
    itemId: string,
    actorId: string,
    location: number,
    draft: ScriptTransactionDraft,
  ): void {
    const current = this.#current(),
      r = current.root
    apply(assertDraft, r.scripts.engine, [draft])
    return draft.guard(() => {
      check(!this.#busy, 'NPC insertion completion is nonreentrant')
      this.#busy = true
      try {
        check(phase === 'before' || phase === 'after', 'unknown NPC insertion boundary')
        const pending = this.#insertions.get(draft),
          proof = pending?.get(itemId),
          row = current.rows.find(value => value.actor.sourcePath === actorId || value.actor.id === actorId)
        check(
          proof && row && proof.actor === row.actor && proof.location === location && this.#openDrafts.has(draft),
          'NPC insertion has no matching current private checker proof',
        )
        const expected = { root: r, actor: row.actor, metadata: row.metadata },
          enrollment = this.#enrollment(expected),
          view = apply(itemView, r.ownership, [itemId, draft]) as ReturnType<InventoryOwnership['itemView']>
        check(view && !view.destroyed && view.entity === proof.item, 'NPC insertion item allocation changed')
        if (phase === 'before') {
          check(
            proof.phase === 'checked' &&
              (view.parent === null || (view.parent === row.actor.sourcePath && view.projectedInventory)),
            'NPC insertion pre-link state changed',
          )
          check(
            !(
              apply(inventoryOwner, r.ownership, [row.actor.sourcePath, draft]) as ReturnType<
                InventoryOwnership['inventoryOwnerView']
              >
            ).entries.some(entry => entry.id === itemId),
            'NPC insertion item was already linked before the sole writer',
          )
          proof.oldTier = readAuthorityOriginalNpcMotionInputs(
            enrollment.owners.options.inputs,
            row.actor,
            draft,
          ).encumbrance
          proof.phase = 'inserting'
        } else {
          check(
            proof.phase === 'inserting' &&
              proof.oldTier !== null &&
              view.parent === row.actor.sourcePath &&
              view.projectedInventory &&
              view.invLocation === location,
            'NPC insertion did not install its exact reciprocal list location',
          )
          check(
            readAuthorityOriginalNpcMotionInputs(enrollment.owners.options.inputs, row.actor, draft).encumbrance ===
              proof.oldTier,
            'NPC insertion changed encumbrance tier; native45F820 speed/effect transition is unsupported',
          )
          proof.phase = 'inserted'
        }
      } finally {
        this.#busy = false
      }
    })
  }

  /** Called only by the once-enrolled actual Queue16:0 invocation. Reuse the
   * real Server weak owner; no user-supplied transfer callback is installed. */
  executePickupEffect(
    expected: AuthorityOriginalNpcEquipmentExpected,
    queue: AuthorityOriginalNpcRunQueue,
    permit: AuthorityOriginalNpcPickupEffect,
    draft: ScriptTransactionDraft,
  ): 0 | 1 {
    check(
      !this.#pickupExecution && !this.#pickupCompletion && !this.#busy,
      'pickup Equipment invocation is nonreentrant',
    )
    const enrollment = this.#enrollment(expected),
      view = readAuthorityOriginalNpcPickupEffectOperand(queue, this, permit, draft)
    check(
      enrollment.owners.queue === queue &&
        view.actor === enrollment.owners.options.actor &&
        view.actorId === view.actor.sourcePath,
      'pickup effect requires the actual enrolled Queue/actor',
    )
    const server = this.#server?.deref()
    check(server, 'actual pickup Server expired')
    const execution = {
      expected: freeze({ root: expected.root, actor: expected.actor, metadata: expected.metadata }),
      queue,
      permit,
      draft: new WeakRef(draft),
      item: new WeakRef(view.item),
      itemId: view.itemId,
    }
    this.#pickupExecution = execution
    try {
      const perform = (pickupServerExecute ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
        .performAuthorityOriginalNpcPickupEffect)
      const result = reviewAuthorityOriginalNpcPickupEffectSupplier(queue, this, permit, draft, () =>
        perform(server, this, queue, permit, draft),
      )
      check(result === 0 || result === 1, 'actual native Server pickup result required')
      return result
    } finally {
      this.#pickupCompletion = null
      if (this.#pickupExecution === execution) this.#pickupExecution = null
    }
  }
  /** Callback-free private completion read. The exact token exists ONLY
   * inside completeInsertion after its genuine inserted+CheckWield reviews. */
  readPickupCompletion(
    expected: AuthorityOriginalNpcEquipmentExpected,
    queue: AuthorityOriginalNpcRunQueue,
    permit: AuthorityOriginalNpcPickupEffect,
    token: AuthorityOriginalNpcEquipmentPickupCompletion,
    draft: ScriptTransactionDraft,
  ): Readonly<{ actor: AuthorityEntity; item: ItemEntity; location: number }> {
    const execution = this.#pickupExecution,
      completion = this.#pickupCompletion
    check(
      apply(pickupCompletionBrandHas, brand, [this]) &&
        this.#busy &&
        execution &&
        completion &&
        completion.token === token &&
        completion.execution === execution &&
        execution.queue === queue &&
        execution.permit === permit &&
        pickupCompletionLive(execution.draft) === draft &&
        execution.expected.root === expected.root &&
        execution.expected.actor === expected.actor &&
        execution.expected.metadata === expected.metadata,
      'foreign, copied, expired or premature pickup insertion completion',
    )
    const pending = apply(insertionWeakGet, this.#insertions, [draft]) as Map<string, InsertionProof> | undefined,
      proof = pending && (apply(pickupInsertionGet, pending, [execution.itemId]) as InsertionProof | undefined)
    check(
      proof &&
        proof === completion.proof &&
        proof.phase === 'inserted' &&
        proof.actor === expected.actor &&
        proof.item === pickupCompletionLive(execution.item) &&
        proof.location === completion.location &&
        apply(pickupCompletionDraftHas, this.#openDrafts, [draft]),
      'pickup completion left its actual private inserted proof',
    )
    return freeze({ actor: proof.actor, item: proof.item, location: proof.location })
  }

  /** Native66640 calls66D60 AFTER CheckWield and BEFORE Insert21. Keep
   * the actual completed checker/link proof until that exact boundary. Existing
   * Queue owner supports idle and7/55; an executing step/goal16 must refuse
   * until its same-Work completion owner exists, never silently omit slot80. */
  completeInsertion(itemId: string, actorId: string, location: number, draft: ScriptTransactionDraft): void {
    const current = this.#current(),
      r = current.root
    apply(assertDraft, r.scripts.engine, [draft])
    return draft.guard(() => {
      check(!this.#busy, 'NPC insertion notification is nonreentrant')
      this.#busy = true
      try {
        const pending = this.#insertions.get(draft),
          proof = pending?.get(itemId),
          row = current.rows.find(value => value.actor.sourcePath === actorId || value.actor.id === actorId)
        check(
          proof &&
            row &&
            proof.phase === 'inserted' &&
            proof.actor === row.actor &&
            proof.location === location &&
            this.#openDrafts.has(draft),
          'NPC completion has no actual completed insertion proof',
        )
        const expected = { root: r, actor: row.actor, metadata: row.metadata },
          enrollment = this.#enrollment(expected),
          view = apply(itemView, r.ownership, [itemId, draft]) as ReturnType<InventoryOwnership['itemView']>
        check(
          view &&
            !view.destroyed &&
            view.entity === proof.item &&
            view.parent === row.actor.sourcePath &&
            view.projectedInventory &&
            view.invLocation === location,
          'NPC completion lost its exact inserted allocation',
        )
        check(
          (readOriginalSocialNpcEquipmentDraftFlags(enrollment.social, this, expected, draft).npcFlags & 0x40) !== 0,
          'NPC completion requires genuine draft CheckWield before66D60',
        )
        const execution = this.#pickupExecution
        if (execution) {
          check(
            execution.queue === enrollment.owners.queue &&
              execution.draft.deref() === draft &&
              execution.item.deref() === proof.item &&
              execution.itemId === itemId &&
              !this.#pickupCompletion,
            'actual goal16 insertion execution differs',
          )
          const token = freeze({}) as AuthorityOriginalNpcEquipmentPickupCompletion
          this.#pickupCompletion = freeze({ token, execution, proof, location })
          try {
            notifyAuthorityOriginalNpcPickupInsertionCompleted(
              enrollment.owners.queue,
              this,
              expected,
              execution.permit,
              token,
              draft,
            )
          } finally {
            this.#pickupCompletion = null
          }
        } else notifyAuthorityOriginalNpcRunEquipmentChanged(enrollment.owners.queue, this, expected, draft)
        //66D60's controlled-only605D0 branch is unreachable for this actual
        //Source NPC/retained PC pair; derive inequality from genuine current handles.
        const holder = apply(handleFor, r.references, [row.actor]) as NativeEquipmentHandle | null,
          controlled = apply(handleFor, r.references, [r.player]) as NativeEquipmentHandle | null
        check(
          row.actor !== r.player &&
            holder &&
            controlled &&
            (holder.low !== controlled.low || holder.high !== controlled.high),
          'controlled-holder insertion UI continuation is unsupported',
        )
        //601F0 only conditionally calls005E8660. Its later retail callback is
        //unknown. Accepted PE proves a fresh zero pointer; this explicit owned
        //headless policy has NO setter/import or native callback registration.
        check(
          this.#completionTail.profile === 'fresh-headless-601f0-null-v1' && this.#completionTail.callback === null,
          'legacy601F0 callback domain is unsupported',
        )
        // This authenticates Server's existing ItemCandidate + passive Queue80
        // composition; it grants neither Motion nor an executing goal16 callback.
        this.#drafts.add(draft)
        pending!.delete(itemId)
      } finally {
        this.#busy = false
      }
    })
  }

  /** Actual nine-slot kernel plus reached native effects. Source MT-AI facts
   * are deliberately uncached: same-Draft planner receipts reject changed
   * inventory prefixes, and later queries recompute from committed ownership.
   * Body/weapon ART changes, occupied-slot unequip and nonempty spell/light
   * continuations remain explicit atomic refusals until their writers exist. */
  maintain(actorId: string, kind: 'all' | 'weapon', targetId: string | null, draft: ScriptTransactionDraft): boolean {
    const current = this.#current(),
      r = current.root
    apply(assertDraft, r.scripts.engine, [draft])
    return draft.guard(() => {
      check(!this.#busy, 'equipment maintenance is nonreentrant')
      this.#holdDraft(draft)
      this.#busy = true
      try {
        const row = current.rows.find(row => row.actor.sourcePath === actorId || row.actor.id === actorId)
        check(row, 'equipment actor is not an actual ready Source row')
        const actor = row.actor,
          expected = { root: r, actor, metadata: row.metadata },
          enrollment = this.#enrollment(expected),
          options = enrollment.owners.options
        check(kind === 'all' || kind === 'weapon', 'unknown equipment sweep')
        const reading = () => readAuthorityOriginalNpcMotionInputs(options.inputs, actor, draft)
        check(reading().life === 'conscious', 'equipment maintenance requires its actual conscious noncombat NPC')
        const priority = readAuthorityOriginalNpcActorPriority(r.world, actor, draft)
        if (priority > 2) return false
        const actorHandle = apply(handleFor, r.references, [actor]) as NativeEquipmentHandle | null
        check(actorHandle, 'equipment actor has no current native handle')
        const sameHandle = (a: NativeEquipmentHandle, b: NativeEquipmentHandle) => a.low === b.low && a.high === b.high
        const requireActor = (who: NativeEquipmentHandle) =>
          check(sameHandle(who, actorHandle), 'foreign native equipment actor')
        const itemWithFacts = (
          handle: NativeEquipmentHandle,
        ): Readonly<{ item: ItemEntity; facts: OriginalNpcEquipmentFacts }> => {
          const actual = apply(resolve, r.references, [handle]) as ReturnType<AuthorityRuntimeReferences['resolve']>,
            item = actual?.entity as ItemEntity | undefined
          check(item, 'foreign equipment item handle')
          return { item, facts: this.#item(expected, item, draft) }
        }
        const itemFor = (handle: NativeEquipmentHandle): ItemEntity => itemWithFacts(handle).item
        const handle = (item: ItemEntity): NativeEquipmentHandle => {
          const h = apply(handleFor, r.references, [item]) as NativeEquipmentHandle | null
          check(h, 'equipment item has no current native handle')
          const actual = apply(resolve, r.references, [h]) as ReturnType<AuthorityRuntimeReferences['resolve']>
          check(actual?.entity === item, 'equipment item Reference allocation changed')
          return h
        }
        const inventory = () => {
          this.#enrollment(expected)
          apply(validateInventory, r.ownership, [])
          return apply(inventoryOwner, r.ownership, [actor.sourcePath, draft]) as ReturnType<
            InventoryOwnership['inventoryOwnerView']
          >
        }
        const slotItem = (slot: NativeEquipmentSlot): ItemEntity | null => {
          const found: ItemEntity[] = []
          for (const entry of inventory().entries) {
            const view = apply(itemView, r.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
            check(
              view && !view.destroyed && view.parent === actor.sourcePath && view.entity,
              'equipment inventory member disappeared',
            )
            this.#item(expected, view.entity, draft)
            if (view.invLocation === slot) found.push(view.entity)
          }
          check(found.length <= 1, 'duplicate native worn slot')
          return found[0] ?? null
        }
        let projection: EquipmentOperationProjection | null = null
        const actorFlags = () => {
          const recipe = createAuthorityRawPlanningData()
          try {
            const word = readAuthorityRawPlanningFlags(
              recipe,
              readAuthorityRawPlanningField(recipe, readAuthorityRawPlanningField(recipe, actor, 'spell'), 'flags'),
              names('SPELL_FLAGS'),
            )
            assertAuthorityRawPlanningData(recipe)
            return word
          } finally {
            disposeAuthorityRawPlanningData(recipe)
          }
        }
        const sourceNumber = (item: ItemEntity, name: string) => {
          this.#item(expected, item, draft)
          const source = readOriginalNpcEquipmentItem(row.metadata, item)
          check(
            source,
            'new ordinary equipment Source field operation is not implemented: ' + name + ' ' + item.sourcePath,
          )
          return number(source.fields[name], name)
        }
        const currentAid = () => {
          const aid = readAuthorityOriginalNpcCurrentAid(options.motion, actor)
          check(aid !== null, 'actual NPC current AID is unavailable')
          return aid
        }
        const stat = (index: number) => {
          reading()
          const cell = originalSocialIntCell(
            originalSocialActor(r.catalog, actor.sourcePath),
            'CRITTER_STAT_BASE_IDX',
            index,
          )
          check(cell.kind === 'value', 'native stat cell required')
          return cell.value
        }
        const endProjection = (reason: 'end' | 'effect' | 'provider') => {
          const held = projection
          if (!held) return
          projection = null
          try {
            held.review()
          } finally {
            held.dispose(reason)
          }
        }
        const projectedSource = (item: ItemEntity) => {
          const source =
            projection && (apply(selectionMapGet, projection.sources, [item]) as SelectionSourceFacts | undefined)
          check(source, 'selection item is outside the captured operation')
          return source
        }
        const eligible = (item: ItemEntity, slot: NativeEquipmentSlot) => {
          // The closed native scalar path consumes only this operation's detached
          // facts. Reached external ART/current-AID providers end it at that exact
          // port, and close the old fence AFTER the provider before discarding it.
          let facts: OriginalNpcEquipmentFacts | undefined
          const itemFacts = () =>
            projection ? projectedSource(item).facts : (facts ??= this.#item(expected, item, draft))
          const provider = <T>(body: () => T): T => {
            facts = undefined
            const held = projection
            projection = null
            let value: T | undefined,
              failed = false,
              fault: unknown
            try {
              held?.reviewProviders()
              value = body()
            } catch (error) {
              failed = true
              fault = error
            }
            try {
              held?.reviewProviders()
            } catch (error) {
              if (failed) throw equipmentSourceFaults(fault, error)
              throw error
            } finally {
              held?.dispose('provider')
              facts = undefined
            }
            if (failed) throw fault
            return value as T
          }
          const projectedNumber = (name: string) => {
            const source = projectedSource(item)
            check(
              source.kind === 'original',
              'new ordinary equipment Source field operation is not implemented: ' + name + ' ' + item.sourcePath,
            )
            return number(source.fields[name], name)
          }
          const projectedStat = (index: number) => {
            check(projection, 'selection image expired')
            const cell = originalSocialIntCell(
              originalSocialActor(r.catalog, actor.sourcePath),
              'CRITTER_STAT_BASE_IDX',
              index,
            )
            check(cell.kind === 'value', 'native stat cell required')
            return cell.value
          }
          return originalNpcEquipmentEligibility(
            {
              actorSpellFlags: () => {
                if (!projection) return provider(actorFlags)
                const result = projection.actorSpell
                if (!result.ok) throw result.fault
                return result.value
              },
              itemComplexity: () => itemFacts().complexity,
              actorComplexityCode: () => provider(() => fail('positive-complexity actor query is not implemented')),
              itemCurrentAid: () => itemFacts().currentAid,
              itemSlot: () => originalNpcEquipmentSlot(itemFacts()),
              itemType: () => itemFacts().typeId,
              itemArmorFlags: () =>
                projection ? projectedNumber('ARMOR_FLAGS') : provider(() => sourceNumber(item, 'ARMOR_FLAGS')),
              actorRace: () => (projection ? projectedStat(27) : provider(() => stat(27))),
              actorGender: () => (projection ? projectedStat(26) : provider(() => stat(26))),
              actorCurrentAid: () => provider(currentAid),
              itemUseAidFragment: () =>
                projection
                  ? projectedNumber('ITEM_USE_AID_FRAGMENT')
                  : provider(() => sourceNumber(item, 'ITEM_USE_AID_FRAGMENT')),
              artValidity: aid =>
                provider(() => {
                  check(aid === currentAid(), 'equipment would change the NPC ART family')
                  assertOriginalNpcMotionRotationWord(row.content, aid)
                  return 0
                }),
            },
            slot,
          )
        }
        const notify = (point: 21 | 24 | 25 | 28, item: ItemEntity) => {
          this.#item(expected, item, draft)
          const attachmentId = item.sourcePath + '#' + point,
            binding = draft.attachmentBinding(attachmentId)
          if (binding)
            draft.invoke({
              scriptId: binding.scriptId,
              attachmentId,
              attachmentPoint: point,
              triggererId: actor.sourcePath,
              attacheeId: item.sourcePath,
              extraId: null,
              playerId: r.player.id,
            })
          this.#item(expected, item, draft)
        }
        const noSpells = (item: ItemEntity, operation: string) =>
          check(
            sourceNumber(item, 'ITEM_SPELL_1') === 10000,
            'unsupported reached ' + operation + ' item-spell continuation',
          )
        const refreshDerived = () => {
          reading()
          this.#enrollment(expected)
        }
        const actorChanged = () =>
          notifyAuthorityOriginalNpcRunEquipmentChanged(enrollment.owners.queue, this, expected, draft)
        const inventoryNotification = (item: ItemEntity, point: 21 | 28, oldTier: number) => {
          // Native45F820 returns immediately only after this FRESH45F790 query.
          check(
            reading().encumbrance === oldTier,
            'equipment changed encumbrance tier; speed/effect transition is unsupported',
          )
          apply(markCheckWield, enrollment.social, [actor.sourcePath, draft])
          actorChanged()
          notify(point, item)
        }
        const equip = (item: ItemEntity, slot: NativeEquipmentSlot) => {
          if (slotItem(slot) === item) return 1 // actual464AE0 equal-item fast return
          if (eligible(item, slot) !== 0) return 0
          check(slotItem(slot) === null, 'occupied-slot native unequip is not implemented')
          const before = apply(itemView, r.ownership, [item.sourcePath, draft]) as ReturnType<
            InventoryOwnership['itemView']
          >
          check(
            before && before.invLocation >= 0 && before.invLocation < 1000,
            'moving worn equipment requires native unequip effects',
          )
          if ((this.#item(expected, item, draft).itemFlags & 0x20) !== 0) return 0
          check(![1004, 1005, 1006].includes(slot), 'new equipment ART changes are not implemented')
          const oldTier = reading().encumbrance
          assertAuthoritySourceSpellItemRemovalExcluded(
            current.spellRuns,
            {
              manager: r.manager,
              map: r.map,
              player: r.player,
              scripts: r.scripts,
              references: r.references,
              resources: r.resources,
              ownership: r.ownership,
            },
            item,
            draft,
          )
          const removal = removeInventoryOriginalNpcEquipment(
            r.ownership,
            this,
            expected,
            current.transactions,
            item,
            actor,
            draft,
          )
          refreshDerived()
          noSpells(item, '4CC130')
          inventoryNotification(item, 28, oldTier)
          // The insertion captures its own old tier after Remove28 has completed.
          const insertTier = reading().encumbrance
          const planBefore = apply(maintenancePlan, undefined, [
            r.ownership,
            this,
            expected,
            draft,
          ]) as AuthorityItemSpatialPlan
          insertInventoryOriginalNpcEquipment(
            r.ownership,
            this,
            expected,
            current.transactions,
            item,
            actor,
            slot,
            draft,
            removal,
          )
          const planAfter = apply(maintenancePlan, undefined, [
              r.ownership,
              this,
              expected,
              draft,
            ]) as AuthorityItemSpatialPlan,
            operation = planAfter.operations[planBefore.operations.length]
          check(
            planAfter.nonce === planBefore.nonce &&
              planAfter.unavailable.length === planBefore.unavailable.length &&
              planAfter.unavailable.every((row, index) => row === planBefore.unavailable[index]) &&
              planAfter.operations.length === planBefore.operations.length + 1 &&
              planBefore.operations.every((row, index) => row === planAfter.operations[index]),
            'equipment sole insertion changed its unrelated spatial prefix',
          )
          check(
            operation?.kind === 'held-insert' &&
              operation.actor === item &&
              operation.from?.parent === actor.sourcePath &&
              operation.to.parent === actor.sourcePath &&
              operation.from.map === r.map &&
              operation.to.map === r.map,
            'equipment insertion lost its genuine held-item operation',
          )
          let proof = apply(insertionWeakGet, this.#maintenancePlans, [draft]) as
            | { nonce: object; rows: { actor: WeakRef<AuthorityEntity>; operation: AuthorityItemSpatialOperation }[] }
            | undefined
          if (!proof) {
            proof = { nonce: planAfter.nonce, rows: [] }
            apply(maintenanceWeakSet, this.#maintenancePlans, [draft, proof])
          }
          check(proof.nonce === planAfter.nonce, 'equipment maintenance changed spatial drafts')
          maintenanceDefine(proof.rows, proof.rows.length, {
            __proto__: null,
            value: freeze({ actor: new MaintenanceWeakRef(actor), operation }),
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
          noSpells(item, '4CBAA0')
          noSpells(item, '4CB7D0')
          check(
            (this.#item(expected, item, draft).itemFlags & 0x1e00) === 0,
            'native worn-light recalculation is not implemented',
          )
          notify(24, item)
          inventoryNotification(item, 21, insertTier)
          refreshDerived()
          if (slot === 1003) actorChanged()
          return 1
        }
        const unsupported = () => fail('reached native weapon scoring is not implemented')
        const host: OriginalNpcEquipmentSelectionHost = {
          guard: body => draft.guard(body),
          inventoryCount: who => {
            requireActor(who)
            return inventory().inventoryIndex
          },
          currentSlot: (who, slot) => {
            requireActor(who)
            const item = slotItem(slot)
            return item ? handle(item) : null
          },
          eligible: (item, slot, who) => {
            requireActor(who)
            return eligible(itemFor(item), slot)
          },
          unequip: (who, slot) => {
            requireActor(who)
            check(slotItem(slot) === null, 'native nonempty unequip is not implemented')
            return 1
          },
          inventoryItem: (who, index) => {
            requireActor(who)
            const entry = inventory().entries[index]
            check(entry, 'native dense inventory index is absent')
            const view = apply(itemView, r.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
            check(view, 'native inventory item is absent')
            return handle(view.entity)
          },
          inventoryLocation: h => {
            const item = itemFor(h),
              view = apply(itemView, r.ownership, [item.sourcePath, draft]) as ReturnType<
                InventoryOwnership['itemView']
              >
            check(view, 'native inventory location is absent')
            return view.invLocation
          },
          nonweaponScore: h => originalNpcEquipmentNonweaponScore(itemWithFacts(h).facts),
          weaponGateKind: unsupported,
          actorGateValue: unsupported,
          weaponGateMinimum: unsupported,
          weaponCategory: unsupported,
          damageRange: unsupported,
          basicSkillAvailable: unsupported,
          basicMultiplier: unsupported,
          technicalSkillAvailable: unsupported,
          technicalMultiplier: unsupported,
          targetDistance: () => fail('nonnull native equipment target distance is not implemented'),
          weaponRange: unsupported,
          equip: (h, slot) => equip(itemFor(h), slot),
        }
        check(targetId === null, 'combat-target equipment maintenance is not implemented')
        const projectedItem = (h: NativeEquipmentHandle): ItemEntity => {
            check(projection, 'selection image expired')
            const item = apply(selectionMapGet, projection.byHandle, [selectionKey(h)]) as ItemEntity | undefined
            check(item, 'foreign equipment item handle')
            return item
          },
          projectedHandle = (item: ItemEntity): NativeEquipmentHandle => {
            check(projection, 'selection image expired')
            const h = apply(selectionMapGet, projection.handles, [item]) as NativeEquipmentHandle | undefined
            check(h, 'equipment item has no current native handle')
            return h
          },
          projectedRow = (item: ItemEntity) => {
            check(projection, 'selection image expired')
            for (let index = 0; index < projection.inventory.rows.length; index++) {
              const row = projection.inventory.rows[index]!
              if (row.entity === item) return row
            }
            return fail('selection item is outside the captured inventory')
          },
          projectedSlot = (slot: NativeEquipmentSlot) => {
            check(projection, 'selection image expired')
            let found: ItemEntity | null = null
            for (let index = 0; index < projection.inventory.rows.length; index++) {
              const row = projection.inventory.rows[index]!
              if (row.candidate.invLocation === slot) {
                check(found === null, 'duplicate native worn slot')
                found = row.entity
              }
            }
            return found
          }
        const operationHost: OriginalNpcEquipmentSelectionHost = {
          ...host,
          guard: body =>
            draft.guard(() => {
              check(projection === null, 'native equipment selection projection is nonreentrant')
              let result: ReturnType<typeof body> | undefined,
                failed = false,
                fault: unknown
              try {
                result = body()
              } catch (error) {
                failed = true
                fault = error
              }
              try {
                endProjection('end')
              } catch (error) {
                if (failed) throw equipmentSourceFaults(fault, error)
                throw error
              }
              if (failed) throw fault
              return result as ReturnType<typeof body>
            }),
          inventoryCount: who => {
            requireActor(who)
            endProjection('end')
            projection = this.#selection(expected, draft)
            if (!projection) return host.inventoryCount(who)
            projection.inventory.markPure()
            return projection.inventory.inventoryIndex
          },
          currentSlot: (who, slot) => {
            requireActor(who)
            if (!projection) return host.currentSlot(who, slot)
            const item = projectedSlot(slot)
            return item ? projectedHandle(item) : null
          },
          eligible: (h, slot, who) => {
            requireActor(who)
            return eligible(projection ? projectedItem(h) : itemFor(h), slot)
          },
          inventoryItem: (who, index) => {
            requireActor(who)
            if (!projection) return host.inventoryItem(who, index)
            const row = projection.inventory.rows[index]
            check(row, 'native dense inventory index is absent')
            return projectedHandle(row.entity)
          },
          inventoryLocation: h =>
            projection ? projectedRow(projectedItem(h)).candidate.invLocation : host.inventoryLocation(h),
          nonweaponScore: h =>
            projection
              ? originalNpcEquipmentNonweaponScore(projectedSource(projectedItem(h)).facts)
              : host.nonweaponScore(h),
          unequip: (who, slot) => {
            requireActor(who)
            endProjection('effect')
            return host.unequip(who, slot)
          },
          equip: (h, slot) => {
            const item = projection ? projectedItem(h) : itemFor(h)
            endProjection('effect')
            return equip(item, slot)
          },
        }
        // Preserve the original single guarded4654F0 chronology. Its count-once
        // inventory port starts each actual465170 image; reached real effects end
        // it immediately and the next native call recaptures the same-Draft list.
        if (kind === 'all') maintainOriginalNpcEquipment(operationHost, actorHandle, null)
        else selectOriginalNpcEquipmentSlot(operationHost, actorHandle, 1004, null)
        this.#drafts.add(draft)
        this.#enrollment(expected)
        reading()
        return true
      } finally {
        this.#busy = false
      }
    })
  }
  /** Exact native sole-writer contribution only, after actual lifecycle sealing.
   * This is preparation metadata, not a transfer or Source allocation grant. */
  assertMaintenancePlan(actor: AuthorityEntity, draft: ScriptTransactionDraft, plan: AuthorityItemSpatialPlan): void {
    const current = this.#current(),
      row = current.rows.find(value => value.actor === actor),
      proof = apply(insertionWeakGet, this.#maintenancePlans, [draft]) as
        | { nonce: object; rows: { actor: WeakRef<AuthorityEntity>; operation: AuthorityItemSpatialOperation }[] }
        | undefined
    check(
      row && this.#drafts.has(draft) && this.#openDrafts.has(draft) && proof && proof.rows.length > 0,
      'mixed pickup requires actual same-draft equipment insertion provenance',
    )
    const actual = apply(maintenancePlan, undefined, [
      current.root.ownership,
      this,
      { root: current.root, actor, metadata: row.metadata },
      draft,
    ]) as AuthorityItemSpatialPlan
    check(
      plan.nonce === proof.nonce &&
        actual.nonce === proof.nonce &&
        plan.unavailable.length === 0 &&
        actual.unavailable.length === 0 &&
        plan.operations.length === proof.rows.length &&
        actual.operations.length === proof.rows.length,
      'mixed pickup includes an unrelated item spatial contribution',
    )
    for (let index = 0; index < proof.rows.length; index++) {
      const saved = proof.rows[index]!
      check(
        apply(maintenanceDeref, saved.actor, []) === actor &&
          saved.operation === plan.operations[index] &&
          saved.operation === actual.operations[index],
        'mixed pickup lost its exact genuine equipment operation',
      )
    }
  }
  isDraft(draft: ScriptTransactionDraft): boolean {
    this.#current()
    return this.#drafts.has(draft)
  }
  /** A8570's maintenance-mask chronology only. Heartbeat permission, proximity
   * and the modern server's tick policy remain the actual producer's concern. */
  stageDirty(actorId: string, draft: ScriptTransactionDraft): boolean {
    const current = this.#current(),
      r = current.root
    apply(assertDraft, r.scripts.engine, [draft])
    return draft.guard(() => {
      const row = current.rows.find(row => row.actor.sourcePath === actorId || row.actor.id === actorId)
      check(row, 'dirty equipment actor is not enrolled')
      const expected = { root: r, actor: row.actor, metadata: row.metadata },
        before = readOriginalSocialNpcEquipmentDraftFlags(current.social, this, expected, draft).npcFlags,
        kind = (before & 0x40) !== 0 ? 'all' : (before & 0x80) !== 0 ? 'weapon' : null
      if (kind === null) return false
      if (!apply(maintain, this, [actorId, kind, null, draft])) return false
      const fresh = readOriginalSocialNpcEquipmentDraftFlags(current.social, this, expected, draft).npcFlags
      stageOriginalSocialNpcEquipmentFlags(
        current.social,
        this,
        expected,
        fresh,
        (fresh & ~(kind === 'all' ? 0xc0 : 0x80)) >>> 0,
        draft,
      )
      return true
    })
  }
  /** Called only inside the Server's genuine checkpoint preparation window.
   * The ledger still validates the entire saved graph, exact types and native
   * slots. This token supplies actual retained item identities, not saved IDs
   * as an equipment writer grant. It expires with the outer restore window. */
  prepareOwnershipRestore(snapshot: unknown): AuthorityOriginalNpcEquipmentOwnershipRestore {
    const current = this.#current()
    check(!this.#busy && this.#openDrafts.size === 0, 'finish equipment drafts before checkpoint restore')
    check(
      current.restoreSnapshot === snapshot && snapshot !== undefined,
      'restore is outside actual Server checkpoint preparation',
    )
    const items = own(snapshot, 'items'),
      owners = own(snapshot, 'owners')
    check(
      Array.isArray(items) && !types.isProxy(items) && Array.isArray(owners) && !types.isProxy(owners),
      'saved ownership arrays required',
    )
    const result: Readonly<{ item: ItemEntity; holder: AuthorityEntity; location: number }>[] = []
    for (const row of current.rows) {
      this.#enrollment({ root: current.root, actor: row.actor, metadata: row.metadata })
      const savedOwners = owners.filter(value => own(value, 'id') === row.actor.sourcePath)
      check(savedOwners.length === 1, 'one saved original NPC owner required')
      const entries = own(savedOwners[0], 'items')
      check(
        Array.isArray(entries) && !types.isProxy(entries) && entries.length <= 1024,
        'bounded original NPC inventory required',
      )
      const seen = new Set<string>()
      for (let index = 0; index < entries.length; index++) {
        const entry = entries[index],
          id = own(entry, 'id')
        check(
          typeof id === 'string' && !seen.has(id) && own(entry, 'slot') === index,
          'saved Source inventory must be dense and unique',
        )
        seen.add(id)
        const record = current.root.ownership.items.get(id),
          item = record?.entity
        check(item, 'saved inventory item allocation is missing')
        // Existing Key/Gold/general-native permissions retain their independent
        // full validators and may move those items into or out of this holder.
        if (apply(nativeItem, current.root.ownership, [id])) continue
        const source = readOriginalNpcEquipmentItem(row.metadata, item)
        check(source, 'saved Source-exclusive inventory member is not its original allocation')
        const saved = items.filter(value => own(value, 'id') === id)
        check(
          saved.length === 1 && own(saved[0], 'parent') === row.actor.sourcePath,
          'saved Source item moved to another holder',
        )
        const location = own(saved[0], 'inventoryLocation')
        check(
          typeof location === 'number' &&
            Number.isInteger(location) &&
            ((location >= 0 && location < 120) || (location >= 1000 && location <= 1008)),
          'saved Source item location is unsupported',
        )
        const expected = { root: current.root, actor: row.actor, metadata: row.metadata },
          facts = this.#item(expected, item),
          nativeSlot = originalNpcEquipmentSlot(facts)
        if (location < 1000)
          check(
            location === source.sourceInvLocation,
            'saved Source unworn item left its original native grid location',
          )
        else {
          check(
            nativeSlot === location || (location === 1002 && nativeSlot === 1001),
            'saved item cannot occupy this native equipment slot',
          )
          check(facts.complexity <= 0, 'saved positive-complexity equipment needs its native actor query')
          check(
            number(source.fields.ITEM_SPELL_1, 'ITEM_SPELL_1') === 10000 && (facts.itemFlags & 0x1e00) === 0,
            'saved Source equipment has unsupported spell/light effects',
          )
          check(
            location === source.sourceInvLocation || (facts.itemFlags & 0x20) === 0,
            'saved Source equipment crossed the native NoDrop gate',
          )
          const sourceFlags = number(row.metadata.actorSource.fields.SPELL_FLAGS, 'SPELL_FLAGS') >>> 0
          check((sourceFlags & 0x2003c) === 0, 'saved equipment actor is ineligible')
          check(
            facts.currentAid >>> 28 !== 6 || (facts.currentAid & 0x400) === 0,
            'saved equipment item current AID is ineligible',
          )
          if (location === 1004 || location === 1005) fail('saved weapon/shield equipment is not implemented')
          if (location === 1006) {
            const savedMotion = current.restoreMovement?.actors.filter(
              value => value.sourcePath === row.actor.sourcePath,
            )
            check(savedMotion?.length === 1, 'saved equipment body requires its actual restored Source movement word')
            const aid = savedMotion[0]!.motion.currentAid,
              candidate = composeOriginalNpcEquipmentBodyAid(
                aid,
                number(source.fields.ITEM_USE_AID_FRAGMENT, 'ITEM_USE_AID_FRAGMENT'),
              )
            check(candidate === aid, 'saved equipment would change the actual Source body ART family')
            assertOriginalNpcMotionRotationWord(row.content, aid)
            const stat = (slot: number) => {
              const cell = originalSocialIntCell(
                originalSocialActor(current.root.catalog, row.actor.sourcePath),
                'CRITTER_STAT_BASE_IDX',
                slot,
              )
              check(cell.kind === 'value', 'saved equipment stat cell missing')
              return cell.value
            }
            const code = originalNpcEquipmentEligibility(
              {
                actorSpellFlags: () => sourceFlags,
                itemComplexity: () => facts.complexity,
                actorComplexityCode: () => fail('unclosed saved complexity query'),
                itemCurrentAid: () => facts.currentAid,
                itemSlot: () => nativeSlot,
                itemType: () => facts.typeId,
                itemArmorFlags: () => number(source.fields.ARMOR_FLAGS, 'ARMOR_FLAGS'),
                actorRace: () => stat(27),
                actorGender: () => stat(26),
                actorCurrentAid: () => aid,
                itemUseAidFragment: () => number(source.fields.ITEM_USE_AID_FRAGMENT, 'ITEM_USE_AID_FRAGMENT'),
                artValidity: word => {
                  check(word === aid, 'saved body candidate changed')
                  assertOriginalNpcMotionRotationWord(row.content, word)
                  return 0
                },
              },
              location,
            )
            check(code === 0, 'saved Source body equipment is ineligible')
          }
        }
        result.push(freeze({ item, holder: row.actor, location }))
      }
      for (const source of row.metadata.items) {
        const record = current.root.ownership.items.get(source.sourcePath)
        check(record, 'original Source equipment record disappeared')
        if (!apply(nativeItem, current.root.ownership, [source.sourcePath]))
          check(seen.has(source.sourcePath), 'saved Source-exclusive gear left its original holder')
      }
    }
    check(this.#current().restoreSnapshot === snapshot, 'checkpoint preparation expired')
    const token = freeze({}) as AuthorityOriginalNpcEquipmentOwnershipRestore
    this.#restores.set(token, { snapshot, rows: freeze(result) })
    return token
  }
  readOwnershipRestore(
    token: AuthorityOriginalNpcEquipmentOwnershipRestore,
    expected: Readonly<{ ownership: InventoryOwnership; snapshot: unknown }>,
  ): readonly Readonly<{ item: ItemEntity; holder: AuthorityEntity; location: number }>[] {
    const ownership = own(expected, 'ownership'),
      snapshot = own(expected, 'snapshot'),
      current = this.#current(),
      restore = this.#restores.get(token)
    check(
      Reflect.ownKeys(expected).length === 2 &&
        ownership === current.root.ownership &&
        restore &&
        restore.snapshot === snapshot &&
        current.restoreSnapshot === snapshot,
      'foreign or expired Source equipment restore',
    )
    for (const row of current.rows) this.#enrollment({ root: current.root, actor: row.actor, metadata: row.metadata })
    check(this.#current().restoreSnapshot === snapshot, 'checkpoint preparation expired')
    return restore.rows
  }
  bindOwnershipRestore(
    token: AuthorityOriginalNpcEquipmentOwnershipRestore,
    world: AuthorityOriginalSpellWorld,
    generation: AuthorityOriginalSourceRestoreGeneration,
    transaction: Transaction,
    proof: object,
  ): void {
    const current = this.#current(),
      restore = this.#restores.get(token)
    check(
      restore &&
        !restore.binding &&
        restore.snapshot === current.restoreSnapshot &&
        transaction === current.restoreTransaction &&
        world === current.root.world,
      'equipment restore binding is foreign or already joined',
    )
    const read = (worldRestoreReader ??= (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).assertAuthorityOriginalNpcEquipmentWorldRestore)
    read(world, this, token, generation, transaction, proof)
    restore.binding = freeze({ world, generation, transaction, proof })
  }
  readRestore(
    expected: Readonly<{
      root: AuthorityOriginalNpcScriptMovementRoot
      token: AuthorityOriginalNpcEquipmentOwnershipRestore
      generation: AuthorityOriginalSourceRestoreGeneration
      proof: object
    }>,
  ): Readonly<{
    ownership: InventoryOwnership
    snapshot: unknown
    transaction: Transaction
    generation: AuthorityOriginalSourceRestoreGeneration
    proof: object
  }> {
    return this.#restoreReading(expected)
  }
  #restoreReading(
    expected: Readonly<{
      root: AuthorityOriginalNpcScriptMovementRoot
      token: AuthorityOriginalNpcEquipmentOwnershipRestore
      generation: AuthorityOriginalSourceRestoreGeneration
      proof: object
    }>,
  ): Readonly<{
    ownership: InventoryOwnership
    snapshot: unknown
    transaction: Transaction
    generation: AuthorityOriginalSourceRestoreGeneration
    proof: object
  }> {
    const root = own(expected, 'root'),
      token = own(expected, 'token') as AuthorityOriginalNpcEquipmentOwnershipRestore,
      generation = own(expected, 'generation'),
      proof = own(expected, 'proof'),
      current = this.#current(),
      restore = this.#restores.get(token),
      binding = restore?.binding
    check(
      Reflect.ownKeys(expected).length === 4 &&
        root === current.root &&
        restore &&
        restore.snapshot === current.restoreSnapshot &&
        binding &&
        binding.transaction === current.restoreTransaction &&
        binding.generation === generation &&
        binding.proof === proof &&
        binding.world === current.root.world,
      'unjoined or foreign equipment Source generation',
    )
    const read = (worldRestoreReader ??= (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).assertAuthorityOriginalNpcEquipmentWorldRestore)
    read(binding.world, this, token, binding.generation, binding.transaction, binding.proof)
    return freeze({
      ownership: current.root.ownership,
      snapshot: restore.snapshot,
      transaction: binding.transaction,
      generation: binding.generation,
      proof: binding.proof,
    })
  }
  assertOwnershipRestoreTransaction(
    token: AuthorityOriginalNpcEquipmentOwnershipRestore,
    transaction: Transaction,
    phase: 'before' | 'installed',
  ): void {
    check(phase === 'before' || phase === 'installed', 'equipment Ownership phase is unknown')
    const current = this.#current(),
      binding = this.#restores.get(token)?.binding
    check(
      binding && binding.transaction === transaction,
      'Ownership restore was not joined to the actual Source generation',
    )
    this.#restoreReading({ root: current.root, token, generation: binding.generation, proof: binding.proof })
  }
  releaseOwnershipRestore(token: AuthorityOriginalNpcEquipmentOwnershipRestore): void {
    check(this.#restores.delete(token), 'Source equipment restore already released')
  }
  dispose(): void {
    check(
      !this.#busy &&
        this.#openDrafts.size === 0 &&
        this.#restores.size === 0 &&
        !this.#pickupExecution &&
        !this.#pickupCompletion,
      'finish Source equipment transactions and restores before disposal',
    )
    brand.delete(this)
    this.#server = null
  }
}
const completeInsertion = AuthorityOriginalNpcEquipment.prototype.completeInsertion,
  reviewInsertion = AuthorityOriginalNpcEquipment.prototype.reviewInsertion,
  checkInsertion = AuthorityOriginalNpcEquipment.prototype.checkInsertion,
  probeInsertion = AuthorityOriginalNpcEquipment.prototype.probeInsertion,
  readEnrollment = AuthorityOriginalNpcEquipment.prototype.readEnrollment,
  readRestore = AuthorityOriginalNpcEquipment.prototype.readOwnershipRestore,
  prepareRestore = AuthorityOriginalNpcEquipment.prototype.prepareOwnershipRestore,
  releaseRestore = AuthorityOriginalNpcEquipment.prototype.releaseOwnershipRestore,
  bindRestore = AuthorityOriginalNpcEquipment.prototype.bindOwnershipRestore,
  readGeneration = AuthorityOriginalNpcEquipment.prototype.readRestore,
  assertTransaction = AuthorityOriginalNpcEquipment.prototype.assertOwnershipRestoreTransaction,
  maintain = AuthorityOriginalNpcEquipment.prototype.maintain,
  stageDirty = AuthorityOriginalNpcEquipment.prototype.stageDirty,
  isDraft = AuthorityOriginalNpcEquipment.prototype.isDraft,
  assertMaintenancePlan = AuthorityOriginalNpcEquipment.prototype.assertMaintenancePlan,
  dispose = AuthorityOriginalNpcEquipment.prototype.dispose
export function readAuthorityOriginalNpcEquipmentEnrollment(
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
): AuthorityOriginalNpcEquipmentEnrollment {
  return apply(readEnrollment, owner, [expected])
}
export function readAuthorityOriginalNpcEquipmentOwnershipRestore(
  owner: AuthorityOriginalNpcEquipment,
  token: AuthorityOriginalNpcEquipmentOwnershipRestore,
  expected: Readonly<{ ownership: InventoryOwnership; snapshot: unknown }>,
): readonly Readonly<{ item: ItemEntity; holder: AuthorityEntity; location: number }>[] {
  return apply(readRestore, owner, [token, expected])
}
export function prepareAuthorityOriginalNpcEquipmentOwnershipRestore(
  owner: AuthorityOriginalNpcEquipment,
  snapshot: unknown,
): AuthorityOriginalNpcEquipmentOwnershipRestore {
  return apply(prepareRestore, owner, [snapshot])
}
export function releaseAuthorityOriginalNpcEquipmentOwnershipRestore(
  owner: AuthorityOriginalNpcEquipment,
  token: AuthorityOriginalNpcEquipmentOwnershipRestore,
): void {
  apply(releaseRestore, owner, [token])
}
export function bindAuthorityOriginalNpcEquipmentOwnershipRestore(
  owner: AuthorityOriginalNpcEquipment,
  token: AuthorityOriginalNpcEquipmentOwnershipRestore,
  world: AuthorityOriginalSpellWorld,
  generation: AuthorityOriginalSourceRestoreGeneration,
  transaction: Transaction,
  proof: object,
): void {
  apply(bindRestore, owner, [token, world, generation, transaction, proof])
}
export function readAuthorityOriginalNpcEquipmentRestore(
  owner: AuthorityOriginalNpcEquipment,
  expected: Parameters<AuthorityOriginalNpcEquipment['readRestore']>[0],
): ReturnType<AuthorityOriginalNpcEquipment['readRestore']> {
  return apply(readGeneration, owner, [expected])
}
export function assertAuthorityOriginalNpcEquipmentOwnershipRestoreTransaction(
  owner: AuthorityOriginalNpcEquipment,
  token: AuthorityOriginalNpcEquipmentOwnershipRestore,
  transaction: Transaction,
  phase: 'before' | 'installed',
): void {
  apply(assertTransaction, owner, [token, transaction, phase])
}
export function maintainAuthorityOriginalNpcEquipment(
  owner: AuthorityOriginalNpcEquipment,
  actorId: string,
  kind: 'all' | 'weapon',
  targetId: string | null,
  draft: ScriptTransactionDraft,
): boolean {
  return apply(maintain, owner, [actorId, kind, targetId, draft])
}
export function stageDirtyAuthorityOriginalNpcEquipment(
  owner: AuthorityOriginalNpcEquipment,
  actorId: string,
  draft: ScriptTransactionDraft,
): boolean {
  return apply(stageDirty, owner, [actorId, draft])
}
export function isAuthorityOriginalNpcEquipmentDraft(
  owner: AuthorityOriginalNpcEquipment,
  draft: ScriptTransactionDraft,
): boolean {
  return apply(isDraft, owner, [draft])
}
export function disposeAuthorityOriginalNpcEquipment(owner: AuthorityOriginalNpcEquipment): void {
  apply(dispose, owner, [])
}

/** Metadata only; no structural DTO can replace the genuine Equipment owner. */
export function checkAuthorityOriginalNpcEquipmentInsertion(
  owner: AuthorityOriginalNpcEquipment,
  itemId: string,
  recipientId: string,
  draft: ScriptTransactionDraft,
): OriginalInventoryInsertResult {
  return apply(checkInsertion, owner, [itemId, recipientId, draft])
}
/** Native66510 NULL-output probe for the actual A8F90 Host. No ItemCandidate,
 * reservation, transfer or later-tier eligibility is granted by a zero code. */
export function probeAuthorityOriginalNpcEquipmentInsertion(
  owner: AuthorityOriginalNpcEquipment,
  itemId: string,
  recipientId: string,
  draft: ScriptTransactionDraft,
): OriginalInventoryInsertResult['code'] {
  return apply(probeInsertion, owner, [itemId, recipientId, draft])
}

export function reviewAuthorityOriginalNpcEquipmentInsertion(
  owner: AuthorityOriginalNpcEquipment,
  phase: 'before' | 'after',
  itemId: string,
  recipientId: string,
  location: number,
  draft: ScriptTransactionDraft,
): void {
  apply(reviewInsertion, owner, [phase, itemId, recipientId, location, draft])
}

/** Actual native66D60 Queue notification boundary, not a caller-minted effect. */
export function completeAuthorityOriginalNpcEquipmentInsertion(
  owner: AuthorityOriginalNpcEquipment,
  itemId: string,
  recipientId: string,
  location: number,
  draft: ScriptTransactionDraft,
): void {
  apply(completeInsertion, owner, [itemId, recipientId, location, draft])
}

const pickupEquipmentExecute = AuthorityOriginalNpcEquipment.prototype.executePickupEffect,
  pickupEquipmentCompletion = AuthorityOriginalNpcEquipment.prototype.readPickupCompletion
export function executeAuthorityOriginalNpcEquipmentPickupEffect(
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
  queue: AuthorityOriginalNpcRunQueue,
  permit: AuthorityOriginalNpcPickupEffect,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return apply(pickupEquipmentExecute, owner, [expected, queue, permit, draft])
}
export function readAuthorityOriginalNpcEquipmentPickupCompletion(
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
  queue: AuthorityOriginalNpcRunQueue,
  permit: AuthorityOriginalNpcPickupEffect,
  token: AuthorityOriginalNpcEquipmentPickupCompletion,
  draft: ScriptTransactionDraft,
): Readonly<{ actor: AuthorityEntity; item: ItemEntity; location: number }> {
  return apply(pickupEquipmentCompletion, owner, [expected, queue, permit, token, draft])
}

/** Defining-owner preparation check; copied plans cannot add spatial work. */
export function assertAuthorityOriginalNpcEquipmentMaintenancePlan(
  owner: AuthorityOriginalNpcEquipment,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  plan: AuthorityItemSpatialPlan,
): void {
  apply(assertMaintenancePlan, owner, [actor, draft, plan])
}
