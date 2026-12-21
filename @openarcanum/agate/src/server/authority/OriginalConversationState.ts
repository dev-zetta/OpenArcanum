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
import {
  EquipmentMap,
  EquipmentWeakMap,
  EquipmentWeakRef,
  NPC_CHECK_WIELD,
  agendaRestoreOwner,
  campaignStatReaders,
  equipmentApply,
  equipmentDeref,
  equipmentFlagWrites,
  equipmentFreeze,
  equipmentMapGet,
  equipmentRestoreOwner,
  equipmentRestores,
  equipmentWeakGet,
  socialPlanningDeref,
  socialPlanningDescriptor,
  socialPlanningHasOwn,
  socialPlanningKeys,
  socialPlanningWeakGet,
  unsupported,
  type AgendaRole,
  type AgendaSocialFlagPhase,
  type EquipmentFlagWrites,
  type EquipmentRestore,
  type EquipmentRole,
  type EquipmentSocialFlagPhase,
  type NativeAgendaReads,
  type NpcImpactSocialRole,
  type Options,
  type OriginalConversationSnapshot,
  type OriginalSocialGeneratedActor,
  type OriginalSocialGeneratedUniverse,
  type OriginalSocialNpcAgendaRestoreContext,
  type OriginalSocialNpcEquipmentRestore,
  type OriginalSocialNpcEquipmentRestoreContext,
  type OriginalSocialPlanningLeader,
  type OriginalSocialPlanningLeaderBindings,
  type PendingFlags,
  type PendingSocial,
  type PreparedGeneratedOriginalSocial,
  type SocialFlags,
  type SocialPlanningLeaderWork,
  type SocialPlanningPending,
} from './conversation-state/support'
import {
  _m__p_capturePlanningLinks as __p_capturePlanningLinksImpl,
  _m_assertPlanningBeforeEngineUndo as _assertPlanningBeforeEngineUndoImpl,
  _m__p_readPlanningLeader as __p_readPlanningLeaderImpl,
  _m_disposePlanningLeader as _disposePlanningLeaderImpl,
  _m_entity as _entityImpl,
  _m_validatePlayer as _validatePlayerImpl,
  _m_pcStats as _pcStatsImpl,
  _m_pcTechnologyTraining as _pcTechnologyTrainingImpl,
  _m_readReviewedAlignment as _readReviewedAlignmentImpl,
  _m_readReviewedFatePoints as _readReviewedFatePointsImpl,
  _m_readReviewedNeutralMagicTechAptitude as _readReviewedNeutralMagicTechAptitudeImpl,
  _m_reactionFacts as _reactionFactsImpl,
  _m_admission as _admissionImpl,
  _m_flagWrites as _flagWritesImpl,
  _m_prepareFlagWrites as _prepareFlagWritesImpl,
  _m_stageNativeDeathLeader as _stageNativeDeathLeaderImpl,
  _m_activeFollowers as _activeFollowersImpl,
  _m__p_readFlags as __p_readFlagsImpl,
  _m_enrollNpcEquipment as _enrollNpcEquipmentImpl,
  _m__p_equipmentRole as __p_equipmentRoleImpl,
  _m_readNpcEquipmentFlags as _readNpcEquipmentFlagsImpl,
  _m_readNpcEquipmentDraftFlags as _readNpcEquipmentDraftFlagsImpl,
  _m_stageNpcEquipmentFlags as _stageNpcEquipmentFlagsImpl,
  _m_enrollNpcAgenda as _enrollNpcAgendaImpl,
  _m__p_agendaRole as __p_agendaRoleImpl,
  _m_bindNpcWitnessWorld as _bindNpcWitnessWorldImpl,
  _m__p_witnessRole as __p_witnessRoleImpl,
  _m_stageNpcWitnessFlags as _stageNpcWitnessFlagsImpl,
  _m__p_sourceNpcMask as __p_sourceNpcMaskImpl,
  _m_bindNativeEquipmentWorld as _bindNativeEquipmentWorldImpl,
  _m__p_readNativeEquipmentRole as __p_readNativeEquipmentRoleImpl,
  _m_readNativeEquipmentFlags as _readNativeEquipmentFlagsImpl,
  _m_stageNativeEquipmentFlags as _stageNativeEquipmentFlagsImpl,
  _m_bindNpcImpactWorld as _bindNpcImpactWorldImpl,
  _m__p_readImpactRole as __p_readImpactRoleImpl,
  _m_readNpcImpactFlags as _readNpcImpactFlagsImpl,
  _m_stageNpcImpactFlags as _stageNpcImpactFlagsImpl,
  _m_readNpcAgendaFlags as _readNpcAgendaFlagsImpl,
  _m_readNpcAgendaDraftFlags as _readNpcAgendaDraftFlagsImpl,
  _m_stageNpcAgendaFlags as _stageNpcAgendaFlagsImpl,
  _m__p_equipmentRestoreResult as __p_equipmentRestoreResultImpl,
  _m_stageNativeAiFlags as _stageNativeAiFlagsImpl,
  _m_unmetGeneratedNpcReaction as _unmetGeneratedNpcReactionImpl,
  _m_bindScriptEngine as _bindScriptEngineImpl,
  _m_readBarterFacts as _readBarterFactsImpl,
  _m_flagCandidate as _flagCandidateImpl,
  _m_checkpointCheckWield as _checkpointCheckWieldImpl,
  _m_prepareRestore as _prepareRestoreImpl,
  _m_prepareGeneratedUniverse as _prepareGeneratedUniverseImpl,
  _m_prepareState as _prepareStateImpl,
  _m_expireWaits as _expireWaitsImpl,
  _m_adjustCampaignAlignment as _adjustCampaignAlignmentImpl,
  _m_advanceScriptQuest as _advanceScriptQuestImpl,
} from './conversation-state/methods-1'
import {
  _m_readNativeCurrentInterlocutor as _readNativeCurrentInterlocutorImpl,
  _m_readNativeMetBefore as _readNativeMetBeforeImpl,
  _m_readNativeAgendaStat as _readNativeAgendaStatImpl,
  _m_readNativeAgendaReaction as _readNativeAgendaReactionImpl,
  _m_stageFollowerLeaderCheck as _stageFollowerLeaderCheckImpl,
  _m_readFollowerSpeechTextFacts as _readFollowerSpeechTextFactsImpl,
  _m_followerReads as _followerReadsImpl,
  _m_createDraft as _createDraftImpl,
} from './conversation-state/methods-2'
export {
  readOriginalSocialCampaignPrimaryStats,
  type ApprenticeTrainingServices,
  type OriginalConversationSnapshot,
  type OriginalHealingServices,
  type OriginalSocialCampaignBindings,
  type OriginalSocialGeneratedActor,
  type OriginalSocialGeneratedUniverse,
  type OriginalSocialNpcAgendaInputRestore,
  type OriginalSocialNpcAgendaRestoreContext,
  type OriginalSocialNpcEquipmentInputRestore,
  type OriginalSocialNpcEquipmentRestore,
  type OriginalSocialNpcEquipmentRestoreContext,
  type OriginalSocialPlanningLeader,
  type OriginalSocialPlanningLeaderBindings,
  type PreparedGeneratedOriginalSocial,
  type SocialFlags,
} from './conversation-state/support'

