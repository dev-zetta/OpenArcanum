import { type OriginalProjectileGoalContext } from '../OriginalProjectileGoalRun'
import { type OriginalProjectileMoveHost } from '../../combat/OriginalProjectileMove'
import { originalSpellLocationInDirection, originalSpellRotationBetween } from '../OriginalSpellGeometry'
import { originalSpellProjectileTraversal, type OriginalSpellAdmissionHost } from '../OriginalSpellAdmission'
import { runOriginalNpcImmediateAi, type OriginalNpcImmediateAiHost, type OriginalNpcAgendaContext, type OriginalNpcAgendaHandle } from '../OriginalNpcAgenda'
import { maintainOriginalNpcDefenderEquipment, type OriginalNpcDefenderEquipmentObservation } from '../OriginalNpcDefenderEquipment'
import { selectOriginalNpcTargetDecision, originalNpcTargetEligible, originalNpcTargetVisible, chooseOriginalNpcTargetAction } from '../OriginalNpcTargetDecision'
import { dispatchOriginalNpcAction, runOriginalNpcFightingAction, tryOriginalNpcTacticalThrow, originalNpcRawBasicSkill } from '../OriginalNpcActionDispatch'
import { prepareOriginalAttackGoalRequest, completeOriginalAttackGoalRequest, type OriginalAttackRequestPreparation } from '../../combat/OriginalAttackCallbacks'
import { tryOriginalNpcRecovery } from '../OriginalNpcRecovery'
import { findOriginalNpcRecoveryHealingItem, tryOriginalNpcRecoveryEmptySpellPool, readOriginalNpcRecoveryZeroPoison, readOriginalNpcRecoveryWornItem } from '../OriginalNpcRecoveryQueries'
import { readOriginalSpellActorState } from '../OriginalSpellActorState'
import { stageAuthorityProjectileMotionCombat } from '../AuthorityProjectileBirths'
import { readOriginalNpcThreatState } from '../../combat/OriginalNpcImpactReaction'
import { originalNpcHpPercentage } from '../OriginalNpcRecovery'
import { changeOriginalNpcCombatMode } from '../../combat/OriginalNpcCombatMode'
import { readOriginalNpcReactionActor, updateOriginalNpcReactionActor } from '../OriginalNpcReactionState'
import { updateOriginalNpcExperiencePool, planOriginalNpcExperienceCredit } from '../OriginalNpcExperience'
import { invokeAuthorityNpcCombatEvent, invokeAuthorityNpcTakingDamage } from '../AuthorityScripts'
import { prepareOriginalImpactDamage, type OriginalDamagePreparationHost } from '../../combat/OriginalDamagePreparation'
import { resolveOriginalCriticalHitEffects, originalConstitutionSavingThrow } from '../../combat/OriginalCriticalEffects'
import { applyAuthorityNativeNpcProjectileDamage } from '../AuthorityNativeNpcDamage'
import { originalDamageResistance } from '../../combat/OriginalDamageResistance'
import { ORIGINAL_DAMAGE_RESISTANCE_ORDER } from '../../../shared/character/OriginalCritterDamage'
import { foldOriginalResourceEffects } from '../../../shared/character/OriginalCritterResources'
import { runOriginalTakingDamageHook } from '../OriginalTakingDamage'
import { originalCritterIsDead, originalCritterIsUnconscious, originalCritterCanAct } from '../../../shared/scripting/OriginalCritterConditions'
import { readOriginalSocialCurrentInterlocutor, captureOriginalSocialCombatLinks, readOriginalSocialCombatLinks, disposeOriginalSocialPlanningLeader, stageOriginalSocialNpcImpactFlags, type OriginalSocialPlanningLeader } from '../OriginalConversationState'
import { assertOriginalSocialCatalog } from '../../dialogue/OriginalSocialCatalog'
import { readOriginalNpcImpactMemoryActor } from '../OriginalNpcImpactMemory'
import { initializeOriginalCombatContext, type OriginalCombatContextHost } from '../../combat/OriginalAttackAnimation'
import { readAuthorityResourceSourceSpecialFold } from '../AuthorityResources'
import { lookupOriginalActorSound } from '../OriginalActorSound'
import type { OriginalCombatContext } from '../../combat/OriginalCombatContext'
import { withAuthorityOriginalSourceAttackInputs, assertAuthorityOriginalSourceAttackInputsClosed, type AuthorityOriginalSourceAttackWornSlot, type AuthorityOriginalSourceAttackReadScope } from '../AuthorityOriginalSourceAttackInputs'
import { originalWeaponRange } from '../../combat/OriginalWeaponRange'
import { originalAttackWeaponSkill } from '../../combat/OriginalAttackItem'
import { processOriginalProjectileStep, type OriginalRangedAttackHost } from '../../combat/OriginalRangedAttack'
import { originalWeaponDamageRange, type OriginalWeaponDamageHost } from '../../combat/OriginalWeaponDamage'
import { originalItemAdjustedMagicValue } from '../../combat/OriginalArmorClass'
import { originalImpactSound } from '../../combat/OriginalImpactSound'
import { originalHitEffects } from '../../combat/OriginalHitEffects'
import { originalDamageEffects } from '../../combat/OriginalDamageEffects'
import { startOriginalAttackWeaponEyeCandy } from '../../combat/OriginalAttackWeaponEffects'
import { originalActorSceneryArtRotation } from '../OriginalActorScenery'
import { readOriginalWeaponEyeCandyEntry } from '../OriginalWeaponEyeCandyContent'
import { applyAuthoritySourcePcProjectileDamage } from '../AuthoritySourcePcScriptDamage'
import type { AuthorityServer } from '../AuthorityServer'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import { readAuthorityOriginalActorAnimationPriority, readAuthorityOriginalActorAnimationAttackConflict, readAuthorityOriginalActorAnimationHeader12Zero } from '../AuthorityOriginalActorAnimation'
import { readAuthorityOriginalNpcRouteEditorSpellFlags as projectileEditorSpellFlags, readAuthorityOriginalNpcRouteEditorPortalState as projectileEditorPortalState, assertAuthorityOriginalEditorBindings as assertEditor } from '../AuthorityEditorSpellAdmissionWorld'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import { initializeOriginalActorGoalData, patchOriginalAttackGoalTarget, patchOriginalAttackGoalSound, type OriginalInitializedActorGoalData } from '../OriginalActorGoalData'
import { readOriginalAttackGoalState } from '../OriginalAttackGoalRun'
import { types } from 'node:util'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import { readAuthorityResourceActor, readAuthorityResourceCollisionHitPoints, readAuthorityResourceSourceNpcResistanceSource, readAuthorityResourceSourceNpcConstitution, readAuthorityResourceSourceCombatSkillTerms } from '../AuthorityResources'
import type { AuthorityEntity, ItemEntity } from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import { NpcOwnerMap, animationApply, animationFreeze, animationReferenceHandle, animationReferenceResolve, check, npcAppend, npcCaptureLive, npcClear, npcOwnerDelete, npcOwnerEach, npcOwnerGet, npcOwnerSet, npcOwnerSize, type AnimationWork, type NpcAttackRegistrationObservation, type NpcAttackSubmission } from './support'
import { attackPresentationGroundRead, impactGroundQuery, impactGroundRevision, impactReferenceRevision, impactReferenceRow, readAuthorityOriginalSourceAttackTargetPcLeader } from '../AuthorityOriginalSpellWorld'
import type { CommittedProjectile } from './support'
import type { ProjectileSetup, ProjectileMotionLocals } from './methods-20'

