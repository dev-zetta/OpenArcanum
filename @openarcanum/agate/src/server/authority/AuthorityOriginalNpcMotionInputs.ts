// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityOriginalNpcAgenda from './AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcAgendaExpected } from './AuthorityOriginalNpcAgenda'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentExpected } from './AuthorityOriginalNpcEquipment'
import type OriginalConversationState from './OriginalConversationState'
import {
  readOriginalSocialNpcEquipmentFlags,
  readOriginalSocialNpcAgendaFlags,
  type OriginalSocialNpcEquipmentInputRestore,
  type OriginalSocialNpcEquipmentRestoreContext,
  type OriginalSocialNpcAgendaInputRestore,
  type OriginalSocialNpcAgendaRestoreContext,
} from './OriginalConversationState'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Prototype from '../../shared/entity/Prototype'
import Flags from '../../shared/Flags'
import GameMap from '../../shared/map/GameMap'
import GameComponent from '../../shared/serialize/GameComponent'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type AuthorityOriginalNpcDestruction from './AuthorityOriginalNpcDestruction'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import {
  assertAuthorityNpcDestructionInputBinding,
  readAuthorityNpcDestructionInputFlags,
  readAuthorityNpcDestructionInputProjection,
} from './AuthorityOriginalNpcDestruction'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { ATTRIBUTE_IDS } from '../../shared/character/NeutralStats'
import { originalEncumbranceLevel } from '../../shared/character/OriginalEncumbrance'
import { originalInventoryItemWeight, checkOriginalInventoryInsertion } from '../trade/OriginalInventoryGrid'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import { originalCanonicalPrototypeSourceDocumentIdentity } from './OriginalInventoryRecipePrototypes'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import InventoryOwnership, {
  readInventoryNpcPickupNativeWeight,
  assertInventoryNpcPickupNativeMembership,
  assertInventoryOwnershipBindings,
  readSelectedOwnershipTerrainFlags,
  type InventoryNpcPickupSupplierReview,
  type OwnershipTerrainFlags,
  type OwnershipTerrainFlagTransition,
} from './InventoryOwnership'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityItemTransactions, {
  readAuthorityItemFinalCandidate,
  readAuthorityItemFinalCandidateOwnershipFlags,
  type AuthorityItemFinalCandidate,
} from './AuthorityItemTransactions'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateMember,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  originalSocialIntCell,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesInitialManager,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import type { ActorEntity, AuthorityEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'

export interface AuthorityOriginalNpcMotionInputOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: ActorEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly ownership: InventoryOwnership
  readonly catalog: OriginalSocialCatalog
  readonly groundSources: OriginalGroundSources
  readonly actorIds: readonly string[]
  readonly sourceBaseline?: OriginalNpcMotionInputSourceBaseline
}
export interface AuthorityOriginalNpcMotionInputReading {
  readonly profile: 'selected-source-npc17106-17262-motion-inputs-v1'
  readonly actorId: string
  readonly sourcePath: string
  readonly bodyType: 0 | 3
  readonly strength: number
  readonly dexterity: number
  readonly speed: number
  readonly life: 'conscious' | 'unconscious' | 'dead'
  readonly hitPoints: number
  readonly fatiguePoints: number
  readonly encumbrance: number
  readonly weight: number
  readonly capacity: number
}
/** Synchronous metadata suppliers only. A real Input scope owns the function;
 * callers must retain it at each transitive unknown provider boundary. */
export type AuthorityOriginalNpcPickupSupplierReview = InventoryNpcPickupSupplierReview
export interface AuthorityOriginalNpcPickupCarryPorts {
  readCurrentWeight(): number
  readIncomingWeight(): number
  readCarryCapacity(): number
  readonly review: AuthorityOriginalNpcPickupSupplierReview
}
/** Separate closure frame: after revoke, retained public functions keep only
 * an empty slot, not the checker implementation/World/draft/Raw recipe. */
function pickupCarryPortLease(
  implementation: AuthorityOriginalNpcPickupCarryPorts,
): Readonly<{ ports: AuthorityOriginalNpcPickupCarryPorts; revoke(): void }> {
  let current: AuthorityOriginalNpcPickupCarryPorts | undefined = implementation
  const active = (): AuthorityOriginalNpcPickupCarryPorts => {
    check(current, 'NPC carrying ports are closed')
    return current
  }
  const ports: AuthorityOriginalNpcPickupCarryPorts = inputEquipmentFreeze({
    readCurrentWeight: () => active().readCurrentWeight(),
    readIncomingWeight: () => active().readIncomingWeight(),
    readCarryCapacity: () => active().readCarryCapacity(),
    review: <T>(supplier: () => T): T => active().review(supplier),
  })
  return inputEquipmentFreeze({
    ports,
    revoke() {
      current = undefined
    },
  })
}
/** Native Run admission/flag/fatigue facts only. Movement speed and carrying
 * still require the independent full Motion input query. */
export interface AuthorityOriginalNpcRunInputReading {
  readonly profile: 'selected-source-npc17106-17262-run-inputs-v1'
  readonly actorId: string
  readonly sourcePath: string
  readonly bodyType: 0 | 3
  readonly life: 'conscious' | 'unconscious' | 'dead'
  readonly hitPoints: number
  readonly fatiguePoints: number
}
export interface AuthorityOriginalNpcTurnInputReading {
  readonly profile: 'selected-source-npc17106-17262-turn-inputs-v1'
  readonly actorId: string
  readonly life: 'conscious' | 'unconscious' | 'dead'
  readonly hitPoints: number
  readonly fatiguePoints: number
}
/** Finalized same-draft item writes only: no new Resource epoch, registry,
 * generation, allocation or ordinary-read permission is created here. */
export interface AuthorityOriginalNpcMotionItemFlagsContext {
  readonly transactions: AuthorityItemTransactions
  readonly value: AuthorityItemFinalCandidate
  readonly draft: ScriptTransactionDraft
  readonly references: AuthorityRuntimeReferences
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly registry: ReadonlyMap<string, Entity>
}
export interface PreparedAuthorityOriginalNpcMotionItemFlags extends PreparedAuthorityOriginalSourceBinding {}
interface ItemFlagsBinding {
  readonly token: object
  readonly context: AuthorityOriginalNpcMotionItemFlagsContext
  readonly options: AuthorityOriginalNpcMotionInputOptions
  readonly resourceEpoch: string
  readonly beforeItems: Map<string, Item>
  readonly afterItems: Map<string, Item>
  readonly ownershipFlags: OwnershipTerrainFlags
  readonly flagTransitions: readonly OwnershipTerrainFlagTransition[]
  readonly anchors: readonly { readonly actor: AuthorityEntity; readonly identity: string }[]
  phase: 'prepared' | 'applied' | 'undone'
  appliedOnce: boolean
}
interface EquipmentRole {
  readonly owner: WeakRef<AuthorityOriginalNpcEquipment>
  readonly social: OriginalConversationState
  readonly expected: AuthorityOriginalNpcEquipmentExpected
}
interface AgendaRole {
  readonly owner: WeakRef<AuthorityOriginalNpcAgenda>
  readonly social: OriginalConversationState
  readonly expected: AuthorityOriginalNpcAgendaExpected
}
interface AgendaPhase {
  readonly flags: OriginalSocialNpcAgendaInputRestore
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly phase: 'before' | 'installed' | 'publication' | 'rollback-complete'
}
interface EquipmentPhase {
  readonly flags: OriginalSocialNpcEquipmentInputRestore
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly phase: 'before' | 'installed' | 'publication' | 'rollback-complete'
}
const InputEquipmentMap = Map,
  InputEquipmentWeakRef = WeakRef,
  inputEquipmentApply = Reflect.apply,
  inputEquipmentDeref = WeakRef.prototype.deref,
  inputPickupDefine = Object.defineProperty,
  inputPickupSameValue = Object.is,
  inputEquipmentFreeze = Object.freeze,
  inputEquipmentDescriptor = Object.getOwnPropertyDescriptor,
  inputEquipmentKeys = Reflect.ownKeys,
  inputEquipmentHasOwn = Object.hasOwn,
  inputEquipmentMapGet = Map.prototype.get,
  inputEquipmentMapSet = Map.prototype.set,
  inputEquipmentMapHas = Map.prototype.has,
  inputEquipmentMapEach = Map.prototype.forEach,
  inputEquipmentMapClear = Map.prototype.clear,
  inputEquipmentMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!
