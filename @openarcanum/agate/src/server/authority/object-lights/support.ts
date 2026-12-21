import { authorityProfile } from '../../../shared/profiler/runtime'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import { readOwnedRegistryProperty } from '../../../shared/entity/OwnedRegistryGeneration'
// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { callbackFreeMetadataGlobals } from '../AuthorityCallbackFreeMetadata'
import { types } from 'node:util'
import Entity from '../../../shared/entity/Entity'
import Manager, { type EntityAllocationLease, type StagedEntityRegistration } from '../../../shared/entity/Manager'
import Prototype from '../../../shared/entity/Prototype'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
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
} from '../../../shared/render/OriginalObjectLightState'
import {
  readAuthorityPendingProjectileAllocation,
  prepareAuthorityProjectileCurrentArt,
} from '../AuthorityProjectileBirths'
import {
  assertOriginalObjectLightContent,
  captureOriginalObjectLightEnvelope,
  resolveOriginalObjectLightSlots,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from '../OriginalObjectLightContent'
import { originalPointLightQuery, originalPointLightContribution } from '../OriginalPointLighting'
import type { OriginalSpellGeometryContext } from '../OriginalSpellGeometry'
import { originalSpellLocationXY } from '../OriginalSpellGeometry'
import type { OriginalSpellLocation } from '../OriginalSpellAdmission'
import {
  createLightProjectionResource,
  type LightProjection,
  type LightProjectionEmitter,
  type LightProjectionResource,
} from '../../../shared/render/LightProjection'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import { sameAuthorityWorld } from '../AuthorityWorldScope'
import AuthorityRenderState, {
  reserveAuthorityPendingProjectileRender,
  readAuthorityPendingProjectileRender,
  writeAuthorityPendingProjectileRender,
  type AuthorityPendingProjectileRender,
  type PreparedAuthorityRenderState,
  type AuthorityRenderWrite,
} from '../AuthorityRenderState'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidate,
  assertAuthorityRuntimeReferenceCandidate,
  readOriginalLightSeedReferenceMethods,
  reviewAuthorityRuntimeReferenceLightSeedPopulation,
  reviewBoundLightSeedPopulationRow,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferencePopulationReview,
} from '../AuthorityRuntimeReferences'
import {
  readAuthorityObjectLightSeed,
  type AuthorityObjectLightSeed,
  type AuthorityObjectLightSeedReadContext,
} from '../AuthorityObjectLightSeeds'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor } from '../AuthorityResources'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  type AuthorityFixedAllocationStructure,
} from '../AuthorityFixedAllocationStructure'
import type { AuthorityRosterVersion } from '../AuthorityRosterVersion'
import type AuthorityObjectLights from '../AuthorityObjectLights'


export const prepareRenderChanges = AuthorityRenderState.prototype.prepareChanges
export const readAppliedRenderRevision = AuthorityRenderState.appliedRevision
export const prepareWalkRenderWord = AuthorityRenderState.prototype.prepareWalkOffsetWord

