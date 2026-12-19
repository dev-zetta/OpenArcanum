// SPDX-License-Identifier: GPL-3.0-or-later
import { readOriginalPcAttackArt } from './OriginalPcMotionContent'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from './AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalActorAnimation from './AuthorityOriginalActorAnimation'
import type { OriginalActorAnimationNativeWordProof } from './AuthorityOriginalActorAnimation'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
const aidOwnedRegistry = readOwnedRegistryGenerationMetadata,
  aidOwnedProperty = readOwnedRegistryProperty,
  aidOwnedGet = registryMapGet
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Prototype from '../../shared/entity/Prototype'
import Flags from '../../shared/Flags'
import GameMap from '../../shared/map/GameMap'
import ScriptEngine, { type ScriptNativePlanningState } from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityOriginalAttackCallback } from './AuthorityOriginalAttackPayload'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityObjectLights from './AuthorityObjectLights'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthorityOriginalNpcMotion, { assertAuthorityOriginalNpcMotionBindings } from './AuthorityOriginalNpcMotion'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'
import type { PreparedPartyPlacement } from './AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from './AuthorityPartyPlacementPhysical'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from './OriginalObjectLightContent'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import {
  assertOriginalPcMotionContentBindings,
  readOriginalPcMotionClip,
  readOriginalPcCombatStandArt,
  readOriginalPcUnarmedStandArt,
  readOriginalPcStunArt,
  readOriginalPcDeathArt,
  readOriginalPcGetUpArt,
  readOriginalPcKnockdownArt,
  readOriginalPcVaultArt,
  type OriginalPcMotionContent,
} from './OriginalPcMotionContent'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'

import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  readAuthorityRawPlanningField as planningRawField,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  pinAuthorityRawPlanningAccessor as planningRawAccessor,
  type AuthorityRawPlanningData as PlanningRaw,
} from './AuthorityRawPlanningData'

export interface AuthorityOriginalCurrentAidOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly content: OriginalObjectLightContent
  /** Optional exact source NPC17190; not an admission for arbitrary targets. */
  readonly target?: AuthorityEntity
  /** Explicit host-only PC writer. Immutable loader Visuals remain provenance. */
  readonly pcCurrentAid?: {
    readonly profile: 'selected-source-pc16086-current-aid-v1'
    readonly maps: ReadonlyMap<string, AuthorityMap>
    readonly lights: AuthorityObjectLights
  }
}
interface AttackNativeBinding {
  readonly owner: AuthorityOriginalAttackNative
  readonly world: AuthorityOriginalSpellWorld
  readonly actor: AuthorityEntity
  readonly references: AuthorityRuntimeReferences
}
// Read-only AID and effect services must initialize independently from the
// actor-animation -> World -> effect-facade graph. These defining-module
// routes still authenticate the actual private animation owner before reads.
type ActorWordRead = typeof import('./AuthorityOriginalActorAnimation').readAuthorityOriginalActorAnimationWord
type ActorBindingsAssert =
  typeof import('./AuthorityOriginalActorAnimation').assertAuthorityOriginalActorAnimationBindings
let actorWordRead: ActorWordRead | undefined, actorBindingsAssert: ActorBindingsAssert | undefined
function readAuthorityOriginalActorAnimationWord(...args: Parameters<ActorWordRead>): ReturnType<ActorWordRead> {
  actorWordRead ??= (require('./AuthorityOriginalActorAnimation') as typeof import('./AuthorityOriginalActorAnimation'))
    .readAuthorityOriginalActorAnimationWord
  return actorWordRead(...args)
}
function assertAuthorityOriginalActorAnimationBindings(
  ...args: Parameters<ActorBindingsAssert>
): ReturnType<ActorBindingsAssert> {
  actorBindingsAssert ??= (
    require('./AuthorityOriginalActorAnimation') as typeof import('./AuthorityOriginalActorAnimation')
  ).assertAuthorityOriginalActorAnimationBindings
  return actorBindingsAssert(...args)
}
type ActorNativeWordRoutes = Pick<
  typeof import('./AuthorityOriginalActorAnimation'),
  | 'captureAuthorityOriginalActorAnimationNativeWords'
  | 'assertAuthorityOriginalActorAnimationNativeWords'
  | 'releaseAuthorityOriginalActorAnimationNativeWords'
  | 'captureAuthorityOriginalActorAnimationPcWords'
  | 'assertAuthorityOriginalActorAnimationPcWords'
>
let actorNativeWordRoutes: ActorNativeWordRoutes | undefined
function actorNativeWords(): ActorNativeWordRoutes {
  if (!actorNativeWordRoutes) {
    const m = require('./AuthorityOriginalActorAnimation') as typeof import('./AuthorityOriginalActorAnimation')
    actorNativeWordRoutes = Object.freeze({
      captureAuthorityOriginalActorAnimationPcWords: m.captureAuthorityOriginalActorAnimationPcWords,
      assertAuthorityOriginalActorAnimationPcWords: m.assertAuthorityOriginalActorAnimationPcWords,
      captureAuthorityOriginalActorAnimationNativeWords: m.captureAuthorityOriginalActorAnimationNativeWords,
      assertAuthorityOriginalActorAnimationNativeWords: m.assertAuthorityOriginalActorAnimationNativeWords,
      releaseAuthorityOriginalActorAnimationNativeWords: m.releaseAuthorityOriginalActorAnimationNativeWords,
    })
  }
  return actorNativeWordRoutes
}
type AttackNativeRoutes = Pick<
  typeof import('./AuthorityOriginalAttackNative'),
  | 'assertAuthorityOriginalPcPlanningPeer'
  | 'readAuthorityOriginalAttackNativeBindings'
  | 'readAuthorityOriginalAttackNativeActorState'
  | 'peekAuthorityOriginalAttackNativeActorState'
  | 'readAuthorityOriginalAttackNativeActivePlanning'
  | 'readAuthorityOriginalAttackNativePlanningActorState'
  | 'assertAuthorityOriginalAttackNativePlanningActorState'
>
let attackNativeRoutes: AttackNativeRoutes | null = null
function attackNative(): AttackNativeRoutes {
  if (!attackNativeRoutes) {
    const m = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative')
    attackNativeRoutes = Object.freeze({
      assertAuthorityOriginalPcPlanningPeer: m.assertAuthorityOriginalPcPlanningPeer,
      readAuthorityOriginalAttackNativeBindings: m.readAuthorityOriginalAttackNativeBindings,
      readAuthorityOriginalAttackNativeActorState: m.readAuthorityOriginalAttackNativeActorState,
      peekAuthorityOriginalAttackNativeActorState: m.peekAuthorityOriginalAttackNativeActorState,
      readAuthorityOriginalAttackNativeActivePlanning: m.readAuthorityOriginalAttackNativeActivePlanning,
      readAuthorityOriginalAttackNativePlanningActorState: m.readAuthorityOriginalAttackNativePlanningActorState,
      assertAuthorityOriginalAttackNativePlanningActorState: m.assertAuthorityOriginalAttackNativePlanningActorState,
    })
  }
  return attackNativeRoutes
}
let attackWorldBinding:
  | typeof import('./AuthorityOriginalSpellWorld').assertAuthorityOriginalAttackPresentationBindings
  | undefined
function attackBinding(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  aid: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  attackWorldBinding ??= (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
    .assertAuthorityOriginalAttackPresentationBindings
  attackWorldBinding(world, native, aid, actor, references)
}
type PcCombatWriteClaim = typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalSourcePcAidWriteClaim
let pcCombatClaim: PcCombatWriteClaim | undefined
function sourcePcWriteClaim(...args: Parameters<PcCombatWriteClaim>): ReturnType<PcCombatWriteClaim> {
  pcCombatClaim ??= (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
    .readAuthorityOriginalSourcePcAidWriteClaim
  return pcCombatClaim(...args)
}
type PcFidgetWriteClaim = typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalPcFidgetAidClaim
let pcFidgetClaim: PcFidgetWriteClaim | undefined
function sourcePcFidgetClaim(...args: Parameters<PcFidgetWriteClaim>): ReturnType<PcFidgetWriteClaim> {
  pcFidgetClaim ??= (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
    .readAuthorityOriginalPcFidgetAidClaim
  return pcFidgetClaim(...args)
}
interface NpcMotionBinding {
  readonly owner: AuthorityOriginalNpcMotion
  readonly actor: AuthorityEntity
  readonly references: AuthorityRuntimeReferences
}
const NpcMotionMap = Map,
  npcMotionGet = Map.prototype.get,
  npcMotionHas = Map.prototype.has,
  npcMotionSet = Map.prototype.set,
  npcMotionEach = Map.prototype.forEach
/** Private copy-on-write roster: new enrollment expires captured planning roots.
 * Captured Map intrinsics keep bindings out of replaceable public iterators. */
function addNpcMotionBinding(
  before: ReadonlyMap<AuthorityEntity, NpcMotionBinding>,
  binding: NpcMotionBinding,
): Map<AuthorityEntity, NpcMotionBinding> {
  const after = new NpcMotionMap<AuthorityEntity, NpcMotionBinding>()
  npcMotionEach.call(before, (value: NpcMotionBinding, actor: AuthorityEntity) => {
    npcMotionSet.call(after, actor, value)
  })
  npcMotionSet.call(after, binding.actor, binding)
  return after
}
const npcWordRead = AuthorityOriginalNpcMotion.prototype.readCurrentAid,
  npcWordPeek = AuthorityOriginalNpcMotion.prototype.peekCurrentAid,
  npcInitialWord = AuthorityOriginalNpcMotion.prototype.initialCurrentAid
const selectedLights = AuthorityObjectLights.prototype.assertSelectedSourceBindings
const invalidateWord = AuthorityObjectLights.prototype.stageOverlayWordInvalidation
const invalidatePosition = AuthorityObjectLights.prototype.stageOverlayPositionInvalidation
const synchronizedPositionLights = AuthorityObjectLights.prototype.requireSynchronizedPositionLights
const allocation = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft
const mapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!
const targetPath = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const selectors = [
  'type',
  'artIdentityVersion',
  'rawId',
  'resourcePath',
  'race',
  'gender',
  'armor',
  'shield',
  'weapon',
  'animation',
  'stage',
  'frame',
  'variant',
  'palette',
  'flipped',
] as const
interface Binding {
  readonly actor: AuthorityEntity
  readonly owner: OriginalObjectLightOwner
  readonly prototype: Entity
  readonly lease: ReturnType<Manager['captureEntityAllocation']>
  readonly raw: number
  readonly profile: 'original-pc64' | 'original-npc82-68'
}
export interface AuthorityOriginalCurrentAidPresentation {
  readonly actorPercent: 100
  readonly shrunk: false
  readonly wading: false
  readonly waterWalking: false
}
interface PresentationBinding {
  readonly render: object
  readonly nativeScale: number
  readonly storage: Set<string>
  readonly native?: Readonly<{
    owner: OriginalObjectLightOwner
    lease: ReturnType<Manager['captureEntityAllocation']>
    visual: object
    base: object
    flags: Flags
  }>
}
interface AidField {
  readonly object: object
  readonly key: PropertyKey
  readonly descriptor: PropertyDescriptor | undefined
  readonly ownedRegistry: ReadonlyMap<unknown, unknown> | undefined
}
type PcMapBinding = Readonly<{ map: AuthorityMap; id: string | undefined }>
interface AidNode {
  readonly object: object
  readonly prototype: object | null
}
export interface OriginalPcCurrentAidSnapshot {
  readonly version: 1
  readonly profile: 'selected-source-pc16086-current-aid-v1'
  readonly sourcePath: '16086.json'
  readonly sourceAid: 0x28002000
  readonly currentAid: number
  readonly revision: number
}
interface PcAidState {
  readonly word: number
  readonly revision: number
  readonly fidget?: PcFidgetBinding
  readonly stun?: PcStunBinding
  readonly death?: PcDeathBinding
  readonly strike?: PcStrikeBinding
  readonly knockdown?: PcKnockdownBinding
  readonly actionMotion?: PcActionMotionBinding
}
interface PcCombatExitBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly actor: WeakRef<AuthorityEntity>
  readonly token: object
}
interface PcCombatCommandBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly token: object
}
interface PcCombatBinding {
  readonly knockdownCell?: object
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly actor: WeakRef<AuthorityEntity>
}
interface PcDeathBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
  readonly previousCell?: object
}
interface PcKnockdownBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
  readonly prone?: import('./OriginalAnimationScheduler').OriginalAnimationSavedCell
  readonly previousCell?: object
}
interface PcStrikeBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
}
interface PcStunBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
}
interface PcFidgetBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
}
interface PcActionMotionBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly motion: WeakRef<import('./AuthorityOriginalPcMotion').default>
  readonly cell: object
}
interface PcAidDraft {
  sourceKnockdown: PcKnockdownBinding | null
  readonly sourceStrike: PcStrikeBinding | null
  readonly sourceCombatCommand: PcCombatCommandBinding | null
  readonly sourceCombatExit: PcCombatExitBinding | null
  readonly sourceCombat: PcCombatBinding | null
  sourceFidget: PcFidgetBinding | null
  readonly sourceActionMotion: PcActionMotionBinding | null
  readonly sourceStun: PcStunBinding | null
  sourceDeath: PcDeathBinding | null
  readonly token: object
  readonly generation: object
  readonly before: PcAidState
  after: PcAidState
  readonly destroyed: boolean
  phase: 'preparing' | 'sealed' | 'applied' | 'published' | 'undone' | 'discarded'
  receiptApplied: boolean
}
interface AidRestore {
  readonly corpseDraft?: WeakRef<ScriptTransactionDraft>
  readonly nativeCombat?: WeakRef<AuthorityOriginalSpellWorld>
  readonly native?: {
    readonly world: AuthorityOriginalSpellWorld
    readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
    readonly draft: ScriptTransactionDraft
  }
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly beforeFields: AidField[]
  readonly afterFields: AidField[]
  readonly beforeNodes: AidNode[]
  readonly afterNodes: AidNode[]
  readonly beforeEpoch: string
  readonly afterEpoch: string
  readonly beforeGeneration: object
  readonly afterGeneration: object
  readonly beforePc: PcAidState | null
  readonly afterPc: PcAidState | null
  readonly beforeMap: PcMapBinding | null
  readonly afterMap: PcMapBinding | null
  phase: 'prepared' | 'applied' | 'undone'
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original current AID owner: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_CURRENT_AID' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function object(value: unknown): asserts value is object {
  check(value !== null && typeof value === 'object', 'complete loader visual graph required')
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
function epoch(stamp: string): string {
  const value = stamp.split('/')[0]!
  check(/^[1-9][0-9]*$/.test(value), 'genuine resource epoch required')
  return value
}

/** Detached image only. The receiving genuine owner supplies actor/world
 * authority; a copied image never mints a source actor or a motion clip. */
export function readOriginalPcCurrentAidSnapshot(input: unknown): OriginalPcCurrentAidSnapshot {
  check(
    input !== null &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(input)),
    'plain bounded PC current AID image required',
  )
  const keys = ['version', 'profile', 'sourcePath', 'sourceAid', 'currentAid', 'revision'] as const
  check(Reflect.ownKeys(input).length === keys.length, 'exact PC current AID image fields required')
  const values = new Map<PropertyKey, unknown>()
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(input, key)
    check(d && Object.hasOwn(d, 'value'), 'PC current AID image DATA fields required')
    values.set(key, d.value)
  }
  const word = values.get('currentAid'),
    revision = values.get('revision')
  check(
    values.get('version') === 1 &&
      values.get('profile') === 'selected-source-pc16086-current-aid-v1' &&
      values.get('sourcePath') === '16086.json' &&
      values.get('sourceAid') === 0x28002000,
    'selected source PC current AID image profile required',
  )
  check(
    typeof word === 'number' &&
      Number.isSafeInteger(word) &&
      word >= 0 &&
      word <= 0xffffffff &&
      (word & ~0x3800) >>> 0 === 0x28000000,
    'selected standing PC current AID word required',
  )
  check(
    typeof revision === 'number' && Number.isSafeInteger(revision) && revision >= 0,
    'bounded PC current AID revision required',
  )
  return Object.freeze({
    version: 1,
    profile: 'selected-source-pc16086-current-aid-v1',
    sourcePath: '16086.json',
    sourceAid: 0x28002000,
    currentAid: word,
    revision,
  })
}

/** Construct only during trusted server loading, before publication, scripts or
 * application callbacks. The captured nodes must be the actual loader-produced
 * component/Prototype graph. This is deliberately not an inspector for unknown
 * proxies, nor proof derived from public wrapComponentToProxy membership.
 *
 * Controlled source PC16086 and an explicitly supplied selected source NPC17190
 * are admitted. The default observes unchanged source AID. The explicit PC
 * writer owns a separate current word; loader and canonical Visual witnesses
 * remain immutable. Gait/frame setters require this exact world's separately
 * verified motion content. The word writer grants no path or light slots.
 * Replacement identities reject before reflection. Final checks inspect only
 * captured known nodes/descriptors and call no visual getter/resource provider.
 * Consumers must put assertCurrent AFTER all callback-bearing reviews. A source
 * Resource restore revokes this baseline; genuine restored-world composition
 * must use an explicitly prepared same-allocation generation or construct a
 * fresh owner; ordinary reads never silently rebind this one.
 */

/** Private current-word projection. Full source admission is reviewed outside
 * this raw span; selected17106 delegation is owned by NPC Motion separately. */
export type AuthorityOriginalCurrentAidPlanningBindings = Pick<
  AuthorityOriginalCurrentAidOptions,
  'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'content'
>
export interface AuthorityOriginalCurrentAidPlanningState {
  readonly profile: 'original-current-aid-planning-state-v1'
  readonly rows: readonly Readonly<{ actor: WeakRef<AuthorityEntity>; offset: null; currentAid: number }>[]
  dispose(): void
}
export interface AuthorityOriginalCurrentAidAttackPlanningState {
  readonly profile: 'original-current-aid-attack-planning-state-v1'
  readonly rows: AuthorityOriginalCurrentAidPlanningState['rows']
  readonly selected: Readonly<{
    actor: WeakRef<AuthorityEntity>
    offset: readonly [number, number]
    currentAid: number
    spellFlags: number
  }>
  dispose(): void
}
export interface AuthorityOriginalCurrentAidPcPlanningState {
  readonly profile: 'original-current-aid-pc-planning-state-v1'
  readonly rows: AuthorityOriginalCurrentAidPlanningState['rows']
  readonly selected: AuthorityOriginalCurrentAidAttackPlanningState['selected'] | null
  dispose(): void
}
type PlanningCapture =
  | AuthorityOriginalCurrentAidPlanningState
  | AuthorityOriginalCurrentAidAttackPlanningState
  | AuthorityOriginalCurrentAidPcPlanningState
interface AttackPlanningSupplement {
  readonly owner: WeakRef<AuthorityOriginalAttackNative>
  readonly capture: WeakRef<AuthorityOriginalAttackPlanningCapture>
  readonly binding: WeakRef<AttackNativeBinding>
  readonly state: WeakRef<AuthorityOriginalAttackNativeActorState>
  readonly selected: AuthorityOriginalCurrentAidAttackPlanningState['selected']
  readonly rotations: readonly Readonly<{
    owner: WeakRef<AuthorityOriginalActorAnimation>
    proof: OriginalActorAnimationNativeWordProof
    actor: WeakRef<AuthorityEntity>
    currentAid: number
  }>[]
}
interface NativePcPlanningSupplement extends Omit<AttackPlanningSupplement, 'capture'> {
  readonly kind: 'native'
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly player: WeakRef<AuthorityEntity>
}
interface IndependentPcPlanningSupplement {
  readonly kind: 'independent'
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly player: WeakRef<AuthorityEntity>
  readonly rotations: AttackPlanningSupplement['rotations']
  readonly selected: null
}
type PcPlanningSupplement = NativePcPlanningSupplement | IndependentPcPlanningSupplement
interface PlanningState {
  readonly owner: WeakRef<AuthorityOriginalCurrentAid>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly engine: WeakRef<ScriptEngine>
  readonly engineProof: ScriptNativePlanningState
  readonly raw: PlanningRaw
  readonly caps: WeakRef<Set<object>>
  readonly roots: readonly (WeakRef<object> | null)[]
  readonly epoch: string
  readonly attack: AttackPlanningSupplement | null
  readonly pc: PcPlanningSupplement | null
}
const planningStates = new WeakMap<PlanningCapture, PlanningState>(),
  planningGet = WeakMap.prototype.get,
  planningSet = WeakMap.prototype.set,
  planningDelete = WeakMap.prototype.delete,
  planningDeref = WeakRef.prototype.deref,
  planningAdd = Set.prototype.add,
  planningRemove = Set.prototype.delete,
  planningEach = Set.prototype.forEach,
  planningDescriptor = Object.getOwnPropertyDescriptor,
  planningPrototype = Object.getPrototypeOf,
  planningKeys = Reflect.ownKeys,
  planningCaptureEngine = ScriptEngine.prototype.captureNativePlanningState,
  planningAssertEngine = ScriptEngine.prototype.assertNativePlanningState,
  planningMetadataEngine = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  planningReleaseEngine = ScriptEngine.prototype.releaseNativePlanningState
