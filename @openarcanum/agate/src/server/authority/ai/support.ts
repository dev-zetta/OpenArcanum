import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
} from '../../../shared/entity/OwnedRegistryGeneration'
import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  readAuthorityRawPlanningField as planningRawField,
  readAuthorityRawPlanningArray as planningRawArray,
  readAuthorityRawPlanningMap as planningRawMap,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  type AuthorityRawPlanningData as PlanningRaw,
} from '../AuthorityRawPlanningData'
import Location from '../../../shared/Location'
import { combatRetreatPosture } from '../../../shared/ai/CombatRetreat'
import type AuthorityOriginalFollowerAi from '../AuthorityOriginalFollowerAi'
import type { OriginalFollowerAiTimerImage } from '../AuthorityOriginalFollowerAi'
import type Entity from '../../../shared/entity/Entity'
import Manager from '../../../shared/entity/Manager'
import { types as activityTypes } from 'node:util'
import type { StagedOriginalNpcCopy } from '../OriginalNpcCopyEcs'
import { authorityEntities, sameAuthorityWorld } from '../AuthorityWorldScope'
import {
  compileBehaviorTree,
  createTreeMemory,
  tickBehaviorTree,
  abortBehaviorTree,
  validateTreeMemory,
  evaluateUtility,
  selectUtility,
  validateUtilitySelection,
  type BehaviorTreeMemory,
  type CompiledBehaviorTree,
  type UtilitySelection,
  type UtilityEvaluation,
  type BehaviorStatus,
} from '../../../shared/ai'
import {
  exactKeys,
  integer,
  validPosition,
  position,
  samePosition,
  type AuthorityMap,
  type AuthorityEntity,
  failure,
  type Outcome,
  type Position,
  type Transaction,
  type AuthorityTile,
  type AiDoorNavigation,
  type AiDoorTarget,
} from '../AuthorityTypes'
import { prepareOwnWrites, type GoldOwnershipUniverse } from '../InventoryOwnership'
import type InventoryOwnership from '../InventoryOwnership'
import AuthorityItemBirths, { type OriginalItemBirthSourceMember } from '../AuthorityItemBirths'
import AuthorityContainerBirths, {
  assertAuthorityContainerBirths,
  type OriginalContainerBirthSourceMember,
} from '../AuthorityContainerBirths'
import type AuthorityBloodBirths from '../AuthorityBloodBirths'
import {
  assertAuthorityBloodRestoreBindings,
  readAuthorityBloodReferenceMember,
  type AuthorityBloodBirthRestore,
} from '../AuthorityBloodBirths'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  assertAuthorityProjectileRestoreBindings,
  readAuthorityProjectileReferenceMember,
  type AuthorityProjectileBirthRestore,
} from '../AuthorityProjectileBirths'
import { findAiDoorPath } from '../AiDoorPath'
import { hasTileLineOfSight } from '../../../shared/ai/LineOfSight'
import type { PartySnapshot, PartyMemberState } from '../PartyMembership'
import {
  createOriginalFollowerState,
  createOriginalFollowerGoal,
  originalFollowerDistance,
  originalFollowerActivationRange,
  originalFollowerNearRange,
  originalFollowerSeparationTarget,
  originalFollowerDirection,
  originalFollowerMode,
  originalFollowerNear,
  originalFollowerReusesSpread,
  originalFollowerRotation,
  validateOriginalFollowerState,
  cancelOriginalFollowerState,
  ORIGINAL_FOLLOW_INITIAL_GAME_MS,
  ORIGINAL_FOLLOW_RETRY_GAME_MS,
  type OriginalFollowerState,
  type OriginalFollowerOrder,
  type OriginalNearTraversal,
} from '../OriginalFollowerPolicy'
export type { OriginalFollowerOrder } from '../OriginalFollowerPolicy'
import {
  createOriginalLocomotionState,
  validateOriginalLocomotionProfile,
  validateOriginalLocomotionState,
  startOriginalLocomotion,
  stopOriginalLocomotion,
  finishOriginalLocomotion,
  advanceOriginalLocomotionFrame,
  originalLocomotionPose,
  originalLocomotionFrameDurationMs,
  originalLocomotionCurrentAid,
  originalLocomotionFrameAid,
  ORIGINAL_ART_DIRECTIONS,
  type OriginalLocomotionProfile,
  type OriginalDirection,
} from '../../../shared/ai/OriginalLocomotion'
import {
  copyAuthoritySpatialMove,
  type AuthoritySpatialMove,
  type PrepareAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import type AuthorityAi from '../AuthorityAi'


export interface PerceptionProfile {
  targetIds: string[]
  range: number
  senseGameMs: number
  lastSeenGameMs: number
  investigateWaitGameMs: number
}
export interface Sighting {
  targetId: string
  position: Position
  seenAtMs: number
  expiresAtMs: number
  generation: number
}

declare const activityBrand: unique symbol
/** Read-only observation, not a native danger mode or permission to run a goal. */
export interface AuthorityAiActivity {
  readonly profile: 'authority-ai-activity-v1'
  readonly [activityBrand]: true
}
export interface AuthorityAiActivityReading {
  readonly managed: boolean
  readonly clockMs: number
  readonly location: Readonly<Position>
  readonly home: Readonly<Position> | null
  readonly leash: number | null
  readonly combatTargetId: string | null
  readonly movement: Readonly<{ from: Readonly<Position>; to: Readonly<Position>; startedAtMs: number }> | null
  readonly pendingDoor: boolean
  readonly selection: Readonly<{ intentId: string; targetKey: string; target: Readonly<Position> }> | null
  readonly order: CompanionOrderKind | null
  readonly visible: boolean
  readonly lastSeen: Readonly<{
    targetId: string
    position: Readonly<Position>
    seenAtMs: number
    expiresAtMs: number
  }> | null
  readonly fault: string | null
  readonly originalFollowActive: boolean
}
export const activityCapturers = new WeakMap<AuthorityAi, (actor: AuthorityEntity) => AuthorityAiActivity>()
export const activityReaders = new WeakMap<
  AuthorityAiActivity,
  {
    readonly owner: WeakRef<AuthorityAi>
    readonly read: () => AuthorityAiActivityReading
    readonly originalFollowMainGoal: boolean
  }
>()
export const activityAdmissions = new WeakMap<AuthorityAi, WeakMap<AuthorityEntity, () => void>>()
export const captureActivityAllocation = Manager.prototype.captureEntityAllocation
export const activityDocumentIdentity = Manager.prototype.sourceDocumentIdentity
export function activityAdmission(manager: Manager, actor: AuthorityEntity): () => void {
  const components = (entity: AuthorityEntity): readonly (object | undefined)[] => [
    entity.base,
    entity.npc,
    entity.critter,
    entity.visual,
    entity.spell,
    (entity as unknown as Entity).prototype,
    ...[entity.base, entity.npc, entity.critter, entity.visual, entity.spell].map(
      value => value && (Reflect.get(value, '_prototype') as object | undefined),
    ),
  ]
  const lease = captureActivityAllocation.call(manager, actor as unknown as Entity),
    owner = new WeakRef(manager),
    target = new WeakRef(actor),
    prototype = actor.base.prototype,
    canonical = manager.prototypes.get(String(prototype)),
    source = activityDocumentIdentity.call(manager, actor as unknown as Entity),
    refs = components(actor).map(value => value && new WeakRef(value)),
    canonicalRef = canonical && new WeakRef(canonical)
  return () => {
    const current = target.deref(),
      live = owner.deref()
    if (
      !live ||
      !current ||
      !lease.isCurrent() ||
      current.base.prototype !== prototype ||
      live.prototypes.get(String(prototype)) !== canonicalRef?.deref() ||
      components(current).some((value, index) => value !== refs[index]?.deref()) ||
      activityDocumentIdentity.call(live, current as unknown as Entity) !== source
    )
      invalid('AI activity admitted allocation/components changed')
  }
}
/** Profiles/brains are bounded plain saved data. Never let JSON silently turn
 * an injected Map/Set into {}, or invoke an accessor while fencing a receipt. */
export function activityFingerprint(input: unknown): string {
  let nodes = 0
  const visit = (value: unknown, depth: number): unknown => {
    if (++nodes > 65536 || depth > 32) invalid('activity state exceeds its data bound')
    if (value === undefined) return ['undefined']
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (!value || typeof value !== 'object' || activityTypes.isProxy(value))
      invalid('activity state is not plain saved data')
    const array = Array.isArray(value),
      proto = Object.getPrototypeOf(value)
    if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null)
      invalid('activity state contains non-plain storage')
    const descriptors = Object.getOwnPropertyDescriptors(value),
      keys = Reflect.ownKeys(descriptors)
    if (
      keys.some(key => typeof key !== 'string') ||
      keys.some(key => !Object.hasOwn(descriptors[key as string]!, 'value'))
    )
      invalid('activity state contains an accessor or symbol')
    if (array) {
      const length = descriptors.length!.value as number
      if (!Number.isSafeInteger(length) || length < 0 || length > 65536 || keys.length !== length + 1)
        invalid('activity state contains a sparse or oversized array')
      return [
        'array',
        Array.from({ length }, (_, index) => {
          const entry = descriptors[String(index)]
          if (!entry) invalid('activity state contains an array hole')
          return visit(entry.value, depth + 1)
        }),
      ]
    }
    return ['object', keys.map(key => [key, visit(descriptors[key as string]!.value, depth + 1)])]
  }
  return JSON.stringify(visit(input, 0))
}
export function captureAuthorityAiActivity(owner: AuthorityAi, actor: AuthorityEntity): AuthorityAiActivity {
  const capture = activityCapturers.get(owner)
  if (!capture) invalid('genuine AI activity owner required')
  return capture(actor)
}
/** Every read rechecks the original receipt; a copied DTO cannot grant facts. */
export function readAuthorityAiActivity(
  receipt: AuthorityAiActivity,
  expectedOwner?: AuthorityAi,
): AuthorityAiActivityReading {
  const row = activityReaders.get(receipt)
  if (!row || (expectedOwner !== undefined && row.owner.deref() !== expectedOwner))
    invalid('genuine same-owner AI activity receipt required')
  return row.read()
}
/** Pending Follow already owns a main request before its first due frame.
 * Keep this separate from the older active-only presentation observation. */
