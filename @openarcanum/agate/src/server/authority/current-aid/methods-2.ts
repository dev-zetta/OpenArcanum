// SPDX-License-Identifier: GPL-3.0-or-later
import { readOriginalPcAttackArt } from '../OriginalPcMotionContent'
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalActorAnimation from '../AuthorityOriginalActorAnimation'
import type { OriginalActorAnimationNativeWordProof } from '../AuthorityOriginalActorAnimation'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
const aidOwnedRegistry = readOwnedRegistryGenerationMetadata,
  aidOwnedProperty = readOwnedRegistryProperty,
  aidOwnedGet = registryMapGet
import Manager from '../../../shared/entity/Manager'
import Entity from '../../../shared/entity/Entity'
import Prototype from '../../../shared/entity/Prototype'
import Flags from '../../../shared/Flags'
import GameMap from '../../../shared/map/GameMap'
import ScriptEngine, { type ScriptNativePlanningState } from '../../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type { AuthorityOriginalAttackCallback } from '../AuthorityOriginalAttackPayload'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import AuthorityOriginalNpcMotion, { assertAuthorityOriginalNpcMotionBindings } from '../AuthorityOriginalNpcMotion'
import type { PreparedAuthoritySpatialMoves } from '../AuthoritySpatialOperations'
import type { PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from '../AuthorityPartyPlacementPhysical'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from '../AuthorityResources'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from '../OriginalObjectLightContent'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import {
  assertOriginalPcMotionContentBindings,
  readOriginalPcMotionClip,
  readOriginalPcCombatStandArt,
  readOriginalPcUnarmedStandArt,
  readOriginalPcStunArt,
  readOriginalPcDeathArt,
  readOriginalPcGetUpArt,
  readOriginalPcKnockdownArt,
  readOriginalPcVaultArt,
  type OriginalPcMotionContent,
} from '../OriginalPcMotionContent'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'

import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  readAuthorityRawPlanningField as planningRawField,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  pinAuthorityRawPlanningAccessor as planningRawAccessor,
  type AuthorityRawPlanningData as PlanningRaw,
} from '../AuthorityRawPlanningData'
import AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'
import {
  NpcMotionMap,
  allocation,
  assertDraft,
  attackBinding,
  check,
  invalidateWord,
  npcMotionEach,
  npcMotionGet,
  object,
  readOriginalPcCurrentAidSnapshot,
  same,
  selectors,
  sourcePcFidgetClaim,
  sourcePcWriteClaim,
  type AttackNativeBinding,
  type AuthorityOriginalCurrentAidPresentation,
  type OriginalPcCurrentAidSnapshot,
  type PcAidDraft,
} from './support'

export function _m_stageSourcePcCombatStand(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): boolean {
  const claim = sourcePcWriteClaim(world, _self, native, token, draft)
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC combat writer is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(claim.content === _self._p_pcMotionContent, 'actual bound PC combat content required')
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      const body = _self._p_pcState?.knockdown
      if (claim.knockdownCell) {
        check(
          body &&
            body.cell === claim.knockdownCell &&
            body.world.deref() === world &&
            body.actor.deref() === o.player,
          'combat entry requires its actual retained GetUp binding',
        )
        readOriginalPcKnockdownArt(claim.content, claim.afterWord)
      } else readOriginalPcCombatStandArt(claim.content, claim.afterWord)
      if (_self._p_destroyed()) return false
      const work = _self._p_pcWork(
        draft,
        Object.freeze({
          world: new WeakRef(world),
          native: new WeakRef(native),
          actor: new WeakRef(claim.actor),
          ...(claim.knockdownCell ? { knockdownCell: claim.knockdownCell } : {}),
        }),
      )
      check(
        work.after.word === claim.beforeWord && claim.afterWord === ((claim.beforeWord & ~15) | 1) >>> 0,
        'PC combat semantic write prefix changed',
      )
      _self._p_reviewPcWord(
        claim.afterWord,
        undefined,
        undefined,
        undefined,
        undefined,
        claim.knockdownCell ? body : undefined,
      )
      work.after = Object.freeze({
        word: claim.afterWord,
        revision: work.before.revision + 1,
        ...(claim.knockdownCell ? { knockdown: body } : {}),
      })
      invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_stageSourcePcCombatExit(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: object,
  draft: ScriptTransactionDraft,
): boolean {
  const claim = (
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).readAuthorityOriginalPcCombatExitAidClaim(world, _self, native, token, draft)
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC combat exit writer is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        claim.actor === o.player && claim.content === _self._p_pcMotionContent,
        'actual PC exit content and actor required',
      )
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      const body = _self._p_pcState?.knockdown
      if (claim.knockdownCell) {
        check(
          body &&
            body.cell === claim.knockdownCell &&
            body.world.deref() === world &&
            body.actor.deref() === o.player,
          'fallen combat exit requires the actual private62 binding',
        )
        readOriginalPcKnockdownArt(claim.content, claim.afterWord)
      } else readOriginalPcUnarmedStandArt(claim.content, claim.afterWord)
      if (_self._p_destroyed()) return false
      const work = _self._p_pcWork(
        draft,
        null,
        null,
        null,
        null,
        null,
        Object.freeze({
          world: new WeakRef(world),
          native: new WeakRef(native),
          actor: new WeakRef(o.player),
          token,
        }),
      )
      check(
        work.after.word === claim.beforeWord && claim.afterWord === claim.expectedWord,
        'canonical PC exit word prefix differs',
      )
      _self._p_reviewPcWord(
        claim.afterWord,
        undefined,
        undefined,
        undefined,
        undefined,
        claim.knockdownCell ? body : undefined,
      )
      work.after = Object.freeze({
        word: claim.afterWord,
        revision: work.before.revision + 1,
        ...(claim.knockdownCell ? { knockdown: body } : {}),
      })
      invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_stageSourcePcCombatCommand(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  token: object,
  draft: ScriptTransactionDraft,
): boolean {
  const routes = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'),
    claim = routes.readAuthorityOriginalPcCombatCommandAidClaim(world, _self, token, draft)
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC combat command writer is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        claim.actor === o.player && claim.content === _self._p_pcMotionContent,
        'actual bound PC command actor/content required',
      )
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      if (claim.enabled) readOriginalPcCombatStandArt(claim.content, claim.afterWord)
      else readOriginalPcUnarmedStandArt(claim.content, claim.afterWord)
      if (_self._p_destroyed()) return false
      const source = Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), token }),
        work = _self._p_pcWork(draft, null, null, null, null, null, null, source)
      check(work.after.word === claim.beforeWord, 'PC command word prefix changed')
      _self._p_reviewPcWord(claim.afterWord, work.after.fidget)
      work.after = Object.freeze({ ...work.after, word: claim.afterWord, revision: work.before.revision + 1 })
      invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      const closed = routes.readAuthorityOriginalPcCombatCommandAidClaim(world, _self, token, draft)
      check(
        closed.beforeWord === claim.beforeWord &&
          closed.afterWord === claim.afterWord &&
          closed.enabled === claim.enabled,
        'PC combat command claim changed',
      )
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_sourcePcCombatCommandWork(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): Readonly<{ beforeWord: number; afterWord: number; cell: object }> | undefined {
  const work = _self._p_pcDrafts.get(draft),
    source = work?.sourceCombatCommand
  if (!work || !source) return undefined
  check(
    source.world.deref() === world && source.actor.deref() === _self._p_scope().player,
    'foreign PC combat command Work',
  )
  ;(
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).assertAuthorityOriginalPcCombatCommandBinding(world, _self, source.token, draft)
  check(
    work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied',
    'PC combat command Work retired',
  )
  _self._p_reviewPcWork(work, work.phase)
  return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: source.token })
}

