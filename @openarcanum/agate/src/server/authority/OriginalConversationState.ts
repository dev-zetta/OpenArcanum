import { originalQuestAlignment } from './OriginalQuestAlignment'
import { stageOriginalFollowerLeaderCheck, type OriginalFollowerWarning } from './OriginalFollowerLeader'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { OriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from './AuthorityOriginalAttackNative'
// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityOriginalNpcAgenda from './AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcAgendaExpected } from './AuthorityOriginalNpcAgenda'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentExpected } from './AuthorityOriginalNpcEquipment'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import { ATTRIBUTE_IDS, deriveNeutralStats } from '../../shared/character/NeutralStats'
import { readCharacterSkillsState } from '../../shared/character/CharacterSkills'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { DialogueEffect } from '../dialogue/OriginalDialogueSyntax'
import type { DialogueAdmissionOutcome, OriginalDialogueFacts } from '../dialogue/OriginalDialogueRuntime'
import type { OriginalDialogueGreetingFacts, OriginalDialogueTextFacts } from '../dialogue/OriginalDialogueText'
import type { OriginalServiceItem } from '../dialogue/OriginalDialogueService'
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
} from '../dialogue/OriginalSocialCatalog'
import type {
  OriginalConversationWorld,
  OriginalConversationWorldDraft,
  OriginalConversationServiceCapabilities,
} from './OriginalConversations'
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
} from './PartyMembership'
import OriginalReaction, {
  type OriginalReactionDraft,
  type OriginalReactionSnapshot,
  type OriginalReactionFacts,
} from './OriginalReaction'
import { originalRaceReactionAdjustment, type OriginalRaceReactions } from '../dialogue/OriginalRaceReactions'
import { exactKeys, integer, position, type AuthorityEntity, type AuthorityMap, type OwnWrite } from './AuthorityTypes'
import { authorityEntities } from './AuthorityWorldScope'
import { assertOriginalItemBirthTerrain, type OriginalItemBirthTerrain } from './OriginalItemBirthTerrain'
import { prepareOwnWrites, prepareExactWrites, validateOwnership } from './InventoryOwnership'
import type CharacterProgression from './CharacterProgression'
import type OriginalCampaignState from './OriginalCampaignState'
import type { OriginalCampaignHost } from './OriginalCampaignState'
import ScriptEngine, { type ScriptNativePlanningState } from '../../shared/scripting/ScriptEngine'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
import Prototype from '../../shared/entity/Prototype'
import GameMap from '../../shared/map/GameMap'
import Entity from '../../shared/entity/Entity'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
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
} from './AuthorityRawPlanningData'
import { stageOriginalTradeReaction } from '../trade/OriginalTradeReaction'
import { findOriginalDialogueItem } from '../trade/OriginalDialogueItemTransfer'
import type { OriginalDialogueItemGiftParty } from './AuthorityDialogueItemGifts'
import type { OriginalFollowerOrder } from './OriginalFollowerPolicy'
import {
  reviewOriginalGaylin,
  originalMerchantBuyerFacts,
  type OriginalGeneratedSpeakerBinding,
  type OriginalMerchantBarterFacts,
  type ReviewedOriginalMerchant,
} from '../dialogue/OriginalMerchantProfile'
const socialMeetingMapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!
const socialOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  socialRegistryIsProxy = types.isProxy
function socialRegistryKind(value: unknown): boolean {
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
interface NpcImpactSocialRole {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly actor: AuthorityEntity
  readonly metadata: OriginalNpcEquipmentContent
  readonly sourceFlags: number
}
let nativeEquipmentRoutes:
  | Readonly<{
      enrollment: typeof import('./AuthorityOriginalSpellWorld').readAuthorityNativeEquipmentSocialEnrollment
      claim: typeof import('./AuthorityOriginalSpellWorld').readAuthorityNativeEquipmentFlagClaim
    }>
  | undefined
function nativeEquipmentWorldRoutes(): NonNullable<typeof nativeEquipmentRoutes> {
  if (!nativeEquipmentRoutes) {
    const m = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    nativeEquipmentRoutes = Object.freeze({
      enrollment: m.readAuthorityNativeEquipmentSocialEnrollment,
      claim: m.readAuthorityNativeEquipmentFlagClaim,
    })
  }
  return nativeEquipmentRoutes
}
const impactNpcFlagNames = Object.freeze(
  Array.from({ length: 31 }, (_unused, index) => projectOriginalFlags('NPC_FLAGS', 2 ** index)[0]!),
)
let impactRoutes:
  | Readonly<{
      enrollment: typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalNpcImpactSocialEnrollment
      claim: typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalNpcImpactFlagClaim
    }>
  | undefined
function impactWorldRoutes(): NonNullable<typeof impactRoutes> {
  if (!impactRoutes) {
    const m = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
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
function createGeneratedLineage(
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
interface AgendaSocialFlagPhase {
  readonly context: OriginalSocialNpcAgendaRestoreContext
  readonly proof: OriginalSocialNpcEquipmentRestore
  readonly phase: 'before' | 'installed' | 'publication' | 'rollback-complete'
}
type AgendaRole = Readonly<{ owner: WeakRef<AuthorityOriginalNpcAgenda>; expected: AuthorityOriginalNpcAgendaExpected }>
interface EquipmentSocialFlagPhase {
  readonly context: OriginalSocialNpcEquipmentRestoreContext
  readonly proof: OriginalSocialNpcEquipmentRestore
  readonly phase: 'before' | 'installed' | 'publication' | 'rollback-complete'
}
type EquipmentRole = Readonly<{
  owner: WeakRef<AuthorityOriginalNpcEquipment>
  expected: AuthorityOriginalNpcEquipmentExpected
}>
type EquipmentFlagWrites = {
  readonly social: WeakRef<OriginalConversationState>
  readonly before: readonly SocialFlags[]
  readonly after: readonly SocialFlags[]
  readonly phase: () => 'prepared' | 'applied' | 'undone'
  readonly checkEquipment: (after: boolean) => void
  restore?: WeakRef<OriginalSocialNpcEquipmentRestore>
}
type EquipmentRestore = {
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
const equipmentStructureTarget = Prototype.componentStructureTarget
const equipmentApply = Reflect.apply,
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
const equipmentFlagWrites = new EquipmentWeakMap<object, EquipmentFlagWrites>(),
  equipmentRestoreChildren = new EquipmentWeakMap<object, WeakRef<PreparedScriptParticipant>>(),
  equipmentRestores = new EquipmentWeakMap<object, EquipmentRestore>()
let equipmentEnrollmentReader:
  | typeof import('./AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentEnrollment
  | undefined
interface EquipmentRestoreView {
  readonly ownership: unknown
  readonly snapshot: unknown
  readonly transaction: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly proof: OriginalSocialNpcEquipmentRestore
}
type EquipmentRestoreReader = (
  owner: AuthorityOriginalNpcEquipment,
  expected: Readonly<{
    root: AuthorityOriginalNpcEquipmentExpected['root']
    token: object
    generation: AuthorityOriginalSourceRestoreGeneration
    proof: OriginalSocialNpcEquipmentRestore
  }>,
) => EquipmentRestoreView
let equipmentRestoreReader: EquipmentRestoreReader | undefined
function equipmentEnrollment(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected) {
  const read = (equipmentEnrollmentReader ??= (
    require('./AuthorityOriginalNpcEquipment') as typeof import('./AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentEnrollment)
  return read(owner, expected)
}
function equipmentRestoreOwner(
  context: OriginalSocialNpcEquipmentRestoreContext,
  proof: OriginalSocialNpcEquipmentRestore,
): EquipmentRestoreView {
  const read = (equipmentRestoreReader ??= (
      require('./AuthorityOriginalNpcEquipment') as { readAuthorityOriginalNpcEquipmentRestore: EquipmentRestoreReader }
    ).readAuthorityOriginalNpcEquipmentRestore),
    view = read(context.owner, { root: context.root, token: context.token, generation: context.generation, proof })
  if (view.proof !== proof || view.generation !== context.generation || view.transaction !== context.transaction)
    unsupported('foreign Source equipment Social restore composition')
  return view
}
function equipmentExpected(value: AuthorityOriginalNpcEquipmentExpected): AuthorityOriginalNpcEquipmentExpected {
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

let agendaEnrollmentReader:
  | typeof import('./AuthorityOriginalNpcAgenda').readAuthorityOriginalNpcAgendaEnrollment
  | undefined
interface AgendaRestoreView {
  readonly root: AuthorityOriginalNpcAgendaExpected['root']
  readonly transaction: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly proof: OriginalSocialNpcEquipmentRestore
}
type AgendaRestoreReader = (
  owner: AuthorityOriginalNpcAgenda,
  token: object,
  proof: OriginalSocialNpcEquipmentRestore,
  phase: AgendaSocialFlagPhase['phase'],
) => AgendaRestoreView
let agendaRestoreReader: AgendaRestoreReader | undefined
function agendaEnrollment(owner: AuthorityOriginalNpcAgenda, expected: AuthorityOriginalNpcAgendaExpected) {
  const read = (agendaEnrollmentReader ??= (
    require('./AuthorityOriginalNpcAgenda') as typeof import('./AuthorityOriginalNpcAgenda')
  ).readAuthorityOriginalNpcAgendaEnrollment)
  return read(owner, expected)
}
function agendaExpected(value: AuthorityOriginalNpcAgendaExpected): AuthorityOriginalNpcAgendaExpected {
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
function agendaRestoreOwner(
  context: OriginalSocialNpcAgendaRestoreContext,
  proof: OriginalSocialNpcEquipmentRestore,
  phase: AgendaSocialFlagPhase['phase'],
): AgendaRestoreView {
  const read = (agendaRestoreReader ??= (
      require('./AuthorityOriginalNpcAgenda') as { readAuthorityOriginalNpcAgendaRestore: AgendaRestoreReader }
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

interface PendingFlags {
  readonly before: readonly SocialFlags[]
  readonly flags: { id: string; npcFlags: number; critterFlags2: number }[]
  prepared?: PreparedScriptParticipant
}
interface PendingSocial {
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
interface Options {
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
const campaignStatReaders = new WeakMap<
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
const NPC_MEMBERSHIP = 8 | 32 | 1024
const NPC_CHECK_WIELD = 64
const NPC_MUTABLE = NPC_MEMBERSHIP | 16 | 65536
const CRITTER_MUTABLE = 0x07000000
const critterBits = [
  [0x01000000, 'CheckReactionBad'],
  [0x02000000, 'CheckAlignGood'],
  [0x04000000, 'CheckAlignBad'],
] as const
const npcBits = [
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
function unsupported(detail: string): never {
  throw new Error(`Unsupported original social state: ${detail}`)
}
const u32 = (value: unknown): value is number => integer(value) && value >= 0 && value <= 0xffffffff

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
interface SocialPlanningPending {
  readonly entry: PendingSocial
  readonly party: PartyMembershipDraft
}
interface NativeAgendaReads {
  readonly pending: PendingSocial
  readonly interlocutor: (id: string) => string | null
  readonly reaction: (id: string) => number
  readonly met: (leftId: string | null, rightId: string | null) => boolean
  readonly followerLeader: (id: string) => OriginalFollowerWarning
  readonly followerAdmission: (id: string) => PartyAdmissionCode
  readonly followerDeparture: (id: string) => boolean
  readonly followerFlags: (id: string, before: number, after: number) => void
}
interface SocialPlanningLeaderWork {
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
const socialPlanningWeakGet = WeakMap.prototype.get,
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
function socialPlanningBindings(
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
export default class OriginalConversationState implements OriginalConversationWorld {
  readonly #raceReactions: OriginalRaceReactions | undefined
  private readonly aptitudeBinding: {
    readonly critter: AuthorityEntity['critter']
    readonly stats: unknown
    readonly pc: unknown
    readonly spell: AuthorityEntity['spell']
    readonly spellFlags: unknown
  }
  readonly party: PartyMembership
  readonly reaction: OriginalReaction
  private flags: readonly SocialFlags[]
  #equipmentRoles = new EquipmentMap<string, EquipmentRole>()
  #agendaRoles = new EquipmentMap<string, AgendaRole>()
  #impactRole: NpcImpactSocialRole | null = null
  #nativeEquipmentRole: NpcImpactSocialRole | null = null
  private readonly pendingFlags = new WeakMap<ScriptTransactionDraft, PendingFlags>()
  private readonly pendingSocial = new WeakMap<ScriptTransactionDraft, PendingSocial>()
  private scriptEngine: ScriptEngine | null = null
  #planningOptions!: Options
  #planningParty!: PartyMembership
  #planningEngine: ScriptEngine | null = null
  #planningPendingSource = this.pendingSocial
  #nativeAgendaReads = new EquipmentWeakMap<ScriptTransactionDraft, NativeAgendaReads>()
  #planningPending = new WeakMap<ScriptTransactionDraft, SocialPlanningPending>()
  #planningLeaders = new WeakMap<OriginalSocialPlanningLeader, SocialPlanningLeaderWork>()
  #witnessDomain: {
    world: WeakRef<AuthorityOriginalSpellWorld>
    actors: ReadonlyMap<string, { actor: AuthorityEntity; sourceFlags: number }>
  } | null = null
  private readonly initialParty: PartySnapshot
  private readonly initialReaction: OriginalReactionSnapshot
  private readonly entities: ReadonlyMap<string, AuthorityEntity>
  private readonly identities: ReadonlyMap<
    string,
    {
      entity: AuthorityEntity
      sourcePath: string
      base: AuthorityEntity['base']
      prototype: number
      type: string
      npc: AuthorityEntity['npc']
      critter: AuthorityEntity['critter']
      npcFlags: unknown
      critterFlags: unknown
    }
  >
  private readonly reviewed: ReadonlyMap<string, Readonly<Record<number, number>>>
  private readonly sourceById: ReadonlyMap<string, string>
  private readonly generated: ReadonlyMap<string, OriginalGeneratedSpeakerBinding>
  private readonly merchants: ReadonlyMap<string, ReviewedOriginalMerchant>
  private readonly targets: ReadonlySet<string>
  private generatedActive: ReadonlyMap<string, boolean> = new Map()
  private generatedLineage: ((actor: OriginalSocialGeneratedActor, entity: AuthorityEntity) => void) | null = null
  private readonly fixed: {
    entities: OriginalConversationState['entities']
    identities: OriginalConversationState['identities']
    reviewed: OriginalConversationState['reviewed']
    sourceById: OriginalConversationState['sourceById']
    generated: OriginalConversationState['generated']
    merchants: OriginalConversationState['merchants']
    targets: OriginalConversationState['targets']
    flags: readonly SocialFlags[]
    party: PartySnapshot
    reaction: OriginalReactionSnapshot
  }

  constructor(private readonly options: Options) {
    const { catalog, player } = options
    this.#raceReactions = options.raceReactions
    if (this.#raceReactions) originalRaceReactionAdjustment(this.#raceReactions, 0, 0)
    this.aptitudeBinding = {
      critter: player.critter,
      stats: Reflect.get(player.critter ?? {}, 'stats'),
      pc: Reflect.get(player, 'pc'),
      spell: player.spell,
      spellFlags: player.spell?.flags,
    }
    const generated = options.generatedSpeakers ?? []
    if (
      !Array.isArray(generated) ||
      generated.length > catalog.actors.length ||
      (generated.length && !options.validateGeneratedSpeaker)
    )
      unsupported('explicit generated speaker lineage validator is required')
    const declarations = generated.map(binding => {
      if (
        !exactKeys(binding, ['sourcePath', 'id', 'kind']) ||
        binding.kind !== 'source-generator-copy-v1' ||
        typeof binding.sourcePath !== 'string' ||
        typeof binding.id !== 'string' ||
        !binding.id ||
        binding.id === binding.sourcePath ||
        binding.id === player.id ||
        catalog.actors.some(actor => actor.sourcePath === binding.id)
      )
        unsupported('generated speaker declaration')
      reviewOriginalGaylin(catalog, binding.sourcePath)
      return Object.freeze({
        sourcePath: binding.sourcePath as string,
        id: binding.id as string,
        kind: 'source-generator-copy-v1' as const,
      })
    })
    if (
      new Set(declarations.map(row => row.id)).size !== declarations.length ||
      new Set(declarations.map(row => row.sourcePath)).size !== declarations.length
    )
      unsupported('duplicate generated speaker binding')
    this.generated = new Map(declarations.map(row => [row.id, row]))
    const generatedSources = new Map(declarations.map(row => [row.sourcePath, row]))
    this.entities = new Map(
      authorityEntities(options.map).map(entity => [entity === player ? player.id : entity.sourcePath, entity]),
    )
    this.identities = new Map(
      [...this.entities].map(([id, entity]) => [
        id,
        {
          entity,
          sourcePath: entity.sourcePath,
          base: entity.base,
          prototype: entity.base.prototype,
          type: entity.base.type,
          npc: entity.npc,
          critter: entity.critter,
          npcFlags: (entity.npc as { flags?: unknown } | undefined)?.flags,
          critterFlags: (entity.critter as { flags?: unknown } | undefined)?.flags,
        },
      ]),
    )
    if (
      player.id !== '0' ||
      player.sourcePath !== '16086.json' ||
      !options.progression.supported ||
      options.progression.creationRules
    )
      unsupported('explicit neutral player progression is required')
    const bindings = catalog.actors.map(actor => ({
      sourcePath: actor.sourcePath,
      id:
        actor.sourcePath === player.sourcePath
          ? player.id
          : (generatedSources.get(actor.sourcePath)?.id ?? actor.sourcePath),
    }))
    this.sourceById = new Map(bindings.map(row => [row.id, row.sourcePath]))
    this.merchants = new Map(declarations.map(row => [row.id, reviewOriginalGaylin(catalog, row.sourcePath)]))
    const initial = initialOriginalSocialState(catalog, bindings)
    this.party = new PartyMembership(initial.partyActors, initial.party)
    this.#planningOptions = options
    this.#planningParty = this.party
    this.reaction = new OriginalReaction(initial.reactionActors, initial.reaction)
    this.initialParty = this.party.snapshot()
    this.initialReaction = this.reaction.snapshot()
    this.flags = Object.freeze(
      catalog.actors
        .filter(actor => actor.type === 'Npc')
        .map(actor => {
          const id = generatedSources.get(actor.sourcePath)?.id ?? actor.sourcePath
          return Object.freeze({
            id,
            npcFlags: this.merchants.get(id)?.copiedNpcFlags ?? originalSocialInt(actor, 'NPC_FLAGS') >>> 0,
            critterFlags2: originalSocialInt(actor, 'CRITTER_FLAGS2') >>> 0,
          })
        })
        .sort((a, b) => a.id.localeCompare(b.id)),
    )
    this.targets = new Set(options.targetIds)
    if (!this.targets.size || this.targets.size !== options.targetIds.length)
      unsupported('distinct reviewed dialogue targets are required')
    this.reviewed = new Map(
      [player.sourcePath, ...this.targets].map(id => [
        id,
        this.merchants.get(id)?.stats ?? deriveReviewedOriginalOrdinaryStats(catalog, id).stats,
      ]),
    )
    for (const id of this.targets) {
      const entity = this.entity(id),
        source = this.source(id)
      if (this.merchants.has(id)) {
        if (
          entity.base.prototype !== source.prototype ||
          entity.base.flags.has('Off') ||
          entity.base.flags.has('Invulnerable') ||
          !entity.base.flags.has('Dynamic') ||
          !entity.npc?.flags?.has('Generated') ||
          entity.npc.flags.has('Generator')
        )
          unsupported('unreviewed generated speaker flags')
        continue
      }
      const lukan = source.prototype === 17106,
        healer = source.prototype === 17102,
        gnome = source.prototype === 17190
      if (
        (!lukan && !healer && !gnome && source.prototype !== 17256) ||
        source.type !== 'Npc' ||
        entity.base.prototype !== source.prototype ||
        (lukan &&
          (originalSocialInt(source, 'NAME') !== 6428 ||
            originalSocialInt(source, 'DESCRIPTION') !== 30040 ||
            originalSocialInt(source, 'NPC_SOCIAL_CLASS') !== 9 ||
            originalSocialInt(source, 'NPC_REACTION_BASE') !== 50 ||
            originalSocialInt(source, 'NPC_WAIT') !== 2 ||
            originalSocialReference(source, 'NPC_LEADER') !== null)) ||
        (healer &&
          (originalSocialInt(source, 'NAME') !== 6560 ||
            originalSocialInt(source, 'DESCRIPTION') !== 31065 ||
            originalSocialInt(source, 'NPC_SOCIAL_CLASS') !== 5 ||
            originalSocialInt(source, 'NPC_REACTION_BASE') !== 50 ||
            originalSocialInt(source, 'NPC_WAIT') !== 2 ||
            originalSocialReference(source, 'NPC_LEADER') !== null)) ||
        (gnome &&
          (originalSocialInt(source, 'NAME') !== 6400 ||
            originalSocialInt(source, 'DESCRIPTION') !== 30272 ||
            originalSocialInt(source, 'NPC_SOCIAL_CLASS') !== 7 ||
            originalSocialInt(source, 'NPC_REACTION_BASE') !== 50 ||
            originalSocialInt(source, 'NPC_WAIT') !== 2 ||
            originalSocialReference(source, 'NPC_LEADER') !== null)) ||
        originalSocialReference(source, 'NPC_SUBSTITUTE_INVENTORY') !== null ||
        originalSocialInt(source, 'NPC_AI_DATA') !== (healer || gnome ? 0 : lukan ? 2 : 31) ||
        // William's actual source has three HP damage. Retain that exact
        // reviewed starting injury; this grants no broader life-state profile.
        originalSocialInt(source, 'HP_DAMAGE') !== (gnome ? 3 : 0) ||
        originalSocialInt(source, 'CRITTER_FATIGUE_DAMAGE') !== 0
      )
        unsupported('unreviewed speaker lifecycle or substituted inventory')
    }
    this.validatePlayer()
    if (
      !!options.campaign !== !!options.campaignServices ||
      (options.campaign &&
        (options.campaign.definition.players.length !== 1 || options.campaign.definition.players[0]!.id !== player.id))
    )
      unsupported('campaign character or host binding')
    // Validate the writable flag projection without changing any instance.
    this.flagWrites(this.flags)
    this.generatedActive = new Map(declarations.map(row => [row.id, true]))
    this.fixed = {
      entities: this.entities,
      identities: this.identities,
      reviewed: this.reviewed,
      sourceById: this.sourceById,
      generated: this.generated,
      merchants: this.merchants,
      targets: this.targets,
      flags: this.flags,
      party: this.initialParty,
      reaction: this.initialReaction,
    }
    const captured = {
        map: options.map,
        player,
        catalog,
        progression: options.progression,
        campaign: options.campaign,
      },
      readStats = OriginalConversationState.prototype.campaignPrimaryStats
    campaignStatReaders.set(this, (bindings, script) => {
      if (
        Object.getPrototypeOf(this) !== OriginalConversationState.prototype ||
        this.options !== options ||
        !captured.campaign ||
        options.map !== captured.map ||
        options.player !== captured.player ||
        options.catalog !== captured.catalog ||
        options.progression !== captured.progression ||
        options.campaign !== captured.campaign ||
        bindings.map !== captured.map ||
        bindings.player !== captured.player ||
        bindings.catalog !== captured.catalog ||
        bindings.progression !== captured.progression ||
        bindings.campaign !== captured.campaign ||
        this.scriptEngine !== bindings.engine
      )
        unsupported('campaign stats belong to another social world or engine')
      assertOriginalSocialCatalog(captured.catalog)
      return readStats.call(this, script)
    })
  }
  /** Does not create Social/flag/reaction state. If the pure solver consumes
   * this fact, invoke the normal leader reader once and recapture afterwards. */
  capturePlanningLeader(
    bindings: OriginalSocialPlanningLeaderBindings,
    draft: ScriptTransactionDraft,
    id: string,
  ): OriginalSocialPlanningLeader {
    return this.#capturePlanningLinks(bindings, draft, id, false)
  }
  /** This ledger was initialized from actual Source CRITTER_FOLLOWER_IDX and
   * NPC_LEADER references. Preserve its candidate ordering and direct links. */
  captureCombatLinks(
    bindings: OriginalSocialPlanningLeaderBindings,
    draft: ScriptTransactionDraft,
    id: string,
  ): OriginalSocialPlanningLeader {
    return this.#capturePlanningLinks(bindings, draft, id, true)
  }
  #capturePlanningLinks(
    bindings: OriginalSocialPlanningLeaderBindings,
    draft: ScriptTransactionDraft,
    id: string,
    combat: boolean,
  ): OriginalSocialPlanningLeader {
    const expected = socialPlanningBindings(bindings),
      raw = createAuthorityRawPlanningData(),
      engine = this.#planningEngine,
      party = this.#planningParty
    let script: ScriptNativePlanningState | undefined, partyProof: PartyPlanningLeader | undefined
    try {
      if (
        socialPlanningPrototype(this) !== OriginalConversationState.prototype ||
        !engine ||
        !party ||
        planningOwn(raw, this, 'options') !== this.#planningOptions ||
        planningOwn(raw, this, 'party') !== party ||
        planningOwn(raw, this, 'scriptEngine') !== engine ||
        planningOwn(raw, this, 'pendingSocial') !== this.#planningPendingSource ||
        expected.engine !== engine
      )
        unsupported('genuine planning social owner/engine required')
      for (const key of ['map', 'player', 'catalog'] as const)
        if (planningOwn(raw, this.#planningOptions, key) !== expected[key])
          unsupported('foreign planning social supplier ' + key)
      script = socialPlanningEngineCapture.call(engine, draft).proof
      const pending = socialPlanningWeakGet.call(this.#planningPending, draft) as SocialPlanningPending | undefined,
        actual = socialPlanningWeakGet.call(this.#planningPendingSource, draft) as PendingSocial | undefined
      if (actual !== pending?.entry) unsupported('social pending candidate was replaced')
      let combatFlags: SocialPlanningLeaderWork['combatFlags']
      if (combat) {
        // Restore and ordinary flag transactions legitimately replace flags.
        // Capture this actual current ledger and its candidate, rather than
        // comparing it with the historical initial fixed.flags allocation.
        const captureFlags = (rows: unknown) => {
          const list = planningArray(raw, rows)
          for (let i = 0; i < list.length; i++) {
            const row = list[i]
            if (
              !row ||
              typeof row !== 'object' ||
              typeof planningOwn(raw, row, 'id') !== 'string' ||
              !u32(planningOwn(raw, row, 'npcFlags')) ||
              !u32(planningOwn(raw, row, 'critterFlags2'))
            )
              unsupported('combat flag ledger requires native DATA')
          }
        }
        captureFlags(planningOwn(raw, this, 'flags'))
        const table = planningOwn(raw, this, 'pendingFlags')
        if (!(table instanceof WeakMap) || types.isProxy(table))
          unsupported('actual combat flag candidate table required')
        const candidate = socialPlanningWeakGet.call(table, draft) as PendingFlags | undefined
        if (candidate) captureFlags(planningOwn(raw, candidate, 'flags'))
        combatFlags = { table: new WeakRef(table), candidate: candidate ? new WeakRef(candidate) : null }
      }
      partyProof = combat
        ? capturePartyPlanningCombatLinks(party, id, pending?.party ?? null)
        : capturePartyPlanningLeader(party, id, pending?.party ?? null)
      const cap: OriginalSocialPlanningLeader = socialPlanningFreeze({
        profile: 'original-social-planning-leader-v1',
        version: 1,
      })
      socialPlanningWeakSet.call(this.#planningLeaders, cap, {
        id,
        combat,
        combatFlags,
        raw,
        engine: new WeakRef(engine),
        draft: new WeakRef(draft),
        script,
        party: new WeakRef(party),
        partyProof,
        pending: pending ? new WeakRef(pending) : null,
      })
      socialPlanningRead.call(this, cap, draft)
      return cap
    } catch (error) {
      disposeAuthorityRawPlanningData(raw)
      if (partyProof && party) disposePartyPlanningLeader(party, partyProof)
      if (script && engine) socialPlanningEngineRelease.call(engine, script)
      throw error
    }
  }
  /** Passive: exact captured native Script/Party state; no draft method,
   * Source review, leader callback, reaction/stat/flag supplier or getter. */
  readPlanningLeader(
    cap: OriginalSocialPlanningLeader,
    draft: ScriptTransactionDraft,
    rewound = false,
  ): PartyPlanningLeaderValues {
    return this.#readPlanningLeader(cap, draft, rewound, true)
  }
  readCombatLinks(
    cap: OriginalSocialPlanningLeader,
    draft: ScriptTransactionDraft,
  ): ReturnType<PartyMembership['readPlanningCombatLinks']> {
    // Script metadata proves the actual retained draft without requiring its
    // unrelated attachment/Off prefix to remain unchanged after this read.
    this.#readPlanningLeader(cap, draft, false, false)
    const work = socialPlanningWeakGet.call(this.#planningLeaders, cap) as SocialPlanningLeaderWork,
      party = socialPlanningDeref.call(work.party) as PartyMembership
    return readPartyPlanningCombatLinks(party, work.partyProof)
  }
  readCombatNpcFlags(
    cap: OriginalSocialPlanningLeader,
    draft: ScriptTransactionDraft,
  ): Readonly<{ npcFlags: number; critterFlags2: number }> {
    this.#readPlanningLeader(cap, draft, false, false)
    const work = socialPlanningWeakGet.call(this.#planningLeaders, cap) as SocialPlanningLeaderWork
    if (!work.combat || this.options !== this.#planningOptions || this.scriptEngine !== this.#planningEngine)
      unsupported('combat flag ledger owner changed')
    return this.#readFlags(work.id, draft)
  }
  assertPlanningBeforeEngineUndo(
    cap: OriginalSocialPlanningLeader,
    draft: ScriptTransactionDraft,
    native: AuthorityOriginalAttackNative,
    capture: AuthorityOriginalAttackPlanningCapture,
    nativeState: AuthorityOriginalAttackNativeActorState,
  ): void {
    const engine = this.#planningEngine,
      n = socialAttackPlanningRoutes(),
      b = n.readAuthorityOriginalAttackNativeBindings(native)
    n.assertAuthorityOriginalAttackNativePlanningActorState(native, capture, nativeState, draft, 'outer-undo')
    if (!engine || b.engine !== engine || n.readAuthorityOriginalAttackPlanningOwners(b.world, native).social !== this)
      unsupported('actual Native/Social inner undo pair required')
    this.#readPlanningLeader(cap, draft, true, false)
  }
  #readPlanningLeader(
    cap: OriginalSocialPlanningLeader,
    draft: ScriptTransactionDraft,
    rewound: boolean,
    fullScript: boolean,
  ): PartyPlanningLeaderValues {
    const work =
      cap && typeof cap === 'object'
        ? (socialPlanningWeakGet.call(this.#planningLeaders, cap) as SocialPlanningLeaderWork | undefined)
        : undefined
    if (!work) unsupported('foreign/disposed planning social capsule')
    assertAuthorityRawPlanningData(work.raw)
    const engine = socialPlanningDeref.call(work.engine) as ScriptEngine | undefined,
      party = socialPlanningDeref.call(work.party) as PartyMembership | undefined
    if (
      !engine ||
      !party ||
      this.#planningEngine !== engine ||
      this.#planningParty !== party ||
      socialPlanningDeref.call(work.draft) !== draft
    )
      unsupported('expired planning social owner/draft')
    if (work.combatFlags) {
      const table = socialPlanningDeref.call(work.combatFlags.table) as
          | WeakMap<ScriptTransactionDraft, PendingFlags>
          | undefined,
        candidate = work.combatFlags.candidate
          ? (socialPlanningDeref.call(work.combatFlags.candidate) as PendingFlags | undefined)
          : undefined
      if (!table || table !== this.pendingFlags || socialPlanningWeakGet.call(table, draft) !== candidate)
        unsupported('combat flag candidate changed; recapture current ledger')
    }
    if (fullScript) socialPlanningEngineAssert.call(engine, work.script, draft, rewound)
    else socialPlanningMetadataEngine.call(engine, work.script, draft)
    const pending = socialPlanningWeakGet.call(this.#planningPending, draft) as SocialPlanningPending | undefined,
      expected = work.pending
        ? (socialPlanningDeref.call(work.pending) as SocialPlanningPending | undefined)
        : undefined
    if (pending !== expected || socialPlanningWeakGet.call(this.#planningPendingSource, draft) !== expected?.entry)
      unsupported('planning social pending candidate changed; recapture after real leader enrollment')
    return readPartyPlanningLeader(party, work.partyProof)
  }
  disposePlanningLeader(cap: OriginalSocialPlanningLeader): void {
    const work =
      cap && typeof cap === 'object'
        ? (socialPlanningWeakGet.call(this.#planningLeaders, cap) as SocialPlanningLeaderWork | undefined)
        : undefined
    if (!work) return
    disposeAuthorityRawPlanningData(work.raw)
    const party = socialPlanningDeref.call(work.party) as PartyMembership | undefined,
      engine = socialPlanningDeref.call(work.engine) as ScriptEngine | undefined
    if (party) disposePartyPlanningLeader(party, work.partyProof)
    if (engine) socialPlanningEngineRelease.call(engine, work.script)
    socialPlanningWeakDelete.call(this.#planningLeaders, cap)
  }
  private entity(id: string): AuthorityEntity {
    const identity = this.identities.get(id),
      entity = identity?.entity
    if (
      !identity ||
      !entity ||
      entity.map.entityManager.entities.get(entity.id) !== entity ||
      entity.sourcePath !== identity.sourcePath ||
      entity.base !== identity.base ||
      entity.base.prototype !== identity.prototype ||
      entity.base.type !== identity.type ||
      entity.npc !== identity.npc ||
      entity.critter !== identity.critter ||
      (entity.npc as { flags?: unknown } | undefined)?.flags !== identity.npcFlags ||
      (entity.critter as { flags?: unknown } | undefined)?.flags !== identity.critterFlags
    )
      unsupported(`registered instance or component changed: ${id}`)
    const binding = this.generated.get(id)
    if (binding) {
      if (this.generatedLineage) {
        if (
          this.generatedLineage(
            { sourcePath: binding.sourcePath, id, active: this.generatedActive.get(id) === true },
            entity,
          ) !== undefined
        )
          unsupported(`generated speaker lineage changed: ${id}`)
      } else if (this.options.validateGeneratedSpeaker?.(binding, entity) !== true)
        unsupported(`generated speaker lineage changed: ${id}`)
    }
    return entity
  }
  private source(id: string) {
    return originalSocialActor(this.options.catalog, this.sourceById.get(id) ?? id)
  }
  private validatePlayer() {
    this.entity(this.options.player.id)
    const source = this.source(this.options.player.id),
      view = originalSocialActorView(this.options.catalog, source.sourcePath)
    if (
      view.type !== 'Pc' ||
      originalSocialInt(source, 'PC_BACKGROUND') !== 0 ||
      view.flags.spell !== 0 ||
      originalSocialInt(source, 'PC_FLAGS_FATE') !== 0 ||
      originalSocialArray(source, 'PC_REPUTATION_IDX') !== null ||
      originalSocialArray(source, 'PC_REPUTATION_TS_IDX', 8) !== null ||
      originalSocialInt(source, 'HP_DAMAGE') !== 0 ||
      originalSocialInt(source, 'CRITTER_FATIGUE_DAMAGE') !== 0 ||
      this.options.player.visual?.getCurrent().armor !== 'Underwear'
    )
      unsupported('unreviewed player effects, reputation, life or attire')
    return source
  }
  private pcStats(script?: ScriptTransactionDraft): Readonly<Record<number, number>> {
    this.validatePlayer()
    const state = this.options.progression.stateForDraft(script)
    if (!state || state.creation) unsupported('neutral progression ledger is unavailable')
    const derived = deriveNeutralStats(state.attributes, state.level),
      result = { ...this.reviewed.get(this.options.player.sourcePath)! }
    for (let index = 0; index < ATTRIBUTE_IDS.length; index++) result[index] = state.attributes[ATTRIBUTE_IDS[index]!]
    result[17] = state.level
    result[14] = derived.reactionModifier
    result[15] = derived.maxFollowers
    // The canonical rank ledger owns raw STAT_TECH_POINTS after purchases.
    // The source/current converted stat array remains an immutable baseline.
    if (this.options.progression.skillRules) result[23] = readCharacterSkillsState(state.skills).technologyPoints
    // FP rewards own raw stat20 through the same source-bound progression
    // candidate. Later operations in this invocation must see the staged bank.
    if (Object.hasOwn(state, 'fatePoints')) {
      if (!integer(state.fatePoints) || state.fatePoints! < 0 || state.fatePoints! > 100)
        unsupported('canonical Fate bank is unavailable')
      result[20] = state.fatePoints!
    }
    if (this.options.campaign) result[19] = this.options.campaign.player(this.options.player.id, script).alignment
    return result
  }
  /** Native4150D0 TR uses unified IDs12..15 as tech slots0..3. Training
   * remains the immutable Source word's bits6..7: canonical CharacterSkills
   * owns only the low-six-bit POINTS and has no technology-training writer.
   * Do not widen the twelve-word Campaign save/train policy for this read. */
  private pcTechnologyTraining(skillId: number, script: ScriptTransactionDraft): number {
    if (!integer(skillId) || skillId < 12 || skillId > 15) unsupported('unknown native technology skill')
    const catalog = this.options.catalog,
      progression = this.options.progression,
      source = this.validatePlayer()
    if (source.role !== 'controlled-prototype' || source.prototype !== 16086 || source.sourcePath !== '16086.json')
      unsupported('technology training needs the actual controlled Source PC')
    const character = progression.stateForDraft(script)
    if (!character || character.creation) unsupported('technology training needs canonical neutral progression')
    if (progression.skillRules) readCharacterSkillsState(character.skills)
    const cell = originalSocialIntCell(source, 'CRITTER_TECH_SKILL_IDX', skillId - 12),
      packed = cell.kind === 'value' ? cell.value : 0
    //4C67F0 calls4072D0(fieldDE,index), then SAR6/AND3. The native
    // array accessor zero-fills null, empty and absent sparse cells.
    if (
      this.options.catalog !== catalog ||
      this.options.progression !== progression ||
      this.validatePlayer() !== source
    )
      unsupported('technology training Source changed during read')
    return (packed >> 6) & 3
  }
  /** Campaign operations share the source profile's live identity/effect
   * checks and read staged progression rather than a copied stat baseline. */
  campaignPrimaryStats(script?: ScriptTransactionDraft): readonly number[] {
    const stats = this.pcStats(script)
    return Object.freeze(Array.from({ length: 8 }, (_, index) => stats[index]!))
  }
  /** Alignment19 belongs to the canonical campaign character. The neutral
   * source profile validates its identity/effects before reading that ledger;
   * it does not require the separate magick/technology stat16 service. */
  readReviewedAlignment(script?: ScriptTransactionDraft): number {
    const read = () => {
      if (script) {
        if (!this.scriptEngine) unsupported('candidate alignment read requires its bound script engine')
        this.scriptEngine.assertDraft(script)
      }
      this.options.progression.validateCurrent()
      if (!this.options.campaign) unsupported('canonical campaign alignment is unavailable')
      const value = this.pcStats(script)[19]
      if (!integer(value) || value! < -1000 || value! > 1000) unsupported('source-bound alignment is unavailable')
      return value!
    }
    return script ? script.guard(read) : read()
  }
  readReviewedFatePoints(script?: ScriptTransactionDraft): number {
    const read = () => {
      if (script) {
        if (!this.scriptEngine) unsupported('candidate Fate read requires its bound script engine')
        this.scriptEngine.assertDraft(script)
      }
      this.options.progression.validateCurrent()
      const value = this.pcStats(script)[20]
      if (!integer(value) || value! < 0 || value! > 100) unsupported('source-bound Fate bank is unavailable')
      return value!
    }
    return script ? script.guard(read) : read()
  }
  private npcStats(id: string) {
    return this.reviewed.get(id) ?? unsupported(`no reviewed effective stats for ${id}`)
  }
  /** Native reads also cover actual registered ordinary Source NPCs which are
   * not dialogue targets. This does not add to the shared dialogue review. */
  private nativeNpcStats(id: string): Readonly<Record<number, number>> {
    const reviewed = equipmentApply(equipmentMapGet, this.reviewed, [id]) as
      | Readonly<Record<number, number>>
      | undefined
    if (reviewed) return reviewed
    const source = equipmentApply(socialAgendaNativeSource, this, [id]) as ReturnType<typeof originalSocialActor>
    return deriveReviewedOriginalOrdinaryStats(this.options.catalog, source.sourcePath).stats
  }
  /** Primary004B0740 stat16 and0045A060 sector metadata. This first profile
   * proves zero effective MagicPts/TechPts and zero sector adjustment only;
   * other terms/clamps remain unsupported rather than inferred as neutral. */
  readReviewedNeutralMagicTechAptitude(terrain: OriginalItemBirthTerrain, script?: ScriptTransactionDraft): number {
    assertOriginalItemBirthTerrain(terrain)
    assertOriginalSocialCatalog(this.options.catalog)
    const source = this.validatePlayer(),
      player = this.options.player,
      binding = this.aptitudeBinding
    const reviewed = deriveReviewedOriginalOrdinaryStats(this.options.catalog, source.sourcePath)
    const current = this.pcStats(script)
    const magic = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 22),
      tech = originalSocialIntCell(source, 'CRITTER_STAT_BASE_IDX', 23)
    const stats = Reflect.get(player.critter ?? {}, 'stats') as
        | { magicPoints?: unknown; techPoints?: unknown }
        | undefined,
      pc = Reflect.get(player, 'pc') as { background?: unknown } | undefined
    if (
      reviewed.profile !== 'source-human-pc64' ||
      magic.kind !== 'value' ||
      magic.value !== 0 ||
      tech.kind !== 'value' ||
      tech.value !== 0 ||
      (this.options.progression.skillRules && current[23] !== 0) ||
      player.critter !== binding.critter ||
      stats !== binding.stats ||
      pc !== binding.pc ||
      player.spell !== binding.spell ||
      player.spell?.flags !== binding.spellFlags ||
      !stats ||
      stats.magicPoints !== 0 ||
      stats.techPoints !== 0 ||
      pc?.background !== 0 ||
      !player.spell?.flags ||
      [...player.spell.flags].length !== 0 ||
      !player.critter?.flags ||
      [...player.critter.flags].length !== 0 ||
      terrain.mapId !== player.map.id ||
      terrain.location[0] !== player.base.location.x ||
      terrain.location[1] !== player.base.location.y ||
      terrain.aptitudeAdjustment !== 0
    ) {
      unsupported('reviewed neutral PC stat16/source/current-sector proof differs')
    }
    return 0
  }
  private magicTechAptitude(script?: ScriptTransactionDraft): number | undefined {
    const value = this.options.originalMagicTechAptitude?.(this.options.player, script)
    if (value === undefined) return undefined
    if (!integer(value) || value < -100 || value > 100) unsupported('reviewed effective original stat16 is required')
    return value
  }
  private clock(script?: ScriptTransactionDraft) {
    return { clockMilliseconds: (script ? script.gameClockMs() : this.options.clockMs()) % 0x100000000 }
  }
  private reactionFacts(
    id: string,
    script?: ScriptTransactionDraft,
    reviewedStats?: Readonly<Record<number, number>>,
  ): OriginalReactionFacts {
    const pc = this.pcStats(script),
      view = originalSocialActorView(this.options.catalog, this.source(id).sourcePath)
    if (
      view.controller.kind !== 'not-mind-controlled' ||
      originalSocialArray(this.source(id), 'NPC_SHIT_LIST_IDX', 24) !== null ||
      view.flags.spell !== 0
    )
      unsupported('controller or hostility effects')
    const npc = reviewedStats ?? this.npcStats(id)
    const npcAloof = (this.#readFlags(id, script).npcFlags & 0x20000) !== 0
    let raceAdjustment = 0
    //4C1500 short-circuits before the race table when current NPC_FLAGS has
    // Aloof. Do not require or apply an otherwise unreviewed racial bias.
    if (!npcAloof) {
      if (this.#raceReactions) raceAdjustment = originalRaceReactionAdjustment(this.#raceReactions, npc[27]!, pc[27]!)
      else {
        const npcRace = this.merchants.has(id) ? 2 : [17106, 17102].includes(this.source(id).prototype) ? 0 : 7
        if (pc[27] !== 0 || npc[27] !== npcRace) unsupported('unreviewed racial reaction pair')
        raceAdjustment = this.merchants.has(id) ? -10 : 0
      }
    }
    return {
      effectiveBeauty: pc[3]!,
      beautyExtraordinary: pc[3]! >= 20,
      beautyReactionModifier: pc[14]!,
      pcReactionModifierEffects: 'identity',
      npcRaceIndex: npc[27]!,
      pcRaceIndex: pc[27]!,
      raceAdjustment,
      reputationAdjustment: 0,
      npcAloof,
      npcMonstrous: false,
      hostile: false,
      mindControllerId: null,
      pcReactionEffects: 'identity',
      flags: 0,
    }
  }
  private adjustFacts(id: string, party: PartyMembershipDraft, script?: ScriptTransactionDraft) {
    return {
      ...this.clock(script),
      pcAdjustmentEffects: 'identity' as const,
      mindControllerId: null,
      pcExtraordinaryCharisma: this.pcStats(script)[7]! >= 20,
      pcLeaderId: party.pcLeaderId(id),
      immediateLeaderId: party.leaderId(id),
    }
  }
  private admission(
    id: string,
    party: PartyMembershipDraft,
    reaction: OriginalReactionDraft,
    script?: ScriptTransactionDraft,
  ): PartySocialFacts {
    const source = this.source(id),
      pc = this.pcStats(script),
      npc = this.npcStats(id)
    const values = this.options.catalog.aiPackets.rows.find(
      row => row.id === originalSocialInt(source, 'NPC_AI_DATA'),
    )?.values
    if (
      !values ||
      values.length !== 17 ||
      (party.leaderId(id) !== null && party.leaderId(id) !== this.options.player.id)
    )
      unsupported('competing leader or AI packet')
    return {
      leaderCharisma: pc[7]!,
      leaderAlignment: pc[19]!,
      leaderLevel: pc[17]!,
      baseMaxFollowers: pc[15]!,
      persuasionTraining:
        this.options.campaign?.skillTraining(this.options.player.id, 11, script) ??
        originalSourcePersuasionTraining(this.validatePlayer()),
      npcAlignment: npc[19]!,
      npcLevel: npc[17]!,
      reaction: reaction.reaction(id, this.options.player.id, this.reactionFacts(id, script)),
      packet: {
        reactionThreshold: values[5]!,
        tooGoodTolerance: values[6]!,
        tooBadTolerance: values[7]!,
        joinLevelOffset: values[8]!,
      },
      existingLeaderCharisma: party.leaderId(id) === null ? null : pc[7]!,
      mindControlled: false,
      controllerId: null,
    }
  }
  private inventoryNames(id: string, script?: ScriptTransactionDraft): readonly number[] {
    if (this.options.inventoryNames) return this.options.inventoryNames(id, script)
    const entity = this.entity(id),
      ownership = validateOwnership(this.options.map, entity)
    if (ownership.code !== undefined) unsupported(ownership.message)
    return ownership.items.map(item => {
      const value = this.entity(item.id).base as (AuthorityEntity['base'] & { nameIndex?: number }) | undefined
      if (!integer(value?.nameIndex) || value.nameIndex < 0) unsupported('inventory NAME is not retained')
      return value.nameIndex
    })
  }
  private followers(party: PartyMembershipDraft): readonly string[] {
    const result: string[] = [],
      visit = (id: string) => {
        for (const follower of party.activeFollowers(id)) {
          result.push(follower)
          visit(follower)
        }
      }
    visit(this.options.player.id)
    return result
  }
  private flagWrites(
    flags: readonly SocialFlags[],
    resolve: (id: string) => AuthorityEntity = id => this.entity(id),
  ): OwnWrite[] {
    const values: OwnWrite[] = []
    for (const row of flags) {
      const entity = resolve(row.id),
        npc = entity.npc as (NonNullable<AuthorityEntity['npc']> & { flags?: object & Iterable<string> }) | undefined
      const critter = entity.critter as
        | (NonNullable<AuthorityEntity['critter']> & { flags?: object & Iterable<string> })
        | undefined
      if (!npc?.flags || !critter?.flags || !('_set' in npc.flags) || !('_set' in critter.flags))
        unsupported(`instance flags for ${row.id}`)
      const npcSet = new Set(npc.flags),
        critterSet = new Set(critter.flags)
      for (const [bit, name] of npcBits) row.npcFlags & bit ? npcSet.add(name) : npcSet.delete(name)
      // Native impact/combat owns additional bits (including Fighting).
      // Project only that genuine enrolled actor's admitted mask; ordinary
      // dialogue/equipment rows retain their existing projection permissions.
      const witness = this.#witnessRole(entity.sourcePath)
      if (this.#impactRole?.actor === entity || witness) {
        const role = this.#impactRole?.actor === entity ? this.#readImpactRole() : witness!,
          mask = (role.sourceFlags & 0x880) | 0x51000041
        for (let index = 0; index < impactNpcFlagNames.length; index++) {
          const bit = 2 ** index
          if ((mask & bit) === 0) continue
          const name = impactNpcFlagNames[index]!
          row.npcFlags & bit ? npcSet.add(name) : npcSet.delete(name)
        }
      }
      for (const [bit, name] of critterBits) row.critterFlags2 & bit ? critterSet.add(name) : critterSet.delete(name)
      // A read-only Social candidate must not replace every instance's flag
      // allocation. Native planning may retain those exact DATA edges across
      // an unrelated actor's apply/undo. Keep the original Set when both its
      // contents and order are unchanged; changed words still get a reversible
      // replacement and the same per-actor phase proof below.
      const retainEqual = (flags: object, candidate: Set<string>): Set<string> => {
        const current = (flags as { _set: Set<string> })._set
        if (!(current instanceof Set) || types.isProxy(current)) unsupported('actual instance flag Set required')
        const before = [...current],
          after = [...candidate]
        return before.length === after.length && before.every((entry, index) => entry === after[index])
          ? current
          : candidate
      }
      values.push(
        [npc.flags, '_set', retainEqual(npc.flags, npcSet)],
        [critter.flags, '_set', retainEqual(critter.flags, critterSet)],
      )
    }
    return values
  }
  private prepareFlagWrites(
    flags: readonly SocialFlags[],
    resolve: (id: string) => AuthorityEntity = id => this.entity(id),
  ): PreparedScriptParticipant {
    const values: OwnWrite[] = [[this, 'flags', flags], ...this.flagWrites(flags, resolve)]
    const writes = values.map(([object, key, value]) => ({
      object,
      key,
      value,
      previous: Object.getOwnPropertyDescriptor(object, key),
      before: (object as Record<PropertyKey, unknown>)[key],
    }))
    const sets = new Map<Set<unknown>, readonly unknown[]>()
    for (const row of writes)
      for (const value of [row.before, row.value])
        if (value instanceof Set && !sets.has(value)) sets.set(value, [...value])
    const transaction = prepareOwnWrites(values)
    const descriptorEquals = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
      a === undefined || b === undefined
        ? a === b
        : a.value === b.value &&
          a.get === b.get &&
          a.set === b.set &&
          a.writable === b.writable &&
          a.configurable === b.configurable &&
          a.enumerable === b.enumerable
    const check = (after: boolean) => {
      for (const row of flags) resolve(row.id)
      for (const row of writes) {
        const expected = after
          ? { value: row.value, writable: true, configurable: true, enumerable: row.previous?.enumerable ?? true }
          : row.previous
        if (
          !descriptorEquals(Object.getOwnPropertyDescriptor(row.object, row.key), expected) ||
          (row.object as Record<PropertyKey, unknown>)[row.key] !== (after ? row.value : row.before)
        )
          unsupported('superseded instance flag transaction')
      }
      for (const [set, entries] of sets) {
        const actual = [...set]
        if (actual.length !== entries.length || actual.some((value, index) => value !== entries[index]))
          unsupported('mutated instance flag contents')
      }
    }
    // Phase proofs review only the real enrolled Source rows. The original
    // transaction check below still resolves the full generated universe on
    // apply/undo; rollback-complete must not revisit a retired generated actor.
    const equipmentRoles = this.#equipmentRoles,
      agendaRoles = this.#agendaRoles,
      beforeFlags = this.flags
    const checkEquipment = (after: boolean) => {
      if (this.#equipmentRoles !== equipmentRoles || this.#agendaRoles !== agendaRoles)
        unsupported('Source flag Social roles changed during restore')
      const checkSet = (value: unknown) => {
        const entries = equipmentApply(equipmentMapGet, sets, [value]) as readonly unknown[] | undefined
        if (!entries) return
        let index = 0,
          mismatch = false
        equipmentApply(equipmentSetEach, value, [
          (entry: unknown) => {
            if (index >= entries.length || entry !== entries[index]) mismatch = true
            index++
          },
        ])
        if (mismatch || index !== entries.length) unsupported('mutated Source equipment instance flag contents')
      }
      for (let index = 0; index < writes.length; index++) {
        if (
          index !== 0 &&
          !equipmentApply(equipmentMapHas, equipmentRoles, [flags[(index - 1) >> 1]!.id]) &&
          !equipmentApply(equipmentMapHas, agendaRoles, [flags[(index - 1) >> 1]!.id])
        )
          continue
        const row = writes[index]!
        // Retail instances use genuine Prototype COW proxies. Resolve only
        // the defining class's private mapping, before any descriptor access.
        const target = types.isProxy(row.object)
          ? (equipmentApply(equipmentStructureTarget, Prototype, [row.object]) as object | null)
          : row.object
        if (!target || types.isProxy(target))
          unsupported('Source equipment instance flags require genuine component DATA')
        const expected = after
            ? { value: row.value, writable: true, configurable: true, enumerable: row.previous?.enumerable ?? true }
            : row.previous,
          actual = socialPlanningDescriptor(target, row.key)
        if (
          !actual ||
          !expected ||
          !socialPlanningHasOwn(actual, 'value') ||
          !socialPlanningHasOwn(expected, 'value') ||
          actual.value !== expected.value ||
          actual.writable !== expected.writable ||
          actual.configurable !== expected.configurable ||
          actual.enumerable !== expected.enumerable
        )
          unsupported('superseded Source equipment instance flag transaction')
        checkSet(row.before)
        checkSet(row.value)
      }
    }
    let applied = false,
      finished = false,
      equipmentWork: EquipmentFlagWrites | undefined
    const equipmentGate = () => {
      if (equipmentWork?.restore) {
        const proof = equipmentApply(equipmentDeref, equipmentWork.restore, []) as
          | OriginalSocialNpcEquipmentRestore
          | undefined
        if (!proof) unsupported('Source equipment restore proof expired')
        assertEquipmentFlagWriteRestore(this, proof)
      }
    }
    const participant: PreparedScriptParticipant = {
      preflightRollback: () => {
        if (applied) {
          equipmentGate()
          check(true)
        }
      },
      apply: () => {
        if (applied || finished) unsupported('replayed instance flag transaction')
        equipmentGate()
        check(false)
        transaction.apply()
        applied = true
      },
      rollback: () => {
        if (!applied) {
          finished = true
          return
        }
        equipmentGate()
        check(true)
        transaction.rollback()
        applied = false
        finished = true
      },
    }
    equipmentWork = {
      social: new EquipmentWeakRef(this),
      before: beforeFlags,
      after: flags,
      phase: () => (applied ? 'applied' : finished ? 'undone' : 'prepared'),
      checkEquipment,
    }
    equipmentApply(equipmentWeakSet, equipmentFlagWrites, [participant, equipmentWork])
    return participant
  }
  leaderId(id: string, script?: ScriptTransactionDraft): string | null {
    if (script === undefined) return this.party.leaderId(id)
    return script.guard(() => {
      if (!this.scriptEngine) unsupported('candidate party read requires its bound script engine')
      this.scriptEngine.assertDraft(script)
      return this.draft(this.options.player, script).leaderId(id)
    })
  }
  /**45DE50/4EFFC0's reached equal-null NPC_LEADER write. The native offline
   * setter changes no relation here; still acquire the real Party/Source
   * reference and retain its lifetime through the transaction. */
  stageNativeDeathLeader(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    script: ScriptTransactionDraft,
  ): void {
    const claim = (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalNpcDeathLeaderClaim(world, this, actor, script)
    const role = this.#readImpactRole()
    if (role.world.deref() !== world || role.actor !== actor || claim.previousLeader !== null || !this.#planningEngine)
      unsupported('actual equal-null NPC death leader writer required')
    const cap = this.captureCombatLinks(
      {
        map: this.options.map,
        player: this.options.player,
        catalog: this.options.catalog,
        engine: this.#planningEngine,
      },
      script,
      actor.sourcePath,
    )
    let open = true
    const close = () => {
      if (open) {
        open = false
        this.disposePlanningLeader(cap)
      }
    }
    try {
      const read = () => {
        if (!open) unsupported('NPC death leader write expired')
        const value = this.readCombatLinks(cap, script)
        if (value.leaderId !== null) unsupported('changed native NPC death leader needs its complete Party transition')
        return value
      }
      read()
      script.enlist({
        preflightApply: () => {
          read()
        },
        apply() {},
        rollback: close,
        publish: close,
        discard: close,
      })
    } catch (error) {
      close()
      throw error
    }
  }
  pcLeaderId(id: string, script?: ScriptTransactionDraft): string | null {
    if (script === undefined) return this.party.pcLeaderId(id)
    return script.guard(() => {
      if (!this.scriptEngine) unsupported('candidate party read requires its bound script engine')
      this.scriptEngine.assertDraft(script)
      const pending = this.draft(this.options.player, script)
      if (typeof pending.pcLeaderId !== 'function') unsupported('candidate ultimate leader capability is unavailable')
      return pending.pcLeaderId(id)
    })
  }
  /** Native key sharing walks direct membership itself. Do not substitute the
   * dialogue's flattened follower facts or filter Off, life, map or distance.
   * A candidate read joins the one cached social draft so its party generation
   * remains guarded through commit, even when no social write preceded it. */
  activeFollowers(id: string, script?: ScriptTransactionDraft): readonly string[] {
    if (script === undefined) return this.party.activeFollowers(id)
    if (!script || typeof script.guard !== 'function') unsupported('candidate followers require an actual script draft')
    return script.guard(() => {
      if (!this.scriptEngine) unsupported('candidate followers require its bound script engine')
      this.scriptEngine.assertDraft(script)
      const pending = this.draft(this.options.player, script)
      if (typeof pending.activeFollowers !== 'function')
        unsupported('candidate direct follower capability is unavailable')
      return pending.activeFollowers(id)
    })
  }
  /** This source profile has no PC flag writer. Prove the original final
   * ItemStolen branch is a no-op instead of clearing an unowned flag ledger. */
  assertPcItemStolenNoop(): void {
    const source = this.validatePlayer(),
      flags = this.options.player.critter?.flags
    if (
      originalSocialInt(source, 'CRITTER_FLAGS') !== 0 ||
      originalSocialInt(source, 'CRITTER_FLAGS2') !== 0 ||
      !flags ||
      [...flags].length !== 0
    )
      unsupported('merchant opening requires unchanged zero PC critter flags')
  }
  assertStockRefreshBindings(catalog: OriginalSocialCatalog, map: AuthorityMap, player: AuthorityEntity): void {
    if (this.options.catalog !== catalog || this.options.map !== map || this.options.player !== player)
      unsupported('stock refresh belongs to another social world')
    this.validatePlayer()
    for (const id of this.entities.keys()) this.entity(id)
  }
  readFlags(id: string, script?: ScriptTransactionDraft): Readonly<{ npcFlags: number; critterFlags2: number }> {
    return this.#readFlags(id, script)
  }
  #readFlags(id: string, script?: ScriptTransactionDraft): Readonly<{ npcFlags: number; critterFlags2: number }> {
    const entity = socialEquipmentEntity.call(this, id),
      live = this.flags.find(row => row.id === id)
    if (!live || !entity.npc?.flags || !entity.critter?.flags) unsupported('unregistered NPC flags')
    for (const [bit, name] of npcBits)
      if (entity.npc.flags.has(name) !== !!(live.npcFlags & bit))
        unsupported('NPC flag ledger/physical projection changed')
    for (const [bit, name] of critterBits)
      if (entity.critter.flags.has(name) !== !!(live.critterFlags2 & bit))
        unsupported('critter flag ledger/physical projection changed')
    const pending = script && this.pendingFlags.get(script),
      row = (pending?.flags ?? this.flags).find(row => row.id === id)
    if (!row) unsupported('unregistered NPC flag candidate')
    return Object.freeze({ npcFlags: row.npcFlags, critterFlags2: row.critterFlags2 })
  }
  /** Private Source roles are minted by the actual ready equipment service,
   * never by a catalog row, actor id, generated merchant or supplied flag map. */
  enrollNpcEquipment(owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected): void {
    void this.#equipmentRoles
    const expected = equipmentExpected(supplied),
      view = equipmentEnrollment(owner, expected)
    if (
      this.options !== this.#planningOptions ||
      this.scriptEngine !== this.#planningEngine ||
      this.flags !== this.fixed.flags ||
      view.social !== this ||
      view.root.map !== this.#planningOptions.map ||
      view.root.player !== this.#planningOptions.player ||
      view.root.catalog !== this.#planningOptions.catalog ||
      view.root.scripts.engine !== this.#planningEngine ||
      equipmentApply(equipmentMapHas, this.#equipmentRoles, [expected.actor.sourcePath]) ||
      equipmentApply(equipmentMapSize, this.#equipmentRoles, []) >= 128 ||
      equipmentApply(socialEquipmentEntity, this, [expected.actor.sourcePath]) !== expected.actor ||
      this.generated.has(expected.actor.sourcePath)
    )
      unsupported('foreign duplicate or late Source equipment Social enrollment')
    const word = expected.metadata.actorSource.fields.NPC_FLAGS
    if (!u32(word)) unsupported('native Source NPC flag word required')
    const current = equipmentApply(socialEquipmentReadFlags, this, [expected.actor.sourcePath]) as SocialFlags
    if (current.npcFlags !== word) unsupported('initial Source equipment flags differ')
    const closing = equipmentEnrollment(owner, expected)
    if (closing.social !== this || closing.root !== view.root || closing.owners !== view.owners)
      unsupported('equipment Social enrollment changed during providers')
    const next = new EquipmentMap<string, EquipmentRole>()
    equipmentApply(equipmentMapEach, this.#equipmentRoles, [
      (value: EquipmentRole, key: string) => equipmentApply(equipmentMapSet, next, [key, value]),
    ])
    equipmentApply(equipmentMapSet, next, [
      expected.actor.sourcePath,
      equipmentFreeze({ owner: new EquipmentWeakRef(owner), expected }),
    ])
    this.#equipmentRoles = next
  }
  #equipmentRole(
    owner: AuthorityOriginalNpcEquipment,
    supplied: AuthorityOriginalNpcEquipmentExpected,
    restoring = false,
  ): EquipmentRole {
    const expected = equipmentExpected(supplied),
      role = equipmentApply(equipmentMapGet, this.#equipmentRoles, [expected.actor.sourcePath]) as
        | EquipmentRole
        | undefined
    if (
      !role ||
      equipmentApply(equipmentDeref, role.owner, []) !== owner ||
      role.expected.root !== expected.root ||
      role.expected.actor !== expected.actor ||
      role.expected.metadata !== expected.metadata ||
      this.options !== this.#planningOptions ||
      this.scriptEngine !== this.#planningEngine
    )
      unsupported('foreign or expired Source equipment Social role')
    if (!restoring) {
      const view = equipmentEnrollment(owner, expected)
      if (view.social !== this || view.root.scripts.engine !== this.#planningEngine)
        unsupported('Source equipment Social owner replaced')
    }
    return role
  }
  #equipmentAt(id: string): EquipmentRole | undefined {
    const role = equipmentApply(equipmentMapGet, this.#equipmentRoles, [id]) as EquipmentRole | undefined
    if (role) {
      const owner = equipmentApply(equipmentDeref, role.owner, []) as AuthorityOriginalNpcEquipment | undefined
      if (!owner) unsupported('Source equipment Social owner expired')
      this.#equipmentRole(owner, role.expected)
    }
    return role
  }
  readNpcEquipmentFlags(
    owner: AuthorityOriginalNpcEquipment,
    supplied: AuthorityOriginalNpcEquipmentExpected,
    restoring?: EquipmentSocialFlagPhase,
  ): Readonly<{ npcFlags: number; critterFlags2: number }> {
    const expected = equipmentExpected(supplied)
    restoring = restoring === undefined ? undefined : equipmentRestoring(restoring)
    this.#equipmentRole(owner, expected, !!restoring)
    if (restoring) readOriginalSocialNpcEquipmentRestore(this, restoring.proof, restoring.context, restoring.phase)
    const current = equipmentApply(socialEquipmentReadFlags, this, [expected.actor.sourcePath]) as Readonly<{
        npcFlags: number
        critterFlags2: number
      }>,
      source = expected.metadata.actorSource.fields.NPC_FLAGS
    this.#equipmentRole(owner, expected, !!restoring)
    if (restoring) readOriginalSocialNpcEquipmentRestore(this, restoring.proof, restoring.context, restoring.phase)
    if (
      !u32(source) ||
      ((current.npcFlags ^ source) & ~this.#sourceNpcMask(expected.actor.sourcePath, !!restoring)) !== 0
    )
      unsupported('Source equipment flags changed outside native maintenance bits')
    return current
  }
  readNpcEquipmentDraftFlags(
    owner: AuthorityOriginalNpcEquipment,
    supplied: AuthorityOriginalNpcEquipmentExpected,
    script: ScriptTransactionDraft,
  ): Readonly<{ npcFlags: number; critterFlags2: number }> {
    const expected = equipmentExpected(supplied)
    this.#equipmentRole(owner, expected)
    const engine = this.#planningEngine
    if (!engine) unsupported('Source equipment flags require the actual Script engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    return script.guard(() => {
      this.#equipmentRole(owner, expected)
      const result = equipmentApply(socialEquipmentReadFlags, this, [expected.actor.sourcePath, script]) as Readonly<{
          npcFlags: number
          critterFlags2: number
        }>,
        source = expected.metadata.actorSource.fields.NPC_FLAGS
      this.#equipmentRole(owner, expected)
      if (!u32(source) || ((result.npcFlags ^ source) & ~this.#sourceNpcMask(expected.actor.sourcePath)) !== 0)
        unsupported('Source equipment candidate flags changed outside maintenance bits')
      return result
    })
  }
  stageNpcEquipmentFlags(
    owner: AuthorityOriginalNpcEquipment,
    supplied: AuthorityOriginalNpcEquipmentExpected,
    before: number,
    after: number,
    script: ScriptTransactionDraft,
  ): void {
    const expected = equipmentExpected(supplied)
    this.#equipmentRole(owner, expected)
    const engine = this.#planningEngine
    if (!engine) unsupported('Source equipment flags require the actual Script engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    script.guard(() => {
      this.#equipmentRole(owner, expected)
      if (!u32(before) || !u32(after) || ((before ^ after) & ~0xc0) !== 0)
        unsupported('unreviewed Source equipment NPC flag delta')
      equipmentApply(socialEquipmentReadFlags, this, [expected.actor.sourcePath, script])
      this.#equipmentRole(owner, expected)
      const row = (equipmentApply(socialEquipmentFlagCandidate, this, [script]) as PendingFlags).flags.find(
        row => row.id === expected.actor.sourcePath,
      )
      if (!row || row.npcFlags !== before) unsupported('superseded Source equipment NPC flag delta')
      row.npcFlags = after
    })
  }
  enrollNpcAgenda(owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected): void {
    void this.#agendaRoles
    const expected = agendaExpected(supplied),
      view = agendaEnrollment(owner, expected)
    if (
      this.options !== this.#planningOptions ||
      this.scriptEngine !== this.#planningEngine ||
      this.flags !== this.fixed.flags ||
      view.social !== this ||
      view.actor !== expected.actor ||
      view.metadata !== expected.metadata ||
      view.root.map !== this.#planningOptions.map ||
      view.root.player !== this.#planningOptions.player ||
      view.root.catalog !== this.#planningOptions.catalog ||
      view.root.scripts.engine !== this.#planningEngine ||
      equipmentApply(equipmentMapHas, this.#agendaRoles, [expected.actor.sourcePath]) ||
      equipmentApply(equipmentMapSize, this.#agendaRoles, []) >= 128 ||
      equipmentApply(socialEquipmentEntity, this, [expected.actor.sourcePath]) !== expected.actor ||
      this.generated.has(expected.actor.sourcePath)
    )
      unsupported('foreign duplicate or late Source agenda Social enrollment')
    this.#equipmentRole(view.equipment, expected)
    const source = expected.metadata.actorSource.fields.NPC_FLAGS,
      current = equipmentApply(socialEquipmentReadFlags, this, [expected.actor.sourcePath]) as SocialFlags
    if (!u32(source) || current.npcFlags !== source) unsupported('initial Source agenda flags differ')
    const closing = agendaEnrollment(owner, expected)
    if (
      closing.social !== this ||
      closing.root !== view.root ||
      closing.owners !== view.owners ||
      closing.equipment !== view.equipment ||
      closing.actorMetadata !== view.actorMetadata
    )
      unsupported('agenda Social enrollment changed during providers')
    const next = new EquipmentMap<string, AgendaRole>()
    equipmentApply(equipmentMapEach, this.#agendaRoles, [
      (value: AgendaRole, key: string) => equipmentApply(equipmentMapSet, next, [key, value]),
    ])
    equipmentApply(equipmentMapSet, next, [
      expected.actor.sourcePath,
      equipmentFreeze({ owner: new EquipmentWeakRef(owner), expected }),
    ])
    this.#agendaRoles = next
  }
  #agendaRole(
    owner: AuthorityOriginalNpcAgenda,
    supplied: AuthorityOriginalNpcAgendaExpected,
    restoring = false,
  ): AgendaRole {
    const expected = agendaExpected(supplied),
      role = equipmentApply(equipmentMapGet, this.#agendaRoles, [expected.actor.sourcePath]) as AgendaRole | undefined
    if (
      !role ||
      equipmentApply(equipmentDeref, role.owner, []) !== owner ||
      role.expected.root !== expected.root ||
      role.expected.actor !== expected.actor ||
      role.expected.metadata !== expected.metadata ||
      this.options !== this.#planningOptions ||
      this.scriptEngine !== this.#planningEngine
    )
      unsupported('foreign or expired Source agenda Social role')
    if (!restoring) {
      const view = agendaEnrollment(owner, expected)
      if (
        view.social !== this ||
        view.actor !== expected.actor ||
        view.metadata !== expected.metadata ||
        view.root.scripts.engine !== this.#planningEngine
      )
        unsupported('Source agenda Social owner replaced')
      this.#equipmentRole(view.equipment, expected)
    }
    return role
  }
  #agendaAt(id: string, restoring = false): AgendaRole | undefined {
    const role = equipmentApply(equipmentMapGet, this.#agendaRoles, [id]) as AgendaRole | undefined
    if (role) {
      const owner = equipmentApply(equipmentDeref, role.owner, []) as AuthorityOriginalNpcAgenda | undefined
      if (!owner) unsupported('Source agenda Social owner expired')
      this.#agendaRole(owner, role.expected, restoring)
    }
    return role
  }
  bindNpcWitnessWorld(world: AuthorityOriginalSpellWorld): void {
    if (this.#witnessDomain || this.options !== this.#planningOptions || this.scriptEngine !== this.#planningEngine)
      unsupported('cold Source witness domain required')
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityNpcWitnessSocialBindings,
      b = read(world, this)
    if (
      b.map !== this.#planningOptions.map ||
      b.player !== this.#planningOptions.player ||
      b.catalog !== this.#planningOptions.catalog ||
      b.engine !== this.#planningEngine
    )
      unsupported('foreign Source witness domain')
    const actors = new Map<string, { actor: AuthorityEntity; sourceFlags: number }>()
    for (const [id, identity] of this.fixed.identities) {
      if (
        identity.type !== 'Npc' ||
        identity.entity.map !== b.map ||
        id !== identity.sourcePath ||
        this.generated.has(id) ||
        this.sourceById.get(id) !== id
      )
        continue
      const source = originalSocialActor(b.catalog, id)
      if (source.role !== 'source' || source.type !== 'Npc' || source.prototype !== identity.prototype) continue
      const actor = socialEquipmentEntity.call(this, id),
        sourceFlags = originalSocialInt(source, 'NPC_FLAGS') >>> 0
      if (this.#readFlags(id).npcFlags !== sourceFlags) unsupported('initial witness flags differ from Source')
      actors.set(id, { actor, sourceFlags })
    }
    this.#witnessDomain = { world: new WeakRef(world), actors }
  }
  #witnessRole(id: string): { actor: AuthorityEntity; sourceFlags: number } | null {
    const domain = this.#witnessDomain
    if (!domain) return null
    const role = domain.actors.get(id)
    if (!role) return null
    const world = domain.world.deref()
    if (!world) unsupported('Source witness World expired')
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityNpcWitnessSocialBindings,
      b = read(world, this)
    if (
      b.map !== this.#planningOptions.map ||
      b.player !== this.#planningOptions.player ||
      b.catalog !== this.#planningOptions.catalog ||
      b.engine !== this.#planningEngine ||
      socialEquipmentEntity.call(this, id) !== role.actor
    )
      unsupported('Source witness domain changed')
    return role
  }
  stageNpcWitnessFlags(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    script: ScriptTransactionDraft,
  ): void {
    const domain = this.#witnessDomain
    if (!domain || domain.world.deref() !== world || !this.#planningEngine)
      unsupported('actual Source witness flag owner required')
    const read = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
        .readAuthorityNpcWitnessFlagClaim,
      claim = read(world, this, actor, script),
      role = this.#witnessRole(actor.sourcePath)
    if (role?.actor !== actor) unsupported('actual Source witness actor required')
    equipmentApply(equipmentAssertDraft, this.#planningEngine, [script])
    const before = this.#readFlags(actor.sourcePath, script).npcFlags
    const operation = 'operation' in claim ? claim.operation : undefined,
      clearMask =
        operation === 'clear-override'
          ? 0x800
          : operation === 'tactical-throw'
            ? 0x40000000
            : operation === 'equipment-all'
              ? 0xc0
              : operation === 'equipment-weapon'
                ? 0x80
                : operation === 'retreat-clear'
                  ? 0x10000000
                  : null,
      permitted =
        operation === 'retreat-start'
          ? claim.after === (before | 0x50000000) >>> 0
          : clearMask !== null
            ? claim.after === (before & ~clearMask) >>> 0
            : [
                (before | 0x40000041) >>> 0,
                (before & 0xefffffff) >>> 0,
                (before & 0xfffffffe) >>> 0,
                ((before & 0xfffffffe) | 0x1000000) >>> 0,
              ].includes(claim.after)
    if (!u32(claim.before) || !u32(claim.after) || claim.before !== before || !permitted)
      unsupported('exact active witness combat-mode flag operation required')
    if (before === claim.after) return
    const row = this.flagCandidate(script).flags.find(row => row.id === actor.sourcePath)
    if (!row || row.npcFlags !== before) unsupported('witness flag candidate changed')
    row.npcFlags = claim.after
  }
  #sourceNpcMask(id: string, restoring = false): number {
    const equipment = equipmentApply(equipmentMapGet, this.#equipmentRoles, [id]) as EquipmentRole | undefined
    if (equipment) {
      const owner = equipmentApply(equipmentDeref, equipment.owner, []) as AuthorityOriginalNpcEquipment | undefined
      if (!owner) unsupported('Source equipment Social owner expired')
      this.#equipmentRole(owner, equipment.expected, restoring)
    }
    const witness = this.#witnessRole(id),
      impact = this.#impactRole?.actor.sourcePath === id ? this.#impactRole : null
    if (impact) this.#readImpactRole()
    // Native5 owns reaction flags as well as clear800. Initially clear800
    // still cannot be set by a checkpoint; other roles keep their old masks.
    const nativeEquipment = this.#nativeEquipmentRole?.actor.sourcePath === id ? this.#readNativeEquipmentRole() : null
    return (
      (equipment || nativeEquipment ? 0xc0 : 0) |
      (this.#agendaAt(id, restoring) ? 0x200 : 0) |
      (impact ? (impact.sourceFlags & 0x880) | 0x51000041 : 0) |
      (witness ? (witness.sourceFlags & 0x880) | 0x51000041 : 0)
    )
  }
  /** Separate initial Source declaration for the Native actor. This grants
   * only the original equipment dirty-bit clear, not a second inventory writer. */
  bindNativeEquipmentWorld(world: AuthorityOriginalSpellWorld): void {
    if (
      this.#nativeEquipmentRole ||
      this.flags !== this.fixed.flags ||
      this.options !== this.#planningOptions ||
      this.scriptEngine !== this.#planningEngine
    )
      unsupported('cold Native equipment Social role required')
    const row = nativeEquipmentWorldRoutes().enrollment(world, this)
    if (
      this.entity(row.actor.sourcePath) !== row.actor ||
      !u32(row.sourceFlags) ||
      this.#readFlags(row.actor.sourcePath).npcFlags !== row.sourceFlags
    )
      unsupported('initial Native equipment flags differ')
    this.#nativeEquipmentRole = {
      world: new WeakRef(world),
      actor: row.actor,
      metadata: row.metadata,
      sourceFlags: row.sourceFlags,
    }
  }
  #readNativeEquipmentRole(): NpcImpactSocialRole {
    const role = this.#nativeEquipmentRole,
      world = role?.world.deref()
    if (!role || !world || this.options !== this.#planningOptions || this.scriptEngine !== this.#planningEngine)
      unsupported('Native equipment Social role expired')
    const row = nativeEquipmentWorldRoutes().enrollment(world, this)
    if (
      row.actor !== role.actor ||
      row.metadata !== role.metadata ||
      row.sourceFlags !== role.sourceFlags ||
      this.entity(role.actor.sourcePath) !== role.actor
    )
      unsupported('Native equipment Source role changed')
    return role
  }
  readNativeEquipmentFlags(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    script?: ScriptTransactionDraft,
  ): number {
    const role = this.#readNativeEquipmentRole()
    if (role.world.deref() !== world || role.actor !== actor || !this.#planningEngine)
      unsupported('foreign Native equipment flag reader')
    if (script) equipmentApply(equipmentAssertDraft, this.#planningEngine, [script])
    const value = this.#readFlags(actor.sourcePath, script).npcFlags,
      raw = createAuthorityRawPlanningData()
    try {
      const physical = readAuthorityRawPlanningFlags(
          raw,
          planningField(raw, planningField(raw, actor, 'npc'), 'flags'),
          impactNpcFlagNames,
        ),
        committed = this.flags.find(row => row.id === actor.sourcePath)
      if (!committed || physical !== committed.npcFlags)
        unsupported('Native equipment physical flags differ from committed Social state')
      assertAuthorityRawPlanningData(raw)
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
    const allowed = (this.targets.has(actor.sourcePath) ? NPC_MUTABLE : 0) | this.#sourceNpcMask(actor.sourcePath)
    if (((value ^ role.sourceFlags) & ~allowed) !== 0)
      unsupported('Native equipment flags changed outside enrolled bits')
    return value
  }
  stageNativeEquipmentFlags(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    script: ScriptTransactionDraft,
  ): void {
    const before = socialNativeEquipmentRead.call(this, world, actor, script),
      claim = nativeEquipmentWorldRoutes().claim(world, this, actor, script)
    if (
      !u32(claim.before) ||
      !u32(claim.after) ||
      claim.before !== before ||
      claim.after !== (before & ~(claim.kind === 'all' ? 0xc0 : 0x80)) >>> 0
    )
      unsupported('exact Native equipment flag clear required')
    if (claim.after === before) return
    const row = this.flagCandidate(script).flags.find(row => row.id === actor.sourcePath)
    if (!row || row.npcFlags !== before) unsupported('Native equipment flag candidate superseded')
    row.npcFlags = claim.after
  }
  /** Only a real Native World can enroll its separately declared Source
   * target. Its exact impact/combat operations own the reaction flag bits;
   * dialogue and generator roles stay separate. */
  bindNpcImpactWorld(world: AuthorityOriginalSpellWorld): void {
    if (
      this.#impactRole ||
      this.flags !== this.fixed.flags ||
      this.options !== this.#planningOptions ||
      this.scriptEngine !== this.#planningEngine
    )
      unsupported('cold unbound NPC impact Social role required')
    const row = impactWorldRoutes().enrollment(world, this)
    if (!row) return
    if (
      this.entity(row.actor.sourcePath) !== row.actor ||
      !u32(row.sourceFlags) ||
      this.#readFlags(row.actor.sourcePath).npcFlags !== row.sourceFlags
    )
      unsupported('initial NPC impact flags differ from captured Source')
    this.#impactRole = {
      world: new WeakRef(world),
      actor: row.actor,
      metadata: row.metadata,
      sourceFlags: row.sourceFlags,
    }
  }
  #readImpactRole(): NpcImpactSocialRole {
    const role = this.#impactRole,
      world = role?.world.deref()
    if (!role || !world || this.options !== this.#planningOptions || this.scriptEngine !== this.#planningEngine)
      unsupported('NPC impact Social role expired')
    const row = impactWorldRoutes().enrollment(world, this)
    if (
      !row ||
      row.actor !== role.actor ||
      row.metadata !== role.metadata ||
      row.sourceFlags !== role.sourceFlags ||
      this.entity(role.actor.sourcePath) !== role.actor
    )
      unsupported('NPC impact Source role changed')
    return role
  }
  readNpcImpactFlags(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    script?: ScriptTransactionDraft,
  ): number {
    const role = this.#readImpactRole()
    if (role.world.deref() !== world || role.actor !== actor || !this.#planningEngine)
      unsupported('foreign NPC impact flag reader')
    if (script) equipmentApply(equipmentAssertDraft, this.#planningEngine, [script])
    const value = this.#readFlags(actor.sourcePath, script).npcFlags
    const raw = createAuthorityRawPlanningData()
    try {
      const physical = readAuthorityRawPlanningFlags(
          raw,
          planningField(raw, planningField(raw, actor, 'npc'), 'flags'),
          impactNpcFlagNames,
        ),
        committed = this.flags.find(row => row.id === actor.sourcePath)
      if (!committed || physical !== committed.npcFlags)
        unsupported('NPC impact physical flag word differs from committed Social owner')
      assertAuthorityRawPlanningData(raw)
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
    const allowed = (this.targets.has(actor.sourcePath) ? NPC_MUTABLE : 0) | this.#sourceNpcMask(actor.sourcePath)
    if (((value ^ role.sourceFlags) & ~allowed) !== 0) unsupported('NPC impact flags changed outside enrolled bits')
    return value
  }
  stageNpcImpactFlags(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    script: ScriptTransactionDraft,
  ): void {
    const before = socialImpactRead.call(this, world, actor, script),
      claim = impactWorldRoutes().claim(world, this, actor, script)
    const allowed =
      claim.operation === 'clear-override'
        ? claim.after === (before & 0xfffff7ff) >>> 0
        : claim.operation === 'equipment-all'
          ? claim.after === (before & ~0xc0) >>> 0
          : claim.operation === 'equipment-weapon'
            ? claim.after === (before & ~0x80) >>> 0
            : claim.operation === 'tactical-throw'
              ? claim.after === (before & 0xbfffffff) >>> 0
              : claim.operation === 'combat-mode' &&
                [
                  (before | 0x40000041) >>> 0,
                  (before & 0xefffffff) >>> 0,
                  (before & 0xfffffffe) >>> 0,
                  ((before & 0xfffffffe) | 0x1000000) >>> 0,
                ].includes(claim.after)
    if (!u32(claim.before) || !u32(claim.after) || claim.before !== before || !allowed)
      unsupported('exact active original NPC flag operation required')
    // Native writes an unchanged word too. Avoid allocating a replacement
    // candidate when its value is equal, while retaining the actual claim.
    if (claim.after === before) return
    const row = this.flagCandidate(script).flags.find(row => row.id === actor.sourcePath)
    if (!row || row.npcFlags !== before) unsupported('NPC impact flag candidate superseded')
    row.npcFlags = claim.after
  }
  readNpcAgendaFlags(
    owner: AuthorityOriginalNpcAgenda,
    supplied: AuthorityOriginalNpcAgendaExpected,
    restoring?: AgendaSocialFlagPhase,
  ): Readonly<{ npcFlags: number; critterFlags2: number }> {
    const expected = agendaExpected(supplied)
    restoring = restoring === undefined ? undefined : agendaRestoring(restoring)
    this.#agendaRole(owner, expected, !!restoring)
    if (restoring) readOriginalSocialNpcAgendaRestore(this, restoring.proof, restoring.context, restoring.phase)
    const current = equipmentApply(socialEquipmentReadFlags, this, [expected.actor.sourcePath]) as Readonly<{
        npcFlags: number
        critterFlags2: number
      }>,
      source = expected.metadata.actorSource.fields.NPC_FLAGS
    this.#agendaRole(owner, expected, !!restoring)
    if (restoring) readOriginalSocialNpcAgendaRestore(this, restoring.proof, restoring.context, restoring.phase)
    if (
      !u32(source) ||
      ((current.npcFlags ^ source) & ~this.#sourceNpcMask(expected.actor.sourcePath, !!restoring)) !== 0
    )
      unsupported('Source agenda flags changed outside enrolled native bits')
    return current
  }
  readNpcAgendaDraftFlags(
    owner: AuthorityOriginalNpcAgenda,
    supplied: AuthorityOriginalNpcAgendaExpected,
    script: ScriptTransactionDraft,
  ): Readonly<{ npcFlags: number; critterFlags2: number }> {
    const expected = agendaExpected(supplied)
    this.#agendaRole(owner, expected)
    const engine = this.#planningEngine
    if (!engine) unsupported('Source agenda flags require the actual Script engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    return script.guard(() => {
      this.#agendaRole(owner, expected)
      const result = equipmentApply(socialEquipmentReadFlags, this, [expected.actor.sourcePath, script]) as Readonly<{
          npcFlags: number
          critterFlags2: number
        }>,
        source = expected.metadata.actorSource.fields.NPC_FLAGS
      this.#agendaRole(owner, expected)
      if (!u32(source) || ((result.npcFlags ^ source) & ~this.#sourceNpcMask(expected.actor.sourcePath)) !== 0)
        unsupported('Source agenda candidate flags changed outside enrolled native bits')
      return result
    })
  }
  stageNpcAgendaFlags(
    owner: AuthorityOriginalNpcAgenda,
    supplied: AuthorityOriginalNpcAgendaExpected,
    before: number,
    after: number,
    script: ScriptTransactionDraft,
  ): void {
    const expected = agendaExpected(supplied)
    this.#agendaRole(owner, expected)
    const engine = this.#planningEngine
    if (!engine) unsupported('Source agenda flags require the actual Script engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    script.guard(() => {
      this.#agendaRole(owner, expected)
      if (!u32(before) || !u32(after) || ((before ^ after) & ~0x200) !== 0)
        unsupported('unreviewed Source agenda NPC flag delta')
      equipmentApply(socialEquipmentReadFlags, this, [expected.actor.sourcePath, script])
      this.#agendaRole(owner, expected)
      const row = (equipmentApply(socialEquipmentFlagCandidate, this, [script]) as PendingFlags).flags.find(
        row => row.id === expected.actor.sourcePath,
      )
      if (!row || row.npcFlags !== before) unsupported('superseded Source agenda NPC flag delta')
      row.npcFlags = after
    })
  }
  #equipmentRestoreResult<T extends { party: PartySnapshot; participants: readonly PreparedScriptParticipant[] }>(
    result: T,
    participant: PreparedScriptParticipant,
  ): T & Readonly<{ equipmentFlags?: OriginalSocialNpcEquipmentRestore }> {
    const needsEquipment = equipmentApply(equipmentMapSize, this.#equipmentRoles, []) > 0,
      needsAgenda = equipmentApply(equipmentMapSize, this.#agendaRoles, []) > 0
    if (!needsEquipment && !needsAgenda) return result
    equipmentApply(equipmentMapEach, this.#equipmentRoles, [
      (_role: EquipmentRole, id: string) => this.#equipmentAt(id),
    ])
    equipmentApply(equipmentMapEach, this.#agendaRoles, [(_role: AgendaRole, id: string) => this.#agendaAt(id)])
    const child = equipmentApply(equipmentWeakGet, equipmentRestoreChildren, [participant]) as
        | WeakRef<PreparedScriptParticipant>
        | undefined,
      flagWriter = child
        ? (equipmentApply(equipmentDeref, child, []) as PreparedScriptParticipant | undefined)
        : participant,
      work =
        flagWriter &&
        (equipmentApply(equipmentWeakGet, equipmentFlagWrites, [flagWriter]) as EquipmentFlagWrites | undefined)
    if (!flagWriter || !work || equipmentApply(equipmentDeref, work.social, []) !== this || work.phase() !== 'prepared')
      unsupported('actual prepared Social equipment flag writes required')
    const proof: OriginalSocialNpcEquipmentRestore = equipmentFreeze({
      profile: 'original-social-npc-equipment-flags-restore-v1',
      version: 1,
    })
    equipmentApply(equipmentWeakSet, equipmentRestores, [
      proof,
      {
        social: new EquipmentWeakRef(this),
        participant: new EquipmentWeakRef(flagWriter),
        needsEquipment,
        needsAgenda,
      },
    ])
    work.restore = new EquipmentWeakRef(proof)
    return { ...result, equipmentFlags: proof }
  }
  stageNativeAiFlags(id: string, before: number, after: number, script: ScriptTransactionDraft): void {
    if (
      !this.generated.has(id) ||
      this.generatedActive.get(id) !== true ||
      !u32(before) ||
      !u32(after) ||
      ((before ^ after) & ~0x2c0) !== 0
    )
      unsupported('unreviewed native NPC flag delta')
    this.readFlags(id, script)
    const row = this.flagCandidate(script).flags.find(row => row.id === id)
    if (!row || row.npcFlags !== before) unsupported('superseded native NPC flag delta')
    row.npcFlags = after
  }
  generatedNpcReaction(id: string): number {
    if (!this.generated.has(id) || this.generatedActive.get(id) !== true)
      unsupported('inactive or unregistered generated reaction')
    this.entity(id)
    return this.reaction.reaction(id, this.options.player.id, this.reactionFacts(id))
  }
  /** Read-only reaction for a new retained generator copy. These copies cannot
   * yet acquire dialogue/reaction memory: source arrays must be null and the
   * caller must review the current copy lineage. Register a real reaction
   * ledger before extending this API to conversations or memory writes. */
  unmetGeneratedNpcReaction(sourcePath: string, id: string, reviewLineage: () => boolean): number {
    if (id === sourcePath || this.entities.has(id) || typeof reviewLineage !== 'function' || reviewLineage() !== true)
      unsupported('unreviewed new generated reaction identity')
    const merchant = reviewOriginalGaylin(this.options.catalog, sourcePath),
      source = originalSocialActor(this.options.catalog, sourcePath)
    const view = originalSocialActorView(this.options.catalog, sourcePath),
      pc = this.pcStats()
    if (
      view.controller.kind !== 'not-mind-controlled' ||
      view.flags.spell !== 0 ||
      pc[27] !== 0 ||
      merchant.stats[27] !== 2 ||
      originalSocialArray(source, 'NPC_SHIT_LIST_IDX', 24) !== null ||
      originalSocialArray(source, 'NPC_REACTION_PC_IDX', 24) !== null ||
      originalSocialArray(source, 'NPC_REACTION_LEVEL_IDX') !== null ||
      originalSocialArray(source, 'NPC_REACTION_TIME_IDX') !== null
    )
      unsupported('generated reaction requires blank reviewed memory and effects')
    const reaction = new OriginalReaction([
      { id: this.options.player.id, type: 'Pc' },
      { id, type: 'Npc', baseReaction: originalSocialInt(source, 'NPC_REACTION_BASE') },
    ])
    return reaction.reaction(id, this.options.player.id, {
      effectiveBeauty: pc[3]!,
      beautyExtraordinary: pc[3]! >= 20,
      beautyReactionModifier: pc[14]!,
      pcReactionModifierEffects: 'identity',
      npcRaceIndex: 2,
      pcRaceIndex: 0,
      raceAdjustment: -10,
      reputationAdjustment: 0,
      npcAloof: false,
      npcMonstrous: false,
      hostile: false,
      mindControllerId: null,
      pcReactionEffects: 'identity',
      flags: 0,
    })
  }
  /** Bind commerce candidates to the actual world's engine. Its host must
   * call finalizeDraft; the enlisted social participant rejects an unsealed
   * candidate rather than silently dropping its writes. */
  bindScriptEngine(engine: ScriptEngine): void {
    if (
      !(engine instanceof ScriptEngine) ||
      Object.getPrototypeOf(engine) !== ScriptEngine.prototype ||
      engine.assertDraft !== ScriptEngine.prototype.assertDraft ||
      typeof engine.host?.finalizeDraft !== 'function' ||
      (this.scriptEngine && this.scriptEngine !== engine)
    )
      unsupported('social script engine binding differs')
    this.validatePlayer()
    this.scriptEngine = engine
    this.#planningEngine = engine
  }
  private commerceDraft(script: ScriptTransactionDraft): OriginalConversationWorldDraft {
    if (!script || typeof script.guard !== 'function') unsupported('candidate commerce requires an actual script draft')
    return script.guard(() => {
      if (!this.scriptEngine) unsupported('candidate commerce requires its bound script engine')
      this.scriptEngine.assertDraft(script)
      return this.draft(this.options.player, script)
    })
  }
  /** Source-derived buyer and seller inputs; this does not authorize
   * stock access, funds, a purchase, or a private trade session. */
  barterFacts(id: string, script?: ScriptTransactionDraft): OriginalMerchantBarterFacts {
    if (script !== undefined) return this.commerceDraft(script).barterFacts!(id)
    return this.readBarterFacts(id, this.reaction, undefined)
  }
  private readBarterFacts(
    id: string,
    reaction: Pick<OriginalReactionDraft, 'reaction'>,
    script?: ScriptTransactionDraft,
  ): OriginalMerchantBarterFacts {
    const merchant = this.merchants.get(id)
    if (
      !merchant ||
      !this.targets.has(id) ||
      ![0, 1, 2].includes(this.options.merchantDifficulty!) ||
      typeof this.options.originalLocalPc !== 'boolean'
    )
      unsupported('explicit reviewed merchant/difficulty/local-PC facts')
    this.entity(id)
    let currentHaggle: Readonly<{ packedWord: number; effectiveSkillLevel: number }> | undefined
    if (this.options.campaign) {
      if (!script || !this.options.campaignServices) unsupported('campaign pricing requires its active script draft')
      const packedWord = this.options.campaign.player(this.options.player.id, script).skills[9]
      if (!u32(packedWord)) unsupported('campaign packed Haggle word')
      const effectiveSkillLevel: unknown = this.options.campaignServices.effectiveBasicSkill(
        this.options.player.id,
        9,
        packedWord,
        script,
      )
      if (
        effectiveSkillLevel &&
        ['object', 'function'].includes(typeof effectiveSkillLevel) &&
        typeof Reflect.get(effectiveSkillLevel as object, 'then') === 'function'
      ) {
        void Promise.resolve(effectiveSkillLevel).catch(() => {})
        unsupported('campaign Haggle policy must finish synchronously')
      }
      if (!integer(effectiveSkillLevel) || effectiveSkillLevel < 0 || effectiveSkillLevel > 20)
        unsupported('campaign effective Haggle level')
      currentHaggle = { packedWord, effectiveSkillLevel }
    }
    return originalMerchantBuyerFacts(
      this.options.catalog,
      this.options.player.sourcePath,
      this.pcStats(script),
      {
        difficulty: this.options.merchantDifficulty!,
        isLocalPc: this.options.originalLocalPc!,
        retailPriceMultiplier: merchant.retailPriceMultiplier,
        effectiveReaction: reaction.reaction(id, this.options.player.id, this.reactionFacts(id, script)),
      },
      currentHaggle,
    )
  }
  stageTradeReaction(
    npcId: string,
    pcId: string,
    profit: number,
    script: ScriptTransactionDraft,
  ): Readonly<{ delta: number }> {
    return this.commerceDraft(script).stageTradeReaction!(npcId, pcId, profit)
  }
  isJilted(id: string) {
    return this.party.isJilted(id)
  }
  private flagCandidate(script: ScriptTransactionDraft): PendingFlags {
    let state = this.pendingFlags.get(script)
    if (state) {
      if (state.prepared) unsupported('sealed flag draft')
      return state
    }
    state = { before: this.flags, flags: this.flags.map(row => ({ ...row })) }
    this.pendingFlags.set(script, state)
    const pending = state
    script.enlist({
      apply: () => {
        if (!pending.prepared || this.flags !== pending.before) unsupported('unsealed or superseded flag draft')
        pending.prepared.apply()
      },
      preflightRollback: () => pending.prepared?.preflightRollback?.(),
      rollback: () => pending.prepared?.rollback(),
    })
    return state
  }
  /** Inventory removal and dialogue effects share one instance flag write.
   * Preparing two independent _set replacements would lose one of the bits. */
  stageNpcCheckWield(id: string, script: ScriptTransactionDraft): void {
    if (this.entity(id).base.type !== 'Npc') unsupported('CheckWield requires an NPC holder')
    const row = this.flagCandidate(script).flags.find(row => row.id === id)
    if (!row) unsupported('unregistered CheckWield holder')
    row.npcFlags = (row.npcFlags | NPC_CHECK_WIELD) >>> 0
  }
  finalizeDraft(script: ScriptTransactionDraft): void {
    this.pendingSocial.get(script)?.seal()
    const state = this.pendingFlags.get(script)
    if (!state) return
    if (state.prepared || this.flags !== state.before) unsupported('superseded flag preparation')
    state.prepared = this.prepareFlagWrites(Object.freeze(state.flags.map(row => Object.freeze({ ...row }))))
  }
  checkpointCheckWield(removedNpcHolders: ReadonlySet<string>): ReadonlyMap<string, boolean> {
    // 4AABE0 also sets CheckWield on combat entry. The enrolled Native role,
    // like equipment maintenance, owns that saved bit independently of an
    // inventory removal. Authenticate the role before excluding its actor.
    const impactId = this.#impactRole ? this.#readImpactRole().actor.sourcePath : null,
      nativeEquipmentId = this.#nativeEquipmentRole ? this.#readNativeEquipmentRole().actor.sourcePath : null
    return new Map(
      this.flags
        .filter(
          row =>
            row.id !== impactId &&
            row.id !== nativeEquipmentId &&
            !this.generated.has(row.id) &&
            !this.#equipmentAt(row.id),
        )
        .map(row => [
          row.id,
          !!(originalSocialInt(this.source(row.id), 'NPC_FLAGS') & NPC_CHECK_WIELD) || removedNpcHolders.has(row.id),
        ]),
    )
  }
  snapshot(): OriginalConversationSnapshot {
    return { version: 1, party: this.party.snapshot(), reaction: this.reaction.snapshot(), flags: this.flags }
  }
  prepareRestore(
    value: unknown,
    checkWield?: ReadonlyMap<string, boolean>,
    universe?: OriginalSocialGeneratedUniverse,
  ) {
    if (universe) {
      const prepared = this.prepareGeneratedUniverse(universe, value, checkWield)
      return this.#equipmentRestoreResult(
        { party: prepared.party, participants: [prepared] as readonly PreparedScriptParticipant[] },
        prepared,
      )
    }
    if (
      !exactKeys(value, ['version', 'party', 'reaction', 'flags']) ||
      value.version !== 1 ||
      !Array.isArray(value.flags) ||
      value.flags.length !== this.flags.length
    )
      unsupported('checkpoint shape')
    const party = this.party.prepareRestore(value.party),
      reaction = this.reaction.prepareRestore(value.reaction)
    // Unreviewed actors cannot acquire synthetic saved memberships or timers
    // which the live host has no capability to simulate on the next idle tick.
    for (const member of party.candidate.members) {
      if (
        !this.targets.has(member.id) &&
        JSON.stringify(member) !== JSON.stringify(this.initialParty.members.find(row => row.id === member.id))
      )
        unsupported('checkpoint mutates an unreviewed party actor')
      if (this.targets.has(member.id) && member.leaderId !== null && member.leaderId !== this.options.player.id)
        unsupported('checkpoint has an unreviewed follower leader')
    }
    for (const leader of party.candidate.leaders)
      if (
        leader.id !== this.options.player.id &&
        JSON.stringify(leader) !== JSON.stringify(this.initialParty.leaders.find(row => row.id === leader.id))
      )
        unsupported('checkpoint mutates an unreviewed follower list')
    for (const npc of reaction.candidate.npcs)
      if (
        !this.targets.has(npc.id) &&
        JSON.stringify(npc) !== JSON.stringify(this.initialReaction.npcs.find(row => row.id === npc.id))
      )
        unsupported('checkpoint mutates unreviewed reaction memory')

    const flags: SocialFlags[] = value.flags.map((row: unknown, index: number) => {
      const baseline = this.flags[index]!
      if (
        !exactKeys(row, ['id', 'npcFlags', 'critterFlags2']) ||
        row.id !== baseline.id ||
        !u32(row.npcFlags) ||
        !u32(row.critterFlags2) ||
        ((row.npcFlags ^ baseline.npcFlags) &
          ~(
            (this.targets.has(baseline.id) ? NPC_MUTABLE : 0) |
            (checkWield?.has(baseline.id) ? NPC_CHECK_WIELD : 0) |
            this.#sourceNpcMask(baseline.id)
          )) !==
          0 ||
        ((row.critterFlags2 ^ baseline.critterFlags2) & ~(this.targets.has(baseline.id) ? CRITTER_MUTABLE : 0)) !== 0
      )
        unsupported('checkpoint flag profile')
      if (checkWield?.has(baseline.id) && !!(row.npcFlags & NPC_CHECK_WIELD) !== checkWield.get(baseline.id))
        unsupported('checkpoint inventory/CheckWield disagreement')
      const member = party.candidate.members.find(member => member.id === row.id)!
      if (
        !!(row.npcFlags & 8) !== (member.state === 'waiting') ||
        !!(row.npcFlags & 32) !== member.jilted ||
        !!(row.npcFlags & 1024) !== member.forcedFollower
      )
        unsupported('checkpoint party/flag disagreement')
      return Object.freeze({ id: row.id as string, npcFlags: row.npcFlags, critterFlags2: row.critterFlags2 })
    })
    if (reaction.candidate.npcs.some(row => row.slots[0]!.pcId !== null))
      unsupported('checkpoint contains an unclosed private conversation')
    const writes = this.prepareFlagWrites(Object.freeze(flags))
    return this.#equipmentRestoreResult(
      { party: party.candidate, participants: [party, reaction, writes] as readonly PreparedScriptParticipant[] },
      writes,
    )
  }
  prepareGeneratedRegistration(universe: OriginalSocialGeneratedUniverse): PreparedGeneratedOriginalSocial {
    return this.prepareGeneratedUniverse(universe)
  }
  private prepareGeneratedUniverse(
    input: OriginalSocialGeneratedUniverse,
    restored?: unknown,
    checkWield?: ReadonlyMap<string, boolean>,
  ): PreparedGeneratedOriginalSocial {
    if (
      !input ||
      !Array.isArray(input.actors) ||
      input.actors.length > 1024 ||
      !socialRegistryKind(input.entityRegistry) ||
      typeof input.assertLineage !== 'function'
    )
      unsupported('generated social universe')
    const declarations = input.actors.map(row => Object.freeze({ ...row })),
      registry = this.options.map.entityManager.entities,
      candidateRegistry = input.entityRegistry,
      lineage = createGeneratedLineage(input),
      entities = new Map(this.fixed.entities),
      identities = new Map(this.fixed.identities),
      sourceById = new Map(this.fixed.sourceById),
      reviewed = new Map(this.fixed.reviewed),
      generated = new Map(this.fixed.generated),
      merchants = new Map(this.fixed.merchants),
      targets = new Set(this.fixed.targets),
      active = new Map<string, boolean>()
    const baselineFlags = [...this.fixed.flags],
      baselineParty = structuredClone(this.fixed.party) as {
        version: 1
        leaders: { id: string; followers: readonly string[] }[]
        members: PartySnapshot['members'][number][]
      },
      baselineReaction = structuredClone(this.fixed.reaction) as {
        version: 1
        npcs: OriginalReactionSnapshot['npcs'][number][]
      },
      seen = new Set<string>()
    const registryBefore = [...registry],
      registryAfter = [...candidateRegistry],
      assertions: (() => void)[] = []
    if (registryBefore.some(([id, entity]) => candidateRegistry.get(id) !== entity))
      unsupported('generated social registry replaced a retained entity')
    for (const row of declarations) {
      if (
        !exactKeys(row, ['sourcePath', 'id', 'active']) ||
        typeof row.sourcePath !== 'string' ||
        typeof row.id !== 'string' ||
        !row.id ||
        row.id.length > 256 ||
        /[\x00-\x1f\x7f]/.test(row.id) ||
        ['__proto__', 'constructor', 'prototype'].includes(row.id) ||
        row.id === row.sourcePath ||
        typeof row.active !== 'boolean' ||
        seen.has(row.id) ||
        this.fixed.sourceById.has(row.id) ||
        this.options.catalog.actors.some(actor => actor.sourcePath === row.id)
      )
        unsupported('generated social identity declaration')
      seen.add(row.id)
      const profile = reviewOriginalGaylin(this.options.catalog, row.sourcePath),
        source = originalSocialActor(this.options.catalog, row.sourcePath),
        entity = candidateRegistry.get(row.id)
      if (
        !entity ||
        entity.id !== row.id ||
        entity.sourcePath !== row.id ||
        entity.base.type !== 'Npc' ||
        entity.base.prototype !== source.prototype ||
        !entity.npc ||
        !entity.critter ||
        entity.base.flags.hasAny(['Off', 'Invulnerable']) ||
        !entity.base.flags.has('Dynamic') ||
        !entity.npc.flags?.has('Generated') ||
        entity.npc.flags.has('Generator')
      )
        unsupported('generated social copy projection')
      if (lineage(row as unknown as OriginalSocialGeneratedActor, entity) !== undefined)
        unsupported('generated social lineage must finish synchronously')
      const map = entity.map,
        identity = {
          entity,
          sourcePath: entity.sourcePath,
          base: entity.base,
          prototype: entity.base.prototype,
          type: entity.base.type,
          npc: entity.npc,
          critter: entity.critter,
          npcFlags: entity.npc.flags,
          critterFlags: entity.critter.flags,
        }
      const previous = this.identities.get(row.id)
      if (previous && (previous.entity !== entity || this.sourceById.get(row.id) !== row.sourcePath))
        unsupported('generated social retained identity changed')
      entities.set(row.id, entity)
      identities.set(row.id, identity)
      sourceById.set(row.id, row.sourcePath)
      reviewed.set(row.id, profile.stats)
      merchants.set(row.id, profile)
      generated.set(row.id, Object.freeze({ id: row.id, sourcePath: row.sourcePath, kind: 'source-generator-copy-v1' }))
      active.set(row.id, row.active)
      if (row.active) targets.add(row.id)
      baselineFlags.push(
        Object.freeze({
          id: row.id,
          npcFlags: profile.copiedNpcFlags,
          critterFlags2: originalSocialInt(source, 'CRITTER_FLAGS2') >>> 0,
        }),
      )
      baselineParty.leaders.push({ id: row.id, followers: [] })
      baselineParty.members.push({
        id: row.id,
        leaderId: null,
        state: 'unaffiliated',
        forcedFollower: false,
        jilted: false,
        waitDeadlineGameMs: null,
      })
      baselineReaction.npcs.push({
        id: row.id,
        slots: Array.from({ length: 10 }, () => ({ pcId: null, level: 0, time: 0 })),
      })
      assertions.push(() => {
        if (
          entity.id !== row.id ||
          entity.sourcePath !== identity.sourcePath ||
          entity.base !== identity.base ||
          entity.npc !== identity.npc ||
          entity.critter !== identity.critter ||
          entity.map !== map ||
          entity.base.prototype !== identity.prototype ||
          entity.base.type !== identity.type ||
          entity.npc.flags !== identity.npcFlags ||
          entity.critter.flags !== identity.critterFlags ||
          candidateRegistry.get(row.id) !== entity ||
          lineage(row as unknown as OriginalSocialGeneratedActor, entity) !== undefined
        )
          unsupported('generated social lineage changed')
      })
    }
    if ([...this.generatedActive.keys()].some(id => !seen.has(id)))
      unsupported('retained generated social actor omitted')
    baselineFlags.sort((a, b) => a.id.localeCompare(b.id))
    baselineParty.leaders.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    baselineParty.members.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    baselineReaction.npcs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    const before = this.snapshot(),
      value = restored ?? before
    if (
      !exactKeys(value, ['version', 'party', 'reaction', 'flags']) ||
      value.version !== 1 ||
      !exactKeys(value.party, ['version', 'leaders', 'members']) ||
      value.party.version !== 1 ||
      !exactKeys(value.reaction, ['version', 'npcs']) ||
      value.reaction.version !== 1
    )
      unsupported('generated social checkpoint shape')
    const expand = <T extends { readonly id: string }>(rows: unknown, baseline: readonly T[]): T[] => {
      if (!Array.isArray(rows)) unsupported('generated social checkpoint rows')
      const available = new Map<string, T>()
      for (const row of rows) {
        if (
          !row ||
          typeof row !== 'object' ||
          typeof row.id !== 'string' ||
          available.has(row.id) ||
          !baseline.some(entry => entry.id === row.id)
        )
          unsupported('unknown/duplicate generated social checkpoint row')
        available.set(row.id, row as T)
      }
      const expectedOrder = baseline.filter(row => available.has(row.id)).map(row => row.id)
      if (rows.some((row, index) => row.id !== expectedOrder[index]))
        unsupported('generated social checkpoint row order')
      return baseline.map(row => {
        const candidate = available.get(row.id),
          generatedRow = active.has(row.id),
          inactive = generatedRow && !active.get(row.id)
        if (!candidate) {
          if (!generatedRow || (!inactive && restored !== undefined))
            unsupported('missing fixed/active social checkpoint row')
          return row
        }
        if (inactive) {
          if (restored !== undefined && JSON.stringify(candidate) !== JSON.stringify(row))
            unsupported('inactive generated social memory')
          return row
        }
        return candidate
      })
    }
    const partyValue = {
        version: 1,
        leaders: expand(value.party.leaders, baselineParty.leaders),
        members: expand(value.party.members, baselineParty.members),
      },
      reactionValue = { version: 1, npcs: expand(value.reaction.npcs, baselineReaction.npcs) },
      party = this.party.prepareActorUniverse(
        declarations.map(row => ({ id: row.id, type: 'Npc' })),
        partyValue,
      ),
      reaction = this.reaction.prepareActorUniverse(
        declarations.map(row => ({
          id: row.id,
          type: 'Npc',
          baseReaction: originalSocialInt(
            originalSocialActor(this.options.catalog, row.sourcePath),
            'NPC_REACTION_BASE',
          ),
        })),
        reactionValue,
      ),
      flagsInput = expand(value.flags, baselineFlags)
    for (const member of party.candidate.members) {
      if (
        !targets.has(member.id) &&
        JSON.stringify(member) !== JSON.stringify(baselineParty.members.find(row => row.id === member.id))
      )
        unsupported('checkpoint mutates unreviewed/inactive party actor')
      if (targets.has(member.id) && member.leaderId !== null && member.leaderId !== this.options.player.id)
        unsupported('checkpoint follower leader')
    }
    for (const leader of party.candidate.leaders)
      if (
        leader.id !== this.options.player.id &&
        JSON.stringify(leader) !== JSON.stringify(baselineParty.leaders.find(row => row.id === leader.id))
      )
        unsupported('checkpoint unreviewed follower list')
    for (const npc of reaction.candidate.npcs)
      if (
        !targets.has(npc.id) &&
        JSON.stringify(npc) !== JSON.stringify(baselineReaction.npcs.find(row => row.id === npc.id))
      )
        unsupported('checkpoint unreviewed/inactive reaction')
    if (restored !== undefined && reaction.candidate.npcs.some(row => row.slots[0]!.pcId !== null))
      unsupported('checkpoint contains open private conversation')
    const flags = Object.freeze(
      flagsInput.map((row, index) => {
        const baseline = baselineFlags[index]!,
          mask =
            (targets.has(row.id) ? NPC_MUTABLE : 0) |
            (active.has(row.id) ? 0x2c0 : 0) |
            (checkWield?.has(row.id) ? 64 : 0) |
            this.#sourceNpcMask(row.id)
        if (
          !exactKeys(row, ['id', 'npcFlags', 'critterFlags2']) ||
          !u32(row.npcFlags) ||
          !u32(row.critterFlags2) ||
          ((row.npcFlags ^ baseline.npcFlags) & ~mask) !== 0 ||
          ((row.critterFlags2 ^ baseline.critterFlags2) & ~(targets.has(row.id) ? CRITTER_MUTABLE : 0)) !== 0 ||
          (checkWield?.has(row.id) && !!(row.npcFlags & 64) !== checkWield.get(row.id))
        )
          unsupported('generated social checkpoint flag profile')
        const member = party.candidate.members.find(member => member.id === row.id)!
        if (
          !!(row.npcFlags & 8) !== (member.state === 'waiting') ||
          !!(row.npcFlags & 32) !== member.jilted ||
          !!(row.npcFlags & 1024) !== member.forcedFollower
        )
          unsupported('generated social party/flag disagreement')
        return Object.freeze({ ...row })
      }),
    )
    const current = (after: boolean) => {
      const compare = (
        map: ReadonlyMap<string, AuthorityEntity>,
        entries: readonly (readonly [string, AuthorityEntity])[],
      ) => {
        const actual = [...map]
        return (
          actual.length === entries.length &&
          actual.every(
            ([id, entity], index) =>
              id === entries[index]![0] && entity === entries[index]![1] && map.get(id) === entity,
          )
        )
      }
      if (
        !compare(registry, registryBefore) ||
        !compare(candidateRegistry, registryAfter) ||
        (after
          ? this.options.map.entityManager.entities !== candidateRegistry
          : this.options.map.entityManager.entities !== registry &&
            this.options.map.entityManager.entities !== candidateRegistry)
      )
        unsupported('generated social registry was superseded')
      for (const id of this.fixed.sourceById.keys()) this.entity(id)
      assertions.forEach(check => check())
    }
    const resolve = (id: string): AuthorityEntity => {
      current(false)
      if (this.fixed.identities.has(id)) return this.entity(id)
      const entity = entities.get(id)
      if (!entity) unsupported('missing generated flag entity')
      return entity
    }
    const metadata = prepareExactWrites(
        [
          [this, 'entities', entities],
          [this, 'identities', identities],
          [this, 'reviewed', reviewed],
          [this, 'sourceById', sourceById],
          [this, 'generated', generated],
          [this, 'generatedActive', active],
          [this, 'generatedLineage', lineage],
          [this, 'merchants', merchants],
          [this, 'targets', targets],
          [this, 'initialParty', Object.freeze(baselineParty)],
          [this, 'initialReaction', Object.freeze(baselineReaction)],
        ],
        () => current(false),
        () => current(true),
      ),
      flagWrites = this.prepareFlagWrites(flags, resolve),
      steps: PreparedScriptParticipant[] = [party, reaction, metadata, flagWrites]
    let applied = 0,
      finished = false,
      published = false
    const preflightRollback = () => {
      if (published) unsupported('published generated social registration')
      if (applied === steps.length) {
        current(true)
        metadata.preflight(true)
        for (const step of [party, reaction, flagWrites]) step.preflightRollback?.()
      }
    }
    const prepared: PreparedGeneratedOriginalSocial = {
      party: party.candidate,
      candidateFlags: flags,
      apply: () => {
        if (applied || finished) unsupported('uncommitted or replayed generated social registration')
        try {
          if (this.options.map.entityManager.entities !== candidateRegistry)
            unsupported('uncommitted generated social registry')
          current(false)
          for (const step of steps) {
            step.apply()
            applied++
          }
        } catch (error) {
          while (applied) steps[--applied]!.rollback()
          finished = true
          throw error
        }
      },
      preflightRollback,
      rollback: () => {
        preflightRollback()
        while (applied) steps[--applied]!.rollback()
        finished = true
      },
      discard: () => {
        if (applied) unsupported('unreverted generated social registration')
        finished = true
      },
      publish: () => {
        if (applied !== steps.length || finished) unsupported('uncommitted generated social publication')
        preflightRollback()
        published = true
        finished = true
      },
    }
    equipmentApply(equipmentWeakSet, equipmentRestoreChildren, [prepared, new EquipmentWeakRef(flagWrites)])
    return prepared
  }
  private prepareState(
    party: PartyMembershipDraft,
    reaction: OriginalReactionDraft,
    flags: { id: string; npcFlags: number; critterFlags2: number }[],
    script: ScriptTransactionDraft,
    orders: readonly OriginalFollowerOrder[] = [],
    reactionFlagsFrom = 0,
  ) {
    const candidate = party.snapshot()
    for (const row of flags) {
      const member = candidate.members.find(member => member.id === row.id)!
      row.npcFlags =
        ((row.npcFlags & ~NPC_MEMBERSHIP) |
          (member.state === 'waiting' ? 8 : 0) |
          (member.jilted ? 32 : 0) |
          (member.forcedFollower ? 1024 : 0)) >>>
        0
    }
    for (const effect of reaction.effects().slice(reactionFlagsFrom)) {
      const row = flags.find(row => row.id === effect.npcId)!
      row.npcFlags = (row.npcFlags | effect.npcFlagsOr) >>> 0
      row.critterFlags2 = (row.critterFlags2 | effect.critterFlags2Or) >>> 0
    }
    if (flags !== this.flagCandidate(script).flags) unsupported('unshared flag candidate')
    const followers =
      !orders.length && JSON.stringify(candidate) === JSON.stringify(this.party.snapshot())
        ? []
        : this.options.prepareFollowers(candidate, script, orders)
    return [party.prepare(), reaction.prepare(), ...followers]
  }
  dueWaits(): readonly string[] {
    return this.party.dueWaits(this.options.clockMs())
  }
  /** The authority invokes this after advancing its saved game clock, even
   * when no actor moves. Paused hosts never advance that clock. */
  expireWaits(engine: ScriptEngine): boolean {
    const due = this.dueWaits()
    if (!due.length) return false
    const party = this.party.draft(),
      reaction = this.reaction.draft()
    try {
      const transaction = engine.prepareDraft(
        script => {
          for (const id of due) {
            if (!this.targets.has(id)) unsupported('unreviewed waiting actor')
            const failure = party.operate({
              kind: 'jilt',
              npcId: id,
              facts: {
                nowGameMs: this.options.clockMs(),
                leaderCharisma: this.pcStats()[7]!,
                racialCharismaMaximum: 20,
              },
            })
            if (failure) unsupported(failure.message)
          }
          for (const effect of party.effects)
            reaction.adjust(effect.npcId, effect.leaderId, effect.delta, this.adjustFacts(effect.npcId, party))
          for (const participant of this.prepareState(party, reaction, this.flagCandidate(script).flags, script))
            script.enlist(participant)
        },
        { scriptId: 'engine:original-party', line: 0, operation: 'expireWaits' },
      )
      transaction.commit()
      transaction.flushEffects()
      return true
    } catch (error) {
      reaction.discard()
      throw error
    }
  }
  draft(actor: AuthorityEntity, script: ScriptTransactionDraft): OriginalConversationWorldDraft {
    return script.guard(() => {
      if (actor !== this.options.player) unsupported('only the registered player may prepare a social transaction')
      this.scriptEngine?.assertDraft(script)
      return this.pendingSocial.get(script)?.api ?? this.createDraft(actor, script)
    })
  }
  /** The campaign owns stat19; this service owns the native direct-follower
   * flag effects. Both use the same current Script/Party/flag candidate. */
  adjustCampaignAlignment(playerId: string, before: number, delta: number, script: ScriptTransactionDraft): number {
    return script.guard(() => {
      if (!this.scriptEngine || playerId !== this.options.player.id || !this.options.campaign)
        unsupported('alignment requires the bound campaign PC and engine')
      this.scriptEngine.assertDraft(script)
      this.validatePlayer()
      if (before !== this.options.campaign.player(playerId, script).alignment)
        unsupported('alignment prefix differs from canonical campaign')
      const change = originalQuestAlignment(before, delta)
      if (!change.followerFlags) return change.alignment
      this.draft(this.options.player, script)
      return this.pendingSocial.get(script)!.adjustCampaignAlignment(before, delta)
    })
  }
  /** SCR16 shares the same pending reaction/party state as a nested DLG.
   * The source invoker supplies its actual attachee; no synthetic dialogue
   * record or live-only reaction lookup is used to perform this operation. */
  advanceScriptQuest(
    playerId: string,
    questId: number,
    state: number,
    giverId: string | null,
    script: ScriptTransactionDraft,
  ): void {
    script.guard(() => {
      if (!this.scriptEngine || playerId !== this.options.player.id)
        unsupported('script quest requires the bound PC and engine')
      this.scriptEngine.assertDraft(script)
      this.draft(this.options.player, script)
      this.pendingSocial.get(script)!.advanceScriptQuest(questId, state, giverId)
    })
  }
  /** Native004C1110 reads reaction slot0, including a dialogue close staged
   * before its SCR continuation. Reading this slot does not require a reviewed
   * dialogue/stat profile, but does require the current registered instance. */
  currentInterlocutor(id: string, script: ScriptTransactionDraft): string | null {
    this.commerceDraft(script)
    return this.pendingSocial.get(script)!.currentInterlocutor(id)
  }
  /** 004C1110 reads the current actual slot0, including same-draft begin /
   * close. This bridge grants no reaction write, flag bit or initial null. */
  readNativeCurrentInterlocutor(id: string, script: ScriptTransactionDraft): string | null {
    void this.#equipmentRoles
    const engine = this.#planningEngine
    if (!engine || this.scriptEngine !== engine || this.options !== this.#planningOptions)
      unsupported('native interlocutor requires the bound Social engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    equipmentApply(socialAgendaNativeCommerce, this, [script])
    const pending = equipmentApply(equipmentWeakGet, this.#planningPendingSource, [script]) as
        | PendingSocial
        | undefined,
      reads = equipmentApply(equipmentWeakGet, this.#nativeAgendaReads, [script]) as NativeAgendaReads | undefined
    if (!pending || !reads || reads.pending !== pending)
      unsupported('native interlocutor requires the actual pending Social candidate')
    return equipmentApply(reads.interlocutor, undefined, [id]) as string | null
  }
  /** Native4C0C40 reads the actual pending reaction memory. Equality is
   * physical entity identity, including the real PC0/sourcePath alias, before
   * right-PC/left-NPC gates. Slot0 never establishes a previous meeting. */
  readNativeMetBefore(leftId: string | null, rightId: string | null, script: ScriptTransactionDraft): boolean {
    void this.#equipmentRoles
    const engine = this.#planningEngine,
      options = this.#planningOptions,
      raw = createAuthorityRawPlanningData()
    try {
      if (!engine || planningOwn(raw, this, 'scriptEngine') !== engine || planningOwn(raw, this, 'options') !== options)
        unsupported('native meeting memory requires the bound Social engine')
      equipmentApply(equipmentAssertDraft, engine, [script])
      equipmentApply(socialAgendaNativeCommerce, this, [script])
      const pending = equipmentApply(equipmentWeakGet, this.#planningPendingSource, [script]) as
          | PendingSocial
          | undefined,
        reads = equipmentApply(equipmentWeakGet, this.#nativeAgendaReads, [script]) as NativeAgendaReads | undefined
      if (!pending || !reads || reads.pending !== pending)
        unsupported('native meeting memory requires the actual pending Social candidate')
      assertAuthorityRawPlanningData(raw)
      const result = equipmentApply(reads.met, undefined, [leftId, rightId]) as boolean
      assertAuthorityRawPlanningData(raw)
      equipmentApply(equipmentAssertDraft, engine, [script])
      if (
        this.#planningEngine !== engine ||
        this.#planningOptions !== options ||
        equipmentApply(equipmentWeakGet, this.#planningPendingSource, [script]) !== pending ||
        equipmentApply(equipmentWeakGet, this.#nativeAgendaReads, [script]) !== reads
      )
        unsupported('native meeting Social candidate changed during read')
      assertAuthorityRawPlanningData(raw)
      return result
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  /** Native stat indices4/5/19 use the same current PC progression/campaign
   * prefix as dialogue; Source NPC effective stats retain their real review. */
  readNativeAgendaStat(id: string, index: 4 | 5 | 19, script: ScriptTransactionDraft): number {
    void this.#equipmentRoles
    const engine = this.#planningEngine
    if (!engine || this.scriptEngine !== engine || this.options !== this.#planningOptions)
      unsupported('native stat requires the bound Social engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    if (typeof id !== 'string' || !id || (index !== 4 && index !== 5 && index !== 19))
      unsupported('native agenda stat id/index differs')
    return script.guard(() => {
      const entity = equipmentApply(socialEquipmentEntity, this, [id]) as AuthorityEntity
      let stats: Readonly<Record<number, number>>
      if (entity === this.options.player && entity.base.type === 'Pc')
        stats = equipmentApply(socialAgendaNativePcStats, this, [script]) as Readonly<Record<number, number>>
      else {
        const source = equipmentApply(socialAgendaNativeSource, this, [id]) as ReturnType<typeof originalSocialActor>
        if (entity.base.type !== 'Npc' || source.type !== 'Npc' || entity.base.prototype !== source.prototype)
          unsupported('native agenda stat Source actor differs')
        stats = equipmentApply(socialAgendaNativeNpcStats, this, [id]) as Readonly<Record<number, number>>
      }
      const d = socialPlanningDescriptor(stats, index === 4 ? '4' : index === 5 ? '5' : '19'),
        value = d && socialPlanningHasOwn(d, 'value') ? d.value : undefined
      if (!integer(value) || value < -0x80000000 || value > 0x7fffffff)
        unsupported('native agenda stat requires signed INT32')
      return value
    })
  }
  /** Native C0CE0 reads the same pending meeting/reaction memory with flags1.
   * It does not
   * ask broad dialogue facts or replace current state with a neutral value. */
  readNativeAgendaReaction(id: string, script: ScriptTransactionDraft): number {
    void this.#equipmentRoles
    const engine = this.#planningEngine
    if (!engine || this.scriptEngine !== engine || this.options !== this.#planningOptions)
      unsupported('native reaction requires the bound Social engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    if (typeof id !== 'string' || !id) unsupported('native agenda reaction id differs')
    equipmentApply(socialAgendaNativeCommerce, this, [script])
    const pending = equipmentApply(equipmentWeakGet, this.#planningPendingSource, [script]) as
        | PendingSocial
        | undefined,
      reads = equipmentApply(equipmentWeakGet, this.#nativeAgendaReads, [script]) as NativeAgendaReads | undefined
    if (!pending || !reads || reads.pending !== pending)
      unsupported('native reaction requires the actual pending Social candidate')
    return equipmentApply(reads.reaction, undefined, [id]) as number
  }
  /** Native004ADB50 only: consume the pending directional/reaction markers
   * and return the warning identity. This host primitive neither schedules AI
   * nor dismisses a companion, clears NPC CheckLeader, or publishes speech.
   * Its eventual noncombat caller must first pass the real main-goal gate. */
  stageFollowerLeaderCheck(id: string, script: ScriptTransactionDraft): OriginalFollowerWarning {
    const engine = this.#planningEngine
    if (!engine || this.scriptEngine !== engine || this.options !== this.#planningOptions)
      unsupported('follower leader check requires the bound Social engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    equipmentApply(socialAgendaNativeCommerce, this, [script])
    const pending = equipmentApply(equipmentWeakGet, this.#planningPendingSource, [script]) as
        | PendingSocial
        | undefined,
      reads = equipmentApply(equipmentWeakGet, this.#nativeAgendaReads, [script]) as NativeAgendaReads | undefined
    if (!pending || !reads || reads.pending !== pending)
      unsupported('follower leader check requires the actual pending Social candidate')
    return equipmentApply(reads.followerLeader, undefined, [id]) as OriginalFollowerWarning
  }
  /** Native004AD950 for an existing direct follower, with capacity ignored.
   * This grants no join, animation, dialogue or departure capability. */
  readFollowerAdmission(id: string, script: ScriptTransactionDraft): PartyAdmissionCode {
    const reads = equipmentApply(socialFollowerReads, this, [script]) as NativeAgendaReads
    return equipmentApply(reads.followerAdmission, undefined, [id]) as PartyAdmissionCode
  }
  /** Native voluntary disband plus the caller's Jilted marker. The noncombat
   * owner must reach this after its Follow/main-goal and admission gates.
   * A loyalty refusal returns false and retains the candidate unchanged. */
  stageFollowerDeparture(id: string, script: ScriptTransactionDraft): boolean {
    const reads = equipmentApply(socialFollowerReads, this, [script]) as NativeAgendaReads
    return equipmentApply(reads.followerDeparture, undefined, [id]) as boolean
  }
  /** Minimal current text facts, without greeting/reputation, follower
   * inventory or eager examined-name reads. Also valid after this draft's
   * departure: the speaker remains the same reviewed Source allocation. */
  readFollowerSpeechTextFacts(id: string, script: ScriptTransactionDraft): OriginalDialogueTextFacts {
    this.followerReads(script)
    const entity = this.entity(id),
      source = this.source(id),
      pc = this.pcStats(script),
      npc = this.nativeNpcStats(id)
    if (
      !this.targets.has(id) ||
      entity.base.type !== 'Npc' ||
      source.type !== 'Npc' ||
      entity.base.prototype !== source.prototype
    )
      unsupported('follower speech Source identity differs')
    return Object.freeze({
      pcGender: pc[26] as 0 | 1,
      npcGender: npc[26] as 0 | 1,
      pcDumb: pc[4]! < 5,
      npcDumb: npc[4]! < 5,
      npcSocialClass: originalSocialInt(source, 'NPC_SOCIAL_CLASS'),
      pcRace: pc[27]!,
      npcRace: npc[27]!,
    })
  }
  /** Exact native CheckLeader clear, or a fresh no-op after departure's Jilted
   * update. Membership remains Party-owned; no other NPC flag write is granted. */
  stageFollowerNoncombatFlags(id: string, before: number, after: number, script: ScriptTransactionDraft): void {
    const reads = equipmentApply(socialFollowerReads, this, [script]) as NativeAgendaReads
    equipmentApply(reads.followerFlags, undefined, [id, before, after])
  }
  private followerReads(script: ScriptTransactionDraft): NativeAgendaReads {
    const engine = this.#planningEngine
    if (!engine || this.scriptEngine !== engine || this.options !== this.#planningOptions)
      unsupported('follower review requires the bound Social engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    equipmentApply(socialAgendaNativeCommerce, this, [script])
    const pending = equipmentApply(equipmentWeakGet, this.#planningPendingSource, [script]) as
        | PendingSocial
        | undefined,
      reads = equipmentApply(equipmentWeakGet, this.#nativeAgendaReads, [script]) as NativeAgendaReads | undefined
    if (!pending || !reads || reads.pending !== pending)
      unsupported('follower review requires the actual pending Social candidate')
    return reads
  }
  private createDraft(actor: AuthorityEntity, script: ScriptTransactionDraft): OriginalConversationWorldDraft {
    const party = this.party.draft(),
      reaction = this.reaction.draft(),
      pcId = actor.id
    const flags = this.flagCandidate(script).flags
    const orders: OriginalFollowerOrder[] = []
    const operateParty = (operation: PartyOperation) => {
      const failure = party.operate(operation)
      if (!failure) {
        const member = party.member(operation.npcId)!,
          row = flags.find(row => row.id === operation.npcId)!
        row.npcFlags =
          ((row.npcFlags & ~NPC_MEMBERSHIP) |
            (member.state === 'waiting' ? 8 : 0) |
            (member.jilted ? 32 : 0) |
            (member.forcedFollower ? 1024 : 0)) >>>
          0
      }
      return failure
    }
    let reactionFlagCursor = 0
    const flushReactionFlags = () => {
      const effects = reaction.effects()
      for (const effect of effects.slice(reactionFlagCursor)) {
        const row = flags.find(row => row.id === effect.npcId)!
        row.npcFlags = (row.npcFlags | effect.npcFlagsOr) >>> 0
        row.critterFlags2 = (row.critterFlags2 | effect.critterFlags2Or) >>> 0
      }
      reactionFlagCursor = effects.length
    }
    const adjustReaction = (id: string, playerId: string, delta: number) => {
      reaction.adjust(id, playerId, delta, this.adjustFacts(id, party, script))
      // Make each negative adjustment visible in this invocation. Replaying
      // all historical effects at seal would resurrect a consumed check bit.
      flushReactionFlags()
    }
    const automatic = this.scriptEngine !== null
    let open = true,
      failed = false,
      fault: unknown,
      prepared: readonly PreparedScriptParticipant[] | undefined,
      applied = 0
    let beforeProgression: string | undefined,
      afterProgression: string | undefined,
      beforeCampaign: string | undefined,
      afterCampaign: string | undefined
    const seal = () => {
      if (!open) unsupported('expired draft')
      if (failed) throw fault
      flushReactionFlags()
      prepared = this.prepareState(party, reaction, flags, script, orders, reactionFlagCursor)
      beforeProgression = JSON.stringify(this.options.progression.stateForDraft())
      afterProgression = JSON.stringify(this.options.progression.stateForDraft(script))
      beforeCampaign = JSON.stringify(this.options.campaign?.player(pcId))
      afterCampaign = JSON.stringify(this.options.campaign?.player(pcId, script))
      open = false
    }
    const discard = () => {
      open = false
      reaction.discard()
      for (const participant of prepared ?? []) participant.discard?.()
    }
    if (automatic)
      script.enlist({
        apply: () => {
          if (!prepared || applied) unsupported('unsealed or replayed social candidate')
          const current = JSON.stringify(this.options.progression.stateForDraft())
          if (current !== beforeProgression && current !== afterProgression)
            unsupported('social progression inputs changed')
          const currentCampaign = JSON.stringify(this.options.campaign?.player(pcId))
          if (currentCampaign !== beforeCampaign && currentCampaign !== afterCampaign)
            unsupported('social campaign inputs changed')
          try {
            for (const participant of prepared) {
              participant.apply()
              applied++
            }
          } catch (error) {
            while (applied) prepared[--applied]!.rollback()
            throw error
          }
        },
        preflightRollback: () => {
          if (
            !prepared ||
            applied !== prepared.length ||
            JSON.stringify(this.options.progression.stateForDraft()) !== afterProgression
          )
            unsupported('social progression inputs changed before rollback')
          if (JSON.stringify(this.options.campaign?.player(pcId)) !== afterCampaign)
            unsupported('social campaign inputs changed before rollback')
          for (const participant of prepared) participant.preflightRollback?.()
        },
        rollback: () => {
          while (applied) prepared![--applied]!.rollback()
        },
        publish: () => {
          for (const participant of prepared ?? []) participant.publish?.()
        },
        discard,
      })
    const check = (id: string) => {
      if (!open || !this.targets.has(id)) unsupported('expired draft or unreviewed target')
      this.npcStats(id)
      this.pcStats(script)
    }
    const campaign = this.options.campaign
    const campaignHost: OriginalCampaignHost | undefined = this.options.campaignServices
      ? {
          ...this.options.campaignServices,
          reaction: (id, playerId) => {
            check(id)
            if (playerId !== pcId) unsupported('quest-giver character')
            return reaction.reaction(id, pcId, this.reactionFacts(id, script))
          },
          adjustReaction: (id, playerId, delta) => {
            check(id)
            if (playerId !== pcId) unsupported('quest-giver character')
            adjustReaction(id, pcId, delta)
          },
        }
      : undefined
    const facts = (id: string, dialogueFlags: number): OriginalDialogueFacts => {
      check(id)
      const pc = this.pcStats(script),
        followers = this.followers(party)
      const partyGold = this.options.partyGold?.([pcId, ...followers], script)
      const skills = campaign?.player(pcId, script).skills
      const skillLevels =
        skills && campaignHost
          ? Object.freeze(
              Object.fromEntries(
                skills.map((packed, skillId) => [
                  skillId,
                  campaignHost.effectiveBasicSkill(pcId, skillId, packed, script),
                ]),
              ),
            )
          : undefined
      return {
        intelligence: pc[4]!,
        gender: pc[26] as 0 | 1,
        charisma: pc[7]!,
        reaction: reaction.reaction(id, pcId, this.reactionFacts(id, script)),
        ...(campaign
          ? {
              questStates: campaign.questStates(pcId, script),
              storyState: campaign.storyState(script),
              skillTraining: Object.freeze(
                Object.fromEntries(
                  Array.from({ length: 16 }, (_, skill) => [
                    skill,
                    skill < 12 ? campaign.skillTraining(pcId, skill, script) : this.pcTechnologyTraining(skill, script),
                  ]),
                ),
              ),
              skillLevels,
            }
          : {}),
        ...(partyGold !== undefined ? { partyGold } : {}),
        ...(this.options.originalMagicTechAptitude ? { magicTechAptitude: this.magicTechAptitude(script) } : {}),
        dialogueFlags,
        met: reaction.met(id, pcId),
        waiting: party.member(id)!.state === 'waiting',
        raceIndex: pc[27]!,
        areaId: this.options.areaId(this.entity(id)),
        pcAndFollowerItemNames: this.options.findItemByName
          ? []
          : [pcId, ...followers].flatMap(follower => this.inventoryNames(follower, script)),
        npcAndSubstituteItemNames: this.options.findItemByName
          ? []
          : [id, ...(this.merchants.has(id) ? [this.merchants.get(id)!.substituteId] : [])].flatMap(owner =>
              this.inventoryNames(owner, script),
            ),
        ...(this.options.findItemByName
          ? {
              inventoryHasName: protect((nameId: number) => {
                check(id)
                return (
                  findOriginalDialogueItem(
                    {
                      guard: action => script.guard(action),
                      findByName: (ownerId, name) => this.options.findItemByName!(ownerId, name, script),
                      directFollowers: ownerId => party.activeFollowers(ownerId),
                      objectType: objectId => {
                        if (this.entity(objectId).base.type !== 'Npc')
                          unsupported('native inventory substitution requires the reviewed NPC')
                        return 16
                      },
                      leaderId: objectId => party.leaderId(objectId),
                      substituteInventory: objectId =>
                        originalSocialReference(this.source(objectId), 'NPC_SUBSTITUTE_INVENTORY'),
                      distance: (firstId, secondId) => {
                        const first = script.stationaryObjectPose(firstId),
                          second = script.stationaryObjectPose(secondId)
                        if (first.mapId !== second.mapId)
                          unsupported('cross-map native inventory substitution is not admitted')
                        return Math.max(
                          Math.abs(first.location[0] - second.location[0]),
                          Math.abs(first.location[1] - second.location[1]),
                        )
                      },
                    },
                    { pcId, npcId: id, nameId },
                  ) !== null
                )
              }),
            }
          : {}),
        activeFollowers: followers.map(follower => ({
          nameId: originalSocialInt(this.source(follower), 'NAME'),
          mindControlled: false,
        })),
      }
    }
    const greeting = (id: string): OriginalDialogueGreetingFacts => {
      check(id)
      const pc = this.pcStats(script),
        npc = this.npcStats(id),
        pcSource = this.validatePlayer(),
        name = pcSource.fields.PC_PLAYER_NAME,
        source = this.source(id)
      if (!name || typeof name !== 'object' || !('kind' in name) || name.kind !== 'string')
        unsupported('PC_PLAYER_NAME')
      const bad = this.followers(party).some(follower => {
        const source = this.source(follower),
          spell = originalSocialInt(source, 'SPELL_FLAGS'),
          npcFlags = flags.find(row => row.id === follower)!.npcFlags
        return (
          !!(spell & 0x4000) &&
          !(npcFlags & 0x8000) &&
          !(originalSocialInt(source, 'CRITTER_FLAGS') & 8) &&
          !(originalSocialInt(source, 'FLAGS') & 0x102)
        )
      })
      return {
        pcGender: pc[26] as 0 | 1,
        npcGender: npc[26] as 0 | 1,
        pcDumb: pc[4]! < 5,
        npcDumb: npc[4]! < 5,
        npcSocialClass: originalSocialInt(source, 'NPC_SOCIAL_CLASS'),
        pcRace: pc[27]!,
        npcRace: npc[27]!,
        pcName: name.text,
        npcName: this.options.npcName(source.sourcePath),
        npcDead: false,
        npcSurrendered: false,
        pcBadAssociates: bad,
        pcSpellFlags: 0,
        pcCurrentAid: originalSocialInt(pcSource, 'CURRENT_AID') >>> 0,
        ...(campaign ? { storyState: campaign.storyState(script) } : {}),
        reaction: reaction.reaction(id, pcId, this.reactionFacts(id, script)),
        metBefore: reaction.met(id, pcId),
        reputation: 'none',
      }
    }
    const result: OriginalConversationWorldDraft = {
      begin: id => {
        check(id)
        reaction.begin(id, pcId, { ...this.clock(script), forceGoodReaction: false })
      },
      close: id => {
        if (!open || !this.targets.has(id)) unsupported('expired close draft')
        reaction.close(id, pcId, this.clock(script))
      },
      facts,
      greeting,
      barterFacts: id => {
        check(id)
        return this.readBarterFacts(id, reaction, script)
      },
      stageTradeReaction: (id, playerId, profit) => {
        check(id)
        if (playerId !== pcId) unsupported('trade reaction requires the registered PC')
        return stageOriginalTradeReaction(
          {
            guard: action => script.guard(action),
            effectiveReaction: (id, playerId) => reaction.reaction(id, playerId, this.reactionFacts(id, script)),
            adjust: (id, playerId, delta) => {
              adjustReaction(id, playerId, delta)
            },
          },
          { npcId: id, pcId: playerId, profit },
        )
      },
      leaderId: id => {
        if (!open) unsupported('expired draft')
        return party.leaderId(id)
      },
      pcLeaderId: id => {
        if (!open) unsupported('expired draft')
        return party.pcLeaderId(id)
      },
      activeFollowers: id => {
        if (!open) unsupported('expired draft')
        return party.activeFollowers(id)
      },
      isJilted: id => {
        if (!open) unsupported('expired draft')
        return party.isJilted(id)
      },
      effect: (id: string, effect: DialogueEffect): DialogueAdmissionOutcome | void => {
        check(id)
        if (effect.kind === 'award-experience' || effect.kind === 'grant-fate-point') {
          if (!this.options.applyDialogueReward)
            unsupported(`row${effect.diagnostic.recordId} native dialogue rewards are unavailable`)
          const result: unknown = this.options.applyDialogueReward(effect, script)
          if (result !== undefined) {
            if (
              result &&
              (typeof result === 'object' || typeof result === 'function') &&
              typeof Reflect.get(result, 'then') === 'function'
            )
              void Promise.resolve(result).catch(() => {})
            unsupported('native dialogue reward must finish synchronously without a result')
          }
          return
        }
        if (effect.kind === 'adjust-party-money') {
          if (!this.options.adjustDialogueMoney)
            unsupported(`row${effect.diagnostic.recordId} native dialogue money is unavailable`)
          const result: unknown = this.options.adjustDialogueMoney(
            id,
            effect.amount,
            script,
            protect((ownerId: string) => party.activeFollowers(ownerId)),
          )
          if (result !== undefined) {
            if (
              result &&
              (typeof result === 'object' || typeof result === 'function') &&
              typeof Reflect.get(result, 'then') === 'function'
            )
              void Promise.resolve(result).catch(() => {})
            unsupported('native dialogue money must finish synchronously without a result')
          }
          return
        }
        if (effect.kind === 'transfer-item-name') {
          if (!this.options.transferDialogueItem)
            unsupported(`row${effect.diagnostic.recordId} native item gift is unavailable`)
          const result: unknown = this.options.transferDialogueItem(id, effect, script, {
            // PartyMembershipDraft.activeFollowers returns the ordered direct
            // list verbatim; it does not filter statuses (unlike UI followers).
            directFollowers: protect((ownerId: string) => party.activeFollowers(ownerId)),
            leaderId: protect((objectId: string) => party.leaderId(objectId)),
            pcLeaderId: protect((objectId: string) => party.pcLeaderId(objectId)),
            substituteInventory: protect((objectId: string) =>
              originalSocialReference(this.source(objectId), 'NPC_SUBSTITUTE_INVENTORY'),
            ),
          })
          if (result !== undefined) {
            if (
              result &&
              (typeof result === 'object' || typeof result === 'function') &&
              typeof Reflect.get(result, 'then') === 'function'
            )
              void Promise.resolve(result).catch(() => {})
            unsupported('native item gift must finish synchronously without a result')
          }
          return
        }
        if (
          effect.kind === 'set-story-state' ||
          effect.kind === 'set-quest-state' ||
          effect.kind === 'learn-rumor' ||
          effect.kind === 'mark-area-known' ||
          effect.kind === 'set-skill-training'
        ) {
          if (!campaign || !campaignHost)
            unsupported(`row${effect.diagnostic.recordId} operation ${effect.kind}: original campaign is unavailable`)
          if (effect.kind === 'set-story-state') campaign.advanceStory(effect.value, script)
          else if (effect.kind === 'set-quest-state')
            campaign.advanceQuest(pcId, effect.questId, effect.state, id, script, campaignHost)
          else if (effect.kind === 'learn-rumor') campaign.learnRumor(pcId, effect.rumorId, script, campaignHost)
          else if (effect.kind === 'mark-area-known') campaign.revealArea(pcId, effect.areaId, script, campaignHost)
          else campaign.train(pcId, effect.skillId, effect.training, script, campaignHost)
          return
        }
        if (effect.kind === 'reaction-delta') {
          adjustReaction(id, pcId, effect.delta)
          return
        }
        if (effect.kind === 'join' || effect.kind === 'unwait') {
          const mode = effect.ignoreCapacity ? ('dialogue-ignore-capacity' as const) : ('normal' as const)
          const failure = operateParty(
            effect.kind === 'join'
              ? { kind: 'join', npcId: id, leaderId: pcId, mode, facts: this.admission(id, party, reaction, script) }
              : { kind: 'unwait', npcId: id, mode, facts: this.admission(id, party, reaction, script) },
          )
          if (!failure) return { kind: 'admitted' }
          if (failure.code !== 'PARTY_ADMISSION_REFUSED' || !failure.admissionCode) unsupported(failure.message)
          return { kind: 'refused', code: failure.admissionCode as 1 | 2 | 3 | 4 | 5 | 6 | 7 }
        }
        if (effect.kind === 'wait' || effect.kind === 'dismiss') {
          const failure = operateParty(
            effect.kind === 'dismiss'
              ? { kind: 'dismiss', npcId: id, force: true }
              : {
                  kind: 'wait',
                  npcId: id,
                  facts: {
                    nowGameMs: this.options.clockMs(),
                    npcWaitIndex: originalSocialInt(this.source(id), 'NPC_WAIT'),
                    leaderExtraordinaryCharisma: this.pcStats(script)[7]! >= 20,
                    persuasionTraining:
                      campaign?.skillTraining(pcId, 11, script) ??
                      originalSourcePersuasionTraining(this.validatePlayer()),
                    mindControlled: false,
                  },
                },
          )
          if (failure) unsupported(failure.message)
          return
        }
        if (effect.kind === 'stay-close') {
          const row = flags.find(row => row.id === id)!
          row.npcFlags = (row.npcFlags & ~16) >>> 0
          return
        }
        if (effect.kind === 'spread-out') {
          const row = flags.find(row => row.id === id)!
          // Original SO sets the bit before asking the scheduler. A refused
          // request retains it; repeating SO cannot retry until SC clears it.
          if (!(row.npcFlags & 16)) {
            row.npcFlags = (row.npcFlags | 16) >>> 0
            orders.push(Object.freeze({ id, kind: 'spread-out', leaderId: party.leaderId(id) }))
          }
          return
        }
        unsupported(`row${effect.diagnostic.recordId} operation ${effect.kind}`)
      },
      prepare: () => {
        if (!open) unsupported('expired draft')
        // A bound authority host seals once after all nested hooks. Legacy
        // unbound drivers still receive their directly applicable participants.
        if (automatic) return Object.freeze([])
        seal()
        return prepared!
      },
      discard,
    }
    const protect =
      <A extends unknown[], R>(operation: (...args: A) => R) =>
      (...args: A): R => {
        if (!open) unsupported('expired draft')
        if (failed) throw fault
        try {
          return script.guard(() => operation(...args))
        } catch (error) {
          failed = true
          fault = error
          throw error
        }
      }
    const serviceHost = protect((id: string): OriginalConversationServiceCapabilities => {
      check(id)
      const services = this.options.apprenticeTraining,
        healing = this.options.originalHealing,
        common = services ?? healing
      if (!common) unsupported('original services require their actual source and Gold services')
      if (services && (!campaign || !campaignHost))
        unsupported('apprentice training requires its actual source, campaign and Gold services')
      const current = () => {
        check(id)
        if (
          this.options.apprenticeTraining !== services ||
          this.options.originalHealing !== healing ||
          this.options.campaign !== campaign
        )
          unsupported('original services changed during preparation')
      }
      const skill = (skillId: number) => {
        if (!integer(skillId) || skillId < 0 || skillId > 11)
          unsupported('apprentice training requires a basic skill0..11')
        return skillId
      }
      const read = <T>(operation: () => T): (() => T) =>
        protect(() => {
          current()
          return operation()
        })
      const unavailable = read((): never =>
        unsupported('healing, spell and story services are not implemented by the apprentice training adapter'),
      )
      const healingRead = <T>(operation: (services: Readonly<OriginalHealingServices>) => T): T => {
        current()
        if (!healing) unsupported('original healing requires its actual Source and queue services')
        const value = operation(healing)
        if (
          value !== null &&
          (typeof value === 'object' || typeof value === 'function') &&
          typeof Reflect.get(value as object, 'then') === 'function'
        ) {
          void Promise.resolve(value).catch(() => {})
          unsupported('original healing services must finish synchronously')
        }
        current()
        return value
      }
      return Object.freeze({
        basicSkillName: protect((skillId: number) => {
          current()
          return common.basicSkillName(skill(skillId))
        }),
        pcTraining: protect((skillId: number) => {
          current()
          if (!services || !campaign) unsupported('apprentice training requires its actual campaign service')
          return campaign.skillTraining(pcId, skill(skillId), script)
        }),
        setPcTraining: protect((skillId: number, tier: 0 | 1) => {
          current()
          skill(skillId)
          if (!services || !campaign || !campaignHost)
            unsupported('apprentice training requires its actual campaign service')
          if (tier !== 0 && tier !== 1) unsupported('apprentice service may only probe/reset or grant tier1')
          return campaign.train(pcId, skillId, tier, script, campaignHost)
        }),
        effectiveReaction: read(() => reaction.reaction(id, pcId, this.reactionFacts(id, script))),
        pcGold: read(() => common.pcGold(script)),
        transferFee: protect((amount: number) => {
          current()
          return common.transferFee(id, amount, script)
        }),
        spellName: unavailable,
        npcHealingCollege: healing
          ? protect(() => healingRead(value => value.npcHealingCollege(id, script)))
          : unavailable,
        healingSupplementary: healing
          ? protect(() => healingRead(value => value.healingSupplementary(id, script)))
          : unavailable,
        healingPermission: healing
          ? protect((item: OriginalServiceItem | null) =>
              healingRead(value => value.healingPermission(id, item, script)),
            )
          : unavailable,
        npcHealingLevel: healing ? protect(() => healingRead(value => value.npcHealingLevel(id, script))) : unavailable,
        npcHealingTraining: healing
          ? protect(() => healingRead(value => value.npcHealingTraining(id, script)))
          : unavailable,
        npcIsImmediatePcFollower: healing ? read(() => party.leaderId(id) === pcId) : unavailable,
        npcHasPcLeader: healing ? read(() => party.pcLeaderId(id) === pcId) : unavailable,
        queueHealingSkill: healing
          ? protect((itemId: string | null, flags: 0 | 0x2000) =>
              healingRead(value => value.queueHealingSkill(id, itemId, flags, script)),
            )
          : unavailable,
        queueHealingSpell: unavailable,
        storyState: unavailable,
      })
    })
    const api = Object.freeze({
      begin: protect(result.begin),
      close: protect(result.close),
      facts: protect(result.facts),
      greeting: protect(result.greeting),
      barterFacts: protect(result.barterFacts!),
      stageTradeReaction: protect(result.stageTradeReaction!),
      ...(this.options.apprenticeTraining || this.options.originalHealing ? { serviceHost } : {}),
      effect: protect(result.effect),
      leaderId: protect(result.leaderId),
      pcLeaderId: protect(result.pcLeaderId!),
      activeFollowers: protect(result.activeFollowers!),
      isJilted: protect(result.isJilted),
      prepare: protect(result.prepare),
      discard: result.discard,
    })
    const nativeInterlocutor = protect((id: string) => {
        const entity = this.entity(id),
          source = this.source(id)
        if (entity.base.type !== source.type || entity.base.prototype !== source.prototype)
          unsupported('interlocutor source identity differs')
        return source.type === 'Npc' ? reaction.current(id) : null
      }),
      nativeReaction = protect((id: string) => {
        const entity = equipmentApply(socialEquipmentEntity, this, [id]) as AuthorityEntity,
          source = equipmentApply(socialAgendaNativeSource, this, [id]) as ReturnType<typeof originalSocialActor>
        if (entity.base.type !== 'Npc' || source.type !== 'Npc' || entity.base.prototype !== source.prototype)
          unsupported('native reaction requires a reviewed Source NPC')
        const stats = equipmentApply(socialAgendaNativeNpcStats, this, [id]) as Readonly<Record<number, number>>,
          facts = equipmentApply(socialAgendaNativeReactionFacts, this, [id, script, stats]) as OriginalReactionFacts,
          value = reaction.reaction(id, pcId, { ...facts, flags: 1 })
        if (!integer(value) || value < -0x80000000 || value > 0x7fffffff)
          unsupported('native agenda reaction requires signed INT32')
        return value
      })
    const nativeMet = protect((leftId: string | null, rightId: string | null): boolean => {
      const raw = createAuthorityRawPlanningData(),
        field = (value: unknown, key: PropertyKey) => planningField(raw, value, key),
        options = this.#planningOptions,
        engine = this.#planningEngine,
        members: {
          entity: AuthorityEntity
          id: string
          manager: object
          registry: ReadonlyMap<string, AuthorityEntity>
          stamp?: EntitySpatialAllocationStamp
        }[] = []
      const registryFor = (manager: object): ReadonlyMap<string, AuthorityEntity> =>
        readOwnedRegistryProperty<string, AuthorityEntity>(manager, 'entities') ??
        (planningOwn(raw, manager, 'entities') as ReadonlyMap<string, AuthorityEntity>)
      const managerFor = (map: AuthorityMap): object => {
        if (!map || typeof map !== 'object' || socialRegistryIsProxy(map))
          unsupported('native meeting requires a genuine map')
        if (socialPlanningDescriptor(map, 'entityManager')) return planningOwn(raw, map, 'entityManager') as object
        if (socialPlanningPrototype(map) !== GameMap.prototype)
          unsupported('native meeting requires its genuine map Manager getter')
        pinAuthorityRawPlanningAccessor(raw, GameMap.prototype, 'entityManager', socialMeetingMapManager)
        planningOwn(raw, map, 'entityManager')
        return planningOwn(raw, planningOwn(raw, map, 'world'), 'entityManager') as object
      }
      const observe = <T>(body: () => T): T => {
        assertAuthorityRawPlanningData(raw)
        let value: T | undefined,
          fault: unknown,
          failed = false
        try {
          value = body()
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          assertAuthorityRawPlanningData(raw)
        } catch (error) {
          if (failed) throw new AggregateError([fault, error], 'Native meeting Source and DATA close failed')
          throw error
        }
        if (failed) throw fault
        return value as T
      }
      const resolve = (id: string | null): Readonly<{ entity: AuthorityEntity; id: string }> | null => {
        if (id === null) return null
        if (typeof id !== 'string' || !id) unsupported('native meeting object identity differs')
        const player = planningOwn(raw, options, 'player'),
          canonical = id === field(player, 'sourcePath') ? field(player, 'id') : id
        if (typeof canonical !== 'string') unsupported('native meeting player alias differs')
        const identity = equipmentApply(equipmentMapGet, this.identities, [canonical]) as
          | { entity: AuthorityEntity }
          | undefined
        if (!identity) unsupported('native meeting object has no registered Source identity')
        const entity = planningOwn(raw, identity, 'entity') as AuthorityEntity
        for (const key of ['id', 'sourcePath', 'map', 'base', 'npc', 'critter'] as const) field(entity, key)
        const manager = managerFor(field(entity, 'map') as AuthorityMap),
          registry = registryFor(manager),
          runtimeId = field(entity, 'id')
        if (typeof runtimeId !== 'string' || registryMapGet(registry, runtimeId) !== entity)
          unsupported('native meeting current registry differs')
        // Real Source Managers carry their private allocation lifetime. The
        // existing owned Social fixture's plain Map still gets exact membership.
        const stamp =
          manager instanceof Manager ? captureManagerSpatialAllocation(manager, entity as unknown as Entity) : undefined
        members.push({ entity, id: runtimeId, manager, registry, ...(stamp ? { stamp } : {}) })
        const actual = observe(() => equipmentApply(socialEquipmentEntity, this, [canonical])) as AuthorityEntity
        if (actual !== entity) unsupported('native meeting Source allocation changed')
        return equipmentFreeze({ entity, id: canonical })
      }
      try {
        if (planningOwn(raw, this, 'options') !== options || planningOwn(raw, this, 'scriptEngine') !== engine)
          unsupported('native meeting Social tuple changed')
        const left = resolve(leftId),
          right = resolve(rightId)
        let result: boolean
        if (left?.entity === right?.entity) result = true
        else {
          // The unresolved NULL type-reader branches are not guessed. A real
          // wrong right type short-circuits before the left type, as native.
          if (!right) unsupported('native meeting unequal NULL right object is unsupported')
          if (field(field(right.entity, 'base'), 'type') !== 'Pc') result = false
          else {
            if (!left) unsupported('native meeting unequal NULL left object is unsupported')
            if (field(field(left.entity, 'base'), 'type') !== 'Npc') result = false
            else {
              if (right.entity !== planningOwn(raw, options, 'player'))
                unsupported('native meeting requires the registered controlled PC')
              result = reaction.met(left.id, pcId)
            }
          }
        }
        const afterLeft = resolve(leftId),
          afterRight = resolve(rightId)
        if (afterLeft?.entity !== left?.entity || afterRight?.entity !== right?.entity)
          unsupported('native meeting objects changed during memory read')
        // No provider runs after these selected O(1) checks. A later right
        // lineage callback cannot retire/recycle the earlier left allocation.
        for (const member of members) {
          if (
            registryFor(member.manager) !== member.registry ||
            registryMapGet(member.registry, member.id) !== member.entity
          )
            unsupported('native meeting allocation retired during Source review')
          if (member.stamp)
            assertManagerSpatialAllocation(member.manager as Manager, member.stamp, member.entity as unknown as Entity)
        }
        assertAuthorityRawPlanningData(raw)
        return result
      } finally {
        try {
          for (const member of members)
            if (member.stamp) disposeManagerSpatialAllocation(member.manager as Manager, member.stamp)
        } finally {
          disposeAuthorityRawPlanningData(raw)
        }
      }
    })
    const followerEntity = (id: string) => {
      if (!this.targets.has(id) || party.leaderId(id) !== pcId || party.member(id)?.state !== 'following')
        unsupported('follower leader check requires its reviewed direct active follower')
      const entity = this.entity(id),
        source = this.source(id)
      if (entity.base.type !== 'Npc' || source.type !== 'Npc' || entity.base.prototype !== source.prototype)
        unsupported('follower leader Source identity differs')
      return { entity, source }
    }
    const noFollowerSpellEffects = (id: string) => {
      const { entity, source } = followerEntity(id)
      if (originalSocialInt(source, 'SPELL_FLAGS') !== 0 || (entity.spell?.flags && [...entity.spell.flags].length))
        unsupported('follower leader spell/controller effects require a reviewed provider')
    }
    const followerAdmission = protect((id: string): PartyAdmissionCode => {
      noFollowerSpellEffects(id)
      return checkPartyAdmission({
        ...this.admission(id, party, reaction, script),
        leaderId: pcId,
        existingLeader: { id: pcId, pcLeaderId: party.pcLeaderId(id) },
        forcedFollower: !!(this.#readFlags(id, script).npcFlags & 0x400),
        countedFollowers: party.countedFollowers(pcId),
        ignoreCapacity: true,
      })
    })
    const followerDeparture = protect((id: string): boolean => {
      noFollowerSpellEffects(id)
      const failure = operateParty({
        kind: 'depart',
        npcId: id,
        facts: { leaderExtraordinaryCharisma: this.pcStats(script)[7]! >= 20, resolvedMindControl: false },
      })
      if (failure?.code === 'PARTY_LOYALTY') return false
      if (failure) unsupported(failure.message)
      return true
    })
    const followerFlags = protect((id: string, before: number, after: number) => {
      if (
        !this.targets.has(id) ||
        this.entity(id).base.type !== 'Npc' ||
        !u32(before) ||
        !u32(after) ||
        this.#readFlags(id, script).npcFlags !== before
      )
        unsupported('follower flags require their fresh reviewed NPC word')
      if (before === after) return
      followerEntity(id)
      if (after !== (before & ~0x10000) >>> 0) unsupported('follower runtime may only clear CheckLeader')
      flags.find(row => row.id === id)!.npcFlags = after
    })
    const followerLeader = protect((id: string): OriginalFollowerWarning => {
      followerEntity(id)
      const currentFlags = this.#readFlags(id, script),
        row = flags.find(row => row.id === id)!
      return stageOriginalFollowerLeaderCheck({
        leaderId: pcId,
        critterFlags2: () => currentFlags.critterFlags2,
        setCritterFlags2: value => {
          row.critterFlags2 = value
        },
        mindControlled: () => {
          noFollowerSpellEffects(id)
          return false
        },
        mindControllerId: () => unsupported('follower leader controller is not admitted'),
        pcLeaderId: () => party.pcLeaderId(id),
        persuasionTraining: () =>
          campaign?.skillTraining(pcId, 11, script) ?? originalSourcePersuasionTraining(this.validatePlayer()),
        forcedFollower: () => !!(this.#readFlags(id, script).npcFlags & 0x400),
        packet: () => {
          const values = this.options.catalog.aiPackets.rows.find(
            packet => packet.id === originalSocialInt(this.source(id), 'NPC_AI_DATA'),
          )?.values
          if (!values || values.length !== 17) unsupported('follower leader requires its actual AI packet')
          return { reactionThreshold: values[5]!, tooGoodTolerance: values[6]!, tooBadTolerance: values[7]! }
        },
        reaction: () => reaction.reaction(id, pcId, this.reactionFacts(id, script)),
        npcAlignment: () => this.npcStats(id)[19]!,
        leaderAlignment: () => this.pcStats(script)[19]!,
      })
    })
    const pending: PendingSocial = {
      api,
      currentInterlocutor: nativeInterlocutor,
      adjustCampaignAlignment: protect((before: number, delta: number) => {
        const change = originalQuestAlignment(before, delta)
        if (change.followerFlags) {
          //4411C0 visits the direct stored list in order, with no recursive walk.
          for (const id of party.activeFollowers(pcId)) {
            if (!this.targets.has(id) || party.leaderId(id) !== pcId)
              unsupported('alignment follower requires its reviewed direct party owner')
            this.#readFlags(id, script)
            const row = flags.find(row => row.id === id)!
            row.npcFlags = (row.npcFlags | change.followerFlags) >>> 0
            row.critterFlags2 = (row.critterFlags2 | change.followerCritterFlags2) >>> 0
          }
        }
        return change.alignment
      }),
      advanceScriptQuest: protect((questId: number, state: number, giverId: string | null) => {
        if (!campaign || !campaignHost) unsupported('original script campaign is unavailable')
        if (giverId !== null) check(giverId)
        campaign.advanceQuest(pcId, questId, state, giverId, script, campaignHost)
      }),
      seal: () => {
        if (automatic) seal()
      },
    }
    // Retain the defining protected closures before the legacy pending object
    // is published through its ambient WeakMap API.
    equipmentApply(equipmentWeakSet, this.#nativeAgendaReads, [
      script,
      equipmentFreeze({
        pending,
        interlocutor: nativeInterlocutor,
        reaction: nativeReaction,
        met: nativeMet,
        followerLeader,
        followerAdmission,
        followerDeparture,
        followerFlags,
      }),
    ])
    this.pendingSocial.set(script, pending)
    socialPlanningWeakSet.call(this.#planningPending, script, { entry: pending, party })
    return api
  }
}

const socialPlanningCapture = OriginalConversationState.prototype.capturePlanningLeader,
  socialPlanningRead = OriginalConversationState.prototype.readPlanningLeader,
  socialPlanningDispose = OriginalConversationState.prototype.disposePlanningLeader
const socialFollowerReads = (
  OriginalConversationState.prototype as unknown as { followerReads(draft: ScriptTransactionDraft): NativeAgendaReads }
).followerReads
export function captureOriginalSocialPlanningLeader(
  owner: OriginalConversationState,
  bindings: OriginalSocialPlanningLeaderBindings,
  draft: ScriptTransactionDraft,
  id: string,
): OriginalSocialPlanningLeader {
  return socialPlanningCapture.call(owner, bindings, draft, id)
}
export function readOriginalSocialPlanningLeader(
  owner: OriginalConversationState,
  cap: OriginalSocialPlanningLeader,
  draft: ScriptTransactionDraft,
  rewound = false,
): PartyPlanningLeaderValues {
  return socialPlanningRead.call(owner, cap, draft, rewound)
}
export function assertOriginalSocialPlanningLeader(
  owner: OriginalConversationState,
  cap: OriginalSocialPlanningLeader,
  draft: ScriptTransactionDraft,
  rewound = false,
): void {
  socialPlanningRead.call(owner, cap, draft, rewound)
}
export function disposeOriginalSocialPlanningLeader(
  owner: OriginalConversationState,
  cap: OriginalSocialPlanningLeader,
): void {
  socialPlanningDispose.call(owner, cap)
}

const socialEquipmentEntity = (
    OriginalConversationState.prototype as unknown as { entity(id: string): AuthorityEntity }
  ).entity,
  socialEquipmentReadFlags = OriginalConversationState.prototype.readFlags,
  socialEquipmentFlagCandidate = (
    OriginalConversationState.prototype as unknown as { flagCandidate(script: ScriptTransactionDraft): PendingFlags }
  ).flagCandidate,
  socialEquipmentEnroll = OriginalConversationState.prototype.enrollNpcEquipment,
  socialEquipmentRead = OriginalConversationState.prototype.readNpcEquipmentFlags,
  socialEquipmentDraftRead = OriginalConversationState.prototype.readNpcEquipmentDraftFlags,
  socialEquipmentStage = OriginalConversationState.prototype.stageNpcEquipmentFlags
export function enrollOriginalSocialNpcEquipment(
  social: OriginalConversationState,
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
): void {
  equipmentApply(socialEquipmentEnroll, social, [owner, expected])
}
export function readOriginalSocialNpcEquipmentFlags(
  social: OriginalConversationState,
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
  restoring?: Parameters<OriginalConversationState['readNpcEquipmentFlags']>[2],
): Readonly<{ npcFlags: number; critterFlags2: number }> {
  return equipmentApply(socialEquipmentRead, social, [owner, expected, restoring])
}
export function stageOriginalSocialNpcEquipmentFlags(
  social: OriginalConversationState,
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
  before: number,
  after: number,
  draft: ScriptTransactionDraft,
): void {
  equipmentApply(socialEquipmentStage, social, [owner, expected, before, after, draft])
}
function equipmentContext(value: OriginalSocialNpcEquipmentRestoreContext): OriginalSocialNpcEquipmentRestoreContext {
  if (!value || typeof value !== 'object' || types.isProxy(value) || socialPlanningKeys(value).length !== 5)
    unsupported('exact Source equipment restore context required')
  const data = (key: string) => {
    const d = socialPlanningDescriptor(value, key)
    if (!d || !socialPlanningHasOwn(d, 'value')) unsupported('Source equipment restore context must be DATA')
    return d.value
  }
  return equipmentFreeze({
    owner: data('owner'),
    root: data('root'),
    token: data('token'),
    generation: data('generation'),
    transaction: data('transaction'),
  }) as OriginalSocialNpcEquipmentRestoreContext
}
export function bindOriginalSocialNpcEquipmentRestore(
  social: OriginalConversationState,
  proof: OriginalSocialNpcEquipmentRestore,
  supplied: OriginalSocialNpcEquipmentRestoreContext,
): void {
  const context = equipmentContext(supplied),
    work =
      proof && typeof proof === 'object' && !types.isProxy(proof)
        ? (equipmentApply(equipmentWeakGet, equipmentRestores, [proof]) as EquipmentRestore | undefined)
        : undefined
  if (!work || !work.needsEquipment || equipmentApply(equipmentDeref, work.social, []) !== social || work.binding)
    unsupported('foreign rebound or expired Social equipment restore proof')
  if (
    work.agendaBinding &&
    (equipmentApply(equipmentDeref, work.agendaBinding.root, []) !== context.root ||
      equipmentApply(equipmentDeref, work.agendaBinding.generation, []) !== context.generation)
  )
    unsupported('Source flag restore roles use different generations')
  equipmentRestoreOwner(context, proof)
  const participant = equipmentApply(equipmentDeref, work.participant, []) as PreparedScriptParticipant | undefined,
    flags =
      participant &&
      (equipmentApply(equipmentWeakGet, equipmentFlagWrites, [participant]) as EquipmentFlagWrites | undefined)
  if (!flags || flags.phase() !== 'prepared') unsupported('Social equipment restore proof must bind before apply')
  flags.checkEquipment(false)
  equipmentRestoreOwner(context, proof)
  work.binding = equipmentFreeze({
    owner: new EquipmentWeakRef(context.owner),
    root: new EquipmentWeakRef(context.root),
    token: new EquipmentWeakRef(context.token),
    generation: new EquipmentWeakRef(context.generation),
    transaction: new EquipmentWeakRef(context.transaction),
  })
}
export function readOriginalSocialNpcEquipmentRestore(
  social: OriginalConversationState,
  proof: OriginalSocialNpcEquipmentRestore,
  supplied: OriginalSocialNpcEquipmentRestoreContext,
  phase: 'before' | 'installed' | 'publication' | 'rollback-complete',
): void {
  if (phase !== 'before' && phase !== 'installed' && phase !== 'publication' && phase !== 'rollback-complete')
    unsupported('unknown Source equipment restore phase')
  const context = equipmentContext(supplied),
    work =
      proof && typeof proof === 'object' && !types.isProxy(proof)
        ? (equipmentApply(equipmentWeakGet, equipmentRestores, [proof]) as EquipmentRestore | undefined)
        : undefined,
    binding = work?.binding
  if (
    !work ||
    !binding ||
    equipmentApply(equipmentDeref, work.social, []) !== social ||
    equipmentApply(equipmentDeref, binding.owner, []) !== context.owner ||
    equipmentApply(equipmentDeref, binding.root, []) !== context.root ||
    equipmentApply(equipmentDeref, binding.token, []) !== context.token ||
    equipmentApply(equipmentDeref, binding.generation, []) !== context.generation ||
    equipmentApply(equipmentDeref, binding.transaction, []) !== context.transaction
  )
    unsupported('foreign or expired bound Social equipment restore proof')
  equipmentRestoreOwner(context, proof)
  const participant = equipmentApply(equipmentDeref, work.participant, []) as PreparedScriptParticipant | undefined,
    flags =
      participant &&
      (equipmentApply(equipmentWeakGet, equipmentFlagWrites, [participant]) as EquipmentFlagWrites | undefined),
    after = phase === 'installed' || phase === 'publication'
  if (
    !flags ||
    (phase === 'before'
      ? flags.phase() !== 'prepared'
      : after
        ? flags.phase() !== 'applied'
        : flags.phase() !== 'undone')
  )
    unsupported('Social equipment restore flag-write phase differs')
  flags.checkEquipment(after)
  equipmentRestoreOwner(context, proof)
  assertAgendaFlagWriteRestore(social, proof, phase)
}

function assertEquipmentFlagWriteRestore(
  social: OriginalConversationState,
  proof: OriginalSocialNpcEquipmentRestore,
  agendaPhase?: AgendaSocialFlagPhase['phase'],
): void {
  const work = equipmentApply(equipmentWeakGet, equipmentRestores, [proof]) as EquipmentRestore | undefined,
    binding = work?.binding
  if (!work || !binding || equipmentApply(equipmentDeref, work.social, []) !== social)
    unsupported('Source equipment flag writes require the bound actual restore')
  const owner = equipmentApply(equipmentDeref, binding.owner, []) as AuthorityOriginalNpcEquipment | undefined,
    root = equipmentApply(equipmentDeref, binding.root, []) as
      | AuthorityOriginalNpcEquipmentExpected['root']
      | undefined,
    token = equipmentApply(equipmentDeref, binding.token, []) as object | undefined,
    generation = equipmentApply(equipmentDeref, binding.generation, []) as
      | AuthorityOriginalSourceRestoreGeneration
      | undefined,
    transaction = equipmentApply(equipmentDeref, binding.transaction, []) as object | undefined
  if (!owner || !root || !token || !generation || !transaction) unsupported('Source equipment restore owner expired')
  equipmentRestoreOwner({ owner, root, token, generation, transaction }, proof)
  const participant = equipmentApply(equipmentDeref, work.participant, []) as PreparedScriptParticipant | undefined,
    flags =
      participant &&
      (equipmentApply(equipmentWeakGet, equipmentFlagWrites, [participant]) as EquipmentFlagWrites | undefined)
  if (!flags) unsupported('Source flag restore participant expired')
  assertAgendaFlagWriteRestore(
    social,
    proof,
    agendaPhase ??
      (flags.phase() === 'prepared' ? 'before' : flags.phase() === 'applied' ? 'installed' : 'rollback-complete'),
  )
}

export function readOriginalSocialNpcEquipmentDraftFlags(
  social: OriginalConversationState,
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
  draft: ScriptTransactionDraft,
): Readonly<{ npcFlags: number; critterFlags2: number }> {
  return equipmentApply(socialEquipmentDraftRead, social, [owner, expected, draft])
}

function equipmentRestoring(value: EquipmentSocialFlagPhase): EquipmentSocialFlagPhase {
  if (!value || typeof value !== 'object' || types.isProxy(value) || socialPlanningKeys(value).length !== 3)
    unsupported('exact Source equipment flag phase required')
  const data = (key: string) => {
      const d = socialPlanningDescriptor(value, key)
      if (!d || !socialPlanningHasOwn(d, 'value')) unsupported('Source equipment flag phase must be DATA')
      return d.value
    },
    phase = data('phase')
  if (phase !== 'before' && phase !== 'installed' && phase !== 'publication' && phase !== 'rollback-complete')
    unsupported('unknown Source equipment flag phase')
  return equipmentFreeze({
    context: equipmentContext(data('context') as OriginalSocialNpcEquipmentRestoreContext),
    proof: data('proof') as OriginalSocialNpcEquipmentRestore,
    phase,
  })
}

const socialAgendaEnroll = OriginalConversationState.prototype.enrollNpcAgenda,
  socialAgendaRead = OriginalConversationState.prototype.readNpcAgendaFlags,
  socialAgendaDraftRead = OriginalConversationState.prototype.readNpcAgendaDraftFlags,
  socialAgendaStage = OriginalConversationState.prototype.stageNpcAgendaFlags
export function enrollOriginalSocialNpcAgenda(
  social: OriginalConversationState,
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
): void {
  equipmentApply(socialAgendaEnroll, social, [owner, expected])
}
export function readOriginalSocialNpcAgendaFlags(
  social: OriginalConversationState,
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  restoring?: AgendaSocialFlagPhase,
): Readonly<{ npcFlags: number; critterFlags2: number }> {
  return equipmentApply(socialAgendaRead, social, [owner, expected, restoring])
}
export function readOriginalSocialNpcAgendaDraftFlags(
  social: OriginalConversationState,
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  draft: ScriptTransactionDraft,
): Readonly<{ npcFlags: number; critterFlags2: number }> {
  return equipmentApply(socialAgendaDraftRead, social, [owner, expected, draft])
}
export function stageOriginalSocialNpcAgendaFlags(
  social: OriginalConversationState,
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  before: number,
  after: number,
  draft: ScriptTransactionDraft,
): void {
  equipmentApply(socialAgendaStage, social, [owner, expected, before, after, draft])
}
function agendaContext(value: OriginalSocialNpcAgendaRestoreContext): OriginalSocialNpcAgendaRestoreContext {
  if (!value || typeof value !== 'object' || types.isProxy(value) || socialPlanningKeys(value).length !== 5)
    unsupported('exact Source agenda restore context required')
  const data = (key: string) => {
    const d = socialPlanningDescriptor(value, key)
    if (!d || !socialPlanningHasOwn(d, 'value')) unsupported('Source agenda restore context must be DATA')
    return d.value
  }
  return equipmentFreeze({
    owner: data('owner'),
    root: data('root'),
    token: data('token'),
    generation: data('generation'),
    transaction: data('transaction'),
  }) as OriginalSocialNpcAgendaRestoreContext
}
export function bindOriginalSocialNpcAgendaRestore(
  social: OriginalConversationState,
  proof: OriginalSocialNpcEquipmentRestore,
  supplied: OriginalSocialNpcAgendaRestoreContext,
): void {
  const context = agendaContext(supplied),
    work =
      proof && typeof proof === 'object' && !types.isProxy(proof)
        ? (equipmentApply(equipmentWeakGet, equipmentRestores, [proof]) as EquipmentRestore | undefined)
        : undefined
  if (!work || !work.needsAgenda || equipmentApply(equipmentDeref, work.social, []) !== social || work.agendaBinding)
    unsupported('foreign rebound or expired Social agenda restore proof')
  if (
    work.binding &&
    (equipmentApply(equipmentDeref, work.binding.root, []) !== context.root ||
      equipmentApply(equipmentDeref, work.binding.generation, []) !== context.generation)
  )
    unsupported('Source flag restore roles use different generations')
  agendaRestoreOwner(context, proof, 'before')
  const participant = equipmentApply(equipmentDeref, work.participant, []) as PreparedScriptParticipant | undefined,
    flags =
      participant &&
      (equipmentApply(equipmentWeakGet, equipmentFlagWrites, [participant]) as EquipmentFlagWrites | undefined)
  if (!flags || flags.phase() !== 'prepared') unsupported('Social agenda restore proof must bind before apply')
  flags.checkEquipment(false)
  agendaRestoreOwner(context, proof, 'before')
  work.agendaBinding = equipmentFreeze({
    owner: new EquipmentWeakRef(context.owner),
    root: new EquipmentWeakRef(context.root),
    token: new EquipmentWeakRef(context.token),
    generation: new EquipmentWeakRef(context.generation),
    transaction: new EquipmentWeakRef(context.transaction),
  })
}
function assertAgendaFlagWriteRestore(
  social: OriginalConversationState,
  proof: OriginalSocialNpcEquipmentRestore,
  phase: AgendaSocialFlagPhase['phase'],
): void {
  const work = equipmentApply(equipmentWeakGet, equipmentRestores, [proof]) as EquipmentRestore | undefined
  if (!work || equipmentApply(equipmentDeref, work.social, []) !== social)
    unsupported('Source flag restore proof expired')
  if (!work.needsAgenda) return
  const binding = work.agendaBinding
  if (!binding) unsupported('Source agenda flag writes require the bound actual restore')
  const owner = equipmentApply(equipmentDeref, binding.owner, []) as AuthorityOriginalNpcAgenda | undefined,
    root = equipmentApply(equipmentDeref, binding.root, []) as AuthorityOriginalNpcAgendaExpected['root'] | undefined,
    token = equipmentApply(equipmentDeref, binding.token, []) as object | undefined,
    generation = equipmentApply(equipmentDeref, binding.generation, []) as
      | AuthorityOriginalSourceRestoreGeneration
      | undefined,
    transaction = equipmentApply(equipmentDeref, binding.transaction, []) as object | undefined
  if (!owner || !root || !token || !generation || !transaction) unsupported('Source agenda restore owner expired')
  agendaRestoreOwner({ owner, root, token, generation, transaction }, proof, phase)
}
export function readOriginalSocialNpcAgendaRestore(
  social: OriginalConversationState,
  proof: OriginalSocialNpcEquipmentRestore,
  supplied: OriginalSocialNpcAgendaRestoreContext,
  phase: AgendaSocialFlagPhase['phase'],
): void {
  if (phase !== 'before' && phase !== 'installed' && phase !== 'publication' && phase !== 'rollback-complete')
    unsupported('unknown Source agenda restore phase')
  const context = agendaContext(supplied),
    work =
      proof && typeof proof === 'object' && !types.isProxy(proof)
        ? (equipmentApply(equipmentWeakGet, equipmentRestores, [proof]) as EquipmentRestore | undefined)
        : undefined,
    binding = work?.agendaBinding
  if (
    !work ||
    !binding ||
    equipmentApply(equipmentDeref, work.social, []) !== social ||
    equipmentApply(equipmentDeref, binding.owner, []) !== context.owner ||
    equipmentApply(equipmentDeref, binding.root, []) !== context.root ||
    equipmentApply(equipmentDeref, binding.token, []) !== context.token ||
    equipmentApply(equipmentDeref, binding.generation, []) !== context.generation ||
    equipmentApply(equipmentDeref, binding.transaction, []) !== context.transaction
  )
    unsupported('foreign or expired bound Social agenda restore proof')
  assertAgendaFlagWriteRestore(social, proof, phase)
  const participant = equipmentApply(equipmentDeref, work.participant, []) as PreparedScriptParticipant | undefined,
    flags =
      participant &&
      (equipmentApply(equipmentWeakGet, equipmentFlagWrites, [participant]) as EquipmentFlagWrites | undefined),
    after = phase === 'installed' || phase === 'publication'
  if (
    !flags ||
    (phase === 'before'
      ? flags.phase() !== 'prepared'
      : after
        ? flags.phase() !== 'applied'
        : flags.phase() !== 'undone')
  )
    unsupported('Social agenda restore flag-write phase differs')
  // All enrolled source roles must bind the same real flag writer before it is read.
  assertEquipmentFlagWriteRestore(social, proof, phase)
  flags.checkEquipment(after)
  assertAgendaFlagWriteRestore(social, proof, phase)
}
function agendaRestoring(value: AgendaSocialFlagPhase): AgendaSocialFlagPhase {
  if (!value || typeof value !== 'object' || types.isProxy(value) || socialPlanningKeys(value).length !== 3)
    unsupported('exact Source agenda flag phase required')
  const data = (key: string) => {
      const d = socialPlanningDescriptor(value, key)
      if (!d || !socialPlanningHasOwn(d, 'value')) unsupported('Source agenda flag phase must be DATA')
      return d.value
    },
    phase = data('phase')
  if (phase !== 'before' && phase !== 'installed' && phase !== 'publication' && phase !== 'rollback-complete')
    unsupported('unknown Source agenda flag phase')
  return equipmentFreeze({
    context: agendaContext(data('context') as OriginalSocialNpcAgendaRestoreContext),
    proof: data('proof') as OriginalSocialNpcEquipmentRestore,
    phase,
  })
}

const socialNativeInterlocutorRead = OriginalConversationState.prototype.readNativeCurrentInterlocutor
export function readOriginalSocialCurrentInterlocutor(
  social: OriginalConversationState,
  id: string,
  draft: ScriptTransactionDraft,
): string | null {
  return equipmentApply(socialNativeInterlocutorRead, social, [id, draft])
}

const socialAgendaNativePcStats = (
    OriginalConversationState.prototype as unknown as {
      pcStats(script?: ScriptTransactionDraft): Readonly<Record<number, number>>
    }
  ).pcStats,
  socialAgendaNativeNpcStats = (
    OriginalConversationState.prototype as unknown as { nativeNpcStats(id: string): Readonly<Record<number, number>> }
  ).nativeNpcStats,
  socialAgendaNativeSource = (
    OriginalConversationState.prototype as unknown as { source(id: string): ReturnType<typeof originalSocialActor> }
  ).source,
  socialAgendaNativeReactionFacts = (
    OriginalConversationState.prototype as unknown as {
      reactionFacts(
        id: string,
        script?: ScriptTransactionDraft,
        reviewedStats?: Readonly<Record<number, number>>,
      ): OriginalReactionFacts
    }
  ).reactionFacts,
  socialAgendaNativeCommerce = (
    OriginalConversationState.prototype as unknown as {
      commerceDraft(script: ScriptTransactionDraft): OriginalConversationWorldDraft
    }
  ).commerceDraft,
  socialAgendaNativeStat = OriginalConversationState.prototype.readNativeAgendaStat,
  socialAgendaNativeReaction = OriginalConversationState.prototype.readNativeAgendaReaction
export function readOriginalSocialNpcAgendaStat(
  social: OriginalConversationState,
  id: string,
  index: 4 | 5 | 19,
  draft: ScriptTransactionDraft,
): number {
  return equipmentApply(socialAgendaNativeStat, social, [id, index, draft]) as number
}
export function readOriginalSocialNpcAgendaReaction(
  social: OriginalConversationState,
  npcId: string,
  draft: ScriptTransactionDraft,
): number {
  return equipmentApply(socialAgendaNativeReaction, social, [npcId, draft]) as number
}

const socialPlanningMetadataEngine = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  socialPlanningInner = OriginalConversationState.prototype.assertPlanningBeforeEngineUndo
const socialCombatCapture = OriginalConversationState.prototype.captureCombatLinks,
  socialCombatRead = OriginalConversationState.prototype.readCombatLinks
const socialCombatFlags = OriginalConversationState.prototype.readCombatNpcFlags
const socialImpactBind = OriginalConversationState.prototype.bindNpcImpactWorld,
  socialImpactRead = OriginalConversationState.prototype.readNpcImpactFlags,
  socialImpactStage = OriginalConversationState.prototype.stageNpcImpactFlags
const socialNativeEquipmentBind = OriginalConversationState.prototype.bindNativeEquipmentWorld,
  socialNativeEquipmentRead = OriginalConversationState.prototype.readNativeEquipmentFlags,
  socialNativeEquipmentStage = OriginalConversationState.prototype.stageNativeEquipmentFlags
export function bindOriginalSocialNativeEquipmentWorld(
  owner: OriginalConversationState,
  world: AuthorityOriginalSpellWorld,
): void {
  equipmentApply(socialNativeEquipmentBind, owner, [world])
}
export function readOriginalSocialNativeEquipmentFlags(
  owner: OriginalConversationState,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return equipmentApply(socialNativeEquipmentRead, owner, [world, actor, draft])
}
export function stageOriginalSocialNativeEquipmentFlags(
  owner: OriginalConversationState,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  equipmentApply(socialNativeEquipmentStage, owner, [world, actor, draft])
}
export function bindOriginalSocialNpcImpactWorld(
  owner: OriginalConversationState,
  world: AuthorityOriginalSpellWorld,
): void {
  socialImpactBind.call(owner, world)
}
export function readOriginalSocialNpcImpactFlags(
  owner: OriginalConversationState,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return socialImpactRead.call(owner, world, actor, draft)
}
export function stageOriginalSocialNpcImpactFlags(
  owner: OriginalConversationState,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  socialImpactStage.call(owner, world, actor, draft)
}
export function captureOriginalSocialCombatLinks(
  owner: OriginalConversationState,
  bindings: OriginalSocialPlanningLeaderBindings,
  draft: ScriptTransactionDraft,
  id: string,
): OriginalSocialPlanningLeader {
  return socialCombatCapture.call(owner, bindings, draft, id)
}
export function readOriginalSocialCombatLinks(
  owner: OriginalConversationState,
  cap: OriginalSocialPlanningLeader,
  draft: ScriptTransactionDraft,
): ReturnType<OriginalConversationState['readCombatLinks']> {
  return socialCombatRead.call(owner, cap, draft)
}
export function readOriginalSocialCombatNpcFlags(
  owner: OriginalConversationState,
  cap: OriginalSocialPlanningLeader,
  draft: ScriptTransactionDraft,
): ReturnType<OriginalConversationState['readCombatNpcFlags']> {
  return socialCombatFlags.call(owner, cap, draft)
}
let socialAttackRoutes:
  | Readonly<
      Pick<
        typeof import('./AuthorityOriginalAttackNative'),
        'readAuthorityOriginalAttackNativeBindings' | 'assertAuthorityOriginalAttackNativePlanningActorState'
      > &
        Pick<typeof import('./AuthorityOriginalSpellWorld'), 'readAuthorityOriginalAttackPlanningOwners'>
    >
  | undefined
function socialAttackPlanningRoutes() {
  if (!socialAttackRoutes) {
    const n = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative'),
      w = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    socialAttackRoutes = Object.freeze({
      readAuthorityOriginalAttackNativeBindings: n.readAuthorityOriginalAttackNativeBindings,
      assertAuthorityOriginalAttackNativePlanningActorState: n.assertAuthorityOriginalAttackNativePlanningActorState,
      readAuthorityOriginalAttackPlanningOwners: w.readAuthorityOriginalAttackPlanningOwners,
    })
  }
  return socialAttackRoutes
}
export function assertOriginalSocialPlanningBeforeEngineUndo(
  owner: OriginalConversationState,
  cap: OriginalSocialPlanningLeader,
  draft: ScriptTransactionDraft,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  state: AuthorityOriginalAttackNativeActorState,
): void {
  Reflect.apply(socialPlanningInner, owner, [cap, draft, native, capture, state])
}

const witnessBind = OriginalConversationState.prototype.bindNpcWitnessWorld,
  witnessStage = OriginalConversationState.prototype.stageNpcWitnessFlags
export function bindOriginalSocialNpcWitnessWorld(
  social: OriginalConversationState,
  world: AuthorityOriginalSpellWorld,
): void {
  equipmentApply(witnessBind, social, [world])
}
export function stageOriginalSocialNpcWitnessFlags(
  social: OriginalConversationState,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  equipmentApply(witnessStage, social, [world, actor, draft])
}

const nativeDeathLeaderStage = OriginalConversationState.prototype.stageNativeDeathLeader
export function stageOriginalSocialNativeDeathLeader(
  owner: OriginalConversationState,
  ...args: Parameters<OriginalConversationState['stageNativeDeathLeader']>
): void {
  Reflect.apply(nativeDeathLeaderStage, owner, args)
}