export function stepProjectileCrossing(
  _self: AuthorityOriginalSpellWorld,
  w: AnimationWork,
  p: CommittedProjectile,
  draft: ScriptTransactionDraft,
  c: OriginalProjectileGoalContext,
  setup: ProjectileSetup,
  ml: ProjectileMotionLocals,
  request: Parameters<OriginalProjectileMoveHost['crossing']>[0],
): ReturnType<OriginalProjectileMoveHost['crossing']> {
  _self._p_activeProjectile(p)
  const { combat, grant, impactDiagnostic, inputRecipient, itemSkill, pose, previous, recipient, retire, scope, selected, unsupported, weaponEntity , moveWork } = setup
  const { at, current, entity, location, source , geometry } = ml
  current()
  const weapon = weaponEntity()
  const blocked =
      (name: string) =>
      (..._args: unknown[]): never =>
        unsupported('4B2870 ' + name, c),
    host = {
      guard: <T>(body: () => T) => draft.guard(body),
      projectileFlags: (id: string) => {
        source(id)
        return combat().flags
      },
      projectileDamageFlags: (id: string) => {
        source(id)
        return combat().damageFlags
      },
      projectileWeapon: (id: string) => {
        source(id)
        return combat().weaponId
      },
      projectileHitLocation: (id: string) => {
        source(id)
        return combat().hitLocation
      },
      location,
      objectType: (id: string | null) =>
        withAuthorityOriginalSourceAttackInputs(
          scope.pair.inputs,
          draft,
          s => {
            const target = scope.recipient,
              selected =
                weapon && id === weapon.sourcePath
                  ? weapon
                  : id === scope.pair.actor.sourcePath
                    ? scope.pair.actor
                    : id === target.sourcePath
                      ? target
                      : null
            check(selected, 'actual projectile combat object type required')
            const type = s.intField(selected, 0x14f)
            check(type === 5 || type === 15 || type === 16, 'actual retained weapon/critter type required')
            return type === 5 ? 'Weapon' : type === 15 ? 'Pc' : 'Npc'
          },
          inputRecipient(),
        ),
      weaponRange: (id: string | null, attacker: string | null) => {
        check(
          weapon && id === weapon.sourcePath && attacker === scope.pair.actor.sourcePath,
          'actual projectile weapon/range wielder required',
        )
        return withAuthorityOriginalSourceAttackInputs(scope.pair.inputs, draft, s =>
          originalWeaponRange({
            objectType: () => s.intField(weapon, 0x14f),
            field: key => s.intField(weapon, key),
            complexity: () => s.intField(weapon, 0x60),
            wearerType: () => s.intField(scope.pair.actor, 0x14f),
            aptitude: () => unsupported('465E30 projectile range aptitude', c),
          }),
        )
      },
    } as Partial<OriginalRangedAttackHost>
  //4407C0 owns a temporary ordered native list. The current Ground
  //bucket supplies every candidate, including the original target and
  //attacker;4B2870 reads death BEFORE excluding either identity.
  type CritterList = {
    nodes: readonly object[]
    groundRevision: number
    referenceRevision: object
    closed: boolean
  }
  type CritterNode = {
    list: object
    index: number
    row: ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>[number]
  }
  const lists = new NpcOwnerMap<object, CritterList>(),
    nodes = new NpcOwnerMap<object, CritterNode>(),
    listLookup = (list: object) => animationApply(npcOwnerGet, lists, [list]) as CritterList | undefined,
    nodeLookup = (node: object) => animationApply(npcOwnerGet, nodes, [node]) as CritterNode | undefined,
    queriesCurrent = () => _self._p_projectileContext(w, p, draft, c),
    listCurrent = (list: object) => {
      queriesCurrent()
      const state = listLookup(list)
      check(state && !state.closed, 'actual open projectile critter list required')
      check(
        animationApply(impactGroundRevision, scope.services.ground, []) === state.groundRevision &&
          animationApply(impactReferenceRevision, scope.options.references, []) === state.referenceRevision,
        'projectile critter query generation changed',
      )
      return state
    },
    nodeCurrent = (node: object) => {
      const entry = nodeLookup(node)
      check(entry, 'actual projectile critter node required')
      listCurrent(entry.list)
      return entry
    },
    critter = (row: ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>[number]) => {
      queriesCurrent()
      const member = animationApply(impactReferenceRow, scope.options.references, [row.handle]) as ReturnType<
          AuthorityRuntimeReferences['allocationRow']
        >,
        actor = member?.actor
      check(
        row.executable &&
          actor &&
          member.row.active &&
          member.row.key === row.key &&
          actor.map === scope.options.map &&
          (actor.base.type === 'Pc' || actor.base.type === 'Npc'),
        'actual live projectile critter allocation required',
      )
      return actor
    }
  host.openCritters = (at, mask) => {
    queriesCurrent()
    check(
      mask === 0x18000 && Number.isInteger(at.high) && Number.isInteger(at.low),
      'actual projectile critter tile/mask required',
    )
    const groundRevision = animationApply(impactGroundRevision, scope.services.ground, []) as number,
      referenceRevision = animationApply(impactReferenceRevision, scope.options.references, []) as object,
      rows = animationApply(impactGroundQuery, scope.services.ground, [
        { mapId: scope.options.map.id!, location: [at.high, at.low] },
        mask,
        3,
      ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
    check(rows.length <= 4096, 'projectile critter list exceeds the admitted actor bound')
    const list = animationFreeze({}),
      entries: object[] = []
    for (let index = 0; index < rows.length; index++) {
      const node = animationFreeze({})
      animationApply(npcOwnerSet, nodes, [node, { list, index, row: rows[index]! }])
      npcAppend(entries, node)
    }
    animationApply(npcOwnerSet, lists, [
      list,
      { nodes: animationFreeze(entries), groundRevision, referenceRevision, closed: false },
    ])
    listCurrent(list)
    const retained = () => {
      check(
        _self._p_scope().options === scope.options &&
          _self._p_sourceAttack === scope.pair &&
          animationApply(impactGroundRevision, scope.services.ground, []) === groundRevision &&
          animationApply(impactReferenceRevision, scope.options.references, []) === referenceRevision,
        'consumed projectile critter query changed',
      )
    }
    draft.enlist({ preflightApply: retained, apply() {}, rollback() {} })
    return list
  }
  host.firstCritter = list => listCurrent(list).nodes[0] ?? null
  host.critterObject = node => {
    const entry = nodeCurrent(node)
    return critter(entry.row).sourcePath
  }
  host.nextCritter = node => {
    const entry = nodeCurrent(node)
    return listCurrent(entry.list).nodes[entry.index + 1] ?? null
  }
  host.closeCritters = list => {
    listCurrent(list).closed = true
  }
  host.traversalRotation = (from, to) => {
    current()
    return originalSpellRotationBetween(from, to)
  }
  host.projectileTraversal = (id, at, rotation, flags) => {
    source(id)
    check(flags === 0xd, 'actual4B2870 traversal flagsD required')
    const actual = location(id),
      next = request.nextLocation
    check(
      at.low === actual.low &&
        at.high === actual.high &&
        rotation === originalSpellRotationBetween(actual, next),
      'actual projectile crossing LOCATION/direction required',
    )
    const admission = scope.options.admission
    check(
      admission instanceof AuthorityEditorSpellAdmissionWorld,
      'actual projectile Editor Source owner required',
    )
    assertEditor(
      admission,
      scope.options.manager,
      scope.options.map,
      scope.options.player,
      scope.options.scripts,
      scope.options.resources,
    )
    type Row = ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>[number]
    const queries = new NpcOwnerMap<object, readonly Row[]>(),
      reached = new NpcOwnerMap<Row, true>(),
      checks: (() => void)[] = [],
      groundRevision = animationApply(impactGroundRevision, scope.services.ground, []) as number,
      referenceRevision = animationApply(impactReferenceRevision, scope.options.references, []) as object,
      prefix = () => {
        check(
          _self._p_scope().options === scope.options &&
            _self._p_sourceAttack === scope.pair &&
            animationApply(impactGroundRevision, scope.services.ground, []) === groundRevision &&
            animationApply(impactReferenceRevision, scope.options.references, []) === referenceRevision,
          'projectile traversal world or query generation changed',
        )
      },
      rowUnchanged = (row: Row) => {
        prefix()
        const now = animationApply(attackPresentationGroundRead, scope.services.ground, [row.handle]) as Row
        check(
          now.key === row.key &&
            now.incarnation === row.incarnation &&
            now.executable === row.executable &&
            now.pose.mapId === row.pose.mapId &&
            now.pose.location[0] === row.pose.location[0] &&
            now.pose.location[1] === row.pose.location[1] &&
            now.facts === row.facts,
          'consumed projectile traversal row changed',
        )
      },
      row = (value: Row) => {
        current()
        check(
          animationApply(npcOwnerGet, reached, [value]) === true,
          'actual queried projectile traversal row required',
        )
        rowUnchanged(value)
        return value
      },
      actor = (value: Row) => {
        row(value)
        const member = animationApply(impactReferenceRow, scope.options.references, [
          value.handle,
        ]) as ReturnType<AuthorityRuntimeReferences['allocationRow']>
        check(
          value.executable &&
            member?.row.active &&
            member.row.key === value.key &&
            member.actor &&
            member.actor.map === scope.options.map,
          'reached traversal fact requires its live Source allocation',
        )
        return member.actor
      },
      close = () => {
        prefix()
        for (const verify of checks) verify()
        check(
          (animationApply(npcOwnerSize, queries, []) as number) === 0,
          'projectile traversal leaked an acquired query',
        )
      }
    const traversal: OriginalSpellAdmissionHost<Row, object> = {
      sameActor: (a, b) => a.handle.low === b.handle.low && a.handle.high === b.handle.high,
      objectType: value => row(value).facts.type,
      objectFlags: value => row(value).facts.baseFlags,
      currentArt: value => {
        const r = row(value),
          aid = r.facts.currentArtId
        check(
          aid !== null &&
            ((r.facts.type === 0 && aid >>> 28 === 1) || (r.facts.type === 1 && aid >>> 28 === 3)),
          'actual traversal Wall/Portal current ART required',
        )
        return aid
      },
      spellFlags: value => {
        actor(value)
        const read = () => projectileEditorSpellFlags(admission, value.handle),
          result = read()
        npcAppend(checks, () => {
          rowUnchanged(value)
          check(read() === result, 'consumed projectile Wall Spell flags changed')
        })
        return result
      },
      portalOpen: value => {
        actor(value)
        const read = () => {
            const state = projectileEditorPortalState(admission, value.handle)
            check(state.rawId === value.facts.currentArtId, 'traversal Portal controller/current ART differs')
            return state.open
          },
          result = read()
        npcAppend(checks, () => {
          rowUnchanged(value)
          check(read() === result, 'consumed projectile Portal state changed')
        })
        return result
      },
      isDead: value => {
        const target = actor(value),
          result = originalCritterIsDead(
            readAuthorityResourceCollisionHitPoints(scope.options.resources, target, draft),
          )
        npcAppend(checks, () => rowUnchanged(value))
        return result
      },
      artRotation: aid => (aid >>> 11) & 7,
      wallPiece: aid => (aid >>> 14) & 63,
      portalDamage: aid => aid & 0x200,
      locationInDirection: (from, direction) => originalSpellLocationInDirection(from, direction, geometry),
      queryLocation: (from, mask) => {
        current()
        prefix()
        const rows = animationApply(impactGroundQuery, scope.services.ground, [
          { mapId: scope.options.map.id!, location: [from.high, from.low] },
          mask,
          3,
        ]) as readonly Row[]
        check(rows.length <= 4096, 'projectile traversal bucket exceeds the admitted bound')
        for (const value of rows) {
          animationApply(npcOwnerSet, reached, [value, true])
          npcAppend(checks, () => rowUnchanged(value))
        }
        const token = animationFreeze({})
        animationApply(npcOwnerSet, queries, [token, rows])
        return token
      },
      handles: token => {
        current()
        const rows = animationApply(npcOwnerGet, queries, [token]) as readonly Row[] | undefined
        check(rows, 'actual open projectile traversal query required')
        return rows
      },
      cleanupQuery: token => {
        current()
        check(
          animationApply(npcOwnerDelete, queries, [token]),
          'foreign or released projectile traversal query',
        )
      },
      objectLocation: () => unsupported('unused traversal object LOCATION', c),
      objectOffsetX: () => unsupported('unused traversal object offsetX', c),
      objectOffsetY: () => unsupported('unused traversal object offsetY', c),
      inventoryOwner: () => unsupported('unused traversal inventory owner', c),
      pathMakeStraight: () => unsupported('unused traversal path', c),
      locationXY: () => unsupported('unused traversal projection', c),
      locationAt: () => unsupported('unused traversal unprojection', c),
      rotationBetween: () => unsupported('unused traversal ray direction', c),
    }
    let result: ReturnType<typeof originalSpellProjectileTraversal<Row, object>> | undefined,
      failed = false,
      fault: unknown
    try {
      result = originalSpellProjectileTraversal({ location: at, rotation, flags }, traversal)
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      close()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Projectile traversal and close failed')
      throw error
    } finally {
      npcClear(queries)
      npcClear(reached)
    }
    if (failed) throw fault
    check(result, 'actual projectile traversal result required')
    draft.enlist({ preflightApply: close, apply() {}, rollback() {} })
    if (result.blocker === null) return null
    const blocker = result.blocker,
      member = animationApply(impactReferenceRow, scope.options.references, [blocker.handle]) as ReturnType<
        AuthorityRuntimeReferences['allocationRow']
      >
    check(
      blocker.executable && member?.row.active && member.row.key === blocker.key && member.actor,
      'projectile obstacle impact requires its live object owner',
    )
    return member.actor.sourcePath
  }
  host.isDead = id => {
    queriesCurrent()
    let actor: AuthorityEntity | undefined
    animationApply(npcOwnerEach, nodes, [
      (entry: CritterNode) => {
        if (!actor && !listLookup(entry.list)!.closed) {
          const current = critter(entry.row)
          if (current.sourcePath === id) actor = current
        }
      },
    ])
    check(actor, 'actual selected projectile critter required')
    return originalCritterIsDead(readAuthorityResourceCollisionHitPoints(scope.options.resources, actor, draft))
  }
  host.setProjectileFlags = (id, value) => {
    source(id)
    stageAuthorityProjectileMotionCombat(scope.owner, _self, grant, draft, 'flagsCombat', value)
    moveWork.changed = true
  }
  host.weaponSkill = itemSkill
  host.initializeImpact = (attacker, target) => {
    const impactTarget = recipient()
    check(
      attacker === scope.pair.actor.sourcePath && target === impactTarget.sourcePath,
      'actual retained Source impact pair required',
    )
    return withAuthorityOriginalSourceAttackInputs(
      scope.pair.inputs,
      draft,
      read => {
        const known = new Map<string, AuthorityEntity>([
          [scope.pair.actor.sourcePath, scope.pair.actor],
          [impactTarget.sourcePath, impactTarget],
        ])
        if (weapon) known.set(weapon.sourcePath, weapon)
        const operand = (id: string | null) => {
            check(id !== null && known.has(id), 'actual impact initialization object required')
            return known.get(id)!
          },
          field = (id: string | null, key: number) => read.intField(operand(id), key),
          skill = (id: string | null) =>
            originalAttackWeaponSkill({ guard: body => draft.guard(body), intField: field }, id),
          range = (id: string | null, sourceId: string | null) => {
            check(sourceId === attacker, 'actual impact range actor required')
            if (id === null) return 1
            const item = operand(id)
            return originalWeaponRange({
              objectType: () => read.intField(item, 0x14f),
              field: key => read.intField(item, key),
              complexity: () => read.intField(item, 0x60),
              wearerType: () => read.intField(scope.pair.actor, 0x14f),
              aptitude: () => unsupported('impact weapon range aptitude', c),
            })
          },
          initializer: OriginalCombatContextHost = {
            guard: body => draft.guard(body),
            intField: field,
            location,
            selectWeapon: id => {
              check(id === attacker, 'actual impact weapon selector actor required')
              const current = read.worn(1004)
              if (current) known.set(current.sourcePath, current)
              return current?.sourcePath ?? null
            },
            weaponSkill: skill,
            weaponRange: range,
            query45F9D0: () => unsupported('impact stealth query', c),
            query4AF260: () => unsupported('impact sneak query', c),
            query4AF470: () => unsupported('impact concealment query', c),
          }
        const context = initializeOriginalCombatContext(
          { targetLocation: undefined, difficulty: undefined },
          attacker,
          target,
          initializer,
        )
        check(!moveWork.impact, 'one active retained projectile impact required')
        moveWork.impact = { context, weapon, applying: false }
        return context
      },
      inputRecipient(),
    )
  }
  host.retireProjectile = (id, attacker, originalTarget, impact, final) => {
    source(id)
    check(final === true, 'actual crossing retirement literal required')
    retire(attacker, originalTarget, impact, final)
  }
  const combatField = (id: string | null, field: 0xda | 0xdb | 0x14) =>
    withAuthorityOriginalSourceAttackInputs(
      scope.pair.inputs,
      draft,
      s => {
        const target = scope.recipient,
          who = id === scope.pair.actor.sourcePath ? scope.pair.actor : id === target.sourcePath ? target : null
        check(who, 'actual retained impact critter field required')
        return s.intField(who, field)
      },
      inputRecipient(),
    )
  host.critterFlags = id => combatField(id, 0xda)
  host.critterFlags2 = id => combatField(id, 0xdb)
  host.spellFlags = id => combatField(id, 0x14)
  host.weaponDamage = (weaponId, attackerId, channel, skill, scaleMask) => {
    _self._p_projectileContext(w, p, draft, c)
    check(
      weapon && weaponId === weapon.sourcePath && attackerId === scope.pair.actor.sourcePath,
      'actual retained Source damage weapon and wielder required',
    )
    return withAuthorityOriginalSourceAttackInputs(scope.pair.inputs, draft, read => {
      const item = (id: string) => {
          check(id === weapon.sourcePath, 'actual retained damage item required')
          return weapon
        },
        damage: OriginalWeaponDamageHost = {
          guard: body => draft.guard(body),
          intField: (id, key) => read.intField(item(id), key),
          intArrayField: (id, key, index) => read.intArrayField(item(id), key, index),
          damageBonus: () => unsupported('465F70 effective melee damage bonus', c),
          meleeDamagePercent: () => unsupported('465F70 melee damage percentage', c),
          worn: () => unsupported('465F70 unarmed gloves', c),
          hasNaturalAttacks: () => unsupported('465F70 natural attack selection', c),
          naturalAttackDamage: () => unsupported('465F70 natural attack array', c),
          effectiveItemWeight: () => unsupported('462330 effective throwing weight', c),
          adjustedMagicValue: (id, attacker, value) => {
            check(attacker === attackerId, 'actual damage magic wearer required')
            const entity = item(id)
            return originalItemAdjustedMagicValue(
              {
                complexity: () => read.intField(entity, 0x60),
                wearerType: () => read.intField(scope.pair.actor, 0x14f),
                aptitude: () => unsupported('465F70 damage aptitude', c),
              },
              value,
            )
          },
        }
      return originalWeaponDamageRange(damage, weaponId, attackerId, channel, skill, scaleMask)
    })
  }
  host.random = (minimum, maximum) => {
    _self._p_projectileContext(w, p, draft, c)
    check(draft.randomProfile() === 'original-lcg15-v1', 'actual native damage RNG profile required')
    return draft.random(minimum, maximum)
  }
  host.applyDamage = impact => {
    _self._p_projectileContext(w, p, draft, c)
    const operation = moveWork.impact,
      server = npcCaptureLive(scope.pair.server)
    check(
      operation && operation.context === impact && !operation.applying && server,
      'actual initialized projectile impact required',
    )
    if (recipient() !== scope.options.player) {
      const target = recipient()
      check(
        target === scope.options.target && target !== scope.pair.actor,
        'actual separately declared NPC damage target required',
      )
      const finishNpcHitTails = (read: AuthorityOriginalSourceAttackReadScope) => {
        _self._p_projectileContext(w, p, draft, c)
        check(
          operation.applying && operation.context === impact && read.target() === target,
          'actual NPC hit tail Source invocation required',
        )
        const emptyItemSpells = (item: ItemEntity) =>
          check(
            read.intField(item, 100) === 10000,
            '4CB830 NPC equipped item spells require their current spell owner',
          )
        if ((impact.flags & 0x40000) !== 0 && operation.weapon) {
          const item = operation.weapon
          originalWeaponRange({
            objectType: () => read.intField(item, 0x14f),
            field: key => read.intField(item, key),
            complexity: () => read.intField(item, 0x60),
            wearerType: () => read.intField(scope.pair.actor, 0x14f),
            aptitude: () => unsupported('4CBAD0 NPC weapon range aptitude', c),
          })
        }
        check(
          read.intField(target, 0x14f) === 16 && read.intField(scope.pair.actor, 0x14f) === 16,
          'actual NPC hit tail pair required',
        )
        for (let slot = 1000; slot <= 1008; slot++) {
          const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
          if (item) emptyItemSpells(item)
        }
        for (let slot = 1000; slot <= 1008; slot++) {
          const item = read.worn(slot as AuthorityOriginalSourceAttackWornSlot)
          if (item) {
            emptyItemSpells(item)
            emptyItemSpells(item)
            if ((impact.flags & 0x40000) !== 0 && item === operation.weapon) emptyItemSpells(item)
          }
        }
        if ((impact.flags & 0x10000) !== 0 && (impact.damageFlags & 0x200000) !== 0 && impact.skill === 2)
          unsupported('4B5580 NPC melee durability', c)
      }
      operation.applying = true
      try {
        const deferredResult = withAuthorityOriginalSourceAttackInputs(
          scope.pair.inputs,
          draft,
          read => {
            const known = new Map<string, AuthorityEntity>([
              [scope.pair.actor.sourcePath, scope.pair.actor],
              [target.sourcePath, target],
            ])
            if (operation.weapon) known.set(operation.weapon.sourcePath, operation.weapon)
            const entity = (id: string | null) => {
                check(id !== null && known.has(id), 'actual NPC damage operand required')
                return known.get(id)!
              },
              queries: { type: number; value: number }[] = [],
              host: OriginalDamagePreparationHost = {
                guard: body => draft.guard(body),
                processingAllowed: () => {
                  _self._p_projectileContext(w, p, draft, c)
                  check(
                    _self._p_attackRangedEnvironment.multiplayerFlags === 0,
                    'actual authoritative damage environment required',
                  )
                  return true
                },
                forwardDamage: () => unsupported('4B5520 legacy damage forwarding', c),
                multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                intField: (id, key) => read.intField(entity(id), key),
                takingDamage: () =>
                  runOriginalTakingDamageHook(scope.options.scripts.engine, draft, () => {
                    check(!_self._p_npcDamageInvocation, 'nonreentrant NPC damage script claim required')
                    const invocation = {
                      work: w,
                      projectile: p,
                      actor: target,
                      source: scope.pair.actor,
                      draft,
                      context: impact,
                    }
                    _self._p_npcDamageInvocation = invocation
                    try {
                      return invokeAuthorityNpcTakingDamage(scope.options.scripts, _self, draft)
                    } finally {
                      _self._p_npcDamageInvocation = null
                    }
                  }),
                criticalEffects: packet => {
                  _self._p_projectileContext(w, p, draft, c)
                  check(
                    packet === impact && operation.applying && read.target() === target,
                    'actual NPC critical impact invocation required',
                  )
                  resolveOriginalCriticalHitEffects(
                    {
                      guard: body => draft.guard(body),
                      multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                      intField: (id, key) => read.intField(entity(id), key),
                      location,
                      adjustedMagicValue: (id, attacker, value) => {
                        check(entity(attacker) === scope.pair.actor, 'actual critical weapon wielder required')
                        const item = entity(id)
                        return originalItemAdjustedMagicValue(
                          {
                            complexity: () => read.intField(item, 0x60),
                            wearerType: () => read.intField(scope.pair.actor, 0x14f),
                            aptitude: () => unsupported('4B5F40 NPC critical magic aptitude', c),
                          },
                          value,
                        )
                      },
                      foldSpecial: (id, special, value) =>
                        readAuthorityResourceSourceSpecialFold(
                          scope.options.resources,
                          entity(id),
                          special,
                          value,
                          draft,
                        ).value,
                      random: (minimum, maximum) => {
                        check(
                          draft.randomProfile() === 'original-lcg15-v1',
                          'actual saved NPC critical RNG required',
                        )
                        return draft.random(minimum, maximum)
                      },
                      weaponVisualEffectId: id =>
                        id === null
                          ? 10000
                          : read.intField(entity(id), 0x14f) === 5
                            ? read.intField(entity(id), 0x7d)
                            : 10000,
                      worn: (id, slot) => {
                        const who = entity(id)
                        check(
                          who === target || who === scope.pair.actor,
                          'actual NPC critical equipment owner required',
                        )
                        const item = who === target ? read.targetWorn(slot) : read.worn(slot)
                        if (item) known.set(item.sourcePath, item)
                        return item?.sourcePath ?? null
                      },
                      savingThrow: (id, stat, modifier) => {
                        check(
                          entity(id) === target && stat === 2,
                          'actual NPC critical Constitution recipient required',
                        )
                        return originalConstitutionSavingThrow(
                          {
                            guard: body => draft.guard(body),
                            currentConstitution: () =>
                              readAuthorityResourceSourceNpcConstitution(
                                scope.options.resources,
                                target,
                                draft,
                              ),
                            maximumConstitution: () => {
                              const race = read.intArrayField(target, 0xdc, 27)
                              return race === 1 || race === 6 ? 21 : race === 10 ? 22 : 20
                            },
                            minimumConstitution: () => 1,
                            random: (minimum, maximum) => {
                              check(
                                draft.randomProfile() === 'original-lcg15-v1',
                                'actual saved NPC Constitution RNG required',
                              )
                              return draft.random(minimum, maximum)
                            },
                          },
                          modifier,
                        )
                      },
                      effectCount: () => unsupported('4B5F40 NPC critical effect50 count', c),
                    },
                    packet,
                  )
                },
                resolveResistance: packet => {
                  check(packet === impact, 'actual mutable NPC impact required')
                  const damageFlags = packet.damageFlags >>> 0,
                    weapon = operation.weapon
                  if (
                    (damageFlags & 0x1000000) !== 0 ||
                    (weapon && read.intField(weapon, 0x14f) === 5 && (read.intField(weapon, 0x70) & 0x80) !== 0)
                  )
                    return
                  for (let index = 0; index < 5; index++) {
                    const kind = ORIGINAL_DAMAGE_RESISTANCE_ORDER[index]!
                    const terms = () =>
                        readAuthorityResourceSourceNpcResistanceSource(
                          scope.options.resources,
                          target,
                          kind,
                          draft,
                        ),
                      resistance = originalDamageResistance(
                        {
                          guard: body => draft.guard(body),
                          intField: (id, key) => read.intField(entity(id), key),
                          intArrayField: (id, key, index) =>
                            id === target.sourcePath
                              ? (check(key === 0x1f && index === kind, 'actual NPC resistance cell required'),
                                terms().base)
                              : read.intArrayField(entity(id), key, index),
                          worn: (id, slot) => {
                            check(id === target.sourcePath, 'actual NPC resistance wearer required')
                            const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
                            if (item) known.set(item.sourcePath, item)
                            return item?.sourcePath ?? null
                          },
                          armorMagicAllowed: () => unsupported('464370 NPC restricted armor magic', c),
                          adjustedMagicValue: (id, wearer, value) => {
                            check(wearer === target.sourcePath, 'actual NPC armor wearer required')
                            const item = entity(id)
                            return originalItemAdjustedMagicValue(
                              {
                                complexity: () => read.intField(item, 0x60),
                                wearerType: () => read.intField(target, 0x14f),
                                aptitude: () => unsupported('461590 NPC armor aptitude', c),
                              },
                              value,
                            )
                          },
                          constitution: () =>
                            readAuthorityResourceSourceNpcConstitution(scope.options.resources, target, draft),
                          foldResistance: (id, index, value) => {
                            check(
                              id === target.sourcePath && index === kind,
                              'actual NPC resistance fold required',
                            )
                            return foldOriginalResourceEffects(value, index, terms().effects)
                          },
                        },
                        target.sourcePath,
                        kind,
                      )
                    npcAppend(queries, animationFreeze({ type: kind, value: resistance }))
                    // 4B6860 writes each channel before querying the next;
                    // retain this order even when a later getter faults.
                    const scale = index === 4 ? Math.trunc(Math.imul(resistance, 3) / 4) : resistance
                    if (scale > 0)
                      packet.damage[index] =
                        (packet.damage[index]! - Math.trunc(Math.imul(packet.damage[index]!, scale) / 100)) | 0
                  }
                },
                attackerIsPc: id => read.intField(entity(id), 0x14f) === 15,
                difficulty: () => unsupported('404590 PC difficulty policy', c),
                currentHp: id => read.resources(entity(id)).hitPoints,
              }
            const prepared = prepareOriginalImpactDamage(host, impact)
            if (prepared.status === 'ignored') return
            let applied: ReturnType<typeof applyAuthorityNativeNpcProjectileDamage> | undefined,
              experience: unknown
            try {
              check((impact.flags & 0x80000) === 0, '4B6930 special NPC damage requires its native owner')
              if (read.resources(target).life === 'dead') return
              // Severity bits8/10/20 have already changed totalDamage in
              //4B4390. Every physical status/item bit still needs its owner.
              check(
                (prepared.effectFlags & ~0x38) === 0,
                '4B4390 NPC special status/item effects require their actual owners; flags=' +
                  prepared.effectFlags,
              )
              // Native45DDA0 also chooses the presentation audience before
              // status effects. The server's finite presentation is muted.
              readAuthorityOriginalSourceAttackTargetPcLeader(_self, scope.pair.native, target, draft)
              const critterFlags = read.intField(target, 0xda),
                wielded = read.targetWorn(1004)
              if (wielded) read.intField(wielded, 0x13)
              check(
                !(prepared.totalDamage > 0 && (read.intField(target, 0x14) & 0x40000) !== 0),
                '459A20 Mirror Image removal requires its actual spell owner',
              )
              const routes = require('../AuthorityServer') as typeof import('../AuthorityServer'),
                coordinator = routes.readAuthorityNativeNpcDamageCoordinator(server, _self, target)
              check(
                !_self._p_npcDamageApplicationInvocation,
                'nonreentrant Native defender resource claim required',
              )
              _self._p_npcDamageApplicationInvocation = {
                work: w,
                projectile: p,
                draft,
                context: impact,
                prepared,
                coordinator,
                critterFlags,
                read,
                afterSetters: application => {
                  if (impact.field30Id !== null && (prepared.initialSpellFlags & 0x10000) === 0) {
                    const pool = read.intField(target, 0x11e)
                    if (pool > 0) {
                      const credit = planOriginalNpcExperienceCredit(
                        pool,
                        prepared.totalDamage,
                        application.after.maxHitPoints,
                        read.intField(target, 0x11d),
                      )
                      _self._p_projectileContext(w, p, draft, c)
                      check(
                        _self._p_npcExperience === w.npcExperienceBefore,
                        'NPC experience candidate prefix changed',
                      )
                      w.npcExperienceAfter = updateOriginalNpcExperiencePool(
                        w.npcExperienceAfter,
                        target.sourcePath,
                        credit.after,
                      )
                      check(
                        read.intField(target, 0x11e) === credit.after,
                        'NPC experience getter did not observe its same-draft write',
                      )
                      experience = animationFreeze({ ...credit, state: w.npcExperienceAfter })
                      if (read.intField(entity(impact.field30Id), 0x14f) === 15)
                        unsupported('45F110 PC experience credit and progression', c)
                    }
                  }
                },
              }
              try {
                applied = applyAuthorityNativeNpcProjectileDamage(
                  coordinator,
                  _self,
                  scope.pair.native,
                  impact,
                  prepared,
                  draft,
                )
              } finally {
                _self._p_npcDamageApplicationInvocation = null
              }
              if (applied.after.life === 'dead') {
                finishNpcHitTails(read)
                return
              }
              const aiOwner = _self._p_actorAnimation
              check(
                aiOwner && !_self._p_npcImmediateAiInputs && !_self._p_npcImpactFacing,
                'actual nonreentrant defender AI input owner required',
              )
              const decisionTrace: {
                  eligible: { target: string | null; accepted: boolean }[]
                  packets: number[]
                  draws: { minimum: number; maximum: number; value: number }[]
                  spellCategories: number[]
                  mode: Readonly<{ mode: number; soundId: number | null }> | null
                  completed: boolean
                } = { eligible: [], packets: [], draws: [], spellCategories: [], mode: null, completed: false },
                dispatchTrace: {
                  entered: boolean
                  fighting: boolean
                  packets: number[]
                  distance: string | null
                  draws: { minimum: number; maximum: number; value: number }[]
                  throwingInvestment: number | null
                  tacticalFlags: Readonly<{ before: number; after: number }> | null
                  request: Readonly<{
                    weaponId: string | null
                    cost: number | null
                    canStart: number | null
                    goalType: number | null
                    constructed: boolean
                    targetWritten: boolean
                    conflict: number | null
                    blockerBypass: boolean | null
                    prepared: boolean
                    readClosed: boolean
                    interrupted: number | null
                    goalSound: number | null
                    registration: NpcAttackRegistrationObservation | null
                    encumbrance: number | null
                    running: boolean
                    completed: boolean
                  }> | null
                  completed: boolean
                } = {
                  entered: false,
                  fighting: false,
                  packets: [],
                  distance: null,
                  draws: [],
                  throwingInvestment: null,
                  tacticalFlags: null,
                  request: null,
                  completed: false,
                },
                aiInputs = { owner: aiOwner, actor: target, draft, read, work: w, projectile: p },
                trace: {
                  stage: string
                  priority: number | null
                  context: OriginalNpcAgendaContext | null
                  recovered: boolean | null
                  equipment: OriginalNpcDefenderEquipmentObservation | null
                  equipmentFlags: Readonly<{ before: number; after: number }> | null
                  targetDecision: typeof decisionTrace
                  dispatch: typeof dispatchTrace
                } = {
                  stage: 'entry',
                  priority: null,
                  context: null,
                  recovered: null,
                  equipment: null,
                  equipmentFlags: null,
                  targetDecision: decisionTrace,
                  dispatch: dispatchTrace,
                }
              _self._p_npcImmediateAiInputs = aiInputs
              type RequestObservation = NonNullable<typeof dispatchTrace.request>
              const deferred: {
                request?: {
                  records: WeakMap<object, { data: OriginalInitializedActorGoalData; targetWritten: boolean }>
                  preparation: Extract<OriginalAttackRequestPreparation, { kind: 'interrupt' }>
                  observed: { -readonly [K in keyof RequestObservation]: RequestObservation[K] }
                }
              } = {}
              let party: {
                  cap: OriginalSocialPlanningLeader
                  open: boolean
                  retired: boolean
                  close: () => void
                } | null = null,
                maintenance: 'all' | 'weapon' | null = null
              const live = () => {
                  _self._p_projectileContext(w, p, draft, c)
                  check(
                    _self._p_npcImmediateAiInputs === aiInputs &&
                      operation.applying &&
                      operation.context === impact,
                    'actual active defender immediate AI operation required',
                  )
                },
                missing = (name: string): never => {
                  trace.stage = name
                  return unsupported(name, c)
                },
                selected = (value: OriginalNpcAgendaHandle | null) => {
                  live()
                  const actual = animationApply(animationReferenceHandle, scope.options.references, [target])
                  check(
                    value && actual && value.low === actual.low && value.high === actual.high,
                    'actual defender recovery target required',
                  )
                  return target
                },
                nativeHandle = (id: string | null): OriginalNpcAgendaHandle | null => {
                  if (id === null) return null
                  const actor =
                    id === target.sourcePath
                      ? target
                      : id === scope.pair.actor.sourcePath
                        ? scope.pair.actor
                        : id === scope.options.player.id || id === scope.options.player.sourcePath
                          ? scope.options.player
                          : null
                  check(actor, 'immediate AI object requires its actual Source owner')
                  const value = animationApply(animationReferenceHandle, scope.options.references, [actor])
                  check(value, 'actual immediate AI Reference required')
                  return animationFreeze({ ...value })
                },
                links = () => {
                  live()
                  if (!party) {
                    const social = scope.options.social,
                      cap = captureOriginalSocialCombatLinks(
                        social,
                        {
                          map: scope.options.map,
                          player: scope.options.player,
                          catalog: scope.options.catalog,
                          engine: scope.options.scripts.engine,
                        },
                        draft,
                        target.sourcePath,
                      ),
                      held = {
                        cap,
                        open: true,
                        retired: false,
                        close: () => {
                          if (held.open) {
                            held.open = false
                            disposeOriginalSocialPlanningLeader(social, cap)
                          }
                        },
                      }
                    party = held
                    try {
                      draft.enlist({
                        preflightApply: () => {
                          if (held.retired) return
                          check(held.open, 'defender AI party view expired')
                          readOriginalSocialCombatLinks(social, cap, draft)
                        },
                        apply() {},
                        rollback: held.close,
                        publish: held.close,
                        discard: held.close,
                      })
                    } catch (error) {
                      held.close()
                      throw error
                    }
                  }
                  return readOriginalSocialCombatLinks(scope.options.social, party.cap, draft)
                },
                sleeping = () => {
                  live()
                  return (
                    (read.intField(target, 0x14f) === 15 || read.intField(target, 0x14f) === 16) &&
                    (read.intField(target, 0xda) & 0x1000) !== 0
                  )
                },
                controlled = () => {
                  live()
                  const type = read.intField(target, 0x14f)
                  return (type === 15 || type === 16) && (read.intField(target, 0xda) & 0x40000) !== 0
                },
                queryBindings = () => {
                  live()
                  const server = npcCaptureLive(scope.pair.server)
                  check(server, 'actual defender recovery Server expired')
                  const factory = require('../AuthorityServer') as typeof import('../AuthorityServer')
                  return factory.readAuthorityNativeTargetRecoveryBindings(
                    server,
                    _self,
                    scope.pair.actor,
                    target,
                    draft,
                  )
                },
                context = (): OriginalNpcAgendaContext => {
                  live()
                  trace.stage = '4A88D0 context'
                  const leader = nativeHandle(links().leaderId),
                    current = readOriginalNpcReactionActor(w.npcReactionAfter, target.sourcePath),
                    state = readOriginalNpcThreatState(
                      {
                        guard: body => draft.guard(body),
                        intField: (_id, field) => read.intField(target, field),
                        objectField: (_id, field) => {
                          check(field === 0xe6 || field === 0x11b, 'actual AI state reference field required')
                          return field === 0xe6 ? current.fleeingFromId : current.combatFocusId
                        },
                      },
                      target.sourcePath,
                    )
                  const value: OriginalNpcAgendaContext = {
                    actor: nativeHandle(target.sourcePath)!,
                    target: nativeHandle(state.focus),
                    state: state.mode as 0 | 1 | 2 | 3,
                    action: 0,
                    spell: 10000,
                    category: -1,
                    item: null,
                    leader,
                    targetMode: -1,
                  }
                  trace.context = value
                  return value
                }
              const retireParty = () => {
                if (party) {
                  party.retired = true
                  party.close()
                  party = null
                }
              }
              const ai: OriginalNpcImmediateAiHost = {
                guard: body => draft.guard(body),
                assertCurrent: live,
                defaultAiEnabled: () => {
                  live()
                  trace.stage = '4A84F0 processing/network gates'
                  check(
                    _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1' &&
                      scope.options.realtime === true,
                    'actual immediate AI processing policy required',
                  )
                  const flags = _self._p_attackRangedEnvironment.multiplayerFlags
                  return _self._p_attackProcessingGate.value === 0 && ((flags & 1) === 0 || (flags & 2) !== 0)
                },
                context,
                preEquipment: state => {
                  live()
                  trace.stage = '4A8570 eligibility'
                  if (originalCritterIsDead(read.resources(target).hitPoints)) return false
                  if (!sleeping() && (read.intField(target, 0x13) & 0x102) !== 0) return false
                  if (
                    (readOriginalSpellActorState(scope.options.resources, scope.options.player, draft)
                      .objectFlags &
                      2) !==
                    0
                  )
                    return false
                  if ((read.intField(target, 0x14) & 0x10000) !== 0) return false
                  const flags = read.intField(target, 0xda) >>> 0
                  //4C1110 is the real current-interlocutor owner, not the
                  // UI's selected dialogue target or an absent SCR slot.
                  // The actual interlocutor reader enlists Social state.
                  // Retire the earlier passive context view before that
                  // enrollment, then bind its unchanged party links anew.
                  const beforeLinks = links()
                  retireParty()
                  let interlocutor: string | null = null
                  const enroll = () => {
                    interlocutor = readOriginalSocialCurrentInterlocutor(
                      scope.options.social,
                      target.sourcePath,
                      draft,
                    )
                  }
                  if (moveWork.withSocialChange) moveWork.withSocialChange(enroll)
                  else enroll()
                  check(
                    JSON.stringify(links()) === JSON.stringify(beforeLinks),
                    'interlocutor enrollment changed defender party links',
                  )
                  if (interlocutor !== null) {
                    check(
                      state.state === 0 || state.state === 3,
                      'immediate AI interlocutor UI callback is not enrolled',
                    )
                    return false
                  }
                  if (controlled()) {
                    check(
                      _self._p_attackActionAccounting.active === false,
                      '4A8570 turn-based combat hooks require their active-turn owner',
                    )
                    const focus = nativeHandle(scope.pair.actor.sourcePath),
                      validate = () => {
                        live()
                        check(
                          state.target &&
                            focus &&
                            state.target.low === focus.low &&
                            state.target.high === focus.high,
                          'combat hook requires the actual nonnull Source focus',
                        )
                      }
                    validate()
                    //441980(target,actor,NULL,16) precedes15 in realtime.
                    // Resolve the actual attachment, including empty slots.
                    for (const slot of [16, 15] as const) {
                      const beforeLinks = links()
                      retireParty()
                      const invoke = () => {
                        validate()
                        check(
                          !_self._p_npcAiCombatInvocation && !_self._p_npcModeInvocation,
                          'nonreentrant defender AI combat script required',
                        )
                        const invocation = animationFreeze({
                          work: w,
                          projectile: p,
                          actor: target,
                          source: scope.pair.actor,
                          draft,
                          slot,
                          validate,
                        })
                        _self._p_npcAiCombatInvocation = invocation
                        try {
                          invokeAuthorityNpcCombatEvent(scope.options.scripts, _self, draft)
                        } finally {
                          _self._p_npcAiCombatInvocation = null
                        }
                        validate()
                      }
                      if (moveWork.withSocialChange) moveWork.withSocialChange(invoke)
                      else invoke()
                      check(
                        JSON.stringify(links()) === JSON.stringify(beforeLinks),
                        'combat hook changed unsupported defender party links',
                      )
                    }
                  }
                  check(
                    _self._p_attackActionAccounting.active === false,
                    'actual realtime immediate AI turn owner required',
                  )
                  const priority =
                    _self._p_defenderGoalPriority(w, target) ??
                    readAuthorityOriginalActorAnimationPriority(aiOwner, target.sourcePath, draft)
                  trace.priority = priority
                  if (priority > 2) return false
                  if ((flags & 0x780) !== 0) missing('4A8570 injury RNG flag setters')
                  if ((flags & 0x20) !== 0) missing('4A8570 Stunned timed-event cleanup')
                  if (
                    originalCritterIsUnconscious(target, {
                      guard: body => draft.guard(body),
                      objectType: actor => read.intField(actor, 0x14f),
                      critterFlags: actor => read.intField(actor, 0xda),
                      currentFatigue: actor => read.resources(actor).fatiguePoints,
                    })
                  )
                    return false
                  return (read.intField(target, 0x118) & 0x80000) === 0
                },
                readNpcFlags: () => {
                  live()
                  return read.intField(target, 0x118) >>> 0
                },
                maintain: (kind, focus) => {
                  live()
                  trace.stage = '4A8570 defender equipment maintenance ' + kind
                  check(maintenance === null, 'defender equipment sweep replay')
                  let focusActor: AuthorityEntity | null = null
                  if (focus) {
                    const resolved = animationApply(animationReferenceResolve, scope.options.references, [
                      focus,
                    ])?.entity as AuthorityEntity | undefined
                    check(
                      resolved &&
                        (resolved === target ||
                          resolved === scope.pair.actor ||
                          resolved === scope.options.player),
                      'actual immediate equipment focus required',
                    )
                    focusActor = resolved
                  }
                  const bindings = queryBindings(),
                    current = () => {
                      live()
                      const fresh = queryBindings()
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
                      ] as const)
                        check(fresh[key] === bindings[key], 'defender equipment read owners changed')
                    }
                  trace.equipment = maintainOriginalNpcDefenderEquipment(
                    { ...bindings, references: scope.options.references },
                    draft,
                    kind,
                    focusActor,
                    { assertCurrent: current, read, unsupported: name => missing('4A8570 ' + name) },
                  )
                  maintenance = kind
                },
                writeNpcFlags: (before, after) => {
                  live()
                  const kind = maintenance
                  check(
                    kind &&
                      trace.equipment &&
                      before === read.intField(target, 0x118) >>> 0 &&
                      after === (before & ~(kind === 'all' ? 0xc0 : 0x80)) >>> 0,
                    'completed defender sweep and exact fresh flag clear required',
                  )
                  check(!_self._p_npcImpactFlagClaim, 'defender equipment flag claim is nonreentrant')
                  const previous = links()
                  if (party) {
                    party.retired = true
                    party.close()
                    party = null
                  }
                  const claim = {
                    social: scope.options.social,
                    actor: target,
                    draft,
                    before,
                    after,
                    operation: kind === 'all' ? ('equipment-all' as const) : ('equipment-weapon' as const),
                  }
                  _self._p_npcImpactFlagClaim = claim
                  try {
                    const write = () =>
                      stageOriginalSocialNpcImpactFlags(scope.options.social, _self, target, draft)
                    if (moveWork.withSocialChange) moveWork.withSocialChange(write)
                    else write()
                  } finally {
                    if (_self._p_npcImpactFlagClaim === claim) _self._p_npcImpactFlagClaim = null
                  }
                  check(
                    JSON.stringify(links()) === JSON.stringify(previous),
                    'defender equipment flag clear changed party links',
                  )
                  check(
                    read.intField(target, 0x118) >>> 0 === after,
                    'defender equipment flag clear was not visible in the same draft',
                  )
                  trace.equipmentFlags = animationFreeze({ before, after })
                  maintenance = null
                },
                postEquipment: () => {
                  live()
                  trace.stage = '4A8570 post-equipment'
                  if ((read.intField(target, 0x118) & 0x1000000) !== 0)
                    missing('4A8570 defender leader spell-pool cleanup')
                  return true
                },
                recovery: state => {
                  live()
                  trace.stage = '4A8940 recovery'
                  const hp = (value: OriginalNpcAgendaHandle | null) => read.resources(selected(value)),
                    result = tryOriginalNpcRecovery(
                      {
                        guard: body => draft.guard(body),
                        sleeping: value => {
                          selected(value)
                          return sleeping()
                        },
                        controlled: value => {
                          selected(value)
                          return controlled()
                        },
                        healingChance: value => {
                          selected(value)
                          assertOriginalSocialCatalog(scope.options.catalog)
                          const id = read.intField(target, 0x11a),
                            row = scope.options.catalog.aiPackets.rows.find(row => row.id === id)
                          check(
                            row &&
                              row.values.length === 17 &&
                              row.values.every(n => Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff),
                            'actual current defender healing AI packet required',
                          )
                          //4A8940 compares the signed DWORD at packet+38h (D15)
                          //against its single1..100 draw; do not clamp it.
                          live()
                          return row.values[14]!
                        },
                        random: (low, high) => draft.random(low, high),
                        critterFlags: value => read.intField(selected(value), 0xda),
                        dead: value => originalCritterIsDead(hp(value).hitPoints),
                        currentHp: value => hp(value).hitPoints,
                        maximumHp: value => hp(value).maxHitPoints,
                        fatiguePercentage: value =>
                          originalNpcHpPercentage(hp(value).fatiguePoints, hp(value).maxFatigue),
                        poisonLevel: value => {
                          selected(value)
                          return readOriginalNpcRecoveryZeroPoison(queryBindings(), draft)
                        },
                        healingItem: value => {
                          selected(value)
                          const item = findOriginalNpcRecoveryHealingItem(queryBindings(), draft)
                          return item === null ? null : missing('4A8940 defender selected healing-item action')
                        },
                        healingItemStatus: (_actor, _target, item) =>
                          item === null ? 1 : missing('4AE570 defender item action eligibility'),
                        trySpell: (_state, value, category) => {
                          selected(value)
                          return tryOriginalNpcRecoveryEmptySpellPool(queryBindings(), draft, category)
                        },
                        pcLeader: value => {
                          selected(value)
                          return nativeHandle(links().pcLeaderId)
                        },
                        withFollowers: (value, body) => {
                          selected(value)
                          check(
                            links().followerIds.length === 0,
                            'defender party recovery needs each follower owner',
                          )
                          return body([])
                        },
                      },
                      state,
                    )
                  trace.recovered = result
                  return result
                },
                consumables: () => {
                  live()
                  trace.stage = '4A8E70 consumables'
                  if (sleeping() || (read.intField(target, 0xda) & 0x80) !== 0) return false
                  if ((read.intField(target, 0x118) & 0xe000000) !== 0)
                    missing('4A8E70 defender consumable/item goals')
                  return false
                },
                targets: state => {
                  live()
                  trace.stage = '4A92D0 defender target decision'
                  const peers = new Map<
                      AuthorityEntity,
                      { cap: OriginalSocialPlanningLeader; open: boolean; retired: boolean; close: () => void }
                    >(),
                    actual = (value: OriginalNpcAgendaHandle | null): AuthorityEntity | null => {
                      live()
                      if (value === null) return null
                      const entity = animationApply(animationReferenceResolve, scope.options.references, [
                        value,
                      ])?.entity as AuthorityEntity | undefined
                      check(
                        entity &&
                          (entity === target || entity === scope.pair.actor || entity === scope.options.player),
                        'target decision requires its actual Source actor',
                      )
                      return entity
                    },
                    observer = (value: OriginalNpcAgendaHandle) => {
                      check(actual(value) === target, 'actual defender target observer required')
                      return target
                    },
                    sourceId = (id: string | null) => {
                      check(
                        id === target.sourcePath || id === scope.pair.actor.sourcePath,
                        'mode operation requires its actual Source pair',
                      )
                      return id === target.sourcePath ? target : scope.pair.actor
                    },
                    partyFor = (entity: AuthorityEntity) => {
                      live()
                      if (entity === target) return links()
                      let held = peers.get(entity)
                      if (!held) {
                        const social = scope.options.social,
                          cap = captureOriginalSocialCombatLinks(
                            social,
                            {
                              map: scope.options.map,
                              player: scope.options.player,
                              catalog: scope.options.catalog,
                              engine: scope.options.scripts.engine,
                            },
                            draft,
                            entity === scope.options.player ? scope.options.player.id : entity.sourcePath,
                          ),
                          row = {
                            cap,
                            open: true,
                            retired: false,
                            close: () => {
                              if (row.open) {
                                row.open = false
                                disposeOriginalSocialPlanningLeader(social, cap)
                              }
                            },
                          }
                        held = row
                        peers.set(entity, row)
                        try {
                          draft.enlist({
                            preflightApply: () => {
                              if (row.retired) return
                              check(row.open, 'target peer party view expired')
                              readOriginalSocialCombatLinks(social, cap, draft)
                            },
                            apply() {},
                            rollback: row.close,
                            publish: row.close,
                            discard: row.close,
                          })
                        } catch (error) {
                          row.close()
                          throw error
                        }
                      }
                      return readOriginalSocialCombatLinks(scope.options.social, held.cap, draft)
                    },
                    unconscious = (entity: AuthorityEntity) =>
                      originalCritterIsUnconscious(entity, {
                        guard: body => draft.guard(body),
                        objectType: a => read.intField(a, 0x14f),
                        critterFlags: a => read.intField(a, 0xda),
                        currentFatigue: a => read.resources(a).fatiguePoints,
                      }),
                    distance = (first: AuthorityEntity, second: AuthorityEntity) => {
                      live()
                      const a = read.location(first),
                        b = read.location(second)
                      return BigInt(Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high)))
                    },
                    eligible = (who: OriginalNpcAgendaHandle, focus: OriginalNpcAgendaHandle | null) => {
                      observer(who)
                      const other = actual(focus),
                        accepted = originalNpcTargetEligible(
                          {
                            guard: body => draft.guard(body),
                            intField: (a, key) => read.intField(a, key),
                            leader: a => actual(nativeHandle(partyFor(a).leaderId)),
                            dead: a => originalCritterIsDead(read.resources(a).hitPoints),
                            unconscious,
                            nearbyTarget: () => missing('4AB460 defender native vicinity target search'),
                            visible: (a, b) =>
                              originalNpcTargetVisible(
                                {
                                  intField: (entity, key) => read.intField(entity, key),
                                  targetException: () => missing('44E830 invisible PC target exception'),
                                  combatModeActive: entity => {
                                    const type = read.intField(entity, 0x14f)
                                    return (
                                      (type === 15 || type === 16) &&
                                      (read.intField(entity, 0xda) & 0x40000) !== 0
                                    )
                                  },
                                },
                                a,
                                b,
                              ),
                            intelligence: a => {
                              live()
                              const terms = readAuthorityResourceSourceCombatSkillTerms(
                                scope.options.resources,
                                a,
                                0,
                                draft,
                              )
                              return Math.max(
                                1,
                                Math.min(
                                  20,
                                  foldOriginalResourceEffects(terms.rawIntelligence, 4, terms.statEffects),
                                ),
                              )
                            },
                            destroyedNoncritter: () => missing('43F630 noncritter target destruction'),
                            distance,
                            sneaking: a => {
                              const type = read.intField(a, 0x14f)
                              return (type === 15 || type === 16) && (read.intField(a, 0xda) & 1) !== 0
                            },
                            prowlingTraining: () => missing('4C60C0 target prowling training'),
                            perceptionBlocked: () => missing('4AF260 defender concealed-target perception'),
                          },
                          target,
                          other,
                        )
                      npcAppend(decisionTrace.eligible, { target: other?.sourcePath ?? null, accepted })
                      return accepted
                    },
                    packet = () => {
                      live()
                      assertOriginalSocialCatalog(scope.options.catalog)
                      const id = read.intField(target, 0x11a),
                        row = scope.options.catalog.aiPackets.rows.find(row => row.id === id)
                      check(
                        row &&
                          row.values.length === 17 &&
                          row.values.every(n => Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff),
                        'actual current defender seventeen-DWORD AI packet required',
                      )
                      npcAppend(decisionTrace.packets, id)
                      return row.values
                    },
                    random = (minimum: number, maximum: number) => {
                      live()
                      const value = draft.random(minimum, maximum)
                      npcAppend(decisionTrace.draws, { minimum, maximum, value })
                      return value
                    },
                    changeMode = (
                      who: OriginalNpcAgendaHandle,
                      requested: 0 | 1,
                      focus: OriginalNpcAgendaHandle | null,
                    ) => {
                      observer(who)
                      const from = actual(focus)
                      check(
                        from === scope.pair.actor && !_self._p_npcModeInvocation,
                        'mode decision needs its actual nonnull Source focus',
                      )
                      const invocation = {
                        work: w,
                        projectile: p,
                        actor: target,
                        source: from,
                        draft,
                        slot: null as 13 | 14 | null,
                      }
                      _self._p_npcModeInvocation = invocation
                      const current = () => {
                        live()
                        check(
                          _self._p_npcModeInvocation === invocation && _self._p_npcReactions === w.npcReactionBefore,
                          'target mode invocation expired',
                        )
                        return readOriginalNpcReactionActor(w.npcReactionAfter, target.sourcePath)
                      }
                      try {
                        const mode = changeOriginalNpcCombatMode(
                          {
                            guard: body => draft.guard(body),
                            multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                            intField: (id, key) => read.intField(sourceId(id), key),
                            setIntField: (id, key, value) => {
                              check(sourceId(id) === target, 'actual target-mode flag actor required')
                              const before = current()
                              if (key === 0x118) {
                                check(
                                  value === read.intField(target, key) >>> 0,
                                  'target-mode NPC flag change needs its explicit immediate AI writer',
                                )
                              } else {
                                check(
                                  ((before.critterFlags ^ value) & ~0x4010) === 0 &&
                                    (value & 0x4010) !== 0x4010,
                                  'native target-mode critter flag operand required',
                                )
                                w.npcReactionAfter = updateOriginalNpcReactionActor(
                                  w.npcReactionAfter,
                                  target.sourcePath,
                                  { critterFlags: value },
                                )
                              }
                              current()
                            },
                            setObjectField: (id, key, value) => {
                              check(
                                sourceId(id) === target && sourceId(value) === from,
                                'actual target-mode focus pair required',
                              )
                              current()
                              w.npcReactionAfter = updateOriginalNpcReactionActor(
                                w.npcReactionAfter,
                                target.sourcePath,
                                key === 0xe6
                                  ? { fleeingFromId: from.sourcePath }
                                  : { combatFocusId: from.sourcePath },
                              )
                              current()
                            },
                            leader: id => {
                              check(sourceId(id) === target, 'actual target-mode leader actor required')
                              return links().leaderId
                            },
                            leaderHasTrait: () => missing('4B0EE0 target-mode leader trait7'),
                            combatAiEnabled: () => {
                              current()
                              check(
                                scope.options.realtime === true,
                                'actual realtime target mode profile required',
                              )
                              return true
                            },
                            speechCallbackEnabled: () => false,
                            canAct: () => missing('45D670 target-mode speech eligibility'),
                            surrenderSpeech: () => missing('413EA0 target-mode surrender speech'),
                            stopCombat: () => missing('4B3F20 target-mode combat exit'),
                            combatScript: () => missing('4AABE0 target-mode script entry'),
                            actorSound: () => missing('4F0ED0 target-mode combat sound'),
                            reaction: () => missing('4C0CE0 target-mode PC reaction'),
                            hostilityThreshold: () => missing('4AAA60 target-mode PC hostility threshold'),
                            adjustReaction: () => missing('4C0DE0 target-mode PC reaction writer'),
                          },
                          target.sourcePath,
                          requested,
                          from.sourcePath,
                          true,
                        )
                        check(
                          Number.isInteger(mode.mode) && mode.mode >= 0 && mode.mode <= 3,
                          'native target mode result required',
                        )
                        decisionTrace.mode = mode
                        return animationFreeze({
                          mode: mode.mode as OriginalNpcAgendaContext['state'],
                          soundId: mode.soundId,
                        })
                      } finally {
                        if (_self._p_npcModeInvocation === invocation) _self._p_npcModeInvocation = null
                      }
                    }
                  selectOriginalNpcTargetDecision(
                    {
                      guard: body => draft.guard(body),
                      sleeping: who => {
                        observer(who)
                        return sleeping()
                      },
                      nearbyTarget: () => missing('4AB460 defender native vicinity target search'),
                      combatFocus: who => {
                        observer(who)
                        return nativeHandle(
                          readOriginalNpcReactionActor(w.npcReactionAfter, target.sourcePath).combatFocusId,
                        )
                      },
                      eligible,
                      invalidFocusCleanup: () => missing('4AFC70 defender invalid-focus cleanup'),
                      lastAttacker: who => {
                        observer(who)
                        return nativeHandle(
                          readOriginalNpcImpactMemoryActor(w.npcMemoryAfter, target.sourcePath).lastAttackerId,
                        )
                      },
                      hostileTarget: () => missing('4AFA90 defender ordered hostile fallback'),
                      chooseAction: context => {
                        check(context === state, 'actual mutable target action context required')
                        chooseOriginalNpcTargetAction(
                          {
                            guard: body => draft.guard(body),
                            intField: (who, key) => read.intField(observer(who), key),
                            spellsEnabled: () => {
                              live()
                              check(
                                _self._p_npcSpellChoiceGate.profile === 'headless-npc-spell-choice-enabled-v1',
                                'actual module spell-choice policy required',
                              )
                              return _self._p_npcSpellChoiceGate.enabled
                            },
                            healthPercentage: who => {
                              const entity = actual(who)
                              check(entity, 'actual target-action health actor required')
                              const hp = read.resources(entity)
                              return originalNpcHpPercentage(hp.hitPoints, hp.maxHitPoints)
                            },
                            targetWorthSpells: () => missing('4ABEB0 leader target spell preference'),
                            packet: who => {
                              observer(who)
                              return packet()
                            },
                            random,
                            followerCount: who => {
                              observer(who)
                              return links().followerIds.length
                            },
                            trySpell: (context, category) => {
                              check(context === state, 'actual target spell context required')
                              live()
                              npcAppend(decisionTrace.spellCategories, category)
                              return tryOriginalNpcRecoveryEmptySpellPool(queryBindings(), draft, category)
                            },
                          },
                          context,
                        )
                      },
                      changeMode,
                      fleeing: () => missing('4AAF50 defender fleeing decision'),
                      healthPercentage: who => {
                        observer(who)
                        const hp = read.resources(target)
                        return originalNpcHpPercentage(hp.hitPoints, hp.maxHitPoints)
                      },
                      random,
                    },
                    state,
                  )
                  live()
                  for (const row of peers.values()) {
                    readOriginalSocialCombatLinks(scope.options.social, row.cap, draft)
                    row.retired = true
                    row.close()
                  }
                  decisionTrace.completed = true
                  trace.stage = '4A92D0 defender target decision completed'
                },
                dispatch: state => {
                  live()
                  trace.stage = '4AC180 defender native action dispatch'
                  dispatchTrace.entered = true
                  const actor = (value: OriginalNpcAgendaHandle) => {
                      selected(value)
                      return target
                    },
                    focus = (value: OriginalNpcAgendaHandle | null) => {
                      live()
                      if (value === null) return null
                      const entity = animationApply(animationReferenceResolve, scope.options.references, [
                        value,
                      ])?.entity as AuthorityEntity | undefined
                      check(
                        entity &&
                          (entity === scope.pair.actor || entity === scope.options.player || entity === target),
                        'actual dispatch target required',
                      )
                      return entity
                    },
                    id = (value: string | null) => {
                      live()
                      check(
                        value === target.sourcePath || value === scope.pair.actor.sourcePath,
                        'attack request requires its actual Source pair',
                      )
                      return value === target.sourcePath ? target : scope.pair.actor
                    },
                    packet = (who: OriginalNpcAgendaHandle) => {
                      actor(who)
                      assertOriginalSocialCatalog(scope.options.catalog)
                      const index = read.intField(target, 0x11a),
                        row = scope.options.catalog.aiPackets.rows.find(row => row.id === index)
                      check(
                        row &&
                          row.values.length === 17 &&
                          row.values.every(v => Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff),
                        'actual fighting AI packet required',
                      )
                      npcAppend(dispatchTrace.packets, index)
                      return row.values
                    },
                    flags = (who: OriginalNpcAgendaHandle) => {
                      actor(who)
                      return read.intField(target, 0x118) >>> 0
                    },
                    clearThrowFlag = (who: OriginalNpcAgendaHandle, value: number) => {
                      actor(who)
                      const before = flags(who)
                      check(
                        value === (before & 0xbfffffff) >>> 0 && !_self._p_npcImpactFlagClaim,
                        'exact tactical-throw bit clear required',
                      )
                      const old = links()
                      if (party) {
                        party.retired = true
                        party.close()
                        party = null
                      }
                      const claim = {
                        social: scope.options.social,
                        actor: target,
                        draft,
                        before,
                        after: value,
                        operation: 'tactical-throw' as const,
                      }
                      _self._p_npcImpactFlagClaim = claim
                      try {
                        const write = () =>
                          stageOriginalSocialNpcImpactFlags(scope.options.social, _self, target, draft)
                        if (moveWork.withSocialChange) moveWork.withSocialChange(write)
                        else write()
                      } finally {
                        if (_self._p_npcImpactFlagClaim === claim) _self._p_npcImpactFlagClaim = null
                      }
                      check(
                        JSON.stringify(links()) === JSON.stringify(old) &&
                          read.intField(target, 0x118) >>> 0 === value,
                        'tactical clear changed party links or lost its same-draft write',
                      )
                      dispatchTrace.tacticalFlags = animationFreeze({ before, after: value })
                    },
                    request = (
                      who: OriginalNpcAgendaHandle,
                      to: OriginalNpcAgendaHandle | null,
                      sound: number,
                    ) => {
                      actor(who)
                      const victim = focus(to)
                      check(victim && victim === scope.pair.actor, 'actual defender attack target required')
                      trace.stage = '434B00 defender attack request'
                      const observed = {
                        weaponId: null as string | null,
                        cost: null as number | null,
                        canStart: null as number | null,
                        goalType: null as number | null,
                        constructed: false,
                        targetWritten: false,
                        conflict: null as number | null,
                        blockerBypass: null as boolean | null,
                        prepared: false,
                        readClosed: false,
                        interrupted: null as number | null,
                        goalSound: null as number | null,
                        registration: null as NpcAttackRegistrationObservation | null,
                        encumbrance: null as number | null,
                        running: false,
                        completed: false,
                      }
                      dispatchTrace.request = observed
                      // The actual World mints these ephemeral44D500 records only
                      // inside this active Native/Input/draft invocation. Their
                      // initialized DATA is not a scheduler allocation or a goal.
                      const records = new WeakMap<
                          object,
                          { data: OriginalInitializedActorGoalData; targetWritten: boolean }
                        >(),
                        actualRecord = (value: object) => {
                          live()
                          const row = value && typeof value === 'object' ? records.get(value) : undefined
                          check(row, 'actual same-request defender goal record required')
                          check(
                            animationApply(animationReferenceResolve, scope.options.references, [row.data.self])
                              ?.entity === target,
                            'defender goal self Reference changed',
                          )
                          if (row.targetWritten)
                            check(
                              animationApply(animationReferenceResolve, scope.options.references, [
                                { low: row.data.knownWords[4]!, high: row.data.knownWords[5]! },
                              ])?.entity === victim,
                              'defender goal target Reference changed',
                            )
                          return row
                        }
                      const weapon = () => {
                          live()
                          const item = readOriginalNpcRecoveryWornItem(queryBindings(), draft, 1004)
                          observed.weaponId = item?.sourcePath ?? null
                          return item
                        },
                        unsupported = (name: string): never => missing(name),
                        prepared = prepareOriginalAttackGoalRequest(
                          {
                            guard: body => draft.guard(body),
                            equippedWeapon: (who, slot) => {
                              check(id(who) === target && slot === 1004, 'actual defender weapon slot required')
                              return weapon()?.sourcePath ?? null
                            },
                            intField: (who, key) => read.intField(id(who), key),
                            checkRemove: () => unsupported('466DA0 defender default-throw removal gate'),
                            remove: () => unsupported('466E00 defender default-throw removal'),
                            throwGoal: () => unsupported('434F80 defender default-throw goal'),
                            location: who => read.location(id(who)),
                            assertionFailed: () => unsupported('434B00 defender attack assertion'),
                            attackCost: (who, other) => {
                              check(
                                id(who) === target && id(other) === victim,
                                'actual defender attack-cost pair required',
                              )
                              check(
                                weapon() === null,
                                '465CF0 defender equipped-weapon speed requires its actual provider',
                              )
                              const speed = 10,
                                cost = speed < 21 ? Math.max(1, 8 - Math.trunc(speed / 3)) : speed < 25 ? 2 : 1
                              observed.cost = cost
                              return cost
                            },
                            canStart: (who, cost) => {
                              check(
                                id(who) === target && cost === observed.cost,
                                'actual defender attack-cost admission required',
                              )
                              const allowed = originalCritterCanAct(target, {
                                guard: body => draft.guard(body),
                                objectFlags: a => read.intField(a!, 0x13),
                                objectType: a => read.intField(a, 0x14f),
                                critterFlags: a => read.intField(a, 0xda),
                                spellFlags: a => read.intField(a, 0x14),
                                currentHp: a => read.resources(a).hitPoints,
                                currentFatigue: a => read.resources(a).fatiguePoints,
                              })
                              if (allowed !== 0)
                                check(
                                  _self._p_attackActionAccounting.active === false &&
                                    scope.options.realtime === true,
                                  'actual realtime defender action admission required',
                                )
                              observed.canStart = allowed
                              return allowed
                            },
                            prepareGoal: (who, goal) => {
                              check(
                                id(who) === target && goal === 18,
                                'actual defender Attack18 constructor required',
                              )
                              const handle = animationApply(
                                animationReferenceHandle,
                                scope.options.references,
                                [target],
                              )
                              check(
                                handle &&
                                  animationApply(animationReferenceResolve, scope.options.references, [handle])
                                    ?.entity === target,
                                'actual initialized defender Reference required',
                              )
                              const data = initializeOriginalActorGoalData(
                                  animationFreeze({ low: handle.low, high: handle.high }),
                                  goal,
                                ),
                                record = animationFreeze({})
                              records.set(record, { data, targetWritten: false })
                              observed.goalType = goal
                              observed.constructed = true
                              return record
                            },
                            setGoalTarget: (record, who) => {
                              check(id(who) === victim, 'actual defender goal victim required')
                              const row = actualRecord(record)
                              check(!row.targetWritten, 'defender goal target already written')
                              const handle = animationApply(
                                animationReferenceHandle,
                                scope.options.references,
                                [victim],
                              )
                              check(
                                handle &&
                                  animationApply(animationReferenceResolve, scope.options.references, [handle])
                                    ?.entity === victim,
                                'actual defender goal victim Reference required',
                              )
                              row.data = patchOriginalAttackGoalTarget(
                                row.data,
                                animationFreeze({ low: handle.low, high: handle.high }),
                              )
                              row.targetWritten = true
                              observed.targetWritten = true
                            },
                            goalConflicts: (who, record) => {
                              check(id(who) === target, 'actual defender conflict subject required')
                              const row = actualRecord(record)
                              check(row.targetWritten, 'defender conflict query requires its written target')
                              const result = Number(
                                _self._p_defenderAttackConflict(w, target, row.data) ??
                                  readAuthorityOriginalActorAnimationAttackConflict(
                                    aiOwner,
                                    target.sourcePath,
                                    row.data,
                                    draft,
                                  ),
                              )
                              live()
                              observed.conflict = result
                              return result
                            },
                            moveBlocker: who => {
                              check(id(who) === target, 'actual defender blocker subject required')
                              const bypass =
                                _self._p_defenderHeader12Zero(w, target) ??
                                readAuthorityOriginalActorAnimationHeader12Zero(
                                  aiOwner,
                                  target.sourcePath,
                                  draft,
                                )
                              live()
                              observed.blockerBypass = bypass
                              if (!bypass) return unsupported('436720 defender same-tile blocker list')
                              return animationFreeze({
                                nativeReturn: 0,
                                sourceId: target.sourcePath,
                                blockerId: null,
                              })
                            },
                            pleaseMove: () => unsupported('4363E0 defender Attack18 blocker request'),
                            clearActorGoal: () => unsupported('4364D0 defender Attack18 failure cleanup'),
                          },
                          target.sourcePath,
                          victim.sourcePath,
                          sound,
                        )
                      if (prepared.kind === 'interrupt') {
                        actualRecord(prepared.goal)
                        check(!deferred.request, 'one defender request per actual AI invocation required')
                        deferred.request = { records, preparation: prepared, observed }
                        observed.prepared = true
                        trace.stage = '424070 defender Attack18 interruption'
                        return 0
                      }
                      observed.completed = true
                      return prepared.value
                    }
                  dispatchOriginalNpcAction(
                    {
                      guard: body => draft.guard(body),
                      turnBased: () => {
                        live()
                        check(
                          _self._p_attackActionAccounting.profile ===
                            'fresh-source-native-attack-action-accounting-v1',
                          'actual native action accounting required',
                        )
                        return _self._p_attackActionAccounting.active
                      },
                      activeActor: () => missing('4B6D80 defender active turn actor'),
                      npcFlags: flags,
                      retreat: () => missing('4AC7B0 defender tactical retreat'),
                      spell: () => missing('4AC250 defender spell dispatch'),
                      actionTwo: () => missing('4AC320 defender action2 dispatch'),
                      item: () => missing('4AC350 defender item dispatch'),
                      idle: () => missing('4AC380 defender idle dispatch'),
                      fleeing: () => missing('4AC620 defender fleeing dispatch'),
                      surrendered: () => missing('4AC660 defender surrendered dispatch'),
                      fighting: context => {
                        check(context === state, 'actual mutable fighting context required')
                        dispatchTrace.fighting = true
                        runOriginalNpcFightingAction(
                          {
                            guard: body => draft.guard(body),
                            packet,
                            npcFlags: flags,
                            setNpcFlags: () => missing('4AC6E0 defender retreat flag writer'),
                            distance: (who, to) => {
                              actor(who)
                              const other = focus(to)
                              check(other, 'actual fighting focus required')
                              const a = read.location(target),
                                b = read.location(other),
                                distance = BigInt(Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high)))
                              dispatchTrace.distance = distance.toString()
                              return distance
                            },
                            random: (minimum, maximum) => {
                              live()
                              const value = draft.random(minimum, maximum)
                              npcAppend(dispatchTrace.draws, { minimum, maximum, value })
                              return value
                            },
                            retreat: () => missing('4AC7B0 defender tactical retreat'),
                            tacticalThrow: (context, distance) =>
                              tryOriginalNpcTacticalThrow(
                                {
                                  guard: body => draft.guard(body),
                                  npcFlags: flags,
                                  setNpcFlags: clearThrowFlag,
                                  throwingInvestment: who => {
                                    actor(who)
                                    const points = originalNpcRawBasicSkill(
                                      {
                                        objectType: a => read.intField(a, 0x14f),
                                        skillWord: (a, index) => read.intArrayField(a, 0xdd, index),
                                      },
                                      target,
                                      3,
                                    )
                                    dispatchTrace.throwingInvestment = points
                                    return points
                                  },
                                  findThrowItem: () => missing('462760 defender tactical throw item'),
                                  throwRadius: () => missing('466230 defender throw radius'),
                                  targetLocation: to => {
                                    const other = focus(to)
                                    check(other, 'actual throw focus required')
                                    return read.location(other)
                                  },
                                  pathBlocker: () => missing('4ADE00 defender tactical throw path'),
                                  withNearbyActors: () => missing('4AE4E0 defender tactical throw vicinity'),
                                  dead: () => missing('45D8D0 defender throw vicinity health'),
                                  blocksThrow: () => missing('4AE3A0 defender throw vicinity predicate'),
                                  throwAt: () => missing('434F80 defender tactical throw goal'),
                                },
                                context,
                                distance,
                              ),
                            requestAttack: request,
                          },
                          context,
                        )
                      },
                    },
                    state,
                  )
                  live()
                  if (!deferred.request) {
                    dispatchTrace.completed = true
                    trace.stage = '4AC180 defender native action dispatch completed'
                  }
                },
              }
              try {
                runOriginalNpcImmediateAi(ai)
              } catch (error) {
                if (error instanceof Error)
                  Object.defineProperty(error, 'npcImmediateAi', {
                    value: animationFreeze({
                      ...trace,
                      context: trace.context ? animationFreeze({ ...trace.context }) : null,
                    }),
                    enumerable: true,
                  })
                throw error
              } finally {
                _self._p_npcImmediateAiInputs = null
              }
              if (deferred.request)
                return {
                  request: deferred.request,
                  owner: aiOwner,
                  trace,
                  damagePreparation: animationFreeze({
                    ...prepared,
                    attackerId: scope.pair.actor.sourcePath,
                    targetId: target.sourcePath,
                    resistanceQueries: animationFreeze(queries),
                    channels: animationFreeze([...impact.damage]),
                  }),
                  damageApplication: applied ? animationFreeze({ ...applied, experience }) : null,
                }
              finishNpcHitTails(read)
              return
            } catch (error) {
              if (error instanceof Error)
                Object.defineProperty(error, 'npcDamagePreparation', {
                  value: animationFreeze({
                    ...prepared,
                    attackerId: scope.pair.actor.sourcePath,
                    targetId: target.sourcePath,
                    resistanceQueries: animationFreeze(queries),
                    channels: animationFreeze([...impact.damage]),
                  }),
                  enumerable: true,
                })
              if (error instanceof Error && applied)
                Object.defineProperty(error, 'npcDamageApplication', {
                  value: animationFreeze({ ...applied, experience }),
                  enumerable: true,
                })
              throw error
            }
          },
          inputRecipient(),
        )
        if (!deferredResult) return
        const { request, owner, trace } = deferredResult,
          preparedRequest = request.preparation
        const liveRequest = () => {
            _self._p_projectileContext(w, p, draft, c)
            check(
              operation.applying &&
                operation.context === impact &&
                _self._p_actorAnimation === owner &&
                !_self._p_npcImmediateAiInputs &&
                !_self._p_npcImpactFacing,
              'actual defender request after Source-read close required',
            )
            const record = request.records.get(preparedRequest.goal)
            check(
              record &&
                record.targetWritten &&
                animationApply(animationReferenceResolve, scope.options.references, [record.data.self])
                  ?.entity === target &&
                animationApply(animationReferenceResolve, scope.options.references, [
                  { low: record.data.knownWords[4]!, high: record.data.knownWords[5]! },
                ])?.entity === scope.pair.actor,
              'actual deferred defender request References changed',
            )
            return record
          },
          missing = (name: string): never => {
            trace.stage = name
            return unsupported(name, c)
          }
        try {
          liveRequest()
          assertAuthorityOriginalSourceAttackInputsClosed(scope.pair.inputs, _self, scope.pair.native, draft)
          request.observed.readClosed = true
          //434B00 passes forced0. The actual offline policy has no
          // legacy forwarding branch, then uses the same local scan.
          check(
            _self._p_attackRangedEnvironment.profile === 'authoritative-server-no-legacy-peer-runtime-v1' &&
              _self._p_attackRangedEnvironment.multiplayerFlags === 0,
            'actual offline defender interruption required',
          )
          trace.stage = '424070 defender Attack18 interruption'
          const interrupted = _self._p_interruptDefenderForAttack(w, p, c, target, draft, () => {
            liveRequest()
          })
          request.observed.interrupted = interrupted
          liveRequest()
          assertAuthorityOriginalSourceAttackInputsClosed(scope.pair.inputs, _self, scope.pair.native, draft)
          let submitted: NpcAttackSubmission | null = null
          const observeSubmission = () => {
            check(submitted, 'actual defender submission required')
            _self._p_assertNpcAttackSubmission(w, submitted, draft)
            const frame = submitted.state.frames[0]!
            request.observed.registration = animationFreeze({
              actorId: submitted.common.subject,
              targetId: scope.pair.actor.sourcePath,
              slot: submitted.common.slot,
              generation: submitted.common.generation,
              allocationSerial: submitted.common.allocationSerial,
              currentState: 0,
              flags: submitted.state.flags,
              clockNative: submitted.clockNative,
              dueNative: submitted.dueNative,
              eventId: submitted.eventId,
              queue: submitted.queue,
              activeGoalContribution: 1,
              notifications: submitted.notifications,
              self: frame.self,
              target: frame.target,
              frameWord: frame.word,
              staged: true,
              executable: submitted.joined,
              persisted: false,
            })
          }
          withAuthorityOriginalSourceAttackInputs(
            scope.pair.inputs,
            draft,
            read => {
              completeOriginalAttackGoalRequest(
                {
                  guard: body => draft.guard(body),
                  intField: (who, key) => {
                    liveRequest()
                    check(who === target.sourcePath, 'actual resumed defender request actor required')
                    return read.intField(target, key)
                  },
                  setGoalSound: (goal, sound) => {
                    check(goal === preparedRequest.goal, 'actual deferred defender goal required')
                    const record = liveRequest()
                    record.data = patchOriginalAttackGoalSound(record.data, sound)
                    request.observed.goalSound = sound
                  },
                  addGoal: goal => {
                    check(
                      goal === preparedRequest.goal && !submitted,
                      'actual deferred defender registration record required',
                    )
                    const record = liveRequest()
                    trace.stage = '44D730 defender Attack18 registration'
                    submitted = _self._p_stageNpcAttackSubmission(
                      w,
                      p,
                      draft,
                      c,
                      target,
                      scope.pair.actor,
                      record.data,
                      read,
                    )
                    if (submitted) observeSubmission()
                    return submitted ? 1 : 0
                  },
                  clearActorGoal: () => missing('4364D0 defender Attack18 failure cleanup'),
                  multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                  fatigueCurrent: who => {
                    liveRequest()
                    check(who === target.sourcePath, 'actual registered defender fatigue actor required')
                    return read.resources(target).fatiguePoints
                  },
                  enableLastGoalRunning: () => {
                    liveRequest()
                    check(
                      submitted && w.npcAttackSubmissions.at(-1) === submitted,
                      'actual last defender AnimID required',
                    )
                    _self._p_assertNpcAttackSubmission(w, submitted, draft)
                    const category = read.encumbrance(target)
                    request.observed.encumbrance = category
                    if (category < 4) {
                      submitted.state = readOriginalAttackGoalState({
                        ...submitted.state,
                        flags: (submitted.state.flags | 0x40) >>> 0,
                      })
                      request.observed.running = true
                    }
                    observeSubmission()
                  },
                  alwaysRun: () => missing('4304C0 defender always-run policy'),
                },
                preparedRequest,
                interrupted,
              )
            },
            inputRecipient(),
          )
          request.observed.completed = true
          trace.dispatch.completed = true
          if (submitted) {
            _self._p_joinNpcAttackSubmission(w, submitted, draft)
            observeSubmission()
          }
          trace.stage = '4CBAD0 NPC item/spell effect tails'
          withAuthorityOriginalSourceAttackInputs(scope.pair.inputs, draft, finishNpcHitTails, inputRecipient())
          trace.stage = 'NPC hit tails completed'
          return
        } catch (error) {
          if (error instanceof Error) {
            Object.defineProperty(error, 'npcImmediateAi', {
              value: animationFreeze({
                ...trace,
                context: trace.context ? animationFreeze({ ...trace.context }) : null,
              }),
              enumerable: true,
            })
            Object.defineProperty(error, 'npcDamagePreparation', {
              value: deferredResult.damagePreparation,
              enumerable: true,
            })
            if (deferredResult.damageApplication)
              Object.defineProperty(error, 'npcDamageApplication', {
                value: deferredResult.damageApplication,
                enumerable: true,
              })
          }
          throw error
        }
      } finally {
        operation.applying = false
      }
    }
    const coordinator = scope.pair.readDamageCoordinator(server, _self, scope.pair.actor)
    operation.applying = true
    try {
      const before = readAuthorityResourceActor(scope.options.resources, scope.options.player, draft)
      operation.damage = animationFreeze({
        beforeHp: before.hitPoints,
        preparedHp: before.hitPoints,
        maxHp: before.maxHitPoints,
        beforeFt: before.fatiguePoints,
        preparedFt: before.fatiguePoints,
        maxFt: before.maxFatigue,
      })
      let applied: boolean
      try {
        applied = applyAuthoritySourcePcProjectileDamage(coordinator, _self, scope.pair.native, impact, draft)
      } catch (error) {
        if (error instanceof Error && !types.isProxy(error) && !Object.hasOwn(error, 'projectileFlight'))
          Object.defineProperty(error, 'projectileFlight', {
            value: impactDiagnostic('4B4390 damage application', c),
            enumerable: true,
          })
        throw error
      }
      if (!applied) return
      const after = readAuthorityResourceActor(scope.options.resources, scope.options.player, draft)
      operation.damage = animationFreeze({
        beforeHp: before.hitPoints,
        preparedHp: after.hitPoints,
        maxHp: after.maxHitPoints,
        beforeFt: before.fatiguePoints,
        preparedFt: after.fatiguePoints,
        maxFt: after.maxFatigue,
      })
      //4CBAD0: target worn spell dispatch, then4CBE70: attacker worn
      // dispatch. Current spell-free items terminate CB830 at slot1.
      withAuthorityOriginalSourceAttackInputs(scope.pair.inputs, draft, read => {
        const emptyItemSpells = (item: ItemEntity) =>
          check(
            read.intField(item, 100) === 10000,
            '4CB830 equipped item spell execution requires its current spell owner',
          )
        if ((impact.flags & 0x40000) !== 0 && operation.weapon) {
          const item = operation.weapon
          originalWeaponRange({
            objectType: () => read.intField(item, 0x14f),
            field: key => read.intField(item, key),
            complexity: () => read.intField(item, 0x60),
            wearerType: () => read.intField(scope.pair.actor, 0x14f),
            aptitude: () => unsupported('4CBAD0 weapon range aptitude', c),
          })
        }
        check(read.intField(scope.options.player, 0x14f) === 15, 'actual4CBAD0 PC target required')
        for (let slot = 1000; slot <= 1008; slot++) {
          const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
          if (item) emptyItemSpells(item)
        }
        check(read.intField(scope.pair.actor, 0x14f) === 16, 'actual4CBE70 NPC attacker required')
        for (let slot = 1000; slot <= 1008; slot++) {
          const item = read.worn(slot as AuthorityOriginalSourceAttackWornSlot)
          if (item) {
            emptyItemSpells(item)
            emptyItemSpells(item)
            if ((impact.flags & 0x40000) !== 0 && item === operation.weapon) emptyItemSpells(item)
          }
        }
      })
      //4B5580's durability branch requires skill2. The reached Source
      // ranged skills0/1 return without a material or durability read.
      if ((impact.flags & 0x10000) !== 0 && (impact.damageFlags & 0x200000) !== 0 && impact.skill === 2)
        unsupported('4B5580 melee durability', c)
    } finally {
      operation.applying = false
    }
  }
  let selectedSound: number | undefined, selectedSoundActor: string | undefined
  const soundPolicy = () => {
    _self._p_projectileContext(w, p, draft, c)
    const server = npcCaptureLive(scope.pair.server)
    check(
      server && scope.pair.readSoundPolicy(server, _self, scope.pair.actor) === 'server-muted-v1',
      'actual muted Source projectile sound policy required',
    )
  }
  host.itemSound = (itemId, attackerId, targetId, event) => {
    _self._p_projectileContext(w, p, draft, c)
    const receiver = recipient()
    check(
      weapon &&
        itemId === weapon.sourcePath &&
        attackerId === scope.pair.actor.sourcePath &&
        targetId === receiver.sourcePath,
      'actual retained Source impact sound operands required',
    )
    selectedSound = withAuthorityOriginalSourceAttackInputs(
      scope.pair.inputs,
      draft,
      read => {
        const known = new Map<string, AuthorityEntity>([
            [weapon.sourcePath, weapon],
            [receiver.sourcePath, receiver],
          ]),
          entity = (id: string) => {
            const value = known.get(id)
            check(value, 'actual retained sound object required')
            return value
          }
        return originalImpactSound(
          {
            guard: body => draft.guard(body),
            intField: (id, key) => read.intField(entity(id), key),
            worn: (id, slot) => {
              check(id === targetId, 'actual sound armor target required')
              const item = read.targetWorn(slot)
              if (item) known.set(item.sourcePath, item)
              return item?.sourcePath ?? null
            },
            effectiveItemWeight: () => unsupported('4F0BF0 effective impact sound item weight', c),
            lookupSound: () => {
              soundPolicy()
              return 16
            },
            random: (low, high) => {
              check(draft.randomProfile() === 'original-lcg15-v1', 'actual native impact sound RNG required')
              return draft.random(low, high)
            },
          },
          itemId,
          attackerId,
          targetId,
          event,
        )
      },
      inputRecipient(),
    )
    selectedSoundActor = scope.pair.actor.sourcePath
    return selectedSound
  }
  host.critterSound = (id, event) => {
    const receiver = recipient()
    check(id === receiver.sourcePath && event === 0, 'actual critical impact sound recipient required')
    selectedSound = withAuthorityOriginalSourceAttackInputs(
      scope.pair.inputs,
      draft,
      read =>
        lookupOriginalActorSound(
          {
            guard: body => draft.guard(body),
            objectType: who => {
              check(who === id, 'actual critical sound actor required')
              return read.intField(receiver, 0x14f)
            },
            currentPc: () => {
              const state = _self.sourceCombatState(draft)
              check(
                state.profile === 'authoritative-headless-native-audio-disabled-v1' &&
                  state.nativeLocalPc === null,
                'actual headless critical sound policy required',
              )
              return state.nativeLocalPc
            },
            objectFlags: () => unsupported('critical sound native current-PC flags', c),
            soundEffect: who => {
              check(who === id, 'actual critical sound effect actor required')
              return read.intField(receiver, 0x21)
            },
          },
          id,
          event,
        ),
      inputRecipient(),
    )
    selectedSoundActor = id
    return selectedSound
  }
  host.playSound = (sound, volume, actor) => {
    check(
      selectedSound !== undefined && sound === selectedSound && volume === 1 && actor === selectedSoundActor,
      'actual selected impact sound playback required',
    )
    soundPolicy()
  }
  const sameImpact = (impact: OriginalCombatContext) => {
    _self._p_projectileContext(w, p, draft, c)
    check(moveWork.impact?.context === impact, 'actual initialized Source impact context required')
  }
  host.processTaunts = impact => {
    sameImpact(impact)
    check(_self._p_impactPcPolicy.combatTaunts === false, 'actual headless taunt policy required')
  }
  host.notifyAttacksLocation = (attacker, item, at) => {
    _self._p_projectileContext(w, p, draft, c)
    check(
      attacker === scope.pair.actor.sourcePath && weapon && item === weapon.sourcePath,
      'actual location item-spell operands required',
    )
    //4B2870 notifies the hit object's tile after impact, but the
    // projectile's own final tile for a miss or exhausted range.
    const expected = location(moveWork.impact?.context.targetId ?? scope.actor.sourcePath)
    check(
      at.low === expected.low && at.high === expected.high,
      'actual selected projectile item-spell location required',
    )
    withAuthorityOriginalSourceAttackInputs(scope.pair.inputs, draft, read =>
      check(
        read.intField(weapon, 100) === 10000,
        '4CBDB0 location spell requires its original item spell owner',
      ),
    )
  }
  host.hitFx = impact => {
    sameImpact(impact)
    const receiver = recipient()
    return withAuthorityOriginalSourceAttackInputs(
      scope.pair.inputs,
      draft,
      read => {
        const entity = (id: string | null) => {
          check(weapon && id === weapon.sourcePath, 'actual impact effect weapon required')
          return weapon
        }
        const statusEffects = (target: string, packet: OriginalCombatContext) => {
          sameImpact(packet)
          check(target === receiver.sourcePath, 'actual damage-status target required')
          const flags = read.intField(receiver, 0x14) >>> 0
          //459A30: these three branches require live spell/magic owners.
          if ((flags & 0x400) !== 0) unsupported('459A30 spell400 damage-status effect', c)
          if ((flags & 0x400000) !== 0) unsupported('459A30 spell400000 damage-status effect', c)
          if ((flags & 0x1000000) !== 0) unsupported('459A30 spell1000000 damage-status processing', c)
          if (read.basicPrototype(receiver) === 0x6ae9 && packet.totalDamage === 0)
            unsupported('459A30 prototype6AE9 zero-damage spell effect', c)
          sameImpact(packet)
        }
        return originalHitEffects(
          {
            guard: body => draft.guard(body),
            objectType: id => {
              check(id === receiver.sourcePath, 'actual impact effect target required')
              return read.intField(receiver, 0x14f)
            },
            weaponEffect: (context, source, target, component) =>
              startOriginalAttackWeaponEyeCandy(
                source,
                target,
                component,
                {
                  guard: body => draft.guard(body),
                  objectType: id => read.intField(entity(id), 0x14f),
                  equippedWeapon: () => unsupported('4377C0 impact equipped weapon', c),
                  basicPrototype: id => {
                    const item = entity(id),
                      facts = read.weapon(item)
                    check(facts, 'actual Source impact weapon prototype required')
                    return facts.prototypeId - 20
                  },
                  currentAid: id => read.intField(entity(id), 1) >>> 0,
                  artRotation: originalActorSceneryArtRotation,
                  assertion: () => unsupported('4377C0 impact assertion', c),
                  effect: (to, index, _rotation, which) => {
                    check(to === target && which === 3 && weapon, 'actual weapon impact component3 required')
                    if ((read.intField(receiver, 0x13) & 1) !== 0) return 0
                    check(
                      _self.sourceCombatState(draft).nativeEffectFilterEnabled === 0,
                      'legacy impact effect filter requires its owner',
                    )
                    const server = npcCaptureLive(scope.pair.server)
                    check(server, 'actual Source impact content Server required')
                    const content = scope.pair.readWeaponContent(server, _self, scope.pair.actor),
                      facts = read.weapon(weapon)
                    check(content && facts, 'actual Source impact weapon content required')
                    const definition = readOriginalWeaponEyeCandyEntry(content, facts.prototypeId - 20, which)
                    check(definition.id === index, 'actual impact effect index differs')
                    if (definition.text !== null && definition.text !== '')
                      unsupported('4377C0 populated weapon impact effect', c)
                    return 0
                  },
                },
                context,
              ),
            zeroDamageEffect: statusEffects,
            damageEffect: (target, kind, _unused, packet) => {
              sameImpact(packet)
              check(target === receiver.sourcePath, 'actual declared damage effect target required')
              originalDamageEffects(
                {
                  guard: body => draft.guard(body),
                  processingMode: () => {
                    sameImpact(packet)
                    return _self._p_attackProcessingGate.value
                  },
                  intField: (id, field) => {
                    sameImpact(packet)
                    if (id === scope.options.player.sourcePath && field === 0xfd)
                      return read.controlledPcFlags()
                    check(id === receiver.sourcePath, 'actual Source damage-effect read required')
                    return read.intField(receiver, field)
                  },
                  controlledPc: () => {
                    sameImpact(packet)
                    return scope.options.player.sourcePath
                  },
                  violenceFilter: () => {
                    sameImpact(packet)
                    return _self._p_impactPcPolicy.violenceFilter
                  },
                  allocate: request => {
                    sameImpact(packet)
                    check(
                      request.targetId === target &&
                        request.list === 'anim' &&
                        request.animate === 1 &&
                        request.duplicateLimit === 3 &&
                        request.requestedScale === 4 &&
                        request.flags === 0 &&
                        request.cause === -1,
                      'actual native damage descriptor required',
                    )
                    const operation = moveWork.impact
                    check(
                      operation && operation.context === packet,
                      'actual retained damage-effect operation required',
                    )
                    operation.effectRequest = animationFreeze({ ...request })
                    if (!_self._p_damageContent) unsupported('4CCF70 native damage Goal45 allocation', c)
                    _self._p_allocateDamageEffect(w, request, draft, () => sameImpact(packet))
                  },
                  statusEffects,
                },
                target,
                kind,
                packet,
              )
            },
          },
          impact,
        )
      },
      inputRecipient(),
    )
  }
  host.invokeScript = request => {
    _self._p_projectileContext(w, p, draft, c)
    const point = request.attachmentPoint,
      actorId = scope.pair.actor.sourcePath,
      targetId = recipient().sourcePath
    check(request.extraData === 0, 'actual native impact Script extraData0 required')
    if (point === 7 || point === 8 || point === 34 || point === 35)
      check(
        weapon &&
          request.attacheeId === weapon.sourcePath &&
          request.triggererId === actorId &&
          request.extraObjectId === targetId,
        'actual retained weapon impact Script roles required',
      )
    else
      check(
        point === 26 &&
          request.attacheeId === actorId &&
          request.triggererId === targetId &&
          request.extraObjectId === null,
        'actual retained Attacked26 Script roles required',
      )
    const attachmentId = request.attacheeId + '#' + point,
      binding = draft.attachmentBinding(attachmentId)
    // The Engine owns recovered attachments and pending removals or
    // replacements. An absent current binding follows native default;
    // never resurrect a slot from immutable import metadata here.
    if (!binding) return undefined
    return draft.invoke({
      scriptId: binding.scriptId,
      attachmentId: binding.id,
      attachmentPoint: point,
      triggererId: request.triggererId,
      attacheeId: request.attacheeId,
      extraId: request.extraObjectId,
      playerId: scope.options.player.id,
    })
  }
  // These are explicit fault boundaries. Reaching one rolls back all
  // earlier ART/path/pose writes; absent operations never report success.
  for (const name of ['distance', 'setProjectileScale', 'processTargetAi', 'throwingRange'])
    Object.defineProperty(host, name, { value: blocked(name), enumerable: true })
  try {
    processOriginalProjectileStep(host as OriginalRangedAttackHost, {
      ...request,
      previousLocation: request.nextLocation,
    })
  } finally {
    npcClear(nodes)
    npcClear(lists)
  }
}