export function _m_sourcePcCombatExitWork(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): Readonly<{ beforeWord: number; afterWord: number; cell: object }> | undefined {
  const work = _self._p_pcDrafts.get(draft),
    binding = work?.sourceCombatExit
  if (!work || !binding) return undefined
  const native = binding.native.deref()
  check(
    native && binding.world.deref() === world && binding.actor.deref() === _self._p_scope().player,
    'foreign PC combat exit Work',
  )
  ;(
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).assertAuthorityOriginalPcCombatExitBinding(world, _self, native, binding.token, draft)
  check(
    work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied',
    'PC combat exit Work retired',
  )
  _self._p_reviewPcWork(work, work.phase)
  return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.token })
}

export function _m_nativePcCombatExitBody(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: object,
  draft: ScriptTransactionDraft,
) {
  const o = _self._p_scope(),
    work = _self._p_pcDrafts.get(draft),
    state = _self._p_pcState
  ;(
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).assertAuthorityOriginalPcCombatExitBinding(world, _self, native, token, draft)
  check(state && !_self._p_restore && !_self._p_restoreReservation, 'actual committed combat-exit body required')
  if (work) {
    const binding = work.sourceCombatExit
    check(
      binding &&
        binding.world.deref() === world &&
        binding.native.deref() === native &&
        binding.token === token &&
        work.before === state,
      'actual same-exit pending word required',
    )
    _self._p_reviewPcWork(work, 'preparing')
  } else check(!_self._p_pcPending, 'combat exit cannot read another pending body')
  const body = state.knockdown
  check(
    body && body.world.deref() === world && body.actor.deref() === o.player,
    'combat exit requires its actual retained knockdown body',
  )
  _self._p_reviewPcWord(state.word, state.fidget, state.stun, state.death, state.strike, body, state.actionMotion)
  return Object.freeze({ word: state.word, knockdownCell: body.cell, prone: body.prone ?? null })
}

export function _m__p_sourcePcWork(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  native?: AuthorityOriginalAttackNative,
): PcAidDraft | undefined {
  const work = _self._p_pcDrafts.get(draft),
    source = work?.sourceCombat
  if (!work || !source) return undefined
  const actual = source.native.deref(),
    actor = source.actor.deref(),
    binding = actor ? (npcMotionGet.call(_self._p_attackNatives, actor) as AttackNativeBinding | undefined) : undefined
  check(
    source.world.deref() === world &&
      actual &&
      (!native || actual === native) &&
      binding &&
      binding.owner === actual &&
      binding.world === world,
    'PC combat work lost its actual Native/World binding',
  )
  check(
    work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied',
    'PC combat work is retired',
  )
  _self._p_reviewPcWork(work, work.phase)
  return work
}

export function _m__p_stagePcFidget(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  token: object,
  draft: ScriptTransactionDraft,
  operation: 'reset' | 'advance' | 'cleanup',
): boolean {
  const claim = sourcePcFidgetClaim(world, _self, token, draft)
  check(claim.operation === operation, 'actual PC fidget operation required')
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC fidget writer is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        claim.actor === o.player && claim.content === _self._p_pcMotionContent,
        'actual PC fidget player/content required',
      )
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      if (claim.combatExit || claim.combatCommand) {
        check(operation === 'cleanup', 'only original cleanup joins combat exit')
        readOriginalPcUnarmedStandArt(claim.content, claim.afterWord)
      } else readOriginalPcCombatStandArt(claim.content, claim.afterWord)
      check(
        claim.operation !== 'advance'
          ? claim.afterWord === (claim.beforeWord & ~0x7c000) >>> 0
          : claim.afterWord ===
              ((claim.beforeWord & ~0x7c000) |
                (((((claim.beforeWord >>> 14) & 31) + 1) %
                  readOriginalPcCombatStandArt(claim.content, claim.beforeWord).framesPerRotation) <<
                  14)) >>>
                0,
        'fidget semantic frame must preserve body/equipment/rotation',
      )
      if (_self._p_destroyed()) return false
      const command = claim.combatCommand ? _self._p_pcDrafts.get(draft)?.sourceCombatCommand : null
      check(
        !claim.combatCommand ||
          (command && command.world.deref() === world && command.token === claim.combatCommand.token),
        'actual PC combat command cleanup required',
      )
      const work = _self._p_pcWork(
        draft,
        null,
        Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), cell: claim.cell }),
        null,
        null,
        null,
        claim.combatExit
          ? Object.freeze({
              world: new WeakRef(world),
              native: new WeakRef(claim.combatExit.native),
              actor: new WeakRef(o.player),
              token: claim.combatExit.token,
            })
          : null,
        command ?? null,
      )
      check(work.after.word === claim.beforeWord, 'PC fidget reset prefix changed')
      _self._p_reviewPcWord(claim.afterWord, operation === 'cleanup' ? undefined : work.sourceFidget!)
      work.after = Object.freeze({
        word: claim.afterWord,
        revision: work.before.revision + 1,
        ...(operation === 'cleanup' ? {} : { fidget: work.sourceFidget! }),
      })
      if (operation !== 'advance') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      const closed = sourcePcFidgetClaim(world, _self, token, draft)
      check(
        closed.operation === claim.operation &&
          closed.cell === claim.cell &&
          closed.beforeWord === claim.beforeWord &&
          closed.afterWord === claim.afterWord,
        'PC fidget writer claim changed',
      )
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_stageSourcePcKnockdown(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityOriginalPcKnockdownAidClaim,
    claim = read(world, _self, token, draft)
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC knockdown writer is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        claim.actor === o.player && claim.content === _self._p_pcMotionContent,
        'actual PC knockdown player/content required',
      )
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      check(claim.afterWord === claim.expectedWord, 'actual semantic PC knockdown word required')
      if (_self._p_destroyed()) return false
      const exit = claim.combatExit ? _self._p_pcDrafts.get(draft)?.sourceCombatExit : null
      check(
        !claim.combatExit ||
          (claim.operation === 'cleanup' &&
            exit &&
            exit.world.deref() === world &&
            exit.native.deref() === claim.combatExit.native &&
            exit.token === claim.combatExit.token),
        'actual same-exit GetUp cleanup required',
      )
      const binding = Object.freeze({
          world: new WeakRef(world),
          actor: new WeakRef(o.player),
          cell: claim.cell,
          ...(claim.operation === 'prone' ? { prone: claim.origin } : {}),
          ...(claim.operation === 'handoff' ? { previousCell: claim.previousCell! } : {}),
        }),
        work = _self._p_pcWork(draft, null, null, null, null, null, exit ?? null, null, null, binding)
      check(work.after.word === claim.beforeWord, 'PC knockdown AID prefix changed')
      const active = claim.operation === 'cleanup' ? undefined : binding
      _self._p_reviewPcWord(claim.afterWord, undefined, undefined, undefined, undefined, active)
      work.after = Object.freeze({
        word: claim.afterWord,
        revision: work.before.revision + 1,
        ...(active ? { knockdown: active } : {}),
      })
      if (claim.operation !== 'advance' && claim.operation !== 'prone' && claim.operation !== 'handoff')
        invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      const closed = read(world, _self, token, draft)
      check(
        closed.cell === claim.cell &&
          closed.beforeWord === claim.beforeWord &&
          closed.afterWord === claim.afterWord &&
          closed.operation === claim.operation,
        'PC knockdown claim changed',
      )
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_sourcePcKnockdownWork(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
  const work = _self._p_pcDrafts.get(draft),
    binding = work?.sourceKnockdown
  if (!work || !binding) return undefined
  check(
    binding.world.deref() === world && binding.actor.deref() === _self._p_scope().player,
    'foreign PC knockdown Work',
  )
  check(
    work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied',
    'PC knockdown Work retired',
  )
  _self._p_reviewPcWork(work, work.phase)
  return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
}

