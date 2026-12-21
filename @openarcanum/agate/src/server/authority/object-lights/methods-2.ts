import { authorityProfile } from '../../../shared/profiler/runtime'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import { readOwnedRegistryProperty } from '../../../shared/entity/OwnedRegistryGeneration'
// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { callbackFreeMetadataGlobals } from '../AuthorityCallbackFreeMetadata'
import { types } from 'node:util'
import Entity from '../../../shared/entity/Entity'
import Manager, { type EntityAllocationLease, type StagedEntityRegistration } from '../../../shared/entity/Manager'
import Prototype from '../../../shared/entity/Prototype'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import {
  ORIGINAL_OBJECT_LIGHT_SLOTS,
  createOriginalObjectLightState,
  restoreOriginalObjectLightState,
  synchronizeOriginalObjectLights,
  writeOriginalObjectLightPositions,
  setOriginalObjectLightFlags,
  clearOriginalObjectLightFlags,
  removeOriginalObjectLight,
  refreshOriginalObjectLightColors,
  advanceOriginalObjectLightFrame,
  originalObjectLightAnimationInterval,
  writeOriginalObjectLightRenderFlags,
  type OriginalObjectLightState,
  type OriginalObjectLightNode,
  type OriginalObjectLightSlot,
  type OriginalObjectLightAmbient,
} from '../../../shared/render/OriginalObjectLightState'
import {
  readAuthorityPendingProjectileAllocation,
  prepareAuthorityProjectileCurrentArt,
} from '../AuthorityProjectileBirths'
import {
  assertOriginalObjectLightContent,
  captureOriginalObjectLightEnvelope,
  resolveOriginalObjectLightSlots,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from '../OriginalObjectLightContent'
import { originalPointLightQuery, originalPointLightContribution } from '../OriginalPointLighting'
import type { OriginalSpellGeometryContext } from '../OriginalSpellGeometry'
import { originalSpellLocationXY } from '../OriginalSpellGeometry'
import type { OriginalSpellLocation } from '../OriginalSpellAdmission'
import {
  createLightProjectionResource,
  type LightProjection,
  type LightProjectionEmitter,
  type LightProjectionResource,
} from '../../../shared/render/LightProjection'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import { sameAuthorityWorld } from '../AuthorityWorldScope'
import AuthorityRenderState, {
  reserveAuthorityPendingProjectileRender,
  readAuthorityPendingProjectileRender,
  writeAuthorityPendingProjectileRender,
  type AuthorityPendingProjectileRender,
  type PreparedAuthorityRenderState,
  type AuthorityRenderWrite,
} from '../AuthorityRenderState'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidate,
  assertAuthorityRuntimeReferenceCandidate,
  readOriginalLightSeedReferenceMethods,
  reviewAuthorityRuntimeReferenceLightSeedPopulation,
  reviewBoundLightSeedPopulationRow,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferencePopulationReview,
} from '../AuthorityRuntimeReferences'
import {
  readAuthorityObjectLightSeed,
  type AuthorityObjectLightSeed,
  type AuthorityObjectLightSeedReadContext,
} from '../AuthorityObjectLightSeeds'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor } from '../AuthorityResources'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  type AuthorityFixedAllocationStructure,
} from '../AuthorityFixedAllocationStructure'
import type { AuthorityRosterVersion } from '../AuthorityRosterVersion'
import AuthorityObjectLights from '../AuthorityObjectLights'
import {
  LightPopulationWeakMap,
  MAX_NODES,
  ambient,
  array,
  check,
  data,
  draft,
  lightPopulationApply,
  lightPopulationWeakGet,
  lightPopulationWeakSet,
  name,
  nativeMaskApply,
  nativeMaskData,
  nativeMaskDefine,
  nativeMaskFreeze,
  nativeMaskGet,
  nativeMaskHas,
  nativeMaskOwn,
  nativeMaskString,
  nodeId,
  originalAssertDraft,
  point,
  projectilePresentations,
  safe,
  samePoint,
  sector,
  selectedColorRead,
  selectedHasColors,
  selectedRenderRead,
  selectedRenderRevision,
  uint,
  type AuthorityObjectLightPrefixCursor,
  type AuthorityPendingProjectilePresentation,
  type LightCandidate,
  type MutableWorld,
  type NativeMaskPrefix,
  type ObjectColorOperation,
  type ObjectLightFlagWrite,
  type ObjectLightMove,
  type ObjectLightOverlayIndex,
  type ObjectLightSourceFrameOptions,
  type OrderedSourcePrefix,
  type OriginalObjectLightOwnerState,
  type OverlayDraft,
  type OwnerBinding,
  type Point,
  type PreparedObjectLights,
  type ProjectileFrameJoin,
  type SourceFrame,
  type SourcePrefixPosition,
  type WalkOffsetFrame,
} from './support'

export function _m__p_buildProjectionPayload(_self: AuthorityObjectLights, mapId: string): {
  resources: readonly LightProjectionResource[]
  emitters: readonly LightProjectionEmitter[]
} {
  const nodes = new Map<string, OriginalObjectLightNode>(),
    aliases = new Map(_self._p_world.aliases.map(row => [row.nodeId, row.alias]))
  for (const row of _self._p_world.owners)
    for (let index = 0; index < 5; index++) {
      const node = row.state.nodes[index]
      if (node && row.mapId === mapId) nodes.set(nodeId(row, index, node), node)
    }
  for (const row of _self._p_world.statics) if (row.mapId === mapId) nodes.set(row.id, row)
  const resources = new Map<string, LightProjectionResource>(),
    emitters: LightProjectionEmitter[] = []
  for (const list of _self._p_world.lists)
    if (list.mapId === mapId)
      for (const id of list.nodes) {
        const node = nodes.get(id)
        check(node, 'registered light node is unavailable')
        const art = _self._p_material(node)
        if (!art) continue
        const resource = createLightProjectionResource({
          descriptor: art.visual as Parameters<typeof createLightProjectionResource>[0]['descriptor'],
          sourceHash: art.sourceSha256,
          metaHash: art.metaSha256,
          stageHash: art.stageSha256,
          atlasHash: art.textureSha256,
        })
        resources.set(resource.key, resource)
        const alias = aliases.get(id)
        check(alias, 'public light incarnation alias is unavailable')
        emitters.push(
          Object.freeze({
            id: alias,
            resource: resource.key,
            location: node.location,
            offset: node.offset,
            rgb: Object.freeze([(node.color >>> 16) & 255, (node.color >>> 8) & 255, node.color & 255]) as readonly [
              number,
              number,
              number,
            ],
            enabled: (node.flags & 1) === 0,
            dark: (node.flags & 2) !== 0,
          }),
        )
      }
  check(emitters.length <= 8192 && resources.size <= 2048, 'public light audience exceeds protocol bounds')
  return { resources: Object.freeze([...resources.values()]), emitters: Object.freeze(emitters) }
}

