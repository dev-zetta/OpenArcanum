// SPDX-License-Identifier: GPL-3.0-or-later
import type Manager from '../../shared/entity/Manager'
import type AuthorityAmmo from './AuthorityAmmo'
import type OriginalAmmoSource from './OriginalAmmoSource'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import {
  validateOriginalNpcCopyConstruction,
  type OriginalNpcCopyConstructionSnapshot,
} from './OriginalNpcCopyConstruction'
import {
  registryMapGet,
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
} from '../../shared/entity/OwnedRegistryGeneration'
import { captureSourceMembershipSnapshot, matchesImmutableSourceMembershipSnapshot } from './SourceMembershipSnapshot'
import {
  readManagerNativeRegistration,
  assertManagerNativeRegistrationEntity,
  reviewManagerNativeRegistrationPreflight,
} from '../../shared/entity/Manager'
import { types } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import OriginalGenerator, {
  type OriginalGeneratorBirth,
  type OriginalGeneratorContext,
  type OriginalGeneratorSnapshot,
} from './OriginalGenerator'
import {
  stageOriginalNpcCopyEcs,
  readOriginalNpcCopyGraphConstruction,
  readOriginalNpcCopyGraphConstructionSource,
  readOriginalNpcCopyGraphConstructionDocuments,
  isOriginalNpcCopyGraphNativeCurrent,
  reviewOriginalNpcCopyGraphNative,
  reviewOriginalNpcCopySupplier,
  readOriginalNpcCopyProperty,
  readOriginalNpcCopyMapRows,
  type OriginalNpcCopySupplierReview,
  type OriginalNpcCopyEcsOptions,
  type StagedOriginalNpcCopy,
} from './OriginalNpcCopyEcs'
import { reviewGeneratedAiRegistry } from './AuthorityAi'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import type AuthorityScripts from './AuthorityScripts'
import type { GeneratedScriptObjects } from './AuthorityScripts'
import InventoryOwnership, {
  prepareExactWrites,
  readInventoryGeneratedAmmoPlacement,
  type GeneratedOwnershipGroup,
  type GeneratedOwnershipUniverse,
  type GoldOwnershipUniverse,
  type OwnerRecord,
  type OwnershipTerrainFlags,
} from './InventoryOwnership'
import type { AuthorityEntity, AuthorityMap, OwnWrite } from './AuthorityTypes'
import { exactKeys, integer, position } from './AuthorityTypes'
import type { OriginalGeneratorsContent } from './OriginalGenerators'
import OriginalNpcAi, {
  type OriginalNpcAiSnapshot,
  type OriginalNpcAiContext,
  type OriginalNpcAiHost,
  type OriginalNpcAiRuntime,
} from './OriginalNpcAi'
import type OriginalConversationState from './OriginalConversationState'
import type { OriginalSocialGeneratedUniverse } from './OriginalConversationState'
import {
  buildAuthorityNpcSpatialOperations,
  type AuthorityNpcSpatialPlan,
  type ReadAuthorityNpcSpatialPlan,
} from './AuthorityNpcSpatialOperations'
import AuthorityRuntimeReferences, {
  assertAuthorityRuntimeReferenceRegistrationCandidateScope,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  readAuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidate,
} from './AuthorityRuntimeReferences'

interface RetainedBirth {
  readonly construction: OriginalNpcCopyConstructionSnapshot
  readonly birth: OriginalGeneratorBirth
  readonly graph: StagedOriginalNpcCopy
  readonly active: boolean
  readonly ai: OriginalNpcAi | null
}
interface BirthStageRow {
  birth: OriginalGeneratorBirth
  active: boolean
  ai: OriginalNpcAiSnapshot | null
  construction?: OriginalNpcCopyConstructionSnapshot
}
export interface AuthorityNpcCopyConstructionReading {
  readonly sourceId: string
  readonly sourceSha256: string
  readonly sourceRaw: RawEntityDocument
  readonly constructionMap: AuthorityMap
  readonly constructionRaw: RawEntityDocument
  readonly constructionQuantity?: number
  readonly constructionCaches?: OriginalNpcCopyConstructionSnapshot['caches']
}
/** Defining producer only: the real class's private reader authenticates the
 * actual entity and exact pending/published universe before exposing history. */
export function readAuthorityNpcCopyConstruction(
  owner: AuthorityNpcBirths,
  entity: AuthorityEntity,
  universe?: GoldOwnershipUniverse,
): AuthorityNpcCopyConstructionReading | null {
  return birthSupplierApply(birthConstructionRead, AuthorityNpcBirths, [
    owner,
    entity,
    universe,
  ]) as AuthorityNpcCopyConstructionReading | null
}
export interface PreparingAuthorityNpcCopyConstructionReading extends AuthorityNpcCopyConstructionReading {
  readonly active: boolean
  readonly phase: 'preparing'
}
/** Construction facts only, before generated ItemRecords exist. The actual
 * registration and pending birth scope are required, not a structural DTO. */
export function readPreparingAuthorityNpcCopyConstruction(
  owner: AuthorityNpcBirths,
  ownership: InventoryOwnership,
  entity: AuthorityEntity,
  registration: ReturnType<Manager['prepareStagedEntities']>,
): PreparingAuthorityNpcCopyConstructionReading | null {
  return birthSupplierApply(birthPreparingConstructionRead, AuthorityNpcBirths, [
    owner,
    ownership,
    entity,
    registration,
  ]) as PreparingAuthorityNpcCopyConstructionReading | null
}
export interface AuthorityNpcGeneratedConstructionReading {
  readonly owner: AuthorityEntity
  readonly ownerMap: AuthorityMap
  readonly ownerRaw: RawEntityDocument
  readonly children: readonly Readonly<{
    entity: import('./AuthorityTypes').ItemEntity
    sourceId: string
    sourceSlot: number
    slot: number
    constructionMap: AuthorityMap
    constructionRaw: RawEntityDocument
  }>[]
}
/** Only the actual Births producer mints this group role. A structural group,
 * copied callback or copied DTO cannot admit a variable child count. */
export function readAuthorityNpcGeneratedConstruction(
  input: GeneratedOwnershipGroup,
  ownership: InventoryOwnership,
): AuthorityNpcGeneratedConstructionReading | null {
  return birthSupplierApply(birthGeneratedConstructionRead, AuthorityNpcBirths, [
    input,
    ownership,
  ]) as AuthorityNpcGeneratedConstructionReading | null
}
interface GeneratedConstructionInputProof {
  readonly owner: WeakRef<AuthorityNpcBirths>
  readonly graph: StagedOriginalNpcCopy
  readonly scope: SourceMemberScope
  readonly registration: ReturnType<Manager['prepareStagedEntities']>
  readonly inputOwner: AuthorityEntity
  readonly items: readonly import('./AuthorityTypes').ItemEntity[]
  readonly review: GeneratedOwnershipGroup['review']
  readonly active: boolean
  placement?: {
    readonly sectors: AuthoritySectorPlacement
    readonly omitted: ReadonlySet<AuthorityEntity>
    readonly review: () => void
  }
}
const generatedConstructionInputs = new WeakMap<GeneratedOwnershipGroup, GeneratedConstructionInputProof>()
/** The defining producer attests only its own new-graph spatial omission. */
export function readAuthorityNpcGeneratedAmmoPlacement(
  input: GeneratedOwnershipGroup,
  ownership: InventoryOwnership,
  generated: object,
  sectors: AuthoritySectorPlacement,
  entity: import('./AuthorityTypes').ItemEntity,
): boolean {
  return (
    birthSupplierApply(birthGeneratedAmmoPlacementRead, AuthorityNpcBirths, [
      input,
      ownership,
      generated,
      sectors,
      entity,
    ]) === true
  )
}
export interface OriginalNpcSourceMember {
  readonly sourceId: string
  readonly templateHash: string
  readonly ownerId: string
  readonly graph: StagedOriginalNpcCopy
  readonly role: 'npc' | 'item'
  readonly active: boolean
}
interface SourceGraphWitness {
  readonly graph: StagedOriginalNpcCopy
  readonly copies: StagedOriginalNpcCopy['sourceCopies']
  readonly objects: StagedOriginalNpcCopy['objects']
  readonly children: StagedOriginalNpcCopy['children']
  readonly mapping: readonly (readonly [string, string])[]
  readonly members: readonly {
    readonly entity: Entity
    readonly sourceId: string
    readonly role: 'npc' | 'item'
    readonly creationWading: boolean
  }[]
  readonly ownerId: string
}
interface SourceMemberScope {
  readonly rows: ReadonlyMap<string, RetainedBirth>
  registry: ReadonlyMap<string, Entity> | null
  registryRows: readonly (readonly [string, Entity])[] | null
  universe: GeneratedOwnershipUniverse | null
  ownerRows: readonly (readonly [string, OwnerRecord])[] | null
  state: 'pending' | 'published' | 'revoked'
}
interface NpcSpatialScope {
  readonly source: SourceMemberScope
  readonly registration: ReturnType<Manager['prepareStagedEntities']>
  readonly mode: 'birth' | 'restore'
  readonly graphs: readonly StagedOriginalNpcCopy[]
  readonly operations: ReadAuthorityNpcSpatialPlan['operations']
  allocations: AuthorityRuntimeReferenceCandidate | null
}
interface EquipmentGeneratedInput {
  readonly owner: AuthorityNpcBirths
  readonly options: NpcBirthOptions
  readonly ownership: InventoryOwnership
  readonly manager: NpcBirthOptions['manager']
  readonly graph: StagedOriginalNpcCopy
  readonly input: GeneratedOwnershipGroup
  readonly review: GeneratedOwnershipGroup['review']
  readonly children: readonly import('./AuthorityTypes').ItemEntity[]
  readonly expectedChildren: readonly unknown[]
}
// Only this real birth producer adds entries. The read-only consumer cannot
// mint a Source role by supplying another callback or structurally equal row.
const equipmentGeneratedInputs = new WeakMap<object, EquipmentGeneratedInput>(),
  equipmentGeneratedGet = WeakMap.prototype.get,
  equipmentGeneratedSet = WeakMap.prototype.set,
  equipmentGeneratedMapGet = Map.prototype.get
/** Default producer topology only, never lineage/Source validation. The actual
 * generated review still executes in each full Ownership acquisition. Pending
 * registrations and unknown producers retain their ordinary guarded path. */
