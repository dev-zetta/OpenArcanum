// SPDX-License-Identifier: GPL-3.0-or-later
import { randomBytes } from 'node:crypto'
import Entity from '../../../shared/entity/Entity'
import Manager from '../../../shared/entity/Manager'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type {
  EyeCandyNamespace,
  EyeCandyPlaybackAction,
  EyeCandyPlaybackState,
  ScriptEyeCandyDefinition,
  ScriptEyeCandyState,
} from '../../../shared/render/ScriptEyeCandy'
import {
  assertOriginalScriptEyeCandyContent,
  type OriginalScriptEyeCandyContent,
} from '../OriginalScriptEyeCandyContent'
import {
  assertOriginalSpellEyeCandyContent,
  readOriginalSpellEyeCandyNativeFacts,
  readOriginalSpellEyeCandyArtMetadata,
  type OriginalSpellEyeCandyContent,
} from '../OriginalSpellEyeCandyContent'
import {
  assertOriginalAnimEyeCandyContent,
  readOriginalDamageEyeCandyArtMetadata,
  type OriginalAnimEyeCandyContent,
} from '../OriginalAnimEyeCandyContent'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type { OriginalEyeCandyArtMetadata } from '../OriginalScriptEyeCandyContent'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from '../OriginalObjectLightContent'
import { activeAuthorityMap, authorityMapId, sameAuthorityWorld } from '../AuthorityWorldScope'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import Flags from '../../../shared/Flags'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from '../AuthorityResources'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityOriginalCurrentAid, {
  assertAuthorityOriginalCurrentAid,
  readAuthorityOriginalCurrentAid,
  readAuthorityOriginalCurrentAidPresentation,
  readAuthorityOriginalPcAidMap,
} from '../AuthorityOriginalCurrentAid'
import type { PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from '../AuthorityPartyPlacementPhysical'
import { originalCurrentAidRotation, originalCurrentAidCritterRace } from '../../../shared/entity/OriginalCurrentAid'
import {
  setOriginalEyeCandyArtRotation,
  setOriginalEyeCandyArtScale,
  setOriginalEyeCandyArtFrame,
  originalEyeCandyArtFrame,
  decodeOriginalEyeCandyArtId,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'
import type { PreparedAuthoritySpatialMoves } from '../AuthoritySpatialOperations'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
} from '../AuthorityOriginalSourceRestore'
import {
  readOriginalOverlayPresentation,
  type OriginalOverlayPresentationState,
} from '../../../shared/render/OriginalOverlayPresentation'
import { readSourceEyeCandyScale, sourceEyeCandyDrawingPercent } from '../../../shared/render/ScriptEyeCandy'
import {
  readOriginalOverlayCurrentWordSnapshot,
  type OriginalOverlayCurrentWordSnapshot,
  type OriginalOverlayCurrentWordLane,
  type OriginalOverlayPlayProvenance,
} from '../OriginalOverlayCurrentWordSnapshot'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  EMPTY_WORD,
  clock,
  fail,
  namespace,
  owners,
  type AuthorityEyeCandyPublicationContext,
  type CurrentAllocation,
} from './support'

