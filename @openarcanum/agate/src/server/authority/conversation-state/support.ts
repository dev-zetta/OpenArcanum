import { originalQuestAlignment } from '../OriginalQuestAlignment'
import { stageOriginalFollowerLeaderCheck, type OriginalFollowerWarning } from '../OriginalFollowerLeader'
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type { OriginalNpcEquipmentContent } from '../OriginalNpcEquipmentContent'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityOriginalNpcAgenda from '../AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcAgendaExpected } from '../AuthorityOriginalNpcAgenda'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentExpected } from '../AuthorityOriginalNpcEquipment'
import type AuthorityOriginalSourceRestoreGeneration from '../AuthorityOriginalSourceRestore'
import { ATTRIBUTE_IDS, deriveNeutralStats } from '../../../shared/character/NeutralStats'
import { readCharacterSkillsState } from '../../../shared/character/CharacterSkills'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../../shared/scripting/ScriptApi'
import type { DialogueEffect } from '../../dialogue/OriginalDialogueSyntax'
import type { DialogueAdmissionOutcome, OriginalDialogueFacts } from '../../dialogue/OriginalDialogueRuntime'
import type { OriginalDialogueGreetingFacts, OriginalDialogueTextFacts } from '../../dialogue/OriginalDialogueText'
import type { OriginalServiceItem } from '../../dialogue/OriginalDialogueService'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  initialOriginalSocialState,
  originalSocialActor,
  originalSocialActorView,
  originalSocialArray,
  originalSocialInt,
  originalSocialIntCell,
  originalSocialReference,
  originalSourcePersuasionTraining,
  type OriginalSocialCatalog,
} from '../../dialogue/OriginalSocialCatalog'
import type {
  OriginalConversationWorld,
  OriginalConversationWorldDraft,
  OriginalConversationServiceCapabilities,
} from '../OriginalConversations'
import PartyMembership, {
  checkPartyAdmission,
  type PartyAdmissionCode,
  type PartyOperation,
  capturePartyPlanningLeader,
  readPartyPlanningLeader,
  capturePartyPlanningCombatLinks,
  readPartyPlanningCombatLinks,
  disposePartyPlanningLeader,
  type PartyPlanningLeader,
  type PartyPlanningLeaderValues,
  type PartyMembershipDraft,
  type PartySnapshot,
  type PartySocialFacts,
} from '../PartyMembership'
import OriginalReaction, {
  type OriginalReactionDraft,
  type OriginalReactionSnapshot,
  type OriginalReactionFacts,
} from '../OriginalReaction'
import { originalRaceReactionAdjustment, type OriginalRaceReactions } from '../../dialogue/OriginalRaceReactions'
import { exactKeys, integer, position, type AuthorityEntity, type AuthorityMap, type OwnWrite } from '../AuthorityTypes'
import { authorityEntities } from '../AuthorityWorldScope'
import { assertOriginalItemBirthTerrain, type OriginalItemBirthTerrain } from '../OriginalItemBirthTerrain'
import { prepareOwnWrites, prepareExactWrites, validateOwnership } from '../InventoryOwnership'
import type CharacterProgression from '../CharacterProgression'
import type OriginalCampaignState from '../OriginalCampaignState'
import type { OriginalCampaignHost } from '../OriginalCampaignState'
import ScriptEngine, { type ScriptNativePlanningState } from '../../../shared/scripting/ScriptEngine'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import Prototype from '../../../shared/entity/Prototype'
import GameMap from '../../../shared/map/GameMap'
import Entity from '../../../shared/entity/Entity'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningOwn as planningOwn,
  readAuthorityRawPlanningField as planningField,
  readAuthorityRawPlanningArray as planningArray,
  pinAuthorityRawPlanningAccessor,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import { stageOriginalTradeReaction } from '../../trade/OriginalTradeReaction'
