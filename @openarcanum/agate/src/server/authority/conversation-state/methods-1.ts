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
import OriginalConversationState from '../OriginalConversationState'
import {
  CRITTER_MUTABLE,
  EquipmentMap,
  EquipmentWeakRef,
  NPC_CHECK_WIELD,
  NPC_MEMBERSHIP,
  NPC_MUTABLE,
  agendaEnrollment,
  agendaExpected,
  createGeneratedLineage,
  critterBits,
  equipmentApply,
  equipmentAssertDraft,
  equipmentDeref,
  equipmentEnrollment,
  equipmentExpected,
  equipmentFlagWrites,
  equipmentFreeze,
  equipmentMapEach,
  equipmentMapGet,
  equipmentMapHas,
  equipmentMapSet,
  equipmentMapSize,
  equipmentRestoreChildren,
  equipmentRestores,
  equipmentSetEach,
  equipmentStructureTarget,
  equipmentWeakGet,
  equipmentWeakSet,
  impactNpcFlagNames,
  impactWorldRoutes,
  nativeEquipmentWorldRoutes,
  npcBits,
  socialPlanningBindings,
  socialPlanningDeref,
  socialPlanningDescriptor,
  socialPlanningEngineAssert,
  socialPlanningEngineCapture,
  socialPlanningEngineRelease,
  socialPlanningFreeze,
  socialPlanningHasOwn,
  socialPlanningPrototype,
  socialPlanningWeakDelete,
  socialPlanningWeakGet,
  socialPlanningWeakSet,
  socialRegistryKind,
  u32,
  unsupported,
  type AgendaRole,
  type AgendaSocialFlagPhase,
  type EquipmentFlagWrites,
  type EquipmentRole,
  type EquipmentSocialFlagPhase,
  type NpcImpactSocialRole,
  type OriginalSocialGeneratedActor,
  type OriginalSocialGeneratedUniverse,
  type OriginalSocialNpcEquipmentRestore,
  type OriginalSocialPlanningLeader,
  type OriginalSocialPlanningLeaderBindings,
  type PendingFlags,
  type PendingSocial,
  type PreparedGeneratedOriginalSocial,
  type SocialFlags,
  type SocialPlanningLeaderWork,
  type SocialPlanningPending,
} from './support'
import {
  agendaRestoring,
  assertEquipmentFlagWriteRestore,
  equipmentRestoring,
  readOriginalSocialNpcAgendaRestore,
  readOriginalSocialNpcEquipmentRestore,
  socialAttackPlanningRoutes,
  socialEquipmentEntity,
  socialEquipmentFlagCandidate,
  socialEquipmentReadFlags,
  socialImpactRead,
  socialNativeEquipmentRead,
  socialPlanningMetadataEngine,
  socialPlanningRead,
} from '../OriginalConversationState'