function equipmentInputRestore(value: OriginalSocialNpcEquipmentInputRestore): OriginalSocialNpcEquipmentInputRestore {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && inputEquipmentKeys(value).length === 5,
    'exact equipment Input restore context required',
  )
  const data = (key: string) => {
    const d = inputEquipmentDescriptor(value, key)
    check(d && inputEquipmentHasOwn(d, 'value'), 'equipment Input restore context must be DATA')
    return d.value
  }
  return inputEquipmentFreeze({
    owner: data('owner'),
    root: data('root'),
    token: data('token'),
    proof: data('proof'),
    transaction: data('transaction'),
  }) as OriginalSocialNpcEquipmentInputRestore
}
let equipmentEnrollmentRead:
  | typeof import('./AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentEnrollment
  | undefined
function equipmentView(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected) {
  const read = (equipmentEnrollmentRead ??= (
    require('./AuthorityOriginalNpcEquipment') as typeof import('./AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentEnrollment)
  return read(owner, expected)
}
function agendaInputRestore(value: OriginalSocialNpcAgendaInputRestore): OriginalSocialNpcAgendaInputRestore {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && inputEquipmentKeys(value).length === 5,
    'exact agenda Input restore context required',
  )
  const data = (key: string) => {
    const d = inputEquipmentDescriptor(value, key)
    check(d && inputEquipmentHasOwn(d, 'value'), 'agenda Input restore context must be DATA')
    return d.value
  }
  return inputEquipmentFreeze({
    owner: data('owner'),
    root: data('root'),
    token: data('token'),
    proof: data('proof'),
    transaction: data('transaction'),
  }) as OriginalSocialNpcAgendaInputRestore
}
let agendaEnrollmentRead:
  | typeof import('./AuthorityOriginalNpcAgenda').readAuthorityOriginalNpcAgendaEnrollment
  | undefined
function agendaView(owner: AuthorityOriginalNpcAgenda, expected: AuthorityOriginalNpcAgendaExpected) {
  const read = (agendaEnrollmentRead ??= (
    require('./AuthorityOriginalNpcAgenda') as typeof import('./AuthorityOriginalNpcAgenda')
  ).readAuthorityOriginalNpcAgendaEnrollment)
  return read(owner, expected)
}
interface Field {
  readonly object: object
  readonly key: PropertyKey
  readonly descriptor: PropertyDescriptor | undefined
  readonly ownedRegistry: ReadonlyMap<unknown, unknown> | undefined
}
interface Node {
  readonly object: object
  readonly prototype: object | null
}
interface Canonical {
  readonly manager: Manager
  readonly key: string
  readonly entity: Entity
}
interface Shape {
  readonly fields: Field[]
  readonly nodes: Node[]
  readonly leases: EntityAllocationLease[]
  readonly canonical: Canonical[]
}
interface Actor {
  readonly entity: AuthorityEntity
  readonly id: string
  readonly path: string
  readonly body: 0 | 3
  readonly resource: 'original-npc84-64' | 'original-npc85-71'
  readonly stats: readonly number[]
}
interface FlagRecipe {
  readonly object: Flags
  readonly descriptor: PropertyDescriptor
}
interface FlagWitness {
  readonly recipe: FlagRecipe
  readonly value: Set<string>
}
interface FlagSnapshot {
  readonly rows: readonly FlagWitness[]
  readonly off: readonly { readonly actor: AuthorityEntity; readonly descriptor: PropertyDescriptor | undefined }[]
}
interface Item {
  readonly entity: ItemEntity
  readonly id: string
  readonly path: string
  readonly weight: number
  readonly shape: Shape
  readonly flags: FlagRecipe
}
interface Binding {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly options: AuthorityOriginalNpcMotionInputOptions
  readonly before: Shape
  readonly after: Shape
  readonly mode: 'registration' | 'restore'
  readonly beforeEpoch: string
  readonly afterEpoch: string
  readonly beforeItems: Map<string, Item>
  readonly afterItems: Map<string, Item>
  readonly ownershipFlags?: OwnershipTerrainFlags
  readonly flagTransitions: readonly OwnershipTerrainFlagTransition[]
  readonly equipmentFlags?: OriginalSocialNpcEquipmentInputRestore
  readonly agendaFlags?: OriginalSocialNpcAgendaInputRestore
  phase: 'prepared' | 'applied' | 'undone'
  appliedOnce: boolean
}
const inputOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  inputOwnedRegistryProperty = readOwnedRegistryProperty,
  inputOwnedRegistryGet = registryMapGet,
  inputOwnedRegistryValues = registryMapValues
function inputRegistryGet<K, V>(registry: ReadonlyMap<K, V>, key: K): V | undefined {
  return inputOwnedRegistryMetadata(registry) ? inputOwnedRegistryGet(registry, key) : mapGet.call(registry, key)
}
function inputRegistryValues<K, V>(registry: ReadonlyMap<K, V>): MapIterator<V> {
  return inputOwnedRegistryMetadata(registry) ? inputOwnedRegistryValues(registry) : Map.prototype.values.call(registry)
}
const capture = Manager.prototype.captureEntityAllocation,
  documentIdentity = Manager.prototype.sourceDocumentIdentity,
  structureTarget = Prototype.componentStructureTarget,
  validateOwnership = InventoryOwnership.prototype.validateCurrent,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  knownWeight = InventoryOwnership.prototype.reviewedItemWeight,
  assertDraft = ScriptEngine.prototype.assertDraft,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  allocationRow = AuthorityRuntimeReferences.prototype.allocationRow,
  mapGet = Map.prototype.get,
  setSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!,
  setHas = Set.prototype.has
const pickupIdentityMethods = Object.freeze(
  [
    'itemIdentity',
    'itemFlagsForIdentity',
    'itemInventoryLocationForIdentity',
    'identificationIdentityMatches',
    'originalItemGridIdentityMatches',
  ].map(name =>
    Object.freeze({ name, value: Object.getOwnPropertyDescriptor(InventoryOwnership.prototype, name)!.value }),
  ),
)
const pickupBaseFlagNames = Object.freeze(projectOriginalFlags('FLAGS', 0x7fffffff)),
  pickupItemFlagNames = Object.freeze(projectOriginalFlags('ITEM_FLAGS', 0x7fffff))
const owners = new WeakSet<object>(),
  disposalOwners = new WeakSet<object>(),
  mapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!,
  componentName = Object.getOwnPropertyDescriptor(GameComponent, 'name')!
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC motion inputs: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_MOTION_INPUTS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function same(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
  return a === undefined
    ? b === undefined
    : b !== undefined &&
        a.value === b.value &&
        a.get === b.get &&
        a.set === b.set &&
        a.writable === b.writable &&
        a.enumerable === b.enumerable &&
        a.configurable === b.configurable
}
function epoch(resources: AuthorityResources): string {
  const e = readAuthorityResourceRevision(resources).split('/')[0]!
  check(/^[1-9][0-9]*$/.test(e) && Number.isSafeInteger(Number(e)), 'genuine Resource epoch required')
  return e
}
function referenceIdentity(value: AuthorityRuntimeReferenceCandidateRow): string {
  return JSON.stringify([
    value.row.key,
    value.row.incarnation,
    value.row.rawObjectId,
    value.row.typeId,
    value.row.prototypeId,
    value.row.handle,
  ])
}
// Diagnostic ownership labels are weak and grant no binding/review exemption.
const inputDiagnosticOwners = new WeakMap<object, string>()
function inputDiagnosticOwner(object: object, label: string): void {
  if (!inputDiagnosticOwners.has(object)) inputDiagnosticOwners.set(object, label)
}
function shape(): Shape {
  return { fields: [], nodes: [], leases: [], canonical: [] }
}
function pin(into: Shape, object: object, key: PropertyKey): unknown {
  const visit = (value: object, key: PropertyKey, depth: number): void => {
    check(depth < 16 && into.fields.length < 8192 && into.nodes.length < 1024, 'bounded source DATA structure required')
    if (!into.nodes.some(row => row.object === value))
      into.nodes.push({ object: value, prototype: Object.getPrototypeOf(value) })
    if (into.fields.some(row => row.object === value && row.key === key)) return
    const ownedRegistry = key === 'entities' && !types.isProxy(value) ? inputOwnedRegistryProperty(value, key) : null
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    check(
      ownedRegistry ||
        !descriptor ||
        Object.hasOwn(descriptor, 'value') ||
        (value === GameMap.prototype && key === 'entityManager' && same(descriptor, mapManager)) ||
        (value === GameComponent && key === 'name' && same(descriptor, componentName)),
      'known source DATA edge or genuine engine getter required: ' + String(key),
    )
    into.fields.push({ object: value, key, descriptor, ownedRegistry: ownedRegistry ?? undefined })
    const parent = Object.getPrototypeOf(value) as object | null
    if (parent) {
      const label = inputDiagnosticOwners.get(value)
      if (label) inputDiagnosticOwner(parent, label + '::prototype')
      visit(parent, key, depth + 1)
    }
    if (key !== '_prototype') visit(value, '_prototype', depth + 1)
    const source = Object.getOwnPropertyDescriptor(value, '_prototype')?.value
    if (source && typeof source === 'object') {
      const label = inputDiagnosticOwners.get(value)
      if (label) inputDiagnosticOwner(source, label + '::_prototype')
      visit(source, key, depth + 1)
    }
  }
  visit(object, key, 0)
  return Reflect.get(object, key)
}
function review(into: Shape): void {
  for (let index = 0; index < into.fields.length; index++) {
    const row = into.fields[index]!,
      after = Object.getOwnPropertyDescriptor(row.object, row.key),
      before = row.descriptor
    if (row.ownedRegistry && inputOwnedRegistryProperty(row.object, row.key) !== row.ownedRegistry)
      fail('captured owned source registry changed')
    if (!same(before, after))
      fail(
        'captured source DATA edge changed: ' +
          String(row.key) +
          ' [owner=' +
          (inputDiagnosticOwners.get(row.object) ?? 'unclassified') +
          '; field=' +
          index +
          '; beforeOwn=' +
          Boolean(before) +
          '; afterOwn=' +
          Boolean(after) +
          '; beforeData=' +
          Boolean(before && Object.hasOwn(before, 'value')) +
          '; afterData=' +
          Boolean(after && Object.hasOwn(after, 'value')) +
          '; valueSame=' +
          (before?.value === after?.value) +
          '; writableSame=' +
          (before?.writable === after?.writable) +
          '; enumerableSame=' +
          (before?.enumerable === after?.enumerable) +
          '; configurableSame=' +
          (before?.configurable === after?.configurable) +
          ']',
      )
  }
  for (const row of into.nodes)
    check(Object.getPrototypeOf(row.object) === row.prototype, 'captured source prototype changed')
  for (const row of into.canonical)
    check(mapGet.call(row.manager.prototypes, row.key) === row.entity, 'canonical numeric source prototype changed')
}
function currentFlags(recipe: FlagRecipe): Set<string> {
  const d = Object.getOwnPropertyDescriptor(recipe.object, '_set')
  check(
    d &&
      Object.hasOwn(d, 'value') &&
      same({ ...d, value: recipe.descriptor.value }, recipe.descriptor) &&
      types.isSet(d.value) &&
      !types.isProxy(d.value) &&
      Object.getPrototypeOf(d.value) === Set.prototype,
    'native mutable flag Set DATA structure changed',
  )
  return d.value as Set<string>
}
function allocation(into: Shape, manager: Manager, entity: AuthorityEntity): void {
  const ecs = entity as unknown as Entity
  check(ecs instanceof Entity && !types.isProxy(ecs) && ecs.manager === manager, 'genuine selected allocation required')
  inputDiagnosticOwner(ecs, entity.sourcePath + ' entity')
  for (const key of ['manager', 'id', 'sourcePath', 'map', 'base', 'components', 'prototype'] as const)
    pin(into, ecs, key)
  const components = ecs.components
  check(Array.isArray(components) && components.length <= 64, 'complete bounded component roster required')
  pin(into, components, 'length')
  for (let i = 0; i < components.length; i++) {
    const token = pin(into, components, String(i)) as Entity['components'][number]
    if (typeof token === 'function') {
      pin(into, token, 'componentName')
      pin(into, token, 'name')
    }
    const name = Entity.componentToName(token),
      component = pin(into, ecs, name)
    if (component && typeof component === 'object') {
      inputDiagnosticOwner(component, entity.sourcePath + '.' + name)
      pin(into, component, '_prototype')
    }
  }
  pin(into, entity.base, 'type')
  pin(into, entity.base, 'prototype')
  const prototype = mapGet.call(manager.prototypes, String(entity.base.prototype)) as Entity | undefined
  check(prototype && prototype.manager === manager, 'canonical source prototype required')
  into.canonical.push({ manager, key: String(entity.base.prototype), entity: prototype })
  inputDiagnosticOwner(prototype, 'canonical ' + String(entity.base.prototype) + ' entity')
  for (const key of ['manager', 'base', 'components'] as const) pin(into, prototype, key)
  pin(into, prototype.base, 'prototype')
  const list = prototype.components
  pin(into, list, 'length')
  for (let i = 0; i < list.length; i++) {
    const token = pin(into, list, String(i)) as Entity['components'][number]
    if (typeof token === 'function') {
      pin(into, token, 'componentName')
      pin(into, token, 'name')
    }
    const name = Entity.componentToName(token),
      part = pin(into, prototype, name)
    if (part && typeof part === 'object') pin(into, part, '_prototype')
  }
  const source = documentIdentity.call(manager, ecs),
    supplier = documentIdentity.call(manager, prototype)
  check(source && supplier, 'actual loader source suppliers required')
  into.leases.push(capture.call(manager, ecs))
  // Canonical map membership is rechecked by #current and #item, not inferred
  // from the loader hash or a future WorldCommit participant.
}
declare const sourceBaselineBrand: unique symbol
/** Opaque pre-startup source-allocation evidence, not a mutable world approval.
 * Dispose after Input construction (or startup failure); the Input captures its
 * own fresh current bindings and never depends on this token after binding. */
export interface OriginalNpcMotionInputSourceBaseline {
  readonly [sourceBaselineBrand]: true
  dispose(): void
}
interface InitialMember {
  readonly entity: WeakRef<AuthorityEntity>
  readonly id: string
  readonly path: string
  readonly map: WeakRef<AuthorityMap>
}
interface SourceBaseline {
  readonly sources: WeakRef<OriginalGroundSources>
  readonly manager: WeakRef<Manager>
  readonly selection: readonly string[]
  readonly shape: Shape
  readonly members: readonly InitialMember[]
  readonly held: ReadonlyMap<string, readonly WeakRef<AuthorityEntity>[]>
}
const sourceBaselines = new WeakMap<object, SourceBaseline>()
function disposeSourceBaseline(this: OriginalNpcMotionInputSourceBaseline): void {
  sourceBaselines.delete(this)
}
function sourceSelection(ids: readonly string[]): readonly string[] {
  check(
    Array.isArray(ids) &&
      !types.isProxy(ids) &&
      Object.getPrototypeOf(ids) === Array.prototype &&
      ids.length > 0 &&
      ids.length <= 128 &&
      Reflect.ownKeys(ids).length === ids.length + 1,
    'explicit dense selected NPC list required',
  )
  const selected: string[] = []
  for (let i = 0; i < ids.length; i++) {
    const d = Object.getOwnPropertyDescriptor(ids, String(i))
    check(
      d && Object.hasOwn(d, 'value') && typeof d.value === 'string' && !selected.includes(d.value),
      'unique ownDATA NPC source path required',
    )
    selected.push(d.value)
  }
  return Object.freeze(selected)
}
function sourceBaseline(
  value: OriginalNpcMotionInputSourceBaseline,
  sources: OriginalGroundSources,
  manager: Manager,
  ids: readonly string[],
): SourceBaseline {
  const current = value && typeof value === 'object' && !types.isProxy(value) ? sourceBaselines.get(value) : undefined
  check(
    current &&
      current.sources.deref() === sources &&
      current.manager.deref() === manager &&
      current.selection.length === ids.length &&
      current.selection.every((id, i) => id === ids[i]),
    'genuine current source baseline for the same world and selection required',
  )
  assertOriginalGroundSources(sources)
  review(current.shape)
  for (const lease of current.shape.leases) check(lease.isCurrent(), 'source baseline allocation expired')
  for (const row of current.members) {
    const entity = row.entity.deref(),
      map = row.map.deref()
    check(
      entity &&
        map &&
        inputRegistryGet(manager.entities, row.id) === entity &&
        entity.id === row.id &&
        entity.sourcePath === row.path &&
        entity.map === map &&
        map.entityManager === manager,
      'source baseline current allocation/map changed',
    )
  }
  review(current.shape)
  check(sourceBaselines.get(value) === current, 'source baseline disposed during review')
  return current
}
/** Capture only while the strict complete Ground initial-Manager proof still
 * passes. Source-projected inventory rows choose every initial held allocation;
 * arbitrary current inventory rows never create members. Registry replacement
 * later is allowed only with these SAME leases/components/canonical suppliers.
 * PC inventory values are deliberately not retained: startup owns those writes. */
export function captureOriginalNpcMotionInputSourceBaseline(
  sources: OriginalGroundSources,
  manager: Manager,
  actorIds: readonly string[],
): OriginalNpcMotionInputSourceBaseline {
  check(manager instanceof Manager && !types.isProxy(manager), 'genuine source baseline Manager required')
  const ids = sourceSelection(actorIds)
  assertOriginalGroundSourcesInitialManager(sources, manager)
  const s = shape(),
    members: InitialMember[] = [],
    held = new Map<string, readonly WeakRef<AuthorityEntity>[]>(),
    seen = new Set<AuthorityEntity>(),
    values = Array.from(inputRegistryValues(manager.entities) as Iterable<AuthorityEntity>)
  const member = (entity: AuthorityEntity) => {
    if (seen.has(entity)) return
    seen.add(entity)
    allocation(s, manager, entity)
    check(
      entity.map && entity.map.entityManager === manager && inputRegistryGet(manager.entities, entity.id) === entity,
      'source baseline member is not current',
    )
    members.push({ entity: new WeakRef(entity), id: entity.id, path: entity.sourcePath, map: new WeakRef(entity.map) })
  }
  const player = inputRegistryGet(manager.entities, '0') as AuthorityEntity | undefined
  check(
    player &&
      player.id === '0' &&
      player.sourcePath === '16086.json' &&
      player.base.type === 'Pc' &&
      player.base.prototype === 16086,
    'genuine controlled source PC baseline required',
  )
  member(player)
  for (const path of ids) {
    const matches = values.filter(row => row.sourcePath === path)
    check(matches.length === 1, 'selected source baseline NPC is missing or duplicated')
    const actor = matches[0]!,
      proof = sources.maps
        .find(row => row.mapId === actor.map.id)
        ?.proof.objects.find(row => row.census.relativePath === path)
    check(
      proof &&
        actor.map === player.map &&
        actor.base.type === 'Npc' &&
        proof.census.type === 'Npc' &&
        proof.census.prototypeId === actor.base.prototype &&
        [17106, 17262].includes(actor.base.prototype),
      'selected source baseline NPC proof required',
    )
    member(actor)
    const raw = proof.projectedDocument.Critter as { inventory?: unknown; inventoryIndex?: unknown } | undefined,
      expected = raw?.inventory
    check(
      Array.isArray(expected) && expected.length <= 1024 && raw?.inventoryIndex === expected.length,
      'complete projected source NPC inventory required',
    )
    const initial = shape(),
      component = pin(initial, actor, 'critter') as AuthorityEntity['critter']
    check(component, 'source baseline Critter required')
    const actual = pin(initial, component, 'inventory')
    check(
      Array.isArray(actual) &&
        !types.isProxy(actual) &&
        Object.getPrototypeOf(actual) === Array.prototype &&
        actual.length === expected.length &&
        pin(initial, component, 'inventoryIndex') === expected.length,
      'current source NPC inventory differs',
    )
    pin(initial, actual, 'length')
    const items: WeakRef<AuthorityEntity>[] = [],
      itemIds = new Set<string>(),
      slots = new Set<number>()
    for (let index = 0; index < expected.length; index++) {
      const row = expected[index] as { id?: unknown; slot?: unknown }
      check(
        row &&
          typeof row.id === 'string' &&
          Number.isInteger(row.slot) &&
          !itemIds.has(row.id) &&
          !slots.has(row.slot as number),
        'unique complete source inventory row required',
      )
      itemIds.add(row.id)
      slots.add(row.slot as number)
      const entry = pin(initial, actual, String(index))
      check(
        entry &&
          typeof entry === 'object' &&
          pin(initial, entry, 'id') === row.id &&
          pin(initial, entry, 'slot') === row.slot,
        'current NPC inventory row differs from source',
      )
      const found = values.filter(entity => entity.sourcePath === row.id)
      check(found.length === 1, 'source held allocation is missing or duplicated')
      const item = found[0]!,
        itemProof = sources.maps
          .find(value => value.mapId === item.map.id)
          ?.proof.objects.find(value => value.census.relativePath === row.id),
        projected = itemProof?.projectedDocument.Item as { parent?: unknown; invLocation?: unknown } | undefined
      check(
        itemProof &&
          ['Armor', 'Key'].includes(item.base.type) &&
          itemProof.census.type === item.base.type &&
          itemProof.census.prototypeId === item.base.prototype &&
          item.map === actor.map &&
          projected &&
          projected.parent === path,
        'initial held source Armor/Key proof required',
      )
      const part = pin(initial, item, 'item') as ItemEntity['item']
      check(
        part && pin(initial, part, 'parent') === path && pin(initial, part, 'invLocation') === projected.invLocation,
        'initial held source parent/location differs',
      )
      const flags = pin(initial, item.base, 'flags')
      check(
        flags instanceof Flags && (!types.isProxy(flags) || structureTarget.call(Prototype, flags) instanceof Flags),
        'genuine held source Flags required',
      )
      const descriptor = Object.getOwnPropertyDescriptor(flags, '_set')
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'native held source flag Set required')
      const set = currentFlags({ object: flags, descriptor })
      check(
        setHas.call(set, 'Inventory') && !setHas.call(set, 'Destroyed') && !setHas.call(set, 'Off'),
        'initial held source Inventory flags required',
      )
      member(item)
      items.push(new WeakRef(item))
    }
    review(initial)
    held.set(path, Object.freeze(items))
  }
  assertOriginalGroundSourcesInitialManager(sources, manager)
  review(s)
  const token = Object.freeze({ dispose: disposeSourceBaseline }) as unknown as OriginalNpcMotionInputSourceBaseline
  sourceBaselines.set(token, {
    sources: new WeakRef(sources),
    manager: new WeakRef(manager),
    selection: ids,
    shape: s,
    members: Object.freeze(members),
    held,
  })
  try {
    sourceBaseline(token, sources, manager, ids)
  } catch (error) {
    token.dispose()
    throw error
  }
  return token
}
/** Read-only source NPC inputs. This is separate from controlled PC/follower
 * policy and grants no ART, Run request, movement, Kill or damage write. Source
 * resource/stat effects and every currently carried item remain fresh reads.
 * Initial Armor/Key weight is bound to genuine complete Ground source bytes;
 * other items require Ownership's already installed genuine weight capability.
 * No unknown row is assigned zero and no initial empty inventory is assumed.
 */
export default class AuthorityOriginalNpcMotionInputs {
  readonly profile = 'selected-source-npc17106-17262-motion-inputs-v1' as const
  #options: AuthorityOriginalNpcMotionInputOptions | null
  #equipment = new InputEquipmentMap<AuthorityEntity, EquipmentRole>()
  #agenda = new InputEquipmentMap<AuthorityEntity, AgendaRole>()
  #lifetimes = new Map<
    AuthorityEntity,
    Readonly<{ owner: WeakRef<AuthorityOriginalNpcDestruction>; world: WeakRef<AuthorityOriginalSpellWorld> }>
  >()
  #shape = shape()
  #actors: Actor[] = []
  #items = new Map<string, Item>()
  #flags: FlagRecipe[] = []
  #baseFlags = new Map<AuthorityEntity, FlagRecipe>()
  #npcFlags: FlagRecipe[] = []
  #epoch: string
  #reading = false
  #binding: Binding | null = null
  #itemFlags: ItemFlagsBinding | null = null
  #reservation: object | null = null
  #transitioning = false
  #retired = new WeakSet<object>()
  #disposed = false
  constructor(options: AuthorityOriginalNpcMotionInputOptions) {
    const keys = [
      'manager',
      'map',
      'player',
      'scripts',
      'resources',
      'ownership',
      'catalog',
      'groundSources',
      'actorIds',
    ] as const
    check(
      options &&
        typeof options === 'object' &&
        !types.isProxy(options) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(options)) &&
        Reflect.ownKeys(options).length === keys.length + (Object.hasOwn(options, 'sourceBaseline') ? 1 : 0),
      'exact NPC input options required',
    )
    const copy: Record<string, unknown> = {}
    for (const key of [...keys, ...(Object.hasOwn(options, 'sourceBaseline') ? (['sourceBaseline'] as const) : [])]) {
      const d = Object.getOwnPropertyDescriptor(options, key)
      check(d && Object.hasOwn(d, 'value'), 'NPC input options require own DATA')
      copy[key] = d.value
    }
    options = Object.freeze(copy) as unknown as AuthorityOriginalNpcMotionInputOptions
    const supplied = options.actorIds
    check(
      Array.isArray(supplied) &&
        !types.isProxy(supplied) &&
        Object.getPrototypeOf(supplied) === Array.prototype &&
        supplied.length > 0 &&
        supplied.length <= 128 &&
        Reflect.ownKeys(supplied).length === supplied.length + 1,
      'explicit dense selected NPC list required',
    )
    const selection: string[] = []
    for (let i = 0; i < supplied.length; i++) {
      const d = Object.getOwnPropertyDescriptor(supplied, String(i))
      check(
        d && Object.hasOwn(d, 'value') && typeof d.value === 'string' && !selection.includes(d.value),
        'unique ownDATA NPC source path required',
      )
      selection.push(d.value)
    }
    options = Object.freeze({ ...options, actorIds: Object.freeze(selection) })
    check(
      options.manager instanceof Manager &&
        !types.isProxy(options.manager) &&
        options.player instanceof Entity &&
        options.player.id === '0' &&
        options.player.sourcePath === '16086.json' &&
        options.player.map === options.map &&
        options.map.entityManager === options.manager &&
        options.scripts instanceof AuthorityScripts &&
        options.resources instanceof AuthorityResources,
      'genuine same source world required',
    )
    assertOriginalSocialCatalog(options.catalog)
    assertInventoryOwnershipBindings(options.ownership, options.map, options.player)
    const sourceToken = options.sourceBaseline,
      baseline =
        sourceToken === undefined
          ? undefined
          : sourceBaseline(sourceToken, options.groundSources, options.manager, options.actorIds)
    if (!baseline) assertOriginalGroundSourcesInitialManager(options.groundSources, options.manager)
    check(
      readAuthorityScriptsBindingMap(options.scripts, options.player) === options.map,
      'genuine Script source world required',
    )
    const ids = options.actorIds,
      retained = { ...options }
    delete retained.sourceBaseline
    options = Object.freeze(retained)
    this.#options = options
    this.#epoch = epoch(options.resources)
    const s = this.#shape
    for (const key of ['entities', 'prototypes'] as const) pin(s, options.manager, key)
    pin(s, Entity, 'componentToName')
    pin(s, options.map, 'entityManager')
    pin(s, options.map, 'id')
    if (options.map instanceof GameMap) {
      const world = pin(s, options.map, 'world')
      check(world && typeof world === 'object', 'genuine map world required')
      pin(s, world, 'entityManager')
    }
    check(
      (inputOwnedRegistryMetadata(options.manager.entities) || options.manager.entities.get === mapGet) &&
        options.manager.prototypes.get === mapGet,
      'native registry lookup required',
    )
    pin(s, options.manager.entities, 'get')
    pin(s, options.manager.prototypes, 'get')
    pin(s, options.scripts, 'engine')
    pin(s, options.ownership, 'actor')
    pin(s, options.ownership, 'bindingMap')
    check(
      options.ownership.actor === options.player && options.ownership.bindingMap === options.map,
      'selected genuine Ownership world required',
    )
    allocation(s, options.manager, options.player)
    pin(s, options.player, 'spell')
    const flags = (into: Shape, component: object): FlagRecipe => {
      const value = pin(into, component, 'flags')
      check(
        value instanceof Flags && (!types.isProxy(value) || structureTarget.call(Prototype, value) instanceof Flags),
        'native source Flags or genuine loader Flags proxy required',
      )
      const descriptor = Object.getOwnPropertyDescriptor(value, '_set')
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'native source Set DATA required')
      if (!into.nodes.some(row => row.object === value))
        into.nodes.push({ object: value, prototype: Object.getPrototypeOf(value) })
      const recipe = { object: value, descriptor }
      currentFlags(recipe)
      return recipe
    }
    check(options.player.spell, 'controlled source Spell required')
    this.#flags.push(flags(s, options.player.spell))
    const selected = new Set<string>()
    for (let index = 0; index < ids.length; index++) {
      const d = Object.getOwnPropertyDescriptor(ids, String(index))
      check(
        d && Object.hasOwn(d, 'value') && typeof d.value === 'string' && !selected.has(d.value),
        'unique ownDATA NPC source path required',
      )
      const path = d.value as string
      selected.add(path)
      const matches = Array.from(inputRegistryValues(options.manager.entities) as Iterable<Entity>).filter(
        row => row.sourcePath === path,
      )
      check(matches.length === 1, 'selected source NPC is missing or duplicated')
      const entity = matches[0]! as unknown as AuthorityEntity,
        source = originalSocialActor(options.catalog, path),
        ordinary = deriveReviewedOriginalOrdinaryStats(options.catalog, path)
      check(
        entity !== options.player &&
          entity.map === options.map &&
          source.mapId === options.map.id &&
          source.role === 'source' &&
          source.type === 'Npc' &&
          entity.base.type === 'Npc' &&
          entity.base.prototype === source.prototype &&
          (source.prototype === 17106
            ? ordinary.profile === 'source-human-lukan84-64'
            : source.prototype === 17262 && ordinary.profile === 'source-halfogre-hench85-71'),
        'selected source NPC effect/stat profile required',
      )
      const aid = originalSocialInt(source, 'CURRENT_AID') >>> 0,
        body = (aid >>> 24) & 7
      check(body === (source.prototype === 17106 ? 0 : 3), 'reviewed source NPC ART body type required')
      allocation(s, options.manager, entity)
      for (const key of ['critter', 'spell', 'npc'] as const) pin(s, entity, key)
      check(entity.critter && entity.spell && entity.npc, 'complete source NPC Critter/Spell/Npc required')
      this.#flags.push(flags(s, entity.critter), flags(s, entity.spell))
      this.#baseFlags.set(entity, flags(s, entity.base))
      const raw = pin(s, entity.critter, 'stats')
      check(raw && typeof raw === 'object', 'source base stat projection required')
      for (const [slot, key] of [
        ...ATTRIBUTE_IDS.entries(),
        [11, 'speed'],
        [17, 'level'],
        [24, 'poisonLevel'],
      ] as readonly (readonly [number, string])[]) {
        const cell = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', slot)
        check(cell.kind === 'value' && pin(s, raw, key) === cell.value, 'source raw stat differs: ' + key)
      }
      check(
        originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 11).kind === 'value' &&
          Reflect.get(raw, 'speed') === 0 &&
          Reflect.get(raw, 'poisonLevel') === 0,
        'ordinary source speed/poison branch required',
      )
      check(
        pin(s, raw, 'race') === (source.prototype === 17106 ? 'Human' : 'HalfOgre'),
        'source race projection differs',
      )
      for (const [component, key, names] of [
        [entity.base, 'health', ['HP_PTS', 'HP_ADJ', 'HP_DAMAGE']],
        [entity.critter, 'fatigue', ['CRITTER_FATIGUE_PTS', 'CRITTER_FATIGUE_ADJ', 'CRITTER_FATIGUE_DAMAGE']],
      ] as const) {
        const seed = pin(s, component, key)
        check(seed && typeof seed === 'object', 'complete source resource seed required')
        for (const [i, field] of ['points', 'adjustment', 'damage'].entries())
          check(pin(s, seed, field) === originalSocialInt(source, names[i]!), 'current raw resource seed differs')
      }
      const npcFlags = flags(s, entity.npc),
        npcSet = currentFlags(npcFlags)
      check(
        setSize.call(npcSet) === 2 && setHas.call(npcSet, 'WaypointsDay') && setHas.call(npcSet, 'CheckWield'),
        'reviewed NPC66 flags required',
      )
      // Store this mutable flag set separately: these reviewed flags must stay
      // exact; unrelated moving location/current-word fields remain unpinned.
      pin(s, entity.npc, 'flags')
      this.#npcFlags.push(npcFlags)
      const row: Actor = {
        entity,
        id: entity.id,
        path,
        body: body as 0 | 3,
        resource: source.prototype === 17106 ? 'original-npc84-64' : 'original-npc85-71',
        stats: Object.freeze(ATTRIBUTE_IDS.map((_, i) => ordinary.stats[i]!)),
      }
      this.#actors.push(row)
      check(
        readAuthorityResourceActor(options.resources, entity).profile === row.resource,
        'selected NPC must have its genuine Resource profile',
      )
      const inventory = ownerView.call(options.ownership, path)
      check(
        inventory.entity === entity && inventory.inventoryIndex === inventory.entries.length,
        'complete current NPC inventory required',
      )
      for (const entry of inventory.entries) {
        if (this.#items.has(entry.id)) continue
        const view = itemView.call(options.ownership, entry.id)
        check(
          view && !view.destroyed && view.parent === path && view.projectedInventory,
          'source NPC held item differs',
        )
        const item = view.entity,
          proof = options.groundSources.maps
            .find(row => row.mapId === item.map.id)
            ?.proof.objects.find(row => row.census.relativePath === entry.id)
        if (baseline)
          check(
            baseline.held.get(path)?.some(member => member.deref() === item),
            'current initial held item was not in the pre-startup source roster',
          )
        check(
          proof &&
            proof.census.type === item.base.type &&
            proof.census.prototypeId === item.base.prototype &&
            ['Armor', 'Key'].includes(item.base.type),
          'initial NPC item needs exact source Armor/Key proof',
        )
        const rawWeight = proof.effectiveFields.ITEM_WEIGHT,
          magic = proof.effectiveFields.ITEM_MAGIC_WEIGHT_ADJ
        check(
          typeof rawWeight === 'number' &&
            Number.isInteger(rawWeight) &&
            rawWeight >= 0 &&
            rawWeight <= 0x7fffffff &&
            magic === 0,
          'reviewed source item weight/nonmagic adjustment required',
        )
        const is = shape()
        allocation(is, options.manager, item)
        pin(is, item, 'item')
        check(item.item, 'source Item component required')
        check(
          pin(is, item.item, 'weight') === rawWeight && pin(is, item.item, 'magicWeightAdj') === 0,
          'current source item weight differs',
        )
        const weight = originalInventoryItemWeight({
          type: item.base.type as 'Armor' | 'Key',
          baseWeight: rawWeight,
          effectiveMagicWeightAdjustment: 0,
          ammoQuantity: null,
        })
        this.#items.set(entry.id, {
          entity: item,
          id: item.id,
          path: entry.id,
          weight,
          shape: is,
          flags: flags(is, item.base),
        })
      }
    }
    owners.add(this)
    try {
      for (const row of this.#actors) this.read(row.entity)
      if (sourceToken !== undefined)
        sourceBaseline(sourceToken, options.groundSources, options.manager, options.actorIds)
    } catch (error) {
      owners.delete(this)
      this.#options = null
      throw error
    }
    disposalOwners.add(this)
  }
  /** Identity/source-membership seam for a separately reviewed fresh planner
   * reader. No new source row, weight, resistance or pending phase is granted. */
  assertPlannerBindings(
    manager: Manager,
    map: AuthorityMap,
    player: ActorEntity,
    actor: AuthorityEntity,
    scripts: AuthorityScripts,
    resources: AuthorityResources,
    ownership: InventoryOwnership,
    catalog: OriginalSocialCatalog,
    groundSources: OriginalGroundSources,
    item?: ItemEntity,
  ): void {
    const o = this.#scope()
    check(
      o.manager === manager &&
        o.map === map &&
        o.player === player &&
        o.scripts === scripts &&
        o.resources === resources &&
        o.ownership === ownership &&
        o.catalog === catalog &&
        o.groundSources === groundSources,
      'planner supplier tuple differs',
    )
    check(!this.#reading && !this.#transitioning, 'finish input callback transition before planner review')
    this.#current(actor)
    if (item) {
      const row = [...this.#items.values()].find(row => row.entity === item)
      check(row, 'planner item was not initially admitted')
      this.#item(row)
    }
    this.#current(actor)
  }
  enrollNpcEquipment(owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected): void {
    const o = this.#scope()
    check(
      !this.#reading && !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning,
      'quiescent NPC inputs required for equipment enrollment',
    )
    check(
      supplied && typeof supplied === 'object' && !types.isProxy(supplied) && inputEquipmentKeys(supplied).length === 3,
      'exact equipment Input tuple required',
    )
    const read = (key: 'root' | 'actor' | 'metadata') => {
        const d = inputEquipmentDescriptor(supplied, key)
        check(d && inputEquipmentHasOwn(d, 'value'), 'equipment Input tuple must be DATA')
        return d.value
      },
      expected = inputEquipmentFreeze({
        root: read('root'),
        actor: read('actor'),
        metadata: read('metadata'),
      }) as AuthorityOriginalNpcEquipmentExpected,
      view = equipmentView(owner, expected),
      options = view.owners.options
    check(
      !inputEquipmentApply(inputEquipmentMapHas, this.#equipment, [expected.actor]) &&
        view.root.manager === o.manager &&
        view.root.map === o.map &&
        view.root.player === o.player &&
        view.root.scripts === o.scripts &&
        view.root.resources === o.resources &&
        view.root.ownership === o.ownership &&
        view.root.catalog === o.catalog &&
        view.root.sources === o.groundSources &&
        options.inputs === this &&
        options.actor === expected.actor &&
        options.social === view.social,
      'foreign or duplicate equipment Input role',
    )
    this.#current(expected.actor)
    readOriginalSocialNpcEquipmentFlags(view.social, owner, expected)
    const next = new InputEquipmentMap<AuthorityEntity, EquipmentRole>()
    inputEquipmentApply(inputEquipmentMapEach, this.#equipment, [
      (value: EquipmentRole, key: AuthorityEntity) => inputEquipmentApply(inputEquipmentMapSet, next, [key, value]),
    ])
    inputEquipmentApply(inputEquipmentMapSet, next, [
      expected.actor,
      inputEquipmentFreeze({ owner: new InputEquipmentWeakRef(owner), social: view.social, expected }),
    ])
    this.#equipment = next
  }
  enrollNpcAgenda(owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected): void {
    const o = this.#scope()
    check(
      !this.#reading && !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning,
      'quiescent NPC inputs required for agenda enrollment',
    )
    check(
      supplied && typeof supplied === 'object' && !types.isProxy(supplied) && inputEquipmentKeys(supplied).length === 3,
      'exact agenda Input tuple required',
    )
    const read = (key: 'root' | 'actor' | 'metadata') => {
        const d = inputEquipmentDescriptor(supplied, key)
        check(d && inputEquipmentHasOwn(d, 'value'), 'agenda Input tuple must be DATA')
        return d.value
      },
      expected = inputEquipmentFreeze({
        root: read('root'),
        actor: read('actor'),
        metadata: read('metadata'),
      }) as AuthorityOriginalNpcAgendaExpected,
      view = agendaView(owner, expected),
      options = view.owners.options,
      equipment = inputEquipmentApply(inputEquipmentMapGet, this.#equipment, [expected.actor]) as
        | EquipmentRole
        | undefined
    check(
      !inputEquipmentApply(inputEquipmentMapHas, this.#agenda, [expected.actor]) &&
        view.actor === expected.actor &&
        view.metadata === expected.metadata &&
        equipment &&
        inputEquipmentApply(inputEquipmentDeref, equipment.owner, []) === view.equipment &&
        equipment.expected.root === expected.root &&
        equipment.expected.metadata === expected.metadata &&
        equipment.social === view.social &&
        view.root.manager === o.manager &&
        view.root.map === o.map &&
        view.root.player === o.player &&
        view.root.scripts === o.scripts &&
        view.root.resources === o.resources &&
        view.root.ownership === o.ownership &&
        view.root.catalog === o.catalog &&
        view.root.sources === o.groundSources &&
        options.inputs === this &&
        options.actor === expected.actor &&
        options.social === view.social,
      'foreign or duplicate agenda Input role',
    )
    this.#current(expected.actor)
    readOriginalSocialNpcAgendaFlags(view.social, owner, expected)
    const closing = agendaView(owner, expected)
    check(
      closing.owners === view.owners &&
        closing.social === view.social &&
        closing.equipment === view.equipment &&
        closing.actorMetadata === view.actorMetadata,
      'agenda Input enrollment changed during providers',
    )
    const next = new InputEquipmentMap<AuthorityEntity, AgendaRole>()
    inputEquipmentApply(inputEquipmentMapEach, this.#agenda, [
      (value: AgendaRole, key: AuthorityEntity) => inputEquipmentApply(inputEquipmentMapSet, next, [key, value]),
    ])
    inputEquipmentApply(inputEquipmentMapSet, next, [
      expected.actor,
      inputEquipmentFreeze({ owner: new InputEquipmentWeakRef(owner), social: view.social, expected }),
    ])
    this.#agenda = next
  }
  #scope(): AuthorityOriginalNpcMotionInputOptions {
    check(this.#options && owners.has(this), 'input owner ended')
    return this.#options
  }
  #actor(actor: AuthorityEntity): Actor {
    const row = this.#actors.find(row => row.entity === actor)
    check(row, 'NPC was not explicitly admitted')
    return row
  }
  #current(actor: AuthorityEntity, expectedEpoch = this.#epoch): Actor {
    const o = this.#scope(),
      row = this.#actor(actor)
    review(this.#shape)
    check(
      (inputOwnedRegistryMetadata(o.manager.entities) || o.manager.entities.get === mapGet) &&
        o.manager.prototypes.get === mapGet,
      'native registry lookup changed',
    )
    for (const lease of this.#shape.leases) check(lease.isCurrent(), 'selected source allocation expired')
    check(
      inputRegistryGet(o.manager.entities, row.id) === actor &&
        actor.id === row.id &&
        actor.sourcePath === row.path &&
        actor.map === o.map &&
        o.player.map === o.map &&
        o.map.entityManager === o.manager &&
        epoch(o.resources) === expectedEpoch,
      'selected source allocation/world/Resource epoch changed',
    )
    this.#semanticFlags()
    review(this.#shape)
    return row
  }
  #flagSnapshot(equipmentPhase?: EquipmentPhase, agendaPhase?: AgendaPhase): FlagSnapshot {
    const snapshot: { rows: FlagWitness[]; off: FlagSnapshot['off'][number][] } = { rows: [], off: [] }
    this.#reviewFlags(equipmentPhase, agendaPhase, snapshot)
    return snapshot
  }
  /** Check-only callers need every current flag/provider review, but no retained
   * identity witnesses. Collect them only for readers that later compare them. */
  #reviewFlags(
    equipmentPhase?: EquipmentPhase,
    agendaPhase?: AgendaPhase,
    snapshot?: { rows: FlagWitness[]; off: FlagSnapshot['off'][number][] },
  ): void {
    const read = (recipe: FlagRecipe): Set<string> => {
      const value = currentFlags(recipe)
      if (snapshot) snapshot.rows.push({ recipe, value })
      return value
    }
    for (const recipe of this.#flags)
      check(setSize.call(read(recipe)) === 0, 'ordinary NPC/controlled Spell/Critter flags must remain empty')
    for (const [actor, recipe] of this.#baseFlags) {
      const flags = read(recipe),
        descriptor = Object.getOwnPropertyDescriptor(actor, 'scriptOff')
      check(!descriptor || Object.hasOwn(descriptor, 'value'), 'source NPC Off state must be DATA')
      const role = this.#lifetimes.get(actor),
        owner = role?.owner.deref()
      if (role) {
        check(owner && role.world.deref(), 'Source NPC lifetime role expired')
        const value = readAuthorityNpcDestructionInputFlags(owner, this, actor)
        check(
          setHas.call(flags, 'Destroyed') === value.destroyed &&
            (descriptor?.value ?? setHas.call(flags, 'Off')) === value.off,
          'Source NPC lifetime flags differ',
        )
      } else
        check(
          !descriptor?.value && !setHas.call(flags, 'Off') && !setHas.call(flags, 'Destroyed'),
          'source NPC is off or destroyed',
        )
      if (snapshot) snapshot.off.push({ actor, descriptor })
    }
    for (let index = 0; index < this.#npcFlags.length; index++) {
      const recipe = this.#npcFlags[index]!,
        flags = read(recipe),
        actor = this.#actors[index]!.entity,
        role = inputEquipmentApply(inputEquipmentMapGet, this.#equipment, [actor]) as EquipmentRole | undefined
      if (!role) {
        check(
          setSize.call(flags) === 2 && setHas.call(flags, 'WaypointsDay') && setHas.call(flags, 'CheckWield'),
          'NPC66 flags changed',
        )
        continue
      }
      const owner = inputEquipmentApply(inputEquipmentDeref, role.owner, []) as
        | AuthorityOriginalNpcEquipment
        | undefined
      check(owner, 'equipment Input owner expired')
      let restoring: Parameters<typeof readOriginalSocialNpcEquipmentFlags>[3]
      if (equipmentPhase) {
        const c = equipmentPhase.flags
        check(c.owner === owner && c.root === role.expected.root, 'equipment Input restore owner differs')
        const context: OriginalSocialNpcEquipmentRestoreContext = {
          owner: c.owner,
          root: c.root,
          token: c.token,
          generation: equipmentPhase.generation,
          transaction: c.transaction,
        }
        restoring = { context, proof: c.proof, phase: equipmentPhase.phase }
      }
      const word = readOriginalSocialNpcEquipmentFlags(role.social, owner, role.expected, restoring).npcFlags,
        agenda = inputEquipmentApply(inputEquipmentMapGet, this.#agenda, [actor]) as AgendaRole | undefined
      if (agenda) {
        const agendaOwner = inputEquipmentApply(inputEquipmentDeref, agenda.owner, []) as
          | AuthorityOriginalNpcAgenda
          | undefined
        check(agendaOwner, 'agenda Input owner expired')
        let agendaRestoring: Parameters<typeof readOriginalSocialNpcAgendaFlags>[3]
        if (agendaPhase) {
          const c = agendaPhase.flags
          check(
            c.owner === agendaOwner &&
              c.root === agenda.expected.root &&
              equipmentPhase &&
              c.proof === equipmentPhase.flags.proof &&
              agendaPhase.generation === equipmentPhase.generation,
            'agenda Input restore owner or generation differs',
          )
          const context: OriginalSocialNpcAgendaRestoreContext = {
            owner: c.owner,
            root: c.root,
            token: c.token,
            generation: agendaPhase.generation,
            transaction: c.transaction,
          }
          agendaRestoring = { context, proof: c.proof, phase: agendaPhase.phase }
        }
        check(
          agenda.social === role.social &&
            agenda.expected.root === role.expected.root &&
            agenda.expected.metadata === role.expected.metadata &&
            readOriginalSocialNpcAgendaFlags(agenda.social, agendaOwner, agenda.expected, agendaRestoring).npcFlags ===
              word,
          'agenda and equipment Input flag words differ',
        )
      }
      const count = 1 + (word & 64 ? 1 : 0) + (word & 128 ? 1 : 0) + (agenda && word & 512 ? 1 : 0)
      check(
        currentFlags(recipe) === flags &&
          setSize.call(flags) === count &&
          setHas.call(flags, 'WaypointsDay') &&
          setHas.call(flags, 'CheckWield') === !!(word & 64) &&
          setHas.call(flags, 'CheckWeapon') === !!(word & 128) &&
          setHas.call(flags, 'WaypointsBed') === !!(agenda && word & 512),
        'genuine enrolled NPC flag projection changed',
      )
    }
  }
  #verifyFlags(snapshot: FlagSnapshot, equipmentPhase?: EquipmentPhase, agendaPhase?: AgendaPhase): void {
    for (const row of snapshot.rows)
      check(currentFlags(row.recipe) === row.value, 'native flag Set changed during current read')
    for (const row of snapshot.off)
      check(
        same(row.descriptor, Object.getOwnPropertyDescriptor(row.actor, 'scriptOff')),
        'native Off state changed during current read',
      )
    this.#reviewFlags(equipmentPhase, agendaPhase)
  }
  #semanticFlags(): void {
    this.#reviewFlags()
  }
  #itemState(item: Item, registry: ReadonlyMap<string, Entity>): FlagWitness {
    const o = this.#scope()
    review(item.shape)
    check(
      (inputOwnedRegistryMetadata(o.manager.entities) || o.manager.entities.get === mapGet) &&
        o.manager.prototypes.get === mapGet,
      'native item registry lookup changed',
    )
    for (const lease of item.shape.leases) check(lease.isCurrent(), 'held source item allocation expired')
    check(
      inputRegistryGet(registry, item.id) === item.entity &&
        item.entity.id === item.id &&
        item.entity.sourcePath === item.path &&
        item.entity.map === o.map,
      'held source item allocation changed',
    )
    review(item.shape)
    return { recipe: item.flags, value: currentFlags(item.flags) }
  }
  #item(item: Item): FlagWitness {
    const row = this.#itemState(item, this.#scope().manager.entities)
    check(
      !setHas.call(row.value, 'Off') && !setHas.call(row.value, 'Destroyed'),
      'held source item is off or destroyed',
    )
    return row
  }
  #restoreItems(
    proof: OwnershipTerrainFlags | undefined,
    registry: ReadonlyMap<string, Entity>,
  ): Readonly<{ items: Map<string, Item>; transitions: readonly OwnershipTerrainFlagTransition[] }> {
    const o = this.#scope(),
      items = new Map(this.#items),
      transitions: OwnershipTerrainFlagTransition[] = []
    for (const item of this.#items.values()) this.#itemState(item, registry)
    if (proof === undefined) return { items: this.#items, transitions }
    const view = readSelectedOwnershipTerrainFlags(
      proof,
      o.manager,
      registry,
      [...this.#items.values()].map(item => item.entity),
    )
    check(view.phase === 'before' && view.epoch === 0, 'fresh epoch0 NPC ownership Flags proof must precede apply')
    const rows = new Map(view.rows.map(row => [row.entity, row]))
    check(rows.size === view.rows.length, 'duplicate ownership Flags transition')
    // Cover every initially admitted item, including one now held by the PC:
    // returning it to this NPC later must not revive an obsolete Flags edge.
    for (const [id, item] of this.#items) {
      const row = rows.get(item.entity)
      if (!row) continue
      check(
        row.base === item.entity.base && row.before === item.flags.object,
        'ownership Flags transition does not match captured source item',
      )
      const next = row.after
      check(next instanceof Flags && !types.isProxy(next), 'genuine owned replacement Flags required')
      const descriptor = Object.getOwnPropertyDescriptor(next, '_set')
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'replacement native Flags Set DATA required')
      const flags: FlagRecipe = { object: next, descriptor }
      currentFlags(flags)
      let replaced = 0
      const fields = item.shape.fields.map(edge => {
        if (edge.object !== row.base || edge.key !== 'flags') return edge
        check(
          !edge.descriptor || (Object.hasOwn(edge.descriptor, 'value') && edge.descriptor.writable),
          'captured writable source Flags DATA edge required',
        )
        replaced++
        // This is precisely prepareExactWrites' descriptor policy. Inherited
        // canonical/source edges stay pinned and are never recaptured.
        return {
          ...edge,
          descriptor: edge.descriptor
            ? { ...edge.descriptor, value: next }
            : { value: next, writable: true, configurable: true, enumerable: true },
        }
      })
      check(replaced === 1, 'exact captured source Base.flags edge required')
      const nodes = item.shape.nodes.filter(node => node.object !== item.flags.object)
      nodes.push({ object: next, prototype: Object.getPrototypeOf(next) })
      items.set(id, {
        ...item,
        shape: { fields, nodes, leases: item.shape.leases, canonical: item.shape.canonical },
        flags,
      })
      transitions.push(row)
    }
    return { items, transitions: Object.freeze(transitions) }
  }
  #inventory(
    row: Actor,
    draft?: ScriptTransactionDraft,
    pickupOperands?: AuthorityRawPlanningData,
  ): Readonly<{
    weight: number
    signature: string
    leases: readonly EntityAllocationLease[]
    known: readonly Item[]
    flags: readonly FlagWitness[]
  }> {
    const o = this.#scope(),
      owner = ownerView.call(o.ownership, row.path, draft),
      seen = new Set<string>(),
      slots = new Set<number>(),
      facts: unknown[] = [],
      leases: EntityAllocationLease[] = [],
      known: Item[] = [],
      flags: FlagWitness[] = []
    check(
      owner.entity === row.entity &&
        Number.isInteger(owner.inventoryIndex) &&
        owner.inventoryIndex === owner.entries.length &&
        owner.entries.length <= 1024,
      'complete native NPC inventory count/list required',
    )
    let weight = 0
    for (const entry of owner.entries) {
      check(
        typeof entry.id === 'string' &&
          !seen.has(entry.id) &&
          Number.isInteger(entry.slot) &&
          entry.slot >= 0 &&
          !slots.has(entry.slot),
        'unique current NPC inventory entries required',
      )
      seen.add(entry.id)
      slots.add(entry.slot)
      const view = itemView.call(o.ownership, entry.id, draft)
      check(
        view && !view.destroyed && view.parent === row.path && view.projectedInventory && view.map === o.map,
        'current native NPC parent/list differs',
      )
      if (pickupOperands) {
        const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(pickupOperands, value, key),
          base = field(view.entity, 'base'),
          part = field(view.entity, 'item')
        for (const key of ['manager', 'id', 'sourcePath', 'map'] as const) field(view.entity, key)
        for (const key of ['type', 'prototype'] as const) field(base, key)
        for (const key of ['weight', 'magicWeightAdj', 'parent', 'invLocation'] as const) field(part, key)
        readAuthorityRawPlanningFlags(pickupOperands, field(base, 'flags'), pickupBaseFlagNames)
        readAuthorityRawPlanningFlags(pickupOperands, field(part, 'flags'), pickupItemFlagNames)
        const ammo = field(view.entity, 'ammo')
        if (ammo && typeof ammo === 'object') field(ammo, 'quantity')
      }
      const source = this.#items.get(entry.id)
      let value: number
      if (source) {
        check(source.entity === view.entity, 'held source item replaced')
        flags.push(this.#item(source))
        known.push(source)
        value = source.weight
      } else value = knownWeight.call(o.ownership, view.entity)
      check(
        Number.isInteger(value) && value >= 0 && value <= 0x7fffffff && weight <= 0x7fffffff - value,
        'current NPC carrying weight exceeds reviewed signed32 profile',
      )
      leases.push(capture.call(o.manager, view.entity as unknown as Entity))
      weight += value
      facts.push([
        entry.id,
        entry.slot,
        view.entity.id,
        view.entity.sourcePath,
        view.entity.base.type,
        view.entity.base.prototype,
        view.invLocation,
        value,
      ])
    }
    return Object.freeze({
      weight,
      signature: JSON.stringify([owner.inventoryIndex, facts]),
      leases: Object.freeze(leases),
      known: Object.freeze(known),
      flags: Object.freeze(flags),
    })
  }
  /** Native goal53 reads current turn eligibility, not movement carrying facts.
   * Keep fresh Source/flag/allocation/Resource guards; no Ownership census or
   * inventory weight is part of this dedicated query's result or authority. */
  #turnSnapshot(
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    allowInactive = false,
  ): AuthorityOriginalNpcTurnInputReading {
    const row = this.#current(actor),
      o = this.#scope(),
      prefix = readAuthorityResourceRevision(o.resources),
      flags = this.#flagSnapshot()
    const lifetime = this.#lifetimes.get(actor)?.owner.deref()
    if (lifetime && !allowInactive) {
      const state = readAuthorityNpcDestructionInputFlags(lifetime, this, actor)
      check(!state.off && !state.destroyed, 'current NPC is Off or destroyed')
    }
    if (draft && !allowInactive) check(!draft.objectIsOff(row.path), 'current draft NPC is Off')
    assertInventoryOwnershipBindings(o.ownership, o.map, o.player)
    check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'Script owner world changed')
    this.#current(actor)
    const resource = readAuthorityResourceActor(o.resources, actor, draft)
    check(resource.profile === row.resource, 'NPC Resource profile changed')
    this.#current(actor)
    check(readAuthorityResourceRevision(o.resources) === prefix, 'NPC Resource provider changed during read')
    if (draft && !allowInactive) check(!draft.objectIsOff(row.path), 'current draft NPC became Off')
    review(this.#shape)
    this.#verifyFlags(flags)
    check(
      this.#options === o && readAuthorityResourceRevision(o.resources) === prefix,
      'input world changed before result',
    )
    return Object.freeze({
      profile: 'selected-source-npc17106-17262-turn-inputs-v1' as const,
      actorId: row.path,
      life: resource.life,
      hitPoints: resource.hitPoints,
      fatiguePoints: resource.fatiguePoints,
    })
  }
  /** Admission45D790 and fatigue430FC0 need these actor facts. The later
   *434400 encumbrance leaf keeps its independent full carrying query.
   * Reuse every fresh turn-purpose physical/Resource/flag guard, then project
   * only the admitted private body/source metadata. No callback or verdict is
   * retained between native host calls. */
  #runSnapshot(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalNpcRunInputReading {
    const row = this.#actor(actor),
      value = this.#turnSnapshot(actor, draft)
    return Object.freeze({
      profile: 'selected-source-npc17106-17262-run-inputs-v1' as const,
      actorId: value.actorId,
      sourcePath: row.path,
      bodyType: row.body,
      life: value.life,
      hitPoints: value.hitPoints,
      fatiguePoints: value.fatiguePoints,
    })
  }
  #snapshot(
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    pickupOperands?: AuthorityRawPlanningData,
  ): AuthorityOriginalNpcMotionInputReading {
    const row = this.#current(actor),
      o = this.#scope(),
      prefix = readAuthorityResourceRevision(o.resources),
      flags = this.#flagSnapshot()
    const lifetime = this.#lifetimes.get(actor)?.owner.deref()
    if (lifetime) {
      const state = readAuthorityNpcDestructionInputFlags(lifetime, this, actor)
      check(!state.off && !state.destroyed, 'current NPC is Off or destroyed')
    }
    if (draft) check(!draft.objectIsOff(row.path), 'current draft NPC is Off')
    assertInventoryOwnershipBindings(o.ownership, o.map, o.player)
    check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'Script owner world changed')
    validateOwnership.call(o.ownership)
    this.#current(actor)
    const resource = readAuthorityResourceActor(o.resources, actor, draft)
    check(resource.profile === row.resource, 'NPC Resource profile changed')
    const inventory = this.#inventory(row, draft, pickupOperands),
      again = this.#inventory(row, draft, pickupOperands)
    this.#current(actor)
    check(
      inventory.signature === again.signature && inventory.weight === again.weight,
      'NPC carrying candidate changed during read',
    )
    check(readAuthorityResourceRevision(o.resources) === prefix, 'NPC Resource provider changed during read')
    const strength = row.stats[0]!,
      dexterity = row.stats[1]!,
      capacity = strength * 500
    check(
      Number.isInteger(strength) &&
        strength >= 1 &&
        strength <= 24 &&
        Number.isInteger(dexterity) &&
        dexterity >= 1 &&
        dexterity <= 20 &&
        capacity <= 0x7fffffff,
      'reviewed ordinary NPC Strength/Dexterity required',
    )
    const speed = Math.max(1, Math.min(100, dexterity + (dexterity >= 20 ? 5 : 0)))
    // The resource revision is a genuine private callback-free tail. Captured
    // DATA descriptors are reread after lease/provider calls. No cached pass,
    // retained DTO, world scan fallback or immutable source HP assumption.
    if (draft) check(!draft.objectIsOff(row.path), 'current draft NPC became Off')
    for (const item of again.known) this.#item(item)
    for (const lease of again.leases) check(lease.isCurrent(), 'current carried item allocation changed after provider')
    for (const row of [...inventory.flags, ...again.flags])
      check(currentFlags(row.recipe) === row.value, 'held item flag Set changed during current read')
    review(this.#shape)
    this.#verifyFlags(flags)
    check(
      this.#options === o && readAuthorityResourceRevision(o.resources) === prefix,
      'input world changed before result',
    )
    return Object.freeze({
      profile: this.profile,
      actorId: row.path,
      sourcePath: row.path,
      bodyType: row.body,
      strength,
      dexterity,
      speed,
      life: resource.life,
      hitPoints: resource.hitPoints,
      fatiguePoints: resource.fatiguePoints,
      weight: inventory.weight,
      capacity,
      encumbrance: originalEncumbranceLevel(inventory.weight, capacity),
    })
  }
  /** Identity-only pairing, valid while a genuine binding receipt reserves reads. */
  assertBindings(
    manager: Manager,
    map: AuthorityMap,
    player: AuthorityEntity,
    actor: AuthorityEntity,
    scripts: AuthorityScripts,
    resources: AuthorityResources,
  ): void {
    const o = this.#scope()
    check(
      o.manager === manager &&
        o.map === map &&
        o.player === player &&
        o.scripts === scripts &&
        o.resources === resources,
      'foreign NPC input world',
    )
    this.#actor(actor)
  }
  assertCurrent(actor: AuthorityEntity): void {
    check(
      !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning,
      'NPC input binding reserves ordinary reads',
    )
    this.#current(actor)
  }
  read(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalNpcMotionInputReading {
    const o = this.#scope()
    check(
      !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning && !this.#reading,
      'NPC input read/binding is nonreentrant',
    )
    this.#reading = true
    try {
      if (draft) {
        assertDraft.call(o.scripts.engine, draft)
        return draft.guard(() => this.#snapshot(actor, draft))
      }
      return this.#snapshot(actor)
    } finally {
      this.#reading = false
    }
  }
  /** Bounded66510 prefix only. A real overweight Source item is an ordinary
   * rejection. Fitting/equal-capacity items still require the unimplemented
   * complexity/grid/goal owner. This never grants a pickup or chosen cell. */
  readPickupCarryRejection(actor: AuthorityEntity, item: ItemEntity, draft: ScriptTransactionDraft): 1 {
    return this.#pickupCarryScope<1>(actor, item, draft, (ports, path, type) => {
      const later = (): never => fail('reached66510 complexity/grid and full pickup goal owner is not implemented')
      const outcome = checkOriginalInventoryInsertion({
        itemId: path,
        itemType: type,
        holderType: 'Npc',
        keyRingPresent: later,
        readCurrentWeight: ports.readCurrentWeight,
        readIncomingWeight: ports.readIncomingWeight,
        readCarryCapacity: ports.readCarryCapacity,
        readMagicTechComplexity: later,
        readBackgroundId: later,
        findMatchingStack: later,
        readEntries: later,
        readIncomingFootprint: later,
      })
      check(outcome.code === 1, 'only an actual66510 overweight rejection may continue the agenda')
      return 1
    })
  }
  /** The actual66510 checker runs INSIDE this scope; returning a host factory
   * cannot retain a live read permission. Effects occur only after it returns. */
  withPickupCarryInputs<T>(
    actor: AuthorityEntity,
    item: ItemEntity,
    draft: ScriptTransactionDraft,
    body: (ports: AuthorityOriginalNpcPickupCarryPorts) => T,
  ): T {
    check(typeof body === 'function', 'synchronous NPC carrying checker required')
    return this.#pickupCarryScope(actor, item, draft, ports => body(ports))
  }
  #pickupCarryScope<T>(
    actor: AuthorityEntity,
    item: ItemEntity,
    draft: ScriptTransactionDraft,
    body: (ports: AuthorityOriginalNpcPickupCarryPorts, path: string, type: 'Food' | 'Generic' | 'Written') => T,
  ): T {
    const o = this.#scope()
    check(
      !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning && !this.#reading,
      'NPC pickup input read/binding is nonreentrant',
    )
    check(typeof body === 'function', 'synchronous NPC carrying checker required')
    this.#actor(actor)
    assertDraft.call(o.scripts.engine, draft)
    this.#reading = true
    try {
      return draft.guard(() => {
        this.#current(actor)
        const recipe = createAuthorityRawPlanningData(),
          field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key)
        let nativeReady = false
        const member = (): void => {
          if (nativeReady) assertInventoryNpcPickupNativeMembership(o.ownership, item)
        }
        // These closures add no provider shortcut. Each unknown supplier keeps
        // its own immediately fresh incoming DATA close, including on faults.
        const observed = <T>(body: () => T): T => {
          assertAuthorityRawPlanningData(recipe)
          member()
          let result: T | undefined,
            failed = false,
            fault: unknown
          try {
            result = body()
          } catch (error) {
            failed = true
            fault = error
          }
          let rawFailed = false,
            rawFault: unknown,
            memberFailed = false,
            memberFault: unknown
          try {
            assertAuthorityRawPlanningData(recipe)
          } catch (error) {
            rawFailed = true
            rawFault = error
          }
          try {
            member()
          } catch (error) {
            memberFailed = true
            memberFault = error
          }
          if (rawFailed || memberFailed) {
            const errors: unknown[] = [],
              append = (value: unknown) => {
                inputPickupDefine(errors, errors.length, {
                  __proto__: null,
                  value,
                  writable: true,
                  enumerable: true,
                  configurable: true,
                } as PropertyDescriptor)
              }
            if (failed) append(fault)
            if (rawFailed) append(rawFault)
            if (memberFailed) append(memberFault)
            if (errors.length === 1) throw errors[0]
            throw new AggregateError(errors, 'NPC pickup input provider and independent DATA/membership closes failed')
          }
          if (failed) throw fault
          return result as T
        }
        const synchronous = <R>(supplier: () => R, detail: string): R => {
          // Close the actual supplier BEFORE an unknown then getter can run.
          const value = observed(supplier)
          if (
            value &&
            (typeof value === 'object' || typeof value === 'function') &&
            typeof observed(() => Reflect.get(value as object, 'then')) === 'function'
          ) {
            void Promise.resolve(value).catch(() => {})
            fail(detail)
          }
          return value
        }
        let result: T | undefined,
          failed = false,
          fault: unknown,
          lease: EntityAllocationLease | undefined
        // A port fault must close this frame before the OUTER Engine guard
        // poisons the draft. Otherwise its independent full Input close cannot
        // read the genuine draft candidate. Retain the first value, even undefined.
        let portFailed = false,
          portFault: unknown
        const recordPortFault = (error: unknown): void => {
          if (!portFailed) {
            portFailed = true
            portFault = error
          }
        }
        try {
          check(!types.isProxy(item) && item instanceof Entity, 'genuine incoming Source item allocation required')
          assertInventoryNpcPickupNativeMembership(o.ownership, item, recipe)
          nativeReady = true
          const path = field(item, 'sourcePath'),
            id = field(item, 'id'),
            base = field(item, 'base'),
            part = field(item, 'item'),
            registry = field(o.manager, 'entities'),
            mapId = field(o.map, 'id'),
            prototypes = field(o.manager, 'prototypes'),
            type = field(base, 'type'),
            prototypeId = field(base, 'prototype'),
            weight = field(part, 'weight'),
            adjustment = field(part, 'magicWeightAdj')
          check(
            field(item, 'manager') === o.manager &&
              field(item, 'map') === o.map &&
              typeof id === 'string' &&
              typeof path === 'string' &&
              inputRegistryGet(registry as ReadonlyMap<string, Entity>, id as string) === item &&
              (type === 'Food' || type === 'Generic' || type === 'Written'),
            'incoming item must be a current same-world ordinary Source allocation',
          )
          field(part, 'parent')
          field(part, 'invLocation')
          readAuthorityRawPlanningFlags(recipe, field(base, 'flags'), pickupBaseFlagNames)
          readAuthorityRawPlanningFlags(recipe, field(part, 'flags'), pickupItemFlagNames)
          // Original sources are genuine owner-bound metadata, not an arbitrary
          // returned DTO. Restrict this first prefix to actual initial MOB/PRO
          // rows with authenticated unchanged zero-adjustment weight metadata.
          observed(() => assertOriginalGroundSources(o.groundSources))
          const maps = readAuthorityRawPlanningArray(recipe, field(o.groundSources, 'maps'))
          let row: any = null
          for (let m = 0; m < maps.length; m++) {
            const map = maps[m]
            if (field(map, 'mapId') !== mapId) continue
            const proof = field(map, 'proof'),
              rows = readAuthorityRawPlanningArray(recipe, field(proof, 'objects'))
            for (let i = 0; i < rows.length; i++) {
              const candidate = rows[i]
              if (field(field(candidate, 'census'), 'relativePath') === path) {
                check(row === null, 'unique incoming source row required')
                row = candidate
              }
            }
          }
          check(row, 'incoming item requires its initial byte-backed Source row')
          const census = field(row, 'census'),
            effective = field(row, 'effectiveFields'),
            document = field(row, 'projectedDocument')
          check(
            field(census, 'type') === type &&
              field(census, 'prototypeId') === prototypeId &&
              field(effective, 'ITEM_WEIGHT') === weight &&
              field(effective, 'ITEM_MAGIC_WEIGHT_ADJ') === adjustment &&
              Number.isInteger(weight) &&
              typeof weight === 'number' &&
              weight >= 0 &&
              weight <= 0x7fffffff &&
              adjustment === 0,
            'incoming Source weight requires unchanged reviewed nonnegative zero-adjustment metadata',
          )
          const canonical = inputEquipmentApply(mapGet, prototypes, [String(prototypeId)]) as Entity | undefined,
            witness = observed(() => o.groundSources.prototypeDocument(mapId as string, prototypeId as number))
          check(canonical && witness, 'incoming canonical PRO source is missing')
          const expectedDocument = observed(() => entitySourceDocumentIdentity(document as RawEntityDocument)),
            prototypeDocument = field(witness, 'sourceDocumentIdentity')
          check(
            observed(() => documentIdentity.call(o.manager, item)) === expectedDocument &&
              observed(() => originalCanonicalPrototypeSourceDocumentIdentity(o.manager, canonical as Prototype)) ===
                prototypeDocument,
            'incoming loader MOB/PRO source document differs',
          )
          lease = observed(() => capture.call(o.manager, item))
          check(
            observed(() => lease!.isCurrent()),
            'incoming allocation expired',
          )
          const available = () => {
            const view = observed(() => itemView.call(o.ownership, path, draft))
            check(
              view &&
                view.entity === item &&
                !view.destroyed &&
                view.parent === null &&
                !view.projectedInventory &&
                view.map === o.map,
              'incoming item is not the actual available ground Ownership allocation',
            )
          }
          for (let i = 0; i < pickupIdentityMethods.length; i++) {
            const method = pickupIdentityMethods[i]!
            check(
              field(o.ownership, method.name) === method.value,
              'native Ownership identity dispatch changed: ' + method.name,
            )
          }
          field(o.ownership, 'nativeItemReview')
          field(o.ownership, 'nativeItemWeight')
          available()
          // Also witness the current physical owner/list/stats. The full Input
          // reader below captures every actually carried item's weight operands
          // during both original scans. Immediate closes after incoming review
          // therefore precede any later Source provider that could repair them.
          const critter = field(actor, 'critter'),
            inventory = readAuthorityRawPlanningArray(recipe, field(critter, 'inventory'))
          field(critter, 'inventoryIndex')
          readAuthorityRawPlanningRecord(recipe, field(critter, 'stats'))
          for (let i = 0; i < inventory.length; i++) {
            field(inventory[i], 'id')
            field(inventory[i], 'slot')
          }
          let live = true,
            phase = 0,
            executing = false
          const requireLive = (): void => check(live, 'NPC carrying ports are closed')
          const run = (expected: number, next: number, read: () => number): number => {
            requireLive()
            if (portFailed) throw portFault
            let started = false
            try {
              check(!executing && phase === expected, 'NPC carrying ports require Current then Incoming then Capacity')
              executing = true
              started = true
              const value = read()
              if (portFailed) throw portFault
              phase = next
              return value
            } catch (error) {
              recordPortFault(error)
              throw error
            } finally {
              if (started) executing = false
            }
          }
          const implementation: AuthorityOriginalNpcPickupCarryPorts = inputEquipmentFreeze({
            readCurrentWeight: () => run(0, 1, () => observed(() => this.#snapshot(actor, draft, recipe).weight)),
            readIncomingWeight: () =>
              run(1, 2, () => {
                const value = observed(() =>
                  readInventoryNpcPickupNativeWeight(o.ownership, item, recipe, ports.review),
                )
                // This full independent current-inventory close is separate from
                // the later native capacity read. RAW checks run first so neither
                // its Source nor lease providers can repair the earlier mutation.
                observed(() => this.#snapshot(actor, draft, recipe))
                check(value === weight, 'incoming reviewed weight differs from authenticated Source operand')
                return value
              }),
            // Do not retain capacity from the earlier current-weight DTO across
            // the incoming weight provider: native66510 reads it AFTER that call.
            readCarryCapacity: () => run(2, 3, () => observed(() => this.#snapshot(actor, draft).capacity)),
            review: <R>(supplier: () => R): R => {
              requireLive()
              if (portFailed) throw portFault
              try {
                check(
                  (executing || phase === 3) && typeof supplier === 'function',
                  'NPC carrying metadata review requires its active ordered scope',
                )
                const value = synchronous(supplier, 'NPC carrying metadata supplier must finish synchronously')
                if (portFailed) throw portFault
                return value
              } catch (error) {
                recordPortFault(error)
                throw error
              }
            },
          })
          const portLease = pickupCarryPortLease(implementation),
            ports = portLease.ports
          try {
            result = synchronous(
              () => body(ports, path as string, type as 'Food' | 'Generic' | 'Written'),
              'NPC carrying checker must finish synchronously',
            )
            if (portFailed) throw portFault
            check(phase === 3, 'NPC carrying checker did not complete its ordered ports')
          } finally {
            live = false
            portLease.revoke()
          }
          available()
          check(
            observed(() => lease!.isCurrent()),
            'incoming allocation expired after carrying read',
          )
        } catch (error) {
          failed = true
          fault = error
        }
        let closing: unknown[] | undefined
        const append = (errors: unknown[], value: unknown): void => {
          inputPickupDefine(errors, errors.length, {
            __proto__: null,
            value,
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
        }
        const close = (body: () => void): void => {
          try {
            body()
          } catch (error) {
            if (!closing) closing = []
            append(closing, error)
          }
        }
        try {
          // Record an early RAW failure before any provider can repair it, but
          // ALWAYS attempt the original full Input close independently anyway.
          close(() => assertAuthorityRawPlanningData(recipe))
          close(member)
          close(() => {
            this.#snapshot(actor, draft)
          })
          close(() => assertAuthorityRawPlanningData(recipe))
          close(member)
          if (lease)
            close(() => {
              check(lease!.isCurrent(), 'incoming allocation expired at closing review')
            })
          close(() => check(this.#options === o, 'NPC pickup input world changed'))
          close(() => assertAuthorityRawPlanningData(recipe))
          close(member)
        } finally {
          disposeAuthorityRawPlanningData(recipe)
        }
        // A checker can catch a failed port and throw a different value. Keep
        // the first port fault first, but construct no error until ALL closes ran.
        if (portFailed && (!failed || !inputPickupSameValue(fault, portFault))) {
          const errors: unknown[] = []
          append(errors, portFault)
          if (failed) append(errors, fault)
          if (closing) for (let i = 0; i < closing.length; i++) append(errors, closing[i])
          throw new AggregateError(errors, 'NPC carrying first port fault and independent closing reviews failed')
        }
        if (closing) {
          if (failed) {
            const errors: unknown[] = []
            append(errors, fault)
            for (let i = 0; i < closing.length; i++) append(errors, closing[i])
            throw new AggregateError(errors, 'NPC pickup input operation and independent closing reviews failed')
          }
          if (closing.length === 1) throw closing[0]
          throw new AggregateError(closing, 'NPC pickup input independent closing reviews failed')
        }
        if (failed) throw fault
        return result!
      })
    } finally {
      this.#reading = false
    }
  }
  bindDestruction(
    owner: AuthorityOriginalNpcDestruction,
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
  ): void {
    this.#scope()
    check(
      !this.#reading &&
        !this.#binding &&
        !this.#itemFlags &&
        !this.#reservation &&
        !this.#transitioning &&
        !this.#lifetimes.has(actor) &&
        this.#actors.some(row => row.entity === actor),
      'actual cold NPC Input lifetime member required',
    )
    assertAuthorityNpcDestructionInputBinding(owner, world, this, actor)
    this.#lifetimes.set(actor, Object.freeze({ owner: new WeakRef(owner), world: new WeakRef(world) }))
    this.#semanticFlags()
  }
  readDestructionTurn(
    owner: AuthorityOriginalNpcDestruction,
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
  ): AuthorityOriginalNpcTurnInputReading {
    const o = this.#scope(),
      role = this.#lifetimes.get(actor)
    check(
      role?.owner.deref() === owner &&
        role.world.deref() === world &&
        !this.#reading &&
        !this.#binding &&
        !this.#itemFlags &&
        !this.#reservation &&
        !this.#transitioning,
      'actual retained NPC lifetime Input role required',
    )
    const projection = readAuthorityNpcDestructionInputProjection(owner, world, this, actor, draft)
    check(projection, 'actual active, finalizing or retired lifetime projection required')
    const mode = projection.mode
    if (mode === 'active') {
      check(draft, 'actual active destruction draft required')
      assertDraft.call(o.scripts.engine, draft)
    }
    if (mode === 'finalizing') {
      check(draft, 'actual finalizing destruction draft required')
      assertScriptFinalizingDraft(o.scripts.engine, draft)
    }
    this.#reading = true
    try {
      return mode === 'active'
        ? draft!.guard(() => this.#turnSnapshot(actor, draft, true))
        : this.#turnSnapshot(actor, undefined, true)
    } finally {
      this.#reading = false
    }
  }
  readTurn(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalNpcTurnInputReading {
    const o = this.#scope()
    check(
      !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning && !this.#reading,
      'NPC input read/binding is nonreentrant',
    )
    this.#reading = true
    try {
      if (draft) {
        assertDraft.call(o.scripts.engine, draft)
        return draft.guard(() => this.#turnSnapshot(actor, draft))
      }
      return this.#turnSnapshot(actor)
    } finally {
      this.#reading = false
    }
  }
  readRun(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalNpcRunInputReading {
    const o = this.#scope()
    check(
      !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning && !this.#reading,
      'NPC input read/binding is nonreentrant',
    )
    this.#reading = true
    try {
      if (draft) {
        assertDraft.call(o.scripts.engine, draft)
        return draft.guard(() => this.#runSnapshot(actor, draft))
      }
      return this.#runSnapshot(actor)
    } finally {
      this.#reading = false
    }
  }
  /** Only the exact BEFORE side of a genuine prepared same-epoch Source
   * registration. This reads current facts again; it grants no ordinary read,
   * installed/restore phase, cached verdict or mutation permission. */
  readTurnRegistration(
    actor: AuthorityEntity,
    generation: AuthorityOriginalSourceRestoreGeneration,
  ): AuthorityOriginalNpcTurnInputReading {
    const o = this.#scope(),
      binding = this.#binding
    check(
      binding &&
        binding.mode === 'registration' &&
        binding.generation === generation &&
        binding.phase === 'prepared' &&
        !binding.appliedOnce &&
        !this.#reading &&
        !this.#itemFlags &&
        !this.#reservation &&
        !this.#transitioning,
      'prepared exact registration turn read required',
    )
    const before = () => {
      check(
        this.#binding === binding &&
          binding.phase === 'prepared' &&
          !binding.appliedOnce &&
          this.#options === o &&
          binding.options === o &&
          this.#shape === binding.before &&
          this.#items === binding.beforeItems &&
          this.#epoch === binding.beforeEpoch,
        'registration turn read prefix changed',
      )
      const source = readAuthorityOriginalSourceRestore(generation, binding.expected, 'before')
      check(
        source.mode === 'registration' &&
          source.beforeResourceEpoch === binding.beforeEpoch &&
          source.resourceEpoch === binding.afterEpoch &&
          binding.beforeEpoch === binding.afterEpoch,
        'registration turn Source generation changed',
      )
    }
    this.#reading = true
    try {
      before()
      const prefix = readAuthorityResourceRevision(o.resources),
        flags = this.#flagSnapshot(),
        result = this.#turnSnapshot(actor)
      before()
      // The closing Source reader also reviews real providers. Close their
      // observations with the same Input DATA/flags and private Resource tail.
      for (const lease of this.#shape.leases)
        check(lease.isCurrent(), 'selected source allocation expired after registration review')
      review(this.#shape)
      this.#verifyFlags(flags)
      check(
        this.#binding === binding &&
          binding.phase === 'prepared' &&
          !binding.appliedOnce &&
          this.#options === o &&
          this.#shape === binding.before &&
          this.#items === binding.beforeItems &&
          this.#epoch === binding.beforeEpoch &&
          readAuthorityResourceRevision(o.resources) === prefix,
        'registration turn read changed before result',
      )
      return result
    } finally {
      this.#reading = false
    }
  }
  /** Only the exact BEFORE side of a genuine prepared same-registry item
   * Flags receipt for this retained draft. The sealed candidate authenticates
   * that association even after the active Script draft has been revoked. */
  readTurnItemFlags(actor: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalNpcTurnInputReading {
    const o = this.#scope(),
      work = this.#itemFlags
    check(
      work &&
        work.context.draft === draft &&
        work.phase === 'prepared' &&
        !work.appliedOnce &&
        !this.#reading &&
        !this.#binding &&
        !this.#reservation &&
        !this.#transitioning,
      'prepared exact item Flags turn read required',
    )
    const before = () => {
      check(
        this.#itemFlags === work &&
          work.context.draft === draft &&
          work.phase === 'prepared' &&
          !work.appliedOnce &&
          this.#options === o &&
          work.options === o &&
          this.#items === work.beforeItems &&
          this.#epoch === work.resourceEpoch,
        'item Flags turn read prefix changed',
      )
      this.#reviewItemFlags(work, 'before')
    }
    this.#reading = true
    try {
      before()
      const prefix = readAuthorityResourceRevision(o.resources),
        flags = this.#flagSnapshot(),
        result = this.#turnSnapshot(actor)
      before()
      // The closing candidate/proof review invokes genuine providers. Close
      // those observations with current Input DATA, flags and Resource revision.
      for (const lease of this.#shape.leases)
        check(lease.isCurrent(), 'selected source allocation expired after item Flags review')
      review(this.#shape)
      this.#verifyFlags(flags)
      check(
        this.#itemFlags === work &&
          work.context.draft === draft &&
          work.phase === 'prepared' &&
          !work.appliedOnce &&
          this.#options === o &&
          this.#items === work.beforeItems &&
          this.#epoch === work.resourceEpoch &&
          readAuthorityResourceRevision(o.resources) === prefix,
        'item Flags turn read changed before result',
      )
      return result
    } finally {
      this.#reading = false
    }
  }
  /** Full current Motion facts while the exact retained item candidate owns
   * this Input reservation. Phase comes only from private binding/candidate
   * state; no draft API, cached reading or ordinary-read permission escapes. */
  readMotionItemFlags(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcMotionInputReading | undefined {
    const o = this.#scope(),
      work = this.#itemFlags
    if (!work) return undefined
    check(
      work.context.draft === draft && !this.#reading && !this.#binding && !this.#reservation && !this.#transitioning,
      'exact item Flags Motion draft/read required',
    )
    check(work.phase === 'prepared' || work.phase === 'applied', 'live item Flags Motion phase required')
    this.#reading = true
    try {
      const candidate = readAuthorityItemFinalCandidate(work.context.value, work.context.transactions),
        phase =
          work.phase === 'prepared' && !work.appliedOnce && candidate.phase === 'prepared'
            ? 'before'
            : work.phase === 'applied' && work.appliedOnce && candidate.phase === 'applied'
              ? 'installed'
              : work.phase === 'applied' && work.appliedOnce && candidate.phase === 'published'
                ? 'publication'
                : null
      check(phase, 'live item Flags Motion phase required')
      const ownerPhase = work.phase,
        candidatePhase = candidate.phase,
        items = ownerPhase === 'applied' ? work.afterItems : work.beforeItems,
        current = () => {
          check(
            this.#itemFlags === work &&
              work.context.draft === draft &&
              work.phase === ownerPhase &&
              this.#options === o &&
              work.options === o &&
              this.#items === items &&
              this.#epoch === work.resourceEpoch,
            'item Flags Motion read prefix changed',
          )
          const row = readAuthorityItemFinalCandidate(work.context.value, work.context.transactions)
          check(
            row.phase === candidatePhase && row.draft === draft && row.entityRegistry === work.context.registry,
            'item Flags Motion candidate changed',
          )
          this.#reviewItemFlags(work, phase)
        }
      current()
      const prefix = readAuthorityResourceRevision(o.resources),
        flags = this.#flagSnapshot(),
        result = this.#snapshot(actor)
      current()
      // Candidate/Reference/Ownership review can invoke genuine suppliers.
      // Close fresh carrying, Source DATA and private Resource observations.
      for (const lease of this.#shape.leases)
        check(lease.isCurrent(), 'selected source allocation expired after item Flags Motion review')
      review(this.#shape)
      this.#verifyFlags(flags)
      check(
        this.#itemFlags === work &&
          work.context.draft === draft &&
          work.phase === ownerPhase &&
          this.#options === o &&
          this.#items === items &&
          this.#epoch === work.resourceEpoch &&
          readAuthorityResourceRevision(o.resources) === prefix,
        'item Flags Motion read changed before result',
      )
      return result
    } finally {
      this.#reading = false
    }
  }
  /** Prepare only from the exact engine-authenticated sealed item candidate.
   * Call after References preparation; apply after physical item and Reference
   * writes. Pure Source offsets remain separate from these reserved Input reads. */
  prepareItemFlagsBinding(
    context: AuthorityOriginalNpcMotionItemFlagsContext,
  ): PreparedAuthorityOriginalNpcMotionItemFlags | undefined {
    check(
      !this.#reading && !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning,
      'quiescent NPC inputs required for item Flags binding',
    )
    const keys = ['transactions', 'value', 'draft', 'references', 'allocations', 'registry'] as const,
      copy: Record<string, unknown> = {}
    check(
      context &&
        typeof context === 'object' &&
        !types.isProxy(context) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(context)) &&
        Reflect.ownKeys(context).length === keys.length,
      'exact item Flags context required',
    )
    for (const key of keys) {
      const d = Object.getOwnPropertyDescriptor(context, key)
      check(d && Object.hasOwn(d, 'value'), 'item Flags context requires own DATA')
      copy[key] = d.value
    }
    const c = Object.freeze(copy) as unknown as AuthorityOriginalNpcMotionItemFlagsContext,
      token = Object.freeze({})
    this.#reservation = token
    try {
      const o = this.#scope(),
        candidate = readAuthorityItemFinalCandidate(c.value, c.transactions)
      check(
        candidate.phase === 'prepared' &&
          candidate.draft === c.draft &&
          candidate.entityRegistry === c.registry &&
          c.registry === o.manager.entities,
        'fresh prepared same-registry item candidate required',
      )
      o.manager.assertStagedRegistration(candidate.registration)
      const proof = readAuthorityItemFinalCandidateOwnershipFlags(c.value, c.transactions, {
        draft: c.draft,
        engine: o.scripts.engine,
        ownership: o.ownership,
      })
      for (const row of this.#actors) this.#current(row.entity)
      const anchors = [o.player, ...this.#actors.map(row => row.entity)].map(actor => {
        const handle = handleFor.call(c.references, actor),
          live = handle && allocationRow.call(c.references, handle),
          next = readAuthorityRuntimeReferenceCandidateMember(
            c.allocations,
            c.references,
            o.manager,
            c.registry,
            actor,
            'before',
          )
        check(
          live?.actor === actor &&
            live.row.active &&
            next?.actor === actor &&
            next.row.active &&
            referenceIdentity(live) === referenceIdentity(next),
          'same-registry selected Reference continuity required',
        )
        return Object.freeze({ actor, identity: referenceIdentity(live) })
      })
      const state = this.#restoreItems(proof, c.registry)
      check(
        this.#reservation === token && !this.#binding && !this.#itemFlags && this.#options === o,
        'NPC item Flags preparation changed',
      )
      if (proof === undefined) return undefined // genuine finalized Ownership no-op
      const work: ItemFlagsBinding = {
        token,
        context: c,
        options: o,
        resourceEpoch: this.#epoch,
        beforeItems: this.#items,
        afterItems: state.items,
        ownershipFlags: proof,
        flagTransitions: state.transitions,
        anchors: Object.freeze(anchors),
        phase: 'prepared',
        appliedOnce: false,
      }
      this.#itemFlags = work
      try {
        this.#reviewItemFlags(work, 'before')
      } catch (error) {
        this.#itemFlags = null
        throw error
      }
    } finally {
      if (this.#reservation === token) this.#reservation = null
    }
    return AuthorityOriginalNpcMotionInputs.#itemFlagsReceipt(new WeakRef(this), token)
  }
  // Escaping receipt closures are created outside preparation's lexical scope:
  // they must retain only the weak owner and opaque token, never context/world.
  static #itemFlagsReceipt(
    owner: WeakRef<AuthorityOriginalNpcMotionInputs>,
    token: object,
  ): PreparedAuthorityOriginalNpcMotionItemFlags {
    const step = (
      operation:
        | 'preflightApply'
        | 'apply'
        | 'preflightRollback'
        | 'rollback'
        | 'rollbackComplete'
        | 'publish'
        | 'discard',
    ) => {
      const value = owner.deref()
      check(value, 'NPC input owner expired')
      value.#stepItemFlags(token, operation)
    }
    return Object.freeze({
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      rollbackComplete: () => step('rollbackComplete'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #reviewItemFlags(work: ItemFlagsBinding, phase: 'before' | 'installed' | 'publication' | 'rollback-complete'): void {
    const o = work.options,
      c = work.context,
      after = phase === 'installed' || phase === 'publication',
      items = after ? work.afterItems : work.beforeItems,
      prefix = readAuthorityResourceRevision(o.resources),
      flags = this.#flagSnapshot(),
      expected = { draft: c.draft, engine: o.scripts.engine, ownership: o.ownership }
    check(
      this.#options === o &&
        this.#itemFlags === work &&
        this.#items === (work.phase === 'applied' ? work.afterItems : work.beforeItems) &&
        this.#epoch === work.resourceEpoch &&
        epoch(o.resources) === work.resourceEpoch,
      'NPC item Flags private world/epoch changed',
    )
    check(c.registry === o.manager.entities, 'same-registry item Flags binding left its registry')
    check(
      readAuthorityItemFinalCandidateOwnershipFlags(c.value, c.transactions, expected) === work.ownershipFlags,
      'finalized item Flags association changed',
    )
    if (phase !== 'rollback-complete') {
      const candidate = readAuthorityItemFinalCandidate(c.value, c.transactions)
      check(
        candidate.draft === c.draft &&
          candidate.entityRegistry === c.registry &&
          (phase === 'before'
            ? candidate.phase === 'prepared'
            : phase === 'installed'
              ? candidate.phase === 'applied'
              : candidate.phase === 'applied' || candidate.phase === 'published'),
        'item candidate phase differs from Input binding',
      )
    }
    review(this.#shape)
    const witnesses = [...items.values()].map(item => this.#itemState(item, c.registry))
    for (const row of this.#actors) {
      this.#current(row.entity)
      check(
        readAuthorityResourceActor(o.resources, row.entity).profile === row.resource,
        'same-epoch NPC Resource profile changed',
      )
    }
    check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'same-registry Source Script binding changed')
    for (const anchor of work.anchors) {
      // Upstream References revoke their candidate on rollback/publication.
      // At those terminal boundaries only genuine live allocation readers apply.
      const handle =
          phase === 'publication' || phase === 'rollback-complete' ? handleFor.call(c.references, anchor.actor) : null,
        row =
          phase === 'publication' || phase === 'rollback-complete'
            ? handle && allocationRow.call(c.references, handle)
            : readAuthorityRuntimeReferenceCandidateMember(
                c.allocations,
                c.references,
                o.manager,
                c.registry,
                anchor.actor,
                phase === 'before' ? 'before' : 'installed',
              )
      check(
        row?.actor === anchor.actor && row.row.active && referenceIdentity(row) === anchor.identity,
        'same-registry selected Reference allocation changed',
      )
    }
    const proof = readSelectedOwnershipTerrainFlags(
      work.ownershipFlags,
      o.manager,
      c.registry,
      [...items.values()].map(item => item.entity),
    )
    check(
      proof.phase === (after ? 'after' : 'before') &&
        (after
          ? proof.epoch === 1
          : phase === 'rollback-complete'
            ? proof.epoch === 2 || (!work.appliedOnce && proof.epoch === 0)
            : proof.epoch === 0),
      'same-registry ownership Flags phase/epoch differs',
    )
    for (const expected of work.flagTransitions) {
      const row = proof.rows.find(row => row.entity === expected.entity)
      check(
        row && row.base === expected.base && row.before === expected.before && row.after === expected.after,
        'same-registry ownership Flags transition changed',
      )
    }
    for (const item of items.values()) this.#itemState(item, c.registry)
    for (const witness of witnesses)
      check(currentFlags(witness.recipe) === witness.value, 'source item Flags Set changed during item binding review')
    review(this.#shape)
    this.#verifyFlags(flags)
    check(
      readAuthorityItemFinalCandidateOwnershipFlags(c.value, c.transactions, expected) === work.ownershipFlags &&
        this.#itemFlags === work &&
        this.#options === o &&
        c.registry === o.manager.entities &&
        readAuthorityResourceRevision(o.resources) === prefix,
      'NPC item Flags binding changed during phase review',
    )
  }
  #stepItemFlags(
    token: object,
    operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard',
  ): void {
    check(!this.#reading && !this.#transitioning, 'NPC item Flags transition is nonreentrant')
    this.#transitioning = true
    try {
      const work = this.#itemFlags
      if (!work) {
        check(operation === 'discard' && this.#retired.has(token), 'NPC item Flags binding expired')
        return
      }
      check(work.token === token && this.#options === work.options, 'foreign NPC item Flags binding')
      const release = () => {
        this.#retired.add(token)
        this.#itemFlags = null
      }
      if (operation === 'preflightApply') {
        check(work.phase === 'prepared', 'NPC item Flags binding not prepared')
        this.#reviewItemFlags(work, 'before')
        return
      }
      if (operation === 'apply') {
        check(work.phase === 'prepared', 'NPC item Flags apply terminal')
        this.#reviewItemFlags(work, 'installed')
        this.#items = work.afterItems
        work.phase = 'applied'
        work.appliedOnce = true
        return
      }
      if (operation === 'preflightRollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'NPC item Flags undo terminal')
        if (work.phase === 'applied') this.#reviewItemFlags(work, 'installed')
        return
      }
      if (operation === 'rollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'NPC item Flags undo terminal')
        if (work.phase === 'applied') this.#reviewItemFlags(work, 'installed')
        this.#items = work.beforeItems
        work.phase = 'undone'
        return
      }
      if (operation === 'rollbackComplete') {
        check(work.phase === 'undone', 'outer NPC item rollback incomplete')
        this.#reviewItemFlags(work, 'rollback-complete')
        release()
        return
      }
      if (operation === 'publish') {
        check(work.phase === 'applied', 'unapplied NPC item Flags publication')
        try {
          this.#reviewItemFlags(work, 'publication')
        } finally {
          release()
        }
        return
      }
      if (work.phase === 'undone') return
      check(work.phase === 'prepared', 'finish NPC item Flags binding before discard')
      release()
    } finally {
      this.#transitioning = false
    }
  }
  prepareRegistrationBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    ownershipFlags?: OwnershipTerrainFlags,
  ): PreparedAuthorityOriginalSourceBinding {
    return this.#prepareBinding(generation, target, 'registration', ownershipFlags)
  }
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    ownershipFlags?: OwnershipTerrainFlags,
    equipmentFlags?: OriginalSocialNpcEquipmentInputRestore,
    agendaFlags?: OriginalSocialNpcAgendaInputRestore,
  ): PreparedAuthorityOriginalSourceBinding {
    return this.#prepareBinding(generation, target, 'restore', ownershipFlags, equipmentFlags, agendaFlags)
  }
  #prepareBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    mode: 'registration' | 'restore',
    ownershipFlags?: OwnershipTerrainFlags,
    equipmentFlags?: OriginalSocialNpcEquipmentInputRestore,
    agendaFlags?: OriginalSocialNpcAgendaInputRestore,
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      !this.#reading && !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning,
      'quiescent NPC inputs required for binding',
    )
    equipmentFlags = equipmentFlags === undefined ? undefined : equipmentInputRestore(equipmentFlags)
    agendaFlags = agendaFlags === undefined ? undefined : agendaInputRestore(agendaFlags)
    const token = Object.freeze({})
    this.#reservation = token
    try {
      for (const row of this.#actors) this.#current(row.entity)
      const o = this.#scope(),
        expected = {
          manager: o.manager,
          map: o.map,
          player: o.player,
          target,
          resources: o.resources,
          scripts: o.scripts,
        },
        r = readAuthorityOriginalSourceRestore(generation, expected, 'before')
      check(
        r.mode === mode &&
          r.beforeResourceEpoch === this.#epoch &&
          r.resourceEpoch === (mode === 'restore' ? String(Number(this.#epoch) + 1) : this.#epoch),
        'genuine exact NPC input generation required',
      )
      for (const row of this.#actors)
        check(
          readAuthorityResourceActor(o.resources, row.entity, undefined, r.preparedResources).profile === row.resource,
          'candidate NPC Resource profile changed',
        )
      if (mode === 'restore') {
        const enrolled = inputEquipmentApply(inputEquipmentMapSize, this.#equipment, []) > 0,
          agendaEnrolled = inputEquipmentApply(inputEquipmentMapSize, this.#agenda, []) > 0
        check(
          enrolled ? !!equipmentFlags : equipmentFlags === undefined,
          'equipment Input restore proof must match actual enrollment',
        )
        check(
          agendaEnrolled ? !!agendaFlags : agendaFlags === undefined,
          'agenda Input restore proof must match actual enrollment',
        )
        if (agendaFlags)
          check(
            equipmentFlags && agendaFlags.proof === equipmentFlags.proof && agendaFlags.root === equipmentFlags.root,
            'Source flag roles must restore the same Social writer and root',
          )
        if (equipmentFlags)
          this.#flagSnapshot(
            { flags: equipmentFlags, generation, phase: 'before' },
            agendaFlags ? { flags: agendaFlags, generation, phase: 'before' } : undefined,
          )
      } else check(!equipmentFlags && !agendaFlags, 'runtime Source Input registration cannot borrow a restore proof')
      const itemState = this.#restoreItems(ownershipFlags, r.beforeRegistry)
      const after: Shape = {
        fields: this.#shape.fields
          .filter(row => row.object !== r.beforeRegistry)
          .map(row =>
            row.object === o.manager && row.key === 'entities'
              ? row.ownedRegistry
                ? { ...row, ownedRegistry: r.registry }
                : { ...row, descriptor: { ...row.descriptor, value: r.registry } }
              : row,
          ),
        nodes: this.#shape.nodes.filter(row => row.object !== r.beforeRegistry),
        leases: this.#shape.leases,
        canonical: this.#shape.canonical,
      }
      check(
        after.fields.some(
          row =>
            row.object === o.manager &&
            row.key === 'entities' &&
            (row.ownedRegistry === r.registry || row.descriptor?.value === r.registry),
        ) && Object.getPrototypeOf(r.registry) === Object.getPrototypeOf(r.beforeRegistry),
        'same NPC registry DATA structure required',
      )
      pin(after, r.registry, 'get')
      check(inputOwnedRegistryMetadata(r.registry) || r.registry.get === mapGet, 'native new registry lookup required')
      check(
        this.#reservation === token && !this.#binding && this.#options === o,
        'NPC binding changed during preparation',
      )
      this.#binding = {
        token,
        generation,
        expected,
        options: o,
        before: this.#shape,
        after,
        mode,
        beforeEpoch: this.#epoch,
        afterEpoch: r.resourceEpoch,
        beforeItems: this.#items,
        afterItems: itemState.items,
        ownershipFlags,
        flagTransitions: itemState.transitions,
        equipmentFlags,
        agendaFlags,
        phase: 'prepared',
        appliedOnce: false,
      }
    } finally {
      if (this.#reservation === token) this.#reservation = null
    }
    const owner = new WeakRef(this),
      step = (
        operation:
          | 'preflightApply'
          | 'apply'
          | 'preflightRollback'
          | 'rollback'
          | 'rollbackComplete'
          | 'publish'
          | 'discard',
      ) => {
        const value = owner.deref()
        check(value, 'NPC input owner expired')
        value.#step(token, operation)
      }
    return Object.freeze({
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      rollbackComplete: () => step('rollbackComplete'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #step(
    token: object,
    operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard',
  ): void {
    check(!this.#reading && !this.#transitioning, 'NPC binding transition is nonreentrant')
    this.#transitioning = true
    try {
      const work = this.#binding
      if (!work) {
        check(operation === 'discard' && this.#retired.has(token), 'NPC binding expired')
        return
      }
      check(work.token === token && this.#options === work.options, 'foreign NPC input binding')
      const reviewPhase = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
          const r = readAuthorityOriginalSourceRestore(work.generation, work.expected, phase),
            after = phase === 'installed' || phase === 'publication',
            s = after ? work.after : work.before,
            prefix = readAuthorityResourceRevision(work.options.resources),
            equipmentPhase = work.equipmentFlags
              ? { flags: work.equipmentFlags, generation: work.generation, phase }
              : undefined,
            agendaPhase = work.agendaFlags
              ? { flags: work.agendaFlags, generation: work.generation, phase }
              : undefined,
            flags = this.#flagSnapshot(equipmentPhase, agendaPhase)
          check(
            r.mode === work.mode &&
              r.beforeResourceEpoch === work.beforeEpoch &&
              r.resourceEpoch === work.afterEpoch &&
              this.#epoch === (work.phase === 'applied' ? work.afterEpoch : work.beforeEpoch),
            'NPC input generation changed',
          )
          check(
            this.#items === (work.phase === 'applied' ? work.afterItems : work.beforeItems),
            'NPC private item generation changed',
          )
          review(s)
          const items = after ? work.afterItems : work.beforeItems,
            registry = after ? r.registry : r.beforeRegistry,
            itemFlags = [...items.values()].map(item => this.#itemState(item, registry))
          if (work.ownershipFlags) {
            const view = readSelectedOwnershipTerrainFlags(
              work.ownershipFlags,
              work.options.manager,
              registry,
              [...items.values()].map(item => item.entity),
            )
            check(
              view.phase === (after ? 'after' : 'before') &&
                (after
                  ? view.epoch === 1
                  : phase === 'rollback-complete'
                    ? view.epoch === 2 || (!work.appliedOnce && view.epoch === 0)
                    : view.epoch === 0),
              'NPC ownership Flags phase/epoch differs',
            )
            for (const expected of work.flagTransitions) {
              const row = view.rows.find(row => row.entity === expected.entity)
              check(
                row && row.base === expected.base && row.before === expected.before && row.after === expected.after,
                'NPC ownership Flags proof changed',
              )
            }
          }
          for (const lease of s.leases) check(lease.isCurrent(), 'NPC binding allocation expired')
          for (const row of this.#actors) {
            check(
              inputRegistryGet(after ? r.registry : r.beforeRegistry, row.id) === row.entity,
              'NPC registry generation lost selected actor',
            )
            if (phase === 'before' || phase === 'installed')
              check(
                readAuthorityResourceActor(work.options.resources, row.entity, undefined, r.preparedResources)
                  .profile === row.resource,
                'NPC generation Resource changed',
              )
          }
          for (const item of items.values()) this.#itemState(item, registry)
          for (const row of itemFlags)
            check(currentFlags(row.recipe) === row.value, 'source item Flags Set changed during binding review')
          review(s)
          this.#verifyFlags(flags, equipmentPhase, agendaPhase)
          check(
            epoch(work.options.resources) === (after ? work.afterEpoch : work.beforeEpoch) &&
              readAuthorityResourceRevision(work.options.resources) === prefix &&
              this.#binding === work &&
              this.#options === work.options,
            'NPC binding changed during phase review',
          )
        },
        release = () => {
          this.#retired.add(token)
          this.#binding = null
        }
      if (operation === 'preflightApply') {
        check(work.phase === 'prepared', 'NPC binding not prepared')
        reviewPhase('before')
        return
      }
      if (operation === 'apply') {
        check(work.phase === 'prepared', 'NPC binding apply terminal')
        reviewPhase('installed')
        this.#shape = work.after
        this.#items = work.afterItems
        this.#epoch = work.afterEpoch
        work.phase = 'applied'
        work.appliedOnce = true
        return
      }
      if (operation === 'preflightRollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'NPC binding undo terminal')
        if (work.phase === 'applied') reviewPhase('installed')
        return
      }
      if (operation === 'rollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'NPC binding undo terminal')
        if (work.phase === 'applied') reviewPhase('installed')
        this.#shape = work.before
        this.#items = work.beforeItems
        this.#epoch = work.beforeEpoch
        work.phase = 'undone'
        return
      }
      if (operation === 'rollbackComplete') {
        check(work.phase === 'undone', 'outer NPC rollback incomplete')
        reviewPhase('rollback-complete')
        release()
        return
      }
      if (operation === 'publish') {
        check(work.phase === 'applied', 'unapplied NPC binding publication')
        try {
          reviewPhase('publication')
        } finally {
          release()
        }
        return
      }
      if (work.phase === 'undone') return
      check(work.phase === 'prepared', 'finish NPC input binding before discard')
      release()
    } finally {
      this.#transitioning = false
    }
  }
  assertCanDispose(): void {
    check(
      npcInputDisposeHas.call(disposalOwners, this) &&
        (npcInputDisposeHas.call(owners, this) || this.#disposed) &&
        !this.#reading &&
        !this.#binding &&
        !this.#itemFlags &&
        !this.#reservation &&
        !this.#transitioning,
      'finish NPC input reads/bindings before disposal',
    )
  }
  dispose(): void {
    check(
      !this.#reading && !this.#binding && !this.#itemFlags && !this.#reservation && !this.#transitioning,
      'finish NPC input reads/bindings before disposal',
    )
    owners.delete(this)
    this.#options = null
    this.#actors = []
    this.#items.clear()
    this.#flags = []
    this.#baseFlags.clear()
    this.#lifetimes.clear()
    this.#npcFlags = []
    inputEquipmentApply(inputEquipmentMapClear, this.#equipment, [])
    inputEquipmentApply(inputEquipmentMapClear, this.#agenda, [])
    this.#shape = shape()
    this.#disposed = true
  }
}
const read = AuthorityOriginalNpcMotionInputs.prototype.read
export function readAuthorityOriginalNpcMotionInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalNpcMotionInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return read.call(owner, actor, draft)
}

const pickupCarryRead = AuthorityOriginalNpcMotionInputs.prototype.readPickupCarryRejection
/** Genuine Input/Ownership prefix only: no DTO, raw weight or copied profile is authority. */
export function readAuthorityOriginalNpcPickupCarryRejection(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
): 1 {
  check(owners.has(owner), 'genuine NPC input owner required')
  return pickupCarryRead.call(owner, actor, item, draft)
}
const pickupCarryScopeRead = AuthorityOriginalNpcMotionInputs.prototype.withPickupCarryInputs
/** The synchronous checker consumes all carrying ports here. The result is
 * metadata only; the real insertion/transfer owner remains responsible. */
export function withAuthorityOriginalNpcPickupCarryInputs<T>(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
  body: (ports: AuthorityOriginalNpcPickupCarryPorts) => T,
): T {
  check(owners.has(owner), 'genuine NPC input owner required')
  return inputEquipmentApply(pickupCarryScopeRead, owner, [actor, item, draft, body]) as T
}

const runRead = AuthorityOriginalNpcMotionInputs.prototype.readRun
export function readAuthorityOriginalNpcRunInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalNpcRunInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return runRead.call(owner, actor, draft)
}
const readTurn = AuthorityOriginalNpcMotionInputs.prototype.readTurn
export function readAuthorityOriginalNpcTurnInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalNpcTurnInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return readTurn.call(owner, actor, draft)
}

const plannerBindings = AuthorityOriginalNpcMotionInputs.prototype.assertPlannerBindings
/** Captured genuine tuple/member check, not a replaceable provider callback. */
export function assertAuthorityOriginalNpcPlannerInputBindings(
  owner: AuthorityOriginalNpcMotionInputs,
  manager: Manager,
  map: AuthorityMap,
  player: ActorEntity,
  actor: AuthorityEntity,
  scripts: AuthorityScripts,
  resources: AuthorityResources,
  ownership: InventoryOwnership,
  catalog: OriginalSocialCatalog,
  groundSources: OriginalGroundSources,
  item?: ItemEntity,
): void {
  check(owners.has(owner), 'genuine NPC input owner required')
  plannerBindings.call(owner, manager, map, player, actor, scripts, resources, ownership, catalog, groundSources, item)
}

const registrationTurnRead = AuthorityOriginalNpcMotionInputs.prototype.readTurnRegistration,
  registrationTurnApply = Reflect.apply
export function readAuthorityOriginalNpcTurnRegistrationInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  generation: AuthorityOriginalSourceRestoreGeneration,
): AuthorityOriginalNpcTurnInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return registrationTurnApply(registrationTurnRead, owner, [actor, generation])
}

const itemFlagsTurnRead = AuthorityOriginalNpcMotionInputs.prototype.readTurnItemFlags,
  itemFlagsTurnApply = Reflect.apply
export function readAuthorityOriginalNpcTurnItemFlagsInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcTurnInputReading {
  check(owners.has(owner), 'genuine NPC input owner required')
  return itemFlagsTurnApply(itemFlagsTurnRead, owner, [actor, draft])
}

const itemFlagsMotionRead = AuthorityOriginalNpcMotionInputs.prototype.readMotionItemFlags,
  itemFlagsMotionApply = Reflect.apply
export function readAuthorityOriginalNpcMotionItemFlagsInputs(
  owner: AuthorityOriginalNpcMotionInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcMotionInputReading | undefined {
  check(owners.has(owner), 'genuine NPC input owner required')
  return itemFlagsMotionApply(itemFlagsMotionRead, owner, [actor, draft])
}

const npcInputDisposeHas = WeakSet.prototype.has,
  npcInputDisposeCheck = AuthorityOriginalNpcMotionInputs.prototype.assertCanDispose
export function assertAuthorityOriginalNpcMotionInputsCanDispose(owner: AuthorityOriginalNpcMotionInputs): void {
  npcInputDisposeCheck.call(owner)
}

const equipmentInputEnroll = AuthorityOriginalNpcMotionInputs.prototype.enrollNpcEquipment,
  equipmentInputApply = Reflect.apply
export function enrollAuthorityOriginalNpcMotionEquipmentInputs(
  inputs: AuthorityOriginalNpcMotionInputs,
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
): void {
  equipmentInputApply(equipmentInputEnroll, inputs, [owner, expected])
}

const agendaInputEnroll = AuthorityOriginalNpcMotionInputs.prototype.enrollNpcAgenda
export function enrollAuthorityOriginalNpcMotionAgendaInputs(
  inputs: AuthorityOriginalNpcMotionInputs,
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
): void {
  equipmentInputApply(agendaInputEnroll, inputs, [owner, expected])
}

const destructionInputBind = AuthorityOriginalNpcMotionInputs.prototype.bindDestruction,
  destructionTurnRead = AuthorityOriginalNpcMotionInputs.prototype.readDestructionTurn
export function bindAuthorityNpcDestructionInputs(
  input: AuthorityOriginalNpcMotionInputs,
  ...args: Parameters<AuthorityOriginalNpcMotionInputs['bindDestruction']>
): void {
  check(owners.has(input), 'genuine NPC Input required')
  inputEquipmentApply(destructionInputBind, input, args)
}
export function readAuthorityNpcDestructionTurnInputs(
  input: AuthorityOriginalNpcMotionInputs,
  ...args: Parameters<AuthorityOriginalNpcMotionInputs['readDestructionTurn']>
) {
  check(owners.has(input), 'genuine NPC Input required')
  return inputEquipmentApply(destructionTurnRead, input, args) as AuthorityOriginalNpcTurnInputReading
}
