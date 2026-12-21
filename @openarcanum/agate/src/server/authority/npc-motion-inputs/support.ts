// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityOriginalNpcAgenda from '../AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcAgendaExpected } from '../AuthorityOriginalNpcAgenda'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentExpected } from '../AuthorityOriginalNpcEquipment'
import type OriginalConversationState from '../OriginalConversationState'
import {
  readOriginalSocialNpcEquipmentFlags,
  readOriginalSocialNpcAgendaFlags,
  type OriginalSocialNpcEquipmentInputRestore,
  type OriginalSocialNpcEquipmentRestoreContext,
  type OriginalSocialNpcAgendaInputRestore,
  type OriginalSocialNpcAgendaRestoreContext,
} from '../OriginalConversationState'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapValues,
} from '../../../shared/entity/OwnedRegistryGeneration'
import Manager, { type EntityAllocationLease } from '../../../shared/entity/Manager'
import Entity from '../../../shared/entity/Entity'
import Prototype from '../../../shared/entity/Prototype'
import Flags from '../../../shared/Flags'
import GameMap from '../../../shared/map/GameMap'
import GameComponent from '../../../shared/serialize/GameComponent'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../../shared/scripting/ScriptEngine'
import type AuthorityOriginalNpcDestruction from '../AuthorityOriginalNpcDestruction'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import {
  assertAuthorityNpcDestructionInputBinding,
  readAuthorityNpcDestructionInputFlags,
  readAuthorityNpcDestructionInputProjection,
} from '../AuthorityOriginalNpcDestruction'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import { ATTRIBUTE_IDS } from '../../../shared/character/NeutralStats'
import { originalEncumbranceLevel } from '../../../shared/character/OriginalEncumbrance'
import { originalInventoryItemWeight, checkOriginalInventoryInsertion } from '../../trade/OriginalInventoryGrid'
import { entitySourceDocumentIdentity } from '../../../shared/entity/EntitySourceDocument'
import { originalCanonicalPrototypeSourceDocumentIdentity } from '../OriginalInventoryRecipePrototypes'
import type { RawEntityDocument } from '../../../shared/entity/EntityData'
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
} from '../AuthorityRawPlanningData'
import InventoryOwnership, {
  readInventoryNpcPickupNativeWeight,
  assertInventoryNpcPickupNativeMembership,
  assertInventoryOwnershipBindings,
  readSelectedOwnershipTerrainFlags,
  type InventoryNpcPickupSupplierReview,
  type OwnershipTerrainFlags,
  type OwnershipTerrainFlagTransition,
} from '../InventoryOwnership'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityItemTransactions, {
  readAuthorityItemFinalCandidate,
  readAuthorityItemFinalCandidateOwnershipFlags,
  type AuthorityItemFinalCandidate,
} from '../AuthorityItemTransactions'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateMember,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
} from '../AuthorityRuntimeReferences'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from '../AuthorityResources'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  originalSocialIntCell,
  type OriginalSocialCatalog,
} from '../../dialogue/OriginalSocialCatalog'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesInitialManager,
  type OriginalGroundSources,
} from '../OriginalGroundSources'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import type { ActorEntity, AuthorityEntity, AuthorityMap, ItemEntity } from '../AuthorityTypes'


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
export function pickupCarryPortLease(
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
export interface ItemFlagsBinding {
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
export interface EquipmentRole {
  readonly owner: WeakRef<AuthorityOriginalNpcEquipment>
  readonly social: OriginalConversationState
  readonly expected: AuthorityOriginalNpcEquipmentExpected
}
export interface AgendaRole {
  readonly owner: WeakRef<AuthorityOriginalNpcAgenda>
  readonly social: OriginalConversationState
  readonly expected: AuthorityOriginalNpcAgendaExpected
}
export interface AgendaPhase {
  readonly flags: OriginalSocialNpcAgendaInputRestore
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly phase: 'before' | 'installed' | 'publication' | 'rollback-complete'
}
export interface EquipmentPhase {
  readonly flags: OriginalSocialNpcEquipmentInputRestore
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly phase: 'before' | 'installed' | 'publication' | 'rollback-complete'
}
export const InputEquipmentMap = Map,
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
export function equipmentInputRestore(value: OriginalSocialNpcEquipmentInputRestore): OriginalSocialNpcEquipmentInputRestore {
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
export let equipmentEnrollmentRead:
  | typeof import('../AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentEnrollment
  | undefined
export function equipmentView(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected) {
  const read = (equipmentEnrollmentRead ??= (
    require('../AuthorityOriginalNpcEquipment') as typeof import('../AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentEnrollment)
  return read(owner, expected)
}
export function agendaInputRestore(value: OriginalSocialNpcAgendaInputRestore): OriginalSocialNpcAgendaInputRestore {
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
export let agendaEnrollmentRead:
  | typeof import('../AuthorityOriginalNpcAgenda').readAuthorityOriginalNpcAgendaEnrollment
  | undefined
export function agendaView(owner: AuthorityOriginalNpcAgenda, expected: AuthorityOriginalNpcAgendaExpected) {
  const read = (agendaEnrollmentRead ??= (
    require('../AuthorityOriginalNpcAgenda') as typeof import('../AuthorityOriginalNpcAgenda')
  ).readAuthorityOriginalNpcAgendaEnrollment)
  return read(owner, expected)
}
export interface Field {
  readonly object: object
  readonly key: PropertyKey
  readonly descriptor: PropertyDescriptor | undefined
  readonly ownedRegistry: ReadonlyMap<unknown, unknown> | undefined
}
export interface Node {
  readonly object: object
  readonly prototype: object | null
}
export interface Canonical {
  readonly manager: Manager
  readonly key: string
  readonly entity: Entity
}
export interface Shape {
  readonly fields: Field[]
  readonly nodes: Node[]
  readonly leases: EntityAllocationLease[]
  readonly canonical: Canonical[]
}
export interface Actor {
  readonly entity: AuthorityEntity
  readonly id: string
  readonly path: string
  readonly body: 0 | 3
  readonly resource: 'original-npc84-64' | 'original-npc85-71'
  readonly stats: readonly number[]
}
export interface FlagRecipe {
  readonly object: Flags
  readonly descriptor: PropertyDescriptor
}
export interface FlagWitness {
  readonly recipe: FlagRecipe
  readonly value: Set<string>
}
export interface FlagSnapshot {
  readonly rows: readonly FlagWitness[]
  readonly off: readonly { readonly actor: AuthorityEntity; readonly descriptor: PropertyDescriptor | undefined }[]
}
export interface Item {
  readonly entity: ItemEntity
  readonly id: string
  readonly path: string
  readonly weight: number
  readonly shape: Shape
  readonly flags: FlagRecipe
}
export interface Binding {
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
export const inputOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  inputOwnedRegistryProperty = readOwnedRegistryProperty,
  inputOwnedRegistryGet = registryMapGet,
  inputOwnedRegistryValues = registryMapValues
export function inputRegistryGet<K, V>(registry: ReadonlyMap<K, V>, key: K): V | undefined {
  return inputOwnedRegistryMetadata(registry) ? inputOwnedRegistryGet(registry, key) : mapGet.call(registry, key)
}
export function inputRegistryValues<K, V>(registry: ReadonlyMap<K, V>): MapIterator<V> {
  return inputOwnedRegistryMetadata(registry) ? inputOwnedRegistryValues(registry) : Map.prototype.values.call(registry)
}
export const capture = Manager.prototype.captureEntityAllocation,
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
export const pickupIdentityMethods = Object.freeze(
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
export const pickupBaseFlagNames = Object.freeze(projectOriginalFlags('FLAGS', 0x7fffffff)),
  pickupItemFlagNames = Object.freeze(projectOriginalFlags('ITEM_FLAGS', 0x7fffff))
export const owners = new WeakSet<object>(),
  disposalOwners = new WeakSet<object>(),
  mapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!,
  componentName = Object.getOwnPropertyDescriptor(GameComponent, 'name')!
export function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC motion inputs: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_MOTION_INPUTS',
  })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function same(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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
export function epoch(resources: AuthorityResources): string {
  const e = readAuthorityResourceRevision(resources).split('/')[0]!
  check(/^[1-9][0-9]*$/.test(e) && Number.isSafeInteger(Number(e)), 'genuine Resource epoch required')
  return e
}
export function referenceIdentity(value: AuthorityRuntimeReferenceCandidateRow): string {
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
export const inputDiagnosticOwners = new WeakMap<object, string>()
export function inputDiagnosticOwner(object: object, label: string): void {
  if (!inputDiagnosticOwners.has(object)) inputDiagnosticOwners.set(object, label)
}
export function shape(): Shape {
  return { fields: [], nodes: [], leases: [], canonical: [] }
}
export function pin(into: Shape, object: object, key: PropertyKey): unknown {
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
export function review(into: Shape): void {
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
export function currentFlags(recipe: FlagRecipe): Set<string> {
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
export function allocation(into: Shape, manager: Manager, entity: AuthorityEntity): void {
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
export interface InitialMember {
  readonly entity: WeakRef<AuthorityEntity>
  readonly id: string
  readonly path: string
  readonly map: WeakRef<AuthorityMap>
}
export interface SourceBaseline {
  readonly sources: WeakRef<OriginalGroundSources>
  readonly manager: WeakRef<Manager>
  readonly selection: readonly string[]
  readonly shape: Shape
  readonly members: readonly InitialMember[]
  readonly held: ReadonlyMap<string, readonly WeakRef<AuthorityEntity>[]>
}
export const sourceBaselines = new WeakMap<object, SourceBaseline>()
export function disposeSourceBaseline(this: OriginalNpcMotionInputSourceBaseline): void {
  sourceBaselines.delete(this)
}
export function sourceSelection(ids: readonly string[]): readonly string[] {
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
export function sourceBaseline(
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