export function _m__p_capturePlanningLinks(_self: OriginalConversationState, 
  bindings: OriginalSocialPlanningLeaderBindings,
  draft: ScriptTransactionDraft,
  id: string,
  combat: boolean,
): OriginalSocialPlanningLeader {
  const expected = socialPlanningBindings(bindings),
    raw = createAuthorityRawPlanningData(),
    engine = _self._p_planningEngine,
    party = _self._p_planningParty
  let script: ScriptNativePlanningState | undefined, partyProof: PartyPlanningLeader | undefined
  try {
    if (
      socialPlanningPrototype(_self) !== OriginalConversationState.prototype ||
      !engine ||
      !party ||
      planningOwn(raw, _self, 'options') !== _self._p_planningOptions ||
      planningOwn(raw, _self, 'party') !== party ||
      planningOwn(raw, _self, 'scriptEngine') !== engine ||
      planningOwn(raw, _self, 'pendingSocial') !== _self._p_planningPendingSource ||
      expected.engine !== engine
    )
      unsupported('genuine planning social owner/engine required')
    for (const key of ['map', 'player', 'catalog'] as const)
      if (planningOwn(raw, _self._p_planningOptions, key) !== expected[key])
        unsupported('foreign planning social supplier ' + key)
    script = socialPlanningEngineCapture.call(engine, draft).proof
    const pending = socialPlanningWeakGet.call(_self._p_planningPending, draft) as SocialPlanningPending | undefined,
      actual = socialPlanningWeakGet.call(_self._p_planningPendingSource, draft) as PendingSocial | undefined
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
      captureFlags(planningOwn(raw, _self, 'flags'))
      const table = planningOwn(raw, _self, 'pendingFlags')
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
    socialPlanningWeakSet.call(_self._p_planningLeaders, cap, {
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
    socialPlanningRead.call(_self, cap, draft)
    return cap
  } catch (error) {
    disposeAuthorityRawPlanningData(raw)
    if (partyProof && party) disposePartyPlanningLeader(party, partyProof)
    if (script && engine) socialPlanningEngineRelease.call(engine, script)
    throw error
  }
}

export function _m_assertPlanningBeforeEngineUndo(_self: OriginalConversationState, 
  cap: OriginalSocialPlanningLeader,
  draft: ScriptTransactionDraft,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  nativeState: AuthorityOriginalAttackNativeActorState,
): void {
  const engine = _self._p_planningEngine,
    n = socialAttackPlanningRoutes(),
    b = n.readAuthorityOriginalAttackNativeBindings(native)
  n.assertAuthorityOriginalAttackNativePlanningActorState(native, capture, nativeState, draft, 'outer-undo')
  if (!engine || b.engine !== engine || n.readAuthorityOriginalAttackPlanningOwners(b.world, native).social !== _self)
    unsupported('actual Native/Social inner undo pair required')
  _self._p_readPlanningLeader(cap, draft, true, false)
}

export function _m__p_readPlanningLeader(_self: OriginalConversationState, 
  cap: OriginalSocialPlanningLeader,
  draft: ScriptTransactionDraft,
  rewound: boolean,
  fullScript: boolean,
): PartyPlanningLeaderValues {
  const work =
    cap && typeof cap === 'object'
      ? (socialPlanningWeakGet.call(_self._p_planningLeaders, cap) as SocialPlanningLeaderWork | undefined)
      : undefined
  if (!work) unsupported('foreign/disposed planning social capsule')
  assertAuthorityRawPlanningData(work.raw)
  const engine = socialPlanningDeref.call(work.engine) as ScriptEngine | undefined,
    party = socialPlanningDeref.call(work.party) as PartyMembership | undefined
  if (
    !engine ||
    !party ||
    _self._p_planningEngine !== engine ||
    _self._p_planningParty !== party ||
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
    if (!table || table !== _self.pendingFlags || socialPlanningWeakGet.call(table, draft) !== candidate)
      unsupported('combat flag candidate changed; recapture current ledger')
  }
  if (fullScript) socialPlanningEngineAssert.call(engine, work.script, draft, rewound)
  else socialPlanningMetadataEngine.call(engine, work.script, draft)
  const pending = socialPlanningWeakGet.call(_self._p_planningPending, draft) as SocialPlanningPending | undefined,
    expected = work.pending
      ? (socialPlanningDeref.call(work.pending) as SocialPlanningPending | undefined)
      : undefined
  if (pending !== expected || socialPlanningWeakGet.call(_self._p_planningPendingSource, draft) !== expected?.entry)
    unsupported('planning social pending candidate changed; recapture after real leader enrollment')
  return readPartyPlanningLeader(party, work.partyProof)
}

export function _m_disposePlanningLeader(_self: OriginalConversationState, cap: OriginalSocialPlanningLeader): void {
  const work =
    cap && typeof cap === 'object'
      ? (socialPlanningWeakGet.call(_self._p_planningLeaders, cap) as SocialPlanningLeaderWork | undefined)
      : undefined
  if (!work) return
  disposeAuthorityRawPlanningData(work.raw)
  const party = socialPlanningDeref.call(work.party) as PartyMembership | undefined,
    engine = socialPlanningDeref.call(work.engine) as ScriptEngine | undefined
  if (party) disposePartyPlanningLeader(party, work.partyProof)
  if (engine) socialPlanningEngineRelease.call(engine, work.script)
  socialPlanningWeakDelete.call(_self._p_planningLeaders, cap)
}

export function _m_entity(_self: OriginalConversationState, id: string): AuthorityEntity {
  const identity = _self.identities.get(id),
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
  const binding = _self.generated.get(id)
  if (binding) {
    if (_self.generatedLineage) {
      if (
        _self.generatedLineage(
          { sourcePath: binding.sourcePath, id, active: _self.generatedActive.get(id) === true },
          entity,
        ) !== undefined
      )
        unsupported(`generated speaker lineage changed: ${id}`)
    } else if (_self.options.validateGeneratedSpeaker?.(binding, entity) !== true)
      unsupported(`generated speaker lineage changed: ${id}`)
  }
  return entity
}

export function _m_validatePlayer(_self: OriginalConversationState) {
  _self.entity(_self.options.player.id)
  const source = _self.source(_self.options.player.id),
    view = originalSocialActorView(_self.options.catalog, source.sourcePath)
  if (
    view.type !== 'Pc' ||
    originalSocialInt(source, 'PC_BACKGROUND') !== 0 ||
    view.flags.spell !== 0 ||
    originalSocialInt(source, 'PC_FLAGS_FATE') !== 0 ||
    originalSocialArray(source, 'PC_REPUTATION_IDX') !== null ||
    originalSocialArray(source, 'PC_REPUTATION_TS_IDX', 8) !== null ||
    originalSocialInt(source, 'HP_DAMAGE') !== 0 ||
    originalSocialInt(source, 'CRITTER_FATIGUE_DAMAGE') !== 0 ||
    _self.options.player.visual?.getCurrent().armor !== 'Underwear'
  )
    unsupported('unreviewed player effects, reputation, life or attire')
  return source
}

export function _m_pcStats(_self: OriginalConversationState, script?: ScriptTransactionDraft): Readonly<Record<number, number>> {
  _self.validatePlayer()
  const state = _self.options.progression.stateForDraft(script)
  if (!state || state.creation) unsupported('neutral progression ledger is unavailable')
  const derived = deriveNeutralStats(state.attributes, state.level),
    result = { ..._self.reviewed.get(_self.options.player.sourcePath)! }
  for (let index = 0; index < ATTRIBUTE_IDS.length; index++) result[index] = state.attributes[ATTRIBUTE_IDS[index]!]
  result[17] = state.level
  result[14] = derived.reactionModifier
  result[15] = derived.maxFollowers
  // The canonical rank ledger owns raw STAT_TECH_POINTS after purchases.
  // The source/current converted stat array remains an immutable baseline.
  if (_self.options.progression.skillRules) result[23] = readCharacterSkillsState(state.skills).technologyPoints
  // FP rewards own raw stat20 through the same source-bound progression
  // candidate. Later operations in this invocation must see the staged bank.
  if (Object.hasOwn(state, 'fatePoints')) {
    if (!integer(state.fatePoints) || state.fatePoints! < 0 || state.fatePoints! > 100)
      unsupported('canonical Fate bank is unavailable')
    result[20] = state.fatePoints!
  }
  if (_self.options.campaign) result[19] = _self.options.campaign.player(_self.options.player.id, script).alignment
  return result
}

export function _m_pcTechnologyTraining(_self: OriginalConversationState, skillId: number, script: ScriptTransactionDraft): number {
  if (!integer(skillId) || skillId < 12 || skillId > 15) unsupported('unknown native technology skill')
  const catalog = _self.options.catalog,
    progression = _self.options.progression,
    source = _self.validatePlayer()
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
    _self.options.catalog !== catalog ||
    _self.options.progression !== progression ||
    _self.validatePlayer() !== source
  )
    unsupported('technology training Source changed during read')
  return (packed >> 6) & 3
}

export function _m_readReviewedAlignment(_self: OriginalConversationState, script?: ScriptTransactionDraft): number {
  const read = () => {
    if (script) {
      if (!_self.scriptEngine) unsupported('candidate alignment read requires its bound script engine')
      _self.scriptEngine.assertDraft(script)
    }
    _self.options.progression.validateCurrent()
    if (!_self.options.campaign) unsupported('canonical campaign alignment is unavailable')
    const value = _self.pcStats(script)[19]
    if (!integer(value) || value! < -1000 || value! > 1000) unsupported('source-bound alignment is unavailable')
    return value!
  }
  return script ? script.guard(read) : read()
}

export function _m_readReviewedFatePoints(_self: OriginalConversationState, script?: ScriptTransactionDraft): number {
  const read = () => {
    if (script) {
      if (!_self.scriptEngine) unsupported('candidate Fate read requires its bound script engine')
      _self.scriptEngine.assertDraft(script)
    }
    _self.options.progression.validateCurrent()
    const value = _self.pcStats(script)[20]
    if (!integer(value) || value! < 0 || value! > 100) unsupported('source-bound Fate bank is unavailable')
    return value!
  }
  return script ? script.guard(read) : read()
}

export function _m_readReviewedNeutralMagicTechAptitude(_self: OriginalConversationState, terrain: OriginalItemBirthTerrain, script?: ScriptTransactionDraft): number {
  assertOriginalItemBirthTerrain(terrain)
  assertOriginalSocialCatalog(_self.options.catalog)
  const source = _self.validatePlayer(),
    player = _self.options.player,
    binding = _self.aptitudeBinding
  const reviewed = deriveReviewedOriginalOrdinaryStats(_self.options.catalog, source.sourcePath)
  const current = _self.pcStats(script)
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
    (_self.options.progression.skillRules && current[23] !== 0) ||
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

export function _m_reactionFacts(_self: OriginalConversationState, 
  id: string,
  script?: ScriptTransactionDraft,
  reviewedStats?: Readonly<Record<number, number>>,
): OriginalReactionFacts {
  const pc = _self.pcStats(script),
    view = originalSocialActorView(_self.options.catalog, _self.source(id).sourcePath)
  if (
    view.controller.kind !== 'not-mind-controlled' ||
    originalSocialArray(_self.source(id), 'NPC_SHIT_LIST_IDX', 24) !== null ||
    view.flags.spell !== 0
  )
    unsupported('controller or hostility effects')
  const npc = reviewedStats ?? _self.npcStats(id)
  const npcAloof = (_self._p_readFlags(id, script).npcFlags & 0x20000) !== 0
  let raceAdjustment = 0
  //4C1500 short-circuits before the race table when current NPC_FLAGS has
  // Aloof. Do not require or apply an otherwise unreviewed racial bias.
  if (!npcAloof) {
    if (_self._p_raceReactions) raceAdjustment = originalRaceReactionAdjustment(_self._p_raceReactions, npc[27]!, pc[27]!)
    else {
      const npcRace = _self.merchants.has(id) ? 2 : [17106, 17102].includes(_self.source(id).prototype) ? 0 : 7
      if (pc[27] !== 0 || npc[27] !== npcRace) unsupported('unreviewed racial reaction pair')
      raceAdjustment = _self.merchants.has(id) ? -10 : 0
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

export function _m_admission(_self: OriginalConversationState, 
  id: string,
  party: PartyMembershipDraft,
  reaction: OriginalReactionDraft,
  script?: ScriptTransactionDraft,
): PartySocialFacts {
  const source = _self.source(id),
    pc = _self.pcStats(script),
    npc = _self.npcStats(id)
  const values = _self.options.catalog.aiPackets.rows.find(
    row => row.id === originalSocialInt(source, 'NPC_AI_DATA'),
  )?.values
  if (
    !values ||
    values.length !== 17 ||
    (party.leaderId(id) !== null && party.leaderId(id) !== _self.options.player.id)
  )
    unsupported('competing leader or AI packet')
  return {
    leaderCharisma: pc[7]!,
    leaderAlignment: pc[19]!,
    leaderLevel: pc[17]!,
    baseMaxFollowers: pc[15]!,
    persuasionTraining:
      _self.options.campaign?.skillTraining(_self.options.player.id, 11, script) ??
      originalSourcePersuasionTraining(_self.validatePlayer()),
    npcAlignment: npc[19]!,
    npcLevel: npc[17]!,
    reaction: reaction.reaction(id, _self.options.player.id, _self.reactionFacts(id, script)),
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

export function _m_flagWrites(_self: OriginalConversationState, 
  flags: readonly SocialFlags[],
  resolve: (id: string) => AuthorityEntity = id => _self.entity(id),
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
    const witness = _self._p_witnessRole(entity.sourcePath)
    if (_self._p_impactRole?.actor === entity || witness) {
      const role = _self._p_impactRole?.actor === entity ? _self._p_readImpactRole() : witness!,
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

export function _m_prepareFlagWrites(_self: OriginalConversationState, 
  flags: readonly SocialFlags[],
  resolve: (id: string) => AuthorityEntity = id => _self.entity(id),
): PreparedScriptParticipant {
  const values: OwnWrite[] = [[_self, 'flags', flags], ..._self.flagWrites(flags, resolve)]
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
  const equipmentRoles = _self._p_equipmentRoles,
    agendaRoles = _self._p_agendaRoles,
    beforeFlags = _self.flags
  const checkEquipment = (after: boolean) => {
    if (_self._p_equipmentRoles !== equipmentRoles || _self._p_agendaRoles !== agendaRoles)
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
      assertEquipmentFlagWriteRestore(_self, proof)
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
    social: new EquipmentWeakRef(_self),
    before: beforeFlags,
    after: flags,
    phase: () => (applied ? 'applied' : finished ? 'undone' : 'prepared'),
    checkEquipment,
  }
  equipmentApply(equipmentWeakSet, equipmentFlagWrites, [participant, equipmentWork])
  return participant
}

export function _m_stageNativeDeathLeader(_self: OriginalConversationState, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  script: ScriptTransactionDraft,
): void {
  const claim = (
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).readAuthorityOriginalNpcDeathLeaderClaim(world, _self, actor, script)
  const role = _self._p_readImpactRole()
  if (role.world.deref() !== world || role.actor !== actor || claim.previousLeader !== null || !_self._p_planningEngine)
    unsupported('actual equal-null NPC death leader writer required')
  const cap = _self.captureCombatLinks(
    {
      map: _self.options.map,
      player: _self.options.player,
      catalog: _self.options.catalog,
      engine: _self._p_planningEngine,
    },
    script,
    actor.sourcePath,
  )
  let open = true
  const close = () => {
    if (open) {
      open = false
      _self.disposePlanningLeader(cap)
    }
  }
  try {
    const read = () => {
      if (!open) unsupported('NPC death leader write expired')
      const value = _self.readCombatLinks(cap, script)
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

export function _m_activeFollowers(_self: OriginalConversationState, id: string, script?: ScriptTransactionDraft): readonly string[] {
  if (script === undefined) return _self.party.activeFollowers(id)
  if (!script || typeof script.guard !== 'function') unsupported('candidate followers require an actual script draft')
  return script.guard(() => {
    if (!_self.scriptEngine) unsupported('candidate followers require its bound script engine')
    _self.scriptEngine.assertDraft(script)
    const pending = _self.draft(_self.options.player, script)
    if (typeof pending.activeFollowers !== 'function')
      unsupported('candidate direct follower capability is unavailable')
    return pending.activeFollowers(id)
  })
}

export function _m__p_readFlags(_self: OriginalConversationState, id: string, script?: ScriptTransactionDraft): Readonly<{ npcFlags: number; critterFlags2: number }> {
  const entity = socialEquipmentEntity.call(_self, id),
    live = _self.flags.find(row => row.id === id)
  if (!live || !entity.npc?.flags || !entity.critter?.flags) unsupported('unregistered NPC flags')
  for (const [bit, name] of npcBits)
    if (entity.npc.flags.has(name) !== !!(live.npcFlags & bit))
      unsupported('NPC flag ledger/physical projection changed')
  for (const [bit, name] of critterBits)
    if (entity.critter.flags.has(name) !== !!(live.critterFlags2 & bit))
      unsupported('critter flag ledger/physical projection changed')
  const pending = script && _self.pendingFlags.get(script),
    row = (pending?.flags ?? _self.flags).find(row => row.id === id)
  if (!row) unsupported('unregistered NPC flag candidate')
  return Object.freeze({ npcFlags: row.npcFlags, critterFlags2: row.critterFlags2 })
}

export function _m_enrollNpcEquipment(_self: OriginalConversationState, owner: AuthorityOriginalNpcEquipment, supplied: AuthorityOriginalNpcEquipmentExpected): void {
  void _self._p_equipmentRoles
  const expected = equipmentExpected(supplied),
    view = equipmentEnrollment(owner, expected)
  if (
    _self.options !== _self._p_planningOptions ||
    _self.scriptEngine !== _self._p_planningEngine ||
    _self.flags !== _self.fixed.flags ||
    view.social !== _self ||
    view.root.map !== _self._p_planningOptions.map ||
    view.root.player !== _self._p_planningOptions.player ||
    view.root.catalog !== _self._p_planningOptions.catalog ||
    view.root.scripts.engine !== _self._p_planningEngine ||
    equipmentApply(equipmentMapHas, _self._p_equipmentRoles, [expected.actor.sourcePath]) ||
    equipmentApply(equipmentMapSize, _self._p_equipmentRoles, []) >= 128 ||
    equipmentApply(socialEquipmentEntity, _self, [expected.actor.sourcePath]) !== expected.actor ||
    _self.generated.has(expected.actor.sourcePath)
  )
    unsupported('foreign duplicate or late Source equipment Social enrollment')
  const word = expected.metadata.actorSource.fields.NPC_FLAGS
  if (!u32(word)) unsupported('native Source NPC flag word required')
  const current = equipmentApply(socialEquipmentReadFlags, _self, [expected.actor.sourcePath]) as SocialFlags
  if (current.npcFlags !== word) unsupported('initial Source equipment flags differ')
  const closing = equipmentEnrollment(owner, expected)
  if (closing.social !== _self || closing.root !== view.root || closing.owners !== view.owners)
    unsupported('equipment Social enrollment changed during providers')
  const next = new EquipmentMap<string, EquipmentRole>()
  equipmentApply(equipmentMapEach, _self._p_equipmentRoles, [
    (value: EquipmentRole, key: string) => equipmentApply(equipmentMapSet, next, [key, value]),
  ])
  equipmentApply(equipmentMapSet, next, [
    expected.actor.sourcePath,
    equipmentFreeze({ owner: new EquipmentWeakRef(owner), expected }),
  ])
  _self._p_equipmentRoles = next
}

export function _m__p_equipmentRole(_self: OriginalConversationState, 
  owner: AuthorityOriginalNpcEquipment,
  supplied: AuthorityOriginalNpcEquipmentExpected,
  restoring = false,
): EquipmentRole {
  const expected = equipmentExpected(supplied),
    role = equipmentApply(equipmentMapGet, _self._p_equipmentRoles, [expected.actor.sourcePath]) as
      | EquipmentRole
      | undefined
  if (
    !role ||
    equipmentApply(equipmentDeref, role.owner, []) !== owner ||
    role.expected.root !== expected.root ||
    role.expected.actor !== expected.actor ||
    role.expected.metadata !== expected.metadata ||
    _self.options !== _self._p_planningOptions ||
    _self.scriptEngine !== _self._p_planningEngine
  )
    unsupported('foreign or expired Source equipment Social role')
  if (!restoring) {
    const view = equipmentEnrollment(owner, expected)
    if (view.social !== _self || view.root.scripts.engine !== _self._p_planningEngine)
      unsupported('Source equipment Social owner replaced')
  }
  return role
}

export function _m_readNpcEquipmentFlags(_self: OriginalConversationState, 
  owner: AuthorityOriginalNpcEquipment,
  supplied: AuthorityOriginalNpcEquipmentExpected,
  restoring?: EquipmentSocialFlagPhase,
): Readonly<{ npcFlags: number; critterFlags2: number }> {
  const expected = equipmentExpected(supplied)
  restoring = restoring === undefined ? undefined : equipmentRestoring(restoring)
  _self._p_equipmentRole(owner, expected, !!restoring)
  if (restoring) readOriginalSocialNpcEquipmentRestore(_self, restoring.proof, restoring.context, restoring.phase)
  const current = equipmentApply(socialEquipmentReadFlags, _self, [expected.actor.sourcePath]) as Readonly<{
      npcFlags: number
      critterFlags2: number
    }>,
    source = expected.metadata.actorSource.fields.NPC_FLAGS
  _self._p_equipmentRole(owner, expected, !!restoring)
  if (restoring) readOriginalSocialNpcEquipmentRestore(_self, restoring.proof, restoring.context, restoring.phase)
  if (
    !u32(source) ||
    ((current.npcFlags ^ source) & ~_self._p_sourceNpcMask(expected.actor.sourcePath, !!restoring)) !== 0
  )
    unsupported('Source equipment flags changed outside native maintenance bits')
  return current
}

export function _m_readNpcEquipmentDraftFlags(_self: OriginalConversationState, 
  owner: AuthorityOriginalNpcEquipment,
  supplied: AuthorityOriginalNpcEquipmentExpected,
  script: ScriptTransactionDraft,
): Readonly<{ npcFlags: number; critterFlags2: number }> {
  const expected = equipmentExpected(supplied)
  _self._p_equipmentRole(owner, expected)
  const engine = _self._p_planningEngine
  if (!engine) unsupported('Source equipment flags require the actual Script engine')
  equipmentApply(equipmentAssertDraft, engine, [script])
  return script.guard(() => {
    _self._p_equipmentRole(owner, expected)
    const result = equipmentApply(socialEquipmentReadFlags, _self, [expected.actor.sourcePath, script]) as Readonly<{
        npcFlags: number
        critterFlags2: number
      }>,
      source = expected.metadata.actorSource.fields.NPC_FLAGS
    _self._p_equipmentRole(owner, expected)
    if (!u32(source) || ((result.npcFlags ^ source) & ~_self._p_sourceNpcMask(expected.actor.sourcePath)) !== 0)
      unsupported('Source equipment candidate flags changed outside maintenance bits')
    return result
  })
}

export function _m_stageNpcEquipmentFlags(_self: OriginalConversationState, 
  owner: AuthorityOriginalNpcEquipment,
  supplied: AuthorityOriginalNpcEquipmentExpected,
  before: number,
  after: number,
  script: ScriptTransactionDraft,
): void {
  const expected = equipmentExpected(supplied)
  _self._p_equipmentRole(owner, expected)
  const engine = _self._p_planningEngine
  if (!engine) unsupported('Source equipment flags require the actual Script engine')
  equipmentApply(equipmentAssertDraft, engine, [script])
  script.guard(() => {
    _self._p_equipmentRole(owner, expected)
    if (!u32(before) || !u32(after) || ((before ^ after) & ~0xc0) !== 0)
      unsupported('unreviewed Source equipment NPC flag delta')
    equipmentApply(socialEquipmentReadFlags, _self, [expected.actor.sourcePath, script])
    _self._p_equipmentRole(owner, expected)
    const row = (equipmentApply(socialEquipmentFlagCandidate, _self, [script]) as PendingFlags).flags.find(
      row => row.id === expected.actor.sourcePath,
    )
    if (!row || row.npcFlags !== before) unsupported('superseded Source equipment NPC flag delta')
    row.npcFlags = after
  })
}

export function _m_enrollNpcAgenda(_self: OriginalConversationState, owner: AuthorityOriginalNpcAgenda, supplied: AuthorityOriginalNpcAgendaExpected): void {
  void _self._p_agendaRoles
  const expected = agendaExpected(supplied),
    view = agendaEnrollment(owner, expected)
  if (
    _self.options !== _self._p_planningOptions ||
    _self.scriptEngine !== _self._p_planningEngine ||
    _self.flags !== _self.fixed.flags ||
    view.social !== _self ||
    view.actor !== expected.actor ||
    view.metadata !== expected.metadata ||
    view.root.map !== _self._p_planningOptions.map ||
    view.root.player !== _self._p_planningOptions.player ||
    view.root.catalog !== _self._p_planningOptions.catalog ||
    view.root.scripts.engine !== _self._p_planningEngine ||
    equipmentApply(equipmentMapHas, _self._p_agendaRoles, [expected.actor.sourcePath]) ||
    equipmentApply(equipmentMapSize, _self._p_agendaRoles, []) >= 128 ||
    equipmentApply(socialEquipmentEntity, _self, [expected.actor.sourcePath]) !== expected.actor ||
    _self.generated.has(expected.actor.sourcePath)
  )
    unsupported('foreign duplicate or late Source agenda Social enrollment')
  _self._p_equipmentRole(view.equipment, expected)
  const source = expected.metadata.actorSource.fields.NPC_FLAGS,
    current = equipmentApply(socialEquipmentReadFlags, _self, [expected.actor.sourcePath]) as SocialFlags
  if (!u32(source) || current.npcFlags !== source) unsupported('initial Source agenda flags differ')
  const closing = agendaEnrollment(owner, expected)
  if (
    closing.social !== _self ||
    closing.root !== view.root ||
    closing.owners !== view.owners ||
    closing.equipment !== view.equipment ||
    closing.actorMetadata !== view.actorMetadata
  )
    unsupported('agenda Social enrollment changed during providers')
  const next = new EquipmentMap<string, AgendaRole>()
  equipmentApply(equipmentMapEach, _self._p_agendaRoles, [
    (value: AgendaRole, key: string) => equipmentApply(equipmentMapSet, next, [key, value]),
  ])
  equipmentApply(equipmentMapSet, next, [
    expected.actor.sourcePath,
    equipmentFreeze({ owner: new EquipmentWeakRef(owner), expected }),
  ])
  _self._p_agendaRoles = next
}

export function _m__p_agendaRole(_self: OriginalConversationState, 
  owner: AuthorityOriginalNpcAgenda,
  supplied: AuthorityOriginalNpcAgendaExpected,
  restoring = false,
): AgendaRole {
  const expected = agendaExpected(supplied),
    role = equipmentApply(equipmentMapGet, _self._p_agendaRoles, [expected.actor.sourcePath]) as AgendaRole | undefined
  if (
    !role ||
    equipmentApply(equipmentDeref, role.owner, []) !== owner ||
    role.expected.root !== expected.root ||
    role.expected.actor !== expected.actor ||
    role.expected.metadata !== expected.metadata ||
    _self.options !== _self._p_planningOptions ||
    _self.scriptEngine !== _self._p_planningEngine
  )
    unsupported('foreign or expired Source agenda Social role')
  if (!restoring) {
    const view = agendaEnrollment(owner, expected)
    if (
      view.social !== _self ||
      view.actor !== expected.actor ||
      view.metadata !== expected.metadata ||
      view.root.scripts.engine !== _self._p_planningEngine
    )
      unsupported('Source agenda Social owner replaced')
    _self._p_equipmentRole(view.equipment, expected)
  }
  return role
}

export function _m_bindNpcWitnessWorld(_self: OriginalConversationState, world: AuthorityOriginalSpellWorld): void {
  if (_self._p_witnessDomain || _self.options !== _self._p_planningOptions || _self.scriptEngine !== _self._p_planningEngine)
    unsupported('cold Source witness domain required')
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityNpcWitnessSocialBindings,
    b = read(world, _self)
  if (
    b.map !== _self._p_planningOptions.map ||
    b.player !== _self._p_planningOptions.player ||
    b.catalog !== _self._p_planningOptions.catalog ||
    b.engine !== _self._p_planningEngine
  )
    unsupported('foreign Source witness domain')
  const actors = new Map<string, { actor: AuthorityEntity; sourceFlags: number }>()
  for (const [id, identity] of _self.fixed.identities) {
    if (
      identity.type !== 'Npc' ||
      identity.entity.map !== b.map ||
      id !== identity.sourcePath ||
      _self.generated.has(id) ||
      _self.sourceById.get(id) !== id
    )
      continue
    const source = originalSocialActor(b.catalog, id)
    if (source.role !== 'source' || source.type !== 'Npc' || source.prototype !== identity.prototype) continue
    const actor = socialEquipmentEntity.call(_self, id),
      sourceFlags = originalSocialInt(source, 'NPC_FLAGS') >>> 0
    if (_self._p_readFlags(id).npcFlags !== sourceFlags) unsupported('initial witness flags differ from Source')
    actors.set(id, { actor, sourceFlags })
  }
  _self._p_witnessDomain = { world: new WeakRef(world), actors }
}

export function _m__p_witnessRole(_self: OriginalConversationState, id: string): { actor: AuthorityEntity; sourceFlags: number } | null {
  const domain = _self._p_witnessDomain
  if (!domain) return null
  const role = domain.actors.get(id)
  if (!role) return null
  const world = domain.world.deref()
  if (!world) unsupported('Source witness World expired')
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityNpcWitnessSocialBindings,
    b = read(world, _self)
  if (
    b.map !== _self._p_planningOptions.map ||
    b.player !== _self._p_planningOptions.player ||
    b.catalog !== _self._p_planningOptions.catalog ||
    b.engine !== _self._p_planningEngine ||
    socialEquipmentEntity.call(_self, id) !== role.actor
  )
    unsupported('Source witness domain changed')
  return role
}

export function _m_stageNpcWitnessFlags(_self: OriginalConversationState, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  script: ScriptTransactionDraft,
): void {
  const domain = _self._p_witnessDomain
  if (!domain || domain.world.deref() !== world || !_self._p_planningEngine)
    unsupported('actual Source witness flag owner required')
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityNpcWitnessFlagClaim,
    claim = read(world, _self, actor, script),
    role = _self._p_witnessRole(actor.sourcePath)
  if (role?.actor !== actor) unsupported('actual Source witness actor required')
  equipmentApply(equipmentAssertDraft, _self._p_planningEngine, [script])
  const before = _self._p_readFlags(actor.sourcePath, script).npcFlags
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
  const row = _self.flagCandidate(script).flags.find(row => row.id === actor.sourcePath)
  if (!row || row.npcFlags !== before) unsupported('witness flag candidate changed')
  row.npcFlags = claim.after
}

export function _m__p_sourceNpcMask(_self: OriginalConversationState, id: string, restoring = false): number {
  const equipment = equipmentApply(equipmentMapGet, _self._p_equipmentRoles, [id]) as EquipmentRole | undefined
  if (equipment) {
    const owner = equipmentApply(equipmentDeref, equipment.owner, []) as AuthorityOriginalNpcEquipment | undefined
    if (!owner) unsupported('Source equipment Social owner expired')
    _self._p_equipmentRole(owner, equipment.expected, restoring)
  }
  const witness = _self._p_witnessRole(id),
    impact = _self._p_impactRole?.actor.sourcePath === id ? _self._p_impactRole : null
  if (impact) _self._p_readImpactRole()
  // Native5 owns reaction flags as well as clear800. Initially clear800
  // still cannot be set by a checkpoint; other roles keep their old masks.
  const nativeEquipment = _self._p_nativeEquipmentRole?.actor.sourcePath === id ? _self._p_readNativeEquipmentRole() : null
  return (
    (equipment || nativeEquipment ? 0xc0 : 0) |
    (_self._p_agendaAt(id, restoring) ? 0x200 : 0) |
    (impact ? (impact.sourceFlags & 0x880) | 0x51000041 : 0) |
    (witness ? (witness.sourceFlags & 0x880) | 0x51000041 : 0)
  )
}

export function _m_bindNativeEquipmentWorld(_self: OriginalConversationState, world: AuthorityOriginalSpellWorld): void {
  if (
    _self._p_nativeEquipmentRole ||
    _self.flags !== _self.fixed.flags ||
    _self.options !== _self._p_planningOptions ||
    _self.scriptEngine !== _self._p_planningEngine
  )
    unsupported('cold Native equipment Social role required')
  const row = nativeEquipmentWorldRoutes().enrollment(world, _self)
  if (
    _self.entity(row.actor.sourcePath) !== row.actor ||
    !u32(row.sourceFlags) ||
    _self._p_readFlags(row.actor.sourcePath).npcFlags !== row.sourceFlags
  )
    unsupported('initial Native equipment flags differ')
  _self._p_nativeEquipmentRole = {
    world: new WeakRef(world),
    actor: row.actor,
    metadata: row.metadata,
    sourceFlags: row.sourceFlags,
  }
}

export function _m__p_readNativeEquipmentRole(_self: OriginalConversationState): NpcImpactSocialRole {
  const role = _self._p_nativeEquipmentRole,
    world = role?.world.deref()
  if (!role || !world || _self.options !== _self._p_planningOptions || _self.scriptEngine !== _self._p_planningEngine)
    unsupported('Native equipment Social role expired')
  const row = nativeEquipmentWorldRoutes().enrollment(world, _self)
  if (
    row.actor !== role.actor ||
    row.metadata !== role.metadata ||
    row.sourceFlags !== role.sourceFlags ||
    _self.entity(role.actor.sourcePath) !== role.actor
  )
    unsupported('Native equipment Source role changed')
  return role
}

export function _m_readNativeEquipmentFlags(_self: OriginalConversationState, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  script?: ScriptTransactionDraft,
): number {
  const role = _self._p_readNativeEquipmentRole()
  if (role.world.deref() !== world || role.actor !== actor || !_self._p_planningEngine)
    unsupported('foreign Native equipment flag reader')
  if (script) equipmentApply(equipmentAssertDraft, _self._p_planningEngine, [script])
  const value = _self._p_readFlags(actor.sourcePath, script).npcFlags,
    raw = createAuthorityRawPlanningData()
  try {
    const physical = readAuthorityRawPlanningFlags(
        raw,
        planningField(raw, planningField(raw, actor, 'npc'), 'flags'),
        impactNpcFlagNames,
      ),
      committed = _self.flags.find(row => row.id === actor.sourcePath)
    if (!committed || physical !== committed.npcFlags)
      unsupported('Native equipment physical flags differ from committed Social state')
    assertAuthorityRawPlanningData(raw)
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
  const allowed = (_self.targets.has(actor.sourcePath) ? NPC_MUTABLE : 0) | _self._p_sourceNpcMask(actor.sourcePath)
  if (((value ^ role.sourceFlags) & ~allowed) !== 0)
    unsupported('Native equipment flags changed outside enrolled bits')
  return value
}

export function _m_stageNativeEquipmentFlags(_self: OriginalConversationState, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  script: ScriptTransactionDraft,
): void {
  const before = socialNativeEquipmentRead.call(_self, world, actor, script),
    claim = nativeEquipmentWorldRoutes().claim(world, _self, actor, script)
  if (
    !u32(claim.before) ||
    !u32(claim.after) ||
    claim.before !== before ||
    claim.after !== (before & ~(claim.kind === 'all' ? 0xc0 : 0x80)) >>> 0
  )
    unsupported('exact Native equipment flag clear required')
  if (claim.after === before) return
  const row = _self.flagCandidate(script).flags.find(row => row.id === actor.sourcePath)
  if (!row || row.npcFlags !== before) unsupported('Native equipment flag candidate superseded')
  row.npcFlags = claim.after
}

export function _m_bindNpcImpactWorld(_self: OriginalConversationState, world: AuthorityOriginalSpellWorld): void {
  if (
    _self._p_impactRole ||
    _self.flags !== _self.fixed.flags ||
    _self.options !== _self._p_planningOptions ||
    _self.scriptEngine !== _self._p_planningEngine
  )
    unsupported('cold unbound NPC impact Social role required')
  const row = impactWorldRoutes().enrollment(world, _self)
  if (!row) return
  if (
    _self.entity(row.actor.sourcePath) !== row.actor ||
    !u32(row.sourceFlags) ||
    _self._p_readFlags(row.actor.sourcePath).npcFlags !== row.sourceFlags
  )
    unsupported('initial NPC impact flags differ from captured Source')
  _self._p_impactRole = {
    world: new WeakRef(world),
    actor: row.actor,
    metadata: row.metadata,
    sourceFlags: row.sourceFlags,
  }
}

export function _m__p_readImpactRole(_self: OriginalConversationState): NpcImpactSocialRole {
  const role = _self._p_impactRole,
    world = role?.world.deref()
  if (!role || !world || _self.options !== _self._p_planningOptions || _self.scriptEngine !== _self._p_planningEngine)
    unsupported('NPC impact Social role expired')
  const row = impactWorldRoutes().enrollment(world, _self)
  if (
    !row ||
    row.actor !== role.actor ||
    row.metadata !== role.metadata ||
    row.sourceFlags !== role.sourceFlags ||
    _self.entity(role.actor.sourcePath) !== role.actor
  )
    unsupported('NPC impact Source role changed')
  return role
}

export function _m_readNpcImpactFlags(_self: OriginalConversationState, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  script?: ScriptTransactionDraft,
): number {
  const role = _self._p_readImpactRole()
  if (role.world.deref() !== world || role.actor !== actor || !_self._p_planningEngine)
    unsupported('foreign NPC impact flag reader')
  if (script) equipmentApply(equipmentAssertDraft, _self._p_planningEngine, [script])
  const value = _self._p_readFlags(actor.sourcePath, script).npcFlags
  const raw = createAuthorityRawPlanningData()
  try {
    const physical = readAuthorityRawPlanningFlags(
        raw,
        planningField(raw, planningField(raw, actor, 'npc'), 'flags'),
        impactNpcFlagNames,
      ),
      committed = _self.flags.find(row => row.id === actor.sourcePath)
    if (!committed || physical !== committed.npcFlags)
      unsupported('NPC impact physical flag word differs from committed Social owner')
    assertAuthorityRawPlanningData(raw)
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
  const allowed = (_self.targets.has(actor.sourcePath) ? NPC_MUTABLE : 0) | _self._p_sourceNpcMask(actor.sourcePath)
  if (((value ^ role.sourceFlags) & ~allowed) !== 0) unsupported('NPC impact flags changed outside enrolled bits')
  return value
}

export function _m_stageNpcImpactFlags(_self: OriginalConversationState, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  script: ScriptTransactionDraft,
): void {
  const before = socialImpactRead.call(_self, world, actor, script),
    claim = impactWorldRoutes().claim(world, _self, actor, script)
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
  const row = _self.flagCandidate(script).flags.find(row => row.id === actor.sourcePath)
  if (!row || row.npcFlags !== before) unsupported('NPC impact flag candidate superseded')
  row.npcFlags = claim.after
}

export function _m_readNpcAgendaFlags(_self: OriginalConversationState, 
  owner: AuthorityOriginalNpcAgenda,
  supplied: AuthorityOriginalNpcAgendaExpected,
  restoring?: AgendaSocialFlagPhase,
): Readonly<{ npcFlags: number; critterFlags2: number }> {
  const expected = agendaExpected(supplied)
  restoring = restoring === undefined ? undefined : agendaRestoring(restoring)
  _self._p_agendaRole(owner, expected, !!restoring)
  if (restoring) readOriginalSocialNpcAgendaRestore(_self, restoring.proof, restoring.context, restoring.phase)
  const current = equipmentApply(socialEquipmentReadFlags, _self, [expected.actor.sourcePath]) as Readonly<{
      npcFlags: number
      critterFlags2: number
    }>,
    source = expected.metadata.actorSource.fields.NPC_FLAGS
  _self._p_agendaRole(owner, expected, !!restoring)
  if (restoring) readOriginalSocialNpcAgendaRestore(_self, restoring.proof, restoring.context, restoring.phase)
  if (
    !u32(source) ||
    ((current.npcFlags ^ source) & ~_self._p_sourceNpcMask(expected.actor.sourcePath, !!restoring)) !== 0
  )
    unsupported('Source agenda flags changed outside enrolled native bits')
  return current
}

export function _m_readNpcAgendaDraftFlags(_self: OriginalConversationState, 
  owner: AuthorityOriginalNpcAgenda,
  supplied: AuthorityOriginalNpcAgendaExpected,
  script: ScriptTransactionDraft,
): Readonly<{ npcFlags: number; critterFlags2: number }> {
  const expected = agendaExpected(supplied)
  _self._p_agendaRole(owner, expected)
  const engine = _self._p_planningEngine
  if (!engine) unsupported('Source agenda flags require the actual Script engine')
  equipmentApply(equipmentAssertDraft, engine, [script])
  return script.guard(() => {
    _self._p_agendaRole(owner, expected)
    const result = equipmentApply(socialEquipmentReadFlags, _self, [expected.actor.sourcePath, script]) as Readonly<{
        npcFlags: number
        critterFlags2: number
      }>,
      source = expected.metadata.actorSource.fields.NPC_FLAGS
    _self._p_agendaRole(owner, expected)
    if (!u32(source) || ((result.npcFlags ^ source) & ~_self._p_sourceNpcMask(expected.actor.sourcePath)) !== 0)
      unsupported('Source agenda candidate flags changed outside enrolled native bits')
    return result
  })
}

export function _m_stageNpcAgendaFlags(_self: OriginalConversationState, 
  owner: AuthorityOriginalNpcAgenda,
  supplied: AuthorityOriginalNpcAgendaExpected,
  before: number,
  after: number,
  script: ScriptTransactionDraft,
): void {
  const expected = agendaExpected(supplied)
  _self._p_agendaRole(owner, expected)
  const engine = _self._p_planningEngine
  if (!engine) unsupported('Source agenda flags require the actual Script engine')
  equipmentApply(equipmentAssertDraft, engine, [script])
  script.guard(() => {
    _self._p_agendaRole(owner, expected)
    if (!u32(before) || !u32(after) || ((before ^ after) & ~0x200) !== 0)
      unsupported('unreviewed Source agenda NPC flag delta')
    equipmentApply(socialEquipmentReadFlags, _self, [expected.actor.sourcePath, script])
    _self._p_agendaRole(owner, expected)
    const row = (equipmentApply(socialEquipmentFlagCandidate, _self, [script]) as PendingFlags).flags.find(
      row => row.id === expected.actor.sourcePath,
    )
    if (!row || row.npcFlags !== before) unsupported('superseded Source agenda NPC flag delta')
    row.npcFlags = after
  })
}

export function _m__p_equipmentRestoreResult<T extends { party: PartySnapshot; participants: readonly PreparedScriptParticipant[] }>(_self: OriginalConversationState, 
  result: T,
  participant: PreparedScriptParticipant,
): T & Readonly<{ equipmentFlags?: OriginalSocialNpcEquipmentRestore }> {
  const needsEquipment = equipmentApply(equipmentMapSize, _self._p_equipmentRoles, []) > 0,
    needsAgenda = equipmentApply(equipmentMapSize, _self._p_agendaRoles, []) > 0
  if (!needsEquipment && !needsAgenda) return result
  equipmentApply(equipmentMapEach, _self._p_equipmentRoles, [
    (_role: EquipmentRole, id: string) => _self._p_equipmentAt(id),
  ])
  equipmentApply(equipmentMapEach, _self._p_agendaRoles, [(_role: AgendaRole, id: string) => _self._p_agendaAt(id)])
  const child = equipmentApply(equipmentWeakGet, equipmentRestoreChildren, [participant]) as
      | WeakRef<PreparedScriptParticipant>
      | undefined,
    flagWriter = child
      ? (equipmentApply(equipmentDeref, child, []) as PreparedScriptParticipant | undefined)
      : participant,
    work =
      flagWriter &&
      (equipmentApply(equipmentWeakGet, equipmentFlagWrites, [flagWriter]) as EquipmentFlagWrites | undefined)
  if (!flagWriter || !work || equipmentApply(equipmentDeref, work.social, []) !== _self || work.phase() !== 'prepared')
    unsupported('actual prepared Social equipment flag writes required')
  const proof: OriginalSocialNpcEquipmentRestore = equipmentFreeze({
    profile: 'original-social-npc-equipment-flags-restore-v1',
    version: 1,
  })
  equipmentApply(equipmentWeakSet, equipmentRestores, [
    proof,
    {
      social: new EquipmentWeakRef(_self),
      participant: new EquipmentWeakRef(flagWriter),
      needsEquipment,
      needsAgenda,
    },
  ])
  work.restore = new EquipmentWeakRef(proof)
  return { ...result, equipmentFlags: proof }
}

export function _m_stageNativeAiFlags(_self: OriginalConversationState, id: string, before: number, after: number, script: ScriptTransactionDraft): void {
  if (
    !_self.generated.has(id) ||
    _self.generatedActive.get(id) !== true ||
    !u32(before) ||
    !u32(after) ||
    ((before ^ after) & ~0x2c0) !== 0
  )
    unsupported('unreviewed native NPC flag delta')
  _self.readFlags(id, script)
  const row = _self.flagCandidate(script).flags.find(row => row.id === id)
  if (!row || row.npcFlags !== before) unsupported('superseded native NPC flag delta')
  row.npcFlags = after
}

export function _m_unmetGeneratedNpcReaction(_self: OriginalConversationState, sourcePath: string, id: string, reviewLineage: () => boolean): number {
  if (id === sourcePath || _self.entities.has(id) || typeof reviewLineage !== 'function' || reviewLineage() !== true)
    unsupported('unreviewed new generated reaction identity')
  const merchant = reviewOriginalGaylin(_self.options.catalog, sourcePath),
    source = originalSocialActor(_self.options.catalog, sourcePath)
  const view = originalSocialActorView(_self.options.catalog, sourcePath),
    pc = _self.pcStats()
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
    { id: _self.options.player.id, type: 'Pc' },
    { id, type: 'Npc', baseReaction: originalSocialInt(source, 'NPC_REACTION_BASE') },
  ])
  return reaction.reaction(id, _self.options.player.id, {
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

export function _m_bindScriptEngine(_self: OriginalConversationState, engine: ScriptEngine): void {
  if (
    !(engine instanceof ScriptEngine) ||
    Object.getPrototypeOf(engine) !== ScriptEngine.prototype ||
    engine.assertDraft !== ScriptEngine.prototype.assertDraft ||
    typeof engine.host?.finalizeDraft !== 'function' ||
    (_self.scriptEngine && _self.scriptEngine !== engine)
  )
    unsupported('social script engine binding differs')
  _self.validatePlayer()
  _self.scriptEngine = engine
  _self._p_planningEngine = engine
}

export function _m_readBarterFacts(_self: OriginalConversationState, 
  id: string,
  reaction: Pick<OriginalReactionDraft, 'reaction'>,
  script?: ScriptTransactionDraft,
): OriginalMerchantBarterFacts {
  const merchant = _self.merchants.get(id)
  if (
    !merchant ||
    !_self.targets.has(id) ||
    ![0, 1, 2].includes(_self.options.merchantDifficulty!) ||
    typeof _self.options.originalLocalPc !== 'boolean'
  )
    unsupported('explicit reviewed merchant/difficulty/local-PC facts')
  _self.entity(id)
  let currentHaggle: Readonly<{ packedWord: number; effectiveSkillLevel: number }> | undefined
  if (_self.options.campaign) {
    if (!script || !_self.options.campaignServices) unsupported('campaign pricing requires its active script draft')
    const packedWord = _self.options.campaign.player(_self.options.player.id, script).skills[9]
    if (!u32(packedWord)) unsupported('campaign packed Haggle word')
    const effectiveSkillLevel: unknown = _self.options.campaignServices.effectiveBasicSkill(
      _self.options.player.id,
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
    _self.options.catalog,
    _self.options.player.sourcePath,
    _self.pcStats(script),
    {
      difficulty: _self.options.merchantDifficulty!,
      isLocalPc: _self.options.originalLocalPc!,
      retailPriceMultiplier: merchant.retailPriceMultiplier,
      effectiveReaction: reaction.reaction(id, _self.options.player.id, _self.reactionFacts(id, script)),
    },
    currentHaggle,
  )
}

export function _m_flagCandidate(_self: OriginalConversationState, script: ScriptTransactionDraft): PendingFlags {
  let state = _self.pendingFlags.get(script)
  if (state) {
    if (state.prepared) unsupported('sealed flag draft')
    return state
  }
  state = { before: _self.flags, flags: _self.flags.map(row => ({ ...row })) }
  _self.pendingFlags.set(script, state)
  const pending = state
  script.enlist({
    apply: () => {
      if (!pending.prepared || _self.flags !== pending.before) unsupported('unsealed or superseded flag draft')
      pending.prepared.apply()
    },
    preflightRollback: () => pending.prepared?.preflightRollback?.(),
    rollback: () => pending.prepared?.rollback(),
  })
  return state
}

export function _m_checkpointCheckWield(_self: OriginalConversationState, removedNpcHolders: ReadonlySet<string>): ReadonlyMap<string, boolean> {
  // 4AABE0 also sets CheckWield on combat entry. The enrolled Native role,
  // like equipment maintenance, owns that saved bit independently of an
  // inventory removal. Authenticate the role before excluding its actor.
  const impactId = _self._p_impactRole ? _self._p_readImpactRole().actor.sourcePath : null,
    nativeEquipmentId = _self._p_nativeEquipmentRole ? _self._p_readNativeEquipmentRole().actor.sourcePath : null
  return new Map(
    _self.flags
      .filter(
        row =>
          row.id !== impactId &&
          row.id !== nativeEquipmentId &&
          !_self.generated.has(row.id) &&
          !_self._p_equipmentAt(row.id),
      )
      .map(row => [
        row.id,
        !!(originalSocialInt(_self.source(row.id), 'NPC_FLAGS') & NPC_CHECK_WIELD) || removedNpcHolders.has(row.id),
      ]),
  )
}

export function _m_prepareRestore(_self: OriginalConversationState, 
  value: unknown,
  checkWield?: ReadonlyMap<string, boolean>,
  universe?: OriginalSocialGeneratedUniverse,
) {
  if (universe) {
    const prepared = _self.prepareGeneratedUniverse(universe, value, checkWield)
    return _self._p_equipmentRestoreResult(
      { party: prepared.party, participants: [prepared] as readonly PreparedScriptParticipant[] },
      prepared,
    )
  }
  if (
    !exactKeys(value, ['version', 'party', 'reaction', 'flags']) ||
    value.version !== 1 ||
    !Array.isArray(value.flags) ||
    value.flags.length !== _self.flags.length
  )
    unsupported('checkpoint shape')
  const party = _self.party.prepareRestore(value.party),
    reaction = _self.reaction.prepareRestore(value.reaction)
  // Unreviewed actors cannot acquire synthetic saved memberships or timers
  // which the live host has no capability to simulate on the next idle tick.
  for (const member of party.candidate.members) {
    if (
      !_self.targets.has(member.id) &&
      JSON.stringify(member) !== JSON.stringify(_self.initialParty.members.find(row => row.id === member.id))
    )
      unsupported('checkpoint mutates an unreviewed party actor')
    if (_self.targets.has(member.id) && member.leaderId !== null && member.leaderId !== _self.options.player.id)
      unsupported('checkpoint has an unreviewed follower leader')
  }
  for (const leader of party.candidate.leaders)
    if (
      leader.id !== _self.options.player.id &&
      JSON.stringify(leader) !== JSON.stringify(_self.initialParty.leaders.find(row => row.id === leader.id))
    )
      unsupported('checkpoint mutates an unreviewed follower list')
  for (const npc of reaction.candidate.npcs)
    if (
      !_self.targets.has(npc.id) &&
      JSON.stringify(npc) !== JSON.stringify(_self.initialReaction.npcs.find(row => row.id === npc.id))
    )
      unsupported('checkpoint mutates unreviewed reaction memory')

  const flags: SocialFlags[] = value.flags.map((row: unknown, index: number) => {
    const baseline = _self.flags[index]!
    if (
      !exactKeys(row, ['id', 'npcFlags', 'critterFlags2']) ||
      row.id !== baseline.id ||
      !u32(row.npcFlags) ||
      !u32(row.critterFlags2) ||
      ((row.npcFlags ^ baseline.npcFlags) &
        ~(
          (_self.targets.has(baseline.id) ? NPC_MUTABLE : 0) |
          (checkWield?.has(baseline.id) ? NPC_CHECK_WIELD : 0) |
          _self._p_sourceNpcMask(baseline.id)
        )) !==
        0 ||
      ((row.critterFlags2 ^ baseline.critterFlags2) & ~(_self.targets.has(baseline.id) ? CRITTER_MUTABLE : 0)) !== 0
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
  const writes = _self.prepareFlagWrites(Object.freeze(flags))
  return _self._p_equipmentRestoreResult(
    { party: party.candidate, participants: [party, reaction, writes] as readonly PreparedScriptParticipant[] },
    writes,
  )
}

export function _m_prepareGeneratedUniverse(_self: OriginalConversationState, 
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
    registry = _self.options.map.entityManager.entities,
    candidateRegistry = input.entityRegistry,
    lineage = createGeneratedLineage(input),
    entities = new Map(_self.fixed.entities),
    identities = new Map(_self.fixed.identities),
    sourceById = new Map(_self.fixed.sourceById),
    reviewed = new Map(_self.fixed.reviewed),
    generated = new Map(_self.fixed.generated),
    merchants = new Map(_self.fixed.merchants),
    targets = new Set(_self.fixed.targets),
    active = new Map<string, boolean>()
  const baselineFlags = [..._self.fixed.flags],
    baselineParty = structuredClone(_self.fixed.party) as {
      version: 1
      leaders: { id: string; followers: readonly string[] }[]
      members: PartySnapshot['members'][number][]
    },
    baselineReaction = structuredClone(_self.fixed.reaction) as {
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
      _self.fixed.sourceById.has(row.id) ||
      _self.options.catalog.actors.some(actor => actor.sourcePath === row.id)
    )
      unsupported('generated social identity declaration')
    seen.add(row.id)
    const profile = reviewOriginalGaylin(_self.options.catalog, row.sourcePath),
      source = originalSocialActor(_self.options.catalog, row.sourcePath),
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
    const previous = _self.identities.get(row.id)
    if (previous && (previous.entity !== entity || _self.sourceById.get(row.id) !== row.sourcePath))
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
  if ([..._self.generatedActive.keys()].some(id => !seen.has(id)))
    unsupported('retained generated social actor omitted')
  baselineFlags.sort((a, b) => a.id.localeCompare(b.id))
  baselineParty.leaders.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  baselineParty.members.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  baselineReaction.npcs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const before = _self.snapshot(),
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
    party = _self.party.prepareActorUniverse(
      declarations.map(row => ({ id: row.id, type: 'Npc' })),
      partyValue,
    ),
    reaction = _self.reaction.prepareActorUniverse(
      declarations.map(row => ({
        id: row.id,
        type: 'Npc',
        baseReaction: originalSocialInt(
          originalSocialActor(_self.options.catalog, row.sourcePath),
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
    if (targets.has(member.id) && member.leaderId !== null && member.leaderId !== _self.options.player.id)
      unsupported('checkpoint follower leader')
  }
  for (const leader of party.candidate.leaders)
    if (
      leader.id !== _self.options.player.id &&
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
          _self._p_sourceNpcMask(row.id)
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
        ? _self.options.map.entityManager.entities !== candidateRegistry
        : _self.options.map.entityManager.entities !== registry &&
          _self.options.map.entityManager.entities !== candidateRegistry)
    )
      unsupported('generated social registry was superseded')
    for (const id of _self.fixed.sourceById.keys()) _self.entity(id)
    assertions.forEach(check => check())
  }
  const resolve = (id: string): AuthorityEntity => {
    current(false)
    if (_self.fixed.identities.has(id)) return _self.entity(id)
    const entity = entities.get(id)
    if (!entity) unsupported('missing generated flag entity')
    return entity
  }
  const metadata = prepareExactWrites(
      [
        [_self, 'entities', entities],
        [_self, 'identities', identities],
        [_self, 'reviewed', reviewed],
        [_self, 'sourceById', sourceById],
        [_self, 'generated', generated],
        [_self, 'generatedActive', active],
        [_self, 'generatedLineage', lineage],
        [_self, 'merchants', merchants],
        [_self, 'targets', targets],
        [_self, 'initialParty', Object.freeze(baselineParty)],
        [_self, 'initialReaction', Object.freeze(baselineReaction)],
      ],
      () => current(false),
      () => current(true),
    ),
    flagWrites = _self.prepareFlagWrites(flags, resolve),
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
        if (_self.options.map.entityManager.entities !== candidateRegistry)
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

export function _m_prepareState(_self: OriginalConversationState, 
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
  if (flags !== _self.flagCandidate(script).flags) unsupported('unshared flag candidate')
  const followers =
    !orders.length && JSON.stringify(candidate) === JSON.stringify(_self.party.snapshot())
      ? []
      : _self.options.prepareFollowers(candidate, script, orders)
  return [party.prepare(), reaction.prepare(), ...followers]
}

export function _m_expireWaits(_self: OriginalConversationState, engine: ScriptEngine): boolean {
  const due = _self.dueWaits()
  if (!due.length) return false
  const party = _self.party.draft(),
    reaction = _self.reaction.draft()
  try {
    const transaction = engine.prepareDraft(
      script => {
        for (const id of due) {
          if (!_self.targets.has(id)) unsupported('unreviewed waiting actor')
          const failure = party.operate({
            kind: 'jilt',
            npcId: id,
            facts: {
              nowGameMs: _self.options.clockMs(),
              leaderCharisma: _self.pcStats()[7]!,
              racialCharismaMaximum: 20,
            },
          })
          if (failure) unsupported(failure.message)
        }
        for (const effect of party.effects)
          reaction.adjust(effect.npcId, effect.leaderId, effect.delta, _self.adjustFacts(effect.npcId, party))
        for (const participant of _self.prepareState(party, reaction, _self.flagCandidate(script).flags, script))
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

export function _m_adjustCampaignAlignment(_self: OriginalConversationState, playerId: string, before: number, delta: number, script: ScriptTransactionDraft): number {
  return script.guard(() => {
    if (!_self.scriptEngine || playerId !== _self.options.player.id || !_self.options.campaign)
      unsupported('alignment requires the bound campaign PC and engine')
    _self.scriptEngine.assertDraft(script)
    _self.validatePlayer()
    if (before !== _self.options.campaign.player(playerId, script).alignment)
      unsupported('alignment prefix differs from canonical campaign')
    const change = originalQuestAlignment(before, delta)
    if (!change.followerFlags) return change.alignment
    _self.draft(_self.options.player, script)
    return _self.pendingSocial.get(script)!.adjustCampaignAlignment(before, delta)
  })
}

export function _m_advanceScriptQuest(_self: OriginalConversationState, 
  playerId: string,
  questId: number,
  state: number,
  giverId: string | null,
  script: ScriptTransactionDraft,
): void {
  script.guard(() => {
    if (!_self.scriptEngine || playerId !== _self.options.player.id)
      unsupported('script quest requires the bound PC and engine')
    _self.scriptEngine.assertDraft(script)
    _self.draft(_self.options.player, script)
    _self.pendingSocial.get(script)!.advanceScriptQuest(questId, state, giverId)
  })
}