export function readAuthorityAiOriginalFollowMainGoal(
  receipt: AuthorityAiActivity,
  expectedOwner: AuthorityAi,
): boolean {
  const row = activityReaders.get(receipt)
  if (!row || row.owner.deref() !== expectedOwner) invalid('genuine same-owner AI activity receipt required')
  row.read()
  return row.originalFollowMainGoal
}

export interface Profile {
  id: string
  objectId: string
  home: Position
  waypoints: Position[]
  stepGameMs: number
  waypointWaitGameMs: number
  thinkGameMs: number
  leash: number
  switchMargin: number
  minCommitGameMs: number
  waypointArrivalRadius?: number
  initialWaypointIndex?: number
  companion?: { ownerId: string; label: string; followDistance: number; commandRange: number }
  perception?: PerceptionProfile
  combat?: { targetId: string; retreatAtHealthPercent?: number; retaliateForGameMs?: number }
}
export interface AiCombatActions {
  available(id: string): boolean
  busy(id: string): boolean
  strike(id: string, targetId: string): boolean
  healthPercent?(id: string): number | null
  lastHostileHitAtMs?(victimId: string, attackerId: string): number | null
}
export type CompanionOrderKind = 'patrol' | 'follow' | 'wait'
export type CompanionOrder = { kind: 'patrol' } | { kind: 'follow' | 'wait'; leaderId: string }
export interface CompanionCandidate {
  id: string
  label: string
  ownerId: string
  order: CompanionOrderKind
  location: Position
  commandRange: number
  available: boolean
  reason: string | null
}
export interface PendingDoor extends AiDoorTarget {
  intentId: string
  targetKey: string
}
export interface Segment {
  from: Position
  to: Position
  startedAtMs: number
}
export interface Brain {
  id: string
  location: Position
  waypointIndex: number
  selection: UtilitySelection | null
  memory: BehaviorTreeMemory
  movement: Segment | null
  pendingDoor: PendingDoor | null
  nextThinkMs: number
  blockedUntilMs: number
  fault: string | null
  order: CompanionOrder
  /** Continue a bounded failed spacing search instead of permanently starving later goals. */
  followSearchOffset: number
  lastSeen: Sighting | null
  visible: boolean
  nextSenseMs: number
  consumedGeneration: number
  sightingGeneration: number
  originalFollow?: OriginalFollowerState
}
/** Explicit engine policy, not a claim of original AI packet/nav timing parity. */
export interface DynamicFollowerCommon {
  readonly objectId: string
  readonly home: Position
  readonly label: string
  readonly commandRange: number
  readonly stepGameMs: number
  readonly thinkGameMs: number
  readonly switchMargin: number
  readonly minCommitGameMs: number
}
export type DynamicFollowerDefinition = DynamicFollowerCommon &
  (
    | { readonly policy: 'engine-hybrid-follow-v1'; readonly followDistance: number }
    | { readonly policy: 'original-follow-v1'; readonly locomotion: OriginalLocomotionProfile }
  )