const equipmentInputUnavailable = Object.freeze({})
function equipmentInputData(value: unknown, key: PropertyKey): unknown {
  if (!value || (typeof value !== 'object' && typeof value !== 'function') || birthSupplierProxy(value))
    return equipmentInputUnavailable
  const d = birthSupplierDescriptor(value, key)
  return d && birthSupplierHasOwn(d, 'value') ? d.value : equipmentInputUnavailable
}
function equipmentInputArray(value: unknown): readonly unknown[] | null {
  if (!birthSupplierArray(value) || birthSupplierProxy(value)) return null
  const length = equipmentInputData(value, 'length')
  if (typeof length !== 'number' || !birthSupplierSafeInteger(length) || length < 0 || length > 32) return null
  const rows: unknown[] = []
  for (let index = 0; index < length; index++) {
    const entry = equipmentInputData(value, index)
    if (entry === equipmentInputUnavailable) return null
    birthSupplierDefine(rows, index, { __proto__: null, value: entry, enumerable: true } as PropertyDescriptor)
  }
  return rows
}
export function isAuthorityNpcBirthsEquipmentInputCurrent(
  input: unknown,
  ownership: InventoryOwnership,
  published = false,
): input is GeneratedOwnershipGroup {
  try {
    if (!input || typeof input !== 'object' || birthSupplierProxy(input)) return false
    const proof = birthSupplierApply(equipmentGeneratedGet, equipmentGeneratedInputs, [input]) as
      | EquipmentGeneratedInput
      | undefined
    if (
      !proof ||
      proof.input !== input ||
      equipmentInputData(proof.owner, 'closed') !== false ||
      equipmentInputData(proof.owner, 'options') !== proof.options ||
      equipmentInputData(proof.options, 'ownership') !== proof.ownership ||
      proof.ownership !== ownership ||
      equipmentInputData(proof.options, 'manager') !== proof.manager ||
      !isOriginalNpcCopyGraphNativeCurrent(proof.graph)
    )
      return false
    const npc = equipmentInputData(proof.graph, 'npc')
    if (
      !npc ||
      typeof npc !== 'object' ||
      npc === equipmentInputUnavailable ||
      birthSupplierProxy(npc) ||
      equipmentInputData(input, 'owner') !== npc ||
      equipmentInputData(input, 'items') !== proof.children ||
      equipmentInputData(input, 'review') !== proof.review
    )
      return false
    const children = equipmentInputArray(equipmentInputData(proof.graph, 'children'))
    if (!children || children.length !== 7 || proof.expectedChildren.length !== 7) return false
    for (let index = 0; index < 7; index++) if (children[index] !== proof.expectedChildren[index]) return false
    if (!published) return true
    const retained = equipmentInputData(proof.owner, 'retained') as Map<string, RetainedBirth>,
      id = equipmentInputData(npc, 'sourcePath'),
      row = birthSupplierApply(equipmentGeneratedMapGet, retained, [id]) as RetainedBirth | undefined
    if (!row || equipmentInputData(row, 'graph') !== proof.graph) return false
    const manager = equipmentInputData(proof.options, 'manager') as Manager,
      registry =
        readOwnedRegistryProperty<string, Entity>(manager, 'entities') ??
        (equipmentInputData(manager, 'entities') as ReadonlyMap<string, Entity>)
    // This is the same current-registry branch chosen by the actual closure.
    // Its prepared-registry branch is deliberately not optimized here.
    if (!readOwnedRegistryGenerationMetadata(registry)) return false
    const objects = equipmentInputArray(equipmentInputData(proof.graph, 'objects'))
    if (!objects || objects.length !== 8 || objects[0] !== npc) return false
    for (let index = 0; index < objects.length; index++) {
      const entity = objects[index] as Entity
      if (
        (index && entity !== proof.expectedChildren[index - 1]) ||
        equipmentInputData(entity, 'manager') !== manager ||
        birthRegistryGet(registry, equipmentInputData(entity, 'id') as string) !== entity
      )
        return false
    }
    return true
  } catch {
    return false
  }
}
const npcSpatialPlans = new WeakMap<AuthorityNpcSpatialPlan, WeakRef<AuthorityNpcBirths>>()
const birthRegistryGet = registryMapGet
const birthSupplierApply = Reflect.apply,
  birthSupplierWeakGet = WeakMap.prototype.get,
  birthSupplierMapGet = Map.prototype.get,
  birthSupplierDeref = WeakRef.prototype.deref,
  birthSupplierFreeze = Object.freeze,
  birthSupplierDescriptor = Object.getOwnPropertyDescriptor,
  birthSupplierPrototype = Object.getPrototypeOf,
  birthSupplierHasOwn = Object.hasOwn,
  birthSupplierProxy = types.isProxy,
  birthSupplierArray = Array.isArray,
  birthSupplierSafeInteger = Number.isSafeInteger,
  birthSupplierDefine = Object.defineProperty
/** New fenced readers admit their consumed private metadata as native own
 * DATA before any provider can run. Legacy ordinary validators are unchanged. */
function birthMetadata(value: unknown, key: PropertyKey): unknown {
  if (!value || (typeof value !== 'object' && typeof value !== 'function') || birthSupplierProxy(value))
    fail('fenced source member metadata DATA required')
  const descriptor = birthSupplierDescriptor(value, key)
  if (!descriptor || !birthSupplierHasOwn(descriptor, 'value')) fail('fenced source member metadata DATA required')
  return descriptor.value
}
function birthMetadataArray(value: unknown): unknown[] {
  if (!birthSupplierArray(value) || birthSupplierProxy(value)) fail('fenced source member metadata array DATA required')
  const length = birthMetadata(value, 'length')
  if (typeof length !== 'number' || !birthSupplierSafeInteger(length) || length < 0 || length > 100000)
    fail('fenced source member metadata array DATA required')
  const rows: unknown[] = []
  for (let i = 0; i < length; i++)
    birthSupplierDefine(rows, i, {
      __proto__: null,
      value: birthMetadata(value, i),
      enumerable: true,
    } as PropertyDescriptor)
  return rows
}
export interface ReadNpcSpatialPlanOptions {
  readonly references: AuthorityRuntimeReferences
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
}
/** No public operation/actor DTO can mint a birth plan. The scalar token is
 * reviewed against the exact birth scope, Manager registration and prepared
 * reference universe before any operations are returned. */
export function readAuthorityNpcSpatialPlan(
  value: AuthorityNpcSpatialPlan,
  options: ReadNpcSpatialPlanOptions,
  review?: OriginalNpcCopySupplierReview,
): ReadAuthorityNpcSpatialPlan {
  if (review)
    return birthSupplierApply(birthSpatialPlanRead, AuthorityNpcBirths, [
      value,
      options,
      review,
    ]) as ReadAuthorityNpcSpatialPlan
  return AuthorityNpcBirths.readSpatialPlan(value, options)
}
export interface NpcBirthSnapshot {
  readonly version: 4
  readonly generator: OriginalGeneratorSnapshot
  readonly retained: readonly {
    readonly birth: OriginalGeneratorBirth
    readonly active: boolean
    readonly ai: OriginalNpcAiSnapshot | null
    readonly construction: OriginalNpcCopyConstructionSnapshot
  }[]
}
export interface OriginalNpcAiWorld {
  runtime(graph: StagedOriginalNpcCopy, draft?: ScriptTransactionDraft): OriginalNpcAiRuntime
  context(graph: StagedOriginalNpcCopy, clockGameMs: number): OriginalNpcAiContext
  host(graph: StagedOriginalNpcCopy, draft: ScriptTransactionDraft): OriginalNpcAiHost
}
export interface NpcBirthOptions {
  readonly content: Pick<OriginalGeneratorsContent, 'copySource' | 'definition' | 'templateHash' | 'birthTileWading'>
  readonly map: AuthorityMap
  readonly manager: OriginalNpcCopyEcsOptions['manager'] & Pick<Manager, 'captureEntityAllocation'>
  readonly npc: AuthorityEntity
  readonly children: readonly AuthorityEntity[]
  readonly ownership: InventoryOwnership
  readonly scripts: AuthorityScripts
  readonly clockGameMs: number
  readonly nearestDistance: number | null
  readonly originalAi?: OriginalNpcAiWorld
  readonly social?: Pick<OriginalConversationState, 'prepareGeneratedRegistration' | 'readFlags'>
  prepareConversations?(world: PreparedNpcBirthWorld): PreparedScriptParticipant | undefined
  /** Joins the same birth transaction after registration and every host has
   * installed its metadata. Preflight still runs before any physical writes. */
  prepareFinalizedWorld?(
    world: PreparedNpcBirthWorld,
    registration: ReturnType<Manager['prepareStagedEntities']>,
    ownershipFlags?: OwnershipTerrainFlags,
  ): PreparedScriptParticipant | undefined
  reviewSource(review?: OriginalNpcCopySupplierReview): boolean
}
export interface PreparedNpcBirthResources {
  readonly allocations: StagedOriginalNpcCopy['allocations']
  prepare(
    registration: ReturnType<Manager['prepareStagedEntities']>,
    sectors: AuthoritySectorPlacement,
  ): PreparedNpcBirthWorld
  discard(): void
}
/** Opaque authorization for only retained future NPC copy graphs omitted by
 * this save's birth section. All eight allocations retain their creation bits,
 * including hidden inventory children. This capability never enters the wire. */
export interface OmittedFutureNpcTerrain {
  readonly profile: 'omitted-future-npc-terrain-v1'
  readonly version: 1
}
interface OmittedFutureNpcTerrainRow {
  readonly id: string
  readonly entity: Entity
  readonly wading: boolean
}
interface OmittedFutureNpcTerrainProof {
  readonly manager: NpcBirthOptions['manager']
  readonly registry: ReadonlyMap<string, Entity>
  readonly rows: readonly OmittedFutureNpcTerrainRow[]
  review(): void
}
const omittedFutureTerrainProofs = new WeakMap<OmittedFutureNpcTerrain, OmittedFutureNpcTerrainProof>()
/** No list, cloned token or capability from another prepared world can approve
 * missing checkpoint rows. Returned allocations remain private engine data. */
export function readOmittedFutureNpcTerrain(
  value: OmittedFutureNpcTerrain,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): readonly OmittedFutureNpcTerrainRow[] {
  const proof = value && typeof value === 'object' ? omittedFutureTerrainProofs.get(value) : undefined
  if (!proof || proof.manager !== manager || proof.registry !== registry)
    fail('unreviewed omitted future terrain world')
  proof.review()
  return proof.rows
}
export interface PreparedNpcBirthWorld extends PreparedScriptParticipant {
  readonly universe: GeneratedOwnershipUniverse
  readonly scripts: GeneratedScriptObjects
  readonly aiRegistry: ReturnType<typeof reviewGeneratedAiRegistry>
  readonly entities: ReadonlyMap<string, Entity>
  readonly off: Readonly<Record<string, boolean>>
  readonly socialUniverse: OriginalSocialGeneratedUniverse
  readonly omittedFutureTerrain: OmittedFutureNpcTerrain
  readonly spatialPlan: AuthorityNpcSpatialPlan
  assertApplied(): void
  discard(): void
}
const copy = <T>(value: T): T => structuredClone(value)
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const sameBirthIdentity = (a: OriginalGeneratorBirth, b: OriginalGeneratorBirth) =>
  equal([a.id, a.sequence, a.sourceId, a.mapId, a.location], [b.id, b.sequence, b.sourceId, b.mapId, b.location])
function fail(detail: string): never {
  throw new Error(`Authoritative NPC births: ${detail}`)
}

/** The world owns every retained allocation, including copies from a future
 * checkpoint. Rewind deactivates them; it cannot reuse their stable IDs for a
 * second allocation. Native generic AI is a separate, source-reviewed service;
 * a world without that service faults at its first saved callback deadline. */