export function _m_sourcePcKnockdownFrame(_self: AuthorityOriginalCurrentAid, actor: AuthorityEntity, current: number) {
  _self._p_reviewPcLights()
  const o = _self._p_scope(),
    state = _self._p_pcState!
  check(
    actor === o.player &&
      (!_self._p_pcPending || (_self._p_pcPending.phase === 'applied' && _self._p_pcPending.after === state)) &&
      current === state.word,
    'actual committed or applied PC knockdown projection required',
  )
  if (!state.knockdown) return undefined
  _self._p_reviewPcWord(current, undefined, undefined, undefined, undefined, state.knockdown)
  return Object.freeze({
    frame: (current >>> 14) & 31,
    weapon: 0 as const,
    animation: ((current >>> 6) & 31) === 7 ? ('FallDown' as const) : ('GetUp' as const),
  })
}

export function _m_stageSourcePcStun(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityOriginalPcStunAidClaim,
    claim = read(world, _self, token, draft)
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC stun writer is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        claim.actor === o.player && claim.content === _self._p_pcMotionContent,
        'actual PC stun player/content required',
      )
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      if (claim.operation === 'cleanup')
        check(claim.afterWord === (claim.beforeWord & ~0x7c7c0) >>> 0, 'PC stun cleanup must select Stand/frame0')
      else {
        readOriginalPcStunArt(claim.content, claim.afterWord)
        check(
          claim.operation === 'begin'
            ? claim.afterWord === ((claim.beforeWord & ~0x7c7c0) | (23 << 6)) >>> 0
            : claim.afterWord ===
                ((claim.beforeWord & ~0x7c000) | ((((claim.beforeWord >>> 14) & 31) + 1) << 14)) >>> 0,
          'PC stun semantic frame differs',
        )
      }
      if (_self._p_destroyed()) return false
      const binding = Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), cell: claim.cell }),
        work = _self._p_pcWork(draft, null, null, null, binding)
      check(work.after.word === claim.beforeWord, 'PC stun AID prefix changed')
      const active = claim.operation === 'cleanup' ? undefined : work.sourceStun!
      _self._p_reviewPcWord(claim.afterWord, undefined, active)
      work.after = Object.freeze({
        word: claim.afterWord,
        revision: work.before.revision + 1,
        ...(active ? { stun: active } : {}),
      })
      if (claim.operation !== 'advance') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      const closed = read(world, _self, token, draft)
      check(
        closed.operation === claim.operation &&
          closed.cell === claim.cell &&
          closed.beforeWord === claim.beforeWord &&
          closed.afterWord === claim.afterWord,
        'PC stun claim changed',
      )
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_stageSourcePcDeathHandoff(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityOriginalPcDeathHandoffClaim,
    claim = read(world, _self, token, draft)
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC death handoff is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        claim.actor === o.player && claim.content === _self._p_pcMotionContent,
        'actual inherited death body required',
      )
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      readOriginalPcKnockdownArt(claim.content, claim.word)
      readOriginalPcDeathArt(claim.content, claim.word)
      const old = _self._p_pcState?.knockdown,
        prior = _self._p_pcDrafts.get(draft),
        exit = claim.combatExit,
        source = prior?.sourceCombatExit
      const exited = !!(
        exit &&
        source &&
        source.world.deref() === world &&
        source.native.deref() === exit.native &&
        source.token === exit.token &&
        prior!.before === _self._p_pcState &&
        prior!.after.knockdown === old &&
        prior!.after.word === claim.word
      )
      check(
        old &&
          old.cell === claim.previousCell &&
          old.actor.deref() === o.player &&
          old.world.deref() === world &&
          (_self._p_pcState!.word === claim.word || exited),
        'actual previous FallDown binding required',
      )
      if (_self._p_destroyed()) return false
      const binding = Object.freeze({
          world: new WeakRef(world),
          actor: new WeakRef(o.player),
          cell: claim.cell,
          previousCell: claim.previousCell,
        }),
        work = _self._p_pcWork(draft, null, null, null, null, binding, exited ? source! : null)
      check(work.after.word === claim.word, 'fallen death word changed')
      work.after = Object.freeze({ word: claim.word, revision: work.before.revision + 1, death: binding })
      _self._p_reviewPcWork(work, 'preparing')
      const closed = read(world, _self, token, draft)
      check(
        closed.cell === claim.cell && closed.previousCell === claim.previousCell && closed.word === claim.word,
        'fallen death claim expired',
      )
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_stageSourcePcDeath(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityOriginalPcDeathAidClaim,
    claim = read(world, _self, token, draft)
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC death writer is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        claim.actor === o.player && claim.content === _self._p_pcMotionContent,
        'actual PC death player/content required',
      )
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      readOriginalPcDeathArt(claim.content, claim.afterWord)
      check(claim.afterWord === claim.expectedWord, 'actual semantic death word required')
      if (_self._p_destroyed()) return false
      const binding = Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), cell: claim.cell }),
        work = _self._p_pcWork(draft, null, null, null, null, binding)
      check(work.after.word === claim.beforeWord, 'PC death AID prefix changed')
      _self._p_reviewPcWord(claim.afterWord, undefined, undefined, work.sourceDeath!)
      work.after = Object.freeze({
        word: claim.afterWord,
        revision: work.before.revision + 1,
        death: work.sourceDeath!,
      })
      if (claim.operation !== 'advance') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      const closed = read(world, _self, token, draft)
      check(
        closed.operation === claim.operation &&
          closed.cell === claim.cell &&
          closed.beforeWord === claim.beforeWord &&
          closed.afterWord === claim.afterWord &&
          closed.expectedWord === claim.expectedWord,
        'PC death claim changed',
      )
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_sourcePcDeathFrame(_self: AuthorityOriginalCurrentAid, actor: AuthorityEntity, current: number) {
  _self._p_reviewPcLights()
  const o = _self._p_scope(),
    state = _self._p_pcState!
  check(
    actor === o.player &&
      (!_self._p_pcPending || (_self._p_pcPending.phase === 'applied' && _self._p_pcPending.after === state)) &&
      current === state.word,
    'actual committed or applied PC death projection required',
  )
  if (!state.death) return undefined
  _self._p_reviewPcWord(current, undefined, undefined, state.death)
  const names = { 7: 'FallDown', 17: 'Decapitation', 18: 'BlownOut', 19: 'SeveredLeg' } as const,
    animation = (current >>> 6) & 31
  check(
    animation === 7 || animation === 17 || animation === 18 || animation === 19,
    'actual PC death animation required',
  )
  const corpse = actor.base.flags.has('Flat') && actor.base.flags.has('NoBlock')
  if (corpse)
    check(
      (require('../AuthorityResources') as typeof import('../AuthorityResources')).readAuthorityResourceOriginalPcDeath(
        o.resources,
        actor,
      ).outcome === 'completed',
      'corpse projection requires its actual completed death kernel',
    )
  return Object.freeze({
    frame: (current >>> 14) & 31,
    weapon: 0 as const,
    animation: names[animation],
    ...(corpse ? { corpse: true as const } : {}),
  })
}

