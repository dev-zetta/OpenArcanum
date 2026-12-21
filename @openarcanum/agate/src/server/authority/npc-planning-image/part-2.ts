import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import Visual from '../../../shared/entity/components/Visual'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type { AuthorityEntity, ActorEntity } from '../AuthorityTypes'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import type { AuthorityOriginalNpcRouteWorldOptions } from '../AuthorityOriginalNpcRouteWorld'
import type { AuthorityServer } from '../AuthorityServer'
import {
  captureAuthorityRuntimeReferencePlanningPopulation,
  disposeAuthorityRuntimeReferencePlanningPopulation,
  prepareAuthorityRuntimeReferencePlanningRewind,
  rebaseAuthorityRuntimeReferencePlanningAfterRewind,
  disposeAuthorityRuntimeReferencePlanningRewind,
  type PreparedRuntimeReferences,
  type AuthorityRuntimeReferencePlanningRewind,
  captureAuthorityRuntimeReferenceSpatialView,
  disposeAuthorityRuntimeReferenceSpatialView,
  type AuthorityRuntimeReferencePlanningPopulation,
} from '../AuthorityRuntimeReferences'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder, {
  captureAuthoritySourceGroundPlanningImageForAttack,
  captureAuthoritySourceGroundPlanningImageForPc,
  captureAuthoritySourceGroundPlanningImageForNpc,
  captureAuthoritySourceGroundCanonicalSnapshot,
  readAuthoritySourceGroundCanonicalSeed,
  disposeAuthoritySourceGroundCanonicalSnapshot,
  assertAuthoritySourceGroundPlanningImage,
  disposeAuthoritySourceGroundPlanningImage,
  prepareAuthoritySourceGroundPlanningRewind,
  rebaseAuthoritySourceGroundPlanningAfterRewind,
  disposeAuthoritySourceGroundPlanningRewind,
  type PreparedSourceGroundOrder,
  type AuthoritySourceGroundPlanningRewind,
  type AuthoritySourceGroundPlanningImage,
  type AuthoritySourceGroundCanonicalSnapshot,
} from '../AuthoritySourceGroundOrder'
import {
  captureAuthorityResourcePlanningLife,
  assertAuthorityResourcePlanningLife,
  reviewAuthorityResourcePlanningLife,
  discardAuthorityResourcePlanningLife,
} from '../AuthorityResources'
import {
  captureAuthorityResourceCollisionLife,
  assertAuthorityResourceCollisionLife,
  reviewAuthorityResourceCollisionLife,
  discardAuthorityResourceCollisionLife,
} from '../AuthorityResources'
import {
  captureAuthorityOriginalNpcMotionPlanningState,
  assertAuthorityOriginalNpcMotionPlanningState,
} from '../AuthorityOriginalNpcMotion'
import {
  captureAuthorityOriginalPcMotionPlanningState,
  assertAuthorityOriginalPcMotionPlanningState,
  assertAuthorityOriginalPcMotionPlanningBeforeEngineUndo,
} from '../AuthorityOriginalPcMotion'
import {
  captureAuthorityOriginalCurrentAidPcPlanningState,
  assertAuthorityOriginalCurrentAidPcPlanningState,
  captureAuthorityOriginalCurrentAidPlanningState,
  assertAuthorityOriginalCurrentAidPlanningState,
  captureAuthorityOriginalCurrentAidAttackPlanningState,
  assertAuthorityOriginalCurrentAidAttackPlanningState,
  assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo,
} from '../AuthorityOriginalCurrentAid'
import { captureAuthorityAiPlanningOffsets, assertAuthorityAiPlanningOffsets } from '../AuthorityAi'
import {
  readAuthorityOriginalSourcePcPlanningOwners,
  readAuthorityOriginalNpcPlanningOwners,
  readAuthorityOriginalNpcRouteEditor,
  assertAuthorityOriginalNpcRouteSceneryGoalPolicy,
  readAuthorityOriginalAttackPlanningOwners,
  readAuthorityOriginalSourceAttackNativeOwners,
} from '../AuthorityOriginalSpellWorld'
import {
  captureAuthorityEditorNpcPlanningSupplement,
  assertAuthorityEditorNpcPlanningSupplement,
  reviewAuthorityEditorNpcPlanningSupplement,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  captureOriginalPortalPlanningSupplement,
  assertOriginalPortalPlanningSupplement,
  reviewOriginalPortalPlanningSupplement,
} from '../DoorInteractions'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn as own,
  readAuthorityRawPlanningField as field,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import { originalActorSceneryArtRotation } from '../OriginalActorScenery'
import { originalSpellLocationInDirection, originalSpellRotationBetween } from '../OriginalSpellGeometry'
import { captureOriginalRouteTerrainPlanningCells, readOriginalRouteTerrainBlocked } from '../OriginalItemBirthTerrain'
import { originalGroundObjectOrderKey } from '../OriginalGroundObjectOrder'
import {
  OriginalPcPortalPermissionRequired,
  type OriginalPcPortalPermission,
  queryOriginalPcMovementGeometry,
  type OriginalPcMovementGeometryResult,
  queryOriginalPcProbeCollision,
  type OriginalPcProbeCollisionResult,
  queryOriginalPcNearCollision,
  type OriginalPcNearCollisionResult,
  searchOriginalPcPlanningImage,
  searchOriginalNpcPlanningImage,
  originalNpcPlanningWindowOpen,
  type OriginalNpcPlanningData,
  type OriginalNpcPlanningRow,
  type OriginalNpcPlanningBudget,
  type OriginalNpcPlanningPolicy,
  type OriginalNpcPlanningSearchResult,
} from '../OriginalNpcPlanningSearch'
import type { OriginalGreedyPathRequest } from '../OriginalGreedyPath'
import OriginalConversationState, {
  captureOriginalSocialPlanningLeader,
  readOriginalSocialPlanningLeader,
  assertOriginalSocialPlanningLeader,
  disposeOriginalSocialPlanningLeader,
  assertOriginalSocialPlanningBeforeEngineUndo,
} from '../OriginalConversationState'
import type OriginalPortalActions from '../OriginalPortalActions'
import type { OriginalPortalOwnerBindings } from '../OriginalPortalActions'
import {
  invokeOriginalPcPlanningPortalPermission,
  invokeOriginalPcItemUsePortalUse,
  invokeOriginalNativePortalPermission,
  invokeOriginalNativePortalUse,
} from '../OriginalPortalActions'
import {
  assertAmbient,
  assertEngine,
  attackRoutes,
  captureEngine,
  capturedGroundSeed,
  check,
  copyPcPlanningRequest,
  fail,
  live,
  metadataEngine,
  nativePortalOperation,
  nativeRayGet,
  nativeRaySet,
  pcPlanningRoutes,
  pcPortalRemove,
  pcPortalScopes,
  pcPortalUseScopes,
  planningReceipt,
  push,
  readLeader,
  releaseEngine,
  requireAbsent,
  reviewGround,
  reviewPopulation,
  same,
  samePoint,
  visualCurrent,
  type AuthorityOriginalAttackRayFact,
  type AuthorityOriginalNpcPlanningReservation,
  type AuthorityOriginalPcPortalInvocation,
  type AuthorityOriginalPcPortalUseInvocation,
  type AuthorityOriginalPcProbeNext,
  type AuthorityOriginalPcProbeOrigin,
  type PlanningOptions,
  type PlanningRole,
} from './part-1'