export default class AuthorityNpcBirths {
  private readonly generator: OriginalGenerator
  private ammunition: AuthorityAmmo | null = null
  #prepareCopiedAmmoRecord: AuthorityAmmo['prepareCopiedAmmoRecord'] | undefined
  #discardCopiedAmmoWorld: AuthorityAmmo['discardPreparingWorld'] | undefined
  readonly #preparingCopyRegistrations = new WeakMap<SourceMemberScope, ReturnType<Manager['prepareStagedEntities']>>()
  private retained = new Map<string, RetainedBirth>()
  private closed = false
  private worldFault: unknown | null = null
  private pending = false
  private cancelPending: (() => void) | null = null
  private readonly sourceGraphs = new WeakMap<StagedOriginalNpcCopy, SourceGraphWitness>()
  private readonly sourceUniverses = new WeakMap<object, SourceMemberScope>()
  private readonly terrainProofScopes = new Map<OmittedFutureNpcTerrain, SourceMemberScope>()
  private readonly spatialPlanScopes = new Map<AuthorityNpcSpatialPlan, NpcSpatialScope>()
  private pendingSourceScope: SourceMemberScope | null = null
  private publishedSourceScope: SourceMemberScope | null = null
  private revokeTerrainProof(token: OmittedFutureNpcTerrain): void {
    omittedFutureTerrainProofs.delete(token)
    this.terrainProofScopes.delete(token)
  }
  private revokeSpatialPlans(scope?: SourceMemberScope): void {
    for (const [token, proof] of this.spatialPlanScopes)
      if (!scope || proof.source === scope) {
        npcSpatialPlans.delete(token)
        this.spatialPlanScopes.delete(token)
      }
  }
  static readSpatialPlan(
    value: AuthorityNpcSpatialPlan,
    options: ReadNpcSpatialPlanOptions,
    review?: OriginalNpcCopySupplierReview,
  ): ReadAuthorityNpcSpatialPlan {
    if (review) return AuthorityNpcBirths.#readSpatialPlanWithSuppliers(value, options, review)
    const owner = value && typeof value === 'object' ? npcSpatialPlans.get(value)?.deref() : undefined,
      proof = owner?.spatialPlanScopes.get(value)
    if (
      !owner ||
      owner.closed ||
      !proof ||
      proof.source.state !== 'pending' ||
      owner.pendingSourceScope !== proof.source ||
      options.manager !== owner.options.manager ||
      options.registry !== proof.source.registry ||
      proof.registration.entityRegistry !== options.registry
    )
      fail('unreviewed or expired NPC spatial plan')
    const members = readAuthorityRuntimeReferenceCandidate(
      options.allocations,
      options.references,
      options.manager,
      options.registry,
    )
    if (proof.allocations && proof.allocations !== options.allocations)
      fail('NPC spatial plan was sealed to another reference candidate')
    options.manager.assertStagedRegistration(proof.registration)
    owner.checkSourceScope(proof.source)
    const actors = new Map(members.filter(member => member.actor).map(member => [member.actor, member]))
    for (const graph of proof.graphs) {
      if (proof.mode === 'birth') graph.assertInitial()
      else graph.assertLineage(options.registry)
      for (const entity of graph.objects) {
        const member = actors.get(entity as unknown as AuthorityEntity),
          source = owner.findSourceMember(entity as unknown as AuthorityEntity, proof.source.rows, proof.source)
        if (
          !member ||
          member.row.originKind !== 'npc-copy' ||
          !source ||
          source.graph !== graph ||
          source.active !== member.row.active ||
          source.templateHash !== owner.options.content.templateHash
        )
          fail('NPC spatial allocation differs from exact source graph')
      }
    }
    proof.allocations = options.allocations
    return Object.freeze({ mode: proof.mode, allocations: options.allocations, operations: proof.operations })
  }
  static #readSpatialPlanWithSuppliers(
    value: AuthorityNpcSpatialPlan,
    options: ReadNpcSpatialPlanOptions,
    review: OriginalNpcCopySupplierReview,
  ): ReadAuthorityNpcSpatialPlan {
    const weak =
        value && typeof value === 'object'
          ? (birthSupplierApply(birthSupplierWeakGet, npcSpatialPlans, [value]) as
              | WeakRef<AuthorityNpcBirths>
              | undefined)
          : undefined,
      owner = weak ? (birthSupplierApply(birthSupplierDeref, weak, []) as AuthorityNpcBirths | undefined) : undefined,
      scopes = owner
        ? (birthMetadata(owner, 'spatialPlanScopes') as Map<AuthorityNpcSpatialPlan, NpcSpatialScope>)
        : null,
      proof = scopes
        ? (birthSupplierApply(birthSupplierMapGet, scopes, [value]) as NpcSpatialScope | undefined)
        : undefined
    if (!owner || birthMetadata(owner, 'closed') || !proof) fail('unreviewed or expired NPC spatial plan')
    const source = birthMetadata(proof, 'source') as SourceMemberScope,
      ownerOptions = birthMetadata(owner, 'options') as NpcBirthOptions,
      manager = birthMetadata(options, 'manager') as Manager,
      registry = birthMetadata(options, 'registry') as ReadonlyMap<string, Entity>,
      registration = birthMetadata(proof, 'registration') as ReturnType<Manager['prepareStagedEntities']>,
      references = birthMetadata(options, 'references') as AuthorityRuntimeReferences,
      allocations = birthMetadata(options, 'allocations') as AuthorityRuntimeReferenceCandidate
    assertAuthorityRuntimeReferenceRegistrationCandidateScope(references, allocations, manager, registry, registration)
    if (
      birthMetadata(source, 'state') !== 'pending' ||
      birthMetadata(owner, 'pendingSourceScope') !== source ||
      manager !== birthMetadata(ownerOptions, 'manager') ||
      registry !== birthMetadata(source, 'registry') ||
      readManagerNativeRegistration(manager, registration, registry).entityRegistry !== registry
    )
      fail('unreviewed or expired NPC spatial plan')
    // This private plan owns only its copy graphs. Complete roster coverage
    // remains with prepared References and the later common preflight.
    const previous = birthMetadata(proof, 'allocations')
    if (previous && previous !== allocations) fail('NPC spatial plan was sealed to another reference candidate')
    reviewManagerNativeRegistrationPreflight(manager, registration, registry, review)
    owner.#checkSourceScopeWithSuppliers(source, review)
    const graphs = birthMetadataArray(birthMetadata(proof, 'graphs')),
      mode = birthMetadata(proof, 'mode') as ReadAuthorityNpcSpatialPlan['mode']
    for (let i = 0; i < graphs.length; i++) {
      const graph = graphs[i] as StagedOriginalNpcCopy,
        key = mode === 'birth' ? 'assertInitial' : 'assertLineage',
        method = birthMetadata(graph, key)
      if (typeof method !== 'function') fail('fenced source graph method is missing')
      reviewOriginalNpcCopySupplier(review, () =>
        birthSupplierApply(method, graph, mode === 'birth' ? [review] : [registry, review]),
      )
      const objects = birthMetadataArray(birthMetadata(graph, 'objects'))
      for (let j = 0; j < objects.length; j++) {
        const entity = objects[j] as AuthorityEntity,
          member = readAuthorityRuntimeReferenceCandidateSelectedMember(
            allocations,
            references,
            manager,
            registry,
            entity,
            'before',
            registration,
          ),
          sourceMember = owner.#findSourceMemberWithSuppliers(
            entity,
            birthMetadata(source, 'rows') as ReadonlyMap<string, RetainedBirth>,
            source,
            review,
          ),
          row = member ? birthMetadata(member, 'row') : null
        if (
          !member ||
          birthMetadata(member, 'actor') !== entity ||
          birthMetadata(row, 'originKind') !== 'npc-copy' ||
          !sourceMember ||
          sourceMember.graph !== graph ||
          sourceMember.active !== birthMetadata(row, 'active') ||
          sourceMember.templateHash !== birthMetadata(birthMetadata(ownerOptions, 'content'), 'templateHash')
        )
          fail('NPC spatial allocation differs from exact source graph')
      }
    }
    proof.allocations = allocations
    return birthSupplierFreeze({
      mode,
      allocations,
      operations: birthMetadata(proof, 'operations') as ReadAuthorityNpcSpatialPlan['operations'],
    })
  }
  constructor(private readonly options: NpcBirthOptions) {
    if (
      options.map.id !== options.content.definition.mapId ||
      options.npc.sourcePath !== options.content.copySource.npc.sourceId ||
      !/^[a-f0-9]{64}$/.test(options.content.templateHash)
    )
      fail('source/world identity')
    this.generator = new OriginalGenerator(options.content.definition, {
      clockGameMs: options.clockGameMs,
      nearestDistance: options.nearestDistance,
      concurrent: 0,
    })
  }
  /** The Source and Ammo services exist only after this generator owner.
   * Bind their actual objects once; no caller DTO/provider grants construction. */
  bindAmmunition(ammunition: AuthorityAmmo, source: OriginalAmmoSource): void {
    if (this.closed || this.pending || this.retained.size || this.ammunition) fail('Ammo must bind once before births')
    const sourceModule = require('./OriginalAmmoSource') as typeof import('./OriginalAmmoSource'),
      ammoModule = require('./AuthorityAmmo') as typeof import('./AuthorityAmmo'),
      basis = birthSupplierApply(sourceModule.default.prototype.generatorSource, source, [this.options.npc])
    if (basis !== this.options.content.copySource) fail('Ammo Source has another immutable generator basis')
    const token = birthSupplierApply(ammoModule.default.prototype.copyConstruction, ammunition, [this.options.npc])
    birthSupplierApply(ammoModule.default.prototype.readCopyConstruction, ammunition, [token, this.options.npc])
    const prepare = ammoModule.default.prototype.prepareCopiedAmmoRecord,
      discard = ammoModule.default.prototype.discardPreparingWorld
    if (typeof prepare !== 'function' || typeof discard !== 'function')
      fail('actual Ammo copied-record preparation/cleanup is unavailable')
    birthSupplierApply(ammoModule.default.prototype.readCopyConstruction, ammunition, [token, this.options.npc])
    this.#prepareCopiedAmmoRecord = prepare
    this.#discardCopiedAmmoWorld = discard
    this.ammunition = ammunition
  }
  static readCopyConstruction(
    owner: AuthorityNpcBirths,
    entity: AuthorityEntity,
    universe?: GoldOwnershipUniverse,
  ): AuthorityNpcCopyConstructionReading | null {
    return owner.#readCopyConstruction(entity, universe)
  }
  #readCopyConstruction(
    entity: AuthorityEntity,
    universe?: GoldOwnershipUniverse,
  ): AuthorityNpcCopyConstructionReading | null {
    const member = birthSupplierApply(birthConstructionSourceMember, this, [
      entity,
      universe,
    ]) as OriginalNpcSourceMember | null
    if (!member) return null
    const source = readOriginalNpcCopyGraphConstructionSource(member.graph),
      construction = readOriginalNpcCopyGraphConstruction(member.graph),
      documents = readOriginalNpcCopyGraphConstructionDocuments(member.graph)
    let document: (typeof documents)[number] | undefined, row: typeof source.npc | undefined
    for (let index = 0; index < documents.length; index++)
      if (documents[index]!.entity === (entity as unknown)) document = documents[index]
    if (
      !document ||
      document.sourceId !== member.sourceId ||
      (document.sourceSlot === null) !== (member.role === 'npc')
    )
      fail('historical construction omitted its actual entity document')
    if (document.sourceSlot === null) row = source.npc
    else
      for (let index = 0; index < source.children.length; index++)
        if (source.children[index]!.sourceId === document.sourceId) row = source.children[index]
    if (!row || row.sourceId !== document.sourceId) fail('historical construction omitted its exact source member')
    const quantity = member.role === 'item' ? (row.raw.Ammo as { quantity?: unknown } | undefined)?.quantity : undefined
    return birthSupplierFreeze({
      sourceId: row.sourceId,
      sourceSha256: row.sourceSha256,
      sourceRaw: row.raw,
      constructionMap: document.constructionMap,
      constructionRaw: document.constructionRaw,
      ...(typeof quantity === 'number' ? { constructionQuantity: quantity } : {}),
      ...(member.role === 'npc' ? { constructionCaches: construction.caches } : {}),
    })
  }
  static readPreparingCopyConstruction(
    owner: AuthorityNpcBirths,
    ownership: InventoryOwnership,
    entity: AuthorityEntity,
    registration: ReturnType<Manager['prepareStagedEntities']>,
  ): PreparingAuthorityNpcCopyConstructionReading | null {
    return owner.#readPreparingCopyConstruction(ownership, entity, registration)
  }
  #readPreparingCopyConstruction(
    ownership: InventoryOwnership,
    entity: AuthorityEntity,
    registration: ReturnType<Manager['prepareStagedEntities']>,
  ): PreparingAuthorityNpcCopyConstructionReading | null {
    const scope = this.pendingSourceScope,
      registry = scope?.registry
    const check = () => {
      if (
        this.closed ||
        !this.pending ||
        ownership !== this.options.ownership ||
        !scope ||
        this.pendingSourceScope !== scope ||
        scope.state !== 'pending' ||
        scope.universe !== null ||
        !registry ||
        scope.registry !== registry ||
        birthSupplierApply(birthSupplierWeakGet, this.#preparingCopyRegistrations, [scope]) !== registration
      )
        fail('no actual preparing copied-member scope')
      const native = readManagerNativeRegistration(this.options.manager as Manager, registration, registry)
      if (native.phase !== 'prepared' || native.completion !== 'open' || native.entityRegistry !== registry)
        fail('copied-member registration phase changed')
    }
    check()
    assertManagerNativeRegistrationEntity(
      this.options.manager as Manager,
      registration,
      registry!,
      entity as unknown as Entity,
    )
    birthSupplierApply(birthPreparingCheckScope, this, [scope!])
    const member = birthSupplierApply(birthPreparingFindMember, this, [
      entity,
      scope!.rows,
      scope!,
    ]) as OriginalNpcSourceMember | null
    // Source/lineage providers may reach actual registration methods. They
    // cannot leave a preparing role behind after applying or abandoning it.
    birthSupplierApply(birthPreparingCheckScope, this, [scope!])
    assertManagerNativeRegistrationEntity(
      this.options.manager as Manager,
      registration,
      registry!,
      entity as unknown as Entity,
    )
    check()
    if (!member) return null
    const source = readOriginalNpcCopyGraphConstructionSource(member.graph),
      documents = readOriginalNpcCopyGraphConstructionDocuments(member.graph)
    let document: (typeof documents)[number] | undefined, row: typeof source.npc | undefined
    for (let index = 0; index < documents.length; index++)
      if (documents[index]!.entity === (entity as unknown)) document = documents[index]
    if (
      !document ||
      document.sourceId !== member.sourceId ||
      (document.sourceSlot === null) !== (member.role === 'npc')
    )
      fail('preparing construction omitted its actual entity document')
    if (document.sourceSlot === null) row = source.npc
    else
      for (let index = 0; index < source.children.length; index++)
        if (source.children[index]!.sourceId === document.sourceId) row = source.children[index]
    if (!row || row.sourceId !== document.sourceId) fail('preparing construction omitted its exact source member')
    const quantity = member.role === 'item' ? (row.raw.Ammo as { quantity?: unknown } | undefined)?.quantity : undefined
    return birthSupplierFreeze({
      sourceId: row.sourceId,
      sourceSha256: row.sourceSha256,
      sourceRaw: row.raw,
      constructionMap: document.constructionMap,
      constructionRaw: document.constructionRaw,
      active: member.active,
      phase: 'preparing' as const,
      ...(typeof quantity === 'number' ? { constructionQuantity: quantity } : {}),
      ...(member.role === 'npc'
        ? { constructionCaches: readOriginalNpcCopyGraphConstruction(member.graph).caches }
        : {}),
    })
  }
  static readGeneratedConstruction(
    input: GeneratedOwnershipGroup,
    ownership: InventoryOwnership,
  ): AuthorityNpcGeneratedConstructionReading | null {
    const proof =
      input && typeof input === 'object'
        ? (birthSupplierApply(birthSupplierWeakGet, generatedConstructionInputs, [input]) as
            | GeneratedConstructionInputProof
            | undefined)
        : undefined
    if (!proof) return null
    const owner = birthSupplierApply(birthSupplierDeref, proof.owner, []) as AuthorityNpcBirths | undefined
    if (!owner) fail('generated construction owner expired')
    return owner.#readGeneratedConstruction(input, ownership, proof)
  }
  #readGeneratedConstruction(
    input: GeneratedOwnershipGroup,
    ownership: InventoryOwnership,
    proof: GeneratedConstructionInputProof,
  ): AuthorityNpcGeneratedConstructionReading {
    const scope = proof.scope,
      registry = scope.registry,
      manager = this.options.manager as Manager
    const check = () => {
      if (
        this.closed ||
        !this.pending ||
        ownership !== this.options.ownership ||
        this.pendingSourceScope !== scope ||
        scope.state !== 'pending' ||
        scope.universe !== null ||
        !registry ||
        scope.registry !== registry ||
        birthSupplierApply(birthSupplierWeakGet, this.#preparingCopyRegistrations, [scope]) !== proof.registration ||
        equipmentInputData(input, 'owner') !== proof.inputOwner ||
        equipmentInputData(input, 'items') !== proof.items ||
        equipmentInputData(input, 'review') !== proof.review ||
        equipmentInputData(input, 'active') !== proof.active
      )
        fail('generated construction input was superseded')
      const state = readManagerNativeRegistration(manager, proof.registration, registry)
      if (state.phase !== 'prepared' || state.completion !== 'open') fail('generated construction registration expired')
    }
    check()
    birthSupplierApply(birthPreparingCheckScope, this, [scope])
    const member = birthSupplierApply(birthPreparingFindMember, this, [
      proof.inputOwner,
      scope.rows,
      scope,
    ]) as OriginalNpcSourceMember | null
    if (!member || member.role !== 'npc' || member.graph !== proof.graph || member.active !== proof.active)
      fail('generated construction has another actual graph')
    const documents = readOriginalNpcCopyGraphConstructionDocuments(proof.graph),
      items = equipmentInputArray(proof.items)
    if (
      !items ||
      documents.length !== items.length + 1 ||
      documents[0]?.entity !== proof.inputOwner ||
      documents[0]?.sourceSlot !== null
    )
      fail('generated construction members changed')
    const children: AuthorityNpcGeneratedConstructionReading['children'][number][] = []
    assertManagerNativeRegistrationEntity(manager, proof.registration, registry!, proof.inputOwner as unknown as Entity)
    for (let slot = 0; slot < items.length; slot++) {
      const row = documents[slot + 1]!,
        entity = items[slot] as import('./AuthorityTypes').ItemEntity
      if (row.entity !== (entity as unknown) || row.sourceSlot === null)
        fail('generated construction child order changed')
      assertManagerNativeRegistrationEntity(manager, proof.registration, registry!, entity as unknown as Entity)
      birthSupplierDefine(children, slot, {
        __proto__: null,
        value: birthSupplierFreeze({
          entity,
          sourceId: row.sourceId,
          sourceSlot: row.sourceSlot,
          slot,
          constructionMap: row.constructionMap,
          constructionRaw: row.constructionRaw,
        }),
        enumerable: true,
      } as PropertyDescriptor)
    }
    birthSupplierApply(birthPreparingCheckScope, this, [scope])
    assertManagerNativeRegistrationEntity(manager, proof.registration, registry!, proof.inputOwner as unknown as Entity)
    for (let slot = 0; slot < items.length; slot++)
      assertManagerNativeRegistrationEntity(manager, proof.registration, registry!, items[slot] as unknown as Entity)
    check()
    return birthSupplierFreeze({
      owner: proof.inputOwner,
      ownerMap: documents[0]!.constructionMap,
      ownerRaw: documents[0]!.constructionRaw,
      children: birthSupplierFreeze(children),
    })
  }
  static readGeneratedAmmoPlacement(
    input: GeneratedOwnershipGroup,
    ownership: InventoryOwnership,
    generated: object,
    sectors: AuthoritySectorPlacement,
    entity: AuthorityEntity,
  ): boolean {
    const proof =
      input && typeof input === 'object'
        ? (birthSupplierApply(birthSupplierWeakGet, generatedConstructionInputs, [input]) as
            | GeneratedConstructionInputProof
            | undefined)
        : undefined
    if (!proof?.placement?.omitted.has(entity)) return false
    const owner = birthSupplierApply(birthSupplierDeref, proof.owner, []) as AuthorityNpcBirths | undefined
    if (!owner) fail('generated Ammo placement owner expired')
    return owner.#readGeneratedAmmoPlacement(input, ownership, generated, sectors, entity, proof)
  }
  #readGeneratedAmmoPlacement(
    input: GeneratedOwnershipGroup,
    ownership: InventoryOwnership,
    generated: object,
    sectors: AuthoritySectorPlacement,
    entity: AuthorityEntity,
    proof: GeneratedConstructionInputProof,
  ): boolean {
    const scope = proof.scope,
      registry = scope.registry,
      placement = proof.placement!,
      manager = this.options.manager as Manager
    const check = () => {
      if (
        this.closed ||
        !this.pending ||
        ownership !== this.options.ownership ||
        this.pendingSourceScope !== scope ||
        scope.state !== 'pending' ||
        !scope.universe ||
        scope.universe.generated !== generated ||
        !registry ||
        birthSupplierApply(birthSupplierWeakGet, this.#preparingCopyRegistrations, [scope]) !== proof.registration ||
        placement.sectors !== sectors ||
        !placement.omitted.has(entity) ||
        equipmentInputData(input, 'owner') !== proof.inputOwner ||
        equipmentInputData(input, 'items') !== proof.items ||
        equipmentInputData(input, 'review') !== proof.review ||
        equipmentInputData(input, 'active') !== proof.active ||
        scope.rows.get(proof.inputOwner.sourcePath)?.graph !== proof.graph ||
        scope.rows.get(proof.inputOwner.sourcePath)?.active !== proof.active ||
        entity.base.type !== 'Ammo' ||
        !proof.graph.children.includes(entity as unknown as Entity)
      )
        fail('generated Ammo placement handoff changed')
      const state = readManagerNativeRegistration(manager, proof.registration, registry)
      if (state.phase !== 'prepared' || state.completion !== 'open')
        fail('generated Ammo placement registration expired')
      assertManagerNativeRegistrationEntity(manager, proof.registration, registry, entity as unknown as Entity)
    }
    check()
    placement.review()
    check()
    return true
  }
  snapshot(): NpcBirthSnapshot {
    this.assertCurrent()
    return {
      version: 4,
      generator: this.generator.snapshot(),
      retained: [...this.retained.values()].map(row => ({
        birth: copy(row.birth),
        active: row.active,
        ai: row.ai?.snapshot() ?? null,
        construction: copy(row.construction),
      })),
    }
  }
  projection() {
    this.assertCurrent()
    return {
      version: 1 as const,
      templates: [{ sourceId: this.options.npc.sourcePath, templateHash: this.options.content.templateHash }],
      objects: [...this.retained.values()].map(({ graph, active }) => ({
        id: graph.npc.sourcePath,
        sourceId: this.options.npc.sourcePath,
        templateHash: this.options.content.templateHash,
        mapId: graph.npc.map.id!,
        location: position(graph.npc as unknown as AuthorityEntity),
        off: !active || (graph.npc.scriptOff ?? graph.npc.base.flags.has('Off')),
      })),
    }
  }
  /** Read-only lineage metadata, never an inventory or recipient permission.
   * Reviewers must query again during preflight; a retained result cannot
   * approve a disposed/reused pool allocation. Pending children are visible
   * before ownership captures identification. Recipient reviewers must also
   * require active ownership in their exact candidate universe. */
  sourceMember(
    entity: AuthorityEntity,
    candidateUniverse?: GoldOwnershipUniverse,
    review?: OriginalNpcCopySupplierReview,
  ): OriginalNpcSourceMember | null {
    if (review) return this.#sourceMemberWithSuppliers(entity, candidateUniverse, review)
    if (this.closed) return null
    let rows: ReadonlyMap<string, RetainedBirth>,
      scope: SourceMemberScope | null = null
    if (candidateUniverse !== undefined) {
      const token = candidateUniverse?.generated
      scope = token && typeof token === 'object' ? (this.sourceUniverses.get(token) ?? null) : null
      if (
        !scope ||
        scope.state === 'revoked' ||
        !scope.universe ||
        candidateUniverse.owners !== scope.universe.owners ||
        (scope.state === 'pending' && this.pendingSourceScope !== scope) ||
        (scope.state === 'published' && (this.publishedSourceScope !== scope || this.retained !== scope.rows))
      )
        fail('unreviewed or expired source member universe')
      this.checkSourceScope(scope)
      rows = scope.rows
    } else {
      // A prepared rewind must not change a live object's current admission.
      // Fresh unregistered objects fall through to this preparation's scope.
      const currentScope =
        this.publishedSourceScope?.rows === this.retained
          ? this.publishedSourceScope
          : this.pendingSourceScope?.rows === this.retained
            ? this.pendingSourceScope
            : null
      if (currentScope) this.checkSourceScope(currentScope)
      const live = this.findSourceMember(entity, this.retained, currentScope)
      if (live) return live
      scope = this.pendingSourceScope
      if (!scope || scope.state !== 'pending') return null
      this.checkSourceScope(scope)
      rows = scope.rows
    }
    return this.findSourceMember(entity, rows, scope)
  }
  /** Explicit defining-owner path. A custom DATA sourceMember retains its
   * original invocation; it cannot inherit graph DATA admission. */
  static readSourceMemberNative(
    owner: AuthorityNpcBirths,
    entity: AuthorityEntity,
    candidateUniverse: GoldOwnershipUniverse | undefined,
    review: OriginalNpcCopySupplierReview,
  ): OriginalNpcSourceMember | null {
    let current: object | null = owner,
      method: unknown
    for (let depth = 0; current && depth < 64; depth++) {
      if (birthSupplierProxy(current)) fail('native source member requires ordinary DATA')
      const descriptor = birthSupplierDescriptor(current, 'sourceMember')
      if (descriptor) {
        if (!birthSupplierHasOwn(descriptor, 'value') || typeof descriptor.value !== 'function')
          fail('native source member method DATA required')
        method = descriptor.value
        break
      }
      current = birthSupplierPrototype(current)
    }
    if (typeof method !== 'function') fail('native source member method is missing')
    return reviewOriginalNpcCopySupplier(review, () =>
      method === birthNativeDefaultSourceMember
        ? owner.#sourceMemberWithSuppliers(entity, candidateUniverse, review, true)
        : (birthSupplierApply(method as Function, owner, [
            entity,
            candidateUniverse,
            review,
          ]) as OriginalNpcSourceMember | null),
    )
  }
  /** The allocating Reference role supplies a fresh fence for this one read.
   * Graph callbacks receive it directly; no reviewer is saved in any member. */
  #sourceMemberWithSuppliers(
    entity: AuthorityEntity,
    candidateUniverse: GoldOwnershipUniverse | undefined,
    review: OriginalNpcCopySupplierReview,
    nativeGraph = false,
  ): OriginalNpcSourceMember | null {
    if (birthMetadata(this, 'closed')) return null
    const retained = birthMetadata(this, 'retained') as ReadonlyMap<string, RetainedBirth>,
      published = birthMetadata(this, 'publishedSourceScope') as SourceMemberScope | null,
      pending = birthMetadata(this, 'pendingSourceScope') as SourceMemberScope | null,
      universes = birthMetadata(this, 'sourceUniverses') as WeakMap<object, SourceMemberScope>
    let rows: ReadonlyMap<string, RetainedBirth>,
      scope: SourceMemberScope | null = null
    if (candidateUniverse !== undefined) {
      const token = readOriginalNpcCopyProperty(review, candidateUniverse, 'generated')
      scope =
        token && typeof token === 'object'
          ? ((birthSupplierApply(birthSupplierWeakGet, universes, [token]) as SourceMemberScope | undefined) ?? null)
          : null
      if (!scope) fail('unreviewed or expired source member universe')
      const state = birthMetadata(scope, 'state'),
        universe = birthMetadata(scope, 'universe') as GeneratedOwnershipUniverse | null,
        scopeRows = birthMetadata(scope, 'rows') as ReadonlyMap<string, RetainedBirth>
      if (
        state === 'revoked' ||
        !universe ||
        readOriginalNpcCopyProperty(review, candidateUniverse, 'owners') !== birthMetadata(universe, 'owners') ||
        (state === 'pending' && pending !== scope) ||
        (state === 'published' && (published !== scope || retained !== scopeRows))
      )
        fail('unreviewed or expired source member universe')
      this.#checkSourceScopeWithSuppliers(scope, review)
      rows = scopeRows
    } else {
      const currentScope =
        published && birthMetadata(published, 'rows') === retained
          ? published
          : pending && birthMetadata(pending, 'rows') === retained
            ? pending
            : null
      if (currentScope) this.#checkSourceScopeWithSuppliers(currentScope, review)
      const live = this.#findSourceMemberWithSuppliers(entity, retained, currentScope, review, nativeGraph)
      if (live) return live
      scope = pending
      if (!scope || birthMetadata(scope, 'state') !== 'pending') return null
      this.#checkSourceScopeWithSuppliers(scope, review)
      rows = birthMetadata(scope, 'rows') as ReadonlyMap<string, RetainedBirth>
    }
    return this.#findSourceMemberWithSuppliers(entity, rows, scope, review, nativeGraph)
  }
  #checkSourceScopeWithSuppliers(scope: SourceMemberScope, _review: OriginalNpcCopySupplierReview): void {
    const unchanged = <K, V>(map: ReadonlyMap<K, V>, expected: unknown) => {
        if (matchesImmutableSourceMembershipSnapshot(map, expected)) return true
        const actual = readOriginalNpcCopyMapRows(map),
          rows = birthMetadataArray(expected)
        if (actual.length !== rows.length) return false
        for (let i = 0; i < actual.length; i++) {
          const row = birthMetadataArray(rows[i])
          if (row.length !== 2 || actual[i]![0] !== row[0] || actual[i]![1] !== row[1]) return false
        }
        return true
      },
      state = birthMetadata(scope, 'state'),
      registry = birthMetadata(scope, 'registry') as ReadonlyMap<string, Entity> | null,
      universe = birthMetadata(scope, 'universe') as GeneratedOwnershipUniverse | null
    if (
      state === 'revoked' ||
      (registry && !unchanged(registry, birthMetadata(scope, 'registryRows'))) ||
      (universe &&
        !unchanged(
          birthMetadata(universe, 'owners') as ReadonlyMap<string, OwnerRecord>,
          birthMetadata(scope, 'ownerRows'),
        ))
    )
      fail('source member scope was superseded')
  }
  #findSourceMemberWithSuppliers(
    entity: AuthorityEntity,
    rows: ReadonlyMap<string, RetainedBirth>,
    scope: SourceMemberScope | null,
    review: OriginalNpcCopySupplierReview,
    nativeGraph = false,
  ): OriginalNpcSourceMember | null {
    const field = (value: unknown, key: PropertyKey) => readOriginalNpcCopyProperty(review, value, key),
      call = (value: object, key: PropertyKey, args: readonly unknown[]) => {
        const method = birthMetadata(value, key)
        if (typeof method !== 'function') fail('fenced source member method is missing')
        return reviewOriginalNpcCopySupplier(review, () => {
          if (
            nativeGraph &&
            isOriginalNpcCopyGraphNativeCurrent(value) &&
            (key === 'assertSource' || key === 'assertInitial' || key === 'assertLineage') &&
            birthMetadata(value, key) === method
          ) {
            reviewOriginalNpcCopyGraphNative(
              value,
              key === 'assertSource' ? 'source' : key === 'assertInitial' ? 'initial' : 'lineage',
              key === 'assertLineage' ? (args[0] as ReadonlyMap<string, Entity> | undefined) : undefined,
              review,
            )
            return
          }
          return birthSupplierApply(method, value, args)
        })
      },
      entries = readOriginalNpcCopyMapRows(rows),
      graphs = birthMetadata(this, 'sourceGraphs') as WeakMap<StagedOriginalNpcCopy, SourceGraphWitness>,
      ownerOptions = birthMetadata(this, 'options') as NpcBirthOptions
    for (let index = 0; index < entries.length; index++) {
      const row = entries[index]![1],
        graph = birthMetadata(row, 'graph') as StagedOriginalNpcCopy,
        proof = birthSupplierApply(birthSupplierWeakGet, graphs, [graph]) as SourceGraphWitness | undefined
      if (!proof) fail('source graph has no coordinator witness')
      const members = birthMetadataArray(birthMetadata(proof, 'members'))
      let member: unknown
      for (let i = 0; i < members.length; i++)
        if (birthMetadata(members[i], 'entity') === (entity as unknown)) member = members[i]
      if (!member) continue
      const copies = birthMetadata(graph, 'sourceCopies'),
        objects = birthMetadata(graph, 'objects'),
        children = birthMetadata(graph, 'children'),
        npc = birthMetadata(graph, 'npc'),
        mapping = readOriginalNpcCopyMapRows(copies as ReadonlyMap<string, string>),
        expectedMapping = birthMetadataArray(birthMetadata(proof, 'mapping')),
        objectRows = birthMetadataArray(objects),
        childRows = birthMetadataArray(children),
        ownerId = birthMetadata(proof, 'ownerId') as string
      if (
        copies !== birthMetadata(proof, 'copies') ||
        objects !== birthMetadata(proof, 'objects') ||
        children !== birthMetadata(proof, 'children') ||
        objectRows.length !== members.length ||
        childRows.length !== members.length - 1 ||
        mapping.length !== expectedMapping.length ||
        field(npc, 'sourcePath') !== ownerId ||
        npc !== birthMetadata(members[0], 'entity')
      )
        fail('source member mapping was superseded')
      for (let i = 0; i < mapping.length; i++) {
        const expected = birthMetadataArray(expectedMapping[i])
        if (expected.length !== 2 || mapping[i]![0] !== expected[0] || mapping[i]![1] !== expected[1])
          fail('source member mapping was superseded')
      }
      for (let i = 0; i < objectRows.length; i++)
        if (objectRows[i] !== birthMetadata(members[i], 'entity')) fail('source member mapping was superseded')
      for (let i = 0; i < childRows.length; i++)
        if (childRows[i] !== birthMetadata(members[i + 1], 'entity')) fail('source member mapping was superseded')
      call(graph, 'assertSource', [review])
      const manager = birthMetadata(ownerOptions, 'manager'),
        liveRegistry = field(manager, 'entities') as ReadonlyMap<string, Entity>,
        state = scope ? birthMetadata(scope, 'state') : null,
        scopeRegistry = scope ? (birthMetadata(scope, 'registry') as ReadonlyMap<string, Entity> | null) : null
      if (state === 'pending') {
        if (scopeRegistry) call(graph, 'assertLineage', [scopeRegistry, review])
        else if (birthRegistryGet(liveRegistry, field(npc, 'id') as string) === npc)
          call(graph, 'assertLineage', [liveRegistry, review])
        else call(graph, 'assertInitial', [review])
      } else call(graph, 'assertLineage', [liveRegistry, review])
      const universe = scope ? (birthMetadata(scope, 'universe') as GeneratedOwnershipUniverse | null) : null,
        active = birthMetadata(row, 'active') as boolean
      if (
        state === 'published' ||
        (scope && birthMetadata(scope, 'rows') === birthMetadata(this, 'retained') && universe)
      ) {
        const owners = field(birthMetadata(ownerOptions, 'ownership'), 'owners') as ReadonlyMap<string, OwnerRecord>,
          expectedOwners = birthMetadata(universe!, 'owners') as ReadonlyMap<string, OwnerRecord>,
          owner = birthSupplierApply(birthSupplierMapGet, owners, [ownerId]) as OwnerRecord | undefined,
          expected = birthSupplierApply(birthSupplierMapGet, expectedOwners, [ownerId]) as OwnerRecord | undefined
        if (active ? !owner || owner !== expected || field(owner, 'entity') !== npc : owner !== undefined)
          fail('current source owner partition changed')
      }
      return birthSupplierFreeze({
        sourceId: birthMetadata(member, 'sourceId') as string,
        templateHash: field(birthMetadata(ownerOptions, 'content'), 'templateHash') as string,
        ownerId,
        graph,
        role: birthMetadata(member, 'role') as 'npc' | 'item',
        active,
      })
    }
    return null
  }
  private pinSourceGraph(graph: StagedOriginalNpcCopy): void {
    if (this.sourceGraphs.has(graph)) return
    const source = readOriginalNpcCopyGraphConstructionSource(graph),
      sources = [source.npc, ...source.children],
      objects = graph.objects,
      mapping = [...graph.sourceCopies]
    if (
      sources.length < 1 ||
      sources.length > 8 ||
      objects.length !== sources.length ||
      graph.children.length !== sources.length - 1 ||
      graph.npc !== objects[0] ||
      graph.children.some((child, index) => child !== objects[index + 1]) ||
      !(graph.sourceCopies instanceof Map) ||
      mapping.length !== sources.length ||
      mapping.some(
        ([sourceId, id], index) =>
          sourceId !== sources[index]!.sourceId || id !== objects[index]!.id || objects[index]!.sourcePath !== id,
      )
    )
      fail('source copy mapping differs from exact staged members')
    graph.assertInitial()
    this.sourceGraphs.set(graph, {
      graph,
      copies: graph.sourceCopies,
      objects,
      children: graph.children,
      mapping: Object.freeze(mapping.map(row => Object.freeze(row))),
      members: Object.freeze(
        objects.map((object, index) =>
          Object.freeze({
            entity: object,
            sourceId: sources[index]!.sourceId,
            role: index ? ('item' as const) : ('npc' as const),
            creationWading: object.base.flags.has('Wading'),
          }),
        ),
      ),
      ownerId: graph.npc.sourcePath,
    })
  }
  private checkSourceScope(scope: SourceMemberScope): void {
    const unchanged = <K, V>(map: ReadonlyMap<K, V>, expected: readonly (readonly [K, V])[]) => {
      if (matchesImmutableSourceMembershipSnapshot(map, expected)) return true
      const actual = [...map]
      return (
        actual.length === expected.length &&
        actual.every(([key, value], index) => key === expected[index]![0] && value === expected[index]![1])
      )
    }
    if (
      scope.state === 'revoked' ||
      (scope.registry && (!scope.registryRows || !unchanged(scope.registry, scope.registryRows))) ||
      (scope.universe && (!scope.ownerRows || !unchanged(scope.universe.owners, scope.ownerRows)))
    )
      fail('source member scope was superseded')
  }
  private findSourceMember(
    entity: AuthorityEntity,
    rows: ReadonlyMap<string, RetainedBirth>,
    scope: SourceMemberScope | null,
  ): OriginalNpcSourceMember | null {
    for (const row of rows.values()) {
      const proof = this.sourceGraphs.get(row.graph)
      if (!proof) fail('source graph has no coordinator witness')
      let member: (typeof proof.members)[number] | undefined
      for (let i = 0; i < proof.members.length; i++) {
        if (proof.members[i]!.entity === (entity as unknown)) {
          member = proof.members[i]!
          break
        }
      }
      if (!member) continue
      const copies = row.graph.sourceCopies
      if (
        copies !== proof.copies ||
        row.graph.objects !== proof.objects ||
        row.graph.children !== proof.children ||
        row.graph.objects.length !== proof.members.length ||
        row.graph.children.length !== proof.members.length - 1 ||
        copies.size !== proof.mapping.length ||
        row.graph.npc.sourcePath !== proof.ownerId ||
        row.graph.npc !== proof.members[0]!.entity
      ) {
        fail('source member mapping was superseded')
      }
      let mapIndex = 0
      for (const [sourceId, id] of copies) {
        const expected = proof.mapping[mapIndex++]!
        if (sourceId !== expected[0] || id !== expected[1]) fail('source member mapping was superseded')
      }
      if (mapIndex !== proof.mapping.length) fail('source member mapping was superseded')
      for (let i = 0; i < row.graph.objects.length; i++) {
        if (row.graph.objects[i] !== proof.members[i]!.entity) fail('source member mapping was superseded')
      }
      for (let i = 0; i < row.graph.children.length; i++) {
        if (row.graph.children[i] !== proof.members[i + 1]!.entity) fail('source member mapping was superseded')
      }
      row.graph.assertSource()
      const liveRegistry = this.options.manager.entities
      if (scope?.state === 'pending') {
        if (scope.registry) row.graph.assertLineage(scope.registry)
        else if (liveRegistry.get(row.graph.npc.id) === row.graph.npc) row.graph.assertLineage(liveRegistry)
        else row.graph.assertInitial()
      } else row.graph.assertLineage(liveRegistry)
      if (scope?.state === 'published' || (scope?.rows === this.retained && scope.universe)) {
        const owner = this.options.ownership.owners.get(proof.ownerId),
          expected = scope.universe!.owners.get(proof.ownerId)
        if (row.active ? owner !== expected || owner?.entity !== (row.graph.npc as unknown) : owner !== undefined)
          fail('current source owner partition changed')
      }
      return Object.freeze({
        sourceId: member.sourceId,
        templateHash: this.options.content.templateHash,
        ownerId: proof.ownerId,
        graph: row.graph,
        role: member.role,
        active: row.active,
      })
    }
    return null
  }
  /** Explicit modern fixed-roster host policy. Existing retained native AI
   * keeps its genuine clock/callbacks; no generator preparation, RNG/retry
   * bookkeeping, object allocation or registration is attempted. This does not
   * claim native generator chronology and never changes native disabled flags. */
  tickRetainedOnly(context: OriginalGeneratorContext): boolean {
    if (this.worldFault !== null) throw this.worldFault
    if (this.closed || this.pending) fail('closed or pending world')
    this.assertCurrent()
    return this.tickRetainedAi(context)
  }
  private tickRetainedAi(context: OriginalGeneratorContext): boolean {
    let changed = false
    for (const row of this.retained.values())
      if (row.active && context.clockGameMs >= (row.ai?.snapshot().nextDueGameMs ?? row.birth.initialAiDueGameMs)) {
        if (!row.ai || !this.options.originalAi)
          throw Object.assign(
            new Error(`Original NPC ${row.birth.id}: unsupported native first-AI processor 004AD200`),
            { code: 'UNSUPPORTED_ORIGINAL_AI' },
          )
        const world = this.options.originalAi
        let schedulingOnly = false
        const transaction = this.options.scripts.engine.prepareDraft(
          draft => {
            const prepared = draft.guard(() =>
              row.ai!.prepare(world.context(row.graph, context.clockGameMs), world.host(row.graph, draft)),
            )
            if (!prepared) fail('due original AI callback was omitted')
            schedulingOnly = prepared.schedulingOnly
            draft.enlist(prepared)
          },
          { scriptId: `engine:original-ai:${row.birth.id}`, line: 0, operation: 'native-event10' },
        )
        transaction.commit()
        transaction.flushEffects()
        changed = !schedulingOnly || changed
      }
    return changed
  }
  /** No elapsed-time approximation: consume the saved script game clock.
   * Return observable changes, not private far-AI deadline/count bookkeeping.
   * A near callback may execute arbitrary reviewed hooks/host participants and
   * remains a mutation; births always publish their changed public roster. */
  tick(context: OriginalGeneratorContext): boolean {
    if (this.worldFault !== null) throw this.worldFault
    if (this.closed || this.pending) fail('closed or pending world')
    this.assertCurrent()
    let changed = this.tickRetainedAi(context)
    const prepared = this.generator.prepare(context, {
      prepareBirth: (birth, state) => {
        const rows: BirthStageRow[] = [...this.retained.values()].map(row => ({
          birth: row.birth,
          active: row.active,
          ai: row.ai?.snapshot() ?? null,
          construction: row.construction,
        }))
        const retained = rows.find(row => row.birth.id === birth.id)
        const initial = this.createAi(birth),
          ai = initial?.snapshot() ?? null
        initial?.dispose()
        if (retained) {
          if (!sameBirthIdentity(retained.birth, birth)) fail('retained birth declaration changed')
          retained.birth = birth
          retained.active = true
          retained.ai = ai
        } else rows.push({ birth, active: true, ai })
        const resources = this.stage(state, rows, context.clockGameMs, 'birth')
        const sectors = new AuthoritySectorPlacement()
        let world: PreparedNpcBirthWorld | undefined
        let scripts: ReturnType<AuthorityScripts['prepareGeneratedRegistration']> | undefined
        let social: ReturnType<OriginalConversationState['prepareGeneratedRegistration']> | undefined
        let conversations: PreparedScriptParticipant | undefined
        let finalizedWorld: PreparedScriptParticipant | undefined
        try {
          const registration = this.options.manager.prepareStagedEntities(resources.allocations)
          world = resources.prepare(registration, sectors)
          const ownership = this.options.ownership.validateCheckpoint(
            world.universe.initialSnapshot,
            sectors,
            world.universe,
          )
          scripts = this.options.scripts.prepareGeneratedRegistration(world.scripts)
          social = this.options.social?.prepareGeneratedRegistration(world.socialUniverse)
          conversations = this.options.prepareConversations?.(world)
          finalizedWorld = this.options.prepareFinalizedWorld?.(world, registration, ownership.terrainFlags)
          const placement = sectors.prepare()
          let applied = 0,
            published = false,
            applicationFailure: unknown,
            hadApplicationFailure = false
          const steps = [
            registration,
            ownership,
            placement,
            world,
            scripts,
            ...(social ? [social] : []),
            ...(conversations ? [conversations] : []),
            ...(finalizedWorld ? [finalizedWorld] : []),
          ]
          const guard = () => {
            if (this.worldFault !== null) throw this.worldFault
          }
          const barrier = (error: unknown): never => {
            const failure = new AggregateError(
              hadApplicationFailure ? [applicationFailure, error] : [error],
              'NPC birth rollback failed; installed world is retained',
              { cause: hadApplicationFailure ? applicationFailure : error },
            )
            this.worldFault = failure
            throw failure
          }
          const preflight = () => {
            guard()
            try {
              finalizedWorld?.preflightRollback?.()
              registration.preflight()
              ownership.preflight(true)
              placement.preflight(true)
              world!.preflightRollback?.()
              scripts!.preflightRollback()
              social?.preflightRollback?.()
              conversations?.preflightRollback?.()
            } catch (error) {
              if (applied) barrier(error)
              throw error
            }
          }
          const rollback = (checkComplete = true) => {
            guard()
            if (published) fail('published birth cannot roll back')
            if (checkComplete && applied === steps.length) preflight()
            while (applied) {
              try {
                steps[applied - 1]!.rollback()
              } catch (error) {
                barrier(error)
              }
              applied--
            }
          }
          return {
            apply: () => {
              guard()
              try {
                finalizedWorld?.preflightApply?.()
                while (applied < steps.length) steps[applied++]!.apply()
                world!.assertApplied()
              } catch (error) {
                applicationFailure = error
                hadApplicationFailure = true
                rollback(false)
                throw error
              }
            },
            assertApplied: () => {
              if (applied !== steps.length) fail('incomplete birth')
              world!.assertApplied()
              this.options.ownership.validateCurrent()
            },
            preflightRollback: preflight,
            rollback,
            publish: () => {
              preflight()
              published = true
              try {
                world!.publish?.()
                scripts!.publish()
                social?.publish?.()
                conversations?.publish?.()
                registration.publish()
              } finally {
                try {
                  finalizedWorld?.publish?.()
                } finally {
                  finalizedWorld?.discard?.()
                }
              }
            },
            discard: () => {
              guard()
              if (applied && !published) fail('unreverted birth')
              if (!published) {
                finalizedWorld?.discard?.()
                conversations?.discard?.()
                social?.discard?.()
                scripts!.discard()
                resources.discard()
              }
            },
          }
        } catch (error) {
          finalizedWorld?.discard?.()
          conversations?.discard?.()
          social?.discard?.()
          scripts?.discard()
          resources.discard()
          throw error
        }
      },
    })
    if (!prepared) return changed
    try {
      prepared.apply()
    } catch (error) {
      if (this.worldFault !== null) throw this.worldFault
      try {
        prepared.discard()
      } catch (cleanup) {
        throw new AggregateError([error, cleanup], 'NPC birth application and resource cleanup failed', {
          cause: error,
        })
      }
      throw error
    }
    // Publication is irreversible; observer exceptions cannot replay a birth.
    prepared.publish()
    return changed || prepared.birth !== null
  }
  stageRestore(value: unknown, clockGameMs: number): PreparedNpcBirthResources {
    if (
      !exactKeys(value, ['version', 'generator', 'retained']) ||
      value.version !== 4 ||
      !Array.isArray(value.retained)
    )
      fail('checkpoint envelope')
    const generator = this.generator.validateCheckpoint(value.generator, clockGameMs)
    const rows: NpcBirthSnapshot['retained'][number][] = []
    for (const row of value.retained) {
      if (!exactKeys(row, ['birth', 'active', 'ai', 'construction']) || typeof row.active !== 'boolean')
        fail('checkpoint retained row')
      rows.push({
        birth: row.birth as OriginalGeneratorBirth,
        active: row.active,
        ai: row.ai as OriginalNpcAiSnapshot | null,
        construction: validateOriginalNpcCopyConstruction(row.construction, this.options.content.copySource),
      })
    }
    const resources = this.stage(generator, rows, clockGameMs)
    let kernel: ReturnType<OriginalGenerator['prepareRestore']>
    try {
      kernel = this.generator.prepareRestore(generator, clockGameMs)
    } catch (error) {
      resources.discard()
      throw error
    }
    return {
      allocations: resources.allocations,
      prepare: (registration, sectors) => {
        const world = resources.prepare(registration, sectors)
        let applied = false
        return {
          ...world,
          apply: () => {
            world.apply()
            try {
              kernel.apply()
              applied = true
            } catch (error) {
              world.rollback()
              throw error
            }
          },
          preflightRollback: () => {
            world.preflightRollback?.()
            kernel.preflightRollback?.()
          },
          rollback: () => {
            if (applied) {
              world.preflightRollback?.()
              kernel.preflightRollback?.()
              kernel.rollback()
              world.rollback()
              applied = false
            }
          },
          publish: () => {
            world.publish?.()
            kernel.publish()
          },
          discard: () => {
            if (applied) fail('unreverted restore')
            kernel.discard()
            resources.discard()
          },
        }
      },
      discard: () => {
        kernel.discard()
        resources.discard()
      },
    }
  }
  dispose(): void {
    if (this.closed) return
    // Expire bindings before cleanup can throw. A caller retaining a scalar
    // token must not retain the proof's Manager, registry or review closure.
    for (const token of this.terrainProofScopes.keys()) this.revokeTerrainProof(token)
    this.revokeSpatialPlans()
    // An undo barrier retains the installed graph until ordinary world/Manager
    // teardown. Its pending resource discard must not release live objects.
    if (this.worldFault === null) this.cancelPending?.()
    this.cancelPending = null
    try {
      this.generator.dispose()
    } catch (error) {
      if (error !== this.worldFault) throw error
    }
    for (const row of this.retained.values()) row.ai?.dispose()
    this.closed = true
    if (this.pendingSourceScope) this.pendingSourceScope.state = 'revoked'
    this.pendingSourceScope = null
    if (this.publishedSourceScope) this.publishedSourceScope.state = 'revoked'
    this.publishedSourceScope = null
  }
  private createAi(birth: OriginalGeneratorBirth): OriginalNpcAi | null {
    return this.options.originalAi
      ? new OriginalNpcAi(
          {
            contentIdentity: this.options.content.definition.contentIdentity,
            objectId: birth.id,
            sourceId: birth.sourceId,
            profile: 'source-gaylin79-330-66',
          },
          {
            clockGameMs: birth.createdAtGameMs,
            nextDueGameMs: birth.initialAiDueGameMs,
          },
        )
      : null
  }
  private assertCurrent(): void {
    if (this.worldFault !== null) throw this.worldFault
    if (this.closed) fail('closed world')
    const active = new Set(this.generator.snapshot().births.map(row => row.id))
    if (active.size > 1) fail('kill-counter integration is unavailable')
    for (const [id, row] of this.retained) {
      row.graph.assertLineage()
      if (!equal(row.construction, readOriginalNpcCopyGraphConstruction(row.graph)))
        fail('retained construction metadata changed')
      if (row.active !== active.has(id) || (!row.active && row.graph.npc.scriptOff !== true))
        fail('retained activation partition changed')
      if (!!row.ai !== !!this.options.originalAi) fail('retained original AI service changed')
      this.options.social?.readFlags(id)
    }
    if ([...active].some(id => !this.retained.has(id))) fail('active birth was omitted')
  }
  private stage(
    generator: OriginalGeneratorSnapshot,
    saved: readonly BirthStageRow[],
    clockGameMs: number,
    spatialMode: 'birth' | 'restore' = 'restore',
  ): PreparedNpcBirthResources {
    if (
      this.closed ||
      this.pending ||
      generator.births.length > 1 ||
      generator.concurrent !== generator.births.length ||
      saved.length > 1
    )
      fail('unsupported retained/count partition')
    this.assertCurrent()
    const previous = this.retained,
      next = new Map<string, RetainedBirth>(),
      allocations: StagedOriginalNpcCopy['allocations'][number][] = [],
      staged: StagedOriginalNpcCopy[] = [],
      stagedAi: OriginalNpcAi[] = []
    const active = new Set(generator.births.map(row => row.id)),
      omittedFuture: RetainedBirth[] = []
    this.pending = true
    let consumed = false,
      discarded = false,
      worldApplied = false
    const sourceScope: SourceMemberScope = {
      rows: next,
      registry: null,
      registryRows: null,
      universe: null,
      ownerRows: null,
      state: 'pending',
    }
    this.pendingSourceScope = sourceScope
    const discard = () => {
      if (discarded) return
      if (worldApplied) fail('roll back an applied world before disposing its resources')
      // Pre-record Ammo enrollment owns strong registration/pooled-entity
      // bindings. Revoke it before its defining Source scope or allocation can
      // be released, including a failure before the final world was prepared.
      if (this.ammunition) {
        const registration = birthSupplierApply(birthSupplierWeakGet, this.#preparingCopyRegistrations, [
          sourceScope,
        ]) as ReturnType<Manager['prepareStagedEntities']> | undefined
        if (registration) {
          const phase = readManagerNativeRegistration(
              this.options.manager as Manager,
              registration,
              registration.entityRegistry,
            ),
            cleanup = this.#discardCopiedAmmoWorld
          if (phase.phase !== 'prepared' && !(phase.phase === 'finished' && phase.completion === 'rolled-back'))
            fail('copied Ammo cleanup requires actual prepared or rolled-back registration')
          if (!cleanup) fail('actual copied Ammo preparation cleanup expired')
          birthSupplierApply(cleanup, this.ammunition, [registration])
        }
      }
      // Revoke lookup approval before releasing any object to Manager pools,
      // including when a later disposal itself reports an error.
      sourceScope.state = 'revoked'
      this.revokeSpatialPlans(sourceScope)
      for (const [token, scope] of this.terrainProofScopes) if (scope === sourceScope) this.revokeTerrainProof(token)
      if (this.pendingSourceScope === sourceScope) this.pendingSourceScope = null
      for (const ai of stagedAi) ai.dispose()
      for (const graph of [...staged].reverse()) graph.discard()
      discarded = true
      this.pending = false
      this.cancelPending = null
    }
    this.cancelPending = discard
    try {
      for (const row of saved) {
        const birth = row.birth
        if (!birth || !integer(birth.createdAtGameMs) || !integer(birth.initialAiDueGameMs))
          fail('invalid retained birth')
        // Review a retained future allocation against its own birth clock. It
        // may legitimately survive rewinding the world's current game clock.
        this.generator.validateCheckpoint(
          {
            ...generator,
            concurrent: 1,
            nextBirthSequence: 2,
            births: [birth],
            nextCheckGameMs: birth.createdAtGameMs,
          },
          birth.createdAtGameMs,
        )
        if (
          next.has(birth.id) ||
          row.active !== active.has(birth.id) ||
          (active.has(birth.id) && !equal(generator.births[0], birth))
        )
          fail('retained activation/birth identity')
        let graph = previous.get(birth.id)?.graph
        if (graph && !sameBirthIdentity(previous.get(birth.id)!.birth, birth)) fail('retained declaration changed')
        if (!graph) {
          graph = stageOriginalNpcCopyEcs({
            ...this.options,
            source: this.options.content.copySource,
            id: birth.id,
            ammunition: this.ammunition ?? undefined,
            construction: row.construction,
            restoringConstruction: spatialMode === 'restore',
            birthTileWading: this.options.content.birthTileWading,
          })
          staged.push(graph)
          allocations.push(...graph.allocations)
          this.pinSourceGraph(graph)
        }
        const construction = readOriginalNpcCopyGraphConstruction(graph)
        if (row.construction && !equal(row.construction, construction)) fail('retained historical construction changed')
        const ai = this.createAi(birth)
        if (ai) {
          stagedAi.push(ai)
          const initial = ai.snapshot(),
            state = ai.validateCheckpoint(
              row.ai,
              row.active ? clockGameMs : Math.max(clockGameMs, birth.createdAtGameMs),
            )
          if (state.callbacks === 0 ? !equal(state, initial) : state.clockGameMs < birth.initialAiDueGameMs)
            fail('saved AI state predates its native birth callback')
          if (!row.active && !equal(state, initial)) fail('inactive AI must retain its birth baseline')
          const restore = ai.prepareRestore(
            state,
            row.active ? clockGameMs : Math.max(clockGameMs, birth.createdAtGameMs),
          )
          restore.apply()
          restore.publish()
        } else if (row.ai !== null) fail('unexpected original AI checkpoint')
        next.set(birth.id, { birth: copy(birth), graph, active: row.active, ai, construction })
      }
      if ([...active].some(id => !next.has(id))) fail('active retained declaration omitted')
      for (const [id, row] of previous)
        if (!next.has(id)) {
          const ai = this.createAi(row.birth)
          if (ai) stagedAi.push(ai)
          next.set(id, { ...row, active: false, ai })
          omittedFuture.push(row)
        }
      if (next.size > 1) fail('retained birth limit')
      return {
        allocations: Object.freeze(allocations),
        discard,
        prepare: (registration, sectors) => {
          if (consumed || discarded) fail('resources already consumed')
          consumed = true
          const registry = registration.entityRegistry
          sourceScope.registry = registry
          sourceScope.registryRows = captureSourceMembershipSnapshot(registry)
          birthSupplierApply(equipmentGeneratedSet, this.#preparingCopyRegistrations, [sourceScope, registration])
          const check = () => {
            if (discarded) fail('disposed resources')
            this.checkSourceScope(sourceScope)
            for (const row of next.values()) row.graph.assertLineage(registry)
            for (const graph of staged) graph.assertSource()
          }
          check()
          if (this.ammunition) {
            const prepare = this.#prepareCopiedAmmoRecord
            if (!prepare) fail('actual copied Ammo record preparer expired')
            for (const row of next.values())
              for (const child of row.graph.children)
                if (child.ammo) birthSupplierApply(prepare, this.ammunition, [this, child, registration])
          }
          const placementInputs = new Map<StagedOriginalNpcCopy, GeneratedOwnershipGroup>()
          const universe = this.options.ownership.prepareGeneratedUniverse(
            [...next.values()].map(row => {
              const input: GeneratedOwnershipGroup = {
                  owner: row.graph.npc as unknown as AuthorityEntity,
                  items: row.graph.children as unknown as import('./AuthorityTypes').ItemEntity[],
                  active: row.active,
                  review: () => {
                    row.graph.assertLineage(
                      this.options.manager.entities.has(row.graph.npc.id)
                        ? (this.options.manager.entities as ReadonlyMap<string, Entity>)
                        : registry,
                    )
                    return true
                  },
                },
                expectedChildren = equipmentInputArray(input.items)
              birthSupplierApply(equipmentGeneratedSet, generatedConstructionInputs, [
                input,
                {
                  owner: new WeakRef(this),
                  graph: row.graph,
                  scope: sourceScope,
                  registration,
                  inputOwner: input.owner,
                  items: input.items,
                  review: input.review,
                  active: input.active,
                },
              ])
              // Keep the original mutable input and original children identity.
              // Only private metadata gets an immutable snapshot; unknown DATA
              // shape merely omits optimization admission for the old callee.
              if (expectedChildren && expectedChildren.length === 7 && isOriginalNpcCopyGraphNativeCurrent(row.graph))
                birthSupplierApply(equipmentGeneratedSet, equipmentGeneratedInputs, [
                  input,
                  {
                    owner: this,
                    options: this.options,
                    ownership: this.options.ownership,
                    manager: this.options.manager,
                    graph: row.graph,
                    input,
                    review: input.review,
                    children: input.items,
                    expectedChildren: birthSupplierFreeze(expectedChildren),
                  },
                ])
              placementInputs.set(row.graph, input)
              return input
            }),
            registry as unknown as ReadonlyMap<string, AuthorityEntity>,
          )
          sourceScope.universe = universe
          sourceScope.ownerRows = captureSourceMembershipSnapshot(universe.owners)
          this.sourceUniverses.set(universe.generated, sourceScope)
          const spatialPlan: AuthorityNpcSpatialPlan = Object.freeze({
              profile: 'authority-npc-spatial-plan-v1',
              version: 1,
            }),
            spatialGraphs = [...next.values()].map(row => row.graph),
            birthRows = [...next.values()].filter(row => row.active)
          if (spatialMode === 'birth' && (birthRows.length !== 1 || previous.get(birthRows[0]!.birth.id)?.active))
            fail('NPC spatial birth requires one new activation')
          const operations =
            spatialMode === 'restore'
              ? Object.freeze([])
              : buildAuthorityNpcSpatialOperations({
                  source: readOriginalNpcCopyGraphConstructionSource(birthRows[0]!.graph),
                  graph: birthRows[0]!.graph,
                  map: this.options.map,
                  destination: birthRows[0]!.birth.location,
                  birthTileWading: this.options.content.birthTileWading,
                })
          this.spatialPlanScopes.set(spatialPlan, {
            source: sourceScope,
            registration,
            mode: spatialMode,
            graphs: spatialGraphs,
            operations,
            allocations: null,
          })
          npcSpatialPlans.set(spatialPlan, new WeakRef(this))
          const writes: OwnWrite[] = [[this, 'retained', next]]
          const buckets = new Map<object, Map<string, Record<string, AuthorityEntity>>>(),
            omittedAmmo = new Map<StagedOriginalNpcCopy, Set<AuthorityEntity>>()
          for (const graph of staged)
            for (const entity of graph.objects) {
              // Only the defining Ownership role can move a new managed Ammo
              // child into the exact final saved pose. All other graph objects
              // keep this producer's existing tile/sector staging.
              if (
                this.ammunition &&
                entity.base.type === 'Ammo' &&
                readInventoryGeneratedAmmoPlacement(
                  this.options.ownership,
                  universe,
                  entity as unknown as AuthorityEntity,
                )
              ) {
                let omitted = omittedAmmo.get(graph)
                if (!omitted) {
                  omitted = new Set()
                  omittedAmmo.set(graph, omitted)
                }
                omitted.add(entity as unknown as AuthorityEntity)
                continue
              }
              const map = this.options.map,
                point = position(entity as unknown as AuthorityEntity),
                lookup = map.getTile,
                tile = lookup.call(map, ...point)
              if (!tile) fail('birth tile is unavailable')
              const sector = sectors.at(map, point)
              if (sector.next.has(entity.id)) fail('sector birth collision')
              sector.next.set(entity.id, entity as unknown as AuthorityEntity)
              let types = buckets.get(tile)
              if (!types) {
                types = new Map()
                buckets.set(tile, types)
              }
              if (!types.has(entity.base.type))
                types.set(entity.base.type, {
                  ...(tile[entity.base.type] as Record<string, AuthorityEntity> | undefined),
                })
              const bucket = types.get(entity.base.type)!
              if (Object.hasOwn(bucket, entity.id)) fail('tile birth collision')
              bucket[entity.id] = entity as unknown as AuthorityEntity
            }
          for (const [tile, types] of buckets) for (const [type, bucket] of types) writes.push([tile, type, bucket])
          for (const row of next.values()) if (!row.active) writes.push([row.graph.npc, 'scriptOff', true])
          const metadata = prepareExactWrites(writes, check, check)
          for (const [graph, omitted] of omittedAmmo) {
            const input = placementInputs.get(graph)!,
              proof = birthSupplierApply(birthSupplierWeakGet, generatedConstructionInputs, [input]) as
                | GeneratedConstructionInputProof
                | undefined
            if (
              !proof ||
              proof.graph !== graph ||
              proof.scope !== sourceScope ||
              proof.registration !== registration ||
              proof.placement
            )
              fail('generated Ammo placement input changed')
            proof.placement = { sectors, omitted, review: () => metadata.preflight(false) }
          }
          const objects = [...next.values()].filter(row => row.active).flatMap(row => row.graph.objects),
            attachments = [...next.values()].filter(row => row.active).flatMap(row => row.graph.attachments)
          const scriptObjects: GeneratedScriptObjects = {
            objects: objects as unknown as AuthorityEntity[],
            attachments,
            entityRegistry: registry as unknown as ReadonlyMap<string, AuthorityEntity>,
          }
          const aiRegistry = reviewGeneratedAiRegistry(
            registry,
            [...next.values()].map(row => row.graph),
          )
          const off = Object.freeze(
            Object.fromEntries([...next.values()].filter(row => !row.active).map(row => [row.birth.id, true])),
          )
          const actors = Object.freeze(
            [...next.values()].map(row =>
              Object.freeze({ sourcePath: row.birth.sourceId, id: row.birth.id, active: row.active }),
            ),
          )
          const socialUniverse: OriginalSocialGeneratedUniverse = {
            actors,
            entityRegistry: registry as unknown as ReadonlyMap<string, AuthorityEntity>,
            assertLineage: (actor, entity) => {
              const row = next.get(actor.id)
              if (
                !row ||
                row.birth.sourceId !== actor.sourcePath ||
                row.active !== actor.active ||
                row.graph.npc !== (entity as unknown)
              )
                fail('generated social lineage changed')
              // During preparation new copies exist only in the candidate.
              // Later Gold allocations may replace the live registry; never
              // keep validating their child identities against an old Map.
              const live = this.options.manager.entities as ReadonlyMap<string, Entity>
              row.graph.assertLineage(live.get(row.graph.npc.id) === row.graph.npc ? live : registry)
            },
          }
          // Future copy graphs survive a rewind as disabled allocations, but
          // later terrain of the NPC or any child cannot leak into an earlier
          // checkpoint. Use the values captured at exact initial graph intake.
          const futureRows = Object.freeze(
            omittedFuture.flatMap(row => {
              const source = this.sourceGraphs.get(row.graph)
              if (!source) fail('omitted future has no creation witness')
              return source.members.map(member => {
                const entity = member.entity,
                  lease = this.options.manager.captureEntityAllocation(entity)
                return { row, source, member, entity, lease, id: entity.sourcePath, runtimeId: entity.id }
              })
            }),
          )
          const omittedFutureTerrain: OmittedFutureNpcTerrain = Object.freeze({
            profile: 'omitted-future-npc-terrain-v1',
            version: 1,
          })
          omittedFutureTerrainProofs.set(omittedFutureTerrain, {
            manager: this.options.manager,
            registry,
            rows: Object.freeze(
              futureRows.map(row =>
                Object.freeze({ id: row.id, entity: row.entity, wading: row.member.creationWading }),
              ),
            ),
            review: () => {
              if (
                this.closed ||
                discarded ||
                sourceScope.state === 'revoked' ||
                (sourceScope.state === 'pending' && this.pendingSourceScope !== sourceScope) ||
                (sourceScope.state === 'published' &&
                  (this.publishedSourceScope !== sourceScope || this.retained !== next))
              )
                fail('expired omitted future terrain proof')
              check()
              for (const future of futureRows) {
                if (
                  !future.lease.isCurrent() ||
                  future.entity.id !== future.runtimeId ||
                  future.entity.sourcePath !== future.id ||
                  registry.get(future.runtimeId) !== future.entity ||
                  next.get(future.row.birth.id)?.graph !== future.row.graph ||
                  next.get(future.row.birth.id)?.active !== false ||
                  this.sourceGraphs.get(future.row.graph) !== future.source ||
                  !future.source.members.includes(future.member)
                )
                  fail('omitted future terrain allocation was superseded')
                future.row.graph.assertSource()
                future.row.graph.assertLineage(registry)
              }
            },
          })
          this.terrainProofScopes.set(omittedFutureTerrain, sourceScope)
          let applied = false,
            published = false
          const preflight = () => {
            metadata.preflight(true)
          }
          return {
            universe,
            scripts: scriptObjects,
            aiRegistry,
            entities: registry,
            off,
            socialUniverse,
            omittedFutureTerrain,
            spatialPlan,
            apply: () => {
              if (this.options.manager.entities !== registry) fail('common registry is not committed')
              metadata.apply()
              applied = true
              worldApplied = true
            },
            preflightRollback: () => {
              if (!applied || published) fail('world is not reversible')
              preflight()
            },
            rollback: () => {
              if (published) fail('published world cannot roll back')
              if (applied) {
                preflight()
                metadata.rollback()
                applied = false
                worldApplied = false
              }
            },
            publish: () => {
              if (!applied || published) fail('world is not committed')
              preflight()
              published = true
              this.pending = false
              this.cancelPending = null
              sourceScope.state = 'published'
              this.publishedSourceScope = sourceScope
              this.revokeSpatialPlans(sourceScope)
              if (this.pendingSourceScope === sourceScope) this.pendingSourceScope = null
              // Until publication the earlier binding may be restored by
              // rollback. Once this scope publishes, only its proof remains.
              for (const [token, scope] of this.terrainProofScopes)
                if (scope !== sourceScope) this.revokeTerrainProof(token)
              for (const row of previous.values()) row.ai?.dispose()
            },
            assertApplied: () => {
              if (!applied || this.retained !== next || this.options.manager.entities !== registry)
                fail('incomplete world birth')
              preflight()
              check()
            },
            discard: () => {
              if (applied) fail('unreverted world')
              discard()
            },
          }
        },
      }
    } catch (error) {
      try {
        discard()
      } catch (cleanup) {
        throw new AggregateError([error, cleanup], 'NPC birth preparation and independent cleanup failed', {
          cause: error,
        })
      }
      throw error
    }
  }
}