export function _m_sourcePcStunFrame(_self: AuthorityOriginalCurrentAid, actor: AuthorityEntity, current: number): Readonly<{ frame: number; weapon: 1 }> | undefined {
  _self._p_reviewPcLights()
  const o = _self._p_scope(),
    state = _self._p_pcState!
  check(
    actor === o.player &&
      (!_self._p_pcPending || (_self._p_pcPending.phase === 'applied' && _self._p_pcPending.after === state)) &&
      current === state.word,
    'actual committed or applied PC stun projection required',
  )
  if (((current >>> 6) & 31) !== 23) return undefined
  _self._p_reviewPcWord(current, undefined, state.stun)
  return Object.freeze({ frame: (current >>> 14) & 31, weapon: 1 })
}

export function _m_sourcePcStandFrame(_self: AuthorityOriginalCurrentAid, actor: AuthorityEntity, current: number): Readonly<{ frame: number; weapon: 1 }> | undefined {
  _self._p_reviewPcLights()
  const o = _self._p_scope(),
    state = _self._p_pcState!
  // Applied canonical state is observable before publication (and may undo).
  // Preparing/sealed candidates remain hidden behind their private draft.
  check(
    actor === o.player &&
      (!_self._p_pcPending || (_self._p_pcPending.phase === 'applied' && _self._p_pcPending.after === state)) &&
      current === state.word,
    'actual committed or applied PC Stand projection required',
  )
  if ((current & 1) === 0 || ((current >>> 6) & 31) !== 0) return undefined
  _self._p_reviewPcWord(current, state.fidget)
  return Object.freeze({ frame: (current >>> 14) & 31, weapon: 1 })
}

export function _m_sourcePcFidgetWork(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): Readonly<{ beforeWord: number; afterWord: number; cell: object }> | undefined {
  const work = _self._p_pcDrafts.get(draft),
    binding = work?.sourceFidget
  if (!work || !binding) return undefined
  check(binding.world.deref() === world && binding.actor.deref() === _self._p_scope().player, 'foreign PC fidget Work')
  check(work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied', 'PC fidget Work retired')
  _self._p_reviewPcWork(work, work.phase)
  return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
}

export function _m_preparePcCurrentAidFinalizedWorld(_self: AuthorityOriginalCurrentAid, draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves | undefined {
  const work = _self._p_pcDrafts.get(draft)
  if (!work) return undefined
  _self._p_reviewPcWork(work, 'preparing')
  work.phase = 'sealed'
  const owner = new WeakRef(_self),
    step = (operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const current = owner.deref()
      check(current, 'PC current AID owner expired')
      current._p_pcWorld(work, operation)
    }
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => step('preflightApply'),
    apply: () => step('apply'),
    preflightRollback: () => step('preflightRollback'),
    rollback: () => step('rollback'),
    publish: () => step('publish'),
    discard: () => step('discard'),
  })
}

