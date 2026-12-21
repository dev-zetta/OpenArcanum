import { admitOriginalNpcAi } from '../OriginalNpcAiEligibility'
import { rollOriginalWeaponDamage } from '../../combat/OriginalRangedAttack'
import { originalSpellRotationBetween } from '../OriginalSpellGeometry'
import { runOriginalNpcImmediateAi, type OriginalNpcImmediateAiHost, type OriginalNpcAgendaContext, type OriginalNpcAgendaHandle } from '../OriginalNpcAgenda'
import { maintainOriginalNpcDefenderEquipment, type OriginalNpcDefenderEquipmentObservation } from '../OriginalNpcDefenderEquipment'
import { stageOriginalSocialNativeEquipmentFlags } from '../OriginalConversationState'
import { readAuthorityAmmoOwnerIdentity } from '../AuthorityAmmo'
import { validateBoundOriginalSourceAttackMotionArt } from '../OriginalSourceAttackMotionContent'
import { selectOriginalNpcTargetDecision, runOriginalNpcFleeDecision } from '../OriginalNpcTargetDecision'
import { dispatchOriginalNpcAction, runOriginalNpcFleeAction } from '../OriginalNpcActionDispatch'
import { tryOriginalNpcRecovery } from '../OriginalNpcRecovery'
import { findOriginalNpcRecoveryHealingItem, tryOriginalNpcRecoveryEmptySpellPool, readOriginalNpcRecoveryZeroPoison } from '../OriginalNpcRecoveryQueries'
import { readOriginalSpellActorState } from '../OriginalSpellActorState'
import { notifyOriginalCombatImpact, type OriginalImpactNotificationHost } from '../../combat/OriginalImpactNotification'
import { notifyOriginalNpcImpactTarget, rememberOriginalNpcHostileGroup, originalNpcActorsAreAllied, readOriginalNpcThreatState, type OriginalNpcHostilityHost } from '../../combat/OriginalNpcImpactReaction'
import { originalNpcHpPercentage } from '../OriginalNpcRecovery'
import { changeOriginalNpcCombatMode } from '../../combat/OriginalNpcCombatMode'
import { readOriginalNpcReactionActor, updateOriginalNpcReactionActor } from '../OriginalNpcReactionState'
import { updateOriginalNpcExperiencePool, planOriginalNpcExperienceCredit } from '../OriginalNpcExperience'
import { invokeAuthorityNpcCombatEvent } from '../AuthorityScripts'
import { prepareOriginalImpactDamage } from '../../combat/OriginalDamagePreparation'
import { resolveOriginalCriticalHitEffects, resolveOriginalCriticalMiss, originalConstitutionSavingThrow, type OriginalCriticalEffectsHost } from '../../combat/OriginalCriticalEffects'
import { applyAuthorityNativeNpcSelfMeleeDamage } from '../AuthorityNativeNpcDamage'
import { originalDamageResistance } from '../../combat/OriginalDamageResistance'
import { ORIGINAL_DAMAGE_RESISTANCE_ORDER } from '../../../shared/character/OriginalCritterDamage'
import { foldOriginalResourceEffects } from '../../../shared/character/OriginalCritterResources'
import { runOriginalTakingDamageHook } from '../OriginalTakingDamage'
import { readOriginalCombatMode, leaveOriginalCombatMode, originalItemCombatWeapon, withOriginalCombatShield, type OriginalCombatModeHost } from '../../combat/OriginalCombatMode'
import { ORIGINAL_FIDGET_GOAL_HEADER } from '../../combat/OriginalFidget'
import { originalCritterIsDead, originalCritterIsUnconscious, originalCritterIsSleeping, originalCritterCanAct, originalCritterHasInvertedVision } from '../../../shared/scripting/OriginalCritterConditions'
import { readOriginalSocialCurrentInterlocutor, captureOriginalSocialCombatLinks, readOriginalSocialCombatLinks, readOriginalSocialCombatNpcFlags, disposeOriginalSocialPlanningLeader, type OriginalSocialPlanningLeader } from '../OriginalConversationState'
import { assertOriginalSocialCatalog } from '../../dialogue/OriginalSocialCatalog'
import { readOriginalNpcImpactMemoryActor, writeOriginalNpcLastAttacker, appendOriginalNpcHostility, type OriginalNpcImpactMemory } from '../OriginalNpcImpactMemory'
import { initializeOriginalCombatContext } from '../../combat/OriginalAttackAnimation'
import { originalSourceBackstabLevel, originalSourceCombatSkillFacts, originalNpcCombatSkillChance, readOriginalCombatSkillId } from '../../combat/OriginalSourceCombatSkill'
import { performOriginalCombatSkill, type OriginalCombatSkillHost, type OriginalCombatSkillContext } from '../../combat/OriginalCombatSkill'
import { processOriginalMeleeAttack } from '../../combat/OriginalMeleeAttack'
import { originalCritterArmorClass, originalNpcArmorClassStat } from '../../combat/OriginalArmorClass'
import { refreshOriginalPointObjectColor, originalObjectBrightness24 } from '../OriginalObjectColor'
import { readAuthorityResourceSourceEffectCount, readAuthorityResourceSourceSpecialFold, readAuthorityResourceSourceAptitudeTerms, readAuthorityResourceSourceNpcStrength, readAuthorityResourceSourceNpcPerception } from '../AuthorityResources'
import { evaluateOriginalSourceAptitude } from '../../combat/OriginalSourceAptitude'
import { lookupOriginalActorSound } from '../OriginalActorSound'
import { releaseOriginalAttackFromFrame } from '../../combat/OriginalAttackRelease'
import { resolveOriginalAttack, type OriginalAttackResolutionHost } from '../../combat/OriginalAttackResolution'
import { originalAttackReleaseSound } from '../../combat/OriginalAttackItem'
import { consumeOriginalAmmo } from '../../trade/OriginalAmmunition'
import { qualifiesOriginalBackstab } from '../../combat/OriginalAttackBackstab'
import { notifyOriginalNpcWitnessAlarm } from '../../combat/OriginalNpcWitnessAlarm'
import type { OriginalCombatContext } from '../../combat/OriginalCombatContext'
import { type AuthorityOriginalSourceAttackWornSlot } from '../AuthorityOriginalSourceAttackInputs'
import { originalAttackWeaponSkill } from '../../combat/OriginalAttackItem'
import { readOriginalRouteTerrainExterior, readOriginalRouteTerrainAptitudeAdjustment } from '../OriginalItemBirthTerrain'
import { originalWeaponDamageRange } from '../../combat/OriginalWeaponDamage'
import { originalItemAdjustedMagicValue } from '../../combat/OriginalArmorClass'
import { originalImpactSound } from '../../combat/OriginalImpactSound'
import { originalHitEffects } from '../../combat/OriginalHitEffects'
import { originalDamageEffects } from '../../combat/OriginalDamageEffects'
import { startOriginalAttackWeaponEyeCandy } from '../../combat/OriginalAttackWeaponEffects'
import { originalCurrentAidAnimation, originalCurrentAidAnimationChange } from '../../../shared/entity/OriginalCurrentAid'
import { applyAuthoritySourcePcNpcMeleeDamage } from '../AuthoritySourcePcScriptDamage'
import { readAuthorityOriginalPcArmorClass } from '../AuthorityOriginalPcArmorClass'
import { readAuthorityResourceSourceNpcDamageBonus } from '../AuthorityResources'
import { readInventoryOwnershipSourcePcDamageWearFingerprint } from '../InventoryOwnership'
import { originalUnarmedMaterialInjury } from '../../combat/OriginalWeaponDamage'
import { readBoundOriginalSourceAttackMotionClip } from '../OriginalSourceAttackMotionContent'
import type { AuthorityServer } from '../AuthorityServer'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import AuthorityOriginalAttackPayload, { readAuthorityOriginalAttackPayloadSlot, type AuthorityOriginalAttackCommonGoal } from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import { readAuthorityEditorDefenderPointLightInputs } from '../AuthorityEditorSpellAdmissionWorld'
import { requestOriginalQueuedTurn } from '../OriginalQueuedRun'
import { readOriginalActorGoalPriority, findOriginalActorCompatibleGoal, findOriginalActorHeader8ZeroGoal, type OriginalActorGoalHeader, type OriginalActorGoalSlot } from '../OriginalActorGoalSlots'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import { readOriginalAttackGoalTable, readOriginalAttackReleaseScope, type OriginalAttackGoalContext, type OriginalAttackGoalId } from '../OriginalAttackGoalRun'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import { readAuthorityResourceSourcePcConstitution, readAuthorityResourceSourceNpcLevel, readAuthorityResourceSourceNpcResistanceSource, readAuthorityResourceSourceNpcConstitution, readAuthorityResourceSourceCombatSkillTerms } from '../AuthorityResources'
import type { AuthorityEntity, ActorEntity } from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import { readAuthorityOriginalSourcePcDodge, performAuthorityOriginalSourcePcFate } from '../AuthorityOriginalSpellHealModifiers'
import AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import { animationApply, animationFreeze, animationReferenceHandle, animationReferenceResolve, animationWeakSet, check, npcCaptureLive, type AnimationWork, type AuthorityOriginalDefenderRayScene, type NativeRecipientCombatWord, type NpcAttackCell } from './support'
import { attackLightAmbientRead, attackNativeOwners, attackObjectColorRead, attackObjectColorStage, attackPointLightRead, attackWorldGoal, impactGroundQuery, impactGroundRevision, impactReferenceRevision, impactReferenceRow, nativeActorEquipmentRead, nativeAiAmmoAmount } from '../AuthorityOriginalSpellWorld'
import type { NpcAttackSetup } from './methods-18'

