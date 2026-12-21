import type { OriginalPcArmorSource, OriginalNpcArmorSource } from '../../combat/OriginalArmorClass'
import type { OriginalSourceCombatSkillTerms, OriginalSourceCombatSkillId } from '../../combat/OriginalSourceCombatSkill'
// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalSourceAptitudeTerms } from '../../combat/OriginalSourceAptitude'
import type { OriginalSourceActorWords } from '../OriginalSourceActorWords'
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
} from '../../../shared/entity/Manager'
import Entity from '../../../shared/entity/Entity'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import GameMap from '../../../shared/map/GameMap'
import { deriveCreatedStats } from '../../../shared/character/CharacterCreation'
import { deriveNeutralStats } from '../../../shared/character/NeutralStats'
import { originalCurrentResource, type OriginalResourceEffect } from '../../../shared/character/OriginalCritterResources'
import {
  addOriginalEffect,
  removeOriginalEffect,
  type OriginalEffectMutationHost,
} from '../../../shared/character/OriginalEffectMutation'
import type { OriginalResistanceType } from '../../../shared/character/OriginalCritterDamage'
import { planOriginalCritterHpHealing } from '../../../shared/character/OriginalCritterHpHealing'
import { planOriginalCritterFatigueHealing } from '../../../shared/character/OriginalCritterFatigueHealing'
import { setOriginalCritterFatigueDamage } from '../../combat/OriginalFatigueDamage'
import { FATIGUE_RECOVERY_INTERVAL_MS, type CombatLife, type CombatRules } from '../../../shared/combat/Combat'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import CharacterProgression from '../CharacterProgression'
import type { ProgressionState } from '../CharacterProgression'
import { prepareOwnWrites } from '../InventoryOwnership'
import {
  ORIGINAL_RESOURCE_SOURCE_CRITTER_FLAGS,
  captureOriginalResourceSources,
  type OriginalResourceSource,
  type OriginalSourceSpecialFoldReading,
  type OriginalPc64ResistanceSource,
  type OriginalSourceNpcResistanceSource,
  type OriginalSourceNpcMotionTerms,
  type OriginalSourceConstitutionQuery,
} from '../OriginalResourceSources'
import type { OriginalSocialCatalog } from '../../dialogue/OriginalSocialCatalog'
import {
  captureOriginalSourceNpcLifePolicy,
  captureOriginalSourceNpcLife,
  captureOriginalSourceNpcPerception,
  disposeOriginalSourceNpcLifePolicy,
  type OriginalSourceNpcLifePolicy,
  type OriginalSourceNpcLifeReading,
  type OriginalSourceNpcPerceptionReading,
} from '../OriginalSourceNpcLife'
import {
  assertAuthoritySourcePcScriptDamageCoordinator,
  assertAuthoritySourcePcDyingStage,
  assertAuthoritySourcePcDeathResult,
  performAuthoritySourcePcFatigueOperation,
  healAuthoritySourcePcFatigue,
  type AuthoritySourcePcDeathResult,
} from '../AuthoritySourcePcScriptDamage'
import { assertAuthoritySourceNpcScriptDamageCoordinator } from '../AuthoritySourceNpcScriptDamage'
import {
  isAuthoritySourceNpcResourceCoordinator,
  assertAuthoritySourceNpcResourceCoordinator,
} from '../AuthoritySourceNpcResources'
import {
  assertAuthorityNativeNpcDamageCoordinator,
  isAuthorityNativeNpcDamageCoordinator,
  assertAuthorityNativeNpcDyingStage,
  assertAuthorityNativeNpcDeathResult,
  type AuthorityNativeNpcDeathResult,
} from '../AuthorityNativeNpcDamage'
import {
  assertAuthorityNativeActorHealthCoordinator,
  assertAuthorityNativeRunningFatigueCoordinator,
  isAuthorityNativeRunningFatigueCoordinator,
} from '../AuthorityNativeRunningFatigue'
import { authorityEntities, sameAuthorityWorld } from '../AuthorityWorldScope'
import type { ActorEntity, AuthorityEntity, AuthorityMap, Transaction, OwnWrite } from '../AuthorityTypes'
import type AuthorityOriginalExpertiseEffects from '../AuthorityOriginalExpertiseEffects'
import { OriginalExpertiseContent } from '../OriginalExpertiseContent'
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
} from '../AuthorityRawPlanningData'
import type AuthorityResources from '../AuthorityResources'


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
export interface Bound {
  readonly id: string
  readonly entity: AuthorityEntity
  readonly profile: AuthorityResourceProfile
  readonly validate: () => void
  readonly maximum: (character: ProgressionState | null) => { maxHealth: number; maxFatigue: number }
  readonly previousLife: PropertyDescriptor | undefined
  readonly source?: OriginalResourceSource
  readonly planningRule?: CombatRules['actors'][number]
}
export interface PcDeathState {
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
export interface NpcDeathState extends Omit<PcDeathState, 'result' | 'lowFatigue'> {
  readonly result: AuthorityNativeNpcDeathResult
}
export interface OwnedPlan {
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
export interface DraftPlan {
  readonly owned: AuthorityOwnedResourceCandidate
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly changes: AuthorityVitalsChange[]
  prepared?: PreparedAuthorityResources
}
export const reviewers = new WeakMap<
  object,
  (
    entity: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    prepared?: PreparedAuthorityResources,
  ) => AuthorityResourceReading
>()
export const sourceActorWordReaders = new WeakMap<
  object,
  (entity: AuthorityEntity, draft?: ScriptTransactionDraft) => OriginalSourceActorWords
>()
export const expertiseOwners = new WeakMap<
  AuthorityResources,
  {
    owner: AuthorityOriginalExpertiseEffects
    technology: AuthorityOriginalExpertiseEffects['technologyPoints']
    services: typeof import('../AuthorityOriginalExpertiseEffects').default.resourceMutationServices
  }
>()
export const expertiseRule = OriginalExpertiseContent.prototype.rule
// Same complete-list ceiling as OriginalEffectMutation's removal traversal.
// Immutable source entries consume slots too; every admitted list is removable.
export const MAX_NATIVE_EFFECTS = 4096
export const pc64ResistanceReaders = new WeakMap<
  object,
  (
    entity: AuthorityEntity,
    type: OriginalResistanceType,
    draft?: ScriptTransactionDraft,
  ) => OriginalPc64ResistanceSource
>()
export const revisionReaders = new WeakMap<object, () => string>()
export interface OriginalPcDamageAccess {
  unconscious(actor: AuthorityEntity, draft?: ScriptTransactionDraft, prepared?: PreparedAuthorityResources): boolean
  prepareUnconsciousRestore(
    world: import('../AuthorityOriginalSpellWorld').default,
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
    world: import('../AuthorityOriginalSpellWorld').default,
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
export const originalPcDamageAccess = new WeakMap<object, OriginalPcDamageAccess>()
export function fail(detail: string): never {
  throw Object.assign(new Error(`Authority resources: ${detail}`), { code: 'RESOURCE_UNAVAILABLE' })
}
export const sint = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
export const clock = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER - 100000000
export const record = (v: unknown, keys: readonly string[]): v is Record<string, unknown> =>
  !!v &&
  typeof v === 'object' &&
  !types.isProxy(v) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(v)) &&
  Reflect.ownKeys(v).length === keys.length &&
  keys.every(key => {
    const d = Object.getOwnPropertyDescriptor(v, key)
    return !!d && Object.hasOwn(d, 'value')
  })
export const clone = (state: AuthorityResourceState): AuthorityResourceState => ({
  ...state,
  actors: state.actors.map(row => ({ ...row, effects: row.effects?.map(effect => ({ ...effect })) ?? null })),
})
export const freeze = (state: AuthorityResourceState): AuthorityResourceState =>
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
export const originalCapture = Manager.prototype.captureEntityAllocation
export const sourceProgressionValidate = CharacterProgression.prototype.validateCurrent,
  sourceProgressionState = CharacterProgression.prototype.stateForDraft
export const sourceProgressionPrototype = CharacterProgression.prototype,
  sourcePrototype = Object.getPrototypeOf,
  sourceDescriptor = Object.getOwnPropertyDescriptor,
  sourceOwn = Object.hasOwn,
  sourceIsProxy = types.isProxy,
  sourceApply = Reflect.apply,
  sourceMapGet = Map.prototype.get
export const sourceMotionHeaderKeys = Object.freeze([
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
export function sourceProgressionRoles(progression: CharacterProgression, entity: AuthorityEntity): boolean {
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
export const dense = (value: unknown, length: number): value is unknown[] => {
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
export function sync(value: unknown): void {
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
export function pcDamageAccess(service: unknown): OriginalPcDamageAccess {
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
  world: import('../AuthorityOriginalSpellWorld').default,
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
  world: import('../AuthorityOriginalSpellWorld').default,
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
export interface CollisionLifeSlice {
  readonly actorId: string | null
  readonly afterRaw: string
}
export interface CollisionLifeWork {
  readonly owner: WeakRef<AuthorityResources>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly captured: AuthorityResourcePlanningLifeCapture
  readonly slice: CollisionLifeSlice
}
export const collisionLives = new WeakMap<object, CollisionLifeWork>(),
  retiredCollisionLives = new WeakMap<object, WeakRef<AuthorityResources>>()
export interface PlanningPhase {
  phase: AuthorityResourcePlanningLifePhase
  state: AuthorityResourceState
  epoch: number
  revision: number
  blocked: boolean
}
export interface PlanningPrepared {
  readonly before: AuthorityResourceState
  readonly after: AuthorityResourceState
  readonly phase: PlanningPhase
}
export interface PlanningActor {
  readonly actor: WeakRef<Entity>
  readonly map: WeakRef<AuthorityMap>
  readonly id: string
  readonly sourcePath: string
  readonly allocation: EntityPlanningAllocationStamp
  readonly binding: WeakRef<Bound> | null
}
export interface PlanningSeeds {
  readonly sourceRows: readonly Readonly<{ index: number; reading: OriginalSourceNpcLifeReading }>[]
  readonly recipe: AuthorityRawPlanningData
  readonly allocations: readonly { readonly actor: WeakRef<Entity>; readonly stamp: EntityPlanningAllocationStamp }[]
  readonly documents: readonly { readonly actor: WeakRef<Entity>; readonly stamp: EntityPlanningSourceDocumentStamp }[]
}
export interface PlanningLife {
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
export const planningLives = new WeakMap<object, PlanningLife>(),
  retiredPlanningLives = new WeakMap<object, WeakRef<AuthorityResources>>()
export const planningGet = Map.prototype.get,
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
export function planningBounds(map: Map<string, Bound>): Bound[] {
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
export function planningReference<T extends object>(value: WeakRef<T>): T | undefined {
  return planningWeakDeref.call(value) as T | undefined
}
export function planningData(object: unknown, key: PropertyKey, optional = false): unknown {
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
export function planningCharacter(owner: CharacterProgression, draft: ScriptTransactionDraft): string {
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
export function planningEffects(effects: unknown): string {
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
export function planningRaw(state: AuthorityResourceState, count: number): string {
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
export function collisionLifeRaw(state: AuthorityResourceState, count: number, actorId: string | null): string {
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
export function planningRegistry(manager: Manager): Manager['entities'] {
  if (types.isProxy(manager)) fail('planning facts require genuine non-Proxy DATA')
  return (
    readOwnedRegistryProperty<string, Entity>(manager, 'entities') ??
    (planningData(manager, 'entities') as Manager['entities'])
  )
}
export function planningActorCurrent(row: PlanningActor, manager: Manager, registry: Manager['entities']): Entity {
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