export interface OriginalFollowerServices {
  /** Return the typed original single-edge probe; generic occupancy/LOS is
   * deliberately not silently substituted for the original Near predicate. */
  nearProbe(
    actor: AuthorityEntity,
    leader: AuthorityEntity,
    direction: Position,
    location?: Position,
  ): OriginalNearTraversal
}
export interface DynamicFollowerBinding {
  readonly objectId: string
  readonly leaderId: string | null
  readonly state: PartyMemberState
}
export interface PreparedOriginalFollowerAiRequest extends Transaction {
  readonly actor: AuthorityEntity
  readonly leader: AuthorityEntity
  readonly mainGoal: boolean
  readonly changed: boolean
  publish(): void
  discard(): void
}
export interface PreparedOriginalFollowerRotation extends Transaction {
  publish(): void
  discard(): void
}
declare const followerDialogueBrand: unique symbol
/** Genuine same-world Follow cleanup candidate, never a saved execution token. */
export interface OriginalFollowerDialogueInterruption {
  readonly [followerDialogueBrand]: true
}
export const followerDialogueInterruptions = new WeakMap<
  OriginalFollowerDialogueInterruption,
  Readonly<{
    service: AuthorityAi
    id: string
    before: Brain
    after: Brain
    word: number
    assertCurrent(): void
  }>
>()
export function readOriginalFollowerDialogueInterruption(
  receipt: OriginalFollowerDialogueInterruption,
  service: AuthorityAi,
  id: string,
) {
  const row = followerDialogueInterruptions.get(receipt)
  if (!row || row.service !== service || row.id !== id)
    invalid('genuine same-owner follower dialogue interruption required')
  row.assertCurrent()
  return Object.freeze({
    word: row.word,
    mainGoal: false,
    offset: Object.freeze([...row.after.originalFollow!.locomotion!.screenOffset]) as readonly [number, number],
  })
}
// Only the native tape's synchronous Runtime claim can create one of these
// receipts. A caller-created transaction is not a facing capability.
export const followerRotations = new WeakMap<
  PreparedOriginalFollowerRotation,
  Readonly<{
    service: AuthorityAi
    id: string
    beforeWord: number
    afterWord: number
    assertCurrent(): void
  }>