export default class OriginalConversationState implements OriginalConversationWorld {
  readonly _p_raceReactions: OriginalRaceReactions | undefined
  readonly aptitudeBinding: {
    readonly critter: AuthorityEntity['critter']
    readonly stats: unknown
    readonly pc: unknown
    readonly spell: AuthorityEntity['spell']
    readonly spellFlags: unknown
  }
  readonly party: PartyMembership
  readonly reaction: OriginalReaction
  flags: readonly SocialFlags[]
  _p_equipmentRoles = new EquipmentMap<string, EquipmentRole>()
  _p_agendaRoles = new EquipmentMap<string, AgendaRole>()
  _p_impactRole: NpcImpactSocialRole | null = null
  _p_nativeEquipmentRole: NpcImpactSocialRole | null = null
  readonly pendingFlags = new WeakMap<ScriptTransactionDraft, PendingFlags>()
  readonly pendingSocial = new WeakMap<ScriptTransactionDraft, PendingSocial>()
  scriptEngine: ScriptEngine | null = null
  _p_planningOptions!: Options
  _p_planningParty!: PartyMembership
  _p_planningEngine: ScriptEngine | null = null
  _p_planningPendingSource = this.pendingSocial
  _p_nativeAgendaReads = new EquipmentWeakMap<ScriptTransactionDraft, NativeAgendaReads>()
  _p_planningPending = new WeakMap<ScriptTransactionDraft, SocialPlanningPending>()
  _p_planningLeaders = new WeakMap<OriginalSocialPlanningLeader, SocialPlanningLeaderWork>()
  _p_witnessDomain: {
    world: WeakRef<AuthorityOriginalSpellWorld>
    actors: ReadonlyMap<string, { actor: AuthorityEntity; sourceFlags: number }>
  } | null = null
  readonly initialParty: PartySnapshot
  readonly initialReaction: OriginalReactionSnapshot
  readonly entities: ReadonlyMap<string, AuthorityEntity>
  readonly identities: ReadonlyMap<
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
  readonly reviewed: ReadonlyMap<string, Readonly<Record<number, number>>>
  readonly sourceById: ReadonlyMap<string, string>
  readonly generated: ReadonlyMap<string, OriginalGeneratedSpeakerBinding>
  readonly merchants: ReadonlyMap<string, ReviewedOriginalMerchant>
  readonly targets: ReadonlySet<string>
  generatedActive: ReadonlyMap<string, boolean> = new Map()
  generatedLineage: ((actor: OriginalSocialGeneratedActor, entity: AuthorityEntity) => void) | null = null
  readonly fixed: {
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

  constructor(readonly options: Options) {
    const { catalog, player } = options
    this._p_raceReactions = options.raceReactions
    if (this._p_raceReactions) originalRaceReactionAdjustment(this._p_raceReactions, 0, 0)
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
    this._p_planningOptions = options
    this._p_planningParty = this.party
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
    return this._p_capturePlanningLinks(bindings, draft, id, false)
  }
  /** This ledger was initialized from actual Source CRITTER_FOLLOWER_IDX and
   * NPC_LEADER references. Preserve its candidate ordering and direct links. */
  captureCombatLinks(
    bindings: OriginalSocialPlanningLeaderBindings,
    draft: ScriptTransactionDraft,
    id: string,
  ): OriginalSocialPlanningLeader {
    return this._p_capturePlanningLinks(bindings, draft, id, true)
  }
  _p_capturePlanningLinks(bindings: OriginalSocialPlanningLeaderBindings, draft: ScriptTransactionDraft, id: string, combat: boolean) {
    return __p_capturePlanningLinksImpl(this, bindings, draft, id, combat)
  }
  /** Passive: exact captured native Script/Party state; no draft method,
   * Source review, leader callback, reaction/stat/flag supplier or getter. */
  readPlanningLeader(
    cap: OriginalSocialPlanningLeader,
    draft: ScriptTransactionDraft,
    rewound = false,
  ): PartyPlanningLeaderValues {
    return this._p_readPlanningLeader(cap, draft, rewound, true)
  }
  readCombatLinks(
    cap: OriginalSocialPlanningLeader,
    draft: ScriptTransactionDraft,
  ): ReturnType<PartyMembership['readPlanningCombatLinks']> {
    // Script metadata proves the actual retained draft without requiring its
    // unrelated attachment/Off prefix to remain unchanged after this read.
    this._p_readPlanningLeader(cap, draft, false, false)
    const work = socialPlanningWeakGet.call(this._p_planningLeaders, cap) as SocialPlanningLeaderWork,
      party = socialPlanningDeref.call(work.party) as PartyMembership
    return readPartyPlanningCombatLinks(party, work.partyProof)
  }
  readCombatNpcFlags(
    cap: OriginalSocialPlanningLeader,
    draft: ScriptTransactionDraft,
  ): Readonly<{ npcFlags: number; critterFlags2: number }> {
    this._p_readPlanningLeader(cap, draft, false, false)
    const work = socialPlanningWeakGet.call(this._p_planningLeaders, cap) as SocialPlanningLeaderWork
    if (!work.combat || this.options !== this._p_planningOptions || this.scriptEngine !== this._p_planningEngine)
      unsupported('combat flag ledger owner changed')
    return this._p_readFlags(work.id, draft)
  }
  assertPlanningBeforeEngineUndo(cap: OriginalSocialPlanningLeader, draft: ScriptTransactionDraft, native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, nativeState: AuthorityOriginalAttackNativeActorState) {
    return _assertPlanningBeforeEngineUndoImpl(this, cap, draft, native, capture, nativeState)
  }
  _p_readPlanningLeader(cap: OriginalSocialPlanningLeader, draft: ScriptTransactionDraft, rewound: boolean, fullScript: boolean) {
    return __p_readPlanningLeaderImpl(this, cap, draft, rewound, fullScript)
  }
  disposePlanningLeader(cap: OriginalSocialPlanningLeader) {
    return _disposePlanningLeaderImpl(this, cap)
  }
  entity(id: string) {
    return _entityImpl(this, id)
  }
  source(id: string) {
    return originalSocialActor(this.options.catalog, this.sourceById.get(id) ?? id)
  }
  validatePlayer() {
    return _validatePlayerImpl(this)
  }
  pcStats(script?: ScriptTransactionDraft) {
    return _pcStatsImpl(this, script)
  }
  /** Native4150D0 TR uses unified IDs12..15 as tech slots0..3. Training
   * remains the immutable Source word's bits6..7: canonical CharacterSkills
   * owns only the low-six-bit POINTS and has no technology-training writer.
   * Do not widen the twelve-word Campaign save/train policy for this read. */
  pcTechnologyTraining(skillId: number, script: ScriptTransactionDraft) {
    return _pcTechnologyTrainingImpl(this, skillId, script)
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
  readReviewedAlignment(script?: ScriptTransactionDraft) {
    return _readReviewedAlignmentImpl(this, script)
  }
  readReviewedFatePoints(script?: ScriptTransactionDraft) {
    return _readReviewedFatePointsImpl(this, script)
  }
  npcStats(id: string) {
    return this.reviewed.get(id) ?? unsupported(`no reviewed effective stats for ${id}`)
  }
  /** Native reads also cover actual registered ordinary Source NPCs which are
   * not dialogue targets. This does not add to the shared dialogue review. */
  nativeNpcStats(id: string): Readonly<Record<number, number>> {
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
  readReviewedNeutralMagicTechAptitude(terrain: OriginalItemBirthTerrain, script?: ScriptTransactionDraft) {
    return _readReviewedNeutralMagicTechAptitudeImpl(this, terrain, script)
  }
  magicTechAptitude(script?: ScriptTransactionDraft): number | undefined {
    const value = this.options.originalMagicTechAptitude?.(this.options.player, script)
    if (value === undefined) return undefined
    if (!integer(value) || value < -100 || value > 100) unsupported('reviewed effective original stat16 is required')
    return value
  }
  clock(script?: ScriptTransactionDraft) {
    return { clockMilliseconds: (script ? script.gameClockMs() : this.options.clockMs()) % 0x100000000 }
  }
  reactionFacts(id: string, script?: ScriptTransactionDraft, reviewedStats?: Readonly<Record<number, number>>) {
    return _reactionFactsImpl(this, id, script, reviewedStats)
  }
  adjustFacts(id: string, party: PartyMembershipDraft, script?: ScriptTransactionDraft) {
    return {
      ...this.clock(script),
      pcAdjustmentEffects: 'identity' as const,
      mindControllerId: null,
      pcExtraordinaryCharisma: this.pcStats(script)[7]! >= 20,
      pcLeaderId: party.pcLeaderId(id),
      immediateLeaderId: party.leaderId(id),
    }
  }
  admission(id: string, party: PartyMembershipDraft, reaction: OriginalReactionDraft, script?: ScriptTransactionDraft) {
    return _admissionImpl(this, id, party, reaction, script)
  }
  inventoryNames(id: string, script?: ScriptTransactionDraft): readonly number[] {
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
  followers(party: PartyMembershipDraft): readonly string[] {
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
  flagWrites(flags: readonly SocialFlags[], resolve: (id: string) => AuthorityEntity = id => this.entity(id)) {
    return _flagWritesImpl(this, flags, resolve)
  }
  prepareFlagWrites(flags: readonly SocialFlags[], resolve: (id: string) => AuthorityEntity = id => this.entity(id)) {
    return _prepareFlagWritesImpl(this, flags, resolve)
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
  stageNativeDeathLeader(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, script: ScriptTransactionDraft) {
    return _stageNativeDeathLeaderImpl(this, world, actor, script)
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
  activeFollowers(id: string, script?: ScriptTransactionDraft) {
    return _activeFollowersImpl(this, id, script)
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
    return this._p_readFlags(id, script)
  }
  _p_readFlags(id: string, script?: ScriptTransactionDraft) {
    return __p_readFlagsImpl(this, id, script)
  }
  /** Private Source roles are minted by the actual ready equipment service,
   * never by a catalog row, actor id, generated merchant or supplied flag map. */
  enrollNpcEquipment(owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected) {
    return _enrollNpcEquipmentImpl(this, owner, supplied)
  }
  _p_equipmentRole(owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected, restoring = false) {
    return __p_equipmentRoleImpl(this, owner, supplied, restoring)
  }
  _p_equipmentAt(id: string): EquipmentRole | undefined {
    const role = equipmentApply(equipmentMapGet, this._p_equipmentRoles, [id]) as EquipmentRole | undefined
    if (role) {
      const owner = equipmentApply(equipmentDeref, role.owner, []) as AuthorityOriginalNpcEquipment | undefined
      if (!owner) unsupported('Source equipment Social owner expired')
      this._p_equipmentRole(owner, role.expected)
    }
    return role
  }
  readNpcEquipmentFlags(owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected, restoring?: EquipmentSocialFlagPhase) {
    return _readNpcEquipmentFlagsImpl(this, owner, supplied, restoring)
  }
  readNpcEquipmentDraftFlags(owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected, script: ScriptTransactionDraft) {
    return _readNpcEquipmentDraftFlagsImpl(this, owner, supplied, script)
  }
  stageNpcEquipmentFlags(owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected, before: number, after: number, script: ScriptTransactionDraft) {
    return _stageNpcEquipmentFlagsImpl(this, owner, supplied, before, after, script)
  }
  enrollNpcAgenda(owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected) {
    return _enrollNpcAgendaImpl(this, owner, supplied)
  }
  _p_agendaRole(owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected, restoring = false) {
    return __p_agendaRoleImpl(this, owner, supplied, restoring)
  }
  _p_agendaAt(id: string, restoring = false): AgendaRole | undefined {
    const role = equipmentApply(equipmentMapGet, this._p_agendaRoles, [id]) as AgendaRole | undefined
    if (role) {
      const owner = equipmentApply(equipmentDeref, role.owner, []) as AuthorityOriginalNpcAgenda | undefined
      if (!owner) unsupported('Source agenda Social owner expired')
      this._p_agendaRole(owner, role.expected, restoring)
    }
    return role
  }
  bindNpcWitnessWorld(world: AuthorityOriginalSpellWorld) {
    return _bindNpcWitnessWorldImpl(this, world)
  }
  _p_witnessRole(id: string) {
    return __p_witnessRoleImpl(this, id)
  }
  stageNpcWitnessFlags(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, script: ScriptTransactionDraft) {
    return _stageNpcWitnessFlagsImpl(this, world, actor, script)
  }
  _p_sourceNpcMask(id: string, restoring = false) {
    return __p_sourceNpcMaskImpl(this, id, restoring)
  }
  /** Separate initial Source declaration for the Native actor. This grants
   * only the original equipment dirty-bit clear, not a second inventory writer. */
  bindNativeEquipmentWorld(world: AuthorityOriginalSpellWorld) {
    return _bindNativeEquipmentWorldImpl(this, world)
  }
  _p_readNativeEquipmentRole() {
    return __p_readNativeEquipmentRoleImpl(this)
  }
  readNativeEquipmentFlags(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, script?: ScriptTransactionDraft) {
    return _readNativeEquipmentFlagsImpl(this, world, actor, script)
  }
  stageNativeEquipmentFlags(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, script: ScriptTransactionDraft) {
    return _stageNativeEquipmentFlagsImpl(this, world, actor, script)
  }
  /** Only a real Native World can enroll its separately declared Source
   * target. Its exact impact/combat operations own the reaction flag bits;
   * dialogue and generator roles stay separate. */
  bindNpcImpactWorld(world: AuthorityOriginalSpellWorld) {
    return _bindNpcImpactWorldImpl(this, world)
  }
  _p_readImpactRole() {
    return __p_readImpactRoleImpl(this)
  }
  readNpcImpactFlags(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, script?: ScriptTransactionDraft) {
    return _readNpcImpactFlagsImpl(this, world, actor, script)
  }
  stageNpcImpactFlags(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, script: ScriptTransactionDraft) {
    return _stageNpcImpactFlagsImpl(this, world, actor, script)
  }
  readNpcAgendaFlags(owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected, restoring?: AgendaSocialFlagPhase) {
    return _readNpcAgendaFlagsImpl(this, owner, supplied, restoring)
  }
  readNpcAgendaDraftFlags(owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected, script: ScriptTransactionDraft) {
    return _readNpcAgendaDraftFlagsImpl(this, owner, supplied, script)
  }
  stageNpcAgendaFlags(owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected, before: number, after: number, script: ScriptTransactionDraft) {
    return _stageNpcAgendaFlagsImpl(this, owner, supplied, before, after, script)
  }
  _p_equipmentRestoreResult<T extends { party: PartySnapshot; participants: readonly PreparedScriptParticipant[] }>(result: T, participant: PreparedScriptParticipant) {
    return __p_equipmentRestoreResultImpl(this, result, participant)
  }
  stageNativeAiFlags(id: string, before: number, after: number, script: ScriptTransactionDraft) {
    return _stageNativeAiFlagsImpl(this, id, before, after, script)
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
  unmetGeneratedNpcReaction(sourcePath: string, id: string, reviewLineage: () => boolean) {
    return _unmetGeneratedNpcReactionImpl(this, sourcePath, id, reviewLineage)
  }
  /** Bind commerce candidates to the actual world's engine. Its host must
   * call finalizeDraft; the enlisted social participant rejects an unsealed
   * candidate rather than silently dropping its writes. */
  bindScriptEngine(engine: ScriptEngine) {
    return _bindScriptEngineImpl(this, engine)
  }
  commerceDraft(script: ScriptTransactionDraft): OriginalConversationWorldDraft {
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
  readBarterFacts(id: string, reaction: Pick<OriginalReactionDraft, 'reaction'>, script?: ScriptTransactionDraft) {
    return _readBarterFactsImpl(this, id, reaction, script)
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
  flagCandidate(script: ScriptTransactionDraft) {
    return _flagCandidateImpl(this, script)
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
  checkpointCheckWield(removedNpcHolders: ReadonlySet<string>) {
    return _checkpointCheckWieldImpl(this, removedNpcHolders)
  }
  snapshot(): OriginalConversationSnapshot {
    return { version: 1, party: this.party.snapshot(), reaction: this.reaction.snapshot(), flags: this.flags }
  }
  prepareRestore(value: unknown, checkWield?: ReadonlyMap<string, boolean>, universe?: OriginalSocialGeneratedUniverse) {
    return _prepareRestoreImpl(this, value, checkWield, universe)
  }
  prepareGeneratedRegistration(universe: OriginalSocialGeneratedUniverse): PreparedGeneratedOriginalSocial {
    return this.prepareGeneratedUniverse(universe)
  }
  prepareGeneratedUniverse(input: OriginalSocialGeneratedUniverse, restored?: unknown, checkWield?: ReadonlyMap<string, boolean>) {
    return _prepareGeneratedUniverseImpl(this, input, restored, checkWield)
  }
  prepareState(party: PartyMembershipDraft, reaction: OriginalReactionDraft, flags: { id: string; npcFlags: number; critterFlags2: number }[], script: ScriptTransactionDraft, orders: readonly OriginalFollowerOrder[] = [], reactionFlagsFrom = 0) {
    return _prepareStateImpl(this, party, reaction, flags, script, orders, reactionFlagsFrom)
  }
  dueWaits(): readonly string[] {
    return this.party.dueWaits(this.options.clockMs())
  }
  /** The authority invokes this after advancing its saved game clock, even
   * when no actor moves. Paused hosts never advance that clock. */
  expireWaits(engine: ScriptEngine) {
    return _expireWaitsImpl(this, engine)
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
  adjustCampaignAlignment(playerId: string, before: number, delta: number, script: ScriptTransactionDraft) {
    return _adjustCampaignAlignmentImpl(this, playerId, before, delta, script)
  }
  /** SCR16 shares the same pending reaction/party state as a nested DLG.
   * The source invoker supplies its actual attachee; no synthetic dialogue
   * record or live-only reaction lookup is used to perform this operation. */
  advanceScriptQuest(playerId: string, questId: number, state: number, giverId: string | null, script: ScriptTransactionDraft) {
    return _advanceScriptQuestImpl(this, playerId, questId, state, giverId, script)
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
  readNativeCurrentInterlocutor(id: string, script: ScriptTransactionDraft) {
    return _readNativeCurrentInterlocutorImpl(this, id, script)
  }
  /** Native4C0C40 reads the actual pending reaction memory. Equality is
   * physical entity identity, including the real PC0/sourcePath alias, before
   * right-PC/left-NPC gates. Slot0 never establishes a previous meeting. */
  readNativeMetBefore(leftId: string | null, rightId: string | null, script: ScriptTransactionDraft) {
    return _readNativeMetBeforeImpl(this, leftId, rightId, script)
  }
  /** Native stat indices4/5/19 use the same current PC progression/campaign
   * prefix as dialogue; Source NPC effective stats retain their real review. */
  readNativeAgendaStat(id: string, index: 4 | 5 | 19, script: ScriptTransactionDraft) {
    return _readNativeAgendaStatImpl(this, id, index, script)
  }
  /** Native C0CE0 reads the same pending meeting/reaction memory with flags1.
   * It does not
   * ask broad dialogue facts or replace current state with a neutral value. */
  readNativeAgendaReaction(id: string, script: ScriptTransactionDraft) {
    return _readNativeAgendaReactionImpl(this, id, script)
  }
  /** Native004ADB50 only: consume the pending directional/reaction markers
   * and return the warning identity. This host primitive neither schedules AI
   * nor dismisses a companion, clears NPC CheckLeader, or publishes speech.
   * Its eventual noncombat caller must first pass the real main-goal gate. */
  stageFollowerLeaderCheck(id: string, script: ScriptTransactionDraft) {
    return _stageFollowerLeaderCheckImpl(this, id, script)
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
  readFollowerSpeechTextFacts(id: string, script: ScriptTransactionDraft) {
    return _readFollowerSpeechTextFactsImpl(this, id, script)
  }
  /** Exact native CheckLeader clear, or a fresh no-op after departure's Jilted
   * update. Membership remains Party-owned; no other NPC flag write is granted. */
  stageFollowerNoncombatFlags(id: string, before: number, after: number, script: ScriptTransactionDraft): void {
    const reads = equipmentApply(socialFollowerReads, this, [script]) as NativeAgendaReads
    equipmentApply(reads.followerFlags, undefined, [id, before, after])
  }
  followerReads(script: ScriptTransactionDraft) {
    return _followerReadsImpl(this, script)
  }
  createDraft(actor: AuthorityEntity, script: ScriptTransactionDraft) {
    return _createDraftImpl(this, actor, script)
  }
}

export const socialPlanningCapture = OriginalConversationState.prototype.capturePlanningLeader,
  socialPlanningRead = OriginalConversationState.prototype.readPlanningLeader,
  socialPlanningDispose = OriginalConversationState.prototype.disposePlanningLeader
export const socialFollowerReads = (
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

export const socialEquipmentEntity = (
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
export function equipmentContext(value: OriginalSocialNpcEquipmentRestoreContext): OriginalSocialNpcEquipmentRestoreContext {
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

export function assertEquipmentFlagWriteRestore(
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

export function equipmentRestoring(value: EquipmentSocialFlagPhase): EquipmentSocialFlagPhase {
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

export const socialAgendaEnroll = OriginalConversationState.prototype.enrollNpcAgenda,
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
export function agendaContext(value: OriginalSocialNpcAgendaRestoreContext): OriginalSocialNpcAgendaRestoreContext {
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
export function assertAgendaFlagWriteRestore(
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
export function agendaRestoring(value: AgendaSocialFlagPhase): AgendaSocialFlagPhase {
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

export const socialNativeInterlocutorRead = OriginalConversationState.prototype.readNativeCurrentInterlocutor
export function readOriginalSocialCurrentInterlocutor(
  social: OriginalConversationState,
  id: string,
  draft: ScriptTransactionDraft,
): string | null {
  return equipmentApply(socialNativeInterlocutorRead, social, [id, draft])
}

export const socialAgendaNativePcStats = (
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

export const socialPlanningMetadataEngine = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  socialPlanningInner = OriginalConversationState.prototype.assertPlanningBeforeEngineUndo
export const socialCombatCapture = OriginalConversationState.prototype.captureCombatLinks,
  socialCombatRead = OriginalConversationState.prototype.readCombatLinks
export const socialCombatFlags = OriginalConversationState.prototype.readCombatNpcFlags
export const socialImpactBind = OriginalConversationState.prototype.bindNpcImpactWorld,
  socialImpactRead = OriginalConversationState.prototype.readNpcImpactFlags,
  socialImpactStage = OriginalConversationState.prototype.stageNpcImpactFlags
export const socialNativeEquipmentBind = OriginalConversationState.prototype.bindNativeEquipmentWorld,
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
export let socialAttackRoutes:
  | Readonly<
      Pick<
        typeof import('./AuthorityOriginalAttackNative'),
        'readAuthorityOriginalAttackNativeBindings' | 'assertAuthorityOriginalAttackNativePlanningActorState'
      > &
        Pick<typeof import('./AuthorityOriginalSpellWorld'), 'readAuthorityOriginalAttackPlanningOwners'>
    >
  | undefined
export function socialAttackPlanningRoutes() {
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

export const witnessBind = OriginalConversationState.prototype.bindNpcWitnessWorld,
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

export const nativeDeathLeaderStage = OriginalConversationState.prototype.stageNativeDeathLeader
export function stageOriginalSocialNativeDeathLeader(
  owner: OriginalConversationState,
  ...args: Parameters<OriginalConversationState['stageNativeDeathLeader']>
): void {
  Reflect.apply(nativeDeathLeaderStage, owner, args)
}
