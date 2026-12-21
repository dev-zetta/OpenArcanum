// SPDX-License-Identifier: GPL-3.0-or-later
import { readOriginalPcAttackArt } from '../OriginalPcMotionContent'
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalActorAnimation from '../AuthorityOriginalActorAnimation'
import type { OriginalActorAnimationNativeWordProof } from '../AuthorityOriginalActorAnimation'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
const aidOwnedRegistry = readOwnedRegistryGenerationMetadata,
  aidOwnedProperty = readOwnedRegistryProperty,
  aidOwnedGet = registryMapGet
import Manager from '../../../shared/entity/Manager'
import Entity from '../../../shared/entity/Entity'
import Prototype from '../../../shared/entity/Prototype'
import Flags from '../../../shared/Flags'
import GameMap from '../../../shared/map/GameMap'
import ScriptEngine, { type ScriptNativePlanningState } from '../../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type { AuthorityOriginalAttackCallback } from '../AuthorityOriginalAttackPayload'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import AuthorityOriginalNpcMotion, { assertAuthorityOriginalNpcMotionBindings } from '../AuthorityOriginalNpcMotion'
import type { PreparedAuthoritySpatialMoves } from '../AuthoritySpatialOperations'
import type { PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from '../AuthorityPartyPlacementPhysical'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from '../AuthorityResources'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from '../OriginalObjectLightContent'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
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
} from '../OriginalPcMotionContent'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'

import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  readAuthorityRawPlanningField as planningRawField,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  pinAuthorityRawPlanningAccessor as planningRawAccessor,
  type AuthorityRawPlanningData as PlanningRaw,
} from '../AuthorityRawPlanningData'
import type AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'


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
export interface AttackNativeBinding {
  readonly owner: AuthorityOriginalAttackNative
  readonly world: AuthorityOriginalSpellWorld
  readonly actor: AuthorityEntity
  readonly references: AuthorityRuntimeReferences
}
// Read-only AID and effect services must initialize independently from the
// actor-animation -> World -> effect-facade graph. These defining-module
// routes still authenticate the actual private animation owner before reads.
export type ActorWordRead = typeof import('../AuthorityOriginalActorAnimation').readAuthorityOriginalActorAnimationWord
export type ActorBindingsAssert =
  typeof import('../AuthorityOriginalActorAnimation').assertAuthorityOriginalActorAnimationBindings
export let actorWordRead: ActorWordRead | undefined, actorBindingsAssert: ActorBindingsAssert | undefined
export function readAuthorityOriginalActorAnimationWord(...args: Parameters<ActorWordRead>): ReturnType<ActorWordRead> {
  actorWordRead ??= (require('../AuthorityOriginalActorAnimation') as typeof import('../AuthorityOriginalActorAnimation'))
    .readAuthorityOriginalActorAnimationWord
  return actorWordRead(...args)
}
export function assertAuthorityOriginalActorAnimationBindings(
  ...args: Parameters<ActorBindingsAssert>
): ReturnType<ActorBindingsAssert> {
  actorBindingsAssert ??= (
    require('../AuthorityOriginalActorAnimation') as typeof import('../AuthorityOriginalActorAnimation')
  ).assertAuthorityOriginalActorAnimationBindings
  return actorBindingsAssert(...args)
}
export type ActorNativeWordRoutes = Pick<
  typeof import('../AuthorityOriginalActorAnimation'),
  | 'captureAuthorityOriginalActorAnimationNativeWords'
  | 'assertAuthorityOriginalActorAnimationNativeWords'
  | 'releaseAuthorityOriginalActorAnimationNativeWords'
  | 'captureAuthorityOriginalActorAnimationPcWords'
  | 'assertAuthorityOriginalActorAnimationPcWords'