>()
export interface AuthorityAiSnapshot {
  version: 4 | 5 | 6 | 7
  clockMs: number
  brains: Brain[]
  dynamicFollowers?: readonly DynamicFollowerBinding[]
  followerTimers?: OriginalFollowerAiTimerImage
}
export interface AuthorityAiWorldSnapshot {
  version: 2
  maps: { mapId: string; state: AuthorityAiSnapshot }[]
}
/** Canonical source identities and public poses only, without party state. */
export interface ManagedNpcPlacement {
  readonly id: string
  readonly mapId: string
  readonly location: Position
}
export interface PreparedFollowerBindings extends Transaction {
  readonly movementOperations: readonly AuthoritySpatialMove[]
  readonly before: readonly DynamicFollowerBinding[]
  readonly candidate: readonly DynamicFollowerBinding[]
  readonly changed: boolean
}
export interface PreparedFollowerTransfer extends Transaction {
  readonly movementOperations: readonly AuthoritySpatialMove[]
  readonly objectId: string
  readonly entityId: string
  readonly sourceHome: Readonly<Position>
  readonly destination: Readonly<Position>
}
export interface FollowerTransferRequest {
  readonly source: AuthorityAi
  readonly target: AuthorityAi
  readonly objectId: string
  readonly destination: Readonly<Position>
}
export interface FollowerTransferResult {
  readonly objectId: string
  readonly entityId: string
  readonly sourceHome: Readonly<Position>
  readonly sourceLocation: Readonly<Position>
  readonly destination: Readonly<Position>
}
export interface PreparedFollowerTransferBatch extends Transaction {
  readonly transfers: readonly FollowerTransferResult[]
  readonly movementOperations: readonly AuthoritySpatialMove[]
}
export interface DynamicFollower {
  readonly definition: DynamicFollowerDefinition
  readonly entity: AuthorityEntity
  readonly homeMap: AuthorityMap
}
export interface AiRestoreMetadata {
  positions: ReadonlyMap<string, Position>
  readonly screenOffsets?: ReadonlyMap<string, readonly [number, number]>
  readonly originalPoses?: ReadonlyMap<string, Readonly<{ currentAid: number | null; mainGoal: boolean }>>
  reservations: readonly Position[]
  segments: readonly { id: string; from: Position; to: Position }[]
  pendingDoors: readonly { id: string; location: Position; actorId: string }[]
}
export interface PreparedAiRestore extends Transaction, AiRestoreMetadata {
  readonly movementOperations: readonly AuthoritySpatialMove[]
}
export interface PreparedWorldAiRestore extends Transaction {
  readonly movementOperations: readonly AuthoritySpatialMove[]
  readonly byMap: ReadonlyMap<string, AiRestoreMetadata>
  readonly dynamicPlacements: readonly ManagedNpcPlacement[]
}
declare const generatedRegistryBrand: unique symbol
/** Trusted source-coordinator capability; never reconstructed from a save or
 * supplied by a client. It admits a registry, not an invented NPC AI policy. */
export interface ReviewedGeneratedAiRegistry {
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly [generatedRegistryBrand]: true
}
export interface GeneratedRegistryProof {
  readonly registry: ReadonlyMap<string, Entity>
  readonly entries: readonly (readonly [string, Entity])[]
  readonly members: readonly {
    readonly entity: Entity
    readonly id: string
    readonly type: string
    readonly prototype: number
  }[]
  readonly graphs: readonly {
    readonly graph: Pick<StagedOriginalNpcCopy, 'objects' | 'assertLineage'>
    readonly objects: readonly Entity[]
    readonly lineage: (registry: ReadonlyMap<string, Entity>) => void
  }[]
}
export const generatedRegistries = new WeakMap<ReviewedGeneratedAiRegistry, GeneratedRegistryProof>()
/** Capture reviewed staged/retained graph lineage. All structural admission
 * checks run before invoking the captured source callbacks during preparation. */
