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
  NPC_MEMBERSHIP,
  equipmentApply,
  equipmentAssertDraft,
  equipmentFreeze,
  equipmentMapGet,
  equipmentWeakGet,
  equipmentWeakSet,
  socialMeetingMapManager,
  socialPlanningDescriptor,
  socialPlanningHasOwn,
  socialPlanningPrototype,
  socialPlanningWeakSet,
  socialRegistryIsProxy,
  u32,
  unsupported,
  type NativeAgendaReads,
  type OriginalHealingServices,
  type PendingSocial,
} from './support'
import {
  socialAgendaNativeCommerce,
  socialAgendaNativeNpcStats,
  socialAgendaNativePcStats,
  socialAgendaNativeReactionFacts,
  socialAgendaNativeSource,
  socialEquipmentEntity,
} from '../OriginalConversationState'

export function _m_readNativeCurrentInterlocutor(_self: OriginalConversationState, id: string, script: ScriptTransactionDraft): string | null {
  void _self._p_equipmentRoles
  const engine = _self._p_planningEngine
  if (!engine || _self.scriptEngine !== engine || _self.options !== _self._p_planningOptions)
    unsupported('native interlocutor requires the bound Social engine')
  equipmentApply(equipmentAssertDraft, engine, [script])
  equipmentApply(socialAgendaNativeCommerce, _self, [script])
  const pending = equipmentApply(equipmentWeakGet, _self._p_planningPendingSource, [script]) as
      | PendingSocial
      | undefined,
    reads = equipmentApply(equipmentWeakGet, _self._p_nativeAgendaReads, [script]) as NativeAgendaReads | undefined
  if (!pending || !reads || reads.pending !== pending)
    unsupported('native interlocutor requires the actual pending Social candidate')
  return equipmentApply(reads.interlocutor, undefined, [id]) as string | null
}