export function stageAdvance(_self: AuthorityEyeCandyPool, elapsedMs: number, paused: boolean, draft: ScriptTransactionDraft): boolean {
  const options = _self._p_live()
  if (options.assertDraft(draft) !== undefined) fail('draft authentication returned a result')
  return draft.guard(() => {
    if (!_self._p_currentOptions) fail('source current-word animation profile required')
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || typeof paused !== 'boolean') fail('invalid animation clock')
    _self._p_reviewCurrent()
    if (paused) return false
    const work = _self._p_currentWork(draft),
      elapsed = Math.min(elapsedMs, 250) + work.after.fractionMs,
      whole = Math.floor(elapsed)
    if (!clock(work.after.animationMs + whole)) fail('animation clock exhausted')
    const changed = work.after.allocations.length > 0 && whole > 0
    work.after.animationMs += whole
    work.after.fractionMs = elapsed - whole
    const retained: CurrentAllocation[] = []
    for (const allocation of work.after.allocations) {
      let alive = true
      if (allocation.nativeDamage) {
        retained.push(allocation)
        continue
      }
      while (alive && allocation.nextMs <= work.after.animationMs) {
        const row = work.after.rows.get(allocation.actor)!,
          fore = row.fore[allocation.fore]!,
          back = row.back[allocation.back]!
        //00431340: foreground is read/advanced first. A missing foreground
        // returns before background; a missing background follows fore-step.
        const metadata = (word: number) =>
          word === EMPTY_WORD
            ? null
            : (readOriginalSpellEyeCandyArtMetadata(_self._p_content('spell'), word) ??
              (_self._p_nativeDamage ? readOriginalDamageEyeCandyArtMetadata(_self._p_nativeDamage.content, word) : null))
        const foreMeta = metadata(fore)
        const reverse = allocation.nativeSpell?.playFlags === 1
        if (foreMeta === null || originalEyeCandyArtFrame(fore) === (reverse ? 0 : foreMeta.frameCount - 1))
          alive = false
        else {
          _self._p_currentSetter(
            work,
            allocation.actor,
            6,
            allocation.fore,
            setOriginalEyeCandyArtFrame(
              fore,
              originalEyeCandyArtFrame(fore) + (reverse ? -1 : 1),
              foreMeta.frameCount,
            ),
            draft,
          )
          const backMeta = metadata(back)
          if (backMeta === null || originalEyeCandyArtFrame(back) === (reverse ? 0 : backMeta.frameCount - 1))
            alive = false
          else
            _self._p_currentSetter(
              work,
              allocation.actor,
              7,
              allocation.back,
              setOriginalEyeCandyArtFrame(
                back,
                originalEyeCandyArtFrame(back) + (reverse ? -1 : 1),
                backMeta.frameCount,
              ),
              draft,
            )
        }
        if (!alive) {
          //00431A40 nonpersistent AB pair:6 then7, and light only for an
          // actually retained light index.150/2 allocates none (index-1).
          _self._p_currentSetter(work, allocation.actor, 6, allocation.fore, EMPTY_WORD, draft)
          _self._p_currentSetter(work, allocation.actor, 7, allocation.back, EMPTY_WORD, draft)
        } else {
          if (!clock(allocation.nextMs + allocation.interval)) fail('continuation clock exhausted')
          allocation.nextMs += allocation.interval
        }
      }
      if (alive) retained.push(allocation)
    }
    work.after.allocations = retained.filter(
      play =>
        !play.nativeDamage ||
        [...work.after.rows.values()].some(
          words => words.foreOwners.includes(play.effectId) || words.backOwners.includes(play.effectId),
        ),
    )
    _self._p_reviewCurrent()
    return changed
  })
}

export function advance(_self: AuthorityEyeCandyPool, elapsedMs: number, paused: boolean): boolean {
  if (_self._p_currentOptions) fail('source current animation requires a genuine world draft')
  _self._p_synchronizeEpoch()
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || typeof paused !== 'boolean') fail('invalid animation clock')
  if (paused) return false
  const elapsed = Math.min(elapsedMs, 250) + _self._p_fractionMs,
    whole = Math.floor(elapsed)
  if (!clock(_self._p_animationMs + whole)) fail('animation clock exhausted')
  const changed = _self._p_active.size > 0 && whole > 0
  _self._p_animationMs += whole
  _self._p_fractionMs = elapsed - whole
  _self._p_expire()
  return changed
}

export function _p_play(_self: AuthorityEyeCandyPool, 
  scope: EyeCandyNamespace,
  targetId: string | null,
  id: number,
  draft: ScriptTransactionDraft,
  playFlags: 0 | 1 = 0,
): void {
  const options = _self._p_live()
  if (options.assertDraft(draft) !== undefined) fail('draft authentication returned a result')
  if (playFlags !== 0 && playFlags !== 1) fail('native play flags0/1 required')
  if (_self._p_currentOptions) {
    draft.guard(() => _self._p_playCurrent(scope, targetId, id, draft, playFlags))
    return
  }
  if (id === 1136 || playFlags !== 0) fail('timed spell playback requires actual Source current words')
  draft.guard(() => {
    _self._p_synchronizeEpoch()
    _self._p_definition(scope, id)
    if (targetId === null) return
    const actor = _self._p_actors.get(targetId)
    if (!actor) fail('target has no public actor allocation')
    const entity = actor.validate(),
      pose = draft.stationaryObjectPose(targetId)
    if (pose.mapId !== authorityMapId(entity.map)) fail('staged actor map differs from the admitted presentation map')
    if (_self._p_queue.length + _self._p_reservations.size >= 1000) fail('presentation queue exhausted')
    const token = Object.freeze({}),
      owner = new WeakRef(_self)
    _self._p_reservations.set(token, {
      namespace: scope,
      actor,
      definitionId: id,
      epoch: _self._p_epoch,
      phase: 'prepared',
    })
    const invoke = (step: 'review' | 'apply' | 'publish' | 'close') => {
      const pool = owner.deref()
      if (!pool) {
        if (step === 'close') return
        fail('world was retired')
      }
      pool._p_step(token, step)
    }
    try {
      draft.enlist({
        preflightApply: () => invoke('review'),
        apply: () => invoke('apply'),
        rollback: () => invoke('close'),
        publish: () => invoke('publish'),
        discard: () => invoke('close'),
      })
    } catch (error) {
      _self._p_reservations.delete(token)
      throw error
    }
  })
}