export function reviewGeneratedAiRegistry(
  entityRegistry: ReadonlyMap<string, Entity>,
  graphs: readonly Pick<StagedOriginalNpcCopy, 'objects' | 'assertLineage'>[],
): ReviewedGeneratedAiRegistry {
  if (
    (!(entityRegistry instanceof Map) && readOwnedRegistryGenerationMetadata(entityRegistry) === null) ||
    !Array.isArray(graphs) ||
    graphs.length > 4096
  )
    invalid('generated registry capability')
  const kinds = ['Npc', 'Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
    prototypes = [17139, 8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const members: GeneratedRegistryProof['members'][number][] = [],
    captured: GeneratedRegistryProof['graphs'][number][] = [],
    seen = new Set<string>()
  for (const graph of graphs) {
    if (
      !graph ||
      !Array.isArray(graph.objects) ||
      graph.objects.length !== 8 ||
      typeof graph.assertLineage !== 'function'
    )
      invalid('generated graph declaration')
    const objects = [...graph.objects],
      npcId = objects[0]?.id
    if (typeof npcId !== 'string' || !npcId || npcId.length > 900 || /[\x00-\x1f\x7f]/.test(npcId))
      invalid('generated graph identity')
    for (const [index, entity] of objects.entries()) {
      const id = index === 0 ? npcId : `${npcId}#child:${index - 1}`
      if (
        !entity ||
        entity.id !== id ||
        entity.sourcePath !== id ||
        seen.has(id) ||
        entityRegistry.get(id) !== entity ||
        entity.base?.type !== kinds[index] ||
        entity.base.prototype !== prototypes[index]
      )
        invalid('generated graph member identity/type/prototype')
      seen.add(id)
      members.push({ entity, id, type: kinds[index]!, prototype: prototypes[index]! })
    }
    captured.push({ graph, objects, lineage: graph.assertLineage.bind(graph) })
  }
  const capability = Object.freeze({ entityRegistry }) as unknown as ReviewedGeneratedAiRegistry
  generatedRegistries.set(capability, {
    registry: entityRegistry,
    entries: [...entityRegistry],
    members,
    graphs: captured,
  })
  return capability
}
declare const itemRegistryBrand: unique symbol
/** A private source-attested partition of retained born items. This admits
 * registry membership only and creates no NPC brain or inventory permission. */
export interface ReviewedItemAiRegistry {
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly [itemRegistryBrand]: true
}
export interface ItemRegistryProof {
  readonly service: AuthorityItemBirths
  readonly universe: GoldOwnershipUniverse
  readonly registry: ReadonlyMap<string, Entity>
  readonly entries: readonly (readonly [string, Entity])[]
  readonly members: readonly {
    readonly entity: Entity
    readonly id: string
    readonly type: string
    readonly prototype: number
    readonly source: OriginalItemBirthSourceMember
  }[]
}
export const itemRegistries = new WeakMap<ReviewedItemAiRegistry, ItemRegistryProof>()
export const itemSourceMember = AuthorityItemBirths.prototype.sourceMember,
  itemSourceRegistry = AuthorityItemBirths.prototype.assertSourceRegistry
export function checkItemSourceService(service: AuthorityItemBirths): void {
  if (
    !(service instanceof AuthorityItemBirths) ||
    Object.getPrototypeOf(service) !== AuthorityItemBirths.prototype ||
    service.sourceMember !== itemSourceMember ||
    service.assertSourceRegistry !== itemSourceRegistry
  )
    invalid('item registry requires the exact source service')
}
export function reviewItemAiRegistry(
  entityRegistry: ReadonlyMap<string, Entity>,
  service: AuthorityItemBirths,
  universe: GoldOwnershipUniverse,
): ReviewedItemAiRegistry {
  checkItemSourceService(service)
  if (
    (!(entityRegistry instanceof Map) && readOwnedRegistryGenerationMetadata(entityRegistry) === null) ||
    !universe ||
    !universe.nativeItems ||
    typeof universe.nativeItems !== 'object'
  )
    invalid('item registry source capability')
  service.assertSourceRegistry(universe, entityRegistry)
  const entries = [...entityRegistry],
    members: ItemRegistryProof['members'][number][] = []
  for (const [id, entity] of entries) {
    const source = service.sourceMember(entity as unknown as AuthorityEntity, universe)
    if (!source) continue
    source.assertCurrent()
    if (
      entity.id !== id ||
      entity.sourcePath !== id ||
      source.declaration.id !== id ||
      source.declaration.type !== entity.base.type ||
      source.declaration.prototypeId !== entity.base.prototype ||
      source.template.type !== entity.base.type ||
      !['Food', 'Written', 'Generic', 'Ammo'].includes(entity.base.type)
    )
      invalid('item registry source member identity/type')
    members.push({ entity, id, type: entity.base.type, prototype: entity.base.prototype, source })
  }
  if (
    entityRegistry.size !== entries.length ||
    [...entityRegistry].some(([id, entity], index) => id !== entries[index]![0] || entity !== entries[index]![1])
  )
    invalid('item registry changed during source review')
  checkItemSourceService(service)
  service.assertSourceRegistry(universe, entityRegistry)
  const capability = Object.freeze({ entityRegistry }) as unknown as ReviewedItemAiRegistry
  itemRegistries.set(capability, { service, universe, registry: entityRegistry, entries, members })
  return capability
}
declare const containerRegistryBrand: unique symbol
/** Retained native owner membership only. This capability supplies no brain,
 * follower, copied-NPC, ItemRecord, inventory UI or destruction permission. */
export interface ReviewedContainerAiRegistry {
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly [containerRegistryBrand]: true
}
export interface ContainerRegistryProof {
  readonly service: AuthorityContainerBirths
  readonly ownership: InventoryOwnership
  readonly universe: GoldOwnershipUniverse
  readonly registry: ReadonlyMap<string, Entity>
  readonly entries: readonly (readonly [string, Entity])[]
  readonly members: readonly {
    readonly entity: Entity
    readonly id: string
    readonly type: string
    readonly prototype: number
    readonly source: OriginalContainerBirthSourceMember
  }[]
}
export const containerRegistries = new WeakMap<ReviewedContainerAiRegistry, ContainerRegistryProof>()
export function checkContainerSourceService(service: AuthorityContainerBirths, ownership: InventoryOwnership): void {
  try {
    assertAuthorityContainerBirths(service, ownership)
  } catch {
    invalid('Container registry requires the exact source service and ownership')
  }
}
export function reviewContainerAiRegistry(
  entityRegistry: ReadonlyMap<string, Entity>,
  service: AuthorityContainerBirths,
  ownership: InventoryOwnership,
  universe: GoldOwnershipUniverse,
): ReviewedContainerAiRegistry {
  checkContainerSourceService(service, ownership)
  if (
    (!(entityRegistry instanceof Map) && readOwnedRegistryGenerationMetadata(entityRegistry) === null) ||
    !universe ||
    !universe.nativeOwners ||
    typeof universe.nativeOwners !== 'object'
  )
    invalid('Container registry source capability')
  service.assertSourceRegistry(universe, entityRegistry)
  const entries = [...entityRegistry],
    members: ContainerRegistryProof['members'][number][] = []
  for (const [id, entity] of entries) {
    const source = service.sourceMember(entity as unknown as AuthorityEntity, universe)
    if (!source) continue
    source.assertCurrent()
    if (
      !entity.base ||
      !entity.map ||
      entity.id !== id ||
      entity.sourcePath !== id ||
      source.declaration.id !== id ||
      source.declaration.type !== entity.base.type ||
      source.declaration.prototypeId !== entity.base.prototype ||
      source.template.type !== entity.base.type ||
      source.template.prototypeId !== entity.base.prototype ||
      entity.base.type !== 'Container'
    )
      invalid('Container registry source member identity/type')
    members.push({ entity, id, type: entity.base.type, prototype: entity.base.prototype, source })
  }
  if (
    entityRegistry.size !== entries.length ||
    [...entityRegistry].some(([id, entity], index) => id !== entries[index]![0] || entity !== entries[index]![1])
  )
    invalid('Container registry changed during source review')
  checkContainerSourceService(service, ownership)
  service.assertSourceRegistry(universe, entityRegistry)
  const capability = Object.freeze({ entityRegistry }) as unknown as ReviewedContainerAiRegistry
  containerRegistries.set(capability, { service, ownership, universe, registry: entityRegistry, entries, members })
  return capability
}
declare const projectileRegistryBrand: unique symbol
/** Actual body-factory restore membership only. A projectile never receives
 * an AI brain, inventory permission or permission to invent another body. */
export interface ReviewedProjectileAiRegistry {
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly [projectileRegistryBrand]: true
}
export interface ProjectileRegistryProof {
  readonly owner: AuthorityProjectileBirths
  readonly restore: AuthorityProjectileBirthRestore
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly registry: ReadonlyMap<string, Entity>
  readonly entries: readonly (readonly [string, Entity])[]
  readonly members: readonly {
    readonly entity: Entity
    readonly id: string
    readonly type: string
    readonly prototype: number
    readonly source: NonNullable<ReturnType<typeof readAuthorityProjectileReferenceMember>>
  }[]
}
export const projectileRegistries = new WeakMap<ReviewedProjectileAiRegistry, ProjectileRegistryProof>()
export function reviewProjectileAiRegistry(
  entityRegistry: ReadonlyMap<string, Entity>,
  owner: AuthorityProjectileBirths,
  restore: AuthorityProjectileBirthRestore,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
): ReviewedProjectileAiRegistry {
  // Authenticate the private factory/restore/registration tuple before any
  // supplied registry or entity is inspected. Defining routes resist shadows.
  assertAuthorityProjectileRestoreBindings(owner, restore, manager, entityRegistry)
  const entries = [...entityRegistry],
    members: ProjectileRegistryProof['members'][number][] = []
  for (const [id, entity] of entries) {
    const source = readAuthorityProjectileReferenceMember(
      owner,
      entity as unknown as AuthorityEntity,
      manager,
      maps,
      restore,
      entityRegistry,
    )
    if (!source) continue
    source.assertCurrent()
    if (
      entity.id !== id ||
      entity.sourcePath !== id ||
      source.declaration.id !== id ||
      entity.base.type !== 'Projectile' ||
      entity.base.prototype !== source.declaration.prototypeId ||
      source.declaration.prototypeId !== 5048 ||
      source.declaration.basicPrototypeId !== 5028
    )
      invalid('projectile registry source member identity/type')
    members.push({ entity, id, type: entity.base.type, prototype: entity.base.prototype, source })
  }
  if (
    entityRegistry.size !== entries.length ||
    [...entityRegistry].some(([id, entity], index) => id !== entries[index]![0] || entity !== entries[index]![1])
  )
    invalid('projectile registry changed during source review')
  assertAuthorityProjectileRestoreBindings(owner, restore, manager, entityRegistry)
  const capability = Object.freeze({ entityRegistry }) as unknown as ReviewedProjectileAiRegistry
  projectileRegistries.set(capability, { owner, restore, manager, maps, registry: entityRegistry, entries, members })
  return capability
}
declare const bloodRegistryBrand: unique symbol
/** Actual body-factory restore membership only. A blood never receives
 * an AI brain, inventory permission or permission to invent another body. */
export interface ReviewedBloodAiRegistry {
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly [bloodRegistryBrand]: true
}
export interface BloodRegistryProof {
  readonly owner: AuthorityBloodBirths
  readonly restore: AuthorityBloodBirthRestore
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly registry: ReadonlyMap<string, Entity>
  readonly entries: readonly (readonly [string, Entity])[]
  readonly members: readonly {
    readonly entity: Entity
    readonly id: string
    readonly type: string
    readonly prototype: number
    readonly source: NonNullable<ReturnType<typeof readAuthorityBloodReferenceMember>>
  }[]
}
export const bloodRegistries = new WeakMap<ReviewedBloodAiRegistry, BloodRegistryProof>()
export function reviewBloodAiRegistry(
  entityRegistry: ReadonlyMap<string, Entity>,
  owner: AuthorityBloodBirths,
  restore: AuthorityBloodBirthRestore,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
): ReviewedBloodAiRegistry {
  // Authenticate the private factory/restore/registration tuple before any
  // supplied registry or entity is inspected. Defining routes resist shadows.
  assertAuthorityBloodRestoreBindings(owner, restore, manager, entityRegistry)
  const entries = [...entityRegistry],
    members: BloodRegistryProof['members'][number][] = []
  for (const [id, entity] of entries) {
    const source = readAuthorityBloodReferenceMember(
      owner,
      entity as unknown as AuthorityEntity,
      manager,
      maps,
      restore,
      entityRegistry,
    )
    if (!source) continue
    source.assertCurrent()
    if (
      entity.id !== id ||
      entity.sourcePath !== id ||
      source.declaration.id !== id ||
      entity.base.type !== 'Scenery' ||
      entity.base.prototype !== source.declaration.prototypeId ||
      source.declaration.prototypeId !== 4048 ||
      source.declaration.basicPrototypeId !== 4028
    )
      invalid('blood registry source member identity/type')
    members.push({ entity, id, type: entity.base.type, prototype: entity.base.prototype, source })
  }
  if (
    entityRegistry.size !== entries.length ||
    [...entityRegistry].some(([id, entity], index) => id !== entries[index]![0] || entity !== entries[index]![1])
  )
    invalid('blood registry changed during source review')
  assertAuthorityBloodRestoreBindings(owner, restore, manager, entityRegistry)
  const capability = Object.freeze({ entityRegistry }) as unknown as ReviewedBloodAiRegistry
  bloodRegistries.set(capability, { owner, restore, manager, maps, registry: entityRegistry, entries, members })
  return capability
}
export interface Facts {
  returning: boolean
  distanceHome: number
  ready: boolean
  order: CompanionOrderKind
  leaderAvailable: boolean
  distanceLeader: number
  investigation: boolean
  fighting: boolean
  wounded: boolean
}
export interface TaskHost {
  move(): BehaviorStatus
  strike(): BehaviorStatus
  cancel(): void
}
export type Tree = CompiledBehaviorTree<Facts, TaskHost>
export interface Agent {
  entity: AuthorityEntity
  profile: Profile
  brain: Brain
  trees: ReadonlyMap<string, Tree>
  evaluations: UtilityEvaluation<Position>[]
  interruption: string | null
}
export interface WorldAiView {
  rows: readonly { mapId: string; service: AuthorityAi }[]
  agents: ReadonlyMap<string, { service: AuthorityAi; agent: Agent }>
  dynamic: ReadonlyMap<string, DynamicFollower>
}
export interface PlacementSector {
  entities: Map<string, AuthorityEntity>
}
export interface PlacementMap extends AuthorityMap {
  getSectorFromLocation?(location: Location): PlacementSector | null | undefined
}
export const ORIGINAL_PROBE_INTERRUPTED = Symbol('original-probe-interrupted')
export const GAME_TIME_SCALE = 8
export const distance = (a: Position, b: Position) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])
export const key = (value: Position) => value.join(',')
export const clone = <T>(value: T): T => structuredClone(value)
export function invalid(message: string): never {
  throw new Error(`Invalid AI state: ${message}`)
}
export const PROFILE_KEYS = [
  'id',
  'objectId',
  'home',
  'waypoints',
  'stepGameMs',
  'waypointWaitGameMs',
  'thinkGameMs',
  'leash',
  'switchMargin',
  'minCommitGameMs',
] as const
export const BRAIN_KEYS = [
  'id',
  'location',
  'waypointIndex',
  'selection',
  'memory',
  'movement',
  'pendingDoor',
  'nextThinkMs',
  'blockedUntilMs',
  'fault',
  'order',
  'followSearchOffset',
  'lastSeen',
  'visible',
  'nextSenseMs',
  'consumedGeneration',
  'sightingGeneration',
] as const
export function patrolDwelling(memory: BehaviorTreeMemory): boolean {
  const visit = memory.active['patrol.visit']
  return !!memory.active['patrol.wait'] || (visit?.kind === 'sequence' && visit.cursor === 1)
}
export const sightingKey = (sighting: Sighting) => `sighting:${sighting.targetId}:${sighting.generation}`
export const definitionKey = (definition: DynamicFollowerDefinition) =>
  JSON.stringify([
    definition.objectId,
    definition.policy,
    definition.home,
    definition.label,
    definition.policy === 'original-follow-v1' ? definition.locomotion : definition.followDistance,
    definition.commandRange,
    definition.stepGameMs,
    definition.thinkGameMs,
    definition.switchMargin,
    definition.minCommitGameMs,
  ])