function planningWeak(value: object | null): WeakRef<object> | null {
  return value === null ? null : new WeakRef(value)
}
function planningLive<T extends object>(value: WeakRef<T>): T | undefined {
  return planningDeref.call(value) as T | undefined
}
const planningStructureTarget = Prototype.componentStructureTarget
function planningTarget(input: object): object {
  if (!types.isProxy(input)) return input
  check(planningDescriptor(WeakMap.prototype, 'get')?.value === planningGet, 'loader private WeakMap intrinsic changed')
  const target = planningStructureTarget.call(Prototype, input)
  check(target && !types.isProxy(target), 'unbranded planning proxy refused')
  return target
}
function planningSame(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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

function planningTuple(input: object, options: object): void {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      (planningPrototype(input) === Object.prototype || planningPrototype(input) === null) &&
      planningKeys(input).length <= 32,
    'plain bounded planning supplier tuple required',
  )
  const keys = ['manager', 'map', 'player', 'scripts', 'resources', 'content'] as const
  for (let i = 0; i < keys.length; i++) {
    const before = planningDescriptor(options, keys[i]!),
      after = planningDescriptor(input, keys[i]!)
    check(
      before && after && Object.hasOwn(after, 'value') && after.value === before.value,
      'planning owner belongs to another supplier tuple',
    )
  }
}
function releasePlanningState(cap: PlanningCapture): void {
  const state = planningGet.call(planningStates, cap) as PlanningState | undefined
  if (!state) return
  planningDelete.call(planningStates, cap)
  try {
    const engine = planningLive(state.engine)
    if (engine) planningReleaseEngine.call(engine, state.engineProof)
  } finally {
    try {
      for (const row of (state.attack ?? state.pc)?.rotations ?? []) {
        const owner = planningLive(row.owner)
        if (owner) actorNativeWords().releaseAuthorityOriginalActorAnimationNativeWords(owner, row.proof)
      }
    } finally {
      planningRawDispose(state.raw)
      const caps = planningLive(state.caps)
      if (caps) planningRemove.call(caps, cap)
    }
  }
}
function planningCap(rows: AuthorityOriginalCurrentAidPlanningState['rows']): AuthorityOriginalCurrentAidPlanningState {
  const cap: AuthorityOriginalCurrentAidPlanningState = Object.freeze({
    profile: 'original-current-aid-planning-state-v1',
    rows,
    dispose() {
      releasePlanningState(cap)
    },
  })
  return cap
}