import { findOriginalDialogueItem } from '../../trade/OriginalDialogueItemTransfer'
import type { OriginalDialogueItemGiftParty } from '../AuthorityDialogueItemGifts'
import type { OriginalFollowerOrder } from '../OriginalFollowerPolicy'
import {
  reviewOriginalGaylin,
  originalMerchantBuyerFacts,
  type OriginalGeneratedSpeakerBinding,
  type OriginalMerchantBarterFacts,
  type ReviewedOriginalMerchant,
} from '../../dialogue/OriginalMerchantProfile'
import type OriginalConversationState from '../OriginalConversationState'

export const socialMeetingMapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!
export const socialOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  socialRegistryIsProxy = types.isProxy
export function socialRegistryKind(value: unknown): boolean {
  return (
    value instanceof Map ||
    (!!value &&
      typeof value === 'object' &&
      !socialRegistryIsProxy(value) &&
      socialOwnedRegistryMetadata(value) !== null)
  )
}

export interface SocialFlags {
  readonly id: string
  readonly npcFlags: number
  readonly critterFlags2: number
}
export interface NpcImpactSocialRole {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: AuthorityEntity
  readonly metadata: OriginalNpcEquipmentContent
  readonly sourceFlags: number
}
export let nativeEquipmentRoutes:
  | Readonly<{
      enrollment: typeof import('../AuthorityOriginalSpellWorld').readAuthorityNativeEquipmentSocialEnrollment
      claim: typeof import('../AuthorityOriginalSpellWorld').readAuthorityNativeEquipmentFlagClaim
    }>
  | undefined
export function nativeEquipmentWorldRoutes(): NonNullable<typeof nativeEquipmentRoutes> {
  if (!nativeEquipmentRoutes) {
    const m = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    nativeEquipmentRoutes = Object.freeze({
      enrollment: m.readAuthorityNativeEquipmentSocialEnrollment,
      claim: m.readAuthorityNativeEquipmentFlagClaim,
    })
  }
  return nativeEquipmentRoutes
}
export const impactNpcFlagNames = Object.freeze(
  Array.from({ length: 31 }, (_unused, index) => projectOriginalFlags('NPC_FLAGS', 2 ** index)[0]!),
)
export let impactRoutes:
  | Readonly<{
      enrollment: typeof import('../AuthorityOriginalSpellWorld').readAuthorityOriginalNpcImpactSocialEnrollment
      claim: typeof import('../AuthorityOriginalSpellWorld').readAuthorityOriginalNpcImpactFlagClaim
    }>
  | undefined
export function impactWorldRoutes(): NonNullable<typeof impactRoutes> {
  if (!impactRoutes) {
    const m = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    impactRoutes = Object.freeze({
      enrollment: m.readAuthorityOriginalNpcImpactSocialEnrollment,
      claim: m.readAuthorityOriginalNpcImpactFlagClaim,
    })
  }
  return impactRoutes
}
export interface OriginalSocialGeneratedActor {
  readonly sourcePath: string
  readonly id: string
  readonly active: boolean
}
export interface OriginalSocialGeneratedUniverse {
  readonly actors: readonly OriginalSocialGeneratedActor[]
  readonly entityRegistry: ReadonlyMap<string, AuthorityEntity>
  assertLineage(actor: OriginalSocialGeneratedActor, entity: AuthorityEntity): void
}
// This callback outlives its restore transaction. Keep its closure separate from
// the transaction's undo data, which includes the previous lineage callback.
export function createGeneratedLineage(
  input: OriginalSocialGeneratedUniverse,
): OriginalSocialGeneratedUniverse['assertLineage'] {
  const method = input.assertLineage.bind(input)
  return (actor, entity): void => {
    const result: unknown = method(actor, entity)
    if (
      result &&
      (typeof result === 'object' || typeof result === 'function') &&
      typeof Reflect.get(result, 'then') === 'function'
    )
      void Promise.resolve(result).catch(() => {})
    if (result !== undefined) unsupported('generated social lineage must finish synchronously')
  }
}
export interface PreparedGeneratedOriginalSocial extends PreparedScriptParticipant {
  readonly party: PartySnapshot
  readonly candidateFlags: readonly SocialFlags[]
}