export const sorted = <T>(values: Iterable<readonly [string, T]>): Map<string, T> =>
  new Map([...values].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
export function spatialFailureText(error: unknown): string {
  const pending = [error],
    messages: string[] = []
  for (let index = 0; index < pending.length && index < 8; index++) {
    const current = pending[index]
    messages.push(current instanceof Error ? current.message : String(current))
    if (current instanceof AggregateError) pending.push(...current.errors.slice(0, 8))
  }
  return messages.join('; ').slice(0, 4096)
}

export function trees(profile: Profile): ReadonlyMap<string, Tree> {
  const movement = (id: string) => ({
    kind: 'action' as const,
    id,
    tick: ({ host }: { host: TaskHost }) => ({ status: host.move() }),
    abort: ({ host }: { host: TaskHost }) => host.cancel(),
  })
  return new Map<string, Tree>([
    ['return-to-post', compileBehaviorTree<Facts, TaskHost>(movement('return.move'))],
    ['follow', compileBehaviorTree<Facts, TaskHost>(movement('follow.move'))],
    ['original-follow', compileBehaviorTree<Facts, TaskHost>(movement('original-follow.move'))],
    [
      'fight',
      compileBehaviorTree<Facts, TaskHost>({
        kind: 'sequence',
        id: 'fight',
        children: [
          movement('fight.move'),
          { kind: 'action', id: 'fight.strike', tick: ({ host }) => ({ status: host.strike() }) },
        ],
      }),
    ],
    [
      'investigate',
      compileBehaviorTree<Facts, TaskHost>({
        kind: 'sequence',
        id: 'investigate',
        children: [
          movement('investigate.move'),
          { kind: 'wait', id: 'investigate.inspect', durationMs: profile.perception?.investigateWaitGameMs ?? 0 },
        ],
      }),
    ],
    [
      'patrol',
      compileBehaviorTree<Facts, TaskHost>({
        kind: 'selector',
        id: 'patrol',
        children: [
          {
            kind: 'sequence',
            id: 'patrol.visit',
            children: [
              movement('patrol.move'),
              { kind: 'wait', id: 'patrol.wait', durationMs: profile.waypointWaitGameMs },
            ],
          },
          { kind: 'wait', id: 'patrol.retry', durationMs: profile.thinkGameMs },
        ],
      }),
    ],
    ['idle', compileBehaviorTree<Facts, TaskHost>({ kind: 'wait', id: 'idle.wait', durationMs: profile.thinkGameMs })],
  ])
}

/** Opt-in, server-owned autonomy. Utility chooses the intent; trees execute it through
 * bounded navigation tasks. No legacy ECS AI, wall clock, client decisions or random ties. */

/** Committed scalar pose supplement; no AI intent, step or Source writer grant. */
export interface AuthorityAiPlanningOffsets {
  readonly profile: 'authority-ai-planning-offsets-v1'
  readonly rows: readonly Readonly<{
    actor: WeakRef<AuthorityEntity>
    offset: readonly [number, number] | null
    currentAid: number | null
  }>[]
  dispose(): void
}
export interface PlanningOffsets {
  readonly owner: WeakRef<AuthorityAi>
  readonly map: WeakRef<AuthorityMap>
  readonly raw: PlanningRaw
  readonly caps: WeakRef<Set<object>>
}
export const planningOffsets = new WeakMap<AuthorityAiPlanningOffsets, PlanningOffsets>(),
  planningGet = WeakMap.prototype.get,
  planningSet = WeakMap.prototype.set,
  planningDelete = WeakMap.prototype.delete,
  planningDeref = WeakRef.prototype.deref,
  planningAdd = Set.prototype.add,
  planningHas = Set.prototype.has,
  planningRemove = Set.prototype.delete,
  planningEach = Set.prototype.forEach,
  planningMapGet = Map.prototype.get,
  planningDescriptor = Object.getOwnPropertyDescriptor,
  planningPrototype = Object.getPrototypeOf,
  planningKeys = Reflect.ownKeys,
  planningIsProxy = activityTypes.isProxy
export function planningLive<T extends object>(value: WeakRef<T>): T | undefined {
  return planningDeref.call(value) as T | undefined
}
export function planningCheck(value: unknown, detail: string): asserts value {
  if (!value) invalid('planning offsets: ' + detail)
}
export function releasePlanningOffsets(cap: AuthorityAiPlanningOffsets): void {
  const state = planningGet.call(planningOffsets, cap) as PlanningOffsets | undefined
  if (!state) return
  planningDelete.call(planningOffsets, cap)
  planningRawDispose(state.raw)
  const caps = planningLive(state.caps)
  if (caps) planningRemove.call(caps, cap)
}
export function planningOffsetsCap(rows: AuthorityAiPlanningOffsets['rows']): AuthorityAiPlanningOffsets {
  const cap: AuthorityAiPlanningOffsets = Object.freeze({
    profile: 'authority-ai-planning-offsets-v1',
    rows,
    dispose() {
      releasePlanningOffsets(cap)
    },
  })
  return cap
}