function attackPlanningCap(
  rows: AuthorityOriginalCurrentAidPlanningState['rows'],
  selected: AuthorityOriginalCurrentAidAttackPlanningState['selected'],
): AuthorityOriginalCurrentAidAttackPlanningState {
  const cap: AuthorityOriginalCurrentAidAttackPlanningState = Object.freeze({
    profile: 'original-current-aid-attack-planning-state-v1',
    rows,
    selected,
    dispose() {
      releasePlanningState(cap)
    },
  })
  return cap
}
export default class AuthorityOriginalCurrentAid {
  #planningCaps = new Set<object>()
  #planningEngine: ScriptEngine | null = null
  readonly profile: 'unchanged-source-controlled-current-aid-v1' | 'selected-source-pc16086-current-aid-v1'
  #options: AuthorityOriginalCurrentAidOptions | null
  #fields: AidField[] = []
  #nodes: { object: object; prototype: object | null }[] = []
  #bindings: Binding[] = []
  #presentations = new Map<AuthorityEntity, PresentationBinding>()
  #resourceEpoch: string
  #generation = Object.freeze({})
  #restore: AidRestore | null = null
  #restoreTransitioning = false
  #restoreReservation: object | null = null
  #activeReads = 0
  #retiredRestores = new WeakSet<object>()
  #pendingReads = new Set<object>()
  #pendingReadDrafts = new WeakMap<object, WeakRef<ScriptTransactionDraft>>()
  #drafts = new WeakSet<ScriptTransactionDraft>()
  #pcState: PcAidState | null = null
  #pcMap: PcMapBinding | null = null
  #pcPlacementTransitioning = false
  #pcDrafts = new WeakMap<ScriptTransactionDraft, PcAidDraft>()
  #pcPending: PcAidDraft | null = null
  #pcTransitioning = false
  #pcMotionContent: OriginalPcMotionContent | null = null
  #actorAnimations = new Map<AuthorityEntity, AuthorityOriginalActorAnimation>()
  #attackNatives = new NpcMotionMap<AuthorityEntity, AttackNativeBinding>()
  #npcMotions = new NpcMotionMap<AuthorityEntity, NpcMotionBinding>()
  constructor(options: AuthorityOriginalCurrentAidOptions) {
    this.profile = options.pcCurrentAid
      ? 'selected-source-pc16086-current-aid-v1'
      : 'unchanged-source-controlled-current-aid-v1'
    check(
      options.manager instanceof Manager &&
        !types.isProxy(options.manager) &&
        options.player instanceof Entity &&
        !types.isProxy(options.player),
      'actual Manager/player allocation required',
    )
    assertOriginalObjectLightContent(options.content)
    check(
      options.player.id === '0' && options.player.base.type === 'Pc' && options.player.base.prototype === 16086,
      'controlled source PC16086 required',
    )
    this.#options = Object.freeze({
      ...options,
      ...(options.pcCurrentAid ? { pcCurrentAid: Object.freeze({ ...options.pcCurrentAid }) } : {}),
    })
    const o = this.#options,
      candidates = o.content.owners.filter(row => row.kind === 'controlled-prototype' && row.prototypeId === 16086)
    check(candidates.length === 1 && candidates[0]!.mapId === o.map.id, 'one exact controlled source owner required')
    const fields = new Map<object, Set<PropertyKey>>(),
      nodes = new Set<object>(),
      nativeMap = o.map instanceof GameMap
    // Admission knows these loader-created nodes. Never follow a replacement
    // object during a later review, even when it is another same-shaped Proxy.
    const inspect = (value: object, key: PropertyKey, depth = 0): void => {
      check(
        depth <= 16 && this.#fields.length < 4096 && this.#nodes.length < 256,
        'bounded visual inheritance required',
      )
      if (!nodes.has(value)) {
        nodes.add(value)
        this.#nodes.push({ object: value, prototype: Object.getPrototypeOf(value) })
      }
      let keys = fields.get(value)
      if (!keys) {
        keys = new Set()
        fields.set(value, keys)
      }
      if (keys.has(key)) return
      keys.add(key)
      const ownedRegistry = key === 'entities' && !types.isProxy(value) ? aidOwnedProperty(value, key) : null
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      check(
        ownedRegistry ||
          !descriptor ||
          Object.hasOwn(descriptor, 'value') ||
          (nativeMap && value === GameMap.prototype && key === 'entityManager' && same(descriptor, mapManager)),
        'loader selector accessors unsupported',
      )
      this.#fields.push({ object: value, key, descriptor, ownedRegistry: ownedRegistry ?? undefined })
      const inherited = Object.getPrototypeOf(value)
      if (inherited) inspect(inherited, key, depth + 1)
      if (key !== '_prototype') inspect(value, '_prototype', depth + 1)
      const edge = Object.getOwnPropertyDescriptor(value, '_prototype')
      if (edge?.value && typeof edge.value === 'object') inspect(edge.value, key, depth + 1)
    }
    const pin = (value: object, key: PropertyKey): unknown => {
      inspect(value, key)
      return Reflect.get(value, key)
    }
    for (const key of ['entities', 'prototypes', 'gameEngine'] as const) pin(o.manager, key)
    pin(o.manager.entities, 'get')
    pin(o.manager.prototypes, 'get')
    for (const key of ['id', 'authorityWorld'] as const) pin(o.map, key)
    if (nativeMap) {
      // The one admitted accessor is the exact real GameMap getter. Its known
      // body reads only these captured data edges. This owner's tail does not
      // resolve it directly; the genuine Scripts reader can use that exact
      // getter after these checks. Unknown/instance/subclass getters fail.
      inspect(o.map, 'entityManager')
      const world = pin(o.map, 'world')
      object(world)
      check(pin(world, 'entityManager') === o.manager, 'GameMap world manager differs')
    } else check(pin(o.map, 'entityManager') === o.manager, 'map manager differs')
    if (o.map.authorityWorld) {
      pin(o.map.authorityWorld, 'maps')
      pin(o.map.authorityWorld.maps, 'values')
    }
    for (const key of ['engine', 'bindingMap', 'fixedObjects', 'disposed'] as const) pin(o.scripts, key)
    pin(o.scripts.engine, 'disposed')
    const capture = (actor: AuthorityEntity, owner: OriginalObjectLightOwner, profile: Binding['profile']): void => {
      assertOriginalObjectLightOwnerSource(owner, actor as unknown as Entity, o.manager)
      const prototype = Map.prototype.get.call(o.manager.prototypes, String(owner.prototypeId)) as Entity | undefined
      check(prototype, 'canonical source prototype required')
      const lease = allocation.call(o.manager, actor as unknown as Entity)
      for (const key of ['id', 'sourcePath', 'manager', 'map', 'base', 'visual', 'prototype'] as const) pin(actor, key)
      pin(prototype, 'manager')
      if (profile === 'original-npc82-68')
        for (const key of ['critter', 'npc', 'spell'] as const) {
          pin(actor, key)
          pin(prototype, key)
        }
      const base = pin(actor, 'base'),
        visual = pin(actor, 'visual'),
        canonicalVisual = pin(prototype, 'visual'),
        canonicalBase = pin(prototype, 'base')
      object(base)
      object(visual)
      object(canonicalVisual)
      object(canonicalBase)
      pin(base, 'type')
      pin(base, 'prototype')
      pin(visual, 'getCurrent')
      pin(canonicalVisual, 'getCurrent')
      pin(canonicalBase, 'type')
      pin(canonicalBase, 'prototype')
      const classes = pin(visual, 'classes'),
        canonicalClasses = pin(canonicalVisual, 'classes')
      object(classes)
      object(canonicalClasses)
      const current = pin(classes, 'current'),
        canonical = pin(canonicalClasses, 'current')
      object(current)
      object(canonical)
      const expected = owner.converted.currentArt
      if (profile === 'original-pc64') {
        // Preserve every controlled-PC comparison, including its canonical ART.
        check(
          expected &&
            expected.type === 'Critter' &&
            expected.artIdentityVersion === 1 &&
            expected.resourcePath === undefined &&
            Object.hasOwn(expected, 'rawId') &&
            expected.rawId === owner.currentAid &&
            owner.currentAid >>> 28 === 2,
          'retained exact source CURRENT_AID and dynamic Critter selectors required',
        )
        for (const key of selectors) {
          check(pin(current, key) === expected[key], 'current source visual selector differs: ' + key)
          check(pin(canonical, key) === expected[key], 'canonical source visual selector differs: ' + key)
        }
      } else {
        check(
          expected &&
            expected.type === 'UniqueNpc' &&
            expected.name === 'GnomeVillager' &&
            expected.artIdentityVersion === 1 &&
            expected.rawId === 0xd0302000 &&
            owner.currentAid === 0xd0302000 &&
            expected.resourcePath === undefined &&
            expected.shield === 'None' &&
            expected.weapon === 'Unarmed' &&
            expected.animation === 'Stand' &&
            expected.stage === 'South' &&
            expected.frame === 0 &&
            expected.variant === 0,
          'selected source NPC17190 CURRENT_AID/UniqueNpc selectors required',
        )
        // The actual MOB owns a UniqueNpc AID while its genuine PRO is Critter.
        // Pin both complete known selector graphs, without inventing equality or
        // requiring irrelevant inherited Critter race/armor fields to vanish.
        for (const key of [...selectors, 'name'] as const) {
          pin(current, key)
          pin(canonical, key)
        }
        for (const key of [
          'type',
          'artIdentityVersion',
          'rawId',
          'resourcePath',
          'name',
          'shield',
          'weapon',
          'animation',
          'stage',
          'frame',
          'variant',
        ] as const) {
          check(Reflect.get(current, key) === expected[key], 'current source target selector differs: ' + key)
        }
      }
      const render = pin(visual, 'render'),
        canonicalRender = pin(canonicalVisual, 'render'),
        flags = pin(base, 'flags')
      object(render)
      object(canonicalRender)
      pin(render, 'scale')
      pin(canonicalRender, 'scale')
      check(flags instanceof Flags, 'current genuine source Flags required')
      const storage = pin(flags, '_set')
      check(types.isSet(storage) && !types.isProxy(storage), 'current genuine source flag Set required')
      // Terrain refresh/restore may legitimately add an own boolean. Only its
      // inherited descriptor chain is fixed; reads inspect own DATA first.
      const actorPrototype = Object.getPrototypeOf(actor)
      if (actorPrototype) inspect(actorPrototype, 'terrainWading')
      this.#presentations.set(actor, { render, nativeScale: owner.blitScale, storage: storage as Set<string> })
      this.#bindings.push(Object.freeze({ actor, owner, prototype, lease, raw: owner.currentAid, profile }))
    }
    capture(o.player, candidates[0]!, 'original-pc64')
    if (o.target !== undefined) {
      check(
        !types.isProxy(o.target) &&
          o.target instanceof Entity &&
          o.target !== o.player &&
          o.target.manager === o.manager &&
          o.target.map === o.map &&
          o.target.base.type === 'Npc' &&
          o.target.base.prototype === 17190 &&
          o.target.sourcePath === targetPath,
        'exact source NPC17190 target allocation required',
      )
      const owner = o.content.owners.find(row => row.sourcePath === targetPath)
      check(
        owner &&
          owner.kind === 'source' &&
          owner.type === 'Npc' &&
          owner.typeId === 16 &&
          owner.prototypeId === 17190 &&
          owner.mapId === o.map.id &&
          owner.join === 'verified-ground-source' &&
          owner.converted.prototype !== null,
        'selected source NPC requires genuine GroundSources converted PRO witness',
      )
      capture(o.target, owner, 'original-npc82-68')
    }
    const prefix = readAuthorityResourceRevision(o.resources)
    this.#resourceEpoch = epoch(prefix)
    this.#review()
    for (const binding of this.#bindings) {
      check(
        readAuthorityResourceActor(o.resources, binding.actor).profile === binding.profile,
        binding.profile === 'original-pc64'
          ? 'genuine source PC resource profile required'
          : 'genuine source NPC resource profile required',
      )
      this.#review()
    }
    check(readAuthorityResourceRevision(o.resources) === prefix, 'resource provider changed the admitted prefix')
    if (o.pcCurrentAid) {
      check(
        o.pcCurrentAid.profile === 'selected-source-pc16086-current-aid-v1' && this.#bindings[0]!.raw === 0x28002000,
        'selected source PC writer profile required',
      )
      this.#pcState = Object.freeze({ word: 0x28002000, revision: 0 })
      this.#reviewPcLights()
    }
    const planningEngine = planningDescriptor(o.scripts, 'engine')
    check(
      planningEngine &&
        Object.hasOwn(planningEngine, 'value') &&
        planningEngine.value instanceof ScriptEngine &&
        !types.isProxy(planningEngine.value),
      'genuine planning Engine DATA identity required',
    )
    check(
      readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map &&
        planningDescriptor(o.scripts, 'engine')?.value === planningEngine.value,
      'planning Engine changed after genuine Script binding review',
    )
    this.#planningEngine = planningEngine.value
  }

  /** Callback-free after the genuine full CurrentAid/source review. */
  capturePlanningState(
    expected: AuthorityOriginalCurrentAidPlanningBindings,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalCurrentAidPlanningState {
    check(
      this.#actorAnimations.size === 0 && this.#attackNatives.size === 0,
      'registered actor word providers require a genuine planning supplement',
    )
    return this.#capturePlanningState(expected, draft, null) as AuthorityOriginalCurrentAidPlanningState
  }
  /** Distinct defining-owner branch. No ordinary Motion/Run policy is borrowed;
   * only the actual currently executing Native capture can select this row. */
  captureAttackPlanningState(
    native: AuthorityOriginalAttackNative,
    capture: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalCurrentAidAttackPlanningState {
    const o = this.#scope(),
      roster = this.#attackNatives,
      routes = attackNative(),
      b = routes.readAuthorityOriginalAttackNativeBindings(native)
    check(
      this.#actorAnimations.size <= 1 && roster.size === 1,
      'exactly one selected Native and at most its declared defender word provider required',
    )
    const binding = npcMotionGet.call(roster, b.actor) as AttackNativeBinding | undefined
    check(
      binding && binding.owner === native && binding.world === b.world && binding.references === b.references,
      'actual enrolled Native artwork role required',
    )
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources'] as const)
      check(b[key] === o[key], 'Native artwork supplier tuple differs: ' + key)
    attackBinding(binding.world, native, this, b.actor, b.references)
    check(
      routes.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
      'actual active Native capture required for artwork planning',
    )
    const state = routes.readAuthorityOriginalAttackNativePlanningActorState(native, capture, draft),
      selected = Object.freeze({
        actor: new WeakRef(b.actor),
        offset: state.screenOffset,
        currentAid: state.currentAid,
        spellFlags: state.spellFlags,
      }),
      rotations: AttackPlanningSupplement['rotations'][number][] = []
    try {
      npcMotionEach.call(this.#actorAnimations, (owner: AuthorityOriginalActorAnimation, actor: AuthorityEntity) => {
        const words = actorNativeWords().captureAuthorityOriginalActorAnimationNativeWords(
          owner,
          binding.world,
          native,
          this,
          draft,
        )
        // Retain the proof before inspecting its projection, so every error path
        // releases it. The defining owner has authenticated the exact World role.
        const word = words.rows[0]!
        rotations.push(
          Object.freeze({
            owner: new WeakRef(owner),
            proof: words.proof,
            actor: word.actor,
            currentAid: word.currentAid,
          }),
        )
        check(
          words.rows.length === 1 && planningLive(word.actor) === actor && actor !== b.actor,
          'Native defender artwork roster differs',
        )
      })
      const attack: AttackPlanningSupplement = {
        owner: new WeakRef(native),
        capture: new WeakRef(capture),
        binding: new WeakRef(binding),
        state: new WeakRef(state),
        selected,
        rotations: Object.freeze(rotations),
      }
      check(
        this.#options === o && this.#attackNatives === roster && npcMotionGet.call(roster, b.actor) === binding,
        'Native artwork roster changed during capture',
      )
      return this.#capturePlanningState(o, draft, attack) as AuthorityOriginalCurrentAidAttackPlanningState
    } catch (error) {
      for (const row of rotations) {
        const owner = planningLive(row.owner)
        if (owner) actorNativeWords().releaseAuthorityOriginalActorAnimationNativeWords(owner, row.proof)
      }
      throw error
    }
  }
  /** The PC owns this image. The selected NPC contributes only its immutable
   * observed pose/word; it supplies no request, callback, input or search grant.
   * Concurrent mutations of that peer expire the reservation. */
  capturePcPlanningState(
    world: AuthorityOriginalSpellWorld,
    parent: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalCurrentAidPcPlanningState {
    const o = this.#scope(),
      w = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalSourcePcPlanningOwners(world, parent)
    if (w.peerNative === null) {
      check(
        w.currentAid === this &&
          parent === o.player &&
          w.currentAidContent === o.content &&
          this.#attackNatives.size === 0 &&
          this.#npcMotions.size === 0,
        'actual independent PC artwork tuple required',
      )
      for (const key of ['manager', 'map', 'player', 'scripts', 'resources'] as const)
        check(w[key] === o[key], 'PC artwork supplier tuple differs: ' + key)
      const rotations: AttackPlanningSupplement['rotations'][number][] = [],
        owners = new Set<AuthorityOriginalActorAnimation>()
      try {
        npcMotionEach.call(this.#actorAnimations, (owner: AuthorityOriginalActorAnimation) => owners.add(owner))
        for (const owner of owners) {
          const words = actorNativeWords().captureAuthorityOriginalActorAnimationPcWords(owner, world, this, draft)
          for (const word of words.rows)
            rotations.push(
              Object.freeze({
                owner: new WeakRef(owner),
                proof: words.proof,
                actor: word.actor,
                currentAid: word.currentAid,
              }),
            )
        }
        check(
          rotations.length === this.#actorAnimations.size &&
            rotations.every(
              row => npcMotionGet.call(this.#actorAnimations, planningLive(row.actor)!) === planningLive(row.owner),
            ),
          'independent PC observed word roster differs',
        )
        const pc: IndependentPcPlanningSupplement = {
          kind: 'independent',
          world: new WeakRef(world),
          player: new WeakRef(parent),
          selected: null,
          rotations: Object.freeze(rotations),
        }
        return this.#capturePlanningState(o, draft, null, pc) as AuthorityOriginalCurrentAidPcPlanningState
      } catch (error) {
        for (const row of rotations) {
          const owner = planningLive(row.owner)
          if (owner) actorNativeWords().releaseAuthorityOriginalActorAnimationNativeWords(owner, row.proof)
        }
        throw error
      }
    }
    const native = w.peerNative,
      routes = attackNative(),
      b = routes.readAuthorityOriginalAttackNativeBindings(native),
      roster = this.#attackNatives,
      binding = npcMotionGet.call(roster, b.actor) as AttackNativeBinding | undefined
    check(
      w.currentAid === this &&
        parent === o.player &&
        w.currentAidContent === o.content &&
        binding &&
        binding.owner === native &&
        binding.world === world &&
        binding.references === b.references &&
        roster.size === 1 &&
        this.#actorAnimations.size <= 1,
      'actual PC artwork and sole observed Native peer required',
    )
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources'] as const)
      check(w[key] === o[key] && b[key] === o[key], 'PC artwork supplier tuple differs: ' + key)
    attackBinding(world, native, this, b.actor, b.references)
    const state = routes.peekAuthorityOriginalAttackNativeActorState(native, world, b.actor, draft)
    routes.assertAuthorityOriginalPcPlanningPeer(native, world, parent, state)
    const selected = Object.freeze({
        actor: new WeakRef(b.actor),
        offset: state.screenOffset,
        currentAid: state.currentAid,
        spellFlags: state.spellFlags,
      }),
      rotations: PcPlanningSupplement['rotations'][number][] = []
    try {
      npcMotionEach.call(this.#actorAnimations, (owner: AuthorityOriginalActorAnimation, actor: AuthorityEntity) => {
        const words = actorNativeWords().captureAuthorityOriginalActorAnimationNativeWords(
            owner,
            world,
            native,
            this,
            draft,
          ),
          word = words.rows[0]!
        rotations.push(
          Object.freeze({
            owner: new WeakRef(owner),
            proof: words.proof,
            actor: word.actor,
            currentAid: word.currentAid,
          }),
        )
        check(
          words.rows.length === 1 && planningLive(word.actor) === actor && actor !== b.actor,
          'PC observed defender artwork roster differs',
        )
      })
      const peer: NativePcPlanningSupplement = {
        kind: 'native',
        world: new WeakRef(world),
        player: new WeakRef(parent),
        owner: new WeakRef(native),
        binding: new WeakRef(binding),
        state: new WeakRef(state),
        selected,
        rotations: Object.freeze(rotations),
      }
      return this.#capturePlanningState(o, draft, null, peer) as AuthorityOriginalCurrentAidPcPlanningState
    } catch (error) {
      for (const row of rotations) {
        const owner = planningLive(row.owner)
        if (owner) actorNativeWords().releaseAuthorityOriginalActorAnimationNativeWords(owner, row.proof)
      }
      throw error
    }
  }
  assertPcPlanningState(
    cap: AuthorityOriginalCurrentAidPcPlanningState,
    world: AuthorityOriginalSpellWorld,
    parent: AuthorityEntity,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    const state = planningGet.call(planningStates, cap) as PlanningState | undefined,
      peer = state?.pc
    check(
      peer && planningLive(peer.world) === world && planningLive(peer.player) === parent,
      'foreign PC artwork observation',
    )
    this.#assertPlanningState(cap, draft, phase)
  }
  #capturePlanningState(
    expected: AuthorityOriginalCurrentAidPlanningBindings,
    draft: ScriptTransactionDraft,
    attack: AttackPlanningSupplement | null,
    pc: PcPlanningSupplement | null = null,
  ): PlanningCapture {
    const o = this.#scope(),
      engine = this.#planningEngine,
      observed = attack ?? pc
    check(
      engine &&
        !this.#pcPending &&
        !this.#pcTransitioning &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        this.#activeReads === 0,
      'quiescent planning AID owner required',
    )
    planningTuple(expected, o)
    const raw = planningRawCreate()
    let proof: ScriptNativePlanningState | undefined
    try {
      check(planningRawOwn(raw, o.scripts, 'engine') === engine, 'planning Engine identity changed')
      for (let i = 0; i < this.#nodes.length; i++) {
        const node = this.#nodes[i]!
        check(
          planningPrototype(planningTarget(node.object)) === node.prototype,
          'admitted AID source prototype changed',
        )
      }
      for (let i = 0; i < this.#fields.length; i++) {
        const edge = this.#fields[i]!
        check(
          planningSame(edge.descriptor, planningDescriptor(planningTarget(edge.object), edge.key)),
          'admitted AID source descriptor changed',
        )
        if (edge.ownedRegistry) {
          check(aidOwnedProperty(edge.object, edge.key) === edge.ownedRegistry, 'admitted AID owned registry changed')
          planningRawOwn(raw, edge.object, edge.key)
        } else if (edge.descriptor && !Object.hasOwn(edge.descriptor, 'value')) {
          check(
            edge.object === GameMap.prototype && edge.key === 'entityManager' && same(edge.descriptor, mapManager),
            'unavailable raw AID accessor',
          )
          planningRawAccessor(raw, edge.object, edge.key, edge.descriptor.get, edge.descriptor.set)
        } else planningRawOwn(raw, edge.object, edge.key)
      }
      const rows: AuthorityOriginalCurrentAidPlanningState['rows'][number][] = []
      for (let i = 0; i < this.#bindings.length; i++) {
        const binding = this.#bindings[i]!,
          rotation = observed?.rotations.find(row => planningLive(row.actor) === binding.actor),
          currentAid = rotation
            ? rotation.currentAid
            : binding.actor === o.player && this.#pcState
              ? this.#pcState.word
              : binding.raw
        check(
          Number.isInteger(currentAid) && currentAid >= 0 && currentAid <= 0xffffffff,
          'private planning current word required',
        )
        rows.push(Object.freeze({ actor: new WeakRef(binding.actor), offset: null, currentAid }))
      }
      if (observed)
        for (const rotation of observed.rotations)
          check(
            rows.some(
              row => planningLive(row.actor) === planningLive(rotation.actor) && row.currentAid === rotation.currentAid,
            ),
            'observed defender is absent from the admitted AID rows',
          )
      if (observed?.selected) {
        check(
          !rows.some(row => planningLive(row.actor) === planningLive(observed.selected!.actor)),
          'observed Native row already has another artwork provider',
        )
        rows.push(
          Object.freeze({ actor: observed.selected.actor, offset: null, currentAid: observed.selected.currentAid }),
        )
      }
      proof = planningCaptureEngine.call(engine, draft).proof
      const cap: PlanningCapture = pc
          ? Object.freeze({
              profile: 'original-current-aid-pc-planning-state-v1' as const,
              rows: Object.freeze(rows),
              selected: pc.selected,
              dispose() {
                releasePlanningState(cap)
              },
            })
          : attack
            ? attackPlanningCap(Object.freeze(rows), attack.selected)
            : planningCap(Object.freeze(rows)),
        values = [
          this.#options,
          this.#fields,
          this.#nodes,
          this.#bindings,
          this.#generation,
          this.#pcState,
          this.#pcMotionContent,
          this.#npcMotions,
          this.#attackNatives,
          this.#actorAnimations,
        ],
        roots: (WeakRef<object> | null)[] = []
      for (let i = 0; i < values.length; i++) roots[i] = planningWeak(values[i]!)
      planningSet.call(planningStates, cap, {
        owner: new WeakRef(this),
        draft: new WeakRef(draft),
        engine: new WeakRef(engine),
        engineProof: proof,
        raw,
        caps: new WeakRef(this.#planningCaps),
        roots,
        epoch: this.#resourceEpoch,
        attack,
        pc,
      })
      planningAdd.call(this.#planningCaps, cap)
      return cap
    } catch (error) {
      if (proof) planningReleaseEngine.call(engine, proof)
      planningRawDispose(raw)
      throw error
    }
  }
  assertPlanningState(
    cap: AuthorityOriginalCurrentAidPlanningState,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    const state = planningGet.call(planningStates, cap) as PlanningState | undefined
    check(!state?.attack && !state?.pc, 'ordinary artwork planning cannot consume an actor supplement')
    this.#assertPlanningState(cap, draft, phase)
  }
  assertAttackPlanningState(
    cap: AuthorityOriginalCurrentAidAttackPlanningState,
    native: AuthorityOriginalAttackNative,
    capture: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    const state = planningGet.call(planningStates, cap) as PlanningState | undefined,
      attack = state?.attack
    check(
      attack && planningLive(attack.owner) === native && planningLive(attack.capture) === capture,
      'foreign or expired Native artwork planning supplement',
    )
    this.#assertPlanningState(cap, draft, phase)
  }
  /** Inner world undo precedes restoration of Engine.state. This authenticates
   * the actual rewound Native Work and retained execution, not a Script state
   * verdict. Normal planning must still use the full assertion above. */
  assertAttackPlanningBeforeEngineUndo(
    cap: AuthorityOriginalCurrentAidAttackPlanningState,
    native: AuthorityOriginalAttackNative,
    capture: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): void {
    const state = planningGet.call(planningStates, cap) as PlanningState | undefined,
      attack = state?.attack
    check(
      attack && planningLive(attack.owner) === native && planningLive(attack.capture) === capture,
      'foreign Native artwork undo supplement',
    )
    this.#assertPlanningState(cap, draft, 'outer-undo', false)
  }
  planningCaptureCount(): number {
    return this.#planningCaps.size
  }
  #assertPlanningState(
    cap: PlanningCapture,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
    fullScript = true,
  ): void {
    const state = planningGet.call(planningStates, cap) as PlanningState | undefined
    check(
      state &&
        planningLive(state.owner) === this &&
        planningLive(state.draft) === draft &&
        (phase === 'pre-motion' || phase === 'outer-undo'),
      'foreign or expired planning AID state',
    )
    const pcWork = planningGet.call(this.#pcDrafts, draft) as PcAidDraft | undefined,
      pcSource = pcWork?.sourceCombat ?? pcWork?.sourceCombatExit,
      capturedPc = state.roots[5] === null ? null : planningLive(state.roots[5]!),
      sourcePc = !!(
        state.attack &&
        pcWork &&
        pcSource &&
        pcWork.before === capturedPc &&
        pcSource.native.deref() === planningLive(state.attack.owner) &&
        pcSource.world.deref() === planningLive(state.attack.binding)?.world
      )
    if (sourcePc && pcWork?.sourceCombatExit) {
      const binding = pcWork.sourceCombatExit,
        world = binding.world.deref(),
        native = binding.native.deref()
      check(world && native, 'actual exit planning owners required')
      const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      if (phase === 'outer-undo')
        api.assertAuthorityOriginalPcCombatExitRewoundBinding(world, this, native, binding.token, draft)
      else api.assertAuthorityOriginalPcCombatExitBinding(world, this, native, binding.token, draft)
    }
    const roots = [
      this.#options,
      this.#fields,
      this.#nodes,
      this.#bindings,
      this.#generation,
      this.#pcState,
      this.#pcMotionContent,
      this.#npcMotions,
      this.#attackNatives,
      this.#actorAnimations,
    ]
    for (let i = 0; i < roots.length; i++)
      check(
        i === 5 && sourcePc && pcWork?.phase === 'applied'
          ? this.#pcState === pcWork.after
          : roots[i] === (state.roots[i] === null ? null : planningLive(state.roots[i]!)),
        'planning AID private prefix changed',
      )
    const restore = this.#restore,
      nativeJoin = restore?.native
    if (nativeJoin) {
      const attack = state.attack,
        binding = attack && planningLive(attack.binding)
      check(
        nativeJoin.draft === draft &&
          binding &&
          binding.world === nativeJoin.world &&
          (restore.phase === 'prepared' || (phase === 'outer-undo' && restore.phase === 'undone')),
        'AID planning reservation belongs to another registration',
      )
      const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      api.assertAuthorityOriginalProjectileAidRegistration(
        nativeJoin.world,
        nativeJoin.grant,
        this,
        restore.generation,
        draft,
        restore.phase === 'undone' ? 'rollback-complete' : 'before',
      )
    }
    check(
      this.#planningEngine === planningLive(state.engine) &&
        this.#resourceEpoch === state.epoch &&
        !this.#pcTransitioning &&
        (!this.#restore || nativeJoin) &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        this.#activeReads === 0,
      'planning AID generation is quarantined',
    )
    const work = planningGet.call(this.#pcDrafts, draft) as PcAidDraft | undefined
    if (phase === 'pre-motion')
      check(
        work
          ? this.#pcPending === work &&
              (work.before === this.#pcState ||
                (sourcePc && work.phase === 'applied' && work.after === this.#pcState)) &&
              work.generation === this.#generation &&
              (work.phase === 'preparing' || work.phase === 'sealed' || (sourcePc && work.phase === 'applied'))
          : this.#pcPending === null,
        'planning AID belongs to another pending work',
      )
    else
      check(
        this.#pcPending === null &&
          (!work ||
            (work.before === this.#pcState &&
              work.generation === this.#generation &&
              (work.phase === 'undone' || work.phase === 'discarded'))),
        'planning AID is not fully rewound',
      )
    const attack = state.attack
    if (attack) {
      const native = planningLive(attack.owner),
        capture = planningLive(attack.capture),
        binding = planningLive(attack.binding),
        selected = planningLive(attack.state)
      check(
        native &&
          capture &&
          binding &&
          selected &&
          this.#attackNatives.size === 1 &&
          npcMotionGet.call(this.#attackNatives, binding.actor) === binding &&
          binding.owner === native,
        'Native artwork private roster retired',
      )
      attackBinding(binding.world, native, this, binding.actor, binding.references)
      attackNative().assertAuthorityOriginalAttackNativePlanningActorState(native, capture, selected, draft, phase)
      check(this.#actorAnimations.size === attack.rotations.length, 'Native defender artwork roster changed')
      for (const row of attack.rotations) {
        const owner = planningLive(row.owner),
          actor = planningLive(row.actor)
        check(
          owner && actor && npcMotionGet.call(this.#actorAnimations, actor) === owner,
          'Native defender artwork provider retired',
        )
        actorNativeWords().assertAuthorityOriginalActorAnimationNativeWords(
          owner,
          row.proof,
          binding.world,
          native,
          this,
          draft,
        )
      }
    } else if (state.pc?.kind === 'independent') {
      const pc = state.pc,
        world = planningLive(pc.world),
        player = planningLive(pc.player)
      check(
        world &&
          player &&
          this.#attackNatives.size === 0 &&
          this.#npcMotions.size === 0 &&
          this.#actorAnimations.size === pc.rotations.length,
        'independent PC artwork roster retired',
      )
      const w = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalSourcePcPlanningOwners(world, player)
      check(w.currentAid === this && w.peerNative === null, 'independent PC artwork owner changed')
      for (const row of pc.rotations) {
        const owner = planningLive(row.owner),
          actor = planningLive(row.actor)
        check(
          owner && actor && npcMotionGet.call(this.#actorAnimations, actor) === owner,
          'PC observed word provider retired',
        )
        actorNativeWords().assertAuthorityOriginalActorAnimationPcWords(owner, row.proof, world, this, draft)
      }
    } else if (state.pc) {
      const peer = state.pc,
        native = planningLive(peer.owner),
        binding = planningLive(peer.binding),
        selected = planningLive(peer.state),
        world = planningLive(peer.world),
        player = planningLive(peer.player)
      check(
        native &&
          binding &&
          selected &&
          world &&
          player &&
          this.#attackNatives.size === 1 &&
          npcMotionGet.call(this.#attackNatives, binding.actor) === binding &&
          binding.owner === native &&
          binding.world === world,
        'PC observed Native peer roster retired',
      )
      const w = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalSourcePcPlanningOwners(world, player)
      check(w.currentAid === this && w.peerNative === native, 'PC artwork owner changed')
      attackBinding(world, native, this, binding.actor, binding.references)
      attackNative().assertAuthorityOriginalPcPlanningPeer(native, world, player, selected)
      check(this.#actorAnimations.size === peer.rotations.length, 'PC observed defender roster changed')
      for (const row of peer.rotations) {
        const owner = planningLive(row.owner),
          actor = planningLive(row.actor)
        check(
          owner && actor && npcMotionGet.call(this.#actorAnimations, actor) === owner,
          'PC observed defender provider retired',
        )
        actorNativeWords().assertAuthorityOriginalActorAnimationNativeWords(
          owner,
          row.proof,
          world,
          native,
          this,
          draft,
        )
      }
    } else
      check(
        this.#attackNatives.size === 0 && this.#actorAnimations.size === 0,
        'ordinary artwork planning has an unrepresented actor provider',
      )
    planningRawAssert(state.raw)
    if (fullScript) planningAssertEngine.call(this.#planningEngine!, state.engineProof, draft, phase === 'outer-undo')
    else planningMetadataEngine.call(this.#planningEngine!, state.engineProof, draft)
  }
  #releasePlanningStates(): void {
    planningEach.call(this.#planningCaps, (cap: object) => releasePlanningState(cap as PlanningCapture))
  }
  #scope(): AuthorityOriginalCurrentAidOptions {
    check(this.#options, 'world owner disposed')
    return this.#options
  }
  #review(): void {
    check(this.#restore?.phase !== 'undone', 'source restore requires outer rollback completion')
    this.#reviewCaptured(this.#fields, this.#nodes, this.#resourceEpoch)
    if (this.#pcState) {
      this.#reviewPcWord(
        this.#pcState.word,
        this.#pcState.fidget,
        this.#pcState.stun,
        this.#pcState.death,
        this.#pcState.strike,
        this.#pcState.knockdown,
        this.#pcState.actionMotion,
      )
      check(
        Number.isSafeInteger(this.#pcState.revision) && this.#pcState.revision >= 0,
        'private PC current AID revision changed',
      )
    }
  }
  #reviewPcWord(
    word: number,
    fidget?: PcFidgetBinding,
    stun?: PcStunBinding,
    death?: PcDeathBinding,
    strike?: PcStrikeBinding,
    knockdown?: PcKnockdownBinding,
    actionMotion?: PcActionMotionBinding,
  ): void {
    const dagger = !!strike && (word & 15) === 2
    check(
      Number.isInteger(word) &&
        word >= 0 &&
        word <= 0xffffffff &&
        (word & ~(dagger ? 0x7ffc2 : 0x7ffc1)) >>> 0 === 0x28000000,
      'private PC current AID body/equipment changed',
    )
    const animation = (word >>> 6) & 31,
      frame = (word >>> 14) & 31
    if (animation === 13 || actionMotion) {
      const o = this.#scope(),
        content = this.#pcMotionContent
      check(
        content &&
          animation === 13 &&
          actionMotion?.world.deref() &&
          actionMotion.motion.deref() &&
          !fidget &&
          !stun &&
          !death &&
          !strike &&
          !knockdown,
        'PC Vault requires its actual World/common motion provenance',
      )
      assertOriginalPcMotionContentBindings(content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: this,
      })
      readOriginalPcVaultArt(content, word)
      return
    }
    if (knockdown) {
      const o = this.#scope(),
        content = this.#pcMotionContent
      check(
        content &&
          knockdown.world.deref() &&
          knockdown.actor.deref() === o.player &&
          !fidget &&
          !stun &&
          !death &&
          !strike &&
          (animation === 7 || animation === 8),
        'PC knockdown requires its private goal62/63 provenance',
      )
      assertOriginalPcMotionContentBindings(content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: this,
      })
      readOriginalPcKnockdownArt(content, word)
      if (knockdown.prone) {
        const clip = readOriginalPcKnockdownArt(content, word)
        check(
          animation === 7 &&
            ((word >>> 14) & 31) === clip.framesPerRotation - 1 &&
            knockdown.prone.lane === 'knockdown' &&
            knockdown.prone.subject === o.player.sourcePath,
          'prone body requires its completed FallDown and retired origin',
        )
      }
      return
    }
    if (strike) {
      const o = this.#scope(),
        content = this.#pcMotionContent
      check(
        content &&
          strike.world.deref() &&
          strike.actor.deref() === o.player &&
          !fidget &&
          !stun &&
          !death &&
          (((word & 15) === 1 && (animation === 0 || animation === 20 || animation === 21)) ||
            (dagger && (animation === 20 || animation === 21))),
        'PC strike requires its actual goal18/19 provenance',
      )
      assertOriginalPcMotionContentBindings(content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: this,
      })
      if (animation === 0) readOriginalPcCombatStandArt(content, word)
      else readOriginalPcAttackArt(content, word)
      return
    }
    if (animation === 7 || animation === 17 || animation === 18 || animation === 19) {
      const o = this.#scope(),
        content = this.#pcMotionContent
      check(
        content && death && death.world.deref() && death.actor.deref() === o.player && !fidget && !stun,
        'PC death ART requires its private goal31 provenance',
      )
      assertOriginalPcMotionContentBindings(content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: this,
      })
      readOriginalPcDeathArt(content, word)
      return
    }
    check(!death, 'PC death provenance cannot label another animation')
    if (animation === 23) {
      const o = this.#scope(),
        content = this.#pcMotionContent
      check(
        content && stun && stun.world.deref() && stun.actor.deref() === o.player && !fidget,
        'PC Stunned requires its private goal57 provenance',
      )
      assertOriginalPcMotionContentBindings(content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: this,
      })
      readOriginalPcStunArt(content, word)
      return
    }
    check(!stun, 'PC stun provenance cannot label an unrelated animation')
    if (word & 1 && animation === 0) {
      const o = this.#scope(),
        content = this.#pcMotionContent
      check(
        content &&
          animation === 0 &&
          (frame === 0 || (fidget && fidget.world.deref() && fidget.actor.deref() === o.player)),
        'combat PC frames require their private fidget provenance',
      )
      assertOriginalPcMotionContentBindings(content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: this,
      })
      readOriginalPcCombatStandArt(content, word)
      return
    }
    if (animation === 0) {
      check(frame === 0, 'standing PC frame must be zero')
      return
    }
    const o = this.#scope(),
      content = this.#pcMotionContent
    check(content && (animation === 1 || animation === 6), 'moving PC AID requires bound genuine motion content')
    assertOriginalPcMotionContentBindings(content, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      currentAid: this,
    })
    check(
      frame <
        readOriginalPcMotionClip(content, animation === 1 ? 'walk' : 'run', (word & 1) as 0 | 1).motions[
          (word >>> 11) & 7
        ]!.length,
      'PC frame exceeds genuine source clip',
    )
  }
  /** Trusted host composition, once per private writer. The content's private
   * binding proves this exact source world; a clip-shaped DTO cannot bind it. */
  bindPcMotionContent(content: OriginalPcMotionContent): void {
    check(
      !this.#pcPending &&
        !this.#restore &&
        !this.#restoreReservation &&
        !this.#pcTransitioning &&
        !this.#restoreTransitioning &&
        this.#activeReads === 0,
      'quiescent PC writer required for motion binding',
    )
    this.#reviewPcLights()
    const o = this.#scope()
    assertOriginalPcMotionContentBindings(content, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      currentAid: this,
    })
    check(!this.#pcMotionContent || this.#pcMotionContent === content, 'PC motion content is already bound')
    this.#pcMotionContent = content
  }
  /** Explicit same-world delegate. The NPC owner authenticates its source,
   * private word, Resource epoch and genuine reference allocation itself. */
  bindNpcMotion(
    motion: AuthorityOriginalNpcMotion,
    actor: AuthorityEntity,
    references: AuthorityRuntimeReferences,
  ): void {
    check(
      !this.#actorAnimations.has(actor) && !npcMotionHas.call(this.#attackNatives, actor),
      'actor already has an animation word provider',
    )
    const o = this.#scope()
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#pcPending &&
        !this.#pcTransitioning &&
        this.#activeReads === 0 &&
        this.#pendingReads.size === 0,
      'quiescent current AID owner required for NPC binding',
    )
    this.#review()
    assertAuthorityOriginalNpcMotionBindings(motion, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      actor,
      scripts: o.scripts,
      resources: o.resources,
      references,
    })
    check(!npcMotionHas.call(this.#npcMotions, actor), 'NPC motion delegate is already bound for this actor')
    check(
      npcWordPeek.call(motion, actor) === npcInitialWord.call(motion, actor),
      'initial genuine Source NPC current word required',
    )
    this.#npcMotions = addNpcMotionBinding(this.#npcMotions, Object.freeze({ owner: motion, actor, references }))
  }
  bindActorAnimation(
    owner: AuthorityOriginalActorAnimation,
    actor: AuthorityEntity,
    references: AuthorityRuntimeReferences,
  ): void {
    const o = this.#scope()
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#pcPending &&
        !this.#pcTransitioning &&
        this.#activeReads === 0 &&
        this.#pendingReads.size === 0,
      'quiescent AID owner required for actor binding',
    )
    check(
      actor !== o.player &&
        !npcMotionHas.call(this.#npcMotions, actor) &&
        !this.#actorAnimations.has(actor) &&
        !npcMotionHas.call(this.#attackNatives, actor),
      'actor already has a canonical word writer',
    )
    assertAuthorityOriginalActorAnimationBindings(
      owner,
      {
        manager: o.manager,
        map: o.map,
        player: o.player,
        scripts: o.scripts,
        resources: o.resources,
        references,
        currentAid: this,
      },
      actor,
    )
    check(readAuthorityOriginalActorAnimationWord(owner, actor) !== null, 'genuine actor word is unavailable')
    this.#actorAnimations.set(actor, owner)
  }
  /** Exclusive delegate to the genuine paired Native state, not another word
   * store. No setter/value/callback is accepted by this enrollment. */
  bindAttackNative(
    native: AuthorityOriginalAttackNative,
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    references: AuthorityRuntimeReferences,
  ): void {
    const o = this.#scope(),
      roster = this.#attackNatives
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#restoreTransitioning &&
        !this.#pcPending &&
        !this.#pcTransitioning &&
        this.#activeReads === 0 &&
        this.#pendingReads.size === 0,
      'quiescent AID owner required for Attack binding',
    )
    check(
      actor !== o.player &&
        !npcMotionHas.call(this.#npcMotions, actor) &&
        !this.#actorAnimations.has(actor) &&
        !npcMotionHas.call(roster, actor),
      'actor already has a canonical word writer',
    )
    const b = attackNative().readAuthorityOriginalAttackNativeBindings(native)
    check(
      b.world === world &&
        b.actor === actor &&
        b.manager === o.manager &&
        b.map === o.map &&
        b.player === o.player &&
        b.scripts === o.scripts &&
        b.resources === o.resources &&
        b.references === references,
      'foreign Native CurrentAid binding',
    )
    attackBinding(world, native, this, actor, references)
    const initial = attackNative().peekAuthorityOriginalAttackNativeActorState(native, world, actor)
    check(
      initial.revision === 0 &&
        Number.isInteger(initial.currentAid) &&
        initial.currentAid >= 0 &&
        initial.currentAid <= 0xffffffff &&
        this.#options === o &&
        this.#attackNatives === roster,
      'initial Native word or CurrentAid lifetime changed',
    )
    const after = new NpcMotionMap<AuthorityEntity, AttackNativeBinding>()
    npcMotionEach.call(roster, (value: AttackNativeBinding, key: AuthorityEntity) =>
      npcMotionSet.call(after, key, value),
    )
    const source = o.content.owner(actor.sourcePath)
    check(
      source && source.kind === 'source' && source.type === 'Npc',
      'Native presentation requires its own source light record',
    )
    assertOriginalObjectLightOwnerSource(source, actor as unknown as Entity, o.manager)
    const raw = planningRawCreate()
    try {
      const visual = planningRawField(raw, actor, 'visual') as object,
        render = planningRawField(raw, visual, 'render') as object,
        base = planningRawField(raw, actor, 'base') as object,
        flags = planningRawField(raw, base, 'flags'),
        storage = planningRawField(raw, flags as object, '_set')
      check(
        flags instanceof Flags &&
          types.isSet(storage) &&
          !types.isProxy(storage) &&
          source.blitScale === 100 &&
          planningRawField(raw, render, 'scale') === 100,
        'genuine Native presentation scale/flags required',
      )
      planningRawAssert(raw)
      this.#presentations.set(actor, {
        render,
        nativeScale: source.blitScale,
        storage: storage as Set<string>,
        native: Object.freeze({
          owner: source,
          lease: allocation.call(o.manager, actor as unknown as Entity),
          visual,
          base,
          flags,
        }),
      })
    } finally {
      planningRawDispose(raw)
    }
    npcMotionSet.call(after, actor, Object.freeze({ owner: native, world, actor, references }))
    this.#attackNatives = after
  }
  #attackState(
    binding: AttackNativeBinding,
    draft: ScriptTransactionDraft | undefined,
    passive: boolean,
  ): AuthorityOriginalAttackNativeActorState {
    const o = this.#scope(),
      roster = this.#attackNatives
    attackBinding(binding.world, binding.owner, this, binding.actor, binding.references)
    const value = passive
      ? attackNative().peekAuthorityOriginalAttackNativeActorState(binding.owner, binding.world, binding.actor, draft)
      : attackNative().readAuthorityOriginalAttackNativeActorState(binding.owner, binding.actor, draft)
    check(
      this.#options === o &&
        this.#attackNatives === roster &&
        npcMotionGet.call(roster, binding.actor) === binding &&
        !this.#restore &&
        !this.#restoreReservation,
      'Native current-word provider or AID lifetime changed',
    )
    attackBinding(binding.world, binding.owner, this, binding.actor, binding.references)
    check(
      Number.isInteger(value.currentAid) && value.currentAid >= 0 && value.currentAid <= 0xffffffff,
      'genuine Native DWORD required',
    )
    return value
  }
  #reviewCaptured(
    fields: readonly AidField[],
    nodes: readonly AidNode[],
    resourceEpoch: string,
    pcMap = this.#pcMap,
  ): void {
    const o = this.#scope()
    // Compare the old node's reference-valued edge first; never inspect a new
    // value returned by an altered edge, foreign Proxy or injected accessor.
    for (const row of fields)
      check(
        same(row.descriptor, Object.getOwnPropertyDescriptor(row.object, row.key)) &&
          (!row.ownedRegistry || aidOwnedProperty(row.object, row.key) === row.ownedRegistry),
        'captured source visual descriptor changed: ' + String(row.key),
      )
    for (const row of nodes)
      check(Object.getPrototypeOf(row.object) === row.prototype, 'captured source visual prototype changed')
    check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'source Script world binding expired')
    if (pcMap && pcMap.map !== o.map) this.#reviewPcMap(pcMap)
    for (const binding of this.#bindings) {
      check(
        binding.lease.isCurrent() &&
          (aidOwnedRegistry(o.manager.entities)
            ? aidOwnedGet(o.manager.entities, binding.actor.id)
            : Map.prototype.get.call(o.manager.entities, binding.actor.id)) === binding.actor &&
          Map.prototype.get.call(o.manager.prototypes, String(binding.owner.prototypeId)) === binding.prototype &&
          binding.actor.map === (binding.actor === o.player && pcMap ? pcMap.map : o.map),
        'source world/allocation binding expired',
      )
      assertOriginalObjectLightOwnerSource(binding.owner, binding.actor as unknown as Entity, o.manager)
    }
    check(epoch(readAuthorityResourceRevision(o.resources)) === resourceEpoch, 'source resource restore epoch changed')
  }
  #reviewPcMap(binding: PcMapBinding): void {
    const o = this.#scope(),
      world = o.map.authorityWorld,
      { map, id } = binding
    check(
      o.pcCurrentAid &&
        world &&
        typeof id === 'string' &&
        id === map.id &&
        map.authorityWorld === world &&
        map.entityManager === o.manager &&
        Map.prototype.get.call(o.pcCurrentAid.maps, id) === map &&
        Map.prototype.get.call(world.maps, id) === map,
      'PC placement requires a canonical map in its source world',
    )
  }
  /** The geometry retained by this owner. Callers still review their live
   * actor, registry and word separately. */
  pcPlacementMap(actor: AuthorityEntity): AuthorityMap {
    const o = this.#scope()
    check(actor === o.player, 'current AID map requires its actual controlled PC')
    return this.#pcMap?.map ?? o.map
  }
  /** Keep the source PRO and NPC bindings while the controlled actor moves.
   * Only a genuine physical placement can replace the PC's captured map edge. */
  preparePcMapPlacement(placement: PreparedPartyPlacement): PreparedPartyPlacement {
    const o = this.#scope(),
      physical = readAuthorityPartyPlacementPhysical(placement)
    const row = physical.rows.find(value => value.entity === o.player)
    check(
      o.pcCurrentAid && row?.source === (this.#pcMap?.map ?? o.map) && physical.phase === 'prepared',
      'current AID placement requires its actual controlled PC',
    )
    if (row.destination === row.source) return placement

    const before = this.#pcMap,
      after = Object.freeze({ map: row.destination, id: row.destination.id })
    const fields = this.#fields,
      pcState = this.#pcState,
      generation = this.#generation,
      nextGeneration = Object.freeze({})
    const index = fields.findIndex(field => field.object === o.player && field.key === 'map')
    const mapField = fields[index]
    check(
      mapField?.descriptor &&
        Object.hasOwn(mapField.descriptor, 'value') &&
        mapField.descriptor.writable &&
        mapField.descriptor.value === row.source,
      'controlled PC requires its captured writable map field',
    )
    const relocatedFields = fields.slice()
    relocatedFields[index] = { ...mapField, descriptor: { ...mapField.descriptor, value: after.map } }

    let installed = false
    const review = () => {
      check(
        this.#options === o &&
          this.#pcState === pcState &&
          pcState &&
          (pcState.word & 0x7c7c0) === 0 &&
          !this.#pcPending &&
          !this.#pcTransitioning &&
          !this.#activeReads &&
          !this.#restore &&
          !this.#restoreReservation &&
          !this.#restoreTransitioning &&
          this.#pcMap === (installed ? after : before) &&
          this.#fields === (installed ? relocatedFields : fields) &&
          this.#generation === (installed ? nextGeneration : generation),
        'quiescent PC standing AID placement required',
      )
      this.#review()
      this.#reviewPcMap(after)
      const live = readAuthorityPartyPlacementPhysical(placement)
      check(
        live.phase === (installed ? 'applied' : 'prepared') && live.rows === physical.rows,
        'current AID placement was superseded',
      )
    }
    const transition = (body: () => void) => {
      check(!this.#pcPlacementTransitioning, 'current AID placement is nonreentrant')
      this.#pcPlacementTransitioning = true
      try {
        body()
      } finally {
        this.#pcPlacementTransitioning = false
      }
    }
    review()
    return Object.freeze({
      movementOperations: placement.movementOperations,
      preflightApply: () =>
        transition(() => {
          review()
          placement.preflightApply()
        }),
      apply: () =>
        transition(() => {
          review()
          placement.apply()
          this.#pcMap = after
          this.#fields = relocatedFields
          this.#generation = nextGeneration
          installed = true
        }),
      preflightRollback: () =>
        transition(() => {
          if (installed) review()
          placement.preflightRollback()
        }),
      rollback: () =>
        transition(() => {
          if (installed) review()
          placement.rollback()
          if (installed) {
            this.#pcMap = before
            this.#fields = fields
            this.#generation = generation
            installed = false
          }
        }),
    })
  }
  /** Defining private tuple/liveness only. No Source/current-word/Resource
   * supplier, saved phase permission or draft/read receipt is produced. */
  assertMetadata(expectedResources?: AuthorityResources): void {
    const o = this.#scope()
    check(expectedResources === undefined || o.resources === expectedResources, 'source resource owner differs')
  }
  assertCurrent(expectedResources?: AuthorityResources): void {
    check(
      expectedResources === undefined || this.#scope().resources === expectedResources,
      'source resource owner differs',
    )
    this.#review()
  }
  readCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft): number {
    const o = this.#scope()
    check(!this.#restore && !this.#restoreReservation, 'source restore reserves AID entry reads')
    this.#activeReads++
    try {
      const attack = npcMotionGet.call(this.#attackNatives, actor) as AttackNativeBinding | undefined
      if (attack) return this.#attackState(attack, draft, false).currentAid
      const registered = this.#actorAnimations.get(actor)
      if (registered) {
        const value = readAuthorityOriginalActorAnimationWord(registered, actor, draft)
        check(value !== null, 'registered actor word unavailable')
        return value
      }
      const motions = this.#npcMotions,
        npc = npcMotionGet.call(motions, actor) as NpcMotionBinding | undefined
      if (npc) {
        const result = npcWordRead.call(npc.owner, actor, draft)
        check(
          result !== null &&
            this.#options === o &&
            this.#npcMotions === motions &&
            !this.#restore &&
            !this.#restoreReservation,
          'bound NPC current word or owner unavailable',
        )
        return result
      }
      return this.#readCurrentAid(actor, draft)
    } finally {
      this.#activeReads--
    }
  }
  /** Same-epoch private projection only, joined to this owner's exact applied
   * registration. Public entry reads remain quarantined until publication. */
  readAppliedRegistrationPcWord(generation: AuthorityOriginalSourceRestoreGeneration, actor: AuthorityEntity): number {
    const o = this.#scope(),
      work = this.#restore,
      state = this.#pcState,
      binding = this.#bindings.find(row => row.actor === actor)
    check(
      actor === o.player &&
        binding &&
        work &&
        work.generation === generation &&
        work.phase === 'applied' &&
        state === work.afterPc &&
        state === work.beforePc &&
        !this.#restoreTransitioning &&
        !this.#pcTransitioning,
      'actual applied PC registration word required',
    )
    const current = () => {
      check(
        this.#restore === work &&
          work.phase === 'applied' &&
          this.#pcState === state &&
          !this.#restoreTransitioning &&
          !this.#pcTransitioning,
        'PC registration changed during private projection',
      )
      check(
        readAuthorityOriginalSourceRestore(generation, work.expected, 'installed').mode === 'registration',
        'private PC projection cannot borrow a checkpoint restore',
      )
      this.#reviewCaptured(work.afterFields, work.afterNodes, work.afterEpoch)
      if (state)
        this.#reviewPcWord(
          state.word,
          state.fidget,
          state.stun,
          state.death,
          state.strike,
          state.knockdown,
          state.actionMotion,
        )
    }
    this.#activeReads++
    try {
      current()
      const word = state?.word ?? binding.raw
      current()
      return word
    } finally {
      this.#activeReads--
    }
  }
  #readCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft): number {
    const o = this.#scope(),
      binding = this.#bindings.find(row => row.actor === actor)
    check(binding, 'only the captured controlled source parent or selected source target is admitted')
    this.#review()
    if (draft) assertDraft.call(o.scripts.engine, draft)
    const before = readAuthorityResourceRevision(o.resources)
    check(
      readAuthorityResourceActor(o.resources, actor, draft).profile === binding.profile,
      'source actor profile changed',
    )
    this.#review()
    check(readAuthorityResourceRevision(o.resources) === before, 'resource provider changed the committed prefix')
    if (draft && !this.#drafts.has(draft)) {
      this.#drafts.add(draft)
      const token = Object.freeze({}),
        generation = this.#generation
      this.#pendingReads.add(token)
      this.#pendingReadDrafts.set(token, new WeakRef(draft))
      const close = () => {
        this.#pendingReads.delete(token)
        this.#pendingReadDrafts.delete(token)
        phase = 'closed'
      }
      let phase: 'prepared' | 'applied' | 'closed' = 'prepared'
      const review = () => {
        check(phase !== 'closed' && this.#generation === generation, 'source AID read receipt expired')
        const restore = this.#restore
        if (restore?.phase === 'undone' && restore.corpseDraft?.deref() === draft) {
          // The common binding undoes before the outer Manager registration.
          // This exact read receipt runs after that physical rewind; retain
          // quarantine for every other caller until the final Source tail.
          readAuthorityOriginalSourceRestore(restore.generation, restore.expected, 'rollback-complete')
          this.#reviewCaptured(restore.beforeFields, restore.beforeNodes, restore.beforeEpoch)
        } else this.#review()
      }
      try {
        draft.enlist({
          rollbackBarrier: true,
          preflightApply: review,
          apply: () => {
            review()
            phase = 'applied'
          },
          preflightRollback: () => {
            if (phase === 'applied') review()
          },
          rollback: () => {
            if (phase === 'applied') review()
            close()
          },
          publish: () => {
            check(phase === 'applied', 'source AID receipt not installed')
            try {
              review()
            } finally {
              close()
            }
          },
          discard: () => {
            check(phase !== 'applied', 'source AID receipt must roll back first')
            close()
          },
        })
      } catch (error) {
        close()
        throw error
      }
    }
    return actor === o.player && this.#pcState
      ? ((draft ? this.#pcDrafts.get(draft)?.after.word : undefined) ?? this.#pcState.word)
      : binding.raw
  }

  /** Callback-free current-word fence AFTER an earlier full actor/input read.
   * This invokes no Resource actor, Social/Campaign or progression provider and
   * mints no draft/read receipt. Immutable source descriptors, allocation and
   * Resource epoch are still reviewed by the captured genuine owner. */
  /** Ground has its own allocation/restore-generation fence. Its canonical
   * provider needs only this immutable COMMITTED scalar, including while the
   * full AID reader is quarantined. Never exposes a pending draft word, binding,
   * Source read receipt or writer. Ordinary peekCurrentAid remains quarantined. */
  committedPcGroundWord(actor: AuthorityEntity): number | null {
    const o = this.#options
    check(o, 'world owner disposed')
    return actor === o.player && this.#pcState ? this.#pcState.word : null
  }
  peekCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft): number {
    const o = this.#scope(),
      motions = this.#npcMotions,
      npc = npcMotionGet.call(motions, actor) as NpcMotionBinding | undefined,
      restored = this.#restore
    const attack = npcMotionGet.call(this.#attackNatives, actor) as AttackNativeBinding | undefined
    if (attack) return this.#attackState(attack, draft, true).currentAid
    const registered = this.#actorAnimations.get(actor)
    if (registered) {
      const value = readAuthorityOriginalActorAnimationWord(registered, actor, draft, restored?.generation)
      check(value !== null, 'registered actor word unavailable')
      return value
    }
    if (npc) {
      check(!this.#restoreReservation, 'source restore reserves AID entry reads')
      const result = npcWordPeek.call(npc.owner, actor, draft, restored?.generation)
      check(
        result !== null &&
          this.#options === o &&
          this.#npcMotions === motions &&
          this.#restore === restored &&
          !this.#restoreReservation,
        'bound NPC current word or owner unavailable',
      )
      return result
    }
    check(!this.#restore && !this.#restoreReservation, 'source restore reserves AID entry reads')
    const binding = this.#bindings.find(row => row.actor === actor)
    check(binding, 'only the captured controlled source parent or selected source target is admitted')
    this.#review()
    if (draft) assertDraft.call(o.scripts.engine, draft)
    const work = draft ? this.#pcDrafts.get(draft) : undefined
    if (work)
      check(
        this.#pcPending === work &&
          work.phase === 'preparing' &&
          this.#generation === work.generation &&
          this.#pcState === work.before,
        'PC current AID candidate was superseded',
      )
    return actor === o.player && this.#pcState ? (work?.after.word ?? this.#pcState.word) : binding.raw
  }
  /** Optional read of an already registered word owner. Absence grants no
   * binding or writer and must not be turned into a fabricated current AID. */
  peekRegisteredCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft): number | null {
    this.#scope()
    if (
      !npcMotionGet.call(this.#attackNatives, actor) &&
      !this.#actorAnimations.has(actor) &&
      !npcMotionGet.call(this.#npcMotions, actor) &&
      !this.#bindings.some(row => row.actor === actor)
    )
      return null
    return Reflect.apply(currentAidPeek, this, [actor, draft])
  }
  #reviewPcLights(): void {
    const o = this.#scope(),
      pc = o.pcCurrentAid
    check(pc && this.#pcState, 'PC current AID writer is not enabled')
    selectedLights.call(pc.lights, o.content, o.manager, pc.maps, o.player, o.scripts, [o.player])
    this.#review()
  }
  #destroyed(): boolean {
    const o = this.#scope(),
      binding = this.#presentations.get(o.player)
    check(binding, 'controlled PC source flags unavailable')
    return Set.prototype.has.call(binding.storage, 'Destroyed')
  }
  #reviewPcWork(work: PcAidDraft, phase: 'preparing' | 'sealed' | 'applied'): void {
    this.#reviewPcLights()
    check(
      this.#pcPending === work &&
        work.phase === phase &&
        this.#generation === work.generation &&
        this.#pcState === (phase === 'applied' ? work.after : work.before) &&
        this.#destroyed() === work.destroyed,
      'PC current AID candidate was superseded',
    )
  }
  #closePcWork(work: PcAidDraft, phase: 'published' | 'undone' | 'discarded'): void {
    work.phase = phase
    if (this.#pcPending === work) this.#pcPending = null
  }
  #pcWork(
    draft: ScriptTransactionDraft,
    sourceCombat: PcCombatBinding | null = null,
    sourceFidget: PcFidgetBinding | null = null,
    sourceActionMotion: PcActionMotionBinding | null = null,
    sourceStun: PcStunBinding | null = null,
    sourceDeath: PcDeathBinding | null = null,
    sourceCombatExit: PcCombatExitBinding | null = null,
    sourceCombatCommand: PcCombatCommandBinding | null = null,
    sourceStrike: PcStrikeBinding | null = null,
    sourceKnockdown: PcKnockdownBinding | null = null,
  ): PcAidDraft {
    const o = this.#scope()
    assertDraft.call(o.scripts.engine, draft)
    this.#reviewPcLights()
    if (this.#pcState?.actionMotion) {
      const active = this.#pcState.actionMotion
      check(
        sourceActionMotion &&
          active.world.deref() === sourceActionMotion.world.deref() &&
          active.motion.deref() === sourceActionMotion.motion.deref() &&
          active.cell === sourceActionMotion.cell,
        'active PC Vault requires its defining motion writer',
      )
    }
    if (this.#pcState?.knockdown) {
      const active = this.#pcState.knockdown,
        incoming = sourceKnockdown ?? sourceDeath,
        exit =
          sourceCombatExit &&
          !sourceCombat &&
          !sourceFidget &&
          !sourceActionMotion &&
          !sourceStun &&
          !sourceCombatCommand &&
          !sourceStrike &&
          !sourceKnockdown &&
          active.world.deref() === sourceCombatExit.world.deref() &&
          active.actor.deref() === sourceCombatExit.actor.deref()
      const entry =
        sourceCombat?.knockdownCell === active.cell &&
        active.world.deref() === sourceCombat?.world.deref() &&
        !sourceFidget &&
        !sourceActionMotion &&
        !sourceStun &&
        !sourceDeath &&
        !sourceCombatExit &&
        !sourceCombatCommand &&
        !sourceStrike &&
        !sourceKnockdown
      check(
        (incoming &&
          active.world.deref() === incoming.world.deref() &&
          active.actor.deref() === incoming.actor.deref() &&
          (active.cell === incoming.cell || incoming.previousCell === active.cell)) ||
          exit ||
          entry,
        'active PC knockdown requires its defining writer',
      )
    }
    if (this.#pcState?.strike) {
      const active = this.#pcState.strike
      check(
        sourceStrike &&
          active.world.deref() === sourceStrike.world.deref() &&
          active.actor.deref() === sourceStrike.actor.deref() &&
          active.cell === sourceStrike.cell,
        'active PC strike requires its defining action writer',
      )
    }
    const prior = this.#pcDrafts.get(draft)
    if (prior) {
      this.#reviewPcWork(prior, 'preparing')
      if (sourceKnockdown && sourceCombatExit && prior.sourceCombatExit && !prior.sourceKnockdown) {
        const old = prior.sourceCombatExit,
          body = prior.before.knockdown
        check(
          body &&
            prior.after.knockdown === body &&
            sourceKnockdown.cell === body.cell &&
            sourceKnockdown.world.deref() === old.world.deref() &&
            sourceKnockdown.actor.deref() === old.actor.deref() &&
            sourceCombatExit.world.deref() === old.world.deref() &&
            sourceCombatExit.native.deref() === old.native.deref() &&
            sourceCombatExit.token === old.token &&
            !sourceCombat &&
            !sourceFidget &&
            !sourceActionMotion &&
            !sourceStun &&
            !sourceDeath &&
            !sourceCombatCommand &&
            !sourceStrike &&
            !prior.sourceCombat &&
            !prior.sourceFidget &&
            !prior.sourceActionMotion &&
            !prior.sourceStun &&
            !prior.sourceDeath &&
            !prior.sourceCombatCommand &&
            !prior.sourceStrike,
          'combat exit may compose only its genuine retained GetUp cleanup',
        )
        prior.sourceKnockdown = sourceKnockdown
        return prior
      }
      if (sourceKnockdown || prior.sourceKnockdown) {
        const old = prior.sourceKnockdown
        check(
          old &&
            sourceKnockdown &&
            old.world.deref() === sourceKnockdown.world.deref() &&
            old.actor.deref() === sourceKnockdown.actor.deref() &&
            old.cell === sourceKnockdown.cell,
          'PC knockdown requires its exact World/common cell',
        )
        check(
          !sourceCombat &&
            !sourceFidget &&
            !sourceActionMotion &&
            !sourceStun &&
            !sourceDeath &&
            !sourceCombatExit &&
            !sourceCombatCommand &&
            !sourceStrike &&
            !prior.sourceCombat &&
            !prior.sourceFidget &&
            !prior.sourceActionMotion &&
            !prior.sourceStun &&
            !prior.sourceDeath &&
            !prior.sourceCombatExit &&
            !prior.sourceCombatCommand &&
            !prior.sourceStrike,
          'PC knockdown cannot borrow another word family',
        )
        return prior
      }
      if (sourceStrike || prior.sourceStrike) {
        const old = prior.sourceStrike
        check(
          old &&
            sourceStrike &&
            old.world.deref() === sourceStrike.world.deref() &&
            old.actor.deref() === sourceStrike.actor.deref() &&
            old.cell === sourceStrike.cell,
          'PC strike requires its exact World/common cell',
        )
        check(
          !sourceCombat &&
            !sourceFidget &&
            !sourceActionMotion &&
            !sourceStun &&
            !sourceDeath &&
            !sourceCombatExit &&
            !sourceCombatCommand &&
            !prior.sourceCombat &&
            !prior.sourceFidget &&
            !prior.sourceActionMotion &&
            !prior.sourceStun &&
            !prior.sourceDeath &&
            !prior.sourceCombatExit &&
            !prior.sourceCombatCommand,
          'PC strike cannot borrow another word family',
        )
        return prior
      }
      if (sourceCombatCommand || prior.sourceCombatCommand) {
        const old = prior.sourceCombatCommand
        check(
          old &&
            sourceCombatCommand &&
            old.world.deref() === sourceCombatCommand.world.deref() &&
            old.actor.deref() === sourceCombatCommand.actor.deref() &&
            old.token === sourceCombatCommand.token,
          'PC combat command requires its exact World transaction',
        )
        check(
          !sourceCombat &&
            !sourceCombatExit &&
            !sourceActionMotion &&
            !sourceStun &&
            !sourceDeath &&
            !prior.sourceCombat &&
            !prior.sourceCombatExit &&
            !prior.sourceActionMotion &&
            !prior.sourceStun &&
            !prior.sourceDeath,
          'combat command cannot borrow another PC word family',
        )
        if (sourceFidget) {
          check(
            !prior.sourceFidget ||
              (prior.sourceFidget.cell === sourceFidget.cell &&
                prior.sourceFidget.world.deref() === sourceFidget.world.deref()),
            'one actual PC command idle cleanup required',
          )
          prior.sourceFidget = sourceFidget
        } else check(!prior.sourceFidget, 'PC command installs must precede idle cleanup')
        return prior
      }
      if (sourceCombatExit || prior.sourceCombatExit) {
        const old = prior.sourceCombatExit
        check(
          old &&
            sourceCombatExit &&
            old.world.deref() === sourceCombatExit.world.deref() &&
            old.native.deref() === sourceCombatExit.native.deref() &&
            old.actor.deref() === sourceCombatExit.actor.deref() &&
            old.token === sourceCombatExit.token,
          'PC combat exit composition requires its exact World transaction',
        )
        if (sourceDeath) {
          const body = prior.before.knockdown
          check(
            body &&
              prior.after.knockdown === body &&
              sourceDeath.previousCell === body.cell &&
              sourceDeath.world.deref() === old.world.deref() &&
              sourceDeath.actor.deref() === old.actor.deref() &&
              !sourceCombat &&
              !sourceFidget &&
              !sourceActionMotion &&
              !sourceStun &&
              !sourceCombatCommand &&
              !sourceStrike &&
              !sourceKnockdown &&
              !prior.sourceCombat &&
              !prior.sourceFidget &&
              !prior.sourceActionMotion &&
              !prior.sourceStun &&
              !prior.sourceDeath &&
              !prior.sourceCombatCommand &&
              !prior.sourceStrike &&
              !prior.sourceKnockdown,
            'combat exit may compose only its genuine fallen death handoff',
          )
          prior.sourceDeath = sourceDeath
          return prior
        }
        check(
          !sourceCombat &&
            !sourceActionMotion &&
            !sourceStun &&
            !prior.sourceCombat &&
            !prior.sourceActionMotion &&
            !prior.sourceStun &&
            !prior.sourceDeath,
          'combat exit cannot borrow another PC word family',
        )
        if (sourceFidget) {
          check(
            !prior.sourceFidget ||
              (prior.sourceFidget.world.deref() === sourceFidget.world.deref() &&
                prior.sourceFidget.actor.deref() === sourceFidget.actor.deref() &&
                prior.sourceFidget.cell === sourceFidget.cell),
            'one genuine exit cleanup cell required',
          )
          prior.sourceFidget = sourceFidget
        } else check(!prior.sourceFidget, 'combat-exit AID writes must precede idle cleanup')
        return prior
      }
      check(
        sourceCombat
          ? prior.sourceCombat &&
              prior.sourceCombat.world.deref() === sourceCombat.world.deref() &&
              prior.sourceCombat.native.deref() === sourceCombat.native.deref() &&
              prior.sourceCombat.actor.deref() === sourceCombat.actor.deref()
          : prior.sourceCombat === null,
        'PC combat and ordinary motion setters require separate genuine drafts',
      )
      check(
        sourceFidget
          ? prior.sourceFidget &&
              prior.sourceFidget.world.deref() === sourceFidget.world.deref() &&
              prior.sourceFidget.actor.deref() === sourceFidget.actor.deref() &&
              prior.sourceFidget.cell === sourceFidget.cell
          : prior.sourceFidget === null,
        'PC fidget and other word setters require separate genuine drafts',
      )
      check(
        sourceActionMotion
          ? prior.sourceActionMotion &&
              prior.sourceActionMotion.world.deref() === sourceActionMotion.world.deref() &&
              prior.sourceActionMotion.motion.deref() === sourceActionMotion.motion.deref() &&
              prior.sourceActionMotion.cell === sourceActionMotion.cell
          : prior.sourceActionMotion === null,
        'PC item-use and other word setters require separate genuine drafts',
      )
      check(
        sourceStun
          ? prior.sourceStun &&
              prior.sourceStun.world.deref() === sourceStun.world.deref() &&
              prior.sourceStun.actor.deref() === sourceStun.actor.deref() &&
              prior.sourceStun.cell === sourceStun.cell
          : prior.sourceStun === null,
        'PC stun and other word setters require separate genuine drafts',
      )
      check(
        sourceDeath
          ? prior.sourceDeath &&
              prior.sourceDeath.world.deref() === sourceDeath.world.deref() &&
              prior.sourceDeath.actor.deref() === sourceDeath.actor.deref() &&
              prior.sourceDeath.cell === sourceDeath.cell
          : prior.sourceDeath === null,
        'PC death and other word setters require separate genuine drafts',
      )
      return prior
    }
    check(
      !this.#pcPending && !this.#restore && !this.#restoreReservation,
      'another source AID transaction is outstanding',
    )
    const before = this.#pcState!
    check(before.revision < Number.MAX_SAFE_INTEGER, 'PC current AID revision exhausted')
    const work: PcAidDraft = {
      sourceKnockdown,
      sourceStrike,
      sourceCombatCommand,
      sourceCombatExit,
      sourceCombat,
      sourceFidget,
      sourceActionMotion,
      sourceStun,
      sourceDeath,
      token: Object.freeze({}),
      generation: this.#generation,
      before,
      after: before,
      destroyed: this.#destroyed(),
      phase: 'preparing',
      receiptApplied: false,
    }
    // Reserve BEFORE callback-bearing Resources reads. Reentry cannot steal a
    // newer prefix; only the exact active Script draft can append this one.
    this.#pcPending = work
    this.#pcDrafts.set(draft, work)
    const owner = new WeakRef(this),
      call = (operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
        const current = owner.deref()
        check(current, 'PC current AID owner expired')
        current.#pcReceipt(work, operation)
      }
    try {
      currentAidRead.call(this, o.player, draft)
      this.#reviewPcWork(work, 'preparing')
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: () => call('preflightApply'),
        apply: () => call('apply'),
        preflightRollback: () => call('preflightRollback'),
        rollback: () => call('rollback'),
        publish: () => call('publish'),
        discard: () => call('discard'),
      })
    } catch (error) {
      this.#closePcWork(work, 'discarded')
      throw error
    }
    return work
  }
  #pcReceipt(
    work: PcAidDraft,
    operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC current AID operation is nonreentrant')
    this.#pcTransitioning = true
    try {
      this.#pcReceiptStep(work, operation)
    } finally {
      this.#pcTransitioning = false
    }
  }
  #pcReceiptStep(
    work: PcAidDraft,
    operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    if (operation === 'preflightApply' || operation === 'apply') {
      this.#reviewPcWork(work, 'sealed')
      if (operation === 'apply') work.receiptApplied = true
      return
    }
    if (operation === 'preflightRollback') {
      if (work.phase === 'applied') this.#reviewPcWork(work, 'applied')
      return
    }
    if (operation === 'rollback') {
      check(work.phase !== 'applied', 'undo PC current AID through the common world participant first')
      if (work.phase !== 'published') this.#closePcWork(work, 'undone')
      return
    }
    if (operation === 'publish') {
      check(work.receiptApplied, 'PC current AID draft receipt was not applied')
      this.#reviewPcWork(work, 'applied')
      return
    }
    check(work.phase !== 'applied', 'undo PC current AID before discard')
    if (!['published', 'undone', 'discarded'].includes(work.phase)) this.#closePcWork(work, 'discarded')
  }
  /** Only a genuine PC attack callback or its separate external reverse-cleanup
   * invocation can mint this semantic word. No selected NPC event is borrowed. */
  stageSourcePcStrike(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalPcStrikeAidClaim,
      claim = read(world, this, token, draft)
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC strike word writer is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          claim.actor === o.player && claim.content === this.#pcMotionContent,
          'actual PC strike actor/content required',
        )
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        check(claim.afterWord === claim.expectedWord, 'actual PC strike transformation required')
        if (this.#destroyed()) return false
        const binding = Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), cell: claim.cell }),
          work = this.#pcWork(draft, null, null, null, null, null, null, null, binding)
        check(work.after.word === claim.beforeWord, 'PC strike word prefix changed')
        this.#reviewPcWord(
          claim.afterWord,
          undefined,
          undefined,
          undefined,
          claim.operation === 'cleanup' ? undefined : binding,
        )
        work.after = Object.freeze({
          word: claim.afterWord,
          revision: work.before.revision + 1,
          ...(claim.operation === 'cleanup' ? {} : { strike: binding }),
        })
        if (claim.operation !== 'advance') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        const closed = read(world, this, token, draft)
        check(
          closed.cell === claim.cell &&
            closed.beforeWord === claim.beforeWord &&
            closed.afterWord === claim.afterWord &&
            closed.operation === claim.operation,
          'PC strike claim changed',
        )
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  sourcePcStrikeWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    const work = this.#pcDrafts.get(draft),
      binding = work?.sourceStrike
    if (!work || !binding) return undefined
    check(binding.world.deref() === world && binding.actor.deref() === this.#scope().player, 'foreign PC strike Work')
    check(work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied', 'PC strike Work retired')
    this.#reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
  }
  sourcePcStrikeFrame(actor: AuthorityEntity, current: number) {
    this.#reviewPcLights()
    const o = this.#scope(),
      state = this.#pcState!
    check(
      actor === o.player &&
        (!this.#pcPending || (this.#pcPending.phase === 'applied' && this.#pcPending.after === state)) &&
        current === state.word,
      'actual committed or applied PC strike projection required',
    )
    if (!state.strike) return undefined
    this.#reviewPcWord(current, undefined, undefined, undefined, state.strike)
    const animation = (current >>> 6) & 31
    check(animation === 0 || animation === 20 || animation === 21, 'actual PC strike animation required')
    const dagger = (current & 15) === 2
    // AttackLow has the same original asset as Attack for the dagger.
    return Object.freeze({
      frame: (current >>> 14) & 31,
      weapon: dagger ? (2 as const) : (1 as const),
      animation:
        animation === 0
          ? ('Stand' as const)
          : dagger || animation === 20
            ? ('Attack' as const)
            : ('AttackLow' as const),
    })
  }
  /** Native42E9B0/502930/502C40 +43EB30, selected PC Stand.
   * No raw-word input: standing animation0/frame0 and body/equipment come from
   * the authentic current PC word. Direct setter invalidates even an equal word.
   * 43F710's post-set tail exits for PC type15 before portal-only delegates. */
  stagePcStandDirection(direction: number, draft: ScriptTransactionDraft): boolean {
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC current AID operation is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          this.#pcState && !this.#pcState.fidget && !this.#pcState.stun && !this.#pcState.death,
          'retire active PC fidget through its Source owner before direction changes',
        )
        check(Number.isSafeInteger(direction) && direction >= 0 && direction <= 7, 'native PC direction0..7 required')
        if (this.#destroyed()) return false
        const work = this.#pcWork(draft)
        // Family2 rotation is bits11..13; native standing frame0/animation0.
        const word = (0x28000000 | (work.before.word & 1) | (direction << 11)) >>> 0
        this.#reviewPcWord(word)
        work.after = Object.freeze({ word, revision: work.before.revision + 1 })
        invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  /** Native ordinary critter semantic setters. Body stays source-bound and
   * weapon selection stays with the current word; animation/frame are bounded
   * by this world's actual ART, including its verified visual fallback.
   * This is a host operation, not raw-word or clip-shaped DTO authority. */
  stagePcMotionFrame(
    content: OriginalPcMotionContent,
    gait: 'walk' | 'run',
    direction: number,
    frame: number,
    draft: ScriptTransactionDraft,
  ): boolean {
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC current AID operation is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          this.#pcState && !this.#pcState.fidget && !this.#pcState.stun && !this.#pcState.death,
          'retire active PC fidget through its Source owner before motion',
        )
        check(content === this.#pcMotionContent, 'PC motion content is not bound')
        assertOriginalPcMotionContentBindings(content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        check(
          (gait === 'walk' || gait === 'run') && Number.isSafeInteger(direction) && direction >= 0 && direction <= 7,
          'native PC gait/direction required',
        )
        const clip = readOriginalPcMotionClip(content, gait, (this.#pcState.word & 1) as 0 | 1)
        check(
          Number.isSafeInteger(frame) && frame >= 0 && frame < clip.motions[direction]!.length,
          'PC frame exceeds genuine source clip',
        )
        if (this.#destroyed()) return false
        const work = this.#pcWork(draft),
          word =
            (0x28000000 |
              (work.before.word & 1) |
              ((gait === 'walk' ? 1 : 6) << 6) |
              (direction << 11) |
              (frame << 14)) >>>
            0
        this.#reviewPcWord(word)
        work.after = Object.freeze({ word, revision: work.before.revision + 1 })
        invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  /** Actual common61 invocation only.43F7F0's raw store performs no semantic
   * invalidation; its offset/frame tails arrive as distinct scoped operations. */
  stagePcActionWord(
    motion: import('./AuthorityOriginalPcMotion').default,
    world: AuthorityOriginalSpellWorld,
    token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
  ): boolean {
    const claim = (
      require('./AuthorityOriginalPcMotion') as typeof import('./AuthorityOriginalPcMotion')
    ).readAuthorityOriginalPcActionWordClaim(motion, world, this, token, draft)
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC item-use word write is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        claim.review()
        this.#reviewPcLights()
        check(
          this.#pcState &&
            !this.#pcState.fidget &&
            !this.#pcState.stun &&
            !this.#pcState.death &&
            claim.content === this.#pcMotionContent,
          'actual PC item-use clip owner required',
        )
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        if (this.#destroyed()) return false
        const work = this.#pcWork(
            draft,
            null,
            null,
            Object.freeze({ world: new WeakRef(world), motion: new WeakRef(motion), cell: claim.cell.key }),
          ),
          word = claim.word
        check(work.after.word === claim.previousWord, 'PC item-use word prefix changed')
        if (claim.operation === 'raw-frame' || claim.operation === 'semantic') {
          const actionMotion = ((word >>> 6) & 31) === 13 ? work.sourceActionMotion! : undefined
          check(!actionMotion || claim.vault, 'only the actual Vault callback can install Vault artwork')
          this.#reviewPcWord(word, undefined, undefined, undefined, undefined, undefined, actionMotion)
          if (claim.operation === 'raw-frame') {
            const prior = claim.previousWord,
              kind = (prior >>> 6) & 31
            check(kind === 1 || kind === 6 || (kind === 13 && claim.vault), 'actual PC raw movement gait required')
            const count =
                kind === 13
                  ? readOriginalPcVaultArt(claim.content, prior).framesPerRotation
                  : readOriginalPcMotionClip(claim.content, kind === 1 ? 'walk' : 'run', (prior & 1) as 0 | 1).motions[
                      (prior >>> 11) & 7
                    ]!.length,
              next = (((prior >>> 14) & 31) + 1) % count
            check(word === ((prior & ~0x7c000) | (next << 14)) >>> 0, 'PC raw frame must follow its genuine clip')
          }
          work.after = Object.freeze({
            word,
            revision: work.before.revision + 1,
            ...(actionMotion ? { actionMotion } : {}),
          })
          if (claim.operation === 'semantic') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        } else {
          check(word === work.after.word, 'PC frame invalidation must follow its actual word')
          if (claim.operation === 'position-sync')
            synchronizedPositionLights.call(o.pcCurrentAid!.lights, o.player, draft)
          else if (claim.operation === 'offset-invalidate' || claim.operation === 'position-invalidate')
            invalidatePosition.call(o.pcCurrentAid!.lights, o.player, draft)
          else {
            check(claim.operation === 'frame-invalidate', 'actual PC native invalidation required')
            invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
          }
        }
        claim.review()
        this.#reviewPcWork(work, 'preparing')
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  /** Only the defining Source World can lend this transient semantic write
   * claim. Content, a raw word or an unrelated gait draft is not permission. */
  stageSourcePcCombatStand(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ): boolean {
    const claim = sourcePcWriteClaim(world, this, native, token, draft)
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC combat writer is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(claim.content === this.#pcMotionContent, 'actual bound PC combat content required')
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        const body = this.#pcState?.knockdown
        if (claim.knockdownCell) {
          check(
            body &&
              body.cell === claim.knockdownCell &&
              body.world.deref() === world &&
              body.actor.deref() === o.player,
            'combat entry requires its actual retained GetUp binding',
          )
          readOriginalPcKnockdownArt(claim.content, claim.afterWord)
        } else readOriginalPcCombatStandArt(claim.content, claim.afterWord)
        if (this.#destroyed()) return false
        const work = this.#pcWork(
          draft,
          Object.freeze({
            world: new WeakRef(world),
            native: new WeakRef(native),
            actor: new WeakRef(claim.actor),
            ...(claim.knockdownCell ? { knockdownCell: claim.knockdownCell } : {}),
          }),
        )
        check(
          work.after.word === claim.beforeWord && claim.afterWord === ((claim.beforeWord & ~15) | 1) >>> 0,
          'PC combat semantic write prefix changed',
        )
        this.#reviewPcWord(
          claim.afterWord,
          undefined,
          undefined,
          undefined,
          undefined,
          claim.knockdownCell ? body : undefined,
        )
        work.after = Object.freeze({
          word: claim.afterWord,
          revision: work.before.revision + 1,
          ...(claim.knockdownCell ? { knockdown: body } : {}),
        })
        invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  /** Only the actual4B3F80 invocation may install its ordered exit words.
   * It may subsequently compose its real goal2 cleanup in this same receipt. */
  stageSourcePcCombatExit(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    token: object,
    draft: ScriptTransactionDraft,
  ): boolean {
    const claim = (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcCombatExitAidClaim(world, this, native, token, draft)
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC combat exit writer is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          claim.actor === o.player && claim.content === this.#pcMotionContent,
          'actual PC exit content and actor required',
        )
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        const body = this.#pcState?.knockdown
        if (claim.knockdownCell) {
          check(
            body &&
              body.cell === claim.knockdownCell &&
              body.world.deref() === world &&
              body.actor.deref() === o.player,
            'fallen combat exit requires the actual private62 binding',
          )
          readOriginalPcKnockdownArt(claim.content, claim.afterWord)
        } else readOriginalPcUnarmedStandArt(claim.content, claim.afterWord)
        if (this.#destroyed()) return false
        const work = this.#pcWork(
          draft,
          null,
          null,
          null,
          null,
          null,
          Object.freeze({
            world: new WeakRef(world),
            native: new WeakRef(native),
            actor: new WeakRef(o.player),
            token,
          }),
        )
        check(
          work.after.word === claim.beforeWord && claim.afterWord === claim.expectedWord,
          'canonical PC exit word prefix differs',
        )
        this.#reviewPcWord(
          claim.afterWord,
          undefined,
          undefined,
          undefined,
          undefined,
          claim.knockdownCell ? body : undefined,
        )
        work.after = Object.freeze({
          word: claim.afterWord,
          revision: work.before.revision + 1,
          ...(claim.knockdownCell ? { knockdown: body } : {}),
        })
        invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  /** The World owns this actual player command. No NPC Native, raw AID or
   * caller-supplied inventory answer can authorize its two native installs. */
  stageSourcePcCombatCommand(
    world: AuthorityOriginalSpellWorld,
    token: object,
    draft: ScriptTransactionDraft,
  ): boolean {
    const routes = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      claim = routes.readAuthorityOriginalPcCombatCommandAidClaim(world, this, token, draft)
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC combat command writer is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          claim.actor === o.player && claim.content === this.#pcMotionContent,
          'actual bound PC command actor/content required',
        )
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        if (claim.enabled) readOriginalPcCombatStandArt(claim.content, claim.afterWord)
        else readOriginalPcUnarmedStandArt(claim.content, claim.afterWord)
        if (this.#destroyed()) return false
        const source = Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), token }),
          work = this.#pcWork(draft, null, null, null, null, null, null, source)
        check(work.after.word === claim.beforeWord, 'PC command word prefix changed')
        this.#reviewPcWord(claim.afterWord, work.after.fidget)
        work.after = Object.freeze({ ...work.after, word: claim.afterWord, revision: work.before.revision + 1 })
        invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        const closed = routes.readAuthorityOriginalPcCombatCommandAidClaim(world, this, token, draft)
        check(
          closed.beforeWord === claim.beforeWord &&
            closed.afterWord === claim.afterWord &&
            closed.enabled === claim.enabled,
          'PC combat command claim changed',
        )
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  sourcePcCombatCommandWork(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): Readonly<{ beforeWord: number; afterWord: number; cell: object }> | undefined {
    const work = this.#pcDrafts.get(draft),
      source = work?.sourceCombatCommand
    if (!work || !source) return undefined
    check(
      source.world.deref() === world && source.actor.deref() === this.#scope().player,
      'foreign PC combat command Work',
    )
    ;(
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).assertAuthorityOriginalPcCombatCommandBinding(world, this, source.token, draft)
    check(
      work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied',
      'PC combat command Work retired',
    )
    this.#reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: source.token })
  }
  sourcePcCombatExitWork(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): Readonly<{ beforeWord: number; afterWord: number; cell: object }> | undefined {
    const work = this.#pcDrafts.get(draft),
      binding = work?.sourceCombatExit
    if (!work || !binding) return undefined
    const native = binding.native.deref()
    check(
      native && binding.world.deref() === world && binding.actor.deref() === this.#scope().player,
      'foreign PC combat exit Work',
    )
    ;(
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).assertAuthorityOriginalPcCombatExitBinding(world, this, native, binding.token, draft)
    check(
      work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied',
      'PC combat exit Work retired',
    )
    this.#reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.token })
  }
  /** Read-only committed body during this exact exit. Ordinary Native reads
   * remain quarantined while its two word installs are pending. */
  nativePcCombatExitBody(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    token: object,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.#scope(),
      work = this.#pcDrafts.get(draft),
      state = this.#pcState
    ;(
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).assertAuthorityOriginalPcCombatExitBinding(world, this, native, token, draft)
    check(state && !this.#restore && !this.#restoreReservation, 'actual committed combat-exit body required')
    if (work) {
      const binding = work.sourceCombatExit
      check(
        binding &&
          binding.world.deref() === world &&
          binding.native.deref() === native &&
          binding.token === token &&
          work.before === state,
        'actual same-exit pending word required',
      )
      this.#reviewPcWork(work, 'preparing')
    } else check(!this.#pcPending, 'combat exit cannot read another pending body')
    const body = state.knockdown
    check(
      body && body.world.deref() === world && body.actor.deref() === o.player,
      'combat exit requires its actual retained knockdown body',
    )
    this.#reviewPcWord(state.word, state.fidget, state.stun, state.death, state.strike, body, state.actionMotion)
    return Object.freeze({ word: state.word, knockdownCell: body.cell, prone: body.prone ?? null })
  }
  #sourcePcWork(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    native?: AuthorityOriginalAttackNative,
  ): PcAidDraft | undefined {
    const work = this.#pcDrafts.get(draft),
      source = work?.sourceCombat
    if (!work || !source) return undefined
    const actual = source.native.deref(),
      actor = source.actor.deref(),
      binding = actor ? (npcMotionGet.call(this.#attackNatives, actor) as AttackNativeBinding | undefined) : undefined
    check(
      source.world.deref() === world &&
        actual &&
        (!native || actual === native) &&
        binding &&
        binding.owner === actual &&
        binding.world === world,
      'PC combat work lost its actual Native/World binding',
    )
    check(
      work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied',
      'PC combat work is retired',
    )
    this.#reviewPcWork(work, work.phase)
    return work
  }
  sourcePcCombatWork(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    draft: ScriptTransactionDraft,
  ): Readonly<{ beforeWord: number; afterWord: number }> | undefined {
    const work = this.#sourcePcWork(world, draft, native)
    return work ? Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word }) : undefined
  }
  /**43EB30 reached by actual PC goal2 begin. This semantic reset obtains its
   * word from the defining World/current callback; no raw caller word or NPC
   * mutation capability is accepted. Equal-word installation still invalidates. */
  stageSourcePcFidgetReset(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    return this.#stagePcFidget(world, token, draft, 'reset')
  }
  stageSourcePcFidgetAdvance(
    world: AuthorityOriginalSpellWorld,
    token: object,
    draft: ScriptTransactionDraft,
  ): boolean {
    return this.#stagePcFidget(world, token, draft, 'advance')
  }
  stageSourcePcFidgetCleanup(
    world: AuthorityOriginalSpellWorld,
    token: object,
    draft: ScriptTransactionDraft,
  ): boolean {
    return this.#stagePcFidget(world, token, draft, 'cleanup')
  }
  #stagePcFidget(
    world: AuthorityOriginalSpellWorld,
    token: object,
    draft: ScriptTransactionDraft,
    operation: 'reset' | 'advance' | 'cleanup',
  ): boolean {
    const claim = sourcePcFidgetClaim(world, this, token, draft)
    check(claim.operation === operation, 'actual PC fidget operation required')
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC fidget writer is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          claim.actor === o.player && claim.content === this.#pcMotionContent,
          'actual PC fidget player/content required',
        )
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        if (claim.combatExit || claim.combatCommand) {
          check(operation === 'cleanup', 'only original cleanup joins combat exit')
          readOriginalPcUnarmedStandArt(claim.content, claim.afterWord)
        } else readOriginalPcCombatStandArt(claim.content, claim.afterWord)
        check(
          claim.operation !== 'advance'
            ? claim.afterWord === (claim.beforeWord & ~0x7c000) >>> 0
            : claim.afterWord ===
                ((claim.beforeWord & ~0x7c000) |
                  (((((claim.beforeWord >>> 14) & 31) + 1) %
                    readOriginalPcCombatStandArt(claim.content, claim.beforeWord).framesPerRotation) <<
                    14)) >>>
                  0,
          'fidget semantic frame must preserve body/equipment/rotation',
        )
        if (this.#destroyed()) return false
        const command = claim.combatCommand ? this.#pcDrafts.get(draft)?.sourceCombatCommand : null
        check(
          !claim.combatCommand ||
            (command && command.world.deref() === world && command.token === claim.combatCommand.token),
          'actual PC combat command cleanup required',
        )
        const work = this.#pcWork(
          draft,
          null,
          Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), cell: claim.cell }),
          null,
          null,
          null,
          claim.combatExit
            ? Object.freeze({
                world: new WeakRef(world),
                native: new WeakRef(claim.combatExit.native),
                actor: new WeakRef(o.player),
                token: claim.combatExit.token,
              })
            : null,
          command ?? null,
        )
        check(work.after.word === claim.beforeWord, 'PC fidget reset prefix changed')
        this.#reviewPcWord(claim.afterWord, operation === 'cleanup' ? undefined : work.sourceFidget!)
        work.after = Object.freeze({
          word: claim.afterWord,
          revision: work.before.revision + 1,
          ...(operation === 'cleanup' ? {} : { fidget: work.sourceFidget! }),
        })
        if (operation !== 'advance') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        const closed = sourcePcFidgetClaim(world, this, token, draft)
        check(
          closed.operation === claim.operation &&
            closed.cell === claim.cell &&
            closed.beforeWord === claim.beforeWord &&
            closed.afterWord === claim.afterWord,
          'PC fidget writer claim changed',
        )
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  /** Selected62/63 only. Neither death ART admission nor a copied cell grants writes. */
  stageSourcePcKnockdown(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalPcKnockdownAidClaim,
      claim = read(world, this, token, draft)
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC knockdown writer is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          claim.actor === o.player && claim.content === this.#pcMotionContent,
          'actual PC knockdown player/content required',
        )
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        check(claim.afterWord === claim.expectedWord, 'actual semantic PC knockdown word required')
        if (this.#destroyed()) return false
        const exit = claim.combatExit ? this.#pcDrafts.get(draft)?.sourceCombatExit : null
        check(
          !claim.combatExit ||
            (claim.operation === 'cleanup' &&
              exit &&
              exit.world.deref() === world &&
              exit.native.deref() === claim.combatExit.native &&
              exit.token === claim.combatExit.token),
          'actual same-exit GetUp cleanup required',
        )
        const binding = Object.freeze({
            world: new WeakRef(world),
            actor: new WeakRef(o.player),
            cell: claim.cell,
            ...(claim.operation === 'prone' ? { prone: claim.origin } : {}),
            ...(claim.operation === 'handoff' ? { previousCell: claim.previousCell! } : {}),
          }),
          work = this.#pcWork(draft, null, null, null, null, null, exit ?? null, null, null, binding)
        check(work.after.word === claim.beforeWord, 'PC knockdown AID prefix changed')
        const active = claim.operation === 'cleanup' ? undefined : binding
        this.#reviewPcWord(claim.afterWord, undefined, undefined, undefined, undefined, active)
        work.after = Object.freeze({
          word: claim.afterWord,
          revision: work.before.revision + 1,
          ...(active ? { knockdown: active } : {}),
        })
        if (claim.operation !== 'advance' && claim.operation !== 'prone' && claim.operation !== 'handoff')
          invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        const closed = read(world, this, token, draft)
        check(
          closed.cell === claim.cell &&
            closed.beforeWord === claim.beforeWord &&
            closed.afterWord === claim.afterWord &&
            closed.operation === claim.operation,
          'PC knockdown claim changed',
        )
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  sourcePcKnockdownWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    const work = this.#pcDrafts.get(draft),
      binding = work?.sourceKnockdown
    if (!work || !binding) return undefined
    check(
      binding.world.deref() === world && binding.actor.deref() === this.#scope().player,
      'foreign PC knockdown Work',
    )
    check(
      work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied',
      'PC knockdown Work retired',
    )
    this.#reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
  }
  sourcePcKnockdownFrame(actor: AuthorityEntity, current: number) {
    this.#reviewPcLights()
    const o = this.#scope(),
      state = this.#pcState!
    check(
      actor === o.player &&
        (!this.#pcPending || (this.#pcPending.phase === 'applied' && this.#pcPending.after === state)) &&
        current === state.word,
      'actual committed or applied PC knockdown projection required',
    )
    if (!state.knockdown) return undefined
    this.#reviewPcWord(current, undefined, undefined, undefined, undefined, state.knockdown)
    return Object.freeze({
      frame: (current >>> 14) & 31,
      weapon: 0 as const,
      animation: ((current >>> 6) & 31) === 7 ? ('FallDown' as const) : ('GetUp' as const),
    })
  }
  /** Only the actual selected goal57 can reset, advance or clean up its AID.
   * Each write retains a distinct stun binding; ordinary movement cannot borrow
   * the captured asset or a copied cell token as permission. */
  stageSourcePcStun(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalPcStunAidClaim,
      claim = read(world, this, token, draft)
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC stun writer is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          claim.actor === o.player && claim.content === this.#pcMotionContent,
          'actual PC stun player/content required',
        )
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        if (claim.operation === 'cleanup')
          check(claim.afterWord === (claim.beforeWord & ~0x7c7c0) >>> 0, 'PC stun cleanup must select Stand/frame0')
        else {
          readOriginalPcStunArt(claim.content, claim.afterWord)
          check(
            claim.operation === 'begin'
              ? claim.afterWord === ((claim.beforeWord & ~0x7c7c0) | (23 << 6)) >>> 0
              : claim.afterWord ===
                  ((claim.beforeWord & ~0x7c000) | ((((claim.beforeWord >>> 14) & 31) + 1) << 14)) >>> 0,
            'PC stun semantic frame differs',
          )
        }
        if (this.#destroyed()) return false
        const binding = Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), cell: claim.cell }),
          work = this.#pcWork(draft, null, null, null, binding)
        check(work.after.word === claim.beforeWord, 'PC stun AID prefix changed')
        const active = claim.operation === 'cleanup' ? undefined : work.sourceStun!
        this.#reviewPcWord(claim.afterWord, undefined, active)
        work.after = Object.freeze({
          word: claim.afterWord,
          revision: work.before.revision + 1,
          ...(active ? { stun: active } : {}),
        })
        if (claim.operation !== 'advance') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        const closed = read(world, this, token, draft)
        check(
          closed.operation === claim.operation &&
            closed.cell === claim.cell &&
            closed.beforeWord === claim.beforeWord &&
            closed.afterWord === claim.afterWord,
          'PC stun claim changed',
        )
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  /** The actual default-death constructor may adopt the unchanged fallen
   * body after retiring its old62 allocation. This is not an ART selection. */
  stageSourcePcDeathHandoff(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalPcDeathHandoffClaim,
      claim = read(world, this, token, draft)
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC death handoff is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          claim.actor === o.player && claim.content === this.#pcMotionContent,
          'actual inherited death body required',
        )
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        readOriginalPcKnockdownArt(claim.content, claim.word)
        readOriginalPcDeathArt(claim.content, claim.word)
        const old = this.#pcState?.knockdown,
          prior = this.#pcDrafts.get(draft),
          exit = claim.combatExit,
          source = prior?.sourceCombatExit
        const exited = !!(
          exit &&
          source &&
          source.world.deref() === world &&
          source.native.deref() === exit.native &&
          source.token === exit.token &&
          prior!.before === this.#pcState &&
          prior!.after.knockdown === old &&
          prior!.after.word === claim.word
        )
        check(
          old &&
            old.cell === claim.previousCell &&
            old.actor.deref() === o.player &&
            old.world.deref() === world &&
            (this.#pcState!.word === claim.word || exited),
          'actual previous FallDown binding required',
        )
        if (this.#destroyed()) return false
        const binding = Object.freeze({
            world: new WeakRef(world),
            actor: new WeakRef(o.player),
            cell: claim.cell,
            previousCell: claim.previousCell,
          }),
          work = this.#pcWork(draft, null, null, null, null, binding, exited ? source! : null)
        check(work.after.word === claim.word, 'fallen death word changed')
        work.after = Object.freeze({ word: claim.word, revision: work.before.revision + 1, death: binding })
        this.#reviewPcWork(work, 'preparing')
        const closed = read(world, this, token, draft)
        check(
          closed.cell === claim.cell && closed.previousCell === claim.previousCell && closed.word === claim.word,
          'fallen death claim expired',
        )
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  /** Only the genuine selected death31 callback can install its ART. The
   * retained private binding also owns the final pose after the slot is freed. */
  stageSourcePcDeath(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalPcDeathAidClaim,
      claim = read(world, this, token, draft)
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC death writer is nonreentrant')
    this.#pcTransitioning = true
    try {
      const o = this.#scope()
      assertDraft.call(o.scripts.engine, draft)
      return draft.guard(() => {
        this.#reviewPcLights()
        check(
          claim.actor === o.player && claim.content === this.#pcMotionContent,
          'actual PC death player/content required',
        )
        assertOriginalPcMotionContentBindings(claim.content, {
          manager: o.manager,
          map: o.map,
          player: o.player,
          currentAid: this,
        })
        readOriginalPcDeathArt(claim.content, claim.afterWord)
        check(claim.afterWord === claim.expectedWord, 'actual semantic death word required')
        if (this.#destroyed()) return false
        const binding = Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), cell: claim.cell }),
          work = this.#pcWork(draft, null, null, null, null, binding)
        check(work.after.word === claim.beforeWord, 'PC death AID prefix changed')
        this.#reviewPcWord(claim.afterWord, undefined, undefined, work.sourceDeath!)
        work.after = Object.freeze({
          word: claim.afterWord,
          revision: work.before.revision + 1,
          death: work.sourceDeath!,
        })
        if (claim.operation !== 'advance') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        this.#reviewPcWork(work, 'preparing')
        const closed = read(world, this, token, draft)
        check(
          closed.operation === claim.operation &&
            closed.cell === claim.cell &&
            closed.beforeWord === claim.beforeWord &&
            closed.afterWord === claim.afterWord &&
            closed.expectedWord === claim.expectedWord,
          'PC death claim changed',
        )
        return true
      })
    } finally {
      this.#pcTransitioning = false
    }
  }
  sourcePcDeathFrame(actor: AuthorityEntity, current: number) {
    this.#reviewPcLights()
    const o = this.#scope(),
      state = this.#pcState!
    check(
      actor === o.player &&
        (!this.#pcPending || (this.#pcPending.phase === 'applied' && this.#pcPending.after === state)) &&
        current === state.word,
      'actual committed or applied PC death projection required',
    )
    if (!state.death) return undefined
    this.#reviewPcWord(current, undefined, undefined, state.death)
    const names = { 7: 'FallDown', 17: 'Decapitation', 18: 'BlownOut', 19: 'SeveredLeg' } as const,
      animation = (current >>> 6) & 31
    check(
      animation === 7 || animation === 17 || animation === 18 || animation === 19,
      'actual PC death animation required',
    )
    const corpse = actor.base.flags.has('Flat') && actor.base.flags.has('NoBlock')
    if (corpse)
      check(
        (require('./AuthorityResources') as typeof import('./AuthorityResources')).readAuthorityResourceOriginalPcDeath(
          o.resources,
          actor,
        ).outcome === 'completed',
        'corpse projection requires its actual completed death kernel',
      )
    return Object.freeze({
      frame: (current >>> 14) & 31,
      weapon: 0 as const,
      animation: names[animation],
      ...(corpse ? { corpse: true as const } : {}),
    })
  }
  sourcePcDeathWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    const work = this.#pcDrafts.get(draft),
      binding = work?.sourceDeath
    if (!work || !binding) return undefined
    check(binding.world.deref() === world && binding.actor.deref() === this.#scope().player, 'foreign PC death Work')
    check(work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied', 'PC death Work retired')
    this.#reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
  }
  sourcePcStunFrame(actor: AuthorityEntity, current: number): Readonly<{ frame: number; weapon: 1 }> | undefined {
    this.#reviewPcLights()
    const o = this.#scope(),
      state = this.#pcState!
    check(
      actor === o.player &&
        (!this.#pcPending || (this.#pcPending.phase === 'applied' && this.#pcPending.after === state)) &&
        current === state.word,
      'actual committed or applied PC stun projection required',
    )
    if (((current >>> 6) & 31) !== 23) return undefined
    this.#reviewPcWord(current, undefined, state.stun)
    return Object.freeze({ frame: (current >>> 14) & 31, weapon: 1 })
  }
  sourcePcStunWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    const work = this.#pcDrafts.get(draft),
      binding = work?.sourceStun
    if (!work || !binding) return undefined
    check(binding.world.deref() === world && binding.actor.deref() === this.#scope().player, 'foreign PC stun Work')
    check(work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied', 'PC stun Work retired')
    this.#reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
  }
  /** Committed, privately authored Stand projection. Numeric frame admission
   * alone is never a write grant; nonzero words retain their fidget owner. */
  sourcePcStandFrame(actor: AuthorityEntity, current: number): Readonly<{ frame: number; weapon: 1 }> | undefined {
    this.#reviewPcLights()
    const o = this.#scope(),
      state = this.#pcState!
    // Applied canonical state is observable before publication (and may undo).
    // Preparing/sealed candidates remain hidden behind their private draft.
    check(
      actor === o.player &&
        (!this.#pcPending || (this.#pcPending.phase === 'applied' && this.#pcPending.after === state)) &&
        current === state.word,
      'actual committed or applied PC Stand projection required',
    )
    if ((current & 1) === 0 || ((current >>> 6) & 31) !== 0) return undefined
    this.#reviewPcWord(current, state.fidget)
    return Object.freeze({ frame: (current >>> 14) & 31, weapon: 1 })
  }
  sourcePcFidgetWork(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): Readonly<{ beforeWord: number; afterWord: number; cell: object }> | undefined {
    const work = this.#pcDrafts.get(draft),
      binding = work?.sourceFidget
    if (!work || !binding) return undefined
    check(binding.world.deref() === world && binding.actor.deref() === this.#scope().player, 'foreign PC fidget Work')
    check(work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied', 'PC fidget Work retired')
    this.#reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
  }
  /** Consumed Source reads may follow only this exact owner-authored transition.
   * Ordinary direction/motion writes still invalidate the original read. */
  acceptsSourcePcCombatRead(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const exit = this.sourcePcCombatExitWork(world, draft)
    if (exit) return observed === exit.beforeWord && current === exit.afterWord
    const work = this.#sourcePcWork(world, draft)
    return !!(work && work.phase === 'preparing' && observed === work.before.word && current === work.after.word)
  }
  /** The revoked draft is only an opaque private key; no public method runs. */
  hasPcCurrentAidOperations(draft: ScriptTransactionDraft): boolean {
    this.#review()
    const work = this.#pcDrafts.get(draft)
    if (!work) return false
    this.#reviewPcWork(work, 'preparing')
    return true
  }
  preparePcCurrentAidFinalizedWorld(draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves | undefined {
    const work = this.#pcDrafts.get(draft)
    if (!work) return undefined
    this.#reviewPcWork(work, 'preparing')
    work.phase = 'sealed'
    const owner = new WeakRef(this),
      step = (operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
        const current = owner.deref()
        check(current, 'PC current AID owner expired')
        current.#pcWorld(work, operation)
      }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #pcWorld(
    work: PcAidDraft,
    operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    check(!this.#pcTransitioning && !this.#restoreTransitioning, 'PC current AID operation is nonreentrant')
    this.#pcTransitioning = true
    try {
      if (operation === 'preflightApply' || operation === 'apply') {
        this.#reviewPcWork(work, 'sealed')
        if (operation === 'apply') {
          check(work.receiptApplied, 'PC current AID requires its genuine draft receipt')
          this.#pcState = work.after
          work.phase = 'applied'
        }
        return
      }
      if (operation === 'preflightRollback') {
        if (work.phase === 'applied') this.#reviewPcWork(work, 'applied')
        return
      }
      if (operation === 'rollback') {
        check(work.phase === 'sealed' || work.phase === 'applied', 'PC current AID undo is terminal')
        if (work.phase === 'applied') {
          this.#reviewPcWork(work, 'applied')
          this.#pcState = work.before
        }
        this.#closePcWork(work, 'undone')
        return
      }
      if (operation === 'publish') {
        this.#reviewPcWork(work, 'applied')
        this.#closePcWork(work, 'published')
        return
      }
      if (['published', 'undone', 'discarded'].includes(work.phase)) return
      check(work.phase !== 'applied', 'undo PC current AID before release')
      this.#closePcWork(work, 'discarded')
    } finally {
      this.#pcTransitioning = false
    }
  }
  pcCurrentAidSnapshot(): OriginalPcCurrentAidSnapshot {
    this.#reviewPcLights()
    check(
      this.#pcState &&
        !this.#pcState.death &&
        !this.#pcState.actionMotion &&
        !this.#pcPending &&
        !this.#restore &&
        !this.#restoreReservation,
      'quiescent enabled PC current AID snapshot required; death/Vault state requires its own serialization',
    )
    return readOriginalPcCurrentAidSnapshot({
      version: 1,
      profile: 'selected-source-pc16086-current-aid-v1',
      sourcePath: '16086.json',
      sourceAid: 0x28002000,
      currentAid: this.#pcState.word,
      revision: this.#pcState.revision,
    })
  }
  sourcePcStationaryState(world: AuthorityOriginalSpellWorld) {
    const o = this.#scope(),
      actual = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcCombatInputOwners(world)
    check(
      actual.currentAid === this && actual.player === o.player,
      'actual standalone PC stationary word owner required',
    )
    this.#reviewPcLights()
    const s = this.#pcState
    check(
      s &&
        !this.#pcPending &&
        !this.#restore &&
        !this.#restoreReservation &&
        !s.death &&
        !s.stun &&
        !s.strike &&
        !s.knockdown &&
        !s.actionMotion,
      'quiescent standing PC word required',
    )
    if (s.fidget)
      check(s.fidget.world.deref() === world && s.fidget.actor.deref() === o.player, 'PC idle belongs to another World')
    this.#reviewPcWord(s.word, s.fidget)
    return Object.freeze({ word: s.word, revision: s.revision, fidgetKey: s.fidget?.cell ?? null })
  }
  /** Read the real standalone player's fatigue body; this grants no writer. */
  sourcePcFatigueAidState(world: AuthorityOriginalSpellWorld) {
    const o = this.#scope(),
      actual = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcCombatInputOwners(world)
    check(actual.currentAid === this && actual.player === o.player, 'actual standalone PC fatigue body required')
    this.#reviewPcLights()
    const s = this.#pcState
    check(
      s &&
        !this.#pcPending &&
        !this.#restore &&
        !this.#restoreReservation &&
        !s.death &&
        !s.stun &&
        !s.strike &&
        !s.actionMotion,
      'quiescent PC fatigue body required',
    )
    if (s.fidget)
      check(
        s.fidget.world.deref() === world && s.fidget.actor.deref() === o.player,
        'PC fatigue idle belongs to another World',
      )
    if (s.knockdown)
      check(
        s.knockdown.world.deref() === world && s.knockdown.actor.deref() === o.player,
        'PC fatigue body belongs to another World',
      )
    this.#reviewPcWord(s.word, s.fidget, undefined, undefined, undefined, s.knockdown)
    return Object.freeze({ word: s.word, knockdownCell: s.knockdown?.cell ?? null, prone: s.knockdown?.prone ?? null })
  }
  nativePcAidState(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
    const o = this.#scope()
    let binding: AttackNativeBinding | undefined
    npcMotionEach.call(this.#attackNatives, (row: AttackNativeBinding) => {
      if (row.world === world && row.owner === native) binding = row
    })
    check(binding, 'actual private Native/current AID pairing required')
    attackBinding(world, native, this, binding.actor, binding.references)
    this.#reviewPcLights()
    const state = this.#pcState
    check(
      state && !this.#pcPending && !this.#restore && !this.#restoreReservation,
      'quiescent native PC current AID required',
    )
    if (state.death)
      check(
        state.death.world.deref() === world && state.death.actor.deref() === o.player,
        'native PC death belongs to another World',
      )
    if (state.stun)
      check(
        state.stun.world.deref() === world && state.stun.actor.deref() === o.player,
        'native PC stun belongs to another World',
      )
    if (state.fidget)
      check(
        state.fidget.world.deref() === world && state.fidget.actor.deref() === o.player,
        'native PC fidget belongs to another World',
      )
    if (state.knockdown)
      check(
        state.knockdown.world.deref() === world && state.knockdown.actor.deref() === o.player,
        'native PC knockdown belongs to another World',
      )
    if (state.strike)
      check(
        state.strike.world.deref() === world && state.strike.actor.deref() === o.player,
        'native PC strike belongs to another World',
      )
    if (state.actionMotion) {
      const owners = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalAttackPlanningOwners(world, native)
      check(
        state.actionMotion.world.deref() === world && state.actionMotion.motion.deref() === owners.pcMotion,
        'native PC Vault belongs to another motion owner',
      )
    }
    return Object.freeze({
      word: state.word,
      revision: state.revision,
      fidgetCell: state.fidget?.cell ?? null,
      stunCell: state.stun?.cell ?? null,
      deathCell: state.death?.cell ?? null,
      strikeCell: state.strike?.cell ?? null,
      knockdownCell: state.knockdown?.cell ?? null,
      prone: state.knockdown?.prone ?? null,
      actionMotionCell: state.actionMotion?.cell ?? null,
    })
  }
  /** Observation for the separate death image, excluding fidget/stun state.
   * This does not recreate a death binding from saved DATA. */
  nativePcDeathAidState(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative | null) {
    const o = this.#scope()
    if (native) {
      let binding: AttackNativeBinding | undefined
      npcMotionEach.call(this.#attackNatives, (row: AttackNativeBinding) => {
        if (row.world === world && row.owner === native) binding = row
      })
      check(binding, 'actual private Native/current AID pairing required')
      attackBinding(world, native, this, binding.actor, binding.references)
    } else {
      const actual = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcCombatInputOwners(world)
      check(
        actual.currentAid === this && actual.player === o.player && actual.resources === o.resources,
        'actual standalone death AID owner required',
      )
    }
    this.#reviewPcLights()
    const state = this.#pcState
    check(
      state && !this.#pcPending && !this.#restore && !this.#restoreReservation && !state.fidget && !state.stun,
      'quiescent PC death word required',
    )
    check(
      native || (!state.knockdown && !state.strike && !state.actionMotion),
      'standalone death requires a retired strike',
    )
    if (state.death)
      check(
        state.death.world.deref() === world && state.death.actor.deref() === o.player,
        'PC death belongs to another World',
      )
    this.#reviewPcWord(state.word, undefined, undefined, state.death, state.strike, state.knockdown, state.actionMotion)
    return Object.freeze({ word: state.word, revision: state.revision, deathCell: state.death?.cell ?? null })
  }
  nativePcAidRestoreState(world: AuthorityOriginalSpellWorld, generation: AuthorityOriginalSourceRestoreGeneration) {
    this.#scope()
    const work = this.#restore,
      state = this.#pcState
    check(
      work &&
        work.nativeCombat?.deref() === world &&
        work.generation === generation &&
        work.phase === 'applied' &&
        state === work.afterPc &&
        state,
      'actual installed native PC current AID restore required',
    )
    readAuthorityOriginalSourceRestore(generation, work.expected, 'installed')
    this.#reviewCaptured(work.afterFields, work.afterNodes, work.afterEpoch)
    this.#reviewPcWord(
      state.word,
      state.fidget,
      state.stun,
      state.death,
      state.strike,
      state.knockdown,
      state.actionMotion,
    )
    const reading = (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalNativePcAidRestore(world, this, generation, 'installed')
    check(
      reading.word === state.word &&
        reading.revision === state.revision &&
        reading.fidgetKey === (state.fidget?.cell ?? null) &&
        reading.stunKey === (state.stun?.cell ?? null) &&
        reading.deathKey === (state.death?.cell ?? null) &&
        reading.strikeKey === (state.strike?.cell ?? null) &&
        reading.knockdownKey === (state.knockdown?.cell ?? null),
      'installed native PC current AID differs from its World',
    )
    check(
      reading.actionMotion?.cell === (state.actionMotion?.cell ?? undefined),
      'installed native PC Vault allocation differs',
    )
    return Object.freeze({
      currentAid: state.word,
      revision: state.revision,
      fidgetKey: state.fidget?.cell ?? null,
      stunKey: state.stun?.cell ?? null,
      deathKey: state.death?.cell ?? null,
      strikeKey: state.strike?.cell ?? null,
      knockdownKey: state.knockdown?.cell ?? null,
    })
  }
  /** Native43B390 reads BLIT_SCALE field12; no sprite/pose percentage is
   * authority. Selected dry/unshrunk presentation is deliberately narrower
   * than the raw AID reader. Current terrain is its world-owned own-data bit. */
  readPresentation(actor: AuthorityEntity): AuthorityOriginalCurrentAidPresentation {
    this.#review()
    const binding = this.#presentations.get(actor)
    check(binding, 'selected captured source actor required')
    if (binding.native) {
      const o = this.#scope(),
        provider = npcMotionGet.call(this.#attackNatives, actor) as AttackNativeBinding | undefined,
        held = binding.native
      check(
        provider &&
          provider.actor === actor &&
          held.lease.isCurrent() &&
          o.content.owner(actor.sourcePath) === held.owner,
        'actual Native presentation binding required',
      )
      attackBinding(provider.world, provider.owner, this, actor, provider.references)
      const raw = planningRawCreate()
      try {
        check(
          planningRawField(raw, actor, 'visual') === held.visual &&
            planningRawField(raw, actor, 'base') === held.base &&
            planningRawField(raw, held.visual, 'render') === binding.render &&
            planningRawField(raw, held.base, 'flags') === held.flags &&
            planningRawField(raw, held.flags, '_set') === binding.storage &&
            planningRawField(raw, binding.render, 'scale') === 100,
          'Native presentation selectors changed',
        )
        planningRawAssert(raw)
      } finally {
        planningRawDispose(raw)
      }
      assertOriginalObjectLightOwnerSource(held.owner, actor as unknown as Entity, o.manager)
    }
    const terrain = Object.getOwnPropertyDescriptor(actor, 'terrainWading')
    check(
      !terrain || (Object.hasOwn(terrain, 'value') && (terrain.value === undefined || terrain.value === false)),
      'selected source overlay requires current dry terrain DATA',
    )
    check(
      binding.nativeScale === 100 && Reflect.get(binding.render, 'scale') === 100,
      'selected native/current BLIT_SCALE100 required',
    )
    check(
      !Set.prototype.has.call(binding.storage, 'Shrunk') &&
        !Set.prototype.has.call(binding.storage, 'Wading') &&
        !Set.prototype.has.call(binding.storage, 'WaterWalking'),
      'selected source overlay geometry flags unsupported',
    )
    this.#review()
    return Object.freeze({ actorPercent: 100, shrunk: false, wading: false, waterWalking: false })
  }
  /** Explicit selected same-allocation transition; no lazy epoch admission. */
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    pcImage?: unknown,
    native?: {
      readonly world: AuthorityOriginalSpellWorld
      readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
      readonly draft: ScriptTransactionDraft
    },
    nativeCombat?: AuthorityOriginalSpellWorld,
    corpse?: {
      readonly world: AuthorityOriginalSpellWorld
      readonly owner: import('./AuthorityOriginalPcCorpse').default
      readonly draft: ScriptTransactionDraft
    },
    npcCorpse?: {
      readonly world: AuthorityOriginalSpellWorld
      readonly owner: import('./AuthorityOriginalNpcCorpse').default
      readonly draft: ScriptTransactionDraft
    },
    stationaryWorld?: AuthorityOriginalSpellWorld,
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#pcPending &&
        !this.#pcTransitioning &&
        this.#activeReads === 0,
      'selected quiescent source AID composition required',
    )
    const token = Object.freeze({})
    this.#restoreReservation = token
    try {
      this.#review()
      const o = this.#scope()
      const pending = Object.freeze([...this.#pendingReads])
      if (native) {
        const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
        api.assertAuthorityOriginalProjectileAidRegistration(native.world, native.grant, this, generation, native.draft)
        check(
          pending.every(token => this.#pendingReadDrafts.get(token)?.deref() === native.draft),
          'Native AID registration cannot adopt another draft read',
        )
      }
      if (corpse) {
        ;(
          require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
        ).assertAuthorityPcCorpseAidRegistration(corpse.world, corpse.owner, this, generation, corpse.draft)
        check(
          pending.every(token => this.#pendingReadDrafts.get(token)?.deref() === corpse.draft),
          'corpse AID registration cannot adopt another draft read',
        )
      }
      if (npcCorpse) {
        ;(
          require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
        ).assertAuthorityNpcCorpseAidRegistration(npcCorpse.world, npcCorpse.owner, this, generation, npcCorpse.draft)
        check(
          pending.every(token => this.#pendingReadDrafts.get(token)?.deref() === npcCorpse.draft),
          'NPC corpse AID registration cannot adopt another draft read',
        )
      }
      check(
        o.target && (pending.length === 0 || native || corpse || npcCorpse),
        'selected quiescent source AID composition required',
      )
      const expected = {
          manager: o.manager,
          map: o.map,
          player: o.player,
          target: o.target,
          resources: o.resources,
          scripts: o.scripts,
        },
        reading = readAuthorityOriginalSourceRestore(generation, expected, 'before')
      this.#review()
      let afterPc = this.#pcState
      if (reading.mode === 'restore' && this.#pcState) {
        if (stationaryWorld) {
          check(
            pcImage === undefined && !nativeCombat && !native,
            'standalone PC image requires its actual World reservation',
          )
          const image = (
            require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
          ).readAuthorityOriginalSourcePcStationaryRestore(stationaryWorld, this, generation)
          check(this.#pcMotionContent === image.content, 'standalone PC restore artwork differs')
          const fidget = image.fidgetKey
            ? Object.freeze({
                world: new WeakRef(stationaryWorld),
                actor: new WeakRef(image.actor),
                cell: image.fidgetKey,
              })
            : undefined
          const death = image.death?.aidBound
            ? Object.freeze({
                world: new WeakRef(stationaryWorld),
                actor: new WeakRef(image.actor),
                cell: image.deathKey!,
              })
            : undefined
          check(!death || image.deathKey, 'standalone death word requires its actual restore key')
          afterPc = Object.freeze({
            word: image.word,
            revision: image.revision,
            ...(fidget ? { fidget } : {}),
            ...(death ? { death } : {}),
          })
          this.#reviewPcWord(afterPc.word, afterPc.fidget, undefined, afterPc.death)
        } else if (nativeCombat) {
          check(pcImage === undefined && !native, 'native PC image comes from the actual World reservation')
          const image = (
            require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
          ).readAuthorityOriginalNativePcAidRestore(nativeCombat, this, generation, 'before')
          check(this.#pcMotionContent === image.content, 'native PC restore artwork differs')
          const fidget = image.fidgetKey
            ? Object.freeze({
                world: new WeakRef(nativeCombat),
                actor: new WeakRef(image.actor),
                cell: image.fidgetKey,
              })
            : undefined
          const stun = image.stunKey
            ? Object.freeze({ world: new WeakRef(nativeCombat), actor: new WeakRef(image.actor), cell: image.stunKey })
            : undefined
          const death = image.deathKey
            ? Object.freeze({ world: new WeakRef(nativeCombat), actor: new WeakRef(image.actor), cell: image.deathKey })
            : undefined
          const knockdown = image.knockdownKey
            ? Object.freeze({
                world: new WeakRef(nativeCombat),
                actor: new WeakRef(image.actor),
                cell: image.knockdownKey,
                ...(image.prone ? { prone: image.prone } : {}),
              })
            : undefined
          const strike = image.strikeKey
            ? Object.freeze({
                world: new WeakRef(nativeCombat),
                actor: new WeakRef(image.actor),
                cell: image.strikeKey,
              })
            : undefined
          const actionMotion = image.actionMotion
            ? Object.freeze({
                world: new WeakRef(nativeCombat),
                motion: new WeakRef(image.actionMotion.owner),
                cell: image.actionMotion.cell,
              })
            : undefined
          afterPc = Object.freeze({
            word: image.word,
            revision: image.revision,
            ...(fidget ? { fidget } : {}),
            ...(stun ? { stun } : {}),
            ...(death ? { death } : {}),
            ...(strike ? { strike } : {}),
            ...(knockdown ? { knockdown } : {}),
            ...(actionMotion ? { actionMotion } : {}),
          })
          this.#reviewPcWord(
            afterPc.word,
            afterPc.fidget,
            afterPc.stun,
            afterPc.death,
            afterPc.strike,
            afterPc.knockdown,
            afterPc.actionMotion,
          )
        } else {
          const image = readOriginalPcCurrentAidSnapshot(pcImage)
          afterPc = Object.freeze({ word: image.currentAid, revision: image.revision })
        }
      } else check(pcImage === undefined, 'PC current AID image requires an enabled restore generation')
      check(
        !nativeCombat || (reading.mode === 'restore' && this.#pcState),
        'native PC restore requires the actual enabled writer',
      )
      check(
        this.#restoreReservation === token &&
          !this.#restore &&
          this.#pendingReads.size === pending.length &&
          pending.every(read => this.#pendingReads.has(read)) &&
          this.#activeReads === 0 &&
          (!native || (reading.mode === 'registration' && reading.resourceEpoch === reading.beforeResourceEpoch)),
        'source AID preparation changed during provider read',
      )
      const map = reading.pcMap,
        beforeMap = this.#pcMap,
        afterMap = map ? Object.freeze({ map, id: map.id }) : beforeMap
      if (map) this.#reviewPcMap(afterMap!)
      const afterFields = this.#fields
          .filter(row => row.object !== reading.beforeRegistry)
          .map(row => {
            if (row.object === o.player && row.key === 'map' && map) {
              check(
                row.descriptor && Object.hasOwn(row.descriptor, 'value'),
                'source restore requires the captured player map DATA',
              )
              return { ...row, descriptor: { ...row.descriptor, value: map } }
            }
            if (row.object !== o.manager || row.key !== 'entities') return row
            return row.ownedRegistry
              ? { ...row, ownedRegistry: reading.registry }
              : { ...row, descriptor: { ...row.descriptor, value: reading.registry } }
          }),
        afterNodes = this.#nodes.filter(row => row.object !== reading.beforeRegistry)
      check(
        afterFields.some(
          row =>
            row.object === o.manager &&
            row.key === 'entities' &&
            (row.ownedRegistry === reading.registry || row.descriptor?.value === reading.registry),
        ),
        'captured registry edge required',
      )
      for (const key of ['get', '_prototype'] as const)
        afterFields.push({
          object: reading.registry,
          key,
          descriptor: Object.getOwnPropertyDescriptor(reading.registry, key),
          ownedRegistry: undefined,
        })
      afterNodes.push({ object: reading.registry, prototype: Object.getPrototypeOf(reading.registry) })
      this.#restore = {
        ...(corpse || npcCorpse ? { corpseDraft: new WeakRef((corpse ?? npcCorpse)!.draft) } : {}),
        ...(native ? { native } : {}),
        ...(nativeCombat ? { nativeCombat: new WeakRef(nativeCombat) } : {}),
        token,
        generation,
        expected,
        beforeFields: this.#fields,
        afterFields,
        beforeNodes: this.#nodes,
        afterNodes,
        beforeEpoch: this.#resourceEpoch,
        afterEpoch: reading.resourceEpoch,
        beforeGeneration: this.#generation,
        afterGeneration: reading.mode === 'registration' ? this.#generation : Object.freeze({}),
        beforePc: this.#pcState,
        afterPc,
        beforeMap,
        afterMap,
        phase: 'prepared',
      }
    } finally {
      if (this.#restoreReservation === token) this.#restoreReservation = null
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
        const current = owner.deref()
        check(current, 'source AID owner expired')
        current.#restoreStep(token, operation)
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
  #restoreStep(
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
    check(!this.#restoreTransitioning && !this.#pcTransitioning, 'source AID restore transition is nonreentrant')
    this.#restoreTransitioning = true
    try {
      this.#restoreOperation(token, operation)
    } finally {
      this.#restoreTransitioning = false
    }
  }
  #restoreOperation(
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
    const work = this.#restore
    if (!work) {
      check(operation === 'discard' && this.#retiredRestores.has(token), 'source AID restore expired')
      return
    }
    check(work.token === token, 'foreign source AID restore')
    this.#scope()
    const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete', authorize = true) => {
      readAuthorityOriginalSourceRestore(work.generation, work.expected, phase)
      if (work.nativeCombat && authorize && phase !== 'rollback-complete') {
        const world = work.nativeCombat.deref()
        check(world, 'native PC restore World expired')
        const image = (
          require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
        ).readAuthorityOriginalNativePcAidRestore(world, this, work.generation, phase)
        check(
          work.afterPc?.word === image.word &&
            work.afterPc.revision === image.revision &&
            (work.afterPc.fidget?.cell ?? null) === image.fidgetKey &&
            (work.afterPc.stun?.cell ?? null) === image.stunKey &&
            (work.afterPc.death?.cell ?? null) === image.deathKey &&
            (work.afterPc.strike?.cell ?? null) === image.strikeKey &&
            (work.afterPc.knockdown?.cell ?? null) === image.knockdownKey &&
            this.#pcMotionContent === image.content,
          'native PC restore candidate changed',
        )
        check((work.afterPc.knockdown?.prone ?? null) === image.prone, 'native prone origin changed during restore')
        check(
          (work.afterPc.actionMotion?.cell ?? null) === (image.actionMotion?.cell ?? null) &&
            (!image.actionMotion || work.afterPc.actionMotion?.motion.deref() === image.actionMotion.owner),
          'native PC Vault restore candidate changed',
        )
        this.#reviewPcWord(
          work.afterPc.word,
          work.afterPc.fidget,
          work.afterPc.stun,
          work.afterPc.death,
          work.afterPc.strike,
          work.afterPc.knockdown,
          work.afterPc.actionMotion,
        )
      }
      const after = phase === 'installed' || phase === 'publication'
      this.#reviewCaptured(
        after ? work.afterFields : work.beforeFields,
        after ? work.afterNodes : work.beforeNodes,
        after ? work.afterEpoch : work.beforeEpoch,
        after ? work.afterMap : work.beforeMap,
      )
    }
    const release = () => {
      this.#retiredRestores.add(token)
      this.#restore = null
    }
    if (operation === 'preflightApply') {
      check(work.phase === 'prepared', 'AID restore no longer prepared')
      review('before')
      return
    }
    if (operation === 'apply') {
      check(work.phase === 'prepared', 'AID restore apply is terminal')
      review('installed')
      this.#fields = work.afterFields
      this.#nodes = work.afterNodes
      this.#resourceEpoch = work.afterEpoch
      this.#generation = work.afterGeneration
      this.#pcState = work.afterPc
      this.#pcMap = work.afterMap
      work.phase = 'applied'
      return
    }
    if (operation === 'preflightRollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'AID restore undo is terminal')
      if (work.phase === 'applied') review('installed', false)
      return
    }
    if (operation === 'rollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'AID restore undo is terminal')
      if (work.phase === 'applied') review('installed', false)
      this.#fields = work.beforeFields
      this.#nodes = work.beforeNodes
      this.#resourceEpoch = work.beforeEpoch
      this.#generation = work.beforeGeneration
      this.#pcState = work.beforePc
      this.#pcMap = work.beforeMap
      work.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(work.phase === 'undone', 'AID outer rollback not pending')
      review('rollback-complete')
      release()
      return
    }
    if (operation === 'publish') {
      check(work.phase === 'applied', 'unapplied AID restore publication')
      try {
        review('publication')
      } finally {
        release()
      }
      return
    }
    if (work.phase === 'undone') return // retained by the outer rollback-complete tail
    check(work.phase === 'prepared', 'finish AID restore/outer undo before release')
    release()
  }
  dispose(): void {
    check(
      !this.#restoreTransitioning && !this.#pcTransitioning && !this.#pcPlacementTransitioning,
      'source AID transition is nonreentrant',
    )
    this.#releasePlanningStates()
    this.#planningEngine = null
    this.#options = null
    this.#bindings = []
    this.#presentations.clear()
    this.#fields = []
    this.#nodes = []
    this.#drafts = new WeakSet()
    this.#restore = null
    this.#restoreReservation = null
    this.#pendingReads.clear()
    this.#retiredRestores = new WeakSet()
    this.#pcState = null
    this.#pcMap = null
    this.#pcDrafts = new WeakMap()
    this.#pcPending = null
    this.#pcMotionContent = null
    this.#actorAnimations.clear()
    this.#npcMotions = new NpcMotionMap()
    this.#attackNatives = new NpcMotionMap()
  }
}
// Consumers can retain these constructor-class methods instead of consulting
// mutable public instance properties at a later transaction phase.
const currentAidRead = AuthorityOriginalCurrentAid.prototype.readCurrentAid
const currentAidReview = AuthorityOriginalCurrentAid.prototype.assertCurrent
export function readAuthorityOriginalCurrentAid(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return currentAidRead.call(owner, actor, draft)
}
export function assertAuthorityOriginalCurrentAid(
  owner: AuthorityOriginalCurrentAid,
  expectedResources?: AuthorityResources,
): void {
  currentAidReview.call(owner, expectedResources)
}

const currentAidPresentation = AuthorityOriginalCurrentAid.prototype.readPresentation
export function readAuthorityOriginalCurrentAidPresentation(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
): AuthorityOriginalCurrentAidPresentation {
  return currentAidPresentation.call(owner, actor)
}

const currentAidPeek = AuthorityOriginalCurrentAid.prototype.peekCurrentAid
const registeredCurrentAidPeek = AuthorityOriginalCurrentAid.prototype.peekRegisteredCurrentAid
export function peekAuthorityOriginalRegisteredCurrentAid(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number | null {
  return Reflect.apply(registeredCurrentAidPeek, owner, [actor, draft])
}
/** Final pure consistency fence, not a replacement for full actor admission. */
export function peekAuthorityOriginalCurrentAid(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return currentAidPeek.call(owner, actor, draft)
}

const capturePlanningAid = AuthorityOriginalCurrentAid.prototype.capturePlanningState,
  assertPlanningAid = AuthorityOriginalCurrentAid.prototype.assertPlanningState
export function captureAuthorityOriginalCurrentAidPlanningState(
  owner: AuthorityOriginalCurrentAid,
  expected: AuthorityOriginalCurrentAidPlanningBindings,
  draft: ScriptTransactionDraft,
): AuthorityOriginalCurrentAidPlanningState {
  return capturePlanningAid.call(owner, expected, draft)
}
export function assertAuthorityOriginalCurrentAidPlanningState(
  cap: AuthorityOriginalCurrentAidPlanningState,
  owner: AuthorityOriginalCurrentAid,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  assertPlanningAid.call(owner, cap, draft, phase)
}

const actorAnimationBind = AuthorityOriginalCurrentAid.prototype.bindActorAnimation
export function bindAuthorityOriginalCurrentAidActorAnimation(
  owner: AuthorityOriginalCurrentAid,
  registry: AuthorityOriginalActorAnimation,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  Reflect.apply(actorAnimationBind, owner, [registry, actor, references])
}

// Capture at the defining module after class initialization. Motion and the
// actor registry share this owner; consumers must not capture its prototype
// while that dependency cycle is still being initialized.
const pcMotionContentBind = AuthorityOriginalCurrentAid.prototype.bindPcMotionContent,
  pcMotionFrameWrite = AuthorityOriginalCurrentAid.prototype.stagePcMotionFrame,
  pcStandDirectionWrite = AuthorityOriginalCurrentAid.prototype.stagePcStandDirection
export function bindAuthorityOriginalPcMotionContent(
  owner: AuthorityOriginalCurrentAid,
  content: OriginalPcMotionContent,
): void {
  pcMotionContentBind.call(owner, content)
}
export function stageAuthorityOriginalPcMotionFrame(
  owner: AuthorityOriginalCurrentAid,
  content: OriginalPcMotionContent,
  gait: 'walk' | 'run',
  direction: number,
  frame: number,
  draft: ScriptTransactionDraft,
): boolean {
  return pcMotionFrameWrite.call(owner, content, gait, direction, frame, draft)
}
const pcItemUseWordWrite = AuthorityOriginalCurrentAid.prototype.stagePcActionWord
export function stageAuthorityOriginalPcActionWord(
  owner: AuthorityOriginalCurrentAid,
  motion: import('./AuthorityOriginalPcMotion').default,
  world: AuthorityOriginalSpellWorld,
  token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): boolean {
  return Reflect.apply(pcItemUseWordWrite, owner, [motion, world, token, draft])
}
export function stageAuthorityOriginalPcStandDirection(
  owner: AuthorityOriginalCurrentAid,
  direction: number,
  draft: ScriptTransactionDraft,
): boolean {
  return pcStandDirectionWrite.call(owner, direction, draft)
}

const sourcePcCombatStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcCombatStand,
  sourcePcCombatRead = AuthorityOriginalCurrentAid.prototype.sourcePcCombatWork,
  sourcePcCombatAccept = AuthorityOriginalCurrentAid.prototype.acceptsSourcePcCombatRead
export function stageAuthorityOriginalSourcePcCombatAid(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcCombatStand']>
): boolean {
  return Reflect.apply(sourcePcCombatStage, owner, args)
}
const pcFidgetAdvance = AuthorityOriginalCurrentAid.prototype.stageSourcePcFidgetAdvance,
  pcStandProjection = AuthorityOriginalCurrentAid.prototype.sourcePcStandFrame
export function stageAuthorityOriginalPcFidgetAdvance(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcFidgetAdvance']>
): boolean {
  return Reflect.apply(pcFidgetAdvance, owner, args)
}
export function readAuthorityOriginalPcStandFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStandFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStandFrame']> {
  return Reflect.apply(pcStandProjection, owner, args)
}
const pcFidgetStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcFidgetReset,
  pcFidgetWork = AuthorityOriginalCurrentAid.prototype.sourcePcFidgetWork
export function stageAuthorityOriginalPcFidgetReset(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcFidgetReset']>
): boolean {
  return Reflect.apply(pcFidgetStage, owner, args)
}
const pcFidgetCleanup = AuthorityOriginalCurrentAid.prototype.stageSourcePcFidgetCleanup
export function stageAuthorityOriginalPcFidgetCleanup(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcFidgetCleanup']>
): boolean {
  return Reflect.apply(pcFidgetCleanup, owner, args)
}
export function readAuthorityOriginalPcFidgetAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcFidgetWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcFidgetWork']> {
  return Reflect.apply(pcFidgetWork, owner, args)
}
export function readAuthorityOriginalSourcePcCombatAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcCombatWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcCombatWork']> {
  return Reflect.apply(sourcePcCombatRead, owner, args)
}
export function acceptsAuthorityOriginalSourcePcCombatAidRead(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['acceptsSourcePcCombatRead']>
): boolean {
  return Reflect.apply(sourcePcCombatAccept, owner, args)
}

const sourceNpcMotionBind = AuthorityOriginalCurrentAid.prototype.bindNpcMotion,
  sourcePcAidMap = AuthorityOriginalCurrentAid.prototype.pcPlacementMap,
  sourcePcAidPlacement = AuthorityOriginalCurrentAid.prototype.preparePcMapPlacement,
  sourcePcAidPrepare = AuthorityOriginalCurrentAid.prototype.preparePcCurrentAidFinalizedWorld,
  sourcePcAidSnapshot = AuthorityOriginalCurrentAid.prototype.pcCurrentAidSnapshot,
  sourceAidRestorePrepare = AuthorityOriginalCurrentAid.prototype.prepareRestoreBinding
export function bindAuthorityOriginalNpcMotionAid(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['bindNpcMotion']>
): void {
  Reflect.apply(sourceNpcMotionBind, owner, args)
}
export function prepareAuthorityOriginalPcAidPlacement(
  owner: AuthorityOriginalCurrentAid,
  placement: PreparedPartyPlacement,
): PreparedPartyPlacement {
  return Reflect.apply(sourcePcAidPlacement, owner, [placement])
}
export function readAuthorityOriginalPcAidMap(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
): AuthorityMap {
  return Reflect.apply(sourcePcAidMap, owner, [actor])
}
export function prepareAuthorityOriginalPcAidWorld(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['preparePcCurrentAidFinalizedWorld']>
): ReturnType<AuthorityOriginalCurrentAid['preparePcCurrentAidFinalizedWorld']> {
  return Reflect.apply(sourcePcAidPrepare, owner, args)
}
export function snapshotAuthorityOriginalPcAid(owner: AuthorityOriginalCurrentAid): OriginalPcCurrentAidSnapshot {
  return sourcePcAidSnapshot.call(owner)
}
export function prepareAuthorityOriginalAidRestore(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['prepareRestoreBinding']>
): PreparedAuthorityOriginalSourceBinding {
  return Reflect.apply(sourceAidRestorePrepare, owner, args)
}
const nativePcAidState = AuthorityOriginalCurrentAid.prototype.nativePcAidState
export function peekAuthorityOriginalNativePcAid(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalCurrentAid['nativePcAidState']> {
  return Reflect.apply(nativePcAidState, owner, [world, native])
}
const sourcePcFatigueAidState = AuthorityOriginalCurrentAid.prototype.sourcePcFatigueAidState
export function peekAuthorityOriginalSourcePcFatigueAid(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalCurrentAid['sourcePcFatigueAidState']> {
  return Reflect.apply(sourcePcFatigueAidState, owner, [world])
}
const nativePcDeathAidState = AuthorityOriginalCurrentAid.prototype.nativePcDeathAidState
export function peekAuthorityOriginalNativePcDeathAid(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative | null,
): ReturnType<AuthorityOriginalCurrentAid['nativePcDeathAidState']> {
  return Reflect.apply(nativePcDeathAidState, owner, [world, native])
}
export function prepareAuthorityOriginalNativePcAidRestore(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
  generation: AuthorityOriginalSourceRestoreGeneration,
): PreparedAuthorityOriginalSourceBinding {
  return Reflect.apply(sourceAidRestorePrepare, owner, [generation, undefined, undefined, world])
}
const nativePcAidRestoreState = AuthorityOriginalCurrentAid.prototype.nativePcAidRestoreState
export function readAuthorityOriginalNativePcAidRestoreState(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
  generation: AuthorityOriginalSourceRestoreGeneration,
): ReturnType<AuthorityOriginalCurrentAid['nativePcAidRestoreState']> {
  return Reflect.apply(nativePcAidRestoreState, owner, [world, generation])
}

const currentAidMetadataApply = Reflect.apply,
  currentAidMetadata = AuthorityOriginalCurrentAid.prototype.assertMetadata
export function assertAuthorityOriginalCurrentAidMetadata(
  owner: AuthorityOriginalCurrentAid,
  expectedResources?: AuthorityResources,
): void {
  currentAidMetadataApply(currentAidMetadata, owner, [expectedResources])
}

const attackNativeBindApply = Reflect.apply,
  attackNativeBind = AuthorityOriginalCurrentAid.prototype.bindAttackNative
export function bindAuthorityOriginalCurrentAidAttackNative(
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  attackNativeBindApply(attackNativeBind, owner, [native, world, actor, references])
}

const captureAttackPlanningAid = AuthorityOriginalCurrentAid.prototype.captureAttackPlanningState,
  assertAttackPlanningAid = AuthorityOriginalCurrentAid.prototype.assertAttackPlanningState
export function captureAuthorityOriginalCurrentAidAttackPlanningState(
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalCurrentAidAttackPlanningState {
  return captureAttackPlanningAid.call(owner, native, capture, draft)
}
export function assertAuthorityOriginalCurrentAidAttackPlanningState(
  cap: AuthorityOriginalCurrentAidAttackPlanningState,
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  assertAttackPlanningAid.call(owner, cap, native, capture, draft, phase)
}

const attackPlanningUndo = AuthorityOriginalCurrentAid.prototype.assertAttackPlanningBeforeEngineUndo,
  planningCount = AuthorityOriginalCurrentAid.prototype.planningCaptureCount
export function assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(
  cap: AuthorityOriginalCurrentAidAttackPlanningState,
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): void {
  attackPlanningUndo.call(owner, cap, native, capture, draft)
}
export function readAuthorityOriginalCurrentAidPlanningCaptureCount(owner: AuthorityOriginalCurrentAid): number {
  return planningCount.call(owner)
}

const committedGroundPcWord = AuthorityOriginalCurrentAid.prototype.committedPcGroundWord
export function peekAuthorityOriginalCommittedPcGroundAid(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
): number | null {
  return Reflect.apply(committedGroundPcWord, owner, [actor])
}

const pcPlanningAidCapture = AuthorityOriginalCurrentAid.prototype.capturePcPlanningState,
  pcPlanningAidAssert = AuthorityOriginalCurrentAid.prototype.assertPcPlanningState
export function captureAuthorityOriginalCurrentAidPcPlanningState(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['capturePcPlanningState']>
): AuthorityOriginalCurrentAidPcPlanningState {
  return Reflect.apply(pcPlanningAidCapture, owner, args)
}
export function assertAuthorityOriginalCurrentAidPcPlanningState(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['assertPcPlanningState']>
): void {
  Reflect.apply(pcPlanningAidAssert, owner, args)
}

const pcStunWrite = AuthorityOriginalCurrentAid.prototype.stageSourcePcStun,
  pcStunProjection = AuthorityOriginalCurrentAid.prototype.sourcePcStunFrame,
  pcStunWork = AuthorityOriginalCurrentAid.prototype.sourcePcStunWork
export function stageAuthorityOriginalPcStun(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcStun']>
): boolean {
  return Reflect.apply(pcStunWrite, owner, args)
}
export function readAuthorityOriginalPcStunFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStunFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStunFrame']> {
  return Reflect.apply(pcStunProjection, owner, args)
}
export function readAuthorityOriginalPcStunAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStunWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStunWork']> {
  return Reflect.apply(pcStunWork, owner, args)
}

const pcDeathWrite = AuthorityOriginalCurrentAid.prototype.stageSourcePcDeath,
  pcDeathProjection = AuthorityOriginalCurrentAid.prototype.sourcePcDeathFrame,
  pcDeathWork = AuthorityOriginalCurrentAid.prototype.sourcePcDeathWork
const pcDeathHandoff = AuthorityOriginalCurrentAid.prototype.stageSourcePcDeathHandoff
export function stageAuthorityOriginalPcDeathHandoff(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcDeathHandoff']>
): boolean {
  return Reflect.apply(pcDeathHandoff, owner, args)
}
export function stageAuthorityOriginalPcDeath(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcDeath']>
): boolean {
  return Reflect.apply(pcDeathWrite, owner, args)
}
export function readAuthorityOriginalPcDeathFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcDeathFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcDeathFrame']> {
  return Reflect.apply(pcDeathProjection, owner, args)
}
export function readAuthorityOriginalPcDeathAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcDeathWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcDeathWork']> {
  return Reflect.apply(pcDeathWork, owner, args)
}

const pcCombatExitBody = AuthorityOriginalCurrentAid.prototype.nativePcCombatExitBody
export function readAuthorityOriginalPcCombatExitBody(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['nativePcCombatExitBody']>
): ReturnType<AuthorityOriginalCurrentAid['nativePcCombatExitBody']> {
  return Reflect.apply(pcCombatExitBody, owner, args)
}
const pcCombatExitStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcCombatExit,
  pcCombatExitWork = AuthorityOriginalCurrentAid.prototype.sourcePcCombatExitWork
export function stageAuthorityOriginalPcCombatExitAid(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcCombatExit']>
): boolean {
  return Reflect.apply(pcCombatExitStage, owner, args)
}
export function readAuthorityOriginalPcCombatExitAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcCombatExitWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcCombatExitWork']> {
  return Reflect.apply(pcCombatExitWork, owner, args)
}

const sourcePcStationaryState = AuthorityOriginalCurrentAid.prototype.sourcePcStationaryState
export function readAuthorityOriginalSourcePcStationaryAid(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStationaryState']> {
  return Reflect.apply(sourcePcStationaryState, owner, [world])
}
const pcCombatCommandStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcCombatCommand,
  pcCombatCommandWork = AuthorityOriginalCurrentAid.prototype.sourcePcCombatCommandWork
export function stageAuthorityOriginalPcCombatCommandAid(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcCombatCommand']>
): boolean {
  return Reflect.apply(pcCombatCommandStage, owner, args)
}
export function readAuthorityOriginalPcCombatCommandAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcCombatCommandWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcCombatCommandWork']> {
  return Reflect.apply(pcCombatCommandWork, owner, args)
}

const pcStrikeApply = Reflect.apply,
  pcStrikeStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcStrike,
  pcStrikeWork = AuthorityOriginalCurrentAid.prototype.sourcePcStrikeWork,
  pcStrikeFrame = AuthorityOriginalCurrentAid.prototype.sourcePcStrikeFrame
export function stageAuthorityOriginalPcStrike(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcStrike']>
): boolean {
  return pcStrikeApply(pcStrikeStage, owner, args)
}
export function readAuthorityOriginalPcStrikeAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStrikeWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStrikeWork']> {
  return pcStrikeApply(pcStrikeWork, owner, args)
}
export function readAuthorityOriginalPcStrikeFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStrikeFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStrikeFrame']> {
  return pcStrikeApply(pcStrikeFrame, owner, args)
}

const pcKnockdownWrite = AuthorityOriginalCurrentAid.prototype.stageSourcePcKnockdown,
  pcKnockdownFrame = AuthorityOriginalCurrentAid.prototype.sourcePcKnockdownFrame,
  pcKnockdownWork = AuthorityOriginalCurrentAid.prototype.sourcePcKnockdownWork
export function stageAuthorityOriginalPcKnockdown(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcKnockdown']>
): boolean {
  return Reflect.apply(pcKnockdownWrite, owner, args)
}
export function readAuthorityOriginalPcKnockdownFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcKnockdownFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcKnockdownFrame']> {
  return Reflect.apply(pcKnockdownFrame, owner, args)
}
export function readAuthorityOriginalPcKnockdownAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcKnockdownWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcKnockdownWork']> {
  return Reflect.apply(pcKnockdownWork, owner, args)
}

const registeredPcWord = AuthorityOriginalCurrentAid.prototype.readAppliedRegistrationPcWord
export function readAuthorityOriginalRegisteredPcWord(
  owner: AuthorityOriginalCurrentAid,
  generation: AuthorityOriginalSourceRestoreGeneration,
  actor: AuthorityEntity,
): number {
  return Reflect.apply(registeredPcWord, owner, [generation, actor])
}