export function _m_projection(_self: AuthorityObjectLights, mapId: string, context: { epoch: number; revision: number }): LightProjection {
  const profileSpan = authorityProfile.begin('light', 'Build projection')
  try {
    _self._p_live()
    check(
      _self._p_maps.has(mapId) && safe(context.epoch) && context.epoch >= 1 && safe(context.revision),
      'public frame context required',
    )
    const { resources, emitters } = _self._p_buildProjectionPayload(mapId)
    if (_self._p_completePopulationReviews && _self._p_world.version === 2) {
      const references = _self._p_populationReferences?.deref(),
        revision = _self._p_populationRevision
      if (references && revision && _self._p_referenceMethods.allocationRevision.call(references) === revision) {
        _self._p_verifiedFullProjection = {
          references: new WeakRef(references),
          allocationEpoch: references.allocationEpoch,
          populationRevision: revision,
          registry: new WeakRef(_self._p_manager.entities),
          managerRevision: _self._p_manager.registryRevision,
          mapId,
          resources,
          emitters,
        }
        _self._p_walkOnlyProjectionEpoch = _self._p_epoch
      }
    }
    return Object.freeze({ version: 1, epoch: context.epoch, mapId, revision: context.revision, resources, emitters })
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m_tryProjectionForVersionedWalk(_self: AuthorityObjectLights, 
  mapId: string,
  context: { epoch: number; revision: number },
  roster: AuthorityRosterVersion,
  references: AuthorityRuntimeReferences,
): LightProjection | null {
  const profileSpan = authorityProfile.begin('light', 'Build versioned Walk projection')
  try {
    const verified = _self._p_verifiedFullProjection
    if (
      !verified ||
      !_self._p_completePopulationReviews ||
      _self._p_world.version !== 2 ||
      _self._p_walkOnlyProjectionEpoch !== _self._p_epoch
    )
      return null
    if (verified.references.deref() !== references || _self._p_populationReferences?.deref() !== references) return null
    const revision = _self._p_populationRevision
    if (
      !revision ||
      verified.populationRevision !== revision ||
      _self._p_referenceMethods.allocationRevision.call(references) !== revision
    )
      return null
    if (references.allocationEpoch !== verified.allocationEpoch) return null
    if (
      _self._p_manager.registryRevision !== verified.managerRevision ||
      verified.registry.deref() !== _self._p_manager.entities
    )
      return null
    _self._p_worldLive()
    roster.assertCurrent(_self._p_manager)
    check(
      _self._p_maps.has(mapId) && safe(context.epoch) && context.epoch >= 1 && safe(context.revision),
      'public frame context required',
    )
    if (verified.mapId === mapId && verified.resources && verified.emitters) {
      return Object.freeze({
        version: 1,
        epoch: context.epoch,
        mapId,
        revision: context.revision,
        resources: verified.resources,
        emitters: verified.emitters,
      })
    }
    const { resources, emitters } = _self._p_buildProjectionPayload(mapId)
    verified.mapId = mapId
    verified.resources = resources
    verified.emitters = emitters
    return Object.freeze({ version: 1, epoch: context.epoch, mapId, revision: context.revision, resources, emitters })
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m_prepareRefresh(_self: AuthorityObjectLights, actor: AuthorityEntity): PreparedObjectLights {
  _self._p_live()
  const { index, row } = _self._p_owner(actor),
    value = draft(_self._p_view())
  let state = synchronizeOriginalObjectLights(
    row.state,
    _self._p_actorPose(actor),
    _self._p_actorOffset(actor),
    value.ambient,
  )
  let next = Object.freeze({ ...row, state })
  for (let slot = 0; slot < 5; slot++) {
    const old = row.state.nodes[slot],
      node = state.nodes[slot]
    if (old && (!node || old.generation !== node.generation)) {
      const id = nodeId(row, slot, old)
      _self._p_unlink(value, id)
      value.timers = value.timers.filter(timer => timer.nodeId !== id)
    }
    if (node && (!old || old.generation !== node.generation)) {
      const id = nodeId(next, slot, node)
      _self._p_alias(value, id)
      if (_self._p_loaded(row.mapId, node.location)) _self._p_insert(value, id, row.mapId, sector(node.location))
      if (_self._p_start(value, id, node))
        state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, 4, value.ambient)
    }
  }
  next = Object.freeze({ ...next, state })
  value.owners[index] = next
  return _self._p_prepare(_self._p_finish(value))
}

export function _m__p_removeOverlayLight(_self: AuthorityObjectLights, 
  value: MutableWorld,
  ownerIndex: number,
  index: ObjectLightOverlayIndex,
  mapId: string,
  location: Point,
  offset: Point,
): void {
  const owner = value.owners[ownerIndex]!,
    slot = index + 1
  let state = owner.state
  const existing = state.nodes[slot]
  if (existing && (existing.flags & 4) !== 0) {
    const id = nodeId(owner, slot, existing)
    value.timers = value.timers.filter(timer => timer.nodeId !== id)
    state = clearOriginalObjectLightFlags(state, index, 4, value.ambient)
  }
  state = restoreOriginalObjectLightState({
    ...state,
    fields: state.fields.map((field, ordinal) =>
      ordinal === slot ? { ...field, flags: 0, aid: 0xffffffff, color: 0 } : field,
    ),
    renderFlags: (state.renderFlags & 0x7fffffff) >>> 0,
  })
  const before = state,
    source = Object.freeze({ ...owner, state })
  _self._p_pose(mapId, location)
  check(
    owner.mapId === mapId || state.nodes.every(node => !node),
    'overlay synchronize cannot relocate an existing light population between maps',
  )
  state = synchronizeOriginalObjectLights(state, location, offset, value.ambient)
  const next = Object.freeze({ ...source, mapId, state })
  for (let ordinal = 0; ordinal < 5; ordinal++) {
    const old = before.nodes[ordinal],
      node = state.nodes[ordinal]
    if (old && (!node || old.generation !== node.generation)) {
      const id = nodeId(source, ordinal, old)
      _self._p_unlink(value, id)
      value.timers = value.timers.filter(timer => timer.nodeId !== id)
    }
    if (node && (!old || old.generation !== node.generation)) {
      const id = nodeId(next, ordinal, node)
      _self._p_alias(value, id)
      if (_self._p_loaded(mapId, node.location)) _self._p_insert(value, id, mapId, sector(node.location))
      if (_self._p_start(value, id, node))
        state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[ordinal]!, 4, value.ambient)
    }
  }
  value.owners[ownerIndex] = Object.freeze({ ...next, state })
}

export function _m__p_overlayScriptBinding(_self: AuthorityObjectLights): ScriptEngine {
  const scripts = _self._p_scripts?.deref(),
    engine = _self._p_scriptEngine?.deref()
  check(
    scripts &&
      engine &&
      scripts.engine === engine &&
      sameAuthorityWorld(_self._p_bindingMap, readAuthorityScriptsBindingMap(scripts, _self._p_player)),
    'genuine configured script world required for overlay-light writes',
  )
  return engine
}

export function _m__p_nativeMaskPrefix(_self: AuthorityObjectLights, work: OverlayDraft, actor: AuthorityEntity): NativeMaskPrefix {
  check(
    !_self._p_disposed &&
      (work.phase === 'preparing' || work.phase === 'sealed') &&
      work.epoch === _self._p_epoch &&
      nativeMaskApply(nativeMaskHas, _self._p_pendingOverlayDrafts, [work]),
    'actual preparing native mask prefix required',
  )
  const rows: NativeMaskPrefix['rows'][number][] = []
  for (let i = 0; i < work.operations.length; i++) {
    const d = nativeMaskOwn(work.operations, nativeMaskString(i))
    check(d && nativeMaskData(d, 'value'), 'native mask prefix own entry required')
    const operation = d.value,
      k = nativeMaskOwn(operation, 'kind'),
      a = nativeMaskOwn(operation, 'actor'),
      m = nativeMaskOwn(operation, 'mask')
    check(
      k &&
        a &&
        m &&
        nativeMaskData(k, 'value') &&
        nativeMaskData(a, 'value') &&
        nativeMaskData(m, 'value') &&
        k.value === 'mask-render' &&
        a.value === actor &&
        uint(m.value),
      'only selected-actor native mask-render prefix commutes with pose',
    )
    nativeMaskDefine(rows, i, {
      __proto__: null,
      value: nativeMaskFreeze({ operation, mask: m.value }),
      enumerable: true,
    } as PropertyDescriptor)
  }
  check(rows.length > 0, 'nonempty actual native mask prefix required')
  return { actor, operations: work.operations, rows: nativeMaskFreeze(rows), published: false }
}

export function _m__p_assertNativeMaskPrefix(_self: AuthorityObjectLights, frame: SourceFrame, published = false): void {
  _self._p_assertProjectilePrefix(frame, published)
  _self._p_assertOrderedSourcePrefix(frame, published)
  const proof = frame.commuting
  if (!proof) return
  const work = frame.overlay
  check(!_self._p_disposed && proof.operations === work.operations, 'native mask prefix identity expired')
  if (published) {
    check(
      proof.published && work.phase === 'published' && work.operations.length === 0,
      'native mask prefix was not genuinely published',
    )
    return
  }
  check(!proof.published && work.operations.length === proof.rows.length, 'native mask prefix length changed')
  for (let i = 0; i < proof.rows.length; i++) {
    const row = proof.rows[i]!,
      d = nativeMaskOwn(work.operations, nativeMaskString(i))
    check(
      d && nativeMaskData(d, 'value') && d.value === row.operation,
      'native mask prefix operation identity changed',
    )
    const k = nativeMaskOwn(row.operation, 'kind'),
      a = nativeMaskOwn(row.operation, 'actor'),
      m = nativeMaskOwn(row.operation, 'mask')
    check(
      k &&
        a &&
        m &&
        nativeMaskData(k, 'value') &&
        nativeMaskData(a, 'value') &&
        nativeMaskData(m, 'value') &&
        k.value === 'mask-render' &&
        a.value === proof.actor &&
        m.value === row.mask,
      'native mask prefix operands changed',
    )
  }
}

export function _m_captureSourceFramePrefix(_self: AuthorityObjectLights, 
  actor: AuthorityEntity,
  transaction: ScriptTransactionDraft,
): AuthorityObjectLightPrefixCursor {
  _self._p_worldLive()
  originalAssertDraft.call(_self._p_overlayScriptBinding(), transaction)
  _self._p_owner(actor, _self._p_world)
  const work = nativeMaskApply(nativeMaskGet, _self._p_overlayDrafts, [transaction]) as OverlayDraft | undefined
  check(
    !work || (work.phase === 'preparing' && work.epoch === _self._p_epoch && _self._p_pendingOverlayDrafts.has(work)),
    'source pose prefix must be genuinely preparing',
  )
  const token = nativeMaskFreeze({}) as AuthorityObjectLightPrefixCursor
  _self._p_sourcePrefixPositions.set(token, {
    draft: new WeakRef(transaction),
    actor: new WeakRef(actor),
    epoch: _self._p_epoch,
    overlay: work ? new WeakRef(work) : null,
    index: work?.operations.length ?? 0,
  })
  return token
}

export function _m__p_orderedSourcePrefix(_self: AuthorityObjectLights, 
  work: OverlayDraft,
  transaction: ScriptTransactionDraft,
  operations: readonly unknown[],
): OrderedSourcePrefix | undefined {
  let ordered = false
  for (const input of operations) {
    check(input && typeof input === 'object' && !types.isProxy(input), 'ordinary source pose DATA required')
    ordered = ordered || !!nativeMaskOwn(input, 'prefix')
  }
  if (!ordered) return undefined
  const stops: number[] = [],
    seen = new Set<AuthorityObjectLightPrefixCursor>()
  let previous = 0
  for (const input of operations) {
    const p = nativeMaskOwn(input as object, 'prefix'),
      a = nativeMaskOwn(input as object, 'actor')
    check(
      p && a && nativeMaskData(p, 'value') && nativeMaskData(a, 'value'),
      'every ordered source pose requires its own private prefix cursor',
    )
    const token = p.value as AuthorityObjectLightPrefixCursor,
      position = nativeMaskApply(nativeMaskGet, _self._p_sourcePrefixPositions, [token]) as
        | SourcePrefixPosition
        | undefined
    check(
      position &&
        position.draft.deref() === transaction &&
        position.actor.deref() === a.value &&
        position.epoch === _self._p_epoch &&
        (position.overlay ? position.overlay.deref() === work : position.index === 0) &&
        position.index >= previous &&
        position.index <= work.operations.length &&
        !seen.has(token),
      'source pose prefix cursor is forged stale foreign duplicated or out of order',
    )
    seen.add(token)
    stops.push(position.index)
    previous = position.index
  }
  const rows = Object.freeze([...work.operations])
  check(
    rows.every(row => Object.isFrozen(row)),
    'ordered light prefix requires immutable genuine intents',
  )
  return { operations: work.operations, rows, stops: Object.freeze(stops), published: false }
}

export function _m__p_assertOrderedSourcePrefix(_self: AuthorityObjectLights, frame: Pick<SourceFrame, 'overlay' | 'ordered'>, published = false): void {
  const proof = frame.ordered
  if (!proof) return
  const work = frame.overlay
  check(!_self._p_disposed && proof.operations === work.operations, 'ordered light prefix identity expired')
  if (published) {
    check(
      proof.published && work.phase === 'published' && work.operations.length === 0,
      'ordered light prefix was not genuinely published',
    )
    return
  }
  check(!proof.published && work.operations.length === proof.rows.length, 'ordered light prefix length changed')
  for (let i = 0; i < proof.rows.length; i++)
    check(work.operations[i] === proof.rows[i], 'ordered light prefix operation changed')
}

export function _m__p_readProjectileFrame(_self: AuthorityObjectLights, join: ProjectileFrameJoin): void {
  const world = join.world.deref(),
    transaction = join.draft.deref()
  const births = join.births.deref()
  check(world && births && transaction, 'projectile presentation owners expired')
  const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  check(
    (join.kind === 'blood'
      ? api.readAuthorityOriginalBloodPresentationFrame(world, join.grant, join.births.deref()!, transaction, _self)
      : api.readAuthorityOriginalProjectilePresentationFrame(
          world,
          join.grant,
          join.births.deref()!,
          transaction,
          _self,
        )) === join.frame,
    'native object presentation producer changed',
  )
}

export function _m__p_assertProjectilePrefix(_self: AuthorityObjectLights, source: Pick<SourceFrame, 'overlay' | 'projectile'>, published = false): void {
  const proof = source.projectile
  if (!proof) return
  _self._p_readProjectileFrame(proof)
  const work = source.overlay,
    expected = proof.frame.prefix,
    actorSetters = proof.frame.actorInvalidations,
    total = expected.length + actorSetters.length
  check(
    !_self._p_disposed && proof.operations === work.operations && proof.rows.length === total && expected.length > 0,
    'actual ordered projectile light prefix required',
  )
  if (published) {
    check(
      proof.published && work.phase === 'published' && work.operations.length === 0,
      'projectile light prefix was not genuinely published',
    )
    return
  }
  check(!proof.published && work.operations.length === total, 'projectile light prefix length changed')
  let projectileIndex = 0,
    actorIndex = 0
  for (let i = 0; i < total; i++) {
    const entry = nativeMaskOwn(work.operations, nativeMaskString(i)),
      operation = proof.rows[i]!
    check(
      entry && nativeMaskData(entry, 'value') && entry.value === operation,
      'projectile light prefix operation identity changed',
    )
    const k = nativeMaskOwn(operation, 'kind'),
      a = nativeMaskOwn(operation, 'actor')
    check(
      k && a && nativeMaskData(k, 'value') && nativeMaskData(a, 'value'),
      'projectile light prefix own operands required',
    )
    if (a.value !== proof.frame.actor) {
      const m = nativeMaskOwn(operation, 'mask')
      const setter = actorSetters[actorIndex++]
      check(
        setter &&
          a.value === setter.actor &&
          k.value === 'mask-render' &&
          m &&
          nativeMaskData(m, 'value') &&
          m.value === setter.mask,
        'projectile frame lost its actual ordered defender pose invalidation',
      )
      continue
    }
    const row = expected[projectileIndex++]
    check(row && k.value === row.kind, 'projectile light prefix order or actor changed')
    if (row.kind === 'mask-render') {
      const m = nativeMaskOwn(operation, 'mask')
      check(m && nativeMaskData(m, 'value') && m.value === row.mask, 'projectile light prefix mask changed')
    }
  }
  check(
    projectileIndex === expected.length && actorIndex === actorSetters.length,
    'combined projectile frame omitted a genuine setter',
  )
}

export function _m__p_overlaySourceFrame(_self: AuthorityObjectLights, work: OverlayDraft): void {
  const token = work.frame,
    candidate = token && _self._p_pending.get(token),
    frame = candidate?.sourceFrame
  check(
    token &&
      candidate &&
      frame &&
      frame.overlay === work &&
      !candidate.applied &&
      work.phase === 'sealed' &&
      _self._p_world === candidate.before &&
      _self._p_bindings === candidate.beforeBindings &&
      _self._p_epoch === candidate.baselineEpoch,
    'staged overlay-light operations lost their genuine source frame join',
  )
  check(!frame.transitioning, 'source frame receipt operation is nonreentrant')
  frame.transitioning = true
  try {
    _self._p_overlayScriptBinding()
    _self._p_sourceFramePopulation(frame)
    check(
      _self._p_pending.get(token) === candidate &&
        candidate.sourceFrame === frame &&
        frame.overlay === work &&
        work.frame === token &&
        _self._p_pendingOverlayDrafts.has(work) &&
        work.phase === 'sealed' &&
        !candidate.applied &&
        _self._p_world === candidate.before &&
        _self._p_bindings === candidate.beforeBindings &&
        _self._p_epoch === candidate.baselineEpoch,
      'staged overlay-light operations lost their genuine source frame join',
    )
    _self._p_assertNativeMaskPrefix(frame)
  } finally {
    frame.transitioning = false
  }
}

export function _m__p_overlayStep(_self: AuthorityObjectLights, 
  work: OverlayDraft,
  action: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
): void {
  const close = (phase: OverlayDraft['phase']) => {
    work.phase = phase
    work.operations.length = 0
    work.prepared = undefined
    work.population = undefined
    work.frame = undefined
    _self._p_pendingOverlayDrafts.delete(work)
  }
  if (action === 'discard' && (work.phase === 'discarded' || work.phase === 'published' || work.phase === 'undone'))
    return
  if (action === 'discard' && work.phase === 'preparing') {
    close('discarded')
    return
  }
  check(_self._p_pendingOverlayDrafts.has(work), 'overlay-light draft receipt expired')
  if (action === 'preflightApply' || action === 'apply') {
    if (work.frame) _self._p_overlaySourceFrame(work)
    else _self._p_overlayScriptWorld()
    check(work.phase === 'sealed', 'staged overlay-light writes require their world finalizer')
    if (action === 'apply') work.phase = 'applied'
    if (work.prepared) work.prepared[action]()
    else if (work.frame)
      check(
        _self._p_pending.get(work.frame)?.sourceFrame?.overlay === work,
        'staged overlay-light operations lost their genuine source frame join',
      )
    else
      check(
        work.population && _self._p_populations.has(work.population),
        'staged overlay-light operations lost their genuine population join',
      )
    return
  }
  if (action === 'preflightRollback') {
    check(work.phase === 'sealed' || work.phase === 'applied', 'overlay-light undo is terminal')
    if (work.phase === 'applied')
      try {
        work.prepared?.preflightRollback()
      } catch (error) {
        work.phase = 'failed'
        throw error
      }
    return
  }
  if (action === 'rollback') {
    if (work.phase === 'preparing') {
      close('undone')
      return
    }
    check(work.phase === 'sealed' || work.phase === 'applied', 'overlay-light undo is terminal')
    try {
      work.prepared?.rollback()
      work.prepared?.discard()
      close('undone')
    } catch (error) {
      work.phase = 'failed'
      throw error
    }
    return
  }
  if (action === 'publish') {
    check(work.phase === 'applied', 'unapplied overlay-light publication')
    if (work.frame) {
      const frame = _self._p_pending.get(work.frame)?.sourceFrame
      if (frame?.commuting || frame?.projectile || frame?.ordered) {
        _self._p_assertNativeMaskPrefix(frame)
        if (frame.commuting) frame.commuting.published = true
        if (frame.projectile) frame.projectile.published = true
        if (frame.ordered) frame.ordered.published = true
      }
    }
    try {
      work.prepared?.publish()
      work.prepared?.discard()
      close('published')
    } catch (error) {
      work.phase = 'failed'
      throw error
    }
    return
  }
  check(
    work.phase !== 'applied' && work.phase !== 'failed',
    'undo applied/failed overlay-light writes before discard',
  )
  work.prepared?.discard()
  close('discarded')
}

export function _m__p_overlayWork(_self: AuthorityObjectLights, draft: ScriptTransactionDraft): OverlayDraft {
  let work = _self._p_overlayDrafts.get(draft)
  if (!work) {
    check(_self._p_pendingOverlayDrafts.size === 0, 'another overlay-light draft is outstanding')
    work = { epoch: _self._p_epoch, operations: [], phase: 'preparing' }
    const retained = work,
      owner = new WeakRef(_self),
      call = (action: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
        const service = owner.deref()
        check(service, 'overlay-light owner expired')
        service._p_overlayStep(retained, action)
      }
    _self._p_overlayDrafts.set(draft, work)
    _self._p_pendingOverlayDrafts.add(work)
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  }
  check(
    work.phase === 'preparing' && work.epoch === _self._p_epoch && work.operations.length < MAX_NODES,
    'overlay-light prefix was sealed or superseded',
  )
  return work
}

export function _m_reserveProjectilePresentation(_self: AuthorityObjectLights, 
  owner: AuthorityProjectileBirths,
  id: string,
  draft: ScriptTransactionDraft,
): AuthorityPendingProjectilePresentation {
  _self._p_overlayScope(draft, true)
  _self._p_metadataLive()
  const scope = _self._p_scope
  check(scope, 'disposed projectile light world')
  const allocation = readAuthorityPendingProjectileAllocation(owner, id, draft, scope.manager, scope.maps),
    source = allocation.member.template.sourceRecord,
    slots = resolveOriginalObjectLightSlots(captureOriginalObjectLightEnvelope(source, source))
  check(
    slots.every(row => row.aid === 0xffffffff),
    'pending projectile emitting or zero light slots require their actual resource constructor',
  )
  const render = _self._p_renderState,
    word = reserveAuthorityPendingProjectileRender(render, owner, id, draft),
    initial = readAuthorityPendingProjectileRender(render, word, draft),
    location = allocation.member.declaration.location,
    offset = [allocation.entity.base.offset.x, allocation.entity.base.offset.y] as const,
    first = synchronizeOriginalObjectLights(
      createOriginalObjectLightState(slots, initial),
      location,
      offset,
      _self._p_world.ambient,
    ),
    entry = first.renderFlags,
    second = synchronizeOriginalObjectLights(first, location, offset, _self._p_world.ambient),
    constructorWord = (entry & 0xf9ffffff) >>> 0
  check(
    second === first && first.nodes.every(row => row === null),
    'inactive constructor synchronization unexpectedly allocated nodes',
  )
  writeAuthorityPendingProjectileRender(render, word, constructorWord, draft)
  const token = Object.freeze({}) as AuthorityPendingProjectilePresentation
  projectilePresentations.set(token, {
    lights: new WeakRef(_self),
    render: new WeakRef(render),
    word,
    owner: new WeakRef(owner),
    draft: new WeakRef(draft),
    id,
    constructorWord,
  })
  return token
}

export function _m_stageProjectileArt(_self: AuthorityObjectLights, 
  token: AuthorityPendingProjectilePresentation,
  owner: AuthorityProjectileBirths,
  id: string,
  aid: number,
  draft: ScriptTransactionDraft,
) {
  _self._p_overlayScope(draft, true)
  _self._p_metadataLive()
  const row = projectilePresentations.get(token),
    render = row?.render.deref()
  check(
    row &&
      row.lights.deref() === _self &&
      row.owner.deref() === owner &&
      row.draft.deref() === draft &&
      row.id === id &&
      render === _self._p_renderState,
    'actual pending Projectile presentation required',
  )
  const beforeWord = readAuthorityPendingProjectileRender(render, row.word, draft),
    preparation = prepareAuthorityProjectileCurrentArt(owner, id, aid, draft)
  // The server has no native viewport/rectangle cache. Each client redraws
  // its committed pose. Preserve43EB30's shared147 invalidation here, using
  // the SAME pending allocation that the common world must later adopt.
  if (preparation) writeAuthorityPendingProjectileRender(render, row.word, (beforeWord & 0xf7ffffff) >>> 0, draft)
  return Object.freeze({
    profile: 'authoritative-projectile-client-redraw-v1' as const,
    id,
    constructorWord: row.constructorWord,
    beforeWord,
    afterWord: readAuthorityPendingProjectileRender(render, row.word, draft),
    preparation,
    registered: false as const,
    clientOwnsPixelRedraw: true as const,
  })
}

export function _m_stageOverlayLightRemoval(_self: AuthorityObjectLights, 
  actor: AuthorityEntity,
  index: ObjectLightOverlayIndex,
  draft: ScriptTransactionDraft,
): void {
  _self._p_overlayScope(draft, true)
  draft.guard(() => {
    _self._p_owner(actor)
    check(uint(index) && index <= 3, 'overlay light index0..3 required')
    const id = actor.id === '0' ? '0' : actor.sourcePath,
      pose = draft.stationaryObjectPose(id),
      location = _self._p_actorPose(actor),
      offset = _self._p_actorOffset(actor)
    check(
      pose.mapId === actor.map.id && samePoint(pose.location, location),
      'overlay-light sync requires the current pose without staged travel',
    )
    _self._p_overlayWork(draft).operations.push(
      Object.freeze({ kind: 'remove-overlay-light', actor, index, mapId: actor.map.id!, location, offset }),
    )
  })
}

export function _m__p_stageOverlayMask(_self: AuthorityObjectLights, 
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  mask: 0xf7ffffff | 0xf9ffffff | 0x89ffffff | 0xffffffff,
): void {
  // A published Source setter stages an intent only. Its common finalizer
  // performs the complete population review before any candidate can commit;
  // preflight, application and publication retain their own fresh reviews.
  const sourceIntent = _self._p_completePopulationReviews && _self._p_populationReferences !== null
  if (sourceIntent) {
    _self._p_worldLive()
    originalAssertDraft.call(_self._p_overlayScriptBinding(), draft)
  } else _self._p_overlayScope(draft, true)
  draft.guard(() => {
    if (sourceIntent) {
      const world = _self._p_world,
        epoch = _self._p_epoch,
        bindings = _self._p_bindings,
        references = _self._p_populationReferences,
        revision = _self._p_populationRevision,
        work = _self._p_overlayDrafts.get(draft),
        length = work?.operations.length
      _self._p_owner(actor, world)
      // The discarded full roster view is unnecessary for a mask intent.
      // Still authenticate this target's genuine canonical render allocation.
      selectedRenderRead.call(_self._p_renderState, actor)
      _self._p_worldLive()
      originalAssertDraft.call(_self._p_overlayScriptBinding(), draft)
      _self._p_owner(actor, world)
      check(
        _self._p_world === world &&
          _self._p_epoch === epoch &&
          _self._p_bindings === bindings &&
          _self._p_populationReferences === references &&
          _self._p_populationRevision === revision &&
          _self._p_overlayDrafts.get(draft) === work &&
          work?.operations.length === length,
        'word invalidation target or draft changed during staging',
      )
    } else _self._p_owner(actor)
    _self._p_overlayWork(draft).operations.push(Object.freeze({ kind: 'mask-render', actor, mask }))
  })
}

export function _m_stageProjectileDestruction(_self: AuthorityObjectLights, 
  world: import('../AuthorityOriginalSpellWorld').default,
  grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalProjectileMotion,
  births: AuthorityProjectileBirths,
  actor: AuthorityEntity,
  transaction: ScriptTransactionDraft,
): void {
  _self._p_worldLive()
  const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'),
    reading = api.readAuthorityOriginalProjectileMotionWorld(world, grant, births, transaction)
  check(
    reading.actor === actor &&
      reading.engine === _self._p_overlayScriptBinding() &&
      reading.active &&
      reading.phase === 'preparing',
    'actual running projectile destruction required',
  )
  originalAssertDraft.call(reading.engine, transaction)
  _self._p_owner(actor, _self._p_world)
  // The modern headless owner has no13c/13d native pixel caches. A populated
  // canonical object color must acquire its own complete cleanup first.
  check(
    selectedColorRead.call(_self._p_renderState, actor) === null,
    'projectile object colors require their destruction owner',
  )
  const work = _self._p_overlayWork(transaction)
  check(
    work.operations.every(
      op => op.actor === actor && (op.kind === 'mask-render' || op.kind === 'remove-owner-lights'),
    ),
    'projectile destruction cannot absorb another presentation prefix',
  )
  work.operations.push(Object.freeze({ kind: 'remove-owner-lights', actor }))
  _self._p_stageOverlayMask(actor, transaction, 0x89ffffff)
}

export function _m_stagePcCorpseDestruction(_self: AuthorityObjectLights, 
  owner: import('../AuthorityOriginalPcCorpse').default,
  transaction: ScriptTransactionDraft,
): void {
  _self._p_worldLive()
  const services = (
    require('../AuthorityOriginalPcCorpse') as typeof import('../AuthorityOriginalPcCorpse')
  ).readAuthorityPcCorpseOperation(
    owner,
    (
      require('../AuthorityOriginalPcCorpse') as typeof import('../AuthorityOriginalPcCorpse')
    ).readAuthorityPcCorpseActiveWorld(owner, transaction),
    transaction,
    'presentation',
  )
  check(
    services.lights === _self && services.scripts.engine === _self._p_overlayScriptBinding(),
    'actual corpse light services required',
  )
  originalAssertDraft.call(services.scripts.engine, transaction)
  _self._p_owner(services.player, _self._p_world)
  //443770 releases13c/13d pixel caches and masks render147; it never clears
  //the packed color145. Headless owners have no pixel caches. Retain color145
  //while the combined item/body destroy tape invalidates its render bits and
  //removes9A90 exactly once through the canonical population participant.
}

export function _m_stageNpcCorpseDestruction(_self: AuthorityObjectLights, 
  owner: import('../AuthorityOriginalNpcCorpse').default,
  transaction: ScriptTransactionDraft,
): void {
  _self._p_worldLive()
  const api = require('../AuthorityOriginalNpcCorpse') as typeof import('../AuthorityOriginalNpcCorpse'),
    s = api.readAuthorityNpcCorpseOperation(
      owner,
      api.readAuthorityNpcCorpseActiveWorld(owner, transaction),
      transaction,
      'presentation',
    )
  check(
    s.lights === _self && s.scripts.engine === _self._p_overlayScriptBinding() && s.actor.base.type === 'Npc',
    'actual NPC corpse light services required',
  )
  originalAssertDraft.call(s.scripts.engine, transaction)
  _self._p_owner(s.actor, _self._p_world)
  // The same canonical combined destroy tape owns render147 invalidation
  // and light removal.443770 preserves color145; headless has no pixel cache.
}

export function _m_stageNpcDestruction(_self: AuthorityObjectLights, 
  owner: import('../AuthorityOriginalNpcDestruction').default,
  world: import('../AuthorityOriginalSpellWorld').default,
  transaction: ScriptTransactionDraft,
): void {
  _self._p_worldLive()
  const s = (
    require('../AuthorityOriginalNpcDestruction') as typeof import('../AuthorityOriginalNpcDestruction')
  ).readAuthorityNpcDestructionOperation(owner, world, transaction, 'presentation')
  check(
    s.lights === _self && s.scripts.engine === _self._p_overlayScriptBinding() && s.actor.base.type === 'Npc',
    'actual direct NPC destruction light services required',
  )
  originalAssertDraft.call(s.scripts.engine, transaction)
  _self._p_owner(s.actor, _self._p_world)
  // The ordered common destroy tape releases canonical owner lights and
  // masks render147.443770 preserves color145; headless has no pixel caches.
}

export function _m_stageBloodDestruction(_self: AuthorityObjectLights, 
  world: import('../AuthorityOriginalSpellWorld').default,
  grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalBloodAnimation,
  births: import('../AuthorityBloodBirths').default,
  actor: AuthorityEntity,
  transaction: ScriptTransactionDraft,
): void {
  _self._p_worldLive()
  const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'),
    reading = api.readAuthorityOriginalBloodAnimationWorld(world, grant, births, transaction)
  check(
    reading.role === 'destroy' &&
      reading.actor === actor &&
      reading.engine === _self._p_overlayScriptBinding() &&
      reading.active &&
      reading.phase === 'preparing',
    'actual running blood destruction required',
  )
  originalAssertDraft.call(reading.engine, transaction)
  _self._p_owner(actor, _self._p_world)
  check(selectedColorRead.call(_self._p_renderState, actor) === null, 'blood colors require their destruction owner')
  const work = _self._p_overlayWork(transaction)
  check(
    work.operations.every(
      op => op.actor === actor && (op.kind === 'mask-render' || op.kind === 'remove-owner-lights'),
    ),
    'blood destruction cannot absorb another presentation prefix',
  )
  work.operations.push(Object.freeze({ kind: 'remove-owner-lights', actor }))
  _self._p_stageOverlayMask(actor, transaction, 0x89ffffff)
}

export function _m__p_removeOwnerLights(_self: AuthorityObjectLights, value: MutableWorld, actor: AuthorityEntity): void {
  const { index, row } = _self._p_owner(actor, value)
  let state = row.state
  if ((state.renderFlags & 0x80000000) === 0) return
  for (let slot = 0; slot < 5; slot++) {
    const node = state.nodes[slot]
    if (!node) continue
    const id = nodeId(row, slot, node)
    _self._p_unlink(value, id)
    value.timers = value.timers.filter(timer => timer.nodeId !== id)
    state = removeOriginalObjectLight(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, value.ambient)
  }
  value.owners[index] = Object.freeze({
    ...row,
    state: writeOriginalObjectLightRenderFlags(state, (state.renderFlags & 0x7fffffff) >>> 0),
  })
}

export function _m_readObjectColor(_self: AuthorityObjectLights, 
  actor: AuthorityEntity,
  transaction: ScriptTransactionDraft,
): Readonly<{ word: number; color: number | null }> {
  _self._p_worldLive()
  originalAssertDraft.call(_self._p_overlayScriptBinding(), transaction)
  _self._p_owner(actor, _self._p_world)
  const world = _self._p_world,
    epoch = _self._p_epoch,
    render = _self._p_renderState,
    revision = selectedRenderRevision.call(render),
    baseWord = selectedRenderRead.call(render, actor),
    baseColor = selectedColorRead.call(render, actor)
  const close = () => {
    _self._p_metadataLive()
    _self._p_owner(actor, world)
    check(
      _self._p_world === world &&
        _self._p_epoch === epoch &&
        selectedRenderRevision.call(render) === revision &&
        selectedRenderRead.call(render, actor) === baseWord &&
        selectedColorRead.call(render, actor) === baseColor,
      'object color read changed before commit',
    )
  }
  close()
  transaction.enlist({ preflightApply: close, apply() {}, rollback() {} })
  let word = baseWord,
    color = baseColor
  const work = _self._p_overlayDrafts.get(transaction)
  if (work) {
    check(work.phase === 'preparing' && work.epoch === _self._p_epoch, 'object color prefix expired')
    for (const op of work.operations)
      if (op.actor === actor) {
        if (op.kind === 'mask-render') word = (word & op.mask) >>> 0
        else if (op.kind === 'object-color') {
          check(word === op.beforeWord && color === op.beforeColor, 'object color prefix discontinuity')
          word = op.word
          color = op.color
        } else check(false, 'object color after light removal requires its completed synchronized prefix')
      }
  }
  return Object.freeze({ word, color })
}

export function _m_stageObjectColor(_self: AuthorityObjectLights, 
  actor: AuthorityEntity,
  transaction: ScriptTransactionDraft,
  before: Readonly<{ word: number; color: number | null }>,
  after: Readonly<{ word: number; color: number | null }>,
): void {
  _self._p_worldLive()
  originalAssertDraft.call(_self._p_overlayScriptBinding(), transaction)
  transaction.guard(() => {
    check(
      uint(after.word) && (after.color === null || (uint(after.color) && after.color <= 0xffffff)),
      'object color pair requires DWORD/RGB24',
    )
    const current = _self.readObjectColor(actor, transaction)
    check(current.word === before.word && current.color === before.color, 'object color pair changed before staging')
    _self._p_overlayWork(transaction).operations.push(
      Object.freeze({
        kind: 'object-color',
        actor,
        beforeWord: before.word,
        beforeColor: before.color,
        word: after.word,
        color: after.color,
      }),
    )
  })
}

export function _m_hasOverlayLightOperations(_self: AuthorityObjectLights, draft: ScriptTransactionDraft): boolean {
  _self._p_worldLive()
  const references = _self._p_populationReferences?.deref()
  if (_self._p_populationReferences)
    check(
      references && _self._p_referenceMethods.allocationRevision.call(references) === _self._p_populationRevision,
      'reference population changed without a light batch',
    )
  const work = _self._p_overlayDrafts.get(draft)
  if (!work) return false
  check(
    work.phase === 'preparing' && work.epoch === _self._p_epoch && _self._p_pendingOverlayDrafts.has(work),
    'overlay-light draft prefix expired',
  )
  return work.operations.length > 0
}

export function _m_hasOnlyObjectColorOperations(_self: AuthorityObjectLights, draft: ScriptTransactionDraft): boolean {
  _self._p_worldLive()
  const references = _self._p_populationReferences?.deref()
  if (_self._p_populationReferences)
    check(
      references && _self._p_referenceMethods.allocationRevision.call(references) === _self._p_populationRevision,
      'reference population changed without a light batch',
    )
  const work = _self._p_overlayDrafts.get(draft)
  if (!work) return false
  check(
    work.phase === 'preparing' && work.epoch === _self._p_epoch && _self._p_pendingOverlayDrafts.has(work),
    'object-color draft prefix expired',
  )
  return work.operations.length > 0 && work.operations.every(operation => operation.kind === 'object-color')
}

export function _m__p_applyColorPrefix(_self: AuthorityObjectLights, 
  value: MutableWorld,
  operation: ObjectColorOperation,
  colors: Map<AuthorityEntity, number | null>,
): void {
  const { index, row } = _self._p_owner(operation.actor, value),
    before = colors.has(operation.actor)
      ? colors.get(operation.actor)!
      : selectedColorRead.call(_self._p_renderState, operation.actor)
  check(
    row.state.renderFlags === operation.beforeWord && before === operation.beforeColor,
    'canonical color prefix lost its exact pair',
  )
  colors.set(operation.actor, operation.color)
  value.owners[index] = Object.freeze({
    ...row,
    state: writeOriginalObjectLightRenderFlags(row.state, operation.word),
  })
}

export function _m_finalizeDraft(_self: AuthorityObjectLights, transaction: ScriptTransactionDraft): void {
  const work = _self._p_overlayDrafts.get(transaction)
  if (!work) return
  _self._p_overlayScope(transaction, false)
  check(
    _self._p_ownedEmptyResources && work.phase === 'preparing' && work.epoch === _self._p_epoch,
    'source light writes require their population finalizer',
  )
  const value = draft(_self._p_view()),
    colors = new Map<AuthorityEntity, number | null>()
  for (const operation of work.operations) {
    const { index, row } = _self._p_owner(operation.actor, value)
    if (operation.kind === 'object-color') _self._p_applyColorPrefix(value, operation, colors)
    else if (operation.kind === 'mask-render')
      value.owners[index] = Object.freeze({
        ...row,
        state: writeOriginalObjectLightRenderFlags(row.state, (row.state.renderFlags & operation.mask) >>> 0),
      })
    else if (operation.kind === 'remove-owner-lights') _self._p_removeOwnerLights(value, operation.actor)
    else
      _self._p_removeOverlayLight(value, index, operation.index, operation.mapId, operation.location, operation.offset)
  }
  work.prepared = _self._p_prepare(
    _self._p_finish(value),
    [],
    _self._p_bindings,
    undefined,
    undefined,
    [],
    false,
    undefined,
    colors,
  )
  work.phase = 'sealed'
}

export function _m__p_sourceFrameReview(_self: AuthorityObjectLights, 
  references: AuthorityRuntimeReferences,
  revision: object,
): AuthorityRuntimeReferencePopulationReview {
  const cached = _self._p_sourcePopulationReview,
    bindings = _self._p_bindings
  if (
    cached?.references.deref() === references &&
    cached.bindings.deref() === bindings &&
    cached.revision === revision
  )
    return cached.review
  const world = _self._p_world,
    epoch = _self._p_epoch,
    scope = _self._p_scope
  const rows = [...bindings.values()].map(binding => {
    check(binding.reference, 'source frame requires reference-bound light owners')
    return { actor: binding.actor, key: binding.reference.key, incarnation: binding.reference.incarnation }
  })
  const review = _self._p_referenceMethods.createPopulationReview.call(references, rows),
    fixedChecks = new LightPopulationWeakMap<OwnerBinding, () => boolean>()
  for (const binding of bindings.values())
    if (binding.structure) {
      const fixedCheck = _self._p_referenceMethods.capturePopulationFixedAllocationCheck.call(
        references,
        review,
        binding.entity,
        binding.structure,
      )
      if (fixedCheck) lightPopulationApply(lightPopulationWeakSet, fixedChecks, [binding, fixedCheck])
    }
  const currentRevision = _self._p_referenceMethods.allocationRevision.call(references)
  check(
    _self._p_scope === scope &&
      _self._p_world === world &&
      _self._p_epoch === epoch &&
      _self._p_bindings === bindings &&
      _self._p_populationReferences?.deref() === references &&
      _self._p_populationRevision === revision &&
      currentRevision === revision,
    'source frame population changed while creating its review recipe',
  )
  _self._p_sourcePopulationReview = {
    references: new WeakRef(references),
    bindings: new WeakRef(bindings),
    revision,
    review,
    fixedChecks,
  }
  return review
}

export function _m__p_sourceFramePopulation(_self: AuthorityObjectLights, 
  frame: Pick<SourceFrame, 'references' | 'registry' | 'bindings' | 'revision' | 'review' | 'walkOffset'>,
): void {
  const profileSpan = authorityProfile.begin('light', 'Source population review')
  try {
    _self._p_worldLive()
    const references = frame.references.deref(),
      registry = frame.registry.deref(),
      bindings = frame.bindings.deref(),
      world = _self._p_world,
      epoch = _self._p_epoch,
      scope = _self._p_scope
    check(
      references &&
        registry &&
        bindings &&
        bindings === _self._p_bindings &&
        _self._p_populationReferences?.deref() === references &&
        _self._p_manager.entities === registry &&
        _self._p_referenceMethods.allocationRevision.call(references) === frame.revision &&
        _self._p_populationRevision === frame.revision,
      'published source frame population was superseded',
    )
    if (frame.walkOffset) {
      const { binding, roster, referenceEpoch } = frame.walkOffset
      _self._p_guard(binding)
      const handle = _self._p_referenceMethods.handleFor.call(references, binding.actor)
      const allocation = handle && _self._p_referenceMethods.allocationRow.call(references, handle)
      check(
        allocation &&
          allocation.actor === binding.actor &&
          allocation.row.active &&
          allocation.row.key === binding.reference?.key &&
          allocation.row.incarnation === binding.reference.incarnation &&
          _self._p_referenceMethods.allocationRevision.call(references) === frame.revision &&
          references.allocationEpoch === referenceEpoch,
        'Walk offset allocation changed',
      )
      roster.assertCurrent(_self._p_manager)
    } else {
      _self._p_reviewOwnerBindings(bindings, frame.review)
      // Keep the full Reference review's terminal fence for mixed frames.
      _self._p_referenceMethods.assertPopulationReview.call(references, frame.review!)
    }
    check(
      _self._p_scope === scope &&
        _self._p_world === world &&
        _self._p_epoch === epoch &&
        _self._p_bindings === bindings &&
        _self._p_populationReferences?.deref() === references &&
        scope &&
        (readOwnedRegistryProperty(scope.manager, 'entities') ??
          Object.getOwnPropertyDescriptor(scope.manager, 'entities')?.value) === registry &&
        _self._p_populationRevision === frame.revision,
      'source frame population changed during review',
    )
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m__p_reviewOwnerBindings(_self: AuthorityObjectLights, 
  bindings: ReadonlyMap<string, OwnerBinding>,
  review?: AuthorityRuntimeReferencePopulationReview,
): void {
  const recipe = _self._p_sourcePopulationReview
  const fixedChecks =
    recipe && recipe.review === review && recipe.bindings.deref() === bindings ? recipe.fixedChecks : undefined
  for (const binding of bindings.values()) {
    const fixedCheck =
      fixedChecks &&
      (lightPopulationApply(lightPopulationWeakGet, fixedChecks, [binding]) as (() => boolean) | undefined)
    _self._p_guard(binding, fixedCheck)
  }
}

export function _m__p_reviewSourceFrame(_self: AuthorityObjectLights, candidate: LightCandidate, token: object, phase: 'review' | 'installation' | 'publication'): void {
  const frame = candidate.sourceFrame!,
    work = frame.overlay
  _self._p_sourceFramePopulation(frame)
  _self._p_assertNativeMaskPrefix(frame, phase === 'publication')
  if (phase === 'publication')
    check(work.phase === 'published', 'publish the genuine overlay receipt before its common source frame')
  else
    check(
      _self._p_pendingOverlayDrafts.has(work) &&
        work.frame === token &&
        work.epoch === candidate.baselineEpoch &&
        (phase === 'installation' ? work.phase === 'applied' : work.phase === 'sealed' || work.phase === 'applied'),
      'source frame lost its exact overlay prefix',
    )
}

export function _m_tryPrepareWalkOffsetFrame(_self: AuthorityObjectLights, 
  options: ObjectLightSourceFrameOptions,
  roster: AuthorityRosterVersion,
): PreparedObjectLights | undefined {
  const referenceEpoch = options.references.allocationEpoch
  const actor = _self._p_player,
    operation = options.operations[0],
    overlay = _self._p_overlayDrafts.get(options.draft),
    mask = overlay?.operations[0]
  const binding = _self._p_bindings.get(actor.sourcePath),
    ownerIndex = _self._p_findOwnerIndex(_self._p_world.owners, actor.sourcePath)
  if (
    !_self._p_completePopulationReviews ||
    options.registry !== roster.registry ||
    options.commutingActor ||
    !binding?.structure ||
    !binding.reference ||
    ownerIndex < 0 ||
    options.operations.length !== 1 ||
    operation?.kind !== 'offset' ||
    operation.actor !== actor ||
    operation.prefix ||
    overlay?.operations.length !== 1 ||
    mask?.kind !== 'mask-render' ||
    mask.actor !== actor ||
    mask.mask !== 0xf7ffffff ||
    selectedHasColors.call(_self._p_renderState)
  )
    return undefined
  roster.assertCurrent(_self._p_manager)
  return _self._p_prepareSourceFrame(options, undefined, { roster, referenceEpoch, binding, ownerIndex })
}

export function _m_tryPrepareWalkTileFrame(_self: AuthorityObjectLights, 
  options: ObjectLightSourceFrameOptions,
  roster: AuthorityRosterVersion,
): PreparedObjectLights | undefined {
  const referenceEpoch = options.references.allocationEpoch
  const actor = _self._p_player,
    operation = options.operations[0],
    overlay = _self._p_overlayDrafts.get(options.draft),
    mask = overlay?.operations[0]
  const binding = _self._p_bindings.get(actor.sourcePath),
    ownerIndex = _self._p_findOwnerIndex(_self._p_world.owners, actor.sourcePath)
  if (
    !_self._p_completePopulationReviews ||
    options.registry !== roster.registry ||
    options.commutingActor ||
    !binding?.structure ||
    !binding.reference ||
    ownerIndex < 0 ||
    options.operations.length !== 1 ||
    operation?.kind !== 'move' ||
    operation.actor !== actor ||
    operation.prefix ||
    operation.mapId !== actor.map.id ||
    overlay?.operations.length !== 1 ||
    mask?.kind !== 'mask-render' ||
    mask.actor !== actor ||
    mask.mask !== 0xf7ffffff ||
    selectedHasColors.call(_self._p_renderState)
  )
    return undefined
  const from = _self._p_actorPose(actor),
    to = operation.location
  if (
    !Array.isArray(to) ||
    to.length !== 2 ||
    Math.abs(from[0] - to[0]) > 1 ||
    Math.abs(from[1] - to[1]) > 1 ||
    Math.floor(from[0] / 64) !== Math.floor(to[0] / 64) ||
    Math.floor(from[1] / 64) !== Math.floor(to[1] / 64) ||
    samePoint(from, to)
  )
    return undefined
  roster.assertCurrent(_self._p_manager)
  return _self._p_prepareSourceFrame(options, undefined, { roster, referenceEpoch, binding, ownerIndex })
}

export function _m_tryPrepareWalkWordFrame(_self: AuthorityObjectLights, 
  options: ObjectLightSourceFrameOptions,
  roster: AuthorityRosterVersion,
): PreparedObjectLights | undefined {
  const referenceEpoch = options.references.allocationEpoch
  const actor = _self._p_player,
    overlay = _self._p_overlayDrafts.get(options.draft),
    mask = overlay?.operations[0]
  const binding = _self._p_bindings.get(actor.sourcePath),
    ownerIndex = _self._p_findOwnerIndex(_self._p_world.owners, actor.sourcePath)
  if (
    !_self._p_completePopulationReviews ||
    options.registry !== roster.registry ||
    options.commutingActor ||
    !binding?.structure ||
    !binding.reference ||
    ownerIndex < 0 ||
    options.operations.length !== 0 ||
    overlay?.operations.length !== 1 ||
    mask?.kind !== 'mask-render' ||
    mask.actor !== actor ||
    mask.mask !== 0xf7ffffff ||
    selectedHasColors.call(_self._p_renderState)
  )
    return undefined
  roster.assertCurrent(_self._p_manager)
  return _self._p_prepareSourceFrame(options, undefined, { roster, referenceEpoch, binding, ownerIndex })
}

export function _m_prepareProjectileFrame(_self: AuthorityObjectLights, 
  world: import('../AuthorityOriginalSpellWorld').default,
  grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalProjectileMotion,
  births: AuthorityProjectileBirths,
  transaction: ScriptTransactionDraft,
): PreparedObjectLights {
  check(!_self._p_disposed, 'projectile light owner was disposed')
  const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'),
    frame = api.readAuthorityOriginalProjectilePresentationFrame(world, grant, births, transaction, _self),
    join: ProjectileFrameJoin = {
      kind: 'projectile',
      world: new WeakRef(world),
      births: new WeakRef(births),
      grant,
      draft: new WeakRef(transaction),
      frame,
    }
  return _self._p_prepareSourceFrame(
    { references: frame.references, registry: frame.registry, draft: transaction, operations: frame.operations },
    join,
  )
}

export function _m_prepareBloodFrame(_self: AuthorityObjectLights, 
  world: import('../AuthorityOriginalSpellWorld').default,
  grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalBloodAnimation,
  births: import('../AuthorityBloodBirths').default,
  transaction: ScriptTransactionDraft,
): PreparedObjectLights {
  check(!_self._p_disposed, 'blood light owner was disposed')
  const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'),
    frame = api.readAuthorityOriginalBloodPresentationFrame(world, grant, births, transaction, _self),
    join: ProjectileFrameJoin = {
      kind: 'blood',
      world: new WeakRef(world),
      births: new WeakRef(births),
      grant,
      draft: new WeakRef(transaction),
      frame,
    }
  return _self._p_prepareSourceFrame(
    { references: frame.references, registry: frame.registry, draft: transaction, operations: frame.operations },
    join,
  )
}

export function _m__p_prepareSourceFrame(_self: AuthorityObjectLights, 
  options: ObjectLightSourceFrameOptions,
  projectileJoin?: ProjectileFrameJoin,
  walkOffset?: WalkOffsetFrame,
): PreparedObjectLights {
  check(!_self._p_disposed, 'native Source frame light owner was disposed')
  check(options && typeof options === 'object' && !types.isProxy(options), 'ordinary Source frame DATA required')
  const commutingOwn = nativeMaskOwn(options, 'commutingActor')
  check(!commutingOwn || nativeMaskData(commutingOwn, 'value'), 'native commuting actor requires own DATA')
  const raw = data(
      options,
      commutingOwn
        ? ['references', 'registry', 'draft', 'operations', 'commutingActor']
        : ['references', 'registry', 'draft', 'operations'],
    ),
    transaction = raw.draft as ScriptTransactionDraft,
    overlay =
      transaction &&
      (commutingOwn
        ? (nativeMaskApply(nativeMaskGet, _self._p_overlayDrafts, [transaction]) as OverlayDraft | undefined)
        : _self._p_overlayDrafts.get(transaction))
  check(
    overlay &&
      overlay.phase === 'preparing' &&
      overlay.epoch === _self._p_epoch &&
      _self._p_pendingOverlayDrafts.has(overlay) &&
      overlay.operations.length > 0,
    'source frame requires its genuine unsealed overlay prefix',
  )
  // Reserve before any callback-bearing full world/membership/offset review.
  // Semantic setters always invalidate even an unchanged straight-continuation word.
  overlay.phase = 'sealed'
  const before = _self._p_world,
    epoch = _self._p_epoch
  try {
    check(!commutingOwn || !projectileJoin, 'projectile frame cannot borrow a mask commuting proof')
    const operations = array(raw.operations, 4096),
      ordered = _self._p_orderedSourcePrefix(overlay, transaction, operations)
    check(
      !ordered || (!commutingOwn && !projectileJoin),
      'ordered source cursors cannot borrow a commuting or projectile proof',
    )
    const commuting = commutingOwn
        ? _self._p_nativeMaskPrefix(overlay, commutingOwn.value as AuthorityEntity)
        : undefined,
      projectile = projectileJoin ? _self._p_projectilePrefix(overlay, projectileJoin) : undefined,
      orderedActor = commuting?.actor ?? projectile?.frame.actor
    _self._p_worldLive()
    _self._p_overlayScriptBinding()
    check(
      !_self._p_ownedEmptyResources &&
        before.version === 2 &&
        raw.references instanceof AuthorityRuntimeReferences &&
        raw.registry === _self._p_manager.entities,
      'source frame requires the published reference population and actual registry',
    )
    const references = raw.references,
      revision = _self._p_populationRevision!,
      bindings = _self._p_bindings
    const canonical = _self._p_renderState,
      cachedRenderRevision = walkOffset ? selectedRenderRevision.call(canonical) : _self._p_renderImage.get(before)
    const reuseRenderImage =
      !walkOffset &&
      cachedRenderRevision !== undefined &&
      canonical.read === selectedRenderRead &&
      selectedRenderRevision.call(canonical) === cachedRenderRevision
    const frame: SourceFrame = {
      references: new WeakRef(references),
      registry: new WeakRef(raw.registry as ReadonlyMap<string, Entity>),
      revision,
      bindings: new WeakRef(bindings),
      ...(walkOffset ? { walkOffset } : { review: _self._p_sourceFrameReview(references, revision) }),
      overlay,
      transitioning: false,
      ...(reuseRenderImage || walkOffset ? { cachedRenderRevision } : {}),
      ...(commuting ? { commuting } : {}),
      ...(projectile ? { projectile } : {}),
      ...(ordered ? { ordered } : {}),
    }
    // This snapshot has all the canonical words from its exact render
    // receipt. Candidate preparation still validates every live binding.
    const value = draft(reuseRenderImage || walkOffset ? before : _self._p_view())
    if (walkOffset) {
      const index = walkOffset.ownerIndex,
        row = value.owners[index]!
      const word = selectedRenderRead.call(canonical, walkOffset.binding.actor)
      if (row.state.renderFlags !== word)
        value.owners[index] = Object.freeze({ ...row, state: writeOriginalObjectLightRenderFlags(row.state, word) })
    }
    const finalPoses = new Map<
      AuthorityEntity,
      { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }
    >(
      (walkOffset ? [] : [..._self._p_bindings.values()]).map(binding => {
        const actor = binding.actor
        return [
          actor,
          { actor, mapId: actor.map.id!, location: _self._p_actorPose(actor), offset: _self._p_actorOffset(actor) },
        ]
      }),
    )
    check(operations.length + overlay.operations.length <= MAX_NODES, 'bounded combined source frame prefix required')
    const colors = new Map<AuthorityEntity, number | null>()
    let prefixIndex = 0,
      poseIndex = 0
    const consumePrefix = (stop: number) => {
      while (prefixIndex < stop) {
        const operation = overlay.operations[prefixIndex++]!,
          { index, row } = _self._p_owner(operation.actor, value)
        if (operation.kind === 'object-color') _self._p_applyColorPrefix(value, operation, colors)
        else if (operation.kind === 'mask-render')
          value.owners[index] = Object.freeze({
            ...row,
            state: writeOriginalObjectLightRenderFlags(row.state, (row.state.renderFlags & operation.mask) >>> 0),
          })
        else if (operation.kind === 'remove-owner-lights') _self._p_removeOwnerLights(value, operation.actor)
        else
          _self._p_removeOverlayLight(
            value,
            index,
            operation.index,
            operation.mapId,
            operation.location,
            operation.offset,
          )
      }
    }
    for (const input of operations) {
      const kind =
        input && typeof input === 'object' && !types.isProxy(input)
          ? Object.getOwnPropertyDescriptor(input, 'kind')?.value
          : undefined
      check(kind === 'move' || kind === 'offset', 'source frame permits only native move/offset operations')
      const fields = kind === 'move' ? ['kind', 'actor', 'mapId', 'location', 'offset'] : ['kind', 'actor', 'offset']
      if (ordered) fields.push('prefix')
      const operation = data(input, fields),
        actor = operation.actor as AuthorityEntity,
        current = _self._p_owner(actor, value),
        mapId = kind === 'move' ? name(operation.mapId) : actor.map.id!,
        location =
          kind === 'move'
            ? point(operation.location)
            : orderedActor || ordered
              ? (finalPoses.get(actor)?.location ?? _self._p_actorPose(actor))
              : _self._p_actorPose(actor),
        offset = point(operation.offset, true)
      if (orderedActor)
        check(
          actor === orderedActor ||
            (kind === 'offset' &&
              projectile?.frame.actorInvalidations.some(
                setter => setter.actor === actor && setter.mask === 0xf9ffffff,
              )),
          'selected native frame requires its actual ordered actor pose producer',
        )
      check(mapId === actor.map.id && current.row.mapId === mapId, 'source frame cannot change an owner map')
      if (ordered) consumePrefix(ordered.stops[poseIndex++]!)
      _self._p_pose(mapId, location)
      if (kind === 'move') _self._p_moveOwner(value, current.index, mapId, location, offset, colors.size > 0)
      else _self._p_offsetOwner(value, current.index, offset, colors.size > 0)
      finalPoses.set(actor, { actor, mapId, location, offset })
    }
    // Legacy frames retain physical-before-prefix order. Private pose cursors
    // instead replay each actual prefix segment before its defining setter;
    // a cached color word must never restore bits cleared by a later offset.
    consumePrefix(overlay.operations.length)
    const after = _self._p_finish(value, walkOffset?.ownerIndex),
      placements = [...finalPoses.values()]
    _self._p_assertNativeMaskPrefix(frame)
    if (reuseRenderImage || walkOffset)
      check(
        selectedRenderRevision.call(canonical) === cachedRenderRevision,
        'canonical render words changed while preparing source frame',
      )
    check(
      _self._p_world === before &&
        _self._p_epoch === epoch &&
        overlay.phase === 'sealed' &&
        _self._p_pendingOverlayDrafts.has(overlay),
      'source frame changed during preparation',
    )
    return _self._p_prepare(after, placements, bindings, undefined, undefined, [], false, frame, colors)
  } catch (error) {
    if (overlay.phase === 'sealed' && overlay.frame === undefined) overlay.phase = 'preparing'
    throw error
  }
}

export function _m__p_move(_self: AuthorityObjectLights, 
  value: MutableWorld,
  actor: AuthorityEntity,
  mapId: string,
  location: Point,
  offset: Point,
  offsetOnly?: boolean,
): void {
  _self._p_live()
  const pose = point(location),
    displacement = point(offset, true)
  _self._p_pose(mapId, pose)
  check(offsetOnly === undefined || typeof offsetOnly === 'boolean', 'explicit native movement branch required')
  const { index } = _self._p_owner(actor, value),
    onlyOffset = offsetOnly ?? (actor.map.id === mapId && samePoint(_self._p_actorPose(actor), pose))
  if (onlyOffset) _self._p_offsetOwner(value, index, displacement)
  else _self._p_moveOwner(value, index, mapId, pose, displacement)
}

export function _m__p_flags(_self: AuthorityObjectLights, value: MutableWorld, actor: AuthorityEntity, flags: number, set: boolean): void {
  _self._p_live()
  check(uint(flags) && typeof set === 'boolean', 'unsigned owner flag request required')
  const { index, row } = _self._p_owner(actor, value)
  let state = row.state
  for (let slot = 0; slot < 5; slot++) {
    if (state.nodes[slot])
      state = (set ? setOriginalObjectLightFlags : clearOriginalObjectLightFlags)(
        state,
        ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!,
        flags,
        value.ambient,
      )
    else if (state.fields[slot]!.aid !== 0xffffffff)
      state = restoreOriginalObjectLightState({
        ...state,
        fields: state.fields.map((field, index) =>
          index === slot ? { ...field, flags: (set ? field.flags | flags : field.flags & ~flags) >>> 0 } : field,
        ),
      })
  }
  value.owners[index] = Object.freeze({ ...row, state })
}

export function _m_prepareSourceMoves(_self: AuthorityObjectLights, rows: readonly ObjectLightMove[]): PreparedObjectLights {
  check(!_self._p_disposed, 'native source light owner was disposed')
  check(
    Array.isArray(rows) && !types.isProxy(rows) && rows.length > 0 && rows.length <= 4096,
    'bounded native light pose sequence required',
  )
  const parsed: { actor: AuthorityEntity; mapId: string; location: Point; offset: Point; offsetOnly?: boolean }[] = []
  for (let i = 0; i < rows.length; i++) {
    const entry = nativeMaskOwn(rows, nativeMaskString(i))
    check(
      entry &&
        nativeMaskData(entry, 'value') &&
        entry.value &&
        typeof entry.value === 'object' &&
        !types.isProxy(entry.value),
      'native light pose requires own DATA row',
    )
    const optional = nativeMaskOwn(entry.value, 'offsetOnly')
    check(!optional || nativeMaskData(optional, 'value'), 'native light pose mode accessor refused')
    const raw = data(
        entry.value,
        optional ? ['actor', 'mapId', 'location', 'offset', 'offsetOnly'] : ['actor', 'mapId', 'location', 'offset'],
      ),
      actor = raw.actor as AuthorityEntity,
      mapId = name(raw.mapId),
      location = point(raw.location),
      offset = point(raw.offset, true),
      only = raw.offsetOnly
    check(only === undefined || typeof only === 'boolean', 'native light pose mode required')
    nativeMaskDefine(parsed, i, {
      __proto__: null,
      value: nativeMaskFreeze({
        actor,
        mapId,
        location,
        offset,
        ...(only === undefined ? {} : { offsetOnly: only as boolean }),
      }),
      enumerable: true,
    } as PropertyDescriptor)
  }
  _self._p_live()
  const value = draft(_self._p_view()),
    final = new Map<
      AuthorityEntity,
      { actor: AuthorityEntity; mapId: string; location: Point; offset: Point; offsetOnly?: boolean }
    >()
  for (let i = 0; i < parsed.length; i++) {
    const row = parsed[i]!
    _self._p_move(value, row.actor, row.mapId, row.location, row.offset!, row.offsetOnly)
    final.set(row.actor, row)
  }
  return _self._p_prepare(_self._p_finish(value), [...final.values()])
}

export function _m_prepareChanges(_self: AuthorityObjectLights, changes: {
  readonly moves?: readonly ObjectLightMove[]
  readonly flags?: readonly ObjectLightFlagWrite[]
}): PreparedObjectLights {
  _self._p_live()
  const moves = changes.moves ?? [],
    flags = changes.flags ?? []
  check(
    Array.isArray(moves) &&
      Array.isArray(flags) &&
      !types.isProxy(moves) &&
      !types.isProxy(flags) &&
      moves.length <= 4096 &&
      flags.length <= 4096 &&
      new Set(moves.map(row => row.actor)).size === moves.length,
    'bounded unique party placements required',
  )
  const value = draft(_self._p_view()),
    finalPoses = moves.map(row => ({
      actor: row.actor,
      mapId: row.mapId,
      location: point(row.location),
      offset: point(row.offset ?? _self._p_actorOffset(row.actor), true),
      offsetOnly: row.offsetOnly,
    }))
  for (const row of flags) _self._p_flags(value, row.actor, row.flags, row.set)
  for (const row of finalPoses) _self._p_move(value, row.actor, row.mapId, row.location, row.offset, row.offsetOnly)
  return _self._p_prepare(_self._p_finish(value), finalPoses)
}

export function _m_prepareAmbient(_self: AuthorityObjectLights, colors: OriginalObjectLightAmbient): PreparedObjectLights {
  _self._p_live()
  const value = draft(_self._p_view())
  value.ambient = ambient(colors)
  value.owners = value.owners.map(row =>
    Object.freeze({ ...row, state: refreshOriginalObjectLightColors(row.state, value.ambient) }),
  )
  value.statics = value.statics.map(row =>
    Object.freeze({
      ...row,
      color: row.flags & 8 ? value.ambient.indoor : row.flags & 0x10 ? value.ambient.outdoor : row.color,
    }),
  )
  // Material0 cannot acquire a nonzero contribution without its true source.
  for (const row of value.owners) for (const node of row.state.nodes) if (node) _self._p_material(node)
  for (const node of value.statics) _self._p_material(node)
  return _self._p_prepare(_self._p_finish(value))
}

export function _m_prepareRelease(_self: AuthorityObjectLights, actor: AuthorityEntity): PreparedObjectLights {
  _self._p_live()
  const { index, row } = _self._p_owner(actor),
    value = draft(_self._p_view())
  let state = restoreOriginalObjectLightState({
    ...row.state,
    fields: row.state.fields.map((field, slot) => {
      const node = row.state.nodes[slot]
      return node ? { ...field, aid: node.aid, flags: node.flags, color: node.color } : { ...field, aid: 0xffffffff }
    }),
  })
  for (let slot = 0; slot < 5; slot++) {
    const node = state.nodes[slot]
    if (!node) continue
    const id = nodeId(row, slot, node)
    _self._p_unlink(value, id)
    value.timers = value.timers.filter(timer => timer.nodeId !== id)
    state = removeOriginalObjectLight(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, value.ambient)
  }
  state = restoreOriginalObjectLightState({ ...state, renderFlags: (state.renderFlags & 0x7fffffff) >>> 0 })
  value.owners[index] = Object.freeze({ ...row, state })
  return _self._p_prepare(_self._p_finish(value))
}

export function _m_prepareBind(_self: AuthorityObjectLights, actor: AuthorityEntity, seedPath: string): PreparedObjectLights {
  _self._p_live()
  const seed = _self._p_sourceContent().owner(seedPath)
  check(
    seed && seed.kind !== 'source' && !_self._p_bindings.has(actor.sourcePath),
    'new binding requires an explicit controlled/template seed',
  )
  check(
    seed.kind !== 'controlled-prototype' || actor === _self._p_player,
    'controlled seed cannot bind a different actor',
  )
  const binding = _self._p_capture(actor, seed),
    bindings = new Map(_self._p_bindings)
  bindings.set(binding.sourcePath, binding)
  const value = draft(_self._p_view())
  value.owners.push(_self._p_initial(binding, value, _self._p_renderState.has(actor) ? _self._p_renderState.read(actor) : 0))
  return _self._p_prepare(_self._p_finish(value), [], bindings)
}

export function _m_prepareBirth(_self: AuthorityObjectLights, 
  actor: AuthorityEntity,
  seedPath: string,
  registration: StagedEntityRegistration,
  placement: { mapId: string; location: Point; offset?: Point },
): PreparedObjectLights {
  _self._p_live()
  const seed = _self._p_sourceContent().owner(seedPath),
    location = point(placement.location),
    offset = point(placement.offset ?? [0, 0], true)
  check(
    seed?.kind === 'template' &&
      actor instanceof Entity &&
      actor.manager === _self._p_manager &&
      !_self._p_bindings.has(actor.sourcePath) &&
      actor.base.type === seed.type &&
      actor.base.prototype === seed.prototypeId,
    'explicit template and genuine pending Entity required',
  )
  check(
    registration &&
      !types.isProxy(registration) &&
      registration.entities.includes(actor) &&
      registration.entityRegistry.get(actor.id) === actor &&
      _self._p_manager.entities.get(actor.id) !== actor,
    'pending birth must belong to the exact candidate registration',
  )
  registration.preflight()
  _self._p_pose(placement.mapId, location)
  const prototype = _self._p_manager.prototypes.get(String(seed.prototypeId))
  check(
    prototype instanceof Prototype &&
      prototype.manager === _self._p_manager &&
      prototype.base?.prototype === seed.prototypeId,
    'pending birth prototype differs',
  )
  const binding: OwnerBinding = {
    actor,
    entity: actor,
    lease: null,
    id: actor.id,
    sourcePath: name(actor.sourcePath),
    seed,
    base: actor.base,
    basePrototype: Reflect.get(actor.base, '_prototype'),
    prototype,
    prototypeBase: prototype.base,
    structure: getFixedAllocationStructure(_self._p_manager, actor),
    visual: actor.visual,
    visualPrototype: actor.visual ? Reflect.get(actor.visual, '_prototype') : undefined,
  }
  const value = draft(_self._p_view()),
    bindings = new Map(_self._p_bindings)
  bindings.set(binding.sourcePath, binding)
  let state = synchronizeOriginalObjectLights(
    createOriginalObjectLightState(seed.slots, _self._p_renderState.has(actor) ? _self._p_renderState.read(actor) : 0),
    location,
    offset,
    value.ambient,
  )
  let row: OriginalObjectLightOwnerState = Object.freeze({
    id: actor.id,
    sourcePath: binding.sourcePath,
    seedPath,
    incarnation: value.nextIncarnation++,
    mapId: placement.mapId,
    state,
  })
  for (let slot = 0; slot < 5; slot++) {
    const node = state.nodes[slot]
    if (!node) continue
    const id = nodeId(row, slot, node)
    _self._p_alias(value, id)
    if (_self._p_loaded(placement.mapId, location)) _self._p_insert(value, id, placement.mapId, sector(location))
    if (_self._p_start(value, id, node))
      state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, 4, value.ambient)
  }
  row = Object.freeze({ ...row, state })
  value.owners.push(row)
  return _self._p_prepare(
    _self._p_finish(value),
    [{ actor, mapId: placement.mapId, location, offset }],
    bindings,
    registration,
  )
}

export function _m_prepareUnbind(_self: AuthorityObjectLights, actor: AuthorityEntity): PreparedObjectLights {
  _self._p_live()
  const { row } = _self._p_owner(actor),
    value = draft(_self._p_view()),
    bindings = new Map(_self._p_bindings)
  for (let slot = 0; slot < 5; slot++) {
    const node = row.state.nodes[slot]
    if (!node) continue
    const id = nodeId(row, slot, node)
    _self._p_unlink(value, id)
    value.timers = value.timers.filter(timer => timer.nodeId !== id)
  }
  value.owners = value.owners.filter(owner => owner.sourcePath !== row.sourcePath)
  bindings.delete(actor.sourcePath)
  return _self._p_prepare(_self._p_finish(value), [], bindings, undefined, undefined, [
    { actor, word: (_self._p_renderState.read(actor) & 0x7fffffff) >>> 0 },
  ])
}

export function _m_prepareRestore(_self: AuthorityObjectLights, 
  input: unknown,
  options: {
    readonly placements?: readonly ObjectLightMove[]
    readonly registration?: StagedEntityRegistration
    readonly renderState?: PreparedAuthorityRenderState
  } = {},
): PreparedObjectLights {
  _self._p_live()
  const placements =
    options.placements ??
    [..._self._p_bindings.values()].map(binding => ({
      actor: binding.actor,
      mapId: binding.actor.map.id!,
      location: _self._p_actorPose(binding.actor),
      offset: _self._p_actorOffset(binding.actor),
    }))
  check(
    Array.isArray(placements) &&
      !types.isProxy(placements) &&
      placements.length === _self._p_bindings.size &&
      new Set(placements.map(row => row.actor)).size === placements.length &&
      placements.every(row => _self._p_bindings.get(row.actor.sourcePath)?.actor === row.actor),
    'checkpoint placement proof must cover the exact bound owner universe',
  )
  const finalPoses = placements.map(row => {
    const location = point(row.location),
      offset = point(row.offset ?? _self._p_actorOffset(row.actor), true)
    _self._p_pose(row.mapId, location)
    return { actor: row.actor, mapId: row.mapId, location, offset }
  })
  const saved = _self._p_decodeCheckpoint(input),
    after = _self._p_readSnapshot(saved.light, _self._p_bindings, finalPoses, 1),
    colors = _self._p_checkpointColors(saved.colors, after, _self._p_bindings)
  return _self._p_prepare(
    after,
    finalPoses,
    _self._p_bindings,
    options.registration,
    options.renderState,
    [],
    true,
    undefined,
    colors,
  )
}
