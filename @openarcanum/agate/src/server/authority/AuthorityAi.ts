import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
} from '../../shared/entity/OwnedRegistryGeneration'
import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  readAuthorityRawPlanningField as planningRawField,
  readAuthorityRawPlanningArray as planningRawArray,
  readAuthorityRawPlanningMap as planningRawMap,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  type AuthorityRawPlanningData as PlanningRaw,
} from './AuthorityRawPlanningData'
import Location from '../../shared/Location'
import { combatRetreatPosture } from '../../shared/ai/CombatRetreat'
import type AuthorityOriginalFollowerAi from './AuthorityOriginalFollowerAi'
import type { OriginalFollowerAiTimerImage } from './AuthorityOriginalFollowerAi'
import type Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import { types as activityTypes } from 'node:util'
import type { StagedOriginalNpcCopy } from './OriginalNpcCopyEcs'
import { authorityEntities, sameAuthorityWorld } from './AuthorityWorldScope'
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
} from '../../shared/ai'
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
} from './AuthorityTypes'
import { prepareOwnWrites, type GoldOwnershipUniverse } from './InventoryOwnership'
import type InventoryOwnership from './InventoryOwnership'
import AuthorityItemBirths, { type OriginalItemBirthSourceMember } from './AuthorityItemBirths'
import AuthorityContainerBirths, {
  assertAuthorityContainerBirths,
  type OriginalContainerBirthSourceMember,
} from './AuthorityContainerBirths'
import type AuthorityBloodBirths from './AuthorityBloodBirths'
import {
  assertAuthorityBloodRestoreBindings,
  readAuthorityBloodReferenceMember,
  type AuthorityBloodBirthRestore,
} from './AuthorityBloodBirths'
import type AuthorityProjectileBirths from './AuthorityProjectileBirths'
import {
  assertAuthorityProjectileRestoreBindings,
  readAuthorityProjectileReferenceMember,
  type AuthorityProjectileBirthRestore,
} from './AuthorityProjectileBirths'
import { findAiDoorPath } from './AiDoorPath'
import { hasTileLineOfSight } from '../../shared/ai/LineOfSight'
import type { PartySnapshot, PartyMemberState } from './PartyMembership'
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
} from './OriginalFollowerPolicy'
export type { OriginalFollowerOrder } from './OriginalFollowerPolicy'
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
} from '../../shared/ai/OriginalLocomotion'
import {
  copyAuthoritySpatialMove,
  type AuthoritySpatialMove,
  type PrepareAuthoritySpatialMoves,
} from './AuthoritySpatialOperations'