declare const pendingProjectilePresentation: unique symbol
export interface AuthorityPendingProjectilePresentation {
  readonly [pendingProjectilePresentation]: true
}
export interface PendingProjectilePresentation {
  readonly lights: WeakRef<AuthorityObjectLights>
  readonly render: WeakRef<AuthorityRenderState>
  readonly word: AuthorityPendingProjectileRender
  readonly owner: WeakRef<AuthorityProjectileBirths>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly id: string
  readonly constructorWord: number
}
export const projectilePresentations = new WeakMap<object, PendingProjectilePresentation>()
export type Point = readonly [number, number]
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
export interface ObjectColorOperation {
  readonly kind: 'object-color'
  readonly actor: AuthorityEntity
  readonly beforeWord: number
  readonly beforeColor: number | null
  readonly word: number
  readonly color: number | null
}
export interface OwnerLightRemoval {
  readonly kind: 'remove-owner-lights'
  readonly actor: AuthorityEntity
}
export interface AuthorityObjectLightCheckpoint extends Omit<AuthorityObjectLightSnapshot, 'version'> {
  readonly version: 3
  readonly storageVersion: 1 | 2
  readonly objectColors: readonly Readonly<{ sourcePath: string; color: number | null }>[]
}
export interface OverlayDraft {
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
export const EMPTY_SLOTS = Object.freeze(
  ORIGINAL_OBJECT_LIGHT_SLOTS.map(slot => Object.freeze({ slot, aid: 0xffffffff, flags: 0, color: 0 })),
)
export const originalAssertDraft = ScriptEngine.prototype.assertDraft
export const originalSourceDocument = Manager.prototype.sourceDocumentIdentity
export const selectedRenderRead = AuthorityRenderState.prototype.read,
  selectedColorRead = AuthorityRenderState.prototype.readColor,
  selectedHasColors = AuthorityRenderState.prototype.hasAdmittedObjectColors,
  selectedRenderRevision = AuthorityRenderState.prototype.readRevision
export type OwnerSeed = Pick<OriginalObjectLightOwner, 'type' | 'prototypeId' | 'slots' | 'sourcePath'>
export interface OwnerBinding {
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
export interface WorldScope {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly mapEntries: readonly (readonly [string, AuthorityMap])[]
  readonly player: AuthorityEntity
  readonly playerLease: EntityAllocationLease
  readonly bindingMap: AuthorityMap
}
export interface MutableWorld {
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
export interface NativeMaskPrefix {
  readonly actor: AuthorityEntity
  readonly operations: OverlayDraft['operations']
  readonly rows: readonly Readonly<{ operation: OverlayDraft['operations'][number]; mask: number }>[]
  published: boolean
}
export interface SourcePrefixPosition {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly actor: WeakRef<AuthorityEntity>
  readonly epoch: number
  readonly overlay: WeakRef<OverlayDraft> | null
  readonly index: number
}
export interface OrderedSourcePrefix {
  readonly operations: OverlayDraft['operations']
  readonly rows: readonly OverlayDraft['operations'][number][]
  readonly stops: readonly number[]
  published: boolean
}
export type ProjectileFrameJoin =
  | {
      readonly kind: 'projectile'
      readonly world: WeakRef<import('../AuthorityOriginalSpellWorld').default>
      readonly births: WeakRef<AuthorityProjectileBirths>
      readonly grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalProjectileMotion
      readonly draft: WeakRef<ScriptTransactionDraft>
      readonly frame: import('../AuthorityOriginalSpellWorld').AuthorityOriginalProjectilePresentationFrame
    }
  | {
      readonly kind: 'blood'
      readonly world: WeakRef<import('../AuthorityOriginalSpellWorld').default>
      readonly births: WeakRef<import('../AuthorityBloodBirths').default>
      readonly grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalBloodAnimation
      readonly draft: WeakRef<ScriptTransactionDraft>
      readonly frame: import('../AuthorityOriginalSpellWorld').AuthorityOriginalBloodPresentationFrame
    }
export type NativeProjectilePrefix = ProjectileFrameJoin & {
  readonly operations: OverlayDraft['operations']
  readonly rows: readonly OverlayDraft['operations'][number][]
  published: boolean
}
export interface WalkOffsetFrame {
  readonly roster: AuthorityRosterVersion
  readonly referenceEpoch: number
  readonly binding: OwnerBinding
  readonly ownerIndex: number
}
export const nativeMaskApply = Reflect.apply,
  nativeMaskGet = WeakMap.prototype.get,
  nativeMaskHas = Set.prototype.has,
  nativeMaskOwn = Object.getOwnPropertyDescriptor,
  nativeMaskData = Object.hasOwn,
  nativeMaskDefine = Object.defineProperty,
  nativeMaskFreeze = Object.freeze,
  nativeMaskString = String
export interface SourceFrame {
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
export interface LightCandidate {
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
export interface PopulationCandidate {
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
export interface LightSeedPopulationWork {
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
export const lightPopulationApply = Reflect.apply,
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
export const lightPopulationOperations = new LightPopulationWeakMap<
  object,
  { readonly owner: WeakRef<AuthorityObjectLights>; readonly work: LightSeedPopulationWork }
>()
export function lightPopulationCheck(value: unknown, detail: string): asserts value {
  if (!value) throw new LightPopulationError('Object light seed population operation: ' + detail)
}
export function lightPopulationData(value: unknown, key: PropertyKey): unknown {
  if (!value || (typeof value !== 'object' && typeof value !== 'function') || lightPopulationProxy(value))
    return lightPopulationUnavailable
  const d = lightPopulationOwn(value, key)
  return d && lightPopulationHasOwn(d, 'value') ? d.value : lightPopulationUnavailable
}
export function lightPopulationMember(value: unknown, key: PropertyKey): unknown {
  for (let depth = 0; value && depth < 32; depth++) {
    if ((typeof value !== 'object' && typeof value !== 'function') || lightPopulationProxy(value))
      return lightPopulationUnavailable
    const d = lightPopulationOwn(value, key)
    if (d) return lightPopulationHasOwn(d, 'value') ? d.value : lightPopulationUnavailable
    value = lightPopulationPrototype(value)
  }
  return value === null ? undefined : lightPopulationUnavailable
}
export function lightPopulationTuple(value: unknown): boolean {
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
export function lightPopulationIteratorDispatch(): boolean {
  return (
    lightPopulationMember(lightPopulationArrayPrototype, lightPopulationIterator) === lightPopulationArrayValues &&
    lightPopulationMember(lightPopulationArrayIteratorPrototype, 'next') === lightPopulationArrayNext &&
    lightPopulationMember(lightPopulationArrayIteratorPrototype, 'return') === undefined
  )
}
export function lightPopulationArrayDispatch(value: unknown, whole: boolean): boolean {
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
export function lightPopulationBinding(value: AuthorityObjectLightSeedPopulationOperation): {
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

export const MAX_OWNERS = 100000,
  MAX_NODES = 500000,
  MAX_TIMERS = 500000
export const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
export const sint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
export const safe = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
export const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value)
    throw Object.assign(new Error(`Original object light authority: ${detail}`), {
      code: 'UNSUPPORTED_ORIGINAL_OBJECT_LIGHT_AUTHORITY',
    })
}
export const samePoint = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
export const sector = (value: Point): Point => Object.freeze([value[0] >>> 6, value[1] >>> 6])
export const listKey = (mapId: string, point: Point) => JSON.stringify([mapId, point])
export const nodeId = (owner: OriginalObjectLightOwnerState, index: number, node: OriginalObjectLightNode) =>
  `object-light:${owner.sourcePath}:${owner.incarnation}:${ORIGINAL_OBJECT_LIGHT_SLOTS[index]}:${node.generation}`
export const ambient = (value: OriginalObjectLightAmbient): OriginalObjectLightAmbient => {
  check(
    value && !types.isProxy(value) && uint(value.indoor) && uint(value.outdoor),
    'two unsigned ambient colors required',
  )
  return Object.freeze({ indoor: value.indoor & 0xffffff, outdoor: value.outdoor & 0xffffff })
}
export function point(value: unknown, signed = false): Point {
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
export function data(value: unknown, names: readonly string[]): Record<string, unknown> {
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
export function array(value: unknown, maximum: number): readonly unknown[] {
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
export function name(value: unknown): string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 4096 && !/[\x00-\x1f\x7f]/.test(value),
    'bounded identity required',
  )
  return value
}
export function draft(value: AuthorityObjectLightSnapshot): MutableWorld {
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