export function _p_step(_self: AuthorityEyeCandyPool, token: object, step: 'review' | 'apply' | 'publish' | 'close'): void {
  if (step === 'close') {
    _self._p_reservations.delete(token)
    return
  }
  const options = _self._p_live(),
    pending = _self._p_reservations.get(token)
  if (!pending || options.epoch() !== pending.epoch || _self._p_epoch !== pending.epoch) fail('effect draft expired')
  const current = pending.actor.validate()
  if (pending.namespace === 'overlay' && current.base.flags.has('Destroyed'))
    fail('overlay actor was destroyed after preparation')
  const definition =
    pending.namespace === 'overlay' ? null : _self._p_definition(pending.namespace, pending.definitionId)
  if (step === 'review') return
  if (step === 'apply') {
    if (pending.phase !== 'prepared') fail('effect already applied')
    pending.phase = 'applied'
    return
  }
  if (pending.phase !== 'applied') fail('uncommitted effect publication')
  _self._p_expire()
  const mapId = authorityMapId(current.map)
  if (!mapId) fail('published actor map identity is unavailable')
  if (pending.namespace === 'overlay') {
    if (_self._p_sequence >= Number.MAX_SAFE_INTEGER) fail('overlay sequence exhausted')
    _self._p_remove(pending.actor, pending.kind, pending.index)
    // Even an empty slot is a real ordered setter/invalidation operation.
    _self._p_queue.push(
      Object.freeze({
        namespace: 'overlay',
        event: Object.freeze({
          version: 1,
          epoch: pending.epoch,
          sequence: ++_self._p_sequence,
          actorId: pending.actor.id,
          actorIncarnation: pending.actor.incarnation,
          kind: pending.kind,
          index: pending.index,
          animationMs: _self._p_animationMs,
          revision: 0,
          mapId,
        }),
      }),
    )
    _self._p_reservations.delete(token)
    return
  }
  if (!definition) fail('effect definition unavailable')
  let slots = _self._p_slots.get(pending.actor)
  if (!slots) {
    slots = { fore: Array(7).fill(null), back: Array(7).fill(null) }
    _self._p_slots.set(pending.actor, slots)
  }
  const fore = slots.fore.indexOf(null),
    back = definition.layers.length === 2 ? slots.back.indexOf(null) : null
  // No eviction or second namespace pool. The selected animated pair has
  // one lifetime, so required background exhaustion also refuses the play.
  //512 is the existing modern client-wide safety bound, not a native
  // per-actor slot count. A refusal grants no event or additional overlay.
  if (fore < 0 || back === -1 || _self._p_active.size >= 512) {
    _self._p_reservations.delete(token)
    return
  }
  const until = _self._p_animationMs + definition.frameCount * Math.floor(1000 / definition.fps)
  if (!clock(until) || _self._p_sequence >= Number.MAX_SAFE_INTEGER) fail('effect deadline or sequence exhausted')
  const allocation = Object.freeze({ actor: pending.actor, until, fore, back })
  slots.fore[fore] = allocation
  if (back !== null) slots.back[back] = allocation
  _self._p_active.add(allocation)
  _self._p_queue.push(
    Object.freeze({
      namespace: pending.namespace,
      event: Object.freeze({
        version: 1,
        epoch: pending.epoch,
        sequence: ++_self._p_sequence,
        effectId: randomBytes(16).toString('hex'),
        definitionId: pending.definitionId,
        catalogIdentity: _self._p_content(pending.namespace).identity,
        actorId: pending.actor.id,
        actorIncarnation: pending.actor.incarnation,
        rotation: 0,
        beginAnimationMs: _self._p_animationMs,
        overlaySlots: Object.freeze({ fore, back }),
        revision: 0,
        mapId,
      }),
    }),
  )
  _self._p_reservations.delete(token)
}

