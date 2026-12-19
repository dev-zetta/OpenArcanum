import { authorityProfile } from '../../shared/profiler/runtime'
import type AuthorityProjectileBirths from './AuthorityProjectileBirths'
import { readOwnedRegistryProperty } from '../../shared/entity/OwnedRegistryGeneration'
// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { callbackFreeMetadataGlobals } from './AuthorityCallbackFreeMetadata'
import { types } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Manager, { type EntityAllocationLease, type StagedEntityRegistration } from '../../shared/entity/Manager'
import Prototype from '../../shared/entity/Prototype'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  ORIGINAL_OBJECT_LIGHT_SLOTS,
  createOriginalObjectLightState,
  restoreOriginalObjectLightState,
  synchronizeOriginalObjectLights,
  writeOriginalObjectLightPositions,
  setOriginalObjectLightFlags,
  clearOriginalObjectLightFlags,
  removeOriginalObjectLight,
  refreshOriginalObjectLightColors,
  advanceOriginalObjectLightFrame,
  originalObjectLightAnimationInterval,
  writeOriginalObjectLightRenderFlags,
  type OriginalObjectLightState,
  type OriginalObjectLightNode,
  type OriginalObjectLightSlot,
  type OriginalObjectLightAmbient,
} from '../../shared/render/OriginalObjectLightState'
import {
  readAuthorityPendingProjectileAllocation,
  prepareAuthorityProjectileCurrentArt,
} from './AuthorityProjectileBirths'
import {
  assertOriginalObjectLightContent,
  captureOriginalObjectLightEnvelope,
  resolveOriginalObjectLightSlots,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from './OriginalObjectLightContent'
import { originalPointLightQuery, originalPointLightContribution } from './OriginalPointLighting'
import type { OriginalSpellGeometryContext } from './OriginalSpellGeometry'
import { originalSpellLocationXY } from './OriginalSpellGeometry'
import type { OriginalSpellLocation } from './OriginalSpellAdmission'
import {
  createLightProjectionResource,
  type LightProjection,
  type LightProjectionEmitter,
  type LightProjectionResource,
} from '../../shared/render/LightProjection'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import AuthorityRenderState, {
  reserveAuthorityPendingProjectileRender,
  readAuthorityPendingProjectileRender,
  writeAuthorityPendingProjectileRender,
  type AuthorityPendingProjectileRender,
  type PreparedAuthorityRenderState,
  type AuthorityRenderWrite,
} from './AuthorityRenderState'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidate,
  assertAuthorityRuntimeReferenceCandidate,
  readOriginalLightSeedReferenceMethods,
  reviewAuthorityRuntimeReferenceLightSeedPopulation,
  reviewBoundLightSeedPopulationRow,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferencePopulationReview,
} from './AuthorityRuntimeReferences'
import {
  readAuthorityObjectLightSeed,
  type AuthorityObjectLightSeed,
  type AuthorityObjectLightSeedReadContext,
} from './AuthorityObjectLightSeeds'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor } from './AuthorityResources'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  type AuthorityFixedAllocationStructure,
} from './AuthorityFixedAllocationStructure'
import type { AuthorityRosterVersion } from './AuthorityRosterVersion'

const prepareRenderChanges = AuthorityRenderState.prototype.prepareChanges
const readAppliedRenderRevision = AuthorityRenderState.appliedRevision
const prepareWalkRenderWord = AuthorityRenderState.prototype.prepareWalkOffsetWord

declare const pendingProjectilePresentation: unique symbol
export interface AuthorityPendingProjectilePresentation {
  readonly [pendingProjectilePresentation]: true
}
interface PendingProjectilePresentation {
  readonly lights: WeakRef<AuthorityObjectLights>
  readonly render: WeakRef<AuthorityRenderState>
  readonly word: AuthorityPendingProjectileRender
  readonly owner: WeakRef<AuthorityProjectileBirths>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly id: string
  readonly constructorWord: number
}
const projectilePresentations = new WeakMap<object, PendingProjectilePresentation>()
type Point = readonly [number, number]
export interface OriginalObjectLightTimer {
  readonly nodeId: string
  readonly dueMs: number
  readonly intervalMs: number
  readonly sequence: number
}
export interface OriginalObjectLightOwnerState {
  readonly id: string
  readonly sourcePath: string
  readonly seedPath: string
  readonly incarnation: number
  readonly mapId: string
  readonly state: OriginalObjectLightState
  /** Version2 population binding. Never a native object/light pointer. */
  readonly referenceKey?: string
  readonly referenceIncarnation?: number
  readonly seedIdentity?: string
}
export interface OriginalObjectLightStaticState extends OriginalObjectLightNode {
  readonly id: string
  readonly mapId: string
  readonly sourceEntry: string
  readonly ordinal: number
}
export interface OriginalObjectLightList {
  readonly mapId: string
  readonly sector: Point
  readonly nodes: readonly string[]
}
/** Modern private checkpoint. It preserves logical nodes and the separate
 * animation clock; it is not a serialization of native pointers or event19. */
export interface AuthorityObjectLightSnapshot {
  readonly format: 'openarcanum-authority-object-lights'
  readonly version: 1 | 2
  readonly identity: string
  readonly clockMs: number
  readonly nextSequence: number
  readonly nextAlias: number
  readonly nextIncarnation: number
  readonly aliases: readonly Readonly<{ nodeId: string; alias: string }>[]
  readonly ambient: OriginalObjectLightAmbient
  readonly owners: readonly OriginalObjectLightOwnerState[]
  readonly statics: readonly OriginalObjectLightStaticState[]
  readonly lists: readonly OriginalObjectLightList[]
  readonly timers: readonly OriginalObjectLightTimer[]
}
export interface PreparedObjectLights extends PreparedScriptParticipant {
  readonly changed: boolean
  /** Before physical writes. apply() instead checks the final installed pose. */
  preflight(): void
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
export interface ObjectLightMove {
  readonly actor: AuthorityEntity
  readonly mapId: string
  readonly location: Point
  readonly offset?: Point
  /** Native equal-LOCATION offset path; omitted legacy callers use actual actor baseline. */
  readonly offsetOnly?: boolean
}
export interface ObjectLightFlagWrite {
  readonly actor: AuthorityEntity
  readonly flags: number
  readonly set: boolean
}
export type ObjectLightOverlayIndex = 0 | 1 | 2 | 3
export interface ObjectLightOverlayRemoval {
  readonly actor: AuthorityEntity
  readonly index: ObjectLightOverlayIndex
}
export interface ObjectLightPopulationBinding {
  readonly actor: AuthorityEntity
  readonly seed: AuthorityObjectLightSeed
  /** Explicit modern creation word, not a native bootstrap inference. */
  readonly initialRenderWord: number
  readonly mapId: string
  readonly location: Point
  readonly offset: Point
}
export type ObjectLightPopulationOperation =
  | {
      readonly kind: 'synchronize' | 'move'
      readonly actor: AuthorityEntity
      readonly mapId: string
      readonly location: Point
      readonly offset: Point
    }
  | { readonly kind: 'admit' | 'capture' | 'remove' | 'retire'; readonly actor: AuthorityEntity }
  | { readonly kind: 'flags'; readonly actor: AuthorityEntity; readonly flags: number; readonly set: boolean }
  | { readonly kind: 'render'; readonly actor: AuthorityEntity; readonly word: number }
  | { readonly kind: 'offset'; readonly actor: AuthorityEntity; readonly offset: Point }
  | { readonly kind: 'mask-render'; readonly actor: AuthorityEntity; readonly mask: number }
  | {
      readonly kind: 'remove-overlay-light'
      readonly actor: AuthorityEntity
      readonly index: ObjectLightOverlayIndex
      readonly mapId: string
      readonly location: Point
      readonly offset: Point
    }
export interface ObjectLightPopulationOptions {
  readonly references: AuthorityRuntimeReferences
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly registry: ReadonlyMap<string, Entity>
  readonly registration?: StagedEntityRegistration
  readonly bindings: readonly ObjectLightPopulationBinding[]
  readonly operations: readonly ObjectLightPopulationOperation[]
  /** Version2 exact active saved universe; live operations must be empty. */
  readonly restore?: unknown
  /** Same genuine draft whose staged43EE10 calls this batch must consume. */
  readonly draft?: ScriptTransactionDraft
}
/** No admission, flags or raw render grants: only actual fixed-roster poses.
 * The private genuine draft supplies its ordered overlay mask/removal prefix. */
declare const lightPrefixCursorBrand: unique symbol
/** Private same-draft position in the genuine staged light prefix. No source
 * rows, serializable position or mutation capability are exposed by this key. */
export interface AuthorityObjectLightPrefixCursor {
  readonly [lightPrefixCursorBrand]: true
}
export type ObjectLightSourceFrameOperation = (
  | {
      readonly kind: 'move'
      readonly actor: AuthorityEntity
      readonly mapId: string
      readonly location: Point
      readonly offset: Point
    }
  | { readonly kind: 'offset'; readonly actor: AuthorityEntity; readonly offset: Point }
) & { readonly prefix?: AuthorityObjectLightPrefixCursor }
export interface ObjectLightSourceFrameOptions {
  readonly references: AuthorityRuntimeReferences
  readonly registry: ReadonlyMap<string, Entity>
  readonly draft: ScriptTransactionDraft
  readonly operations: readonly ObjectLightSourceFrameOperation[]
  /** Selected Native word/pose interleaving only: request a private proof that
   * this exact genuine prefix consists solely of this actor's mask intents. */
  readonly commutingActor?: AuthorityEntity
}
export interface AuthorityObjectLightCommonOptions {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly player: AuthorityEntity
  readonly controlledSourcePath?: string
  readonly ambient?: OriginalObjectLightAmbient
  readonly renderState?: AuthorityRenderState
  readonly renderKey?: (actor: AuthorityEntity) => string
  readonly initializeOwners?: boolean
  readonly sourceOffset?: (actor: AuthorityEntity) => Point | null
  /** Source host with the complete reference-bound owner population. */
  readonly completePopulationReviews?: boolean
  readonly scripts?: AuthorityScripts
}
export type AuthorityObjectLightOptions = AuthorityObjectLightCommonOptions &
  (
    | { readonly content: OriginalObjectLightContent; readonly ownedEmpty?: never }
    | {
        readonly content?: never
        readonly ownedEmpty: {
          readonly profile: 'owned-five-empty-light-slots-v1'
          readonly resources: AuthorityResources
          readonly bindings: readonly { readonly actor: AuthorityEntity; readonly initialRenderWord: number }[]
        }
      }
  )
interface ObjectColorOperation {
  readonly kind: 'object-color'
  readonly actor: AuthorityEntity
  readonly beforeWord: number
  readonly beforeColor: number | null
  readonly word: number
  readonly color: number | null
}
interface OwnerLightRemoval {
  readonly kind: 'remove-owner-lights'
  readonly actor: AuthorityEntity
}
export interface AuthorityObjectLightCheckpoint extends Omit<AuthorityObjectLightSnapshot, 'version'> {
  readonly version: 3
  readonly storageVersion: 1 | 2
  readonly objectColors: readonly Readonly<{ sourcePath: string; color: number | null }>[]
}
interface OverlayDraft {
  readonly epoch: number
  readonly operations: (
    | Extract<ObjectLightPopulationOperation, { kind: 'remove-overlay-light' | 'mask-render' }>
    | ObjectColorOperation
    | OwnerLightRemoval
  )[]
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded' | 'failed'
  prepared?: PreparedObjectLights
  population?: object
  frame?: object
}
const EMPTY_SLOTS = Object.freeze(
  ORIGINAL_OBJECT_LIGHT_SLOTS.map(slot => Object.freeze({ slot, aid: 0xffffffff, flags: 0, color: 0 })),
)
const originalAssertDraft = ScriptEngine.prototype.assertDraft
const originalSourceDocument = Manager.prototype.sourceDocumentIdentity
const selectedRenderRead = AuthorityRenderState.prototype.read,
  selectedColorRead = AuthorityRenderState.prototype.readColor,
  selectedHasColors = AuthorityRenderState.prototype.hasAdmittedObjectColors,
  selectedRenderRevision = AuthorityRenderState.prototype.readRevision
type OwnerSeed = Pick<OriginalObjectLightOwner, 'type' | 'prototypeId' | 'slots' | 'sourcePath'>
interface OwnerBinding {
  readonly structure?: AuthorityFixedAllocationStructure | null
  readonly actor: AuthorityEntity
  readonly entity: Entity
  lease: EntityAllocationLease | null
  readonly id: string
  readonly sourcePath: string
  readonly seed: OwnerSeed
  readonly reference?: Readonly<{ key: string; incarnation: number; seedIdentity: string }>
  readonly base: AuthorityEntity['base']
  readonly basePrototype: unknown
  readonly prototype: Prototype
  readonly prototypeBase: unknown
  readonly visual: AuthorityEntity['visual']
  readonly visualPrototype: unknown
}
interface WorldScope {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly mapEntries: readonly (readonly [string, AuthorityMap])[]
  readonly player: AuthorityEntity
  readonly playerLease: EntityAllocationLease
  readonly bindingMap: AuthorityMap
}
interface MutableWorld {
  version: 1 | 2
  clockMs: number
  nextSequence: number
  nextAlias: number
  nextIncarnation: number
  aliases: Map<string, string>
  ambient: OriginalObjectLightAmbient
  owners: OriginalObjectLightOwnerState[]
  statics: OriginalObjectLightStaticState[]
  lists: OriginalObjectLightList[]
  timers: OriginalObjectLightTimer[]
}
interface NativeMaskPrefix {
  readonly actor: AuthorityEntity
  readonly operations: OverlayDraft['operations']
  readonly rows: readonly Readonly<{ operation: OverlayDraft['operations'][number]; mask: number }>[]
  published: boolean
}
interface SourcePrefixPosition {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly actor: WeakRef<AuthorityEntity>
  readonly epoch: number
  readonly overlay: WeakRef<OverlayDraft> | null
  readonly index: number
}
interface OrderedSourcePrefix {
  readonly operations: OverlayDraft['operations']
  readonly rows: readonly OverlayDraft['operations'][number][]
  readonly stops: readonly number[]
  published: boolean
}
type ProjectileFrameJoin =
  | {
      readonly kind: 'projectile'
      readonly world: WeakRef<import('./AuthorityOriginalSpellWorld').default>
      readonly births: WeakRef<AuthorityProjectileBirths>
      readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileMotion
      readonly draft: WeakRef<ScriptTransactionDraft>
      readonly frame: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectilePresentationFrame
    }
  | {
      readonly kind: 'blood'
      readonly world: WeakRef<import('./AuthorityOriginalSpellWorld').default>
      readonly births: WeakRef<import('./AuthorityBloodBirths').default>
      readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalBloodAnimation
      readonly draft: WeakRef<ScriptTransactionDraft>
      readonly frame: import('./AuthorityOriginalSpellWorld').AuthorityOriginalBloodPresentationFrame
    }
type NativeProjectilePrefix = ProjectileFrameJoin & {
  readonly operations: OverlayDraft['operations']
  readonly rows: readonly OverlayDraft['operations'][number][]
  published: boolean
}
interface WalkOffsetFrame {
  readonly roster: AuthorityRosterVersion
  readonly referenceEpoch: number
  readonly binding: OwnerBinding
  readonly ownerIndex: number
}
const nativeMaskApply = Reflect.apply,
  nativeMaskGet = WeakMap.prototype.get,
  nativeMaskHas = Set.prototype.has,
  nativeMaskOwn = Object.getOwnPropertyDescriptor,
  nativeMaskData = Object.hasOwn,
  nativeMaskDefine = Object.defineProperty,
  nativeMaskFreeze = Object.freeze,
  nativeMaskString = String
interface SourceFrame {
  readonly references: WeakRef<AuthorityRuntimeReferences>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly revision: object
  readonly bindings: WeakRef<Map<string, OwnerBinding>>
  readonly review?: AuthorityRuntimeReferencePopulationReview
  readonly walkOffset?: WalkOffsetFrame
  readonly overlay: OverlayDraft
  readonly cachedRenderRevision?: number
  transitioning: boolean
  readonly commuting?: NativeMaskPrefix
  readonly projectile?: NativeProjectilePrefix
  readonly ordered?: OrderedSourcePrefix
}
interface LightCandidate {
  readonly before: AuthorityObjectLightSnapshot
  readonly after: AuthorityObjectLightSnapshot
  readonly beforeBindings: Map<string, OwnerBinding>
  readonly bindings: Map<string, OwnerBinding>
  readonly baselineEpoch: number
  readonly last: number | null
  readonly registration?: StagedEntityRegistration
  readonly finalPoses: readonly { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[]
  readonly oldPoses: readonly {
    actor: AuthorityEntity
    map: AuthorityEntity['map']
    location: AuthorityEntity['base']['location']
    offset: AuthorityEntity['base']['offset']
    point: Point
    displacement: Point
    current: boolean
  }[]
  readonly canonical: AuthorityRenderState
  readonly render: PreparedAuthorityRenderState
  readonly outerRender: boolean
  readonly installedAllRenderWords: boolean
  readonly writes: readonly AuthorityRenderWrite[]
  readonly resetTimestamp: boolean
  readonly sourceFrame?: SourceFrame
  applied: boolean
  appliedEpoch: number
  renderStarted: boolean
}
interface PopulationCandidate {
  readonly before: AuthorityObjectLightSnapshot
  readonly after: AuthorityObjectLightSnapshot
  readonly beforeBindings: Map<string, OwnerBinding>
  readonly bindings: Map<string, OwnerBinding>
  readonly baselineEpoch: number
  readonly last: number | null
  readonly references: AuthorityRuntimeReferences
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly registry: ReadonlyMap<string, Entity>
  readonly registration?: StagedEntityRegistration
  readonly seeds: readonly ObjectLightPopulationBinding[]
  readonly finalPoses: readonly { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[]
  readonly oldPoses: readonly {
    actor: AuthorityEntity
    base: AuthorityEntity['base']
    map: AuthorityEntity['map']
    location: AuthorityEntity['base']['location']
    offset: AuthorityEntity['base']['offset']
    point: Point
    displacement: Point
  }[]
  readonly render: PreparedAuthorityRenderState
  readonly beforeReferences: WeakRef<AuthorityRuntimeReferences> | null
  readonly beforeRevision: object | null
  readonly resetTimestamp: boolean
  status: 'pending' | 'applied' | 'failed-clean' | 'failed-sticky'
  appliedEpoch: number
  renderStarted: boolean
  renderApplied: boolean
  failure: unknown
}

/** Private active population owner; neither a DTO nor a caller-selected row. */
declare const lightSeedPopulationOperationBrand: unique symbol
export interface AuthorityObjectLightSeedPopulationOperation {
  readonly [lightSeedPopulationOperationBrand]: true
}
export interface AuthorityObjectLightSeedPopulationOperationMetadata {
  readonly owner: AuthorityObjectLights
  readonly references: AuthorityRuntimeReferences
  readonly manager: Manager
  readonly registry: ReadonlyMap<string, Entity>
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly registration: StagedEntityRegistration | undefined
  readonly phase: 'before' | 'installed'
  readonly status: 'pending' | 'applied'
  readonly epoch: number
  readonly active: boolean
  readonly looping: boolean
  readonly currentRow: boolean
  readonly genericOriginalCalled: boolean
  readonly seed: AuthorityObjectLightSeed | null
  readonly input: AuthorityObjectLightSeedReadContext | null
}
interface LightSeedPopulationWork {
  readonly operation: AuthorityObjectLightSeedPopulationOperation
  token: object | null
  candidate: PopulationCandidate | null
  scope: WorldScope | null
  references: AuthorityRuntimeReferences | null
  manager: Manager | null
  registry: ReadonlyMap<string, Entity> | null
  allocations: AuthorityRuntimeReferenceCandidate | null
  registration: StagedEntityRegistration | undefined
  seeds: readonly ObjectLightPopulationBinding[] | null
  world: AuthorityObjectLightSnapshot | null
  bindings: Map<string, OwnerBinding> | null
  phase: 'before' | 'installed'
  status: 'pending' | 'applied'
  epoch: number
  active: boolean
  started: boolean
  looping: boolean
  done: boolean
  nativeEntry: boolean
  rowActive: boolean
  genericOriginalCalled: boolean
  tuple: ObjectLightPopulationBinding | null
  seed: AuthorityObjectLightSeed | null
  input: AuthorityObjectLightSeedReadContext | null
  reader: typeof readAuthorityObjectLightSeed | null
  failed: boolean
  fault: unknown
}
const lightPopulationApply = Reflect.apply,
  lightPopulationOwn = Object.getOwnPropertyDescriptor,
  lightPopulationHasOwn = Object.hasOwn,
  lightPopulationPrototype = Object.getPrototypeOf,
  lightPopulationFreeze = Object.freeze,
  lightPopulationFrozen = Object.isFrozen,
  lightPopulationArray = Array.isArray,
  lightPopulationProxy = types.isProxy,
  lightPopulationIsMap = types.isMap,
  lightPopulationKeys = Reflect.ownKeys,
  lightPopulationSafeInteger = Number.isSafeInteger,
  lightPopulationString = String,
  LightPopulationWeakMap = WeakMap,
  LightPopulationWeakRef = WeakRef,
  LightPopulationError = Error,
  lightPopulationWeakGet = WeakMap.prototype.get,
  lightPopulationWeakSet = WeakMap.prototype.set,
  lightPopulationWeakDelete = WeakMap.prototype.delete,
  lightPopulationDeref = WeakRef.prototype.deref,
  lightPopulationMapGet = Map.prototype.get,
  lightPopulationArrayPrototype = Array.prototype,
  lightPopulationArrayValues = Array.prototype[Symbol.iterator],
  lightPopulationArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  lightPopulationArrayNext = Object.getPrototypeOf([][Symbol.iterator]()).next,
  lightPopulationIterator = Symbol.iterator,
  lightPopulationReader = readAuthorityObjectLightSeed,
  lightPopulationReview = reviewAuthorityRuntimeReferenceLightSeedPopulation,
  lightPopulationReviewRow = reviewBoundLightSeedPopulationRow,
  lightPopulationUnavailable = Symbol('light-population-metadata-unavailable')
const lightPopulationOperations = new LightPopulationWeakMap<
  object,
  { readonly owner: WeakRef<AuthorityObjectLights>; readonly work: LightSeedPopulationWork }
>()
function lightPopulationCheck(value: unknown, detail: string): asserts value {
  if (!value) throw new LightPopulationError('Object light seed population operation: ' + detail)
}
function lightPopulationData(value: unknown, key: PropertyKey): unknown {
  if (!value || (typeof value !== 'object' && typeof value !== 'function') || lightPopulationProxy(value))
    return lightPopulationUnavailable
  const d = lightPopulationOwn(value, key)
  return d && lightPopulationHasOwn(d, 'value') ? d.value : lightPopulationUnavailable
}
function lightPopulationMember(value: unknown, key: PropertyKey): unknown {
  for (let depth = 0; value && depth < 32; depth++) {
    if ((typeof value !== 'object' && typeof value !== 'function') || lightPopulationProxy(value))
      return lightPopulationUnavailable
    const d = lightPopulationOwn(value, key)
    if (d) return lightPopulationHasOwn(d, 'value') ? d.value : lightPopulationUnavailable
    value = lightPopulationPrototype(value)
  }
  return value === null ? undefined : lightPopulationUnavailable
}
function lightPopulationTuple(value: unknown): boolean {
  if (
    !value ||
    typeof value !== 'object' ||
    lightPopulationProxy(value) ||
    lightPopulationKeys(value).length !== 6 ||
    !lightPopulationFrozen(value)
  )
    return false
  const actor = lightPopulationData(value, 'actor'),
    seed = lightPopulationData(value, 'seed')
  return (
    !!actor &&
    typeof actor === 'object' &&
    !lightPopulationProxy(actor) &&
    !!seed &&
    typeof seed === 'object' &&
    !lightPopulationProxy(seed)
  )
}
function lightPopulationIteratorDispatch(): boolean {
  return (
    lightPopulationMember(lightPopulationArrayPrototype, lightPopulationIterator) === lightPopulationArrayValues &&
    lightPopulationMember(lightPopulationArrayIteratorPrototype, 'next') === lightPopulationArrayNext &&
    lightPopulationMember(lightPopulationArrayIteratorPrototype, 'return') === undefined
  )
}
function lightPopulationArrayDispatch(value: unknown, whole: boolean): boolean {
  if (
    !lightPopulationArray(value) ||
    lightPopulationProxy(value) ||
    lightPopulationPrototype(value) !== lightPopulationArrayPrototype ||
    (whole && !lightPopulationFrozen(value)) ||
    lightPopulationMember(value, lightPopulationIterator) !== lightPopulationArrayValues ||
    !lightPopulationIteratorDispatch()
  )
    return false
  const length = lightPopulationData(value, 'length')
  if (typeof length !== 'number' || length < 0 || length > MAX_OWNERS || !lightPopulationSafeInteger(length))
    return false
  if (whole)
    for (let index = 0; index < length; index++)
      if (!lightPopulationTuple(lightPopulationData(value, lightPopulationString(index)))) return false
  return true
}
function lightPopulationBinding(value: AuthorityObjectLightSeedPopulationOperation): {
  owner: AuthorityObjectLights
  work: LightSeedPopulationWork
} {
  const binding =
      value && typeof value === 'object'
        ? (lightPopulationApply(lightPopulationWeakGet, lightPopulationOperations, [value]) as
            | { owner: WeakRef<AuthorityObjectLights>; work: LightSeedPopulationWork }
            | undefined)
        : undefined,
    owner =
      binding && (lightPopulationApply(lightPopulationDeref, binding.owner, []) as AuthorityObjectLights | undefined)
  lightPopulationCheck(owner && binding && binding.work.active, 'foreign, copied or expired operation')
  return { owner, work: binding.work }
}

const MAX_OWNERS = 100000,
  MAX_NODES = 500000,
  MAX_TIMERS = 500000
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const sint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const safe = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value)
    throw Object.assign(new Error(`Original object light authority: ${detail}`), {
      code: 'UNSUPPORTED_ORIGINAL_OBJECT_LIGHT_AUTHORITY',
    })
}
const samePoint = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
const sector = (value: Point): Point => Object.freeze([value[0] >>> 6, value[1] >>> 6])
const listKey = (mapId: string, point: Point) => JSON.stringify([mapId, point])
const nodeId = (owner: OriginalObjectLightOwnerState, index: number, node: OriginalObjectLightNode) =>
  `object-light:${owner.sourcePath}:${owner.incarnation}:${ORIGINAL_OBJECT_LIGHT_SLOTS[index]}:${node.generation}`
const ambient = (value: OriginalObjectLightAmbient): OriginalObjectLightAmbient => {
  check(
    value && !types.isProxy(value) && uint(value.indoor) && uint(value.outdoor),
    'two unsigned ambient colors required',
  )
  return Object.freeze({ indoor: value.indoor & 0xffffff, outdoor: value.outdoor & 0xffffff })
}
function point(value: unknown, signed = false): Point {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      Reflect.ownKeys(value).length === 3 &&
      Object.getOwnPropertyDescriptor(value, 'length')?.value === 2,
    'exact plain location/offset required',
  )
  const values = [0, 1].map(index => {
    const entry = Object.getOwnPropertyDescriptor(value, String(index))
    check(
      entry && Object.hasOwn(entry, 'value') && (signed ? sint(entry.value) : uint(entry.value)),
      'own DWORD coordinates required',
    )
    return entry.value as number
  })
  return Object.freeze(values) as unknown as Point
}
function data(value: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain checkpoint data required',
  )
  check(Reflect.ownKeys(value).length === names.length, 'unexpected checkpoint data fields')
  const result: Record<string, unknown> = Object.create(null)
  for (const name of names) {
    const descriptor = Object.getOwnPropertyDescriptor(value, name)
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'exact own checkpoint fields required')
    result[name] = descriptor.value
  }
  return result
}
function array(value: unknown, maximum: number): readonly unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length <= maximum &&
      Reflect.ownKeys(value).length === value.length + 1,
    'bounded dense checkpoint array required',
  )
  return Array.from({ length: value.length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'own checkpoint array entries required')
    return descriptor.value
  })
}
function name(value: unknown): string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 4096 && !/[\x00-\x1f\x7f]/.test(value),
    'bounded identity required',
  )
  return value
}
function draft(value: AuthorityObjectLightSnapshot): MutableWorld {
  return {
    version: value.version,
    clockMs: value.clockMs,
    nextSequence: value.nextSequence,
    nextAlias: value.nextAlias,
    nextIncarnation: value.nextIncarnation,
    aliases: new Map(value.aliases.map(row => [row.nodeId, row.alias])),
    ambient: value.ambient,
    owners: [...value.owners],
    statics: [...value.statics],
    lists: [...value.lists],
    timers: [...value.timers],
  }
}