export interface OriginalSocialNpcEquipmentRestore {
  readonly profile: 'original-social-npc-equipment-flags-restore-v1'
  readonly version: 1
}
export interface OriginalSocialNpcEquipmentRestoreContext {
  readonly owner: AuthorityOriginalNpcEquipment
  readonly root: AuthorityOriginalNpcEquipmentExpected['root']
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly transaction: object
}
export type OriginalSocialNpcEquipmentInputRestore = Omit<OriginalSocialNpcEquipmentRestoreContext, 'generation'> &
  Readonly<{ proof: OriginalSocialNpcEquipmentRestore }>
export interface OriginalSocialNpcAgendaRestoreContext {
  readonly owner: AuthorityOriginalNpcAgenda
  readonly root: AuthorityOriginalNpcAgendaExpected['root']
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly transaction: object
}
export type OriginalSocialNpcAgendaInputRestore = Omit<OriginalSocialNpcAgendaRestoreContext, 'generation'> &
  Readonly<{ proof: OriginalSocialNpcEquipmentRestore }>
export interface AgendaSocialFlagPhase {
  readonly context: OriginalSocialNpcAgendaRestoreContext
  readonly proof: OriginalSocialNpcEquipmentRestore
  readonly phase: 'before' | 'installed' | 'publication' | 'rollback-complete'
}
export type AgendaRole = Readonly<{ owner: WeakRef<AuthorityOriginalNpcAgenda>; expected: AuthorityOriginalNpcAgendaExpected }>
export interface EquipmentSocialFlagPhase {
  readonly context: OriginalSocialNpcEquipmentRestoreContext
  readonly proof: OriginalSocialNpcEquipmentRestore
  readonly phase: 'before' | 'installed' | 'publication' | 'rollback-complete'
}
export type EquipmentRole = Readonly<{
  owner: WeakRef<AuthorityOriginalNpcEquipment>
  expected: AuthorityOriginalNpcEquipmentExpected
}>
export type EquipmentFlagWrites = {
  readonly social: WeakRef<OriginalConversationState>
  readonly before: readonly SocialFlags[]
  readonly after: readonly SocialFlags[]
  readonly phase: () => 'prepared' | 'applied' | 'undone'
  readonly checkEquipment: (after: boolean) => void
  restore?: WeakRef<OriginalSocialNpcEquipmentRestore>
}
export type EquipmentRestore = {
  readonly social: WeakRef<OriginalConversationState>
  readonly participant: WeakRef<PreparedScriptParticipant>
  readonly needsEquipment: boolean
  readonly needsAgenda: boolean
  agendaBinding?: Readonly<{
    owner: WeakRef<AuthorityOriginalNpcAgenda>
    root: WeakRef<AuthorityOriginalNpcAgendaExpected['root']>
    token: WeakRef<object>
    generation: WeakRef<AuthorityOriginalSourceRestoreGeneration>
    transaction: WeakRef<object>
  }>
  binding?: Readonly<{
    owner: WeakRef<AuthorityOriginalNpcEquipment>
    root: WeakRef<AuthorityOriginalNpcEquipmentExpected['root']>
    token: WeakRef<object>
    generation: WeakRef<AuthorityOriginalSourceRestoreGeneration>
    transaction: WeakRef<object>
  }>
}
export const equipmentStructureTarget = Prototype.componentStructureTarget
export const equipmentApply = Reflect.apply,
  equipmentFreeze = Object.freeze,
  equipmentDeref = WeakRef.prototype.deref,
  equipmentSetEach = Set.prototype.forEach,
  equipmentMapGet = Map.prototype.get,
  equipmentMapSet = Map.prototype.set,
  equipmentMapHas = Map.prototype.has,
  equipmentMapEach = Map.prototype.forEach,
  equipmentMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  equipmentWeakGet = WeakMap.prototype.get,
  equipmentWeakSet = WeakMap.prototype.set,
  equipmentAssertDraft = ScriptEngine.prototype.assertDraft,
  EquipmentWeakMap = WeakMap,
  EquipmentWeakRef = WeakRef,
  EquipmentMap = Map