export function _m_readNativeMetBefore(_self: OriginalConversationState, leftId: string | null, rightId: string | null, script: ScriptTransactionDraft): boolean {
  void _self._p_equipmentRoles
  const engine = _self._p_planningEngine,
    options = _self._p_planningOptions,
    raw = createAuthorityRawPlanningData()
  try {
    if (!engine || planningOwn(raw, _self, 'scriptEngine') !== engine || planningOwn(raw, _self, 'options') !== options)
      unsupported('native meeting memory requires the bound Social engine')
    equipmentApply(equipmentAssertDraft, engine, [script])
    equipmentApply(socialAgendaNativeCommerce, _self, [script])
    const pending = equipmentApply(equipmentWeakGet, _self._p_planningPendingSource, [script]) as
        | PendingSocial
        | undefined,
      reads = equipmentApply(equipmentWeakGet, _self._p_nativeAgendaReads, [script]) as NativeAgendaReads | undefined
    if (!pending || !reads || reads.pending !== pending)
      unsupported('native meeting memory requires the actual pending Social candidate')
    assertAuthorityRawPlanningData(raw)
    const result = equipmentApply(reads.met, undefined, [leftId, rightId]) as boolean
    assertAuthorityRawPlanningData(raw)
    equipmentApply(equipmentAssertDraft, engine, [script])
    if (
      _self._p_planningEngine !== engine ||
      _self._p_planningOptions !== options ||
      equipmentApply(equipmentWeakGet, _self._p_planningPendingSource, [script]) !== pending ||
      equipmentApply(equipmentWeakGet, _self._p_nativeAgendaReads, [script]) !== reads
    )
      unsupported('native meeting Social candidate changed during read')
    assertAuthorityRawPlanningData(raw)
    return result
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
}

export function _m_readNativeAgendaStat(_self: OriginalConversationState, id: string, index: 4 | 5 | 19, script: ScriptTransactionDraft): number {
  void _self._p_equipmentRoles
  const engine = _self._p_planningEngine
  if (!engine || _self.scriptEngine !== engine || _self.options !== _self._p_planningOptions)
    unsupported('native stat requires the bound Social engine')
  equipmentApply(equipmentAssertDraft, engine, [script])
  if (typeof id !== 'string' || !id || (index !== 4 && index !== 5 && index !== 19))
    unsupported('native agenda stat id/index differs')
  return script.guard(() => {
    const entity = equipmentApply(socialEquipmentEntity, _self, [id]) as AuthorityEntity
    let stats: Readonly<Record<number, number>>
    if (entity === _self.options.player && entity.base.type === 'Pc')
      stats = equipmentApply(socialAgendaNativePcStats, _self, [script]) as Readonly<Record<number, number>>
    else {
      const source = equipmentApply(socialAgendaNativeSource, _self, [id]) as ReturnType<typeof originalSocialActor>
      if (entity.base.type !== 'Npc' || source.type !== 'Npc' || entity.base.prototype !== source.prototype)
        unsupported('native agenda stat Source actor differs')
      stats = equipmentApply(socialAgendaNativeNpcStats, _self, [id]) as Readonly<Record<number, number>>
    }
    const d = socialPlanningDescriptor(stats, index === 4 ? '4' : index === 5 ? '5' : '19'),
      value = d && socialPlanningHasOwn(d, 'value') ? d.value : undefined
    if (!integer(value) || value < -0x80000000 || value > 0x7fffffff)
      unsupported('native agenda stat requires signed INT32')
    return value
  })
}

export function _m_readNativeAgendaReaction(_self: OriginalConversationState, id: string, script: ScriptTransactionDraft): number {
  void _self._p_equipmentRoles
  const engine = _self._p_planningEngine
  if (!engine || _self.scriptEngine !== engine || _self.options !== _self._p_planningOptions)
    unsupported('native reaction requires the bound Social engine')
  equipmentApply(equipmentAssertDraft, engine, [script])
  if (typeof id !== 'string' || !id) unsupported('native agenda reaction id differs')
  equipmentApply(socialAgendaNativeCommerce, _self, [script])
  const pending = equipmentApply(equipmentWeakGet, _self._p_planningPendingSource, [script]) as
      | PendingSocial
      | undefined,
    reads = equipmentApply(equipmentWeakGet, _self._p_nativeAgendaReads, [script]) as NativeAgendaReads | undefined
  if (!pending || !reads || reads.pending !== pending)
    unsupported('native reaction requires the actual pending Social candidate')
  return equipmentApply(reads.reaction, undefined, [id]) as number
}

export function _m_stageFollowerLeaderCheck(_self: OriginalConversationState, id: string, script: ScriptTransactionDraft): OriginalFollowerWarning {
  const engine = _self._p_planningEngine
  if (!engine || _self.scriptEngine !== engine || _self.options !== _self._p_planningOptions)
    unsupported('follower leader check requires the bound Social engine')
  equipmentApply(equipmentAssertDraft, engine, [script])
  equipmentApply(socialAgendaNativeCommerce, _self, [script])
  const pending = equipmentApply(equipmentWeakGet, _self._p_planningPendingSource, [script]) as
      | PendingSocial
      | undefined,
    reads = equipmentApply(equipmentWeakGet, _self._p_nativeAgendaReads, [script]) as NativeAgendaReads | undefined
  if (!pending || !reads || reads.pending !== pending)
    unsupported('follower leader check requires the actual pending Social candidate')
  return equipmentApply(reads.followerLeader, undefined, [id]) as OriginalFollowerWarning
}

export function _m_readFollowerSpeechTextFacts(_self: OriginalConversationState, id: string, script: ScriptTransactionDraft): OriginalDialogueTextFacts {
  _self.followerReads(script)
  const entity = _self.entity(id),
    source = _self.source(id),
    pc = _self.pcStats(script),
    npc = _self.nativeNpcStats(id)
  if (
    !_self.targets.has(id) ||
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

export function _m_followerReads(_self: OriginalConversationState, script: ScriptTransactionDraft): NativeAgendaReads {
  const engine = _self._p_planningEngine
  if (!engine || _self.scriptEngine !== engine || _self.options !== _self._p_planningOptions)
    unsupported('follower review requires the bound Social engine')
  equipmentApply(equipmentAssertDraft, engine, [script])
  equipmentApply(socialAgendaNativeCommerce, _self, [script])
  const pending = equipmentApply(equipmentWeakGet, _self._p_planningPendingSource, [script]) as
      | PendingSocial
      | undefined,
    reads = equipmentApply(equipmentWeakGet, _self._p_nativeAgendaReads, [script]) as NativeAgendaReads | undefined
  if (!pending || !reads || reads.pending !== pending)
    unsupported('follower review requires the actual pending Social candidate')
  return reads
}

export function _m_createDraft(_self: OriginalConversationState, actor: AuthorityEntity, script: ScriptTransactionDraft): OriginalConversationWorldDraft {
  const party = _self.party.draft(),
    reaction = _self.reaction.draft(),
    pcId = actor.id
  const flags = _self.flagCandidate(script).flags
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
    reaction.adjust(id, playerId, delta, _self.adjustFacts(id, party, script))
    // Make each negative adjustment visible in this invocation. Replaying
    // all historical effects at seal would resurrect a consumed check bit.
    flushReactionFlags()
  }
  const automatic = _self.scriptEngine !== null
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
    prepared = _self.prepareState(party, reaction, flags, script, orders, reactionFlagCursor)
    beforeProgression = JSON.stringify(_self.options.progression.stateForDraft())
    afterProgression = JSON.stringify(_self.options.progression.stateForDraft(script))
    beforeCampaign = JSON.stringify(_self.options.campaign?.player(pcId))
    afterCampaign = JSON.stringify(_self.options.campaign?.player(pcId, script))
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
        const current = JSON.stringify(_self.options.progression.stateForDraft())
        if (current !== beforeProgression && current !== afterProgression)
          unsupported('social progression inputs changed')
        const currentCampaign = JSON.stringify(_self.options.campaign?.player(pcId))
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
          JSON.stringify(_self.options.progression.stateForDraft()) !== afterProgression
        )
          unsupported('social progression inputs changed before rollback')
        if (JSON.stringify(_self.options.campaign?.player(pcId)) !== afterCampaign)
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
    if (!open || !_self.targets.has(id)) unsupported('expired draft or unreviewed target')
    _self.npcStats(id)
    _self.pcStats(script)
  }
  const campaign = _self.options.campaign
  const campaignHost: OriginalCampaignHost | undefined = _self.options.campaignServices
    ? {
        ..._self.options.campaignServices,
        reaction: (id, playerId) => {
          check(id)
          if (playerId !== pcId) unsupported('quest-giver character')
          return reaction.reaction(id, pcId, _self.reactionFacts(id, script))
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
    const pc = _self.pcStats(script),
      followers = _self.followers(party)
    const partyGold = _self.options.partyGold?.([pcId, ...followers], script)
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
      reaction: reaction.reaction(id, pcId, _self.reactionFacts(id, script)),
      ...(campaign
        ? {
            questStates: campaign.questStates(pcId, script),
            storyState: campaign.storyState(script),
            skillTraining: Object.freeze(
              Object.fromEntries(
                Array.from({ length: 16 }, (_, skill) => [
                  skill,
                  skill < 12 ? campaign.skillTraining(pcId, skill, script) : _self.pcTechnologyTraining(skill, script),
                ]),
              ),
            ),
            skillLevels,
          }
        : {}),
      ...(partyGold !== undefined ? { partyGold } : {}),
      ...(_self.options.originalMagicTechAptitude ? { magicTechAptitude: _self.magicTechAptitude(script) } : {}),
      dialogueFlags,
      met: reaction.met(id, pcId),
      waiting: party.member(id)!.state === 'waiting',
      raceIndex: pc[27]!,
      areaId: _self.options.areaId(_self.entity(id)),
      pcAndFollowerItemNames: _self.options.findItemByName
        ? []
        : [pcId, ...followers].flatMap(follower => _self.inventoryNames(follower, script)),
      npcAndSubstituteItemNames: _self.options.findItemByName
        ? []
        : [id, ...(_self.merchants.has(id) ? [_self.merchants.get(id)!.substituteId] : [])].flatMap(owner =>
            _self.inventoryNames(owner, script),
          ),
      ...(_self.options.findItemByName
        ? {
            inventoryHasName: protect((nameId: number) => {
              check(id)
              return (
                findOriginalDialogueItem(
                  {
                    guard: action => script.guard(action),
                    findByName: (ownerId, name) => _self.options.findItemByName!(ownerId, name, script),
                    directFollowers: ownerId => party.activeFollowers(ownerId),
                    objectType: objectId => {
                      if (_self.entity(objectId).base.type !== 'Npc')
                        unsupported('native inventory substitution requires the reviewed NPC')
                      return 16
                    },
                    leaderId: objectId => party.leaderId(objectId),
                    substituteInventory: objectId =>
                      originalSocialReference(_self.source(objectId), 'NPC_SUBSTITUTE_INVENTORY'),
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
        nameId: originalSocialInt(_self.source(follower), 'NAME'),
        mindControlled: false,
      })),
    }
  }
  const greeting = (id: string): OriginalDialogueGreetingFacts => {
    check(id)
    const pc = _self.pcStats(script),
      npc = _self.npcStats(id),
      pcSource = _self.validatePlayer(),
      name = pcSource.fields.PC_PLAYER_NAME,
      source = _self.source(id)
    if (!name || typeof name !== 'object' || !('kind' in name) || name.kind !== 'string')
      unsupported('PC_PLAYER_NAME')
    const bad = _self.followers(party).some(follower => {
      const source = _self.source(follower),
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
      npcName: _self.options.npcName(source.sourcePath),
      npcDead: false,
      npcSurrendered: false,
      pcBadAssociates: bad,
      pcSpellFlags: 0,
      pcCurrentAid: originalSocialInt(pcSource, 'CURRENT_AID') >>> 0,
      ...(campaign ? { storyState: campaign.storyState(script) } : {}),
      reaction: reaction.reaction(id, pcId, _self.reactionFacts(id, script)),
      metBefore: reaction.met(id, pcId),
      reputation: 'none',
    }
  }
  const result: OriginalConversationWorldDraft = {
    begin: id => {
      check(id)
      reaction.begin(id, pcId, { ..._self.clock(script), forceGoodReaction: false })
    },
    close: id => {
      if (!open || !_self.targets.has(id)) unsupported('expired close draft')
      reaction.close(id, pcId, _self.clock(script))
    },
    facts,
    greeting,
    barterFacts: id => {
      check(id)
      return _self.readBarterFacts(id, reaction, script)
    },
    stageTradeReaction: (id, playerId, profit) => {
      check(id)
      if (playerId !== pcId) unsupported('trade reaction requires the registered PC')
      return stageOriginalTradeReaction(
        {
          guard: action => script.guard(action),
          effectiveReaction: (id, playerId) => reaction.reaction(id, playerId, _self.reactionFacts(id, script)),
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
        if (!_self.options.applyDialogueReward)
          unsupported(`row${effect.diagnostic.recordId} native dialogue rewards are unavailable`)
        const result: unknown = _self.options.applyDialogueReward(effect, script)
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
        if (!_self.options.adjustDialogueMoney)
          unsupported(`row${effect.diagnostic.recordId} native dialogue money is unavailable`)
        const result: unknown = _self.options.adjustDialogueMoney(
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
        if (!_self.options.transferDialogueItem)
          unsupported(`row${effect.diagnostic.recordId} native item gift is unavailable`)
        const result: unknown = _self.options.transferDialogueItem(id, effect, script, {
          // PartyMembershipDraft.activeFollowers returns the ordered direct
          // list verbatim; it does not filter statuses (unlike UI followers).
          directFollowers: protect((ownerId: string) => party.activeFollowers(ownerId)),
          leaderId: protect((objectId: string) => party.leaderId(objectId)),
          pcLeaderId: protect((objectId: string) => party.pcLeaderId(objectId)),
          substituteInventory: protect((objectId: string) =>
            originalSocialReference(_self.source(objectId), 'NPC_SUBSTITUTE_INVENTORY'),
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
            ? { kind: 'join', npcId: id, leaderId: pcId, mode, facts: _self.admission(id, party, reaction, script) }
            : { kind: 'unwait', npcId: id, mode, facts: _self.admission(id, party, reaction, script) },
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
                  nowGameMs: _self.options.clockMs(),
                  npcWaitIndex: originalSocialInt(_self.source(id), 'NPC_WAIT'),
                  leaderExtraordinaryCharisma: _self.pcStats(script)[7]! >= 20,
                  persuasionTraining:
                    campaign?.skillTraining(pcId, 11, script) ??
                    originalSourcePersuasionTraining(_self.validatePlayer()),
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
    const services = _self.options.apprenticeTraining,
      healing = _self.options.originalHealing,
      common = services ?? healing
    if (!common) unsupported('original services require their actual source and Gold services')
    if (services && (!campaign || !campaignHost))
      unsupported('apprentice training requires its actual source, campaign and Gold services')
    const current = () => {
      check(id)
      if (
        _self.options.apprenticeTraining !== services ||
        _self.options.originalHealing !== healing ||
        _self.options.campaign !== campaign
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
      effectiveReaction: read(() => reaction.reaction(id, pcId, _self.reactionFacts(id, script))),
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
    ...(_self.options.apprenticeTraining || _self.options.originalHealing ? { serviceHost } : {}),
    effect: protect(result.effect),
    leaderId: protect(result.leaderId),
    pcLeaderId: protect(result.pcLeaderId!),
    activeFollowers: protect(result.activeFollowers!),
    isJilted: protect(result.isJilted),
    prepare: protect(result.prepare),
    discard: result.discard,
  })
  const nativeInterlocutor = protect((id: string) => {
      const entity = _self.entity(id),
        source = _self.source(id)
      if (entity.base.type !== source.type || entity.base.prototype !== source.prototype)
        unsupported('interlocutor source identity differs')
      return source.type === 'Npc' ? reaction.current(id) : null
    }),
    nativeReaction = protect((id: string) => {
      const entity = equipmentApply(socialEquipmentEntity, _self, [id]) as AuthorityEntity,
        source = equipmentApply(socialAgendaNativeSource, _self, [id]) as ReturnType<typeof originalSocialActor>
      if (entity.base.type !== 'Npc' || source.type !== 'Npc' || entity.base.prototype !== source.prototype)
        unsupported('native reaction requires a reviewed Source NPC')
      const stats = equipmentApply(socialAgendaNativeNpcStats, _self, [id]) as Readonly<Record<number, number>>,
        facts = equipmentApply(socialAgendaNativeReactionFacts, _self, [id, script, stats]) as OriginalReactionFacts,
        value = reaction.reaction(id, pcId, { ...facts, flags: 1 })
      if (!integer(value) || value < -0x80000000 || value > 0x7fffffff)
        unsupported('native agenda reaction requires signed INT32')
      return value
    })
  const nativeMet = protect((leftId: string | null, rightId: string | null): boolean => {
    const raw = createAuthorityRawPlanningData(),
      field = (value: unknown, key: PropertyKey) => planningField(raw, value, key),
      options = _self._p_planningOptions,
      engine = _self._p_planningEngine,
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
      const identity = equipmentApply(equipmentMapGet, _self.identities, [canonical]) as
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
      const actual = observe(() => equipmentApply(socialEquipmentEntity, _self, [canonical])) as AuthorityEntity
      if (actual !== entity) unsupported('native meeting Source allocation changed')
      return equipmentFreeze({ entity, id: canonical })
    }
    try {
      if (planningOwn(raw, _self, 'options') !== options || planningOwn(raw, _self, 'scriptEngine') !== engine)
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
    if (!_self.targets.has(id) || party.leaderId(id) !== pcId || party.member(id)?.state !== 'following')
      unsupported('follower leader check requires its reviewed direct active follower')
    const entity = _self.entity(id),
      source = _self.source(id)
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
      ..._self.admission(id, party, reaction, script),
      leaderId: pcId,
      existingLeader: { id: pcId, pcLeaderId: party.pcLeaderId(id) },
      forcedFollower: !!(_self._p_readFlags(id, script).npcFlags & 0x400),
      countedFollowers: party.countedFollowers(pcId),
      ignoreCapacity: true,
    })
  })
  const followerDeparture = protect((id: string): boolean => {
    noFollowerSpellEffects(id)
    const failure = operateParty({
      kind: 'depart',
      npcId: id,
      facts: { leaderExtraordinaryCharisma: _self.pcStats(script)[7]! >= 20, resolvedMindControl: false },
    })
    if (failure?.code === 'PARTY_LOYALTY') return false
    if (failure) unsupported(failure.message)
    return true
  })
  const followerFlags = protect((id: string, before: number, after: number) => {
    if (
      !_self.targets.has(id) ||
      _self.entity(id).base.type !== 'Npc' ||
      !u32(before) ||
      !u32(after) ||
      _self._p_readFlags(id, script).npcFlags !== before
    )
      unsupported('follower flags require their fresh reviewed NPC word')
    if (before === after) return
    followerEntity(id)
    if (after !== (before & ~0x10000) >>> 0) unsupported('follower runtime may only clear CheckLeader')
    flags.find(row => row.id === id)!.npcFlags = after
  })
  const followerLeader = protect((id: string): OriginalFollowerWarning => {
    followerEntity(id)
    const currentFlags = _self._p_readFlags(id, script),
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
        campaign?.skillTraining(pcId, 11, script) ?? originalSourcePersuasionTraining(_self.validatePlayer()),
      forcedFollower: () => !!(_self._p_readFlags(id, script).npcFlags & 0x400),
      packet: () => {
        const values = _self.options.catalog.aiPackets.rows.find(
          packet => packet.id === originalSocialInt(_self.source(id), 'NPC_AI_DATA'),
        )?.values
        if (!values || values.length !== 17) unsupported('follower leader requires its actual AI packet')
        return { reactionThreshold: values[5]!, tooGoodTolerance: values[6]!, tooBadTolerance: values[7]! }
      },
      reaction: () => reaction.reaction(id, pcId, _self.reactionFacts(id, script)),
      npcAlignment: () => _self.npcStats(id)[19]!,
      leaderAlignment: () => _self.pcStats(script)[19]!,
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
          if (!_self.targets.has(id) || party.leaderId(id) !== pcId)
            unsupported('alignment follower requires its reviewed direct party owner')
          _self._p_readFlags(id, script)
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
  equipmentApply(equipmentWeakSet, _self._p_nativeAgendaReads, [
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
  _self.pendingSocial.set(script, pending)
  socialPlanningWeakSet.call(_self._p_planningPending, script, { entry: pending, party })
  return api
}