export function stepNpcAttackRelease(
  _self: AuthorityOriginalSpellWorld,
  w: AnimationWork,
  row: NpcAttackCell,
  draft: ScriptTransactionDraft,
  setup: NpcAttackSetup,
  c: OriginalAttackGoalContext,
): number {
  const { active, actor, arrayRead, context, fieldRead, live, locationRead, missing, o, pair, resourcesRead, target, validate, withRead } = setup
  const selected = () => {
    validate(c)
    check(
      c.frame.goal === 19 &&
        c.state.currentState === 7 &&
        readOriginalAttackGoalTable(19).rows[7]?.callback === 0x42a630,
      'actual selected defender release required',
    )
    readOriginalAttackReleaseScope(c)
  }
  selected()
  return withRead(read => {
    type NativeMissAiTrace = {
      stage: string
      context: OriginalNpcAgendaContext | null
      hooks: number[]
      priority?: number
      admitted?: boolean
      completed?: boolean
      equipment?: OriginalNpcDefenderEquipmentObservation
      equipmentFlags?: { before: number; after: number }
      recovered?: boolean
      consumed?: boolean
      fleeSpell?: boolean
      fleeMode?: { mode: number; soundId: number | null }
      fleeGoal?: number
      combatSteps?: NativeRecipientCombatWord[]
      goal?: {
        slot: number
        generation: number
        allocationSerial: number
        flags: number
        depth: number
        rootGoal: number
        currentGoal: number
      }
    }
    type SkillTrace = {
      context: Readonly<OriginalCombatSkillContext>
      facts: {
        kind: string
        id: string
        skill: number
        packed: number
        level: number
        training: number
        chance: number
      }[]
      armor: {
        id: string
        value: number
        base: number
        folded: number
        derived: number
        worn: { slot: number; id: string | null }[]
      }[]
      lights: {
        id: string
        wordBefore: number
        colorBefore: number | null
        wordAfter: number
        colorAfter: number | null
        brightness: number
        point?: { rgb: number; sectors: number; sampled: number; revision: number }
        exterior?: 0 | 1
      }[]
      rolls: { minimum: number; maximum: number; value: number }[]
      special: { id: string; special: number; input: number; value: number }[]
      result?: Readonly<{ nativeReturn: number; flags: number }>
    }
    const known = new Map<string, AuthorityEntity>([
        [actor!.sourcePath, actor!],
        [target!.sourcePath, target!],
      ]),
      witnessRows = new Map<string, ReturnType<AuthorityRuntimeReferences['allocationRow']>>(),
      entity = (id: string | null) => {
        selected()
        check(id !== null && known.has(id), 'actual defender release operand required')
        return known.get(id)!
      },
      field = (id: string | null, key: number) => fieldRead(read, entity(id), key),
      samePair = (from: string | null, to: string | null) => {
        check(entity(from) === actor && entity(to) === target, 'actual defender release pair required')
      },
      trace: {
        stage: string
        tail?: { weaponEffect: number; tauntsPolicy: string; hitFx: number }
        melee?: {
          flags: number
          sounds: { event: number; sound: number }[]
          npcAiId?: string
          ai?: NativeMissAiTrace
          complete?: boolean
        }
        skills: SkillTrace[]
        recipientMemory?: OriginalNpcImpactMemory
        recipientComplete?: boolean
        nativeStatusChanges: { before: number; after: number; revision: number }[]
        hostilityGroups: { observer: string; subject: string; members: readonly (string | null)[] }[]
        threats: {
          actor: string
          source: string
          state?: Readonly<{ mode: number; focus: string | null }>
          selectedMode?: number
          health: { id: string; current: number; maximum: number; rating: number }[]
          groups: { id: string; strength: number; level: number }[]
          flags: { before: number; after: number }[]
          scripts: number[]
          focus?: string | null
          complete?: boolean
        }[]
        ammoConsumed?: boolean
        soundId?: number
        backstabLevel?: number
        nativeTargetAid?: number
        nativeTargetFlags?: number
        perception: {
          kind: string
          observer: string
          subject: string
          result?: number
          fatiguePoints?: number
          maxFatigue?: number
          perception?: number
          direction?: number
          rotation?: number
          rayCost?: number
          rayBlocked?: boolean
        }[]
        witnessFields: { id: string; field: number; value: number }[]
        protection: { witness: string; subject: string; result: number }[]
        nearby: { center: string; radius: number; ids: readonly string[] }[]
        notification?: { source: string; target: string; loudness: number; flags: number }
      } = {
        stage: 'entry',
        nearby: [],
        witnessFields: [],
        protection: [],
        perception: [],
        threats: [],
        hostilityGroups: [],
        nativeStatusChanges: [],
        skills: [],
      }
    let packet: OriginalCombatContext | undefined,
      activeSkill: SkillTrace | null = null,
      criticalMissResolved = false
    const unavailable =
        (name: string) =>
        (..._args: unknown[]): never => {
          trace.stage = name
          try {
            return missing(name)()
          } catch (error) {
            if (error instanceof Error)
              Object.defineProperty(error, 'npcAttackRelease', {
                value: animationFreeze({
                  ...trace,
                  nearby: animationFreeze([...trace.nearby]),
                  context: packet
                    ? animationFreeze({ ...packet, damage: animationFreeze([...packet.damage]) })
                    : null,
                }),
                enumerable: true,
              })
            throw error
          }
        },
      equipped = (id: string | null, slot: number) => {
        check(entity(id) === actor && slot === 1004, 'actual defender release weapon owner required')
        const item = read.targetWorn(1004)
        if (item) known.set(item.sourcePath, item)
        return item?.sourcePath ?? null
      },
      item = { guard: <T>(body: () => T) => draft.guard(body), intField: field },
      social = o.social,
      captures = new Map<
        string,
        {
          cap: OriginalSocialPlanningLeader
          before: ReturnType<typeof readOriginalSocialCombatLinks>
          open: boolean
        }
      >(),
      links = (id: string | null) => {
        const member = entity(id),
          key = member === o.player ? o.player.id : member.sourcePath
        let held = captures.get(key)
        if (!held) {
          const cap = captureOriginalSocialCombatLinks(
              social,
              { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
              draft,
              key,
            ),
            before = readOriginalSocialCombatLinks(social, cap, draft),
            row = { cap, before, open: true }
          held = row
          captures.set(key, row)
          const close = () => {
            if (row.open) {
              row.open = false
              disposeOriginalSocialPlanningLeader(social, row.cap)
            }
          }
          try {
            draft.enlist({
              preflightApply: () => {
                check(
                  _self._p_sourceAttack === pair &&
                    _self._p_animationWork === w &&
                    w.phase === 'sealed' &&
                    row.open &&
                    JSON.stringify(readOriginalSocialCombatLinks(social, row.cap, draft)) ===
                      JSON.stringify(row.before),
                  'defender release party links changed',
                )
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
        check(held.open, 'defender release Social view expired')
        const value = readOriginalSocialCombatLinks(social, held.cap, draft),
          canonical = (id: string | null) => (id === o.player.id ? o.player.sourcePath : id)
        return {
          ...value,
          leaderId: canonical(value.leaderId),
          pcLeaderId: canonical(value.pcLeaderId),
          followerIds: value.followerIds.map(id => canonical(id)!),
        }
      },
      npcFlags = (id: string | null) => {
        const who = entity(id)
        links(id)
        const held = captures.get(who.sourcePath)!
        return readOriginalSocialCombatNpcFlags(social, held.cap, draft).npcFlags
      },
      withReleaseSocialChange = (body: () => void) => {
        selected()
        const previous = [...captures.entries()]
        for (const [, row] of previous) {
          check(row.open, 'release Social view expired before transition')
          row.open = false
          disposeOriginalSocialPlanningLeader(social, row.cap)
        }
        body()
        for (const [id, row] of previous) {
          row.cap = captureOriginalSocialCombatLinks(
            social,
            { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
            draft,
            id,
          )
          row.open = true
          check(
            JSON.stringify(readOriginalSocialCombatLinks(social, row.cap, draft)) === JSON.stringify(row.before),
            'release Social transition changed unsupported party links',
          )
        }
      },
      witness = _self._p_nativeWitnessServices(w, draft, {
        source: actor!,
        target: target!,
        read,
        validate: selected,
        rows: witnessRows,
        entity,
        field,
        location: who => locationRead(read, who),
        resources: who => resourcesRead(read, who),
        links,
        npcFlags,
        critterFlags2: id => {
          const who = entity(id)
          links(id)
          return readOriginalSocialCombatNpcFlags(social, captures.get(who.sourcePath)!.cap, draft).critterFlags2
        },
        withSocialChange: withReleaseSocialChange,
        unavailable,
        trace,
      }),
      witnessField = witness.field,
      witnessPerception = witness.perception,
      sourceThreat = witness.threat,
      protection = witness.protection,
      skillActor = (id: string | null) => {
        const who = entity(id)
        check(who === actor || who === target, 'actual defender skill pair required')
        return who
      },
      terrain = () => {
        selected()
        const server = npcCaptureLive(pair!.server)
        check(server, 'defender skill Server retired')
        return pair!.readTerrain(server, _self, pair!.actor)
      },
      aptitude = (who: AuthorityEntity) => {
        skillActor(who.sourcePath)
        const terms = readAuthorityResourceSourceAptitudeTerms(o.resources, who, draft)
        return evaluateOriginalSourceAptitude(terms, () => {
          const at = locationRead(read, who)
          return readOriginalRouteTerrainAptitudeAdjustment(terrain(), o.map.id!, [at.high, at.low])
        })
      },
      skillFacts = (id: string, skill: number, kind: 'chance' | 'training') => {
        const who = skillActor(id),
          selectedSkill = readOriginalCombatSkillId(skill)
        if (who === o.player) {
          check(
            selectedSkill === 1 && activeSkill && _self.sourceCombatState(draft).nativeLocalPc === null,
            'actual controlled-PC Dodge and headless policy required',
          )
          const facts = readAuthorityOriginalSourcePcDodge(_self._p_scope().owned.modifiers, who, draft)
          activeSkill.facts.push({
            kind,
            id,
            skill,
            packed: facts.packed,
            level: facts.level,
            training: facts.training,
            chance: facts.chance,
          })
          return kind === 'chance' ? facts.chance : facts.training
        }
        const terms = readAuthorityResourceSourceCombatSkillTerms(o.resources, who, selectedSkill, draft)
        check(
          terms.packed === arrayRead(read, who, 0xdd, selectedSkill),
          'defender skill Source packed word differs',
        )
        const facts = originalSourceCombatSkillFacts(
            terms,
            selectedSkill === 2 && (field(id, 0xda) & 0x2000800c) !== 0,
          ),
          chance = originalNpcCombatSkillChance(facts)
        check(activeSkill, 'actual defender skill invocation required')
        activeSkill.facts.push({
          kind,
          id,
          skill,
          packed: facts.packed,
          level: facts.level,
          training: facts.training,
          chance,
        })
        return kind === 'chance' ? chance : facts.training
      },
      skillArmor = (id: string) => {
        const who = skillActor(id)
        check(who === target && activeSkill, 'actual defender armor recipient required')
        if (who === o.player) {
          const reading = readAuthorityOriginalPcArmorClass(
            {
              manager: o.manager,
              map: o.map,
              player: o.player,
              engine: o.scripts.engine,
              resources: o.resources,
              ownership: o.ownership,
            },
            draft,
            () => aptitude(who),
          )
          activeSkill.armor.push({
            id,
            value: reading.value,
            base: reading.base,
            folded: reading.foldedBase,
            derived: reading.derivedAdjustment,
            worn: reading.worn.map(row => ({ slot: row.slot, id: row.id })),
          })
          return reading.value
        }
        const worn: { slot: number; id: string | null }[] = [],
          source = () => read.npcArmorSource(who)
        let base = 0,
          folded = 0,
          derived = 0
        const value = originalCritterArmorClass({
          guard: body => draft.guard(body),
          baseArmorClass: () => (base = source().base),
          worn: slot => {
            const item = read.worn(slot as AuthorityOriginalSourceAttackWornSlot)
            if (item) known.set(item.sourcePath, item)
            worn.push({ slot, id: item?.sourcePath ?? null })
            return item?.sourcePath ?? null
          },
          objectType: item => field(item, 0x14f),
          armorAdjustment: item => field(item, 0x98),
          armorMagicAdjustment: item => field(item, 0x99),
          adjustedMagicValue: (item, input) =>
            originalItemAdjustedMagicValue(
              {
                complexity: () => field(item, 0x60),
                wearerType: () => field(id, 0x14f),
                aptitude: () => aptitude(who),
              },
              input,
            ),
          foldArmorEffects: input => (folded = foldOriginalResourceEffects(input, 10, source().effects)),
          effectiveArmorAdjustment: () => (derived = originalNpcArmorClassStat(source())),
        })
        activeSkill.armor.push({ id, value, base, folded, derived, worn })
        return value
      },
      skillLight = (id: string | null, at: Readonly<{ low: number; high: number }> | undefined) => {
        const who = skillActor(id)
        check(who === target && at && activeSkill, 'actual defender skill light recipient required')
        const actual = locationRead(read, who)
        check(at.low === actual.low && at.high === actual.high, 'defender skill light target LOCATION differs')
        const owners = animationApply(attackNativeOwners, _self, [pair!.native]) as ReturnType<
            AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
          >,
          lights = owners.lights,
          before = animationApply(attackObjectColorRead, lights, [who, draft]) as ReturnType<
            AuthorityObjectLights['readObjectColor']
          >
        let point: ReturnType<AuthorityObjectLights['readPointLight']> | undefined, exterior: 0 | 1 | undefined
        const after =
          before.word & 0x02000000
            ? before
            : refreshOriginalPointObjectColor({
                renderWord: () => before.word,
                color: () => before.color,
                blitFlags: () => field(id, 9) >>> 0,
                objectFlags: () => field(id, 0x13) >>> 0,
                objectType: () => field(id, 0x14f),
                writeAlpha: unavailable('defender skill alpha13F writer'),
                fadeMask: unavailable('defender skill fade-mask owner'),
                forceSingleColor: () => false,
                pointColor: () => {
                  selected()
                  check(
                    !_self._p_defenderRay && o.admission instanceof AuthorityEditorSpellAdmissionWorld,
                    'actual nonreentrant defender light geometry owner required',
                  )
                  check(
                    (w.attackPresentation?.steps ?? []).every(
                      step =>
                        step.field === 'critterFlags' &&
                        step.before.currentAid === step.after.currentAid &&
                        step.before.location === step.after.location &&
                        step.before.screenOffset === step.after.screenOffset,
                    ) &&
                      !w.projectileMotions.some(m => m.changed) &&
                      !w.pcAttackPresentation.length &&
                      !w.pcFidgetPresentation.length &&
                      !w.pcCombatExitPresentation.length,
                    'defender light requires committed physical poses',
                  )
                  for (const member of [actor!, target!]) {
                    const location = locationRead(read, member)
                    check(
                      location.high === member.base.location.x && location.low === member.base.location.y,
                      'defender light Source/physical LOCATION differs',
                    )
                  }
                  const grant = animationFreeze({}),
                    scene: AuthorityOriginalDefenderRayScene = animationFreeze({
                      actor: actor!,
                      target: who,
                      ground: owners.ground,
                      references: o.references,
                      mapId: o.map.id!,
                      targetLocation: animationFreeze({ ...at }),
                    })
                  _self._p_defenderRay = animationFreeze({ grant, draft, scene, validate: selected })
                  try {
                    const input = readAuthorityEditorDefenderPointLightInputs(o.admission, _self, grant, draft)
                    exterior = readOriginalRouteTerrainExterior(terrain(), o.map.id!, [input.at.high, input.at.low])
                    point = animationApply(attackPointLightRead, lights, [
                      o.map.id!,
                      input.at,
                      input.offset,
                      input.geometry,
                      exterior,
                      draft,
                    ]) as ReturnType<AuthorityObjectLights['readPointLight']>
                    check(point, 'actual defender point light sample required')
                    return {
                      rgb: point.rgb,
                      outdoor: (
                        animationApply(attackLightAmbientRead, lights, []) as ReturnType<
                          AuthorityObjectLights['readAmbient']
                        >
                      ).outdoor,
                    }
                  } finally {
                    _self._p_defenderRay = null
                  }
                },
              })
        if (before.word !== after.word || before.color !== after.color)
          animationApply(attackObjectColorStage, lights, [who, draft, before, after])
        check(after.color !== null, 'valid defender object color cache required')
        const brightness = originalObjectBrightness24(after.color)
        activeSkill.lights.push({
          id: who.sourcePath,
          wordBefore: before.word,
          colorBefore: before.color,
          wordAfter: after.word,
          colorAfter: after.color,
          brightness,
          ...(point ? { point } : {}),
          ...(exterior === undefined ? {} : { exterior }),
        })
        return brightness
      },
      skillHost: OriginalCombatSkillHost = {
        guard: body => draft.guard(body),
        processingMode: () => {
          selected()
          check(
            _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1',
            'actual defender skill processing policy required',
          )
          return _self._p_attackProcessingGate.value
        },
        chance: input => skillFacts(input.userId, input.skill, 'chance'),
        training: (id, skill) => skillFacts(id, skill, 'training'),
        objectType: id => field(id, 0x14f),
        intField: field,
        location: id => locationRead(read, skillActor(id)),
        effectiveStat: (id, stat) => {
          const who = skillActor(id)
          return stat === 0
            ? readAuthorityResourceSourceNpcStrength(o.resources, who, draft)
            : stat === 5
              ? readAuthorityResourceSourceNpcPerception(o.resources, who, draft)
              : readAuthorityResourceSourceNpcLevel(o.resources, who, draft)
        },
        skillLevel: id =>
          originalSourceBackstabLevel(
            readAuthorityResourceSourceCombatSkillTerms(o.resources, skillActor(id), 4, draft),
          ),
        adjustMagicValue: (item, id, value) =>
          originalItemAdjustedMagicValue(
            {
              complexity: () => field(item, 0x60),
              wearerType: () => field(id, 0x14f),
              aptitude: () => aptitude(skillActor(id)),
            },
            value,
          ),
        weaponMinimumStrength: unavailable('defender skill weapon minimum strength'),
        unconscious: id =>
          originalCritterIsUnconscious(skillActor(id), {
            guard: body => draft.guard(body),
            objectType: who => fieldRead(read, who, 0x14f),
            critterFlags: who => fieldRead(read, who, 0xda),
            currentFatigue: who => resourcesRead(read, who).fatiguePoints,
          }),
        detectTarget: unavailable('defender skill target sight'),
        perceiveTarget: unavailable('defender skill target hearing'),
        hitLocationPenalty: unavailable('4B5F30 defender aimed skill location'),
        armorClass: skillArmor,
        tileDistance: unavailable('defender ranged skill distance'),
        weaponRange: unavailable('defender ranged skill range'),
        ray: unavailable('defender ranged skill ray'),
        light: skillLight,
        invertedVision: id =>
          originalCritterHasInvertedVision(id, {
            guard: body => draft.guard(body),
            objectType: who => field(who, 0x14f),
            pcBackground: who => field(who, 0x101),
            critterFlags2: who => field(who, 0xdb),
          }),
        currentItemHitPoints: unavailable('defender critical miss weapon HP'),
        maximumItemHitPoints: unavailable('defender critical miss weapon maximum HP'),
        foldSpecial: (id, special, input) => {
          const reading = readAuthorityResourceSourceSpecialFold(o.resources, skillActor(id), special, input, draft)
          check(activeSkill, 'actual defender special-stat invocation required')
          activeSkill.special.push({ id, special, input, value: reading.value })
          return reading.value
        },
        roll: (minimum, maximum) => {
          selected()
          check(
            activeSkill && draft.randomProfile() === 'original-lcg15-v1',
            'actual defender saved skill RNG required',
          )
          const value = draft.random(minimum, maximum)
          activeSkill.rolls.push({ minimum, maximum, value })
          return value
        },
      },
      invokeSkill = (input: OriginalCombatSkillContext) => {
        selected()
        check(
          !activeSkill &&
            ((input.userId === actor!.sourcePath && input.targetId === target!.sourcePath) ||
              (input.userId === target!.sourcePath && input.skill === 1 && input.targetId === null)),
          'actual selected defender attack/Dodge invocation required',
        )
        const observed: SkillTrace = {
          context: animationFreeze({ ...input }),
          facts: [],
          armor: [],
          lights: [],
          rolls: [],
          special: [],
        }
        trace.skills.push(observed)
        activeSkill = observed
        try {
          return (observed.result = performOriginalCombatSkill(skillHost, input))
        } finally {
          activeSkill = null
        }
      },
      recipientAi = () => {
        selected()
        check(
          target === pair!.actor && !_self._p_nativeMeleeAi && trace.melee,
          'actual nonreentrant Native melee recipient AI required',
        )
        const observed: NativeMissAiTrace = { stage: 'entry', context: null, hooks: [] }
        trace.melee.ai = observed
        const invocation = {
          work: w,
          draft,
          actor: target!,
          source: actor!,
          slot: null as 15 | 16 | null,
          validate: selected,
          combat: null as NativeRecipientCombatWord | null,
          fleeRequest: false,
        }
        const live = () => {
            selected()
            check(
              _self._p_nativeMeleeAi === invocation && _self._p_npcReactions === w.npcReactionBefore,
              'Native recipient AI invocation expired',
            )
          },
          missing = (operation: string): never => {
            observed.stage = operation
            return unavailable(operation)()
          },
          handle = (id: string | null) => {
            if (id === null) return null
            const who = skillActor(id),
              h = animationApply(animationReferenceHandle, o.references, [who])
            check(
              h && animationApply(animationReferenceResolve, o.references, [h])?.entity === who,
              'actual Native recipient AI Reference required',
            )
            return animationFreeze({ ...h })
          },
          self = handle(target!.sourcePath)!,
          other = handle(actor!.sourcePath)!,
          nativeActor = (value: OriginalNpcAgendaHandle | null) => {
            live()
            check(value && value.low === self.low && value.high === self.high, 'actual Native AI actor required')
            return target!
          },
          bindings = () => {
            live()
            return animationApply(nativeActorEquipmentRead, _self, [
              pair!.native,
              draft,
            ]) as import('../OriginalNpcDefenderEquipment').OriginalNpcNativeEquipmentBindings
          },
          sleeping = () =>
            originalCritterIsSleeping(target!, {
              guard: body => draft.guard(body),
              objectType: who => fieldRead(read, who, 0x14f),
              critterFlags: who => fieldRead(read, who, 0xda),
            }),
          nativeId = (id: string | null) => {
            live()
            check(id === target!.sourcePath, 'actual Native recipient combat actor required')
            return target!
          },
          combatWrite = (
            operation: NativeRecipientCombatWord['operation'],
            field: NativeRecipientCombatWord['field'],
            after: number,
          ) => {
            live()
            check(invocation.combat === null, 'Native recipient combat writes are nonreentrant')
            const before =
                fieldRead(read, target!, field === 'currentAid' ? 1 : field === 'critterFlags' ? 0xda : 0xdb) >>> 0,
              claim = animationFreeze({ operation, field, before, after: after >>> 0 })
            invocation.combat = claim
            try {
              ;(
                require('../AuthorityOriginalAttackNative') as typeof import('../AuthorityOriginalAttackNative')
              ).stageAuthorityOriginalNpcRecipientCombat(pair!.native, _self, draft)
            } finally {
              invocation.combat = null
            }
            check(
              fieldRead(read, target!, field === 'currentAid' ? 1 : field === 'critterFlags' ? 0xda : 0xdb) >>>
                0 ===
                claim.after,
              'Native combat word did not reach the primary Source view',
            )
            ;(observed.combatSteps ??= []).push(claim)
          },
          combatArt = (aid: number) => {
            live()
            check(
              Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && [2, 12, 13].includes(aid >>> 28),
              'actual recipient critter-family AID required',
            )
            return aid
          },
          combatExit: OriginalCombatModeHost = {
            guard: body => draft.guard(body),
            intField: (id, key) => fieldRead(read, nativeId(id), key),
            setIntField: (id, key, value) => {
              nativeId(id)
              check(key === 0xda, 'actual combat-exit word field required')
              combatWrite('exit-bit', 'critterFlags', value)
            },
            isLocalPc: id => {
              nativeId(id)
              check(
                _self.sourceCombatState(draft).nativeLocalPc === null,
                'actual headless recipient local-PC policy required',
              )
              return 0
            },
            isDead: id =>
              id === null ? 1 : originalCritterIsDead(resourcesRead(read, nativeId(id)).hitPoints) ? 1 : 0,
            canAct: id =>
              originalCritterCanAct(nativeId(id), {
                guard: body => draft.guard(body),
                objectFlags: a => fieldRead(read, a!, 0x13),
                objectType: a => fieldRead(read, a, 0x14f),
                critterFlags: a => fieldRead(read, a, 0xda),
                spellFlags: a => fieldRead(read, a, 0x14),
                currentHp: a => resourcesRead(read, a).hitPoints,
                currentFatigue: a => resourcesRead(read, a).fatiguePoints,
              }),
            hasLegacyAuthority: () => {
              live()
              check(
                _self._p_attackRangedEnvironment.multiplayerFlags === 0,
                'actual offline recipient combat authority required',
              )
              return 1
            },
            legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
            nativeObjectIdentity: () => missing('recipient combat native identity'),
            replicateCombatToggle: () => missing('recipient legacy combat packet'),
            turnBasedMode: () => {
              live()
              check(
                o.realtime === true && !_self._p_attackActionAccounting.active,
                'actual realtime recipient combat exit required',
              )
              return 0
            },
            artAnimation: aid => originalCurrentAidAnimation(combatArt(aid)),
            setArtAnimation: (aid, animation) => {
              check(animation === 0, 'actual combat-exit Stand animation required')
              const result = originalCurrentAidAnimationChange(combatArt(aid), animation)
              check(!result.rangeExceeded, 'recipient combat animation range diagnostic required')
              return result.aid
            },
            setArtWeapon: (aid, weapon) => {
              check(
                Number.isInteger(weapon) && weapon >= 0 && weapon <= 14,
                'actual recipient combat weapon selector required',
              )
              return ((combatArt(aid) & ~15) | weapon) >>> 0
            },
            setArtShield: withOriginalCombatShield,
            beforeLocalTurnStart: () => missing('recipient local turn start'),
            localTurnStart: () => missing('recipient local turn start'),
            notifyLocalTurnStart: () => missing('recipient local turn callback'),
            localTurnActorEnabled: () => missing('recipient local turn actor'),
            stageLocalTurnActor: () => missing('recipient local turn actor'),
            unlockAiTarget: id => {
              nativeId(id)
              const flags = fieldRead(read, target!, 0xdb) >>> 0
              if (flags & 0x200000) combatWrite('unlock-target', 'critterFlags2', (flags & ~0x200000) >>> 0)
            },
            notifyLocalTurnEnd: () => missing('recipient local turn end'),
            finishLocalTurnEnd: () => missing('recipient local turn end'),
            stopCombatMusic: () => missing('recipient local combat music stop'),
            stage43D0E0: () => missing('recipient invisible combat effect'),
            combatMusicActive: () => missing('recipient combat music entry'),
            musicChannelActive: () => missing('recipient combat music entry'),
            musicChannelPosition: () => missing('recipient combat music entry'),
            setMusicResume: () => missing('recipient combat music entry'),
            selectMusicList: () => missing('recipient combat music entry'),
            setCombatMusicActive: () => missing('recipient combat music entry'),
            random: () => missing('recipient combat music RNG'),
            startCombatTrack: () => missing('recipient combat music entry'),
            setCombatTrackHandle: () => missing('recipient combat music entry'),
            startCombatLoop: () => missing('recipient combat music entry'),
            setCombatLoopHandle: () => missing('recipient combat music entry'),
            equippedItem: () => missing('recipient combat entry equipment'),
            itemAidWeapon: originalItemCombatWeapon,
            reportInvalidItemArt: () => missing('recipient invalid item ART'),
            artInfo: aid => {
              const clip = readBoundOriginalSourceAttackMotionClip(
                bindings().motionContent,
                _self,
                pair!.inputs,
                combatArt(aid),
              )
              return { status: 0, frameCount: clip.framesPerRotation }
            },
            artFrame: aid => (combatArt(aid) >>> 14) & 31,
            setArtFrame: (aid, frame) => {
              check(frame === 0, 'actual recipient zero ART frame required')
              return (combatArt(aid) & ~0x7c000) >>> 0
            },
            installAid: (id, aid) => {
              nativeId(id)
              if ((fieldRead(read, target!, 0x13) & 1) === 0)
                combatWrite('install-aid', 'currentAid', combatArt(aid))
            },
            notifyLocalCombatMode: () => missing('recipient local combat UI'),
            refreshLocalCombat: () => missing('recipient local combat UI'),
            startFidget: () => missing('recipient combat-entry fidget'),
            isFidgeting: id => {
              nativeId(id)
              const slot = readAuthorityOriginalAttackPayloadSlot(pair!.payload, draft),
                cells = w.plan.cells(target!.sourcePath)
              check(cells.length === (slot ? 1 : 0), 'recipient idle query reached an unknown goal owner')
              if (!slot) return 0
              check(cells[0]!.key === slot.cell.key, 'recipient idle query common/payload differs')
              const h = readOriginalAttackGoalTable(
                slot.rootGoal as Parameters<typeof readOriginalAttackGoalTable>[0],
              ).header
              return findOriginalActorCompatibleGoal(
                [
                  {
                    slot: slot.cell.slot,
                    idSlot: slot.cell.slot,
                    flags: slot.flags,
                    goalDepth: slot.depth,
                    actor: self,
                    rootGoal: slot.rootGoal,
                    currentGoal: slot.currentGoal,
                  },
                ],
                self,
                2,
                [
                  ORIGINAL_FIDGET_GOAL_HEADER,
                  { goal: slot.rootGoal, priority: h[1]!, header8: h[2]!, aliases: [h[5]!, h[6]!, h[7]!] as const },
                ],
              )
                ? 1
                : 0
            },
            stopFidget: () => missing('recipient combat-exit fidget interruption'),
            notifyCombatEffect: () => missing('recipient combat effect'),
            reportCombatArtFailure: () => missing('recipient combat ART failure'),
          },
          fleeAction = (state: OriginalNpcAgendaContext) =>
            runOriginalNpcFleeAction(
              {
                guard: body => draft.guard(body),
                changeMode: (who, mode, focus) => {
                  nativeActor(who)
                  check(
                    mode === 3 && focus && focus.low === other.low && focus.high === other.high,
                    'actual Native flee actor/focus required',
                  )
                  observed.stage = 'Native recipient 4AABE0 mode3'
                  const captured = fieldRead(read, target!, 0xda) >>> 0
                  observed.fleeMode = changeOriginalNpcCombatMode(
                    {
                      guard: body => draft.guard(body),
                      multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                      intField: liveFlags,
                      setIntField: (id, key, value) => {
                        nativeId(id)
                        if (key !== 0xda) return missing('Native recipient mode NPC flag writer')
                        check(
                          (value & ~0x4010) === (captured & ~0x4010) && (value & 0x4010) !== 0x4010,
                          'mode must retain the pre-exit captured flag word',
                        )
                        combatWrite('mode-flags', 'critterFlags', value)
                      },
                      setObjectField: (id, key, value) => {
                        nativeId(id)
                        check(
                          key === 0xe6 && value === actor!.sourcePath,
                          'actual Native flee focus write required',
                        )
                        const prior = readOriginalNpcReactionActor(w.npcReactionAfter, target!.sourcePath)
                        w.npcReactionAfter = updateOriginalNpcReactionActor(w.npcReactionAfter, prior.id, {
                          fleeingFromId: value,
                        })
                      },
                      leader: id => links(id).leaderId,
                      leaderHasTrait: () => missing('Native recipient mode leader trait'),
                      combatAiEnabled: () => {
                        live()
                        check(o.realtime === true, 'actual Native realtime mode required')
                        return true
                      },
                      speechCallbackEnabled: () => false,
                      canAct: () => missing('Native recipient mode speech eligibility'),
                      surrenderSpeech: () => missing('Native recipient mode speech'),
                      stopCombat: id => {
                        nativeId(id)
                        observed.stage = 'Native recipient 4B3F20 combat exit'
                        leaveOriginalCombatMode(id, combatExit)
                        observed.stage = 'Native recipient 4AABE0 mode3'
                      },
                      combatScript: () => missing('Native recipient mode combat hook'),
                      actorSound: () => missing('Native recipient mode actor sound'),
                      reaction: () => missing('Native recipient mode PC reaction'),
                      hostilityThreshold: () => missing('Native recipient mode hostility'),
                      adjustReaction: () => missing('Native recipient mode reaction writer'),
                    },
                    target!.sourcePath,
                    mode,
                    actor!.sourcePath,
                    false,
                  )
                },
                requestGoal: (who, focus) => {
                  nativeActor(who)
                  check(
                    focus && focus.low === other.low && focus.high === other.high && !invocation.fleeRequest,
                    'actual Native flee goal actor/focus required',
                  )
                  observed.stage = 'Native recipient 434980 goal25 request'
                  const allowed = originalCritterCanAct(target!, {
                    guard: body => draft.guard(body),
                    objectFlags: a => fieldRead(read, a!, 0x13),
                    objectType: a => fieldRead(read, a, 0x14f),
                    critterFlags: a => fieldRead(read, a, 0xda),
                    spellFlags: a => fieldRead(read, a, 0x14),
                    currentHp: a => resourcesRead(read, a).hitPoints,
                    currentFatigue: a => resourcesRead(read, a).fatiguePoints,
                  })
                  if (allowed === 0) return (observed.fleeGoal = 0)
                  check(
                    o.realtime === true && !_self._p_attackActionAccounting.active,
                    'actual realtime zero-cost flee admission required',
                  )
                  invocation.fleeRequest = true
                  try {
                    return (observed.fleeGoal = (
                      require('../AuthorityOriginalAttackPayload') as typeof import('../AuthorityOriginalAttackPayload')
                    ).requestAuthorityOriginalRecipientFlee(pair!.payload, _self, draft))
                  } finally {
                    invocation.fleeRequest = false
                  }
                },
              },
              state,
            ),
          ai: OriginalNpcImmediateAiHost = {
            guard: body => draft.guard(body),
            assertCurrent: live,
            defaultAiEnabled: () => {
              live()
              observed.stage = '4A84F0 Native processing/network gates'
              check(
                _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1' &&
                  o.realtime === true,
                'actual Native recipient processing policy required',
              )
              const flags = _self._p_attackRangedEnvironment.multiplayerFlags
              return _self._p_attackProcessingGate.value === 0 && ((flags & 1) === 0 || (flags & 2) !== 0)
            },
            context: () => {
              live()
              const state = readOriginalNpcThreatState(
                  {
                    guard: body => draft.guard(body),
                    intField: liveFlags,
                    objectField: (_id, key) => {
                      const row = readOriginalNpcReactionActor(w.npcReactionAfter, target!.sourcePath)
                      return key === 0xe6 ? row.fleeingFromId : row.combatFocusId
                    },
                  },
                  target!.sourcePath,
                ),
                leader = links(target!.sourcePath).leaderId
              check(leader === null, 'Native recipient leader context needs its actual leader Reference')
              const value: OriginalNpcAgendaContext = {
                actor: self,
                target: handle(state.focus),
                state: state.mode as 0 | 1 | 2 | 3,
                action: 0,
                spell: 10000,
                category: -1,
                item: null,
                leader: null,
                targetMode: -1,
              }
              observed.context = value
              return value
            },
            preEquipment: state => {
              live()
              observed.stage = '4A8570 Native recipient eligibility'
              if (originalCritterIsDead(resourcesRead(read, target!).hitPoints)) return (observed.admitted = false)
              const sleeping = originalCritterIsSleeping(target!, {
                guard: body => draft.guard(body),
                objectType: who => fieldRead(read, who, 0x14f),
                critterFlags: who => fieldRead(read, who, 0xda),
              })
              if (!sleeping && (field(target!.sourcePath, 0x13) & 0x102) !== 0) return (observed.admitted = false)
              if ((readOriginalSpellActorState(o.resources, o.player, draft).objectFlags & 2) !== 0)
                return (observed.admitted = false)
              if ((field(target!.sourcePath, 0x14) & 0x10000) !== 0) return (observed.admitted = false)
              const flags = field(target!.sourcePath, 0xda) >>> 0
              let interlocutor: string | null = null
              withReleaseSocialChange(() => {
                interlocutor = readOriginalSocialCurrentInterlocutor(social, target!.sourcePath, draft)
              })
              if (interlocutor !== null) {
                if (state.state !== 0 && state.state !== 3) missing('Native recipient interlocutor UI callback')
                return (observed.admitted = false)
              }
              if ((flags & 0x40000) !== 0) {
                check(
                  !_self._p_attackActionAccounting.active,
                  'Native recipient combat hooks require realtime ownership',
                )
                check(
                  state.target && state.target.low === other.low && state.target.high === other.high,
                  'actual Native recipient nonnull focus required',
                )
                for (const slot of [16, 15] as const) {
                  withReleaseSocialChange(() => {
                    live()
                    check(invocation.slot === null, 'Native recipient combat hook replay')
                    invocation.slot = slot
                    observed.hooks.push(slot)
                    try {
                      invokeAuthorityNpcCombatEvent(o.scripts, _self, draft)
                    } finally {
                      invocation.slot = null
                    }
                  })
                }
              }
              check(!_self._p_attackActionAccounting.active, 'Native recipient active-turn admission is not enrolled')
              const goal = animationApply(attackWorldGoal, _self, [
                  pair!.payload,
                  target!.sourcePath,
                  draft,
                ]) as AuthorityOriginalAttackCommonGoal | null,
                slots: OriginalActorGoalSlot[] = [],
                headers: OriginalActorGoalHeader[] = []
              if (goal) {
                if (goal.depth >= 0 && (goal.flags & 1) !== 0 && (goal.flags & 2) === 0) {
                  if (goal.rootGoal === 2) headers.push(ORIGINAL_FIDGET_GOAL_HEADER)
                  else {
                    const h = readOriginalAttackGoalTable(goal.rootGoal as OriginalAttackGoalId).header
                    headers.push({
                      goal: goal.rootGoal,
                      priority: h[1]!,
                      header8: h[2]!,
                      aliases: [h[5]!, h[6]!, h[7]!],
                    })
                  }
                }
                slots.push({
                  slot: goal.cell.slot,
                  idSlot: goal.cell.slot,
                  flags: goal.flags,
                  goalDepth: goal.depth,
                  actor: self,
                  rootGoal: goal.rootGoal,
                  currentGoal: goal.currentGoal,
                })
                observed.goal = {
                  slot: goal.cell.slot,
                  generation: goal.cell.generation,
                  allocationSerial: goal.cell.allocationSerial,
                  flags: goal.flags,
                  depth: goal.depth,
                  rootGoal: goal.rootGoal,
                  currentGoal: goal.currentGoal,
                }
              }
              const priority = readOriginalActorGoalPriority(slots, self, headers)
              observed.priority = priority
              if (priority > 2) return (observed.admitted = false)
              if (flags & 0x780) missing('4A8570 Native recipient injury RNG/status writer')
              if (flags & 0x20) missing('4A8570 Native recipient Stunned event cleanup')
              if (
                originalCritterIsUnconscious(target!, {
                  guard: body => draft.guard(body),
                  objectType: who => fieldRead(read, who, 0x14f),
                  critterFlags: who => fieldRead(read, who, 0xda),
                  currentFatigue: who => resourcesRead(read, who).fatiguePoints,
                })
              )
                return (observed.admitted = false)
              return (observed.admitted = (npcFlags(target!.sourcePath) & 0x80000) === 0)
            },
            readNpcFlags: () => {
              live()
              return npcFlags(target!.sourcePath)
            },
            maintain: (kind, focus) => {
              live()
              observed.stage = 'Native recipient equipment maintenance'
              check(!observed.equipment, 'Native recipient equipment sweep replay')
              check(
                read.actor() === target && read.target() === actor,
                'Native recipient must use the primary side of the actual Source view',
              )
              const b = bindings(),
                current = () => {
                  live()
                  const fresh = bindings()
                  for (const key of [
                    'sources',
                    'manager',
                    'map',
                    'actor',
                    'player',
                    'scripts',
                    'ownership',
                    'resources',
                    'metadata',
                    'ammunition',
                    'motionContent',
                    'itemSpellContent',
                  ] as const)
                    check(fresh[key] === b[key], 'Native AI equipment owners changed')
                },
                focusActor =
                  focus === null
                    ? null
                    : (animationApply(animationReferenceResolve, o.references, [focus])?.entity as
                        | AuthorityEntity
                        | undefined)
              check(
                focusActor === null || focusActor === actor || focusActor === target,
                'actual Native AI equipment focus required',
              )
              readAuthorityAmmoOwnerIdentity(b.ammunition, o.ownership)
              observed.equipment = maintainOriginalNpcDefenderEquipment(
                { ...b, references: o.references },
                draft,
                kind,
                focusActor,
                {
                  assertCurrent: current,
                  read,
                  unsupported: missing,
                  ammoQuantity: type => {
                    current()
                    return animationApply(nativeAiAmmoAmount, b.ammunition, [
                      target!.sourcePath,
                      type,
                      draft,
                    ]) as number
                  },
                  artValidity: aid => {
                    current()
                    return validateBoundOriginalSourceAttackMotionArt(b.motionContent, _self, pair!.inputs, aid)
                  },
                },
              )
            },
            writeNpcFlags: (before, after) => {
              live()
              const equipment = observed.equipment
              check(
                equipment &&
                  !observed.equipmentFlags &&
                  before === npcFlags(target!.sourcePath) >>> 0 &&
                  after === (before & ~(equipment.kind === 'all' ? 0xc0 : 0x80)) >>> 0 &&
                  !_self._p_npcImpactFlagClaim,
                'actual completed Native equipment and fresh dirty-bit clear required',
              )
              const claim = {
                social,
                actor: target!,
                draft,
                before,
                after,
                operation: equipment.kind === 'all' ? ('equipment-all' as const) : ('equipment-weapon' as const),
              }
              _self._p_npcImpactFlagClaim = claim
              try {
                withReleaseSocialChange(() => stageOriginalSocialNativeEquipmentFlags(social, _self, target!, draft))
              } finally {
                if (_self._p_npcImpactFlagClaim === claim) _self._p_npcImpactFlagClaim = null
              }
              check(
                fieldRead(read, target!, 0x118) >>> 0 === after && npcFlags(target!.sourcePath) >>> 0 === after,
                'same-draft Native equipment flags must be visible through both owners',
              )
              observed.equipmentFlags = animationFreeze({ before, after })
            },
            postEquipment: () => {
              live()
              observed.stage = 'Native recipient post-equipment admission'
              if (npcFlags(target!.sourcePath) & 0x1000000) missing('Native recipient leader spell-pool cleanup')
              return true
            },
            recovery: state => {
              live()
              observed.stage = 'Native recipient recovery'
              const hp = (who: OriginalNpcAgendaHandle | null) => resourcesRead(read, nativeActor(who))
              return (observed.recovered = tryOriginalNpcRecovery(
                {
                  guard: body => draft.guard(body),
                  sleeping: who => {
                    nativeActor(who)
                    return sleeping()
                  },
                  controlled: who => (fieldRead(read, nativeActor(who), 0xda) & 0x40000) !== 0,
                  healingChance: who => {
                    nativeActor(who)
                    assertOriginalSocialCatalog(o.catalog)
                    const id = fieldRead(read, target!, 0x11a),
                      row = o.catalog.aiPackets.rows.find(row => row.id === id)
                    check(row && row.values.length === 17, 'actual Native healing AI packet required')
                    return row.values[14]!
                  },
                  random: (low, high) => {
                    live()
                    check(draft.randomProfile() === 'original-lcg15-v1', 'actual Native AI saved RNG required')
                    return draft.random(low, high)
                  },
                  critterFlags: who => fieldRead(read, nativeActor(who), 0xda),
                  dead: who => originalCritterIsDead(hp(who).hitPoints),
                  currentHp: who => hp(who).hitPoints,
                  maximumHp: who => hp(who).maxHitPoints,
                  fatiguePercentage: who => originalNpcHpPercentage(hp(who).fatiguePoints, hp(who).maxFatigue),
                  poisonLevel: who => {
                    nativeActor(who)
                    return readOriginalNpcRecoveryZeroPoison(bindings(), draft)
                  },
                  healingItem: who => {
                    nativeActor(who)
                    const item = findOriginalNpcRecoveryHealingItem(bindings(), draft)
                    return item === null ? null : missing('Native recipient healing-item action')
                  },
                  healingItemStatus: (_who, _to, item) =>
                    item === null ? 1 : missing('Native recipient healing-item eligibility'),
                  trySpell: (_state, who, category) => {
                    nativeActor(who)
                    return tryOriginalNpcRecoveryEmptySpellPool(bindings(), draft, category, {
                      content: bindings().itemSpellContent,
                      pcLeaderId: links(target!.sourcePath).pcLeaderId,
                    })
                  },
                  pcLeader: who => {
                    nativeActor(who)
                    return handle(links(target!.sourcePath).pcLeaderId)
                  },
                  withFollowers: (who, body) => {
                    nativeActor(who)
                    check(
                      links(target!.sourcePath).followerIds.length === 0,
                      'Native party recovery requires follower owners',
                    )
                    return body([])
                  },
                },
                state,
              ))
            },
            consumables: () => {
              live()
              observed.stage = 'Native recipient consumables'
              if (sleeping() || (fieldRead(read, target!, 0xda) & 0x80) !== 0) return (observed.consumed = false)
              if (npcFlags(target!.sourcePath) & 0xe000000) missing('Native recipient consumable/item goals')
              return (observed.consumed = false)
            },
            targets: state => {
              live()
              observed.stage = 'Native recipient target decision'
              selectOriginalNpcTargetDecision(
                {
                  guard: body => draft.guard(body),
                  sleeping: who => {
                    nativeActor(who)
                    return sleeping()
                  },
                  nearbyTarget: () => missing('Native recipient vicinity target search'),
                  combatFocus: () => missing('Native recipient fighting focus'),
                  eligible: () => missing('Native recipient target eligibility'),
                  invalidFocusCleanup: () => missing('Native recipient invalid focus'),
                  lastAttacker: () => missing('Native recipient last-attacker search'),
                  hostileTarget: () => missing('Native recipient hostile-target search'),
                  chooseAction: () => missing('Native recipient offensive spell selection'),
                  changeMode: () => missing('Native recipient target-mode writer'),
                  fleeing: context => {
                    check(context === state, 'actual Native fleeing context required')
                    observed.fleeSpell = runOriginalNpcFleeDecision(
                      {
                        guard: body => draft.guard(body),
                        critterFlags: who => fieldRead(read, nativeActor(who), 0xda) >>> 0,
                        setCritterFlags: () => missing('Native recipient defensive-spell flag writer'),
                        trySpell: (context, category) => {
                          check(context === state, 'actual Native defensive spell context required')
                          return tryOriginalNpcRecoveryEmptySpellPool(bindings(), draft, category, {
                            content: bindings().itemSpellContent,
                            pcLeaderId: links(target!.sourcePath).pcLeaderId,
                          })
                        },
                      },
                      state,
                    )
                  },
                  healthPercentage: who => {
                    const hp = resourcesRead(read, nativeActor(who))
                    return originalNpcHpPercentage(hp.hitPoints, hp.maxHitPoints)
                  },
                  random: (low, high) => {
                    live()
                    return draft.random(low, high)
                  },
                },
                state,
              )
            },
            dispatch: state => {
              live()
              observed.stage = 'Native recipient action dispatch'
              dispatchOriginalNpcAction(
                {
                  guard: body => draft.guard(body),
                  turnBased: () => {
                    live()
                    check(!_self._p_attackActionAccounting.active, 'actual realtime Native AI dispatch required')
                    return false
                  },
                  activeActor: () => missing('Native recipient active-turn actor'),
                  npcFlags: who => {
                    nativeActor(who)
                    return npcFlags(target!.sourcePath)
                  },
                  retreat: () => missing('Native recipient tactical retreat dispatch'),
                  spell: () => missing('Native recipient spell dispatch'),
                  actionTwo: () => missing('Native recipient action2 dispatch'),
                  item: () => missing('Native recipient item dispatch'),
                  idle: () => missing('Native recipient idle dispatch'),
                  fighting: () => missing('Native recipient fighting dispatch'),
                  fleeing: fleeAction,
                  surrendered: () => missing('Native recipient surrendered dispatch'),
                },
                state,
              )
            },
          }
        try {
          _self._p_nativeMeleeAi = invocation
          runOriginalNpcImmediateAi(ai)
          observed.completed = true
          observed.stage = '4A84F0 Native recipient completed'
        } catch (error) {
          // A defining inventory/resource owner may fault without passing
          // through unavailable(). Retain the actual reached AI prefix on
          // that same error so independent Source close cannot hide it.
          if (error instanceof Error && !Object.hasOwn(error, 'npcAttackRelease'))
            Object.defineProperty(error, 'npcAttackRelease', {
              value: animationFreeze({
                ...trace,
                nearby: animationFreeze([...trace.nearby]),
                context: packet
                  ? animationFreeze({ ...packet, damage: animationFreeze([...packet.damage]) })
                  : null,
              }),
              enumerable: true,
            })
          throw error
        } finally {
          _self._p_nativeMeleeAi = null
        }
      },
      pcWorn = (slot: number): null => {
        selected()
        check(target === o.player && slot >= 1000 && slot <= 1008, 'actual PC worn-slot read required')
        const image = JSON.parse(
          readInventoryOwnershipSourcePcDamageWearFingerprint(o.ownership, o.player as ActorEntity, draft),
        ) as { items: { invLocation: number }[] }
        if (image.items.some(item => item.invLocation === slot))
          return unavailable('counterattack equipped PC item slot ' + slot)()
        return null
      },
      critical: OriginalCriticalEffectsHost = {
        guard: body => draft.guard(body),
        multiplayerFlags: () => {
          selected()
          return _self._p_attackRangedEnvironment.multiplayerFlags
        },
        intField: field,
        adjustedMagicValue: (weapon, from, input) => {
          check(entity(from) === actor, 'actual self-hit weapon wielder required')
          return originalItemAdjustedMagicValue(
            {
              complexity: () => field(weapon, 0x60),
              wearerType: () => field(from, 0x14f),
              aptitude: () => aptitude(actor!),
            },
            input,
          )
        },
        foldSpecial: (id, special, input) => {
          check(entity(id) === actor, 'actual self-hit critical stat source required')
          return readAuthorityResourceSourceSpecialFold(o.resources, actor!, special, input, draft).value
        },
        location: id => locationRead(read, entity(id)),
        random: (low, high) => {
          selected()
          check(draft.randomProfile() === 'original-lcg15-v1', 'actual self-hit critical saved RNG required')
          return draft.random(low, high)
        },
        weaponVisualEffectId: id => (id === null ? 10000 : field(id, 0x14f) === 5 ? field(id, 0x7d) : 10000),
        worn: (id, slot) => {
          check(entity(id) === actor, 'actual self-hit critical equipment owner required')
          const item = read.targetWorn(slot)
          if (item) known.set(item.sourcePath, item)
          return item?.sourcePath ?? null
        },
        savingThrow: (id, stat, modifier) => {
          check(entity(id) === actor && stat === 2, 'actual secondary NPC Constitution save required')
          return originalConstitutionSavingThrow(
            {
              guard: body => draft.guard(body),
              currentConstitution: () => readAuthorityResourceSourceNpcConstitution(o.resources, actor!, draft),
              maximumConstitution: () => {
                const race = read.intArrayField(actor!, 0xdc, 27)
                return race === 1 || race === 6 ? 21 : race === 10 ? 22 : 20
              },
              minimumConstitution: () => 1,
              random: (low, high) => {
                selected()
                check(draft.randomProfile() === 'original-lcg15-v1', 'actual self-hit Constitution RNG required')
                return draft.random(low, high)
              },
            },
            modifier,
          )
        },
        effectCount: unavailable('self-hit effect50 count'),
      },
      pcCritical: OriginalCriticalEffectsHost = {
        ...critical,
        worn: (id, slot) => {
          const who = entity(id)
          if (who === o.player) {
            pcWorn(slot)
            return null
          }
          check(who === actor, 'actual incoming critical equipment actor required')
          return critical.worn(id, slot)
        },
        savingThrow: (id, stat, modifier) => {
          check(entity(id) === o.player && stat === 2, 'actual incoming PC Constitution save required')
          return originalConstitutionSavingThrow(
            {
              guard: body => draft.guard(body),
              currentConstitution: () =>
                readAuthorityResourceSourcePcConstitution(o.resources, o.player, 'current', draft),
              maximumConstitution: () =>
                readAuthorityResourceSourcePcConstitution(o.resources, o.player, 'maximum', draft),
              minimumConstitution: () =>
                readAuthorityResourceSourcePcConstitution(o.resources, o.player, 'minimum', draft),
              random: (low, high) => {
                selected()
                return draft.random(low, high)
              },
            },
            modifier,
          )
        },
        effectCount: (id, effect) => {
          check(entity(id) === o.player && effect === 50, 'actual incoming PC effect50 read required')
          return readAuthorityResourceSourceEffectCount(o.resources, o.player, effect, draft)
        },
      },
      recipient = (value: OriginalCombatContext) => {
        selected()
        check(
          value === packet &&
            value.attackerId === actor!.sourcePath &&
            value.originalTargetId === target!.sourcePath,
          'actual initialized defender recipient context required',
        )
        const who = entity(value.targetId)
        check(
          who === target || (criticalMissResolved && who === actor && (value.flags & 10) === 10),
          'actual original or critical-miss self recipient required',
        )
        return who
      },
      selfAi = () => {
        selected()
        check(
          criticalMissResolved && packet && recipient(packet) === actor && !_self._p_npcSelfMeleeAi,
          'actual exclusive secondary self-hit AI required',
        )
        const handle = (id: string | null) => {
            if (id === null) return null
            const who = entity(id),
              h = animationApply(animationReferenceHandle, o.references, [who])
            check(
              h && animationApply(animationReferenceResolve, o.references, [h])?.entity === who,
              'actual self-hit AI Reference required',
            )
            return animationFreeze({ low: h.low, high: h.high })
          },
          self = handle(actor!.sourcePath)!,
          invocation = {
            draft,
            work: w,
            row,
            actor: actor!,
            source: null as AuthorityEntity | null,
            slot: null as 15 | 16 | null,
            validate: selected,
          },
          unsupported = unavailable('secondary self-hit lower-priority AI'),
          ai: OriginalNpcImmediateAiHost = {
            guard: body => draft.guard(body),
            assertCurrent: selected,
            defaultAiEnabled: () => {
              selected()
              check(
                _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1' &&
                  o.realtime === true,
                'actual self-hit AI processing policy required',
              )
              const flags = _self._p_attackRangedEnvironment.multiplayerFlags
              return _self._p_attackProcessingGate.value === 0 && ((flags & 1) === 0 || (flags & 2) !== 0)
            },
            context: () => {
              const state = readOriginalNpcThreatState(
                {
                  guard: body => draft.guard(body),
                  intField: liveFlags,
                  objectField: (_id, key) => {
                    const reaction = readOriginalNpcReactionActor(w.npcReactionAfter, actor!.sourcePath)
                    return key === 0xe6 ? reaction.fleeingFromId : reaction.combatFocusId
                  },
                },
                actor!.sourcePath,
              )
              invocation.source = state.focus === null ? null : entity(state.focus)
              return {
                actor: self,
                target: handle(state.focus),
                state: state.mode as 0 | 1 | 2 | 3,
                action: 0,
                spell: 10000,
                category: -1,
                item: null,
                leader: handle(links(actor!.sourcePath).leaderId),
                targetMode: -1,
              }
            },
            preEquipment: state => {
              check(
                state.actor.low === self.low && state.actor.high === self.high,
                'actual self-hit AI actor required',
              )
              return admitOriginalNpcAi<AuthorityEntity>(
                {
                  guard: body => draft.guard(body),
                  dead: who => {
                    check(who === actor, 'actual self-hit AI life actor required')
                    return originalCritterIsDead(resourcesRead(read, who).hitPoints)
                  },
                  sleeping: who =>
                    originalCritterIsSleeping(who, {
                      guard: body => draft.guard(body),
                      objectType: a => field(a.sourcePath, 0x14f),
                      critterFlags: a => field(a.sourcePath, 0xda),
                    }),
                  objectFlags: who =>
                    who === null
                      ? (check(
                          _self.sourceCombatState(draft).nativeLocalPc === null,
                          'actual NULL local-PC selector required',
                        ),
                        0)
                      : field(who.sourcePath, 0x13),
                  localPc: () => {
                    const id = _self.sourceCombatState(draft).nativeLocalPc
                    return id === null ? null : entity(id)
                  },
                  spellFlags: who => field(who.sourcePath, 0x14),
                  critterFlags: who => field(who.sourcePath, 0xda),
                  interlocutor: who => {
                    check(who === actor, 'actual self-hit interlocutor actor required')
                    let id: string | null = null
                    withReleaseSocialChange(() => {
                      id = readOriginalSocialCurrentInterlocutor(social, actor!.sourcePath, draft)
                    })
                    return id === null ? null : entity(id)
                  },
                  dialogueCallbackEnabled: () => {
                    selected()
                    return false
                  },
                  closeDialogue: unsupported,
                  combatMode: who => (field(who.sourcePath, 0xda) & 0x40000) !== 0,
                  turnBased: () => {
                    selected()
                    check(!_self._p_attackActionAccounting.active, 'actual realtime self-hit AI required')
                    return false
                  },
                  combatScript: (who, from, slot) => {
                    check(
                      who === actor && from === invocation.source && invocation.slot === null,
                      'actual self-hit combat hook operands required',
                    )
                    invocation.slot = slot
                    try {
                      withReleaseSocialChange(() => invokeAuthorityNpcCombatEvent(o.scripts, _self, draft))
                    } finally {
                      invocation.slot = null
                    }
                  },
                  activeActor: unsupported,
                  goalPriority: who => {
                    check(who === actor, 'actual self-hit goal-priority actor required')
                    const q = _self._p_defenderGoalSlots(w, who)
                    return readOriginalActorGoalPriority(q.slots, q.handle, q.headers)
                  },
                  random: (low, high) => {
                    selected()
                    return draft.random(low, high)
                  },
                  setCritterFlags: unsupported,
                  hasStunGoal: unsupported,
                  unconscious: unsupported,
                  npcFlags: who => npcFlags(who.sourcePath),
                },
                actor!,
                invocation.source,
                state.state,
              )
            },
            readNpcFlags: () => npcFlags(actor!.sourcePath),
            maintain: unsupported,
            writeNpcFlags: unsupported,
            postEquipment: unsupported,
            recovery: unsupported,
            consumables: unsupported,
            targets: unsupported,
            dispatch: unsupported,
          }
        _self._p_npcSelfMeleeAi = invocation
        try {
          runOriginalNpcImmediateAi(ai)
          selected()
        } finally {
          _self._p_npcSelfMeleeAi = null
        }
      },
      selfDamage = (value: OriginalCombatContext): boolean => {
        selected()
        check(
          criticalMissResolved && recipient(value) === actor && !_self._p_npcSelfMeleeDamage,
          'actual secondary self-hit damage invocation required',
        )
        const prepared = prepareOriginalImpactDamage(
          {
            guard: body => draft.guard(body),
            processingAllowed: () => {
              selected()
              check(
                _self._p_attackRangedEnvironment.multiplayerFlags === 0,
                'actual self-hit authority environment required',
              )
              return true
            },
            forwardDamage: unavailable('self-hit legacy damage forwarding'),
            multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
            intField: field,
            takingDamage: () =>
              runOriginalTakingDamageHook(o.scripts.engine, draft, () => {
                selected()
                const id = actor!.sourcePath,
                  key = id + '#23',
                  binding = draft.attachmentBinding(key)
                return binding
                  ? draft.invoke({
                      scriptId: binding.scriptId,
                      attachmentId: key,
                      attachmentPoint: 23,
                      attacheeId: id,
                      triggererId: id,
                      extraId: null,
                      playerId: o.player.id,
                    })
                  : true
              }),
            criticalEffects: context => {
              check(context === value, 'actual self-hit critical damage context required')
              resolveOriginalCriticalHitEffects(critical, value)
            },
            resolveResistance: context => {
              check(context === value, 'actual self-hit resistance context required')
              if (
                (value.damageFlags & 0x1000000) !== 0 ||
                (value.weaponId !== null &&
                  field(value.weaponId, 0x14f) === 5 &&
                  (field(value.weaponId, 0x70) & 0x80) !== 0)
              )
                return
              for (let i = 0; i < 5; i++) {
                const kind = ORIGINAL_DAMAGE_RESISTANCE_ORDER[i]!,
                  terms = readAuthorityResourceSourceNpcResistanceSource(o.resources, actor!, kind, draft),
                  resistance = originalDamageResistance(
                    {
                      guard: body => draft.guard(body),
                      intField: field,
                      intArrayField: (id, key, index) => {
                        if (entity(id) === actor) {
                          check(key === 0x1f && index === kind, 'actual self-hit resistance cell required')
                          return terms.base
                        }
                        return read.intArrayField(entity(id), key, index)
                      },
                      worn: (id, slot) => {
                        check(entity(id) === actor, 'actual self-hit resistance wearer required')
                        const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
                        if (item) known.set(item.sourcePath, item)
                        return item?.sourcePath ?? null
                      },
                      armorMagicAllowed: unavailable('self-hit restricted armor magic'),
                      adjustedMagicValue: (id, wearer, input) =>
                        originalItemAdjustedMagicValue(
                          {
                            complexity: () => field(id, 0x60),
                            wearerType: () => field(wearer, 0x14f),
                            aptitude: () => aptitude(entity(wearer)),
                          },
                          input,
                        ),
                      constitution: () => readAuthorityResourceSourceNpcConstitution(o.resources, actor!, draft),
                      foldResistance: (id, index, input) => {
                        check(
                          entity(id) === actor && index === kind,
                          'actual self-hit resistance effect fold required',
                        )
                        return foldOriginalResourceEffects(input, index, terms.effects)
                      },
                    },
                    actor!.sourcePath,
                    kind,
                  )
                if (resistance > 0)
                  value.damage[i] =
                    (value.damage[i]! - Math.trunc(Math.imul(value.damage[i]!, resistance) / 100)) | 0
              }
            },
            attackerIsPc: id => field(id, 0x14f) === 15,
            difficulty: unavailable('self-hit PC difficulty policy'),
            currentHp: id => resourcesRead(read, entity(id)).hitPoints,
          },
          value,
        )
        if (prepared.status !== 'prepared') return false
        if ((prepared.effectFlags & ~0x38) !== 0)
          return unavailable('secondary self-hit physical status/equipment effects ' + prepared.effectFlags)()
        check((value.flags & 0x80000) === 0, 'self-hit early effect requires its owner')
        const server = npcCaptureLive(pair!.server)
        check(server, 'actual self-hit Server required')
        const coordinator = (
          require('../AuthorityServer') as typeof import('../AuthorityServer')
        ).readAuthorityNativeNpcDamageCoordinator(server, _self, actor!)
        let completed = false
        _self._p_npcSelfMeleeDamage = {
          draft,
          work: w,
          row,
          context: value,
          prepared,
          coordinator,
          read,
          critterFlags: field(actor!.sourcePath, 0xda),
          claimed: false,
          validate: selected,
          readPcLeader: () => links(actor!.sourcePath).pcLeaderId,
          afterSetters: application => {
            selected()
            check(!completed, 'self-hit setters must complete once')
            completed = true
            const pool = read.intField(actor!, 0x11e)
            if (value.field30Id !== null && (prepared.initialSpellFlags & 0x10000) === 0 && pool > 0) {
              check(value.field30Id === actor!.sourcePath, 'actual NPC self-hit experience source required')
              const credit = planOriginalNpcExperienceCredit(
                pool,
                prepared.totalDamage,
                application.after.maxHitPoints,
                read.intField(actor!, 0x11d),
              )
              w.npcExperienceAfter = updateOriginalNpcExperiencePool(
                w.npcExperienceAfter,
                actor!.sourcePath,
                credit.after,
              )
            }
            if (!originalCritterIsDead(resourcesRead(read, actor!).hitPoints)) selfAi()
          },
        }
        try {
          applyAuthorityNativeNpcSelfMeleeDamage(coordinator, _self, value, prepared, draft)
          check(completed, 'actual self-hit setters required')
        } finally {
          _self._p_npcSelfMeleeDamage = null
        }
        return true
      },
      melee = (value: OriginalCombatContext) => {
        selected()
        check(value === packet && !trace.melee, 'actual one-shot defender melee context required')
        const victim = recipient(value)
        const observed: {
          flags: number
          sounds: { event: number; sound: number }[]
          npcAiId?: string
          ai?: NativeMissAiTrace
          complete?: boolean
        } = { flags: value.flags, sounds: [] }
        trace.melee = observed
        const muted = () => {
          selected()
          const server = npcCaptureLive(pair!.server)
          check(
            server && pair!.readSoundPolicy(server, _self, pair!.actor) === 'server-muted-v1',
            'actual defender melee muted audio policy required',
          )
        }
        processOriginalMeleeAttack(
          {
            guard: body => draft.guard(body),
            objectType: id => field(id, 0x14f),
            itemSound: (weapon, from, to, event) => {
              check(
                entity(from) === actor && entity(to) === victim && weapon === value.weaponId,
                'actual retained defender melee weapon and recipient required',
              )
              const sound = originalImpactSound(
                {
                  guard: body => draft.guard(body),
                  intField: field,
                  worn: (id, slot) => {
                    check(
                      entity(id) === victim && slot === 1006,
                      'actual defender melee armor sound target required',
                    )
                    const armor =
                      victim === o.player
                        ? pcWorn(slot)
                        : victim === actor
                          ? read.targetWorn(slot)
                          : read.worn(slot)
                    if (armor) known.set(armor.sourcePath, armor)
                    return armor?.sourcePath ?? null
                  },
                  effectiveItemWeight: unavailable('defender melee item sound weight'),
                  lookupSound: () => {
                    muted()
                    return 16
                  },
                  random: (minimum, maximum) => {
                    selected()
                    check(draft.randomProfile() === 'original-lcg15-v1', 'actual defender melee sound RNG required')
                    return draft.random(minimum, maximum)
                  },
                },
                weapon,
                from,
                to,
                event,
              )
              observed.sounds.push({ event, sound })
              return sound
            },
            playSound: (_sound, volume, id) => {
              skillActor(id)
              check(volume === 1, 'actual defender melee sound volume required')
              muted()
              return -1
            },
            runNpcAi: id => {
              check(entity(id) === target, 'actual defender melee recipient AI required')
              observed.npcAiId = target!.sourcePath
              recipientAi()
            },
            objectEvent: (triggerer, attachee, extra, slot, arg) => {
              selected()
              check(
                value === packet &&
                  (victim === o.player || (victim === actor && criticalMissResolved)) &&
                  arg === 0,
                'actual NPC melee event required',
              )
              if (slot === 26)
                check(
                  (value.flags & 2) !== 0 &&
                    entity(triggerer) === victim &&
                    entity(attachee) === actor &&
                    extra === null,
                  'actual NPC Attacked26 operands required',
                )
              else return unavailable('counterattack equipped item event')()
              const id = actor!.sourcePath,
                key = id + '#' + slot,
                attached = draft.attachmentBinding(key)
              if (attached)
                draft.invoke({
                  scriptId: attached.scriptId,
                  attachmentId: key,
                  attachmentPoint: slot,
                  triggererId: victim === o.player ? o.player.id : victim.sourcePath,
                  attacheeId: id,
                  extraId: null,
                  playerId: o.player.id,
                })
              selected()
            },
            prepareCritical: context => {
              selected()
              check(
                context === value && (victim === o.player || (criticalMissResolved && victim === actor)),
                'actual NPC weapon damage roll required',
              )
              rollOriginalWeaponDamage(
                {
                  guard: body => draft.guard(body),
                  objectType: id => (field(id, 0x14f) === 15 ? 'Pc' : field(id, 0x14f) === 16 ? 'Npc' : 'Weapon'),
                  critterFlags: id => field(id, 0xda),
                  critterFlags2: id => field(id, 0xdb),
                  spellFlags: id => field(id, 0x14),
                  skillLevel: (id, skill) => {
                    check(entity(id) === actor && skill === 4, 'actual counterattack Backstab actor required')
                    return originalSourceBackstabLevel(
                      readAuthorityResourceSourceCombatSkillTerms(o.resources, actor!, 4, draft),
                    )
                  },
                  random: (low, high) => {
                    selected()
                    check(draft.randomProfile() === 'original-lcg15-v1', 'actual counterattack damage RNG required')
                    return draft.random(low, high)
                  },
                  weaponDamage: (weapon, from, channel, skill, mask) => {
                    check(
                      entity(from) === actor && weapon === value.weaponId,
                      'actual counterattack damage weapon required',
                    )
                    return originalWeaponDamageRange(
                      {
                        guard: body => draft.guard(body),
                        intField: field,
                        intArrayField: (id, key, index) => arrayRead(read, entity(id), key, index),
                        damageBonus: () => readAuthorityResourceSourceNpcDamageBonus(o.resources, actor!, draft),
                        meleeDamagePercent: () => 100,
                        worn: (id, slot) => {
                          check(entity(id) === actor, 'actual counterattack gloves actor required')
                          const item = read.targetWorn(slot)
                          if (item) known.set(item.sourcePath, item)
                          return item?.sourcePath ?? null
                        },
                        hasNaturalAttacks: id => Number((field(id, 0xda) & 0x2000800c) !== 0),
                        naturalAttackDamage: (id, index) => arrayRead(read, entity(id), 0x12f, index),
                        effectiveItemWeight: unavailable('counterattack thrown damage weight'),
                        adjustedMagicValue: (id, from, input) =>
                          originalItemAdjustedMagicValue(
                            {
                              complexity: () => field(id, 0x60),
                              wearerType: () => field(from, 0x14f),
                              aptitude: () => aptitude(entity(from)),
                            },
                            input,
                          ),
                      },
                      weapon,
                      from,
                      channel,
                      skill,
                      mask,
                    )
                  },
                },
                context,
              )
            },
            applyDamage: context => {
              selected()
              check(context === value, 'actual initialized defender damage required')
              if (victim === actor) {
                if (selfDamage(value)) {
                  for (let slot = 1000; slot <= 1008; slot++) {
                    const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
                    if (item) {
                      check(read.intField(item, 100) === 10000, 'self-hit worn item spell requires its owner')
                      check(
                        read.intField(item, 100) === 10000,
                        'self-hit second worn item spell requires its owner',
                      )
                    }
                  }
                  originalUnarmedMaterialInjury(
                    {
                      guard: body => draft.guard(body),
                      material: id => field(id, 0x1e),
                      currentHp: id => resourcesRead(read, entity(id)).hitPoints,
                      applyInjury: unavailable('self-hit unarmed material injury'),
                    },
                    value,
                  )
                }
                return
              }
              check(target === o.player && !_self._p_npcPcMeleeDamage, 'actual nonreentrant NPC-to-PC damage required')
              const server = npcCaptureLive(pair!.server)
              check(server, 'actual counterattack damage Server required')
              const coordinator = pair!.readDamageCoordinator(server, _self, pair!.actor),
                token = animationFreeze({}),
                claim = {
                  token,
                  draft,
                  work: w,
                  row,
                  context,
                  read,
                  coordinator,
                  validate: selected,
                  criticalEffects: () => resolveOriginalCriticalHitEffects(pcCritical, context),
                }
              _self._p_npcPcMeleeDamage = claim
              let applied: boolean
              try {
                applied = applyAuthoritySourcePcNpcMeleeDamage(coordinator, _self, token, draft)
                selected()
              } finally {
                _self._p_npcPcMeleeDamage = null
              }
              if (applied) {
                for (let slot = 1000; slot <= 1008; slot++) pcWorn(slot)
                for (let slot = 1000; slot <= 1008; slot++) {
                  const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
                  if (item) {
                    check(read.intField(item, 100) === 10000, 'counterattack worn item spell requires its owner')
                    check(
                      read.intField(item, 100) === 10000,
                      'counterattack second worn item spell requires its owner',
                    )
                  }
                }
                check(
                  read.targetWorn(1004) === null && value.weaponId === null,
                  'counterattack equipped material injury requires its owner',
                )
                originalUnarmedMaterialInjury(
                  {
                    guard: body => draft.guard(body),
                    material: id => field(id, 0x1e),
                    currentHp: id => resourcesRead(read, entity(id)).hitPoints,
                    applyInjury: unavailable('counterattack unarmed material injury'),
                  },
                  value,
                )
              }
            },
            actorSound: (id, selector) =>
              lookupOriginalActorSound(
                {
                  guard: body => draft.guard(body),
                  objectType: who => field(who, 0x14f),
                  currentPc: () => _self.sourceCombatState(draft).nativeLocalPc,
                  objectFlags: who => field(who, 0x13),
                  soundEffect: who => field(who, 0x21),
                },
                id,
                selector,
              ),
            spellFlags: id => field(id, 0x14),
            initializeContext: unavailable('4B2210 defender melee fire retaliation context'),
          },
          value,
        )
        observed.complete = true
      },
      liveFlags = (id: string | null, key: number) => (key === 0x118 ? npcFlags(id) : field(id, key)),
      pcPolicy = () => {
        selected()
        check(
          target === o.player &&
            o.realtime === true &&
            _self._p_impactPcPolicy.profile === 'authoritative-client-commanded-pc-combat-v1',
          'actual controlled-PC impact policy required',
        )
        return _self._p_impactPcPolicy
      },
      pcGoal = () => {
        selected()
        check(target === o.player, 'actual controlled-PC goal query required')
        const cells = w.plan.cells()
        for (const cell of cells) {
          if (cell.subject !== o.player.sourcePath && cell.subject !== o.player.id) continue
          if (cell.lane === 'damage') {
            const damage = w.damageAfter.find(row => row.common.key === cell.key)
            check(damage, 'actual PC damage root missing')
            _self._p_assertDamageCell(damage, cells)
            continue
          }
          if (cell.lane === 'fidget') {
            const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
            check(f && f.actor.deref() === o.player, 'actual PC counterattack fidget payload required')
            _self._p_assertFidget(f, cells)
            if ((f.state.flags & 2) === 0) return 2
            continue
          }
          const action = w.pcActionsAfter.find(row => row.common.key === cell.key)
          check(
            action && (action.kind === 'attack' || action.kind === 'knockdown'),
            'PC counterattack notification needs its other common-goal payload',
          )
          _self._p_assertPcAction(action, cells)
          const root = action.state.frames[0]!.goal,
            header = readOriginalAttackGoalTable(root).header
          if ((action.state.flags & 2) === 0 && header[2] === 0) return root
        }
        return undefined
      },
      notification = (from: string | null, to: string | null, loudness: number, redirected: boolean) => {
        samePair(from, to)
        check(loudness === 0 || loudness === 1 || loudness === 2, 'native release loudness required')
        trace.stage = '4A9650'
        trace.notification = { source: from!, target: to!, loudness, flags: redirected ? 1 : 0 }
        const host: OriginalImpactNotificationHost = {
          guard: body => draft.guard(body),
          intField: liveFlags,
          isDead: id => originalCritterIsDead(resourcesRead(read, entity(id)).hitPoints),
          isSleeping: id =>
            originalCritterIsSleeping(entity(id), {
              guard: body => draft.guard(body),
              objectType: who => fieldRead(read, who, 0x14f),
              critterFlags: who => fieldRead(read, who, 0xda),
            }),
          wake: unavailable('4AD0B0 release recipient wake'),
          multiplayerFlags: () => {
            selected()
            return _self._p_attackRangedEnvironment.multiplayerFlags
          },
          leader: id => links(id).leaderId,
          pcLeader: id => links(id).pcLeaderId,
          isResting: id => (field(id, 0xda) & 1) !== 0,
          stopPartyResting: unavailable('45EE30 release recipient resting'),
          followers: id => links(id).followerIds,
          notifyFollower: unavailable('4A9C00 release follower reaction'),
          notifyNpcFromObject: unavailable('release noncritter notification'),
          setNpcFlags: (id, value) => {
            check(entity(id) === target, 'actual release recipient flag target required')
            const before = npcFlags(id)
            check(value === (before & ~0x800) >>> 0, 'actual release override clear required')
            if (value !== before) return unavailable('release recipient NPC flag writer')()
          },
          notifyNpcTarget: (to, from, sourceType, quiet) => {
            samePair(from, to)
            check(sourceType === 16 && quiet === 0, 'actual NPC release notification required')
            trace.nativeTargetAid = field(to, 1) >>> 0
            trace.nativeTargetFlags = field(to, 0xda) >>> 0
            notifyOriginalNpcImpactTarget(
              {
                guard: body => draft.guard(body),
                direction: (to, from) =>
                  originalSpellRotationBetween(locationRead(read, entity(to)), locationRead(read, entity(from))),
                requestFacing: (id, direction) => {
                  check(entity(id) === target, 'actual release facing recipient required')
                  return requestOriginalQueuedTurn(id, direction, w.plan.view().clockNative, {
                    guard: body => draft.guard(body),
                    rotation: who => (field(who, 1) >>> 11) & 7,
                    admitTurn: who =>
                      originalCritterCanAct(entity(who), {
                        guard: body => draft.guard(body),
                        objectFlags: e => fieldRead(read, e!, 0x13),
                        objectType: e => fieldRead(read, e, 0x14f),
                        critterFlags: e => fieldRead(read, e, 0xda),
                        spellFlags: e => fieldRead(read, e, 0x14),
                        currentHp: e => resourcesRead(read, e).hitPoints,
                        currentFatigue: e => resourcesRead(read, e).fatiguePoints,
                      }),
                    combatMode: () => {
                      check(
                        o.realtime === true && !_self._p_attackActionAccounting.active,
                        'actual realtime recipient facing required',
                      )
                      return 0
                    },
                    isActiveActor: unavailable('release recipient active turn'),
                    hasHeader8ZeroGoal: who => {
                      selected()
                      check(
                        entity(who) === target && target === pair!.actor,
                        'actual Native release recipient goal query required',
                      )
                      const self = animationApply(animationReferenceHandle, o.references, [target]),
                        slot = animationApply(attackWorldGoal, _self, [
                          pair!.payload,
                          target.sourcePath,
                          draft,
                        ]) as AuthorityOriginalAttackCommonGoal | null
                      check(
                        self && animationApply(animationReferenceResolve, o.references, [self])?.entity === target,
                        'recipient goal query lost its actual Reference',
                      )
                      let result = false
                      if (slot) {
                        const h = readOriginalAttackGoalTable(slot.rootGoal as OriginalAttackGoalId).header
                        result =
                          findOriginalActorHeader8ZeroGoal(
                            [
                              {
                                slot: slot.cell.slot,
                                idSlot: slot.cell.slot,
                                flags: slot.flags,
                                goalDepth: slot.depth,
                                actor: self,
                                rootGoal: slot.rootGoal,
                                currentGoal: slot.currentGoal,
                              },
                            ],
                            self,
                            [
                              {
                                goal: slot.rootGoal,
                                priority: h[1]!,
                                header8: h[2]!,
                                aliases: [h[5]!, h[6]!, h[7]!] as const,
                              },
                            ],
                          ) !== null
                      }
                      selected()
                      const after = animationApply(attackWorldGoal, _self, [
                        pair!.payload,
                        target.sourcePath,
                        draft,
                      ]) as AuthorityOriginalAttackCommonGoal | null
                      check(
                        animationApply(animationReferenceResolve, o.references, [self])?.entity === target &&
                          (!slot
                            ? after === null
                            : after &&
                              after.cell.key === slot.cell.key &&
                              after.cell.slot === slot.cell.slot &&
                              after.cell.generation === slot.cell.generation &&
                              after.cell.allocationSerial === slot.cell.allocationSerial &&
                              after.flags === slot.flags &&
                              after.depth === slot.depth &&
                              after.rootGoal === slot.rootGoal &&
                              after.currentGoal === slot.currentGoal),
                        'recipient goal query changed during its actual common join',
                      )
                      return result ? 1 : 0
                    },
                    interruptPriority: unavailable('release recipient turn interruption'),
                    acquireTurnSlot: unavailable('release recipient turn allocation'),
                    goalAdded: unavailable('release recipient turn registration'),
                    scheduleTurn: unavailable('release recipient turn scheduling'),
                  }).nativeReturn
                },
                leader: host.leader,
                areAllies: (first, second) =>
                  originalNpcActorsAreAllied(
                    {
                      guard: body => draft.guard(body),
                      objectType: id => field(id, 0x14f),
                      leader: host.leader,
                      pcLeader: host.pcLeader,
                      faction: id => (field(id, 0x14f) === 16 ? field(id, 0x124) : 0),
                      pcHasFaction: unavailable('4C21E0 release recipient PC faction'),
                    },
                    first,
                    second,
                  ),
                setLastAttacker: (id, source) => {
                  samePair(source, id)
                  check(_self._p_npcImpactMemory === w.npcMemoryBefore, 'release memory prefix changed')
                  readOriginalNpcImpactMemoryActor(w.npcMemoryAfter, entity(id).sourcePath)
                  w.npcMemoryAfter = writeOriginalNpcLastAttacker(w.npcMemoryAfter, id!, entity(source).sourcePath)
                  trace.recipientMemory = w.npcMemoryAfter
                },
                rememberHostileGroup: (observer, subject) => {
                  const own = entity(observer),
                    other = entity(subject)
                  check(
                    (own === actor && other === target) || (own === target && other === actor),
                    'actual reciprocal release hostility pair required',
                  )
                  const memory = (id: string | null) => {
                      selected()
                      check(_self._p_npcImpactMemory === w.npcMemoryBefore, 'release hostility prefix changed')
                      const member = entity(id)
                      check(
                        (member === actor || member === target) && field(id, 0x14f) === 16,
                        'actual enrolled release NPC memory required',
                      )
                      return readOriginalNpcImpactMemoryActor(w.npcMemoryAfter, member.sourcePath)
                    },
                    hostility: OriginalNpcHostilityHost = {
                      guard: body => draft.guard(body),
                      objectType: id => field(id, 0x14f),
                      pcLeader: host.pcLeader,
                      groupMembers: anchor => {
                        check(
                          field(anchor, 0x14f) === 16,
                          '4413E0 release PC group requires its ordered party owner',
                        )
                        const members = animationFreeze([entity(anchor).sourcePath])
                        trace.hostilityGroups.push({ observer: own.sourcePath, subject: other.sourcePath, members })
                        return members
                      },
                      hostileEntries: id => memory(id).hostileIds,
                      appendHostile: (id, index, member) => {
                        check(
                          entity(id) === own && entity(member) === other,
                          'actual ordered release hostility operands required',
                        )
                        memory(id)
                        w.npcMemoryAfter = appendOriginalNpcHostility(
                          w.npcMemoryAfter,
                          id!,
                          index,
                          entity(member).sourcePath,
                        )
                      },
                      refreshTurnBasedActor: id => {
                        memory(id)
                        check(
                          o.realtime === true && !_self._p_attackActionAccounting.active,
                          'actual realtime release hostility refresh required',
                        )
                      },
                    }
                  rememberOriginalNpcHostileGroup(hostility, observer, subject)
                  trace.recipientMemory = w.npcMemoryAfter
                },
                reactionPacket: unavailable('release recipient reaction packet'),
                reaction: unavailable('release recipient PC reaction'),
                adjustReaction: unavailable('release recipient PC reaction writer'),
                leaderInjuryResponse: unavailable('release recipient leader injury'),
                hasFollowers: unavailable('release recipient follower query'),
                random: unavailable('release recipient reaction RNG'),
                canAct: unavailable('release recipient action query'),
                speechCallbackEnabled: unavailable('release recipient speech callback'),
                speakLeaderInjury: unavailable('release recipient leader speech'),
                speakJilted: unavailable('release recipient jilt speech'),
                npcFlags,
                setNpcFlags: unavailable('release recipient jilt flags'),
                reactToThreat: (id, source) => sourceThreat(id, source, 'recipient'),
              },
              to,
              from,
              sourceType,
              quiet,
            )
            trace.recipientComplete = true
          },
          notifyPcCallback: id => {
            check(
              entity(id) === o.player && pcPolicy().damageCallback === null,
              'actual absent headless PC damage callback required',
            )
          },
          isCombatMode: id =>
            readOriginalCombatMode(id, { guard: body => draft.guard(body), intField: field }) !== 0,
          enterCombat: unavailable('release PC combat entry'),
          localTurnActorEnabled: () => pcPolicy().localTurnActorEnabled,
          stageLocalTurnActor: unavailable('release PC turn actor'),
          hasHeader8ZeroGoal: id => {
            check(entity(id) === o.player, 'actual PC common-goal query required')
            return pcGoal() !== undefined
          },
          isFirstGoalRootIdle: id => {
            check(entity(id) === o.player, 'actual PC idle query required')
            const goal = pcGoal()
            check(goal !== undefined, 'actual first PC common-goal required')
            return goal === 2 && originalCurrentAidAnimation(field(id, 1) >>> 0) === 0
          },
          autoAttack: id => {
            check(entity(id) === o.player, 'actual PC autoattack policy required')
            return pcPolicy().autoAttack
          },
          hasGoal19: unavailable('release PC goal19 query'),
          startAutoAttack: unavailable('release PC auto attack start'),
          distance: (first, second) => {
            const a = locationRead(read, entity(first)),
              b = locationRead(read, entity(second))
            return Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high))
          },
          nearbyNpcs: (center, radius) => {
            const who = entity(center),
              at = locationRead(read, who),
              owners = animationApply(attackNativeOwners, _self, [pair!.native]) as ReturnType<
                AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
              >,
              ground = owners.ground,
              before = animationApply(impactGroundRevision, ground, []),
              references = animationApply(impactReferenceRevision, o.references, []),
              ids: string[] = []
            for (let high = at.high - radius; high <= at.high + radius; high++)
              for (let low = at.low - radius; low <= at.low + radius; low++)
                for (const row of animationApply(impactGroundQuery, ground, [
                  { mapId: o.map.id!, location: [high, low] },
                  0x10000,
                  3,
                ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>) {
                  const member = animationApply(impactReferenceRow, o.references, [row.handle]) as ReturnType<
                    AuthorityRuntimeReferences['allocationRow']
                  >
                  check(
                    member?.actor &&
                      member.row.active &&
                      member.row.key === row.key &&
                      member.actor.base.type === 'Npc',
                    'actual release NPC alarm reference required',
                  )
                  ids.push(member.actor.sourcePath)
                  if (!known.has(member.actor.sourcePath)) known.set(member.actor.sourcePath, member.actor)
                  witnessRows.set(member.actor.sourcePath, member)
                }
            trace.nearby.push({ center: who.sourcePath, radius, ids: animationFreeze([...ids]) })
            const current = () => {
              check(
                animationApply(impactGroundRevision, ground, []) === before &&
                  animationApply(impactReferenceRevision, o.references, []) === references,
                'release alarm generation changed',
              )
            }
            current()
            draft.enlist({ preflightApply: current, apply() {}, rollback() {} })
            return animationFreeze(ids)
          },
          notifyNearbyNpc: (id, from, to, volume) => {
            samePair(from, to)
            trace.stage = '4A9F10'
            notifyOriginalNpcWitnessAlarm(
              {
                guard: body => draft.guard(body),
                npcFlags,
                leader: who => links(who).leaderId,
                isSleeping: who =>
                  originalCritterIsSleeping(entity(who), {
                    guard: body => draft.guard(body),
                    objectType: a => witnessField(a.sourcePath, 0x14f),
                    critterFlags: a => witnessField(a.sourcePath, 0xda),
                  }),
                wake: unavailable('4A9F10 witness wake'),
                protection,
                query4AF260: (a, b) => witnessPerception(a, b, 'sight', volume),
                query4AF470: (a, b, loudness) => witnessPerception(a, b, 'hearing', loudness),
                reactToThreat: (a, b) => sourceThreat(a, b),
                socialClass: who => witnessField(who, 0x128),
                critterFlags: who => witnessField(who, 0xda),
                currentState: witness.currentState,
                notifyFromObject: witness.notifyFromObject,
              },
              id,
              from,
              to,
              volume,
            )
          },
        }
        notifyOriginalCombatImpact(host, from, to, loudness, redirected ? 1 : 0)
      },
      resolver: OriginalAttackResolutionHost = {
        guard: body => draft.guard(body),
        objectType: id => {
          const type = field(id, 0x14f)
          return type === 16
            ? 'Npc'
            : type === 15
              ? 'Pc'
              : type === 5
                ? 'Weapon'
                : unavailable('release object type')()
        },
        random: (low, high) => {
          selected()
          check(draft.randomProfile() === 'original-lcg15-v1', 'actual release RNG required')
          return draft.random(low, high)
        },
        consumeAmmo: (weapon, from, count, all) => {
          check(
            entity(from) === actor && weapon === (packet?.weaponId ?? null) && count === 1 && all === false,
            'actual release ammunition operands required',
          )
          return (trace.ammoConsumed = consumeOriginalAmmo(
            {
              guard: body => draft.guard(body),
              objectType: id => (field(id, 0x14f) === 16 ? 'Npc' : 'Pc'),
              pcLeader: id => links(id).pcLeaderId,
              weaponAmmoType: id => (id === null ? 10000 : unavailable('release equipped ammunition type')()),
              weaponAmmoConsumption: unavailable('release ammunition consumption'),
              cachedAmmo: unavailable('release ammunition cache'),
              containerAmmo: unavailable('release ammunition inventory'),
              quantity: unavailable('release ammunition quantity'),
              multiplayerClient: unavailable('release ammunition client'),
              invokeInsert: unavailable('release ammunition insertion'),
              setQuantity: unavailable('release ammunition setter'),
              destroy: unavailable('release ammunition destruction'),
              createAmmo: unavailable('release ammunition creation'),
              transferCreated: unavailable('release ammunition transfer'),
              inventoryChanged: unavailable('release ammunition fanout'),
            },
            weapon,
            from!,
            count,
            all,
          ))
        },
        itemSound: (weapon, from, to, event) => {
          samePair(from, to)
          return (trace.soundId = originalAttackReleaseSound(item, weapon, event))
        },
        playSound: (sound, volume, id) => {
          check(
            entity(id) === actor && sound === trace.soundId && volume === 1,
            'actual release sound operands required',
          )
          const server = npcCaptureLive(pair!.server)
          check(
            server && pair!.readSoundPolicy(server, _self, pair!.actor) === 'server-muted-v1',
            'actual muted defender release audio required',
          )
          return -1
        },
        weaponMissileAid: unavailable('defender ranged missile'),
        weaponLoudness: id => (id === null ? 1 : unavailable('defender equipped loudness')()),
        notifyAttackLoudness: notification,
        itemAptitudeCriticalFailureChance: unavailable('defender weapon failure chance'),
        itemTargetInterferenceChance: unavailable('defender weapon interference'),
        itemMagicTechComplexity: id => field(id, 0x60),
        rangedBlocker: unavailable('defender ranged blocker'),
        sceneryLinkedObject: unavailable('defender scenery link'),
        redirectSceneryTarget: unavailable('defender scenery redirect'),
        handleInsufficientAmmo: unavailable('defender PC ammunition refusal'),
        handleNpcInsufficientAmmo: unavailable('defender ammunition refusal'),
        invokeAttackSkill: input => {
          samePair(input.userId, input.targetId)
          check(input.userId !== null, 'actual defender skill user required')
          return invokeSkill({ ...input, userId: input.userId, skill: readOriginalCombatSkillId(input.skill) })
        },
        invokeDodge: id => {
          check(entity(id) === target, 'actual defender Dodge recipient required')
          return invokeSkill({
            userId: id,
            targetId: null,
            weaponId: null,
            targetLocation: { low: 0, high: 0 },
            skill: 1,
            hitLocation: undefined,
            flags: 0,
            difficulty: 0,
          })
        },
        showDodge: id => {
          check(entity(id) === o.player && actor === o.target, 'actual counterattack Dodge pair required')
          const server = npcCaptureLive(pair!.server)
          check(server, 'actual counterattack Dodge Server required')
          server.stagePcDodgeAgainstNpc(_self, actor, draft)
        },
        trainingLevel: (id, skill) => {
          selected()
          check(entity(id) === o.player && skill === 1, 'actual controlled-PC Dodge training query required')
          return readAuthorityOriginalSourcePcDodge(_self._p_scope().owned.modifiers, o.player, draft).training
        },
        useFate: (id, kind) => {
          check(entity(id) === o.player, 'actual counterattack PC Fate recipient required')
          return performAuthorityOriginalSourcePcFate(_self._p_scope().owned.modifiers, o.player, kind, 'use', draft)
            .nativeReturn
        },
        processCriticalMiss: value => {
          selected()
          check(value === packet && !criticalMissResolved, 'actual once-only defender critical miss required')
          resolveOriginalCriticalMiss(critical, value)
          criticalMissResolved = true
        },
        processMelee: melee,
        processRanged: unavailable('defender ranged release'),
        notifyAttackEffects: (value, from, attachee, phase) => {
          selected()
          check(
            value === packet && entity(from) === actor && entity(attachee) === actor && phase === 1,
            'actual defender release-effects context required',
          )
          const result = startOriginalAttackWeaponEyeCandy(
            from,
            attachee,
            phase,
            {
              guard: body => draft.guard(body),
              objectType: id => field(id, 0x14f),
              equippedWeapon: (id, slot) => {
                check(entity(id) === actor && slot === 1004, 'actual defender weapon-effects wielder required')
                return equipped(id, slot)
              },
              basicPrototype: unavailable('defender release weapon-effects prototype'),
              currentAid: id => field(id, 1) >>> 0,
              artRotation: aid => (aid >>> 11) & 7,
              effect: unavailable('defender release weapon eye candy'),
              assertion: unavailable('defender release weapon-effects assertion'),
            },
            value,
          )
          trace.tail = { weaponEffect: result, tauntsPolicy: 'pending', hitFx: -1 }
        },
        processTaunts: value => {
          selected()
          check(
            value === packet && trace.tail && _self._p_impactPcPolicy.combatTaunts === false,
            'actual headless release taunt policy required',
          )
          trace.tail.tauntsPolicy = _self._p_impactPcPolicy.profile
        },
        hitFx: value => {
          selected()
          check(value === packet && trace.tail, 'actual defender hit-effects context required')
          return (trace.tail.hitFx = originalHitEffects(
            {
              guard: body => draft.guard(body),
              objectType: id => field(id, 0x14f),
              weaponEffect: (context, weapon, to, component) => {
                selected()
                check(
                  context === packet &&
                    to === recipient(context).sourcePath &&
                    component === 3 &&
                    weapon === null &&
                    read.targetWorn(1004) === null,
                  'actual unarmed defender hit effect required',
                )
                return 0
              },
              zeroDamageEffect: (id, context) => {
                selected()
                check(
                  context === packet && entity(id) === recipient(context),
                  'actual defender status-effect recipient required',
                )
                if (
                  (field(id, 0x14) & 0x1400400) !== 0 ||
                  ((entity(id) === o.player ? o.player.base.prototype : read.basicPrototype(entity(id))) ===
                    0x6ae9 &&
                    context.totalDamage === 0)
                )
                  return unavailable('counterattack active damage-status spell')()
              },
              damageEffect: (id, kind, unused, context) => {
                selected()
                check(
                  context === packet && entity(id) === recipient(context) && unused === 0,
                  'actual defender damage effect required',
                )
                originalDamageEffects(
                  {
                    guard: body => draft.guard(body),
                    processingMode: () => _self._p_attackProcessingGate.value,
                    intField: field,
                    controlledPc: () => o.player.sourcePath,
                    violenceFilter: () => _self._p_impactPcPolicy.violenceFilter,
                    allocate: request => _self._p_allocateDamageEffect(w, request, draft, selected),
                    statusEffects: (id, value) => {
                      selected()
                      check(
                        value === packet && entity(id) === recipient(value),
                        'actual defender status tail required',
                      )
                      if ((field(id, 0x14) & 0x1400400) !== 0)
                        return unavailable('counterattack active damage-status spell')()
                    },
                  },
                  id,
                  kind,
                  context,
                )
              },
            },
            value,
          ))
        },
      }
    const nativeReturn = releaseOriginalAttackFromFrame({
      guard: body => draft.guard(body),
      sourceId: () => actor!.sourcePath,
      targetId: () => target!.sourcePath,
      frameHitLocation: () => c.frame.hitLocation,
      targetFlags: id => field(id, 0x13),
      assertion: unavailable('defender release assertion'),
      debugBreak: unavailable('defender release debug break'),
      initializeContext: (from, to) => {
        samePair(from, to)
        check(!packet, 'single actual defender release context required')
        trace.stage = '4B2210'
        return (packet = initializeOriginalCombatContext(
          { targetLocation: undefined, difficulty: undefined },
          from,
          to,
          {
            guard: body => draft.guard(body),
            intField: field,
            selectWeapon: id => equipped(id, 1004),
            weaponSkill: id => originalAttackWeaponSkill(item, id),
            weaponRange: (id, from) => {
              check(entity(from) === actor, 'actual defender release range wielder required')
              return id === null ? 1 : unavailable('defender equipped range')()
            },
            location: id => locationRead(read, entity(id)),
            query45F9D0: (from, to) =>
              qualifiesOriginalBackstab(
                {
                  guard: body => draft.guard(body),
                  backstabLevel: id => {
                    check(entity(id) === actor, 'actual defender Backstab actor required')
                    const terms = readAuthorityResourceSourceCombatSkillTerms(o.resources, actor!, 4, draft)
                    check(
                      terms.packed === arrayRead(read, actor!, 0xdd, 4),
                      'actual Source Backstab packed word required',
                    )
                    return (trace.backstabLevel = originalSourceBackstabLevel(terms))
                  },
                  targetDetectsSource: unavailable('45EFF0 defender Backstab detection'),
                  selectWeapon: id => equipped(id, 1004),
                  itemAid: id => field(id, 0x5f),
                  artWeapon: unavailable('5044F0 Backstab weapon kind'),
                  backstabTraining: unavailable('4C60C0 Backstab training'),
                },
                from,
                to,
              ),
            query4AF260: unavailable('4AF260 Backstab sight'),
            query4AF470: unavailable('4AF470 Backstab hearing'),
          },
        ))
      },
      resolveContext: value => {
        check(value === packet, 'actual initialized defender release context required')
        trace.stage = '4B3170'
        return resolveOriginalAttack(resolver, value)
      },
    })
    const diagnostic = structuredClone({
        ...trace,
        context: packet ? { ...packet, damage: [...packet.damage] } : null,
        nativeReturn,
      }),
      freezeData = (value: any): any => {
        if (value && typeof value === 'object') {
          for (const key of Object.keys(value)) freezeData(value[key])
          animationFreeze(value)
        }
        return value
      }
    animationApply(animationWeakSet, _self._p_defenderReleaseReadings, [draft, freezeData(diagnostic)])
    return nativeReturn
  })
}