const birthSpatialPlanRead = AuthorityNpcBirths.readSpatialPlan

const birthNativeDefaultSourceMember = AuthorityNpcBirths.prototype.sourceMember,
  birthNativeSourceMember = AuthorityNpcBirths.readSourceMemberNative
export function readAuthorityNpcSourceMemberNative(
  owner: AuthorityNpcBirths,
  entity: AuthorityEntity,
  candidateUniverse: GoldOwnershipUniverse | undefined,
  review: OriginalNpcCopySupplierReview,
): OriginalNpcSourceMember | null {
  return birthSupplierApply(birthNativeSourceMember, AuthorityNpcBirths, [
    owner,
    entity,
    candidateUniverse,
    review,
  ]) as OriginalNpcSourceMember | null
}

const birthConstructionRead = AuthorityNpcBirths.readCopyConstruction,
  birthConstructionSourceMember = AuthorityNpcBirths.prototype.sourceMember

const birthPreparingConstructionRead = AuthorityNpcBirths.readPreparingCopyConstruction,
  birthGeneratedConstructionRead = AuthorityNpcBirths.readGeneratedConstruction,
  birthPreparingFindMember = AuthorityNpcBirths.prototype['findSourceMember'],
  birthPreparingCheckScope = AuthorityNpcBirths.prototype['checkSourceScope']
const birthGeneratedAmmoPlacementRead = AuthorityNpcBirths.readGeneratedAmmoPlacement