export function materialize(
  role: PlanningRole,
  o: PlanningOptions,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  assertAmbient()
  const cleanups: (() => void)[] = [],
    retainCleanup = (cleanup: () => void) => {
      push.call(cleanups, cleanup)
    },
    raw = createAuthorityRawPlanningData()
  retainCleanup(() => disposeAuthorityRawPlanningData(raw))
  let disposed = false,
    stage = 'Server roles'
  const dispose = () => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    for (let i = cleanups.length - 1; i >= 0; i--)
      try {
        cleanups[i]!()
      } catch (error) {
        errors.push(error)
      }
    cleanups.length = 0
    if (errors.length) throw new AggregateError(errors, 'NPC planning reservation cleanup failed')
  }
  try {
    // Match World's existing late Server bridge: importing Server eagerly
    // here would enter its World.prototype captures before World initializes.
    const {
      captureAuthorityServerNpcPlanningServices,
      readAuthorityServerNpcPlanningServices,
      assertAuthorityServerNpcPlanningServices,
      disposeAuthorityServerNpcPlanningServices,
    } = require('../AuthorityServer') as typeof import('../AuthorityServer')
    const run = role.kind === 'run' ? role : null,
      attack = role.kind === 'attack' ? role : null,
      pcRole = role.kind === 'pc' ? role : null,
      services = run ? captureAuthorityServerNpcPlanningServices(run.server, run.route, run.options) : null
    if (pcRole)
      retainCleanup(() => pcPlanningRoutes().disposeAuthorityServerPcPlanningServices(pcRole.server, pcRole.services))
    if (run && services) retainCleanup(() => disposeAuthorityServerNpcPlanningServices(run.server, services))
    const owners =
        run && services
          ? readAuthorityServerNpcPlanningServices(run.server, services, run.route, run.options)
          : pcRole
            ? pcRole.owners
            : attack!.owners,
      worldOwners = run
        ? readAuthorityOriginalNpcPlanningOwners(o.world, run.options)
        : pcRole
          ? pcRole.worldOwners
          : attack!.worldOwners,
      npc = run
        ? live((owners as import('../AuthorityServer').AuthorityServerNpcPlanningServiceOwners).npcMotion)
        : null,
      pc = live(owners.pcMotion),
      aid = live(owners.currentAid)
    check(
      worldOwners.pcMotion === pc && worldOwners.currentAid === aid && (!run || npc === run.options.motion),
      'Server/World motion roles differ',
    )
    check(worldOwners.pcInputs, 'actual PC motion input owner required')
    const engine = own(raw, o.scripts, 'engine') as ScriptEngine,
      script = captureEngine.call(engine, draft)
    retainCleanup(() => releaseEngine.call(engine, script.proof))
    check(
      !script.values.pendingTravel && !script.values.pendingRegistration,
      'planning cannot mix travel or allocation registration',
    )
    stage = 'reference population'
    let population = captureAuthorityRuntimeReferencePlanningPopulation(o.references),
      referenceRewind: AuthorityRuntimeReferencePlanningRewind | undefined
    retainCleanup(() => {
      if (referenceRewind) disposeAuthorityRuntimeReferencePlanningRewind(o.references, referenceRewind)
      disposeAuthorityRuntimeReferencePlanningPopulation(o.references, population)
    })
    const nativeAidEarly = attack
      ? captureAuthorityOriginalCurrentAidAttackPlanningState(aid, attack.native, attack.capture, draft)
      : null
    if (nativeAidEarly) retainCleanup(() => nativeAidEarly.dispose())
    const pcAidEarly = pcRole ? captureAuthorityOriginalCurrentAidPcPlanningState(aid, o.world, o.player, draft) : null
    if (pcAidEarly) retainCleanup(() => pcAidEarly.dispose())
    stage = 'Ground rows'
    let ground =
        attack && nativeAidEarly
          ? captureAuthoritySourceGroundPlanningImageForAttack(
              o.ground,
              population,
              attack.native,
              attack.capture,
              nativeAidEarly,
              draft,
            )
          : pcRole && pcAidEarly
            ? captureAuthoritySourceGroundPlanningImageForPc(
                o.ground,
                population,
                pcRole.server,
                pcRole.services,
                o.world,
                o.player,
                pcAidEarly,
                draft,
              )
            : captureAuthoritySourceGroundPlanningImageForNpc(o.ground, population),
      groundRewind: AuthoritySourceGroundPlanningRewind | undefined,
      groundRebased = false
    retainCleanup(() => {
      if (groundRewind) disposeAuthoritySourceGroundPlanningRewind(o.ground, groundRewind)
      disposeAuthoritySourceGroundPlanningImage(o.ground, ground)
    })
    stage = 'NPC motion'
    const { value: groundData, actors } = capturedGroundSeed(o, ground, population),
      npcState =
        run && npc
          ? captureAuthorityOriginalNpcMotionPlanningState(
              npc,
              {
                manager: o.manager,
                map: o.map,
                player: o.player,
                actor: o.actor,
                scripts: o.scripts,
                resources: o.resources,
                references: o.references,
                inputs: run.options.inputs,
              },
              draft,
            )
          : null
    if (npcState) retainCleanup(() => npcState.dispose())
    stage = 'PC motion'
    const pcState = captureAuthorityOriginalPcMotionPlanningState(
      pc,
      {
        manager: o.manager,
        map: o.map,
        player: o.player,
        scripts: o.scripts,
        resources: o.resources,
        references: o.references,
        currentAid: aid,
        inputs: worldOwners.pcInputs,
      },
      draft,
    )
    retainCleanup(() => pcState.dispose())
    stage = 'current artwork'
    const aidState =
      nativeAidEarly ??
      pcAidEarly ??
      captureAuthorityOriginalCurrentAidPlanningState(
        aid,
        {
          manager: o.manager,
          map: o.map,
          player: o.player,
          scripts: o.scripts,
          resources: o.resources,
          content: worldOwners.currentAidContent,
        },
        draft,
      )
    if (!nativeAidEarly && !pcAidEarly) retainCleanup(() => aidState.dispose())
    stage = 'AI offsets'
    const aiRow = owners.ais.find(row => row.mapId === o.map.id)
    check(aiRow, 'selected map lacks genuine Server AI association')
    const mapActorIndices = groundData.rows
        .filter(row => row.active && row.pose?.mapId === o.map.id && row.actorIndex !== null)
        .map(row => row.actorIndex!),
      mapActors = mapActorIndices.map(index => actors[index]!),
      ai = aiRow.owner ? live(aiRow.owner) : null,
      aiState = ai ? captureAuthorityAiPlanningOffsets(ai, o.map, mapActors) : null
    if (aiState) retainCleanup(() => aiState.dispose())
    stage = 'Editor script facts'
    const editor = captureAuthorityEditorNpcPlanningSupplement(
      run
        ? readAuthorityOriginalNpcRouteEditor(o.world, run.options)
        : pcRole
          ? live(pcRole.owners.editor)
          : live(attack!.owners.editor),
      {
        manager: o.manager,
        map: o.map,
        player: o.player,
        scripts: o.scripts,
        references: o.references,
        resources: o.resources,
        doors: o.doors,
        sources: o.sources,
      },
    )
    retainCleanup(() => editor.dispose())
    stage = 'Door state'
    const doors = captureOriginalPortalPlanningSupplement(o.doors, o.map, draft)
    retainCleanup(() => doors.dispose())
    const currentLockFlags = new Map<AuthorityEntity, number>()
    for (const row of doors.lockRows) {
      const actor = live(row.actor)
      currentLockFlags.set(actor, row.flags)
    }
    const lifeActors: AuthorityEntity[] = [],
      lifeIndices = new Map<number, number>()
    for (const row of groundData.rows)
      if (
        row.active &&
        row.pose?.mapId === o.map.id &&
        (row.typeId === 15 || row.typeId === 16) &&
        row.actorIndex !== null
      ) {
        lifeIndices.set(row.actorIndex, lifeActors.length)
        lifeActors.push(live(actors[row.actorIndex]!))
      }
    stage = 'canonical resources'
    const life = captureAuthorityResourcePlanningLife(o.resources, draft, lifeActors)
    retainCleanup(() => discardAuthorityResourcePlanningLife(life.proof, o.resources))
    assertAmbient()
    stage = 'party leader'
    const socialBindings = { map: o.map, player: o.player, catalog: o.catalog, engine },
      id = own(raw, o.actor, 'sourcePath') as string
    // Request planning precedes433C80's Social admission. Enroll the actual
    // PC-leader operand before retaining its passive party proof, so that
    // later reads share this same genuine candidate rather than replacing it.
    // Selected animation callbacks keep their existing lazy enrollment.
    if (
      attack &&
      attackRoutes().readAuthorityOriginalAttackNativePlanningOrigin(attack.native, attack.capture, draft) === 'request'
    )
      readLeader.call(o.social, id, draft)
    let social = pcRole ? null : captureOriginalSocialPlanningLeader(o.social, socialBindings, draft, id)
    retainCleanup(() => {
      if (social) disposeOriginalSocialPlanningLeader(o.social, social)
    })
    assertAmbient()
    const leader = social
      ? readOriginalSocialPlanningLeader(o.social, social, draft)
      : Object.freeze({ candidatePcLeaderId: null, committedPcLeaderId: null })
    check(
      leader.candidatePcLeaderId === leader.committedPcLeaderId,
      'pending party topology has no admitted route prefix',
    )
    stage = 'scalar projection'
    const offsets = new Map<number, readonly [number, number] | null>(),
      words = new Map<number, number>(),
      editorIndices = new Map<number, number>(),
      doorIndices = new Map<number, number>(),
      actorIndices = new Map<object, number>(),
      aiWords = new Set<number>(),
      off = new Map(script.values.off),
      bound = new Set(script.values.boundAttachmentIds)
    for (let index = 0; index < actors.length; index++) {
      const actor = live(actors[index]!)
      actorIndices.set(actor, index)
      own(raw, actor, 'id')
      own(raw, actor, 'sourcePath')
    }
    const project = (
      row: { actor: WeakRef<AuthorityEntity>; offset: readonly [number, number] | null; currentAid: number | null },
      override = false,
    ) => {
      const index = actorIndices.get(live(row.actor))
      check(index !== undefined, 'motion supplement has no Ground allocation')
      if (row.offset !== null && (override || !offsets.has(index))) offsets.set(index, row.offset)
      if (row.currentAid !== null) {
        check(!aiWords.has(index), 'AI pose projection overlaps a Native current-word owner')
        words.set(index, row.currentAid)
      }
    }
    if (aiState)
      for (const row of aiState.rows) {
        project(row)
        if (row.currentAid !== null) aiWords.add(actorIndices.get(live(row.actor))!)
      }
    project(pcState.row, true)
    if (npcState) project(npcState.row, true)
    for (const row of aidState.rows) project(row)
    const nativeAid =
      aidState.profile === 'original-current-aid-attack-planning-state-v1' ||
      aidState.profile === 'original-current-aid-pc-planning-state-v1'
        ? aidState
        : null
    if (nativeAid?.selected) project(nativeAid.selected, true)
    for (let index = 0; index < editor.rows.length; index++) {
      const actorIndex = actorIndices.get(live(editor.rows[index]!.actor))
      check(actorIndex !== undefined, 'Editor supplement has no current Ground allocation')
      editorIndices.set(actorIndex, index)
    }
    for (let index = 0; index < doors.rows.length; index++) {
      const actorIndex = actorIndices.get(live(doors.rows[index]!.actor))
      check(actorIndex !== undefined, 'Door supplement has no current Ground allocation')
      doorIndices.set(actorIndex, index)
    }
    const selected = groundData.rows.filter(row => row.active && row.pose?.mapId === o.map.id),
      indices = new Map<string, number>(),
      portalIds = new Map<number, string>(),
      rows: OriginalNpcPlanningRow[] = [],
      rayFacts: AuthorityOriginalAttackRayFact[] = [],
      editorForRow: number[] = [],
      doorForRow: number[] = []
    let pcLeader: OriginalNpcPlanningData['pcLeader'] = null,
      raySource: Readonly<{ low: number; high: number }> | null = null,
      rayTarget: Readonly<{ low: number; high: number }> | null = null
    for (const row of selected) {
      const index = rows.length,
        base = row.raw
      check(base && row.pose && row.recordedScreenOffset, 'active Ground row lacks captured facts')
      indices.set(row.key, index)
      const actor = row.actorIndex === null ? null : live(actors[row.actorIndex]!),
        editorIndex = row.actorIndex === null ? undefined : editorIndices.get(row.actorIndex),
        doorIndex = row.actorIndex === null ? undefined : doorIndices.get(row.actorIndex),
        source = editorIndex === undefined ? null : editor.rows[editorIndex]!,
        door = doorIndex === undefined ? null : doors.rows[doorIndex]!,
        offset = row.actorIndex === null ? base.baseOffset : (offsets.get(row.actorIndex) ?? base.baseOffset)
      check(samePoint(offset, row.recordedScreenOffset), 'authoritative motion/AI offset differs from linked order')
      let currentArt = row.actorIndex === null ? base.visualRawAid : (words.get(row.actorIndex) ?? base.visualRawAid)
      if (actor && (row.typeId === 0 || row.typeId === 1)) {
        const visual = own(raw, actor, 'visual')
        check(
          visual && field(raw, visual, 'getCurrent') === visualCurrent,
          'Wall/Portal requires canonical DATA Visual current reader',
        )
        if (door?.available) {
          check(door.rawId !== null && door.rawId === currentArt, 'Door/Visual current words differ')
          currentArt = door.currentAid ?? door.rawId
        }
      }
      const orderKey = originalGroundObjectOrderKey({
          id: row.key,
          type: row.typeId,
          baseFlags: base.effectiveBaseFlags,
          screenOffset: offset,
          currentArtId: currentArt,
          ...(base.sceneryFlags.available ? { sceneryFlags: base.sceneryFlags.value } : {}),
        }),
        ordering =
          '[' +
          row.typeId +
          ',' +
          (base.effectiveBaseFlags & 4) +
          ',' +
          (row.typeId === 3 && (base.effectiveBaseFlags & 4) !== 0 && base.sceneryFlags.available
            ? base.sceneryFlags.value & 0x200
            : 0) +
          ',' +
          orderKey[0] +
          ',' +
          orderKey[1] +
          ']'
      check(ordering === row.ordering, 'actual current word/offset differs from recorded linked ordering')
      let flags = door?.available
        ? ((base.effectiveBaseFlags | (door.setFlags ?? 0)) & ~(door.clearFlags ?? 0)) >>> 0
        : base.effectiveBaseFlags
      if (actor === o.actor) raySource = row.handle
      if (actor === (attack ? attack.target : o.player)) rayTarget = row.handle
      if (actor) {
        const sourcePath = own(raw, actor, 'sourcePath') as string,
          actorId = own(raw, actor, 'id') as string,
          candidate = off.has(actorId) && actor === o.player ? off.get(actorId) : off.get(sourcePath)
        if (candidate !== undefined) flags = (candidate ? flags | 2 : flags & ~2) >>> 0
        if (actor === o.player && off.has(actorId) && off.has(sourcePath))
          check(off.get(actorId) === off.get(sourcePath), 'PC Off aliases differ')
        if (
          leader.candidatePcLeaderId !== null &&
          (leader.candidatePcLeaderId === actorId || leader.candidatePcLeaderId === sourcePath)
        ) {
          check(actor === o.player, 'only actual controlled PC leader admitted')
          pcLeader = row.handle
        }
        portalIds.set(index, sourcePath + '#3')
      }
      // A live Window has Portal flags and an original Unlock slot, but no
      // interactive Door controller. Its actual CURRENT_AID supplies open state.
      const portalOpen =
          door?.available && door.open !== null
            ? door.open
            : row.typeId === 1
              ? originalNpcPlanningWindowOpen(currentArt)
              : null,
        resourceIndex = row.actorIndex === null ? undefined : lifeIndices.get(row.actorIndex),
        resource = resourceIndex === undefined ? undefined : life.rows[resourceIndex],
        bootstrap = source?.sceneryBootstrap,
        empty =
          bootstrap &&
          base.sceneryFlags.available &&
          (bootstrap.flags & 0x10) === 0 &&
          (base.sceneryFlags.value & 0x10) === 0 &&
          bootstrap.fore.length === 7 &&
          bootstrap.back.length === 7 &&
          bootstrap.underlay.length === 4 &&
          [...bootstrap.fore, ...bootstrap.back, ...bootstrap.underlay].every(word => word === 0xffffffff)
      rows.push(
        Object.freeze({
          handle: row.handle,
          type: row.typeId,
          baseFlags: flags,
          currentArt,
          spellFlags:
            nativeAid?.selected && actor === live(nativeAid.selected.actor)
              ? nativeAid.selected.spellFlags
              : base.spellFlags.available
                ? base.spellFlags.value
                : (source?.spellFallback ?? null),
          dead: resource && resource.status !== 'unavailable' ? resource.life === 'dead' : null,
          portal:
            row.typeId === 1 && portalOpen !== null && base.portalFlags.available && actor
              ? Object.freeze({
                  flags: currentLockFlags.get(actor) ?? base.portalFlags.value,
                  open: portalOpen,
                  unlock:
                    bound.has(portalIds.get(index)!) || source?.portalUnlock === 'bound'
                      ? 'bound'
                      : (source?.portalUnlock ?? 'unavailable'),
                })
              : null,
          sceneryGoals: empty ? 'empty' : bootstrap ? 'unsupported' : 'unavailable',
        }),
      )
      const fact = rows[index]!
      rayFacts.push(
        Object.freeze({
          type: fact.type,
          flags: fact.baseFlags,
          currentArt: fact.currentArt,
          spellFlags: fact.spellFlags,
          dead: fact.dead,
          portalOpen,
          location: Object.freeze({ low: row.pose.location[1], high: row.pose.location[0] }),
          offset: Object.freeze([offset[0], offset[1]]) as readonly [number, number],
          offInstalled: ((flags ^ base.effectiveBaseFlags) & 2) === 0,
        }),
      )
      editorForRow.push(editorIndex ?? -1)
      doorForRow.push(doorIndex ?? -1)
    }
    check(leader.candidatePcLeaderId === null || pcLeader !== null, 'PC leader has no active allocation')
    const mapId = own(raw, o.map, 'id') as string,
      width = own(raw, o.map, 'width') as number,
      height = own(raw, o.map, 'height') as number
    check(
      typeof width === 'number' &&
        Number.isSafeInteger(width) &&
        width > 0 &&
        width <= 0x1ffffff &&
        typeof height === 'number' &&
        Number.isSafeInteger(height) &&
        height > 0 &&
        height <= 0x1ffffff,
      'native map dimensions must be positive bounded integer DATA',
    )
    const rayBuckets = new Map(
      groundData.loaded
        .filter(row => row.tile.mapId === mapId)
        .map(row => [
          row.tile.location[0] + ',' + row.tile.location[1],
          row.keys.map(key => {
            const index = indices.get(key)
            check(index !== undefined, 'ray loaded key has no active image row')
            return index
          }),
        ]),
    )
    const rayHandles = new Map(rows.map((row, index) => [row.handle.low + ':' + row.handle.high, index])),
      raySpellRows = new Set<number>(),
      rayPortalRows = new Set<number>()
    const pcFact = (target: Readonly<{ low: number; high: number }>): AuthorityOriginalAttackRayFact => {
      const index = rayHandles.get(target.low + ':' + target.high)
      check(
        index !== undefined && rayFacts[index]!.offInstalled,
        'PC planning fact requires an actual installed active operand',
      )
      return rayFacts[index]!
    }
    const pcPermissions: OriginalPcPortalPermission[] = []
    const pcPermission = (handle: Readonly<{ low: number; high: number }>, rotation: number): number => {
      check(
        pcRole && Number.isInteger(rotation) && rotation >= 0 && rotation < 8,
        'actual PC Portal permission direction required',
      )
      review()
      const cached = pcPermissions.find(
        p => p.portal.low === handle.low && p.portal.high === handle.high && p.rotation === rotation,
      )
      if (cached) return cached.code
      const index = rayHandles.get(handle.low + ':' + handle.high),
        row = index === undefined ? undefined : selected[index],
        fact = index === undefined ? undefined : rows[index]
      check(
        row &&
          fact?.portal?.unlock === 'unbound' &&
          row.typeId === 1 &&
          row.actorIndex !== null &&
          pcPermissions.length < 256,
        'PC Portal dependency requires an actual absent Unlock and allocated Portal',
      )
      const id = portalIds.get(index!)
      check(id, 'PC Portal has no Source attachment identity')
      requireAbsent.call(engine, draft, id)
      const owner = pcRole.owners.portalActions && live(pcRole.owners.portalActions)
      check(owner, 'actual PC Portal action service required')
      rayPortalRows.add(index!)
      const scope = {
          active: true,
          owner: new WeakRef(owner),
          draft: new WeakRef(draft),
          claim: Object.freeze({
            operation: 'permission' as const,
            actor: o.player,
            player: o.player,
            portal: live(actors[row.actorIndex]!),
            rotation,
            bindings: { map: o.map, doors: o.doors, scripts: o.scripts, ownership: o.ownership, social: o.social },
            validate: () => {
              check(scope.active, 'PC default Portal invocation expired')
              pcPlanningRoutes().assertAuthorityServerPcPlanningServices(
                pcRole.server,
                pcRole.services,
                o.world,
                o.player,
                draft,
              )
              review()
            },
          }),
        },
        token = Object.freeze({}) as AuthorityOriginalPcPortalInvocation
      nativeRaySet.call(pcPortalScopes, token, scope)
      try {
        scope.claim.validate()
        const code = invokeOriginalPcPlanningPortalPermission(owner, token, draft)
        scope.claim.validate()
        pcPermissions.push(Object.freeze({ portal: handle, rotation, code }))
        return code
      } finally {
        scope.active = false
        pcPortalRemove.call(pcPortalScopes, token)
      }
    }
    const withPcPermissions = <T>(solve: (permissions: readonly OriginalPcPortalPermission[]) => T): T => {
      for (let attempt = 0; attempt <= 256; attempt++) {
        try {
          return solve(pcPermissions)
        } catch (error) {
          if (!pcRole || !(error instanceof OriginalPcPortalPermissionRequired)) throw error
          check(
            !pcPermissions.some(
              p =>
                p.portal.low === error.portal.low &&
                p.portal.high === error.portal.high &&
                p.rotation === error.rotation,
            ),
            'PC Portal dependency replay made no progress',
          )
          pcPermission(error.portal, error.rotation)
        }
      }
      return fail('PC Portal permission dependency limit reached')
    }
    let result: OriginalNpcPlanningSearchResult | undefined,
      started = false
    const results: (
      | OriginalNpcPlanningSearchResult
      | OriginalPcNearCollisionResult
      | OriginalPcMovementGeometryResult
      | OriginalPcProbeCollisionResult
    )[] = []
    const assert = (rewound = false) => {
      check(!disposed, 'planning reservation is disposed')
      check(!pcRole || !rewound, 'read-only PC planning has no outer-undo permission')
      assertAmbient()
      assertAuthorityRawPlanningData(raw)
      if (pcRole)
        pcPlanningRoutes().assertAuthorityServerPcPlanningServices(
          pcRole.server,
          pcRole.services,
          o.world,
          o.player,
          draft,
        )
      if (run && services) assertAuthorityServerNpcPlanningServices(run.server, services, run.route, run.options)
      if (attack)
        attackRoutes().assertAuthorityOriginalAttackNativePlanningWorldServices(
          attack.native,
          attack.capture,
          draft,
          rewound ? 'outer-undo' : 'pre-motion',
        )
      // Ground owns this exact population and performs its complete passive
      // review before its own DATA/Source tail. Do not repeat the same proof.
      assertAuthoritySourceGroundPlanningImage(o.ground, ground, population)
      if (attack && rewound) metadataEngine.call(engine, script.proof, draft)
      else assertEngine.call(engine, script.proof, draft, rewound)
      const phase = rewound ? 'outer-undo' : 'pre-motion'
      if (npcState && npc) assertAuthorityOriginalNpcMotionPlanningState(npcState, npc, draft, phase)
      if (attack && rewound)
        assertAuthorityOriginalPcMotionPlanningBeforeEngineUndo(
          pcState,
          pc,
          draft,
          attack.native,
          attack.capture,
          attack.state,
        )
      else assertAuthorityOriginalPcMotionPlanningState(pcState, pc, draft, phase)
      if (pcRole && pcAidEarly)
        assertAuthorityOriginalCurrentAidPcPlanningState(aid, pcAidEarly, o.world, o.player, draft, phase)
      else if (attack && nativeAidEarly) {
        if (rewound)
          assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(
            nativeAidEarly,
            aid,
            attack.native,
            attack.capture,
            draft,
          )
        else
          assertAuthorityOriginalCurrentAidAttackPlanningState(
            nativeAidEarly,
            aid,
            attack.native,
            attack.capture,
            draft,
            phase,
          )
      } else
        assertAuthorityOriginalCurrentAidPlanningState(
          aidState as import('../AuthorityOriginalCurrentAid').AuthorityOriginalCurrentAidPlanningState,
          aid,
          draft,
          phase,
        )
      if (aiState && ai) assertAuthorityAiPlanningOffsets(aiState, ai, o.map)
      assertAuthorityEditorNpcPlanningSupplement(editor)
      assertOriginalPortalPlanningSupplement(doors)
      assertAuthorityResourcePlanningLife(life.proof, o.resources, draft)
      if (social) {
        if (attack && rewound)
          assertOriginalSocialPlanningBeforeEngineUndo(
            o.social,
            social,
            draft,
            attack.native,
            attack.capture,
            attack.state,
          )
        else assertOriginalSocialPlanningLeader(o.social, social, draft, rewound)
      }
    }
    const review = (rewound = false) => {
      assert(rewound)
      reviewPopulation.call(o.references)
      reviewGround.call(o.ground)
      reviewAuthorityResourcePlanningLife(life.proof, o.resources, draft)
      reviewAuthorityEditorNpcPlanningSupplement(editor, [
        ...new Set([...raySpellRows, ...rayPortalRows].map(index => editorForRow[index]!).filter(index => index >= 0)),
      ])
      reviewOriginalPortalPlanningSupplement(doors, [
        ...new Set([...rayPortalRows].map(index => doorForRow[index]!).filter(index => index >= 0)),
      ])
      for (const result of results) {
        const editorReached = new Set(
            [...result.spellRows, ...result.sceneryGoalRows, ...result.portalPermissionRows]
              .map(index => editorForRow[index]!)
              .filter(index => index >= 0),
          ),
          doorReached = new Set(
            [...result.portalStateRows, ...result.portalPermissionRows]
              .map(index => doorForRow[index]!)
              .filter(index => index >= 0),
          )
        reviewAuthorityEditorNpcPlanningSupplement(editor, [...editorReached])
        reviewOriginalPortalPlanningSupplement(doors, [...doorReached])
        if (result.sceneryGoalRows.length) {
          if (pcRole)
            pcPlanningRoutes().assertAuthorityServerPcPlanningSceneryGoalPolicy(
              pcRole.server,
              pcRole.services,
              o.world,
              o.player,
              draft,
            )
          else if (run) assertAuthorityOriginalNpcRouteSceneryGoalPolicy(o.world, run.options)
          else {
            check(attack, 'actual Native Scenery role required')
            attackRoutes().assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy(
              attack.native,
              attack.capture,
              draft,
              rewound ? 'outer-undo' : 'pre-motion',
            )
          }
        }
      }
      assert(rewound)
    }
    let probeNext: AuthorityOriginalPcProbeNext | null = null
    const probeOrigins = new WeakMap<
        AuthorityOriginalPcProbeOrigin,
        { from: readonly [number, number]; used: boolean }
      >(),
      pcProbeSource = () => {
        review()
        check(pcRole && raySource, 'actual PC probe observation required')
        const index = rayHandles.get(raySource.low + ':' + raySource.high)
        check(index !== undefined, 'PC probe source absent')
        const fact = rayFacts[index]!
        check(
          fact.offInstalled &&
            fact.type === 15 &&
            fact.currentArt !== null &&
            (fact.offset[0] !== 0 || fact.offset[1] !== 0),
          'PC offset probe requires actual noncentered Source artwork',
        )
        return fact
      }
    const performSearch = (
      request: OriginalGreedyPathRequest,
      budget: OriginalNpcPlanningBudget,
      policy: OriginalNpcPlanningPolicy,
      offsetFrom?: readonly [number, number],
    ) => {
      check(
        !started || (attack && results.length < 2) || (pcRole && results.length < 4),
        'native image allows two approach attempts, PC observation four, ordinary image one',
      )
      if (attack)
        check(
          attackRoutes().readAuthorityOriginalAttackNativeActivePlanning(attack.native, draft) === attack.capture,
          'actual same Native body required for each search',
        )
      if (pcRole) {
        assertAmbient()
        request = copyPcPlanningRequest(request)
        const h = raySource,
          index = h ? rayHandles.get(h.low + ':' + h.high) : undefined,
          at = index === undefined ? null : rayFacts[index]!.location
        check(
          h && request.actor.low === h.low && request.actor.high === h.high,
          'PC search mover must be its actual controlled Reference',
        )
        check(
          at && request.from[0] === (offsetFrom?.[0] ?? at.low) && request.from[1] === (offsetFrom?.[1] ?? at.high),
          'PC search must start at its actual captured LOCATION or authorized probe step',
        )
      }
      started = true
      review()
      const data: OriginalNpcPlanningData = {
        limits: [height * 64, width * 64],
        rows,
        pcLeader,
        coverage: groundData.coverage
          .filter(row => row.mapId === mapId)
          .map(row => [row.sector[1], row.sector[0]] as const),
        loaded: groundData.loaded
          .filter(row => row.tile.mapId === mapId)
          .map(row => ({
            location: [row.tile.location[1], row.tile.location[0]] as const,
            rows: row.keys.map(key => {
              const index = indices.get(key)
              check(index !== undefined, 'loaded key has no active image row')
              return index
            }),
          })),
        terrain: captureOriginalRouteTerrainPlanningCells(o.terrain, mapId, request.from, request.target),
      }
      assert()
      result = pcRole
        ? withPcPermissions(portalPermissions =>
            searchOriginalPcPlanningImage(
              { ...data, restrictionMode: pcRole.owners.restrictionMode, portalPermissions },
              request,
              budget,
              policy,
            ),
          )
        : searchOriginalNpcPlanningImage(data, request, budget, policy)
      results.push(result)
      assert()
      if (result.leaderRead) {
        check(social, 'PC search cannot enroll an NPC leader')
        const actual = readLeader.call(o.social, id, draft)
        check(actual === leader.candidatePcLeaderId, 'party leader changed during actual enrollment')
        disposeOriginalSocialPlanningLeader(o.social, social)
        social = captureOriginalSocialPlanningLeader(o.social, socialBindings, draft, id)
        const enrolled = readOriginalSocialPlanningLeader(o.social, social, draft)
        check(
          enrolled.candidatePcLeaderId === leader.candidatePcLeaderId &&
            enrolled.committedPcLeaderId === leader.committedPcLeaderId,
          'enrolled leader prefix differs',
        )
      }
      for (const index of result.absentUnlockRows) {
        const id = portalIds.get(index)
        check(id, 'reached absent Unlock has no executable Source attachment')
        requireAbsent.call(engine, draft, id)
      }
      review()
      return result
    }
    assert()
    return planningReceipt(
      {
        assert,
        review,
        dispose,
        search: (request, budget, policy) => performSearch(request, budget, policy),
        bindGroundRewind(prepared: PreparedSourceGroundOrder, references?: PreparedRuntimeReferences) {
          check(!pcRole, 'read-only PC planning cannot authorize Ground writes or rewind')
          check(!disposed && !groundRewind && !referenceRewind, 'planning Ground rewind already bound')
          if (references)
            referenceRewind = prepareAuthorityRuntimeReferencePlanningRewind(o.references, population, references)
          groundRewind = prepareAuthoritySourceGroundPlanningRewind(o.ground, ground, prepared, referenceRewind)
        },
        rewind() {
          check(!pcRole, 'read-only PC planning cannot authorize Ground rewind')
          check(!disposed, 'planning reservation is disposed')
          if (groundRewind && !groundRebased) {
            if (referenceRewind)
              population = rebaseAuthorityRuntimeReferencePlanningAfterRewind(o.references, referenceRewind)
            ground = rebaseAuthoritySourceGroundPlanningAfterRewind(
              o.ground,
              groundRewind,
              referenceRewind ? population : undefined,
            )
            groundRebased = true
          }
          assert(true)
        },
      },
      attack
        ? {
            editor: attack.owners.editor,
            ground: new WeakRef(o.ground),
            draft: new WeakRef(draft),
            query: (low, high, mask) => {
              check(
                !disposed && low >= 0 && high >= 0 && low < height * 64 && high < width * 64,
                'Native ray LOCATION outside actual map',
              )
              check(
                groundData.coverage.some(
                  row =>
                    row.mapId === mapId &&
                    row.sector[0] === Math.floor(high / 64) &&
                    row.sector[1] === Math.floor(low / 64),
                ),
                'Native ray reaches an unloaded Source sector',
              )
              // Ground supplies exact maintained link order. Mask filtering is native
              //4407C0 with the actual normal-game exclusions3; the real Editor still projects Off and fields.
              const handles = []
              for (const index of rayBuckets.get(high + ',' + low) ?? []) {
                if (((1 << rows[index]!.type) & mask) === 0) continue
                check(rayFacts[index]!.offInstalled, 'Native ray candidate Off requires installed spatial state')
                check(attack!.owners.queryExclusionMask === 3, 'actual normal-game ray exclusion policy required')
                if ((rows[index]!.baseFlags & attack!.owners.queryExclusionMask) === 0)
                  handles.push(rows[index]!.handle)
              }
              return Object.freeze(handles)
            },
            permissionRead: (low, high, rotation) => {
              const index = rayHandles.get(low + ':' + high),
                row = index === undefined ? undefined : selected[index]
              check(
                attack &&
                  row &&
                  row.typeId === 1 &&
                  row.actorIndex !== null &&
                  row.raw?.portalFlags.available &&
                  rayFacts[index!]!.offInstalled &&
                  (rows[index!]!.baseFlags & attack.owners.queryExclusionMask) === 0,
                'actual retained Native Portal allocation required',
              )
              return nativePortalOperation(
                attack.native,
                attack.capture,
                draft,
                { map: o.map, doors: o.doors, scripts: o.scripts, ownership: o.ownership, social: o.social },
                o.actor,
                o.player,
                live(actors[row.actorIndex]!),
                rotation,
                () => review(),
              )
            },
            read: (low, high, facet) => {
              check(!disposed, 'Native ray image disposed')
              const index = rayHandles.get(low + ':' + high)
              check(index !== undefined, 'Native ray handle is outside captured active map')
              const fact = rayFacts[index]!
              if (facet === 'flags')
                check(fact.offInstalled, 'uninstalled Source attack ray Off change requires a candidate spatial view')
              if (facet === 'spell') {
                check(fact.spellFlags !== null, 'reached Native ray Spell flags unavailable')
                raySpellRows.add(index)
              }
              if (facet === 'portal') {
                check(fact.portalOpen !== null, 'reached Native ray Portal state unavailable')
                rayPortalRows.add(index)
              }
              if (facet === 'life')
                check(
                  fact.dead !== null,
                  'reached Native ray canonical life unavailable: ' +
                    selected[index]!.key +
                    ' (' +
                    low +
                    ':' +
                    high +
                    ')',
                )
              return fact
            },
            review: (source, target) => {
              check(
                raySource &&
                  rayTarget &&
                  source[0] === raySource.low &&
                  source[1] === raySource.high &&
                  target[0] === rayTarget.low &&
                  target[1] === rayTarget.high,
                'Native ray selected source/target tuple changed',
              )
              review()
            },
            reviewScenery: (source, at) => {
              check(
                raySource && source[0] === raySource.low && source[1] === raySource.high,
                'Native scenery source handle changed',
              )
              const index = rayHandles.get(source[0] + ':' + source[1])
              check(index !== undefined, 'Native scenery source absent')
              const fact = rayFacts[index]!
              check(fact.location.low === at[0] && fact.location.high === at[1], 'Native scenery LOCATION changed')
              review()
            },
            sceneryStep: (at, direction) =>
              originalSpellLocationInDirection(at, direction, {
                mode: 'isometric',
                origin: { x: 0n, y: 0n },
                limits: { x: BigInt(height) * 64n, y: BigInt(width) * 64n },
                zoom: 1,
              }),
          }
        : undefined,
      undefined,
      pcRole
        ? {
            world: new WeakRef(o.world),
            player: new WeakRef(o.player),
            draft: new WeakRef(draft),
            read: target => {
              review()
              return pcFact(target)
            },
            readPair: (first, second) => {
              review()
              return Object.freeze([pcFact(first), pcFact(second)] as const)
            },
            queryLocation: (at, mask) => {
              review()
              check(pcRole.owners.queryExclusionMask === 3, 'actual normal-game PC next-tile policy required')
              check(at.low < height * 64 && at.high < width * 64, 'PC next-tile LOCATION outside actual map')
              check(
                groundData.coverage.some(
                  row =>
                    row.mapId === mapId &&
                    row.sector[0] === Math.floor(at.high / 64) &&
                    row.sector[1] === Math.floor(at.low / 64),
                ),
                'PC next-tile reaches an unloaded Source sector',
              )
              const handles: Readonly<{ low: number; high: number }>[] = []
              for (const index of rayBuckets.get(at.high + ',' + at.low) ?? []) {
                const row = rows[index]!,
                  fact = rayFacts[index]!
                if (((1 << row.type) & mask) === 0) continue
                check(fact.offInstalled, 'PC next-tile candidate Off requires installed spatial state')
                if ((row.baseFlags & pcRole.owners.queryExclusionMask) === 0) handles.push(row.handle)
              }
              review()
              return Object.freeze(handles)
            },
            query: (target, collisionFlags) => {
              review()
              check(raySource, 'PC near-collision source absent')
              const sourceIndex = rayHandles.get(raySource.low + ':' + raySource.high),
                targetIndex = rayHandles.get(target.low + ':' + target.high)
              check(
                sourceIndex !== undefined && targetIndex !== undefined,
                'PC near-collision operand is outside the actual active map',
              )
              const source = rayFacts[sourceIndex]!,
                destination = rayFacts[targetIndex]!
              check(
                source.offInstalled && destination.offInstalled,
                'PC near-collision requires installed operand flags',
              )
              const from = [source.location.low, source.location.high] as const,
                to = [destination.location.low, destination.location.high] as const,
                data: OriginalNpcPlanningData = {
                  limits: [height * 64, width * 64],
                  rows,
                  pcLeader: null,
                  coverage: groundData.coverage
                    .filter(row => row.mapId === mapId)
                    .map(row => [row.sector[1], row.sector[0]] as const),
                  loaded: groundData.loaded
                    .filter(row => row.tile.mapId === mapId)
                    .map(row => ({
                      location: [row.tile.location[1], row.tile.location[0]] as const,
                      rows: row.keys.map(key => {
                        const index = indices.get(key)
                        check(index !== undefined, 'PC near loaded row missing')
                        return index
                      }),
                    })),
                  //425840 always reads the target tile, including co-located actors.
                  // The path-only capture intentionally omits same-endpoint searches.
                  terrain:
                    from[0] === to[0] && from[1] === to[1]
                      ? [
                          Object.freeze({
                            location: to,
                            blocked: readOriginalRouteTerrainBlocked(o.terrain, mapId, [to[1], to[0]], 0),
                            ignoreBlocked: readOriginalRouteTerrainBlocked(o.terrain, mapId, [to[1], to[0]], 1),
                          }),
                        ]
                      : captureOriginalRouteTerrainPlanningCells(o.terrain, mapId, from, to),
                }
              assert()
              const sourceHandle = raySource,
                consumed = withPcPermissions(portalPermissions =>
                  queryOriginalPcNearCollision(
                    { ...data, restrictionMode: pcRole.owners.restrictionMode, portalPermissions },
                    {
                      actor: sourceHandle,
                      targetHandle: target,
                      from,
                      target: to,
                      rotation: originalSpellRotationBetween(source.location, destination.location),
                      collisionFlags,
                    },
                  ),
                )
              results.push(consumed)
              assert()
              check(!consumed.leaderRead, 'PC near-collision cannot enroll an NPC leader')
              for (const index of consumed.absentUnlockRows) {
                const id = portalIds.get(index)
                check(id, 'PC near absent Unlock lacks actual Source attachment')
                requireAbsent.call(engine, draft, id)
              }
              review()
              return consumed
            },
            probeNext: () => {
              const fact = pcProbeSource(),
                rotation = originalActorSceneryArtRotation(fact.currentArt!),
                next = originalSpellLocationInDirection(fact.location, rotation, {
                  mode: 'isometric',
                  origin: { x: 0n, y: 0n },
                  limits: { x: BigInt(height) * 64n, y: BigInt(width) * 64n },
                  zoom: 1,
                }),
                blocked =
                  next === null ? null : readOriginalRouteTerrainBlocked(o.terrain, mapId, [next.high, next.low], 0)
              probeNext = Object.freeze({
                next: next === null ? null : Object.freeze({ ...next }),
                rotation,
                terrainBlocked: blocked,
              })
              review()
              return probeNext
            },
            probeCollision: flags => {
              const source = pcProbeSource(),
                step = probeNext
              check(pcRole && raySource, 'actual PC probe collision role required')
              check(
                step && step.next && step.terrainBlocked === 0,
                'PC probe collision requires its actual clear terrain step',
              )
              check(Number.isInteger(flags) && flags >= 0 && flags <= 7, 'PC probe ordinary collision flags required')
              const from = [source.location.low, source.location.high] as const,
                data = {
                  limits: [height * 64, width * 64] as const,
                  rows,
                  pcLeader: null,
                  coverage: groundData.coverage
                    .filter(row => row.mapId === mapId)
                    .map(row => [row.sector[1], row.sector[0]] as const),
                  loaded: groundData.loaded
                    .filter(row => row.tile.mapId === mapId)
                    .map(row => ({
                      location: [row.tile.location[1], row.tile.location[0]] as const,
                      rows: row.keys.map(key => {
                        const index = indices.get(key)
                        check(index !== undefined, 'PC probe loaded row missing')
                        return index
                      }),
                    })),
                  terrain: [],
                }
              assert()
              const consumed = withPcPermissions(portalPermissions =>
                queryOriginalPcProbeCollision(
                  { ...data, restrictionMode: pcRole.owners.restrictionMode, portalPermissions },
                  { actor: raySource!, from, rotation: step.rotation, collisionFlags: flags },
                ),
              )
              results.push(consumed)
              assert()
              check(!consumed.leaderRead, 'PC probe collision cannot enroll an NPC leader')
              for (const index of consumed.absentUnlockRows) {
                const id = portalIds.get(index)
                check(id, 'PC probe absent Unlock lacks actual Source attachment')
                requireAbsent.call(engine, draft, id)
              }
              let origin: AuthorityOriginalPcProbeOrigin | null = null
              if (consumed.blocked === 0) {
                origin = Object.freeze({}) as AuthorityOriginalPcProbeOrigin
                nativeRaySet.call(probeOrigins, origin, {
                  from: Object.freeze([step.next.low, step.next.high]),
                  used: false,
                })
              }
              review()
              return Object.freeze({ blocked: consumed.blocked, origin })
            },
            searchOffset: (origin, request, budget, policy) => {
              pcProbeSource()
              const selected =
                origin && typeof origin === 'object' && !types.isProxy(origin)
                  ? (nativeRayGet.call(probeOrigins, origin) as
                      | { from: readonly [number, number]; used: boolean }
                      | undefined)
                  : undefined
              check(selected && !selected.used, 'actual unused same-image PC probe origin required')
              selected.used = true
              return performSearch(request, budget, policy, selected.from)
            },
            sound: () => {
              review()
              check(pcRole?.owners.soundPresentation === 'server-muted-v1', 'actual PC Server sound policy required')
              return pcRole.owners.soundPresentation
            },
            permission: pcPermission,
            use: (handle, rotation, step) => {
              check(
                pcRole && Number.isInteger(rotation) && rotation >= 0 && rotation < 8,
                'actual PC Portal Use direction required',
              )
              review()
              const index = rayHandles.get(handle.low + ':' + handle.high),
                row = index === undefined ? undefined : selected[index],
                fact = index === undefined ? undefined : rayFacts[index]
              check(
                row && row.typeId === 1 && row.actorIndex !== null && fact?.offInstalled && (fact.flags & 3) === 0,
                'actual installed PC Use Portal required',
              )
              const portal = live(actors[row.actorIndex]!),
                owner = pcRole.owners.portalActions && live(pcRole.owners.portalActions)
              check(owner, 'actual PC Use Portal action owner required')
              const validateStep = (
                require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
              ).assertAuthorityOriginalPcPortalUseStep
              const validate = () => {
                validateStep(step, o.world, o.player, portal, draft)
                pcPlanningRoutes().assertAuthorityServerPcPlanningServices(
                  pcRole.server,
                  pcRole.services,
                  o.world,
                  o.player,
                  draft,
                )
                review()
              }
              validate()
              rayPortalRows.add(index!)
              const scope = {
                  active: true,
                  owner: new WeakRef(owner),
                  draft: new WeakRef(draft),
                  claim: Object.freeze({
                    operation: 'use' as const,
                    actor: o.player,
                    player: o.player,
                    portal,
                    rotation,
                    bindings: {
                      map: o.map,
                      doors: o.doors,
                      scripts: o.scripts,
                      ownership: o.ownership,
                      social: o.social,
                    },
                    validate: () => {
                      check(scope.active, 'PC Portal Use invocation expired')
                      validate()
                    },
                  }),
                },
                token = Object.freeze({}) as AuthorityOriginalPcPortalUseInvocation
              nativeRaySet.call(pcPortalUseScopes, token, scope)
              try {
                scope.claim.validate()
                const result = invokeOriginalPcItemUsePortalUse(owner, token, draft)
                scope.claim.validate()
                return result
              } finally {
                scope.active = false
                pcPortalRemove.call(pcPortalUseScopes, token)
              }
            },
            movement: (kind, direction) => {
              review()
              check(raySource, 'PC movement geometry source absent')
              const sourceIndex = rayHandles.get(raySource.low + ':' + raySource.high)
              check(sourceIndex !== undefined, 'PC movement geometry source is outside the actual map')
              const source = rayFacts[sourceIndex]!
              check(source.offInstalled, 'PC movement geometry requires installed source flags')
              const from = [source.location.low, source.location.high] as const,
                data: OriginalNpcPlanningData = {
                  limits: [height * 64, width * 64],
                  rows,
                  pcLeader: null,
                  coverage: groundData.coverage
                    .filter(row => row.mapId === mapId)
                    .map(row => [row.sector[1], row.sector[0]] as const),
                  loaded: groundData.loaded
                    .filter(row => row.tile.mapId === mapId)
                    .map(row => ({
                      location: [row.tile.location[1], row.tile.location[0]] as const,
                      rows: row.keys.map(key => {
                        const index = indices.get(key)
                        check(index !== undefined, 'PC movement loaded row missing')
                        return index
                      }),
                    })),
                  terrain: captureOriginalRouteTerrainPlanningCells(o.terrain, mapId, from, from),
                }
              assert()
              const consumed = queryOriginalPcMovementGeometry(
                { ...data, restrictionMode: pcRole.owners.restrictionMode },
                { actor: raySource, from, direction },
                kind,
              )
              results.push(consumed)
              assert()
              check(
                !consumed.leaderRead &&
                  consumed.absentUnlockRows.length === 0 &&
                  consumed.portalPermissionRows.length === 0 &&
                  consumed.lifeRows.length === 0,
                'PC movement geometry reached a non-geometric service',
              )
              review()
              return consumed
            },
          }
        : undefined,
    )
  } catch (error) {
    try {
      dispose()
    } catch (release) {
      throw new AggregateError([error, release], 'NPC planning ' + stage + ' capture and cleanup failed')
    }
    throw Object.assign(
      new Error('NPC planning ' + stage + ': ' + (error instanceof Error ? error.message : String(error)), {
        cause: error,
      }),
      { code: 'UNSUPPORTED_ORIGINAL_NPC_PLANNING_RESERVATION' },
    )
  }
}