>
export let actorNativeWordRoutes: ActorNativeWordRoutes | undefined
export function actorNativeWords(): ActorNativeWordRoutes {
  if (!actorNativeWordRoutes) {
    const m = require('../AuthorityOriginalActorAnimation') as typeof import('../AuthorityOriginalActorAnimation')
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
export type AttackNativeRoutes = Pick<
  typeof import('../AuthorityOriginalAttackNative'),
  | 'assertAuthorityOriginalPcPlanningPeer'
  | 'readAuthorityOriginalAttackNativeBindings'
  | 'readAuthorityOriginalAttackNativeActorState'
  | 'peekAuthorityOriginalAttackNativeActorState'
  | 'readAuthorityOriginalAttackNativeActivePlanning'
  | 'readAuthorityOriginalAttackNativePlanningActorState'
  | 'assertAuthorityOriginalAttackNativePlanningActorState'
>
export let attackNativeRoutes: AttackNativeRoutes | null = null
export function attackNative(): AttackNativeRoutes {
  if (!attackNativeRoutes) {
    const m = require('../AuthorityOriginalAttackNative') as typeof import('../AuthorityOriginalAttackNative')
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
export let attackWorldBinding:
  | typeof import('../AuthorityOriginalSpellWorld').assertAuthorityOriginalAttackPresentationBindings
  | undefined
export function attackBinding(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  aid: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  attackWorldBinding ??= (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
    .assertAuthorityOriginalAttackPresentationBindings
  attackWorldBinding(world, native, aid, actor, references)
}
export type PcCombatWriteClaim = typeof import('../AuthorityOriginalSpellWorld').readAuthorityOriginalSourcePcAidWriteClaim
export let pcCombatClaim: PcCombatWriteClaim | undefined
export function sourcePcWriteClaim(...args: Parameters<PcCombatWriteClaim>): ReturnType<PcCombatWriteClaim> {
  pcCombatClaim ??= (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
    .readAuthorityOriginalSourcePcAidWriteClaim
  return pcCombatClaim(...args)
}
export type PcFidgetWriteClaim = typeof import('../AuthorityOriginalSpellWorld').readAuthorityOriginalPcFidgetAidClaim
export let pcFidgetClaim: PcFidgetWriteClaim | undefined
export function sourcePcFidgetClaim(...args: Parameters<PcFidgetWriteClaim>): ReturnType<PcFidgetWriteClaim> {
  pcFidgetClaim ??= (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
    .readAuthorityOriginalPcFidgetAidClaim
  return pcFidgetClaim(...args)
}
export interface NpcMotionBinding {
  readonly owner: AuthorityOriginalNpcMotion
  readonly actor: AuthorityEntity
  readonly references: AuthorityRuntimeReferences
}
export const NpcMotionMap = Map,
  npcMotionGet = Map.prototype.get,
  npcMotionHas = Map.prototype.has,
  npcMotionSet = Map.prototype.set,
  npcMotionEach = Map.prototype.forEach
/** Private copy-on-write roster: new enrollment expires captured planning roots.
 * Captured Map intrinsics keep bindings out of replaceable public iterators. */
export function addNpcMotionBinding(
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
export const npcWordRead = AuthorityOriginalNpcMotion.prototype.readCurrentAid,
  npcWordPeek = AuthorityOriginalNpcMotion.prototype.peekCurrentAid,
  npcInitialWord = AuthorityOriginalNpcMotion.prototype.initialCurrentAid
export const selectedLights = AuthorityObjectLights.prototype.assertSelectedSourceBindings
export const invalidateWord = AuthorityObjectLights.prototype.stageOverlayWordInvalidation
export const invalidatePosition = AuthorityObjectLights.prototype.stageOverlayPositionInvalidation
export const synchronizedPositionLights = AuthorityObjectLights.prototype.requireSynchronizedPositionLights
export const allocation = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft
export const mapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!
export const targetPath = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
export const selectors = [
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
export interface Binding {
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
export interface PresentationBinding {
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
export interface AidField {
  readonly object: object
  readonly key: PropertyKey
  readonly descriptor: PropertyDescriptor | undefined
  readonly ownedRegistry: ReadonlyMap<unknown, unknown> | undefined
}
export type PcMapBinding = Readonly<{ map: AuthorityMap; id: string | undefined }>
export interface AidNode {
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
export interface PcAidState {
  readonly word: number
  readonly revision: number
  readonly fidget?: PcFidgetBinding
  readonly stun?: PcStunBinding
  readonly death?: PcDeathBinding
  readonly strike?: PcStrikeBinding
  readonly knockdown?: PcKnockdownBinding
  readonly actionMotion?: PcActionMotionBinding
}
export interface PcCombatExitBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly actor: WeakRef<AuthorityEntity>
  readonly token: object
}
export interface PcCombatCommandBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly token: object
}
export interface PcCombatBinding {
  readonly knockdownCell?: object
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly actor: WeakRef<AuthorityEntity>
}
export interface PcDeathBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
  readonly previousCell?: object
}
export interface PcKnockdownBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
  readonly prone?: import('../OriginalAnimationScheduler').OriginalAnimationSavedCell
  readonly previousCell?: object
}
export interface PcStrikeBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
}
export interface PcStunBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
}
export interface PcFidgetBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: WeakRef<AuthorityEntity>
  readonly cell: object
}
export interface PcActionMotionBinding {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly motion: WeakRef<import('../AuthorityOriginalPcMotion').default>
  readonly cell: object
}
export interface PcAidDraft {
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
export interface AidRestore {
  readonly corpseDraft?: WeakRef<ScriptTransactionDraft>
  readonly nativeCombat?: WeakRef<AuthorityOriginalSpellWorld>
  readonly native?: {
    readonly world: AuthorityOriginalSpellWorld
    readonly grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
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
export function fail(detail: string): never {
  throw Object.assign(new Error(`Original current AID owner: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_CURRENT_AID' })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function object(value: unknown): asserts value is object {
  check(value !== null && typeof value === 'object', 'complete loader visual graph required')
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
export function epoch(stamp: string): string {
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
export type PlanningCapture =
  | AuthorityOriginalCurrentAidPlanningState
  | AuthorityOriginalCurrentAidAttackPlanningState
  | AuthorityOriginalCurrentAidPcPlanningState
export interface AttackPlanningSupplement {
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
export interface NativePcPlanningSupplement extends Omit<AttackPlanningSupplement, 'capture'> {
  readonly kind: 'native'
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly player: WeakRef<AuthorityEntity>
}
export interface IndependentPcPlanningSupplement {
  readonly kind: 'independent'
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly player: WeakRef<AuthorityEntity>
  readonly rotations: AttackPlanningSupplement['rotations']
  readonly selected: null
}
export type PcPlanningSupplement = NativePcPlanningSupplement | IndependentPcPlanningSupplement
export interface PlanningState {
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
export const planningStates = new WeakMap<PlanningCapture, PlanningState>(),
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
export function planningWeak(value: object | null): WeakRef<object> | null {
  return value === null ? null : new WeakRef(value)
}
export function planningLive<T extends object>(value: WeakRef<T>): T | undefined {
  return planningDeref.call(value) as T | undefined
}
export const planningStructureTarget = Prototype.componentStructureTarget
export function planningTarget(input: object): object {
  if (!types.isProxy(input)) return input
  check(planningDescriptor(WeakMap.prototype, 'get')?.value === planningGet, 'loader private WeakMap intrinsic changed')
  const target = planningStructureTarget.call(Prototype, input)
  check(target && !types.isProxy(target), 'unbranded planning proxy refused')
  return target
}
export function planningSame(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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

export function planningTuple(input: object, options: object): void {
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
export function releasePlanningState(cap: PlanningCapture): void {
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
export function planningCap(rows: AuthorityOriginalCurrentAidPlanningState['rows']): AuthorityOriginalCurrentAidPlanningState {
  const cap: AuthorityOriginalCurrentAidPlanningState = Object.freeze({
    profile: 'original-current-aid-planning-state-v1',
    rows,
    dispose() {
      releasePlanningState(cap)
    },
  })
  return cap
}

export function attackPlanningCap(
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