interface PerceptionProfile {
  targetIds: string[]
  range: number
  senseGameMs: number
  lastSeenGameMs: number
  investigateWaitGameMs: number
}
interface Sighting {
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
const activityCapturers = new WeakMap<AuthorityAi, (actor: AuthorityEntity) => AuthorityAiActivity>()
const activityReaders = new WeakMap<
  AuthorityAiActivity,
  {
    readonly owner: WeakRef<AuthorityAi>
    readonly read: () => AuthorityAiActivityReading
    readonly originalFollowMainGoal: boolean
  }
>()
const activityAdmissions = new WeakMap<AuthorityAi, WeakMap<AuthorityEntity, () => void>>()
const captureActivityAllocation = Manager.prototype.captureEntityAllocation
const activityDocumentIdentity = Manager.prototype.sourceDocumentIdentity
function activityAdmission(manager: Manager, actor: AuthorityEntity): () => void {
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
function activityFingerprint(input: unknown): string {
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

interface Profile {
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
interface PendingDoor extends AiDoorTarget {
  intentId: string
  targetKey: string
}
interface Segment {
  from: Position
  to: Position
  startedAtMs: number
}
interface Brain {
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
interface DynamicFollowerCommon {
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
const followerDialogueInterruptions = new WeakMap<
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
const followerRotations = new WeakMap<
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
interface DynamicFollower {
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
interface GeneratedRegistryProof {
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
const generatedRegistries = new WeakMap<ReviewedGeneratedAiRegistry, GeneratedRegistryProof>()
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
interface ItemRegistryProof {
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
const itemRegistries = new WeakMap<ReviewedItemAiRegistry, ItemRegistryProof>()
const itemSourceMember = AuthorityItemBirths.prototype.sourceMember,
  itemSourceRegistry = AuthorityItemBirths.prototype.assertSourceRegistry
function checkItemSourceService(service: AuthorityItemBirths): void {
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
interface ContainerRegistryProof {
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
const containerRegistries = new WeakMap<ReviewedContainerAiRegistry, ContainerRegistryProof>()
function checkContainerSourceService(service: AuthorityContainerBirths, ownership: InventoryOwnership): void {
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
interface ProjectileRegistryProof {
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
const projectileRegistries = new WeakMap<ReviewedProjectileAiRegistry, ProjectileRegistryProof>()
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
interface BloodRegistryProof {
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
const bloodRegistries = new WeakMap<ReviewedBloodAiRegistry, BloodRegistryProof>()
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
interface Facts {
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
interface TaskHost {
  move(): BehaviorStatus
  strike(): BehaviorStatus
  cancel(): void
}
type Tree = CompiledBehaviorTree<Facts, TaskHost>
interface Agent {
  entity: AuthorityEntity
  profile: Profile
  brain: Brain
  trees: ReadonlyMap<string, Tree>
  evaluations: UtilityEvaluation<Position>[]
  interruption: string | null
}
interface WorldAiView {
  rows: readonly { mapId: string; service: AuthorityAi }[]
  agents: ReadonlyMap<string, { service: AuthorityAi; agent: Agent }>
  dynamic: ReadonlyMap<string, DynamicFollower>
}
interface PlacementSector {
  entities: Map<string, AuthorityEntity>
}
interface PlacementMap extends AuthorityMap {
  getSectorFromLocation?(location: Location): PlacementSector | null | undefined
}
const ORIGINAL_PROBE_INTERRUPTED = Symbol('original-probe-interrupted')
const GAME_TIME_SCALE = 8
const distance = (a: Position, b: Position) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])
const key = (value: Position) => value.join(',')
const clone = <T>(value: T): T => structuredClone(value)
function invalid(message: string): never {
  throw new Error(`Invalid AI state: ${message}`)
}
const PROFILE_KEYS = [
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
const BRAIN_KEYS = [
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
function patrolDwelling(memory: BehaviorTreeMemory): boolean {
  const visit = memory.active['patrol.visit']
  return !!memory.active['patrol.wait'] || (visit?.kind === 'sequence' && visit.cursor === 1)
}
const sightingKey = (sighting: Sighting) => `sighting:${sighting.targetId}:${sighting.generation}`
const definitionKey = (definition: DynamicFollowerDefinition) =>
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
const sorted = <T>(values: Iterable<readonly [string, T]>): Map<string, T> =>
  new Map([...values].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
function spatialFailureText(error: unknown): string {
  const pending = [error],
    messages: string[] = []
  for (let index = 0; index < pending.length && index < 8; index++) {
    const current = pending[index]
    messages.push(current instanceof Error ? current.message : String(current))
    if (current instanceof AggregateError) pending.push(...current.errors.slice(0, 8))
  }
  return messages.join('; ').slice(0, 4096)
}

function trees(profile: Profile): ReadonlyMap<string, Tree> {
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
interface PlanningOffsets {
  readonly owner: WeakRef<AuthorityAi>
  readonly map: WeakRef<AuthorityMap>
  readonly raw: PlanningRaw
  readonly caps: WeakRef<Set<object>>
}
const planningOffsets = new WeakMap<AuthorityAiPlanningOffsets, PlanningOffsets>(),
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
function planningLive<T extends object>(value: WeakRef<T>): T | undefined {
  return planningDeref.call(value) as T | undefined
}
function planningCheck(value: unknown, detail: string): asserts value {
  if (!value) invalid('planning offsets: ' + detail)
}
function releasePlanningOffsets(cap: AuthorityAiPlanningOffsets): void {
  const state = planningGet.call(planningOffsets, cap) as PlanningOffsets | undefined
  if (!state) return
  planningDelete.call(planningOffsets, cap)
  planningRawDispose(state.raw)
  const caps = planningLive(state.caps)
  if (caps) planningRemove.call(caps, cap)
}
function planningOffsetsCap(rows: AuthorityAiPlanningOffsets['rows']): AuthorityAiPlanningOffsets {
  const cap: AuthorityAiPlanningOffsets = Object.freeze({
    profile: 'authority-ai-planning-offsets-v1',
    rows,
    dispose() {
      releasePlanningOffsets(cap)
    },
  })
  return cap
}

export default class AuthorityAi {
  #followerRuntime: AuthorityOriginalFollowerAi | null = null
  #doorActionActor: AuthorityEntity | null = null
  #planningMap: AuthorityMap | null = null
  #planningCaps = new Set<object>()
  private agents = new Map<string, Agent>()
  private clockMs = 0
  private disposed = false
  private revision = 0
  private readonly dynamicCatalog = new Map<string, DynamicFollower>()
  private dynamicBindings = new Map<string, DynamicFollowerBinding>()
  private readonly leaders: ReadonlyMap<string, AuthorityEntity>
  private readonly reviewedBindings: ReadonlyMap<string, string>
  private readonly movementPlans = new WeakMap<Brain, AuthoritySpatialMove[]>()
  private readonly retainedSpatialFailures = new WeakMap<object, Brain>()
  constructor(
    private readonly map: AuthorityMap,
    rules: unknown,
    leaders: ReadonlyMap<string, AuthorityEntity> = new Map(),
    private readonly isOpaque?: (x: number, y: number) => boolean,
    private readonly navigation?: AiDoorNavigation,
    reviewedBindings: ReadonlyMap<string, string> = new Map(),
    private readonly combat?: AiCombatActions,
    dynamicFollowers: readonly DynamicFollowerDefinition[] = [],
    private readonly originalFollowerServices?: OriginalFollowerServices,
    private readonly onTileArrival?: (entity: AuthorityEntity, location: readonly [number, number]) => boolean,
    private readonly prepareMovement?: PrepareAuthoritySpatialMoves,
  ) {
    this.leaders = new Map(leaders)
    this.reviewedBindings = new Map(reviewedBindings)
    for (const [objectId, profileId] of this.reviewedBindings)
      if (typeof objectId !== 'string' || !objectId.length || typeof profileId !== 'string' || !profileId.length)
        invalid('reviewed profile binding')
    const objects = new Map(
      authorityEntities(map)
        .filter(entity => entity.sourcePath)
        .map(entity => [entity.sourcePath, entity]),
    )
    if (!Array.isArray(dynamicFollowers) || dynamicFollowers.length > 65536) invalid('dynamic follower catalog')
    for (const raw of dynamicFollowers) {
      const original = raw?.policy === 'original-follow-v1'
      if (
        !exactKeys(raw, [
          'objectId',
          'policy',
          'home',
          'label',
          original ? 'locomotion' : 'followDistance',
          'commandRange',
          'stepGameMs',
          'thinkGameMs',
          'switchMargin',
          'minCommitGameMs',
        ]) ||
        typeof raw.objectId !== 'string' ||
        !raw.objectId.length ||
        raw.objectId.length > 1024 ||
        this.dynamicCatalog.has(raw.objectId) ||
        typeof raw.policy !== 'string' ||
        !['engine-hybrid-follow-v1', 'original-follow-v1'].includes(raw.policy) ||
        !validPosition(raw.home) ||
        typeof raw.label !== 'string' ||
        !raw.label.trim() ||
        raw.label.length > 80 ||
        /[\x00-\x1f\x7f]/.test(raw.label) ||
        (original
          ? !originalFollowerServices || typeof originalFollowerServices.nearProbe !== 'function'
          : !integer((raw as { followDistance: number }).followDistance) ||
            (raw as { followDistance: number }).followDistance < 1 ||
            (raw as { followDistance: number }).followDistance > 3) ||
        !integer(raw.commandRange) ||
        raw.commandRange < 1 ||
        raw.commandRange > 32 ||
        ![raw.stepGameMs, raw.thinkGameMs, raw.minCommitGameMs].every(
          value => integer(value) && value >= 0 && value <= 600000,
        ) ||
        (raw.stepGameMs as number) < 80 ||
        (raw.stepGameMs as number) % 8 !== 0 ||
        (raw.thinkGameMs as number) < 80 ||
        typeof raw.switchMargin !== 'number' ||
        !Number.isFinite(raw.switchMargin) ||
        raw.switchMargin < 0 ||
        raw.switchMargin > 1
      )
        invalid('dynamic follower definition')
      const entity = objects.get(raw.objectId)
      if (
        !entity ||
        entity.base.type !== 'Npc' ||
        !entity.npc ||
        entity.base.flags.hasAny(['Inventory', 'Destroyed']) ||
        !samePosition(position(entity), raw.home)
      )
        invalid('dynamic follower source identity/home')
      const definition = Object.freeze({
        ...raw,
        ...(original
          ? { locomotion: validateOriginalLocomotionProfile((raw as { locomotion: unknown }).locomotion) }
          : {}),
        home: Object.freeze([...raw.home]) as unknown as Position,
      }) as DynamicFollowerDefinition
      this.dynamicCatalog.set(raw.objectId, { definition, entity, homeMap: entity.map })
    }
    if (rules === null) {
      if (
        this.reviewedBindings.size ||
        [...objects.values()].some(entity => entity.map === map && entity.npc?.aiProfile)
      )
        invalid('NPC opts into an absent profile catalog')
      rules = { format: 'openarcanum-ai-profiles', version: 1, profiles: [] }
    }
    if (
      !exactKeys(rules, ['format', 'version', 'profiles']) ||
      rules.format !== 'openarcanum-ai-profiles' ||
      rules.version !== 1 ||
      !Array.isArray(rules.profiles) ||
      rules.profiles.length > 128
    )
      invalid('profile catalog')
    const ids = new Set<string>()
    for (const raw of rules.profiles) {
      const declaredObject =
        raw && typeof raw === 'object' && typeof raw.objectId === 'string' ? objects.get(raw.objectId) : null
      // The catalog is world-wide; each service owns only its map's NPCs.
      if (declaredObject && declaredObject.map !== map && sameAuthorityWorld(map, declaredObject.map)) continue
      const profileKeys = [
        ...PROFILE_KEYS,
        ...['companion', 'perception', 'combat', 'waypointArrivalRadius', 'initialWaypointIndex'].filter(
          field => raw && typeof raw === 'object' && Object.hasOwn(raw, field),
        ),
      ]
      if (
        !exactKeys(raw, profileKeys) ||
        typeof raw.id !== 'string' ||
        !/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/.test(raw.id) ||
        ids.has(raw.id) ||
        typeof raw.objectId !== 'string' ||
        this.agents.has(raw.objectId) ||
        !validPosition(raw.home) ||
        !Array.isArray(raw.waypoints) ||
        raw.waypoints.length < 1 ||
        raw.waypoints.length > 64 ||
        !raw.waypoints.every(validPosition) ||
        ![raw.stepGameMs, raw.waypointWaitGameMs, raw.thinkGameMs, raw.minCommitGameMs].every(
          value => integer(value) && value >= 0 && value <= 600000,
        ) ||
        (raw.stepGameMs as number) % 8 !== 0 ||
        (raw.stepGameMs as number) < 80 ||
        (raw.thinkGameMs as number) < 80 ||
        !integer(raw.leash) ||
        raw.leash < 1 ||
        raw.leash > 32 ||
        typeof raw.switchMargin !== 'number' ||
        !Number.isFinite(raw.switchMargin) ||
        raw.switchMargin < 0 ||
        raw.switchMargin > 1
      )
        invalid('profile definition')
      const profile = clone(raw) as unknown as Profile,
        entity = objects.get(profile.objectId)
      if (
        (Object.hasOwn(raw, 'waypointArrivalRadius') &&
          (!integer(profile.waypointArrivalRadius) ||
            profile.waypointArrivalRadius < 0 ||
            profile.waypointArrivalRadius > 3)) ||
        (Object.hasOwn(raw, 'initialWaypointIndex') &&
          (!integer(profile.initialWaypointIndex) ||
            profile.initialWaypointIndex < 0 ||
            profile.initialWaypointIndex >= profile.waypoints.length))
      )
        invalid('waypoint arrival or initial index')
      if (Object.hasOwn(raw, 'companion')) {
        const companion = raw.companion
        if (
          !exactKeys(companion, ['ownerId', 'label', 'followDistance', 'commandRange']) ||
          typeof companion.ownerId !== 'string' ||
          !companion.ownerId.length ||
          companion.ownerId.length > 256 ||
          typeof companion.label !== 'string' ||
          !companion.label.trim() ||
          companion.label.length > 80 ||
          /[\x00-\x1f\x7f]/.test(companion.label) ||
          !integer(companion.followDistance) ||
          companion.followDistance < 1 ||
          companion.followDistance > 3 ||
          !integer(companion.commandRange) ||
          companion.commandRange < 1 ||
          companion.commandRange > 32 ||
          !this.registeredLeader(companion.ownerId)
        )
          invalid('companion definition')
      }
      if (Object.hasOwn(raw, 'perception')) {
        const perception = raw.perception
        if (
          !exactKeys(perception, ['targetIds', 'range', 'senseGameMs', 'lastSeenGameMs', 'investigateWaitGameMs']) ||
          !Array.isArray(perception.targetIds) ||
          perception.targetIds.length < 1 ||
          perception.targetIds.length > 8 ||
          perception.targetIds.some(
            id => typeof id !== 'string' || !id.length || id.length > 128 || !this.registeredLeader(id),
          ) ||
          new Set(perception.targetIds).size !== perception.targetIds.length ||
          !integer(perception.range) ||
          perception.range < 1 ||
          perception.range > 16 ||
          !integer(perception.senseGameMs) ||
          perception.senseGameMs < 80 ||
          perception.senseGameMs > 60000 ||
          !integer(perception.lastSeenGameMs) ||
          perception.lastSeenGameMs < 80 ||
          perception.lastSeenGameMs > 600000 ||
          !integer(perception.investigateWaitGameMs) ||
          perception.investigateWaitGameMs < 0 ||
          perception.investigateWaitGameMs > 600000 ||
          typeof isOpaque !== 'function'
        )
          invalid('perception definition or opacity provider')
      }
      if (Object.hasOwn(raw, 'combat')) {
        const policy = raw.combat
        const options = ['retreatAtHealthPercent', 'retaliateForGameMs'].filter(key => Object.hasOwn(policy ?? {}, key))
        if (
          !exactKeys(policy, ['targetId', ...options]) ||
          typeof policy.targetId !== 'string' ||
          !profile.perception?.targetIds.includes(policy.targetId) ||
          !this.combat?.available(profile.objectId)
        )
          invalid('combat capability or target')
        if (options.includes('retreatAtHealthPercent')) {
          const threshold = profile.combat?.retreatAtHealthPercent
          if (!integer(threshold) || threshold < 1 || threshold > 99 || typeof this.combat.healthPercent !== 'function')
            invalid('combat retreat threshold or health provider')
        }
        if (options.includes('retaliateForGameMs')) {
          const duration = profile.combat?.retaliateForGameMs
          if (
            !integer(duration) ||
            duration < 80 ||
            duration > 600000 ||
            typeof this.combat.lastHostileHitAtMs !== 'function'
          ) {
            invalid('combat retaliation duration or hostile impact provider')
          }
        }
      }
      if (
        !entity ||
        entity.map !== map ||
        entity.base.type !== 'Npc' ||
        !this.profileBound(entity, profile) ||
        entity.base.flags.hasAny(['Inventory', 'Destroyed']) ||
        distance(position(entity), profile.home) > 32
      )
        invalid('profile object')
      for (const [index, target] of [profile.home, ...profile.waypoints].entries()) {
        const tile = map.getTile(...target)
        if (
          !this.inBounds(target) ||
          !tile?.type ||
          (tile.blocked && (index === 0 || !profile.waypointArrivalRadius)) ||
          distance(target, profile.home) > profile.leash
        )
          invalid('profile destination')
      }
      ids.add(profile.id)
      this.agents.set(profile.objectId, {
        entity,
        profile,
        trees: trees(profile),
        evaluations: [],
        interruption: null,
        brain: {
          id: profile.objectId,
          location: position(entity),
          waypointIndex: profile.initialWaypointIndex ?? 0,
          selection: null,
          memory: createTreeMemory(),
          movement: null,
          pendingDoor: null,
          nextThinkMs: 0,
          blockedUntilMs: 0,
          fault: null,
          order: { kind: 'patrol' },
          followSearchOffset: 0,
          lastSeen: null,
          visible: false,
          nextSenseMs: 0,
          consumedGeneration: 0,
          sightingGeneration: 0,
        },
      })
    }
    for (const [objectId, dynamic] of this.dynamicCatalog) {
      if (dynamic.entity.map !== map) continue
      this.dynamicBindings.set(objectId, Object.freeze({ objectId, leaderId: null, state: 'unaffiliated' }))
      if (!this.agents.has(objectId)) {
        if (dynamic.entity.npc?.aiProfile !== undefined) invalid('dynamic follower conflicts with unbound source AI')
        const definition = dynamic.definition,
          profile: Profile = {
            id: 'engine:dynamic-follower',
            objectId,
            home: [...definition.home],
            waypoints: [[...definition.home]],
            stepGameMs: definition.stepGameMs,
            waypointWaitGameMs: 0,
            thinkGameMs: definition.thinkGameMs,
            leash: 1,
            switchMargin: definition.switchMargin,
            minCommitGameMs: definition.minCommitGameMs,
          }
        this.agents.set(objectId, {
          entity: dynamic.entity,
          profile,
          trees: trees(profile),
          evaluations: [],
          interruption: null,
          brain: {
            id: objectId,
            location: position(dynamic.entity),
            waypointIndex: 0,
            selection: null,
            memory: createTreeMemory(),
            movement: null,
            pendingDoor: null,
            nextThinkMs: 0,
            blockedUntilMs: 0,
            fault: null,
            order: { kind: 'patrol' },
            followSearchOffset: 0,
            lastSeen: null,
            visible: false,
            nextSenseMs: 0,
            consumedGeneration: 0,
            sightingGeneration: 0,
            ...(definition.policy === 'original-follow-v1'
              ? { originalFollow: this.initialOriginalState(dynamic.entity) }
              : {}),
          },
        })
      }
      if (dynamic.definition.policy === 'original-follow-v1') this.originalSpread(this.agents.get(objectId)!)
      if (
        dynamic.definition.policy === 'original-follow-v1' &&
        this.agents.get(objectId)!.profile.id !== 'engine:dynamic-follower'
      )
        invalid('original follower conflicts with an authored profile')
    }
    for (const entity of objects.values())
      if (entity.map === map && entity.npc?.aiProfile && !this.agents.has(entity.sourcePath))
        invalid('unbound profile object')
    for (const [id, profileId] of this.reviewedBindings)
      if (this.agents.get(id)?.profile.id !== profileId) invalid('unbound reviewed profile')
    this.agents = new Map([...this.agents].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    const admissions = new WeakMap<AuthorityEntity, () => void>(),
      manager = map.entityManager as unknown
    if (manager instanceof Manager)
      for (const actor of new Set(
        [...this.agents.values()]
          .map(agent => agent.entity)
          .concat([...this.dynamicCatalog.values()].map(row => row.entity)),
      )) {
        admissions.set(actor, activityAdmission(manager, actor))
      }
    activityAdmissions.set(this, admissions)
    const owner = new WeakRef(this),
      capture = AuthorityAi.prototype.captureActivity
    activityCapturers.set(this, actor => {
      const live = owner.deref()
      if (!live) invalid('AI activity owner expired')
      return capture.call(live, actor)
    })
    this.#planningMap = map
  }

  /** Read the accepted offset/art data paths without dispatching either live
   * method or any getter/provider. Server's genuine retained-map capsule is
   * still required to authenticate this owner and actual service absence. */
  capturePlanningOffsets(
    expectedMap: AuthorityMap,
    actors: readonly WeakRef<AuthorityEntity>[],
  ): AuthorityAiPlanningOffsets {
    planningCheck(this.#planningMap !== null && this.#planningMap === expectedMap, 'another or disposed world owner')
    planningCheck(
      Array.isArray(actors) &&
        !planningIsProxy(actors) &&
        planningPrototype(actors) === Array.prototype &&
        planningKeys(actors).length === actors.length + 1 &&
        actors.length <= 65536,
      'bounded dense weak actor roster required',
    )
    const raw = planningRawCreate()
    try {
      planningCheck(
        planningRawOwn(raw, this, 'map') === expectedMap && planningRawOwn(raw, this, 'disposed') === false,
        'AI map/lifetime DATA changed',
      )
      const agents = planningRawOwn(raw, this, 'agents')
      planningCheck(
        agents instanceof Map &&
          !planningIsProxy(agents) &&
          planningPrototype(agents) === Map.prototype &&
          planningRawField(raw, agents, 'get') === planningMapGet,
        'actual ordinary AI agent Map required',
      )
      planningRawMap(raw, agents)
      const rows: AuthorityAiPlanningOffsets['rows'][number][] = [],
        seen = new Set<AuthorityEntity>()
      for (let index = 0; index < actors.length; index++) {
        const cell = planningDescriptor(actors, String(index))
        planningCheck(cell && Object.hasOwn(cell, 'value'), 'own weak actor DATA required')
        const actor = planningLive(cell.value as WeakRef<AuthorityEntity>)
        planningCheck(
          actor && typeof actor === 'object' && !planningIsProxy(actor) && !planningHas.call(seen, actor),
          'live unique actor required',
        )
        planningAdd.call(seen, actor)
        const sourcePath = planningRawOwn(raw, actor, 'sourcePath')
        planningCheck(
          typeof sourcePath === 'string' &&
            sourcePath.length > 0 &&
            sourcePath.length <= 1024 &&
            planningRawOwn(raw, actor, 'map') === expectedMap,
          'actor source/world changed',
        )
        const agent = planningMapGet.call(agents, sourcePath) as Agent | undefined
        let offset: readonly [number, number] | null = null,
          currentAid: number | null = null
        if (agent !== undefined) {
          planningCheck(
            agent && typeof agent === 'object' && planningRawField(raw, agent, 'entity') === actor,
            'AI source key belongs to another actor',
          )
          const brain = planningRawField(raw, agent, 'brain')
          planningCheck(brain && typeof brain === 'object', 'AI brain DATA required')
          const follow = planningRawField(raw, brain, 'originalFollow')
          if (follow !== null && follow !== undefined) {
            planningCheck(typeof follow === 'object', 'AI originalFollow DATA required')
            const locomotion = planningRawField(raw, follow, 'locomotion')
            if (locomotion !== null && locomotion !== undefined) {
              planningCheck(typeof locomotion === 'object', 'AI locomotion DATA required')
              const source = planningRawField(raw, locomotion, 'screenOffset')
              if (source !== null && source !== undefined) {
                const pair = planningRawArray(raw, source)
                planningCheck(
                  pair.length === 2 &&
                    typeof pair[0] === 'number' &&
                    Number.isInteger(pair[0]) &&
                    pair[0] >= -0x80000000 &&
                    pair[0] <= 0x7fffffff &&
                    typeof pair[1] === 'number' &&
                    Number.isInteger(pair[1]) &&
                    pair[1] >= -0x80000000 &&
                    pair[1] <= 0x7fffffff,
                  'signed32 AI offset required',
                )
                offset = Object.freeze([pair[0], pair[1]]) as readonly [number, number]
              }
              const catalog = planningRawOwn(raw, this, 'dynamicCatalog')
              planningCheck(
                catalog instanceof Map &&
                  !planningIsProxy(catalog) &&
                  planningPrototype(catalog) === Map.prototype &&
                  planningRawField(raw, catalog, 'get') === planningMapGet,
                'actual follower catalog required',
              )
              planningRawMap(raw, catalog)
              const entry = planningMapGet.call(catalog, sourcePath),
                definition = entry && planningRawField(raw, entry, 'definition')
              planningCheck(
                definition &&
                  planningRawField(raw, entry, 'entity') === actor &&
                  planningRawField(raw, definition, 'policy') === 'original-follow-v1',
                'actual original follower definition required',
              )
              const profile = planningRawField(raw, definition, 'locomotion'),
                seed = planningRawField(raw, profile, 'standingAid')
              if (seed !== undefined) {
                const gait = planningRawField(raw, locomotion, 'mode'),
                  facing = planningRawField(raw, locomotion, 'direction'),
                  frame = planningRawField(raw, locomotion, 'frame')
                currentAid = originalLocomotionFrameAid(
                  seed as number,
                  gait as 'walk' | 'run' | null,
                  facing as OriginalDirection,
                  frame as number,
                )
                planningCheck(
                  (((seed as number) >>> 24) & 7) === planningRawField(raw, profile, 'bodyType'),
                  'source art/body mismatch',
                )
                if (gait !== null) {
                  const clip = planningRawField(raw, planningRawField(raw, profile, 'clips'), gait as string),
                    rotations = planningRawArray(raw, planningRawField(raw, clip, 'motions')),
                    frames = planningRawArray(raw, rotations[facing as number])
                  planningCheck((frame as number) < frames.length, 'source art frame exceeds admitted clip')
                }
              }
            }
          }
        }
        rows.push(Object.freeze({ actor: new WeakRef(actor), offset, currentAid }))
      }
      const cap = planningOffsetsCap(Object.freeze(rows))
      planningSet.call(planningOffsets, cap, {
        owner: new WeakRef(this),
        map: new WeakRef(expectedMap),
        raw,
        caps: new WeakRef(this.#planningCaps),
      })
      planningAdd.call(this.#planningCaps, cap)
      return cap
    } catch (error) {
      planningRawDispose(raw)
      throw error
    }
  }
  assertPlanningOffsets(cap: AuthorityAiPlanningOffsets, expectedMap: AuthorityMap): void {
    const state = planningGet.call(planningOffsets, cap) as PlanningOffsets | undefined
    planningCheck(
      state &&
        planningLive(state.owner) === this &&
        planningLive(state.map) === expectedMap &&
        this.#planningMap === expectedMap,
      'foreign or expired AI offset image',
    )
    planningRawAssert(state.raw)
  }
  #releasePlanningOffsets(): void {
    planningEach.call(this.#planningCaps, (cap: object) => releasePlanningOffsets(cap as AuthorityAiPlanningOffsets))
  }
  private captureActivity(actor: AuthorityEntity): AuthorityAiActivity {
    const manager = this.map.entityManager as unknown
    if (this.disposed || !(manager instanceof Manager) || actor.map !== this.map || actor.base.type !== 'Npc')
      invalid('current genuine AI actor world required')
    const lease = captureActivityAllocation.call(manager, actor as unknown as Entity),
      id = actor.id,
      sourcePath = actor.sourcePath,
      prototype = actor.base.prototype,
      canonical = manager.prototypes.get(String(prototype)),
      agent = this.agents.get(sourcePath),
      boundProfile = actor.npc?.aiProfile,
      managed = !!agent,
      // Runtime-born allocations need not have loader documents. Only the
      // positive managed admission depends on that provenance; an unmanaged
      // observation proves absence plus the current registered allocation.
      source = managed ? activityDocumentIdentity.call(manager, actor as unknown as Entity) : null
    const admission = activityAdmissions.get(this)?.get(actor)
    if (!canonical || (agent && (agent.entity !== actor || !this.registeredAgent(agent) || !admission)))
      invalid('AI activity allocation/profile differs')
    if (
      !agent &&
      (boundProfile !== undefined || this.reviewedBindings.has(sourcePath) || this.dynamicCatalog.has(sourcePath))
    )
      invalid('unmanaged AI activity has a declared profile')
    if (agent) admission!()
    const owner = new WeakRef(this),
      target = new WeakRef(actor),
      world = new WeakRef(this.map),
      managerRef = new WeakRef(manager),
      registry = new WeakRef(manager.entities),
      canonicalRef = new WeakRef(canonical),
      base = new WeakRef(actor.base),
      npc = actor.npc && new WeakRef(actor.npc),
      critter = actor.critter && new WeakRef(actor.critter),
      visual = actor.visual && new WeakRef(actor.visual),
      spell = actor.spell && new WeakRef(actor.spell),
      entityPrototype = actor as unknown as Entity,
      alias = entityPrototype.prototype && new WeakRef(entityPrototype.prototype),
      basePrototype = Reflect.get(actor.base, '_prototype') as object | undefined,
      npcPrototype = actor.npc && (Reflect.get(actor.npc, '_prototype') as object | undefined),
      critterPrototype = actor.critter && (Reflect.get(actor.critter, '_prototype') as object | undefined),
      baseAlias = basePrototype && new WeakRef(basePrototype),
      npcAlias = npcPrototype && new WeakRef(npcPrototype),
      critterAlias = critterPrototype && new WeakRef(critterPrototype),
      agents = new WeakRef(this.agents),
      selected = agent && new WeakRef(agent),
      brain = agent && new WeakRef(agent.brain),
      revision = this.revision,
      clock = this.clockMs,
      pose = position(actor),
      signature = activityFingerprint(agent ? [agent.profile, agent.brain] : null)
    const point = (p: Position): Readonly<Position> => Object.freeze([...p]) as unknown as Readonly<Position>
    const b = agent?.brain,
      p = agent?.profile
    const reading: AuthorityAiActivityReading = Object.freeze({
      managed: !!agent,
      clockMs: clock,
      location: point(pose),
      home: p ? point(p.home) : null,
      leash: p?.leash ?? null,
      combatTargetId: p?.combat?.targetId ?? null,
      movement: b?.movement
        ? Object.freeze({ from: point(b.movement.from), to: point(b.movement.to), startedAtMs: b.movement.startedAtMs })
        : null,
      pendingDoor: !!b?.pendingDoor,
      selection: b?.selection
        ? Object.freeze({
            intentId: b.selection.intentId,
            targetKey: b.selection.targetKey,
            target: point(AuthorityAi.prototype.target.call(this, agent!, b)),
          })
        : null,
      order: b?.order.kind ?? null,
      visible: b?.visible ?? false,
      lastSeen: b?.lastSeen
        ? Object.freeze({
            targetId: b.lastSeen.targetId,
            position: point(b.lastSeen.position),
            seenAtMs: b.lastSeen.seenAtMs,
            expiresAtMs: b.lastSeen.expiresAtMs,
          })
        : null,
      fault: b?.fault ?? null,
      originalFollowActive: !!b?.originalFollow?.active,
    })
    const review = (): AuthorityAiActivityReading => {
      const live = owner.deref(),
        entity = target.deref(),
        map = world.deref(),
        manager = managerRef.deref()
      if (
        !live ||
        live.disposed ||
        !entity ||
        !map ||
        !manager ||
        live.map !== map ||
        map.entityManager !== (manager as unknown) ||
        manager.entities !== registry.deref() ||
        !lease.isCurrent() ||
        entity.id !== id ||
        entity.sourcePath !== sourcePath ||
        entity.map !== map ||
        entity.base !== base.deref() ||
        entity.npc !== npc?.deref() ||
        entity.critter !== critter?.deref() ||
        entity.visual !== visual?.deref() ||
        entity.spell !== spell?.deref() ||
        entity.base.type !== 'Npc' ||
        entity.base.prototype !== prototype ||
        entity.npc?.aiProfile !== boundProfile ||
        manager.prototypes.get(String(prototype)) !== canonicalRef.deref() ||
        (entity as unknown as Entity).prototype !== alias?.deref() ||
        Reflect.get(entity.base, '_prototype') !== baseAlias?.deref() ||
        (entity.npc && Reflect.get(entity.npc, '_prototype') !== npcAlias?.deref()) ||
        (entity.critter && Reflect.get(entity.critter, '_prototype') !== critterAlias?.deref()) ||
        (managed && activityDocumentIdentity.call(manager, entity as unknown as Entity) !== source) ||
        !samePosition(position(entity), pose) ||
        live.agents !== agents.deref() ||
        live.revision !== revision ||
        live.clockMs !== clock
      )
        invalid('AI activity receipt became stale')
      const current = live.agents.get(sourcePath)
      if (
        current !== selected?.deref() ||
        (current &&
          (current.entity !== entity || current.brain !== brain?.deref() || !live.registeredAgent(current))) ||
        activityFingerprint(current ? [current.profile, current.brain] : null) !== signature
      )
        invalid('AI activity state/profile changed')
      if (
        !current &&
        (entity.npc?.aiProfile !== undefined ||
          live.reviewedBindings.has(sourcePath) ||
          live.dynamicCatalog.has(sourcePath))
      )
        invalid('unmanaged AI activity acquired a profile')
      if (current) admission!()
      return reading
    }
    review()
    const receipt = Object.freeze({ profile: 'authority-ai-activity-v1' }) as AuthorityAiActivity
    activityReaders.set(receipt, {
      owner,
      read: review,
      originalFollowMainGoal: !!(b?.originalFollow?.active || b?.originalFollow?.pending),
    })
    return receipt
  }
  private inBounds(value: Position) {
    return value[0] >= 0 && value[1] >= 0 && value[0] < this.map.width * 64 && value[1] < this.map.height * 64
  }
  private registeredLeader(id: string): AuthorityEntity | null {
    const leader = this.leaders.get(id)
    return leader &&
      this.map.entityManager.entities.get(id) === leader &&
      leader.id === id &&
      leader.base.type === 'Pc' &&
      sameAuthorityWorld(this.map, leader.map)
      ? leader
      : null
  }
  private availableLeader(agent: Agent): AuthorityEntity | null {
    const companion = this.companion(agent),
      leader = companion && this.registeredLeader(companion.ownerId)
    return leader &&
      leader.map === this.map &&
      !leader.base.flags.hasAny(['Inventory', 'Destroyed']) &&
      !(leader.scriptOff ?? leader.base.flags.has('Off'))
      ? leader
      : null
  }
  private perceptionTarget(agent: Agent, id: string): AuthorityEntity | null {
    const target = agent.profile.perception?.targetIds.includes(id) && this.registeredLeader(id)
    return target &&
      target.map === this.map &&
      !target.base.flags.hasAny(['Inventory', 'Destroyed']) &&
      !(target.scriptOff ?? target.base.flags.has('Off')) &&
      (!agent.profile.combat || this.combat?.available(id))
      ? target
      : null
  }
  private sense(agent: Agent, brain: Brain, nowMs: number): void {
    const perception = agent.profile.perception!
    let observation: { targetId: string; position: Position } | null = null
    for (const targetId of perception.targetIds) {
      const target = this.perceptionTarget(agent, targetId)
      if (!target) continue
      const targetPosition = position(target)
      if (
        validPosition(targetPosition) &&
        this.inBounds(targetPosition) &&
        distance(brain.location, targetPosition) <= perception.range &&
        hasTileLineOfSight(brain.location, targetPosition, this.isOpaque!)
      ) {
        observation = { targetId, position: targetPosition }
        break
      }
    }
    brain.nextSenseMs = nowMs + perception.senseGameMs
    brain.visible = observation !== null
    if (!observation) return
    const unchanged =
      brain.lastSeen?.targetId === observation.targetId && samePosition(brain.lastSeen.position, observation.position)
    if (!unchanged) {
      if (!Number.isSafeInteger(brain.sightingGeneration + 1)) invalid('sighting generation overflow')
      brain.sightingGeneration++
    }
    brain.lastSeen = {
      ...observation,
      seenAtMs: nowMs,
      expiresAtMs: nowMs + perception.lastSeenGameMs,
      generation: brain.sightingGeneration,
    }
  }
  private profileBound(entity: AuthorityEntity, profile: Profile): boolean {
    const dynamic = this.dynamicCatalog.get(profile.objectId)
    if (profile.id === 'engine:dynamic-follower')
      return !!dynamic && dynamic.entity === entity && !!entity.npc && entity.npc.aiProfile === undefined
    const component = entity.npc?.aiProfile,
      reviewed = this.reviewedBindings.get(profile.objectId)
    return (
      !!entity.npc &&
      (component === profile.id || reviewed === profile.id) &&
      (component === undefined || component === profile.id) &&
      (reviewed === undefined || reviewed === profile.id)
    )
  }
  private registeredAgent(agent: Agent): boolean {
    const entity = agent.entity
    return (
      !this.disposed &&
      this.map.entityManager.entities.get(entity.id) === entity &&
      entity.sourcePath === agent.brain.id &&
      entity.map === this.map &&
      entity.base.type === 'Npc' &&
      this.profileBound(entity, agent.profile)
    )
  }
  private unavailableReason(agent: Agent): string | null {
    if (agent.brain.fault !== null) return 'The companion AI is halted'
    if (
      !this.registeredAgent(agent) ||
      agent.entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
      (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off'))
    )
      return 'The companion is unavailable'
    if (!this.availableLeader(agent)) return 'The companion leader is unavailable'
    return null
  }
  companionCandidates(actorId: string): CompanionCandidate[] {
    return [...this.agents.values()]
      .filter(
        agent =>
          this.companion(agent)?.ownerId === actorId &&
          (!this.dynamicCatalog.has(agent.brain.id) || this.dynamicBindings.get(agent.brain.id)?.state === 'following'),
      )
      .map(agent => {
        const companion = this.companion(agent)!,
          reason =
            this.unavailableReason(agent) ??
            (this.dynamicCatalog.has(agent.brain.id) ? 'Speak to this follower to give orders' : null)
        return {
          id: agent.brain.id,
          label: companion.label,
          ownerId: companion.ownerId,
          order: agent.brain.order.kind,
          location: [...agent.brain.location],
          commandRange: companion.commandRange,
          available: reason === null,
          reason,
        }
      })
  }
  /** The server validates role, fresh state, command range and script/dialogue gates first. */
  issueOrder(objectId: string, actorId: string, kind: CompanionOrderKind): Outcome<{ changed: boolean }> {
    const agent = this.agents.get(objectId),
      companion = agent && this.companion(agent)
    if (!agent || !companion) return failure('UNKNOWN_COMPANION', 'This NPC does not accept companion orders')
    if (companion.ownerId !== actorId) return failure('FORBIDDEN', "Only this companion's leader can give orders")
    if (this.dynamicCatalog.has(objectId))
      return failure('PARTY_TRANSITION_REQUIRED', 'Speak to this follower to give orders')
    if (!['patrol', 'follow', 'wait'].includes(kind)) return failure('INVALID_COMMAND', 'Unknown companion order')
    const reason = this.unavailableReason(agent)
    if (reason) return failure('COMPANION_UNAVAILABLE', reason)
    if (agent.brain.order.kind === kind) return { changed: false }
    this.cancel(objectId, `order:${kind}`)
    const brain = clone(agent.brain)
    brain.order = kind === 'patrol' ? { kind: 'patrol' } : { kind, leaderId: actorId }
    brain.blockedUntilMs = 0
    brain.nextThinkMs = this.clockMs
    brain.followSearchOffset = 0
    if (agent.profile.perception && kind === 'patrol') brain.nextSenseMs = this.clockMs
    agent.brain = brain
    this.revision++
    return { changed: true }
  }
  private companion(agent: Agent, bindings = this.dynamicBindings): Profile['companion'] {
    const dynamic = this.dynamicCatalog.get(agent.brain.id)
    if (!dynamic) return agent.profile.companion
    const binding = bindings.get(agent.brain.id)
    return binding?.leaderId
      ? {
          ownerId: binding.leaderId,
          label: dynamic.definition.label,
          followDistance:
            dynamic.definition.policy === 'original-follow-v1'
              ? originalFollowerNearRange(this.originalSpread(agent))
              : dynamic.definition.followDistance,
          commandRange: dynamic.definition.commandRange,
        }
      : undefined
  }
  private original(agent: Agent): boolean {
    return this.dynamicCatalog.get(agent.brain.id)?.definition.policy === 'original-follow-v1'
  }
  private originalSpread(agent: Agent): boolean {
    const flags = (agent.entity.npc as { flags?: { has(flag: string): boolean } } | undefined)?.flags
    if (!flags || typeof flags.has !== 'function') invalid('original follower requires source NPC flags')
    return flags.has('AiSpreadOut')
  }
  private snapshotVersion(): 4 | 5 | 6 | 7 {
    if (this.#followerRuntime) return 7
    return [...this.dynamicCatalog.values()].some(row => row.definition.policy === 'original-follow-v1')
      ? 6
      : this.dynamicCatalog.size
        ? 5
        : 4
  }
  private originalNear(agent: Agent, brain: Brain, leader: AuthorityEntity, canRun: (id: string) => boolean): boolean {
    const range = brain.originalFollow?.active?.nearRange
    if (range !== 2 && range !== 5) return false
    const target = position(leader),
      separation = originalFollowerDistance(brain.location, target)
    if (separation > range) return false
    const before = agent.brain,
      beforeLocation = position(agent.entity)
    const probe = this.originalFollowerServices!.nearProbe(
      agent.entity,
      leader,
      originalFollowerDirection(brain.location, target),
      brain.location,
    )
    if (
      agent.brain !== before ||
      !this.registeredAgent(agent) ||
      !samePosition(position(agent.entity), beforeLocation) ||
      agent.entity.base.flags.hasAny(['Inventory', 'Destroyed', 'DontDraw']) ||
      (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off')) ||
      !canRun(brain.id)
    )
      throw ORIGINAL_PROBE_INTERRUPTED
    if (
      !probe ||
      typeof probe.targetBlocked !== 'boolean' ||
      !integer(probe.cost) ||
      probe.cost < 0 ||
      typeof probe.blockerPresent !== 'boolean' ||
      !integer(probe.blockerType) ||
      probe.blockerType < -1 ||
      probe.blockerType > 17
    )
      invalid('original follower Near probe')
    return originalFollowerNear(separation, range, probe)
  }
  private prepareOriginalGoal(agent: Agent, brain: Brain, nowMs: number, canRun: (id: string) => boolean): void {
    const source = brain.originalFollow!,
      leader = this.availableLeader(agent)
    if (!leader) return
    if (source.pending) {
      if (nowMs < source.pending.eligibleAtMs) return
      if (source.pending.leaderId !== leader.id) {
        source.pending = null
        source.lastOutcome = 'schedule-failed'
      } else {
        source.active = createOriginalFollowerGoal('spread-out', leader.id, source.pending.requestId)
        source.pending = null
        brain.nextThinkMs = nowMs
      }
    }
    if (
      !this.#followerRuntime &&
      !source.active &&
      !source.pending &&
      originalFollowerDistance(brain.location, position(leader)) >
        originalFollowerActivationRange(this.originalSpread(agent))
    ) {
      source.active = createOriginalFollowerGoal('follow', leader.id)
      source.active.retryAtMs = nowMs + ORIGINAL_FOLLOW_INITIAL_GAME_MS
      brain.nextThinkMs = nowMs
    }
    const goal = source.active
    if (!goal) return
    if (goal.leaderId !== leader.id) {
      Object.assign(source, cancelOriginalFollowerState(source))
      return
    }
    if (goal.phase === 'near-wait') {
      if (nowMs < goal.retryAtMs) return
      goal.phase = 'initialize'
      goal.nearRange = null
      goal.retryAtMs = 0
    }
    if (goal.phase !== 'initialize' || nowMs < goal.retryAtMs) return
    goal.retryAtMs = 0
    goal.nearRange = originalFollowerNearRange(this.originalSpread(agent))
    goal.searchOffset = 0
    const separation = originalFollowerDistance(brain.location, position(leader))
    if (goal.kind === 'spread-out' && separation < (goal.nearRange === 5 ? 3 : 1)) {
      goal.phase = 'separate'
      goal.target = originalFollowerSeparationTarget(position(leader), brain.location, goal.nearRange)
      goal.requestedMode = 'walk'
    } else if (this.originalNear(agent, brain, leader, canRun)) {
      goal.phase = 'near-wait'
      goal.retryAtMs = nowMs + ORIGINAL_FOLLOW_RETRY_GAME_MS
    } else {
      goal.phase = 'approach'
      goal.requestedMode = originalFollowerMode(separation, goal.nearRange)
    }
    brain.nextThinkMs = nowMs
  }
  /** The world follower runtime owns acquisition cadence. Animation and its
   * accepted child continue on normal ticks; no source goal is fabricated by
   * a timer or a snapshot reader. One genuine runtime may bind each service. */
  bindOriginalFollowerRuntime(owner: AuthorityOriginalFollowerAi): void {
    const { assertAuthorityOriginalFollowerAiBinding } =
      require('./AuthorityOriginalFollowerAi') as typeof import('./AuthorityOriginalFollowerAi')
    if (!this.#planningMap || this.#followerRuntime) invalid('follower runtime is already bound or disposed')
    assertAuthorityOriginalFollowerAiBinding(owner, this, this.#planningMap)
    this.#followerRuntime = owner
  }
  unbindOriginalFollowerRuntime(owner: AuthorityOriginalFollowerAi): void {
    if (this.#followerRuntime !== owner) invalid('foreign follower runtime teardown')
    this.#followerRuntime = null
  }
  readOriginalFollowerRuntime(
    owner: AuthorityOriginalFollowerAi,
    id: string,
  ): Readonly<{ actor: AuthorityEntity; state: PartyMemberState; leaderId: string | null; mainGoal: boolean }> {
    const { assertAuthorityOriginalFollowerAiBinding } =
      require('./AuthorityOriginalFollowerAi') as typeof import('./AuthorityOriginalFollowerAi')
    if (!this.#planningMap || this.#followerRuntime !== owner || this.disposed)
      invalid('foreign or disposed follower runtime')
    assertAuthorityOriginalFollowerAiBinding(owner, this, this.#planningMap)
    const agent = this.agents.get(id),
      binding = this.dynamicBindings.get(id),
      definition = this.dynamicCatalog.get(id)
    if (
      !agent ||
      !binding ||
      !definition ||
      definition.entity !== agent.entity ||
      definition.definition.policy !== 'original-follow-v1' ||
      agent.profile.id !== 'engine:dynamic-follower' ||
      !this.registeredAgent(agent) ||
      !agent.brain.originalFollow
    )
      invalid('current original follower allocation required')
    return Object.freeze({
      actor: agent.entity,
      state: binding.state,
      leaderId: binding.leaderId,
      mainGoal: !!(agent.brain.originalFollow.active || agent.brain.originalFollow.pending),
    })
  }
  /** Native4346A0 acquisition only. No Near probe, portal callback, frame or
   * movement occurs in this ScriptDraft. Its caller queries the real candidate
   * main goal after this request, and commits it with loyalty/timer effects. */
  prepareOriginalFollowerRuntimeRequest(
    owner: AuthorityOriginalFollowerAi,
    id: string,
    clockMs: number,
  ): PreparedOriginalFollowerAiRequest {
    const view = this.readOriginalFollowerRuntime(owner, id),
      agent = this.agents.get(id)!,
      before = agent.brain,
      binding = this.dynamicBindings.get(id)!,
      leader = this.availableLeader(agent),
      generation = this.revision
    if (
      view.state !== 'following' ||
      !leader ||
      !integer(clockMs) ||
      clockMs !== this.clockMs ||
      before.fault !== null ||
      before.movement ||
      (!view.mainGoal && before.pendingDoor) ||
      agent.entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
      (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off'))
    )
      invalid('follower request requires its available current runtime')
    let after = before
    if (
      !view.mainGoal &&
      originalFollowerDistance(before.location, position(leader)) >
        originalFollowerActivationRange(this.originalSpread(agent))
    ) {
      after = clone(before)
      after.originalFollow!.active = createOriginalFollowerGoal('follow', leader.id)
      after.originalFollow!.active!.retryAtMs = clockMs + ORIGINAL_FOLLOW_INITIAL_GAME_MS
      after.nextThinkMs = clockMs
      after.selection = null
      after.memory = createTreeMemory()
    }
    const changed = after !== before,
      mainGoal = !!(after.originalFollow!.active || after.originalFollow!.pending)
    let applied = false,
      closed = false
    const current = (expected: Brain) => {
      this.readOriginalFollowerRuntime(owner, id)
      if (
        this.revision !== generation ||
        this.agents.get(id) !== agent ||
        agent.brain !== expected ||
        this.dynamicBindings.get(id) !== binding ||
        this.clockMs !== clockMs ||
        this.availableLeader(agent) !== leader ||
        !samePosition(position(agent.entity), expected.location)
      )
        invalid('superseded follower request')
    }
    return Object.freeze({
      actor: agent.entity,
      leader,
      mainGoal,
      changed,
      apply: () => {
        if (closed || applied) invalid('replayed follower request')
        current(before)
        if (changed) agent.brain = after
        applied = true
      },
      rollback: () => {
        if (!applied) return
        if (changed) {
          current(after)
          agent.brain = before
        }
        applied = false
        closed = true
      },
      publish: () => {
        closed = true
      },
      discard: () => {
        closed = true
      },
    })
  }
  /** A draft-owned cleanup candidate for the actual accepted Follow task.
   * Preparation cannot mutate the live brain, portal or physical placement. */
  prepareOriginalFollowerDialogueInterruption(
    owner: AuthorityOriginalFollowerAi,
    id: string,
  ): OriginalFollowerDialogueInterruption {
    const view = this.readOriginalFollowerRuntime(owner, id),
      agent = this.agents.get(id)!,
      before = agent.brain,
      receipt = captureAuthorityAiActivity(this, view.actor),
      activity = readAuthorityAiActivity(receipt, this)
    if (!view.mainGoal || activity.movement || activity.combatTargetId || activity.fault)
      invalid('follower dialogue requires its genuine peaceful Follow goal')
    if (before.pendingDoor) {
      const pending = before.pendingDoor,
        goal = before.originalFollow!.active,
        selection = before.selection,
        next = goal?.path?.[goal.pathIndex + 1]
      if (this.#doorActionActor !== null) invalid('follower dialogue cannot interrupt an in-flight door action')
      if (
        !goal ||
        goal.steering ||
        !next ||
        !samePosition(next, pending.location) ||
        Math.abs(before.location[0] - next[0]) + Math.abs(before.location[1] - next[1]) !== 1 ||
        selection?.intentId !== 'original-follow' ||
        pending.intentId !== selection.intentId ||
        pending.targetKey !== selection.targetKey ||
        !Object.hasOwn(before.memory.active, 'original-follow.move')
      )
        invalid('follower dialogue requires its actual waiting door child')
    }
    const after = clone(before)
    //430F20 restores Stand/frame0; it does not center or relocate the actor.
    //This hybrid owner cancels its actual accepted child/path and keeps the
    //last committed physical offset, rather than inventing a common slot.
    after.originalFollow = {
      ...cancelOriginalFollowerState(before.originalFollow!),
      locomotion: stopOriginalLocomotion(before.originalFollow!.locomotion!),
    }
    after.selection = null
    after.memory = createTreeMemory()
    after.movement = null
    after.pendingDoor = null
    after.nextThinkMs = this.clockMs
    after.blockedUntilMs = 0
    const word = originalLocomotionCurrentAid(
      after.originalFollow!.locomotion!,
      this.clockMs,
      this.originalProfile(agent),
    )
    if (word === null) invalid('follower dialogue cleanup requires its actual source AID')
    const cap = Object.freeze({}) as OriginalFollowerDialogueInterruption
    followerDialogueInterruptions.set(
      cap,
      Object.freeze({
        service: this,
        id,
        before,
        after,
        word,
        assertCurrent: () => {
          const current = this.readOriginalFollowerRuntime(owner, id)
          readAuthorityAiActivity(receipt, this)
          if (
            current.actor !== view.actor ||
            agent.brain !== before ||
            (before.pendingDoor && this.#doorActionActor !== null)
          )
            invalid('stale follower dialogue cleanup')
        },
      }),
    )
    return cap
  }
  /** The genuine follower/native-turn adapter changes only the accepted idle
   * facing. The existing brain remains the single public pose/word source.
   * No movement, binding, clock, original Visual or position is replaced. */
  prepareOriginalFollowerRotation(
    owner: AuthorityOriginalFollowerAi,
    id: string,
    beforeWord: number,
    afterWord: number,
    interruption?: OriginalFollowerDialogueInterruption,
  ): PreparedOriginalFollowerRotation {
    ;(
      require('./AuthorityOriginalFollowerAi') as typeof import('./AuthorityOriginalFollowerAi')
    ).assertAuthorityOriginalFollowerRotationClaim(owner, this, id, beforeWord, afterWord)
    const view = this.readOriginalFollowerRuntime(owner, id),
      agent = this.agents.get(id)!,
      before = agent.brain,
      binding = this.dynamicBindings.get(id),
      revision = this.revision,
      cleanup = interruption ? followerDialogueInterruptions.get(interruption) : undefined
    if (interruption) readOriginalFollowerDialogueInterruption(interruption, this, id)
    const base = cleanup?.after ?? before,
      locomotion = base.originalFollow!.locomotion
    if (
      (!cleanup && view.mainGoal) ||
      base.movement ||
      base.pendingDoor ||
      !locomotion ||
      locomotion.mode !== null ||
      base.fault ||
      beforeWord !== (cleanup?.word ?? this.originalCurrentAid(id)) ||
      !Number.isInteger(afterWord) ||
      afterWord < 0 ||
      afterWord > 0xffffffff ||
      (beforeWord & ~0x3800) >>> 0 !== (afterWord & ~0x3800) >>> 0
    )
      invalid('idle follower rotation prefix')
    if (!Number.isSafeInteger(revision + 2)) invalid('follower rotation revision overflow')
    const after = clone(base)
    after.originalFollow!.locomotion = { ...locomotion, direction: ((afterWord >>> 11) & 7) as OriginalDirection }
    let phase: 'prepared' | 'applied' | 'undone' | 'closed' = 'prepared',
      appliedRevision = -1
    const current = (brain: Brain, expected: number) => {
      this.readOriginalFollowerRuntime(owner, id)
      if (
        this.agents.get(id) !== agent ||
        agent.brain !== brain ||
        this.dynamicBindings.get(id) !== binding ||
        this.revision !== expected ||
        !samePosition(position(view.actor), brain.location)
      )
        invalid('stale follower rotation')
    }
    const prepared = Object.freeze({
      apply: () => {
        if (phase !== 'prepared' || cleanup) invalid('follower rotation requires its compound cleanup owner')
        current(before, revision)
        agent.brain = after
        this.revision++
        appliedRevision = this.revision
        phase = 'applied'
      },
      rollback: () => {
        if (phase === 'prepared' || phase === 'undone') return
        if (phase !== 'applied') invalid('closed follower rotation rollback')
        current(after, appliedRevision)
        agent.brain = before
        this.revision++
        phase = 'undone'
      },
      publish: () => {
        if (phase !== 'applied') invalid('unapplied follower rotation publication')
        current(after, appliedRevision)
        phase = 'closed'
      },
      discard: () => {
        if (phase === 'closed') return
        if (phase === 'applied') invalid('undo follower rotation before discard')
        phase = 'closed'
      },
    })
    followerRotations.set(
      prepared,
      Object.freeze({
        service: this,
        id,
        beforeWord,
        afterWord,
        assertCurrent: () => {
          if (phase !== 'prepared') invalid('closed or applied compound follower rotation')
          current(before, revision)
        },
      }),
    )
    return prepared
  }
  private initialOriginalState(entity: AuthorityEntity): OriginalFollowerState {
    const visual = entity.visual?.getCurrent(),
      stage = visual?.stage
    const direction =
      entity.visual === undefined
        ? 3
        : typeof stage === 'string'
          ? ORIGINAL_ART_DIRECTIONS.indexOf(stage as (typeof ORIGINAL_ART_DIRECTIONS)[number])
          : -1
    if (direction < 0 || direction > 7) invalid('original follower initial ART direction')
    const offset = entity.base.offset === undefined ? [0, 0] : [entity.base.offset?.x, entity.base.offset?.y]
    if (!offset.every(value => integer(value) && value >= -2147483648 && value <= 2147483647))
      invalid('original follower initial screen offset')
    return {
      ...createOriginalFollowerState(),
      locomotion: createOriginalLocomotionState(direction as OriginalDirection, offset as Position),
    }
  }
  private originalProfile(agent: Agent): OriginalLocomotionProfile {
    const definition = this.dynamicCatalog.get(agent.brain.id)?.definition
    if (!definition || definition.policy !== 'original-follow-v1') invalid('original follower locomotion catalog')
    return definition.locomotion
  }
  private cancelOriginal(value: OriginalFollowerState, resetPose = false): OriginalFollowerState {
    return {
      ...cancelOriginalFollowerState(value),
      locomotion:
        resetPose || value.locomotion!.mode !== null
          ? finishOriginalLocomotion(value.locomotion!)
          : stopOriginalLocomotion(value.locomotion!),
    }
  }
  private brainOffset(actor: AuthorityEntity, brain: Brain): readonly [number, number] {
    // Older owned AI adapters have no physical offset field. Their existing
    // modern zero policy is plan data only; an admitted source journal must
    // authenticate the real offset before applying any operation.
    return brain.originalFollow?.locomotion?.screenOffset ?? [actor.base.offset?.x ?? 0, actor.base.offset?.y ?? 0]
  }
  private recordMovement(
    actor: AuthorityEntity,
    brain: Brain,
    location: readonly [number, number],
    offset: readonly [number, number],
    reason: AuthoritySpatialMove['reason'],
  ): void {
    let operations = this.movementPlans.get(brain)
    if (!operations) {
      operations = []
      this.movementPlans.set(brain, operations)
    }
    operations.push(
      copyAuthoritySpatialMove({
        actor,
        from: { map: this.map, location: brain.location, offset: this.brainOffset(actor, brain) },
        to: { map: this.map, location, offset },
        reason,
      }),
    )
  }
  private finishOriginal(agent: Agent, brain: Brain): void {
    this.recordMovement(agent.entity, brain, brain.location, [0, 0], 'original-center')
    brain.originalFollow!.locomotion = finishOriginalLocomotion(brain.originalFollow!.locomotion!)
  }
  private cancelOriginalBrain(agent: Agent, brain: Brain, resetPose = false): void {
    if (resetPose || brain.originalFollow!.locomotion!.mode !== null)
      this.recordMovement(agent.entity, brain, brain.location, [0, 0], 'original-center')
    brain.originalFollow = this.cancelOriginal(brain.originalFollow!, resetPose)
  }
  private movementOperations(brains: Iterable<Brain>): readonly AuthoritySpatialMove[] {
    return Object.freeze([...brains].flatMap(brain => this.movementPlans.get(brain) ?? []))
  }
  /** Physical state and the source-offset reader become current before the
   * prepared link journal applies. Undo the journal while those same values
   * remain installed, then rewind the brain and occupancy. */
  private commitBrain(agent: Agent, before: Brain, brain: Brain, placement?: Transaction): void {
    const operations = this.movementOperations([brain])
    this.movementPlans.delete(brain)
    const pending = operations.length ? this.prepareMovement?.(operations) : undefined
    let physicalApplied = false,
      brainApplied = false,
      journalStarted = false,
      journalApplied = false
    const current = () => {
      if (
        this.disposed ||
        this.agents.get(before.id) !== agent ||
        agent.brain !== before ||
        !this.registeredAgent(agent)
      )
        invalid('stale spatial brain commit')
    }
    try {
      current()
      pending?.preflightApply()
      current()
      placement?.apply()
      physicalApplied = !!placement
      agent.brain = brain
      brainApplied = true
      if (pending) {
        journalStarted = true
        pending.apply()
        journalApplied = true
      }
    } catch (error) {
      let failure = error,
        cleanupFailed = false
      try {
        if (journalStarted) {
          if (journalApplied) pending!.preflightRollback()
          pending!.rollback()
        }
        if (brainApplied) {
          if (agent.brain !== brain) invalid('spatial brain rollback was superseded')
          agent.brain = before
        }
        if (physicalApplied) placement!.rollback()
      } catch (cleanup) {
        cleanupFailed = true
        failure = new AggregateError([error, cleanup], 'AI spatial commit and rollback failed')
      }
      try {
        pending?.discard()
      } catch (cleanup) {
        cleanupFailed = true
        failure = new AggregateError([failure, cleanup], 'AI spatial failure cleanup failed')
      }
      if (cleanupFailed && brainApplied && agent.brain === brain && this.agents.get(brain.id) === agent) {
        // The failed undo is a physical barrier. Keep its accepted pose/offset
        // and stop this exact installed brain without requesting another move.
        // A genuinely superseding callback brain remains its owner's state.
        const halted: Brain = {
          ...brain,
          selection: null,
          memory: createTreeMemory(),
          movement: null,
          pendingDoor: null,
          ...(brain.originalFollow
            ? {
                originalFollow: {
                  ...cancelOriginalFollowerState(brain.originalFollow),
                  locomotion: stopOriginalLocomotion(brain.originalFollow.locomotion!),
                },
              }
            : {}),
          fault: spatialFailureText(failure),
        }
        agent.brain = halted
        agent.interruption = 'fault'
        this.retainedSpatialFailures.set(failure as AggregateError, halted)
      }
      throw failure
    }
    if (pending) {
      // The commit already owns physical state. Delivery/cleanup faults cannot
      // turn it back into an uncommitted route or replay its move operations.
      try {
        pending.publish()
      } catch (error) {
        console.error('AI spatial publication failed:', error instanceof Error ? error.message : String(error))
      }
      try {
        pending.discard()
      } catch (error) {
        console.error('AI spatial cleanup failed:', error instanceof Error ? error.message : String(error))
      }
    }
  }
  /** Only the next accepted native frame owns a crossing reservation. An ART
   * cycle average or a center-to-center segment would reserve the wrong tile. */
  private originalCrossings(agent: Agent, brain: Brain): readonly { from: Position; to: Position }[] {
    const state = brain.originalFollow?.locomotion
    if (!state?.mode || state.segmentTarget === null) return []
    return advanceOriginalLocomotionFrame(
      state,
      brain.location,
      Math.max(this.clockMs, state.dueGameMs!),
      this.originalProfile(agent),
    ).transitions.map(row => ({ from: [...row.from] as Position, to: [...row.to] as Position }))
  }
  private originalChildPath(
    agent: Agent,
    brain: Brain,
    leader: Position,
    reservations: ReadonlySet<string>,
  ): Position[] | null {
    const goal = brain.originalFollow!.active!,
      goals: Position[] = []
    if (goal.phase === 'separate') goals.push([...goal.target!])
    else {
      const range = goal.nearRange!
      for (let x = -range; x <= range; x++)
        for (let y = -range; y <= range; y++) {
          if (x || y) goals.push([leader[0] + x, leader[1] + y])
        }
      goals.sort(
        (a, b) =>
          originalFollowerDistance(brain.location, a) - originalFollowerDistance(brain.location, b) ||
          originalFollowerDistance(a, leader) - originalFollowerDistance(b, leader) ||
          a[0] - b[0] ||
          a[1] - b[1],
      )
    }
    const start = goals.length ? goal.searchOffset % goals.length : 0,
      limit = Math.min(8, goals.length)
    for (let attempt = 0; attempt < limit; attempt++) {
      const target = goals[(start + attempt) % goals.length]
      if (
        !this.inBounds(target) ||
        this.map.isTileBlocked(...target) ||
        this.isReserved(target, brain.id) ||
        reservations.has(key(target))
      )
        continue
      const path = this.route(agent, brain.location, target)
      if (
        path.length < 2 ||
        path.length > 128 ||
        !path.every(validPosition) ||
        !samePosition(path[0], brain.location) ||
        !samePosition(path[path.length - 1], target) ||
        path.some(
          (point, index) =>
            !this.inBounds(point) || (index > 0 && originalFollowerDistance(path[index - 1], point) !== 1),
        ) ||
        this.planningBlocked(agent, brain, path[1], reservations)
      )
        continue
      goal.searchOffset = 0
      return path.map(point => [...point])
    }
    goal.searchOffset = goals.length ? (start + limit) % goals.length : 0
    return null
  }
  private originalMove(
    agent: Agent,
    brain: Brain,
    nowMs: number,
    reservations: ReadonlySet<string>,
    clockAdvanced: boolean,
    canRun: (id: string) => boolean,
    onDoorAction: () => void,
  ): BehaviorStatus {
    const source = brain.originalFollow!,
      goal = source.active,
      leader = this.availableLeader(agent)
    if (!goal || !leader || goal.leaderId !== leader.id || !['separate', 'approach'].includes(goal.phase))
      return 'failure'
    const profile = this.originalProfile(agent)
    if (this.combat?.busy(brain.id)) return 'running'
    if (nowMs < brain.blockedUntilMs) return 'running'
    if (!goal.path) {
      // MoveNear's parent is reconsidered after its movement child ends, never
      // on a logical tile crossing inside that child.
      if (goal.phase === 'approach' && goal.recheckNear && this.originalNear(agent, brain, leader, canRun)) {
        source.active = null
        source.lastOutcome = 'completed'
        this.finishOriginal(agent, brain)
        return 'success'
      }
      const path = this.originalChildPath(agent, brain, position(leader), reservations)
      if (!path) {
        source.active = null
        source.lastOutcome = 'path-failed'
        source.locomotion = stopOriginalLocomotion(source.locomotion!)
        brain.blockedUntilMs = nowMs + agent.profile.thinkGameMs
        agent.interruption = 'original-no-safe-route'
        return 'failure'
      }
      goal.path = path
      goal.recheckNear = false
      goal.pathIndex = 0
      goal.pathLeader = position(leader)
    }
    const next = goal.path[goal.pathIndex + 1]
    if (!goal.steering) {
      if (!samePosition(brain.location, goal.path[goal.pathIndex])) invalid('original child path origin')
      if (this.planningBlocked(agent, brain, next, reservations)) {
        source.active = null
        source.lastOutcome = 'path-failed'
        source.locomotion = stopOriginalLocomotion(source.locomotion!)
        brain.pendingDoor = null
        brain.blockedUntilMs = nowMs + agent.profile.thinkGameMs
        agent.interruption = 'original-route-blocked'
        return 'failure'
      }
      if (brain.pendingDoor) {
        const pending = brain.pendingDoor,
          live = this.navigation?.doorAt(agent.entity, ...pending.location)
        if (
          !live ||
          live.id !== pending.id ||
          !samePosition(live.location, next) ||
          distance(brain.location, next) !== 1 ||
          pending.intentId !== brain.selection?.intentId ||
          pending.targetKey !== brain.selection?.targetKey
        ) {
          brain.pendingDoor = null
          return 'running'
        }
        if (!clockAdvanced) return 'running'
        brain.pendingDoor = null
        onDoorAction()
        const result = this.#openDoor(agent.entity, live)
        if (result.code) {
          source.active = null
          source.lastOutcome = 'path-failed'
          brain.blockedUntilMs = nowMs + agent.profile.thinkGameMs
          return 'failure'
        }
        if (
          !this.registeredAgent(agent) ||
          agent.entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
          (agent.entity.scriptOff ?? agent.entity.base.flags.has('Off')) ||
          !canRun(brain.id)
        )
          return 'running'
        return 'running'
      }
      if (this.map.isTileBlocked(...next)) {
        const door = this.navigation?.doorAt(agent.entity, ...next)
        if (!door || !brain.selection || distance(brain.location, next) !== 1 || !samePosition(door.location, next))
          return 'failure'
        brain.pendingDoor = { ...clone(door), intentId: brain.selection.intentId, targetKey: brain.selection.targetKey }
        return 'running'
      }
      const direction = originalFollowerRotation(originalFollowerDirection(brain.location, next)) as OriginalDirection
      goal.steering = { from: [...brain.location], to: [...next], direction }
      const previous = source.locomotion!
      if (previous.mode !== null && previous.direction !== direction)
        this.recordMovement(agent.entity, brain, brain.location, [0, 0], 'original-center')
      source.locomotion = startOriginalLocomotion(previous, goal.requestedMode, direction, nowMs, profile, next)
    }
    const candidate = advanceOriginalLocomotionFrame(source.locomotion!, brain.location, nowMs, profile)
    if (!candidate.advanced) return 'running'
    for (const edge of candidate.transitions) {
      if (
        !edge.to.every(
          (coordinate, axis) =>
            coordinate >= Math.min(goal.steering!.from[axis], goal.steering!.to[axis]) &&
            coordinate <= Math.max(goal.steering!.from[axis], goal.steering!.to[axis]),
        ) ||
        originalFollowerDistance(edge.to as Position, goal.steering.to) >
          originalFollowerDistance(edge.from as Position, goal.steering.to) ||
        this.blocked(edge.to as Position, edge.from as Position, brain.id, reservations)
      ) {
        // Yield without accepting frame motion. The next attempt starts from
        // the same accepted offset; no clipping through a new blocker.
        source.locomotion = {
          ...source.locomotion!,
          dueGameMs: nowMs + originalLocomotionFrameDurationMs(profile, goal.requestedMode) * GAME_TIME_SCALE,
        }
        brain.blockedUntilMs = nowMs + agent.profile.thinkGameMs
        agent.interruption = 'original-crossing-blocked'
        return 'running'
      }
    }
    this.recordMovement(agent.entity, brain, candidate.location, candidate.state.screenOffset, 'original-frame')
    source.locomotion = candidate.state
    brain.location = [...candidate.location]
    if (!candidate.segmentCompleted) return 'running'
    if (!samePosition(brain.location, goal.steering.to)) invalid('original path center mismatch')
    goal.steering = null
    goal.pathIndex++
    if (goal.pathIndex < goal.path.length - 1) return 'running'
    goal.path = null
    goal.pathIndex = 0
    goal.pathLeader = null
    goal.recheckNear = goal.phase === 'approach'
    if (goal.phase === 'separate') {
      // MoveAway's terminal action90000000 ends its whole animation stack.
      source.active = null
      source.lastOutcome = 'completed'
      this.finishOriginal(agent, brain)
      return 'success'
    }
    // The outer near child now runs on the next invocation, after the logical
    // placement is committed. Its captured range/gait survive SC meanwhile.
    return 'running'
  }
  /** Pending navigation DATA precedes this synchronous action. Dialogue may
   * cancel the former; it cannot borrow an already executing Unlock/Use call. */
  #openDoor(actor: AuthorityEntity, target: AiDoorTarget): Outcome<{ opened: boolean }> {
    const previous = this.#doorActionActor
    this.#doorActionActor = actor
    try {
      return this.navigation!.ensureOpen(actor, target)
    } finally {
      this.#doorActionActor = previous
    }
  }
  private followerRows(bindings = this.dynamicBindings): readonly DynamicFollowerBinding[] {
    return Object.freeze(
      [...bindings.values()]
        .sort((a, b) => (a.objectId < b.objectId ? -1 : a.objectId > b.objectId ? 1 : 0))
        .map(row => Object.freeze({ ...row })),
    )
  }
  private followersFromParty(
    party: PartySnapshot,
    objectIds: Iterable<string> = this.dynamicBindings.keys(),
  ): Map<string, DynamicFollowerBinding> {
    if (
      !party ||
      party.version !== 1 ||
      !Array.isArray(party.members) ||
      !Array.isArray(party.leaders) ||
      new Set(party.members.map(row => row.id)).size !== party.members.length ||
      new Set(party.leaders.map(row => row.id)).size !== party.leaders.length
    )
      invalid('dynamic party candidate')
    const result = new Map<string, DynamicFollowerBinding>()
    for (const objectId of objectIds) {
      const member = party.members.find(row => row.id === objectId)
      if (
        !member ||
        !['unaffiliated', 'following', 'waiting'].includes(member.state) ||
        typeof member.jilted !== 'boolean' ||
        (member.state === 'unaffiliated'
          ? member.leaderId !== null
          : typeof member.leaderId !== 'string' || !this.registeredLeader(member.leaderId) || member.jilted)
      )
        invalid('dynamic party membership')
      const occurrences = party.leaders.flatMap(row => {
        if (!Array.isArray(row.followers) || new Set(row.followers).size !== row.followers.length)
          invalid('dynamic reciprocal follower array')
        return row.followers.includes(objectId) ? [row.id] : []
      })
      if (
        member.state === 'following'
          ? occurrences.length !== 1 || occurrences[0] !== member.leaderId
          : occurrences.length !== 0
      )
        invalid('dynamic reciprocal party membership')
      result.set(objectId, Object.freeze({ objectId, leaderId: member.leaderId, state: member.state }))
    }
    return result
  }
  /** PartyMembership has already validated the world candidate. This capability
   * additionally checks exact local source registrations/reciprocal membership.
   * It stages no placement, spawn, warp or original-home changes. */
  prepareFollowers(partyCandidate: PartySnapshot): PreparedFollowerBindings {
    if (this.disposed) invalid('disposed follower authority')
    const bindings = this.followersFromParty(partyCandidate),
      before = this.followerRows(),
      candidate = this.followerRows(bindings)
    const changed = JSON.stringify(before) !== JSON.stringify(candidate),
      brains = new Map<string, Brain>()
    for (const [id, binding] of bindings) {
      const oldBinding = this.dynamicBindings.get(id)!,
        agent = this.agents.get(id)!
      if (!this.registeredAgent(agent)) invalid('dynamic follower live source identity')
      if (binding.state === oldBinding.state && binding.leaderId === oldBinding.leaderId) continue
      const brain: Brain = {
        ...clone(agent.brain),
        selection: null,
        memory: createTreeMemory(),
        movement: null,
        pendingDoor: null,
        order:
          binding.state === 'unaffiliated'
            ? { kind: 'patrol' }
            : { kind: binding.state === 'following' ? 'follow' : 'wait', leaderId: binding.leaderId! },
        blockedUntilMs: 0,
        nextThinkMs: this.clockMs,
        followSearchOffset: 0,
      }
      if (brain.originalFollow) this.cancelOriginalBrain(agent, brain)
      brains.set(id, brain)
    }
    const transaction = this.bindingTransaction(bindings, brains)
    return Object.freeze({ before, candidate, changed, ...transaction })
  }
  private bindingTransaction(
    bindings: Map<string, DynamicFollowerBinding>,
    brains: ReadonlyMap<string, Brain>,
  ): Transaction & { readonly movementOperations: readonly AuthoritySpatialMove[] } {
    const expected = this.revision,
      oldBindings = this.dynamicBindings,
      oldBrains = new Map([...brains.keys()].map(id => [id, this.agents.get(id)!.brain]))
    const oldInterruptions = new Map([...brains.keys()].map(id => [id, this.agents.get(id)!.interruption]))
    let applied = false,
      appliedRevision = -1
    return {
      movementOperations: this.movementOperations(brains.values()),
      apply: () => {
        if (
          this.disposed ||
          applied ||
          this.revision !== expected ||
          this.dynamicBindings !== oldBindings ||
          [...brains.keys()].some(id => !this.agents.has(id) || !this.registeredAgent(this.agents.get(id)!))
        )
          invalid('stale prepared follower transition')
        this.dynamicBindings = bindings
        for (const [id, brain] of brains) {
          this.agents.get(id)!.brain = clone(brain)
          this.agents.get(id)!.interruption = 'party-transition'
        }
        this.revision++
        appliedRevision = this.revision
        applied = true
      },
      rollback: () => {
        if (!applied) return
        if (this.disposed || this.revision !== appliedRevision || this.dynamicBindings !== bindings)
          invalid('superseded follower rollback')
        this.dynamicBindings = oldBindings
        for (const [id, brain] of oldBrains) {
          this.agents.get(id)!.brain = brain
          this.agents.get(id)!.interruption = oldInterruptions.get(id)!
        }
        this.revision++
        applied = false
      },
    }
  }
  /** One-row compatibility wrapper; the batch owns all service revisions. */
  prepareFollowerTransfer(
    objectId: string,
    target: AuthorityAi,
    destination: Position,
    partyCandidate: PartySnapshot,
    clockMs: number,
  ): PreparedFollowerTransfer {
    const batch = AuthorityAi.prepareFollowerTransfers(
        [{ source: this, target, objectId, destination }],
        partyCandidate,
        clockMs,
      ),
      row = batch.transfers[0]!
    return Object.freeze({
      objectId: row.objectId,
      entityId: row.entityId,
      sourceHome: row.sourceHome,
      destination: row.destination,
      movementOperations: batch.movementOperations,
      apply: () => batch.apply(),
      rollback: () => batch.rollback(),
    })
  }
  /** Registry migration only. The world host must first commit the safe,
   * same-instance placement participant. This supports same-map relocation;
   * complete formation, party restore and client replication remain host work. */
  static prepareFollowerTransfers(
    requests: readonly FollowerTransferRequest[],
    partyCandidate: PartySnapshot,
    clockMs: number,
  ): PreparedFollowerTransferBatch {
    if (!Array.isArray(requests) || requests.length < 1 || requests.length > 65536 || !integer(clockMs) || clockMs < 0)
      invalid('follower transfer batch')
    const rows = requests
      .map(raw => {
        if (
          !exactKeys(raw, ['source', 'target', 'objectId', 'destination']) ||
          !(raw.source instanceof AuthorityAi) ||
          !(raw.target instanceof AuthorityAi) ||
          typeof raw.objectId !== 'string' ||
          !raw.objectId.length ||
          !validPosition(raw.destination)
        )
          invalid('follower transfer request')
        return {
          source: raw.source,
          target: raw.target,
          objectId: raw.objectId,
          destination: [...raw.destination] as Position,
        }
      })
      .sort((a, b) => (a.objectId < b.objectId ? -1 : a.objectId > b.objectId ? 1 : 0))
    if (new Set(rows.map(row => row.objectId)).size !== rows.length) invalid('duplicate follower transfer identity')
    const services = [...new Set(rows.flatMap(row => [row.source, row.target]))],
      worldMap = rows[0]!.source.map
    const mapServices = new Map<AuthorityMap, AuthorityAi>()
    for (const service of services) {
      if (
        service.disposed ||
        !sameAuthorityWorld(worldMap, service.map) ||
        clockMs < service.clockMs ||
        clockMs > service.clockMs + 600000 ||
        !Number.isSafeInteger(service.revision + 2) ||
        (mapServices.has(service.map) && mapServices.get(service.map) !== service)
      )
        invalid('follower transfer world/services/clock')
      mapServices.set(service.map, service)
    }
    const states = services.map(service => ({
      service,
      revision: service.revision,
      clock: service.clockMs,
      agents: service.agents,
      bindings: service.dynamicBindings,
      catalog: service.dynamicCatalog,
      manager: service.map.entityManager,
      entities: service.map.entityManager.entities,
      world: service.map.authorityWorld,
      candidateAgents: new Map(service.agents),
      candidateBindings: new Map(service.dynamicBindings),
    }))
    const stateByService = new Map(states.map(state => [state.service, state]))
    const sector = (map: AuthorityMap, point: Position): PlacementSector | null => {
      const method = (map as PlacementMap).getSectorFromLocation
      if (method === undefined) return null
      if (typeof method !== 'function') invalid('follower transfer sector registry')
      const result = method.call(map, new Location(point))
      if (!result || !(result.entities instanceof Map)) invalid('follower transfer unloaded sector')
      return result
    }
    const plans = rows.map(row => {
      const { source, target, objectId, destination } = row,
        agent = source.agents.get(objectId)
      const dynamic = source.dynamicCatalog.get(objectId),
        targetDynamic = target.dynamicCatalog.get(objectId)
      if (
        !agent ||
        !dynamic ||
        !targetDynamic ||
        dynamic.entity !== targetDynamic.entity ||
        dynamic.homeMap !== targetDynamic.homeMap ||
        definitionKey(dynamic.definition) !== definitionKey(targetDynamic.definition) ||
        !source.registeredAgent(agent) ||
        dynamic.entity.base.flags.hasAny(['Destroyed', 'Inventory']) ||
        (source !== target && (target.agents.has(objectId) || target.dynamicBindings.has(objectId))) ||
        source.dynamicBindings.get(objectId)?.state !== 'following' ||
        agent.profile.id !== 'engine:dynamic-follower' ||
        !target.inBounds(destination)
      )
        invalid('follower transfer source/destination/policy')
      const binding = target.followersFromParty(partyCandidate, [objectId]).get(objectId)!
      if (binding.state !== 'following' || binding.leaderId !== source.dynamicBindings.get(objectId)!.leaderId)
        invalid('follower transfer party candidate')
      const entity = dynamic.entity,
        origin = position(entity),
        sourceTile = source.map.getTile(...origin),
        targetTile = target.map.getTile(...destination)
      if (
        !sourceTile?.type ||
        !targetTile ||
        (sourceTile.Npc as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== entity
      )
        invalid('follower transfer source occupancy')
      const sourceSector = sector(source.map, origin),
        targetSector = sector(target.map, destination)
      if (
        !!sourceSector !== !!targetSector ||
        (sourceSector && sourceSector.entities.get(entity.id) !== entity) ||
        (targetSector && targetSector !== sourceSector && targetSector.entities.has(entity.id))
      )
        invalid('follower transfer sector membership')
      const leader = target.registeredLeader(binding.leaderId!)
      if (!leader || source.registeredLeader(binding.leaderId!) !== leader) invalid('follower transfer leader identity')
      return {
        ...row,
        agent,
        originalAgent: agent,
        dynamic,
        targetDynamic,
        binding,
        entity,
        origin,
        sourceTile,
        targetTile,
        sourceSector,
        targetSector,
        leader,
        entityId: entity.id,
        base: entity.base,
        npc: entity.npc,
        critter: entity.critter,
        baseFlags: entity.base.flags,
        npcFlags: (entity.npc as { flags?: unknown } | undefined)?.flags,
        critterFlags: (entity.critter as { flags?: unknown } | undefined)?.flags,
        prototype: entity.base.prototype,
      }
    })
    const destinations = new Map<AuthorityMap, Set<string>>(),
      moving = new Set(plans.map(plan => plan.entity))
    const blocked = (map: AuthorityMap, point: Position): boolean => {
      const tile = map.getTile(...point)
      if (!tile?.type || tile.blocked) return true
      for (const type of ['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container']) {
        const bucket = tile[type]
        if (bucket === undefined) continue
        if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket))
          invalid('follower transfer occupancy bucket')
        for (const entity of Object.values(bucket)) {
          if (moving.has(entity)) continue
          if (!entity?.base?.flags) invalid('follower transfer obstacle identity')
          if (
            (entity.scriptOff ?? entity.base.flags.has('Off')) ||
            entity.base.flags.hasAny(['Inventory', 'Destroyed']) ||
            entity.combatLife === 'dead'
          )
            continue
          if (entity.base.type === 'Portal' && typeof entity.portalOpen === 'boolean') {
            if (!entity.portalOpen) return true
            continue
          }
          if (!entity.base.flags.has('NoBlock')) return true
        }
      }
      return false
    }
    const reserved = (service: AuthorityAi, point: Position) =>
      [...service.agents.values()].some(
        agent => !moving.has(agent.entity) && !!agent.brain.movement && samePosition(agent.brain.movement.to, point),
      )
    for (const plan of plans) {
      const { source, target, objectId, destination, agent, binding } = plan
      if (!destinations.has(target.map)) destinations.set(target.map, new Set())
      if (destinations.get(target.map)!.has(key(destination))) invalid('duplicate follower transfer destination')
      destinations.get(target.map)!.add(key(destination))
      if (blocked(target.map, destination) || reserved(target, destination))
        invalid('follower transfer blocked destination')
      const state = stateByService.get(source)!
      state.candidateAgents.delete(objectId)
      state.candidateBindings.delete(objectId)
      const brain: Brain = {
        ...clone(agent.brain),
        location: [...destination],
        selection: null,
        memory: createTreeMemory(),
        movement: null,
        pendingDoor: null,
        nextThinkMs: clockMs,
        blockedUntilMs: 0,
        followSearchOffset: 0,
      }
      if (brain.originalFollow) target.cancelOriginalBrain(agent, brain, true)
      plan.agent = {
        ...agent,
        brain,
        evaluations: [],
        interruption: source === target ? 'world-relocation' : 'world-transfer',
      }
    }
    for (const plan of plans) {
      const state = stateByService.get(plan.target)!
      if (state.candidateAgents.has(plan.objectId) || state.candidateBindings.has(plan.objectId))
        invalid('follower transfer candidate ownership')
      state.candidateAgents.set(plan.objectId, plan.agent)
      state.candidateBindings.set(plan.objectId, plan.binding)
    }
    for (const state of states) {
      state.candidateAgents = new Map([...state.candidateAgents].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      state.candidateBindings = new Map([...state.candidateBindings].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    }
    const values: Parameters<typeof prepareOwnWrites>[0] = []
    for (const state of states)
      values.push(
        [state.service, 'agents', state.candidateAgents],
        [state.service, 'dynamicBindings', state.candidateBindings],
        [state.service, 'revision', state.revision + 1],
      )
    const writes = prepareOwnWrites(values)
    const identityValid = (plan: (typeof plans)[number]) => {
      const { entity } = plan
      return (
        entity.id === plan.entityId &&
        entity.sourcePath === plan.objectId &&
        entity.base === plan.base &&
        entity.base.type === 'Npc' &&
        !entity.base.flags.hasAny(['Destroyed', 'Inventory']) &&
        entity.base.prototype === plan.prototype &&
        entity.npc === plan.npc &&
        entity.critter === plan.critter &&
        entity.base.flags === plan.baseFlags &&
        (entity.npc as { flags?: unknown } | undefined)?.flags === plan.npcFlags &&
        (entity.critter as { flags?: unknown } | undefined)?.flags === plan.critterFlags &&
        plan.source.map.entityManager.entities.get(plan.entityId) === entity &&
        plan.target.registeredLeader(plan.binding.leaderId!) === plan.leader &&
        plan.source.agents.get(plan.objectId) === plan.originalAgent &&
        plan.target.profileBound(entity, plan.originalAgent.profile) &&
        plan.source.dynamicCatalog.get(plan.objectId) === plan.dynamic &&
        plan.target.dynamicCatalog.get(plan.objectId) === plan.targetDynamic
      )
    }
    const transfers = Object.freeze(
      plans.map(plan =>
        Object.freeze({
          objectId: plan.objectId,
          entityId: plan.entityId,
          sourceHome: Object.freeze([...plan.dynamic.definition.home]) as unknown as Readonly<Position>,
          sourceLocation: Object.freeze([...plan.origin]) as unknown as Readonly<Position>,
          destination: Object.freeze([...plan.destination]) as unknown as Readonly<Position>,
        }),
      ),
    )
    let applied = false
    return Object.freeze({
      transfers,
      movementOperations: Object.freeze(plans.flatMap(plan => plan.target.movementPlans.get(plan.agent.brain) ?? [])),
      apply: () => {
        if (
          applied ||
          states.some(
            state =>
              state.service.disposed ||
              state.service.revision !== state.revision ||
              state.service.clockMs !== state.clock ||
              state.service.agents !== state.agents ||
              state.service.dynamicBindings !== state.bindings ||
              state.service.dynamicCatalog !== state.catalog ||
              state.service.map.entityManager !== state.manager ||
              state.service.map.entityManager.entities !== state.entities ||
              state.service.map.authorityWorld !== state.world,
          )
        )
          invalid('stale prepared follower transfer batch')
        for (const plan of plans) {
          const { entity, target, destination, sourceTile, targetTile, sourceSector, targetSector } = plan
          if (
            !identityValid(plan) ||
            entity.map !== target.map ||
            !target.inBounds(destination) ||
            !samePosition(position(entity), destination) ||
            plan.source.map.getTile(...plan.origin) !== sourceTile ||
            target.map.getTile(...destination) !== targetTile ||
            (targetTile.Npc as Record<string, AuthorityEntity> | undefined)?.[plan.entityId] !== entity ||
            blocked(target.map, destination) ||
            reserved(target, destination) ||
            (sourceTile !== targetTile &&
              (sourceTile.Npc as Record<string, AuthorityEntity> | undefined)?.[plan.entityId] !== undefined) ||
            sector(target.map, destination) !== targetSector ||
            sector(plan.source.map, plan.origin) !== sourceSector ||
            (targetSector && targetSector.entities.get(plan.entityId) !== entity) ||
            (sourceSector && sourceSector !== targetSector && sourceSector.entities.has(plan.entityId))
          )
            invalid('stale or unplaced follower transfer batch')
        }
        // Preflight every service again before any registry or revision changes.
        prepareOwnWrites(values)
        writes.apply()
        applied = true
      },
      rollback: () => {
        if (!applied) return
        if (
          states.some(
            state =>
              state.service.disposed ||
              state.service.revision !== state.revision + 1 ||
              state.service.clockMs !== state.clock ||
              state.service.agents !== state.candidateAgents ||
              state.service.dynamicBindings !== state.candidateBindings,
          )
        )
          invalid('superseded follower transfer batch rollback')
        prepareOwnWrites(values)
        writes.rollback()
        for (const state of states) state.service.revision = state.revision + 2
        applied = false
      },
    })
  }
  private facts(agent: Agent, brain: Brain, now: number): Facts {
    const { home, leash, combat } = agent.profile
    const leader = this.availableLeader(agent),
      distanceHome = distance(brain.location, home)
    const threshold = combat?.retreatAtHealthPercent
    const healthPercent =
      threshold !== undefined && brain.order.kind === 'patrol' && this.registeredAgent(agent)
        ? (this.combat?.healthPercent?.(brain.id) ?? null)
        : null
    const seen = brain.lastSeen
    let mayEngage = true
    if (combat?.retaliateForGameMs !== undefined) {
      const impact = this.combat?.lastHostileHitAtMs?.(brain.id, combat.targetId) ?? null
      mayEngage = impact !== null && impact <= now && now - impact < combat.retaliateForGameMs
    }
    let fighting =
      mayEngage &&
      !!combat &&
      brain.visible &&
      seen?.targetId === combat.targetId &&
      seen.expiresAtMs > now &&
      distance(seen.position, home) <= leash &&
      this.combat?.available(brain.id) === true &&
      this.combat.available(combat.targetId)
    // A wounded defender can stand its ground, but a stale sighting cannot lure it away.
    const reachableEnemy =
      fighting && distanceHome === 0 && distance(brain.location, seen!.position) === 1
        ? this.perceptionTarget(agent, combat!.targetId)
        : null
    const posture = combatRetreatPosture(
      healthPercent,
      threshold,
      distanceHome === 0,
      !!reachableEnemy && samePosition(position(reachableEnemy), seen!.position),
    )
    const wounded = posture !== 'advance'
    fighting &&= !wounded || posture === 'defend-post'
    return {
      returning: brain.selection?.intentId === 'return-to-post',
      distanceHome,
      ready: now >= brain.blockedUntilMs,
      wounded,
      fighting,
      order: brain.order.kind,
      leaderAvailable: leader !== null,
      distanceLeader: leader ? distance(brain.location, position(leader)) : Number.MAX_SAFE_INTEGER,
      investigation:
        !!seen &&
        (mayEngage || seen.targetId !== combat?.targetId) &&
        !brain.visible &&
        seen.expiresAtMs > now &&
        seen.generation > brain.consumedGeneration &&
        distance(seen.position, home) <= leash,
    }
  }
  private target(agent: Agent, brain: Brain): Position {
    return brain.selection?.intentId === 'return-to-post'
      ? agent.profile.home
      : brain.selection?.intentId === 'fight' && brain.lastSeen
        ? brain.lastSeen.position
        : brain.selection?.intentId === 'investigate' && brain.lastSeen
          ? brain.lastSeen.position
          : brain.selection?.intentId === 'patrol'
            ? agent.profile.waypoints[brain.waypointIndex]
            : brain.location
  }
  isReserved(target: Position, exceptId?: string, exceptIds?: ReadonlySet<string>): boolean {
    return [...this.agents.values()].some(
      agent =>
        agent.entity.sourcePath !== exceptId &&
        !exceptIds?.has(agent.entity.sourcePath) &&
        (agent.brain.movement
          ? samePosition(agent.brain.movement.to, target)
          : this.originalCrossings(agent, agent.brain).some(edge => samePosition(edge.to, target))),
    )
  }
  private blocked(target: Position, origin: Position, id: string, playerReserved: ReadonlySet<string>): boolean {
    if (
      !this.inBounds(target) ||
      this.map.isTileBlocked(...target) ||
      this.isReserved(target, id) ||
      playerReserved.has(key(target))
    )
      return true
    // A diagonal must not cut through either orthogonal obstacle/reservation.
    if (target[0] !== origin[0] && target[1] !== origin[1]) {
      return [
        [origin[0], target[1]],
        [target[0], origin[1]],
      ].some(
        point =>
          this.map.isTileBlocked(point[0], point[1]) ||
          this.isReserved(point as Position, id) ||
          playerReserved.has(key(point as Position)),
      )
    }
    return false
  }
  private patrolArrived(agent: Agent, brain: Pick<Brain, 'waypointIndex' | 'location'>, at = brain.location): boolean {
    const target = agent.profile.waypoints[brain.waypointIndex]
    return (
      Math.max(Math.abs(at[0] - target[0]), Math.abs(at[1] - target[1])) <= (agent.profile.waypointArrivalRadius ?? 0)
    )
  }
  private route(agent: Agent, origin: Position, target: Position, arrivalRadius = 0): Position[] {
    const withinLeash =
      arrivalRadius > 0
        ? (x: number, y: number) => distance([x, y], agent.profile.home) <= agent.profile.leash
        : undefined
    if (this.navigation) return this.navigation.findPath(agent.entity, origin, target, true, arrivalRadius, withinLeash)
    if (arrivalRadius > 0) return findAiDoorPath(this.map, origin, target, () => false, arrivalRadius, withinLeash)
    return this.map.pathFind.findPath(new Location(origin), new Location(target)).map(point => [point.x, point.y])
  }
  /** Reservations remain hard collision even when the host permits a closed
   * portal to appear in a plan. Opening never permits diagonal corner cutting. */
  private planningBlocked(agent: Agent, brain: Brain, target: Position, playerReserved: ReadonlySet<string>): boolean {
    if (!this.blocked(target, brain.location, brain.id, playerReserved)) return false
    return (
      !this.navigation ||
      distance(target, brain.location) !== 1 ||
      !this.inBounds(target) ||
      this.isReserved(target, brain.id) ||
      playerReserved.has(key(target)) ||
      !this.navigation.canPlan(agent.entity, ...target)
    )
  }
  /** Spacing goals are transient. Stable intent identity is the leader ID, never its moving coordinates. */
  private followStep(
    agent: Agent,
    brain: Brain,
    leader: Position,
    playerReserved: ReadonlySet<string>,
  ): Position | null {
    const spacing = this.companion(agent)!.followDistance,
      goals: Position[] = []
    for (let x = -spacing; x <= spacing; x++) {
      for (let y = -spacing; y <= spacing; y++) {
        if (Math.abs(x) + Math.abs(y) !== spacing) continue
        const goal: Position = [leader[0] + x, leader[1] + y]
        if (
          this.inBounds(goal) &&
          !this.map.isTileBlocked(...goal) &&
          !this.isReserved(goal, brain.id) &&
          !playerReserved.has(key(goal))
        )
          goals.push(goal)
      }
    }
    goals.sort((a, b) => distance(brain.location, a) - distance(brain.location, b) || a[0] - b[0] || a[1] - b[1])
    const start = goals.length ? brain.followSearchOffset % goals.length : 0,
      limit = Math.min(8, goals.length)
    for (let attempt = 0; attempt < limit; attempt++) {
      const goal = goals[(start + attempt) % goals.length]
      const path = this.route(agent, brain.location, goal)
      const next = path[1]
      if (
        next &&
        path.length <= 128 &&
        validPosition(next) &&
        Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) === 1 &&
        distance(next, leader) >= spacing &&
        !this.planningBlocked(agent, brain, next, playerReserved)
      ) {
        brain.followSearchOffset = 0
        return next
      }
    }
    brain.followSearchOffset = goals.length ? (start + limit) % goals.length : 0
    return null
  }
  /** Investigation navigates only to an observed point. Occupied points may be
   * inspected from a cardinal neighbor; no current hidden target pose is queried. */
  private investigationStep(
    agent: Agent,
    brain: Brain,
    remembered: Position,
    playerReserved: ReadonlySet<string>,
  ): Position | null {
    const goals: Position[] = [
      [...remembered],
      [remembered[0] - 1, remembered[1]],
      [remembered[0], remembered[1] - 1],
      [remembered[0], remembered[1] + 1],
      [remembered[0] + 1, remembered[1]],
    ]
    goals.sort((a, b) => distance(brain.location, a) - distance(brain.location, b) || a[0] - b[0] || a[1] - b[1])
    for (const goal of goals) {
      if (
        !this.inBounds(goal) ||
        distance(goal, agent.profile.home) > agent.profile.leash ||
        this.map.isTileBlocked(...goal) ||
        this.isReserved(goal, brain.id) ||
        playerReserved.has(key(goal))
      )
        continue
      const path = this.route(agent, brain.location, goal),
        next = path[1]
      if (
        next &&
        path.length <= 128 &&
        validPosition(next) &&
        distance(next, agent.profile.home) <= agent.profile.leash &&
        Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) === 1 &&
        !this.planningBlocked(agent, brain, next, playerReserved)
      )
        return next
    }
    return null
  }
  /** Occupancy, sector membership and location writes commit together. The
   * headless authority has no renderer sector callbacks or legacy AI systems. */
  private placement(states: ReadonlyMap<string, Position>): Transaction {
    const buckets = new Map<AuthorityTile, Record<string, AuthorityEntity>>()
    const sectors = new Map<PlacementSector, Map<string, AuthorityEntity>>()
    const writes: Parameters<typeof prepareOwnWrites>[0] = []
    const sectorEntities = (sector: PlacementSector) => {
      if (!sectors.has(sector)) sectors.set(sector, new Map(sector.entities))
      return sectors.get(sector)!
    }
    const bucket = (tile: AuthorityTile) => {
      if (!buckets.has(tile)) {
        const current = tile.Npc
        if (current !== undefined && (typeof current !== 'object' || Array.isArray(current)))
          invalid('NPC occupancy bucket')
        buckets.set(tile, { ...(current as Record<string, AuthorityEntity> | undefined) })
      }
      return buckets.get(tile)!
    }
    for (const [id, target] of states) {
      const entity = this.agents.get(id)!.entity,
        origin = position(entity)
      const map = this.map as PlacementMap
      if (map.getSectorFromLocation !== undefined) {
        if (typeof map.getSectorFromLocation !== 'function') invalid('NPC sector registry')
        const sourceSector = map.getSectorFromLocation(new Location(origin)),
          targetSector = map.getSectorFromLocation(new Location(target))
        if (
          !sourceSector ||
          !targetSector ||
          !(sourceSector.entities instanceof Map) ||
          !(targetSector.entities instanceof Map) ||
          sourceSector.entities.get(entity.id) !== entity
        )
          invalid('NPC source sector membership')
        if (sourceSector !== targetSector) {
          if (targetSector.entities.has(entity.id)) invalid('NPC destination sector membership')
          sectorEntities(sourceSector).delete(entity.id)
          sectorEntities(targetSector).set(entity.id, entity)
        }
      }
      if (samePosition(origin, target)) continue
      const sourceTile = this.map.getTile(...origin),
        targetTile = this.map.getTile(...target)
      if (!sourceTile || !targetTile || bucket(sourceTile)[entity.id] !== entity) invalid('NPC source occupancy')
      delete bucket(sourceTile)[entity.id]
      bucket(targetTile)[entity.id] = entity
      writes.push([entity.base.location, 'x', target[0]], [entity.base.location, 'y', target[1]])
    }
    for (const [tile, values] of buckets) writes.push([tile, 'Npc', values])
    for (const [sector, entities] of sectors) writes.push([sector, 'entities', entities])
    return prepareOwnWrites(writes)
  }
  tick(
    nowMs: number,
    canRun: (id: string) => boolean,
    playerReserved: Position | null,
    playerRoute: readonly Position[] = [],
  ): boolean {
    if (
      !Array.isArray(playerRoute) ||
      !playerRoute.every(validPosition) ||
      (playerReserved !== null && !validPosition(playerReserved))
    )
      invalid('player route reservations')
    // The whole accepted player route has priority over new NPC steps. Protecting
    // only its next tile lets a faster follower occupy a later tile and stop it.
    const reservations = new Set(playerRoute.map(key))
    if (playerReserved) reservations.add(key(playerReserved))
    if (this.disposed) return false
    if (!integer(nowMs) || nowMs < this.clockMs) invalid('clock moved backwards')
    const clockAdvanced = nowMs > this.clockMs,
      clockDelta = nowMs - this.clockMs
    this.clockMs = nowMs
    const isOverlandStreamed =
      (this.map as unknown as { isOverlandStreamed?: () => boolean }).isOverlandStreamed?.() === true
    let activeLeaderPositions: Position[] | null = null
    if (isOverlandStreamed) {
      activeLeaderPositions = []
      for (const leader of this.leaders.values()) {
        if (leader.map === this.map) activeLeaderPositions.push(position(leader))
      }
    }
    let changed = false
    for (const agent of this.agents.values()) {
      // Earlier tile/door callbacks can replace the agent registry while this
      // iterator still refers to the previous Map. Do not run obsolete goals
      // or combat/portal callbacks for one of its retired entries.
      if (this.agents.get(agent.brain.id) !== agent) continue
      if (activeLeaderPositions && !this.companion(agent)) {
        if (activeLeaderPositions.length === 0) continue
        let nearAnyLeader = false
        for (const lp of activeLeaderPositions) {
          if (distance(agent.brain.location, lp) <= 256) {
            nearAnyLeader = true
            break
          }
        }
        if (!nearAnyLeader) continue
      }
      const old = agent.brain,
        brain = clone(old),
        { profile, entity } = agent
      let doorActionProcessed = false
      const cancel = () => {
        brain.movement = null
        brain.pendingDoor = null
      }
      const context = {
        nowMs,
        facts: this.facts(agent, brain, nowMs),
        host: {
          move: (): BehaviorStatus => {
            if (brain.selection?.intentId === 'original-follow')
              return this.originalMove(agent, brain, nowMs, reservations, clockAdvanced, canRun, () => {
                doorActionProcessed = true
              })
            const patrolling = brain.selection?.intentId === 'patrol',
              following = brain.selection?.intentId === 'follow',
              fighting = brain.selection?.intentId === 'fight',
              investigating = brain.selection?.intentId === 'investigate' || fighting,
              leader = following ? this.availableLeader(agent) : null
            if (this.combat?.busy(brain.id)) {
              cancel()
              return 'running'
            }
            const leaderPosition = leader && position(leader),
              spacing = this.companion(agent)?.followDistance ?? 1
            const target = following ? null : this.target(agent, brain)
            if (following && (!leaderPosition || distance(brain.location, leaderPosition) <= spacing)) {
              cancel()
              return leaderPosition ? 'success' : 'failure'
            }
            if (
              target &&
              (patrolling
                ? this.patrolArrived(agent, brain)
                : samePosition(brain.location, target) || (investigating && distance(brain.location, target) <= 1))
            ) {
              cancel()
              return 'success'
            }
            if (brain.movement) {
              const segment = brain.movement
              if (leaderPosition && distance(segment.to, leaderPosition) < spacing) {
                cancel()
                brain.blockedUntilMs = nowMs + profile.thinkGameMs
                agent.interruption = 'leader-approached'
                return 'failure'
              }
              if (this.blocked(segment.to, brain.location, brain.id, reservations)) {
                cancel()
                brain.blockedUntilMs = nowMs + profile.thinkGameMs
                agent.interruption = 'route-blocked'
                return 'failure'
              }
              if (nowMs - segment.startedAtMs < profile.stepGameMs) return 'running'
              this.recordMovement(entity, brain, segment.to, this.brainOffset(entity, brain), 'npc-step')
              brain.location = [...segment.to]
              brain.movement = null
              if (following) brain.followSearchOffset = 0
              // Commit at most one tile per actor/tick; never catch up through a crowd.
              return leaderPosition
                ? distance(brain.location, leaderPosition) <= spacing
                  ? 'success'
                  : 'running'
                : target &&
                    (patrolling
                      ? this.patrolArrived(agent, brain)
                      : samePosition(brain.location, target) ||
                        (investigating && distance(brain.location, target) <= 1))
                  ? 'success'
                  : 'running'
            }
            const path =
              target && !investigating
                ? this.route(agent, brain.location, target, patrolling ? (profile.waypointArrivalRadius ?? 0) : 0)
                : []
            const next = leaderPosition
              ? this.followStep(agent, brain, leaderPosition, reservations)
              : investigating && target
                ? this.investigationStep(agent, brain, target, reservations)
                : path[1]
            if (
              !next ||
              path.length > 128 ||
              !validPosition(next) ||
              Math.max(Math.abs(next[0] - brain.location[0]), Math.abs(next[1] - brain.location[1])) !== 1 ||
              this.planningBlocked(agent, brain, next, reservations) ||
              (patrolling && !!profile.waypointArrivalRadius && distance(next, profile.home) > profile.leash)
            ) {
              cancel()
              brain.blockedUntilMs = nowMs + profile.thinkGameMs
              agent.interruption = 'no-safe-route'
              return 'failure'
            }
            if (brain.pendingDoor) {
              const pending = brain.pendingDoor,
                live = this.navigation?.doorAt(entity, ...pending.location)
              // Replan against fresh follow goals/knowledge before using an old door.
              if (
                !samePosition(next, pending.location) ||
                !live ||
                live.id !== pending.id ||
                !samePosition(live.location, pending.location) ||
                distance(brain.location, pending.location) !== 1 ||
                brain.selection?.intentId !== pending.intentId ||
                brain.selection.targetKey !== pending.targetKey
              ) {
                brain.pendingDoor = null
                agent.interruption = 'door-route-changed'
                return 'running'
              }
              // Same-clock interaction synchronization cannot execute a just-staged task.
              if (!clockAdvanced) return 'running'
              brain.pendingDoor = null
              doorActionProcessed = true
              const result = this.#openDoor(entity, live)
              if (result.code) {
                brain.blockedUntilMs = nowMs + profile.thinkGameMs
                agent.interruption = `door:${result.code}`
                return 'failure'
              }
              // Scripts may remove, disable or replace this NPC or its heartbeat.
              if (
                !this.registeredAgent(agent) ||
                entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
                (entity.scriptOff ?? entity.base.flags.has('Off')) ||
                !canRun(brain.id)
              ) {
                cancel()
                agent.interruption = 'authority-gate'
                return 'failure'
              }
              return 'running'
            }
            if (this.map.isTileBlocked(...next)) {
              const door = this.navigation?.doorAt(entity, ...next)
              if (
                !door ||
                !brain.selection ||
                distance(brain.location, next) !== 1 ||
                !samePosition(door.location, next)
              ) {
                brain.blockedUntilMs = nowMs + profile.thinkGameMs
                agent.interruption = 'no-safe-door'
                return 'failure'
              }
              brain.pendingDoor = {
                ...clone(door),
                intentId: brain.selection.intentId,
                targetKey: brain.selection.targetKey,
              }
              return 'running'
            }
            brain.movement = { from: [...brain.location], to: [...next], startedAtMs: nowMs }
            return 'running'
          },
          strike: (): BehaviorStatus => {
            if (!profile.combat || !this.facts(agent, brain, nowMs).fighting) return 'failure'
            if (this.combat!.busy(brain.id)) return 'running'
            // Navigation is staged in this working brain until the end of the tick.
            // Resolve a strike only after that placement has actually committed.
            if (!samePosition(position(entity), brain.location)) return 'running'
            cancel()
            return this.combat!.strike(brain.id, profile.combat.targetId) ? 'success' : 'failure'
          },
          cancel,
        },
      }
      const interrupt = (reason: string) => {
        if (brain.selection)
          abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, reason)
        brain.selection = null
        brain.memory = createTreeMemory()
        cancel()
        brain.nextThinkMs = nowMs
        agent.interruption = reason
      }
      try {
        if (
          brain.lastSeen &&
          (brain.lastSeen.expiresAtMs <= nowMs || !this.perceptionTarget(agent, brain.lastSeen.targetId))
        ) {
          const reason = brain.lastSeen.expiresAtMs <= nowMs ? 'sighting-expired' : 'sighting-target-invalid'
          brain.lastSeen = null
          brain.visible = false
          if (brain.selection?.intentId === 'investigate') interrupt(reason)
        }
        const validActor =
          (!this.dynamicCatalog.has(brain.id) || this.dynamicBindings.get(brain.id)?.state === 'following') &&
          brain.fault === null &&
          this.registeredAgent(agent) &&
          !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
          !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
          (!profile.combat || this.combat?.available(brain.id)) &&
          (brain.order.kind !== 'follow' || this.availableLeader(agent) !== null)
        const allowed = validActor && canRun(brain.id)
        if (!allowed) {
          if (brain.originalFollow) {
            if (!validActor) this.cancelOriginalBrain(agent, brain)
            else if (brain.originalFollow.locomotion?.mode)
              brain.originalFollow.locomotion = {
                ...brain.originalFollow.locomotion,
                dueGameMs: brain.originalFollow.locomotion.dueGameMs! + clockDelta,
              }
          }
          if (brain.selection)
            abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'authority-gate')
          brain.selection = null
          brain.memory = createTreeMemory()
          cancel()
          brain.nextThinkMs = nowMs
          if (old.selection || old.movement || old.pendingDoor) agent.interruption = 'authority-gate'
        } else {
          if (brain.originalFollow) this.prepareOriginalGoal(agent, brain, nowMs, canRun)
          if (profile.perception && brain.order.kind === 'patrol' && nowMs >= brain.nextSenseMs) {
            const oldKey = brain.lastSeen ? sightingKey(brain.lastSeen) : null,
              oldVisible = brain.visible
            this.sense(agent, brain, nowMs)
            const newKey = brain.lastSeen ? sightingKey(brain.lastSeen) : null
            if (oldKey !== newKey || oldVisible !== brain.visible) brain.nextThinkMs = nowMs
          }
          const combatFacts = this.facts(agent, brain, nowMs)
          if (
            combatFacts.wounded &&
            (brain.selection?.intentId === 'patrol' ||
              brain.selection?.intentId === 'investigate' ||
              (brain.selection?.intentId === 'fight' && !combatFacts.fighting))
          )
            interrupt('combat-regroup')
          if (
            brain.selection?.intentId === 'investigate' &&
            (!combatFacts.investigation || !brain.lastSeen || brain.selection.targetKey !== sightingKey(brain.lastSeen))
          )
            interrupt('sighting-changed')
          if (brain.selection?.intentId === 'fight' && !combatFacts.fighting) interrupt('combat-sighting-lost')
          if (nowMs >= brain.nextThinkMs || brain.selection === null) {
            // Original waypoint reconsideration advances at most once, before
            // choosing a new goal. Do not collapse duplicate/overlapping points
            // or interrupt an authored dwell that is already in progress.
            if (
              profile.waypointArrivalRadius &&
              brain.order.kind === 'patrol' &&
              nowMs >= brain.blockedUntilMs &&
              distance(brain.location, profile.home) <= profile.leash &&
              (!brain.selection || ['patrol', 'idle'].includes(brain.selection.intentId)) &&
              !patrolDwelling(brain.memory) &&
              this.patrolArrived(agent, brain)
            ) {
              if (brain.selection)
                abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'waypoint-arrived')
              brain.selection = null
              brain.memory = createTreeMemory()
              cancel()
              brain.waypointIndex = (brain.waypointIndex + 1) % profile.waypoints.length
            }
            const facts = this.facts(agent, brain, nowMs),
              score = (value: number) => [{ id: 'priority', weight: 1, score: () => value }]
            agent.evaluations = evaluateUtility<Facts, Position>(
              [
                {
                  intentId: 'fight',
                  targetKey: `enemy:${profile.combat?.targetId ?? 'unavailable'}`,
                  target: brain.lastSeen?.position ?? brain.location,
                  gates: [
                    {
                      id: 'observed-enemy',
                      reason: 'A visible active enemy within the post is required',
                      allows: f =>
                        f.order === 'patrol' &&
                        f.ready &&
                        f.fighting &&
                        f.distanceHome <= profile.leash &&
                        !f.returning,
                    },
                  ],
                  considerations: score(0.92),
                },
                {
                  intentId: 'return-to-post',
                  targetKey: key(profile.home),
                  target: profile.home,
                  gates: [
                    {
                      id: 'return-needed',
                      reason: 'A wounded, returning or out-of-leash guard must have a route back to its post',
                      allows: f =>
                        f.order === 'patrol' &&
                        f.ready &&
                        (f.distanceHome > profile.leash || (f.distanceHome > 0 && (f.returning || f.wounded))),
                    },
                  ],
                  considerations: score(0.95),
                },
                {
                  intentId: 'patrol',
                  targetKey: key(profile.waypoints[brain.waypointIndex]),
                  target: profile.waypoints[brain.waypointIndex],
                  gates: [
                    {
                      id: 'within-post',
                      reason: 'Patrol order within post and ready navigation are required',
                      allows: f =>
                        f.order === 'patrol' &&
                        f.ready &&
                        f.distanceHome <= profile.leash &&
                        !f.returning &&
                        !f.wounded,
                    },
                  ],
                  considerations: score(0.6),
                },
                {
                  intentId: 'follow',
                  targetKey: `leader:${this.companion(agent)?.ownerId ?? 'unavailable'}`,
                  target: this.availableLeader(agent) ? position(this.availableLeader(agent)!) : brain.location,
                  gates: [
                    {
                      id: 'leader-spacing',
                      reason: 'A follow order and a distant available leader are required',
                      allows: f =>
                        !this.original(agent) &&
                        f.order === 'follow' &&
                        f.ready &&
                        f.leaderAvailable &&
                        f.distanceLeader > (this.companion(agent)?.followDistance ?? 1),
                    },
                  ],
                  considerations: score(0.9),
                },
                {
                  intentId: 'original-follow',
                  targetKey: `original-leader:${this.companion(agent)?.ownerId ?? 'unavailable'}`,
                  target: brain.location,
                  gates: [
                    {
                      id: 'original-child',
                      reason: 'An acquired original follow/separation child is required',
                      allows: f =>
                        this.original(agent) &&
                        f.order === 'follow' &&
                        f.ready &&
                        f.leaderAvailable &&
                        !!brain.originalFollow?.active &&
                        ['separate', 'approach'].includes(brain.originalFollow.active.phase),
                    },
                  ],
                  considerations: score(0.9),
                },
                {
                  intentId: 'investigate',
                  targetKey: brain.lastSeen ? sightingKey(brain.lastSeen) : 'sighting:unavailable',
                  target: brain.lastSeen?.position ?? brain.location,
                  gates: [
                    {
                      id: 'remembered-point',
                      reason: 'A lost, unconsumed sighting within the home leash and a patrol order are required',
                      allows: f =>
                        f.order === 'patrol' &&
                        f.ready &&
                        f.investigation &&
                        f.distanceHome <= profile.leash &&
                        !f.returning &&
                        !f.wounded,
                    },
                  ],
                  considerations: score(0.85),
                },
                { intentId: 'idle', targetKey: 'self', target: brain.location, considerations: score(0.05) },
              ],
              facts,
            )
            const decision = selectUtility(agent.evaluations, brain.selection, nowMs, {
              switchMargin: profile.switchMargin,
              minCommitmentMs: profile.minCommitGameMs,
            })
            if (decision.switched && brain.selection) {
              abortBehaviorTree(agent.trees.get(brain.selection.intentId)!, brain.memory, context, 'intent-changed')
              brain.memory = createTreeMemory()
            }
            brain.selection = decision.selection
            brain.nextThinkMs = nowMs + profile.thinkGameMs
          }
          if (brain.selection) {
            const intent = brain.selection.intentId
            const result = tickBehaviorTree(agent.trees.get(intent)!, brain.memory, context, { nodeBudget: 32 })
            if (result.status !== 'running') {
              if (
                result.status === 'success' &&
                intent === 'patrol' &&
                !profile.waypointArrivalRadius &&
                samePosition(brain.location, profile.waypoints[brain.waypointIndex])
              )
                brain.waypointIndex = (brain.waypointIndex + 1) % profile.waypoints.length
              if (result.status === 'success' && intent === 'investigate' && brain.lastSeen)
                brain.consumedGeneration = brain.lastSeen.generation
              brain.selection = null
              brain.memory = createTreeMemory()
              cancel()
              brain.nextThinkMs = nowMs + profile.thinkGameMs
            }
          }
        }
        // A scripted door/combat callback may have committed a party transition
        // or stopped this exact brain. Its transaction wins over this older
        // working copy; never revive a canceled follow/Wait/door reservation.
        if (agent.brain !== old || this.agents.get(brain.id) !== agent) {
          changed ||= old.movement !== null || !samePosition(old.location, agent.brain.location)
          continue
        }
        // A removed or pooled instance may now own different coordinates and
        // occupancy. Cancel its old brain without writing through the stale binding.
        const placed = !doorActionProcessed && this.registeredAgent(agent)
        if (placed) this.commitBrain(agent, old, brain, this.placement(new Map([[brain.id, brain.location]])))
        else agent.brain = brain
        changed ||=
          (old.movement !== null && clockAdvanced) ||
          !samePosition(old.location, brain.location) ||
          JSON.stringify(old.movement) !== JSON.stringify(brain.movement) ||
          JSON.stringify(old.originalFollow?.locomotion) !== JSON.stringify(brain.originalFollow?.locomotion)
        // Tile Use follows committed placement. A tile callback may teleport,
        // dismiss or otherwise replace this brain; never write the older copy
        // back after it returns. A script fault leaves the completed move in
        // place and stops the current brain, while script effects roll back.
        if (
          placed &&
          !samePosition(old.location, brain.location) &&
          this.onTileArrival &&
          this.registeredAgent(agent)
        ) {
          try {
            changed = this.onTileArrival(entity, [brain.location[0], brain.location[1]]) || changed
          } catch (error) {
            if (this.agents.get(brain.id) === agent && agent.brain === brain) {
              const halted: Brain = {
                ...clone(brain),
                selection: null,
                memory: createTreeMemory(),
                movement: null,
                pendingDoor: null,
                fault: (error instanceof Error ? error.message : String(error)).slice(0, 4096),
              }
              if (halted.originalFollow) this.cancelOriginalBrain(agent, halted)
              try {
                this.commitBrain(agent, brain, halted)
              } catch (cleanup) {
                if (agent.brain !== brain) throw cleanup
                // The arrival itself already committed. If its fault-stop
                // center operation fails, retain that accepted offset and halt
                // without replaying either the arrival hook or its frame.
                agent.brain = {
                  ...halted,
                  ...(brain.originalFollow
                    ? {
                        originalFollow: {
                          ...cancelOriginalFollowerState(brain.originalFollow),
                          locomotion: stopOriginalLocomotion(brain.originalFollow.locomotion!),
                        },
                      }
                    : {}),
                  fault: `${halted.fault}; ${cleanup instanceof Error ? cleanup.message : String(cleanup)}`.slice(
                    0,
                    4096,
                  ),
                }
              }
              agent.interruption = 'fault'
            }
            changed = true
            console.error(
              `AI tile script stopped for ${brain.id}:`,
              error instanceof Error ? error.message : String(error),
            )
          }
        }
      } catch (error) {
        if (error === ORIGINAL_PROBE_INTERRUPTED) {
          // An Unlock callback is already an authoritative transaction. Its
          // actor replacement, Off state or party/teleport transition wins.
          if (agent.brain === old && this.agents.get(brain.id) === agent) {
            const transient =
              this.registeredAgent(agent) &&
              !entity.base.flags.hasAny(['Inventory', 'Destroyed', 'DontDraw']) &&
              !(entity.scriptOff ?? entity.base.flags.has('Off'))
            const halted: Brain = {
              ...clone(old),
              selection: null,
              memory: createTreeMemory(),
              movement: null,
              pendingDoor: null,
              nextThinkMs: nowMs,
            }
            if (halted.originalFollow && !transient) this.cancelOriginalBrain(agent, halted)
            if (this.registeredAgent(agent)) this.commitBrain(agent, old, halted)
            else agent.brain = halted
            agent.interruption = 'original-probe-gate'
          }
          changed = true
          continue
        }
        // Navigation progress lives in the working brain. Door actions commit in
        // the host transaction and skip placement; other faults discard staged
        // motion, release its reservation and stop this NPC safely.
        // A failed undo can intentionally retain the installed working brain.
        // commitBrain already stopped it at that accepted physical offset; do
        // not confuse that cleanup barrier with a successful reentrant change.
        if (
          typeof error === 'object' &&
          error !== null &&
          this.retainedSpatialFailures.get(error) === agent.brain &&
          this.agents.get(brain.id) === agent
        ) {
          this.retainedSpatialFailures.delete(error)
          changed = true
          console.error(`AI stopped for ${brain.id}:`, agent.brain.fault)
          continue
        }
        // Successful undo restores the baseline. A callback replacement wins;
        // ordinary fault stopping must not retry the failed center journal.
        if (this.agents.get(brain.id) !== agent || agent.brain !== old) {
          changed = true
          continue
        }
        const lastSeen = old.lastSeen && old.lastSeen.expiresAtMs > nowMs ? old.lastSeen : null
        agent.brain = {
          ...old,
          lastSeen,
          visible: !!lastSeen && old.visible,
          selection: null,
          memory: createTreeMemory(),
          movement: null,
          pendingDoor: null,
          ...(old.originalFollow
            ? {
                originalFollow: {
                  ...cancelOriginalFollowerState(old.originalFollow),
                  locomotion: stopOriginalLocomotion(old.originalFollow.locomotion!),
                },
              }
            : {}),
          fault: (error instanceof Error ? error.message : String(error)).slice(0, 4096),
        }
        agent.interruption = 'fault'
        changed ||= old.movement !== null
        console.error(`AI stopped for ${brain.id}:`, agent.brain.fault)
      }
    }
    this.revision++
    return changed
  }
  /** An interaction can stop its target immediately without ticking unrelated
   * NPCs or advancing time while serving a private dialogue read. */
  cancel(objectId: string | undefined, reason: string): boolean {
    const agent = objectId && this.agents.get(objectId)
    if (!agent) return false
    const before = agent.brain,
      brain = clone(before),
      moved = brain.movement !== null || !!brain.originalFollow?.locomotion?.mode
    if (brain.originalFollow && reason !== 'conversation') this.cancelOriginalBrain(agent, brain)
    if (brain.selection)
      abortBehaviorTree(
        agent.trees.get(brain.selection.intentId)!,
        brain.memory,
        {
          nowMs: this.clockMs,
          facts: this.facts(agent, brain, this.clockMs),
          host: {
            move: () => 'failure',
            strike: () => 'failure',
            cancel: () => {
              brain.movement = null
              brain.pendingDoor = null
            },
          },
        },
        reason,
      )
    brain.selection = null
    brain.memory = createTreeMemory()
    brain.movement = null
    brain.pendingDoor = null
    brain.nextThinkMs = this.clockMs
    if (this.registeredAgent(agent)) this.commitBrain(agent, before, brain)
    else agent.brain = brain
    agent.interruption = reason
    this.revision++
    return moved
  }
  /** Original tile-list sorting reads the accepted native offset, not the
   * immutable imported spawn offset. Never expose the mutable saved array. */
  originalScreenOffset(objectId: string): Position | null {
    const offset = this.agents.get(objectId)?.brain.originalFollow?.locomotion?.screenOffset
    return offset ? [...offset] : null
  }
  /** Read-only original art identity for the same accepted hybrid pose. No
   * loader Visual, current-word storage or Native animation owner is changed. */
  originalCurrentAid(objectId: string): number | null {
    const agent = planningMapGet.call(this.agents, objectId) as Agent | undefined,
      state = agent?.brain.originalFollow?.locomotion,
      definition = (planningMapGet.call(this.dynamicCatalog, objectId) as DynamicFollower | undefined)?.definition
    return state && definition?.policy === 'original-follow-v1'
      ? originalLocomotionCurrentAid(state, this.clockMs, definition.locomotion!)
      : null
  }
  snapshots() {
    return [...this.agents.values()].map(agent => {
      const { brain, profile } = agent
      return {
        id: brain.id,
        location: [...brain.location],
        movement: brain.movement
          ? {
              mode: 'walk' as const,
              from: [...brain.movement.from],
              to: [...brain.movement.to],
              elapsedMs: Math.floor(Math.max(0, this.clockMs - brain.movement.startedAtMs) / GAME_TIME_SCALE),
              durationMs: profile.stepGameMs / GAME_TIME_SCALE,
            }
          : null,
        sourcePose: brain.originalFollow
          ? originalLocomotionPose(brain.originalFollow.locomotion!, this.clockMs, this.originalProfile(agent))
          : null,
      }
    })
  }
  diagnostics() {
    return [...this.agents.values()].map(agent => ({
      id: agent.brain.id,
      intent: clone(agent.brain.selection),
      task: clone(agent.brain.memory),
      scores: clone(agent.evaluations),
      interruption: agent.interruption,
      fault: agent.brain.fault,
      lastSeen: clone(agent.brain.lastSeen),
      visible: agent.brain.visible,
      nextSenseMs: agent.brain.nextSenseMs,
      consumedGeneration: agent.brain.consumedGeneration,
    }))
  }
  snapshot(): AuthorityAiSnapshot {
    return {
      version: this.snapshotVersion(),
      clockMs: this.clockMs,
      brains: [...this.agents.values()].map(agent => clone(agent.brain)),
      ...(this.dynamicCatalog.size ? { dynamicFollowers: this.followerRows() } : {}),
      ...(this.#followerRuntime ? { followerTimers: this.#followerRuntime.snapshotForMap(this, this.map) } : {}),
    }
  }
  /** A world-wide catalog has one live owner per object, including dismissed or
   * waiting migrants. Authored agents remain local to their original service. */
  private static worldView(services: ReadonlyMap<string, AuthorityAi>): WorldAiView {
    if (!(services instanceof Map) || services.size < 1 || services.size > 64) invalid('world AI services')
    const rows = [...sorted(services)].map(([mapId, service]) => ({ mapId, service }))
    const first = rows[0]!.service
    if (!(first instanceof AuthorityAi)) invalid('world AI service identity')
    const world = first.map.authorityWorld,
      manager = first.map.entityManager
    const maps = new Set<AuthorityMap>(),
      instances = new Set<AuthorityAi>()
    const dynamic = first.dynamicCatalog,
      agents = new Map<string, { service: AuthorityAi; agent: Agent }>()
    if (world ? !(world.maps instanceof Map) || world.maps.size !== rows.length : rows.length !== 1)
      invalid('world AI map coverage')
    for (const { mapId, service } of rows) {
      if (
        typeof mapId !== 'string' ||
        !mapId.length ||
        mapId.length > 1024 ||
        !(service instanceof AuthorityAi) ||
        service.disposed ||
        service.map.id !== mapId ||
        service.map.authorityWorld !== world ||
        service.map.entityManager !== manager ||
        maps.has(service.map) ||
        instances.has(service) ||
        (world && world.maps.get(mapId) !== service.map) ||
        !integer(service.clockMs) ||
        service.clockMs < 0 ||
        !integer(service.revision) ||
        service.revision < 0 ||
        service.dynamicCatalog.size !== dynamic.size
      )
        invalid('world AI map/service registry')
      maps.add(service.map)
      instances.add(service)
      for (const [id, expected] of dynamic) {
        const current = service.dynamicCatalog.get(id)
        if (
          !current ||
          current.entity !== expected.entity ||
          current.homeMap !== expected.homeMap ||
          definitionKey(current.definition) !== definitionKey(expected.definition)
        )
          invalid('world AI dynamic catalog mismatch')
      }
      for (const [id, agent] of service.agents) {
        const entity = agent.entity,
          point = position(entity),
          tile = service.map.getTile(...point)
        if (
          agents.has(id) ||
          id !== agent.brain.id ||
          id !== agent.profile.objectId ||
          !service.registeredAgent(agent) ||
          !validPosition(point) ||
          !samePosition(point, agent.brain.location) ||
          !service.inBounds(point) ||
          !tile?.type ||
          (tile.Npc as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== entity
        )
          invalid('world AI agent partition/placement')
        const lookup = (service.map as PlacementMap).getSectorFromLocation
        if (lookup !== undefined) {
          if (typeof lookup !== 'function') invalid('world AI sector lookup')
          const sector = lookup.call(service.map, new Location(point))
          if (!sector || !(sector.entities instanceof Map) || sector.entities.get(entity.id) !== entity)
            invalid('world AI sector membership')
        }
        const binding = service.dynamicBindings.get(id)
        if (service.dynamicCatalog.has(id)) {
          if (
            !binding ||
            !exactKeys(binding, ['objectId', 'leaderId', 'state']) ||
            binding.objectId !== id ||
            !['unaffiliated', 'following', 'waiting'].includes(binding.state) ||
            (binding.state === 'unaffiliated'
              ? binding.leaderId !== null || agent.brain.order.kind !== 'patrol'
              : typeof binding.leaderId !== 'string' ||
                !service.registeredLeader(binding.leaderId) ||
                agent.brain.order.kind !== (binding.state === 'following' ? 'follow' : 'wait') ||
                (agent.brain.order as { leaderId?: string }).leaderId !== binding.leaderId)
          )
            invalid('world AI local dynamic membership')
        } else if (binding) invalid('world AI unexpected dynamic membership')
        agents.set(id, { service, agent })
      }
      if ([...service.dynamicBindings.keys()].some(id => !service.agents.has(id) || !service.dynamicCatalog.has(id)))
        invalid('world AI orphaned dynamic membership')
    }
    if (agents.size > 65536 || [...dynamic].some(([id, row]) => agents.get(id)?.agent.entity !== row.entity))
      invalid('world AI incomplete dynamic partition')
    return { rows, agents: sorted(agents), dynamic: sorted(dynamic) }
  }
  static snapshotWorld(services: ReadonlyMap<string, AuthorityAi>): AuthorityAiWorldSnapshot {
    const view = AuthorityAi.worldView(services)
    return { version: 2, maps: view.rows.map(({ mapId, service }) => ({ mapId, state: service.snapshot() })) }
  }
  static managedNpcPlacements(services: ReadonlyMap<string, AuthorityAi>): readonly ManagedNpcPlacement[] {
    const view = AuthorityAi.worldView(services)
    return Object.freeze(
      [...view.dynamic.keys()].map(id => {
        const { service, agent } = view.agents.get(id)!
        return Object.freeze({
          id,
          mapId: service.map.id!,
          location: Object.freeze([...agent.brain.location]) as unknown as Position,
        })
      }),
    )
  }
  /** Validate the complete saved partition before placement or live service
   * mutation. The host owns candidate collision and common PC/NPC placement. */
  static prepareWorldRestore(
    services: ReadonlyMap<string, AuthorityAi>,
    value: unknown,
    clockMs: number,
    partyCandidate?: PartySnapshot,
    registeredGold?: ReadonlyMap<string, AuthorityEntity>,
    generatedRegistry?: ReviewedGeneratedAiRegistry,
    itemRegistry?: ReviewedItemAiRegistry,
    containerRegistry?: ReviewedContainerAiRegistry,
    projectileRegistry?: ReviewedProjectileAiRegistry,
    bloodRegistry?: ReviewedBloodAiRegistry,
  ): PreparedWorldAiRestore {
    const view = AuthorityAi.worldView(services)
    if (
      !exactKeys(value, ['version', 'maps']) ||
      value.version !== 2 ||
      !Array.isArray(value.maps) ||
      value.maps.length !== view.rows.length ||
      !integer(clockMs) ||
      clockMs < 0
    )
      invalid('world AI checkpoint envelope')
    const states = new Map<string, unknown>()
    for (const row of value.maps) {
      if (
        !exactKeys(row, ['mapId', 'state']) ||
        typeof row.mapId !== 'string' ||
        !services.has(row.mapId) ||
        states.has(row.mapId)
      )
        invalid('world AI checkpoint map')
      states.set(row.mapId, clone(row.state))
    }
    return AuthorityAi.prepareWorldCandidate(
      services,
      view,
      states,
      partyCandidate,
      new Map(view.rows.map(({ mapId }) => [mapId, clockMs])),
      false,
      new Map(),
      registeredGold,
      generatedRegistry,
      itemRegistry,
      containerRegistry,
      projectileRegistry,
      bloodRegistry,
    )
  }
  /** A shared script draft can JO/WA/LV and teleport in the same transaction.
   * Rebind the final world partition once; preserve idle maps' clocks and every
   * untouched task. Relocation requires following in the final party candidate. */
  static prepareWorldFollowers(
    services: ReadonlyMap<string, AuthorityAi>,
    partyCandidate: PartySnapshot,
    clockMs: number,
    relocations: readonly ManagedNpcPlacement[] = [],
    orders: readonly OriginalFollowerOrder[] = [],
    rotations: readonly PreparedOriginalFollowerRotation[] = [],
    interruptions: readonly OriginalFollowerDialogueInterruption[] = [],
  ): PreparedWorldAiRestore {
    const view = AuthorityAi.worldView(services)
    const cleanups = new Map<string, NonNullable<ReturnType<typeof followerDialogueInterruptions.get>>>()
    if (!Array.isArray(interruptions) || activityTypes.isProxy(interruptions) || interruptions.length > 65536)
      invalid('follower dialogue cleanup batch')
    for (let i = 0; i < interruptions.length; i++) {
      const field = Object.getOwnPropertyDescriptor(interruptions, String(i)),
        row = field && Object.hasOwn(field, 'value') ? followerDialogueInterruptions.get(field.value) : undefined
      if (!row || cleanups.has(row.id) || view.agents.get(row.id)?.service !== row.service)
        invalid('genuine unique follower dialogue cleanup required')
      row.assertCurrent()
      cleanups.set(row.id, row)
    }
    const facing = new Map<string, NonNullable<ReturnType<typeof followerRotations.get>>>()
    if (!Array.isArray(rotations) || activityTypes.isProxy(rotations) || rotations.length > 65536)
      invalid('compound follower rotation batch')
    for (let i = 0; i < rotations.length; i++) {
      const field = Object.getOwnPropertyDescriptor(rotations, String(i)),
        row = field && Object.hasOwn(field, 'value') ? followerRotations.get(field.value) : undefined
      if (!row || facing.has(row.id) || view.agents.get(row.id)?.service !== row.service)
        invalid('genuine unique world follower rotation required')
      row.assertCurrent()
      facing.set(row.id, row)
    }
    if (
      !integer(clockMs) ||
      clockMs < 0 ||
      !Array.isArray(relocations) ||
      relocations.length > 65536 ||
      view.rows.some(({ service }) => clockMs < service.clockMs || clockMs > service.clockMs + 600000)
    )
      invalid('world follower transition clock/relocations')
    if (!Array.isArray(orders) || orders.length > 65536) invalid('original follower order batch')
    const sourceOrders = new Map<string, OriginalFollowerOrder[]>()
    for (const raw of orders) {
      if (
        !exactKeys(raw, ['id', 'kind', 'leaderId']) ||
        typeof raw.id !== 'string' ||
        !view.agents.has(raw.id) ||
        view.dynamic.get(raw.id)?.definition.policy !== 'original-follow-v1' ||
        raw.kind !== 'spread-out' ||
        (raw.leaderId !== null &&
          (typeof raw.leaderId !== 'string' || !raw.leaderId.length || raw.leaderId.length > 1024))
      )
        invalid('original follower order')
      if (!sourceOrders.has(raw.id)) sourceOrders.set(raw.id, [])
      sourceOrders.get(raw.id)!.push(Object.freeze({ id: raw.id, kind: 'spread-out', leaderId: raw.leaderId }))
    }
    const moves = new Map<string, ManagedNpcPlacement>()
    for (const raw of relocations) {
      if (
        !exactKeys(raw, ['id', 'mapId', 'location']) ||
        typeof raw.id !== 'string' ||
        !view.dynamic.has(raw.id) ||
        moves.has(raw.id) ||
        typeof raw.mapId !== 'string' ||
        !services.has(raw.mapId) ||
        !validPosition(raw.location)
      )
        invalid('world follower relocation')
      const source = view.agents.get(raw.id)!,
        target = services.get(raw.mapId)!
      if (
        source.agent.profile.id !== 'engine:dynamic-follower' ||
        !target.inBounds(raw.location) ||
        !target.map.getTile(...raw.location)?.type
      )
        invalid('world follower relocation policy/geometry')
      moves.set(
        raw.id,
        Object.freeze({
          id: raw.id,
          mapId: raw.mapId,
          location: Object.freeze([...raw.location]) as unknown as Position,
        }),
      )
    }
    const states = new Map<string, AuthorityAiSnapshot>(),
      seeds = new Map<string, Agent>(),
      movementOperations: AuthoritySpatialMove[] = []
    for (const { mapId, service } of view.rows)
      states.set(mapId, {
        version: service.snapshotVersion(),
        clockMs: service.clockMs,
        brains: [],
        ...(service.dynamicCatalog.size ? { dynamicFollowers: [] } : {}),
        ...(service.#followerRuntime
          ? { followerTimers: service.#followerRuntime.snapshotForMap(service, service.map) }
          : {}),
      })
    for (const [id, { service, agent }] of view.agents) {
      const move = moves.get(id),
        target = move ? services.get(move.mapId)! : service
      const binding = view.dynamic.has(id) ? target.followersFromParty(partyCandidate, [id]).get(id)! : undefined
      if (move && binding?.state !== 'following')
        invalid('world follower relocation requires final following membership')
      const previous = service.dynamicBindings.get(id),
        changed = !!binding && (binding.state !== previous?.state || binding.leaderId !== previous?.leaderId)
      const cleanup = cleanups.get(id)
      let candidate = cleanup
        ? { ...agent, brain: clone(cleanup.after), evaluations: [], interruption: 'conversation' }
        : agent
      if (changed || move) {
        const brain: Brain = {
          ...clone(candidate.brain),
          location: move ? [...move.location] : [...candidate.brain.location],
          selection: null,
          memory: createTreeMemory(),
          movement: null,
          pendingDoor: null,
          nextThinkMs: clockMs,
          blockedUntilMs: 0,
          followSearchOffset: 0,
          order:
            binding!.state === 'unaffiliated'
              ? { kind: 'patrol' }
              : { kind: binding!.state === 'following' ? 'follow' : 'wait', leaderId: binding!.leaderId! },
        }
        if (brain.originalFollow) target.cancelOriginalBrain(agent, brain, !!move)
        candidate = { ...agent, brain, evaluations: [], interruption: move ? 'world-transfer' : 'party-transition' }
      }
      for (const order of sourceOrders.get(id) ?? []) {
        if (candidate === agent) candidate = { ...agent, brain: clone(agent.brain) }
        const source = candidate.brain.originalFollow!
        if (!Number.isSafeInteger(source.nextRequestId + 1)) invalid('original follower request overflow')
        const requestId = source.nextRequestId++
        if (move || binding?.state !== 'following') {
          target.cancelOriginalBrain(candidate, candidate.brain, !!move)
          candidate.brain.originalFollow!.lastOutcome = 'cancelled'
          continue
        }
        const leader = order.leaderId ? target.registeredLeader(order.leaderId) : null
        const unavailable =
          candidate.brain.fault !== null ||
          candidate.entity.base.flags.hasAny(['Inventory', 'Destroyed', 'DontDraw']) ||
          (candidate.entity.scriptOff ?? candidate.entity.base.flags.has('Off')) ||
          target.combat?.busy(id)
        if (!leader || binding.leaderId !== order.leaderId || unavailable) {
          source.lastOutcome = 'schedule-failed'
          continue
        }
        if (
          originalFollowerReusesSpread(
            source,
            originalFollowerDistance(candidate.brain.location, position(leader)),
            order.leaderId,
          )
        ) {
          source.lastOutcome = 'reused'
          continue
        }
        source.pending = {
          requestId,
          leaderId: order.leaderId,
          eligibleAtMs: clockMs + ORIGINAL_FOLLOW_INITIAL_GAME_MS,
        }
        source.active = null
        source.lastOutcome = 'queued'
        source.locomotion = stopOriginalLocomotion(source.locomotion!)
        candidate.brain.selection = null
        candidate.brain.memory = createTreeMemory()
        candidate.brain.movement = null
        candidate.brain.pendingDoor = null
        candidate.brain.nextThinkMs = clockMs
        candidate.brain.blockedUntilMs = 0
        candidate.evaluations = []
        candidate.interruption = 'original-spread-request'
      }
      const rotation = facing.get(id)
      if (rotation) {
        // Fold the actual native setter into the final Party brain, rather
        // than applying a stale second brain replacement after Party commits.
        const source = candidate.brain.originalFollow,
          locomotion = source?.locomotion
        if (
          move ||
          sourceOrders.has(id) ||
          !locomotion ||
          source.active ||
          source.pending ||
          locomotion.mode !== null ||
          candidate.brain.movement ||
          candidate.brain.pendingDoor ||
          candidate.brain.fault ||
          originalLocomotionCurrentAid(
            (cleanup?.after ?? agent.brain).originalFollow!.locomotion!,
            service.clockMs,
            service.originalProfile(agent),
          ) !== rotation.beforeWord
        )
          invalid('compound follower rotation requires an unchanged idle pose')
        if (candidate === agent) candidate = { ...agent, brain: clone(agent.brain) }
        candidate.brain.originalFollow!.locomotion = {
          ...locomotion,
          direction: ((rotation.afterWord >>> 11) & 7) as OriginalDirection,
        }
      }
      seeds.set(id, candidate)
      if (candidate !== agent) movementOperations.push(...(target.movementPlans.get(candidate.brain) ?? []))
      const state = states.get(target.map.id!)!
      state.brains.push(candidate.brain)
      if (binding) (state.dynamicFollowers as DynamicFollowerBinding[]).push(binding)
    }
    const prepared = AuthorityAi.prepareWorldCandidate(
      services,
      view,
      states,
      partyCandidate,
      new Map(view.rows.map(({ mapId, service }) => [mapId, service.clockMs])),
      true,
      seeds,
    )
    return Object.freeze({ ...prepared, movementOperations: Object.freeze(movementOperations) })
  }
  private static prepareWorldCandidate(
    services: ReadonlyMap<string, AuthorityAi>,
    view: WorldAiView,
    states: ReadonlyMap<string, unknown>,
    partyCandidate: PartySnapshot | undefined,
    clocks: ReadonlyMap<string, number>,
    preserve: boolean,
    seeds: ReadonlyMap<string, Agent> = new Map(),
    registeredGold?: ReadonlyMap<string, AuthorityEntity>,
    generatedRegistry?: ReviewedGeneratedAiRegistry,
    itemRegistry?: ReviewedItemAiRegistry,
    containerRegistry?: ReviewedContainerAiRegistry,
    projectileRegistry?: ReviewedProjectileAiRegistry,
    bloodRegistry?: ReviewedBloodAiRegistry,
  ): PreparedWorldAiRestore {
    const registryManager = view.rows[0].service.map.entityManager,
      originalRegistry = registryManager.entities
    const generated = generatedRegistry && generatedRegistries.get(generatedRegistry),
      items = itemRegistry && itemRegistries.get(itemRegistry),
      containers = containerRegistry && containerRegistries.get(containerRegistry),
      projectiles = projectileRegistry && projectileRegistries.get(projectileRegistry),
      bloods = bloodRegistry && bloodRegistries.get(bloodRegistry)
    if (
      generatedRegistry &&
      (!generated ||
        generatedRegistry.entityRegistry !== generated.registry ||
        (registeredGold && registeredGold !== (generated.registry as unknown)))
    )
      invalid('unreviewed or mismatched generated registry capability')
    if (
      itemRegistry &&
      (!items ||
        itemRegistry.entityRegistry !== items.registry ||
        (registeredGold && registeredGold !== (items.registry as unknown)) ||
        (generated && generated.registry !== items.registry))
    )
      invalid('unreviewed or mismatched item registry capability')
    if (
      containerRegistry &&
      (!containers ||
        containerRegistry.entityRegistry !== containers.registry ||
        (registeredGold && registeredGold !== (containers.registry as unknown)) ||
        (generated && generated.registry !== containers.registry) ||
        (items && items.registry !== containers.registry))
    )
      invalid('unreviewed or mismatched Container registry capability')
    if (
      projectileRegistry &&
      (!projectiles ||
        projectileRegistry.entityRegistry !== projectiles.registry ||
        projectiles.manager !== registryManager ||
        (registeredGold && registeredGold !== (projectiles.registry as unknown)) ||
        (generated && generated.registry !== projectiles.registry) ||
        (items && items.registry !== projectiles.registry) ||
        (containers && containers.registry !== projectiles.registry))
    )
      invalid('unreviewed or mismatched projectile registry capability')
    if (
      bloodRegistry &&
      (!bloods ||
        bloodRegistry.entityRegistry !== bloods.registry ||
        bloods.manager !== registryManager ||
        (registeredGold && registeredGold !== (bloods.registry as unknown)) ||
        (generated && generated.registry !== bloods.registry) ||
        (items && items.registry !== bloods.registry) ||
        (containers && containers.registry !== bloods.registry) ||
        (projectiles && projectiles.registry !== bloods.registry))
    )
      invalid('unreviewed or mismatched blood registry capability')
    const pendingRegistry =
      ((generated?.registry ??
        items?.registry ??
        containers?.registry ??
        projectiles?.registry ??
        bloods?.registry) as unknown as ReadonlyMap<string, AuthorityEntity> | undefined) ?? registeredGold
    const original = [...originalRegistry],
      next = pendingRegistry ? [...pendingRegistry] : original,
      reviewedIds = new Set([
        ...(generated?.members.map(row => row.id) ?? []),
        ...(items?.members.map(row => row.id) ?? []),
        ...(containers?.members.map(row => row.id) ?? []),
        ...(projectiles?.members.map(row => row.id) ?? []),
        ...(bloods?.members.map(row => row.id) ?? []),
      ])
    const checkRegistry = () => {
      if (!pendingRegistry) return
      if (
        (!(pendingRegistry instanceof Map) && readOwnedRegistryGenerationMetadata(pendingRegistry) === null) ||
        next.length < original.length ||
        originalRegistry.size !== original.length ||
        [...originalRegistry].some(
          ([id, entity], index) => original[index]?.[0] !== id || original[index]?.[1] !== entity,
        ) ||
        pendingRegistry.size !== next.length ||
        [...pendingRegistry].some(([id, entity], index) => next[index]?.[0] !== id || next[index]?.[1] !== entity) ||
        original.some(([id, entity], index) => next[index]?.[0] !== id || next[index]?.[1] !== entity) ||
        next
          .slice(original.length)
          .some(
            ([id, entity]) =>
              originalRegistry.has(id) ||
              !entity ||
              !entity.base ||
              !entity.map ||
              entity.id !== id ||
              entity.sourcePath !== id ||
              !sameAuthorityWorld(view.rows[0].service.map, entity.map) ||
              (!reviewedIds.has(id) && (entity.base.type !== 'Gold' || entity.base.prototype !== 9076)),
          )
      )
        invalid(
          generated
            ? 'world AI pending generated registry'
            : containers
              ? 'world AI pending Container registry'
              : 'world AI pending Gold registry',
        )
      if (generated) {
        if (
          next.length !== generated.entries.length ||
          next.some(
            ([id, entity], index) =>
              generated.entries[index]?.[0] !== id || generated.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('generated capability registry changed')
        for (const member of generated.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('generated registry member changed')
        for (const row of generated.graphs)
          if (
            row.graph.objects.length !== row.objects.length ||
            row.graph.objects.some((entity, index) => entity !== row.objects[index])
          )
            invalid('generated registry graph changed')
      }
      if (items) {
        if (
          next.length !== items.entries.length ||
          next.some(
            ([id, entity], index) =>
              items.entries[index]?.[0] !== id || items.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('item capability registry changed')
        for (const member of items.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('item registry member changed')
      }
      if (containers) {
        if (
          next.length !== containers.entries.length ||
          next.some(
            ([id, entity], index) =>
              containers.entries[index]?.[0] !== id || containers.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('Container capability registry changed')
        for (const member of containers.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('Container registry member changed')
      }
      if (projectiles) {
        if (
          next.length !== projectiles.entries.length ||
          next.some(
            ([id, entity], index) =>
              projectiles.entries[index]?.[0] !== id || projectiles.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('projectile capability registry changed')
        for (const member of projectiles.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('projectile registry member changed')
      }
      if (bloods) {
        if (
          next.length !== bloods.entries.length ||
          next.some(
            ([id, entity], index) =>
              bloods.entries[index]?.[0] !== id || bloods.entries[index]?.[1] !== (entity as unknown),
          )
        )
          invalid('blood capability registry changed')
        for (const member of bloods.members)
          if (
            pendingRegistry.get(member.id) !== (member.entity as unknown) ||
            !member.entity.base ||
            !member.entity.map ||
            member.entity.id !== member.id ||
            member.entity.sourcePath !== member.id ||
            member.entity.base.type !== member.type ||
            member.entity.base.prototype !== member.prototype ||
            !sameAuthorityWorld(view.rows[0].service.map, member.entity.map as unknown as AuthorityMap)
          )
            invalid('blood registry member changed')
      }
    }
    const checkGenerated = () => {
      checkRegistry()
      for (const row of generated?.graphs ?? []) {
        const result: unknown = row.lineage(generated!.registry)
        if (result !== undefined) {
          if (
            result &&
            (typeof result === 'object' || typeof result === 'function') &&
            typeof (result as { then?: unknown }).then === 'function'
          )
            void Promise.resolve(result).catch(() => {})
          invalid('generated lineage validation must complete synchronously')
        }
      }
      if (items) {
        checkItemSourceService(items.service)
        items.service.assertSourceRegistry(items.universe, items.registry)
        for (const member of items.members) member.source.assertCurrent()
        checkItemSourceService(items.service)
        items.service.assertSourceRegistry(items.universe, items.registry)
      }
      if (containers) {
        checkContainerSourceService(containers.service, containers.ownership)
        containers.service.assertSourceRegistry(containers.universe, containers.registry)
        for (const member of containers.members) member.source.assertCurrent()
        checkContainerSourceService(containers.service, containers.ownership)
        containers.service.assertSourceRegistry(containers.universe, containers.registry)
      }
      if (projectiles) {
        assertAuthorityProjectileRestoreBindings(
          projectiles.owner,
          projectiles.restore,
          projectiles.manager,
          projectiles.registry,
        )
        for (const member of projectiles.members) member.source.assertCurrent()
        assertAuthorityProjectileRestoreBindings(
          projectiles.owner,
          projectiles.restore,
          projectiles.manager,
          projectiles.registry,
        )
      }
      if (bloods) {
        assertAuthorityBloodRestoreBindings(bloods.owner, bloods.restore, bloods.manager, bloods.registry)
        for (const member of bloods.members) member.source.assertCurrent()
        assertAuthorityBloodRestoreBindings(bloods.owner, bloods.restore, bloods.manager, bloods.registry)
      }
      checkRegistry()
    }
    checkGenerated()
    const assigned = new Set<string>(),
      byMap = new Map<string, AiRestoreMetadata>()
    const plans = view.rows.map(({ mapId, service }) => {
      const state = states.get(mapId)
      if (!state || typeof state !== 'object' || !Array.isArray((state as AuthorityAiSnapshot).brains))
        invalid('world AI checkpoint state')
      const owned = new Map<string, Agent>()
      for (const raw of (state as AuthorityAiSnapshot).brains) {
        if (!raw || typeof raw.id !== 'string' || assigned.has(raw.id) || !view.agents.has(raw.id))
          invalid('world AI checkpoint brain partition')
        const source = view.agents.get(raw.id)!
        if (
          source.service !== service &&
          (!view.dynamic.has(raw.id) || source.agent.profile.id !== 'engine:dynamic-follower')
        )
          invalid('world AI authored brain migration')
        if (!service.profileBound(source.agent.entity, source.agent.profile))
          invalid('world AI candidate profile binding')
        assigned.add(raw.id)
        owned.set(raw.id, seeds.get(raw.id) ?? source.agent)
      }
      const validated = service.restoreCandidate(
        state,
        clocks.get(mapId)!,
        partyCandidate,
        owned,
        [...owned.keys()].filter(id => view.dynamic.has(id)),
        false,
      )
      let candidateAgents = sorted(
        [...validated.candidates].map(([id, brain]) => {
          const seed = owned.get(id)!,
            original = view.agents.get(id)!.agent
          return [
            id,
            preserve && seed === original
              ? original
              : { ...seed, brain, evaluations: [], interruption: preserve ? seed.interruption : 'checkpoint-restore' },
          ] as const
        }),
      )
      let candidateBindings = sorted(validated.bindings)
      if (
        preserve &&
        candidateAgents.size === service.agents.size &&
        [...candidateAgents].every(([id, agent]) => service.agents.get(id) === agent)
      )
        candidateAgents = service.agents
      if (
        preserve &&
        JSON.stringify(service.followerRows(candidateBindings)) === JSON.stringify(service.followerRows())
      )
        candidateBindings = service.dynamicBindings
      const metadata: AiRestoreMetadata = Object.freeze({
        positions: new Map(
          [...sorted(validated.positions)].map(([id, point]) => [id, Object.freeze([...point]) as unknown as Position]),
        ),
        screenOffsets: new Map(
          [...validated.candidates].map(([id, brain]) => [
            id,
            Object.freeze([...service.brainOffset(owned.get(id)!.entity, brain)]) as readonly [number, number],
          ]),
        ),
        originalPoses: new Map(
          [...validated.candidates]
            .filter(([, brain]) => brain.originalFollow)
            .map(([id, brain]) => [
              id,
              Object.freeze({
                currentAid: originalLocomotionCurrentAid(
                  brain.originalFollow!.locomotion!,
                  clocks.get(mapId)!,
                  service.originalProfile(owned.get(id)!),
                ),
                mainGoal: !!(brain.originalFollow!.active || brain.originalFollow!.pending),
              }),
            ]),
        ),
        reservations: Object.freeze(
          validated.reservations.map(point => Object.freeze([...point]) as unknown as Position),
        ),
        segments: Object.freeze(
          [...validated.candidates.values()].flatMap(brain => {
            const steps = brain.movement ? [brain.movement] : service.originalCrossings(owned.get(brain.id)!, brain)
            return steps.map(edge =>
              Object.freeze({
                id: brain.id,
                from: Object.freeze([...edge.from]) as unknown as Position,
                to: Object.freeze([...edge.to]) as unknown as Position,
              }),
            )
          }),
        ),
        pendingDoors: Object.freeze(
          [...validated.candidates.values()].flatMap(brain =>
            brain.pendingDoor
              ? [
                  Object.freeze({
                    id: brain.pendingDoor.id,
                    location: Object.freeze([...brain.pendingDoor.location]) as unknown as Position,
                    actorId: brain.id,
                  }),
                ]
              : [],
          ),
        ),
      })
      byMap.set(mapId, metadata)
      const changed =
        candidateAgents !== service.agents ||
        candidateBindings !== service.dynamicBindings ||
        clocks.get(mapId) !== service.clockMs
      if (!Number.isSafeInteger(service.revision + 2)) invalid('world AI revision overflow')
      return {
        mapId,
        service,
        agents: service.agents,
        bindings: service.dynamicBindings,
        revision: service.revision,
        clock: service.clockMs,
        candidateAgents,
        candidateBindings,
        candidateClock: clocks.get(mapId)!,
        changed,
      }
    })
    if (assigned.size !== view.agents.size) invalid('world AI omitted brain/dynamic identity')
    const dynamicPlacements = Object.freeze(
      [...view.dynamic.keys()].map(id => {
        const owner = plans.find(plan => plan.candidateAgents.has(id))!
        return Object.freeze({
          id,
          mapId: owner.mapId,
          location: Object.freeze([...owner.candidateAgents.get(id)!.brain.location]) as unknown as Position,
        })
      }),
    )
    // Capture immutable ECS/service identities. The host may change only poses,
    // tile buckets and sector Maps before apply; no registry is edited eagerly.
    const fields: { object: object; key: PropertyKey; value: unknown; descriptor: PropertyDescriptor | undefined }[] =
      []
    const capture = (object: object, keys: readonly PropertyKey[]) => {
      for (const key of keys)
        fields.push({
          object,
          key,
          value: (object as Record<PropertyKey, unknown>)[key],
          descriptor: Object.getOwnPropertyDescriptor(object, key),
        })
    }
    const maps: { value: ReadonlyMap<unknown, unknown>; entries: readonly (readonly [unknown, unknown])[] }[] = []
    const captureMap = (value: ReadonlyMap<unknown, unknown>) => maps.push({ value, entries: [...value] })
    captureMap(services)
    captureMap(originalRegistry)
    if (pendingRegistry) captureMap(pendingRegistry)
    const agentStates = [...view.agents].map(([id, { service, agent }]) => ({
      id,
      service,
      agent,
      brain: agent.brain,
      contents: JSON.stringify(agent.brain),
      profile: JSON.stringify(agent.profile),
      entity: agent.entity,
      source: service.map,
      origin: position(agent.entity),
      location: agent.entity.base.location,
    }))
    const agentStateById = new Map(agentStates.map(row => [row.id, row]))
    for (const { service } of view.rows) {
      capture(service, ['map', 'dynamicCatalog', 'leaders', 'reviewedBindings', 'disposed', 'originalFollowerServices'])
      if (service.originalFollowerServices) capture(service.originalFollowerServices, ['nearProbe'])
      capture(service.map, [
        'id',
        'width',
        'height',
        'entityManager',
        'authorityWorld',
        'getTile',
        'getSectorFromLocation',
      ])
      capture(service.map.entityManager, ['entities'])
      captureMap(service.dynamicCatalog)
      captureMap(service.leaders)
      captureMap(service.reviewedBindings)
      if (service.map.authorityWorld) {
        capture(service.map.authorityWorld, ['maps'])
        captureMap(service.map.authorityWorld.maps)
      }
      for (const dynamic of service.dynamicCatalog.values()) {
        capture(dynamic, ['definition', 'entity', 'homeMap'])
      }
    }
    for (const row of agentStates) {
      const entity = row.entity
      capture(row.agent, ['entity', 'profile', 'trees', 'brain', 'evaluations', 'interruption'])
      capture(entity, ['id', 'sourcePath', 'base', 'npc', 'critter'])
      capture(entity.base, ['type', 'prototype', 'flags', 'location'])
      if (entity.npc) capture(entity.npc, ['aiProfile', 'flags'])
      if (entity.critter) capture(entity.critter, ['flags'])
    }
    const leaders = new Map<string, AuthorityEntity>()
    for (const plan of plans)
      for (const binding of plan.candidateBindings.values())
        if (binding.leaderId) {
          const leader = plan.service.registeredLeader(binding.leaderId)
          if (!leader || (leaders.has(binding.leaderId) && leaders.get(binding.leaderId) !== leader))
            invalid('world AI leader identity')
          leaders.set(binding.leaderId, leader)
        }
    for (const leader of leaders.values()) {
      capture(leader, ['id', 'sourcePath', 'base', 'critter'])
      capture(leader.base, ['type', 'prototype', 'flags'])
    }
    const sectorAt = (map: AuthorityMap, point: Position): PlacementSector | null => {
      const lookup = (map as PlacementMap).getSectorFromLocation
      if (lookup === undefined) return null
      if (typeof lookup !== 'function') invalid('world AI sector registry')
      const sector = lookup.call(map, new Location(point))
      if (!sector || !(sector.entities instanceof Map)) invalid('world AI unloaded sector')
      return sector
    }
    const placements = plans.flatMap(plan =>
      [...plan.candidateAgents].map(([id, agent]) => {
        const old = agentStateById.get(id)!,
          point = [...agent.brain.location] as Position
        const sourceTile = old.source.getTile(...old.origin),
          targetTile = plan.service.map.getTile(...point)
        if (!sourceTile?.type || !targetTile?.type || !plan.service.inBounds(point))
          invalid('world AI candidate loaded placement')
        capture(sourceTile, ['type'])
        capture(targetTile, ['type'])
        const sourceSector = sectorAt(old.source, old.origin),
          targetSector = sectorAt(plan.service.map, point)
        if (!!sourceSector !== !!targetSector) invalid('world AI mixed sector registries')
        return {
          ...old,
          target: plan.service,
          point,
          sourceTile,
          targetTile,
          sourceSector,
          targetSector,
          candidate: agent,
        }
      }),
    )
    const values: Parameters<typeof prepareOwnWrites>[0] = []
    for (const plan of plans)
      if (plan.changed)
        values.push(
          [plan.service, 'agents', plan.candidateAgents],
          [plan.service, 'dynamicBindings', plan.candidateBindings],
          [plan.service, 'clockMs', plan.candidateClock],
          [plan.service, 'revision', plan.revision + 1],
        )
    const transaction = prepareOwnWrites(values)
    const stateFields = plans.flatMap(plan =>
      (['agents', 'dynamicBindings', 'clockMs', 'revision'] as const).map(key => ({
        plan,
        key,
        previous: Object.getOwnPropertyDescriptor(plan.service, key),
        value:
          key === 'agents'
            ? plan.agents
            : key === 'dynamicBindings'
              ? plan.bindings
              : key === 'clockMs'
                ? plan.clock
                : plan.revision,
        next:
          key === 'agents'
            ? plan.candidateAgents
            : key === 'dynamicBindings'
              ? plan.candidateBindings
              : key === 'clockMs'
                ? plan.candidateClock
                : plan.revision + 1,
      })),
    )
    const descriptorEqual = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
      a === undefined || b === undefined
        ? a === b
        : a.value === b.value &&
          a.get === b.get &&
          a.set === b.set &&
          a.writable === b.writable &&
          a.enumerable === b.enumerable &&
          a.configurable === b.configurable
    const mapEqual = (value: ReadonlyMap<unknown, unknown>, expected: readonly (readonly [unknown, unknown])[]) => {
      const actual = [...value]
      return (
        actual.length === expected.length &&
        actual.every(([key, entry], index) => key === expected[index][0] && entry === expected[index][1])
      )
    }
    const beforeMaps = plans.flatMap(plan => [
      { value: plan.agents, entries: [...plan.agents] },
      { value: plan.bindings, entries: [...plan.bindings] },
    ])
    const afterMaps = plans.flatMap(plan => [
      { value: plan.candidateAgents, entries: [...plan.candidateAgents] },
      { value: plan.candidateBindings, entries: [...plan.candidateBindings] },
    ])
    const afterBrains = plans.flatMap(plan =>
      [...plan.candidateAgents.values()].map(agent => ({
        agent,
        brain: agent.brain,
        contents: JSON.stringify(agent.brain),
        evaluations: agent.evaluations,
        interruption: agent.interruption,
      })),
    )
    const preflight = (after: boolean) => {
      checkGenerated()
      for (const field of fields) {
        const candidateRegistry = pendingRegistry && field.object === registryManager && field.key === 'entities'
        const value = candidateRegistry ? pendingRegistry : field.value
        const ownedProperty = candidateRegistry && readOwnedRegistryProperty(field.object, field.key)
        const descriptor =
          candidateRegistry && field.descriptor && !ownedProperty ? { ...field.descriptor, value } : field.descriptor
        if (
          (field.object as Record<PropertyKey, unknown>)[field.key] !== value ||
          !descriptorEqual(Object.getOwnPropertyDescriptor(field.object, field.key), descriptor)
        )
          invalid('stale world AI instance identity')
      }
      for (const field of stateFields) {
        const expected =
          after && field.plan.changed
            ? { value: field.next, writable: true, configurable: true, enumerable: field.previous?.enumerable ?? true }
            : field.previous
        if (!descriptorEqual(Object.getOwnPropertyDescriptor(field.plan.service, field.key), expected))
          invalid('stale world AI service descriptor')
      }
      for (const plan of plans)
        if (
          plan.service.disposed ||
          plan.service.revision !== (after && plan.changed ? plan.revision + 1 : plan.revision) ||
          plan.service.clockMs !== (after ? plan.candidateClock : plan.clock) ||
          plan.service.agents !== (after ? plan.candidateAgents : plan.agents) ||
          plan.service.dynamicBindings !== (after ? plan.candidateBindings : plan.bindings)
        )
          invalid(after ? 'superseded world AI rollback' : 'stale world AI candidate')
      for (const row of [...maps, ...beforeMaps, ...(after ? afterMaps : [])])
        if (!mapEqual(row.value, row.entries)) invalid('stale world AI registry contents')
      for (const row of agentStates)
        if (
          row.agent.brain !== row.brain ||
          JSON.stringify(row.agent.brain) !== row.contents ||
          JSON.stringify(row.agent.profile) !== row.profile
        )
          invalid('stale world AI source brain/profile')
      if (after)
        for (const row of afterBrains)
          if (
            row.agent.brain !== row.brain ||
            JSON.stringify(row.agent.brain) !== row.contents ||
            row.agent.evaluations !== row.evaluations ||
            row.agent.interruption !== row.interruption
          )
            invalid('superseded world AI brain rollback')
      for (const row of placements) {
        const entity = row.entity,
          map = row.target.map
        if (
          map.entityManager.entities.get(entity.id) !== entity ||
          entity.map !== map ||
          entity.base.location !== row.location ||
          !samePosition(position(entity), row.point) ||
          row.source.getTile(...row.origin) !== row.sourceTile ||
          map.getTile(...row.point) !== row.targetTile ||
          !row.targetTile.type ||
          (row.targetTile.Npc as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== entity ||
          (row.sourceTile !== row.targetTile &&
            (row.sourceTile.Npc as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== undefined) ||
          sectorAt(row.source, row.origin) !== row.sourceSector ||
          sectorAt(map, row.point) !== row.targetSector ||
          (row.targetSector && row.targetSector.entities.get(entity.id) !== entity) ||
          (row.sourceSector && row.sourceSector !== row.targetSector && row.sourceSector.entities.has(entity.id))
        )
          invalid('unplaced world AI candidate')
      }
      for (const plan of plans)
        for (const binding of plan.candidateBindings.values())
          if (binding.leaderId && plan.service.registeredLeader(binding.leaderId) !== leaders.get(binding.leaderId))
            invalid('stale world AI leader')
      // Inventory/ECS proxy descriptors can be locked after preparation. Validate
      // all writable service fields together before the first registry change.
      prepareOwnWrites(values)
    }
    const owners = new Set(
      view.rows
        .map(row => row.service.#followerRuntime)
        .filter((owner): owner is AuthorityOriginalFollowerAi => owner !== null),
    )
    if (owners.size > 1) invalid('world follower runtime partition differs')
    const timerRestore = !preserve && owners.size ? [...owners][0]!.prepareRestore(states, clocks) : undefined
    let applied = false,
      finished = false
    return Object.freeze({
      byMap,
      dynamicPlacements,
      movementOperations: Object.freeze([]),
      apply: () => {
        if (applied || finished) invalid('stale/replayed world AI transaction')
        preflight(false)
        transaction.apply()
        applied = true
        try {
          timerRestore?.apply()
        } catch (error) {
          transaction.rollback()
          applied = false
          finished = true
          throw error
        }
      },
      rollback: () => {
        if (!applied) return
        preflight(true)
        timerRestore?.rollback()
        transaction.rollback()
        for (const plan of plans) if (plan.changed) plan.service.revision = plan.revision + 2
        applied = false
        finished = true
      },
    })
  }
  private restoreCandidate(
    value: unknown,
    clockMs: number,
    candidateParty: PartySnapshot | undefined,
    agents: ReadonlyMap<string, Agent> = this.agents,
    dynamicIds: Iterable<string> = this.dynamicBindings.keys(),
    requireLive = true,
  ) {
    const dynamic = this.dynamicCatalog.size > 0
    if (
      !exactKeys(value, [
        'version',
        'clockMs',
        'brains',
        ...(dynamic ? ['dynamicFollowers'] : []),
        ...(this.#followerRuntime ? ['followerTimers'] : []),
      ]) ||
      value.version !== this.snapshotVersion() ||
      value.clockMs !== clockMs ||
      !integer(clockMs) ||
      clockMs < 0 ||
      !Array.isArray(value.brains) ||
      value.brains.length !== agents.size
    )
      invalid('checkpoint clock/catalog')
    const bindings = dynamic
      ? this.followersFromParty(candidateParty!, dynamicIds)
      : new Map<string, DynamicFollowerBinding>()
    if (dynamic) {
      const raw = value as Record<string, unknown>
      if (
        !Array.isArray(raw.dynamicFollowers) ||
        raw.dynamicFollowers.some(row => !exactKeys(row, ['objectId', 'leaderId', 'state'])) ||
        JSON.stringify(
          raw.dynamicFollowers.map(row => ({ objectId: row.objectId, leaderId: row.leaderId, state: row.state })),
        ) !== JSON.stringify(this.followerRows(bindings))
      )
        invalid('checkpoint dynamic follower catalog/membership')
    }
    const candidates = new Map<string, Brain>(),
      reservations: Position[] = []
    for (const raw of value.brains) {
      if (
        !raw ||
        typeof raw !== 'object' ||
        typeof (raw as Brain).id !== 'string' ||
        !agents.has((raw as Brain).id) ||
        !exactKeys(
          raw,
          this.original(agents.get((raw as Brain).id)!) ? [...BRAIN_KEYS, 'originalFollow'] : BRAIN_KEYS,
        ) ||
        candidates.has(raw.id as string)
      )
        invalid('checkpoint brain identity')
      const id = raw.id as string,
        agent = agents.get(id)!,
        profile = agent.profile
      if (requireLive && !this.registeredAgent(agent)) invalid('checkpoint NPC identity')
      if (
        !validPosition(raw.location) ||
        !this.inBounds(raw.location) ||
        !integer(raw.waypointIndex) ||
        raw.waypointIndex < 0 ||
        raw.waypointIndex >= profile.waypoints.length ||
        ![raw.nextThinkMs, raw.blockedUntilMs].every(time => integer(time) && time >= 0 && time <= clockMs + 600000) ||
        !integer(raw.followSearchOffset) ||
        raw.followSearchOffset < 0 ||
        raw.followSearchOffset >= 4 * (this.companion(agent, bindings)?.followDistance ?? 1) ||
        (raw.fault !== null && (typeof raw.fault !== 'string' || raw.fault.length > 4096))
      )
        invalid('checkpoint brain data')
      const order = this.validateOrder(agent, raw.order, bindings),
        selection = validateUtilitySelection(raw.selection, clockMs)
      const binding = bindings.get(id)
      const originalFollow = this.original(agent)
        ? validateOriginalFollowerState(raw.originalFollow, clockMs)
        : undefined
      if (originalFollow) {
        originalFollow.locomotion = validateOriginalLocomotionState(
          originalFollow.locomotion,
          clockMs,
          this.originalProfile(agent),
        )
        const state = originalFollow.locomotion,
          goal = originalFollow.active
        if (
          (state.segmentTarget !== null &&
            (!goal?.steering ||
              !samePosition(state.segmentTarget as Position, goal.steering.to) ||
              state.direction !== goal.steering.direction ||
              state.mode !== goal.requestedMode)) ||
          (goal?.steering &&
            (state.segmentTarget === null ||
              !raw.location.every(
                (coordinate, axis) =>
                  coordinate === goal.steering!.from[axis] || coordinate === goal.steering!.to[axis],
              ))) ||
          (goal?.path && !goal.steering && !samePosition(raw.location, goal.path[goal.pathIndex])) ||
          (state.mode !== null && (!goal || !['separate', 'approach'].includes(goal.phase))) ||
          (state.mode === null && goal?.steering)
        )
          invalid('checkpoint original locomotion/path')
      }
      if (!originalFollow && selection?.intentId === 'original-follow')
        invalid('checkpoint original intent on engine policy')
      if (
        originalFollow &&
        (raw.followSearchOffset !== 0 ||
          raw.movement !== null ||
          (binding?.state !== 'following' && (originalFollow.pending !== null || originalFollow.active !== null)) ||
          (originalFollow.pending && originalFollow.pending.leaderId !== binding?.leaderId) ||
          (originalFollow.active && originalFollow.active.leaderId !== binding?.leaderId) ||
          (selection && selection.intentId !== 'idle' && selection.intentId !== 'original-follow') ||
          (selection?.intentId === 'original-follow' &&
            (!originalFollow.active || !['separate', 'approach'].includes(originalFollow.active.phase))))
      )
        invalid('checkpoint original follower goal/binding')
      if (
        (binding &&
          (binding.state === 'unaffiliated'
            ? order.kind !== 'patrol'
            : order.kind !== (binding.state === 'following' ? 'follow' : 'wait'))) ||
        (binding &&
          binding.state !== 'following' &&
          (selection !== null || raw.movement !== null || raw.pendingDoor !== null))
      )
        invalid('checkpoint inactive dynamic follower')
      const perception = this.validatePerception(agent, raw, clockMs)
      if (order.kind !== 'follow' && raw.followSearchOffset !== 0) invalid('checkpoint inactive follow search')
      const expectedTarget =
        selection?.intentId === 'idle'
          ? 'self'
          : selection?.intentId === 'original-follow'
            ? `original-leader:${this.companion(agent, bindings)?.ownerId}`
            : selection?.intentId === 'follow'
              ? `leader:${this.companion(agent, bindings)?.ownerId}`
              : selection?.intentId === 'fight'
                ? `enemy:${profile.combat?.targetId}`
                : selection?.intentId === 'investigate' && perception.lastSeen
                  ? sightingKey(perception.lastSeen)
                  : key(selection?.intentId === 'patrol' ? profile.waypoints[raw.waypointIndex] : profile.home)
      if (
        selection &&
        (!agent.trees.has(selection.intentId) ||
          selection.targetKey !== expectedTarget ||
          (selection.intentId === 'follow' || selection.intentId === 'original-follow'
            ? order.kind !== 'follow'
            : selection.intentId !== 'idle' && order.kind !== 'patrol'))
      )
        invalid('checkpoint intent target')
      if (
        selection?.intentId === 'investigate' &&
        (!perception.lastSeen ||
          perception.visible ||
          perception.lastSeen.generation <= perception.consumedGeneration ||
          distance(perception.lastSeen.position, profile.home) > profile.leash ||
          distance(raw.location, profile.home) > profile.leash)
      )
        invalid('checkpoint investigation')
      if (
        selection?.intentId === 'fight' &&
        (!profile.combat ||
          !perception.visible ||
          perception.lastSeen?.targetId !== profile.combat.targetId ||
          distance(perception.lastSeen.position, profile.home) > profile.leash ||
          distance(raw.location, profile.home) > profile.leash)
      )
        invalid('checkpoint combat intent')
      const memory = selection
        ? validateTreeMemory(agent.trees.get(selection.intentId)!, raw.memory, clockMs)
        : validateTreeMemory(agent.trees.get('idle')!, raw.memory, clockMs)
      if (!selection && Object.keys(memory.active).length) invalid('orphaned task progress')
      if (
        patrolDwelling(memory) &&
        !this.patrolArrived(agent, { waypointIndex: raw.waypointIndex, location: raw.location })
      )
        invalid('checkpoint waypoint wait')
      if (raw.movement !== null) {
        const segment = raw.movement
        if (
          !exactKeys(segment, ['from', 'to', 'startedAtMs']) ||
          !validPosition(segment.from) ||
          !validPosition(segment.to) ||
          !this.inBounds(segment.to) ||
          !samePosition(raw.location, segment.from) ||
          Math.max(Math.abs(segment.to[0] - segment.from[0]), Math.abs(segment.to[1] - segment.from[1])) !== 1 ||
          !integer(segment.startedAtMs) ||
          segment.startedAtMs < 0 ||
          segment.startedAtMs > clockMs ||
          clockMs - segment.startedAtMs >= profile.stepGameMs ||
          !selection ||
          !['return-to-post', 'patrol', 'follow', 'investigate', 'fight'].includes(selection.intentId) ||
          !Object.keys(memory.active).some(
            id =>
              id === 'return.move' ||
              id === 'patrol.move' ||
              id === 'follow.move' ||
              id === 'investigate.move' ||
              id === 'fight.move',
          ) ||
          ((selection.intentId === 'investigate' ||
            (selection.intentId === 'patrol' && !!profile.waypointArrivalRadius)) &&
            distance(segment.to, profile.home) > profile.leash)
        )
          invalid('checkpoint movement')
        reservations.push([...segment.to])
      }
      if (raw.pendingDoor !== null) {
        const pending = raw.pendingDoor
        if (
          !this.navigation ||
          !exactKeys(pending, ['id', 'location', 'intentId', 'targetKey']) ||
          typeof pending.id !== 'string' ||
          !pending.id.length ||
          pending.id.length > 1024 ||
          !validPosition(pending.location) ||
          !this.inBounds(pending.location) ||
          !selection ||
          !['return-to-post', 'patrol', 'follow', 'original-follow', 'investigate', 'fight'].includes(
            selection.intentId,
          ) ||
          pending.intentId !== selection.intentId ||
          pending.targetKey !== selection.targetKey ||
          distance(raw.location, pending.location) !== 1 ||
          raw.movement !== null ||
          !Object.keys(memory.active).some(
            id =>
              id === 'return.move' ||
              id === 'patrol.move' ||
              id === 'follow.move' ||
              id === 'original-follow.move' ||
              id === 'investigate.move' ||
              id === 'fight.move',
          ) ||
          ((selection.intentId === 'investigate' ||
            (selection.intentId === 'patrol' && !!profile.waypointArrivalRadius)) &&
            distance(pending.location, profile.home) > profile.leash)
        )
          invalid('checkpoint pending door')
      }
      if (
        raw.fault !== null &&
        (selection || raw.movement || raw.pendingDoor || originalFollow?.pending || originalFollow?.active)
      )
        invalid('faulted active brain')
      const candidate = clone({
        ...raw,
        selection,
        memory,
        order,
        ...perception,
        ...(originalFollow ? { originalFollow } : {}),
      }) as unknown as Brain
      for (const edge of this.originalCrossings(agent, candidate)) {
        if (!this.inBounds(edge.to)) invalid('checkpoint original crossing bounds')
        reservations.push([...edge.to])
      }
      candidates.set(id, candidate)
    }
    const positions = new Map([...candidates].map(([id, brain]) => [id, brain.location]))
    return { candidates, bindings, positions, reservations }
  }
  prepareRestore(
    value: unknown,
    clockMs: number,
    candidateParty?: PartySnapshot,
    mode: 'local' | 'external' = 'local',
  ): PreparedAiRestore {
    if (this.#followerRuntime) invalid('follower timers require the complete world restore')
    if (mode !== 'local' && mode !== 'external') invalid('checkpoint placement mode')
    const { candidates, bindings, positions, reservations } = this.restoreCandidate(value, clockMs, candidateParty)
    const placement = mode === 'local' ? this.placement(positions) : { apply() {}, rollback() {} }
    const external = [...positions].map(([id, point]) => {
      const agent = this.agents.get(id)!,
        entity = agent.entity
      return {
        id,
        point: [...point] as Position,
        agent,
        entity,
        entityId: entity.id,
        base: entity.base,
        prototype: entity.base.prototype,
        npc: entity.npc,
        critter: entity.critter,
      }
    })
    const old = this.snapshot(),
      oldBindings = this.dynamicBindings,
      expected = this.revision
    let applied = false,
      appliedRevision = -1
    return {
      positions,
      reservations,
      movementOperations: Object.freeze([]),
      pendingDoors: [...candidates.values()].flatMap(brain =>
        brain.pendingDoor
          ? [{ id: brain.pendingDoor.id, location: [...brain.pendingDoor.location] as Position, actorId: brain.id }]
          : [],
      ),
      segments: [...candidates.values()].flatMap(brain =>
        (brain.movement ? [brain.movement] : this.originalCrossings(this.agents.get(brain.id)!, brain)).map(edge => ({
          id: brain.id,
          from: [...edge.from] as Position,
          to: [...edge.to] as Position,
        })),
      ),
      apply: () => {
        if (this.disposed || applied || this.revision !== expected) invalid('stale prepared AI restore')
        if (mode === 'external')
          for (const row of external) {
            const { entity } = row,
              tile = this.map.getTile(...row.point),
              map = this.map as PlacementMap
            if (
              this.agents.get(row.id) !== row.agent ||
              !this.registeredAgent(row.agent) ||
              entity.id !== row.entityId ||
              entity.base !== row.base ||
              entity.base.prototype !== row.prototype ||
              entity.npc !== row.npc ||
              entity.critter !== row.critter ||
              !samePosition(position(entity), row.point) ||
              !tile?.type ||
              (tile.Npc as Record<string, AuthorityEntity> | undefined)?.[row.entityId] !== entity
            )
              invalid('unplaced external AI restore')
            if (map.getSectorFromLocation !== undefined) {
              if (typeof map.getSectorFromLocation !== 'function') invalid('external AI restore sector registry')
              const sector = map.getSectorFromLocation(new Location(row.point))
              if (!sector || !(sector.entities instanceof Map) || sector.entities.get(row.entityId) !== entity)
                invalid('external AI restore sector membership')
            }
          }
        placement.apply()
        for (const [id, brain] of candidates) this.agents.get(id)!.brain = clone(brain)
        this.dynamicBindings = bindings
        this.clockMs = clockMs
        this.revision++
        appliedRevision = this.revision
        applied = true
      },
      rollback: () => {
        if (!applied) return
        if (this.disposed || this.revision !== appliedRevision) invalid('superseded AI restore rollback')
        placement.rollback()
        for (const brain of old.brains) this.agents.get(brain.id)!.brain = brain
        this.dynamicBindings = oldBindings
        this.clockMs = old.clockMs
        this.revision++
        applied = false
      },
    }
  }
  private validatePerception(
    agent: Agent,
    raw: Record<string, unknown>,
    clockMs: number,
  ): Pick<Brain, 'lastSeen' | 'visible' | 'nextSenseMs' | 'consumedGeneration' | 'sightingGeneration'> {
    const profile = agent.profile.perception
    if (
      typeof raw.visible !== 'boolean' ||
      !integer(raw.nextSenseMs) ||
      raw.nextSenseMs < 0 ||
      raw.nextSenseMs > clockMs + (profile?.senseGameMs ?? 0) ||
      !integer(raw.consumedGeneration) ||
      raw.consumedGeneration < 0 ||
      !integer(raw.sightingGeneration) ||
      raw.sightingGeneration < raw.consumedGeneration
    )
      invalid('checkpoint perception counters')
    if (!profile) {
      if (
        raw.lastSeen !== null ||
        raw.visible ||
        raw.nextSenseMs !== 0 ||
        raw.consumedGeneration !== 0 ||
        raw.sightingGeneration !== 0
      )
        invalid('checkpoint absent perception')
      return { lastSeen: null, visible: false, nextSenseMs: 0, consumedGeneration: 0, sightingGeneration: 0 }
    }
    let lastSeen: Sighting | null = null
    if (raw.lastSeen !== null) {
      const seen = raw.lastSeen
      if (
        !exactKeys(seen, ['targetId', 'position', 'seenAtMs', 'expiresAtMs', 'generation']) ||
        typeof seen.targetId !== 'string' ||
        !profile.targetIds.includes(seen.targetId) ||
        !this.registeredLeader(seen.targetId) ||
        !validPosition(seen.position) ||
        !this.inBounds(seen.position) ||
        !integer(seen.seenAtMs) ||
        seen.seenAtMs < 0 ||
        seen.seenAtMs > clockMs ||
        !integer(seen.expiresAtMs) ||
        seen.expiresAtMs !== seen.seenAtMs + profile.lastSeenGameMs ||
        seen.expiresAtMs <= clockMs ||
        !integer(seen.generation) ||
        seen.generation < 1 ||
        seen.generation !== raw.sightingGeneration
      )
        invalid('checkpoint sighting')
      lastSeen = clone(seen) as unknown as Sighting
    } else if (raw.visible) invalid('checkpoint visible sighting')
    return {
      lastSeen,
      visible: raw.visible as boolean,
      nextSenseMs: raw.nextSenseMs as number,
      consumedGeneration: raw.consumedGeneration as number,
      sightingGeneration: raw.sightingGeneration as number,
    }
  }
  private validateOrder(agent: Agent, value: unknown, bindings = this.dynamicBindings): CompanionOrder {
    if (exactKeys(value, ['kind']) && value.kind === 'patrol') return { kind: 'patrol' }
    if (
      !exactKeys(value, ['kind', 'leaderId']) ||
      !['follow', 'wait'].includes(value.kind as string) ||
      typeof value.leaderId !== 'string' ||
      value.leaderId !== this.companion(agent, bindings)?.ownerId ||
      !this.registeredLeader(value.leaderId)
    )
      invalid('checkpoint companion order')
    return { kind: value.kind as 'follow' | 'wait', leaderId: value.leaderId }
  }
  dispose() {
    this.#releasePlanningOffsets()
    this.#planningMap = null
    this.disposed = true
    this.revision++
    this.agents.clear()
    this.dynamicBindings.clear()
  }
}

const capturePlanningAi = AuthorityAi.prototype.capturePlanningOffsets,
  assertPlanningAi = AuthorityAi.prototype.assertPlanningOffsets
export function captureAuthorityAiPlanningOffsets(
  owner: AuthorityAi,
  expectedMap: AuthorityMap,
  actors: readonly WeakRef<AuthorityEntity>[],
): AuthorityAiPlanningOffsets {
  return capturePlanningAi.call(owner, expectedMap, actors)
}
export function assertAuthorityAiPlanningOffsets(
  cap: AuthorityAiPlanningOffsets,
  owner: AuthorityAi,
  expectedMap: AuthorityMap,
): void {
  assertPlanningAi.call(owner, cap, expectedMap)
}