export function _m__p_pcWorld(_self: AuthorityOriginalCurrentAid, 
  work: PcAidDraft,
  operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
): void {
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC current AID operation is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    if (operation === 'preflightApply' || operation === 'apply') {
      _self._p_reviewPcWork(work, 'sealed')
      if (operation === 'apply') {
        check(work.receiptApplied, 'PC current AID requires its genuine draft receipt')
        _self._p_pcState = work.after
        work.phase = 'applied'
      }
      return
    }
    if (operation === 'preflightRollback') {
      if (work.phase === 'applied') _self._p_reviewPcWork(work, 'applied')
      return
    }
    if (operation === 'rollback') {
      check(work.phase === 'sealed' || work.phase === 'applied', 'PC current AID undo is terminal')
      if (work.phase === 'applied') {
        _self._p_reviewPcWork(work, 'applied')
        _self._p_pcState = work.before
      }
      _self._p_closePcWork(work, 'undone')
      return
    }
    if (operation === 'publish') {
      _self._p_reviewPcWork(work, 'applied')
      _self._p_closePcWork(work, 'published')
      return
    }
    if (['published', 'undone', 'discarded'].includes(work.phase)) return
    check(work.phase !== 'applied', 'undo PC current AID before release')
    _self._p_closePcWork(work, 'discarded')
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_pcCurrentAidSnapshot(_self: AuthorityOriginalCurrentAid): OriginalPcCurrentAidSnapshot {
  _self._p_reviewPcLights()
  check(
    _self._p_pcState &&
      !_self._p_pcState.death &&
      !_self._p_pcState.actionMotion &&
      !_self._p_pcPending &&
      !_self._p_restore &&
      !_self._p_restoreReservation,
    'quiescent enabled PC current AID snapshot required; death/Vault state requires its own serialization',
  )
  return readOriginalPcCurrentAidSnapshot({
    version: 1,
    profile: 'selected-source-pc16086-current-aid-v1',
    sourcePath: '16086.json',
    sourceAid: 0x28002000,
    currentAid: _self._p_pcState.word,
    revision: _self._p_pcState.revision,
  })
}

export function _m_sourcePcStationaryState(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld) {
  const o = _self._p_scope(),
    actual = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcCombatInputOwners(world)
  check(
    actual.currentAid === _self && actual.player === o.player,
    'actual standalone PC stationary word owner required',
  )
  _self._p_reviewPcLights()
  const s = _self._p_pcState
  check(
    s &&
      !_self._p_pcPending &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !s.death &&
      !s.stun &&
      !s.strike &&
      !s.knockdown &&
      !s.actionMotion,
    'quiescent standing PC word required',
  )
  if (s.fidget)
    check(s.fidget.world.deref() === world && s.fidget.actor.deref() === o.player, 'PC idle belongs to another World')
  _self._p_reviewPcWord(s.word, s.fidget)
  return Object.freeze({ word: s.word, revision: s.revision, fidgetKey: s.fidget?.cell ?? null })
}

export function _m_sourcePcFatigueAidState(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld) {
  const o = _self._p_scope(),
    actual = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcCombatInputOwners(world)
  check(actual.currentAid === _self && actual.player === o.player, 'actual standalone PC fatigue body required')
  _self._p_reviewPcLights()
  const s = _self._p_pcState
  check(
    s &&
      !_self._p_pcPending &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !s.death &&
      !s.stun &&
      !s.strike &&
      !s.actionMotion,
    'quiescent PC fatigue body required',
  )
  if (s.fidget)
    check(
      s.fidget.world.deref() === world && s.fidget.actor.deref() === o.player,
      'PC fatigue idle belongs to another World',
    )
  if (s.knockdown)
    check(
      s.knockdown.world.deref() === world && s.knockdown.actor.deref() === o.player,
      'PC fatigue body belongs to another World',
    )
  _self._p_reviewPcWord(s.word, s.fidget, undefined, undefined, undefined, s.knockdown)
  return Object.freeze({ word: s.word, knockdownCell: s.knockdown?.cell ?? null, prone: s.knockdown?.prone ?? null })
}

export function _m_nativePcAidState(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
  const o = _self._p_scope()
  let binding: AttackNativeBinding | undefined
  npcMotionEach.call(_self._p_attackNatives, (row: AttackNativeBinding) => {
    if (row.world === world && row.owner === native) binding = row
  })
  check(binding, 'actual private Native/current AID pairing required')
  attackBinding(world, native, _self, binding.actor, binding.references)
  _self._p_reviewPcLights()
  const state = _self._p_pcState
  check(
    state && !_self._p_pcPending && !_self._p_restore && !_self._p_restoreReservation,
    'quiescent native PC current AID required',
  )
  if (state.death)
    check(
      state.death.world.deref() === world && state.death.actor.deref() === o.player,
      'native PC death belongs to another World',
    )
  if (state.stun)
    check(
      state.stun.world.deref() === world && state.stun.actor.deref() === o.player,
      'native PC stun belongs to another World',
    )
  if (state.fidget)
    check(
      state.fidget.world.deref() === world && state.fidget.actor.deref() === o.player,
      'native PC fidget belongs to another World',
    )
  if (state.knockdown)
    check(
      state.knockdown.world.deref() === world && state.knockdown.actor.deref() === o.player,
      'native PC knockdown belongs to another World',
    )
  if (state.strike)
    check(
      state.strike.world.deref() === world && state.strike.actor.deref() === o.player,
      'native PC strike belongs to another World',
    )
  if (state.actionMotion) {
    const owners = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalAttackPlanningOwners(world, native)
    check(
      state.actionMotion.world.deref() === world && state.actionMotion.motion.deref() === owners.pcMotion,
      'native PC Vault belongs to another motion owner',
    )
  }
  return Object.freeze({
    word: state.word,
    revision: state.revision,
    fidgetCell: state.fidget?.cell ?? null,
    stunCell: state.stun?.cell ?? null,
    deathCell: state.death?.cell ?? null,
    strikeCell: state.strike?.cell ?? null,
    knockdownCell: state.knockdown?.cell ?? null,
    prone: state.knockdown?.prone ?? null,
    actionMotionCell: state.actionMotion?.cell ?? null,
  })
}

export function _m_nativePcDeathAidState(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative | null) {
  const o = _self._p_scope()
  if (native) {
    let binding: AttackNativeBinding | undefined
    npcMotionEach.call(_self._p_attackNatives, (row: AttackNativeBinding) => {
      if (row.world === world && row.owner === native) binding = row
    })
    check(binding, 'actual private Native/current AID pairing required')
    attackBinding(world, native, _self, binding.actor, binding.references)
  } else {
    const actual = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalPcCombatInputOwners(world)
    check(
      actual.currentAid === _self && actual.player === o.player && actual.resources === o.resources,
      'actual standalone death AID owner required',
    )
  }
  _self._p_reviewPcLights()
  const state = _self._p_pcState
  check(
    state && !_self._p_pcPending && !_self._p_restore && !_self._p_restoreReservation && !state.fidget && !state.stun,
    'quiescent PC death word required',
  )
  check(
    native || (!state.knockdown && !state.strike && !state.actionMotion),
    'standalone death requires a retired strike',
  )
  if (state.death)
    check(
      state.death.world.deref() === world && state.death.actor.deref() === o.player,
      'PC death belongs to another World',
    )
  _self._p_reviewPcWord(state.word, undefined, undefined, state.death, state.strike, state.knockdown, state.actionMotion)
  return Object.freeze({ word: state.word, revision: state.revision, deathCell: state.death?.cell ?? null })
}

export function _m_nativePcAidRestoreState(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld, generation: AuthorityOriginalSourceRestoreGeneration) {
  _self._p_scope()
  const work = _self._p_restore,
    state = _self._p_pcState
  check(
    work &&
      work.nativeCombat?.deref() === world &&
      work.generation === generation &&
      work.phase === 'applied' &&
      state === work.afterPc &&
      state,
    'actual installed native PC current AID restore required',
  )
  readAuthorityOriginalSourceRestore(generation, work.expected, 'installed')
  _self._p_reviewCaptured(work.afterFields, work.afterNodes, work.afterEpoch)
  _self._p_reviewPcWord(
    state.word,
    state.fidget,
    state.stun,
    state.death,
    state.strike,
    state.knockdown,
    state.actionMotion,
  )
  const reading = (
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).readAuthorityOriginalNativePcAidRestore(world, _self, generation, 'installed')
  check(
    reading.word === state.word &&
      reading.revision === state.revision &&
      reading.fidgetKey === (state.fidget?.cell ?? null) &&
      reading.stunKey === (state.stun?.cell ?? null) &&
      reading.deathKey === (state.death?.cell ?? null) &&
      reading.strikeKey === (state.strike?.cell ?? null) &&
      reading.knockdownKey === (state.knockdown?.cell ?? null),
    'installed native PC current AID differs from its World',
  )
  check(
    reading.actionMotion?.cell === (state.actionMotion?.cell ?? undefined),
    'installed native PC Vault allocation differs',
  )
  return Object.freeze({
    currentAid: state.word,
    revision: state.revision,
    fidgetKey: state.fidget?.cell ?? null,
    stunKey: state.stun?.cell ?? null,
    deathKey: state.death?.cell ?? null,
    strikeKey: state.strike?.cell ?? null,
    knockdownKey: state.knockdown?.cell ?? null,
  })
}

export function _m_readPresentation(_self: AuthorityOriginalCurrentAid, actor: AuthorityEntity): AuthorityOriginalCurrentAidPresentation {
  _self._p_review()
  const binding = _self._p_presentations.get(actor)
  check(binding, 'selected captured source actor required')
  if (binding.native) {
    const o = _self._p_scope(),
      provider = npcMotionGet.call(_self._p_attackNatives, actor) as AttackNativeBinding | undefined,
      held = binding.native
    check(
      provider &&
        provider.actor === actor &&
        held.lease.isCurrent() &&
        o.content.owner(actor.sourcePath) === held.owner,
      'actual Native presentation binding required',
    )
    attackBinding(provider.world, provider.owner, _self, actor, provider.references)
    const raw = planningRawCreate()
    try {
      check(
        planningRawField(raw, actor, 'visual') === held.visual &&
          planningRawField(raw, actor, 'base') === held.base &&
          planningRawField(raw, held.visual, 'render') === binding.render &&
          planningRawField(raw, held.base, 'flags') === held.flags &&
          planningRawField(raw, held.flags, '_set') === binding.storage &&
          planningRawField(raw, binding.render, 'scale') === 100,
        'Native presentation selectors changed',
      )
      planningRawAssert(raw)
    } finally {
      planningRawDispose(raw)
    }
    assertOriginalObjectLightOwnerSource(held.owner, actor as unknown as Entity, o.manager)
  }
  const terrain = Object.getOwnPropertyDescriptor(actor, 'terrainWading')
  check(
    !terrain || (Object.hasOwn(terrain, 'value') && (terrain.value === undefined || terrain.value === false)),
    'selected source overlay requires current dry terrain DATA',
  )
  check(
    binding.nativeScale === 100 && Reflect.get(binding.render, 'scale') === 100,
    'selected native/current BLIT_SCALE100 required',
  )
  check(
    !Set.prototype.has.call(binding.storage, 'Shrunk') &&
      !Set.prototype.has.call(binding.storage, 'Wading') &&
      !Set.prototype.has.call(binding.storage, 'WaterWalking'),
    'selected source overlay geometry flags unsupported',
  )
  _self._p_review()
  return Object.freeze({ actorPercent: 100, shrunk: false, wading: false, waterWalking: false })
}

export function _m_prepareRestoreBinding(_self: AuthorityOriginalCurrentAid, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  pcImage?: unknown,
  native?: {
    readonly world: AuthorityOriginalSpellWorld
    readonly grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
    readonly draft: ScriptTransactionDraft
  },
  nativeCombat?: AuthorityOriginalSpellWorld,
  corpse?: {
    readonly world: AuthorityOriginalSpellWorld
    readonly owner: import('../AuthorityOriginalPcCorpse').default
    readonly draft: ScriptTransactionDraft
  },
  npcCorpse?: {
    readonly world: AuthorityOriginalSpellWorld
    readonly owner: import('../AuthorityOriginalNpcCorpse').default
    readonly draft: ScriptTransactionDraft
  },
  stationaryWorld?: AuthorityOriginalSpellWorld,
): PreparedAuthorityOriginalSourceBinding {
  check(
    !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_pcPending &&
      !_self._p_pcTransitioning &&
      _self._p_activeReads === 0,
    'selected quiescent source AID composition required',
  )
  const token = Object.freeze({})
  _self._p_restoreReservation = token
  try {
    _self._p_review()
    const o = _self._p_scope()
    const pending = Object.freeze([..._self._p_pendingReads])
    if (native) {
      const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
      api.assertAuthorityOriginalProjectileAidRegistration(native.world, native.grant, _self, generation, native.draft)
      check(
        pending.every(token => _self._p_pendingReadDrafts.get(token)?.deref() === native.draft),
        'Native AID registration cannot adopt another draft read',
      )
    }
    if (corpse) {
      ;(
        require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
      ).assertAuthorityPcCorpseAidRegistration(corpse.world, corpse.owner, _self, generation, corpse.draft)
      check(
        pending.every(token => _self._p_pendingReadDrafts.get(token)?.deref() === corpse.draft),
        'corpse AID registration cannot adopt another draft read',
      )
    }
    if (npcCorpse) {
      ;(
        require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
      ).assertAuthorityNpcCorpseAidRegistration(npcCorpse.world, npcCorpse.owner, _self, generation, npcCorpse.draft)
      check(
        pending.every(token => _self._p_pendingReadDrafts.get(token)?.deref() === npcCorpse.draft),
        'NPC corpse AID registration cannot adopt another draft read',
      )
    }
    check(
      o.target && (pending.length === 0 || native || corpse || npcCorpse),
      'selected quiescent source AID composition required',
    )
    const expected = {
        manager: o.manager,
        map: o.map,
        player: o.player,
        target: o.target,
        resources: o.resources,
        scripts: o.scripts,
      },
      reading = readAuthorityOriginalSourceRestore(generation, expected, 'before')
    _self._p_review()
    let afterPc = _self._p_pcState
    if (reading.mode === 'restore' && _self._p_pcState) {
      if (stationaryWorld) {
        check(
          pcImage === undefined && !nativeCombat && !native,
          'standalone PC image requires its actual World reservation',
        )
        const image = (
          require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
        ).readAuthorityOriginalSourcePcStationaryRestore(stationaryWorld, _self, generation)
        check(_self._p_pcMotionContent === image.content, 'standalone PC restore artwork differs')
        const fidget = image.fidgetKey
          ? Object.freeze({
              world: new WeakRef(stationaryWorld),
              actor: new WeakRef(image.actor),
              cell: image.fidgetKey,
            })
          : undefined
        const death = image.death?.aidBound
          ? Object.freeze({
              world: new WeakRef(stationaryWorld),
              actor: new WeakRef(image.actor),
              cell: image.deathKey!,
            })
          : undefined
        check(!death || image.deathKey, 'standalone death word requires its actual restore key')
        afterPc = Object.freeze({
          word: image.word,
          revision: image.revision,
          ...(fidget ? { fidget } : {}),
          ...(death ? { death } : {}),
        })
        _self._p_reviewPcWord(afterPc.word, afterPc.fidget, undefined, afterPc.death)
      } else if (nativeCombat) {
        check(pcImage === undefined && !native, 'native PC image comes from the actual World reservation')
        const image = (
          require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
        ).readAuthorityOriginalNativePcAidRestore(nativeCombat, _self, generation, 'before')
        check(_self._p_pcMotionContent === image.content, 'native PC restore artwork differs')
        const fidget = image.fidgetKey
          ? Object.freeze({
              world: new WeakRef(nativeCombat),
              actor: new WeakRef(image.actor),
              cell: image.fidgetKey,
            })
          : undefined
        const stun = image.stunKey
          ? Object.freeze({ world: new WeakRef(nativeCombat), actor: new WeakRef(image.actor), cell: image.stunKey })
          : undefined
        const death = image.deathKey
          ? Object.freeze({ world: new WeakRef(nativeCombat), actor: new WeakRef(image.actor), cell: image.deathKey })
          : undefined
        const knockdown = image.knockdownKey
          ? Object.freeze({
              world: new WeakRef(nativeCombat),
              actor: new WeakRef(image.actor),
              cell: image.knockdownKey,
              ...(image.prone ? { prone: image.prone } : {}),
            })
          : undefined
        const strike = image.strikeKey
          ? Object.freeze({
              world: new WeakRef(nativeCombat),
              actor: new WeakRef(image.actor),
              cell: image.strikeKey,
            })
          : undefined
        const actionMotion = image.actionMotion
          ? Object.freeze({
              world: new WeakRef(nativeCombat),
              motion: new WeakRef(image.actionMotion.owner),
              cell: image.actionMotion.cell,
            })
          : undefined
        afterPc = Object.freeze({
          word: image.word,
          revision: image.revision,
          ...(fidget ? { fidget } : {}),
          ...(stun ? { stun } : {}),
          ...(death ? { death } : {}),
          ...(strike ? { strike } : {}),
          ...(knockdown ? { knockdown } : {}),
          ...(actionMotion ? { actionMotion } : {}),
        })
        _self._p_reviewPcWord(
          afterPc.word,
          afterPc.fidget,
          afterPc.stun,
          afterPc.death,
          afterPc.strike,
          afterPc.knockdown,
          afterPc.actionMotion,
        )
      } else {
        const image = readOriginalPcCurrentAidSnapshot(pcImage)
        afterPc = Object.freeze({ word: image.currentAid, revision: image.revision })
      }
    } else check(pcImage === undefined, 'PC current AID image requires an enabled restore generation')
    check(
      !nativeCombat || (reading.mode === 'restore' && _self._p_pcState),
      'native PC restore requires the actual enabled writer',
    )
    check(
      _self._p_restoreReservation === token &&
        !_self._p_restore &&
        _self._p_pendingReads.size === pending.length &&
        pending.every(read => _self._p_pendingReads.has(read)) &&
        _self._p_activeReads === 0 &&
        (!native || (reading.mode === 'registration' && reading.resourceEpoch === reading.beforeResourceEpoch)),
      'source AID preparation changed during provider read',
    )
    const map = reading.pcMap,
      beforeMap = _self._p_pcMap,
      afterMap = map ? Object.freeze({ map, id: map.id }) : beforeMap
    if (map) _self._p_reviewPcMap(afterMap!)
    const afterFields = _self._p_fields
        .filter(row => row.object !== reading.beforeRegistry)
        .map(row => {
          if (row.object === o.player && row.key === 'map' && map) {
            check(
              row.descriptor && Object.hasOwn(row.descriptor, 'value'),
              'source restore requires the captured player map DATA',
            )
            return { ...row, descriptor: { ...row.descriptor, value: map } }
          }
          if (row.object !== o.manager || row.key !== 'entities') return row
          return row.ownedRegistry
            ? { ...row, ownedRegistry: reading.registry }
            : { ...row, descriptor: { ...row.descriptor, value: reading.registry } }
        }),
      afterNodes = _self._p_nodes.filter(row => row.object !== reading.beforeRegistry)
    check(
      afterFields.some(
        row =>
          row.object === o.manager &&
          row.key === 'entities' &&
          (row.ownedRegistry === reading.registry || row.descriptor?.value === reading.registry),
      ),
      'captured registry edge required',
    )
    for (const key of ['get', '_prototype'] as const)
      afterFields.push({
        object: reading.registry,
        key,
        descriptor: Object.getOwnPropertyDescriptor(reading.registry, key),
        ownedRegistry: undefined,
      })
    afterNodes.push({ object: reading.registry, prototype: Object.getPrototypeOf(reading.registry) })
    _self._p_restore = {
      ...(corpse || npcCorpse ? { corpseDraft: new WeakRef((corpse ?? npcCorpse)!.draft) } : {}),
      ...(native ? { native } : {}),
      ...(nativeCombat ? { nativeCombat: new WeakRef(nativeCombat) } : {}),
      token,
      generation,
      expected,
      beforeFields: _self._p_fields,
      afterFields,
      beforeNodes: _self._p_nodes,
      afterNodes,
      beforeEpoch: _self._p_resourceEpoch,
      afterEpoch: reading.resourceEpoch,
      beforeGeneration: _self._p_generation,
      afterGeneration: reading.mode === 'registration' ? _self._p_generation : Object.freeze({}),
      beforePc: _self._p_pcState,
      afterPc,
      beforeMap,
      afterMap,
      phase: 'prepared',
    }
  } finally {
    if (_self._p_restoreReservation === token) _self._p_restoreReservation = null
  }
  const owner = new WeakRef(_self),
    step = (
      operation:
        | 'preflightApply'
        | 'apply'
        | 'preflightRollback'
        | 'rollback'
        | 'rollbackComplete'
        | 'publish'
        | 'discard',
    ) => {
      const current = owner.deref()
      check(current, 'source AID owner expired')
      current._p_restoreStep(token, operation)
    }
  return Object.freeze({
    preflightApply: () => step('preflightApply'),
    apply: () => step('apply'),
    preflightRollback: () => step('preflightRollback'),
    rollback: () => step('rollback'),
    rollbackComplete: () => step('rollbackComplete'),
    publish: () => step('publish'),
    discard: () => step('discard'),
  })
}

export function _m__p_restoreStep(_self: AuthorityOriginalCurrentAid, 
  token: object,
  operation:
    | 'preflightApply'
    | 'apply'
    | 'preflightRollback'
    | 'rollback'
    | 'rollbackComplete'
    | 'publish'
    | 'discard',
): void {
  check(!_self._p_restoreTransitioning && !_self._p_pcTransitioning, 'source AID restore transition is nonreentrant')
  _self._p_restoreTransitioning = true
  try {
    _self._p_restoreOperation(token, operation)
  } finally {
    _self._p_restoreTransitioning = false
  }
}

export function _m__p_restoreOperation(_self: AuthorityOriginalCurrentAid, 
  token: object,
  operation:
    | 'preflightApply'
    | 'apply'
    | 'preflightRollback'
    | 'rollback'
    | 'rollbackComplete'
    | 'publish'
    | 'discard',
): void {
  const work = _self._p_restore
  if (!work) {
    check(operation === 'discard' && _self._p_retiredRestores.has(token), 'source AID restore expired')
    return
  }
  check(work.token === token, 'foreign source AID restore')
  _self._p_scope()
  const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete', authorize = true) => {
    readAuthorityOriginalSourceRestore(work.generation, work.expected, phase)
    if (work.nativeCombat && authorize && phase !== 'rollback-complete') {
      const world = work.nativeCombat.deref()
      check(world, 'native PC restore World expired')
      const image = (
        require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalNativePcAidRestore(world, _self, work.generation, phase)
      check(
        work.afterPc?.word === image.word &&
          work.afterPc.revision === image.revision &&
          (work.afterPc.fidget?.cell ?? null) === image.fidgetKey &&
          (work.afterPc.stun?.cell ?? null) === image.stunKey &&
          (work.afterPc.death?.cell ?? null) === image.deathKey &&
          (work.afterPc.strike?.cell ?? null) === image.strikeKey &&
          (work.afterPc.knockdown?.cell ?? null) === image.knockdownKey &&
          _self._p_pcMotionContent === image.content,
        'native PC restore candidate changed',
      )
      check((work.afterPc.knockdown?.prone ?? null) === image.prone, 'native prone origin changed during restore')
      check(
        (work.afterPc.actionMotion?.cell ?? null) === (image.actionMotion?.cell ?? null) &&
          (!image.actionMotion || work.afterPc.actionMotion?.motion.deref() === image.actionMotion.owner),
        'native PC Vault restore candidate changed',
      )
      _self._p_reviewPcWord(
        work.afterPc.word,
        work.afterPc.fidget,
        work.afterPc.stun,
        work.afterPc.death,
        work.afterPc.strike,
        work.afterPc.knockdown,
        work.afterPc.actionMotion,
      )
    }
    const after = phase === 'installed' || phase === 'publication'
    _self._p_reviewCaptured(
      after ? work.afterFields : work.beforeFields,
      after ? work.afterNodes : work.beforeNodes,
      after ? work.afterEpoch : work.beforeEpoch,
      after ? work.afterMap : work.beforeMap,
    )
  }
  const release = () => {
    _self._p_retiredRestores.add(token)
    _self._p_restore = null
  }
  if (operation === 'preflightApply') {
    check(work.phase === 'prepared', 'AID restore no longer prepared')
    review('before')
    return
  }
  if (operation === 'apply') {
    check(work.phase === 'prepared', 'AID restore apply is terminal')
    review('installed')
    _self._p_fields = work.afterFields
    _self._p_nodes = work.afterNodes
    _self._p_resourceEpoch = work.afterEpoch
    _self._p_generation = work.afterGeneration
    _self._p_pcState = work.afterPc
    _self._p_pcMap = work.afterMap
    work.phase = 'applied'
    return
  }
  if (operation === 'preflightRollback') {
    check(work.phase === 'prepared' || work.phase === 'applied', 'AID restore undo is terminal')
    if (work.phase === 'applied') review('installed', false)
    return
  }
  if (operation === 'rollback') {
    check(work.phase === 'prepared' || work.phase === 'applied', 'AID restore undo is terminal')
    if (work.phase === 'applied') review('installed', false)
    _self._p_fields = work.beforeFields
    _self._p_nodes = work.beforeNodes
    _self._p_resourceEpoch = work.beforeEpoch
    _self._p_generation = work.beforeGeneration
    _self._p_pcState = work.beforePc
    _self._p_pcMap = work.beforeMap
    work.phase = 'undone'
    return
  }
  if (operation === 'rollbackComplete') {
    check(work.phase === 'undone', 'AID outer rollback not pending')
    review('rollback-complete')
    release()
    return
  }
  if (operation === 'publish') {
    check(work.phase === 'applied', 'unapplied AID restore publication')
    try {
      review('publication')
    } finally {
      release()
    }
    return
  }
  if (work.phase === 'undone') return // retained by the outer rollback-complete tail
  check(work.phase === 'prepared', 'finish AID restore/outer undo before release')
  release()
}

export function _m_dispose(_self: AuthorityOriginalCurrentAid): void {
  check(
    !_self._p_restoreTransitioning && !_self._p_pcTransitioning && !_self._p_pcPlacementTransitioning,
    'source AID transition is nonreentrant',
  )
  _self._p_releasePlanningStates()
  _self._p_planningEngine = null
  _self._p_options = null
  _self._p_bindings = []
  _self._p_presentations.clear()
  _self._p_fields = []
  _self._p_nodes = []
  _self._p_drafts = new WeakSet()
  _self._p_restore = null
  _self._p_restoreReservation = null
  _self._p_pendingReads.clear()
  _self._p_retiredRestores = new WeakSet()
  _self._p_pcState = null
  _self._p_pcMap = null
  _self._p_pcDrafts = new WeakMap()
  _self._p_pcPending = null
  _self._p_pcMotionContent = null
  _self._p_actorAnimations.clear()
  _self._p_npcMotions = new NpcMotionMap()
  _self._p_attackNatives = new NpcMotionMap()
}