export const equipmentFlagWrites = new EquipmentWeakMap<object, EquipmentFlagWrites>(),
  equipmentRestoreChildren = new EquipmentWeakMap<object, WeakRef<PreparedScriptParticipant>>(),
  equipmentRestores = new EquipmentWeakMap<object, EquipmentRestore>()
export let equipmentEnrollmentReader:
  | typeof import('../AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentEnrollment
  | undefined
export interface EquipmentRestoreView {
  readonly ownership: unknown
  readonly snapshot: unknown
  readonly transaction: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly proof: OriginalSocialNpcEquipmentRestore
}
export type EquipmentRestoreReader = (
  owner: AuthorityOriginalNpcEquipment,
  expected: Readonly<{
    root: AuthorityOriginalNpcEquipmentExpected['root']
    token: object
    generation: AuthorityOriginalSourceRestoreGeneration
    proof: OriginalSocialNpcEquipmentRestore
  }>,
) => EquipmentRestoreView
export let equipmentRestoreReader: EquipmentRestoreReader | undefined
export function equipmentEnrollment(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected) {
  const read = (equipmentEnrollmentReader ??= (
    require('../AuthorityOriginalNpcEquipment') as typeof import('../AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentEnrollment)
  return read(owner, expected)
}
export function equipmentRestoreOwner(
  context: OriginalSocialNpcEquipmentRestoreContext,
  proof: OriginalSocialNpcEquipmentRestore,
): EquipmentRestoreView {
  const read = (equipmentRestoreReader ??= (
      require('../AuthorityOriginalNpcEquipment') as { readAuthorityOriginalNpcEquipmentRestore: EquipmentRestoreReader }
    ).readAuthorityOriginalNpcEquipmentRestore),
    view = read(context.owner, { root: context.root, token: context.token, generation: context.generation, proof })
  if (view.proof !== proof || view.generation !== context.generation || view.transaction !== context.transaction)
    unsupported('foreign Source equipment Social restore composition')
  return view
}
export function equipmentExpected(value: AuthorityOriginalNpcEquipmentExpected): AuthorityOriginalNpcEquipmentExpected {
  if (!value || typeof value !== 'object' || types.isProxy(value) || socialPlanningKeys(value).length !== 3)
    unsupported('exact Source equipment Social tuple required')
  const data = (key: 'root' | 'actor' | 'metadata') => {
    const d = socialPlanningDescriptor(value, key)
    if (!d || !socialPlanningHasOwn(d, 'value')) unsupported('Source equipment Social tuple must be DATA')
    return d.value
  }
  return equipmentFreeze({
    root: data('root'),
    actor: data('actor'),
    metadata: data('metadata'),
  }) as AuthorityOriginalNpcEquipmentExpected
}

export let agendaEnrollmentReader:
  | typeof import('../AuthorityOriginalNpcAgenda').readAuthorityOriginalNpcAgendaEnrollment
  | undefined
export interface AgendaRestoreView {
  readonly root: AuthorityOriginalNpcAgendaExpected['root']
  readonly transaction: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly proof: OriginalSocialNpcEquipmentRestore
}
export type AgendaRestoreReader = (
  owner: AuthorityOriginalNpcAgenda,
  token: object,
  proof: OriginalSocialNpcEquipmentRestore,
  phase: AgendaSocialFlagPhase['phase'],
) => AgendaRestoreView
export let agendaRestoreReader: AgendaRestoreReader | undefined
export function agendaEnrollment(owner: AuthorityOriginalNpcAgenda, expected: AuthorityOriginalNpcAgendaExpected) {
  const read = (agendaEnrollmentReader ??= (
    require('../AuthorityOriginalNpcAgenda') as typeof import('../AuthorityOriginalNpcAgenda')
  ).readAuthorityOriginalNpcAgendaEnrollment)
  return read(owner, expected)
}
export function agendaExpected(value: AuthorityOriginalNpcAgendaExpected): AuthorityOriginalNpcAgendaExpected {
  if (!value || typeof value !== 'object' || types.isProxy(value) || socialPlanningKeys(value).length !== 3)
    unsupported('exact Source agenda Social tuple required')
  const data = (key: 'root' | 'actor' | 'metadata') => {
    const d = socialPlanningDescriptor(value, key)
    if (!d || !socialPlanningHasOwn(d, 'value')) unsupported('Source agenda Social tuple must be DATA')
    return d.value
  }
  return equipmentFreeze({
    root: data('root'),
    actor: data('actor'),
    metadata: data('metadata'),
  }) as AuthorityOriginalNpcAgendaExpected
}
export function agendaRestoreOwner(
  context: OriginalSocialNpcAgendaRestoreContext,
  proof: OriginalSocialNpcEquipmentRestore,
  phase: AgendaSocialFlagPhase['phase'],
): AgendaRestoreView {
  const read = (agendaRestoreReader ??= (
      require('../AuthorityOriginalNpcAgenda') as { readAuthorityOriginalNpcAgendaRestore: AgendaRestoreReader }
    ).readAuthorityOriginalNpcAgendaRestore),
    view = read(context.owner, context.token, proof, phase)
  if (
    view.root !== context.root ||
    view.proof !== proof ||
    view.generation !== context.generation ||
    view.transaction !== context.transaction
  )
    unsupported('foreign Source agenda Social restore composition')
  return view
}

export interface PendingFlags {
  readonly before: readonly SocialFlags[]
  readonly flags: { id: string; npcFlags: number; critterFlags2: number }[]
  prepared?: PreparedScriptParticipant
}
export interface PendingSocial {
  readonly api: OriginalConversationWorldDraft
  currentInterlocutor(id: string): string | null
  adjustCampaignAlignment(before: number, delta: number): number
  advanceScriptQuest(questId: number, state: number, giverId: string | null): void
  seal(): void
}
export interface OriginalConversationSnapshot {
  readonly version: 1
  readonly party: PartySnapshot
  readonly reaction: OriginalReactionSnapshot
  readonly flags: readonly SocialFlags[]
}
export interface ApprenticeTrainingServices {
  /** Source-captured basic skill labels, not an authored fallback name. */
  basicSkillName(skillId: number): string
  /** The controlled PC's actual cached Gold in this same ScriptDraft. */
  pcGold(draft: ScriptTransactionDraft): number
  /** Native PC-to-NPC fee transfer; ordinary transfer decisions are ignored. */
  transferFee(npcId: string, amount: number, draft: ScriptTransactionDraft): void
}
/** The defining Server supplies actual Source readers, Gold and queue owners.
 * These callbacks do not themselves enroll a healer, grant a write or execute
 * an HP effect. Spell/story capabilities remain unsupported. */
export interface OriginalHealingServices extends ApprenticeTrainingServices {
  npcHealingCollege(npcId: string, draft: ScriptTransactionDraft): number
  healingSupplementary(npcId: string, draft: ScriptTransactionDraft): OriginalServiceItem | null
  healingPermission(npcId: string, item: OriginalServiceItem | null, draft: ScriptTransactionDraft): 0 | 1 | 2
  npcHealingLevel(npcId: string, draft: ScriptTransactionDraft): number
  npcHealingTraining(npcId: string, draft: ScriptTransactionDraft): number
  queueHealingSkill(npcId: string, itemId: string | null, flags: 0 | 0x2000, draft: ScriptTransactionDraft): void
}
export interface Options {
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly catalog: OriginalSocialCatalog
  readonly raceReactions?: OriginalRaceReactions
  readonly progression: CharacterProgression
  readonly targetIds: readonly string[]
  readonly generatedSpeakers?: readonly OriginalGeneratedSpeakerBinding[]
  validateGeneratedSpeaker?(binding: OriginalGeneratedSpeakerBinding, entity: AuthorityEntity): boolean
  readonly merchantDifficulty?: 0 | 1 | 2
  readonly originalLocalPc?: boolean
  readonly campaign?: OriginalCampaignState
  readonly campaignServices?: Omit<OriginalCampaignHost, 'reaction' | 'adjustReaction'>
  readonly apprenticeTraining?: Readonly<ApprenticeTrainingServices>
  readonly originalHealing?: Readonly<OriginalHealingServices>
  partyGold?(ids: readonly string[], draft: ScriptTransactionDraft): number | undefined
  /** Effective original stat16, including the current loaded sector's
   * aptitude adjustment. Required when source dialogue uses MA/TA. */
  originalMagicTechAptitude?(entity: AuthorityEntity, script?: ScriptTransactionDraft): number | undefined
  clockMs(): number
  areaId(entity: AuthorityEntity): number
  /** Immutable source actor identity, including for a generated speaker. */
  npcName(sourcePath: string): string
  inventoryNames?(id: string, script?: ScriptTransactionDraft): readonly number[]
  /** Native00462480 in the common item transaction. When supplied, IN/NI
   * search the current direct followers and gated substitute lazily; the
   * presentation inventory arrays are not consulted. */
  findItemByName?(ownerId: string, nameId: number, script: ScriptTransactionDraft): string | null
  /** Native DLG case9, sharing this exact pending party and script draft. */
  transferDialogueItem?(
    npcId: string,
    effect: Extract<DialogueEffect, { kind: 'transfer-item-name' }>,
    script: ScriptTransactionDraft,
    party: OriginalDialogueItemGiftParty,
  ): void
  adjustDialogueMoney?(
    npcId: string,
    amount: number,
    script: ScriptTransactionDraft,
    directFollowers: (pcId: string) => readonly string[],
  ): void
  applyDialogueReward?(
    effect: Extract<DialogueEffect, { kind: 'award-experience' | 'grant-fate-point' }>,
    script: ScriptTransactionDraft,
  ): void
  prepareFollowers(
    party: PartySnapshot,
    script: ScriptTransactionDraft,
    orders: readonly OriginalFollowerOrder[],
  ): readonly PreparedScriptParticipant[]
}
/** Exact source-world pairing for the reviewed campaign-stat provider. This
 * detached read grants no campaign write, spell, item or actor capability.
 * A transaction caller authenticates its draft once; its captured finalizer
 * may reread that same prefix after ScriptEngine revokes the public draft. */
export interface OriginalSocialCampaignBindings {
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly catalog: OriginalSocialCatalog
  readonly progression: CharacterProgression
  readonly campaign: OriginalCampaignState
  readonly engine: ScriptEngine
}
export const campaignStatReaders = new WeakMap<
  OriginalConversationState,
  (bindings: OriginalSocialCampaignBindings, script?: ScriptTransactionDraft) => readonly number[]
>()
export function readOriginalSocialCampaignPrimaryStats(
  owner: OriginalConversationState,
  bindings: OriginalSocialCampaignBindings,
  script?: ScriptTransactionDraft,
): readonly number[] {
  const read = campaignStatReaders.get(owner)
  if (!read) unsupported('genuine campaign social owner required')
  return read(bindings, script)
}
export const NPC_MEMBERSHIP = 8 | 32 | 1024
export const NPC_CHECK_WIELD = 64
export const NPC_MUTABLE = NPC_MEMBERSHIP | 16 | 65536
export const CRITTER_MUTABLE = 0x07000000
export const critterBits = [
  [0x01000000, 'CheckReactionBad'],
  [0x02000000, 'CheckAlignGood'],
  [0x04000000, 'CheckAlignBad'],
] as const
export const npcBits = [
  [8, 'AiWaitHere'],
  [16, 'AiSpreadOut'],
  [32, 'Jilted'],
  [64, 'CheckWield'],
  [128, 'CheckWeapon'],
  [512, 'WaypointsBed'],
  [1024, 'ForcedFollower'],
  [2048, 'KillOnSightOverride'],
  [65536, 'CheckLeader'],
] as const
export function unsupported(detail: string): never {
  throw new Error(`Unsupported original social state: ${detail}`)
}
export const u32 = (value: unknown): value is number => integer(value) && value >= 0 && value <= 0xffffffff

export interface OriginalSocialPlanningLeader {
  readonly profile: 'original-social-planning-leader-v1'
  readonly version: 1
}
export interface OriginalSocialPlanningLeaderBindings {
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly catalog: OriginalSocialCatalog
  readonly engine: ScriptEngine
}
export interface SocialPlanningPending {
  readonly entry: PendingSocial
  readonly party: PartyMembershipDraft
}
export interface NativeAgendaReads {
  readonly pending: PendingSocial
  readonly interlocutor: (id: string) => string | null
  readonly reaction: (id: string) => number
  readonly met: (leftId: string | null, rightId: string | null) => boolean
  readonly followerLeader: (id: string) => OriginalFollowerWarning
  readonly followerAdmission: (id: string) => PartyAdmissionCode
  readonly followerDeparture: (id: string) => boolean
  readonly followerFlags: (id: string, before: number, after: number) => void
}
export interface SocialPlanningLeaderWork {
  readonly id: string
  readonly combat: boolean
  readonly combatFlags?: Readonly<{
    table: WeakRef<WeakMap<ScriptTransactionDraft, PendingFlags>>
    candidate: WeakRef<PendingFlags> | null
  }>
  readonly raw: AuthorityRawPlanningData
  readonly engine: WeakRef<ScriptEngine>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly script: ScriptNativePlanningState
  readonly party: WeakRef<PartyMembership>
  readonly partyProof: PartyPlanningLeader
  readonly pending: WeakRef<SocialPlanningPending> | null
}
export const socialPlanningWeakGet = WeakMap.prototype.get,
  socialPlanningWeakSet = WeakMap.prototype.set,
  socialPlanningWeakDelete = WeakMap.prototype.delete,
  socialPlanningDeref = WeakRef.prototype.deref,
  socialPlanningFreeze = Object.freeze,
  socialPlanningPrototype = Object.getPrototypeOf,
  socialPlanningDescriptor = Object.getOwnPropertyDescriptor,
  socialPlanningKeys = Reflect.ownKeys,
  socialPlanningHasOwn = Object.hasOwn,
  socialPlanningEngineCapture = ScriptEngine.prototype.captureNativePlanningState,
  socialPlanningEngineAssert = ScriptEngine.prototype.assertNativePlanningState,
  socialPlanningEngineRelease = ScriptEngine.prototype.releaseNativePlanningState
export function socialPlanningBindings(
  value: OriginalSocialPlanningLeaderBindings,
): Record<'map' | 'player' | 'catalog' | 'engine', unknown> {
  if (!value || typeof value !== 'object' || types.isProxy(value) || socialPlanningKeys(value).length !== 4)
    unsupported('exact planning social DATA tuple')
  const result = {} as Record<'map' | 'player' | 'catalog' | 'engine', unknown>,
    keys = ['map', 'player', 'catalog', 'engine'] as const
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!,
      d = socialPlanningDescriptor(value, key)
    if (!d || !socialPlanningHasOwn(d, 'value')) unsupported('planning social tuple accessor')
    result[key] = d.value
  }
  return result
}
/** World-owned source state. The first live profile deliberately supports the
 * original neutral Human template, Sogg and reviewed Lukan, rather than treating unimplemented
 * spells, reputations, backgrounds or inventory substitution as neutral facts. */