export function stageRemoveOverlay(_self: AuthorityEyeCandyPool, targetId: string, kind: 6 | 7 | 8, index: number, draft: ScriptTransactionDraft): void {
  const options = _self._p_live()
  if (options.assertDraft(draft) !== undefined) fail('draft authentication returned a result')
  if (_self._p_currentOptions) {
    draft.guard(() => _self._p_removeCurrent(targetId, kind, index, draft))
    return
  }
  draft.guard(() => {
    _self._p_synchronizeEpoch()
    if (kind !== 6 && kind !== 7) fail('underlay fields are not admitted by this presentation profile')
    if (!Number.isInteger(index) || index < 0 || index >= 7) fail('overlay slot is out of bounds')
    const actor = _self._p_actors.get(targetId)
    if (!actor) fail('target has no public actor allocation')
    const entity = actor.validate(),
      pose = draft.stationaryObjectPose(targetId)
    if (pose.mapId !== authorityMapId(entity.map)) fail('staged actor map differs from the admitted presentation map')
    if (entity.base.flags.has('Destroyed')) return // actual source early return, Off is not this gate
    if (_self._p_queue.length + _self._p_reservations.size >= 1000) fail('presentation queue exhausted')
    const token = Object.freeze({}),
      owner = new WeakRef(_self)
    _self._p_reservations.set(token, { namespace: 'overlay', actor, kind, index, epoch: _self._p_epoch, phase: 'prepared' })
    const invoke = (step: 'review' | 'apply' | 'publish' | 'close') => {
      const pool = owner.deref()
      if (!pool) {
        if (step === 'close') return
        fail('world was retired')
      }
      pool._p_step(token, step)
    }
    try {
      draft.enlist({
        preflightApply: () => invoke('review'),
        apply: () => invoke('apply'),
        rollback: () => invoke('close'),
        publish: () => invoke('publish'),
        discard: () => invoke('close'),
      })
    } catch (error) {
      _self._p_reservations.delete(token)
      throw error
    }
  })
}

export function state(_self: AuthorityEyeCandyPool, scope: EyeCandyNamespace, mapId: string): ScriptEyeCandyState {
  _self._p_synchronizeEpoch()
  namespace(scope)
  if (_self._p_currentOptions) {
    _self._p_reviewCurrent()
    _self._p_checkCurrentFlags(_self._p_currentWorld!)
  } else _self._p_expire()
  const content = _self._p_contents.has(scope) ? _self._p_content(scope) : null
  const actors = content
    ? [..._self._p_actors.values()].filter(actor => authorityMapId(actor.validate().map) === mapId)
    : []
  return Object.freeze({
    version: 1,
    catalog: content?.projection() ?? null,
    animationMs: _self._p_currentWorld?.animationMs ?? _self._p_animationMs,
    actors: Object.freeze(
      actors.map(actor => Object.freeze({ id: actor.id, incarnation: _self._p_actorIncarnation(actor) })),
    ),
  })
}

export function drain(_self: AuthorityEyeCandyPool, context: AuthorityEyeCandyPublicationContext, scope?: EyeCandyNamespace): EyeCandyPlaybackAction[] {
  _self._p_synchronizeEpoch()
  if (_self._p_currentOptions) {
    _self._p_reviewCurrent()
    _self._p_checkCurrentFlags(_self._p_currentWorld!)
    if (_self._p_currentRestore) fail('delivery is reserved by current-word restore')
  }
  if (scope !== undefined) namespace(scope)
  if (scope !== undefined && _self._p_contents.size > 1) fail('mixed worlds must drain the shared owner once')
  if (
    context.epoch !== _self._p_epoch ||
    !clock(context.revision) ||
    !context.mapId ||
    (context.mapEpoch !== undefined && (!clock(context.mapEpoch) || !context.mapEpoch))
  )
    fail('invalid publication context')
  if (scope !== undefined && _self._p_queue.some(row => row.namespace === 'overlay'))
    fail('overlay changes require the shared owner drain')
  const result: EyeCandyPlaybackAction[] = [],
    retained: EyeCandyPlaybackAction[] = []
  for (const pending of _self._p_queue) {
    if (scope !== undefined && pending.namespace !== scope) {
      retained.push(pending)
      continue
    }
    const actor = _self._p_actors.get(pending.event.actorId)
    if (!actor) fail('queued actor allocation expired')
    if (pending.namespace !== 'overlay') _self._p_content(pending.namespace)
    const entity = actor.validate()
    if (authorityMapId(entity.map) !== context.mapId || pending.event.mapId !== context.mapId) continue
    if (pending.namespace === 'overlay')
      result.push(Object.freeze({ namespace: 'overlay', event: Object.freeze({ ...pending.event, ...context }) }))
    else
      result.push(
        Object.freeze({ namespace: pending.namespace, event: Object.freeze({ ...pending.event, ...context }) }),
      )
  }
  _self._p_queue.splice(0, _self._p_queue.length, ...retained)
  return result
}

export function clear(_self: AuthorityEyeCandyPool): void {
  _self._p_options = null
  owners.delete(_self)
  _self._p_reservations.clear()
  _self._p_queue.length = 0
  _self._p_slots.clear()
  _self._p_active.clear()
  _self._p_actors.clear()
  _self._p_contents.clear()
  _self._p_originalEmptyOverlays = null
  _self._p_currentOptions = null
  _self._p_currentWorld = null
  _self._p_currentPending = null
  _self._p_currentRestore = null
  _self._p_currentRegistry = null
  _self._p_currentRestoreBlocked = false
  _self._p_currentDrafts = new WeakMap()
  _self._p_currentFlags.clear()
  _self._p_currentIncarnations.clear()
  _self._p_nativeDamage = null
}
