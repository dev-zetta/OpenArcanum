import type { OriginalPcArmorSource, OriginalNpcArmorSource } from '../combat/OriginalArmorClass'
import type { OriginalSourceCombatSkillTerms, OriginalSourceCombatSkillId } from '../combat/OriginalSourceCombatSkill'
// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalSourceAptitudeTerms } from '../combat/OriginalSourceAptitude'
import type { OriginalSourceActorWords } from './OriginalSourceActorWords'
import { types } from 'node:util'
import Manager, {
  captureManagerPlanningSourceDocument,
  assertManagerPlanningSourceDocument,
  disposeManagerPlanningSourceDocument,
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningSourceDocumentStamp,
  type EntityPlanningAllocationStamp,
} from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
import GameMap from '../../shared/map/GameMap'
import { deriveCreatedStats } from '../../shared/character/CharacterCreation'
import { deriveNeutralStats } from '../../shared/character/NeutralStats'
import { originalCurrentResource, type OriginalResourceEffect } from '../../shared/character/OriginalCritterResources'
import {
  addOriginalEffect,
  removeOriginalEffect,
  type OriginalEffectMutationHost,
} from '../../shared/character/OriginalEffectMutation'
import type { OriginalResistanceType } from '../../shared/character/OriginalCritterDamage'
import { planOriginalCritterHpHealing } from '../../shared/character/OriginalCritterHpHealing'
import { planOriginalCritterFatigueHealing } from '../../shared/character/OriginalCritterFatigueHealing'
import { setOriginalCritterFatigueDamage } from '../combat/OriginalFatigueDamage'
import { FATIGUE_RECOVERY_INTERVAL_MS, type CombatLife, type CombatRules } from '../../shared/combat/Combat'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import CharacterProgression from './CharacterProgression'
import type { ProgressionState } from './CharacterProgression'
import { prepareOwnWrites } from './InventoryOwnership'
import {
  ORIGINAL_RESOURCE_SOURCE_CRITTER_FLAGS,
  captureOriginalResourceSources,
  type OriginalResourceSource,
  type OriginalSourceSpecialFoldReading,
  type OriginalPc64ResistanceSource,
  type OriginalSourceNpcResistanceSource,
  type OriginalSourceNpcMotionTerms,
  type OriginalSourceConstitutionQuery,
} from './OriginalResourceSources'
import type { OriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'
import {
  captureOriginalSourceNpcLifePolicy,
  captureOriginalSourceNpcLife,
  captureOriginalSourceNpcPerception,
  disposeOriginalSourceNpcLifePolicy,
  type OriginalSourceNpcLifePolicy,
  type OriginalSourceNpcLifeReading,
  type OriginalSourceNpcPerceptionReading,
} from './OriginalSourceNpcLife'
import {
  assertAuthoritySourcePcScriptDamageCoordinator,
  assertAuthoritySourcePcDyingStage,
  assertAuthoritySourcePcDeathResult,
  performAuthoritySourcePcFatigueOperation,
  healAuthoritySourcePcFatigue,
  type AuthoritySourcePcDeathResult,
} from './AuthoritySourcePcScriptDamage'
import { assertAuthoritySourceNpcScriptDamageCoordinator } from './AuthoritySourceNpcScriptDamage'
import {
  isAuthoritySourceNpcResourceCoordinator,
  assertAuthoritySourceNpcResourceCoordinator,
} from './AuthoritySourceNpcResources'
import {
  assertAuthorityNativeNpcDamageCoordinator,
  isAuthorityNativeNpcDamageCoordinator,
  assertAuthorityNativeNpcDyingStage,
  assertAuthorityNativeNpcDeathResult,
  type AuthorityNativeNpcDeathResult,
} from './AuthorityNativeNpcDamage'
import {
  assertAuthorityNativeActorHealthCoordinator,
  assertAuthorityNativeRunningFatigueCoordinator,
  isAuthorityNativeRunningFatigueCoordinator,
} from './AuthorityNativeRunningFatigue'
import { authorityEntities, sameAuthorityWorld } from './AuthorityWorldScope'
import type { ActorEntity, AuthorityEntity, AuthorityMap, Transaction, OwnWrite } from './AuthorityTypes'
import type AuthorityOriginalExpertiseEffects from './AuthorityOriginalExpertiseEffects'
import { OriginalExpertiseContent } from './OriginalExpertiseContent'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn as rawOwn,
  readAuthorityRawPlanningField as rawField,
  readAuthorityRawPlanningArray as rawArray,
  readAuthorityRawPlanningMap as rawMap,
  readAuthorityRawPlanningMutableFlags as rawMutableFlags,
  pinAuthorityRawPlanningAccessor as rawAccessor,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

export type AuthorityResourceProfile = 'owned-combat' | OriginalResourceSource['profile']
export interface AuthorityResourceReading {
  readonly hitPoints: number
  readonly maxHitPoints: number
  readonly fatiguePoints: number
  readonly maxFatigue: number
  readonly life: CombatLife
  readonly profile: AuthorityResourceProfile
  readonly healthSequence: number
  readonly fatigueSequence: number
}
export interface AuthorityResourceActorState {
  id: string
  healthDamage: number
  fatigueDamage: number
  fatigueRecoveryAtMs: number | null
  healthSequence: number
  fatigueSequence: number
  /** Complete ordered native E4/E5 state. Owned-combat has no native list. */
  effects: AuthorityResourceEffect[] | null
}
export interface AuthorityResourceEffect {
  readonly id: number
  readonly cause: number
}
export interface AuthorityResourceState {
  version: 2
  clockMs: number
  sequence: number
  actors: AuthorityResourceActorState[]
}
export interface AuthorityVitalsChange {
  readonly sequence: number
  readonly actorId: string
  readonly kind: 'hp' | 'fatigue' | 'poison' | 'restore'
  readonly before: AuthorityResourceReading
  readonly after: AuthorityResourceReading
}
export interface AuthorityOwnedResourceCandidate {
  readonly profile: 'authority-owned-resource-candidate-v1'
}
export interface AuthorityOriginalPcDamageState extends AuthorityResourceReading {
  readonly profile: 'original-pc64'
  readonly healthDamage: number
  readonly fatigueDamage: number
  readonly fatigueRecoveryAtMs: number | null
}
/** Observation of the actual committed damage-coordinator result. It does not
 * retain the coordinator, writer fingerprints or a restore capability. */
export interface AuthorityOriginalDeathMaxima {
  readonly healthDamageAtDeath: number
  readonly maxHitPointsAtDeath: number
  readonly maxHitPoints: number
}
export interface AuthorityOriginalPcDeathCheckpointReading extends AuthorityOriginalDeathMaxima {
  readonly clockMs: number
  readonly healthDamage: number
  readonly healthSequence: number
  readonly lowFatigue: boolean
  readonly result: AuthoritySourcePcDeathResult
}
export interface PreparedAuthorityResources extends Transaction, PreparedScriptParticipant {
  readonly rollbackBarrier: true
  readonly lifeById: Readonly<Record<string, CombatLife>>
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
export interface AuthorityResourceOptions {
  readonly map: AuthorityMap
  readonly player: ActorEntity
  readonly progression: CharacterProgression
  readonly ownedRules: CombatRules | null
  readonly retail?: {
    readonly catalog: OriginalSocialCatalog
    readonly actorIds: readonly string[]
    readonly realtime: true
  }
  assertDraft(draft: ScriptTransactionDraft): void
  /** Optional native Resting7 host for partial healing of Source PC64 only.
   * It must stage the real typed timer in this same draft and return void. */
  requestOriginalResting?(actor: AuthorityEntity, draft: ScriptTransactionDraft): void
  /**45D5A0 positive damage schedules native type8 through the same Engine. */
  requestOriginalFatigueRecovery?(actor: AuthorityEntity, draft: ScriptTransactionDraft): void
  /** Actual Engine finalization admission for its read-only joint queue check. */
  assertFinalizingDraft?(draft: ScriptTransactionDraft): void
  /** Mandatory real post-commit collector/invalidation. It receives detached
   * ordered changes only after canonical state/life have been installed. */
  publishVitals(changes: readonly AuthorityVitalsChange[]): void
}
interface Bound {
  readonly id: string
  readonly entity: AuthorityEntity
  readonly profile: AuthorityResourceProfile
  readonly validate: () => void
  readonly maximum: (character: ProgressionState | null) => { maxHealth: number; maxFatigue: number }
  readonly previousLife: PropertyDescriptor | undefined
  readonly source?: OriginalResourceSource
  readonly planningRule?: CombatRules['actors'][number]
}
interface PcDeathState {
  readonly coordinator: WeakRef<object>
  readonly damage: number
  readonly healthSequence: number
  readonly lowFatigue: boolean
  readonly damageAtDeath: number
  readonly maxHealthAtDeath: number
  readonly beforeRaw: string
  readonly afterRaw: string
  readonly result: AuthoritySourcePcDeathResult
}
interface NpcDeathState extends Omit<PcDeathState, 'result' | 'lowFatigue'> {
  readonly result: AuthorityNativeNpcDeathResult
}
interface OwnedPlan {
  pcUnconscious: boolean
  readonly before: AuthorityResourceState
  readonly epoch: number
  readonly revision: number
  readonly build: string
  readonly after: AuthorityResourceState
  pcLethal: Readonly<{ coordinator: WeakRef<object>; beforeRaw: string; unconscious: boolean }> | null
  pcDying: PcDeathState | null
  sealed: boolean
  readonly npcLethal: Map<string, Readonly<{ coordinator: WeakRef<object>; beforeRaw: string }>>
  npcDying: ReadonlyMap<string, NpcDeathState>
}
interface DraftPlan {
  readonly owned: AuthorityOwnedResourceCandidate
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly changes: AuthorityVitalsChange[]
  prepared?: PreparedAuthorityResources
}
const reviewers = new WeakMap<
  object,
  (
    entity: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    prepared?: PreparedAuthorityResources,
  ) => AuthorityResourceReading
>()
const sourceActorWordReaders = new WeakMap<
  object,
  (entity: AuthorityEntity, draft?: ScriptTransactionDraft) => OriginalSourceActorWords
>()
const expertiseOwners = new WeakMap<
  AuthorityResources,
  {
    owner: AuthorityOriginalExpertiseEffects
    technology: AuthorityOriginalExpertiseEffects['technologyPoints']
    services: typeof import('./AuthorityOriginalExpertiseEffects').default.resourceMutationServices
  }
>()
const expertiseRule = OriginalExpertiseContent.prototype.rule
// Same complete-list ceiling as OriginalEffectMutation's removal traversal.
// Immutable source entries consume slots too; every admitted list is removable.
const MAX_NATIVE_EFFECTS = 4096
const pc64ResistanceReaders = new WeakMap<
  object,
  (
    entity: AuthorityEntity,
    type: OriginalResistanceType,
    draft?: ScriptTransactionDraft,
  ) => OriginalPc64ResistanceSource
>()
const revisionReaders = new WeakMap<object, () => string>()
interface OriginalPcDamageAccess {
  unconscious(actor: AuthorityEntity, draft?: ScriptTransactionDraft, prepared?: PreparedAuthorityResources): boolean
  prepareUnconsciousRestore(
    world: import('./AuthorityOriginalSpellWorld').default,
    raw: unknown,
    clockMs: number,
    character: ProgressionState | null,
  ): PreparedAuthorityResources
  bind(coordinator: unknown, actor: AuthorityEntity): void
  assertDyingVeto(actor: AuthorityEntity, draft?: ScriptTransactionDraft): void
  deathReading(
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    finalizing?: boolean,
  ): AuthoritySourcePcDeathResult
  finalizingDeath(actor: AuthorityEntity, draft: ScriptTransactionDraft): AuthoritySourcePcDeathResult | null
  deathCheckpoint(actor: AuthorityEntity): AuthorityOriginalPcDeathCheckpointReading
  preparedDeath(
    actor: AuthorityEntity,
    prepared: PreparedAuthorityResources,
  ): AuthorityOriginalPcDeathCheckpointReading | null
  prepareDeathRestore(
    world: import('./AuthorityOriginalSpellWorld').default,
    raw: unknown,
    clockMs: number,
    character: ProgressionState | null,
  ): PreparedAuthorityResources
  read(actor: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalPcDamageState
  hp(
    coordinator: unknown,
    actor: AuthorityEntity,
    damage: number,
    expectedBeforeHealthDamage: number,
    draft: ScriptTransactionDraft,
  ): void
  dyingVeto(
    coordinator: unknown,
    actor: AuthorityEntity,
    damage: number,
    healthSequence: number,
    draft: ScriptTransactionDraft,
  ): void
  death(
    coordinator: unknown,
    actor: AuthorityEntity,
    result: AuthoritySourcePcDeathResult,
    damage: number,
    healthSequence: number,
    draft: ScriptTransactionDraft,
  ): void
  fatigue(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void
  fatigueAbsolute(
    coordinator: unknown,
    actor: AuthorityEntity,
    damage: number,
    expectedBefore: number,
    draft: ScriptTransactionDraft,
  ): void
  poison(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void
}
const originalPcDamageAccess = new WeakMap<object, OriginalPcDamageAccess>()
function fail(detail: string): never {
  throw Object.assign(new Error(`Authority resources: ${detail}`), { code: 'RESOURCE_UNAVAILABLE' })
}
const sint = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
const clock = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER - 100000000
const record = (v: unknown, keys: readonly string[]): v is Record<string, unknown> =>
  !!v &&
  typeof v === 'object' &&
  !types.isProxy(v) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(v)) &&
  Reflect.ownKeys(v).length === keys.length &&
  keys.every(key => {
    const d = Object.getOwnPropertyDescriptor(v, key)
    return !!d && Object.hasOwn(d, 'value')
  })
const clone = (state: AuthorityResourceState): AuthorityResourceState => ({
  ...state,
  actors: state.actors.map(row => ({ ...row, effects: row.effects?.map(effect => ({ ...effect })) ?? null })),
})
const freeze = (state: AuthorityResourceState): AuthorityResourceState =>
  Object.freeze({
    ...state,
    actors: Object.freeze(
      state.actors.map(row =>
        Object.freeze({
          ...row,
          effects: row.effects === null ? null : Object.freeze(row.effects.map(effect => Object.freeze({ ...effect }))),
        }),
      ),
    ),
  }) as unknown as AuthorityResourceState
const originalCapture = Manager.prototype.captureEntityAllocation
const sourceProgressionValidate = CharacterProgression.prototype.validateCurrent,
  sourceProgressionState = CharacterProgression.prototype.stateForDraft
const sourceProgressionPrototype = CharacterProgression.prototype,
  sourcePrototype = Object.getPrototypeOf,
  sourceDescriptor = Object.getOwnPropertyDescriptor,
  sourceOwn = Object.hasOwn,
  sourceIsProxy = types.isProxy,
  sourceApply = Reflect.apply,
  sourceMapGet = Map.prototype.get
const sourceMotionHeaderKeys = Object.freeze([
  'manager',
  'id',
  'sourcePath',
  'map',
  'base',
  'critter',
  'spell',
  'pc',
  'prototype',
  'components',
] as const)
function sourceProgressionRoles(progression: CharacterProgression, entity: AuthorityEntity): boolean {
  if (sourceIsProxy(progression) || sourcePrototype(progression) !== sourceProgressionPrototype) return false
  const actor = sourceDescriptor(progression, 'actor'),
    critter = sourceDescriptor(progression, 'critter'),
    current = sourceDescriptor(entity, 'critter')
  return (
    !!actor &&
    sourceOwn(actor, 'value') &&
    actor.value === entity &&
    !!critter &&
    sourceOwn(critter, 'value') &&
    !!current &&
    sourceOwn(current, 'value') &&
    critter.value === current.value
  )
}
const dense = (value: unknown, length: number): value is unknown[] => {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype
  )
    return false
  const size = Object.getOwnPropertyDescriptor(value, 'length')
  return (
    !!size &&
    size.value === length &&
    Reflect.ownKeys(value).length === length + 1 &&
    Array.from({ length }, (_, i) => Object.getOwnPropertyDescriptor(value, String(i))).every(
      d => !!d && Object.hasOwn(d, 'value'),
    )
  )
}
function sync(value: unknown): void {
  if (value !== undefined) {
    if (types.isPromise(value)) void Promise.prototype.then.call(value, undefined, () => {})
    fail('host operation must finish synchronously without a result')
  }
}
/** Module-level authenticity bypasses shadowed instance methods. This returns
 * detached facts, never a source actor or registry allocation capability. */
export function readAuthorityResourceActor(
  service: unknown,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  prepared?: PreparedAuthorityResources,
): AuthorityResourceReading {
  const read = service && typeof service === 'object' ? reviewers.get(service) : undefined
  if (!read) return fail('genuine resource owner required')
  return read(entity, draft, prepared)
}
/** Physical Source words only, authenticated by the defining Resource binding.
 * A bound Native World still owns any current simulation-word replacement. */
export function readAuthorityResourcePhysicalActorWords(
  service: unknown,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): OriginalSourceActorWords {
  const read = service && typeof service === 'object' ? sourceActorWordReaders.get(service) : undefined
  if (!read) return fail('genuine resource owner required')
  return read(entity, draft)
}

/** Authenticated source input only. Current worn Armor, magic adjustment,
 * native query order and damage permission remain the caller's responsibility. */
export function readAuthorityResourcePc64ResistanceSource(
  service: unknown,
  entity: AuthorityEntity,
  type: OriginalResistanceType,
  draft?: ScriptTransactionDraft,
): OriginalPc64ResistanceSource {
  const read = service && typeof service === 'object' ? pc64ResistanceReaders.get(service) : undefined
  if (!read) return fail('genuine resource owner required')
  return read(entity, type, draft)
}
function pcDamageAccess(service: unknown): OriginalPcDamageAccess {
  const value = service && typeof service === 'object' ? originalPcDamageAccess.get(service) : undefined
  if (!value) return fail('genuine resource owner required')
  return value
}
export function bindAuthorityResourceOriginalPcDamageCoordinator(
  service: unknown,
  coordinator: unknown,
  actor: AuthorityEntity,
): void {
  pcDamageAccess(service).bind(coordinator, actor)
}
export function readAuthorityResourceOriginalPcDamageState(
  service: unknown,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcDamageState {
  return pcDamageAccess(service).read(actor, draft)
}
export function stageAuthorityResourceOriginalPcHpDamageAbsolute(
  service: unknown,
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBeforeHealthDamage: number,
  draft: ScriptTransactionDraft,
): void {
  pcDamageAccess(service).hp(coordinator, actor, damage, expectedBeforeHealthDamage, draft)
}
export function stageAuthorityResourceOriginalPcDyingVeto(
  service: unknown,
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  healthSequence: number,
  draft: ScriptTransactionDraft,
): void {
  pcDamageAccess(service).dyingVeto(coordinator, actor, damage, healthSequence, draft)
}
export function stageAuthorityResourceOriginalPcDeath(
  service: unknown,
  coordinator: unknown,
  actor: AuthorityEntity,
  result: AuthoritySourcePcDeathResult,
  damage: number,
  healthSequence: number,
  draft: ScriptTransactionDraft,
): void {
  pcDamageAccess(service).death(coordinator, actor, result, damage, healthSequence, draft)
}
/** Canonical completed kernel metadata. This grants observation only. */
export function readAuthorityResourceOriginalPcDeath(
  service: unknown,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthoritySourcePcDeathResult {
  return pcDamageAccess(service).deathReading(actor, draft)
}
export function readAuthorityResourceOriginalPcDeathCheckpoint(
  service: unknown,
  actor: AuthorityEntity,
): AuthorityOriginalPcDeathCheckpointReading {
  return pcDamageAccess(service).deathCheckpoint(actor)
}
export function readAuthorityResourcePreparedPcDeath(
  service: unknown,
  actor: AuthorityEntity,
  prepared: PreparedAuthorityResources,
): AuthorityOriginalPcDeathCheckpointReading | null {
  return pcDamageAccess(service).preparedDeath(actor, prepared)
}
export function prepareAuthorityResourceNativePcDeathRestore(
  service: unknown,
  world: import('./AuthorityOriginalSpellWorld').default,
  raw: unknown,
  clockMs: number,
  character: ProgressionState | null,
): PreparedAuthorityResources {
  return pcDamageAccess(service).prepareDeathRestore(world, raw, clockMs, character)
}
export function readAuthorityResourceFinalizingOriginalPcDeath(
  service: unknown,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthoritySourcePcDeathResult | null {
  return pcDamageAccess(service).finalizingDeath(actor, draft)
}
/** Read-only evidence for the original veto's retained stationary body. This
 * supplies no movement, HP write or checkpoint permission. */
export function assertAuthorityResourceOriginalPcDyingVetoReading(
  service: unknown,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): void {
  pcDamageAccess(service).assertDyingVeto(actor, draft)
}
export function stageAuthorityResourceOriginalPcZeroFatigue(
  service: unknown,
  coordinator: unknown,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  pcDamageAccess(service).fatigue(coordinator, actor, draft)
}
export function stageAuthorityResourceOriginalPcFatigueAbsolute(
  service: unknown,
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBefore: number,
  draft: ScriptTransactionDraft,
): void {
  pcDamageAccess(service).fatigueAbsolute(coordinator, actor, damage, expectedBefore, draft)
}
export function hasAuthorityResourceOriginalPcUnconscious(
  service: unknown,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  prepared?: PreparedAuthorityResources,
): boolean {
  return pcDamageAccess(service).unconscious(actor, draft, prepared)
}
export function prepareAuthorityResourceNativePcUnconsciousRestore(
  service: unknown,
  world: import('./AuthorityOriginalSpellWorld').default,
  raw: unknown,
  clockMs: number,
  character: ProgressionState | null,
): PreparedAuthorityResources {
  return pcDamageAccess(service).prepareUnconsciousRestore(world, raw, clockMs, character)
}
export function stageAuthorityResourceOriginalPcZeroPoison(
  service: unknown,
  coordinator: unknown,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  pcDamageAccess(service).poison(coordinator, actor, draft)
}

/** Callback-free revision of one genuine resource owner. This is a read-only
 * consistency fence, not actor admission or permission to change resources. */
export function readAuthorityResourceRevision(service: unknown): string {
  const read = service && typeof service === 'object' ? revisionReaders.get(service) : undefined
  if (!read) return fail('genuine resource revision owner required')
  return read()
}

/** Scalar-only rows aligned to the exact input actor order. An unavailable
 * lane is not dead/false; the pure native host must refuse if it reaches it. */
export type AuthorityResourcePlanningLifeRow =
  | Readonly<{ index: number; status: 'unavailable' }>
  | Readonly<{ index: number; status: 'available'; id: string } & AuthorityResourceReading>
  | Readonly<{ index: number } & OriginalSourceNpcLifeReading>
export interface AuthorityResourcePlanningLifeProof {
  readonly profile: 'authority-resource-planning-life-v1'
  readonly version: 1
}
export type AuthorityResourcePlanningLifePhase =
  'unsealed' | 'prepared' | 'applying' | 'applied' | 'undone' | 'published' | 'discarded'
export interface AuthorityResourcePlanningLifeCapture {
  readonly proof: AuthorityResourcePlanningLifeProof
  readonly rows: readonly AuthorityResourcePlanningLifeRow[]
}
/** A collision observes one creature. Other actors may legitimately spend
 * fatigue in the same draft; this proof grants no full-candidate verdict. */
export interface AuthorityResourceCollisionLifeProof {
  readonly profile: 'authority-resource-collision-life-v1'
  readonly version: 1
}
export interface AuthorityResourceCollisionLifeCapture {
  readonly proof: AuthorityResourceCollisionLifeProof
  readonly dead: boolean
}
interface CollisionLifeSlice {
  readonly actorId: string | null
  readonly afterRaw: string
}
interface CollisionLifeWork {
  readonly owner: WeakRef<AuthorityResources>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly captured: AuthorityResourcePlanningLifeCapture
  readonly slice: CollisionLifeSlice
}
const collisionLives = new WeakMap<object, CollisionLifeWork>(),
  retiredCollisionLives = new WeakMap<object, WeakRef<AuthorityResources>>()
interface PlanningPhase {
  phase: AuthorityResourcePlanningLifePhase
  state: AuthorityResourceState
  epoch: number
  revision: number
  blocked: boolean
}
interface PlanningPrepared {
  readonly before: AuthorityResourceState
  readonly after: AuthorityResourceState
  readonly phase: PlanningPhase
}
interface PlanningActor {
  readonly actor: WeakRef<Entity>
  readonly map: WeakRef<AuthorityMap>
  readonly id: string
  readonly sourcePath: string
  readonly allocation: EntityPlanningAllocationStamp
  readonly binding: WeakRef<Bound> | null
}
interface PlanningSeeds {
  readonly sourceRows: readonly Readonly<{ index: number; reading: OriginalSourceNpcLifeReading }>[]
  readonly recipe: AuthorityRawPlanningData
  readonly allocations: readonly { readonly actor: WeakRef<Entity>; readonly stamp: EntityPlanningAllocationStamp }[]
  readonly documents: readonly { readonly actor: WeakRef<Entity>; readonly stamp: EntityPlanningSourceDocumentStamp }[]
}
interface PlanningLife {
  readonly owner: WeakRef<AuthorityResources>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly manager: WeakRef<Manager>
  readonly registry: WeakRef<Manager['entities']>
  readonly key: object
  readonly owned: AuthorityOwnedResourceCandidate
  readonly plan: WeakRef<OwnedPlan>
  readonly before: AuthorityResourceState
  readonly epoch: number
  readonly revision: number
  readonly beforeRaw: string
  readonly afterRaw: string
  readonly seeds: PlanningSeeds
  readonly character: string
  readonly progressionCandidates: WeakRef<WeakMap<object, unknown>>
  readonly build: string
  readonly actors: readonly PlanningActor[]
  readonly maxima: readonly {
    readonly id: string
    readonly bound: WeakRef<Bound>
    readonly maxHealth: number
    readonly maxFatigue: number
  }[]
  readonly rows: readonly AuthorityResourcePlanningLifeRow[]
}
const planningLives = new WeakMap<object, PlanningLife>(),
  retiredPlanningLives = new WeakMap<object, WeakRef<AuthorityResources>>()
const planningGet = Map.prototype.get,
  planningValues = Map.prototype.values,
  planningWeakGet = WeakMap.prototype.get,
  planningWeakDeref = WeakRef.prototype.deref,
  planningMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  planningMapNext = Object.getPrototypeOf(new Map().values()).next as (
    this: MapIterator<Bound>,
  ) => IteratorResult<Bound>,
  planningDescriptor = Object.getOwnPropertyDescriptor,
  planningPrototype = Object.getPrototypeOf,
  planningMapPrototype = GameMap.prototype,
  planningMapManagerGetter = planningDescriptor(GameMap.prototype, 'entityManager')!.get!,
  planningProgressionPrototype = CharacterProgression.prototype,
  planningProgressionRead = planningDescriptor(CharacterProgression.prototype, 'stateForDraft')?.value
function planningBounds(map: Map<string, Bound>): Bound[] {
  const count = planningMapSize.call(map) as number,
    iterator = planningValues.call(map),
    rows: Bound[] = []
  for (let i = 0; i <= count; i++) {
    const next = planningMapNext.call(iterator)
    if (next.done) {
      if (i !== count) fail('planning Bound Map size changed')
      break
    }
    if (i === count) fail('planning Bound Map traversal changed')
    rows.push(next.value)
  }
  return rows
}
function planningReference<T extends object>(value: WeakRef<T>): T | undefined {
  return planningWeakDeref.call(value) as T | undefined
}
function planningData(object: unknown, key: PropertyKey, optional = false): unknown {
  if (!object || typeof object !== 'object' || types.isProxy(object))
    fail('planning facts require genuine non-Proxy DATA')
  const descriptor = planningDescriptor(object, key)
  if (!descriptor && optional) return undefined
  if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('planning fact accessor refused: ' + String(key))
  return descriptor.value
}
/** Only maximum-dependent CharacterProgression DATA is inspected here. This
 * invokes neither progression methods nor a supplier getter. Actual full
 * source/maxima validation is separately repeated outside the pure solver. */
function planningCharacter(owner: CharacterProgression, draft: ScriptTransactionDraft): string {
  if (
    types.isProxy(owner) ||
    planningPrototype(owner) !== planningProgressionPrototype ||
    planningDescriptor(owner, 'stateForDraft') ||
    planningDescriptor(planningProgressionPrototype, 'stateForDraft')?.value !== planningProgressionRead
  )
    fail('planning requires the retained CharacterProgression DATA reader')
  const candidates = planningData(owner, 'originalQuestCandidates')
  if (!types.isWeakMap(candidates) || types.isProxy(candidates)) fail('planning progression candidate store changed')
  const candidate = planningWeakGet.call(candidates, draft),
    state = candidate ? planningData(candidate, 'after') : planningData(owner, 'state')
  if (state === null) return 'null'
  const attributes = planningData(state, 'attributes'),
    keys = ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'willpower', 'perception', 'charisma'],
    level = planningData(state, 'level'),
    creation = planningData(state, 'creation', true)
  if (!sint(level)) fail('planning progression maximum inputs are unavailable')
  let stamp = 'attributes8;'
  for (let index = 0; index < keys.length; index++) {
    const value = planningData(attributes, keys[index]!)
    if (!sint(value)) fail('planning progression maximum inputs are unavailable')
    stamp += value + ';'
  }
  // Primitive concatenation cannot consult an inherited toJSON supplier.
  return stamp + 'level;' + level + ';creation;' + (creation ? '1' : '0')
}
/** Private resource states contain only bounded scalar DATA. Validate shape
 * before copying so an owned combat row accessor is never invoked here. */
function planningEffects(effects: unknown): string {
  if (effects === null) return 'null;'
  if (!Array.isArray(effects) || types.isProxy(effects) || Object.getPrototypeOf(effects) !== Array.prototype)
    fail('planning effects require dense DATA')
  const count = planningData(effects, 'length')
  if (typeof count !== 'number' || count < 0 || count > MAX_NATIVE_EFFECTS || !dense(effects, count))
    fail('planning effects capacity changed')
  let stamp = 'effects;' + count + ';'
  for (let i = 0; i < count; i++) {
    const row = planningData(effects, String(i))
    if (!record(row, ['id', 'cause'])) fail('planning effect DATA changed')
    const id = planningData(row, 'id'),
      cause = planningData(row, 'cause')
    if (!sint(id) || !sint(cause)) fail('planning effect words changed')
    stamp += id + ';' + cause + ';'
  }
  return stamp
}
function planningRaw(state: AuthorityResourceState, count: number): string {
  if (!record(state, ['version', 'clockMs', 'sequence', 'actors'])) fail('planning resource state DATA changed')
  const version = planningData(state, 'version'),
    at = planningData(state, 'clockMs'),
    sequence = planningData(state, 'sequence'),
    actors = planningData(state, 'actors')
  if (version !== 2 || !clock(at) || !clock(sequence) || !dense(actors, count))
    fail('planning resource scalar state changed')
  let stamp = 'version2;clock;' + at + ';sequence;' + sequence + ';count;' + count + ';'
  for (let i = 0; i < count; i++) {
    const row = planningData(actors, String(i)),
      id = planningData(row, 'id'),
      hp = planningData(row, 'healthDamage'),
      ft = planningData(row, 'fatigueDamage'),
      recovery = planningData(row, 'fatigueRecoveryAtMs'),
      healthSequence = planningData(row, 'healthSequence'),
      fatigueSequence = planningData(row, 'fatigueSequence')
    if (
      !record(row, [
        'id',
        'healthDamage',
        'fatigueDamage',
        'fatigueRecoveryAtMs',
        'healthSequence',
        'fatigueSequence',
        'effects',
      ]) ||
      typeof id !== 'string' ||
      !sint(hp) ||
      !sint(ft) ||
      (recovery !== null && !clock(recovery)) ||
      !clock(healthSequence) ||
      !clock(fatigueSequence)
    )
      fail('planning resource actor DATA changed')
    stamp +=
      id.length +
      ':' +
      id +
      ';' +
      hp +
      ';' +
      ft +
      ';' +
      (recovery === null ? 'null' : 'number;' + recovery) +
      ';' +
      healthSequence +
      ';' +
      fatigueSequence +
      ';' +
      planningEffects(planningData(row, 'effects'))
  }
  return stamp
}
/** Validate the complete scalar representation and preserve its ID census,
 * but pin values only for the actually observed bound creature. A readonly
 * Source creature instead retains its existing exact Source recipe/stamps. */
function collisionLifeRaw(state: AuthorityResourceState, count: number, actorId: string | null): string {
  planningRaw(state, count)
  const actors = planningData(state, 'actors')
  let stamp = 'collision-life;count;' + count + ';',
    found = actorId === null
  for (let i = 0; i < count; i++) {
    const row = planningData(actors, String(i)),
      id = planningData(row, 'id') as string
    stamp += id.length + ':' + id + ';'
    if (id === actorId) {
      found = true
      for (const key of ['healthDamage', 'healthSequence']) stamp += (planningData(row, key) as number) + ';'
      stamp += planningEffects(planningData(row, 'effects'))
    }
  }
  if (!found) fail('collision life selected canonical actor disappeared')
  return stamp
}
function planningRegistry(manager: Manager): Manager['entities'] {
  if (types.isProxy(manager)) fail('planning facts require genuine non-Proxy DATA')
  return (
    readOwnedRegistryProperty<string, Entity>(manager, 'entities') ??
    (planningData(manager, 'entities') as Manager['entities'])
  )
}
function planningActorCurrent(row: PlanningActor, manager: Manager, registry: Manager['entities']): Entity {
  const actor = planningReference(row.actor)
  if (
    !actor ||
    planningData(actor, 'manager') !== manager ||
    planningData(actor, 'id') !== row.id ||
    planningData(actor, 'sourcePath') !== row.sourcePath ||
    planningData(actor, 'map') !== planningReference(row.map) ||
    planningRegistry(manager) !== registry ||
    (readOwnedRegistryGenerationMetadata(registry) === null &&
      (planningPrototype(registry) !== Map.prototype ||
        planningDescriptor(registry, 'get') ||
        planningDescriptor(Map.prototype, 'get')?.value !== planningGet)) ||
    planningDescriptor(WeakMap.prototype, 'get')?.value !== planningWeakGet ||
    (readOwnedRegistryGenerationMetadata(registry) !== null
      ? registryMapGet(registry, row.id)
      : planningGet.call(registry, row.id)) !== actor
  )
    fail('planning actor allocation or registry DATA changed')
  assertManagerPlanningAllocation(manager, row.allocation, actor, registry)
  return actor
}

/** One canonical mutable damage owner for explicitly owned encounters and the
 * reviewed source PC/NPC profiles. Base.health/Critter.fatigue are immutable
 * seed inputs; combat, scripts, replication and saves use this same table. */
export default class AuthorityResources {
  readonly #map: AuthorityMap
  readonly #player: ActorEntity
  readonly #progression: CharacterProgression
  readonly #assertDraft: AuthorityResourceOptions['assertDraft']
  readonly #publish: AuthorityResourceOptions['publishVitals']
  readonly #requestOriginalResting: AuthorityResourceOptions['requestOriginalResting']
  readonly #requestOriginalFatigueRecovery: AuthorityResourceOptions['requestOriginalFatigueRecovery']
  readonly #assertFinalizingDraft: AuthorityResourceOptions['assertFinalizingDraft']
  readonly #bound = new Map<string, Bound>()
  #state: AuthorityResourceState
  #epoch = 1
  #revision = 0
  #disposed = false
  readonly #owned = new WeakMap<object, OwnedPlan>()
  readonly #drafts = new WeakMap<ScriptTransactionDraft, object>()
  readonly #pending = new Map<object, DraftPlan>()
  readonly #prepared = new WeakMap<
    object,
    {
      readonly state: AuthorityResourceState
      readonly character: ProgressionState | null
      readonly unconscious: boolean
      readonly death: PcDeathState | null
      readonly npcDeaths: ReadonlyMap<string, NpcDeathState>
      readonly planning: PlanningPrepared
      review(): void
    }
  >()
  readonly #planningPrepared = new WeakMap<AuthorityOwnedResourceCandidate, PlanningPrepared>()
  readonly #planningDraftPhases = new WeakMap<AuthorityOwnedResourceCandidate, PlanningPhase>()
  #planningBusy = false
  #sourceLifePolicy: OriginalSourceNpcLifePolicy | undefined
  #originalPcDamageCoordinator: WeakRef<object> | undefined
  // Defining-owner evidence, deliberately absent from snapshot DATA. It moves
  // with the Resource receipt and cannot be supplied by a checkpoint/caller.
  #pcDying: PcDeathState | null = null
  #pcUnconscious = false
  #npcDying: ReadonlyMap<string, NpcDeathState> = new Map()
  readonly #originalNpcFatigueCoordinators = new Map<string, WeakRef<object>>()
  // Immutable verified rules outlive a mutation grant so committed rows remain
  // readable during coordinator teardown. No rule is supplied by a save.
  #expertiseContent: OriginalExpertiseContent | null = null
  #effectRecovery: { actor: AuthorityEntity; draft: ScriptTransactionDraft; kind: 'hp' | 'fatigue' | null } | null =
    null
  #healingRecovery: { actor: AuthorityEntity; draft: ScriptTransactionDraft; kind: 'hp' | 'fatigue' } | null = null
  constructor(options: AuthorityResourceOptions) {
    if (
      !options ||
      typeof options.assertDraft !== 'function' ||
      typeof options.publishVitals !== 'function' ||
      types.isProxy(options.assertDraft) ||
      types.isProxy(options.publishVitals) ||
      types.isAsyncFunction(options.assertDraft) ||
      types.isAsyncFunction(options.publishVitals)
    )
      fail('explicit synchronous draft and vitals publication services required')
    if (
      options.requestOriginalResting !== undefined &&
      (typeof options.requestOriginalResting !== 'function' ||
        types.isProxy(options.requestOriginalResting) ||
        types.isAsyncFunction(options.requestOriginalResting))
    )
      fail('explicit synchronous Resting host required')
    this.#map = options.map
    this.#player = options.player
    this.#progression = options.progression
    this.#assertDraft = options.assertDraft
    this.#publish = options.publishVitals
    this.#requestOriginalResting = options.requestOriginalResting
    this.#requestOriginalFatigueRecovery = options.requestOriginalFatigueRecovery
    this.#assertFinalizingDraft = options.assertFinalizingDraft
    const map = this.#map,
      player = this.#player,
      rules = options.ownedRules,
      retail = options.retail
    const rows: AuthorityResourceActorState[] = []
    const bind = (
      id: string,
      entity: AuthorityEntity,
      profile: AuthorityResourceProfile,
      maximum: Bound['maximum'],
      validate: () => void,
      hp = 0,
      ft = 0,
      source?: OriginalResourceSource,
      planningRule?: CombatRules['actors'][number],
    ) => {
      if (this.#bound.has(id) || Object.getOwnPropertyDescriptor(entity, 'combatLife') || !Object.isExtensible(entity))
        fail('resource actor or life projection already owned')
      this.#bound.set(id, { id, entity, profile, maximum, validate, previousLife: undefined, source, planningRule })
      rows.push({
        id,
        healthDamage: hp,
        fatigueDamage: ft,
        fatigueRecoveryAtMs: null,
        healthSequence: 0,
        fatigueSequence: 0,
        effects: source ? source.initialEffects.map(({ id, cause }) => ({ id, cause })) : null,
      })
    }
    for (const rule of rules?.actors ?? []) {
      const matches =
        rule.side === 'player' ? [player] : authorityEntities(map).filter(entity => entity.sourcePath === rule.id)
      if (matches.length !== 1) fail('owned resource actor absent or duplicated')
      const entity = matches[0]!,
        base = entity.base,
        critter = entity.critter,
        manager = map.entityManager as unknown,
        prototype = base.prototype,
        baseProto = Reflect.get(base, '_prototype'),
        critterProto = critter && Reflect.get(critter, '_prototype'),
        alias = Reflect.get(entity, 'prototype'),
        canonical = manager instanceof Manager ? manager.prototypes.get(String(prototype)) : undefined,
        lease = manager instanceof Manager ? originalCapture.call(manager, entity as unknown as Entity) : undefined,
        health = Reflect.get(base, 'health'),
        fatigue = critter && Reflect.get(critter, 'fatigue'),
        sourceHealth = JSON.stringify(health && [health.points, health.adjustment, health.damage]),
        sourceFatigue = JSON.stringify(fatigue && [fatigue.points, fatigue.adjustment, fatigue.damage])
      if (
        !critter ||
        critter.combatSupported !== true ||
        base.type !== (rule.side === 'player' ? 'Pc' : 'Npc') ||
        !sameAuthorityWorld(map, entity.map)
      )
        fail('owned actor requires its explicit combat declaration')
      const validate = () => {
        if (
          this.#disposed ||
          (lease && !lease.isCurrent()) ||
          !sameAuthorityWorld(map, entity.map) ||
          map.entityManager.entities.get(entity.id) !== entity ||
          entity.base !== base ||
          entity.critter !== critter ||
          base.prototype !== prototype ||
          Reflect.get(base, '_prototype') !== baseProto ||
          Reflect.get(critter, '_prototype') !== critterProto ||
          Reflect.get(entity, 'prototype') !== alias ||
          critter.combatSupported !== true ||
          (manager instanceof Manager && manager.prototypes.get(String(prototype)) !== canonical) ||
          Reflect.get(base, 'health') !== health ||
          Reflect.get(critter, 'fatigue') !== fatigue ||
          JSON.stringify(health && [health.points, health.adjustment, health.damage]) !== sourceHealth ||
          JSON.stringify(fatigue && [fatigue.points, fatigue.adjustment, fatigue.damage]) !== sourceFatigue
        )
          fail('owned resource allocation or immutable seed changed')
      }
      bind(
        rule.id,
        entity,
        'owned-combat',
        character => {
          const attributes = rule.side === 'player' ? character?.attributes : rule.attributes,
            level = rule.side === 'player' ? character?.level : rule.level
          if (!attributes || level === undefined) fail('canonical owned character build unavailable')
          return character?.creation && rule.side === 'player'
            ? deriveCreatedStats(attributes, level)
            : deriveNeutralStats(attributes, level)
        },
        validate,
        0,
        0,
        undefined,
        rule,
      )
    }
    if (retail) {
      if (retail.realtime !== true) fail('explicit reviewed realtime source mode required')
      this.#sourceLifePolicy = captureOriginalSourceNpcLifePolicy(map, retail.catalog)
      for (const source of captureOriginalResourceSources({
        map,
        player,
        catalog: retail.catalog,
        actorIds: retail.actorIds,
      })) {
        bind(
          source.id,
          source.entity,
          source.profile,
          source.maximum,
          source.validate,
          source.initialHealthDamage,
          source.initialFatigueDamage,
          source,
        )
      }
    }
    this.#state = freeze({ version: 2, clockMs: 0, sequence: 0, actors: rows })
    for (const row of rows)
      Object.defineProperty(this.#binding(row.id).entity, 'combatLife', {
        value: this.#reading(row).life,
        writable: true,
        configurable: true,
        enumerable: true,
      })
    const owner = new WeakRef(this)
    reviewers.set(this, (entity, draft, prepared) => {
      const current = owner.deref()
      if (!current) return fail('resource owner expired')
      return current.#readActor(entity, draft, prepared)
    })
    sourceActorWordReaders.set(this, (entity, draft) => {
      const current = owner.deref()
      if (!current) return fail('resource owner expired')
      return current.#readPhysicalActorWords(entity, draft)
    })
    pc64ResistanceReaders.set(this, (entity, type, draft) => {
      const current = owner.deref()
      if (!current) return fail('resource owner expired')
      return current.#readPc64ResistanceSource(entity, type, draft)
    })
    const current = () => {
      const value = owner.deref()
      if (!value) return fail('resource owner expired')
      return value
    }
    originalPcDamageAccess.set(
      this,
      Object.freeze<OriginalPcDamageAccess>({
        bind: (coordinator, actor) => current().#bindOriginalPcDamage(coordinator, actor),
        assertDyingVeto: (actor, draft) => current().#assertOriginalPcDyingVetoReading(actor, draft),
        deathReading: (actor, draft, finalizing) => current().#originalPcDeathReading(actor, draft, finalizing),
        finalizingDeath: (actor, draft) => current().#finalizingOriginalPcDeath(actor, draft),
        deathCheckpoint: actor => current().#originalPcDeathCheckpoint(actor),
        preparedDeath: (actor, prepared) => current().#preparedPcDeath(actor, prepared),
        prepareDeathRestore: (world, raw, clockMs, character) =>
          current().#prepareNativePcDeathRestore(world, raw, clockMs, character),
        read: (actor, draft) => current().#readOriginalPcDamage(actor, draft),
        hp: (coordinator, actor, damage, expected, draft) =>
          current().#stageOriginalPcHpDamage(coordinator, actor, damage, expected, draft),
        dyingVeto: (coordinator, actor, damage, healthSequence, draft) =>
          current().#stageOriginalPcDyingVeto(coordinator, actor, damage, healthSequence, draft),
        death: (coordinator, actor, result, damage, healthSequence, draft) =>
          current().#stageOriginalPcDeath(coordinator, actor, result, damage, healthSequence, draft),
        fatigue: (coordinator, actor, draft) => current().#stageOriginalPcZeroFatigue(coordinator, actor, draft),
        fatigueAbsolute: (coordinator, actor, damage, expectedBefore, draft) =>
          current().#stageOriginalPcFatigue(coordinator, actor, damage, expectedBefore, draft),
        unconscious: (actor, draft, prepared) => current().#originalPcUnconscious(actor, draft, prepared),
        prepareUnconsciousRestore: (world, raw, clockMs, character) =>
          current().#prepareNativePcUnconsciousRestore(world, raw, clockMs, character),
        poison: (coordinator, actor, draft) => current().#stageOriginalPcZeroPoison(coordinator, actor, draft),
      }),
    )
    revisionReaders.set(this, () => {
      const current = owner.deref()
      if (!current) return fail('resource owner expired')
      current.#live()
      return `${current.#epoch}/${current.#revision}/${current.#state.clockMs}/${current.#state.sequence}`
    })
    this.validateCurrent()
  }
  //4EAB00/60 pass literal param6=0: include innate causes.603AD8 is
  // the original Special table pointer, not a process-global filter setting.
  readonly #sourceSpecialPolicy = Object.freeze({ profile: 'original-critical-param6-zero-v1', ignoreInnate: false })
  readonly #specialEffectsCache = new WeakMap<
    NonNullable<AuthorityResourceActorState['effects']>,
    readonly OriginalResourceEffect[]
  >()
  #live(): void {
    if (this.#disposed) fail('resource owner ended')
  }
  #boundRaw(id: string): Bound {
    const row = this.#bound.get(id)
    if (!row) return fail('actor has no admitted canonical resources')
    return row
  }
  #binding(id: string): Bound {
    const row = this.#boundRaw(id)
    row.validate()
    return row
  }
  #character(draft?: ScriptTransactionDraft): ProgressionState | null {
    return typeof this.#progression.stateForDraft === 'function'
      ? this.#progression.stateForDraft(draft)
      : typeof this.#progression.combatStats === 'function'
        ? this.#progression.combatStats()
        : null
  }
  #maximum(
    row: AuthorityResourceActorState,
    character: ProgressionState | null,
  ): { maxHealth: number; maxFatigue: number } {
    const bound = this.#boundRaw(row.id),
      source = bound.source
    if (!source) {
      bound.validate()
      return bound.maximum(character)
    }
    if (!row.effects) fail('current Source effects required for resource maxima')
    let special = this.#specialEffectsCache.get(row.effects)
    if (!special) {
      special = Object.freeze(
        row.effects.map(effect => {
          const seed = source.initialEffects.find(seed => seed.id === effect.id),
            rule = seed?.rule ?? (this.#expertiseContent && expertiseRule.call(this.#expertiseContent, effect.id))
          if (!rule) fail('current effect lacks verified immutable content')
          return Object.freeze({ cause: effect.cause, changes: rule.special })
        }),
      )
      this.#specialEffectsCache.set(row.effects, special)
    }
    return source.maximum(character, special)
  }
  #build(state = this.#state, character = this.#character()): string {
    return JSON.stringify(
      [...this.#bound.values()].map(row => [row.id, this.#maximum(this.#row(state, row.id), character)]),
    )
  }
  #row(state: AuthorityResourceState, id: string): AuthorityResourceActorState {
    const row = state.actors.find(row => row.id === id)
    if (!row) return fail('canonical resource row missing')
    return row
  }
  #deathMaxima(
    row: AuthorityResourceActorState,
    death: PcDeathState | NpcDeathState,
    character = this.#character(),
  ): AuthorityOriginalDeathMaxima {
    const maxHitPoints = this.#maximum(row, character).maxHealth
    if (
      !sint(death.damageAtDeath) ||
      !sint(death.maxHealthAtDeath) ||
      death.maxHealthAtDeath < 1 ||
      death.damageAtDeath < death.maxHealthAtDeath ||
      (death.result.outcome === 'completed' && death.damageAtDeath !== 32000) ||
      row.healthDamage !== ((death.damageAtDeath + maxHitPoints - death.maxHealthAtDeath) | 0)
    )
      fail('death maximum adjustment lost its actual causal writer')
    return Object.freeze({
      healthDamageAtDeath: death.damageAtDeath,
      maxHitPointsAtDeath: death.maxHealthAtDeath,
      maxHitPoints,
    })
  }
  #reading(row: AuthorityResourceActorState, character = this.#character()): AuthorityResourceReading {
    const bound = this.#boundRaw(row.id),
      maximum = this.#maximum(row, character),
      hitPoints = originalCurrentResource(maximum.maxHealth, row.healthDamage),
      fatiguePoints = originalCurrentResource(maximum.maxFatigue, row.fatigueDamage)
    return Object.freeze({
      hitPoints,
      maxHitPoints: maximum.maxHealth,
      fatiguePoints,
      maxFatigue: maximum.maxFatigue,
      life: hitPoints < 1 ? 'dead' : fatiguePoints < 1 ? 'unconscious' : 'conscious',
      profile: bound.profile,
      healthSequence: row.healthSequence,
      fatigueSequence: row.fatigueSequence,
    })
  }
  #readActor(
    entity: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    prepared?: PreparedAuthorityResources,
  ): AuthorityResourceReading {
    this.#live()
    const bound = [...this.#bound.values()].find(row => row.entity === entity)
    if (!bound) return fail('entity is not this resource owner allocation')
    bound.validate()
    if (draft) {
      sync(this.#assertDraft(draft))
      return this.readResources(bound.id, draft)!
    }
    const candidate = prepared && this.#prepared.get(prepared)
    if (prepared && !candidate) return fail('foreign resource restore/transition candidate')
    candidate?.review()
    return this.#reading(
      this.#row(candidate?.state ?? this.#state, bound.id),
      candidate ? candidate.character : this.#character(),
    )
  }
  assertActor(entity: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    this.#readActor(entity, draft)
  }
  #readPhysicalActorWords(entity: AuthorityEntity, draft?: ScriptTransactionDraft): OriginalSourceActorWords {
    const read = () => {
      this.#live()
      // Compare allocation identity before observing any supplied actor field.
      const bound = [...this.#bound.values()].find(row => row.entity === entity),
        source = bound?.source,
        epoch = this.#epoch
      if (!bound || !source || bound.profile === 'owned-combat')
        fail('physical actor words require an admitted Source resource allocation')
      const getter = source.sourceActorWords,
        header = createAuthorityRawPlanningData(),
        close = () => {
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.entity !== entity ||
            bound.source !== source ||
            source.sourceActorWords !== getter
          )
            fail('Source actor word binding changed')
        }
      try {
        for (const key of sourceMotionHeaderKeys) rawOwn(header, entity, key)
        const critter = rawOwn(header, entity, 'critter'),
          spell = rawOwn(header, entity, 'spell')
        rawField(header, rawField(header, critter, 'flags'), '_set')
        rawField(header, rawField(header, spell, 'flags'), '_set')
        bound.validate()
        assertAuthorityRawPlanningData(header)
        const words = sourceApply(getter, source, [
          () => {
            bound.validate()
            if (draft !== undefined) sync(this.#assertDraft(draft))
            close()
          },
        ]) as OriginalSourceActorWords
        close()
        assertAuthorityRawPlanningData(header)
        close()
        return words
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    }
    return draft === undefined ? read() : this.#operation(draft, read)
  }
  /** Detached current native list from this defining owner. Draft and restore
   * reads use the very same private candidate as health/fatigue, never a caller
   * supplied list or a second coordinator's journal. */
  readOriginalEffects(
    entity: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    prepared?: PreparedAuthorityResources,
  ): readonly AuthorityResourceEffect[] {
    if (draft && prepared) fail('select one resource candidate')
    this.#readActor(entity, draft, prepared)
    const bound = [...this.#bound.values()].find(row => row.entity === entity)!
    if (!bound.source) fail('native effects require actual Source resources')
    const candidate = draft
        ? this.#plan(this.#candidate(draft).owned).after
        : prepared
          ? this.#prepared.get(prepared)!.state
          : this.#state,
      effects = this.#row(candidate, bound.id).effects
    if (effects === null) fail('native Source effect list unavailable')
    return Object.freeze(effects.map(effect => Object.freeze({ ...effect })))
  }
  /** True only while this private native effect setter is requesting the real
   * queue host. The actual Server uses it instead of borrowing a damage frame. */
  isOriginalEffectRecoveryRequest(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    kind: 'hp' | 'fatigue',
  ): boolean {
    this.#live()
    sync(this.#assertDraft(draft))
    const active = this.#effectRecovery
    return !!active && active.actor === actor && active.draft === draft && active.kind === kind
  }
  isOriginalHealingRecoveryRequest(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    kind: 'hp' | 'fatigue',
  ): boolean {
    this.#live()
    sync(this.#assertDraft(draft))
    const active = this.#healingRecovery
    return !!active && active.actor === actor && active.draft === draft && active.kind === kind
  }
  #requestHealingRecovery(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    kind: 'hp' | 'fatigue',
    review: () => void,
  ): void {
    if (this.#healingRecovery) fail('native healing recovery is nonreentrant')
    const request = kind === 'hp' ? this.#requestOriginalResting : this.#requestOriginalFatigueRecovery
    if (!request) fail('native healing requires its actual recovery queue host')
    this.#healingRecovery = { actor, draft, kind }
    try {
      sync(request(actor, draft))
      review()
    } finally {
      this.#healingRecovery = null
    }
  }
  stageOriginalCritterEffect(
    owner: AuthorityOriginalExpertiseEffects,
    actor: AuthorityEntity,
    effect: number,
    cause: number | null,
    draft: ScriptTransactionDraft,
  ): void {
    this.#operation(draft, () => {
      const grant = expertiseOwners.get(this),
        bound = [...this.#bound.values()].find(row => row.entity === actor),
        content = this.#expertiseContent
      if (
        !grant ||
        grant.owner !== owner ||
        !bound?.source ||
        !content ||
        !sint(effect) ||
        (cause !== null && !sint(cause))
      )
        fail('actual matching Source effect coordinator and signed operands required')
      bound.validate()
      expertiseRule.call(content, effect)
      const pc = actor === this.#player
      if (!pc && effect !== 318) fail('NPC mutations require the declared resource-effect profile')
      if (pc && this.#character(draft)?.creation) fail('created PC effects require their original writer')
      if (this.#effectRecovery) fail('native effect mutation is nonreentrant')
      if (effect === 318) {
        if (!this.#requestOriginalResting || !this.#requestOriginalFatigueRecovery || !this.#assertFinalizingDraft)
          fail('resource effects require their actual recovery queue hosts')
        if (pc) this.#originalPcDamageOwner(bound)
        else this.#originalNpcFatigueOwner(bound)
      }
      const world = grant.services(owner, this, actor, draft),
        candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        character = this.#character(draft),
        before = this.#reading(row, character),
        oldHealthDamage = row.healthDamage,
        oldFatigueDamage = row.fatigueDamage,
        seed = bound.source.initialEffects.length,
        death = pc ? plan.pcDying : plan.npcDying.get(bound.id),
        active = { actor, draft, kind: null as 'hp' | 'fatigue' | null }
      if (
        !row.effects ||
        before.fatiguePoints < 1 ||
        (before.life === 'dead' &&
          (!death || death.damage !== row.healthDamage || death.healthSequence !== row.healthSequence))
      )
        fail('effect mutation requires supported current resources and genuine death provenance')
      const current = () => {
        if (
          this.#effectRecovery !== active ||
          this.#plan(candidate.owned) !== plan ||
          this.#row(plan.after, bound.id) !== row
        )
          fail('native effect resource candidate changed')
        bound.validate()
      }
      const recovery = (kind: 'hp' | 'fatigue') => {
        active.kind = kind
        try {
          sync((kind === 'hp' ? this.#requestOriginalResting : this.#requestOriginalFatigueRecovery)!(actor, draft))
          current()
        } finally {
          active.kind = null
        }
      }
      const hp = (value: number) => {
        current()
        const expected = Math.max(
          0,
          (oldHealthDamage + this.#reading(row, character).maxHitPoints - before.maxHitPoints) | 0,
        )
        if (!sint(value) || value !== expected || row.healthDamage !== oldHealthDamage)
          fail('effect HP setter must apply its exact signed maximum delta')
        row.healthDamage = value
        // This is a max adjustment, not another Dying invocation. Preserve a
        // completed/vetoed death's causal health sequence and immutable tape.
        this.#note(plan, bound.id, 'hp', before, candidate.changes, character, before.life === 'dead')
        if (death) {
          const updated = Object.freeze({ ...death, damage: value })
          if (pc) plan.pcDying = updated as PcDeathState
          else plan.npcDying = new Map(plan.npcDying).set(bound.id, updated as NpcDeathState)
        }
        if (value > 0) recovery('hp')
      }
      const fatigue = (value: number) => {
        current()
        const prior = this.#reading(row, character),
          expected = Math.max(0, (oldFatigueDamage + prior.maxFatigue - before.maxFatigue) | 0)
        if (
          !sint(value) ||
          value !== expected ||
          row.fatigueDamage !== oldFatigueDamage ||
          originalCurrentResource(prior.maxFatigue, value) < 1
        )
          fail('effect Fatigue setter needs exact maximum delta and its closed conscious transition')
        row.fatigueDamage = value
        this.#note(plan, bound.id, 'fatigue', prior, candidate.changes, character)
        if (value > 0) recovery('fatigue')
      }
      const ports: OriginalEffectMutationHost = {
        objectType: () => (actor.base.type === 'Pc' ? 15 : 16),
        strength: world.strength,
        carryState: world.carryState,
        maximumHitPoints: () => this.#reading(row, character).maxHitPoints,
        maximumFatigue: () => this.#reading(row, character).maxFatigue,
        effectCount: () => row.effects!.length,
        effectId: i => row.effects![i]!.id,
        appendEffect: (id, value) => {
          current()
          if (id !== effect || value !== cause || row.effects!.length >= MAX_NATIVE_EFFECTS)
            fail('bounded matching effect append required')
          row.effects!.push(Object.freeze({ id, cause: value }))
        },
        removeEffectAt: i => {
          current()
          if (!Number.isInteger(i) || i < seed || row.effects![i]?.id !== effect)
            fail('matching mutable effect slot required')
          row.effects!.splice(i, 1)
        },
        refreshCarry: () => fail('admitted manual/resource effects cannot change Strength'),
        hitPointDamage: () => row.healthDamage,
        setHitPointDamage: value => hp(Math.max(0, value)),
        fatigueDamage: () => row.fatigueDamage,
        setFatigueDamage: value => fatigue(Math.max(0, value)),
        notifyInventorySpeed: world.notifyInventorySpeed,
      }
      this.#effectRecovery = active
      try {
        if (cause === null) removeOriginalEffect(ports, effect)
        else addOriginalEffect(ports, effect, cause)
        current()
        this.#checkEffects(row.effects, bound)
      } finally {
        this.#effectRecovery = null
      }
    })
  }
  /** Collision queries may reach initial Source NPCs without mutable Resource
   * ownership. Their current, verified HP is observation only. Retain just that
   * allocation and its Source operands, so later damage to another canonical
   * actor in this same transaction does not invalidate the observation. */
  readCollisionHitPoints(entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
    this.#live()
    sync(this.#assertDraft(draft))
    return draft.guard(() => {
      if (planningBounds(this.#bound).some(row => row.entity === entity))
        return this.#readActor(entity, draft).hitPoints
      const policy = this.#sourceLifePolicy
      if (!policy) fail('collision HP requires canonical or verified original Source resources')
      const map = this.#map,
        manager = map.entityManager as unknown as Manager,
        registry = planningRegistry(manager),
        allocation = captureManagerPlanningAllocation(manager, entity as unknown as Entity, registry),
        recipe = createAuthorityRawPlanningData()
      let open = true
      const close = () => {
        if (open) {
          open = false
          disposeAuthorityRawPlanningData(recipe)
          disposeManagerPlanningAllocation(manager, allocation)
        }
      }
      try {
        if (rawOwn(recipe, entity, 'map') !== map || rawOwn(recipe, manager, 'entities') !== registry)
          fail('collision Source map or Manager differs')
        if (planningDescriptor(map, 'entityManager')) {
          if (rawOwn(recipe, map, 'entityManager') !== manager) fail('collision Source map Manager differs')
        } else {
          if (planningPrototype(map) !== planningMapPrototype) fail('collision Source map getter differs')
          rawAccessor(recipe, planningMapPrototype, 'entityManager', planningMapManagerGetter)
          rawOwn(recipe, map, 'entityManager')
          if (rawOwn(recipe, rawOwn(recipe, map, 'world'), 'entityManager') !== manager)
            fail('collision Source world Manager differs')
        }
        const reading = captureOriginalSourceNpcLife(policy, manager, entity as unknown as Entity, recipe)
        if (!reading) fail('collision NPC has no verified readonly Source HP')
        const current = () => {
          this.#live()
          if (
            !open ||
            this.#map !== map ||
            this.#sourceLifePolicy !== policy ||
            planningBounds(this.#bound).some(row => row.entity === entity)
          )
            fail('collision Source resource admission changed')
          assertManagerPlanningAllocation(manager, allocation, entity as unknown as Entity, registry)
          assertAuthorityRawPlanningData(recipe)
        }
        current()
        draft.enlist({ preflightApply: current, apply() {}, rollback: close, publish: close, discard: close })
        return reading.hitPoints
      } catch (error) {
        close()
        throw error
      }
    })
  }
  /** Observation only: no new Resource plan or draft mutator can be obtained
   * while the actual Engine finalizes its joint Resource/time-event state. */
  readFinalizingActor(entity: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityResourceReading {
    this.#live()
    if (!this.#assertFinalizingDraft) fail('actual finalizing Engine owner required')
    sync(this.#assertFinalizingDraft(draft))
    const bound = [...this.#bound.values()].find(row => row.entity === entity)
    if (!bound) fail('finalizing entity belongs to another Resource owner')
    bound.validate()
    const token = this.#drafts.get(draft),
      candidate = token && this.#pending.get(token)
    if (candidate?.prepared) return this.#readActor(entity, undefined, candidate.prepared)
    return this.#reading(
      this.#row(candidate ? this.#plan(candidate.owned).after : this.#state, bound.id),
      this.#character(draft),
    )
  }
  #originalPcBound(actor: AuthorityEntity): Bound {
    this.#live()
    const bound = sourceApply(sourceMapGet, this.#bound, [this.#player.id]) as Bound | undefined
    if (
      !bound ||
      bound.entity !== actor ||
      actor !== this.#player ||
      bound.profile !== 'original-pc64' ||
      actor.id !== '0' ||
      actor.sourcePath !== '16086.json'
    )
      return fail('actual admitted Source PC64 allocation required')
    bound.validate()
    return bound
  }
  #originalPcDamageOwner(bound: Bound, supplied?: unknown, draft?: ScriptTransactionDraft): object {
    const owner = this.#originalPcDamageCoordinator?.deref()
    if (!owner || (supplied !== undefined && owner !== supplied))
      return fail('live original PC damage coordinator required')
    assertAuthoritySourcePcScriptDamageCoordinator(owner, this, bound.entity, draft)
    return owner
  }
  #bindOriginalPcDamage(coordinator: unknown, actor: AuthorityEntity): void {
    const bound = this.#originalPcBound(actor)
    if (
      !coordinator ||
      typeof coordinator !== 'object' ||
      this.#pending.size ||
      !this.#requestOriginalResting ||
      bound.source!.initialFatigueDamage !== 0
    )
      return fail('Source PC damage requires its idle Resource/Resting host and zero-fatigue source')
    assertAuthoritySourcePcScriptDamageCoordinator(coordinator, this, actor)
    const previous = this.#originalPcDamageCoordinator?.deref()
    if (this.#originalPcDamageCoordinator && previous !== coordinator)
      return fail('original PC damage coordinator cannot be replaced')
    const previousBinding = this.#originalPcDamageCoordinator
    try {
      this.#originalPcDamageCoordinator ??= new WeakRef(coordinator)
      this.validateCurrent()
    } catch (error) {
      this.#originalPcDamageCoordinator = previousBinding
      throw error
    }
  }
  #readOriginalPcDamage(actor: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalPcDamageState {
    return this.#operation(draft, () => {
      const bound = this.#originalPcBound(actor),
        token = this.#drafts.get(draft),
        candidate = token && this.#pending.get(token),
        state = candidate ? this.#plan(candidate.owned).after : this.#state,
        row = this.#row(state, bound.id)
      return Object.freeze({
        ...this.#reading(row, this.#character(draft)),
        profile: 'original-pc64',
        healthDamage: row.healthDamage,
        fatigueDamage: row.fatigueDamage,
        fatigueRecoveryAtMs: row.fatigueRecoveryAtMs,
      })
    })
  }
  #originalNpcBound(actor: AuthorityEntity): Bound {
    this.#live()
    if (!actor || typeof actor !== 'object' || sourceIsProxy(actor)) fail('actual admitted Source NPC required')
    const path = sourceDescriptor(actor, 'sourcePath'),
      bound =
        path && sourceOwn(path, 'value')
          ? (sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined)
          : undefined
    if (
      !bound ||
      bound.entity !== actor ||
      !bound.source ||
      bound.profile === 'owned-combat' ||
      bound.profile === 'original-pc64'
    )
      fail('actual admitted Source NPC required')
    bound.validate()
    return bound
  }
  #originalNpcFatigueOwner(bound: Bound, supplied?: unknown, draft?: ScriptTransactionDraft): object {
    const owner = this.#originalNpcFatigueCoordinators.get(bound.id)?.deref()
    if (!owner || (supplied !== undefined && owner !== supplied)) fail('live original NPC fatigue coordinator required')
    if (isAuthorityNativeRunningFatigueCoordinator(owner))
      assertAuthorityNativeRunningFatigueCoordinator(owner, this, bound.entity, draft)
    else if (isAuthorityNativeNpcDamageCoordinator(owner))
      assertAuthorityNativeNpcDamageCoordinator(owner, this, bound.entity, draft)
    else if (isAuthoritySourceNpcResourceCoordinator(owner))
      assertAuthoritySourceNpcResourceCoordinator(owner, this, bound.entity, draft)
    else assertAuthoritySourceNpcScriptDamageCoordinator(owner, this, bound.entity, draft)
    return owner
  }
  bindOriginalNpcFatigueCoordinator(coordinator: unknown, actor: AuthorityEntity): void {
    const bound = this.#originalNpcBound(actor)
    if (
      !coordinator ||
      typeof coordinator !== 'object' ||
      this.#pending.size ||
      !this.#requestOriginalFatigueRecovery ||
      !this.#requestOriginalResting ||
      !this.#assertFinalizingDraft ||
      bound.source!.initialHealthDamage < 0 ||
      originalCurrentResource(bound.maximum(this.#character()).maxHealth, bound.source!.initialHealthDamage) < 1 ||
      originalCurrentResource(bound.maximum(this.#character()).maxFatigue, bound.source!.initialFatigueDamage) < 1
    )
      fail('NPC Fatigue requires its idle native queue hosts and conscious Source seed')
    if (isAuthorityNativeRunningFatigueCoordinator(coordinator))
      assertAuthorityNativeRunningFatigueCoordinator(coordinator, this, actor)
    else if (isAuthorityNativeNpcDamageCoordinator(coordinator))
      assertAuthorityNativeNpcDamageCoordinator(coordinator, this, actor)
    else if (isAuthoritySourceNpcResourceCoordinator(coordinator))
      assertAuthoritySourceNpcResourceCoordinator(coordinator, this, actor)
    else assertAuthoritySourceNpcScriptDamageCoordinator(coordinator, this, actor)
    const previous = this.#originalNpcFatigueCoordinators.get(bound.id)
    if (previous && previous.deref() !== coordinator) fail('original NPC Fatigue coordinator cannot be replaced')
    try {
      if (!previous) this.#originalNpcFatigueCoordinators.set(bound.id, new WeakRef(coordinator))
      this.validateCurrent()
    } catch (error) {
      if (!previous) this.#originalNpcFatigueCoordinators.delete(bound.id)
      throw error
    }
  }
  readOriginalNpcFatigueState(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): AuthorityResourceReading &
    Readonly<{ healthDamage: number; fatigueDamage: number; fatigueRecoveryAtMs: number | null }> {
    return this.#operation(draft, () => {
      const bound = this.#originalNpcBound(actor),
        token = this.#drafts.get(draft),
        candidate = token && this.#pending.get(token),
        row = this.#row(candidate ? this.#plan(candidate.owned).after : this.#state, bound.id)
      return Object.freeze({
        ...this.#reading(row, this.#character(draft)),
        healthDamage: row.healthDamage,
        fatigueDamage: row.fatigueDamage,
        fatigueRecoveryAtMs: row.fatigueRecoveryAtMs,
      })
    })
  }
  stageOriginalNpcZeroHp(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const bound = this.#originalNpcBound(actor)
      if (isAuthorityNativeRunningFatigueCoordinator(this.#originalNpcFatigueOwner(bound, coordinator, draft)))
        fail('Native running-fatigue owner cannot write HP or Poison')
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        character = this.#character(draft),
        before = this.#reading(row, character)
      if (row.healthDamage !== 0 || before.life !== 'conscious')
        fail('NPC zero HP setter requires its current healthy conscious branch')
      row.healthDamage = 0
      this.#originalNpcFatigueOwner(bound, coordinator, draft)
      this.#note(plan, bound.id, 'hp', before, candidate.changes, character)
    })
  }
  stageOriginalNpcHpAbsolute(
    coordinator: unknown,
    actor: AuthorityEntity,
    damage: number,
    expectedBefore: number,
    draft: ScriptTransactionDraft,
  ): void {
    this.#operation(draft, () => {
      const bound = this.#originalNpcBound(actor)
      if (isAuthorityNativeRunningFatigueCoordinator(this.#originalNpcFatigueOwner(bound, coordinator, draft)))
        assertAuthorityNativeActorHealthCoordinator(coordinator, this, actor, draft)
      if (!this.#requestOriginalResting || !sint(damage) || damage < 0 || !sint(expectedBefore) || expectedBefore < 0)
        fail('NPC native absolute HP requires its Resting host and nonnegative signed32 damage')
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        character = this.#character(draft),
        before = this.#reading(row, character)
      if (before.life !== 'conscious' && before.life !== 'dead')
        fail('NPC unconscious HP needs its original status owner')
      if (before.life === 'dead' || originalCurrentResource(before.maxHitPoints, damage) < 1) {
        assertAuthorityNativeNpcDyingStage(coordinator, this, actor, draft, 'hp', damage, expectedBefore)
        if (!plan.npcLethal.has(bound.id))
          plan.npcLethal.set(
            bound.id,
            Object.freeze({
              coordinator: new WeakRef(this.#originalNpcFatigueOwner(bound, coordinator, draft)),
              beforeRaw: planningRaw(plan.after, this.#bound.size),
            }),
          )
      }
      if (row.healthDamage !== expectedBefore) fail('native NPC HP changed before its absolute write')
      row.healthDamage = damage
      if (damage > 0) {
        sync(this.#requestOriginalResting(actor, draft))
        if (
          this.#plan(candidate.owned) !== plan ||
          this.#row(plan.after, bound.id) !== row ||
          row.healthDamage !== damage
        )
          fail('NPC Resting host changed Resource preparation')
      }
      this.#originalNpcFatigueOwner(bound, coordinator, draft)
      if (isAuthorityNativeRunningFatigueCoordinator(coordinator))
        assertAuthorityNativeActorHealthCoordinator(coordinator, this, actor, draft)
      this.#note(plan, bound.id, 'hp', before, candidate.changes, character)
    })
  }
  stageOriginalNpcFatigueAbsolute(
    coordinator: unknown,
    actor: AuthorityEntity,
    damage: number,
    expectedBefore: number,
    draft: ScriptTransactionDraft,
  ): void {
    this.#operation(draft, () => {
      const bound = this.#originalNpcBound(actor)
      this.#originalNpcFatigueOwner(bound, coordinator, draft)
      if (
        !this.#requestOriginalFatigueRecovery ||
        !sint(damage) ||
        damage < 0 ||
        !sint(expectedBefore) ||
        expectedBefore < 0
      )
        fail('NPC native absolute Fatigue requires its queue and nonnegative signed32 damage')
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        character = this.#character(draft),
        before = this.#reading(row, character)
      if (before.life === 'dead')
        assertAuthorityNativeNpcDyingStage(coordinator, this, actor, draft, 'fatigue', damage, expectedBefore)
      if (
        (before.life !== 'conscious' && before.life !== 'dead') ||
        row.fatigueRecoveryAtMs !== null ||
        originalCurrentResource(before.maxFatigue, damage) < 1
      )
        fail('NPC unconscious Fatigue requires its original status and animation transitions')
      if (row.fatigueDamage !== expectedBefore) fail('native NPC Fatigue changed before its absolute write')
      this.#writeOriginalFatigue(bound, 16, damage, draft)
      this.#originalNpcFatigueOwner(bound, coordinator, draft)
    })
  }
  stageOriginalNpcZeroPoison(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const bound = this.#originalNpcBound(actor)
      if (isAuthorityNativeRunningFatigueCoordinator(this.#originalNpcFatigueOwner(bound, coordinator, draft)))
        assertAuthorityNativeActorHealthCoordinator(coordinator, this, actor, draft)
      this.readSourceNpcConstitution(actor, draft)
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        character = this.#character(draft),
        before = this.#reading(row, character)
      this.#originalNpcFatigueOwner(bound, coordinator, draft)
      if (isAuthorityNativeRunningFatigueCoordinator(coordinator))
        assertAuthorityNativeActorHealthCoordinator(coordinator, this, actor, draft)
      this.#note(plan, bound.id, 'poison', before, candidate.changes, character)
    })
  }
  stageOriginalNpcDeath(
    coordinator: unknown,
    actor: AuthorityEntity,
    result: AuthorityNativeNpcDeathResult,
    damage: number,
    healthSequence: number,
    draft: ScriptTransactionDraft,
  ): void {
    this.#operation(draft, () => {
      const bound = this.#originalNpcBound(actor),
        owner = this.#originalNpcFatigueOwner(bound, coordinator, draft)
      assertAuthorityNativeNpcDeathResult(coordinator, this, actor, draft, result, damage, healthSequence)
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        lethal = plan.npcLethal.get(bound.id)
      if (
        plan.npcDying.has(bound.id) ||
        lethal?.coordinator.deref() !== owner ||
        row.healthDamage !== damage ||
        row.healthSequence !== healthSequence ||
        this.#reading(row, this.#character(draft)).life !== 'dead' ||
        (result.outcome === 'completed' && damage !== 32000)
      )
        fail('completed NPC death must retain its exact original lethal HP writer')
      plan.npcDying = new Map([
        ...plan.npcDying,
        [
          bound.id,
          Object.freeze({
            coordinator: new WeakRef(owner),
            damage,
            healthSequence,
            damageAtDeath: damage,
            maxHealthAtDeath: this.#reading(row, this.#character(draft)).maxHitPoints,
            beforeRaw: lethal.beforeRaw,
            afterRaw: planningRaw(plan.after, this.#bound.size),
            result,
          }),
        ],
      ])
    })
  }
  readOriginalNpcDeath(
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
  ): Readonly<{
    clockMs: number
    healthDamage: number
    healthSequence: number
    healthDamageAtDeath: number
    maxHitPointsAtDeath: number
    maxHitPoints: number
    result: AuthorityNativeNpcDeathResult
  }> | null {
    return this.#originalNpcDeathReading(actor, draft, false)
  }
  readFinalizingOriginalNpcDeath(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): ReturnType<AuthorityResources['readOriginalNpcDeath']> {
    this.#live()
    if (!this.#assertFinalizingDraft) fail('actual finalizing NPC death owner required')
    sync(this.#assertFinalizingDraft(draft))
    return this.#originalNpcDeathReading(actor, draft, true)
  }
  readPreparedOriginalNpcDeath(
    actor: AuthorityEntity,
    prepared: PreparedAuthorityResources,
  ): ReturnType<AuthorityResources['readOriginalNpcDeath']> {
    const bound = this.#originalNpcBound(actor),
      owner = this.#originalNpcFatigueOwner(bound),
      candidate = this.#prepared.get(prepared)
    if (!candidate) fail('actual prepared NPC Resource owner required')
    candidate.review()
    const row = this.#row(candidate.state, bound.id),
      facts = this.#reading(row, candidate.character),
      death = candidate.npcDeaths.get(bound.id)
    if (!death) {
      if (facts.life === 'dead') fail('prepared dead NPC lost its death metadata')
      return null
    }
    if (
      death.coordinator.deref() !== owner ||
      death.damage !== row.healthDamage ||
      death.healthSequence !== row.healthSequence ||
      facts.life !== 'dead' ||
      facts.fatiguePoints < 1
    )
      fail('prepared NPC death provenance differs')
    return Object.freeze({
      clockMs: candidate.state.clockMs,
      healthDamage: row.healthDamage,
      healthSequence: row.healthSequence,
      ...this.#deathMaxima(row, death, candidate.character),
      result: death.result,
    })
  }
  #originalNpcDeathReading(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft | undefined,
    finalizing: boolean,
  ): Readonly<{
    clockMs: number
    healthDamage: number
    healthSequence: number
    healthDamageAtDeath: number
    maxHitPointsAtDeath: number
    maxHitPoints: number
    result: AuthorityNativeNpcDeathResult
  }> | null {
    const bound = this.#originalNpcBound(actor),
      owner = this.#originalNpcFatigueOwner(bound)
    if (draft) {
      if (finalizing) {
        if (!this.#assertFinalizingDraft) fail('actual finalizing NPC death owner required')
        sync(this.#assertFinalizingDraft(draft))
      } else sync(this.#assertDraft(draft))
    }
    const key = draft && this.#drafts.get(draft),
      candidate = key && this.#pending.get(key),
      plan = candidate && this.#deathReadingPlan(candidate, finalizing),
      row = this.#row(plan ? plan.after : this.#state, bound.id),
      death = (plan ? plan.npcDying : this.#npcDying).get(bound.id),
      reading = this.#reading(row, this.#character(draft))
    if (!death) {
      if (reading.life === 'dead') fail('dead NPC lacks its actual completed death kernel')
      return null
    }
    if (
      death.coordinator.deref() !== owner ||
      death.damage !== row.healthDamage ||
      death.healthSequence !== row.healthSequence ||
      reading.life !== 'dead' ||
      reading.fatiguePoints < 1
    )
      fail('NPC death Resource provenance differs')
    return Object.freeze({
      clockMs: (plan ? plan.after : this.#state).clockMs,
      healthDamage: row.healthDamage,
      healthSequence: row.healthSequence,
      ...this.#deathMaxima(row, death, this.#character(draft)),
      result: death.result,
    })
  }
  #stageOriginalPcHpDamage(
    coordinator: unknown,
    actor: AuthorityEntity,
    damage: number,
    expectedBeforeHealthDamage: number,
    draft: ScriptTransactionDraft,
  ): void {
    this.#operation(draft, () => {
      const bound = this.#originalPcBound(actor)
      this.#originalPcDamageOwner(bound, coordinator, draft)
      if (!sint(damage) || damage < 0 || !sint(expectedBeforeHealthDamage) || expectedBeforeHealthDamage < 0)
        return fail('native absolute HP damage must be a nonnegative signed32 word')
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        character = this.#character(draft),
        before = this.#reading(row, character)
      if (
        (before.life !== 'conscious' &&
          before.life !== 'dead' &&
          !(before.life === 'unconscious' && plan.pcUnconscious)) ||
        row.fatigueRecoveryAtMs !== null
      )
        return fail('Source PC damage requires the supported conscious branch')
      if (before.life === 'dead') {
        assertAuthoritySourcePcDyingStage(
          coordinator,
          this,
          actor,
          draft,
          'death-hp',
          damage,
          expectedBeforeHealthDamage,
        )
        if (plan.pcLethal?.coordinator.deref() !== coordinator)
          fail('death HP tail requires its original lethal setter')
      }
      if (originalCurrentResource(before.maxHitPoints, damage) < 1) {
        assertAuthoritySourcePcDyingStage(coordinator, this, actor, draft, 'hp', damage, expectedBeforeHealthDamage)
        if (!plan.pcLethal)
          plan.pcLethal = Object.freeze({
            coordinator: new WeakRef(this.#originalPcDamageOwner(bound, coordinator, draft)),
            beforeRaw: planningRaw(plan.after, this.#bound.size),
            unconscious: before.life === 'unconscious' && plan.pcUnconscious,
          })
      }
      if (row.healthDamage !== expectedBeforeHealthDamage)
        return fail('native PC HP damage changed before its absolute write')
      row.healthDamage = damage
      if (this.#reading(row, character).life === 'dead') plan.pcUnconscious = false
      if (damage > 0) {
        sync(this.#requestOriginalResting!(actor, draft))
        if (
          this.#plan(candidate.owned) !== plan ||
          this.#row(plan.after, bound.id) !== row ||
          row.healthDamage !== damage
        )
          return fail('Resting host changed native PC damage preparation')
      }
      this.#originalPcDamageOwner(bound, coordinator, draft)
      this.#note(plan, bound.id, 'hp', before, candidate.changes, character)
    })
  }
  #stageOriginalPcDyingVeto(
    coordinator: unknown,
    actor: AuthorityEntity,
    damage: number,
    healthSequence: number,
    draft: ScriptTransactionDraft,
  ): void {
    this.#operation(draft, () => {
      const bound = this.#originalPcBound(actor),
        owner = this.#originalPcDamageOwner(bound, coordinator, draft)
      assertAuthoritySourcePcDyingStage(coordinator, this, actor, draft, 'veto', damage, healthSequence)
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id)
      if (
        row.healthDamage !== damage ||
        row.healthSequence !== healthSequence ||
        this.#reading(row, this.#character(draft)).life !== 'dead'
      )
        fail('Dying veto must retain its actual current dead HP')
      if (plan.pcLethal?.coordinator.deref() !== owner) fail('Dying veto lost its actual provisional HP setter')
      plan.pcDying = Object.freeze({
        coordinator: new WeakRef(owner),
        damage,
        healthSequence,
        lowFatigue: plan.pcLethal.unconscious && this.#reading(row, this.#character(draft)).fatiguePoints < 1,
        damageAtDeath: damage,
        maxHealthAtDeath: this.#reading(row, this.#character(draft)).maxHitPoints,
        beforeRaw: plan.pcLethal.beforeRaw,
        afterRaw: planningRaw(plan.after, this.#bound.size),
        result: Object.freeze({ outcome: 'vetoed', second: null, decay: null }),
      })
    })
  }
  #stageOriginalPcDeath(
    coordinator: unknown,
    actor: AuthorityEntity,
    result: AuthoritySourcePcDeathResult,
    damage: number,
    healthSequence: number,
    draft: ScriptTransactionDraft,
  ): void {
    this.#operation(draft, () => {
      const bound = this.#originalPcBound(actor),
        owner = this.#originalPcDamageOwner(bound, coordinator, draft)
      assertAuthoritySourcePcDeathResult(coordinator, this, actor, draft, result, damage, healthSequence)
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id)
      if (
        plan.pcDying ||
        plan.pcLethal?.coordinator.deref() !== owner ||
        row.healthDamage !== damage ||
        row.healthSequence !== healthSequence ||
        this.#reading(row, this.#character(draft)).life !== 'dead'
      )
        fail('completed death must retain its exact original HP writer')
      if (result.outcome === 'completed' && damage !== 32000)
        fail('default death must complete its absolute32000 HP tail')
      plan.pcDying = Object.freeze({
        coordinator: new WeakRef(owner),
        damage,
        healthSequence,
        lowFatigue: plan.pcLethal.unconscious && this.#reading(row, this.#character(draft)).fatiguePoints < 1,
        damageAtDeath: damage,
        maxHealthAtDeath: this.#reading(row, this.#character(draft)).maxHitPoints,
        beforeRaw: plan.pcLethal.beforeRaw,
        afterRaw: planningRaw(plan.after, this.#bound.size),
        result,
      })
    })
  }
  #originalPcDeathReading(
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    finalizing = false,
  ): AuthoritySourcePcDeathResult {
    const bound = this.#originalPcBound(actor),
      owner = this.#originalPcDamageOwner(bound)
    if (draft) {
      if (finalizing) {
        if (!this.#assertFinalizingDraft) fail('actual finalizing owner required')
        sync(this.#assertFinalizingDraft(draft))
      } else sync(this.#assertDraft(draft))
    }
    const key = draft && this.#drafts.get(draft),
      candidate = key && this.#pending.get(key),
      plan = candidate && this.#deathReadingPlan(candidate, finalizing),
      dying = plan ? plan.pcDying : this.#pcDying,
      row = this.#row(plan ? plan.after : this.#state, bound.id),
      reading = this.#reading(row, this.#character(draft))
    if (
      !dying ||
      dying.coordinator.deref() !== owner ||
      dying.damage !== row.healthDamage ||
      dying.healthSequence !== row.healthSequence ||
      reading.life !== 'dead' ||
      reading.fatiguePoints < 1 !== dying.lowFatigue
    )
      fail('actual completed stationary PC death or Dying-veto reading required')
    return dying.result
  }
  #assertOriginalPcDyingVetoReading(actor: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    if (this.#originalPcDeathReading(actor, draft).outcome !== 'vetoed')
      fail('actual completed stationary PC Dying-veto reading required')
  }
  #originalPcDeathCheckpoint(actor: AuthorityEntity): AuthorityOriginalPcDeathCheckpointReading {
    const state = this.#state,
      result = this.#originalPcDeathReading(actor),
      bound = this.#originalPcBound(actor),
      row = this.#row(state, bound.id)
    this.#check(state, state.clockMs)
    if (this.#state !== state || this.#originalPcDeathReading(actor) !== result)
      fail('PC death changed during committed Resource capture')
    return Object.freeze({
      clockMs: state.clockMs,
      healthDamage: row.healthDamage,
      healthSequence: row.healthSequence,
      lowFatigue: this.#pcDying!.lowFatigue,
      ...this.#deathMaxima(row, this.#pcDying!),
      result,
    })
  }
  #preparedPcDeath(
    actor: AuthorityEntity,
    prepared: PreparedAuthorityResources,
  ): AuthorityOriginalPcDeathCheckpointReading | null {
    const bound = this.#originalPcBound(actor),
      owner = this.#originalPcDamageOwner(bound),
      candidate = this.#prepared.get(prepared)
    if (!candidate) fail('actual prepared Resource owner required')
    candidate.review()
    const row = this.#row(candidate.state, bound.id),
      facts = this.#reading(row, candidate.character),
      death = candidate.death
    if (!death) {
      if (facts.life === 'dead') fail('prepared dead PC lost its death metadata')
      return null
    }
    if (
      death.coordinator.deref() !== owner ||
      death.damage !== row.healthDamage ||
      death.healthSequence !== row.healthSequence ||
      facts.life !== 'dead' ||
      facts.fatiguePoints < 1 !== death.lowFatigue
    )
      fail('prepared PC death provenance differs')
    return Object.freeze({
      clockMs: candidate.state.clockMs,
      healthDamage: row.healthDamage,
      healthSequence: row.healthSequence,
      lowFatigue: death.lowFatigue,
      ...this.#deathMaxima(row, death, candidate.character),
      result: death.result,
    })
  }
  #finalizingOriginalPcDeath(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): AuthoritySourcePcDeathResult | null {
    this.#live()
    if (!this.#assertFinalizingDraft) fail('actual finalizing owner required')
    sync(this.#assertFinalizingDraft(draft))
    if (!this.#originalPcDamageCoordinator) return null
    const bound = this.#originalPcBound(actor),
      key = this.#drafts.get(draft),
      candidate = key && this.#pending.get(key),
      plan = candidate && this.#deathReadingPlan(candidate, true),
      row = this.#row(plan ? plan.after : this.#state, bound.id)
    if (this.#reading(row, this.#character(draft)).life !== 'dead') return null
    return this.#originalPcDeathReading(actor, draft, true)
  }
  #deathReadingPlan(candidate: DraftPlan, finalizing: boolean): OwnedPlan {
    if (!finalizing) return this.#plan(candidate.owned)
    // The actual Engine may already have sealed Resources before World seals
    // its Ground receipt. This is a read-only private candidate, never a route
    // back to an HP setter or an unsealed Resource plan.
    const plan = this.#owned.get(candidate.owned)
    if (
      !plan ||
      plan.before !== this.#state ||
      plan.epoch !== this.#epoch ||
      plan.revision !== this.#revision ||
      plan.sealed !== !!candidate.prepared
    )
      fail('finalizing death Resource candidate is stale')
    return plan
  }
  #stageOriginalPcZeroFatigue(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const bound = this.#originalPcBound(actor)
      this.#originalPcDamageOwner(bound, coordinator, draft)
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        character = this.#character(draft),
        before = this.#reading(row, character)
      if (row.fatigueDamage !== 0 || row.fatigueRecoveryAtMs !== null)
        return fail('native zero FT setter requires the current zero-fatigue branch')
      row.fatigueDamage = 0
      // 45D5A0 still sends its fatigue notification for the same value. Zero
      // does not enter the positive-fatigue timer/unconsciousness branches.
      this.#note(plan, bound.id, 'fatigue', before, candidate.changes, character)
    })
  }
  #stageOriginalPcFatigue(
    coordinator: unknown,
    actor: AuthorityEntity,
    damage: number,
    expectedBefore: number,
    draft: ScriptTransactionDraft,
  ): void {
    this.#operation(draft, () => {
      const bound = this.#originalPcBound(actor)
      this.#originalPcDamageOwner(bound, coordinator, draft)
      if (!this.#requestOriginalFatigueRecovery || !this.#assertFinalizingDraft)
        fail('native Fatigue requires its scheduling and finalizing queue owner')
      if (!sint(damage) || damage < 0 || !sint(expectedBefore) || expectedBefore < 0)
        fail('native absolute Fatigue requires nonnegative signed32 damage')
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        character = this.#character(draft),
        before = this.#reading(row, character)
      if (before.life === 'dead')
        assertAuthoritySourcePcDyingStage(coordinator, this, actor, draft, 'fatigue', damage, expectedBefore)
      if (
        (before.life !== 'conscious' &&
          before.life !== 'dead' &&
          !(before.life === 'unconscious' && plan.pcUnconscious)) ||
        (before.fatiguePoints < 1 &&
          !plan.pcUnconscious &&
          !(
            before.life === 'dead' &&
            plan.pcLethal?.unconscious &&
            plan.pcLethal.coordinator.deref() === coordinator
          )) ||
        row.fatigueRecoveryAtMs !== null
      )
        fail('unconscious/dead Fatigue needs its native spell, item, animation and AI transitions')
      if (row.fatigueDamage !== expectedBefore) fail('native PC Fatigue changed before its absolute write')
      this.#writeOriginalFatigue(bound, 15, damage, draft, operation =>
        performAuthoritySourcePcFatigueOperation(coordinator, this, actor, damage, expectedBefore, operation, draft),
      )
      plan.pcUnconscious = this.#reading(row, character).life === 'unconscious'
      this.#originalPcDamageOwner(bound, coordinator, draft)
    })
  }
  /** Only reached after the defining PC/NPC coordinator and supported-life
   * gates above. Admitted Source entities are runtime instances, not native
   * prototypes. Positive FT makes the supported unconscious queries false;
   * zero FT remains gated until all four transition owners are connected. */
  #originalPcUnconscious(
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    prepared?: PreparedAuthorityResources,
  ): boolean {
    const bound = this.#originalPcBound(actor)
    this.#originalPcDamageOwner(bound)
    if (prepared) {
      const candidate = this.#prepared.get(prepared)
      if (!candidate || draft) fail('actual prepared Resource unconsciousness required')
      candidate.review()
      if (
        candidate.unconscious &&
        this.#reading(this.#row(candidate.state, bound.id), candidate.character).life !== 'unconscious'
      )
        fail('prepared unconsciousness differs from Resources')
      return candidate.unconscious
    }
    if (draft) sync(this.#assertDraft(draft))
    const token = draft && this.#drafts.get(draft),
      candidate = token && this.#pending.get(token),
      plan = candidate && this.#plan(candidate.owned),
      active = plan ? plan.pcUnconscious : this.#pcUnconscious,
      row = this.#row(plan ? plan.after : this.#state, bound.id)
    if (active && this.#reading(row, this.#character(draft)).life !== 'unconscious')
      fail('private unconsciousness provenance differs from Resources')
    return active
  }
  #writeOriginalFatigue(
    bound: Bound,
    type: 15 | 16,
    damage: number,
    draft: ScriptTransactionDraft,
    transition?: (operation: import('./AuthoritySourcePcScriptDamage').AuthorityPcFatigueOperation) => void,
  ): void {
    const candidate = this.#candidate(draft),
      plan = this.#plan(candidate.owned),
      row = this.#row(plan.after, bound.id),
      character = this.#character(draft),
      before = this.#reading(row, character)
    let currentDamage = row.fatigueDamage
    const same = (id: string | null) => {
        if (
          id !== bound.id ||
          this.#plan(candidate.owned) !== plan ||
          this.#row(plan.after, bound.id) !== row ||
          row.fatigueDamage !== currentDamage
        )
          fail('native Fatigue host changed its Resource preparation')
      },
      operation = (kind: import('./AuthoritySourcePcScriptDamage').AuthorityPcFatigueOperation) => {
        same(bound.id)
        if (!transition) fail(kind + ' requires its original unconsciousness owner')
        transition(kind)
        same(bound.id)
      }
    setOriginalCritterFatigueDamage(
      {
        guard: body => draft.guard(body),
        objectType: id => {
          same(id)
          return type
        },
        unconscious: id => {
          same(id)
          return Number(this.#reading(row, character).fatiguePoints < 1)
        },
        setDamage: (id, value) => {
          same(id)
          row.fatigueDamage = value
          currentDamage = value
          if (type === 15) plan.pcUnconscious = this.#reading(row, character).life === 'unconscious'
        },
        notify: id => {
          same(id)
          this.#note(plan, bound.id, 'fatigue', before, candidate.changes, character)
        },
        isPrototype: id => {
          same(id)
          return 0
        },
        scheduleRecovery: (id, subtype, delay) => {
          same(id)
          if (subtype !== 0 || delay !== 80000 || !this.#requestOriginalFatigueRecovery)
            fail('actual native Fatigue scheduling owner required')
          sync(this.#requestOriginalFatigueRecovery(bound.entity, draft))
          same(id)
          return 1
        },
        stopUnconsciousSpells: () => operation('spells'),
        triggerWornUnconsciousEffects: () => operation('worn'),
        requestKnockdown: () => {
          operation('knockdown')
          return 1
        },
        endTurn: () => operation('end-turn'),
      },
      bound.id,
      damage,
    )
  }
  #stageOriginalPcZeroPoison(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const bound = this.#originalPcBound(actor)
      this.#originalPcDamageOwner(bound, coordinator, draft)
      const source = this.#readPc64ResistanceSource(actor, 3, draft)
      if (source.constitution === undefined)
        return fail('native zero Poison setter requires current effective Constitution')
      // 4B0980/4B0EE0 reads effective CN even for requested0. Either CN gate
      // writes the same0 in this fixed Source profile; positive poison is not
      // admitted. 460240 still sends a health notification after that setter.
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, bound.id),
        character = this.#character(draft),
        before = this.#reading(row, character)
      this.#originalPcDamageOwner(bound, coordinator, draft)
      this.#note(plan, bound.id, 'poison', before, candidate.changes, character)
    })
  }
  readSourcePcConstitution(
    entity: AuthorityEntity,
    query: OriginalSourceConstitutionQuery,
    draft: ScriptTransactionDraft,
  ): number {
    return this.#operation(draft, () => {
      this.#live()
      const bound = sourceApply(sourceMapGet, this.#bound, ['0']) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        entity !== this.#player ||
        bound.profile !== 'original-pc64' ||
        !source?.pcConstitution ||
        (query !== 'current' && query !== 'maximum' && query !== 'minimum')
      )
        fail('actual Source PC Constitution query required')
      const getter = source.pcConstitution,
        header = createAuthorityRawPlanningData()
      let consumed: Readonly<{ constitution: number | null; created: boolean }> | undefined
      const close = () => {
        this.#live()
        if (
          this.#epoch !== epoch ||
          sourceApply(sourceMapGet, this.#bound, ['0']) !== bound ||
          bound.source !== source ||
          source.pcConstitution !== getter
        )
          fail('Source PC Constitution allocation/recipe changed')
        if (!sourceProgressionRoles(this.#progression, entity))
          fail('actual Source PC Constitution progression owner required')
      }
      try {
        for (const key of sourceMotionHeaderKeys) rawOwn(header, entity, key)
        rawField(header, rawOwn(header, entity, 'critter'), 'stats')
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [
          query,
          () => {
            close()
            sourceProgressionValidate.call(this.#progression)
            const character = sourceProgressionState.call(this.#progression, draft)
            consumed = Object.freeze({
              constitution: character === null ? null : character.attributes.constitution,
              created: !!character?.creation,
            })
            close()
            return consumed
          },
          () => {
            close()
            sourceProgressionValidate.call(this.#progression)
            const after = sourceProgressionState.call(this.#progression, draft)
            if (
              !consumed ||
              (after === null ? null : after.attributes.constitution) !== consumed.constitution ||
              !!after?.creation !== consumed.created
            )
              fail('Source PC Constitution progression changed during read')
            sync(this.#assertDraft(draft))
            close()
          },
        ]) as number
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (!sint(value) || value < 1 || value > 20) fail('Source Human Constitution result differs')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }
  readSourcePcPerception(entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, () => {
      this.#live()
      const bound = sourceApply(sourceMapGet, this.#bound, ['0']) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        entity !== this.#player ||
        bound.profile !== 'original-pc64' ||
        !source?.pcPerception
      )
        fail('actual Source PC Perception query required')
      const getter = source.pcPerception,
        header = createAuthorityRawPlanningData()
      let consumed: Readonly<{ perception: number | null; created: boolean }> | undefined
      const close = () => {
        this.#live()
        if (
          this.#epoch !== epoch ||
          sourceApply(sourceMapGet, this.#bound, ['0']) !== bound ||
          bound.source !== source ||
          source.pcPerception !== getter
        )
          fail('Source PC Perception allocation/recipe changed')
        if (!sourceProgressionRoles(this.#progression, entity))
          fail('actual Source PC Perception progression owner required')
      }
      try {
        for (const key of sourceMotionHeaderKeys) rawOwn(header, entity, key)
        rawField(header, rawOwn(header, entity, 'critter'), 'stats')
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [
          () => {
            close()
            sourceProgressionValidate.call(this.#progression)
            const character = sourceProgressionState.call(this.#progression, draft)
            consumed = Object.freeze({
              perception: character === null ? null : character.attributes.perception,
              created: !!character?.creation,
            })
            close()
            return consumed
          },
          () => {
            close()
            sourceProgressionValidate.call(this.#progression)
            const after = sourceProgressionState.call(this.#progression, draft)
            if (
              !consumed ||
              (after === null ? null : after.attributes.perception) !== consumed.perception ||
              !!after?.creation !== consumed.created
            )
              fail('Source PC Perception progression changed during read')
            sync(this.#assertDraft(draft))
            close()
          },
        ]) as number
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (!sint(value) || value < 1 || value > 20) fail('Source Human Perception result differs')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }
  readSourcePcCriticalHitChart(entity: AuthorityEntity, draft?: ScriptTransactionDraft): number {
    this.#live()
    const run = () => {
      const bound = this.#originalPcBound(entity),
        source = bound.source!,
        getter = source.pcCriticalHitChart
      if (!getter) fail('actual Source PC critical-hit chart recipe required')
      const value = getter(() => {
        this.#live()
        if (
          sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
          bound.source !== source ||
          source.pcCriticalHitChart !== getter
        )
          fail('Source PC critical-hit chart allocation/recipe changed')
        bound.validate()
      })
      if (!sint(value)) fail('original critical-hit chart must be signed32')
      return value
    }
    return draft ? this.#operation(draft, run) : run()
  }
  readSourcePcHealRate(entity: AuthorityEntity, draft?: ScriptTransactionDraft): number {
    this.#live()
    const run = () => {
      const bound = this.#originalPcBound(entity),
        source = bound.source!,
        getter = source.pcHealRate
      if (!getter || !sourceProgressionRoles(this.#progression, entity))
        fail('actual Source PC healing-rate/progression owner required')
      sourceProgressionValidate.call(this.#progression)
      const character = sourceProgressionState.call(this.#progression, draft),
        cn = character === null ? null : character.attributes.constitution,
        created = !!character?.creation
      const value = getter(cn, created, () => {
        sourceProgressionValidate.call(this.#progression)
        const after = sourceProgressionState.call(this.#progression, draft)
        if (
          (after === null ? null : after.attributes.constitution) !== cn ||
          !!after?.creation !== created ||
          !sourceProgressionRoles(this.#progression, entity)
        )
          fail('Source healing-rate Constitution changed during read')
        this.#live()
        if (
          sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
          bound.source !== source ||
          source.pcHealRate !== getter
        )
          fail('Source healing-rate allocation/recipe changed')
      })
      if (!sint(value) || value < 1 || value > 6) fail('original HealRate must retain native1..6 bounds')
      return value
    }
    return draft ? this.#operation(draft, run) : run()
  }
  #readPc64ResistanceSource(
    entity: AuthorityEntity,
    type: OriginalResistanceType,
    draft?: ScriptTransactionDraft,
  ): OriginalPc64ResistanceSource {
    this.#live()
    const run = () => {
      const bound = [...this.#bound.values()].find(row => row.entity === entity)
      if (!bound || entity !== this.#player || bound.profile !== 'original-pc64' || !bound.source?.pc64ResistanceSource)
        return fail('actual admitted Source PC64 allocation required')
      if (!Number.isInteger(type) || type < 0 || type > 4) return fail('native resistance type0..4 required')
      bound.validate()
      let character: ProgressionState | null = null
      if (type === 3) {
        if (!sourceProgressionRoles(this.#progression, entity))
          return fail('actual Source PC64 progression owner required')
        sourceProgressionValidate.call(this.#progression)
        character = sourceProgressionState.call(this.#progression, draft)
      }
      const consumedConstitution = character === null ? null : character.attributes.constitution,
        consumedCreation = !!character?.creation
      return bound.source.pc64ResistanceSource(type, consumedConstitution, consumedCreation, () => {
        if (type === 3) {
          sourceProgressionValidate.call(this.#progression)
          const after = sourceProgressionState.call(this.#progression, draft)
          if (
            (after === null ? null : after.attributes.constitution) !== consumedConstitution ||
            !!after?.creation !== consumedCreation
          )
            return fail('PC64 resistance source constitution changed during read')
          if (!sourceProgressionRoles(this.#progression, entity))
            return fail('actual Source PC64 progression owner changed during read')
        }
        this.#live()
        if (sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound || entity !== this.#player)
          return fail('Source PC64 allocation changed during read')
      })
    }
    return draft ? this.#operation(draft, run) : run()
  }
  has(id: string): boolean {
    this.#live()
    return this.#bound.has(id)
  }
  maximum(id: string, character = this.#character()): { maxHealth: number; maxFatigue: number } {
    this.#live()
    return this.#maximum(this.#row(this.#state, id), character)
  }
  readCurrent(
    id: string,
    character = this.#character(),
    candidate?: AuthorityOwnedResourceCandidate,
  ): AuthorityResourceReading {
    this.#live()
    return this.#reading(this.#row(candidate ? this.#plan(candidate).after : this.#state, id), character)
  }
  /** Host finalizers may read their already-owned candidate after invocation
   * methods are revoked. This performs no draft calls and grants no mutation. */
  readingForDraft(id: string, draft: ScriptTransactionDraft): AuthorityResourceReading {
    this.#live()
    const token = this.#drafts.get(draft),
      candidate = token && this.#pending.get(token)
    const plan = candidate && this.#owned.get(candidate.owned)
    if (token && !plan) fail('resource draft facts expired')
    return this.#reading(this.#row(plan?.after ?? this.#state, id), this.#character(draft))
  }
  readingForPrepared(id: string, prepared: PreparedAuthorityResources): AuthorityResourceReading {
    const bound = this.#binding(id)
    return this.#readActor(bound.entity, undefined, prepared)
  }
  publicView(): {
    readonly epoch: number
    readonly clockMs: number
    readonly sequence: number
    readonly actors: readonly ({ readonly id: string } & AuthorityResourceReading)[]
  } {
    this.validateCurrent()
    return Object.freeze({
      epoch: this.#epoch,
      clockMs: this.#state.clockMs,
      sequence: this.#state.sequence,
      actors: Object.freeze(this.#state.actors.map(row => Object.freeze({ id: row.id, ...this.#reading(row) }))),
    })
  }
  validateCurrent(): void {
    this.#live()
    this.#check(this.#state, this.#state.clockMs)
    for (const row of this.#state.actors)
      if (this.#binding(row.id).entity.combatLife !== this.#reading(row).life)
        fail('life projection changed outside canonical resources')
  }
  snapshot(): AuthorityResourceState {
    this.validateCurrent()
    return clone(this.#state)
  }
  assertCheckpointable(): void {
    this.validateCurrent()
    if (this.#pcDying || this.#npcDying.size)
      fail('native Dying-veto/default-death state requires its explicit checkpoint schema')
  }
  /** A saved PC-death join cannot serialize another actor's private, currently
   * unsaved NPC-death provenance. Keep this check independent of the PC gate. */
  assertNpcCheckpointable(actor?: AuthorityEntity, result?: AuthorityNativeNpcDeathResult): void {
    this.validateCurrent()
    if (this.#npcDying.size) {
      if (
        !actor ||
        !result ||
        this.#npcDying.size !== 1 ||
        this.#originalNpcDeathReading(actor, undefined, false)?.result !== result
      )
        fail('native NPC death requires its explicit checkpoint schema')
    }
  }
  #plan(candidate: AuthorityOwnedResourceCandidate): OwnedPlan {
    this.#live()
    const plan = candidate && typeof candidate === 'object' ? this.#owned.get(candidate) : undefined
    if (
      !plan ||
      plan.sealed ||
      plan.epoch !== this.#epoch ||
      plan.revision !== this.#revision ||
      plan.before !== this.#state
    )
      return fail('owned resource candidate is foreign, sealed or stale')
    return plan
  }
  beginOwnedTransition(clockMs = this.#state.clockMs): AuthorityOwnedResourceCandidate {
    this.validateCurrent()
    if (!clock(clockMs) || clockMs < this.#state.clockMs) fail('resource clock must advance monotonically')
    const candidate = Object.freeze({ profile: 'authority-owned-resource-candidate-v1' as const }),
      after = clone(this.#state)
    after.clockMs = clockMs
    this.#owned.set(candidate, {
      before: this.#state,
      epoch: this.#epoch,
      revision: this.#revision,
      build: this.#build(),
      after,
      pcUnconscious: this.#pcUnconscious,
      pcLethal: null,
      pcDying: this.#pcDying,
      npcLethal: new Map(),
      npcDying: this.#npcDying,
      sealed: false,
    })
    return candidate
  }
  ownedActor(candidate: AuthorityOwnedResourceCandidate, id: string): AuthorityResourceActorState {
    const plan = this.#plan(candidate)
    if (this.#binding(id).profile !== 'owned-combat') return fail('owned combat cannot write retail resources')
    return this.#row(plan.after, id)
  }
  #note(
    plan: OwnedPlan,
    id: string,
    kind: 'hp' | 'fatigue' | 'poison',
    before: AuthorityResourceReading,
    changes: AuthorityVitalsChange[],
    character = this.#character(),
    preserveDeathSequence = false,
  ): void {
    if (plan.after.sequence >= Number.MAX_SAFE_INTEGER) fail('vitals sequence exhausted')
    const row = this.#row(plan.after, id)
    if (kind === 'fatigue') row.fatigueSequence++
    else if (!preserveDeathSequence) row.healthSequence++
    changes.push(
      Object.freeze({
        sequence: ++plan.after.sequence,
        actorId: id,
        kind,
        before,
        after: this.#reading(row, character),
      }),
    )
  }
  #checkEffects(value: unknown, bound: Bound): AuthorityResourceEffect[] | null {
    if (!bound.source) {
      if (value !== null) fail('owned combat cannot invent native effects')
      return null
    }
    const seed = bound.source.initialEffects
    if (!Array.isArray(value) || types.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype)
      fail('dense native effects required')
    const count = Object.getOwnPropertyDescriptor(value, 'length')!.value
    if (!Number.isInteger(count) || count < seed.length || count > MAX_NATIVE_EFFECTS || !dense(value, count))
      fail('bounded complete native effect list required')
    const effects: AuthorityResourceEffect[] = []
    for (let i = 0; i < count; i++) {
      const row = Object.getOwnPropertyDescriptor(value, String(i))!.value
      if (!record(row, ['id', 'cause']) || !sint(row.id) || !sint(row.cause))
        fail('native effect requires signed own DATA words')
      if (i < seed.length) {
        if (row.id !== seed[i]!.id || row.cause !== seed[i]!.cause) fail('immutable Source effect prefix differs')
      } else {
        if (
          !this.#expertiseContent ||
          ((bound.entity !== this.#player || bound.profile !== 'original-pc64') && row.id !== 318)
        )
          fail('runtime effects require their enrolled Source profile')
        expertiseRule.call(this.#expertiseContent, row.id)
        if (row.id === 318) {
          if (bound.entity === this.#player) this.#originalPcDamageOwner(bound)
          else this.#originalNpcFatigueOwner(bound)
        }
      }
      effects.push({ id: row.id, cause: row.cause })
    }
    return effects
  }
  #check(
    input: unknown,
    clockMs: number,
    character = this.#character(),
    pcDying = this.#pcDying,
    npcDying = this.#npcDying,
    pcUnconscious = this.#pcUnconscious,
  ): AuthorityResourceState {
    if (
      !record(input, ['version', 'clockMs', 'sequence', 'actors']) ||
      input.version !== 2 ||
      input.clockMs !== clockMs ||
      !clock(clockMs) ||
      !clock(input.sequence) ||
      !dense(input.actors, this.#bound.size)
    )
      fail('invalid canonical resource snapshot')
    const seen = new Set<string>(),
      actors: AuthorityResourceActorState[] = []
    for (let index = 0; index < this.#bound.size; index++) {
      const value: unknown = Object.getOwnPropertyDescriptor(input.actors, String(index))!.value
      if (
        !record(value, [
          'id',
          'healthDamage',
          'fatigueDamage',
          'fatigueRecoveryAtMs',
          'healthSequence',
          'fatigueSequence',
          'effects',
        ]) ||
        typeof value.id !== 'string' ||
        seen.has(value.id) ||
        !this.#bound.has(value.id) ||
        !sint(value.healthDamage) ||
        !sint(value.fatigueDamage) ||
        !clock(value.healthSequence) ||
        !clock(value.fatigueSequence) ||
        value.healthSequence > input.sequence ||
        value.fatigueSequence > input.sequence
      )
        fail('invalid canonical resource actor')
      const bound = this.#binding(value.id),
        row = { ...value, effects: this.#checkEffects(value.effects, bound) } as unknown as AuthorityResourceActorState
      if (row.effects && character?.creation && row.effects.length > bound.source!.initialEffects.length)
        fail('created PC cannot restore manual effects')
      if (bound.profile === 'owned-combat') {
        if (
          row.healthDamage < 0 ||
          row.healthDamage > 100000000 ||
          row.fatigueDamage < 0 ||
          row.fatigueDamage > 100000000 ||
          (row.fatigueRecoveryAtMs !== null &&
            (!clock(row.fatigueRecoveryAtMs) ||
              row.fatigueRecoveryAtMs <= clockMs ||
              row.fatigueRecoveryAtMs > clockMs + FATIGUE_RECOVERY_INTERVAL_MS))
        )
          fail('owned resource bound or recovery clock differs')
        const dead = this.#reading(row, character).life === 'dead'
        if (dead ? row.fatigueRecoveryAtMs !== null : row.fatigueDamage > 0 !== (row.fatigueRecoveryAtMs !== null))
          fail('owned fatigue deadline differs from canonical life')
      } else {
        const nativePcDamage = bound.profile === 'original-pc64' && this.#originalPcDamageCoordinator !== undefined,
          nativeNpcFatigue = this.#originalNpcFatigueCoordinators.has(bound.id)
        if (nativePcDamage) this.#originalPcDamageOwner(bound)
        const npcDeath = npcDying.get(bound.id),
          dyingVeto =
            (nativePcDamage &&
              pcDying !== null &&
              pcDying.coordinator.deref() === this.#originalPcDamageCoordinator?.deref() &&
              pcDying.damage === row.healthDamage &&
              pcDying.healthSequence === row.healthSequence) ||
            (nativeNpcFatigue &&
              npcDeath !== undefined &&
              npcDeath.coordinator.deref() === this.#originalNpcFatigueCoordinators.get(bound.id)?.deref() &&
              npcDeath.damage === row.healthDamage &&
              npcDeath.healthSequence === row.healthSequence)
        const healthAllowed =
          nativeNpcFatigue || nativePcDamage
            ? row.healthDamage >= 0 &&
              (originalCurrentResource(this.#maximum(row, character).maxHealth, row.healthDamage) > 0 || dyingVeto)
            : bound.profile === 'original-pc64' && this.#requestOriginalResting
              ? row.healthDamage >= 0 && row.healthDamage <= bound.source!.initialHealthDamage
              : row.healthDamage === 0 || row.healthDamage === bound.source!.initialHealthDamage
        const fatigueAllowed =
          (nativePcDamage || nativeNpcFatigue) && this.#requestOriginalFatigueRecovery && this.#assertFinalizingDraft
            ? row.fatigueDamage >= 0 &&
              (originalCurrentResource(this.#maximum(row, character).maxFatigue, row.fatigueDamage) > 0 ||
                (nativePcDamage && (pcUnconscious || (dyingVeto && pcDying?.lowFatigue)) && row.fatigueSequence > 0))
            : row.fatigueDamage === (nativePcDamage ? 0 : bound.source!.initialFatigueDamage)
        if (dyingVeto) this.#deathMaxima(row, npcDeath ?? pcDying!, character)
        if (
          !healthAllowed ||
          !fatigueAllowed ||
          (nativeNpcFatigue &&
            ((row.healthSequence === 0 && row.healthDamage !== bound.source!.initialHealthDamage) ||
              (row.fatigueSequence === 0 && row.fatigueDamage !== bound.source!.initialFatigueDamage))) ||
          row.fatigueRecoveryAtMs !== null
        )
          fail(
            nativePcDamage
              ? 'source PC damage snapshot is outside its live damage/Dying writer scope'
              : 'source healing-only snapshot invents damage or an unclosed fatigue/resting writer',
          )
        if (nativePcDamage) {
          this.#live()
          this.#originalPcDamageOwner(bound)
        }
        if (nativeNpcFatigue) {
          this.#live()
          this.#originalNpcFatigueOwner(bound)
        }
      }
      seen.add(value.id)
      actors.push(row)
    }
    return {
      version: 2,
      clockMs,
      sequence: input.sequence,
      actors: [...this.#bound.keys()].map(id => actors.find(row => row.id === id)!),
    }
  }
  #prepare(
    afterInput: AuthorityResourceState,
    changes: readonly AuthorityVitalsChange[],
    character = this.#character(),
    restore = false,
    pcDying = this.#pcDying,
    npcDying = this.#npcDying,
    pcUnconscious = this.#pcUnconscious,
  ): PreparedAuthorityResources {
    this.validateCurrent()
    const before = this.#state,
      beforeDying = this.#pcDying,
      beforeNpcDying = this.#npcDying,
      beforeUnconscious = this.#pcUnconscious,
      epoch = this.#epoch,
      revision = this.#revision,
      build = this.#build(),
      after = freeze(this.#check(afterInput, afterInput.clockMs, character, pcDying, npcDying, pcUnconscious)),
      lifeById = Object.freeze(
        Object.fromEntries(after.actors.map(row => [row.id, this.#reading(row, character).life])),
      ),
      priorLife = before.actors.map(row => [this.#binding(row.id).entity, this.#reading(row).life] as const),
      afterBuild = this.#build(after, character)
    // Private state is installed directly; entity projections retain exact
    // descriptors through prepareOwnWrites. No Base.health mutation exists.
    const lifeWrite = prepareOwnWrites(
      after.actors.map((row): OwnWrite => [this.#binding(row.id).entity, 'combatLife', lifeById[row.id]]),
    )
    let phase: 'prepared' | 'applying' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared',
      blocked: Error | null = null,
      appliedRevision = -1
    const planning: PlanningPrepared = {
        before,
        after,
        phase: { phase: 'prepared', state: before, epoch, revision, blocked: false },
      },
      markPlanning = () => {
        planning.phase.phase = phase
        planning.phase.state = this.#state
        planning.phase.epoch = this.#epoch
        planning.phase.revision = this.#revision
        planning.phase.blocked = blocked !== null
      }
    const live = () => {
      this.#live()
      if (blocked) throw blocked
    }
    const reviewUndo = () => {
      live()
      if (phase !== 'prepared' && phase !== 'applying' && phase !== 'applied')
        fail('resource transition is no longer reversible')
      if (
        phase !== 'prepared' &&
        (this.#state !== after ||
          this.#pcDying !== pcDying ||
          this.#npcDying !== npcDying ||
          this.#pcUnconscious !== pcUnconscious ||
          this.#revision !== appliedRevision ||
          this.#epoch !== epoch + (restore ? 1 : 0) ||
          after.actors.some(row => this.#binding(row.id).entity.combatLife !== lifeById[row.id]))
      )
        fail('cannot undo superseded canonical resources')
    }
    const prepared: PreparedAuthorityResources = Object.freeze({
      rollbackBarrier: true as const,
      lifeById,
      preflightApply: () => {
        live()
        if (
          phase !== 'prepared' ||
          this.#state !== before ||
          this.#pcDying !== beforeDying ||
          this.#npcDying !== beforeNpcDying ||
          this.#pcUnconscious !== beforeUnconscious ||
          this.#revision !== revision ||
          this.#epoch !== epoch ||
          this.#build() !== build
        )
          fail('canonical resource inputs became stale')
      },
      apply: () => {
        live()
        const currentBuild = this.#build()
        if (
          phase !== 'prepared' ||
          this.#state !== before ||
          this.#pcDying !== beforeDying ||
          this.#npcDying !== beforeNpcDying ||
          this.#pcUnconscious !== beforeUnconscious ||
          this.#revision !== revision ||
          this.#epoch !== epoch ||
          (currentBuild !== build && currentBuild !== afterBuild)
        )
          fail('canonical resource inputs became stale')
        phase = 'applying'
        this.#state = after
        this.#pcDying = pcDying
        this.#npcDying = npcDying
        this.#pcUnconscious = pcUnconscious
        appliedRevision = ++this.#revision
        this.#epoch = epoch + (restore ? 1 : 0)
        markPlanning()
        try {
          lifeWrite.apply()
          phase = 'applied'
          markPlanning()
        } catch (error) {
          blocked = Object.assign(new Error('Canonical resource projection apply failed'), {
            cause: error,
            code: 'RESOURCE_ROLLBACK_FAILED',
          })
          markPlanning()
          throw blocked
        }
      },
      preflightRollback: reviewUndo,
      rollback: () => {
        reviewUndo()
        if (phase !== 'prepared') {
          lifeWrite.rollback()
          this.#state = before
          this.#pcDying = beforeDying
          this.#npcDying = beforeNpcDying
          this.#pcUnconscious = beforeUnconscious
          this.#epoch = epoch
          this.#revision++
          for (const [entity, life] of priorLife) if (entity.combatLife !== life) fail('resource life undo failed')
        }
        phase = 'undone'
        markPlanning()
      },
      publish: () => {
        live()
        if (phase !== 'applied') fail('only applied canonical resources may publish')
        reviewUndo()
        phase = 'published'
        markPlanning()
        if (changes.length) sync(this.#publish(Object.freeze(changes.slice())))
      },
      discard: () => {
        live()
        if (phase === 'applying' || phase === 'applied') fail('undo or publish canonical resources before discard')
        if (phase !== 'published') phase = 'discarded'
        markPlanning()
      },
    })
    this.#prepared.set(prepared, {
      state: after,
      character,
      unconscious: pcUnconscious,
      death: pcDying,
      npcDeaths: npcDying,
      planning,
      review: () => {
        live()
        if (
          phase === 'prepared'
            ? this.#state !== before || this.#epoch !== epoch || this.#revision !== revision
            : phase !== 'applied' || this.#state !== after || this.#revision !== appliedRevision
        )
          fail('resource candidate facts expired')
      },
    })
    return prepared
  }
  prepareOwnedTransition(
    candidate: AuthorityOwnedResourceCandidate,
    character = this.#character(),
  ): PreparedAuthorityResources {
    const plan = this.#plan(candidate)
    if (this.#build() !== plan.build) fail('owned resource build changed')
    const changes: AuthorityVitalsChange[] = []
    for (const row of plan.after.actors) {
      if (this.#binding(row.id).profile !== 'owned-combat') continue
      const prior = this.#row(plan.before, row.id)
      if (row.healthDamage !== prior.healthDamage)
        this.#note(plan, row.id, 'hp', this.#reading(prior), changes, character)
      if (row.fatigueDamage !== prior.fatigueDamage)
        this.#note(plan, row.id, 'fatigue', this.#reading(prior), changes, character)
    }
    const prepared = this.#prepare(
      plan.after,
      changes,
      character,
      false,
      plan.pcDying,
      plan.npcDying,
      plan.pcUnconscious,
    )
    plan.sealed = true
    return prepared
  }
  prepareRestore(raw: unknown, clockMs: number, character = this.#character()): PreparedAuthorityResources {
    const empty = new Map<string, NpcDeathState>(),
      after = this.#check(raw, clockMs, character, null, empty, false),
      changes = after.actors.map(row =>
        Object.freeze({
          actorId: row.id,
          kind: 'restore' as const,
          sequence: after.sequence,
          before: this.readCurrent(row.id),
          after: this.#reading(row, character),
        }),
      )
    return this.#prepare(after, changes, character, true, null, empty, false)
  }
  #prepareNativePcUnconsciousRestore(
    world: import('./AuthorityOriginalSpellWorld').default,
    raw: unknown,
    clockMs: number,
    character: ProgressionState | null,
  ): PreparedAuthorityResources {
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalPcUnconsciousResourceRestore,
      request = read(world, this, this.#player, raw, clockMs, character),
      bound = this.#originalPcBound(this.#player)
    this.#originalPcDamageOwner(bound, request.coordinator)
    const npcDeaths = new Map<string, NpcDeathState>(),
      after = this.#check(raw, clockMs, character, null, npcDeaths, true),
      facts = this.#reading(this.#row(after, bound.id), character),
      unconscious = facts.life === 'unconscious'
    if (facts.life === 'dead' || request.image.pcDeath || request.image.npcDeath)
      fail('unconsciousness restore cannot borrow death provenance')
    if (
      unconscious &&
      (request.image.pcMotion.profile !== 'selected-source-pc16086-idle-checkpoint-v2' ||
        request.image.pcAttacks.some(row => row.cell.lane !== 'knockdown'))
    )
      fail('unconscious restore requires completed physical interruption')
    if (
      unconscious &&
      !request.image.pcAid.prone &&
      !request.image.pcAttacks.some(
        row => row.cell.lane === 'knockdown' && row.state.frames.some(frame => frame.goal === 62),
      ) &&
      (((request.image.pcAid.currentAid >>> 6) & 31) !== 0 || request.image.pcAid.knockdown !== null)
    )
      fail('unconscious restore requires a real62, completed prone origin or the native failed-request standing branch')
    if (read(world, this, this.#player, raw, clockMs, character).image !== request.image)
      fail('unconscious Resource restore request changed')
    const changes = after.actors.map(row =>
      Object.freeze({
        actorId: row.id,
        kind: 'restore' as const,
        sequence: after.sequence,
        before: this.readCurrent(row.id),
        after: this.#reading(row, character),
      }),
    )
    return this.#prepare(after, changes, character, true, null, npcDeaths, unconscious)
  }
  #prepareNativePcDeathRestore(
    world: import('./AuthorityOriginalSpellWorld').default,
    raw: unknown,
    clockMs: number,
    character: ProgressionState | null,
  ): PreparedAuthorityResources {
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityOriginalPcDeathResourceRestore,
      request = read(world, this, this.#player, raw, clockMs, character),
      saved = request.death,
      bound = this.#originalPcBound(this.#player),
      coordinator = this.#originalPcDamageOwner(bound, request.coordinator)
    if (saved.playerId !== bound.id || saved.actorId !== this.#player.sourcePath || saved.clockMs !== clockMs)
      fail('native death restore identity/clock differs')
    // These fingerprints only bridge a single live lethal transaction. A load
    // creates a new Resource epoch; no old pending damage writer survives it.
    let death: PcDeathState = Object.freeze({
      coordinator: new WeakRef(coordinator),
      lowFatigue: saved.lowFatigue,
      damage: saved.healthDamage,
      healthSequence: saved.healthSequence,
      damageAtDeath: saved.healthDamageAtDeath,
      maxHealthAtDeath: saved.maxHitPointsAtDeath,
      beforeRaw: '',
      afterRaw: '',
      result: saved.result,
    })
    const npcDeaths = new Map<string, NpcDeathState>(),
      after = this.#check(raw, clockMs, character, death, npcDeaths, false),
      row = this.#row(after, bound.id),
      facts = this.#reading(row, character)
    if (
      row.healthDamage !== saved.healthDamage ||
      row.healthSequence !== saved.healthSequence ||
      facts.life !== 'dead' ||
      facts.fatiguePoints < 1 !== death.lowFatigue
    )
      fail('native death Resource row differs')
    const stamp = planningRaw(after, this.#bound.size)
    death = Object.freeze({ ...death, beforeRaw: stamp, afterRaw: stamp })
    const closed = read(world, this, this.#player, raw, clockMs, character)
    if (closed.death !== saved || closed.coordinator !== coordinator) fail('native death restore request changed')
    const changes = after.actors.map(row =>
      Object.freeze({
        actorId: row.id,
        kind: 'restore' as const,
        sequence: after.sequence,
        before: this.readCurrent(row.id),
        after: this.#reading(row, character),
      }),
    )
    return this.#prepare(after, changes, character, true, death, npcDeaths, false)
  }
  prepareNativeNpcDeathRestore(
    world: import('./AuthorityOriginalSpellWorld').default,
    raw: unknown,
    clockMs: number,
    character: ProgressionState | null,
  ): PreparedAuthorityResources {
    this.#live()
    const request = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalNpcDeathResourceRestore(world, this, raw, clockMs, character),
      saved = request.npcDeath,
      bound = this.#originalNpcBound(request.actor),
      coordinator = this.#originalNpcFatigueOwner(bound, request.coordinator)
    if (saved.actorId !== bound.id || saved.actorId !== request.actor.sourcePath || saved.clockMs !== clockMs)
      fail('native NPC death restore identity/clock differs')
    let npcDeath: NpcDeathState = Object.freeze({
        coordinator: new WeakRef(coordinator),
        damage: saved.healthDamage,
        healthSequence: saved.healthSequence,
        damageAtDeath: saved.healthDamageAtDeath,
        maxHealthAtDeath: saved.maxHitPointsAtDeath,
        beforeRaw: '',
        afterRaw: '',
        result: saved.result,
      }),
      pcDeath: PcDeathState | null = null
    if (request.pcDeath) {
      const pc = request.pcDeath,
        pcBound = this.#originalPcBound(this.#player),
        pcOwner = this.#originalPcDamageOwner(pcBound, request.pcCoordinator)
      if (pc.playerId !== pcBound.id || pc.actorId !== this.#player.sourcePath || pc.clockMs !== clockMs)
        fail('paired PC death restore identity/clock differs')
      pcDeath = Object.freeze({
        coordinator: new WeakRef(pcOwner),
        lowFatigue: pc.lowFatigue,
        damage: pc.healthDamage,
        healthSequence: pc.healthSequence,
        damageAtDeath: pc.healthDamageAtDeath,
        maxHealthAtDeath: pc.maxHitPointsAtDeath,
        beforeRaw: '',
        afterRaw: '',
        result: pc.result,
      })
    }
    const npcDeaths = new Map([[bound.id, npcDeath]]),
      after = this.#check(raw, clockMs, character, pcDeath, npcDeaths, false),
      row = this.#row(after, bound.id),
      facts = this.#reading(row, character)
    if (
      row.healthDamage !== saved.healthDamage ||
      row.healthSequence !== saved.healthSequence ||
      facts.life !== 'dead' ||
      facts.fatiguePoints < 1
    )
      fail('NPC death restore Resource row differs')
    const mark = planningRaw(after, this.#bound.size)
    npcDeath = Object.freeze({ ...npcDeath, beforeRaw: mark, afterRaw: mark })
    npcDeaths.set(bound.id, npcDeath)
    if (pcDeath) {
      const row = this.#row(after, this.#originalPcBound(this.#player).id),
        facts = this.#reading(row, character)
      if (
        row.healthDamage !== pcDeath.damage ||
        row.healthSequence !== pcDeath.healthSequence ||
        facts.life !== 'dead' ||
        facts.fatiguePoints < 1 !== pcDeath.lowFatigue
      )
        fail('paired PC death restore Resource row differs')
      pcDeath = Object.freeze({ ...pcDeath, beforeRaw: mark, afterRaw: mark })
    }
    const changes = after.actors.map(row =>
      Object.freeze({
        actorId: row.id,
        kind: 'restore' as const,
        sequence: after.sequence,
        before: this.readCurrent(row.id),
        after: this.#reading(row, character),
      }),
    )
    return this.#prepare(after, changes, character, true, pcDeath, npcDeaths, false)
  }
  #operation<T>(draft: ScriptTransactionDraft, action: () => T): T {
    this.#live()
    sync(this.#assertDraft(draft))
    return draft.guard(action)
  }
  #candidate(draft: ScriptTransactionDraft): DraftPlan {
    const token = this.#drafts.get(draft),
      existing = token && this.#pending.get(token)
    if (existing) {
      if (existing.prepared) fail('resource draft is sealed')
      return existing
    }
    if (token) fail('resource draft expired')
    const key = Object.freeze({}),
      candidate: DraftPlan = { owned: this.beginOwnedTransition(), draft: new WeakRef(draft), changes: [] }
    this.#drafts.set(draft, key)
    this.#pending.set(key, candidate)
    this.#planningDraftPhases.set(candidate.owned, {
      phase: 'unsealed',
      state: this.#state,
      epoch: this.#epoch,
      revision: this.#revision,
      blocked: false,
    })
    const owner = new WeakRef(this)
    const step = (name: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const service = owner.deref()
      if (!service) {
        if (name === 'discard') return
        return fail('resource owner expired')
      }
      const row = service.#pending.get(key)
      if (!row) {
        if (name === 'discard') return
        return fail('resource draft participant expired')
      }
      if (!row.prepared) {
        if (name === 'discard' || name === 'rollback') {
          const box = service.#planningDraftPhases.get(row.owned)
          if (box) {
            box.phase = name === 'discard' ? 'discarded' : 'undone'
            box.state = service.#state
            box.epoch = service.#epoch
            box.revision = service.#revision
          }
          service.#pending.delete(key)
          return
        }
        return fail('resource draft was not finalized')
      }
      if (name === 'publish') {
        try {
          row.prepared.publish()
        } finally {
          service.#pending.delete(key)
        }
      } else {
        row.prepared[name]()
        if (name === 'rollback' || name === 'discard') service.#pending.delete(key)
      }
    }
    try {
      draft.enlist(
        Object.freeze({
          rollbackBarrier: true,
          preflightApply: () => step('preflightApply'),
          apply: () => step('apply'),
          preflightRollback: () => step('preflightRollback'),
          rollback: () => step('rollback'),
          publish: () => step('publish'),
          discard: () => step('discard'),
        }),
      )
    } catch (error) {
      this.#pending.delete(key)
      this.#drafts.delete(draft)
      throw error
    }
    return candidate
  }
  readResources(id: string | null, draft: ScriptTransactionDraft): AuthorityResourceReading | null {
    return this.#operation(draft, () => {
      if (id === null || !this.#bound.has(id)) return null
      const candidate = this.#candidate(draft)
      return this.#reading(this.#row(this.#plan(candidate.owned).after, id), this.#character(draft))
    })
  }
  #resourceActor(id: string | null): string | null {
    if (id === null) fail('null resource target unsupported')
    if (this.#bound.has(id)) return id
    const matches = authorityEntities(this.#map).filter(entity => entity.id === id || entity.sourcePath === id)
    if (matches.length !== 1) fail('resource target unavailable')
    const entity = matches[0]!,
      manager = this.#map.entityManager as unknown
    if (manager instanceof Manager) {
      const lease = originalCapture.call(manager, entity as unknown as Entity)
      if (
        !lease.isCurrent() ||
        manager.entities.get(entity.id) !== entity ||
        !sameAuthorityWorld(this.#map, entity.map)
      )
        fail('resource target allocation unavailable')
    }
    if (!['Pc', 'Npc'].includes(entity.base.type)) return null
    return fail('critter has no admitted canonical resource profile')
  }
  healHp(id: string | null, amount: number, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      if (!sint(amount)) fail('signed32 healing amount required')
      const target = this.#resourceActor(id)
      if (target === null) return
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, target),
        character = this.#character(draft),
        before = this.#reading(row, character)
      if (before.life === 'dead') return
      const healing = planOriginalCritterHpHealing({ damage: row.healthDamage, healing: amount })
      if (!healing.writeRequired) return
      const resting =
        before.profile !== 'owned-combat' && healing.intents.some(intent => intent.kind === 'request-resting-schedule')
      const bound = this.#binding(target)
      if (resting) {
        if (!this.#requestOriginalResting) fail('retail partial healing requires the native Resting scheduling host')
        if (before.profile !== 'original-pc64') {
          if (!this.#assertFinalizingDraft) fail('retail partial healing requires its native Resting scheduling host')
          this.#originalNpcFatigueOwner(bound)
        }
      }
      row.healthDamage = healing.damageAfter
      if (resting) {
        this.#requestHealingRecovery(bound.entity, draft, 'hp', () => {
          if (
            this.#plan(candidate.owned) !== plan ||
            this.#row(plan.after, target) !== row ||
            row.healthDamage !== healing.damageAfter
          )
            fail('Resting host changed its resource preparation')
          bound.validate()
          if (before.profile !== 'original-pc64') this.#originalNpcFatigueOwner(bound)
        })
      }
      if (before.profile === 'owned-combat' && this.#reading(row, character).life === 'dead')
        row.fatigueRecoveryAtMs = null
      this.#note(plan, target, 'hp', before, candidate.changes, character)
    })
  }
  healFatigue(id: string | null, amount: number, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      if (!sint(amount)) fail('signed32 fatigue amount required')
      const target = this.#resourceActor(id)
      if (target === null) return
      const source = this.#binding(target),
        pc = this.#originalPcDamageCoordinator?.deref()
      if (source.profile === 'original-pc64' && pc) {
        healAuthoritySourcePcFatigue(pc, this, source.entity, amount, draft)
        return
      }
      const candidate = this.#candidate(draft),
        plan = this.#plan(candidate.owned),
        row = this.#row(plan.after, target),
        character = this.#character(draft),
        before = this.#reading(row, character)
      if (before.profile !== 'owned-combat') {
        //4B58C0 flags0 returns on death and skips the setter for nonpositive
        // healing or zero damage. A no-op requires no borrowed queue owner.
        if (before.life === 'dead') return
        const healing = planOriginalCritterFatigueHealing({
          damage: row.fatigueDamage,
          healing: amount,
          maximum: before.maxFatigue,
        })
        if (!healing.writeRequired) return
        if (!this.#requestOriginalFatigueRecovery || !this.#assertFinalizingDraft)
          fail('retail fatigue writes require their native scheduler/life host')
        if (before.life !== 'conscious' || healing.currentAfter < 1 || healing.wakeRequired)
          fail('retail fatigue healing requires its original unconscious/wake transition owner')
        const bound = this.#binding(target),
          owner = () =>
            before.profile === 'original-pc64'
              ? this.#originalPcDamageOwner(bound)
              : this.#originalNpcFatigueOwner(bound)
        owner()
        row.fatigueDamage = healing.damageAfter
        //45D5A0 notifies before requesting type8. Reaching zero preserves an
        // existing recovery event; the native queue removes it on dispatch.
        this.#note(plan, target, 'fatigue', before, candidate.changes, character)
        if (healing.requestRecovery)
          this.#requestHealingRecovery(bound.entity, draft, 'fatigue', () => {
            if (
              this.#plan(candidate.owned) !== plan ||
              this.#row(plan.after, target) !== row ||
              row.fatigueDamage !== healing.damageAfter
            )
              fail('Fatigue host changed its resource preparation')
            bound.validate()
            owner()
          })
        bound.validate()
        owner()
        return
      }
      const damage = Math.max(0, (row.fatigueDamage - amount) | 0)
      if (damage > 100000000) fail('fatigue exceeds the owned ledger bound')
      row.fatigueDamage = damage
      row.fatigueRecoveryAtMs =
        damage === 0 || this.#reading(row, character).life === 'dead'
          ? null
          : (row.fatigueRecoveryAtMs ?? plan.after.clockMs + FATIGUE_RECOVERY_INTERVAL_MS)
      this.#note(plan, target, 'fatigue', before, candidate.changes, character)
    })
  }
  finalizeDraft(draft: ScriptTransactionDraft): void {
    const token = this.#drafts.get(draft),
      candidate = token && this.#pending.get(token)
    if (!candidate) return
    if (candidate.prepared) fail('resource draft already finalized')
    const plan = this.#plan(candidate.owned),
      character = this.#character(draft)
    if (this.#build() !== plan.build || this.#build(plan.before, character) !== plan.build)
      fail('resource write and changed character maximum need one explicit build coordinator')
    candidate.prepared = this.#prepare(
      plan.after,
      candidate.changes,
      character,
      false,
      plan.pcDying,
      plan.npcDying,
      plan.pcUnconscious,
    )
    plan.sealed = true
    this.#planningPrepared.set(candidate.owned, this.#prepared.get(candidate.prepared)!.planning)
  }
  /** Exact finite Bound.validate dependencies, captured as weak raw DATA.
   * No callback is delegated to the recipe. Mutable native Set backing is
   * semantic because Social legitimately replaces an equal empty _set. */
  #capturePlanningSeeds(manager: Manager, selected: readonly PlanningActor[]): PlanningSeeds {
    const recipe = createAuthorityRawPlanningData(),
      documents: { actor: WeakRef<Entity>; stamp: EntityPlanningSourceDocumentStamp }[] = [],
      allocations: { actor: WeakRef<Entity>; stamp: EntityPlanningAllocationStamp }[] = []
    try {
      const prototypes = rawOwn(recipe, manager, 'prototypes'),
        registry = rawOwn(recipe, manager, 'entities')
      rawMap(recipe, registry)
      const prototypeRows = rawMap(recipe, prototypes)
      const managerDescriptor = planningDescriptor(this.#map, 'entityManager')
      if (managerDescriptor) {
        if (rawOwn(recipe, this.#map, 'entityManager') !== manager) fail('planning map Manager DATA changed')
      } else {
        if (planningPrototype(this.#map) !== planningMapPrototype)
          fail('planning map Manager accessor is not the genuine GameMap getter')
        rawAccessor(recipe, planningMapPrototype, 'entityManager', planningMapManagerGetter)
        rawOwn(recipe, this.#map, 'entityManager')
        if (rawOwn(recipe, rawOwn(recipe, this.#map, 'world'), 'entityManager') !== manager)
          fail('planning world Manager DATA changed')
      }
      const world = rawOwn(recipe, this.#map, 'authorityWorld')
      rawOwn(recipe, this.#map, 'world')
      rawOwn(recipe, this.#map, 'id')
      if (world && typeof world === 'object') {
        rawOwn(recipe, world, 'activeMap')
        rawMap(recipe, rawOwn(recipe, world, 'maps'))
      }
      for (const bound of planningBounds(this.#bound)) {
        const actor = bound.entity as unknown as Entity,
          base = rawOwn(recipe, actor, 'base'),
          critter = rawOwn(recipe, actor, 'critter'),
          spell = rawOwn(recipe, actor, 'spell'),
          pc = rawOwn(recipe, actor, 'pc'),
          prototypeId = rawField(recipe, base, 'prototype')
        if (!sint(prototypeId) || prototypeId < 0) fail('planning signed32 resource prototype required')
        const prototype = prototypeRows.find(row => row[0] === String(prototypeId))?.[1] as Entity | undefined
        if (!prototype) fail('planning canonical resource prototype unavailable')
        allocations.push({
          actor: new WeakRef(actor),
          stamp: captureManagerPlanningAllocation(manager, actor, registry as Manager['entities']),
        })
        for (const key of ['manager', 'id', 'sourcePath', 'map', 'prototype']) rawOwn(recipe, actor, key)
        rawField(recipe, base, 'type')
        rawField(recipe, base, '_prototype')
        rawField(recipe, critter, '_prototype')
        const health = rawField(recipe, base, 'health'),
          fatigue = rawField(recipe, critter, 'fatigue')
        for (const part of [health, fatigue])
          for (const key of ['points', 'adjustment', 'damage'])
            if (!sint(rawField(recipe, part, key))) fail('planning signed32 resource seed required')
        if (bound.source) {
          rawField(recipe, spell, '_prototype')
          rawArray(recipe, rawOwn(recipe, actor, 'components'))
          rawArray(recipe, rawOwn(recipe, prototype, 'components'))
          for (const key of ['base', 'critter', 'spell', 'pc']) rawOwn(recipe, prototype, key)
          const stats = rawField(recipe, critter, 'stats')
          for (const key of ['strength', 'constitution', 'willpower', 'level', 'poisonLevel'])
            if (!sint(rawField(recipe, stats, key))) fail('planning signed32 Source stat required')
          const race = rawField(recipe, stats, 'race')
          if (typeof race !== 'string' || !['Human', 'Gnome', 'HalfOgre', 'Elf', 'Halfling'].includes(race))
            fail('planning primitive Source race required')
          for (const part of [critter, spell]) {
            const flags = rawField(recipe, part, 'flags')
            rawField(recipe, flags, Symbol.iterator)
            rawMutableFlags(recipe, flags, part === critter ? ORIGINAL_RESOURCE_SOURCE_CRITTER_FLAGS : [])
          }
          if (actor === (this.#player as unknown as Entity)) rawField(recipe, pc, 'background')
          for (const entity of [actor, prototype])
            documents.push({ actor: new WeakRef(entity), stamp: captureManagerPlanningSourceDocument(manager, entity) })
        } else {
          rawField(recipe, critter, 'combatSupported')
          const rule = bound.planningRule
          if (!rule) fail('owned resource planning rule unavailable')
          const side = rawOwn(recipe, rule, 'side')
          if (side !== 'player') {
            if (!sint(rawOwn(recipe, rule, 'level'))) fail('planning signed32 owned level required')
            const attributes = rawOwn(recipe, rule, 'attributes')
            for (const key of [
              'strength',
              'dexterity',
              'constitution',
              'beauty',
              'intelligence',
              'willpower',
              'perception',
              'charisma',
            ])
              if (!sint(rawOwn(recipe, attributes, key))) fail('planning signed32 owned attribute required')
          }
        }
      }
      const sourceRows: { index: number; reading: OriginalSourceNpcLifeReading }[] = []
      if (this.#sourceLifePolicy)
        for (let index = 0; index < selected.length; index++) {
          const row = selected[index]!
          if (row.binding) continue
          const actor = planningReference(row.actor)
          if (!actor) fail('planning Source actor expired')
          const reading = captureOriginalSourceNpcLife(this.#sourceLifePolicy, manager, actor, recipe)
          if (!reading) continue
          const base = rawOwn(recipe, actor, 'base'),
            prototypeId = rawField(recipe, base, 'prototype'),
            prototype = prototypeRows.find(row => row[0] === String(prototypeId))?.[1] as Entity | undefined
          if (!prototype) fail('planning readonly Source prototype unavailable')
          rawArray(recipe, rawOwn(recipe, prototype, 'components'))
          for (const key of ['base', 'critter', 'spell', 'pc']) rawOwn(recipe, prototype, key)
          for (const entity of [actor, prototype])
            documents.push({ actor: new WeakRef(entity), stamp: captureManagerPlanningSourceDocument(manager, entity) })
          sourceRows.push(Object.freeze({ index, reading }))
        }
      assertAuthorityRawPlanningData(recipe)
      return {
        sourceRows: Object.freeze(sourceRows),
        recipe,
        documents: Object.freeze(documents),
        allocations: Object.freeze(allocations),
      }
    } catch (error) {
      disposeAuthorityRawPlanningData(recipe)
      for (const document of documents) disposeManagerPlanningSourceDocument(manager, document.stamp)
      for (const allocation of allocations) disposeManagerPlanningAllocation(manager, allocation.stamp)
      throw error
    }
  }
  #releasePlanningSeeds(work: PlanningLife): void {
    disposeAuthorityRawPlanningData(work.seeds.recipe)
    const manager = planningReference(work.manager)
    if (manager) {
      for (const document of work.seeds.documents) disposeManagerPlanningSourceDocument(manager, document.stamp)
      for (const allocation of work.seeds.allocations) disposeManagerPlanningAllocation(manager, allocation.stamp)
      for (const actor of work.actors) disposeManagerPlanningAllocation(manager, actor.allocation)
    }
  }
  /** Trusted batch admission OUTSIDE the numeric solver. The scalar rows
   * contain no actor references and no callback is accepted from the caller. */
  capturePlanningLife(
    draft: ScriptTransactionDraft,
    actors: readonly AuthorityEntity[],
  ): AuthorityResourcePlanningLifeCapture {
    this.#live()
    if (this.#planningBusy) fail('planning resource capture is nonreentrant')
    this.#planningBusy = true
    try {
      sync(this.#assertDraft(draft))
      return draft.guard(() => {
        if (
          !Array.isArray(actors) ||
          types.isProxy(actors) ||
          planningPrototype(actors) !== Array.prototype ||
          actors.length > 100000 ||
          Reflect.ownKeys(actors).length !== actors.length + 1
        )
          fail('bounded exact planning actors required')
        const manager = this.#map.entityManager as unknown as Manager,
          registry = planningRegistry(manager),
          character = planningCharacter(this.#progression, draft),
          candidate = this.#candidate(draft),
          plan = this.#plan(candidate.owned),
          beforeRaw = planningRaw(plan.before, planningMapSize.call(this.#bound) as number),
          afterRaw = planningRaw(plan.after, planningMapSize.call(this.#bound) as number),
          build = this.#build(),
          stats = this.#character(draft),
          maxima = planningBounds(this.#bound).map(bound => {
            bound.validate()
            const maximum = this.#maximum(this.#row(plan.after, bound.id), stats)
            return Object.freeze({
              id: bound.id,
              bound: new WeakRef(bound),
              maxHealth: maximum.maxHealth,
              maxFatigue: maximum.maxFatigue,
            })
          }),
          seen = new Set<Entity>(),
          selected: PlanningActor[] = [],
          rows: AuthorityResourcePlanningLifeRow[] = []
        for (let index = 0; index < actors.length; index++) {
          const entity = planningData(actors, String(index)) as Entity
          if (!(entity instanceof Entity) || types.isProxy(entity) || seen.has(entity))
            fail('unique genuine planning allocations required')
          seen.add(entity)
          const id = planningData(entity, 'id'),
            sourcePath = planningData(entity, 'sourcePath'),
            map = planningData(entity, 'map') as AuthorityMap,
            allocation = captureManagerPlanningAllocation(manager, entity, registry),
            bound = planningBounds(this.#bound).find(row => row.entity === entity)
          if (
            typeof id !== 'string' ||
            typeof sourcePath !== 'string' ||
            !map ||
            typeof map !== 'object' ||
            types.isProxy(map)
          )
            fail('planning allocation identity DATA required')
          selected.push({
            actor: new WeakRef(entity),
            map: new WeakRef(map),
            id,
            sourcePath,
            allocation,
            binding: bound ? new WeakRef(bound) : null,
          })
          if (!bound) {
            rows.push(Object.freeze({ index, status: 'unavailable' }))
            continue
          }
          const rawActors = planningData(plan.after, 'actors') as readonly AuthorityResourceActorState[]
          let raw: AuthorityResourceActorState | undefined
          for (let i = 0; i < rawActors.length; i++) {
            const value = planningData(rawActors, String(i))
            if (planningData(value, 'id') === bound.id) {
              raw = value as AuthorityResourceActorState
              break
            }
          }
          if (!raw) fail('planning canonical resource row missing')
          const maximum = maxima.find(row => row.id === bound.id)!,
            hitPoints = originalCurrentResource(maximum.maxHealth, planningData(raw, 'healthDamage') as number),
            fatiguePoints = originalCurrentResource(maximum.maxFatigue, planningData(raw, 'fatigueDamage') as number)
          rows.push(
            Object.freeze({
              index,
              status: 'available',
              id: bound.id,
              profile: bound.profile,
              hitPoints,
              maxHitPoints: maximum.maxHealth,
              fatiguePoints,
              maxFatigue: maximum.maxFatigue,
              life: hitPoints < 1 ? 'dead' : fatiguePoints < 1 ? 'unconscious' : 'conscious',
              healthSequence: planningData(raw, 'healthSequence') as number,
              fatigueSequence: planningData(raw, 'fatigueSequence') as number,
            }),
          )
        }
        const key = planningWeakGet.call(this.#drafts, draft)
        if (!key || this.#pending.get(key) !== candidate) fail('planning resource candidate changed during admission')
        const seeds = this.#capturePlanningSeeds(manager, selected)
        for (const row of seeds.sourceRows) rows[row.index] = Object.freeze({ index: row.index, ...row.reading })
        const proof: AuthorityResourcePlanningLifeProof = Object.freeze({
            profile: 'authority-resource-planning-life-v1',
            version: 1,
          }),
          work: PlanningLife = {
            owner: new WeakRef(this),
            draft: new WeakRef(draft),
            manager: new WeakRef(manager),
            registry: new WeakRef(registry),
            key,
            owned: candidate.owned,
            plan: new WeakRef(plan),
            before: plan.before,
            epoch: plan.epoch,
            revision: plan.revision,
            beforeRaw,
            afterRaw,
            seeds,
            character,
            progressionCandidates: new WeakRef(
              planningData(this.#progression, 'originalQuestCandidates') as WeakMap<object, unknown>,
            ),
            build,
            actors: Object.freeze(selected),
            maxima: Object.freeze(maxima),
            rows: Object.freeze(rows),
          }
        planningLives.set(proof, work)
        try {
          this.#assertPlanningLife(proof, draft, true)
          this.#reviewPlanningLife(proof, draft, true)
        } catch (error) {
          planningLives.delete(proof)
          this.#releasePlanningSeeds(work)
          throw error
        }
        return Object.freeze({ proof, rows: work.rows })
      })
    } finally {
      this.#planningBusy = false
    }
  }
  /** Read-only fatigue/PE on the already captured, genuinely unbound Source
   * actor. Added DATA observations join the same preparation/apply/undo fence. */
  readPlanningSourcePerception(
    proof: AuthorityResourcePlanningLifeProof,
    draft: ScriptTransactionDraft,
    actor: AuthorityEntity,
  ): OriginalSourceNpcPerceptionReading {
    this.#live()
    const phase = this.#assertPlanningLife(proof, draft),
      work = this.#planningLife(proof, draft)
    if (phase.phase !== 'unsealed' || !this.#sourceLifePolicy)
      fail('Source perception requires its actual unsealed Resource body')
    const index = work.actors.findIndex(row => planningReference(row.actor) === actor),
      selected = work.actors[index],
      reading = work.rows[index],
      manager = planningReference(work.manager)
    if (!selected || selected.binding || !reading || reading.status !== 'source-readonly' || !manager)
      fail('Source perception requires its exact readonly planning actor')
    const terms = captureOriginalSourceNpcPerception(
      this.#sourceLifePolicy,
      manager,
      actor as unknown as Entity,
      work.seeds.recipe,
    )
    if (!terms) fail('initial Source fatigue/Perception projection unavailable')
    this.#assertPlanningLife(proof, draft)
    return terms
  }
  #planningLife(proof: AuthorityResourcePlanningLifeProof, draft: ScriptTransactionDraft): PlanningLife {
    const work = proof && typeof proof === 'object' ? planningWeakGet.call(planningLives, proof) : undefined
    if (!work || planningReference(work.owner) !== this || planningReference(work.draft) !== draft)
      fail('unminted foreign or expired planning resource proof')
    return work
  }
  #assertPlanningLife(
    proof: AuthorityResourcePlanningLifeProof,
    draft: ScriptTransactionDraft,
    internal = false,
    slice?: CollisionLifeSlice,
  ): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
    this.#live()
    if (this.#planningBusy && !internal) fail('planning resource proof is nonreentrant')
    const work = this.#planningLife(proof, draft),
      manager = planningReference(work.manager),
      registry = planningReference(work.registry),
      plan = planningReference(work.plan)
    // An earlier observation remains valid *as an observation* across this
    // exact defining-owner HP/FT/Poison/Dying-veto tape. Do not recapture or
    // forgive arbitrary candidate drift. Full reviews below still require the
    // captured life prefix, so a later numeric query cannot reuse stale life.
    const sameAfter = (state: AuthorityResourceState): boolean => {
      const raw = planningRaw(state, work.maxima.length)
      if (slice ? collisionLifeRaw(state, work.maxima.length, slice.actorId) === slice.afterRaw : raw === work.afterRaw)
        return true
      const dying = plan?.pcDying
      const coordinator = dying?.coordinator.deref()
      if (
        !slice &&
        coordinator &&
        plan?.pcLethal?.coordinator.deref() === coordinator &&
        coordinator === this.#originalPcDamageCoordinator?.deref() &&
        dying!.beforeRaw === work.afterRaw &&
        dying!.afterRaw === raw
      ) {
        assertAuthoritySourcePcScriptDamageCoordinator(coordinator, this, this.#player)
        return true
      }
      for (const [id, death] of plan?.npcDying ?? []) {
        const owner = death.coordinator.deref(),
          bound = this.#bound.get(id)
        if (
          bound &&
          owner &&
          plan?.npcLethal.get(id)?.coordinator.deref() === owner &&
          owner === this.#originalNpcFatigueCoordinators.get(id)?.deref() &&
          death.beforeRaw === work.afterRaw &&
          death.afterRaw === raw
        ) {
          assertAuthorityNativeNpcDamageCoordinator(owner, this, bound.entity)
          return true
        }
      }
      return false
    }
    if (
      !manager ||
      !registry ||
      !plan ||
      planningWeakGet.call(this.#drafts, draft) !== work.key ||
      planningWeakGet.call(this.#owned, work.owned) !== plan ||
      (planningMapSize.call(this.#bound) as number) !== work.maxima.length ||
      plan.before !== work.before ||
      plan.epoch !== work.epoch ||
      plan.revision !== work.revision ||
      planningData(this.#progression, 'originalQuestCandidates') !== planningReference(work.progressionCandidates) ||
      planningCharacter(this.#progression, draft) !== work.character ||
      planningRaw(plan.before, planningMapSize.call(this.#bound) as number) !== work.beforeRaw ||
      !sameAfter(plan.after)
    )
      fail('planning Resource/progression candidate prefix changed')
    assertAuthorityRawPlanningData(work.seeds.recipe)
    for (const allocation of work.seeds.allocations) {
      const actor = planningReference(allocation.actor)
      if (!actor) fail('planning Bound actor expired')
      assertManagerPlanningAllocation(manager, allocation.stamp, actor, registry)
    }
    for (const document of work.seeds.documents) {
      const actor = planningReference(document.actor)
      if (!actor) fail('planning Source document actor expired')
      assertManagerPlanningSourceDocument(manager, document.stamp, actor)
    }
    for (const row of work.actors) {
      const actor = planningActorCurrent(row, manager, registry),
        bound = row.binding ? planningReference(row.binding) : undefined
      if (
        row.binding
          ? !bound || planningGet.call(this.#bound, bound.id) !== bound || bound.entity !== actor
          : planningBounds(this.#bound).some(value => value.entity === actor)
      )
        fail('planning resource actor admission changed')
    }
    for (const row of work.maxima) {
      const bound = planningReference(row.bound)
      if (!bound || planningGet.call(this.#bound, row.id) !== bound) fail('planning resource maximum owner expired')
    }
    let phase: AuthorityResourcePlanningLifePhase = 'unsealed'
    if (!plan.sealed) {
      const pending = planningGet.call(this.#pending, work.key),
        box = planningWeakGet.call(this.#planningDraftPhases, work.owned)
      if (
        !box ||
        planningWeakGet.call(this.#drafts, draft) !== work.key ||
        this.#state !== work.before ||
        this.#epoch !== work.epoch ||
        this.#revision !== work.revision ||
        box.state !== work.before ||
        box.epoch !== work.epoch ||
        box.revision !== work.revision ||
        (box.phase === 'unsealed'
          ? pending?.owned !== work.owned || !!pending.prepared
          : !['undone', 'discarded'].includes(box.phase) || pending !== undefined)
      )
        fail('planning unsealed resource candidate expired')
      phase = box.phase
    } else {
      const prepared = planningWeakGet.call(this.#planningPrepared, work.owned),
        box = prepared?.phase
      if (
        !prepared ||
        !box ||
        box.blocked ||
        prepared.before !== work.before ||
        !sameAfter(prepared.after) ||
        this.#state !== box.state ||
        this.#epoch !== box.epoch ||
        this.#revision !== box.revision ||
        (box.phase === 'prepared' || box.phase === 'undone' || box.phase === 'discarded'
          ? box.state !== prepared.before
          : box.state !== prepared.after)
      )
        fail('planning prepared resource phase was superseded')
      phase = box.phase
    }
    const currentRows = planningData(this.#state, 'actors') as readonly AuthorityResourceActorState[],
      priorRows = planningData(work.before, 'actors') as readonly AuthorityResourceActorState[]
    for (let index = 0; index < work.maxima.length; index++) {
      const maximum = work.maxima[index]!,
        bound = planningReference(maximum.bound)!,
        current = planningData(currentRows, String(index)),
        prior = planningData(priorRows, String(index)),
        life = (row: unknown) =>
          originalCurrentResource(maximum.maxHealth, planningData(row, 'healthDamage') as number) < 1
            ? 'dead'
            : originalCurrentResource(maximum.maxFatigue, planningData(row, 'fatigueDamage') as number) < 1
              ? 'unconscious'
              : 'conscious',
        projected = planningData(bound.entity, 'combatLife')
      if (
        planningData(current, 'id') !== maximum.id ||
        planningData(prior, 'id') !== maximum.id ||
        (projected !== life(current) && (phase !== 'applying' || projected !== life(prior)))
      )
        fail('planning canonical life projection changed')
    }
    return Object.freeze({ phase })
  }
  /** Callback-free: no draft method, Source validator or maxima supplier runs. */
  assertPlanningLife(
    proof: AuthorityResourcePlanningLifeProof,
    draft: ScriptTransactionDraft,
  ): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
    return this.#assertPlanningLife(proof, draft)
  }
  #reviewPlanningLife(
    proof: AuthorityResourcePlanningLifeProof,
    draft: ScriptTransactionDraft,
    internal = false,
    slice?: CollisionLifeSlice,
  ): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
    const status = this.#assertPlanningLife(proof, draft, internal, slice),
      work = this.#planningLife(proof, draft)
    const plan = planningReference(work.plan)
    if (!plan) fail('planning resource candidate expired')
    // After sealing, the revoked draft can only validate its retained input
    // receipts, including full provider reviews at commit/undo. While the
    // numeric body is still preparing, stale life cannot feed another query.
    if (!slice && (!plan || (!plan.sealed && planningRaw(plan.after, work.maxima.length) !== work.afterRaw)))
      fail('stale planning life cannot authorize a new query after Dying')
    if (status.phase === 'applying') fail('full resource review requires a settled projection phase')
    this.validateCurrent()
    const character = this.#character(draft)
    if (this.#build() !== work.build) fail('planning resource build changed')
    for (const row of work.maxima) {
      const bound = this.#binding(row.id),
        maximum = this.#maximum(this.#row(plan.after, row.id), character)
      if (
        bound !== planningReference(row.bound) ||
        maximum.maxHealth !== row.maxHealth ||
        maximum.maxFatigue !== row.maxFatigue
      )
        fail('planning canonical resource maximum changed')
    }
    return this.#assertPlanningLife(proof, draft, internal, slice)
  }
  /** Full genuine owner/maxima review, deliberately OUTSIDE the pure solver. */
  reviewPlanningLife(
    proof: AuthorityResourcePlanningLifeProof,
    draft: ScriptTransactionDraft,
  ): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
    if (this.#planningBusy) fail('planning resource review is nonreentrant')
    this.#planningBusy = true
    try {
      return this.#reviewPlanningLife(proof, draft, true)
    } finally {
      this.#planningBusy = false
    }
  }
  discardPlanningLife(proof: AuthorityResourcePlanningLifeProof): void {
    const work = proof && typeof proof === 'object' ? planningWeakGet.call(planningLives, proof) : undefined
    if (!work) {
      const retired = planningWeakGet.call(retiredPlanningLives, proof) as WeakRef<AuthorityResources> | undefined
      if (retired && planningReference(retired) === this) return
      fail('unminted or foreign planning resource proof')
    }
    if (planningReference(work.owner) !== this || this.#planningBusy) fail('foreign or busy planning resource proof')
    this.#releasePlanningSeeds(work)
    planningLives.delete(proof)
    retiredPlanningLives.set(proof, new WeakRef(this))
  }

  captureCollisionLife(draft: ScriptTransactionDraft, actor: AuthorityEntity): AuthorityResourceCollisionLifeCapture {
    this.#live()
    sync(this.#assertDraft(draft))
    return draft.guard(() => {
      const captured = capturePlanningLife.call(this, draft, [actor])
      try {
        const reading = captured.rows[0],
          work = this.#planningLife(captured.proof, draft),
          plan = planningReference(work.plan)
        if (!reading || reading.status === 'unavailable' || !plan)
          fail('reached collision creature has no canonical or admitted Source life')
        const actorId = reading.status === 'available' ? reading.id : null,
          slice = Object.freeze({ actorId, afterRaw: collisionLifeRaw(plan.after, work.maxima.length, actorId) }),
          proof: AuthorityResourceCollisionLifeProof = Object.freeze({
            profile: 'authority-resource-collision-life-v1',
            version: 1,
          })
        collisionLives.set(proof, { owner: new WeakRef(this), draft: new WeakRef(draft), captured, slice })
        return Object.freeze({ proof, dead: reading.life === 'dead' })
      } catch (error) {
        discardPlanningLife.call(this, captured.proof)
        throw error
      }
    })
  }
  #collisionLife(proof: AuthorityResourceCollisionLifeProof, draft: ScriptTransactionDraft): CollisionLifeWork {
    this.#live()
    const work =
      proof && typeof proof === 'object'
        ? (planningWeakGet.call(collisionLives, proof) as CollisionLifeWork | undefined)
        : undefined
    if (!work || planningReference(work.owner) !== this || planningReference(work.draft) !== draft)
      fail('unminted foreign or expired collision life proof')
    return work
  }
  assertCollisionLife(
    proof: AuthorityResourceCollisionLifeProof,
    draft: ScriptTransactionDraft,
  ): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
    const work = this.#collisionLife(proof, draft)
    return this.#assertPlanningLife(work.captured.proof, draft, false, work.slice)
  }
  reviewCollisionLife(
    proof: AuthorityResourceCollisionLifeProof,
    draft: ScriptTransactionDraft,
  ): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
    const work = this.#collisionLife(proof, draft)
    if (this.#planningBusy) fail('collision life review is nonreentrant')
    this.#planningBusy = true
    try {
      return this.#reviewPlanningLife(work.captured.proof, draft, true, work.slice)
    } finally {
      this.#planningBusy = false
    }
  }
  discardCollisionLife(proof: AuthorityResourceCollisionLifeProof): void {
    if (this.#planningBusy) fail('collision life discard is nonreentrant')
    const work =
      proof && typeof proof === 'object'
        ? (planningWeakGet.call(collisionLives, proof) as CollisionLifeWork | undefined)
        : undefined
    if (!work) {
      const retired = planningWeakGet.call(retiredCollisionLives, proof) as WeakRef<AuthorityResources> | undefined
      if (retired && planningReference(retired) === this) return
      fail('unminted or foreign collision life proof')
    }
    if (planningReference(work.owner) !== this) fail('foreign collision life owner')
    discardPlanningLife.call(this, work.captured.proof)
    collisionLives.delete(proof)
    retiredCollisionLives.set(proof, new WeakRef(this))
  }

  /** Read-only effective ST of the explicitly admitted initial Source
   * NPC profiles. The immutable Source owns its raw stat/effect recipe; the
   * current Resource owner and actual draft remain independent requirements. */
  readSourceNpcStrength(entity: AuthorityEntity, draft?: ScriptTransactionDraft): number {
    const read = () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('actual Source NPC path DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source
      if (
        !bound ||
        bound.entity !== entity ||
        !source ||
        bound.profile === 'original-pc64' ||
        typeof source.sourceNpcStrength !== 'function'
      )
        fail('effective Strength requires its exact admitted initial Source NPC')
      const getter = source.sourceNpcStrength
      bound.validate()
      const value = sourceApply(getter, source, []) as number
      bound.validate()
      if (draft !== undefined) sync(this.#assertDraft(draft))
      this.#live()
      if (
        sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
        bound.entity !== entity ||
        bound.source !== source ||
        source.sourceNpcStrength !== getter ||
        !sint(value) ||
        value < 1 ||
        value > 26
      )
        fail('effective Source NPC Strength binding changed')
      return value
    }
    return draft === undefined ? read() : this.#operation(draft, read)
  }
  /** Effective stat8 uses this same retained initial Source recipe and its
   * private actor binding, including carry effects and the original clamp. */
  readSourceNpcCarryCapacity(entity: AuthorityEntity, draft?: ScriptTransactionDraft): number {
    const read = () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('actual Source NPC path DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source
      if (
        !bound ||
        bound.entity !== entity ||
        !source ||
        bound.profile === 'original-pc64' ||
        typeof source.sourceNpcCarryCapacity !== 'function'
      )
        fail('carrying capacity requires its exact admitted initial Source NPC')
      const getter = source.sourceNpcCarryCapacity
      bound.validate()
      const value = sourceApply(getter, source, []) as number
      bound.validate()
      if (draft !== undefined) sync(this.#assertDraft(draft))
      this.#live()
      if (
        sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
        bound.entity !== entity ||
        bound.source !== source ||
        source.sourceNpcCarryCapacity !== getter ||
        !sint(value) ||
        value < 300 ||
        value > 10000
      )
        fail('effective Source NPC carrying binding changed')
      return value
    }
    return draft === undefined ? read() : this.#operation(draft, read)
  }
  readSourceNpcDamageBonus(entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source melee actor required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('actual Source melee path DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        getter = source?.sourceNpcDamageBonus
      if (
        !bound ||
        bound.entity !== entity ||
        !source ||
        (bound.profile !== 'original-npc80-69' &&
          bound.profile !== 'original-npc77-64' &&
          bound.profile !== 'original-npc82-68') ||
        typeof getter !== 'function'
      )
        fail('reviewed Source melee damage recipe required')
      bound.validate()
      const value = sourceApply(getter, source, []) as number
      bound.validate()
      sync(this.#assertDraft(draft))
      this.#live()
      if (
        sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
        bound.source !== source ||
        source.sourceNpcDamageBonus !== getter ||
        !sint(value) ||
        value < -50 ||
        value > 50
      )
        fail('Source melee bonus binding changed')
      return value
    })
  }

  /** Genuine initial Source NPC PE. The private binding, Source allocation,
   * current transaction and canonical header close independently of suppliers. */
  readSourceNpcPerception(entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('actual Source NPC path DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        bound.profile === 'original-pc64' ||
        !source ||
        typeof source.sourceNpcPerception !== 'function'
      )
        fail('Perception requires its exact admitted initial Source NPC')
      const getter = source.sourceNpcPerception,
        close = () => {
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.entity !== entity ||
            bound.source !== source ||
            source.sourceNpcPerception !== getter
          )
            fail('Source Perception binding changed')
        },
        header = createAuthorityRawPlanningData()
      try {
        for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
          rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        bound.validate()
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [
          () => {
            bound.validate()
            sync(this.#assertDraft(draft))
            close()
          },
        ]) as number
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (!sint(value) || value < 1 || value > 20) fail('Source Perception result differs')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }

  /** CN uses the existing maximum-resource Source dependency and keeps the
   * same independent DATA, allocation, transaction and supplier closes. */
  readSourceNpcConstitution(entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('actual Source NPC path DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        bound.profile === 'original-pc64' ||
        !source ||
        typeof source.sourceNpcConstitution !== 'function'
      )
        fail('Constitution requires its exact admitted initial Source NPC')
      const getter = source.sourceNpcConstitution,
        close = () => {
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.entity !== entity ||
            bound.source !== source ||
            source.sourceNpcConstitution !== getter
          )
            fail('Source Constitution binding changed')
        },
        header = createAuthorityRawPlanningData()
      try {
        for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
          rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        // The defining Source getter first checks its passive CN recipe,
        // then performs this same Source validate before any numeric read.
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [
          () => {
            bound.validate()
            sync(this.#assertDraft(draft))
            close()
          },
        ]) as number
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (!sint(value) || value < 1 || value > 22) fail('Source Constitution result differs')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }

  /** Effective stat17 shares the authenticated resource-maximum recipe. */
  readSourceNpcLevel(entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('actual Source NPC path DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        bound.profile === 'original-pc64' ||
        !source ||
        typeof source.sourceNpcLevel !== 'function'
      )
        fail('Level requires its exact admitted initial Source NPC')
      const getter = source.sourceNpcLevel,
        close = () => {
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.entity !== entity ||
            bound.source !== source ||
            source.sourceNpcLevel !== getter
          )
            fail('Source Level binding changed')
        },
        header = createAuthorityRawPlanningData()
      try {
        for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
          rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        // The defining Source getter first checks its passive level recipe,
        // then performs this same Source validate before any numeric read.
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [
          () => {
            bound.validate()
            sync(this.#assertDraft(draft))
            close()
          },
        ]) as number
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (!sint(value) || value < 0 || value > 51) fail('Source Level result differs')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }

  readSourceNpcHealRate(entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity))
        fail('actual Source NPC HealRate allocation required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('actual Source NPC HealRate path DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        bound.profile === 'original-pc64' ||
        !source ||
        typeof source.sourceNpcHealRate !== 'function'
      )
        fail('HealRate requires its admitted initial Source NPC')
      const getter = source.sourceNpcHealRate,
        close = () => {
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.entity !== entity ||
            bound.source !== source ||
            source.sourceNpcHealRate !== getter
          )
            fail('Source NPC HealRate binding changed')
        },
        header = createAuthorityRawPlanningData()
      try {
        for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
          rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [
          () => {
            bound.validate()
            sync(this.#assertDraft(draft))
            close()
          },
        ]) as number
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (!sint(value) || value < 1 || value > 6) fail('Source NPC HealRate result differs')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }
  /** Initial NPC resistance terms only. This joins the genuine allocation,
   * Source and transaction; it grants neither damage nor equipment writes. */
  readSourceNpcResistanceSource(
    entity: AuthorityEntity,
    type: OriginalResistanceType,
    draft?: ScriptTransactionDraft,
  ): OriginalSourceNpcResistanceSource {
    const read = () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity))
        fail('actual NPC resistance allocation required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('actual NPC resistance path DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        bound.profile === 'original-pc64' ||
        !source ||
        typeof source.sourceNpcResistanceSource !== 'function'
      )
        fail('resistance requires its exact admitted initial Source NPC')
      const getter = source.sourceNpcResistanceSource,
        close = () => {
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.entity !== entity ||
            bound.source !== source ||
            source.sourceNpcResistanceSource !== getter
          )
            fail('NPC resistance Source binding changed')
        },
        header = createAuthorityRawPlanningData()
      try {
        for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
          rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [
          type,
          () => {
            bound.validate()
            if (draft !== undefined) sync(this.#assertDraft(draft))
            close()
          },
        ]) as OriginalSourceNpcResistanceSource
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (
          !value ||
          value.profile !== 'original-source-npc-resistance-source-v1' ||
          value.resistanceType !== type ||
          !sint(value.base)
        )
          fail('NPC resistance Source result differs')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    }
    return draft === undefined ? read() : this.#operation(draft, read)
  }

  /** Authenticated read-only Source17208/17092 DX/effect/bounds terms. Current
   * actor/controlled-PC word decisions remain in the native Speed kernel;
   * these facts never authorize a stat, equipment, AID or movement write. */
  readSourceNpcMotionTerms(entity: AuthorityEntity, draft?: ScriptTransactionDraft): OriginalSourceNpcMotionTerms {
    const read = () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity))
        fail('actual Source17208/17092 NPC allocation required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('actual Source17208/17092 NPC path DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        (bound.profile !== 'original-npc80-69' && bound.profile !== 'original-npc77-64') ||
        !source ||
        typeof source.sourceNpcMotionTerms !== 'function'
      )
        fail('motion stat terms require the exact admitted initial Source17208/17092 NPC')
      const humanMage = bound.profile === 'original-npc77-64',
        expectedProfile = humanMage
          ? 'original-source17092-motion-stat-terms-v1'
          : 'original-source17208-motion-stat-terms-v1'
      const getter = source.sourceNpcMotionTerms,
        close = () => {
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.entity !== entity ||
            bound.source !== source ||
            source.sourceNpcMotionTerms !== getter
          )
            fail('Source17208/17092 motion stat binding changed')
        }
      const header = createAuthorityRawPlanningData()
      try {
        // Pin canonical entity/component DATA before the first Source
        // supplier, independently of the Source helper's selected stat proof.
        for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
          rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        bound.validate()
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [
          () => {
            bound.validate()
            if (draft !== undefined) sync(this.#assertDraft(draft))
            close()
          },
        ]) as OriginalSourceNpcMotionTerms
        // No Source provider after its independent DATA/allocation close.
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (
          value.profile !== expectedProfile ||
          !sint(value.dexterity) ||
          value.dexterity < 1 ||
          value.dexterity > (humanMage ? 20 : 22) ||
          value.minimumSpeed !== 1 ||
          value.maximumSpeed !== 100
        )
          fail('Source17208/17092 motion stat result differs')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    }
    return draft === undefined ? read() : this.#operation(draft, read)
  }

  /** Same immutable Source/effect recipe as native Resource reads; no owned
   * MagicTech profile or detached actor DTO supplies these terms. */
  readSourceAptitudeTerms(entity: AuthorityEntity, draft: ScriptTransactionDraft): OriginalSourceAptitudeTerms {
    return this.#operation(draft, () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source aptitude actor required')
      const pc = entity === this.#player,
        path = sourceDescriptor(entity, pc ? 'id' : 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('Source aptitude identity DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        !source ||
        typeof source.sourceAptitudeTerms !== 'function' ||
        (pc && bound.profile !== 'original-pc64')
      )
        fail('actual Source aptitude Resource binding required')
      const getter = source.sourceAptitudeTerms,
        header = createAuthorityRawPlanningData()
      let creation = false,
        technologyLedger: number | null = null,
        technologyOverride: number | null = null
      const progression = () => {
          if (!pc) return
          if (!sourceProgressionRoles(this.#progression, entity)) fail('actual Source aptitude progression required')
          sourceProgressionValidate.call(this.#progression)
          const state = sourceProgressionState.call(this.#progression, draft)
          const nextCreation = !!state?.creation,
            nextTechnology = state?.skills?.technologyPoints ?? 0
          const runtime = expertiseOwners.get(this),
            owned = runtime ? runtime.technology.call(runtime.owner, entity, draft) : null
          if (nextCreation || (nextTechnology !== 0 && owned !== nextTechnology))
            fail('created/technology-ledger Source aptitude requires its native stat writer')
          if (technologyLedger !== null && technologyLedger !== nextTechnology)
            fail('Source technology points changed during aptitude read')
          technologyOverride = owned
          creation = nextCreation
          technologyLedger = nextTechnology
        },
        close = () => {
          bound.validate()
          if (pc) {
            progression()
            if (creation) fail('Source aptitude progression changed')
          }
          sync(this.#assertDraft(draft))
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.source !== source ||
            source.sourceAptitudeTerms !== getter
          )
            fail('Source aptitude Resource generation changed')
        }
      try {
        for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
          rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        bound.validate()
        progression()
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [close]) as OriginalSourceAptitudeTerms
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (
          value.profile !== 'original-source-aptitude-terms-v1' ||
          value.background !== 0 ||
          !sint(value.magicPoints) ||
          !sint(value.technologyPoints)
        )
          fail('Source aptitude terms changed')
        return technologyOverride === null ? value : Object.freeze({ ...value, technologyPoints: technologyOverride })
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }

  /** Read-only current NPC Source recipe. PC ranks/training require the
   * genuine campaign and progression owners and are not inferred from a PRO. */
  readSourceCombatSkillTerms(
    entity: AuthorityEntity,
    skill: OriginalSourceCombatSkillId,
    draft: ScriptTransactionDraft,
  ): OriginalSourceCombatSkillTerms {
    return this.#operation(draft, () => {
      this.#live()
      if (
        !entity ||
        typeof entity !== 'object' ||
        sourceIsProxy(entity) ||
        entity === this.#player ||
        ![0, 1, 2, 3, 4].includes(skill)
      )
        fail('actual NPC combat skill actor required')
      const path = sourceDescriptor(entity, 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('Source combat skill identity DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (!bound || bound.entity !== entity || !source || typeof source.sourceCombatSkillTerms !== 'function')
        fail('actual Source combat skill Resource binding required')
      const getter = source.sourceCombatSkillTerms,
        header = createAuthorityRawPlanningData(),
        close = () => {
          bound.validate()
          sync(this.#assertDraft(draft))
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.source !== source ||
            source.sourceCombatSkillTerms !== getter
          )
            fail('Source combat skill Resource generation changed')
        }
      try {
        for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
          rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        bound.validate()
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [skill, close]) as OriginalSourceCombatSkillTerms
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (
          value.profile !== 'original-source-npc-combat-skill-v1' ||
          value.skill !== skill ||
          !sint(value.packed) ||
          !sint(value.rawDexterity) ||
          !sint(value.rawIntelligence)
        )
          fail('Source combat skill terms changed')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }

  /** Current admitted Source effect/cause order; no manufactured identity fold. */
  readSourceSpecialFold(
    entity: AuthorityEntity,
    special: 3 | 4 | 5 | 6 | 9,
    input: number,
    draft: ScriptTransactionDraft,
  ): OriginalSourceSpecialFoldReading {
    return this.#operation(draft, () => {
      this.#live()
      if (
        !entity ||
        typeof entity !== 'object' ||
        sourceIsProxy(entity) ||
        (special !== 3 && special !== 4 && special !== 5 && special !== 6 && special !== 9) ||
        !sint(input)
      )
        fail('actual Source critical-effect operands required')
      const pc = entity === this.#player,
        path = sourceDescriptor(entity, pc ? 'id' : 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('Source critical-effect identity DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch,
        policy = this.#sourceSpecialPolicy
      if (
        !bound ||
        bound.entity !== entity ||
        !source ||
        typeof source.sourceSpecialFold !== 'function' ||
        (pc && bound.profile !== 'original-pc64')
      )
        fail('actual Source critical-effect Resource binding required')
      const getter = source.sourceSpecialFold,
        header = createAuthorityRawPlanningData(),
        progression = () => {
          if (pc) {
            if (!sourceProgressionRoles(this.#progression, entity))
              fail('actual PC critical-effect progression required')
            sourceProgressionValidate.call(this.#progression)
            if (sourceProgressionState.call(this.#progression, draft)?.creation)
              fail('created PC critical effects require original background/effect writer')
          }
        },
        close = () => {
          bound.validate()
          progression()
          sync(this.#assertDraft(draft))
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.source !== source ||
            source.sourceSpecialFold !== getter ||
            this.#sourceSpecialPolicy !== policy
          )
            fail('Source critical-effect Resource generation changed')
        }
      try {
        for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        bound.validate()
        progression()
        assertAuthorityRawPlanningData(header)
        const reading = sourceApply(getter, source, [
          special,
          input,
          policy.ignoreInnate,
          close,
        ]) as OriginalSourceSpecialFoldReading
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (
          reading.profile !== 'original-source-special-fold-v1' ||
          reading.special !== special ||
          reading.input !== input ||
          reading.ignoreInnate !== policy.ignoreInnate ||
          !sint(reading.value)
        )
          fail('Source critical-effect result differs')
        return reading
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }

  /**4EA4A0 over the actual admitted Source effect IDs. An empty effect rule
   * still counts; a stat fold or caller-supplied list cannot stand in for it. */
  readSourceEffectCount(entity: AuthorityEntity, effect: number, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity) || !sint(effect))
        fail('actual Source effect-count operands required')
      const pc = entity === this.#player,
        path = sourceDescriptor(entity, pc ? 'id' : 'sourcePath')
      if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
        fail('Source effect-count identity DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [path.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        !source ||
        typeof source.sourceEffectCount !== 'function' ||
        (pc && bound.profile !== 'original-pc64')
      )
        fail('actual Source effect-count Resource binding required')
      const getter = source.sourceEffectCount,
        header = createAuthorityRawPlanningData(),
        progression = () => {
          if (pc) {
            if (!sourceProgressionRoles(this.#progression, entity)) fail('actual PC effect-count progression required')
            sourceProgressionValidate.call(this.#progression)
            if (sourceProgressionState.call(this.#progression, draft)?.creation)
              fail('created PC effect list requires its original effect writer')
          }
        },
        close = () => {
          bound.validate()
          progression()
          sync(this.#assertDraft(draft))
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.source !== source ||
            source.sourceEffectCount !== getter
          )
            fail('Source effect-count Resource generation changed')
        }
      try {
        for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        bound.validate()
        progression()
        assertAuthorityRawPlanningData(header)
        const count = sourceApply(getter, source, [effect, close]) as number
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (!sint(count) || count < 0) fail('Source effect count must be nonnegative signed32')
        const current = this.readOriginalEffects(entity, draft).filter(row => row.id === effect).length
        close()
        assertAuthorityRawPlanningData(header)
        if (!sint(current) || current < 0) fail('current native effect count must be signed32')
        return current
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }

  bindExpertiseEffects(owner: AuthorityOriginalExpertiseEffects): void {
    this.#live()
    if (expertiseOwners.has(this)) fail('runtime expertise owner already bound')
    const actual: typeof import('./AuthorityOriginalExpertiseEffects') = require('./AuthorityOriginalExpertiseEffects')
    actual.default.assertResources(owner, this, this.#player)
    const content = actual.default.resourceContent(owner, this, this.#player)
    if (this.#expertiseContent && this.#expertiseContent !== content)
      fail('runtime effect rules cannot change within a resource session')
    this.#expertiseContent = content
    expertiseOwners.set(this, {
      owner,
      technology: actual.default.prototype.technologyPoints,
      services: actual.default.resourceMutationServices,
    })
  }
  unbindExpertiseEffects(owner: AuthorityOriginalExpertiseEffects): void {
    const current = expertiseOwners.get(this)
    if (!current) return
    if (current.owner !== owner) fail('runtime expertise belongs to another owner')
    expertiseOwners.delete(this)
  }

  readSourceNpcArmorClass(entity: AuthorityEntity, draft: ScriptTransactionDraft): OriginalNpcArmorSource {
    return this.#operation(draft, () => {
      this.#live()
      if (!entity || typeof entity !== 'object' || sourceIsProxy(entity) || entity === this.#player)
        fail('actual Source NPC armor wearer required')
      const identity = sourceDescriptor(entity, 'sourcePath')
      if (!identity || !sourceOwn(identity, 'value') || typeof identity.value !== 'string')
        fail('NPC armor identity DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [identity.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        bound.profile === 'original-pc64' ||
        !source ||
        typeof source.sourceNpcArmorSource !== 'function'
      )
        fail('actual NPC armor Resource binding required')
      const getter = source.sourceNpcArmorSource,
        header = createAuthorityRawPlanningData(),
        close = () => {
          bound.validate()
          sync(this.#assertDraft(draft))
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.source !== source ||
            source.sourceNpcArmorSource !== getter
          )
            fail('NPC armor Resource incarnation changed')
        }
      try {
        for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        bound.validate()
        assertAuthorityRawPlanningData(header)
        const value = sourceApply(getter, source, [close]) as OriginalNpcArmorSource
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (
          value.profile !== 'original-source-npc-armor-class-v1' ||
          !sint(value.base) ||
          !sint(value.rawDexterity) ||
          !sint(value.race) ||
          value.race < 0 ||
          value.race > 10
        )
          fail('NPC armor Source terms changed')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }
  readSourcePcArmorClass(entity: AuthorityEntity, draft: ScriptTransactionDraft): OriginalPcArmorSource {
    return this.#operation(draft, () => {
      this.#live()
      if (entity !== this.#player) fail('actual controlled Source PC armor wearer required')
      const identity = sourceDescriptor(entity, 'id')
      if (!identity || !sourceOwn(identity, 'value') || typeof identity.value !== 'string')
        fail('PC armor identity DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [identity.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        bound.profile !== 'original-pc64' ||
        !source ||
        typeof source.pcArmorSource !== 'function'
      )
        fail('actual PC armor Resource binding required')
      const getter = source.pcArmorSource,
        header = createAuthorityRawPlanningData()
      const progression = () => {
        if (!sourceProgressionRoles(this.#progression, entity)) fail('actual PC armor progression owner required')
        sourceProgressionValidate.call(this.#progression)
        const state = sourceProgressionState.call(this.#progression, draft)
        if (state?.creation) fail('created PC armor requires its native Source stat writer')
        return state?.attributes.dexterity ?? null
      }
      try {
        for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        bound.validate()
        const dexterity = progression()
        assertAuthorityRawPlanningData(header)
        const close = () => {
          bound.validate()
          if (progression() !== dexterity) fail('PC armor progression changed during read')
          sync(this.#assertDraft(draft))
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.source !== source ||
            source.pcArmorSource !== getter
          )
            fail('PC armor Resource incarnation changed')
        }
        const value = sourceApply(getter, source, [dexterity, false, close]) as OriginalPcArmorSource
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (
          value.profile !== 'original-source-pc64-armor-class-v1' ||
          !sint(value.base) ||
          !sint(value.dexterity) ||
          value.dexterity < 1 ||
          value.dexterity > 20
        )
          fail('PC armor Source terms changed')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }

  readSourcePcDamageBonus(entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
    return this.#operation(draft, () => {
      this.#live()
      if (entity !== this.#player) fail('actual controlled Source PC damage bonus wearer required')
      const identity = sourceDescriptor(entity, 'id')
      if (!identity || !sourceOwn(identity, 'value') || typeof identity.value !== 'string')
        fail('PC damage bonus identity DATA required')
      const bound = sourceApply(sourceMapGet, this.#bound, [identity.value]) as Bound | undefined,
        source = bound?.source,
        epoch = this.#epoch
      if (
        !bound ||
        bound.entity !== entity ||
        bound.profile !== 'original-pc64' ||
        !source ||
        typeof source.pcDamageBonus !== 'function'
      )
        fail('actual PC damage bonus Resource binding required')
      const getter = source.pcDamageBonus,
        header = createAuthorityRawPlanningData()
      const progression = () => {
        if (!sourceProgressionRoles(this.#progression, entity))
          fail('actual PC damage bonus progression owner required')
        sourceProgressionValidate.call(this.#progression)
        const state = sourceProgressionState.call(this.#progression, draft)
        if (state?.creation) fail('created PC damage bonus requires its native Source stat writer')
        return state?.attributes.strength ?? null
      }
      try {
        for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
        const critter = rawOwn(header, entity, 'critter')
        rawField(header, critter, 'stats')
        bound.validate()
        const strength = progression()
        assertAuthorityRawPlanningData(header)
        const close = () => {
          bound.validate()
          if (progression() !== strength) fail('PC damage bonus progression changed during read')
          sync(this.#assertDraft(draft))
          this.#live()
          if (
            this.#epoch !== epoch ||
            sourceApply(sourceMapGet, this.#bound, [bound.id]) !== bound ||
            bound.source !== source ||
            source.pcDamageBonus !== getter
          )
            fail('PC damage bonus Resource incarnation changed')
        }
        const value = sourceApply(getter, source, [strength, false, close]) as number
        close()
        assertAuthorityRawPlanningData(header)
        close()
        if (!sint(value) || value < -50 || value > 50) fail('PC damage bonus Source result changed')
        return value
      } finally {
        disposeAuthorityRawPlanningData(header)
      }
    })
  }

  /** Private tuple/liveness only. Full Source/resource validation must run
   * independently before this callback-free tail fence. No resource verdict,
   * state epoch, write permission or actor enrollment is minted here. */
  assertSourceMetadata(
    map: AuthorityMap,
    id: string,
    entity: AuthorityEntity,
    profile: AuthorityResourceProfile,
  ): void {
    this.#live()
    const bound = sourceApply(planningGet, this.#bound, [id]) as Bound | undefined
    if (this.#map !== map || !bound || bound.entity !== entity || bound.profile !== profile || !bound.source)
      fail('Source resource metadata tuple changed')
  }

  clear(): void {
    if (this.#disposed) return
    for (const bound of this.#bound.values()) {
      try {
        bound.validate()
      } catch {
        continue
      }
      if (bound.previousLife) Object.defineProperty(bound.entity, 'combatLife', bound.previousLife)
      else delete bound.entity.combatLife
    }
    if (this.#sourceLifePolicy) {
      disposeOriginalSourceNpcLifePolicy(this.#sourceLifePolicy)
      this.#sourceLifePolicy = undefined
    }
    expertiseOwners.delete(this)
    this.#disposed = true
    this.#pending.clear()
    this.#bound.clear()
    this.#originalPcDamageCoordinator = undefined
    this.#pcDying = null
    this.#npcDying = new Map()
    this.#originalNpcFatigueCoordinators.clear()
    reviewers.delete(this)
    sourceActorWordReaders.delete(this)
    pc64ResistanceReaders.delete(this)
    originalPcDamageAccess.delete(this)
  }
}

const capturePlanningLife = AuthorityResources.prototype.capturePlanningLife,
  assertPlanningLife = AuthorityResources.prototype.assertPlanningLife,
  reviewPlanningLife = AuthorityResources.prototype.reviewPlanningLife,
  discardPlanningLife = AuthorityResources.prototype.discardPlanningLife
const collisionHitPoints = AuthorityResources.prototype.readCollisionHitPoints
export function readAuthorityResourceCollisionHitPoints(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(collisionHitPoints, owner, [entity, draft])
}
export function captureAuthorityResourcePlanningLife(
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
  actors: readonly AuthorityEntity[],
): AuthorityResourcePlanningLifeCapture {
  return capturePlanningLife.call(resources, draft, actors)
}
export function assertAuthorityResourcePlanningLife(
  proof: AuthorityResourcePlanningLifeProof,
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  return assertPlanningLife.call(resources, proof, draft)
}
export function reviewAuthorityResourcePlanningLife(
  proof: AuthorityResourcePlanningLifeProof,
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  return reviewPlanningLife.call(resources, proof, draft)
}
export function discardAuthorityResourcePlanningLife(
  proof: AuthorityResourcePlanningLifeProof,
  resources: AuthorityResources,
): void {
  discardPlanningLife.call(resources, proof)
}
const collisionLifeCapture = AuthorityResources.prototype.captureCollisionLife,
  collisionLifeAssert = AuthorityResources.prototype.assertCollisionLife,
  collisionLifeReview = AuthorityResources.prototype.reviewCollisionLife,
  collisionLifeDiscard = AuthorityResources.prototype.discardCollisionLife
export function captureAuthorityResourceCollisionLife(
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
  actor: AuthorityEntity,
): AuthorityResourceCollisionLifeCapture {
  return collisionLifeCapture.call(resources, draft, actor)
}
export function assertAuthorityResourceCollisionLife(
  proof: AuthorityResourceCollisionLifeProof,
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  return collisionLifeAssert.call(resources, proof, draft)
}
export function reviewAuthorityResourceCollisionLife(
  proof: AuthorityResourceCollisionLifeProof,
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  return collisionLifeReview.call(resources, proof, draft)
}
export function discardAuthorityResourceCollisionLife(
  proof: AuthorityResourceCollisionLifeProof,
  resources: AuthorityResources,
): void {
  collisionLifeDiscard.call(resources, proof)
}

const resourceSourceMetadata = AuthorityResources.prototype.assertSourceMetadata
/** Genuine private Source resource binding only; no Source/effect provider call. */
export function assertAuthorityResourceSourceMetadata(
  owner: AuthorityResources,
  map: AuthorityMap,
  id: string,
  entity: AuthorityEntity,
  profile: AuthorityResourceProfile,
): void {
  sourceApply(resourceSourceMetadata, owner, [map, id, entity, profile])
}

const resourceSourceNpcStrength = AuthorityResources.prototype.readSourceNpcStrength
/** Actual Source owner/current effects only; no attack, equipment or stat write grant. */
export function readAuthorityResourceSourceNpcStrength(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return sourceApply(resourceSourceNpcStrength, owner, [entity, draft]) as number
}
const resourceSourceNpcCarryCapacity = AuthorityResources.prototype.readSourceNpcCarryCapacity
export function readAuthorityResourceSourceNpcCarryCapacity(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return sourceApply(resourceSourceNpcCarryCapacity, owner, [entity, draft]) as number
}
const resourceSourceNpcDamageBonus = AuthorityResources.prototype.readSourceNpcDamageBonus
export function readAuthorityResourceSourceNpcDamageBonus(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(resourceSourceNpcDamageBonus, owner, [entity, draft]) as number
}

const resourceSourceNpcLevel = AuthorityResources.prototype.readSourceNpcLevel
export function readAuthorityResourceSourceNpcLevel(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(resourceSourceNpcLevel, owner, [entity, draft]) as number
}

const resourceSourceNpcMotionTerms = AuthorityResources.prototype.readSourceNpcMotionTerms
/** Genuine Source17208 recipe only. Feed fresh DX/effects/bounds to the pure
 * Speed kernel inside an independently authenticated current-word scope. */
export function readAuthorityResourceSourceNpcMotionTerms(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): OriginalSourceNpcMotionTerms {
  return sourceApply(resourceSourceNpcMotionTerms, owner, [entity, draft]) as OriginalSourceNpcMotionTerms
}
const sourceAptitudeTerms = AuthorityResources.prototype.readSourceAptitudeTerms
export function readAuthorityResourceSourceAptitudeTerms(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalSourceAptitudeTerms {
  return sourceApply(sourceAptitudeTerms, owner, [entity, draft]) as OriginalSourceAptitudeTerms
}
export type { OriginalSourceNpcMotionTerms } from './OriginalResourceSources'

const sourceSpecialFold = AuthorityResources.prototype.readSourceSpecialFold
const sourceEffectCount = AuthorityResources.prototype.readSourceEffectCount
export function readAuthorityResourceSourceEffectCount(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  effect: number,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourceEffectCount, owner, [entity, effect, draft])
}
const sourcePcHealRate = AuthorityResources.prototype.readSourcePcHealRate
const sourcePcCriticalHitChart = AuthorityResources.prototype.readSourcePcCriticalHitChart
const sourcePcConstitution = AuthorityResources.prototype.readSourcePcConstitution
export function readAuthorityResourceSourcePcConstitution(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  query: OriginalSourceConstitutionQuery,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcConstitution, owner, [entity, query, draft])
}
export function readAuthorityResourceSourcePcCriticalHitChart(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcCriticalHitChart, owner, [entity, draft])
}
export function readAuthorityResourceSourcePcHealRate(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcHealRate, owner, [entity, draft])
}
const finalizingActorRead = AuthorityResources.prototype.readFinalizingActor
export function readAuthorityResourceFinalizingActor(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityResourceReading {
  return sourceApply(finalizingActorRead, owner, [entity, draft])
}
export function readAuthorityResourceSourceSpecialFold(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  special: 3 | 4 | 5 | 6 | 9,
  input: number,
  draft: ScriptTransactionDraft,
): OriginalSourceSpecialFoldReading {
  return sourceApply(sourceSpecialFold, owner, [entity, special, input, draft]) as OriginalSourceSpecialFoldReading
}
const sourceCombatSkillTerms = AuthorityResources.prototype.readSourceCombatSkillTerms
export function readAuthorityResourceSourceCombatSkillTerms(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  skill: OriginalSourceCombatSkillId,
  draft: ScriptTransactionDraft,
): OriginalSourceCombatSkillTerms {
  return sourceApply(sourceCombatSkillTerms, owner, [entity, skill, draft]) as OriginalSourceCombatSkillTerms
}

const sourcePcArmorRead = AuthorityResources.prototype.readSourcePcArmorClass
export function readAuthorityResourceSourcePcArmorClass(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalPcArmorSource {
  return sourceApply(sourcePcArmorRead, owner, [actor, draft]) as OriginalPcArmorSource
}
const sourceNpcArmorRead = AuthorityResources.prototype.readSourceNpcArmorClass
export function readAuthorityResourceSourceNpcArmorClass(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalNpcArmorSource {
  return sourceApply(sourceNpcArmorRead, owner, [actor, draft]) as OriginalNpcArmorSource
}

const sourceNpcPerception = AuthorityResources.prototype.readSourceNpcPerception
const sourceNpcConstitution = AuthorityResources.prototype.readSourceNpcConstitution
const sourceNpcHealRate = AuthorityResources.prototype.readSourceNpcHealRate
export function readAuthorityResourceSourceNpcHealRate(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourceNpcHealRate, owner, [actor, draft]) as number
}
const sourceNpcResistance = AuthorityResources.prototype.readSourceNpcResistanceSource
export function readAuthorityResourceSourceNpcResistanceSource(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  type: OriginalResistanceType,
  draft?: ScriptTransactionDraft,
): OriginalSourceNpcResistanceSource {
  return sourceApply(sourceNpcResistance, owner, [actor, type, draft]) as OriginalSourceNpcResistanceSource
}
export function readAuthorityResourceSourceNpcConstitution(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourceNpcConstitution, owner, [actor, draft]) as number
}
const npcFatigueBind = AuthorityResources.prototype.bindOriginalNpcFatigueCoordinator,
  npcFatigueState = AuthorityResources.prototype.readOriginalNpcFatigueState,
  npcZeroHp = AuthorityResources.prototype.stageOriginalNpcZeroHp,
  npcFatigueAbsolute = AuthorityResources.prototype.stageOriginalNpcFatigueAbsolute,
  npcZeroPoison = AuthorityResources.prototype.stageOriginalNpcZeroPoison
export function bindAuthorityResourceOriginalNpcFatigueCoordinator(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
): void {
  sourceApply(npcFatigueBind, owner, [coordinator, actor])
}
export function readAuthorityResourceOriginalNpcFatigueState(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityResources['readOriginalNpcFatigueState']> {
  return sourceApply(npcFatigueState, owner, [actor, draft])
}
export function stageAuthorityResourceOriginalNpcZeroHp(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcZeroHp, owner, [coordinator, actor, draft])
}
const npcHpAbsolute = AuthorityResources.prototype.stageOriginalNpcHpAbsolute
const effectRecoveryRequest = AuthorityResources.prototype.isOriginalEffectRecoveryRequest
export function isAuthorityResourceEffectRecoveryRequest(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  kind: 'hp' | 'fatigue',
): boolean {
  return sourceApply(effectRecoveryRequest, owner, [actor, draft, kind]) as boolean
}
const healingRecoveryRequest = AuthorityResources.prototype.isOriginalHealingRecoveryRequest
export function isAuthorityResourceHealingRecoveryRequest(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  kind: 'hp' | 'fatigue',
): boolean {
  return sourceApply(healingRecoveryRequest, owner, [actor, draft, kind]) as boolean
}
const npcDeathStage = AuthorityResources.prototype.stageOriginalNpcDeath,
  npcDeathRead = AuthorityResources.prototype.readOriginalNpcDeath
export function stageAuthorityResourceOriginalNpcDeath(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  result: AuthorityNativeNpcDeathResult,
  damage: number,
  healthSequence: number,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcDeathStage, owner, [coordinator, actor, result, damage, healthSequence, draft])
}
export function readAuthorityResourceOriginalNpcDeath(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): ReturnType<AuthorityResources['readOriginalNpcDeath']> {
  return sourceApply(npcDeathRead, owner, [actor, draft])
}
export function stageAuthorityResourceOriginalNpcHpAbsolute(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBefore: number,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcHpAbsolute, owner, [coordinator, actor, damage, expectedBefore, draft])
}
export function stageAuthorityResourceOriginalNpcFatigueAbsolute(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBefore: number,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcFatigueAbsolute, owner, [coordinator, actor, damage, expectedBefore, draft])
}
export function stageAuthorityResourceOriginalNpcZeroPoison(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcZeroPoison, owner, [coordinator, actor, draft])
}
/** Read-only genuine Source NPC PE; no owner, Source or draft substitution. */
export function readAuthorityResourceSourceNpcPerception(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourceNpcPerception, owner, [actor, draft]) as number
}

const resourcePlanningSourcePerception = AuthorityResources.prototype.readPlanningSourcePerception
export function readAuthorityResourcePlanningSourcePerception(
  owner: AuthorityResources,
  proof: AuthorityResourcePlanningLifeProof,
  draft: ScriptTransactionDraft,
  actor: AuthorityEntity,
): OriginalSourceNpcPerceptionReading {
  return sourceApply(resourcePlanningSourcePerception, owner, [proof, draft, actor])
}

const finalizingNpcDeathRead = AuthorityResources.prototype.readFinalizingOriginalNpcDeath
export function readAuthorityResourceFinalizingOriginalNpcDeath(
  owner: AuthorityResources,
  ...args: Parameters<AuthorityResources['readFinalizingOriginalNpcDeath']>
): ReturnType<AuthorityResources['readFinalizingOriginalNpcDeath']> {
  return Reflect.apply(finalizingNpcDeathRead, owner, args)
}

const preparedNpcDeathRead = AuthorityResources.prototype.readPreparedOriginalNpcDeath,
  npcDeathRestore = AuthorityResources.prototype.prepareNativeNpcDeathRestore,
  npcDeathCheckpointAssert = AuthorityResources.prototype.assertNpcCheckpointable
export function readAuthorityResourcePreparedNpcDeath(
  owner: AuthorityResources,
  ...args: Parameters<AuthorityResources['readPreparedOriginalNpcDeath']>
): ReturnType<AuthorityResources['readPreparedOriginalNpcDeath']> {
  return sourceApply(preparedNpcDeathRead, owner, args)
}
export function prepareAuthorityResourceNativeNpcDeathRestore(
  owner: AuthorityResources,
  ...args: Parameters<AuthorityResources['prepareNativeNpcDeathRestore']>
): PreparedAuthorityResources {
  return sourceApply(npcDeathRestore, owner, args)
}
export function assertAuthorityResourceNpcDeathCheckpoint(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  result: AuthorityNativeNpcDeathResult,
): void {
  sourceApply(npcDeathCheckpointAssert, owner, [actor, result])
}

const sourcePcDamageBonus = AuthorityResources.prototype.readSourcePcDamageBonus
export function readAuthorityResourceSourcePcDamageBonus(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcDamageBonus, owner, [entity, draft])
}

const sourcePcPerceptionRead = AuthorityResources.prototype.readSourcePcPerception
export function readAuthorityResourceSourcePcPerception(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcPerceptionRead, owner, [actor, draft]) as number
}

const bindExpertise = AuthorityResources.prototype.bindExpertiseEffects,
  unbindExpertise = AuthorityResources.prototype.unbindExpertiseEffects
export function bindAuthorityResourceExpertiseEffects(
  resources: AuthorityResources,
  owner: AuthorityOriginalExpertiseEffects,
): void {
  sourceApply(bindExpertise, resources, [owner])
}
export function unbindAuthorityResourceExpertiseEffects(
  resources: AuthorityResources,
  owner: AuthorityOriginalExpertiseEffects,
): void {
  sourceApply(unbindExpertise, resources, [owner])
}