/** World-local native light lifecycle with modern allocation identities.
 * Source catalog order is an explicit modern initialization order; it grants
 * no original object-pool/sector-cache bootstrap history. Node poses are not
 * resampled during projection. Native same-sector list update failure retains
 * a node's pose, and successful moves unlink then prepend independently.
 *
 * Animation uses its own clock2. The host's explicit pause policy advances it
 * by capped real elapsed *8, separately from combat's game-clock inhibition.
 * Native multiplayer pause/budget gates, dirty rectangles and palette pointers
 * remain outside this service. All authoritative mutations are reversible. */
export default class AuthorityObjectLights {
  readonly #content: OriginalObjectLightContent | null
  readonly #ownedEmptyResources: WeakRef<AuthorityResources> | null
  readonly #scripts: WeakRef<AuthorityScripts> | null
  readonly #scriptEngine: WeakRef<ScriptEngine> | null
  readonly #overlayDrafts = new WeakMap<ScriptTransactionDraft, OverlayDraft>()
  readonly #sourcePrefixPositions = new WeakMap<AuthorityObjectLightPrefixCursor, SourcePrefixPosition>()
  readonly #pendingOverlayDrafts = new Set<OverlayDraft>()
  #scope: WorldScope | null
  readonly #identity: string
  readonly #render: WeakRef<AuthorityRenderState>
  #ownedRender: AuthorityRenderState | null
  #renderKey?: (actor: AuthorityEntity) => string
  #sourceOffset?: (actor: AuthorityEntity) => Point | null
  #bindings = new Map<string, OwnerBinding>()
  #checkpointMemo = new WeakMap<AuthorityObjectLightSnapshot, AuthorityObjectLightCheckpoint>()
  #renderImage = new WeakMap<AuthorityObjectLightSnapshot, number>()
  #ownerIndex = new Map<string, number>()
  #ownerIndexLength = -1
  #world: AuthorityObjectLightSnapshot
  #lastTimestamp: number | null = null
  #disposed = false
  #epoch = 0
  #pending = new Map<object, LightCandidate>()
  #retired = new WeakSet<object>()
  #populations = new Map<object, PopulationCandidate>()
  #populationSeedOperation: LightSeedPopulationWork | null = null
  readonly #referenceMethods: ReturnType<typeof readOriginalLightSeedReferenceMethods>
  #populationReferences: WeakRef<AuthorityRuntimeReferences> | null = null
  #populationRevision: object | null = null
  readonly #completePopulationReviews: boolean
  // Reusable expected roster only. Every phase still invokes a fresh complete
  // Reference/Light review; no successful validation result is retained.
  #sourcePopulationReview: {
    readonly references: WeakRef<AuthorityRuntimeReferences>
    readonly bindings: WeakRef<Map<string, OwnerBinding>>
    readonly revision: object
    readonly review: AuthorityRuntimeReferencePopulationReview
    readonly fixedChecks: WeakMap<OwnerBinding, () => boolean>
  } | null = null
  #verifiedFullProjection: {
    readonly references: WeakRef<AuthorityRuntimeReferences>
    readonly allocationEpoch: number
    readonly populationRevision: object
    readonly registry: WeakRef<ReadonlyMap<string, Entity>>
    readonly managerRevision: number
    mapId: string
    resources: readonly LightProjectionResource[] | null
    emitters: readonly LightProjectionEmitter[] | null
  } | null = null
  #walkOnlyProjectionEpoch = -1
  constructor(options: AuthorityObjectLightOptions) {
    check(
      options && !types.isProxy(options) && (options.content === undefined) !== (options.ownedEmpty === undefined),
      'one explicit source or owned-empty light profile required',
    )
    this.#referenceMethods = readOriginalLightSeedReferenceMethods()
    const content = options.content ?? null,
      owned = options.ownedEmpty
    if (options.content !== undefined) assertOriginalObjectLightContent(options.content)
    if (owned)
      check(
        owned.profile === 'owned-five-empty-light-slots-v1' &&
          options.controlledSourcePath === undefined &&
          options.initializeOwners === undefined &&
          options.renderState === undefined,
        'owned-empty profile owns its explicit subset and render storage',
      )
    check(
      options.manager instanceof Manager &&
        options.player instanceof Entity &&
        options.player.base.type === 'Pc' &&
        options.manager.gameEngine.options.headless === true &&
        options.manager.systems.size === 0,
      'headless real Manager and controlled PC required',
    )
    check(
      options.sourceOffset === undefined ||
        (typeof options.sourceOffset === 'function' &&
          !types.isProxy(options.sourceOffset) &&
          !types.isAsyncFunction(options.sourceOffset)),
      'synchronous offset reader required',
    )
    check(
      options.completePopulationReviews === undefined || typeof options.completePopulationReviews === 'boolean',
      'explicit complete-population review policy required',
    )
    this.#completePopulationReviews = options.completePopulationReviews === true
    check(
      !this.#completePopulationReviews ||
        (content && !owned && getFixedAllocationStructure(options.manager, options.player)),
      'complete population reviews require protected initial Source structure',
    )
    this.#sourceOffset = options.sourceOffset
    this.#content = content
    this.#ownedEmptyResources = owned ? new WeakRef(owned.resources) : null
    this.#scripts = options.scripts ? new WeakRef(options.scripts) : null
    this.#scriptEngine = options.scripts ? new WeakRef(options.scripts.engine) : null
    this.#scope = {
      manager: options.manager,
      maps: options.maps,
      player: options.player,
      playerLease: options.manager.captureEntityAllocation(options.player as unknown as Entity),
      bindingMap: options.player.map,
      mapEntries: Object.freeze([...options.maps].map(row => Object.freeze(row))),
    }
    check(
      this.#mapEntries.length > 0 &&
        this.#mapEntries.length <= 64 &&
        new Set(this.#mapEntries.map(row => row[1])).size === this.#mapEntries.length,
      'bounded unique map registry required',
    )
    const ownedBindings = owned
      ? array(owned.bindings, 128).map(value => {
          const row = data(value, ['actor', 'initialRenderWord']),
            actor = row.actor as AuthorityEntity
          check(
            actor instanceof Entity &&
              uint(row.initialRenderWord) &&
              readAuthorityResourceActor(owned.resources, actor).profile === 'owned-combat',
            'genuine owned-combat light declaration required',
          )
          const prototype = options.manager.prototypes.get(String(actor.base.prototype))
          check(prototype instanceof Prototype, 'owned light declaration requires its canonical prototype')
          const document = originalSourceDocument.call(options.manager, actor),
            prototypeDocument = originalSourceDocument.call(options.manager, prototype)
          check(document && prototypeDocument, 'owned light declaration requires exact loader input identities')
          return { actor, initialRenderWord: row.initialRenderWord, document, prototypeDocument }
        })
      : []
    if (owned)
      check(
        ownedBindings.length > 0 &&
          ownedBindings.some(row => row.actor === options.player) &&
          new Set(ownedBindings.map(row => row.actor)).size === ownedBindings.length,
        'unique explicit owned light subset must contain the controlled player',
      )
    this.#identity = createHash('sha256')
      .update(
        content
          ? content.identity
          : JSON.stringify([
              owned!.profile,
              ownedBindings.map(({ actor, initialRenderWord, document, prototypeDocument }) => [
                actor.id,
                actor.sourcePath,
                actor.base.type,
                actor.base.prototype,
                document,
                prototypeDocument,
                initialRenderWord,
              ]),
            ]),
      )
      .update('authority-object-lights-v1:clock2-modern-pause:source-order')
      .digest('hex')
    check(
      options.renderKey === undefined ||
        (typeof options.renderKey === 'function' &&
          !types.isProxy(options.renderKey) &&
          !types.isAsyncFunction(options.renderKey)),
      'synchronous render-key capability required',
    )
    const render =
      options.renderState ??
      new AuthorityRenderState({ manager: options.manager, maps: options.maps, identity: this.#identity })
    this.#render = new WeakRef(render)
    this.#ownedRender = options.renderState === undefined ? render : null
    this.#renderKey = options.renderKey
    render.assertBindings(options.manager, options.maps)
    const value: MutableWorld = {
      version: 1,
      clockMs: 0,
      nextSequence: 1,
      nextAlias: 1,
      nextIncarnation: 1,
      aliases: new Map(),
      ambient: ambient(options.ambient ?? { indoor: 0xffffff, outdoor: 0xffffff }),
      owners: [],
      statics: [],
      lists: [],
      timers: [],
    }
    const byPath = new Map<string, AuthorityEntity>()
    for (const entity of options.manager.entities.values()) {
      check(!byPath.has(entity.sourcePath), 'ambiguous entity source path')
      byPath.set(entity.sourcePath, entity as unknown as AuthorityEntity)
    }
    check(
      options.initializeOwners === undefined || typeof options.initializeOwners === 'boolean',
      'explicit owner initialization policy required',
    )
    if (options.initializeOwners !== false)
      for (const seed of content?.owners ?? []) {
        check(options.maps.has(seed.mapId), 'source owner map is outside the authority world')
        if (seed.kind !== 'source') continue
        const actor = byPath.get(seed.sourcePath)
        check(actor, `source owner is not registered: ${seed.sourcePath}`)
        const binding = this.#capture(actor, seed)
        this.#initializeRender(binding)
        this.#bindings.set(binding.sourcePath, binding)
        value.owners.push(this.#initial(binding, value))
      }
    if (options.initializeOwners !== false && options.controlledSourcePath !== undefined) {
      const seed = content!.owner(options.controlledSourcePath)
      check(seed?.kind === 'controlled-prototype', 'explicit controlled-prototype seed required')
      const binding = this.#capture(options.player, seed)
      this.#initializeRender(binding)
      check(!this.#bindings.has(binding.sourcePath), 'controlled PC is already bound as a source owner')
      this.#bindings.set(binding.sourcePath, binding)
      value.owners.push(this.#initial(binding, value))
    }
    for (const { actor, initialRenderWord } of ownedBindings) {
      const seed = {
        kind: 'controlled-prototype',
        type: actor.base.type,
        prototypeId: actor.base.prototype,
        mapId: actor.map.id,
        sourcePath: `owned-empty:${this.#identity}:${actor.sourcePath}`,
        slots: EMPTY_SLOTS,
        converted: {},
      } as unknown as OriginalObjectLightOwner
      const binding = this.#capture(actor, seed)
      check(!this.#bindings.has(binding.sourcePath), 'duplicate owned light source path')
      this.#bindings.set(binding.sourcePath, binding)
      this.#renderState.bind(actor, this.#renderIdentity(actor), initialRenderWord)
      value.owners.push(this.#initial(binding, value, initialRenderWord))
    }
    for (const source of content?.sectors ?? []) {
      check(options.maps.has(source.mapId), 'static-light sector map is outside the authority world')
      for (const light of source.lights) {
        check(
          light.objectHandle.low === 0 && light.objectHandle.high === 0,
          'serialized owner handle cannot become an authority allocation',
        )
        if (light.artId === 0xffffffff) continue
        const location = point([light.location.y, light.location.x]),
          offset = point([light.offset.x, light.offset.y], true)
        this.#pose(source.mapId, location)
        const flags = light.flags >>> 0,
          chosen =
            flags & 8
              ? value.ambient.indoor
              : flags & 0x10
                ? value.ambient.outdoor
                : (light.color.red << 16) | (light.color.green << 8) | light.color.blue
        let row: OriginalObjectLightStaticState = Object.freeze({
          id: `sector-light:${source.mapId}:${source.sourceEntry}:${light.ordinal}`,
          mapId: source.mapId,
          sourceEntry: source.sourceEntry,
          ordinal: light.ordinal,
          generation: 1,
          aid: light.artId,
          flags,
          color: chosen,
          location,
          offset,
        })
        this.#alias(value, row.id)
        this.#insert(value, row.id, row.mapId, sector(row.location))
        if (this.#start(value, row.id, row)) row = Object.freeze({ ...row, flags: (row.flags | 4 | 0x80) >>> 0 })
        value.statics.push(row)
      }
    }
    this.#world = this.#finish(value)
    this.#live()
    for (const owner of this.#world.owners)
      this.#renderState.write(this.#bindings.get(owner.sourcePath)!.actor, owner.state.renderFlags)
  }
  /** Authenticate existing source population only. This neither creates a
   * light owner nor admits the authored five-empty-slot policy. */
  assertSourceBinding(
    content: OriginalObjectLightContent,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    player: AuthorityEntity,
    scripts: AuthorityScripts,
    actors: readonly AuthorityEntity[],
  ): void {
    this.#live()
    assertOriginalObjectLightContent(content)
    check(
      this.#content === content &&
        !this.#ownedEmptyResources &&
        this.#manager === manager &&
        this.#maps === maps &&
        this.#player === player &&
        this.#scripts?.deref() === scripts &&
        this.#scriptEngine?.deref() === scripts.engine &&
        this.#bindingMap === readAuthorityScriptsBindingMap(scripts, player),
      'matching genuine source light world required',
    )
    for (const actor of actors) this.#owner(actor)
  }
  /** Exact selected-actor composition only. Full mutation/projection callers
   * retain assertSourceBinding/#live; this does not certify unrelated owners.
   * No roster view or stored mutable-graph approval is reused across calls. */
  assertSelectedSourceBindings(
    content: OriginalObjectLightContent,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    player: AuthorityEntity,
    scripts: AuthorityScripts,
    actors: readonly AuthorityEntity[],
  ): void {
    this.#worldLive()
    assertOriginalObjectLightContent(content)
    const references = this.#populationReferences?.deref()
    check(
      references && this.#referenceMethods.allocationRevision.call(references) === this.#populationRevision,
      'selected source composition requires its current genuine reference population',
    )
    check(
      this.#content === content &&
        !this.#ownedEmptyResources &&
        this.#manager === manager &&
        this.#maps === maps &&
        this.#player === player &&
        this.#scripts?.deref() === scripts &&
        this.#scriptEngine?.deref() === scripts.engine &&
        this.#bindingMap === readAuthorityScriptsBindingMap(scripts, player),
      'matching genuine source light world required',
    )
    for (const actor of actors) {
      const binding = this.#bindings.get(actor.sourcePath)
      check(binding?.actor === actor, 'actor has no admitted selected light-owner binding')
      this.#guard(binding)
      check(
        this.#findOwnerIndex(this.#world.owners, binding.sourcePath) >= 0,
        'bound selected owner state is unavailable',
      )
      check(binding.reference, 'selected source composition requires a reference-bound light owner')
      const handle = this.#referenceMethods.handleFor.call(references, actor),
        current = handle ? this.#referenceMethods.allocationRow.call(references, handle) : null
      check(
        current &&
          current.actor === binding.entity &&
          current.row.active &&
          current.row.key === binding.reference.key &&
          current.row.incarnation === binding.reference.incarnation,
        'selected light owner activation or allocation was superseded',
      )
      // Review the actual selected current147 allocation, including component
      // identities. Reading its word grants no write or population coverage.
      selectedRenderRead.call(this.#renderState, actor)
    }
  }
  get identity(): string {
    return this.#identity
  }
  /** The same current147 owner is consumed by full position refresh. */
  get renderState(): AuthorityRenderState {
    this.#live()
    return this.#renderState
  }
  get #renderState(): AuthorityRenderState {
    const render = this.#render.deref()
    check(render, 'canonical render owner expired')
    return render
  }
  #renderIdentity(actor: AuthorityEntity): string {
    return this.#renderState.has(actor)
      ? this.#renderState.key(actor)
      : name(this.#renderKey ? this.#renderKey(actor) : `object-light:${actor.sourcePath}`)
  }
  #initializeRender(binding: OwnerBinding): void {
    if (this.#renderState.has(binding.actor)) return
    check(this.#ownedRender, 'shared render owner requires an explicit admitted initial word')
    // Preserves the existing modern light-world initializer. This explicit
    // creation seed0 is not an assertion about original bootstrap render147.
    this.#renderState.bind(binding.actor, this.#renderIdentity(binding.actor), 0)
  }
  #view(world = this.#world): AuthorityObjectLightSnapshot {
    let changed = false
    const owners = world.owners.map(row => {
      const binding = this.#bindings.get(row.sourcePath)
      check(binding, 'canonical render binding is unavailable')
      const word = this.#renderState.read(binding.actor),
        mapId = this.#ownedEmptyResources ? binding.actor.map.id! : row.mapId
      // The explicit empty subset owns no positioned nodes. Its private
      // metadata follows the genuine actor's map; no native node relocation
      // or source-sector insertion is inferred by this modern policy.
      if (word === row.state.renderFlags && mapId === row.mapId) return row
      changed = true
      return Object.freeze({ ...row, mapId, state: writeOriginalObjectLightRenderFlags(row.state, word) })
    })
    return changed ? Object.freeze({ ...world, owners: Object.freeze(owners) }) : world
  }
  get #manager(): Manager {
    check(this.#scope, 'disposed')
    return this.#scope.manager
  }
  get #maps(): ReadonlyMap<string, AuthorityMap> {
    check(this.#scope, 'disposed')
    return this.#scope.maps
  }
  get #mapEntries(): readonly (readonly [string, AuthorityMap])[] {
    check(this.#scope, 'disposed')
    return this.#scope.mapEntries
  }
  get #player(): AuthorityEntity {
    check(this.#scope, 'disposed')
    return this.#scope.player
  }
  get #playerLease(): EntityAllocationLease {
    check(this.#scope, 'disposed')
    return this.#scope.playerLease
  }
  get #bindingMap(): AuthorityMap {
    check(this.#scope, 'disposed')
    return this.#scope.bindingMap
  }
  #sourceContent(): OriginalObjectLightContent {
    check(this.#content, 'owned-empty light storage grants no ART or retail source catalog')
    return this.#content
  }
  #worldLive(): void {
    check(
      !this.#disposed &&
        this.#manager.gameEngine.options.headless === true &&
        this.#manager.systems.size === 0 &&
        this.#playerLease.isCurrent() &&
        this.#player.base.type === 'Pc' &&
        this.#maps.get(this.#player.map.id!) === this.#player.map &&
        sameAuthorityWorld(this.#bindingMap, this.#player.map),
      'world or controlled allocation was superseded/disposed',
    )
    check(
      this.#maps.size === this.#mapEntries.length &&
        this.#mapEntries.every(
          ([id, map]) =>
            this.#maps.get(id) === map &&
            map.id === id &&
            map.entityManager === (this.#manager as unknown) &&
            sameAuthorityWorld(this.#bindingMap, map),
        ),
      'canonical map registry was superseded',
    )
    this.#renderState.assertBindings(this.#manager, this.#maps)
    if (this.#ownedEmptyResources) {
      const resources = this.#ownedEmptyResources.deref()
      check(resources, 'owned light resource owner expired')
      for (const binding of this.#bindings.values())
        check(
          readAuthorityResourceActor(resources, binding.actor).profile === 'owned-combat',
          'owned light resource declaration changed',
        )
    }
  }
  #live(): void {
    const references = this.#populationReferences?.deref()
    if (this.#completePopulationReviews && references) {
      check(this.#world.version === 2, 'complete population reviews require published version2 light owners')
      const revision = this.#populationRevision!
      check(
        revision && this.#referenceMethods.allocationRevision.call(references) === revision,
        'reference population changed without a light batch',
      )
      const review = this.#sourceFrameReview(references, revision)
      this.#sourceFramePopulation({
        references: new WeakRef(references),
        registry: new WeakRef(this.#manager.entities),
        bindings: new WeakRef(this.#bindings),
        revision,
        review,
      })
      return
    }
    this.#worldLive()
    if (this.#populationReferences)
      check(
        references && references.allocationRevision() === this.#populationRevision,
        'reference population changed without a light batch',
      )
    for (const binding of this.#bindings.values()) {
      this.#guard(binding)
      if (binding.reference) {
        const handle = references?.handleFor(binding.actor),
          current = handle ? references!.allocationRow(handle) : null
        check(
          current &&
            current.actor === binding.entity &&
            current.row.active &&
            current.row.key === binding.reference.key &&
            current.row.incarnation === binding.reference.incarnation,
          'light owner activation or allocation was superseded',
        )
      }
    }
  }
  #guard(binding: OwnerBinding, fixedCheck?: () => boolean): void {
    const { actor, entity, base, prototype } = binding
    if (binding.structure) {
      check(
        actor.map && this.#maps.get(actor.map.id!) === actor.map && sameAuthorityWorld(this.#bindingMap, actor.map),
        'owner world was superseded',
      )
      if (!fixedCheck?.()) assertFixedAllocationStructureIdentity(binding.structure, this.#manager, entity)
      return
    }
    check(
      binding.lease?.isCurrent() &&
        entity.manager === this.#manager &&
        actor.id === binding.id &&
        actor.sourcePath === binding.sourcePath &&
        actor.base === base &&
        base.type === binding.seed.type &&
        base.prototype === binding.seed.prototypeId &&
        Reflect.get(base, '_prototype') === binding.basePrototype &&
        this.#manager.prototypes.get(String(base.prototype)) === prototype &&
        prototype.manager === this.#manager &&
        prototype.base === binding.prototypeBase &&
        prototype.base?.prototype === base.prototype &&
        actor.visual === binding.visual &&
        (!binding.visual || Reflect.get(binding.visual, '_prototype') === binding.visualPrototype) &&
        actor.map &&
        this.#maps.get(actor.map.id!) === actor.map &&
        sameAuthorityWorld(this.#bindingMap, actor.map),
      'owner allocation, component, prototype or world was superseded',
    )
  }
  #capture(actor: AuthorityEntity, seed: OriginalObjectLightOwner): OwnerBinding {
    check(
      actor instanceof Entity &&
        actor.manager === this.#manager &&
        actor.base.type === seed.type &&
        actor.base.prototype === seed.prototypeId &&
        actor.map.id === seed.mapId &&
        this.#maps.get(actor.map.id!) === actor.map &&
        sameAuthorityWorld(this.#bindingMap, actor.map),
      'seed does not identify a canonical owner',
    )
    const prototype = this.#manager.prototypes.get(String(seed.prototypeId))
    check(
      prototype instanceof Prototype &&
        prototype.manager === this.#manager &&
        prototype.base?.prototype === seed.prototypeId,
      'numeric source prototype is unavailable',
    )
    if (seed.kind === 'source') {
      check(
        actor.sourcePath === seed.sourcePath &&
          seed.location &&
          samePoint(seed.location, this.#actorPose(actor)) &&
          samePoint(seed.offset, this.#actorOffset(actor)),
        'source owner pose or path differs from catalog',
      )
    }
    if (seed.converted.currentArt) {
      const current = actor.visual?.getCurrent()
      check(
        current &&
          Object.entries(seed.converted.currentArt).every(
            ([key, value]) => JSON.stringify(Reflect.get(current, key)) === JSON.stringify(value),
          ),
        'source owner current ART aliases differ',
      )
    }
    return {
      actor,
      entity: actor,
      lease: this.#manager.captureEntityAllocation(actor),
      id: actor.id,
      sourcePath: name(actor.sourcePath),
      seed,
      structure: getFixedAllocationStructure(this.#manager, actor),
      base: actor.base,
      basePrototype: Reflect.get(actor.base, '_prototype'),
      prototype,
      prototypeBase: prototype.base,
      visual: actor.visual,
      visualPrototype: actor.visual ? Reflect.get(actor.visual, '_prototype') : undefined,
    }
  }
  #actorPose(actor: AuthorityEntity): Point {
    return point([actor.base.location.x, actor.base.location.y])
  }
  #actorOffset(actor: AuthorityEntity): Point {
    const captured = actor.map ? this.#sourceOffset?.(actor) : null
    return captured == null
      ? point([actor.base.offset?.x ?? 0, actor.base.offset?.y ?? 0], true)
      : point(captured, true)
  }
  #pose(mapId: string, location: Point): AuthorityMap {
    const map = this.#maps.get(mapId)
    check(
      map && safe(map.width) && safe(map.height) && location[0] < map.width * 64 && location[1] < map.height * 64,
      'light position lies outside its map',
    )
    return map
  }
  #loaded(mapId: string, location: Point): boolean {
    const map = this.#pose(mapId, location),
      cell = sector(location),
      region = map.loadedSectorRegion
    return (
      !region ||
      (cell[0] >= region.x &&
        cell[1] >= region.y &&
        cell[0] < region.x + region.width &&
        cell[1] < region.y + region.height)
    )
  }
  #initial(
    binding: OwnerBinding,
    world: MutableWorld,
    renderWord = this.#renderState.read(binding.actor),
  ): OriginalObjectLightOwnerState {
    const pose = this.#actorPose(binding.actor),
      offset = this.#actorOffset(binding.actor)
    this.#pose(binding.actor.map.id!, pose)
    let state = synchronizeOriginalObjectLights(
      createOriginalObjectLightState(binding.seed.slots, renderWord),
      pose,
      offset,
      world.ambient,
    )
    let owner: OriginalObjectLightOwnerState = Object.freeze({
      id: binding.id,
      sourcePath: binding.sourcePath,
      seedPath: binding.seed.sourcePath,
      incarnation: world.nextIncarnation++,
      mapId: binding.actor.map.id!,
      state,
    })
    for (let index = 0; index < 5; index++) {
      const node = state.nodes[index]
      if (!node) continue
      const id = nodeId(owner, index, node)
      this.#alias(world, id)
      if (this.#loaded(owner.mapId, node.location)) this.#insert(world, id, owner.mapId, sector(node.location))
      if (this.#start(world, id, node))
        state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[index]!, 4, world.ambient)
    }
    owner = Object.freeze({ ...owner, state })
    return owner
  }
  #material(node: OriginalObjectLightNode) {
    // A literal zero is preserved. Only a currently zero-RGB contribution may
    // omit an unresolved material; following nonzero ambient cannot use this.
    if (node.aid === 0 && node.color === 0) return null
    return this.#sourceContent().art(node.aid)
  }
  #start(world: MutableWorld, id: string, node: OriginalObjectLightNode): boolean {
    // Native8590 gates flags before reading ART. Zero RGB only permits a GPU
    // contribution optimization; it never excuses missing start/timer data.
    if ((node.flags & 0x24) !== 0) return false
    const art = this.#sourceContent().art(node.aid)
    const interval = originalObjectLightAnimationInterval(node, art.fps, art.numFrames)
    if (interval === null) return false
    this.#enqueue(world, {
      nodeId: id,
      dueMs: world.clockMs + interval,
      intervalMs: interval,
      sequence: world.nextSequence++,
    })
    return true
  }
  #enqueue(world: MutableWorld, timer: OriginalObjectLightTimer): void {
    check(
      world.timers.length < MAX_TIMERS &&
        safe(timer.dueMs) &&
        safe(timer.sequence) &&
        timer.sequence < Number.MAX_SAFE_INTEGER,
      'bounded animation timer exhausted',
    )
    const index = world.timers.findIndex(row => row.dueMs >= timer.dueMs)
    world.timers.splice(index < 0 ? world.timers.length : index, 0, Object.freeze(timer))
  }
  #alias(world: MutableWorld, id: string): string {
    let alias = world.aliases.get(id)
    if (alias === undefined) {
      check(
        world.aliases.size < MAX_NODES && safe(world.nextAlias) && world.nextAlias < Number.MAX_SAFE_INTEGER,
        'opaque light incarnation exhausted',
      )
      alias = 'light-' + (world.nextAlias++).toString(36)
      world.aliases.set(id, alias)
    }
    return alias
  }
  #insert(world: MutableWorld, id: string, mapId: string, cell: Point): void {
    const key = listKey(mapId, cell),
      index = world.lists.findIndex(row => listKey(row.mapId, row.sector) === key)
    const before = index < 0 ? [] : world.lists[index]!.nodes
    check(!world.lists.some(row => row.nodes.includes(id)), 'node already has a sector registration')
    const row = Object.freeze({ mapId, sector: cell, nodes: Object.freeze([id, ...before]) })
    if (index < 0) world.lists.push(row)
    else world.lists[index] = row
  }
  #unlink(world: MutableWorld, id: string): boolean {
    const index = world.lists.findIndex(row => row.nodes.includes(id))
    if (index < 0) return false
    const row = world.lists[index]!,
      nodes = row.nodes.filter(value => value !== id)
    if (nodes.length) world.lists[index] = Object.freeze({ ...row, nodes: Object.freeze(nodes) })
    else world.lists.splice(index, 1)
    return true
  }
  #finish(value: MutableWorld, changedOwner?: number): AuthorityObjectLightSnapshot {
    check(
      value.owners.length <= MAX_OWNERS &&
        value.statics.length + value.owners.length * 5 <= MAX_NODES &&
        safe(value.clockMs) &&
        safe(value.nextSequence) &&
        value.nextSequence >= 1 &&
        safe(value.nextAlias) &&
        value.nextAlias >= 1 &&
        safe(value.nextIncarnation) &&
        value.nextIncarnation >= 1,
      'bounded host state required',
    )
    if (this.#ownedEmptyResources)
      check(
        value.statics.length === 0 &&
          value.timers.length === 0 &&
          value.lists.length === 0 &&
          value.aliases.size === 0 &&
          value.owners.every(
            owner =>
              owner.state.nodes.every(node => node === null) &&
              owner.state.fields.every(
                (field, index) =>
                  field.slot === ORIGINAL_OBJECT_LIGHT_SLOTS[index] &&
                  field.aid === 0xffffffff &&
                  field.flags === 0 &&
                  field.color === 0,
              ),
          ),
        'owned empty-field policy cannot admit active or foreign light storage',
      )
    const owners = changedOwner === undefined ? value.owners : [value.owners[changedOwner]!]
    for (const row of owners) for (const node of row.state.nodes) if (node) this.#material(node)
    if (changedOwner === undefined) for (const node of value.statics) this.#material(node)
    return Object.freeze({
      format: 'openarcanum-authority-object-lights',
      version: value.version,
      identity: this.#identity,
      clockMs: value.clockMs,
      nextSequence: value.nextSequence,
      nextAlias: value.nextAlias,
      nextIncarnation: value.nextIncarnation,
      aliases: Object.freeze([...value.aliases].map(([nodeId, alias]) => Object.freeze({ nodeId, alias }))),
      ambient: value.ambient,
      owners: Object.freeze(value.owners),
      statics: Object.freeze(value.statics),
      lists: Object.freeze(value.lists),
      timers: Object.freeze(value.timers),
    })
  }
  #findOwnerIndex(owners: readonly OriginalObjectLightOwnerState[], sourcePath: string): number {
    if (owners === this.#world.owners) {
      if (this.#ownerIndexLength !== owners.length) {
        this.#ownerIndex.clear()
        for (let i = 0; i < owners.length; i++) this.#ownerIndex.set(owners[i]!.sourcePath, i)
        this.#ownerIndexLength = owners.length
      }
      const index = this.#ownerIndex.get(sourcePath)
      if (index !== undefined && owners[index]?.sourcePath === sourcePath) return index
      this.#ownerIndex.clear()
      for (let i = 0; i < owners.length; i++) this.#ownerIndex.set(owners[i]!.sourcePath, i)
      this.#ownerIndexLength = owners.length
      const rebuilt = this.#ownerIndex.get(sourcePath)
      return rebuilt !== undefined && owners[rebuilt]?.sourcePath === sourcePath ? rebuilt : -1
    }
    if (owners.length === this.#world.owners.length) {
      const hint = this.#ownerIndex.get(sourcePath)
      if (hint !== undefined && owners[hint]?.sourcePath === sourcePath) return hint
    }
    return owners.findIndex(row => row.sourcePath === sourcePath)
  }
  #owner(
    actor: AuthorityEntity,
    world: Pick<AuthorityObjectLightSnapshot, 'owners'> = this.#view(),
  ): { binding: OwnerBinding; index: number; row: OriginalObjectLightOwnerState } {
    const binding = this.#bindings.get(actor.sourcePath)
    check(binding?.actor === actor, 'actor has no admitted light-owner binding')
    this.#guard(binding)
    const index = this.#findOwnerIndex(world.owners, binding.sourcePath)
    check(index >= 0, 'bound owner state is unavailable')
    return { binding, index, row: world.owners[index]! }
  }
  #illuminationChanged(after: AuthorityObjectLightSnapshot): boolean {
    const before = this.#world
    if (
      before.ambient.indoor !== after.ambient.indoor ||
      before.ambient.outdoor !== after.ambient.outdoor ||
      before.owners.length !== after.owners.length ||
      before.statics.length !== after.statics.length ||
      before.lists.length !== after.lists.length
    )
      return true
    for (let i = 0; i < before.owners.length; i++) {
      const a = before.owners[i]!,
        b = after.owners[i]!
      if (a.sourcePath !== b.sourcePath) return true
      for (let slot = 0; slot < 5; slot++) if (a.state.nodes[slot] !== b.state.nodes[slot]) return true
    }
    for (let i = 0; i < before.statics.length; i++) if (before.statics[i] !== after.statics[i]) return true
    for (let i = 0; i < before.lists.length; i++) if (before.lists[i] !== after.lists[i]) return true
    return false
  }
  #invalidateColors(value: MutableWorld, colors: ReadonlyMap<AuthorityEntity, number | null>): void {
    // No admitted color means no cache to invalidate. Mutation participants
    // still perform their complete fresh population/canonical reviews.
    if (colors.size === 0 && !selectedHasColors.call(this.#renderState)) return
    value.owners = value.owners.map(row => {
      const actor = this.#bindings.get(row.sourcePath)?.actor
      if (!actor) return row
      const color = colors.has(actor) ? colors.get(actor) : selectedColorRead.call(this.#renderState, actor)
      return color !== null && color !== undefined && row.state.renderFlags & 0x02000000
        ? Object.freeze({
            ...row,
            state: writeOriginalObjectLightRenderFlags(row.state, (row.state.renderFlags & 0xfdffffff) >>> 0),
          })
        : row
    })
  }
  #prepare(
    after: AuthorityObjectLightSnapshot,
    finalPoses: readonly { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[] = [],
    bindings = this.#bindings,
    registration?: StagedEntityRegistration,
    outerRender?: PreparedAuthorityRenderState,
    additionalWords: readonly AuthorityRenderWrite[] = [],
    resetTimestamp = false,
    sourceFrame?: SourceFrame,
    colors: ReadonlyMap<AuthorityEntity, number | null> = new Map(),
  ): PreparedObjectLights {
    // Source-frame preparation reserves only after the final fresh batch
    // below, following canonical callbacks and physical before-pose capture.
    if (!sourceFrame) this.#live()
    const walk = sourceFrame?.walkOffset
    if (!walk && !resetTimestamp && this.#illuminationChanged(after)) {
      const value = draft(after)
      this.#invalidateColors(value, colors)
      after = this.#finish(value)
    }
    const ownerRows = walk ? [after.owners[walk.ownerIndex]!] : after.owners
    const canonical = this.#renderState,
      writes: AuthorityRenderWrite[] = ownerRows.map(row => {
        const actor = bindings.get(row.sourcePath)!.actor
        return { actor, word: row.state.renderFlags, ...(colors.has(actor) ? { color: colors.get(actor)! } : {}) }
      })
    writes.push(...additionalWords)
    let render: PreparedAuthorityRenderState
    let installedAllRenderWords = false
    if (walk) {
      check(
        sourceFrame?.cachedRenderRevision === selectedRenderRevision.call(canonical),
        'canonical render words changed before Walk word preparation',
      )
      render = prepareWalkRenderWord.call(canonical, walk.binding.actor, writes[0]!.word, walk.roster)
    } else if (sourceFrame && !outerRender) {
      // Source frames write the installed roster. Canonical render preparation
      // already checks each write's live binding and rejects a missing owner.
      const prepare = canonical.prepareChanges
      render = Reflect.apply(prepare, canonical, [{ writes }])
      installedAllRenderWords = prepare === prepareRenderChanges && additionalWords.length === 0
    } else {
      const ownerMaps = new Map(after.owners.map(row => [row.sourcePath, row.mapId]))
      const newBindings = [...bindings.values()]
        .filter(binding => !canonical.has(binding.actor))
        .map(binding => ({
          actor: binding.actor,
          key: this.#renderIdentity(binding.actor),
          initialWord: 0,
          mapId: ownerMaps.get(binding.sourcePath),
        }))
      render = outerRender ?? canonical.prepareChanges({ bind: newBindings, writes }, registration)
    }
    try {
      if (outerRender) canonical.reviewCandidates(render, writes)
      else render.preflight()
      const token = {},
        before = this.#world
      const captureOldPoses = () =>
        finalPoses.map(row => ({
          actor: row.actor,
          location: row.actor.base.location,
          offset: row.actor.base.offset,
          map: row.actor.map,
          point: this.#actorPose(row.actor),
          displacement: this.#actorOffset(row.actor),
          current: !!this.#bindings.get(row.actor.sourcePath)?.lease,
        }))
      // Offset delegates and canonical render preparation may run callbacks.
      // Capture them before the source frame's fresh reservation review.
      const sourceOldPoses = sourceFrame ? captureOldPoses() : undefined
      if (sourceFrame?.cachedRenderRevision !== undefined)
        check(
          selectedRenderRevision.call(canonical) === sourceFrame.cachedRenderRevision,
          'canonical render words changed while preparing source frame',
        )
      if (sourceFrame) {
        this.#sourceFramePopulation(sourceFrame)
        check(
          this.#world === before && this.#epoch === sourceFrame.overlay.epoch && sourceFrame.overlay.phase === 'sealed',
          'source frame changed before canonical reservation',
        )
      }
      this.#pending.set(token, {
        before,
        after,
        beforeBindings: this.#bindings,
        bindings,
        baselineEpoch: this.#epoch,
        last: this.#lastTimestamp,
        registration,
        finalPoses,
        oldPoses: sourceOldPoses ?? captureOldPoses(),
        canonical,
        render,
        outerRender: outerRender !== undefined,
        installedAllRenderWords,
        writes,
        resetTimestamp,
        sourceFrame,
        applied: false,
        appliedEpoch: -1,
        renderStarted: false,
      })
      if (sourceFrame) sourceFrame.overlay.frame = token
      return AuthorityObjectLights.#prepared(new WeakRef(this), token, after !== before, sourceFrame !== undefined)
    } catch (error) {
      if (!outerRender) render.discard()
      throw error
    }
  }
  static #prepared(
    owner: WeakRef<AuthorityObjectLights>,
    token: object,
    changed: boolean,
    barrier = false,
  ): PreparedObjectLights {
    const call = (operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const service = owner.deref()
      check(service, 'expired prepared light owner')
      service.#operation(token, operation)
    }
    return Object.freeze({
      changed,
      ...(barrier ? { rollbackBarrier: true } : {}),
      preflight: () => call('preflight'),
      preflightApply: () => call('preflight'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  }
  #retire(token: object): void {
    const candidate = this.#pending.get(token)
    this.#pending.delete(token)
    this.#retired.add(token)
    if (candidate && !candidate.outerRender) candidate.render.discard()
  }
  #expire(keep?: object): void {
    for (const [token, candidate] of this.#pending)
      if (
        token !== keep &&
        (candidate.applied
          ? candidate.after !== this.#world || candidate.appliedEpoch !== this.#epoch
          : candidate.before !== this.#world || candidate.baselineEpoch !== this.#epoch)
      )
        this.#retire(token)
    for (const [token, candidate] of this.#populations)
      if (
        token !== keep &&
        (candidate.status === 'applied'
          ? candidate.after !== this.#world || candidate.appliedEpoch !== this.#epoch
          : candidate.before !== this.#world || candidate.baselineEpoch !== this.#epoch)
      )
        this.#retirePopulation(token)
  }
  #operation(
    token: object,
    operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    const frame = this.#pending.get(token)?.sourceFrame
    if (!frame) {
      this.#operationStep(token, operation)
      return
    }
    check(!frame.transitioning, 'source frame receipt operation is nonreentrant')
    frame.transitioning = true
    try {
      this.#operationStep(token, operation)
    } finally {
      frame.transitioning = false
    }
  }
  #operationStep(
    token: object,
    operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    if (operation === 'discard') {
      if (this.#pending.has(token)) {
        check(
          !this.#pending.get(token)!.sourceFrame || !this.#pending.get(token)!.applied,
          'undo or publish an installed source frame before discard',
        )
        this.#retire(token)
      } else check(this.#retired.has(token) || this.#disposed, 'expired light participant')
      return
    }
    const source = this.#pending.get(token)
    if (source?.sourceFrame && operation === 'publish') {
      const failures: unknown[] = []
      try {
        this.#reviewSourceFrame(source, token, 'publication')
        check(
          source.applied &&
            this.#world === source.after &&
            this.#bindings === source.bindings &&
            this.#epoch === source.appliedEpoch,
          'prepared light state was superseded',
        )
        source.render.preflightRollback()
        source.render.publish()
      } catch (error) {
        failures.push(error)
      }
      try {
        this.#retire(token)
      } catch (error) {
        failures.push(error)
      }
      if (failures.length === 1) throw failures[0]
      if (failures.length > 1) throw new AggregateError(failures, 'Source frame publication and release failed')
      return
    }
    let c = this.#pending.get(token)
    if (c?.sourceFrame) this.#reviewSourceFrame(c, token, operation === 'apply' ? 'installation' : 'review')
    else {
      this.#live()
      c = this.#pending.get(token)
    }
    check(c, 'expired light participant')
    const guard = (applied: boolean) =>
      check(
        this.#world === (applied ? c.after : c.before) &&
          this.#bindings === (applied ? c.bindings : c.beforeBindings) &&
          this.#epoch === (applied ? c.appliedEpoch : c.baselineEpoch),
        'prepared light state was superseded',
      )
    const reviewRender = () => c.canonical.reviewCandidates(c.render, c.writes)
    if (operation === 'preflight') {
      check(!c.applied, 'light participant is not pending')
      guard(false)
      c.registration?.preflight()
      if (c.outerRender) reviewRender()
      else c.render.preflight()
      check(
        c.oldPoses.every(
          row =>
            !row.current ||
            (row.actor.map === row.map &&
              row.actor.base.location === row.location &&
              row.actor.base.offset === row.offset &&
              samePoint(this.#actorPose(row.actor), row.point) &&
              samePoint(this.#actorOffset(row.actor), row.displacement)),
        ),
        'prepared physical owner pose was superseded',
      )
      return
    }
    if (operation === 'apply') {
      check(!c.applied, 'light participant is not pending')
      guard(false)
      if (c.registration) {
        c.registration.preflight()
        check(
          this.#manager.entities === c.registration.entityRegistry,
          'birth registration must install before light binding',
        )
        for (const binding of c.bindings.values())
          if (!binding.lease) binding.lease = this.#manager.captureEntityAllocation(binding.entity)
      }
      const walk = c.sourceFrame?.walkOffset
      if (walk) {
        this.#guard(walk.binding)
        check(walk.binding.actor.map.id === c.after.owners[walk.ownerIndex]?.mapId, 'Walk offset owner map changed')
      } else {
        this.#reviewOwnerBindings(c.bindings, c.sourceFrame?.review)
        check(
          c.after.owners.every(row => c.bindings.get(row.sourcePath)?.actor.map.id === row.mapId),
          'physical owner maps must install before light state',
        )
      }
      check(
        c.finalPoses.every(
          row =>
            row.actor.map.id === row.mapId &&
            samePoint(this.#actorPose(row.actor), row.location) &&
            samePoint(this.#actorOffset(row.actor), row.offset),
        ),
        'physical owner placement must commit before light placement',
      )
      if (c.outerRender) {
        reviewRender()
        check(
          c.writes.every(row => c.canonical.read(row.actor) === row.word),
          'canonical render restore must install before lights',
        )
      } else {
        c.render.preflight()
        c.renderStarted = true
        c.render.apply()
      }
      const beforeEpoch = this.#epoch
      const walkIlluminationChanged =
        walk && beforeEpoch === this.#walkOnlyProjectionEpoch
          ? this.#world.lists !== c.after.lists ||
            this.#world.owners[walk.ownerIndex]!.state.nodes.some(
              (node, slot) => node !== c.after.owners[walk.ownerIndex]!.state.nodes[slot],
            )
          : false
      this.#bindings = c.bindings
      this.#world = c.after
      this.#epoch++
      c.applied = true
      c.appliedEpoch = this.#epoch
      if (walk && beforeEpoch === this.#walkOnlyProjectionEpoch) {
        this.#walkOnlyProjectionEpoch = this.#epoch
        if (walkIlluminationChanged && this.#verifiedFullProjection) {
          this.#verifiedFullProjection.resources = null
          this.#verifiedFullProjection.emitters = null
        }
      }
      if (c.installedAllRenderWords) {
        const revision = readAppliedRenderRevision(c.canonical, c.render)
        if (revision !== undefined) this.#renderImage.set(c.after, revision)
      }
      if (c.resetTimestamp) this.#lastTimestamp = null
      this.#expire(token)
      return
    }
    if (!c.applied) {
      check(operation !== 'publish', 'light publication requires applied state')
      if (c.renderStarted && !c.outerRender) {
        c.render.preflightRollback()
        if (operation === 'rollback') {
          c.render.rollback()
          c.renderStarted = false
        }
      }
      if (operation === 'rollback') this.#retire(token)
      return
    }
    guard(true)
    if (operation === 'publish') {
      try {
        if (!c.outerRender) c.render.publish()
      } finally {
        this.#pending.delete(token)
        this.#retired.add(token)
      }
      return
    }
    if (c.outerRender) reviewRender()
    else c.render.preflightRollback()
    if (operation === 'rollback') {
      if (!c.outerRender) c.render.rollback()
      this.#world = c.before
      this.#bindings = c.beforeBindings
      this.#lastTimestamp = c.last
      this.#epoch++
      this.#retire(token)
      this.#expire()
    }
  }
  /** One complete, genuine final allocation universe and one explicit operation
   * stream. A final roster never implies synchronization, removal or retirement.
   * admit is modern allocation admission; it does not stand in for native init. */
  preparePopulation(options: ObjectLightPopulationOptions): PreparedObjectLights {
    this.#live()
    check(
      options && !types.isProxy(options) && options.references instanceof AuthorityRuntimeReferences,
      'genuine reference population required',
    )
    const references = options.references,
      allocations = options.allocations,
      registry = options.registry,
      registration = options.registration
    if (registration) {
      this.#manager.assertStagedRegistration(registration)
      check(registration.entityRegistry === registry, 'foreign population registration')
    } else check(registry === this.#manager.entities, 'population registry must be current or genuinely staged')
    const rows = readAuthorityRuntimeReferenceCandidate(allocations, references, this.#manager, registry),
      active = new Map<AuthorityEntity, AuthorityRuntimeReferenceCandidateRow>()
    for (const entry of rows)
      if (entry.row.active && entry.actor) {
        check(!active.has(entry.actor), 'duplicate executable reference actor')
        active.set(entry.actor, entry)
      }
    const overlay = options.draft && this.#overlayDrafts.get(options.draft)
    if (overlay) {
      this.#overlayScriptWorld()
      check(
        !this.#ownedEmptyResources &&
          overlay.phase === 'preparing' &&
          overlay.epoch === this.#epoch &&
          this.#pendingOverlayDrafts.has(overlay),
        'staged light prefix is expired or belongs to the standalone owner',
      )
      check(options.restore === undefined, 'live light writes cannot join checkpoint restoration')
    }
    const inputs = array(options.bindings, MAX_OWNERS),
      operations = [...array(options.operations, MAX_NODES), ...(overlay?.operations ?? [])],
      bindings = new Map<string, OwnerBinding>(),
      finalPoses: { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[] = [],
      seeds: ObjectLightPopulationBinding[] = []
    check(operations.length <= MAX_NODES, 'bounded combined light operation prefix required')
    for (const input of inputs) {
      const row = data(input, ['actor', 'seed', 'initialRenderWord', 'mapId', 'location', 'offset']),
        actor = row.actor as AuthorityEntity,
        allocation = active.get(actor)
      check(
        allocation && actor instanceof Entity && registry.get(actor.id) === actor && uint(row.initialRenderWord),
        'binding is not an exact active candidate actor',
      )
      const mapId = name(row.mapId),
        location = point(row.location),
        offset = point(row.offset, true)
      this.#pose(mapId, location)
      const seed = row.seed as AuthorityObjectLightSeed,
        facts = readAuthorityObjectLightSeed(seed, {
          actor,
          manager: this.#manager,
          references,
          registry,
          allocations,
          registration,
          phase: 'before',
        }),
        prototype = this.#manager.prototypes.get(String(facts.seed.prototypeId)),
        sourcePath = name(actor.sourcePath)
      check(
        !bindings.has(sourcePath) &&
          prototype instanceof Prototype &&
          prototype.manager === this.#manager &&
          actor.base.type === facts.seed.type &&
          actor.base.prototype === facts.seed.prototypeId,
        'candidate owner source path/prototype differs',
      )
      const prior = this.#bindings.get(sourcePath),
        same =
          prior?.actor === actor &&
          prior.reference?.key === allocation.row.key &&
          prior.reference.incarnation === allocation.row.incarnation &&
          prior.reference.seedIdentity === facts.identity
      if (same) this.#guard(prior)
      else if (registry === this.#manager.entities) this.#manager.captureEntityAllocation(actor)
      else if (this.#manager.entities.get(actor.id) !== actor)
        this.#manager.assertStagedEntityRegistration(actor, registration!)
      const binding: OwnerBinding = same
        ? prior!
        : {
            actor,
            entity: actor,
            id: actor.id,
            sourcePath,
            lease: this.#manager.entities.get(actor.id) === actor ? this.#manager.captureEntityAllocation(actor) : null,
            seed: Object.freeze({
              type: facts.seed.type,
              prototypeId: facts.seed.prototypeId,
              slots: facts.seed.slots,
              sourcePath: 'authority-seed:' + facts.identity,
            }),
            reference: Object.freeze({
              key: allocation.row.key,
              incarnation: allocation.row.incarnation,
              seedIdentity: facts.identity,
            }),
            base: actor.base,
            basePrototype: Reflect.get(actor.base, '_prototype'),
            prototype,
            prototypeBase: prototype.base,
            structure: getFixedAllocationStructure(this.#manager, actor),
            visual: actor.visual,
            visualPrototype: actor.visual ? Reflect.get(actor.visual, '_prototype') : undefined,
          }
      bindings.set(sourcePath, binding)
      finalPoses.push({ actor, mapId, location, offset })
      seeds.push(Object.freeze({ actor, seed, initialRenderWord: row.initialRenderWord, mapId, location, offset }))
    }
    check(bindings.size === active.size, 'population bindings must cover every active executable allocation')
    const seedsByActor = new Map(seeds.map(row => [row.actor, row])),
      posesByActor = new Map(finalPoses.map(row => [row.actor, row]))
    let after: AuthorityObjectLightSnapshot
    let restoreColors: Map<AuthorityEntity, number | null> | undefined
    const objectColors = new Map<AuthorityEntity, number | null>()
    if (options.restore !== undefined) {
      check(operations.length === 0, 'restore cannot infer or replay live operations')
      const saved = this.#decodeCheckpoint(options.restore)
      after = this.#readSnapshot(saved.light, bindings, finalPoses, 2)
      restoreColors = this.#checkpointColors(saved.colors, after, bindings)
    } else {
      const value = draft(this.#view())
      value.version = 2
      const working = new Map<AuthorityEntity, OwnerBinding>(
          [...this.#bindings.values()].map(binding => [binding.actor, binding]),
        ),
        initialWords = new Map(seeds.map(row => [row.actor, row.initialRenderWord])),
        ownerIndexes = new Map(value.owners.map((row, index) => [this.#bindings.get(row.sourcePath)!.actor, index]))
      // Existing legacy bindings cannot be silently relabelled as a reference
      // epoch: the host must retire/admit them with explicit operations.
      for (const input of operations) {
        check(input && typeof input === 'object' && !types.isProxy(input), 'plain operation required')
        const kind = Object.getOwnPropertyDescriptor(input, 'kind')?.value
        check(
          [
            'admit',
            'synchronize',
            'move',
            'capture',
            'remove',
            'retire',
            'flags',
            'render',
            'mask-render',
            'offset',
            'remove-overlay-light',
            'object-color',
          ].includes(kind),
          'unknown population operation',
        )
        const raw = data(
            input,
            kind === 'synchronize' || kind === 'move'
              ? ['kind', 'actor', 'mapId', 'location', 'offset']
              : kind === 'remove-overlay-light'
                ? ['kind', 'actor', 'index', 'mapId', 'location', 'offset']
                : kind === 'object-color'
                  ? ['kind', 'actor', 'beforeWord', 'beforeColor', 'word', 'color']
                  : kind === 'offset'
                    ? ['kind', 'actor', 'offset']
                    : kind === 'flags'
                      ? ['kind', 'actor', 'flags', 'set']
                      : kind === 'render'
                        ? ['kind', 'actor', 'word']
                        : kind === 'mask-render'
                          ? ['kind', 'actor', 'mask']
                          : ['kind', 'actor'],
          ),
          actor = raw.actor as AuthorityEntity
        if (kind === 'admit') {
          const binding = bindings.get(actor?.sourcePath)
          check(
            binding?.actor === actor &&
              binding !== this.#bindings.get(binding.sourcePath) &&
              !working.has(actor) &&
              !value.owners.some(row => row.sourcePath === binding.sourcePath),
            'admit requires one genuinely new or renewed final binding after retirement',
          )
          const ref = binding.reference!
          check(
            safe(ref.incarnation) && ref.incarnation >= 1 && ref.incarnation < Number.MAX_SAFE_INTEGER,
            'bounded reference incarnation required',
          )
          value.nextIncarnation = Math.max(value.nextIncarnation, ref.incarnation + 1)
          ownerIndexes.set(actor, value.owners.length)
          value.owners.push(
            Object.freeze({
              id: ref.key,
              sourcePath: binding.sourcePath,
              seedPath: binding.seed.sourcePath,
              incarnation: ref.incarnation,
              mapId: seedsByActor.get(actor)!.mapId,
              state: createOriginalObjectLightState(binding.seed.slots, initialWords.get(actor)!),
              referenceKey: ref.key,
              referenceIncarnation: ref.incarnation,
              seedIdentity: ref.seedIdentity,
            }),
          )
          working.set(actor, binding)
          continue
        }
        const binding = working.get(actor),
          index = ownerIndexes.get(actor) ?? -1
        check(binding && index >= 0, 'operation actor is not currently admitted')
        let owner = value.owners[index]!,
          state = owner.state
        if (kind === 'remove-overlay-light') {
          check(uint(raw.index) && raw.index <= 3, 'overlay light index0..3 required')
          this.#removeOverlayLight(
            value,
            index,
            raw.index as ObjectLightOverlayIndex,
            name(raw.mapId),
            point(raw.location),
            point(raw.offset, true),
          )
        } else if (kind === 'synchronize' || kind === 'move') {
          const mapId = name(raw.mapId),
            location = point(raw.location),
            offset = point(raw.offset, true)
          this.#pose(mapId, location)
          if (kind === 'move') this.#moveOwner(value, index, mapId, location, offset)
          else {
            // Existing nodes keep their own pose when synchronization updates
            // fields. Only the explicit movement stage relocates them.
            check(
              owner.mapId === mapId || state.nodes.every(node => !node),
              'synchronize cannot move an existing light population between maps',
            )
            state = synchronizeOriginalObjectLights(state, location, offset, value.ambient)
            const next = Object.freeze({ ...owner, mapId, state })
            for (let slot = 0; slot < 5; slot++) {
              const old = owner.state.nodes[slot],
                node = state.nodes[slot]
              if (old && (!node || old.generation !== node.generation)) {
                const id = nodeId(owner, slot, old)
                this.#unlink(value, id)
                value.timers = value.timers.filter(timer => timer.nodeId !== id)
              }
              if (node && (!old || old.generation !== node.generation)) {
                const id = nodeId(next, slot, node)
                this.#alias(value, id)
                if (this.#loaded(mapId, node.location)) this.#insert(value, id, mapId, sector(node.location))
                if (this.#start(value, id, node))
                  state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, 4, value.ambient)
              }
            }
            value.owners[index] = Object.freeze({ ...next, state })
          }
        } else if (kind === 'offset') {
          this.#offsetOwner(value, index, point(raw.offset, true))
        } else if (kind === 'capture') {
          state = restoreOriginalObjectLightState({
            ...state,
            fields: state.fields.map((field, slot) => {
              const node = state.nodes[slot]
              return node
                ? { ...field, aid: node.aid, flags: node.flags, color: node.color }
                : { ...field, aid: 0xffffffff }
            }),
          })
          value.owners[index] = Object.freeze({ ...owner, state })
        } else if (kind === 'remove') {
          // Native9A90 is gated by bit31; a clear word is not permission to
          // invent cleanup merely because stale nodes are still present.
          if ((state.renderFlags & 0x80000000) !== 0) {
            for (let slot = 0; slot < 5; slot++) {
              const node = state.nodes[slot]
              if (!node) continue
              const id = nodeId(owner, slot, node)
              this.#unlink(value, id)
              value.timers = value.timers.filter(timer => timer.nodeId !== id)
              state = removeOriginalObjectLight(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, value.ambient)
            }
            value.owners[index] = Object.freeze({
              ...owner,
              state: writeOriginalObjectLightRenderFlags(state, (state.renderFlags & 0x7fffffff) >>> 0),
            })
          }
        } else if (kind === 'retire') {
          check(
            !state.nodes.some(Boolean),
            'retirement requires the actual remove prefix; it cannot unlink nodes implicitly',
          )
          value.owners.splice(index, 1)
          working.delete(actor)
          ownerIndexes.delete(actor)
          for (const [other, ordinal] of ownerIndexes) if (ordinal > index) ownerIndexes.set(other, ordinal - 1)
        } else if (kind === 'object-color') {
          check(
            uint(raw.beforeWord) &&
              uint(raw.word) &&
              (raw.beforeColor === null || (uint(raw.beforeColor) && raw.beforeColor <= 0xffffff)) &&
              (raw.color === null || (uint(raw.color) && raw.color <= 0xffffff)),
            'canonical object color operands required',
          )
          this.#applyColorPrefix(value, raw as unknown as ObjectColorOperation, objectColors)
        } else if (kind === 'mask-render') {
          check(uint(raw.mask), 'unsigned render mask required')
          value.owners[index] = Object.freeze({
            ...owner,
            state: writeOriginalObjectLightRenderFlags(state, (state.renderFlags & raw.mask) >>> 0),
          })
        } else if (kind === 'render') {
          check(uint(raw.word), 'unsigned render word required')
          value.owners[index] = Object.freeze({ ...owner, state: writeOriginalObjectLightRenderFlags(state, raw.word) })
        } else {
          check(uint(raw.flags) && typeof raw.set === 'boolean', 'unsigned flag operation required')
          value.owners[index] = Object.freeze({
            ...owner,
            state: this.#flagState(state, raw.flags, raw.set, value.ambient),
          })
        }
      }
      check(
        working.size === bindings.size &&
          [...working].every(
            ([actor, binding]) => bindings.get(binding.sourcePath) === binding && binding.actor === actor,
          ),
        'explicit admissions/retirements do not match final active binding epochs',
      )
      after = this.#finish(value)
      if (this.#illuminationChanged(after)) {
        this.#invalidateColors(value, objectColors)
        after = this.#finish(value)
      }
    }
    // Invoke live offset readers before reserving the canonical candidate.
    const oldPoses = [
      ...new Set([...this.#bindings.values()].map(row => row.actor).concat(seeds.map(row => row.actor))),
    ].map(actor => ({
      actor,
      base: actor.base,
      map: actor.map,
      location: actor.base.location,
      offset: actor.base.offset,
      point: this.#actorPose(actor),
      displacement: this.#actorOffset(actor),
    }))
    const before = this.#world,
      render = this.#renderState.prepareBindings(
        [...bindings.values()].map(binding => ({
          actor: binding.actor,
          key:
            'object-light-reference:' +
            createHash('sha256')
              .update(JSON.stringify([binding.reference!.key, binding.reference!.incarnation]))
              .digest('hex'),
          initialWord: seedsByActor.get(binding.actor)!.initialRenderWord,
          mapId: posesByActor.get(binding.actor)!.mapId,
        })),
        registration,
        after.owners.map(row => ({
          actor: bindings.get(row.sourcePath)!.actor,
          word: row.state.renderFlags,
          ...(restoreColors
            ? { color: restoreColors.get(bindings.get(row.sourcePath)!.actor)! }
            : objectColors.has(bindings.get(row.sourcePath)!.actor)
              ? { color: objectColors.get(bindings.get(row.sourcePath)!.actor)! }
              : {}),
        })),
      )
    const token = {}
    this.#populations.set(token, {
      before,
      after,
      beforeBindings: this.#bindings,
      bindings,
      baselineEpoch: this.#epoch,
      last: this.#lastTimestamp,
      references,
      allocations,
      registry,
      registration,
      seeds: Object.freeze(seeds),
      finalPoses: Object.freeze(finalPoses),
      oldPoses,
      render,
      beforeReferences: this.#populationReferences,
      beforeRevision: this.#populationRevision,
      resetTimestamp: options.restore !== undefined,
      status: 'pending',
      appliedEpoch: -1,
      renderStarted: false,
      renderApplied: false,
      failure: null,
    })
    if (overlay) {
      overlay.population = token
      overlay.phase = 'sealed'
    }
    return AuthorityObjectLights.#preparedPopulation(new WeakRef(this), token, after !== before)
  }
  #flagState(
    state: OriginalObjectLightState,
    flags: number,
    set: boolean,
    colors: OriginalObjectLightAmbient,
  ): OriginalObjectLightState {
    for (let slot = 0; slot < 5; slot++) {
      if (state.nodes[slot])
        state = (set ? setOriginalObjectLightFlags : clearOriginalObjectLightFlags)(
          state,
          ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!,
          flags,
          colors,
        )
      else if (state.fields[slot]!.aid !== 0xffffffff)
        state = restoreOriginalObjectLightState({
          ...state,
          fields: state.fields.map((field, index) =>
            index === slot ? { ...field, flags: (set ? field.flags | flags : field.flags & ~flags) >>> 0 } : field,
          ),
        })
    }
    return state
  }
  #moveOwner(
    value: MutableWorld,
    index: number,
    mapId: string,
    pose: Point,
    displacement: Point,
    stagedColors = false,
  ): void {
    const original = value.owners[index]!
    const prior = this.#bindings.get(original.sourcePath)
    if (
      (stagedColors || selectedHasColors.call(this.#renderState)) &&
      (!prior ||
        !samePoint(this.#actorPose(prior.actor), pose) ||
        !samePoint(this.#actorOffset(prior.actor), displacement))
    )
      value.owners[index] = Object.freeze({
        ...original,
        state: writeOriginalObjectLightRenderFlags(original.state, (original.state.renderFlags & 0xfdffffff) >>> 0),
      })
    const row = value.owners[index]!,
      updates: { slot: OriginalObjectLightSlot; location: Point; offset: Point }[] = [],
      dirty = new Set<number>()
    for (let slot = 0; slot < 5; slot++) {
      const node = row.state.nodes[slot]
      if (!node) continue
      const id = nodeId(row, slot, node),
        oldCell = sector(node.location),
        newCell = sector(pose)
      if (row.mapId === mapId && samePoint(node.location, pose) && samePoint(node.offset, displacement)) continue
      dirty.add(slot)
      if (row.mapId === mapId && samePoint(oldCell, newCell)) {
        if (!this.#loaded(row.mapId, node.location) || this.#unlink(value, id)) {
          updates.push({ slot: ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, location: pose, offset: displacement })
          if (this.#loaded(row.mapId, node.location)) this.#insert(value, id, mapId, newCell)
        }
      } else {
        if (this.#loaded(mapId, pose)) this.#unlink(value, id)
        updates.push({ slot: ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, location: pose, offset: displacement })
        if (this.#loaded(row.mapId, node.location)) {
          check(
            !value.lists.some(list => list.nodes.includes(id)),
            'native cross-sector gates left an existing registration',
          )
          this.#insert(value, id, mapId, newCell)
        }
      }
    }
    let state = writeOriginalObjectLightPositions(row.state, updates)
    if (dirty.size)
      state = restoreOriginalObjectLightState({
        ...state,
        nodes: state.nodes.map((node, slot) =>
          node && dirty.has(slot) ? { ...node, flags: (node.flags | 0x80) >>> 0 } : node,
        ),
      })
    value.owners[index] = Object.freeze({ ...row, mapId, state })
  }
  #offsetOwner(value: MutableWorld, index: number, displacement: Point, stagedColors = false): void {
    const before = value.owners[index]!,
      prior = this.#bindings.get(before.sourcePath)
    if (
      (stagedColors || selectedHasColors.call(this.#renderState)) &&
      (!prior || !samePoint(this.#actorOffset(prior.actor), displacement))
    )
      value.owners[index] = Object.freeze({
        ...before,
        state: writeOriginalObjectLightRenderFlags(before.state, (before.state.renderFlags & 0xfdffffff) >>> 0),
      })
    const row = value.owners[index]!,
      updates: { slot: OriginalObjectLightSlot; location: Point; offset: Point }[] = [],
      dirty = new Set<number>()
    // Native DD0A0 -> DD500 -> DE4F0: loaded list update uses the node's own
    // CURRENT LOCATION, which can differ from its physical owner's LOCATION.
    for (let slot = 0; slot < 5; slot++) {
      const node = row.state.nodes[slot]
      if (!node || samePoint(node.offset, displacement)) continue
      dirty.add(slot)
      const id = nodeId(row, slot, node)
      if (!this.#loaded(row.mapId, node.location) || this.#unlink(value, id)) {
        updates.push({ slot: ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, location: node.location, offset: displacement })
        if (this.#loaded(row.mapId, node.location)) this.#insert(value, id, row.mapId, sector(node.location))
      }
    }
    let state = writeOriginalObjectLightPositions(row.state, updates)
    if (dirty.size)
      state = restoreOriginalObjectLightState({
        ...state,
        nodes: state.nodes.map((node, slot) =>
          node && dirty.has(slot) ? { ...node, flags: (node.flags | 0x80) >>> 0 } : node,
        ),
      })
    value.owners[index] = Object.freeze({ ...row, state })
  }
  static #preparedPopulation(
    owner: WeakRef<AuthorityObjectLights>,
    token: object,
    changed: boolean,
  ): PreparedObjectLights {
    const call = (operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const service = owner.deref()
      check(service, 'expired prepared population')
      service.#populationOperation(token, operation)
    }
    return Object.freeze({
      changed,
      rollbackBarrier: true,
      preflight: () => call('preflight'),
      preflightApply: () => call('preflight'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  }
  #retirePopulation(token: object, terminal = false): void {
    const c = this.#populations.get(token)
    if (terminal) {
      this.#populations.delete(token)
      this.#retired.add(token)
      c?.render.discard()
      return
    }
    try {
      c?.render.discard()
    } catch (error) {
      if (c) {
        c.status = 'failed-sticky'
        c.failure = error
      }
      throw error
    }
    this.#populations.delete(token)
    this.#retired.add(token)
  }
  #populationSeedWork(
    operation: AuthorityObjectLightSeedPopulationOperation,
    allowFailed = false,
  ): LightSeedPopulationWork {
    const binding = lightPopulationBinding(operation),
      w = binding.work
    lightPopulationCheck(
      binding.owner === this && this.#populationSeedOperation === w && w.operation === operation,
      'operation belongs to another owner',
    )
    if (w.failed && !allowFailed) throw w.fault
    return w
  }
  #populationSeedMetadata(w: LightSeedPopulationWork): boolean {
    const c = w.candidate,
      scope = this.#scope
    if (
      !w.active ||
      !c ||
      !w.token ||
      !scope ||
      scope !== w.scope ||
      this.#disposed ||
      this.#populationSeedOperation !== w ||
      this.#epoch !== w.epoch ||
      this.#world !== w.world ||
      this.#bindings !== w.bindings
    )
      return false
    if (
      lightPopulationProxy(this.#populations) ||
      !lightPopulationIsMap(this.#populations) ||
      lightPopulationMember(this.#populations, 'get') !== lightPopulationMapGet ||
      lightPopulationApply(lightPopulationMapGet, this.#populations, [w.token]) !== c
    )
      return false
    if (
      lightPopulationData(scope, 'manager') !== w.manager ||
      lightPopulationData(c, 'references') !== w.references ||
      lightPopulationData(c, 'registry') !== w.registry ||
      lightPopulationData(c, 'allocations') !== w.allocations ||
      lightPopulationData(c, 'registration') !== w.registration ||
      lightPopulationData(c, 'seeds') !== w.seeds ||
      lightPopulationData(c, 'status') !== w.status
    )
      return false
    if (w.status === 'pending')
      return (
        lightPopulationData(c, 'before') === w.world &&
        lightPopulationData(c, 'beforeBindings') === w.bindings &&
        lightPopulationData(c, 'baselineEpoch') === w.epoch
      )
    return (
      w.phase === 'installed' &&
      lightPopulationData(c, 'after') === w.world &&
      lightPopulationData(c, 'bindings') === w.bindings &&
      lightPopulationData(c, 'appliedEpoch') === w.epoch
    )
  }
  #createPopulationSeedOperation(
    token: object,
    c: PopulationCandidate,
    phase: 'before' | 'installed',
  ): AuthorityObjectLightSeedPopulationOperation | null {
    if (this.#populationSeedOperation) return null
    try {
      const scope = this.#scope,
        status = lightPopulationData(c, 'status'),
        seeds = lightPopulationData(c, 'seeds'),
        references = lightPopulationData(c, 'references'),
        manager = scope && lightPopulationData(scope, 'manager'),
        registry = lightPopulationData(c, 'registry'),
        allocations = lightPopulationData(c, 'allocations'),
        registration = lightPopulationData(c, 'registration')
      if (
        !scope ||
        (status !== 'pending' && status !== 'applied') ||
        (phase === 'before' && status !== 'pending') ||
        !references ||
        !manager ||
        !registry ||
        !allocations ||
        references === lightPopulationUnavailable ||
        manager === lightPopulationUnavailable ||
        registry === lightPopulationUnavailable ||
        allocations === lightPopulationUnavailable ||
        registration === lightPopulationUnavailable ||
        !lightPopulationArrayDispatch(seeds, true)
      )
        return null
      const operation = lightPopulationFreeze({}) as AuthorityObjectLightSeedPopulationOperation,
        w: LightSeedPopulationWork = {
          operation,
          token,
          candidate: c,
          scope,
          references: references as AuthorityRuntimeReferences,
          manager: manager as Manager,
          registry: registry as ReadonlyMap<string, Entity>,
          allocations: allocations as AuthorityRuntimeReferenceCandidate,
          registration: registration as StagedEntityRegistration | undefined,
          seeds: seeds as readonly ObjectLightPopulationBinding[],
          world: this.#world,
          bindings: this.#bindings,
          phase,
          status,
          epoch: this.#epoch,
          active: true,
          started: false,
          looping: false,
          done: false,
          nativeEntry: false,
          rowActive: false,
          genericOriginalCalled: false,
          tuple: null,
          seed: null,
          input: null,
          reader: null,
          failed: false,
          fault: undefined,
        }
      this.#populationSeedOperation = w
      if (!this.#populationSeedMetadata(w)) {
        this.#populationSeedOperation = null
        return null
      }
      lightPopulationApply(lightPopulationWeakSet, lightPopulationOperations, [
        operation,
        { owner: new LightPopulationWeakRef(this), work: w },
      ])
      return operation
    } catch {
      this.#populationSeedOperation = null
      return null
    }
  }
  #releasePopulationSeedOperation(operation: AuthorityObjectLightSeedPopulationOperation): void {
    const binding = lightPopulationApply(lightPopulationWeakGet, lightPopulationOperations, [operation]) as
        | { work: LightSeedPopulationWork }
        | undefined,
      w = binding?.work
    if (!w) return
    w.active = false
    w.looping = false
    w.rowActive = false
    w.token = null
    w.candidate = null
    w.scope = null
    w.references = null
    w.manager = null
    w.registry = null
    w.allocations = null
    w.registration = undefined
    w.seeds = null
    w.world = null
    w.bindings = null
    w.tuple = null
    w.seed = null
    w.input = null
    w.reader = null
    w.fault = undefined
    if (this.#populationSeedOperation === w) this.#populationSeedOperation = null
    lightPopulationApply(lightPopulationWeakDelete, lightPopulationOperations, [operation])
  }
  readSeedPopulationOperationMetadata(
    operation: AuthorityObjectLightSeedPopulationOperation,
  ): AuthorityObjectLightSeedPopulationOperationMetadata {
    const w = this.#populationSeedWork(operation, true)
    lightPopulationCheck(this.#populationSeedMetadata(w), 'population status, epoch or identity changed')
    return lightPopulationFreeze({
      owner: this,
      references: w.references!,
      manager: w.manager!,
      registry: w.registry!,
      allocations: w.allocations!,
      registration: w.registration,
      phase: w.phase,
      status: w.status,
      epoch: w.epoch,
      active: w.active,
      looping: w.looping,
      currentRow: w.rowActive,
      genericOriginalCalled: w.genericOriginalCalled,
      seed: w.rowActive ? w.seed : null,
      input: w.rowActive ? w.input : null,
    })
  }
  isSeedPopulationOperationNative(operation: AuthorityObjectLightSeedPopulationOperation): boolean {
    try {
      const w = this.#populationSeedWork(operation)
      if (
        !this.#populationSeedMetadata(w) ||
        readAuthorityObjectLightSeed !== lightPopulationReader ||
        !lightPopulationArrayDispatch(w.seeds, !w.looping)
      )
        return false
      if (!w.looping) return true
      const input = w.input,
        tuple = w.tuple
      return (
        w.nativeEntry &&
        w.rowActive &&
        !!input &&
        !!tuple &&
        w.reader === lightPopulationReader &&
        lightPopulationTuple(tuple) &&
        lightPopulationData(tuple, 'seed') === w.seed &&
        lightPopulationData(tuple, 'actor') === lightPopulationData(input, 'actor') &&
        lightPopulationData(input, 'manager') === w.manager &&
        lightPopulationData(input, 'references') === w.references &&
        lightPopulationData(input, 'registry') === w.registry &&
        lightPopulationData(input, 'allocations') === w.allocations &&
        lightPopulationData(input, 'registration') === w.registration &&
        lightPopulationData(input, 'phase') === w.phase
      )
    } catch {
      return false
    }
  }
  performSeedPopulationCurrentOriginalRow(operation: AuthorityObjectLightSeedPopulationOperation): void {
    const w = this.#populationSeedWork(operation)
    try {
      lightPopulationCheck(
        w.looping && w.rowActive && w.reader && w.input && w.seed && !w.genericOriginalCalled,
        'current original row is absent or already consumed',
      )
      w.genericOriginalCalled = true
      lightPopulationApply(w.reader, undefined, [w.seed, w.input])
    } catch (error) {
      if (!w.failed) {
        w.failed = true
        w.fault = error
      }
      throw error
    }
  }
  performSeedPopulationLoop(operation: AuthorityObjectLightSeedPopulationOperation, native: boolean): void {
    const w = this.#populationSeedWork(operation)
    try {
      lightPopulationCheck(
        typeof native === 'boolean' && !w.started && !w.looping && w.candidate && w.seeds,
        'population loop is absent, reentrant or already consumed',
      )
      if (native)
        lightPopulationCheck(
          lightPopulationApply(lightPopulationNativeMetadata, this, [operation]),
          'native population metadata changed before invocation',
        )
      w.started = true
      w.looping = true
      w.nativeEntry = native
      // The same original for-of acquires exactly one iterator. No caller row,
      // body or cursor is accepted, and the original input read order is kept.
      for (const tuple of w.seeds) {
        if (native)
          lightPopulationCheck(
            this.#populationSeedMetadata(w) &&
              lightPopulationTuple(tuple) &&
              readAuthorityObjectLightSeed === lightPopulationReader,
            'native population input metadata changed between rows',
          )
        const reader = readAuthorityObjectLightSeed,
          seed = tuple.seed,
          input: AuthorityObjectLightSeedReadContext = {
            actor: tuple.actor,
            manager: this.#manager,
            references: w.candidate.references,
            registry: w.candidate.registry,
            allocations: w.candidate.allocations,
            registration: w.candidate.registration,
            phase: w.phase,
          }
        w.rowActive = true
        w.genericOriginalCalled = false
        w.tuple = tuple
        w.seed = seed
        w.input = input
        w.reader = reader
        try {
          if (native) lightPopulationReviewRow(w.references!, operation)
          else lightPopulationApply(lightPopulationPerformOriginalRow, this, [operation])
        } finally {
          w.rowActive = false
          w.tuple = null
          w.seed = null
          w.input = null
          w.reader = null
        }
        if (w.failed) throw w.fault
      }
      if (w.failed) throw w.fault
      if (native) lightPopulationCheck(this.#populationSeedMetadata(w), 'native population owner changed during loop')
      w.done = true
    } catch (error) {
      if (!w.failed) {
        w.failed = true
        w.fault = error
      }
      throw error
    } finally {
      w.looping = false
      w.nativeEntry = false
    }
  }
  #populationOperation(
    token: object,
    operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    const c = this.#populations.get(token)
    if (!c) {
      check(operation === 'discard' && (this.#retired.has(token) || this.#disposed), 'expired population participant')
      return
    }
    if (c.status === 'failed-sticky') throw c.failure
    if (operation === 'discard') {
      check(c.status !== 'applied', 'undo or publish an installed population before discard')
      this.#retirePopulation(token)
      return
    }
    if (c.status === 'failed-clean') {
      check(
        operation !== 'publish' && operation !== 'apply' && operation !== 'preflight',
        'population apply already failed',
      )
      return
    }
    this.#worldLive()
    const guard = (applied: boolean) =>
      check(
        this.#world === (applied ? c.after : c.before) &&
          this.#bindings === (applied ? c.bindings : c.beforeBindings) &&
          this.#epoch === (applied ? c.appliedEpoch : c.baselineEpoch),
        'population state was superseded',
      )
    const review = (phase: 'before' | 'installed') => {
      assertAuthorityRuntimeReferenceCandidate(c.allocations, c.references, this.#manager, c.registry, phase)
      const seedOperation = this.#createPopulationSeedOperation(token, c, phase)
      if (!seedOperation) {
        for (const seed of c.seeds)
          readAuthorityObjectLightSeed(seed.seed, {
            actor: seed.actor,
            manager: this.#manager,
            references: c.references,
            registry: c.registry,
            allocations: c.allocations,
            registration: c.registration,
            phase,
          })
        return
      }
      try {
        lightPopulationReview(c.references, seedOperation)
        const w = this.#populationSeedWork(seedOperation)
        lightPopulationCheck(w.started && w.done, 'population review did not execute its original loop')
      } finally {
        this.#releasePopulationSeedOperation(seedOperation)
      }
    }
    if (operation === 'preflight') {
      check(c.status === 'pending', 'population is not pending')
      this.#live()
      guard(false)
      review('before')
      c.render.preflight()
      check(
        c.oldPoses.every(
          row =>
            row.actor.base === row.base &&
            row.actor.map === row.map &&
            row.actor.base.location === row.location &&
            row.actor.base.offset === row.offset &&
            samePoint(this.#actorPose(row.actor), row.point) &&
            samePoint(this.#actorOffset(row.actor), row.displacement),
        ),
        'prepared owner pose was superseded',
      )
      return
    }
    if (operation === 'apply') {
      check(c.status === 'pending', 'population is not pending')
      guard(false)
      try {
        review('installed')
        check(this.#manager.entities === c.registry, 'final registration must install before population')
        for (const binding of c.bindings.values()) {
          binding.lease ??= this.#manager.captureEntityAllocation(binding.entity)
          this.#guard(binding)
        }
        check(
          c.finalPoses.every(
            row =>
              row.actor.map.id === row.mapId &&
              samePoint(this.#actorPose(row.actor), row.location) &&
              samePoint(this.#actorOffset(row.actor), row.offset),
          ),
          'final physical owner poses must install before population',
        )
        c.renderStarted = true
        c.render.apply()
        c.renderApplied = true
        this.#world = c.after
        this.#bindings = c.bindings
        this.#populationReferences = new WeakRef(c.references)
        this.#populationRevision = c.references.allocationRevision()
        this.#epoch++
        c.appliedEpoch = this.#epoch
        c.status = 'applied'
        if (c.resetTimestamp) this.#lastTimestamp = null
        this.#expire(token)
        return
      } catch (error) {
        const failures: unknown[] = [error]
        let undone = !c.renderStarted
        if (c.renderStarted)
          try {
            c.render.preflightRollback()
            c.render.rollback()
            undone = true
          } catch (cleanup) {
            failures.push(cleanup)
          }
        if (undone && c.status === 'applied') {
          this.#world = c.before
          this.#bindings = c.beforeBindings
          this.#populationReferences = c.beforeReferences
          this.#populationRevision = c.beforeRevision
          this.#lastTimestamp = c.last
          this.#epoch++
        }
        try {
          c.render.discard()
        } catch (cleanup) {
          failures.push(cleanup)
        }
        c.failure =
          failures.length === 1 ? error : new AggregateError(failures, 'Population apply and canonical cleanup failed')
        c.status = failures.length === 1 ? 'failed-clean' : 'failed-sticky'
        throw c.failure
      }
    }
    if (c.status === 'pending') {
      check(operation !== 'publish', 'publication requires installed population')
      if (operation === 'rollback') this.#retirePopulation(token)
      return
    }
    const reviewInstalled = () => {
      guard(true)
      review('installed')
      check(
        c.references.allocationRevision() === this.#populationRevision,
        'installed reference population was superseded',
      )
      c.render.preflightRollback()
    }
    if (operation === 'publish') {
      // Publication is terminal even when an observer/review reports failure.
      // Release every candidate closure; root's commit remains committed.
      const failures: unknown[] = []
      // Common registration may already be irreversibly published. Its
      // reversible candidate/seed proof is no longer consumable; apply already
      // authenticated it. Review live leases/activation and canonical words.
      try {
        this.#live()
        guard(true)
        c.render.preflightRollback()
        c.render.publish()
      } catch (error) {
        failures.push(error)
      }
      try {
        this.#retirePopulation(token, true)
      } catch (error) {
        failures.push(error)
      }
      if (failures.length === 1) throw failures[0]
      if (failures.length > 1) throw new AggregateError(failures, 'Population publication and release failed')
      return
    }
    try {
      reviewInstalled()
    } catch (error) {
      c.status = 'failed-sticky'
      c.failure = error
      throw error
    }
    if (operation === 'rollback') {
      try {
        c.render.rollback()
        this.#world = c.before
        this.#bindings = c.beforeBindings
        this.#populationReferences = c.beforeReferences
        this.#populationRevision = c.beforeRevision
        this.#lastTimestamp = c.last
        this.#epoch++
        this.#retirePopulation(token)
        this.#expire()
      } catch (error) {
        c.status = 'failed-sticky'
        c.failure = error
        throw error
      }
    }
  }
  /** Metadata lifetime only; this grants no actor/light/render coverage. */
  #metadataLive(): void {
    this.#worldLive()
    const references = this.#populationReferences?.deref()
    if (this.#populationReferences)
      check(
        references && this.#referenceMethods.allocationRevision.call(references) === this.#populationRevision,
        'reference population changed without a light batch',
      )
  }
  /** Current already-frozen pair, without a render-word roster view. Legacy
   * initialized hosts retain their existing absence-of-population policy. */
  readAmbient(): OriginalObjectLightAmbient {
    this.#metadataLive()
    return this.#world.ambient
  }
  /** Read-only4D89E0 using genuine private lists and source-palette pixels.
   * The caller owns actor/LOCATION/terrain admission. This does not publish
   * native object color145 or mark its render147 cache valid. */
  readPointLight(
    mapId: string,
    at: OriginalSpellLocation,
    offset: readonly [number, number],
    geometry: OriginalSpellGeometryContext,
    exterior: 0 | 1,
    draft?: ScriptTransactionDraft,
  ): Readonly<{ rgb: number; sectors: number; sampled: number; revision: number }> | null {
    this.#worldLive()
    check(
      this.#maps.has(mapId) && (exterior === 0 || exterior === 1),
      'actual light map and exterior selector required',
    )
    if (draft !== undefined) {
      this.#overlayScope(draft, true)
      const work = this.#overlayDrafts.get(draft)
      check(
        !work || work.operations.every(op => op.kind === 'object-color'),
        'point query needs its pending light-operation frame before sampling',
      )
    }
    this.#live()
    const world = this.#world,
      epoch = this.#epoch,
      query = originalPointLightQuery(at, offset, geometry)
    if (!query) return null
    const firstX = Math.floor(query.firstX / 64),
      lastX = Math.floor(query.lastX / 64),
      firstY = Math.floor(query.firstY / 64),
      lastY = Math.floor(query.lastY / 64)
    check((lastX - firstX + 1) * (lastY - firstY + 1) <= 4096, 'point query sector bound exceeded')
    const nodes = new Map<string, OriginalObjectLightNode>()
    for (const owner of world.owners)
      if (owner.mapId === mapId)
        for (let slot = 0; slot < 5; slot++) {
          const node = owner.state.nodes[slot]
          if (node) nodes.set(nodeId(owner, slot, node), node)
        }
    for (const row of world.statics) if (row.mapId === mapId) nodes.set(row.id, row)
    //4D02E0 prepends each ascending y/x sector; visit descending native y/x.
    // Stored list coordinates are runtime axes, transposed once.
    const lists = world.lists
      .filter(
        row =>
          row.mapId === mapId &&
          row.sector[1] >= firstX &&
          row.sector[1] <= lastX &&
          row.sector[0] >= firstY &&
          row.sector[0] <= lastY,
      )
      .sort((a, b) => b.sector[0] - a.sector[0] || b.sector[1] - a.sector[1])
    let rgb = exterior ? world.ambient.outdoor : world.ambient.indoor,
      sampled = 0
    for (const list of lists)
      for (const id of list.nodes) {
        const node = nodes.get(id)
        check(node, 'registered native point light node missing')
        if (node.flags & 1) continue
        const position = originalSpellLocationXY({ low: node.location[1], high: node.location[0] }, geometry)
        if (
          position.x < -0x80000000n ||
          position.x > 0x7fffffffn ||
          position.y < -0x80000000n ||
          position.y > 0x7fffffffn
        )
          continue
        const art = this.#sourceContent().art(node.aid),
          left = (Number(position.x) + node.offset[0] + 40 - art.hotspot[0]) | 0,
          top = (Number(position.y) + node.offset[1] + 20 - art.hotspot[1]) | 0
        if (
          query.x < left ||
          query.y < top ||
          query.x >= ((left + art.width) | 0) ||
          query.y >= ((top + art.height) | 0)
        )
          continue
        const x = (query.x - left) | 0,
          y = (query.y - top) | 0,
          pixel = art.pixel(art.visual.flipped === true ? art.width - x - 1 : x, y)
        if (pixel === null) continue
        check(
          !(node.flags & 8) || node.color === world.ambient.indoor,
          'stale indoor-follow palette requires its native refresh transaction',
        )
        check(
          node.flags & 8 || !(node.flags & 0x10) || node.color === world.ambient.outdoor,
          'stale outdoor-follow palette requires its native refresh transaction',
        )
        rgb = originalPointLightContribution(rgb, pixel, node.color, (node.flags & 2) !== 0)
        sampled++
      }
    const close = () => {
      this.#metadataLive()
      check(this.#world === world && this.#epoch === epoch, 'point light world changed during the read')
    }
    close()
    if (draft !== undefined) draft.enlist({ preflightApply: close, apply() {}, rollback() {} })
    return Object.freeze({ rgb, sectors: lists.length, sampled, revision: epoch })
  }
  /** Every installed world/rewind/advance changes this epoch. Reading it grants
   * no cached actor validation; full projection retains its own live review. */
  readProjectionRevision(): number {
    this.#metadataLive()
    return this.#epoch
  }
  /** Complete private light/node/timer storage only. Canonical147 remains
   * separately owned by RenderState. Diagnostics grant no Source, actor or
   * transaction permission and never replace the live-operation reviews. */
  diagnosticStateFingerprint(): string {
    check(!this.#disposed && this.#scope && lightDiagnosticGlobals(), 'live callback-free light diagnostics required')
    const world = this.#world,
      bindings = this.#bindings,
      last = this.#lastTimestamp,
      digest = lightDiagnosticHash('sha256')
        .update(lightDiagnosticJson(['object-light-storage-v1', world, last]))
        .digest('hex')
    check(
      this.#world === world && this.#bindings === bindings && this.#lastTimestamp === last && !this.#disposed,
      'lights changed during diagnostics',
    )
    return digest
  }
  snapshot(): AuthorityObjectLightCheckpoint {
    this.#live()
    const view = this.#view()
    const objectColors = Object.freeze(
      view.owners.map(row =>
        Object.freeze({
          sourcePath: row.sourcePath,
          color: selectedColorRead.call(this.#renderState, this.#bindings.get(row.sourcePath)!.actor),
        }),
      ),
    )
    const memo = this.#checkpointMemo.get(view)
    if (memo && objectColors.every((row, index) => row.color === memo.objectColors[index]!.color)) return memo
    const value = Object.freeze({ ...view, version: 3 as const, storageVersion: view.version, objectColors })
    this.#checkpointMemo.set(view, value)
    return value
  }
  #decodeCheckpoint(input: unknown): { light: Record<string, unknown>; colors: Map<string, number | null> } {
    const raw = data(input, [
      'format',
      'version',
      'storageVersion',
      'identity',
      'clockMs',
      'nextSequence',
      'nextAlias',
      'nextIncarnation',
      'aliases',
      'ambient',
      'owners',
      'statics',
      'lists',
      'timers',
      'objectColors',
    ])
    check(
      raw.version === 3 && (raw.storageVersion === 1 || raw.storageVersion === 2),
      'object-color checkpoint version differs',
    )
    const colors = new Map<string, number | null>()
    for (const value of array(raw.objectColors, MAX_OWNERS)) {
      const row = data(value, ['sourcePath', 'color']),
        path = name(row.sourcePath)
      check(
        !colors.has(path) && (row.color === null || (uint(row.color) && row.color <= 0xffffff)),
        'unique saved RGB24 color allocation required',
      )
      colors.set(path, row.color as number | null)
    }
    const { storageVersion, objectColors: _colors, ...light } = raw
    return { light: { ...light, version: storageVersion }, colors }
  }
  #checkpointColors(
    saved: Map<string, number | null>,
    after: AuthorityObjectLightSnapshot,
    bindings: Map<string, OwnerBinding>,
  ): Map<AuthorityEntity, number | null> {
    check(saved.size === after.owners.length, 'checkpoint color roster differs')
    const result = new Map<AuthorityEntity, number | null>()
    for (const row of after.owners) {
      check(saved.has(row.sourcePath), 'checkpoint omitted an object color')
      result.set(bindings.get(row.sourcePath)!.actor, saved.get(row.sourcePath)!)
    }
    return result
  }
  #buildProjectionPayload(mapId: string): {
    resources: readonly LightProjectionResource[]
    emitters: readonly LightProjectionEmitter[]
  } {
    const nodes = new Map<string, OriginalObjectLightNode>(),
      aliases = new Map(this.#world.aliases.map(row => [row.nodeId, row.alias]))
    for (const row of this.#world.owners)
      for (let index = 0; index < 5; index++) {
        const node = row.state.nodes[index]
        if (node && row.mapId === mapId) nodes.set(nodeId(row, index, node), node)
      }
    for (const row of this.#world.statics) if (row.mapId === mapId) nodes.set(row.id, row)
    const resources = new Map<string, LightProjectionResource>(),
      emitters: LightProjectionEmitter[] = []
    for (const list of this.#world.lists)
      if (list.mapId === mapId)
        for (const id of list.nodes) {
          const node = nodes.get(id)
          check(node, 'registered light node is unavailable')
          const art = this.#material(node)
          if (!art) continue
          const resource = createLightProjectionResource({
            descriptor: art.visual as Parameters<typeof createLightProjectionResource>[0]['descriptor'],
            sourceHash: art.sourceSha256,
            metaHash: art.metaSha256,
            stageHash: art.stageSha256,
            atlasHash: art.textureSha256,
          })
          resources.set(resource.key, resource)
          const alias = aliases.get(id)
          check(alias, 'public light incarnation alias is unavailable')
          emitters.push(
            Object.freeze({
              id: alias,
              resource: resource.key,
              location: node.location,
              offset: node.offset,
              rgb: Object.freeze([(node.color >>> 16) & 255, (node.color >>> 8) & 255, node.color & 255]) as readonly [
                number,
                number,
                number,
              ],
              enabled: (node.flags & 1) === 0,
              dark: (node.flags & 2) !== 0,
            }),
          )
        }
    check(emitters.length <= 8192 && resources.size <= 2048, 'public light audience exceeds protocol bounds')
    return { resources: Object.freeze([...resources.values()]), emitters: Object.freeze(emitters) }
  }
  projection(mapId: string, context: { epoch: number; revision: number }): LightProjection {
    const profileSpan = authorityProfile.begin('light', 'Build projection')
    try {
      this.#live()
      check(
        this.#maps.has(mapId) && safe(context.epoch) && context.epoch >= 1 && safe(context.revision),
        'public frame context required',
      )
      const { resources, emitters } = this.#buildProjectionPayload(mapId)
      if (this.#completePopulationReviews && this.#world.version === 2) {
        const references = this.#populationReferences?.deref(),
          revision = this.#populationRevision
        if (references && revision && this.#referenceMethods.allocationRevision.call(references) === revision) {
          this.#verifiedFullProjection = {
            references: new WeakRef(references),
            allocationEpoch: references.allocationEpoch,
            populationRevision: revision,
            registry: new WeakRef(this.#manager.entities),
            managerRevision: this.#manager.registryRevision,
            mapId,
            resources,
            emitters,
          }
          this.#walkOnlyProjectionEpoch = this.#epoch
        }
      }
      return Object.freeze({ version: 1, epoch: context.epoch, mapId, revision: context.revision, resources, emitters })
    } finally {
      authorityProfile.end(profileSpan)
    }
  }
  /** Versioned Walk publication fast path: reuses a complete population-reviewed
   * projection when every intervening light transition was a versioned Walk frame
   * or clock-only advance and the allocation universe, roster version, and world
   * invariants remain unchanged. Direct callers still use projection(). */
  tryProjectionForVersionedWalk(
    mapId: string,
    context: { epoch: number; revision: number },
    roster: AuthorityRosterVersion,
    references: AuthorityRuntimeReferences,
  ): LightProjection | null {
    const profileSpan = authorityProfile.begin('light', 'Build versioned Walk projection')
    try {
      const verified = this.#verifiedFullProjection
      if (
        !verified ||
        !this.#completePopulationReviews ||
        this.#world.version !== 2 ||
        this.#walkOnlyProjectionEpoch !== this.#epoch
      )
        return null
      if (verified.references.deref() !== references || this.#populationReferences?.deref() !== references) return null
      const revision = this.#populationRevision
      if (
        !revision ||
        verified.populationRevision !== revision ||
        this.#referenceMethods.allocationRevision.call(references) !== revision
      )
        return null
      if (references.allocationEpoch !== verified.allocationEpoch) return null
      if (
        this.#manager.registryRevision !== verified.managerRevision ||
        verified.registry.deref() !== this.#manager.entities
      )
        return null
      this.#worldLive()
      roster.assertCurrent(this.#manager)
      check(
        this.#maps.has(mapId) && safe(context.epoch) && context.epoch >= 1 && safe(context.revision),
        'public frame context required',
      )
      if (verified.mapId === mapId && verified.resources && verified.emitters) {
        return Object.freeze({
          version: 1,
          epoch: context.epoch,
          mapId,
          revision: context.revision,
          resources: verified.resources,
          emitters: verified.emitters,
        })
      }
      const { resources, emitters } = this.#buildProjectionPayload(mapId)
      verified.mapId = mapId
      verified.resources = resources
      verified.emitters = emitters
      return Object.freeze({ version: 1, epoch: context.epoch, mapId, revision: context.revision, resources, emitters })
    } finally {
      authorityProfile.end(profileSpan)
    }
  }
  prepareRefresh(actor: AuthorityEntity): PreparedObjectLights {
    this.#live()
    const { index, row } = this.#owner(actor),
      value = draft(this.#view())
    let state = synchronizeOriginalObjectLights(
      row.state,
      this.#actorPose(actor),
      this.#actorOffset(actor),
      value.ambient,
    )
    let next = Object.freeze({ ...row, state })
    for (let slot = 0; slot < 5; slot++) {
      const old = row.state.nodes[slot],
        node = state.nodes[slot]
      if (old && (!node || old.generation !== node.generation)) {
        const id = nodeId(row, slot, old)
        this.#unlink(value, id)
        value.timers = value.timers.filter(timer => timer.nodeId !== id)
      }
      if (node && (!old || old.generation !== node.generation)) {
        const id = nodeId(next, slot, node)
        this.#alias(value, id)
        if (this.#loaded(row.mapId, node.location)) this.#insert(value, id, row.mapId, sector(node.location))
        if (this.#start(value, id, node))
          state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, 4, value.ambient)
      }
    }
    next = Object.freeze({ ...next, state })
    value.owners[index] = next
    return this.#prepare(this.#finish(value))
  }
  /**43EE10(actor,index,0,-1,0), including14A timer stop BEFORE raw field
   * replacement, render147 clear and native synchronize(mode1). The remaining
   * four slots are synchronized too; this is never a single-node deletion. */
  #removeOverlayLight(
    value: MutableWorld,
    ownerIndex: number,
    index: ObjectLightOverlayIndex,
    mapId: string,
    location: Point,
    offset: Point,
  ): void {
    const owner = value.owners[ownerIndex]!,
      slot = index + 1
    let state = owner.state
    const existing = state.nodes[slot]
    if (existing && (existing.flags & 4) !== 0) {
      const id = nodeId(owner, slot, existing)
      value.timers = value.timers.filter(timer => timer.nodeId !== id)
      state = clearOriginalObjectLightFlags(state, index, 4, value.ambient)
    }
    state = restoreOriginalObjectLightState({
      ...state,
      fields: state.fields.map((field, ordinal) =>
        ordinal === slot ? { ...field, flags: 0, aid: 0xffffffff, color: 0 } : field,
      ),
      renderFlags: (state.renderFlags & 0x7fffffff) >>> 0,
    })
    const before = state,
      source = Object.freeze({ ...owner, state })
    this.#pose(mapId, location)
    check(
      owner.mapId === mapId || state.nodes.every(node => !node),
      'overlay synchronize cannot relocate an existing light population between maps',
    )
    state = synchronizeOriginalObjectLights(state, location, offset, value.ambient)
    const next = Object.freeze({ ...source, mapId, state })
    for (let ordinal = 0; ordinal < 5; ordinal++) {
      const old = before.nodes[ordinal],
        node = state.nodes[ordinal]
      if (old && (!node || old.generation !== node.generation)) {
        const id = nodeId(source, ordinal, old)
        this.#unlink(value, id)
        value.timers = value.timers.filter(timer => timer.nodeId !== id)
      }
      if (node && (!old || old.generation !== node.generation)) {
        const id = nodeId(next, ordinal, node)
        this.#alias(value, id)
        if (this.#loaded(mapId, node.location)) this.#insert(value, id, mapId, sector(node.location))
        if (this.#start(value, id, node))
          state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[ordinal]!, 4, value.ambient)
      }
    }
    value.owners[ownerIndex] = Object.freeze({ ...next, state })
  }
  /** Direct host participant for a single already-admitted owner. Script
   * callers use stageOverlayLightRemoval to join their common draft instead. */
  prepareOverlayLightRemoval(actor: AuthorityEntity, index: ObjectLightOverlayIndex): PreparedObjectLights {
    this.#live()
    check(uint(index) && index <= 3, 'overlay light index0..3 required')
    const value = draft(this.#view()),
      owner = this.#owner(actor, value)
    this.#removeOverlayLight(value, owner.index, index, actor.map.id!, this.#actorPose(actor), this.#actorOffset(actor))
    return this.#prepare(this.#finish(value))
  }
  #overlayScriptBinding(): ScriptEngine {
    const scripts = this.#scripts?.deref(),
      engine = this.#scriptEngine?.deref()
    check(
      scripts &&
        engine &&
        scripts.engine === engine &&
        sameAuthorityWorld(this.#bindingMap, readAuthorityScriptsBindingMap(scripts, this.#player)),
      'genuine configured script world required for overlay-light writes',
    )
    return engine
  }
  #overlayScriptWorld(): ScriptEngine {
    this.#live()
    return this.#overlayScriptBinding()
  }
  #nativeMaskPrefix(work: OverlayDraft, actor: AuthorityEntity): NativeMaskPrefix {
    check(
      !this.#disposed &&
        (work.phase === 'preparing' || work.phase === 'sealed') &&
        work.epoch === this.#epoch &&
        nativeMaskApply(nativeMaskHas, this.#pendingOverlayDrafts, [work]),
      'actual preparing native mask prefix required',
    )
    const rows: NativeMaskPrefix['rows'][number][] = []
    for (let i = 0; i < work.operations.length; i++) {
      const d = nativeMaskOwn(work.operations, nativeMaskString(i))
      check(d && nativeMaskData(d, 'value'), 'native mask prefix own entry required')
      const operation = d.value,
        k = nativeMaskOwn(operation, 'kind'),
        a = nativeMaskOwn(operation, 'actor'),
        m = nativeMaskOwn(operation, 'mask')
      check(
        k &&
          a &&
          m &&
          nativeMaskData(k, 'value') &&
          nativeMaskData(a, 'value') &&
          nativeMaskData(m, 'value') &&
          k.value === 'mask-render' &&
          a.value === actor &&
          uint(m.value),
        'only selected-actor native mask-render prefix commutes with pose',
      )
      nativeMaskDefine(rows, i, {
        __proto__: null,
        value: nativeMaskFreeze({ operation, mask: m.value }),
        enumerable: true,
      } as PropertyDescriptor)
    }
    check(rows.length > 0, 'nonempty actual native mask prefix required')
    return { actor, operations: work.operations, rows: nativeMaskFreeze(rows), published: false }
  }
  #assertNativeMaskPrefix(frame: SourceFrame, published = false): void {
    this.#assertProjectilePrefix(frame, published)
    this.#assertOrderedSourcePrefix(frame, published)
    const proof = frame.commuting
    if (!proof) return
    const work = frame.overlay
    check(!this.#disposed && proof.operations === work.operations, 'native mask prefix identity expired')
    if (published) {
      check(
        proof.published && work.phase === 'published' && work.operations.length === 0,
        'native mask prefix was not genuinely published',
      )
      return
    }
    check(!proof.published && work.operations.length === proof.rows.length, 'native mask prefix length changed')
    for (let i = 0; i < proof.rows.length; i++) {
      const row = proof.rows[i]!,
        d = nativeMaskOwn(work.operations, nativeMaskString(i))
      check(
        d && nativeMaskData(d, 'value') && d.value === row.operation,
        'native mask prefix operation identity changed',
      )
      const k = nativeMaskOwn(row.operation, 'kind'),
        a = nativeMaskOwn(row.operation, 'actor'),
        m = nativeMaskOwn(row.operation, 'mask')
      check(
        k &&
          a &&
          m &&
          nativeMaskData(k, 'value') &&
          nativeMaskData(a, 'value') &&
          nativeMaskData(m, 'value') &&
          k.value === 'mask-render' &&
          a.value === proof.actor &&
          m.value === row.mask,
        'native mask prefix operands changed',
      )
    }
  }
  /** Capture at the actual pose setter, after its earlier light effects have
   * staged. Weak keys retain neither the actor nor an expired transaction. */
  captureSourceFramePrefix(
    actor: AuthorityEntity,
    transaction: ScriptTransactionDraft,
  ): AuthorityObjectLightPrefixCursor {
    this.#worldLive()
    originalAssertDraft.call(this.#overlayScriptBinding(), transaction)
    this.#owner(actor, this.#world)
    const work = nativeMaskApply(nativeMaskGet, this.#overlayDrafts, [transaction]) as OverlayDraft | undefined
    check(
      !work || (work.phase === 'preparing' && work.epoch === this.#epoch && this.#pendingOverlayDrafts.has(work)),
      'source pose prefix must be genuinely preparing',
    )
    const token = nativeMaskFreeze({}) as AuthorityObjectLightPrefixCursor
    this.#sourcePrefixPositions.set(token, {
      draft: new WeakRef(transaction),
      actor: new WeakRef(actor),
      epoch: this.#epoch,
      overlay: work ? new WeakRef(work) : null,
      index: work?.operations.length ?? 0,
    })
    return token
  }
  #orderedSourcePrefix(
    work: OverlayDraft,
    transaction: ScriptTransactionDraft,
    operations: readonly unknown[],
  ): OrderedSourcePrefix | undefined {
    let ordered = false
    for (const input of operations) {
      check(input && typeof input === 'object' && !types.isProxy(input), 'ordinary source pose DATA required')
      ordered = ordered || !!nativeMaskOwn(input, 'prefix')
    }
    if (!ordered) return undefined
    const stops: number[] = [],
      seen = new Set<AuthorityObjectLightPrefixCursor>()
    let previous = 0
    for (const input of operations) {
      const p = nativeMaskOwn(input as object, 'prefix'),
        a = nativeMaskOwn(input as object, 'actor')
      check(
        p && a && nativeMaskData(p, 'value') && nativeMaskData(a, 'value'),
        'every ordered source pose requires its own private prefix cursor',
      )
      const token = p.value as AuthorityObjectLightPrefixCursor,
        position = nativeMaskApply(nativeMaskGet, this.#sourcePrefixPositions, [token]) as
          | SourcePrefixPosition
          | undefined
      check(
        position &&
          position.draft.deref() === transaction &&
          position.actor.deref() === a.value &&
          position.epoch === this.#epoch &&
          (position.overlay ? position.overlay.deref() === work : position.index === 0) &&
          position.index >= previous &&
          position.index <= work.operations.length &&
          !seen.has(token),
        'source pose prefix cursor is forged stale foreign duplicated or out of order',
      )
      seen.add(token)
      stops.push(position.index)
      previous = position.index
    }
    const rows = Object.freeze([...work.operations])
    check(
      rows.every(row => Object.isFrozen(row)),
      'ordered light prefix requires immutable genuine intents',
    )
    return { operations: work.operations, rows, stops: Object.freeze(stops), published: false }
  }
  #assertOrderedSourcePrefix(frame: Pick<SourceFrame, 'overlay' | 'ordered'>, published = false): void {
    const proof = frame.ordered
    if (!proof) return
    const work = frame.overlay
    check(!this.#disposed && proof.operations === work.operations, 'ordered light prefix identity expired')
    if (published) {
      check(
        proof.published && work.phase === 'published' && work.operations.length === 0,
        'ordered light prefix was not genuinely published',
      )
      return
    }
    check(!proof.published && work.operations.length === proof.rows.length, 'ordered light prefix length changed')
    for (let i = 0; i < proof.rows.length; i++)
      check(work.operations[i] === proof.rows[i], 'ordered light prefix operation changed')
  }
  #readProjectileFrame(join: ProjectileFrameJoin): void {
    const world = join.world.deref(),
      transaction = join.draft.deref()
    const births = join.births.deref()
    check(world && births && transaction, 'projectile presentation owners expired')
    const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    check(
      (join.kind === 'blood'
        ? api.readAuthorityOriginalBloodPresentationFrame(world, join.grant, join.births.deref()!, transaction, this)
        : api.readAuthorityOriginalProjectilePresentationFrame(
            world,
            join.grant,
            join.births.deref()!,
            transaction,
            this,
          )) === join.frame,
      'native object presentation producer changed',
    )
  }
  #projectilePrefix(work: OverlayDraft, join: ProjectileFrameJoin): NativeProjectilePrefix {
    this.#readProjectileFrame(join)
    const rows = Object.freeze([...work.operations]),
      proof: NativeProjectilePrefix = { ...join, operations: work.operations, rows, published: false }
    this.#assertProjectilePrefix({ overlay: work, projectile: proof })
    return proof
  }
  #assertProjectilePrefix(source: Pick<SourceFrame, 'overlay' | 'projectile'>, published = false): void {
    const proof = source.projectile
    if (!proof) return
    this.#readProjectileFrame(proof)
    const work = source.overlay,
      expected = proof.frame.prefix,
      actorSetters = proof.frame.actorInvalidations,
      total = expected.length + actorSetters.length
    check(
      !this.#disposed && proof.operations === work.operations && proof.rows.length === total && expected.length > 0,
      'actual ordered projectile light prefix required',
    )
    if (published) {
      check(
        proof.published && work.phase === 'published' && work.operations.length === 0,
        'projectile light prefix was not genuinely published',
      )
      return
    }
    check(!proof.published && work.operations.length === total, 'projectile light prefix length changed')
    let projectileIndex = 0,
      actorIndex = 0
    for (let i = 0; i < total; i++) {
      const entry = nativeMaskOwn(work.operations, nativeMaskString(i)),
        operation = proof.rows[i]!
      check(
        entry && nativeMaskData(entry, 'value') && entry.value === operation,
        'projectile light prefix operation identity changed',
      )
      const k = nativeMaskOwn(operation, 'kind'),
        a = nativeMaskOwn(operation, 'actor')
      check(
        k && a && nativeMaskData(k, 'value') && nativeMaskData(a, 'value'),
        'projectile light prefix own operands required',
      )
      if (a.value !== proof.frame.actor) {
        const m = nativeMaskOwn(operation, 'mask')
        const setter = actorSetters[actorIndex++]
        check(
          setter &&
            a.value === setter.actor &&
            k.value === 'mask-render' &&
            m &&
            nativeMaskData(m, 'value') &&
            m.value === setter.mask,
          'projectile frame lost its actual ordered defender pose invalidation',
        )
        continue
      }
      const row = expected[projectileIndex++]
      check(row && k.value === row.kind, 'projectile light prefix order or actor changed')
      if (row.kind === 'mask-render') {
        const m = nativeMaskOwn(operation, 'mask')
        check(m && nativeMaskData(m, 'value') && m.value === row.mask, 'projectile light prefix mask changed')
      }
    }
    check(
      projectileIndex === expected.length && actorIndex === actorSetters.length,
      'combined projectile frame omitted a genuine setter',
    )
  }
  #overlaySourceFrame(work: OverlayDraft): void {
    const token = work.frame,
      candidate = token && this.#pending.get(token),
      frame = candidate?.sourceFrame
    check(
      token &&
        candidate &&
        frame &&
        frame.overlay === work &&
        !candidate.applied &&
        work.phase === 'sealed' &&
        this.#world === candidate.before &&
        this.#bindings === candidate.beforeBindings &&
        this.#epoch === candidate.baselineEpoch,
      'staged overlay-light operations lost their genuine source frame join',
    )
    check(!frame.transitioning, 'source frame receipt operation is nonreentrant')
    frame.transitioning = true
    try {
      this.#overlayScriptBinding()
      this.#sourceFramePopulation(frame)
      check(
        this.#pending.get(token) === candidate &&
          candidate.sourceFrame === frame &&
          frame.overlay === work &&
          work.frame === token &&
          this.#pendingOverlayDrafts.has(work) &&
          work.phase === 'sealed' &&
          !candidate.applied &&
          this.#world === candidate.before &&
          this.#bindings === candidate.beforeBindings &&
          this.#epoch === candidate.baselineEpoch,
        'staged overlay-light operations lost their genuine source frame join',
      )
      this.#assertNativeMaskPrefix(frame)
    } finally {
      frame.transitioning = false
    }
  }
  #overlayScope(draft: ScriptTransactionDraft, active: boolean): void {
    const engine = this.#overlayScriptWorld()
    if (active) originalAssertDraft.call(engine, draft)
  }
  #overlayStep(
    work: OverlayDraft,
    action: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    const close = (phase: OverlayDraft['phase']) => {
      work.phase = phase
      work.operations.length = 0
      work.prepared = undefined
      work.population = undefined
      work.frame = undefined
      this.#pendingOverlayDrafts.delete(work)
    }
    if (action === 'discard' && (work.phase === 'discarded' || work.phase === 'published' || work.phase === 'undone'))
      return
    if (action === 'discard' && work.phase === 'preparing') {
      close('discarded')
      return
    }
    check(this.#pendingOverlayDrafts.has(work), 'overlay-light draft receipt expired')
    if (action === 'preflightApply' || action === 'apply') {
      if (work.frame) this.#overlaySourceFrame(work)
      else this.#overlayScriptWorld()
      check(work.phase === 'sealed', 'staged overlay-light writes require their world finalizer')
      if (action === 'apply') work.phase = 'applied'
      if (work.prepared) work.prepared[action]()
      else if (work.frame)
        check(
          this.#pending.get(work.frame)?.sourceFrame?.overlay === work,
          'staged overlay-light operations lost their genuine source frame join',
        )
      else
        check(
          work.population && this.#populations.has(work.population),
          'staged overlay-light operations lost their genuine population join',
        )
      return
    }
    if (action === 'preflightRollback') {
      check(work.phase === 'sealed' || work.phase === 'applied', 'overlay-light undo is terminal')
      if (work.phase === 'applied')
        try {
          work.prepared?.preflightRollback()
        } catch (error) {
          work.phase = 'failed'
          throw error
        }
      return
    }
    if (action === 'rollback') {
      if (work.phase === 'preparing') {
        close('undone')
        return
      }
      check(work.phase === 'sealed' || work.phase === 'applied', 'overlay-light undo is terminal')
      try {
        work.prepared?.rollback()
        work.prepared?.discard()
        close('undone')
      } catch (error) {
        work.phase = 'failed'
        throw error
      }
      return
    }
    if (action === 'publish') {
      check(work.phase === 'applied', 'unapplied overlay-light publication')
      if (work.frame) {
        const frame = this.#pending.get(work.frame)?.sourceFrame
        if (frame?.commuting || frame?.projectile || frame?.ordered) {
          this.#assertNativeMaskPrefix(frame)
          if (frame.commuting) frame.commuting.published = true
          if (frame.projectile) frame.projectile.published = true
          if (frame.ordered) frame.ordered.published = true
        }
      }
      try {
        work.prepared?.publish()
        work.prepared?.discard()
        close('published')
      } catch (error) {
        work.phase = 'failed'
        throw error
      }
      return
    }
    check(
      work.phase !== 'applied' && work.phase !== 'failed',
      'undo applied/failed overlay-light writes before discard',
    )
    work.prepared?.discard()
    close('discarded')
  }
  #overlayWork(draft: ScriptTransactionDraft): OverlayDraft {
    let work = this.#overlayDrafts.get(draft)
    if (!work) {
      check(this.#pendingOverlayDrafts.size === 0, 'another overlay-light draft is outstanding')
      work = { epoch: this.#epoch, operations: [], phase: 'preparing' }
      const retained = work,
        owner = new WeakRef(this),
        call = (action: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
          const service = owner.deref()
          check(service, 'overlay-light owner expired')
          service.#overlayStep(retained, action)
        }
      this.#overlayDrafts.set(draft, work)
      this.#pendingOverlayDrafts.add(work)
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: () => call('preflightApply'),
        apply: () => call('apply'),
        preflightRollback: () => call('preflightRollback'),
        rollback: () => call('rollback'),
        publish: () => call('publish'),
        discard: () => call('discard'),
      })
    }
    check(
      work.phase === 'preparing' && work.epoch === this.#epoch && work.operations.length < MAX_NODES,
      'overlay-light prefix was sealed or superseded',
    )
    return work
  }
  /** Fresh Projectile constructor prefix, on this world's real shared147.
   * Inactive raw slots need no ART nodes/timers. Literal zero is not inactive
   * and is rejected until its genuine resource/sector constructor is joined. */
  reserveProjectilePresentation(
    owner: AuthorityProjectileBirths,
    id: string,
    draft: ScriptTransactionDraft,
  ): AuthorityPendingProjectilePresentation {
    this.#overlayScope(draft, true)
    this.#metadataLive()
    const scope = this.#scope
    check(scope, 'disposed projectile light world')
    const allocation = readAuthorityPendingProjectileAllocation(owner, id, draft, scope.manager, scope.maps),
      source = allocation.member.template.sourceRecord,
      slots = resolveOriginalObjectLightSlots(captureOriginalObjectLightEnvelope(source, source))
    check(
      slots.every(row => row.aid === 0xffffffff),
      'pending projectile emitting or zero light slots require their actual resource constructor',
    )
    const render = this.#renderState,
      word = reserveAuthorityPendingProjectileRender(render, owner, id, draft),
      initial = readAuthorityPendingProjectileRender(render, word, draft),
      location = allocation.member.declaration.location,
      offset = [allocation.entity.base.offset.x, allocation.entity.base.offset.y] as const,
      first = synchronizeOriginalObjectLights(
        createOriginalObjectLightState(slots, initial),
        location,
        offset,
        this.#world.ambient,
      ),
      entry = first.renderFlags,
      second = synchronizeOriginalObjectLights(first, location, offset, this.#world.ambient),
      constructorWord = (entry & 0xf9ffffff) >>> 0
    check(
      second === first && first.nodes.every(row => row === null),
      'inactive constructor synchronization unexpectedly allocated nodes',
    )
    writeAuthorityPendingProjectileRender(render, word, constructorWord, draft)
    const token = Object.freeze({}) as AuthorityPendingProjectilePresentation
    projectilePresentations.set(token, {
      lights: new WeakRef(this),
      render: new WeakRef(render),
      word,
      owner: new WeakRef(owner),
      draft: new WeakRef(draft),
      id,
      constructorWord,
    })
    return token
  }
  stageProjectileArt(
    token: AuthorityPendingProjectilePresentation,
    owner: AuthorityProjectileBirths,
    id: string,
    aid: number,
    draft: ScriptTransactionDraft,
  ) {
    this.#overlayScope(draft, true)
    this.#metadataLive()
    const row = projectilePresentations.get(token),
      render = row?.render.deref()
    check(
      row &&
        row.lights.deref() === this &&
        row.owner.deref() === owner &&
        row.draft.deref() === draft &&
        row.id === id &&
        render === this.#renderState,
      'actual pending Projectile presentation required',
    )
    const beforeWord = readAuthorityPendingProjectileRender(render, row.word, draft),
      preparation = prepareAuthorityProjectileCurrentArt(owner, id, aid, draft)
    // The server has no native viewport/rectangle cache. Each client redraws
    // its committed pose. Preserve43EB30's shared147 invalidation here, using
    // the SAME pending allocation that the common world must later adopt.
    if (preparation) writeAuthorityPendingProjectileRender(render, row.word, (beforeWord & 0xf7ffffff) >>> 0, draft)
    return Object.freeze({
      profile: 'authoritative-projectile-client-redraw-v1' as const,
      id,
      constructorWord: row.constructorWord,
      beforeWord,
      afterWord: readAuthorityPendingProjectileRender(render, row.word, draft),
      preparation,
      registered: false as const,
      clientOwnsPixelRedraw: true as const,
    })
  }
  stageOverlayLightRemoval(
    actor: AuthorityEntity,
    index: ObjectLightOverlayIndex,
    draft: ScriptTransactionDraft,
  ): void {
    this.#overlayScope(draft, true)
    draft.guard(() => {
      this.#owner(actor)
      check(uint(index) && index <= 3, 'overlay light index0..3 required')
      const id = actor.id === '0' ? '0' : actor.sourcePath,
        pose = draft.stationaryObjectPose(id),
        location = this.#actorPose(actor),
        offset = this.#actorOffset(actor)
      check(
        pose.mapId === actor.map.id && samePoint(pose.location, location),
        'overlay-light sync requires the current pose without staged travel',
      )
      this.#overlayWork(draft).operations.push(
        Object.freeze({ kind: 'remove-overlay-light', actor, index, mapId: actor.map.id!, location, offset }),
      )
    })
  }
  /** A reached native overlay-word write clears only render147 bit27. Join the
   * existing ordered light prefix, never a separate canonical render candidate. */
  stageOverlayWordInvalidation(actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#stageOverlayMask(actor, draft, 0xf7ffffff)
  }
  /**444270's captured147 mask, joined to the same canonical light/render
   * participant as the frame's earlier raw CURRENT_AID and offset writes. */
  stageOverlayPositionInvalidation(actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#stageOverlayMask(actor, draft, 0xf9ffffff)
  }
  /** 444270(mode2) -> 4D9590(mode1). Bit31 is tested BEFORE any
   * slot/ART/node operation. Read the genuine same-draft render prefix rather
   * than infer synchronization from empty Source slots or the final pose.
   * An unset bit needs an ordered synchronization writer, not a neutral result. */
  requireSynchronizedPositionLights(actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#worldLive()
    originalAssertDraft.call(this.#overlayScriptBinding(), draft)
    draft.guard(() => {
      const current = this.readObjectColor(actor, draft)
      check(
        (current.word & 0x80000000) !== 0,
        'Native position light synchronization requires its ordered slot/node producer',
      )
    })
  }
  /**43D0E0(404h) still writes147 when its clear-mask is zero. Keep that
   * equal native write in the real common Source prefix and receipt. */
  stageCorpseRenderFlags(actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#stageOverlayMask(actor, draft, 0xffffffff)
  }
  #stageOverlayMask(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    mask: 0xf7ffffff | 0xf9ffffff | 0x89ffffff | 0xffffffff,
  ): void {
    // A published Source setter stages an intent only. Its common finalizer
    // performs the complete population review before any candidate can commit;
    // preflight, application and publication retain their own fresh reviews.
    const sourceIntent = this.#completePopulationReviews && this.#populationReferences !== null
    if (sourceIntent) {
      this.#worldLive()
      originalAssertDraft.call(this.#overlayScriptBinding(), draft)
    } else this.#overlayScope(draft, true)
    draft.guard(() => {
      if (sourceIntent) {
        const world = this.#world,
          epoch = this.#epoch,
          bindings = this.#bindings,
          references = this.#populationReferences,
          revision = this.#populationRevision,
          work = this.#overlayDrafts.get(draft),
          length = work?.operations.length
        this.#owner(actor, world)
        // The discarded full roster view is unnecessary for a mask intent.
        // Still authenticate this target's genuine canonical render allocation.
        selectedRenderRead.call(this.#renderState, actor)
        this.#worldLive()
        originalAssertDraft.call(this.#overlayScriptBinding(), draft)
        this.#owner(actor, world)
        check(
          this.#world === world &&
            this.#epoch === epoch &&
            this.#bindings === bindings &&
            this.#populationReferences === references &&
            this.#populationRevision === revision &&
            this.#overlayDrafts.get(draft) === work &&
            work?.operations.length === length,
          'word invalidation target or draft changed during staging',
        )
      } else this.#owner(actor)
      this.#overlayWork(draft).operations.push(Object.freeze({ kind: 'mask-render', actor, mask }))
    })
  }
  /**43CCA0 ->443770. Preserve9A90's bit31 gate, all five actual node
   * removals and final147 mask. Do not capture9990 fields or retire the owner. */
  stageProjectileDestruction(
    world: import('./AuthorityOriginalSpellWorld').default,
    grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileMotion,
    births: AuthorityProjectileBirths,
    actor: AuthorityEntity,
    transaction: ScriptTransactionDraft,
  ): void {
    this.#worldLive()
    const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      reading = api.readAuthorityOriginalProjectileMotionWorld(world, grant, births, transaction)
    check(
      reading.actor === actor &&
        reading.engine === this.#overlayScriptBinding() &&
        reading.active &&
        reading.phase === 'preparing',
      'actual running projectile destruction required',
    )
    originalAssertDraft.call(reading.engine, transaction)
    this.#owner(actor, this.#world)
    // The modern headless owner has no13c/13d native pixel caches. A populated
    // canonical object color must acquire its own complete cleanup first.
    check(
      selectedColorRead.call(this.#renderState, actor) === null,
      'projectile object colors require their destruction owner',
    )
    const work = this.#overlayWork(transaction)
    check(
      work.operations.every(
        op => op.actor === actor && (op.kind === 'mask-render' || op.kind === 'remove-owner-lights'),
      ),
      'projectile destruction cannot absorb another presentation prefix',
    )
    work.operations.push(Object.freeze({ kind: 'remove-owner-lights', actor }))
    this.#stageOverlayMask(actor, transaction, 0x89ffffff)
  }
  stagePcCorpseDestruction(
    owner: import('./AuthorityOriginalPcCorpse').default,
    transaction: ScriptTransactionDraft,
  ): void {
    this.#worldLive()
    const services = (
      require('./AuthorityOriginalPcCorpse') as typeof import('./AuthorityOriginalPcCorpse')
    ).readAuthorityPcCorpseOperation(
      owner,
      (
        require('./AuthorityOriginalPcCorpse') as typeof import('./AuthorityOriginalPcCorpse')
      ).readAuthorityPcCorpseActiveWorld(owner, transaction),
      transaction,
      'presentation',
    )
    check(
      services.lights === this && services.scripts.engine === this.#overlayScriptBinding(),
      'actual corpse light services required',
    )
    originalAssertDraft.call(services.scripts.engine, transaction)
    this.#owner(services.player, this.#world)
    //443770 releases13c/13d pixel caches and masks render147; it never clears
    //the packed color145. Headless owners have no pixel caches. Retain color145
    //while the combined item/body destroy tape invalidates its render bits and
    //removes9A90 exactly once through the canonical population participant.
  }
  stageNpcCorpseDestruction(
    owner: import('./AuthorityOriginalNpcCorpse').default,
    transaction: ScriptTransactionDraft,
  ): void {
    this.#worldLive()
    const api = require('./AuthorityOriginalNpcCorpse') as typeof import('./AuthorityOriginalNpcCorpse'),
      s = api.readAuthorityNpcCorpseOperation(
        owner,
        api.readAuthorityNpcCorpseActiveWorld(owner, transaction),
        transaction,
        'presentation',
      )
    check(
      s.lights === this && s.scripts.engine === this.#overlayScriptBinding() && s.actor.base.type === 'Npc',
      'actual NPC corpse light services required',
    )
    originalAssertDraft.call(s.scripts.engine, transaction)
    this.#owner(s.actor, this.#world)
    // The same canonical combined destroy tape owns render147 invalidation
    // and light removal.443770 preserves color145; headless has no pixel cache.
  }
  stageNpcDestruction(
    owner: import('./AuthorityOriginalNpcDestruction').default,
    world: import('./AuthorityOriginalSpellWorld').default,
    transaction: ScriptTransactionDraft,
  ): void {
    this.#worldLive()
    const s = (
      require('./AuthorityOriginalNpcDestruction') as typeof import('./AuthorityOriginalNpcDestruction')
    ).readAuthorityNpcDestructionOperation(owner, world, transaction, 'presentation')
    check(
      s.lights === this && s.scripts.engine === this.#overlayScriptBinding() && s.actor.base.type === 'Npc',
      'actual direct NPC destruction light services required',
    )
    originalAssertDraft.call(s.scripts.engine, transaction)
    this.#owner(s.actor, this.#world)
    // The ordered common destroy tape releases canonical owner lights and
    // masks render147.443770 preserves color145; headless has no pixel caches.
  }
  stageBloodDestruction(
    world: import('./AuthorityOriginalSpellWorld').default,
    grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalBloodAnimation,
    births: import('./AuthorityBloodBirths').default,
    actor: AuthorityEntity,
    transaction: ScriptTransactionDraft,
  ): void {
    this.#worldLive()
    const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      reading = api.readAuthorityOriginalBloodAnimationWorld(world, grant, births, transaction)
    check(
      reading.role === 'destroy' &&
        reading.actor === actor &&
        reading.engine === this.#overlayScriptBinding() &&
        reading.active &&
        reading.phase === 'preparing',
      'actual running blood destruction required',
    )
    originalAssertDraft.call(reading.engine, transaction)
    this.#owner(actor, this.#world)
    check(selectedColorRead.call(this.#renderState, actor) === null, 'blood colors require their destruction owner')
    const work = this.#overlayWork(transaction)
    check(
      work.operations.every(
        op => op.actor === actor && (op.kind === 'mask-render' || op.kind === 'remove-owner-lights'),
      ),
      'blood destruction cannot absorb another presentation prefix',
    )
    work.operations.push(Object.freeze({ kind: 'remove-owner-lights', actor }))
    this.#stageOverlayMask(actor, transaction, 0x89ffffff)
  }
  #removeOwnerLights(value: MutableWorld, actor: AuthorityEntity): void {
    const { index, row } = this.#owner(actor, value)
    let state = row.state
    if ((state.renderFlags & 0x80000000) === 0) return
    for (let slot = 0; slot < 5; slot++) {
      const node = state.nodes[slot]
      if (!node) continue
      const id = nodeId(row, slot, node)
      this.#unlink(value, id)
      value.timers = value.timers.filter(timer => timer.nodeId !== id)
      state = removeOriginalObjectLight(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, value.ambient)
    }
    value.owners[index] = Object.freeze({
      ...row,
      state: writeOriginalObjectLightRenderFlags(state, (state.renderFlags & 0x7fffffff) >>> 0),
    })
  }
  readObjectColor(
    actor: AuthorityEntity,
    transaction: ScriptTransactionDraft,
  ): Readonly<{ word: number; color: number | null }> {
    this.#worldLive()
    originalAssertDraft.call(this.#overlayScriptBinding(), transaction)
    this.#owner(actor, this.#world)
    const world = this.#world,
      epoch = this.#epoch,
      render = this.#renderState,
      revision = selectedRenderRevision.call(render),
      baseWord = selectedRenderRead.call(render, actor),
      baseColor = selectedColorRead.call(render, actor)
    const close = () => {
      this.#metadataLive()
      this.#owner(actor, world)
      check(
        this.#world === world &&
          this.#epoch === epoch &&
          selectedRenderRevision.call(render) === revision &&
          selectedRenderRead.call(render, actor) === baseWord &&
          selectedColorRead.call(render, actor) === baseColor,
        'object color read changed before commit',
      )
    }
    close()
    transaction.enlist({ preflightApply: close, apply() {}, rollback() {} })
    let word = baseWord,
      color = baseColor
    const work = this.#overlayDrafts.get(transaction)
    if (work) {
      check(work.phase === 'preparing' && work.epoch === this.#epoch, 'object color prefix expired')
      for (const op of work.operations)
        if (op.actor === actor) {
          if (op.kind === 'mask-render') word = (word & op.mask) >>> 0
          else if (op.kind === 'object-color') {
            check(word === op.beforeWord && color === op.beforeColor, 'object color prefix discontinuity')
            word = op.word
            color = op.color
          } else check(false, 'object color after light removal requires its completed synchronized prefix')
        }
    }
    return Object.freeze({ word, color })
  }
  stageObjectColor(
    actor: AuthorityEntity,
    transaction: ScriptTransactionDraft,
    before: Readonly<{ word: number; color: number | null }>,
    after: Readonly<{ word: number; color: number | null }>,
  ): void {
    this.#worldLive()
    originalAssertDraft.call(this.#overlayScriptBinding(), transaction)
    transaction.guard(() => {
      check(
        uint(after.word) && (after.color === null || (uint(after.color) && after.color <= 0xffffff)),
        'object color pair requires DWORD/RGB24',
      )
      const current = this.readObjectColor(actor, transaction)
      check(current.word === before.word && current.color === before.color, 'object color pair changed before staging')
      this.#overlayWork(transaction).operations.push(
        Object.freeze({
          kind: 'object-color',
          actor,
          beforeWord: before.word,
          beforeColor: before.color,
          word: after.word,
          color: after.color,
        }),
      )
    })
  }
  /** Prefix metadata only: retain world/reference-population lifetime without
   * reviewing every owner. Mutations and their prepared population still do
   * full owner validation. A revoked draft is only a privately captured key;
   * copied DTOs grant no prefix and no public draft method is consulted. */
  hasOverlayLightOperations(draft: ScriptTransactionDraft): boolean {
    this.#worldLive()
    const references = this.#populationReferences?.deref()
    if (this.#populationReferences)
      check(
        references && this.#referenceMethods.allocationRevision.call(references) === this.#populationRevision,
        'reference population changed without a light batch',
      )
    const work = this.#overlayDrafts.get(draft)
    if (!work) return false
    check(
      work.phase === 'preparing' && work.epoch === this.#epoch && this.#pendingOverlayDrafts.has(work),
      'overlay-light draft prefix expired',
    )
    return work.operations.length > 0
  }
  /** Color145/render147 cache pairs do not allocate, move or relink a light.
   * The actual private prefix can use the published fixed-roster finalizer. */
  hasOnlyObjectColorOperations(draft: ScriptTransactionDraft): boolean {
    this.#worldLive()
    const references = this.#populationReferences?.deref()
    if (this.#populationReferences)
      check(
        references && this.#referenceMethods.allocationRevision.call(references) === this.#populationRevision,
        'reference population changed without a light batch',
      )
    const work = this.#overlayDrafts.get(draft)
    if (!work) return false
    check(
      work.phase === 'preparing' && work.epoch === this.#epoch && this.#pendingOverlayDrafts.has(work),
      'object-color draft prefix expired',
    )
    return work.operations.length > 0 && work.operations.every(operation => operation.kind === 'object-color')
  }
  #applyColorPrefix(
    value: MutableWorld,
    operation: ObjectColorOperation,
    colors: Map<AuthorityEntity, number | null>,
  ): void {
    const { index, row } = this.#owner(operation.actor, value),
      before = colors.has(operation.actor)
        ? colors.get(operation.actor)!
        : selectedColorRead.call(this.#renderState, operation.actor)
    check(
      row.state.renderFlags === operation.beforeWord && before === operation.beforeColor,
      'canonical color prefix lost its exact pair',
    )
    colors.set(operation.actor, operation.color)
    value.owners[index] = Object.freeze({
      ...row,
      state: writeOriginalObjectLightRenderFlags(row.state, operation.word),
    })
  }
  /** Standalone owned subset only. Genuine source lights consume the same
   * private prefix through preparePopulation({...draft}), avoiding two
   * independently prepared candidates for one canonical light epoch. */
  finalizeDraft(transaction: ScriptTransactionDraft): void {
    const work = this.#overlayDrafts.get(transaction)
    if (!work) return
    this.#overlayScope(transaction, false)
    check(
      this.#ownedEmptyResources && work.phase === 'preparing' && work.epoch === this.#epoch,
      'source light writes require their population finalizer',
    )
    const value = draft(this.#view()),
      colors = new Map<AuthorityEntity, number | null>()
    for (const operation of work.operations) {
      const { index, row } = this.#owner(operation.actor, value)
      if (operation.kind === 'object-color') this.#applyColorPrefix(value, operation, colors)
      else if (operation.kind === 'mask-render')
        value.owners[index] = Object.freeze({
          ...row,
          state: writeOriginalObjectLightRenderFlags(row.state, (row.state.renderFlags & operation.mask) >>> 0),
        })
      else if (operation.kind === 'remove-owner-lights') this.#removeOwnerLights(value, operation.actor)
      else
        this.#removeOverlayLight(value, index, operation.index, operation.mapId, operation.location, operation.offset)
    }
    work.prepared = this.#prepare(
      this.#finish(value),
      [],
      this.#bindings,
      undefined,
      undefined,
      [],
      false,
      undefined,
      colors,
    )
    work.phase = 'sealed'
  }
  #sourceFrameReview(
    references: AuthorityRuntimeReferences,
    revision: object,
  ): AuthorityRuntimeReferencePopulationReview {
    const cached = this.#sourcePopulationReview,
      bindings = this.#bindings
    if (
      cached?.references.deref() === references &&
      cached.bindings.deref() === bindings &&
      cached.revision === revision
    )
      return cached.review
    const world = this.#world,
      epoch = this.#epoch,
      scope = this.#scope
    const rows = [...bindings.values()].map(binding => {
      check(binding.reference, 'source frame requires reference-bound light owners')
      return { actor: binding.actor, key: binding.reference.key, incarnation: binding.reference.incarnation }
    })
    const review = this.#referenceMethods.createPopulationReview.call(references, rows),
      fixedChecks = new LightPopulationWeakMap<OwnerBinding, () => boolean>()
    for (const binding of bindings.values())
      if (binding.structure) {
        const fixedCheck = this.#referenceMethods.capturePopulationFixedAllocationCheck.call(
          references,
          review,
          binding.entity,
          binding.structure,
        )
        if (fixedCheck) lightPopulationApply(lightPopulationWeakSet, fixedChecks, [binding, fixedCheck])
      }
    const currentRevision = this.#referenceMethods.allocationRevision.call(references)
    check(
      this.#scope === scope &&
        this.#world === world &&
        this.#epoch === epoch &&
        this.#bindings === bindings &&
        this.#populationReferences?.deref() === references &&
        this.#populationRevision === revision &&
        currentRevision === revision,
      'source frame population changed while creating its review recipe',
    )
    this.#sourcePopulationReview = {
      references: new WeakRef(references),
      bindings: new WeakRef(bindings),
      revision,
      review,
      fixedChecks,
    }
    return review
  }
  /** v4 phase-local scan order: fresh Light allocation guards, one complete
   * genuine Reference population/cache/structural review, then private prefix
   * fences. The reusable weak recipe is only the expected roster. */
  #sourceFramePopulation(
    frame: Pick<SourceFrame, 'references' | 'registry' | 'bindings' | 'revision' | 'review' | 'walkOffset'>,
  ): void {
    const profileSpan = authorityProfile.begin('light', 'Source population review')
    try {
      this.#worldLive()
      const references = frame.references.deref(),
        registry = frame.registry.deref(),
        bindings = frame.bindings.deref(),
        world = this.#world,
        epoch = this.#epoch,
        scope = this.#scope
      check(
        references &&
          registry &&
          bindings &&
          bindings === this.#bindings &&
          this.#populationReferences?.deref() === references &&
          this.#manager.entities === registry &&
          this.#referenceMethods.allocationRevision.call(references) === frame.revision &&
          this.#populationRevision === frame.revision,
        'published source frame population was superseded',
      )
      if (frame.walkOffset) {
        const { binding, roster, referenceEpoch } = frame.walkOffset
        this.#guard(binding)
        const handle = this.#referenceMethods.handleFor.call(references, binding.actor)
        const allocation = handle && this.#referenceMethods.allocationRow.call(references, handle)
        check(
          allocation &&
            allocation.actor === binding.actor &&
            allocation.row.active &&
            allocation.row.key === binding.reference?.key &&
            allocation.row.incarnation === binding.reference.incarnation &&
            this.#referenceMethods.allocationRevision.call(references) === frame.revision &&
            references.allocationEpoch === referenceEpoch,
          'Walk offset allocation changed',
        )
        roster.assertCurrent(this.#manager)
      } else {
        this.#reviewOwnerBindings(bindings, frame.review)
        // Keep the full Reference review's terminal fence for mixed frames.
        this.#referenceMethods.assertPopulationReview.call(references, frame.review!)
      }
      check(
        this.#scope === scope &&
          this.#world === world &&
          this.#epoch === epoch &&
          this.#bindings === bindings &&
          this.#populationReferences?.deref() === references &&
          scope &&
          (readOwnedRegistryProperty(scope.manager, 'entities') ??
            Object.getOwnPropertyDescriptor(scope.manager, 'entities')?.value) === registry &&
          this.#populationRevision === frame.revision,
        'source frame population changed during review',
      )
    } finally {
      authorityProfile.end(profileSpan)
    }
  }
  #reviewOwnerBindings(
    bindings: ReadonlyMap<string, OwnerBinding>,
    review?: AuthorityRuntimeReferencePopulationReview,
  ): void {
    const recipe = this.#sourcePopulationReview
    const fixedChecks =
      recipe && recipe.review === review && recipe.bindings.deref() === bindings ? recipe.fixedChecks : undefined
    for (const binding of bindings.values()) {
      const fixedCheck =
        fixedChecks &&
        (lightPopulationApply(lightPopulationWeakGet, fixedChecks, [binding]) as (() => boolean) | undefined)
      this.#guard(binding, fixedCheck)
    }
  }
  #reviewSourceFrame(candidate: LightCandidate, token: object, phase: 'review' | 'installation' | 'publication'): void {
    const frame = candidate.sourceFrame!,
      work = frame.overlay
    this.#sourceFramePopulation(frame)
    this.#assertNativeMaskPrefix(frame, phase === 'publication')
    if (phase === 'publication')
      check(work.phase === 'published', 'publish the genuine overlay receipt before its common source frame')
    else
      check(
        this.#pendingOverlayDrafts.has(work) &&
          work.frame === token &&
          work.epoch === candidate.baselineEpoch &&
          (phase === 'installation' ? work.phase === 'applied' : work.phase === 'sealed' || work.phase === 'applied'),
        'source frame lost its exact overlay prefix',
      )
  }
  /** Published fixed-roster source frame. Physical motion/offset must install
   * BEFORE this ONE light candidate, followed by Aid/Pool. The ordinary Script
   * overlay receipt only proves the join and NEVER applies it early. No new
   * Reference universe, source seed, allocation or binding is minted here. */
  prepareSourceFrame(options: ObjectLightSourceFrameOptions): PreparedObjectLights {
    return this.#prepareSourceFrame(options)
  }
  /** The selected Walk frame carries one offset and its real AID mask. Color
   * caches have world-wide dependencies, so those frames use the full path. */
  tryPrepareWalkOffsetFrame(
    options: ObjectLightSourceFrameOptions,
    roster: AuthorityRosterVersion,
  ): PreparedObjectLights | undefined {
    const referenceEpoch = options.references.allocationEpoch
    const actor = this.#player,
      operation = options.operations[0],
      overlay = this.#overlayDrafts.get(options.draft),
      mask = overlay?.operations[0]
    const binding = this.#bindings.get(actor.sourcePath),
      ownerIndex = this.#findOwnerIndex(this.#world.owners, actor.sourcePath)
    if (
      !this.#completePopulationReviews ||
      options.registry !== roster.registry ||
      options.commutingActor ||
      !binding?.structure ||
      !binding.reference ||
      ownerIndex < 0 ||
      options.operations.length !== 1 ||
      operation?.kind !== 'offset' ||
      operation.actor !== actor ||
      operation.prefix ||
      overlay?.operations.length !== 1 ||
      mask?.kind !== 'mask-render' ||
      mask.actor !== actor ||
      mask.mask !== 0xf7ffffff ||
      selectedHasColors.call(this.#renderState)
    )
      return undefined
    roster.assertCurrent(this.#manager)
    return this.#prepareSourceFrame(options, undefined, { roster, referenceEpoch, binding, ownerIndex })
  }
  /** A tile crossing inside one sector affects only this owner and the two
   * Ground tile buckets. Cross-sector and color-bearing frames remain full. */
  tryPrepareWalkTileFrame(
    options: ObjectLightSourceFrameOptions,
    roster: AuthorityRosterVersion,
  ): PreparedObjectLights | undefined {
    const referenceEpoch = options.references.allocationEpoch
    const actor = this.#player,
      operation = options.operations[0],
      overlay = this.#overlayDrafts.get(options.draft),
      mask = overlay?.operations[0]
    const binding = this.#bindings.get(actor.sourcePath),
      ownerIndex = this.#findOwnerIndex(this.#world.owners, actor.sourcePath)
    if (
      !this.#completePopulationReviews ||
      options.registry !== roster.registry ||
      options.commutingActor ||
      !binding?.structure ||
      !binding.reference ||
      ownerIndex < 0 ||
      options.operations.length !== 1 ||
      operation?.kind !== 'move' ||
      operation.actor !== actor ||
      operation.prefix ||
      operation.mapId !== actor.map.id ||
      overlay?.operations.length !== 1 ||
      mask?.kind !== 'mask-render' ||
      mask.actor !== actor ||
      mask.mask !== 0xf7ffffff ||
      selectedHasColors.call(this.#renderState)
    )
      return undefined
    const from = this.#actorPose(actor),
      to = operation.location
    if (
      !Array.isArray(to) ||
      to.length !== 2 ||
      Math.abs(from[0] - to[0]) > 1 ||
      Math.abs(from[1] - to[1]) > 1 ||
      Math.floor(from[0] / 64) !== Math.floor(to[0] / 64) ||
      Math.floor(from[1] / 64) !== Math.floor(to[1] / 64) ||
      samePoint(from, to)
    )
      return undefined
    roster.assertCurrent(this.#manager)
    return this.#prepareSourceFrame(options, undefined, { roster, referenceEpoch, binding, ownerIndex })
  }
  /** A completed center can change only the controlled render word (for
   * example Walk to Stand). It retains the same versioned owner/roster proof
   * as an offset frame, without manufacturing a physical movement. */
  tryPrepareWalkWordFrame(
    options: ObjectLightSourceFrameOptions,
    roster: AuthorityRosterVersion,
  ): PreparedObjectLights | undefined {
    const referenceEpoch = options.references.allocationEpoch
    const actor = this.#player,
      overlay = this.#overlayDrafts.get(options.draft),
      mask = overlay?.operations[0]
    const binding = this.#bindings.get(actor.sourcePath),
      ownerIndex = this.#findOwnerIndex(this.#world.owners, actor.sourcePath)
    if (
      !this.#completePopulationReviews ||
      options.registry !== roster.registry ||
      options.commutingActor ||
      !binding?.structure ||
      !binding.reference ||
      ownerIndex < 0 ||
      options.operations.length !== 0 ||
      overlay?.operations.length !== 1 ||
      mask?.kind !== 'mask-render' ||
      mask.actor !== actor ||
      mask.mask !== 0xf7ffffff ||
      selectedHasColors.call(this.#renderState)
    )
      return undefined
    roster.assertCurrent(this.#manager)
    return this.#prepareSourceFrame(options, undefined, { roster, referenceEpoch, binding, ownerIndex })
  }
  /** Only the actual World/Birth motion tape can join poses with removal.
   * Generic callers retain the mask-only commuting contract. */
  prepareProjectileFrame(
    world: import('./AuthorityOriginalSpellWorld').default,
    grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileMotion,
    births: AuthorityProjectileBirths,
    transaction: ScriptTransactionDraft,
  ): PreparedObjectLights {
    check(!this.#disposed, 'projectile light owner was disposed')
    const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      frame = api.readAuthorityOriginalProjectilePresentationFrame(world, grant, births, transaction, this),
      join: ProjectileFrameJoin = {
        kind: 'projectile',
        world: new WeakRef(world),
        births: new WeakRef(births),
        grant,
        draft: new WeakRef(transaction),
        frame,
      }
    return this.#prepareSourceFrame(
      { references: frame.references, registry: frame.registry, draft: transaction, operations: frame.operations },
      join,
    )
  }
  /** Blood3 retains its own actual World/owner grant and ordered removal tape. */
  prepareBloodFrame(
    world: import('./AuthorityOriginalSpellWorld').default,
    grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalBloodAnimation,
    births: import('./AuthorityBloodBirths').default,
    transaction: ScriptTransactionDraft,
  ): PreparedObjectLights {
    check(!this.#disposed, 'blood light owner was disposed')
    const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      frame = api.readAuthorityOriginalBloodPresentationFrame(world, grant, births, transaction, this),
      join: ProjectileFrameJoin = {
        kind: 'blood',
        world: new WeakRef(world),
        births: new WeakRef(births),
        grant,
        draft: new WeakRef(transaction),
        frame,
      }
    return this.#prepareSourceFrame(
      { references: frame.references, registry: frame.registry, draft: transaction, operations: frame.operations },
      join,
    )
  }
  #prepareSourceFrame(
    options: ObjectLightSourceFrameOptions,
    projectileJoin?: ProjectileFrameJoin,
    walkOffset?: WalkOffsetFrame,
  ): PreparedObjectLights {
    check(!this.#disposed, 'native Source frame light owner was disposed')
    check(options && typeof options === 'object' && !types.isProxy(options), 'ordinary Source frame DATA required')
    const commutingOwn = nativeMaskOwn(options, 'commutingActor')
    check(!commutingOwn || nativeMaskData(commutingOwn, 'value'), 'native commuting actor requires own DATA')
    const raw = data(
        options,
        commutingOwn
          ? ['references', 'registry', 'draft', 'operations', 'commutingActor']
          : ['references', 'registry', 'draft', 'operations'],
      ),
      transaction = raw.draft as ScriptTransactionDraft,
      overlay =
        transaction &&
        (commutingOwn
          ? (nativeMaskApply(nativeMaskGet, this.#overlayDrafts, [transaction]) as OverlayDraft | undefined)
          : this.#overlayDrafts.get(transaction))
    check(
      overlay &&
        overlay.phase === 'preparing' &&
        overlay.epoch === this.#epoch &&
        this.#pendingOverlayDrafts.has(overlay) &&
        overlay.operations.length > 0,
      'source frame requires its genuine unsealed overlay prefix',
    )
    // Reserve before any callback-bearing full world/membership/offset review.
    // Semantic setters always invalidate even an unchanged straight-continuation word.
    overlay.phase = 'sealed'
    const before = this.#world,
      epoch = this.#epoch
    try {
      check(!commutingOwn || !projectileJoin, 'projectile frame cannot borrow a mask commuting proof')
      const operations = array(raw.operations, 4096),
        ordered = this.#orderedSourcePrefix(overlay, transaction, operations)
      check(
        !ordered || (!commutingOwn && !projectileJoin),
        'ordered source cursors cannot borrow a commuting or projectile proof',
      )
      const commuting = commutingOwn
          ? this.#nativeMaskPrefix(overlay, commutingOwn.value as AuthorityEntity)
          : undefined,
        projectile = projectileJoin ? this.#projectilePrefix(overlay, projectileJoin) : undefined,
        orderedActor = commuting?.actor ?? projectile?.frame.actor
      this.#worldLive()
      this.#overlayScriptBinding()
      check(
        !this.#ownedEmptyResources &&
          before.version === 2 &&
          raw.references instanceof AuthorityRuntimeReferences &&
          raw.registry === this.#manager.entities,
        'source frame requires the published reference population and actual registry',
      )
      const references = raw.references,
        revision = this.#populationRevision!,
        bindings = this.#bindings
      const canonical = this.#renderState,
        cachedRenderRevision = walkOffset ? selectedRenderRevision.call(canonical) : this.#renderImage.get(before)
      const reuseRenderImage =
        !walkOffset &&
        cachedRenderRevision !== undefined &&
        canonical.read === selectedRenderRead &&
        selectedRenderRevision.call(canonical) === cachedRenderRevision
      const frame: SourceFrame = {
        references: new WeakRef(references),
        registry: new WeakRef(raw.registry as ReadonlyMap<string, Entity>),
        revision,
        bindings: new WeakRef(bindings),
        ...(walkOffset ? { walkOffset } : { review: this.#sourceFrameReview(references, revision) }),
        overlay,
        transitioning: false,
        ...(reuseRenderImage || walkOffset ? { cachedRenderRevision } : {}),
        ...(commuting ? { commuting } : {}),
        ...(projectile ? { projectile } : {}),
        ...(ordered ? { ordered } : {}),
      }
      // This snapshot has all the canonical words from its exact render
      // receipt. Candidate preparation still validates every live binding.
      const value = draft(reuseRenderImage || walkOffset ? before : this.#view())
      if (walkOffset) {
        const index = walkOffset.ownerIndex,
          row = value.owners[index]!
        const word = selectedRenderRead.call(canonical, walkOffset.binding.actor)
        if (row.state.renderFlags !== word)
          value.owners[index] = Object.freeze({ ...row, state: writeOriginalObjectLightRenderFlags(row.state, word) })
      }
      const finalPoses = new Map<
        AuthorityEntity,
        { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }
      >(
        (walkOffset ? [] : [...this.#bindings.values()]).map(binding => {
          const actor = binding.actor
          return [
            actor,
            { actor, mapId: actor.map.id!, location: this.#actorPose(actor), offset: this.#actorOffset(actor) },
          ]
        }),
      )
      check(operations.length + overlay.operations.length <= MAX_NODES, 'bounded combined source frame prefix required')
      const colors = new Map<AuthorityEntity, number | null>()
      let prefixIndex = 0,
        poseIndex = 0
      const consumePrefix = (stop: number) => {
        while (prefixIndex < stop) {
          const operation = overlay.operations[prefixIndex++]!,
            { index, row } = this.#owner(operation.actor, value)
          if (operation.kind === 'object-color') this.#applyColorPrefix(value, operation, colors)
          else if (operation.kind === 'mask-render')
            value.owners[index] = Object.freeze({
              ...row,
              state: writeOriginalObjectLightRenderFlags(row.state, (row.state.renderFlags & operation.mask) >>> 0),
            })
          else if (operation.kind === 'remove-owner-lights') this.#removeOwnerLights(value, operation.actor)
          else
            this.#removeOverlayLight(
              value,
              index,
              operation.index,
              operation.mapId,
              operation.location,
              operation.offset,
            )
        }
      }
      for (const input of operations) {
        const kind =
          input && typeof input === 'object' && !types.isProxy(input)
            ? Object.getOwnPropertyDescriptor(input, 'kind')?.value
            : undefined
        check(kind === 'move' || kind === 'offset', 'source frame permits only native move/offset operations')
        const fields = kind === 'move' ? ['kind', 'actor', 'mapId', 'location', 'offset'] : ['kind', 'actor', 'offset']
        if (ordered) fields.push('prefix')
        const operation = data(input, fields),
          actor = operation.actor as AuthorityEntity,
          current = this.#owner(actor, value),
          mapId = kind === 'move' ? name(operation.mapId) : actor.map.id!,
          location =
            kind === 'move'
              ? point(operation.location)
              : orderedActor || ordered
                ? (finalPoses.get(actor)?.location ?? this.#actorPose(actor))
                : this.#actorPose(actor),
          offset = point(operation.offset, true)
        if (orderedActor)
          check(
            actor === orderedActor ||
              (kind === 'offset' &&
                projectile?.frame.actorInvalidations.some(
                  setter => setter.actor === actor && setter.mask === 0xf9ffffff,
                )),
            'selected native frame requires its actual ordered actor pose producer',
          )
        check(mapId === actor.map.id && current.row.mapId === mapId, 'source frame cannot change an owner map')
        if (ordered) consumePrefix(ordered.stops[poseIndex++]!)
        this.#pose(mapId, location)
        if (kind === 'move') this.#moveOwner(value, current.index, mapId, location, offset, colors.size > 0)
        else this.#offsetOwner(value, current.index, offset, colors.size > 0)
        finalPoses.set(actor, { actor, mapId, location, offset })
      }
      // Legacy frames retain physical-before-prefix order. Private pose cursors
      // instead replay each actual prefix segment before its defining setter;
      // a cached color word must never restore bits cleared by a later offset.
      consumePrefix(overlay.operations.length)
      const after = this.#finish(value, walkOffset?.ownerIndex),
        placements = [...finalPoses.values()]
      this.#assertNativeMaskPrefix(frame)
      if (reuseRenderImage || walkOffset)
        check(
          selectedRenderRevision.call(canonical) === cachedRenderRevision,
          'canonical render words changed while preparing source frame',
        )
      check(
        this.#world === before &&
          this.#epoch === epoch &&
          overlay.phase === 'sealed' &&
          this.#pendingOverlayDrafts.has(overlay),
        'source frame changed during preparation',
      )
      return this.#prepare(after, placements, bindings, undefined, undefined, [], false, frame, colors)
    } catch (error) {
      if (overlay.phase === 'sealed' && overlay.frame === undefined) overlay.phase = 'preparing'
      throw error
    }
  }
  /** DD020/DD320/DE4F0. An all-loaded placement follows native detach/prepend.
   * The reached cross-sector old/new loaded gates deliberately remain swapped. */
  prepareMove(actor: AuthorityEntity, mapId: string, location: Point, offset?: Point): PreparedObjectLights {
    return this.prepareMoves([{ actor, mapId, location, ...(offset ? { offset } : {}) }])
  }
  #move(
    value: MutableWorld,
    actor: AuthorityEntity,
    mapId: string,
    location: Point,
    offset: Point,
    offsetOnly?: boolean,
  ): void {
    this.#live()
    const pose = point(location),
      displacement = point(offset, true)
    this.#pose(mapId, pose)
    check(offsetOnly === undefined || typeof offsetOnly === 'boolean', 'explicit native movement branch required')
    const { index } = this.#owner(actor, value),
      onlyOffset = offsetOnly ?? (actor.map.id === mapId && samePoint(this.#actorPose(actor), pose))
    if (onlyOffset) this.#offsetOwner(value, index, displacement)
    else this.#moveOwner(value, index, mapId, pose, displacement)
  }
  /** Actual CEA0/CF60 wrappers also change inactive source field slots. */
  prepareOwnerFlags(actor: AuthorityEntity, flags: number, set: boolean): PreparedObjectLights {
    return this.prepareOwnerFlagWrites([{ actor, flags, set }])
  }
  #flags(value: MutableWorld, actor: AuthorityEntity, flags: number, set: boolean): void {
    this.#live()
    check(uint(flags) && typeof set === 'boolean', 'unsigned owner flag request required')
    const { index, row } = this.#owner(actor, value)
    let state = row.state
    for (let slot = 0; slot < 5; slot++) {
      if (state.nodes[slot])
        state = (set ? setOriginalObjectLightFlags : clearOriginalObjectLightFlags)(
          state,
          ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!,
          flags,
          value.ambient,
        )
      else if (state.fields[slot]!.aid !== 0xffffffff)
        state = restoreOriginalObjectLightState({
          ...state,
          fields: state.fields.map((field, index) =>
            index === slot ? { ...field, flags: (set ? field.flags | flags : field.flags & ~flags) >>> 0 } : field,
          ),
        })
    }
    value.owners[index] = Object.freeze({ ...row, state })
  }
  /** Ordered poses from an independently authenticated native owner. This
   * light primitive grants no actor/movement authority; unlike ordinary party
   * placement it retains repeated/equal writes of one actual light owner. */
  prepareSourceMoves(rows: readonly ObjectLightMove[]): PreparedObjectLights {
    check(!this.#disposed, 'native source light owner was disposed')
    check(
      Array.isArray(rows) && !types.isProxy(rows) && rows.length > 0 && rows.length <= 4096,
      'bounded native light pose sequence required',
    )
    const parsed: { actor: AuthorityEntity; mapId: string; location: Point; offset: Point; offsetOnly?: boolean }[] = []
    for (let i = 0; i < rows.length; i++) {
      const entry = nativeMaskOwn(rows, nativeMaskString(i))
      check(
        entry &&
          nativeMaskData(entry, 'value') &&
          entry.value &&
          typeof entry.value === 'object' &&
          !types.isProxy(entry.value),
        'native light pose requires own DATA row',
      )
      const optional = nativeMaskOwn(entry.value, 'offsetOnly')
      check(!optional || nativeMaskData(optional, 'value'), 'native light pose mode accessor refused')
      const raw = data(
          entry.value,
          optional ? ['actor', 'mapId', 'location', 'offset', 'offsetOnly'] : ['actor', 'mapId', 'location', 'offset'],
        ),
        actor = raw.actor as AuthorityEntity,
        mapId = name(raw.mapId),
        location = point(raw.location),
        offset = point(raw.offset, true),
        only = raw.offsetOnly
      check(only === undefined || typeof only === 'boolean', 'native light pose mode required')
      nativeMaskDefine(parsed, i, {
        __proto__: null,
        value: nativeMaskFreeze({
          actor,
          mapId,
          location,
          offset,
          ...(only === undefined ? {} : { offsetOnly: only as boolean }),
        }),
        enumerable: true,
      } as PropertyDescriptor)
    }
    this.#live()
    const value = draft(this.#view()),
      final = new Map<
        AuthorityEntity,
        { actor: AuthorityEntity; mapId: string; location: Point; offset: Point; offsetOnly?: boolean }
      >()
    for (let i = 0; i < parsed.length; i++) {
      const row = parsed[i]!
      this.#move(value, row.actor, row.mapId, row.location, row.offset!, row.offsetOnly)
      final.set(row.actor, row)
    }
    return this.#prepare(this.#finish(value), [...final.values()])
  }
  prepareMoves(rows: readonly ObjectLightMove[]): PreparedObjectLights {
    return this.prepareChanges({ moves: rows })
  }
  prepareOwnerFlagWrites(rows: readonly ObjectLightFlagWrite[]): PreparedObjectLights {
    return this.prepareChanges({ flags: rows })
  }
  /** One participant per outer transaction. Party placements and script Off
   * writes must share this baseline, rather than enlist sequential snapshots. */
  prepareChanges(changes: {
    readonly moves?: readonly ObjectLightMove[]
    readonly flags?: readonly ObjectLightFlagWrite[]
  }): PreparedObjectLights {
    this.#live()
    const moves = changes.moves ?? [],
      flags = changes.flags ?? []
    check(
      Array.isArray(moves) &&
        Array.isArray(flags) &&
        !types.isProxy(moves) &&
        !types.isProxy(flags) &&
        moves.length <= 4096 &&
        flags.length <= 4096 &&
        new Set(moves.map(row => row.actor)).size === moves.length,
      'bounded unique party placements required',
    )
    const value = draft(this.#view()),
      finalPoses = moves.map(row => ({
        actor: row.actor,
        mapId: row.mapId,
        location: point(row.location),
        offset: point(row.offset ?? this.#actorOffset(row.actor), true),
        offsetOnly: row.offsetOnly,
      }))
    for (const row of flags) this.#flags(value, row.actor, row.flags, row.set)
    for (const row of finalPoses) this.#move(value, row.actor, row.mapId, row.location, row.offset, row.offsetOnly)
    return this.#prepare(this.#finish(value), finalPoses)
  }
  prepareAmbient(colors: OriginalObjectLightAmbient): PreparedObjectLights {
    this.#live()
    const value = draft(this.#view())
    value.ambient = ambient(colors)
    value.owners = value.owners.map(row =>
      Object.freeze({ ...row, state: refreshOriginalObjectLightColors(row.state, value.ambient) }),
    )
    value.statics = value.statics.map(row =>
      Object.freeze({
        ...row,
        color: row.flags & 8 ? value.ambient.indoor : row.flags & 0x10 ? value.ambient.outdoor : row.color,
      }),
    )
    // Material0 cannot acquire a nonzero contribution without its true source.
    for (const row of value.owners) for (const node of row.state.nodes) if (node) this.#material(node)
    for (const node of value.statics) this.#material(node)
    return this.#prepare(this.#finish(value))
  }
  /** Capture physical-slot fields (9990), then retire nodes (9A90). The Entity
   * remains allocated; stable modern ECS lifetime is independent of a light. */
  prepareRelease(actor: AuthorityEntity): PreparedObjectLights {
    this.#live()
    const { index, row } = this.#owner(actor),
      value = draft(this.#view())
    let state = restoreOriginalObjectLightState({
      ...row.state,
      fields: row.state.fields.map((field, slot) => {
        const node = row.state.nodes[slot]
        return node ? { ...field, aid: node.aid, flags: node.flags, color: node.color } : { ...field, aid: 0xffffffff }
      }),
    })
    for (let slot = 0; slot < 5; slot++) {
      const node = state.nodes[slot]
      if (!node) continue
      const id = nodeId(row, slot, node)
      this.#unlink(value, id)
      value.timers = value.timers.filter(timer => timer.nodeId !== id)
      state = removeOriginalObjectLight(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, value.ambient)
    }
    state = restoreOriginalObjectLightState({ ...state, renderFlags: (state.renderFlags & 0x7fffffff) >>> 0 })
    value.owners[index] = Object.freeze({ ...row, state })
    return this.#prepare(this.#finish(value))
  }
  /** Bind only an explicitly selected catalog seed to an already published
   * allocation. Pending NPC/item resources must register first in the enclosing
   * transaction; a matching ID alone never authorizes a new light owner. */
  prepareBind(actor: AuthorityEntity, seedPath: string): PreparedObjectLights {
    this.#live()
    const seed = this.#sourceContent().owner(seedPath)
    check(
      seed && seed.kind !== 'source' && !this.#bindings.has(actor.sourcePath),
      'new binding requires an explicit controlled/template seed',
    )
    check(
      seed.kind !== 'controlled-prototype' || actor === this.#player,
      'controlled seed cannot bind a different actor',
    )
    const binding = this.#capture(actor, seed),
      bindings = new Map(this.#bindings)
    bindings.set(binding.sourcePath, binding)
    const value = draft(this.#view())
    value.owners.push(this.#initial(binding, value, this.#renderState.has(actor) ? this.#renderState.read(actor) : 0))
    return this.#prepare(this.#finish(value), [], bindings)
  }
  /** A real Manager registration is the allocation capability. The candidate
   * registry must be installed before apply; a template's path or stable ID
   * never substitutes for captureEntityAllocation on the published Entity. */
  prepareBirth(
    actor: AuthorityEntity,
    seedPath: string,
    registration: StagedEntityRegistration,
    placement: { mapId: string; location: Point; offset?: Point },
  ): PreparedObjectLights {
    this.#live()
    const seed = this.#sourceContent().owner(seedPath),
      location = point(placement.location),
      offset = point(placement.offset ?? [0, 0], true)
    check(
      seed?.kind === 'template' &&
        actor instanceof Entity &&
        actor.manager === this.#manager &&
        !this.#bindings.has(actor.sourcePath) &&
        actor.base.type === seed.type &&
        actor.base.prototype === seed.prototypeId,
      'explicit template and genuine pending Entity required',
    )
    check(
      registration &&
        !types.isProxy(registration) &&
        registration.entities.includes(actor) &&
        registration.entityRegistry.get(actor.id) === actor &&
        this.#manager.entities.get(actor.id) !== actor,
      'pending birth must belong to the exact candidate registration',
    )
    registration.preflight()
    this.#pose(placement.mapId, location)
    const prototype = this.#manager.prototypes.get(String(seed.prototypeId))
    check(
      prototype instanceof Prototype &&
        prototype.manager === this.#manager &&
        prototype.base?.prototype === seed.prototypeId,
      'pending birth prototype differs',
    )
    const binding: OwnerBinding = {
      actor,
      entity: actor,
      lease: null,
      id: actor.id,
      sourcePath: name(actor.sourcePath),
      seed,
      base: actor.base,
      basePrototype: Reflect.get(actor.base, '_prototype'),
      prototype,
      prototypeBase: prototype.base,
      structure: getFixedAllocationStructure(this.#manager, actor),
      visual: actor.visual,
      visualPrototype: actor.visual ? Reflect.get(actor.visual, '_prototype') : undefined,
    }
    const value = draft(this.#view()),
      bindings = new Map(this.#bindings)
    bindings.set(binding.sourcePath, binding)
    let state = synchronizeOriginalObjectLights(
      createOriginalObjectLightState(seed.slots, this.#renderState.has(actor) ? this.#renderState.read(actor) : 0),
      location,
      offset,
      value.ambient,
    )
    let row: OriginalObjectLightOwnerState = Object.freeze({
      id: actor.id,
      sourcePath: binding.sourcePath,
      seedPath,
      incarnation: value.nextIncarnation++,
      mapId: placement.mapId,
      state,
    })
    for (let slot = 0; slot < 5; slot++) {
      const node = state.nodes[slot]
      if (!node) continue
      const id = nodeId(row, slot, node)
      this.#alias(value, id)
      if (this.#loaded(placement.mapId, location)) this.#insert(value, id, placement.mapId, sector(location))
      if (this.#start(value, id, node))
        state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, 4, value.ambient)
    }
    row = Object.freeze({ ...row, state })
    value.owners.push(row)
    return this.#prepare(
      this.#finish(value),
      [{ actor, mapId: placement.mapId, location, offset }],
      bindings,
      registration,
    )
  }
  /** Remove the host binding while keeping the modern Entity allocation.
   * Call before a retained birth becomes inactive or its allocation retires. */
  prepareUnbind(actor: AuthorityEntity): PreparedObjectLights {
    this.#live()
    const { row } = this.#owner(actor),
      value = draft(this.#view()),
      bindings = new Map(this.#bindings)
    for (let slot = 0; slot < 5; slot++) {
      const node = row.state.nodes[slot]
      if (!node) continue
      const id = nodeId(row, slot, node)
      this.#unlink(value, id)
      value.timers = value.timers.filter(timer => timer.nodeId !== id)
    }
    value.owners = value.owners.filter(owner => owner.sourcePath !== row.sourcePath)
    bindings.delete(actor.sourcePath)
    return this.#prepare(this.#finish(value), [], bindings, undefined, undefined, [
      { actor, word: (this.#renderState.read(actor) & 0x7fffffff) >>> 0 },
    ])
  }
  prepareRestore(
    input: unknown,
    options: {
      readonly placements?: readonly ObjectLightMove[]
      readonly registration?: StagedEntityRegistration
      readonly renderState?: PreparedAuthorityRenderState
    } = {},
  ): PreparedObjectLights {
    this.#live()
    const placements =
      options.placements ??
      [...this.#bindings.values()].map(binding => ({
        actor: binding.actor,
        mapId: binding.actor.map.id!,
        location: this.#actorPose(binding.actor),
        offset: this.#actorOffset(binding.actor),
      }))
    check(
      Array.isArray(placements) &&
        !types.isProxy(placements) &&
        placements.length === this.#bindings.size &&
        new Set(placements.map(row => row.actor)).size === placements.length &&
        placements.every(row => this.#bindings.get(row.actor.sourcePath)?.actor === row.actor),
      'checkpoint placement proof must cover the exact bound owner universe',
    )
    const finalPoses = placements.map(row => {
      const location = point(row.location),
        offset = point(row.offset ?? this.#actorOffset(row.actor), true)
      this.#pose(row.mapId, location)
      return { actor: row.actor, mapId: row.mapId, location, offset }
    })
    const saved = this.#decodeCheckpoint(input),
      after = this.#readSnapshot(saved.light, this.#bindings, finalPoses, 1),
      colors = this.#checkpointColors(saved.colors, after, this.#bindings)
    return this.#prepare(
      after,
      finalPoses,
      this.#bindings,
      options.registration,
      options.renderState,
      [],
      true,
      undefined,
      colors,
    )
  }
  #readSnapshot(
    input: unknown,
    bindings: Map<string, OwnerBinding>,
    finalPoses: readonly { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[],
    version: 1 | 2,
  ): AuthorityObjectLightSnapshot {
    const maps = new Map(finalPoses.map(row => [row.actor, row.mapId]))
    const raw = data(input, [
      'format',
      'version',
      'identity',
      'clockMs',
      'nextSequence',
      'nextAlias',
      'nextIncarnation',
      'aliases',
      'ambient',
      'owners',
      'statics',
      'lists',
      'timers',
    ])
    check(
      raw.format === 'openarcanum-authority-object-lights' &&
        raw.version === version &&
        raw.identity === this.#identity &&
        safe(raw.clockMs) &&
        safe(raw.nextSequence) &&
        raw.nextSequence >= 1 &&
        safe(raw.nextAlias) &&
        raw.nextAlias >= 1 &&
        safe(raw.nextIncarnation) &&
        raw.nextIncarnation >= 1,
      'checkpoint identity/clock differs',
    )
    const colors = data(raw.ambient, ['indoor', 'outdoor']),
      values: MutableWorld = {
        version,
        clockMs: raw.clockMs,
        nextSequence: raw.nextSequence,
        nextAlias: raw.nextAlias,
        nextIncarnation: raw.nextIncarnation,
        aliases: new Map(),
        ambient: ambient(colors as unknown as OriginalObjectLightAmbient),
        owners: [],
        statics: [],
        lists: [],
        timers: [],
      }
    const aliases = new Set<string>()
    for (const entry of array(raw.aliases, MAX_NODES)) {
      const row = data(entry, ['nodeId', 'alias']),
        id = name(row.nodeId),
        alias = name(row.alias)
      const number = /^light-([0-9a-z]+)$/.exec(alias),
        ordinal = number ? Number.parseInt(number[1]!, 36) : NaN
      check(
        number &&
          safe(ordinal) &&
          ordinal >= 1 &&
          ordinal < values.nextAlias &&
          'light-' + ordinal.toString(36) === alias &&
          !aliases.has(alias) &&
          !values.aliases.has(id),
        'checkpoint opaque aliases differ',
      )
      aliases.add(alias)
      values.aliases.set(id, alias)
    }
    const ownerPaths = new Set<string>(),
      incarnations = new Set<number>(),
      nodes = new Map<string, { node: OriginalObjectLightNode; mapId: string }>()
    for (const entry of array(raw.owners, MAX_OWNERS)) {
      const row = data(
          entry,
          version === 1
            ? ['id', 'sourcePath', 'seedPath', 'incarnation', 'mapId', 'state']
            : [
                'id',
                'sourcePath',
                'seedPath',
                'incarnation',
                'mapId',
                'state',
                'referenceKey',
                'referenceIncarnation',
                'seedIdentity',
              ],
        ),
        sourcePath = name(row.sourcePath),
        binding = bindings.get(sourcePath)
      check(
        binding &&
          row.id === (version === 1 ? binding.id : binding.reference!.key) &&
          row.seedPath === binding.seed.sourcePath &&
          typeof row.mapId === 'string' &&
          this.#maps.has(row.mapId) &&
          row.mapId === maps.get(binding.actor) &&
          !ownerPaths.has(sourcePath) &&
          safe(row.incarnation) &&
          row.incarnation >= 1 &&
          row.incarnation < values.nextIncarnation &&
          !incarnations.has(row.incarnation),
        'checkpoint owner universe/source binding differs',
      )
      if (version === 2)
        check(
          binding.reference &&
            row.referenceKey === binding.reference.key &&
            row.referenceIncarnation === binding.reference.incarnation &&
            row.incarnation === binding.reference.incarnation &&
            row.seedIdentity === binding.reference.seedIdentity,
          'checkpoint reference incarnation/seed differs',
        )
      ownerPaths.add(sourcePath)
      incarnations.add(row.incarnation)
      const state = restoreOriginalObjectLightState(row.state),
        owner: OriginalObjectLightOwnerState = Object.freeze({
          id: version === 1 ? binding.id : binding.reference!.key,
          sourcePath,
          seedPath: binding.seed.sourcePath,
          incarnation: row.incarnation,
          mapId: row.mapId,
          state,
          ...(version === 2
            ? {
                referenceKey: binding.reference!.key,
                referenceIncarnation: binding.reference!.incarnation,
                seedIdentity: binding.reference!.seedIdentity,
              }
            : {}),
        })
      values.owners.push(owner)
      for (let slot = 0; slot < 5; slot++) {
        const node = state.nodes[slot]
        if (!node) continue
        this.#pose(owner.mapId, node.location)
        this.#material(node)
        const id = nodeId(owner, slot, node)
        check(values.aliases.has(id) && !nodes.has(id), 'checkpoint node incarnation alias differs')
        nodes.set(id, { node, mapId: owner.mapId })
      }
    }
    check(ownerPaths.size === bindings.size, 'checkpoint owner universe differs')
    const initialStatics = new Map(this.#world.statics.map(row => [row.id, row])),
      staticIds = new Set<string>()
    for (const entry of array(raw.statics, MAX_NODES)) {
      const row = data(entry, [
        'id',
        'mapId',
        'sourceEntry',
        'ordinal',
        'generation',
        'aid',
        'flags',
        'color',
        'location',
        'offset',
      ])
      const id = name(row.id),
        initial = initialStatics.get(id)
      check(
        initial &&
          row.mapId === initial.mapId &&
          row.sourceEntry === initial.sourceEntry &&
          row.ordinal === initial.ordinal &&
          row.generation === initial.generation &&
          uint(row.aid) &&
          row.aid !== 0xffffffff &&
          uint(row.flags) &&
          uint(row.color) &&
          row.color <= 0xffffff &&
          !staticIds.has(id) &&
          values.aliases.has(id),
        'checkpoint static supplier differs',
      )
      const node: OriginalObjectLightStaticState = Object.freeze({
        id,
        mapId: initial.mapId,
        sourceEntry: initial.sourceEntry,
        ordinal: initial.ordinal,
        generation: initial.generation,
        aid: row.aid,
        flags: row.flags,
        color: row.color,
        location: point(row.location),
        offset: point(row.offset, true),
      })
      this.#pose(node.mapId, node.location)
      this.#material(node)
      values.statics.push(node)
      staticIds.add(id)
      nodes.set(id, { node, mapId: node.mapId })
    }
    check(staticIds.size === initialStatics.size, 'checkpoint static-light universe differs')
    const registered = new Set<string>(),
      cells = new Set<string>()
    for (const entry of array(raw.lists, MAX_NODES)) {
      const row = data(entry, ['mapId', 'sector', 'nodes']),
        mapId = name(row.mapId),
        cell = point(row.sector),
        key = listKey(mapId, cell)
      check(this.#maps.has(mapId) && !cells.has(key), 'checkpoint duplicate/foreign sector list')
      cells.add(key)
      const list = array(row.nodes, MAX_NODES).map(value => {
        const id = name(value),
          current = nodes.get(id)
        check(
          current && current.mapId === mapId && samePoint(sector(current.node.location), cell) && !registered.has(id),
          'checkpoint light registration differs',
        )
        registered.add(id)
        return id
      })
      check(list.length > 0, 'checkpoint empty sector list is noncanonical')
      values.lists.push(Object.freeze({ mapId, sector: cell, nodes: Object.freeze(list) }))
    }
    const timed = new Set<string>(),
      sequences = new Set<number>()
    let previousDue = -1
    for (const entry of array(raw.timers, MAX_TIMERS)) {
      const row = data(entry, ['nodeId', 'dueMs', 'intervalMs', 'sequence']),
        id = name(row.nodeId),
        current = nodes.get(id)
      check(
        current &&
          safe(row.dueMs) &&
          uint(row.intervalMs) &&
          safe(row.sequence) &&
          row.sequence >= 1 &&
          row.sequence < values.nextSequence &&
          !timed.has(id) &&
          !sequences.has(row.sequence) &&
          row.dueMs >= previousDue,
        'checkpoint animation timer differs',
      )
      const art = this.#sourceContent().art(current.node.aid)
      check(
        art && row.intervalMs === Math.floor(1000 / art.fps) && art.fps > 0 && art.numFrames > 1,
        'checkpoint timer interval differs from source ART',
      )
      previousDue = row.dueMs
      timed.add(id)
      sequences.add(row.sequence)
      values.timers.push(
        Object.freeze({ nodeId: id, dueMs: row.dueMs, intervalMs: row.intervalMs, sequence: row.sequence }),
      )
    }
    return this.#finish(values)
  }
  #stepDueTimers(world: AuthorityObjectLightSnapshot, clockMs: number): { value: MutableWorld; changed: boolean } {
    const value = draft(world),
      pending: OriginalObjectLightTimer[] = []
    value.clockMs = clockMs
    let handled = 0
    while (value.timers[0] && value.timers[0]!.dueMs <= value.clockMs && handled++ < 501) {
      const timer = value.timers.shift()!
      let found = false
      for (let ownerIndex = 0; ownerIndex < value.owners.length && !found; ownerIndex++) {
        const row = value.owners[ownerIndex]!
        for (let slot = 0; slot < 5; slot++) {
          const node = row.state.nodes[slot]
          if (!node || nodeId(row, slot, node) !== timer.nodeId) continue
          const state = this.#frame(row.state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, node)
          value.owners[ownerIndex] = Object.freeze({ ...row, state })
          found = true
          break
        }
      }
      if (!found) {
        const index = value.statics.findIndex(row => row.id === timer.nodeId)
        if (index >= 0) {
          const node = value.statics[index]!,
            next = this.#nextFrame(node)
          if (next.aid !== node.aid)
            value.statics[index] = Object.freeze({
              ...node,
              aid: next.aid,
              flags: (node.flags | 0x80) >>> 0,
              offset: point([(node.offset[0] + next.offset[0]) | 0, (node.offset[1] + next.offset[1]) | 0], true),
            })
          found = true
        }
      }
      if (found)
        pending.push(
          Object.freeze({ ...timer, dueMs: value.clockMs + timer.intervalMs, sequence: value.nextSequence++ }),
        )
    }
    for (const timer of pending) this.#enqueue(value, timer)
    return { value, changed: handled > 0 }
  }
  /** Server clock pump. A tick with no due event only changes clock2: it does
   * not run the complete owner population review or resample Light poses.
   * The next event and every public projection still take that review. */
  advanceServerClock(timestamp: number, options: { paused?: boolean } = {}): boolean {
    check(
      typeof timestamp === 'number' &&
        Number.isFinite(timestamp) &&
        timestamp >= 0 &&
        timestamp <= Number.MAX_SAFE_INTEGER &&
        (options.paused === undefined || typeof options.paused === 'boolean'),
      'bounded timestamp and pause policy required',
    )
    const now = Math.floor(timestamp),
      previous = this.#lastTimestamp,
      world = this.#world,
      epoch = this.#epoch,
      bindings = this.#bindings,
      scope = this.#scope
    if (previous !== null) check(now >= previous, 'animation timestamp moved backwards')
    const elapsed = previous === null ? 0 : now - previous
    const clockMs = world.clockMs + (elapsed > 4 && !options.paused ? Math.min(elapsed, 250) * 8 : 0)
    check(safe(clockMs), 'animation clock exhausted')
    const hasDueTimer = !!(world.timers[0] && world.timers[0].dueMs <= clockMs)
    if (hasDueTimer) {
      const verified = this.#verifiedFullProjection,
        references = this.#populationReferences?.deref(),
        revision = this.#populationRevision
      const canStepVersioned =
        previous !== null &&
        elapsed > 4 &&
        !!verified &&
        this.#completePopulationReviews &&
        world.version === 2 &&
        this.#walkOnlyProjectionEpoch === epoch &&
        !selectedHasColors.call(this.#renderState) &&
        !!references &&
        verified.references.deref() === references &&
        !!revision &&
        verified.populationRevision === revision &&
        this.#referenceMethods.allocationRevision.call(references) === revision &&
        references.allocationEpoch === verified.allocationEpoch &&
        this.#manager.registryRevision === verified.managerRevision &&
        verified.registry.deref() === this.#manager.entities
      if (!canStepVersioned) return this.advance(timestamp, options)
      this.#worldLive()
      check(
        this.#world === world &&
          this.#epoch === epoch &&
          this.#bindings === bindings &&
          this.#scope === scope &&
          this.#lastTimestamp === previous,
        'server light clock changed during validation',
      )
      const { value, changed } = this.#stepDueTimers(world, clockMs)
      const next = this.#finish(value)
      let ownerRenderChanged = false
      for (let i = 0; i < next.owners.length; i++) {
        if (next.owners[i]!.state.renderFlags !== world.owners[i]!.state.renderFlags) {
          ownerRenderChanged = true
          break
        }
      }
      if (ownerRenderChanged) return this.advance(timestamp, options)
      this.#world = next
      this.#lastTimestamp = now
      this.#epoch++
      this.#expire()
      this.#walkOnlyProjectionEpoch = this.#epoch
      verified.resources = null
      verified.emitters = null
      return changed
    }
    this.#worldLive()
    if (this.#completePopulationReviews)
      check(world.version === 2, 'complete population reviews require published version2 light owners')
    const references = this.#populationReferences?.deref()
    if (this.#populationReferences)
      check(
        references && this.#referenceMethods.allocationRevision.call(references) === this.#populationRevision,
        'reference population changed without a light batch',
      )
    check(
      this.#world === world &&
        this.#epoch === epoch &&
        this.#bindings === bindings &&
        this.#scope === scope &&
        this.#lastTimestamp === previous,
      'server light clock changed during validation',
    )
    if (previous === null) {
      this.#lastTimestamp = now
      return false
    }
    if (elapsed <= 4) return false
    this.#world = Object.freeze({ ...world, clockMs })
    this.#lastTimestamp = now
    this.#epoch++
    this.#expire()
    if (epoch === this.#walkOnlyProjectionEpoch) this.#walkOnlyProjectionEpoch = this.#epoch
    return false
  }
  /** A distinct clock2 pump. Equal-due insertion prepends; requeues wait for
   * the end of this dispatch pass, including zero-interval animations. */
  advance(timestamp: number, options: { paused?: boolean } = {}): boolean {
    this.#live()
    check(
      typeof timestamp === 'number' &&
        Number.isFinite(timestamp) &&
        timestamp >= 0 &&
        timestamp <= Number.MAX_SAFE_INTEGER &&
        (options.paused === undefined || typeof options.paused === 'boolean'),
      'bounded timestamp and pause policy required',
    )
    const now = Math.floor(timestamp),
      previous = this.#lastTimestamp
    if (previous === null) {
      this.#lastTimestamp = now
      return false
    }
    check(now >= previous, 'animation timestamp moved backwards')
    const elapsed = now - previous
    if (elapsed <= 4) return false
    const view = this.#view()
    const clockMs = view.clockMs + (!options.paused ? Math.min(elapsed, 250) * 8 : 0)
    check(safe(clockMs), 'animation clock exhausted')
    const { value, changed } = this.#stepDueTimers(view, clockMs)
    let next = this.#finish(value)
    if (this.#illuminationChanged(next)) {
      this.#invalidateColors(value, new Map())
      next = this.#finish(value)
      if (
        next.owners.some(
          row =>
            row.state.renderFlags !==
            selectedRenderRead.call(this.#renderState, this.#bindings.get(row.sourcePath)!.actor),
        )
      ) {
        const prepared = this.#prepare(next)
        try {
          prepared.preflightApply()
          prepared.apply()
          prepared.publish()
        } finally {
          prepared.discard()
        }
        this.#lastTimestamp = now
        return changed
      }
    }
    this.#world = next
    this.#lastTimestamp = now
    this.#epoch++
    this.#expire()
    return changed
  }
  #nextFrame(node: OriginalObjectLightNode): { aid: number; offset: Point } {
    const art = this.#sourceContent().art(node.aid),
      family = node.aid >>> 28
    // Actual502BC0 does not increment families0,1,6. Event19 still requeues
    // an admitted animated node; only a changed AID adds frame motion.
    if (family === 0 || family === 1 || family === 6) return { aid: node.aid, offset: Object.freeze([0, 0]) }
    check(family === 9 && uint(art.numFrames) && art.numFrames > 0, 'source Light frame metadata required')
    let frame = ((node.aid >>> 12) & 0x7f) + 1
    if (frame >= art.numFrames) frame = 0
    const aid = ((node.aid & 0xfff80fff) | (frame << 12)) >>> 0
    return aid === node.aid
      ? { aid, offset: Object.freeze([0, 0]) }
      : { aid, offset: this.#sourceContent().art(aid).frameOffset }
  }
  #frame(
    state: OriginalObjectLightState,
    slot: OriginalObjectLightSlot,
    node: OriginalObjectLightNode,
  ): OriginalObjectLightState {
    const next = this.#nextFrame(node)
    return advanceOriginalObjectLightFrame(state, slot, next.aid, next.offset)
  }
  /** Scalar-only diagnostics; no pending allocations or world maps escape. */
  diagnostics(): Readonly<{ disposed: boolean; pendingParticipants: number }> {
    return Object.freeze({
      disposed: this.#disposed,
      pendingParticipants: this.#pending.size + this.#populations.size + this.#pendingOverlayDrafts.size,
    })
  }
  dispose(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.#checkpointMemo = new WeakMap()
    const failures: unknown[] = []
    for (const token of [...this.#pending.keys()])
      try {
        this.#retire(token)
      } catch (error) {
        failures.push(error)
      }
    for (const token of [...this.#populations.keys()])
      try {
        this.#retirePopulation(token, true)
      } catch (error) {
        failures.push(error)
      }
    for (const work of this.#pendingOverlayDrafts) {
      work.phase = 'discarded'
      work.operations.length = 0
      work.prepared = undefined
      work.population = undefined
      work.frame = undefined
    }
    this.#pendingOverlayDrafts.clear()
    this.#populationReferences = null
    this.#populationRevision = null
    this.#sourcePopulationReview = null
    this.#verifiedFullProjection = null
    this.#walkOnlyProjectionEpoch = -1
    this.#bindings.clear()
    this.#scope = null
    this.#lastTimestamp = null
    this.#epoch++
    const owned = this.#ownedRender
    this.#ownedRender = null
    this.#renderKey = undefined
    this.#sourceOffset = undefined
    try {
      owned?.dispose()
    } catch (error) {
      failures.push(error)
    }
    if (failures.length)
      throw new AggregateError(failures, 'Object light disposal failed after releasing all world bindings')
  }
}

// Hoisted defining-owner entrypoints are safe for Ref to capture during the
// module cycle; actual class methods are captured only after this class exists.
const lightPopulationReadMetadata = AuthorityObjectLights.prototype.readSeedPopulationOperationMetadata,
  lightPopulationNativeMetadata = AuthorityObjectLights.prototype.isSeedPopulationOperationNative,
  lightPopulationPerformLoop = AuthorityObjectLights.prototype.performSeedPopulationLoop,
  lightPopulationPerformOriginalRow = AuthorityObjectLights.prototype.performSeedPopulationCurrentOriginalRow
export function readAuthorityObjectLightSeedPopulationOperationMetadata(
  operation: AuthorityObjectLightSeedPopulationOperation,
): AuthorityObjectLightSeedPopulationOperationMetadata {
  const { owner } = lightPopulationBinding(operation)
  return lightPopulationApply(lightPopulationReadMetadata, owner, [operation])
}
export function isAuthorityObjectLightSeedPopulationOperationNative(
  operation: AuthorityObjectLightSeedPopulationOperation,
): boolean {
  try {
    const { owner } = lightPopulationBinding(operation)
    return lightPopulationApply(lightPopulationNativeMetadata, owner, [operation]) as boolean
  } catch {
    return false
  }
}
export function performAuthorityObjectLightSeedPopulationLoop(
  operation: AuthorityObjectLightSeedPopulationOperation,
  native: boolean,
): void {
  const { owner } = lightPopulationBinding(operation)
  lightPopulationApply(lightPopulationPerformLoop, owner, [operation, native])
}
export function performAuthorityObjectLightSeedPopulationCurrentOriginalRow(
  operation: AuthorityObjectLightSeedPopulationOperation,
): void {
  const { owner } = lightPopulationBinding(operation)
  lightPopulationApply(lightPopulationPerformOriginalRow, owner, [operation])
}

const lightDiagnosticHash = createHash,
  lightDiagnosticJson = JSON.stringify
const lightDiagnosticObject = Object.prototype,
  lightDiagnosticArray = Array.prototype,
  lightDiagnosticDescriptor = Object.getOwnPropertyDescriptor,
  lightDiagnosticPrototype = Object.getPrototypeOf,
  lightDiagnosticOwn = Object.hasOwn
function lightDiagnosticGlobals(): boolean {
  if (!callbackFreeMetadataGlobals() || lightDiagnosticPrototype(lightDiagnosticArray) !== lightDiagnosticObject)
    return false
  const a = lightDiagnosticDescriptor(lightDiagnosticObject, 'toJSON'),
    b = lightDiagnosticDescriptor(lightDiagnosticArray, 'toJSON')
  return (
    (!a || (lightDiagnosticOwn(a, 'value') && a.value === undefined)) &&
    (!b || (lightDiagnosticOwn(b, 'value') && b.value === undefined))
  )
}

const reserveProjectilePresentation = AuthorityObjectLights.prototype.reserveProjectilePresentation,
  stageProjectileArt = AuthorityObjectLights.prototype.stageProjectileArt
export function reserveAuthorityProjectilePresentation(
  owner: AuthorityObjectLights,
  ...args: Parameters<AuthorityObjectLights['reserveProjectilePresentation']>
): AuthorityPendingProjectilePresentation {
  return Reflect.apply(reserveProjectilePresentation, owner, args)
}
export function stageAuthorityProjectileArt(
  owner: AuthorityObjectLights,
  ...args: Parameters<AuthorityObjectLights['stageProjectileArt']>
): ReturnType<AuthorityObjectLights['stageProjectileArt']> {
  return Reflect.apply(stageProjectileArt, owner, args)
}
