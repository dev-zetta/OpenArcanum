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
  MAX_NODES,
  MAX_OWNERS,
  MAX_TIMERS,
  ambient,
  array,
  check,
  data,
  draft,
  listKey,
  name,
  nodeId,
  point,
  safe,
  samePoint,
  sector,
  selectedHasColors,
  selectedRenderRead,
  uint,
  type AuthorityObjectLightSnapshot,
  type MutableWorld,
  type OriginalObjectLightOwnerState,
  type OriginalObjectLightStaticState,
  type OriginalObjectLightTimer,
  type OwnerBinding,
  type Point,
} from './support'

export function _m__p_readSnapshot(_self: AuthorityObjectLights, 
  input: unknown,
  bindings: Map<string, OwnerBinding>,
  finalPoses: readonly { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[],
  version: 1 | 2,
): AuthorityObjectLightSnapshot {
  const maps = new Map(finalPoses.map(row => [row.actor, row.mapId]))
  const raw = data(input, [
    'format',
    'version',
    'identity',
    'clockMs',
    'nextSequence',
    'nextAlias',
    'nextIncarnation',
    'aliases',
    'ambient',
    'owners',
    'statics',
    'lists',
    'timers',
  ])
  check(
    raw.format === 'openarcanum-authority-object-lights' &&
      raw.version === version &&
      raw.identity === _self._p_identity &&
      safe(raw.clockMs) &&
      safe(raw.nextSequence) &&
      raw.nextSequence >= 1 &&
      safe(raw.nextAlias) &&
      raw.nextAlias >= 1 &&
      safe(raw.nextIncarnation) &&
      raw.nextIncarnation >= 1,
    'checkpoint identity/clock differs',
  )
  const colors = data(raw.ambient, ['indoor', 'outdoor']),
    values: MutableWorld = {
      version,
      clockMs: raw.clockMs,
      nextSequence: raw.nextSequence,
      nextAlias: raw.nextAlias,
      nextIncarnation: raw.nextIncarnation,
      aliases: new Map(),
      ambient: ambient(colors as unknown as OriginalObjectLightAmbient),
      owners: [],
      statics: [],
      lists: [],
      timers: [],
    }
  const aliases = new Set<string>()
  for (const entry of array(raw.aliases, MAX_NODES)) {
    const row = data(entry, ['nodeId', 'alias']),
      id = name(row.nodeId),
      alias = name(row.alias)
    const number = /^light-([0-9a-z]+)$/.exec(alias),
      ordinal = number ? Number.parseInt(number[1]!, 36) : NaN
    check(
      number &&
        safe(ordinal) &&
        ordinal >= 1 &&
        ordinal < values.nextAlias &&
        'light-' + ordinal.toString(36) === alias &&
        !aliases.has(alias) &&
        !values.aliases.has(id),
      'checkpoint opaque aliases differ',
    )
    aliases.add(alias)
    values.aliases.set(id, alias)
  }
  const ownerPaths = new Set<string>(),
    incarnations = new Set<number>(),
    nodes = new Map<string, { node: OriginalObjectLightNode; mapId: string }>()
  for (const entry of array(raw.owners, MAX_OWNERS)) {
    const row = data(
        entry,
        version === 1
          ? ['id', 'sourcePath', 'seedPath', 'incarnation', 'mapId', 'state']
          : [
              'id',
              'sourcePath',
              'seedPath',
              'incarnation',
              'mapId',
              'state',
              'referenceKey',
              'referenceIncarnation',
              'seedIdentity',
            ],
      ),
      sourcePath = name(row.sourcePath),
      binding = bindings.get(sourcePath)
    check(
      binding &&
        row.id === (version === 1 ? binding.id : binding.reference!.key) &&
        row.seedPath === binding.seed.sourcePath &&
        typeof row.mapId === 'string' &&
        _self._p_maps.has(row.mapId) &&
        row.mapId === maps.get(binding.actor) &&
        !ownerPaths.has(sourcePath) &&
        safe(row.incarnation) &&
        row.incarnation >= 1 &&
        row.incarnation < values.nextIncarnation &&
        !incarnations.has(row.incarnation),
      'checkpoint owner universe/source binding differs',
    )
    if (version === 2)
      check(
        binding.reference &&
          row.referenceKey === binding.reference.key &&
          row.referenceIncarnation === binding.reference.incarnation &&
          row.incarnation === binding.reference.incarnation &&
          row.seedIdentity === binding.reference.seedIdentity,
        'checkpoint reference incarnation/seed differs',
      )
    ownerPaths.add(sourcePath)
    incarnations.add(row.incarnation)
    const state = restoreOriginalObjectLightState(row.state),
      owner: OriginalObjectLightOwnerState = Object.freeze({
        id: version === 1 ? binding.id : binding.reference!.key,
        sourcePath,
        seedPath: binding.seed.sourcePath,
        incarnation: row.incarnation,
        mapId: row.mapId,
        state,
        ...(version === 2
          ? {
              referenceKey: binding.reference!.key,
              referenceIncarnation: binding.reference!.incarnation,
              seedIdentity: binding.reference!.seedIdentity,
            }
          : {}),
      })
    values.owners.push(owner)
    for (let slot = 0; slot < 5; slot++) {
      const node = state.nodes[slot]
      if (!node) continue
      _self._p_pose(owner.mapId, node.location)
      _self._p_material(node)
      const id = nodeId(owner, slot, node)
      check(values.aliases.has(id) && !nodes.has(id), 'checkpoint node incarnation alias differs')
      nodes.set(id, { node, mapId: owner.mapId })
    }
  }
  check(ownerPaths.size === bindings.size, 'checkpoint owner universe differs')
  const initialStatics = new Map(_self._p_world.statics.map(row => [row.id, row])),
    staticIds = new Set<string>()
  for (const entry of array(raw.statics, MAX_NODES)) {
    const row = data(entry, [
      'id',
      'mapId',
      'sourceEntry',
      'ordinal',
      'generation',
      'aid',
      'flags',
      'color',
      'location',
      'offset',
    ])
    const id = name(row.id),
      initial = initialStatics.get(id)
    check(
      initial &&
        row.mapId === initial.mapId &&
        row.sourceEntry === initial.sourceEntry &&
        row.ordinal === initial.ordinal &&
        row.generation === initial.generation &&
        uint(row.aid) &&
        row.aid !== 0xffffffff &&
        uint(row.flags) &&
        uint(row.color) &&
        row.color <= 0xffffff &&
        !staticIds.has(id) &&
        values.aliases.has(id),
      'checkpoint static supplier differs',
    )
    const node: OriginalObjectLightStaticState = Object.freeze({
      id,
      mapId: initial.mapId,
      sourceEntry: initial.sourceEntry,
      ordinal: initial.ordinal,
      generation: initial.generation,
      aid: row.aid,
      flags: row.flags,
      color: row.color,
      location: point(row.location),
      offset: point(row.offset, true),
    })
    _self._p_pose(node.mapId, node.location)
    _self._p_material(node)
    values.statics.push(node)
    staticIds.add(id)
    nodes.set(id, { node, mapId: node.mapId })
  }
  check(staticIds.size === initialStatics.size, 'checkpoint static-light universe differs')
  const registered = new Set<string>(),
    cells = new Set<string>()
  for (const entry of array(raw.lists, MAX_NODES)) {
    const row = data(entry, ['mapId', 'sector', 'nodes']),
      mapId = name(row.mapId),
      cell = point(row.sector),
      key = listKey(mapId, cell)
    check(_self._p_maps.has(mapId) && !cells.has(key), 'checkpoint duplicate/foreign sector list')
    cells.add(key)
    const list = array(row.nodes, MAX_NODES).map(value => {
      const id = name(value),
        current = nodes.get(id)
      check(
        current && current.mapId === mapId && samePoint(sector(current.node.location), cell) && !registered.has(id),
        'checkpoint light registration differs',
      )
      registered.add(id)
      return id
    })
    check(list.length > 0, 'checkpoint empty sector list is noncanonical')
    values.lists.push(Object.freeze({ mapId, sector: cell, nodes: Object.freeze(list) }))
  }
  const timed = new Set<string>(),
    sequences = new Set<number>()
  let previousDue = -1
  for (const entry of array(raw.timers, MAX_TIMERS)) {
    const row = data(entry, ['nodeId', 'dueMs', 'intervalMs', 'sequence']),
      id = name(row.nodeId),
      current = nodes.get(id)
    check(
      current &&
        safe(row.dueMs) &&
        uint(row.intervalMs) &&
        safe(row.sequence) &&
        row.sequence >= 1 &&
        row.sequence < values.nextSequence &&
        !timed.has(id) &&
        !sequences.has(row.sequence) &&
        row.dueMs >= previousDue,
      'checkpoint animation timer differs',
    )
    const art = _self._p_sourceContent().art(current.node.aid)
    check(
      art && row.intervalMs === Math.floor(1000 / art.fps) && art.fps > 0 && art.numFrames > 1,
      'checkpoint timer interval differs from source ART',
    )
    previousDue = row.dueMs
    timed.add(id)
    sequences.add(row.sequence)
    values.timers.push(
      Object.freeze({ nodeId: id, dueMs: row.dueMs, intervalMs: row.intervalMs, sequence: row.sequence }),
    )
  }
  return _self._p_finish(values)
}

export function _m__p_stepDueTimers(_self: AuthorityObjectLights, world: AuthorityObjectLightSnapshot, clockMs: number): { value: MutableWorld; changed: boolean } {
  const value = draft(world),
    pending: OriginalObjectLightTimer[] = []
  value.clockMs = clockMs
  let handled = 0
  while (value.timers[0] && value.timers[0]!.dueMs <= value.clockMs && handled++ < 501) {
    const timer = value.timers.shift()!
    let found = false
    for (let ownerIndex = 0; ownerIndex < value.owners.length && !found; ownerIndex++) {
      const row = value.owners[ownerIndex]!
      for (let slot = 0; slot < 5; slot++) {
        const node = row.state.nodes[slot]
        if (!node || nodeId(row, slot, node) !== timer.nodeId) continue
        const state = _self._p_frame(row.state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, node)
        value.owners[ownerIndex] = Object.freeze({ ...row, state })
        found = true
        break
      }
    }
    if (!found) {
      const index = value.statics.findIndex(row => row.id === timer.nodeId)
      if (index >= 0) {
        const node = value.statics[index]!,
          next = _self._p_nextFrame(node)
        if (next.aid !== node.aid)
          value.statics[index] = Object.freeze({
            ...node,
            aid: next.aid,
            flags: (node.flags | 0x80) >>> 0,
            offset: point([(node.offset[0] + next.offset[0]) | 0, (node.offset[1] + next.offset[1]) | 0], true),
          })
        found = true
      }
    }
    if (found)
      pending.push(
        Object.freeze({ ...timer, dueMs: value.clockMs + timer.intervalMs, sequence: value.nextSequence++ }),
      )
  }
  for (const timer of pending) _self._p_enqueue(value, timer)
  return { value, changed: handled > 0 }
}

export function _m_advanceServerClock(_self: AuthorityObjectLights, timestamp: number, options: { paused?: boolean } = {}): boolean {
  check(
    typeof timestamp === 'number' &&
      Number.isFinite(timestamp) &&
      timestamp >= 0 &&
      timestamp <= Number.MAX_SAFE_INTEGER &&
      (options.paused === undefined || typeof options.paused === 'boolean'),
    'bounded timestamp and pause policy required',
  )
  const now = Math.floor(timestamp),
    previous = _self._p_lastTimestamp,
    world = _self._p_world,
    epoch = _self._p_epoch,
    bindings = _self._p_bindings,
    scope = _self._p_scope
  if (previous !== null) check(now >= previous, 'animation timestamp moved backwards')
  const elapsed = previous === null ? 0 : now - previous
  const clockMs = world.clockMs + (elapsed > 4 && !options.paused ? Math.min(elapsed, 250) * 8 : 0)
  check(safe(clockMs), 'animation clock exhausted')
  const hasDueTimer = !!(world.timers[0] && world.timers[0].dueMs <= clockMs)
  if (hasDueTimer) {
    const verified = _self._p_verifiedFullProjection,
      references = _self._p_populationReferences?.deref(),
      revision = _self._p_populationRevision
    const canStepVersioned =
      previous !== null &&
      elapsed > 4 &&
      !!verified &&
      _self._p_completePopulationReviews &&
      world.version === 2 &&
      _self._p_walkOnlyProjectionEpoch === epoch &&
      !selectedHasColors.call(_self._p_renderState) &&
      !!references &&
      verified.references.deref() === references &&
      !!revision &&
      verified.populationRevision === revision &&
      _self._p_referenceMethods.allocationRevision.call(references) === revision &&
      references.allocationEpoch === verified.allocationEpoch &&
      _self._p_manager.registryRevision === verified.managerRevision &&
      verified.registry.deref() === _self._p_manager.entities
    if (!canStepVersioned) return _self.advance(timestamp, options)
    _self._p_worldLive()
    check(
      _self._p_world === world &&
        _self._p_epoch === epoch &&
        _self._p_bindings === bindings &&
        _self._p_scope === scope &&
        _self._p_lastTimestamp === previous,
      'server light clock changed during validation',
    )
    const { value, changed } = _self._p_stepDueTimers(world, clockMs)
    const next = _self._p_finish(value)
    let ownerRenderChanged = false
    for (let i = 0; i < next.owners.length; i++) {
      if (next.owners[i]!.state.renderFlags !== world.owners[i]!.state.renderFlags) {
        ownerRenderChanged = true
        break
      }
    }
    if (ownerRenderChanged) return _self.advance(timestamp, options)
    _self._p_world = next
    _self._p_lastTimestamp = now
    _self._p_epoch++
    _self._p_expire()
    _self._p_walkOnlyProjectionEpoch = _self._p_epoch
    verified.resources = null
    verified.emitters = null
    return changed
  }
  _self._p_worldLive()
  if (_self._p_completePopulationReviews)
    check(world.version === 2, 'complete population reviews require published version2 light owners')
  const references = _self._p_populationReferences?.deref()
  if (_self._p_populationReferences)
    check(
      references && _self._p_referenceMethods.allocationRevision.call(references) === _self._p_populationRevision,
      'reference population changed without a light batch',
    )
  check(
    _self._p_world === world &&
      _self._p_epoch === epoch &&
      _self._p_bindings === bindings &&
      _self._p_scope === scope &&
      _self._p_lastTimestamp === previous,
    'server light clock changed during validation',
  )
  if (previous === null) {
    _self._p_lastTimestamp = now
    return false
  }
  if (elapsed <= 4) return false
  _self._p_world = Object.freeze({ ...world, clockMs })
  _self._p_lastTimestamp = now
  _self._p_epoch++
  _self._p_expire()
  if (epoch === _self._p_walkOnlyProjectionEpoch) _self._p_walkOnlyProjectionEpoch = _self._p_epoch
  return false
}

export function _m_advance(_self: AuthorityObjectLights, timestamp: number, options: { paused?: boolean } = {}): boolean {
  _self._p_live()
  check(
    typeof timestamp === 'number' &&
      Number.isFinite(timestamp) &&
      timestamp >= 0 &&
      timestamp <= Number.MAX_SAFE_INTEGER &&
      (options.paused === undefined || typeof options.paused === 'boolean'),
    'bounded timestamp and pause policy required',
  )
  const now = Math.floor(timestamp),
    previous = _self._p_lastTimestamp
  if (previous === null) {
    _self._p_lastTimestamp = now
    return false
  }
  check(now >= previous, 'animation timestamp moved backwards')
  const elapsed = now - previous
  if (elapsed <= 4) return false
  const view = _self._p_view()
  const clockMs = view.clockMs + (!options.paused ? Math.min(elapsed, 250) * 8 : 0)
  check(safe(clockMs), 'animation clock exhausted')
  const { value, changed } = _self._p_stepDueTimers(view, clockMs)
  let next = _self._p_finish(value)
  if (_self._p_illuminationChanged(next)) {
    _self._p_invalidateColors(value, new Map())
    next = _self._p_finish(value)
    if (
      next.owners.some(
        row =>
          row.state.renderFlags !==
          selectedRenderRead.call(_self._p_renderState, _self._p_bindings.get(row.sourcePath)!.actor),
      )
    ) {
      const prepared = _self._p_prepare(next)
      try {
        prepared.preflightApply()
        prepared.apply()
        prepared.publish()
      } finally {
        prepared.discard()
      }
      _self._p_lastTimestamp = now
      return changed
    }
  }
  _self._p_world = next
  _self._p_lastTimestamp = now
  _self._p_epoch++
  _self._p_expire()
  return changed
}

export function _m__p_nextFrame(_self: AuthorityObjectLights, node: OriginalObjectLightNode): { aid: number; offset: Point } {
  const art = _self._p_sourceContent().art(node.aid),
    family = node.aid >>> 28
  // Actual502BC0 does not increment families0,1,6. Event19 still requeues
  // an admitted animated node; only a changed AID adds frame motion.
  if (family === 0 || family === 1 || family === 6) return { aid: node.aid, offset: Object.freeze([0, 0]) }
  check(family === 9 && uint(art.numFrames) && art.numFrames > 0, 'source Light frame metadata required')
  let frame = ((node.aid >>> 12) & 0x7f) + 1
  if (frame >= art.numFrames) frame = 0
  const aid = ((node.aid & 0xfff80fff) | (frame << 12)) >>> 0
  return aid === node.aid
    ? { aid, offset: Object.freeze([0, 0]) }
    : { aid, offset: _self._p_sourceContent().art(aid).frameOffset }
}

export function _m_dispose(_self: AuthorityObjectLights): void {
  if (_self._p_disposed) return
  _self._p_disposed = true
  _self._p_checkpointMemo = new WeakMap()
  const failures: unknown[] = []
  for (const token of [..._self._p_pending.keys()])
    try {
      _self._p_retire(token)
    } catch (error) {
      failures.push(error)
    }
  for (const token of [..._self._p_populations.keys()])
    try {
      _self._p_retirePopulation(token, true)
    } catch (error) {
      failures.push(error)
    }
  for (const work of _self._p_pendingOverlayDrafts) {
    work.phase = 'discarded'
    work.operations.length = 0
    work.prepared = undefined
    work.population = undefined
    work.frame = undefined
  }
  _self._p_pendingOverlayDrafts.clear()
  _self._p_populationReferences = null
  _self._p_populationRevision = null
  _self._p_sourcePopulationReview = null
  _self._p_verifiedFullProjection = null
  _self._p_walkOnlyProjectionEpoch = -1
  _self._p_bindings.clear()
  _self._p_scope = null
  _self._p_lastTimestamp = null
  _self._p_epoch++
  const owned = _self._p_ownedRender
  _self._p_ownedRender = null
  _self._p_renderKey = undefined
  _self._p_sourceOffset = undefined
  try {
    owned?.dispose()
  } catch (error) {
    failures.push(error)
  }
  if (failures.length)
    throw new AggregateError(failures, 'Object light disposal failed after releasing all world bindings')
}
