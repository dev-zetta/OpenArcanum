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
  LightPopulationWeakRef,
  MAX_NODES,
  MAX_OWNERS,
  ambient,
  array,
  check,
  data,
  draft,
  lightPopulationApply,
  lightPopulationArrayDispatch,
  lightPopulationBinding,
  lightPopulationCheck,
  lightPopulationData,
  lightPopulationFreeze,
  lightPopulationIsMap,
  lightPopulationMapGet,
  lightPopulationMember,
  lightPopulationOperations,
  lightPopulationProxy,
  lightPopulationReader,
  lightPopulationReview,
  lightPopulationReviewRow,
  lightPopulationTuple,
  lightPopulationUnavailable,
  lightPopulationWeakDelete,
  lightPopulationWeakGet,
  lightPopulationWeakSet,
  name,
  nodeId,
  point,
  prepareRenderChanges,
  prepareWalkRenderWord,
  readAppliedRenderRevision,
  safe,
  samePoint,
  sector,
  selectedColorRead,
  selectedHasColors,
  selectedRenderRead,
  selectedRenderRevision,
  uint,
  type AuthorityObjectLightCheckpoint,
  type AuthorityObjectLightSeedPopulationOperation,
  type AuthorityObjectLightSeedPopulationOperationMetadata,
  type AuthorityObjectLightSnapshot,
  type LightSeedPopulationWork,
  type MutableWorld,
  type ObjectColorOperation,
  type ObjectLightOverlayIndex,
  type ObjectLightPopulationBinding,
  type ObjectLightPopulationOptions,
  type OriginalObjectLightOwnerState,
  type OwnerBinding,
  type Point,
  type PopulationCandidate,
  type PreparedObjectLights,
  type SourceFrame,
} from './support'
import {
  lightDiagnosticGlobals,
  lightDiagnosticHash,
  lightDiagnosticJson,
  lightPopulationNativeMetadata,
  lightPopulationPerformOriginalRow,
} from '../AuthorityObjectLights'

export function _m_assertSourceBinding(_self: AuthorityObjectLights, 
  content: OriginalObjectLightContent,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  player: AuthorityEntity,
  scripts: AuthorityScripts,
  actors: readonly AuthorityEntity[],
): void {
  _self._p_live()
  assertOriginalObjectLightContent(content)
  check(
    _self._p_content === content &&
      !_self._p_ownedEmptyResources &&
      _self._p_manager === manager &&
      _self._p_maps === maps &&
      _self._p_player === player &&
      _self._p_scripts?.deref() === scripts &&
      _self._p_scriptEngine?.deref() === scripts.engine &&
      _self._p_bindingMap === readAuthorityScriptsBindingMap(scripts, player),
    'matching genuine source light world required',
  )
  for (const actor of actors) _self._p_owner(actor)
}

export function _m_assertSelectedSourceBindings(_self: AuthorityObjectLights, 
  content: OriginalObjectLightContent,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  player: AuthorityEntity,
  scripts: AuthorityScripts,
  actors: readonly AuthorityEntity[],
): void {
  _self._p_worldLive()
  assertOriginalObjectLightContent(content)
  const references = _self._p_populationReferences?.deref()
  check(
    references && _self._p_referenceMethods.allocationRevision.call(references) === _self._p_populationRevision,
    'selected source composition requires its current genuine reference population',
  )
  check(
    _self._p_content === content &&
      !_self._p_ownedEmptyResources &&
      _self._p_manager === manager &&
      _self._p_maps === maps &&
      _self._p_player === player &&
      _self._p_scripts?.deref() === scripts &&
      _self._p_scriptEngine?.deref() === scripts.engine &&
      _self._p_bindingMap === readAuthorityScriptsBindingMap(scripts, player),
    'matching genuine source light world required',
  )
  for (const actor of actors) {
    const binding = _self._p_bindings.get(actor.sourcePath)
    check(binding?.actor === actor, 'actor has no admitted selected light-owner binding')
    _self._p_guard(binding)
    check(
      _self._p_findOwnerIndex(_self._p_world.owners, binding.sourcePath) >= 0,
      'bound selected owner state is unavailable',
    )
    check(binding.reference, 'selected source composition requires a reference-bound light owner')
    const handle = _self._p_referenceMethods.handleFor.call(references, actor),
      current = handle ? _self._p_referenceMethods.allocationRow.call(references, handle) : null
    check(
      current &&
        current.actor === binding.entity &&
        current.row.active &&
        current.row.key === binding.reference.key &&
        current.row.incarnation === binding.reference.incarnation,
      'selected light owner activation or allocation was superseded',
    )
    // Review the actual selected current147 allocation, including component
    // identities. Reading its word grants no write or population coverage.
    selectedRenderRead.call(_self._p_renderState, actor)
  }
}

export function _m__p_view(_self: AuthorityObjectLights, world = _self._p_world): AuthorityObjectLightSnapshot {
  let changed = false
  const owners = world.owners.map(row => {
    const binding = _self._p_bindings.get(row.sourcePath)
    check(binding, 'canonical render binding is unavailable')
    const word = _self._p_renderState.read(binding.actor),
      mapId = _self._p_ownedEmptyResources ? binding.actor.map.id! : row.mapId
    // The explicit empty subset owns no positioned nodes. Its private
    // metadata follows the genuine actor's map; no native node relocation
    // or source-sector insertion is inferred by this modern policy.
    if (word === row.state.renderFlags && mapId === row.mapId) return row
    changed = true
    return Object.freeze({ ...row, mapId, state: writeOriginalObjectLightRenderFlags(row.state, word) })
  })
  return changed ? Object.freeze({ ...world, owners: Object.freeze(owners) }) : world
}

export function _m__p_worldLive(_self: AuthorityObjectLights): void {
  check(
    !_self._p_disposed &&
      _self._p_manager.gameEngine.options.headless === true &&
      _self._p_manager.systems.size === 0 &&
      _self._p_playerLease.isCurrent() &&
      _self._p_player.base.type === 'Pc' &&
      _self._p_maps.get(_self._p_player.map.id!) === _self._p_player.map &&
      sameAuthorityWorld(_self._p_bindingMap, _self._p_player.map),
    'world or controlled allocation was superseded/disposed',
  )
  check(
    _self._p_maps.size === _self._p_mapEntries.length &&
      _self._p_mapEntries.every(
        ([id, map]) =>
          _self._p_maps.get(id) === map &&
          map.id === id &&
          map.entityManager === (_self._p_manager as unknown) &&
          sameAuthorityWorld(_self._p_bindingMap, map),
      ),
    'canonical map registry was superseded',
  )
  _self._p_renderState.assertBindings(_self._p_manager, _self._p_maps)
  if (_self._p_ownedEmptyResources) {
    const resources = _self._p_ownedEmptyResources.deref()
    check(resources, 'owned light resource owner expired')
    for (const binding of _self._p_bindings.values())
      check(
        readAuthorityResourceActor(resources, binding.actor).profile === 'owned-combat',
        'owned light resource declaration changed',
      )
  }
}

export function _m__p_live(_self: AuthorityObjectLights): void {
  const references = _self._p_populationReferences?.deref()
  if (_self._p_completePopulationReviews && references) {
    check(_self._p_world.version === 2, 'complete population reviews require published version2 light owners')
    const revision = _self._p_populationRevision!
    check(
      revision && _self._p_referenceMethods.allocationRevision.call(references) === revision,
      'reference population changed without a light batch',
    )
    const review = _self._p_sourceFrameReview(references, revision)
    _self._p_sourceFramePopulation({
      references: new WeakRef(references),
      registry: new WeakRef(_self._p_manager.entities),
      bindings: new WeakRef(_self._p_bindings),
      revision,
      review,
    })
    return
  }
  _self._p_worldLive()
  if (_self._p_populationReferences)
    check(
      references && references.allocationRevision() === _self._p_populationRevision,
      'reference population changed without a light batch',
    )
  for (const binding of _self._p_bindings.values()) {
    _self._p_guard(binding)
    if (binding.reference) {
      const handle = references?.handleFor(binding.actor),
        current = handle ? references!.allocationRow(handle) : null
      check(
        current &&
          current.actor === binding.entity &&
          current.row.active &&
          current.row.key === binding.reference.key &&
          current.row.incarnation === binding.reference.incarnation,
        'light owner activation or allocation was superseded',
      )
    }
  }
}

export function _m__p_guard(_self: AuthorityObjectLights, binding: OwnerBinding, fixedCheck?: () => boolean): void {
  const { actor, entity, base, prototype } = binding
  if (binding.structure) {
    check(
      actor.map && _self._p_maps.get(actor.map.id!) === actor.map && sameAuthorityWorld(_self._p_bindingMap, actor.map),
      'owner world was superseded',
    )
    if (!fixedCheck?.()) assertFixedAllocationStructureIdentity(binding.structure, _self._p_manager, entity)
    return
  }
  check(
    binding.lease?.isCurrent() &&
      entity.manager === _self._p_manager &&
      actor.id === binding.id &&
      actor.sourcePath === binding.sourcePath &&
      actor.base === base &&
      base.type === binding.seed.type &&
      base.prototype === binding.seed.prototypeId &&
      Reflect.get(base, '_prototype') === binding.basePrototype &&
      _self._p_manager.prototypes.get(String(base.prototype)) === prototype &&
      prototype.manager === _self._p_manager &&
      prototype.base === binding.prototypeBase &&
      prototype.base?.prototype === base.prototype &&
      actor.visual === binding.visual &&
      (!binding.visual || Reflect.get(binding.visual, '_prototype') === binding.visualPrototype) &&
      actor.map &&
      _self._p_maps.get(actor.map.id!) === actor.map &&
      sameAuthorityWorld(_self._p_bindingMap, actor.map),
    'owner allocation, component, prototype or world was superseded',
  )
}

export function _m__p_capture(_self: AuthorityObjectLights, actor: AuthorityEntity, seed: OriginalObjectLightOwner): OwnerBinding {
  check(
    actor instanceof Entity &&
      actor.manager === _self._p_manager &&
      actor.base.type === seed.type &&
      actor.base.prototype === seed.prototypeId &&
      actor.map.id === seed.mapId &&
      _self._p_maps.get(actor.map.id!) === actor.map &&
      sameAuthorityWorld(_self._p_bindingMap, actor.map),
    'seed does not identify a canonical owner',
  )
  const prototype = _self._p_manager.prototypes.get(String(seed.prototypeId))
  check(
    prototype instanceof Prototype &&
      prototype.manager === _self._p_manager &&
      prototype.base?.prototype === seed.prototypeId,
    'numeric source prototype is unavailable',
  )
  if (seed.kind === 'source') {
    check(
      actor.sourcePath === seed.sourcePath &&
        seed.location &&
        samePoint(seed.location, _self._p_actorPose(actor)) &&
        samePoint(seed.offset, _self._p_actorOffset(actor)),
      'source owner pose or path differs from catalog',
    )
  }
  if (seed.converted.currentArt) {
    const current = actor.visual?.getCurrent()
    check(
      current &&
        Object.entries(seed.converted.currentArt).every(
          ([key, value]) => JSON.stringify(Reflect.get(current, key)) === JSON.stringify(value),
        ),
      'source owner current ART aliases differ',
    )
  }
  return {
    actor,
    entity: actor,
    lease: _self._p_manager.captureEntityAllocation(actor),
    id: actor.id,
    sourcePath: name(actor.sourcePath),
    seed,
    structure: getFixedAllocationStructure(_self._p_manager, actor),
    base: actor.base,
    basePrototype: Reflect.get(actor.base, '_prototype'),
    prototype,
    prototypeBase: prototype.base,
    visual: actor.visual,
    visualPrototype: actor.visual ? Reflect.get(actor.visual, '_prototype') : undefined,
  }
}

export function _m__p_loaded(_self: AuthorityObjectLights, mapId: string, location: Point): boolean {
  const map = _self._p_pose(mapId, location),
    cell = sector(location),
    region = map.loadedSectorRegion
  return (
    !region ||
    (cell[0] >= region.x &&
      cell[1] >= region.y &&
      cell[0] < region.x + region.width &&
      cell[1] < region.y + region.height)
  )
}

export function _m__p_initial(_self: AuthorityObjectLights, 
  binding: OwnerBinding,
  world: MutableWorld,
  renderWord = _self._p_renderState.read(binding.actor),
): OriginalObjectLightOwnerState {
  const pose = _self._p_actorPose(binding.actor),
    offset = _self._p_actorOffset(binding.actor)
  _self._p_pose(binding.actor.map.id!, pose)
  let state = synchronizeOriginalObjectLights(
    createOriginalObjectLightState(binding.seed.slots, renderWord),
    pose,
    offset,
    world.ambient,
  )
  let owner: OriginalObjectLightOwnerState = Object.freeze({
    id: binding.id,
    sourcePath: binding.sourcePath,
    seedPath: binding.seed.sourcePath,
    incarnation: world.nextIncarnation++,
    mapId: binding.actor.map.id!,
    state,
  })
  for (let index = 0; index < 5; index++) {
    const node = state.nodes[index]
    if (!node) continue
    const id = nodeId(owner, index, node)
    _self._p_alias(world, id)
    if (_self._p_loaded(owner.mapId, node.location)) _self._p_insert(world, id, owner.mapId, sector(node.location))
    if (_self._p_start(world, id, node))
      state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[index]!, 4, world.ambient)
  }
  owner = Object.freeze({ ...owner, state })
  return owner
}

export function _m__p_start(_self: AuthorityObjectLights, world: MutableWorld, id: string, node: OriginalObjectLightNode): boolean {
  // Native8590 gates flags before reading ART. Zero RGB only permits a GPU
  // contribution optimization; it never excuses missing start/timer data.
  if ((node.flags & 0x24) !== 0) return false
  const art = _self._p_sourceContent().art(node.aid)
  const interval = originalObjectLightAnimationInterval(node, art.fps, art.numFrames)
  if (interval === null) return false
  _self._p_enqueue(world, {
    nodeId: id,
    dueMs: world.clockMs + interval,
    intervalMs: interval,
    sequence: world.nextSequence++,
  })
  return true
}

export function _m__p_alias(_self: AuthorityObjectLights, world: MutableWorld, id: string): string {
  let alias = world.aliases.get(id)
  if (alias === undefined) {
    check(
      world.aliases.size < MAX_NODES && safe(world.nextAlias) && world.nextAlias < Number.MAX_SAFE_INTEGER,
      'opaque light incarnation exhausted',
    )
    alias = 'light-' + (world.nextAlias++).toString(36)
    world.aliases.set(id, alias)
  }
  return alias
}

export function _m__p_finish(_self: AuthorityObjectLights, value: MutableWorld, changedOwner?: number): AuthorityObjectLightSnapshot {
  check(
    value.owners.length <= MAX_OWNERS &&
      value.statics.length + value.owners.length * 5 <= MAX_NODES &&
      safe(value.clockMs) &&
      safe(value.nextSequence) &&
      value.nextSequence >= 1 &&
      safe(value.nextAlias) &&
      value.nextAlias >= 1 &&
      safe(value.nextIncarnation) &&
      value.nextIncarnation >= 1,
    'bounded host state required',
  )
  if (_self._p_ownedEmptyResources)
    check(
      value.statics.length === 0 &&
        value.timers.length === 0 &&
        value.lists.length === 0 &&
        value.aliases.size === 0 &&
        value.owners.every(
          owner =>
            owner.state.nodes.every(node => node === null) &&
            owner.state.fields.every(
              (field, index) =>
                field.slot === ORIGINAL_OBJECT_LIGHT_SLOTS[index] &&
                field.aid === 0xffffffff &&
                field.flags === 0 &&
                field.color === 0,
            ),
        ),
      'owned empty-field policy cannot admit active or foreign light storage',
    )
  const owners = changedOwner === undefined ? value.owners : [value.owners[changedOwner]!]
  for (const row of owners) for (const node of row.state.nodes) if (node) _self._p_material(node)
  if (changedOwner === undefined) for (const node of value.statics) _self._p_material(node)
  return Object.freeze({
    format: 'openarcanum-authority-object-lights',
    version: value.version,
    identity: _self._p_identity,
    clockMs: value.clockMs,
    nextSequence: value.nextSequence,
    nextAlias: value.nextAlias,
    nextIncarnation: value.nextIncarnation,
    aliases: Object.freeze([...value.aliases].map(([nodeId, alias]) => Object.freeze({ nodeId, alias }))),
    ambient: value.ambient,
    owners: Object.freeze(value.owners),
    statics: Object.freeze(value.statics),
    lists: Object.freeze(value.lists),
    timers: Object.freeze(value.timers),
  })
}

export function _m__p_findOwnerIndex(_self: AuthorityObjectLights, owners: readonly OriginalObjectLightOwnerState[], sourcePath: string): number {
  if (owners === _self._p_world.owners) {
    if (_self._p_ownerIndexLength !== owners.length) {
      _self._p_ownerIndex.clear()
      for (let i = 0; i < owners.length; i++) _self._p_ownerIndex.set(owners[i]!.sourcePath, i)
      _self._p_ownerIndexLength = owners.length
    }
    const index = _self._p_ownerIndex.get(sourcePath)
    if (index !== undefined && owners[index]?.sourcePath === sourcePath) return index
    _self._p_ownerIndex.clear()
    for (let i = 0; i < owners.length; i++) _self._p_ownerIndex.set(owners[i]!.sourcePath, i)
    _self._p_ownerIndexLength = owners.length
    const rebuilt = _self._p_ownerIndex.get(sourcePath)
    return rebuilt !== undefined && owners[rebuilt]?.sourcePath === sourcePath ? rebuilt : -1
  }
  if (owners.length === _self._p_world.owners.length) {
    const hint = _self._p_ownerIndex.get(sourcePath)
    if (hint !== undefined && owners[hint]?.sourcePath === sourcePath) return hint
  }
  return owners.findIndex(row => row.sourcePath === sourcePath)
}

export function _m__p_illuminationChanged(_self: AuthorityObjectLights, after: AuthorityObjectLightSnapshot): boolean {
  const before = _self._p_world
  if (
    before.ambient.indoor !== after.ambient.indoor ||
    before.ambient.outdoor !== after.ambient.outdoor ||
    before.owners.length !== after.owners.length ||
    before.statics.length !== after.statics.length ||
    before.lists.length !== after.lists.length
  )
    return true
  for (let i = 0; i < before.owners.length; i++) {
    const a = before.owners[i]!,
      b = after.owners[i]!
    if (a.sourcePath !== b.sourcePath) return true
    for (let slot = 0; slot < 5; slot++) if (a.state.nodes[slot] !== b.state.nodes[slot]) return true
  }
  for (let i = 0; i < before.statics.length; i++) if (before.statics[i] !== after.statics[i]) return true
  for (let i = 0; i < before.lists.length; i++) if (before.lists[i] !== after.lists[i]) return true
  return false
}

export function _m__p_invalidateColors(_self: AuthorityObjectLights, value: MutableWorld, colors: ReadonlyMap<AuthorityEntity, number | null>): void {
  // No admitted color means no cache to invalidate. Mutation participants
  // still perform their complete fresh population/canonical reviews.
  if (colors.size === 0 && !selectedHasColors.call(_self._p_renderState)) return
  value.owners = value.owners.map(row => {
    const actor = _self._p_bindings.get(row.sourcePath)?.actor
    if (!actor) return row
    const color = colors.has(actor) ? colors.get(actor) : selectedColorRead.call(_self._p_renderState, actor)
    return color !== null && color !== undefined && row.state.renderFlags & 0x02000000
      ? Object.freeze({
          ...row,
          state: writeOriginalObjectLightRenderFlags(row.state, (row.state.renderFlags & 0xfdffffff) >>> 0),
        })
      : row
  })
}

export function _m__p_prepare(_self: AuthorityObjectLights, 
  after: AuthorityObjectLightSnapshot,
  finalPoses: readonly { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[] = [],
  bindings = _self._p_bindings,
  registration?: StagedEntityRegistration,
  outerRender?: PreparedAuthorityRenderState,
  additionalWords: readonly AuthorityRenderWrite[] = [],
  resetTimestamp = false,
  sourceFrame?: SourceFrame,
  colors: ReadonlyMap<AuthorityEntity, number | null> = new Map(),
): PreparedObjectLights {
  // Source-frame preparation reserves only after the final fresh batch
  // below, following canonical callbacks and physical before-pose capture.
  if (!sourceFrame) _self._p_live()
  const walk = sourceFrame?.walkOffset
  if (!walk && !resetTimestamp && _self._p_illuminationChanged(after)) {
    const value = draft(after)
    _self._p_invalidateColors(value, colors)
    after = _self._p_finish(value)
  }
  const ownerRows = walk ? [after.owners[walk.ownerIndex]!] : after.owners
  const canonical = _self._p_renderState,
    writes: AuthorityRenderWrite[] = ownerRows.map(row => {
      const actor = bindings.get(row.sourcePath)!.actor
      return { actor, word: row.state.renderFlags, ...(colors.has(actor) ? { color: colors.get(actor)! } : {}) }
    })
  writes.push(...additionalWords)
  let render: PreparedAuthorityRenderState
  let installedAllRenderWords = false
  if (walk) {
    check(
      sourceFrame?.cachedRenderRevision === selectedRenderRevision.call(canonical),
      'canonical render words changed before Walk word preparation',
    )
    render = prepareWalkRenderWord.call(canonical, walk.binding.actor, writes[0]!.word, walk.roster)
  } else if (sourceFrame && !outerRender) {
    // Source frames write the installed roster. Canonical render preparation
    // already checks each write's live binding and rejects a missing owner.
    const prepare = canonical.prepareChanges
    render = Reflect.apply(prepare, canonical, [{ writes }])
    installedAllRenderWords = prepare === prepareRenderChanges && additionalWords.length === 0
  } else {
    const ownerMaps = new Map(after.owners.map(row => [row.sourcePath, row.mapId]))
    const newBindings = [...bindings.values()]
      .filter(binding => !canonical.has(binding.actor))
      .map(binding => ({
        actor: binding.actor,
        key: _self._p_renderIdentity(binding.actor),
        initialWord: 0,
        mapId: ownerMaps.get(binding.sourcePath),
      }))
    render = outerRender ?? canonical.prepareChanges({ bind: newBindings, writes }, registration)
  }
  try {
    if (outerRender) canonical.reviewCandidates(render, writes)
    else render.preflight()
    const token = {},
      before = _self._p_world
    const captureOldPoses = () =>
      finalPoses.map(row => ({
        actor: row.actor,
        location: row.actor.base.location,
        offset: row.actor.base.offset,
        map: row.actor.map,
        point: _self._p_actorPose(row.actor),
        displacement: _self._p_actorOffset(row.actor),
        current: !!_self._p_bindings.get(row.actor.sourcePath)?.lease,
      }))
    // Offset delegates and canonical render preparation may run callbacks.
    // Capture them before the source frame's fresh reservation review.
    const sourceOldPoses = sourceFrame ? captureOldPoses() : undefined
    if (sourceFrame?.cachedRenderRevision !== undefined)
      check(
        selectedRenderRevision.call(canonical) === sourceFrame.cachedRenderRevision,
        'canonical render words changed while preparing source frame',
      )
    if (sourceFrame) {
      _self._p_sourceFramePopulation(sourceFrame)
      check(
        _self._p_world === before && _self._p_epoch === sourceFrame.overlay.epoch && sourceFrame.overlay.phase === 'sealed',
        'source frame changed before canonical reservation',
      )
    }
    _self._p_pending.set(token, {
      before,
      after,
      beforeBindings: _self._p_bindings,
      bindings,
      baselineEpoch: _self._p_epoch,
      last: _self._p_lastTimestamp,
      registration,
      finalPoses,
      oldPoses: sourceOldPoses ?? captureOldPoses(),
      canonical,
      render,
      outerRender: outerRender !== undefined,
      installedAllRenderWords,
      writes,
      resetTimestamp,
      sourceFrame,
      applied: false,
      appliedEpoch: -1,
      renderStarted: false,
    })
    if (sourceFrame) sourceFrame.overlay.frame = token
    return AuthorityObjectLights._p_prepared(new WeakRef(_self), token, after !== before, sourceFrame !== undefined)
  } catch (error) {
    if (!outerRender) render.discard()
    throw error
  }
}

export function _m__p_expire(_self: AuthorityObjectLights, keep?: object): void {
  for (const [token, candidate] of _self._p_pending)
    if (
      token !== keep &&
      (candidate.applied
        ? candidate.after !== _self._p_world || candidate.appliedEpoch !== _self._p_epoch
        : candidate.before !== _self._p_world || candidate.baselineEpoch !== _self._p_epoch)
    )
      _self._p_retire(token)
  for (const [token, candidate] of _self._p_populations)
    if (
      token !== keep &&
      (candidate.status === 'applied'
        ? candidate.after !== _self._p_world || candidate.appliedEpoch !== _self._p_epoch
        : candidate.before !== _self._p_world || candidate.baselineEpoch !== _self._p_epoch)
    )
      _self._p_retirePopulation(token)
}

export function _m__p_operation(_self: AuthorityObjectLights, 
  token: object,
  operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
): void {
  const frame = _self._p_pending.get(token)?.sourceFrame
  if (!frame) {
    _self._p_operationStep(token, operation)
    return
  }
  check(!frame.transitioning, 'source frame receipt operation is nonreentrant')
  frame.transitioning = true
  try {
    _self._p_operationStep(token, operation)
  } finally {
    frame.transitioning = false
  }
}

export function _m__p_operationStep(_self: AuthorityObjectLights, 
  token: object,
  operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
): void {
  if (operation === 'discard') {
    if (_self._p_pending.has(token)) {
      check(
        !_self._p_pending.get(token)!.sourceFrame || !_self._p_pending.get(token)!.applied,
        'undo or publish an installed source frame before discard',
      )
      _self._p_retire(token)
    } else check(_self._p_retired.has(token) || _self._p_disposed, 'expired light participant')
    return
  }
  const source = _self._p_pending.get(token)
  if (source?.sourceFrame && operation === 'publish') {
    const failures: unknown[] = []
    try {
      _self._p_reviewSourceFrame(source, token, 'publication')
      check(
        source.applied &&
          _self._p_world === source.after &&
          _self._p_bindings === source.bindings &&
          _self._p_epoch === source.appliedEpoch,
        'prepared light state was superseded',
      )
      source.render.preflightRollback()
      source.render.publish()
    } catch (error) {
      failures.push(error)
    }
    try {
      _self._p_retire(token)
    } catch (error) {
      failures.push(error)
    }
    if (failures.length === 1) throw failures[0]
    if (failures.length > 1) throw new AggregateError(failures, 'Source frame publication and release failed')
    return
  }
  let c = _self._p_pending.get(token)
  if (c?.sourceFrame) _self._p_reviewSourceFrame(c, token, operation === 'apply' ? 'installation' : 'review')
  else {
    _self._p_live()
    c = _self._p_pending.get(token)
  }
  check(c, 'expired light participant')
  const guard = (applied: boolean) =>
    check(
      _self._p_world === (applied ? c.after : c.before) &&
        _self._p_bindings === (applied ? c.bindings : c.beforeBindings) &&
        _self._p_epoch === (applied ? c.appliedEpoch : c.baselineEpoch),
      'prepared light state was superseded',
    )
  const reviewRender = () => c.canonical.reviewCandidates(c.render, c.writes)
  if (operation === 'preflight') {
    check(!c.applied, 'light participant is not pending')
    guard(false)
    c.registration?.preflight()
    if (c.outerRender) reviewRender()
    else c.render.preflight()
    check(
      c.oldPoses.every(
        row =>
          !row.current ||
          (row.actor.map === row.map &&
            row.actor.base.location === row.location &&
            row.actor.base.offset === row.offset &&
            samePoint(_self._p_actorPose(row.actor), row.point) &&
            samePoint(_self._p_actorOffset(row.actor), row.displacement)),
      ),
      'prepared physical owner pose was superseded',
    )
    return
  }
  if (operation === 'apply') {
    check(!c.applied, 'light participant is not pending')
    guard(false)
    if (c.registration) {
      c.registration.preflight()
      check(
        _self._p_manager.entities === c.registration.entityRegistry,
        'birth registration must install before light binding',
      )
      for (const binding of c.bindings.values())
        if (!binding.lease) binding.lease = _self._p_manager.captureEntityAllocation(binding.entity)
    }
    const walk = c.sourceFrame?.walkOffset
    if (walk) {
      _self._p_guard(walk.binding)
      check(walk.binding.actor.map.id === c.after.owners[walk.ownerIndex]?.mapId, 'Walk offset owner map changed')
    } else {
      _self._p_reviewOwnerBindings(c.bindings, c.sourceFrame?.review)
      check(
        c.after.owners.every(row => c.bindings.get(row.sourcePath)?.actor.map.id === row.mapId),
        'physical owner maps must install before light state',
      )
    }
    check(
      c.finalPoses.every(
        row =>
          row.actor.map.id === row.mapId &&
          samePoint(_self._p_actorPose(row.actor), row.location) &&
          samePoint(_self._p_actorOffset(row.actor), row.offset),
      ),
      'physical owner placement must commit before light placement',
    )
    if (c.outerRender) {
      reviewRender()
      check(
        c.writes.every(row => c.canonical.read(row.actor) === row.word),
        'canonical render restore must install before lights',
      )
    } else {
      c.render.preflight()
      c.renderStarted = true
      c.render.apply()
    }
    const beforeEpoch = _self._p_epoch
    const walkIlluminationChanged =
      walk && beforeEpoch === _self._p_walkOnlyProjectionEpoch
        ? _self._p_world.lists !== c.after.lists ||
          _self._p_world.owners[walk.ownerIndex]!.state.nodes.some(
            (node, slot) => node !== c.after.owners[walk.ownerIndex]!.state.nodes[slot],
          )
        : false
    _self._p_bindings = c.bindings
    _self._p_world = c.after
    _self._p_epoch++
    c.applied = true
    c.appliedEpoch = _self._p_epoch
    if (walk && beforeEpoch === _self._p_walkOnlyProjectionEpoch) {
      _self._p_walkOnlyProjectionEpoch = _self._p_epoch
      if (walkIlluminationChanged && _self._p_verifiedFullProjection) {
        _self._p_verifiedFullProjection.resources = null
        _self._p_verifiedFullProjection.emitters = null
      }
    }
    if (c.installedAllRenderWords) {
      const revision = readAppliedRenderRevision(c.canonical, c.render)
      if (revision !== undefined) _self._p_renderImage.set(c.after, revision)
    }
    if (c.resetTimestamp) _self._p_lastTimestamp = null
    _self._p_expire(token)
    return
  }
  if (!c.applied) {
    check(operation !== 'publish', 'light publication requires applied state')
    if (c.renderStarted && !c.outerRender) {
      c.render.preflightRollback()
      if (operation === 'rollback') {
        c.render.rollback()
        c.renderStarted = false
      }
    }
    if (operation === 'rollback') _self._p_retire(token)
    return
  }
  guard(true)
  if (operation === 'publish') {
    try {
      if (!c.outerRender) c.render.publish()
    } finally {
      _self._p_pending.delete(token)
      _self._p_retired.add(token)
    }
    return
  }
  if (c.outerRender) reviewRender()
  else c.render.preflightRollback()
  if (operation === 'rollback') {
    if (!c.outerRender) c.render.rollback()
    _self._p_world = c.before
    _self._p_bindings = c.beforeBindings
    _self._p_lastTimestamp = c.last
    _self._p_epoch++
    _self._p_retire(token)
    _self._p_expire()
  }
}

export function _m_preparePopulation(_self: AuthorityObjectLights, options: ObjectLightPopulationOptions): PreparedObjectLights {
  _self._p_live()
  check(
    options && !types.isProxy(options) && options.references instanceof AuthorityRuntimeReferences,
    'genuine reference population required',
  )
  const references = options.references,
    allocations = options.allocations,
    registry = options.registry,
    registration = options.registration
  if (registration) {
    _self._p_manager.assertStagedRegistration(registration)
    check(registration.entityRegistry === registry, 'foreign population registration')
  } else check(registry === _self._p_manager.entities, 'population registry must be current or genuinely staged')
  const rows = readAuthorityRuntimeReferenceCandidate(allocations, references, _self._p_manager, registry),
    active = new Map<AuthorityEntity, AuthorityRuntimeReferenceCandidateRow>()
  for (const entry of rows)
    if (entry.row.active && entry.actor) {
      check(!active.has(entry.actor), 'duplicate executable reference actor')
      active.set(entry.actor, entry)
    }
  const overlay = options.draft && _self._p_overlayDrafts.get(options.draft)
  if (overlay) {
    _self._p_overlayScriptWorld()
    check(
      !_self._p_ownedEmptyResources &&
        overlay.phase === 'preparing' &&
        overlay.epoch === _self._p_epoch &&
        _self._p_pendingOverlayDrafts.has(overlay),
      'staged light prefix is expired or belongs to the standalone owner',
    )
    check(options.restore === undefined, 'live light writes cannot join checkpoint restoration')
  }
  const inputs = array(options.bindings, MAX_OWNERS),
    operations = [...array(options.operations, MAX_NODES), ...(overlay?.operations ?? [])],
    bindings = new Map<string, OwnerBinding>(),
    finalPoses: { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[] = [],
    seeds: ObjectLightPopulationBinding[] = []
  check(operations.length <= MAX_NODES, 'bounded combined light operation prefix required')
  for (const input of inputs) {
    const row = data(input, ['actor', 'seed', 'initialRenderWord', 'mapId', 'location', 'offset']),
      actor = row.actor as AuthorityEntity,
      allocation = active.get(actor)
    check(
      allocation && actor instanceof Entity && registry.get(actor.id) === actor && uint(row.initialRenderWord),
      'binding is not an exact active candidate actor',
    )
    const mapId = name(row.mapId),
      location = point(row.location),
      offset = point(row.offset, true)
    _self._p_pose(mapId, location)
    const seed = row.seed as AuthorityObjectLightSeed,
      facts = readAuthorityObjectLightSeed(seed, {
        actor,
        manager: _self._p_manager,
        references,
        registry,
        allocations,
        registration,
        phase: 'before',
      }),
      prototype = _self._p_manager.prototypes.get(String(facts.seed.prototypeId)),
      sourcePath = name(actor.sourcePath)
    check(
      !bindings.has(sourcePath) &&
        prototype instanceof Prototype &&
        prototype.manager === _self._p_manager &&
        actor.base.type === facts.seed.type &&
        actor.base.prototype === facts.seed.prototypeId,
      'candidate owner source path/prototype differs',
    )
    const prior = _self._p_bindings.get(sourcePath),
      same =
        prior?.actor === actor &&
        prior.reference?.key === allocation.row.key &&
        prior.reference.incarnation === allocation.row.incarnation &&
        prior.reference.seedIdentity === facts.identity
    if (same) _self._p_guard(prior)
    else if (registry === _self._p_manager.entities) _self._p_manager.captureEntityAllocation(actor)
    else if (_self._p_manager.entities.get(actor.id) !== actor)
      _self._p_manager.assertStagedEntityRegistration(actor, registration!)
    const binding: OwnerBinding = same
      ? prior!
      : {
          actor,
          entity: actor,
          id: actor.id,
          sourcePath,
          lease: _self._p_manager.entities.get(actor.id) === actor ? _self._p_manager.captureEntityAllocation(actor) : null,
          seed: Object.freeze({
            type: facts.seed.type,
            prototypeId: facts.seed.prototypeId,
            slots: facts.seed.slots,
            sourcePath: 'authority-seed:' + facts.identity,
          }),
          reference: Object.freeze({
            key: allocation.row.key,
            incarnation: allocation.row.incarnation,
            seedIdentity: facts.identity,
          }),
          base: actor.base,
          basePrototype: Reflect.get(actor.base, '_prototype'),
          prototype,
          prototypeBase: prototype.base,
          structure: getFixedAllocationStructure(_self._p_manager, actor),
          visual: actor.visual,
          visualPrototype: actor.visual ? Reflect.get(actor.visual, '_prototype') : undefined,
        }
    bindings.set(sourcePath, binding)
    finalPoses.push({ actor, mapId, location, offset })
    seeds.push(Object.freeze({ actor, seed, initialRenderWord: row.initialRenderWord, mapId, location, offset }))
  }
  check(bindings.size === active.size, 'population bindings must cover every active executable allocation')
  const seedsByActor = new Map(seeds.map(row => [row.actor, row])),
    posesByActor = new Map(finalPoses.map(row => [row.actor, row]))
  let after: AuthorityObjectLightSnapshot
  let restoreColors: Map<AuthorityEntity, number | null> | undefined
  const objectColors = new Map<AuthorityEntity, number | null>()
  if (options.restore !== undefined) {
    check(operations.length === 0, 'restore cannot infer or replay live operations')
    const saved = _self._p_decodeCheckpoint(options.restore)
    after = _self._p_readSnapshot(saved.light, bindings, finalPoses, 2)
    restoreColors = _self._p_checkpointColors(saved.colors, after, bindings)
  } else {
    const value = draft(_self._p_view())
    value.version = 2
    const working = new Map<AuthorityEntity, OwnerBinding>(
        [..._self._p_bindings.values()].map(binding => [binding.actor, binding]),
      ),
      initialWords = new Map(seeds.map(row => [row.actor, row.initialRenderWord])),
      ownerIndexes = new Map(value.owners.map((row, index) => [_self._p_bindings.get(row.sourcePath)!.actor, index]))
    // Existing legacy bindings cannot be silently relabelled as a reference
    // epoch: the host must retire/admit them with explicit operations.
    for (const input of operations) {
      check(input && typeof input === 'object' && !types.isProxy(input), 'plain operation required')
      const kind = Object.getOwnPropertyDescriptor(input, 'kind')?.value
      check(
        [
          'admit',
          'synchronize',
          'move',
          'capture',
          'remove',
          'retire',
          'flags',
          'render',
          'mask-render',
          'offset',
          'remove-overlay-light',
          'object-color',
        ].includes(kind),
        'unknown population operation',
      )
      const raw = data(
          input,
          kind === 'synchronize' || kind === 'move'
            ? ['kind', 'actor', 'mapId', 'location', 'offset']
            : kind === 'remove-overlay-light'
              ? ['kind', 'actor', 'index', 'mapId', 'location', 'offset']
              : kind === 'object-color'
                ? ['kind', 'actor', 'beforeWord', 'beforeColor', 'word', 'color']
                : kind === 'offset'
                  ? ['kind', 'actor', 'offset']
                  : kind === 'flags'
                    ? ['kind', 'actor', 'flags', 'set']
                    : kind === 'render'
                      ? ['kind', 'actor', 'word']
                      : kind === 'mask-render'
                        ? ['kind', 'actor', 'mask']
                        : ['kind', 'actor'],
        ),
        actor = raw.actor as AuthorityEntity
      if (kind === 'admit') {
        const binding = bindings.get(actor?.sourcePath)
        check(
          binding?.actor === actor &&
            binding !== _self._p_bindings.get(binding.sourcePath) &&
            !working.has(actor) &&
            !value.owners.some(row => row.sourcePath === binding.sourcePath),
          'admit requires one genuinely new or renewed final binding after retirement',
        )
        const ref = binding.reference!
        check(
          safe(ref.incarnation) && ref.incarnation >= 1 && ref.incarnation < Number.MAX_SAFE_INTEGER,
          'bounded reference incarnation required',
        )
        value.nextIncarnation = Math.max(value.nextIncarnation, ref.incarnation + 1)
        ownerIndexes.set(actor, value.owners.length)
        value.owners.push(
          Object.freeze({
            id: ref.key,
            sourcePath: binding.sourcePath,
            seedPath: binding.seed.sourcePath,
            incarnation: ref.incarnation,
            mapId: seedsByActor.get(actor)!.mapId,
            state: createOriginalObjectLightState(binding.seed.slots, initialWords.get(actor)!),
            referenceKey: ref.key,
            referenceIncarnation: ref.incarnation,
            seedIdentity: ref.seedIdentity,
          }),
        )
        working.set(actor, binding)
        continue
      }
      const binding = working.get(actor),
        index = ownerIndexes.get(actor) ?? -1
      check(binding && index >= 0, 'operation actor is not currently admitted')
      let owner = value.owners[index]!,
        state = owner.state
      if (kind === 'remove-overlay-light') {
        check(uint(raw.index) && raw.index <= 3, 'overlay light index0..3 required')
        _self._p_removeOverlayLight(
          value,
          index,
          raw.index as ObjectLightOverlayIndex,
          name(raw.mapId),
          point(raw.location),
          point(raw.offset, true),
        )
      } else if (kind === 'synchronize' || kind === 'move') {
        const mapId = name(raw.mapId),
          location = point(raw.location),
          offset = point(raw.offset, true)
        _self._p_pose(mapId, location)
        if (kind === 'move') _self._p_moveOwner(value, index, mapId, location, offset)
        else {
          // Existing nodes keep their own pose when synchronization updates
          // fields. Only the explicit movement stage relocates them.
          check(
            owner.mapId === mapId || state.nodes.every(node => !node),
            'synchronize cannot move an existing light population between maps',
          )
          state = synchronizeOriginalObjectLights(state, location, offset, value.ambient)
          const next = Object.freeze({ ...owner, mapId, state })
          for (let slot = 0; slot < 5; slot++) {
            const old = owner.state.nodes[slot],
              node = state.nodes[slot]
            if (old && (!node || old.generation !== node.generation)) {
              const id = nodeId(owner, slot, old)
              _self._p_unlink(value, id)
              value.timers = value.timers.filter(timer => timer.nodeId !== id)
            }
            if (node && (!old || old.generation !== node.generation)) {
              const id = nodeId(next, slot, node)
              _self._p_alias(value, id)
              if (_self._p_loaded(mapId, node.location)) _self._p_insert(value, id, mapId, sector(node.location))
              if (_self._p_start(value, id, node))
                state = setOriginalObjectLightFlags(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, 4, value.ambient)
            }
          }
          value.owners[index] = Object.freeze({ ...next, state })
        }
      } else if (kind === 'offset') {
        _self._p_offsetOwner(value, index, point(raw.offset, true))
      } else if (kind === 'capture') {
        state = restoreOriginalObjectLightState({
          ...state,
          fields: state.fields.map((field, slot) => {
            const node = state.nodes[slot]
            return node
              ? { ...field, aid: node.aid, flags: node.flags, color: node.color }
              : { ...field, aid: 0xffffffff }
          }),
        })
        value.owners[index] = Object.freeze({ ...owner, state })
      } else if (kind === 'remove') {
        // Native9A90 is gated by bit31; a clear word is not permission to
        // invent cleanup merely because stale nodes are still present.
        if ((state.renderFlags & 0x80000000) !== 0) {
          for (let slot = 0; slot < 5; slot++) {
            const node = state.nodes[slot]
            if (!node) continue
            const id = nodeId(owner, slot, node)
            _self._p_unlink(value, id)
            value.timers = value.timers.filter(timer => timer.nodeId !== id)
            state = removeOriginalObjectLight(state, ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, value.ambient)
          }
          value.owners[index] = Object.freeze({
            ...owner,
            state: writeOriginalObjectLightRenderFlags(state, (state.renderFlags & 0x7fffffff) >>> 0),
          })
        }
      } else if (kind === 'retire') {
        check(
          !state.nodes.some(Boolean),
          'retirement requires the actual remove prefix; it cannot unlink nodes implicitly',
        )
        value.owners.splice(index, 1)
        working.delete(actor)
        ownerIndexes.delete(actor)
        for (const [other, ordinal] of ownerIndexes) if (ordinal > index) ownerIndexes.set(other, ordinal - 1)
      } else if (kind === 'object-color') {
        check(
          uint(raw.beforeWord) &&
            uint(raw.word) &&
            (raw.beforeColor === null || (uint(raw.beforeColor) && raw.beforeColor <= 0xffffff)) &&
            (raw.color === null || (uint(raw.color) && raw.color <= 0xffffff)),
          'canonical object color operands required',
        )
        _self._p_applyColorPrefix(value, raw as unknown as ObjectColorOperation, objectColors)
      } else if (kind === 'mask-render') {
        check(uint(raw.mask), 'unsigned render mask required')
        value.owners[index] = Object.freeze({
          ...owner,
          state: writeOriginalObjectLightRenderFlags(state, (state.renderFlags & raw.mask) >>> 0),
        })
      } else if (kind === 'render') {
        check(uint(raw.word), 'unsigned render word required')
        value.owners[index] = Object.freeze({ ...owner, state: writeOriginalObjectLightRenderFlags(state, raw.word) })
      } else {
        check(uint(raw.flags) && typeof raw.set === 'boolean', 'unsigned flag operation required')
        value.owners[index] = Object.freeze({
          ...owner,
          state: _self._p_flagState(state, raw.flags, raw.set, value.ambient),
        })
      }
    }
    check(
      working.size === bindings.size &&
        [...working].every(
          ([actor, binding]) => bindings.get(binding.sourcePath) === binding && binding.actor === actor,
        ),
      'explicit admissions/retirements do not match final active binding epochs',
    )
    after = _self._p_finish(value)
    if (_self._p_illuminationChanged(after)) {
      _self._p_invalidateColors(value, objectColors)
      after = _self._p_finish(value)
    }
  }
  // Invoke live offset readers before reserving the canonical candidate.
  const oldPoses = [
    ...new Set([..._self._p_bindings.values()].map(row => row.actor).concat(seeds.map(row => row.actor))),
  ].map(actor => ({
    actor,
    base: actor.base,
    map: actor.map,
    location: actor.base.location,
    offset: actor.base.offset,
    point: _self._p_actorPose(actor),
    displacement: _self._p_actorOffset(actor),
  }))
  const before = _self._p_world,
    render = _self._p_renderState.prepareBindings(
      [...bindings.values()].map(binding => ({
        actor: binding.actor,
        key:
          'object-light-reference:' +
          createHash('sha256')
            .update(JSON.stringify([binding.reference!.key, binding.reference!.incarnation]))
            .digest('hex'),
        initialWord: seedsByActor.get(binding.actor)!.initialRenderWord,
        mapId: posesByActor.get(binding.actor)!.mapId,
      })),
      registration,
      after.owners.map(row => ({
        actor: bindings.get(row.sourcePath)!.actor,
        word: row.state.renderFlags,
        ...(restoreColors
          ? { color: restoreColors.get(bindings.get(row.sourcePath)!.actor)! }
          : objectColors.has(bindings.get(row.sourcePath)!.actor)
            ? { color: objectColors.get(bindings.get(row.sourcePath)!.actor)! }
            : {}),
      })),
    )
  const token = {}
  _self._p_populations.set(token, {
    before,
    after,
    beforeBindings: _self._p_bindings,
    bindings,
    baselineEpoch: _self._p_epoch,
    last: _self._p_lastTimestamp,
    references,
    allocations,
    registry,
    registration,
    seeds: Object.freeze(seeds),
    finalPoses: Object.freeze(finalPoses),
    oldPoses,
    render,
    beforeReferences: _self._p_populationReferences,
    beforeRevision: _self._p_populationRevision,
    resetTimestamp: options.restore !== undefined,
    status: 'pending',
    appliedEpoch: -1,
    renderStarted: false,
    renderApplied: false,
    failure: null,
  })
  if (overlay) {
    overlay.population = token
    overlay.phase = 'sealed'
  }
  return AuthorityObjectLights._p_preparedPopulation(new WeakRef(_self), token, after !== before)
}

export function _m__p_flagState(_self: AuthorityObjectLights, 
  state: OriginalObjectLightState,
  flags: number,
  set: boolean,
  colors: OriginalObjectLightAmbient,
): OriginalObjectLightState {
  for (let slot = 0; slot < 5; slot++) {
    if (state.nodes[slot])
      state = (set ? setOriginalObjectLightFlags : clearOriginalObjectLightFlags)(
        state,
        ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!,
        flags,
        colors,
      )
    else if (state.fields[slot]!.aid !== 0xffffffff)
      state = restoreOriginalObjectLightState({
        ...state,
        fields: state.fields.map((field, index) =>
          index === slot ? { ...field, flags: (set ? field.flags | flags : field.flags & ~flags) >>> 0 } : field,
        ),
      })
  }
  return state
}

export function _m__p_moveOwner(_self: AuthorityObjectLights, 
  value: MutableWorld,
  index: number,
  mapId: string,
  pose: Point,
  displacement: Point,
  stagedColors = false,
): void {
  const original = value.owners[index]!
  const prior = _self._p_bindings.get(original.sourcePath)
  if (
    (stagedColors || selectedHasColors.call(_self._p_renderState)) &&
    (!prior ||
      !samePoint(_self._p_actorPose(prior.actor), pose) ||
      !samePoint(_self._p_actorOffset(prior.actor), displacement))
  )
    value.owners[index] = Object.freeze({
      ...original,
      state: writeOriginalObjectLightRenderFlags(original.state, (original.state.renderFlags & 0xfdffffff) >>> 0),
    })
  const row = value.owners[index]!,
    updates: { slot: OriginalObjectLightSlot; location: Point; offset: Point }[] = [],
    dirty = new Set<number>()
  for (let slot = 0; slot < 5; slot++) {
    const node = row.state.nodes[slot]
    if (!node) continue
    const id = nodeId(row, slot, node),
      oldCell = sector(node.location),
      newCell = sector(pose)
    if (row.mapId === mapId && samePoint(node.location, pose) && samePoint(node.offset, displacement)) continue
    dirty.add(slot)
    if (row.mapId === mapId && samePoint(oldCell, newCell)) {
      if (!_self._p_loaded(row.mapId, node.location) || _self._p_unlink(value, id)) {
        updates.push({ slot: ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, location: pose, offset: displacement })
        if (_self._p_loaded(row.mapId, node.location)) _self._p_insert(value, id, mapId, newCell)
      }
    } else {
      if (_self._p_loaded(mapId, pose)) _self._p_unlink(value, id)
      updates.push({ slot: ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, location: pose, offset: displacement })
      if (_self._p_loaded(row.mapId, node.location)) {
        check(
          !value.lists.some(list => list.nodes.includes(id)),
          'native cross-sector gates left an existing registration',
        )
        _self._p_insert(value, id, mapId, newCell)
      }
    }
  }
  let state = writeOriginalObjectLightPositions(row.state, updates)
  if (dirty.size)
    state = restoreOriginalObjectLightState({
      ...state,
      nodes: state.nodes.map((node, slot) =>
        node && dirty.has(slot) ? { ...node, flags: (node.flags | 0x80) >>> 0 } : node,
      ),
    })
  value.owners[index] = Object.freeze({ ...row, mapId, state })
}

export function _m__p_offsetOwner(_self: AuthorityObjectLights, value: MutableWorld, index: number, displacement: Point, stagedColors = false): void {
  const before = value.owners[index]!,
    prior = _self._p_bindings.get(before.sourcePath)
  if (
    (stagedColors || selectedHasColors.call(_self._p_renderState)) &&
    (!prior || !samePoint(_self._p_actorOffset(prior.actor), displacement))
  )
    value.owners[index] = Object.freeze({
      ...before,
      state: writeOriginalObjectLightRenderFlags(before.state, (before.state.renderFlags & 0xfdffffff) >>> 0),
    })
  const row = value.owners[index]!,
    updates: { slot: OriginalObjectLightSlot; location: Point; offset: Point }[] = [],
    dirty = new Set<number>()
  // Native DD0A0 -> DD500 -> DE4F0: loaded list update uses the node's own
  // CURRENT LOCATION, which can differ from its physical owner's LOCATION.
  for (let slot = 0; slot < 5; slot++) {
    const node = row.state.nodes[slot]
    if (!node || samePoint(node.offset, displacement)) continue
    dirty.add(slot)
    const id = nodeId(row, slot, node)
    if (!_self._p_loaded(row.mapId, node.location) || _self._p_unlink(value, id)) {
      updates.push({ slot: ORIGINAL_OBJECT_LIGHT_SLOTS[slot]!, location: node.location, offset: displacement })
      if (_self._p_loaded(row.mapId, node.location)) _self._p_insert(value, id, row.mapId, sector(node.location))
    }
  }
  let state = writeOriginalObjectLightPositions(row.state, updates)
  if (dirty.size)
    state = restoreOriginalObjectLightState({
      ...state,
      nodes: state.nodes.map((node, slot) =>
        node && dirty.has(slot) ? { ...node, flags: (node.flags | 0x80) >>> 0 } : node,
      ),
    })
  value.owners[index] = Object.freeze({ ...row, state })
}

export function _m__p_retirePopulation(_self: AuthorityObjectLights, token: object, terminal = false): void {
  const c = _self._p_populations.get(token)
  if (terminal) {
    _self._p_populations.delete(token)
    _self._p_retired.add(token)
    c?.render.discard()
    return
  }
  try {
    c?.render.discard()
  } catch (error) {
    if (c) {
      c.status = 'failed-sticky'
      c.failure = error
    }
    throw error
  }
  _self._p_populations.delete(token)
  _self._p_retired.add(token)
}

export function _m__p_populationSeedWork(_self: AuthorityObjectLights, 
  operation: AuthorityObjectLightSeedPopulationOperation,
  allowFailed = false,
): LightSeedPopulationWork {
  const binding = lightPopulationBinding(operation),
    w = binding.work
  lightPopulationCheck(
    binding.owner === _self && _self._p_populationSeedOperation === w && w.operation === operation,
    'operation belongs to another owner',
  )
  if (w.failed && !allowFailed) throw w.fault
  return w
}

export function _m__p_populationSeedMetadata(_self: AuthorityObjectLights, w: LightSeedPopulationWork): boolean {
  const c = w.candidate,
    scope = _self._p_scope
  if (
    !w.active ||
    !c ||
    !w.token ||
    !scope ||
    scope !== w.scope ||
    _self._p_disposed ||
    _self._p_populationSeedOperation !== w ||
    _self._p_epoch !== w.epoch ||
    _self._p_world !== w.world ||
    _self._p_bindings !== w.bindings
  )
    return false
  if (
    lightPopulationProxy(_self._p_populations) ||
    !lightPopulationIsMap(_self._p_populations) ||
    lightPopulationMember(_self._p_populations, 'get') !== lightPopulationMapGet ||
    lightPopulationApply(lightPopulationMapGet, _self._p_populations, [w.token]) !== c
  )
    return false
  if (
    lightPopulationData(scope, 'manager') !== w.manager ||
    lightPopulationData(c, 'references') !== w.references ||
    lightPopulationData(c, 'registry') !== w.registry ||
    lightPopulationData(c, 'allocations') !== w.allocations ||
    lightPopulationData(c, 'registration') !== w.registration ||
    lightPopulationData(c, 'seeds') !== w.seeds ||
    lightPopulationData(c, 'status') !== w.status
  )
    return false
  if (w.status === 'pending')
    return (
      lightPopulationData(c, 'before') === w.world &&
      lightPopulationData(c, 'beforeBindings') === w.bindings &&
      lightPopulationData(c, 'baselineEpoch') === w.epoch
    )
  return (
    w.phase === 'installed' &&
    lightPopulationData(c, 'after') === w.world &&
    lightPopulationData(c, 'bindings') === w.bindings &&
    lightPopulationData(c, 'appliedEpoch') === w.epoch
  )
}

export function _m__p_createPopulationSeedOperation(_self: AuthorityObjectLights, 
  token: object,
  c: PopulationCandidate,
  phase: 'before' | 'installed',
): AuthorityObjectLightSeedPopulationOperation | null {
  if (_self._p_populationSeedOperation) return null
  try {
    const scope = _self._p_scope,
      status = lightPopulationData(c, 'status'),
      seeds = lightPopulationData(c, 'seeds'),
      references = lightPopulationData(c, 'references'),
      manager = scope && lightPopulationData(scope, 'manager'),
      registry = lightPopulationData(c, 'registry'),
      allocations = lightPopulationData(c, 'allocations'),
      registration = lightPopulationData(c, 'registration')
    if (
      !scope ||
      (status !== 'pending' && status !== 'applied') ||
      (phase === 'before' && status !== 'pending') ||
      !references ||
      !manager ||
      !registry ||
      !allocations ||
      references === lightPopulationUnavailable ||
      manager === lightPopulationUnavailable ||
      registry === lightPopulationUnavailable ||
      allocations === lightPopulationUnavailable ||
      registration === lightPopulationUnavailable ||
      !lightPopulationArrayDispatch(seeds, true)
    )
      return null
    const operation = lightPopulationFreeze({}) as AuthorityObjectLightSeedPopulationOperation,
      w: LightSeedPopulationWork = {
        operation,
        token,
        candidate: c,
        scope,
        references: references as AuthorityRuntimeReferences,
        manager: manager as Manager,
        registry: registry as ReadonlyMap<string, Entity>,
        allocations: allocations as AuthorityRuntimeReferenceCandidate,
        registration: registration as StagedEntityRegistration | undefined,
        seeds: seeds as readonly ObjectLightPopulationBinding[],
        world: _self._p_world,
        bindings: _self._p_bindings,
        phase,
        status,
        epoch: _self._p_epoch,
        active: true,
        started: false,
        looping: false,
        done: false,
        nativeEntry: false,
        rowActive: false,
        genericOriginalCalled: false,
        tuple: null,
        seed: null,
        input: null,
        reader: null,
        failed: false,
        fault: undefined,
      }
    _self._p_populationSeedOperation = w
    if (!_self._p_populationSeedMetadata(w)) {
      _self._p_populationSeedOperation = null
      return null
    }
    lightPopulationApply(lightPopulationWeakSet, lightPopulationOperations, [
      operation,
      { owner: new LightPopulationWeakRef(_self), work: w },
    ])
    return operation
  } catch {
    _self._p_populationSeedOperation = null
    return null
  }
}

export function _m__p_releasePopulationSeedOperation(_self: AuthorityObjectLights, operation: AuthorityObjectLightSeedPopulationOperation): void {
  const binding = lightPopulationApply(lightPopulationWeakGet, lightPopulationOperations, [operation]) as
      | { work: LightSeedPopulationWork }
      | undefined,
    w = binding?.work
  if (!w) return
  w.active = false
  w.looping = false
  w.rowActive = false
  w.token = null
  w.candidate = null
  w.scope = null
  w.references = null
  w.manager = null
  w.registry = null
  w.allocations = null
  w.registration = undefined
  w.seeds = null
  w.world = null
  w.bindings = null
  w.tuple = null
  w.seed = null
  w.input = null
  w.reader = null
  w.fault = undefined
  if (_self._p_populationSeedOperation === w) _self._p_populationSeedOperation = null
  lightPopulationApply(lightPopulationWeakDelete, lightPopulationOperations, [operation])
}

export function _m_readSeedPopulationOperationMetadata(_self: AuthorityObjectLights, 
  operation: AuthorityObjectLightSeedPopulationOperation,
): AuthorityObjectLightSeedPopulationOperationMetadata {
  const w = _self._p_populationSeedWork(operation, true)
  lightPopulationCheck(_self._p_populationSeedMetadata(w), 'population status, epoch or identity changed')
  return lightPopulationFreeze({
    owner: _self,
    references: w.references!,
    manager: w.manager!,
    registry: w.registry!,
    allocations: w.allocations!,
    registration: w.registration,
    phase: w.phase,
    status: w.status,
    epoch: w.epoch,
    active: w.active,
    looping: w.looping,
    currentRow: w.rowActive,
    genericOriginalCalled: w.genericOriginalCalled,
    seed: w.rowActive ? w.seed : null,
    input: w.rowActive ? w.input : null,
  })
}

export function _m_isSeedPopulationOperationNative(_self: AuthorityObjectLights, operation: AuthorityObjectLightSeedPopulationOperation): boolean {
  try {
    const w = _self._p_populationSeedWork(operation)
    if (
      !_self._p_populationSeedMetadata(w) ||
      readAuthorityObjectLightSeed !== lightPopulationReader ||
      !lightPopulationArrayDispatch(w.seeds, !w.looping)
    )
      return false
    if (!w.looping) return true
    const input = w.input,
      tuple = w.tuple
    return (
      w.nativeEntry &&
      w.rowActive &&
      !!input &&
      !!tuple &&
      w.reader === lightPopulationReader &&
      lightPopulationTuple(tuple) &&
      lightPopulationData(tuple, 'seed') === w.seed &&
      lightPopulationData(tuple, 'actor') === lightPopulationData(input, 'actor') &&
      lightPopulationData(input, 'manager') === w.manager &&
      lightPopulationData(input, 'references') === w.references &&
      lightPopulationData(input, 'registry') === w.registry &&
      lightPopulationData(input, 'allocations') === w.allocations &&
      lightPopulationData(input, 'registration') === w.registration &&
      lightPopulationData(input, 'phase') === w.phase
    )
  } catch {
    return false
  }
}

export function _m_performSeedPopulationCurrentOriginalRow(_self: AuthorityObjectLights, operation: AuthorityObjectLightSeedPopulationOperation): void {
  const w = _self._p_populationSeedWork(operation)
  try {
    lightPopulationCheck(
      w.looping && w.rowActive && w.reader && w.input && w.seed && !w.genericOriginalCalled,
      'current original row is absent or already consumed',
    )
    w.genericOriginalCalled = true
    lightPopulationApply(w.reader, undefined, [w.seed, w.input])
  } catch (error) {
    if (!w.failed) {
      w.failed = true
      w.fault = error
    }
    throw error
  }
}

export function _m_performSeedPopulationLoop(_self: AuthorityObjectLights, operation: AuthorityObjectLightSeedPopulationOperation, native: boolean): void {
  const w = _self._p_populationSeedWork(operation)
  try {
    lightPopulationCheck(
      typeof native === 'boolean' && !w.started && !w.looping && w.candidate && w.seeds,
      'population loop is absent, reentrant or already consumed',
    )
    if (native)
      lightPopulationCheck(
        lightPopulationApply(lightPopulationNativeMetadata, _self, [operation]),
        'native population metadata changed before invocation',
      )
    w.started = true
    w.looping = true
    w.nativeEntry = native
    // The same original for-of acquires exactly one iterator. No caller row,
    // body or cursor is accepted, and the original input read order is kept.
    for (const tuple of w.seeds) {
      if (native)
        lightPopulationCheck(
          _self._p_populationSeedMetadata(w) &&
            lightPopulationTuple(tuple) &&
            readAuthorityObjectLightSeed === lightPopulationReader,
          'native population input metadata changed between rows',
        )
      const reader = readAuthorityObjectLightSeed,
        seed = tuple.seed,
        input: AuthorityObjectLightSeedReadContext = {
          actor: tuple.actor,
          manager: _self._p_manager,
          references: w.candidate.references,
          registry: w.candidate.registry,
          allocations: w.candidate.allocations,
          registration: w.candidate.registration,
          phase: w.phase,
        }
      w.rowActive = true
      w.genericOriginalCalled = false
      w.tuple = tuple
      w.seed = seed
      w.input = input
      w.reader = reader
      try {
        if (native) lightPopulationReviewRow(w.references!, operation)
        else lightPopulationApply(lightPopulationPerformOriginalRow, _self, [operation])
      } finally {
        w.rowActive = false
        w.tuple = null
        w.seed = null
        w.input = null
        w.reader = null
      }
      if (w.failed) throw w.fault
    }
    if (w.failed) throw w.fault
    if (native) lightPopulationCheck(_self._p_populationSeedMetadata(w), 'native population owner changed during loop')
    w.done = true
  } catch (error) {
    if (!w.failed) {
      w.failed = true
      w.fault = error
    }
    throw error
  } finally {
    w.looping = false
    w.nativeEntry = false
  }
}

export function _m__p_populationOperation(_self: AuthorityObjectLights, 
  token: object,
  operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
): void {
  const c = _self._p_populations.get(token)
  if (!c) {
    check(operation === 'discard' && (_self._p_retired.has(token) || _self._p_disposed), 'expired population participant')
    return
  }
  if (c.status === 'failed-sticky') throw c.failure
  if (operation === 'discard') {
    check(c.status !== 'applied', 'undo or publish an installed population before discard')
    _self._p_retirePopulation(token)
    return
  }
  if (c.status === 'failed-clean') {
    check(
      operation !== 'publish' && operation !== 'apply' && operation !== 'preflight',
      'population apply already failed',
    )
    return
  }
  _self._p_worldLive()
  const guard = (applied: boolean) =>
    check(
      _self._p_world === (applied ? c.after : c.before) &&
        _self._p_bindings === (applied ? c.bindings : c.beforeBindings) &&
        _self._p_epoch === (applied ? c.appliedEpoch : c.baselineEpoch),
      'population state was superseded',
    )
  const review = (phase: 'before' | 'installed') => {
    assertAuthorityRuntimeReferenceCandidate(c.allocations, c.references, _self._p_manager, c.registry, phase)
    const seedOperation = _self._p_createPopulationSeedOperation(token, c, phase)
    if (!seedOperation) {
      for (const seed of c.seeds)
        readAuthorityObjectLightSeed(seed.seed, {
          actor: seed.actor,
          manager: _self._p_manager,
          references: c.references,
          registry: c.registry,
          allocations: c.allocations,
          registration: c.registration,
          phase,
        })
      return
    }
    try {
      lightPopulationReview(c.references, seedOperation)
      const w = _self._p_populationSeedWork(seedOperation)
      lightPopulationCheck(w.started && w.done, 'population review did not execute its original loop')
    } finally {
      _self._p_releasePopulationSeedOperation(seedOperation)
    }
  }
  if (operation === 'preflight') {
    check(c.status === 'pending', 'population is not pending')
    _self._p_live()
    guard(false)
    review('before')
    c.render.preflight()
    check(
      c.oldPoses.every(
        row =>
          row.actor.base === row.base &&
          row.actor.map === row.map &&
          row.actor.base.location === row.location &&
          row.actor.base.offset === row.offset &&
          samePoint(_self._p_actorPose(row.actor), row.point) &&
          samePoint(_self._p_actorOffset(row.actor), row.displacement),
      ),
      'prepared owner pose was superseded',
    )
    return
  }
  if (operation === 'apply') {
    check(c.status === 'pending', 'population is not pending')
    guard(false)
    try {
      review('installed')
      check(_self._p_manager.entities === c.registry, 'final registration must install before population')
      for (const binding of c.bindings.values()) {
        binding.lease ??= _self._p_manager.captureEntityAllocation(binding.entity)
        _self._p_guard(binding)
      }
      check(
        c.finalPoses.every(
          row =>
            row.actor.map.id === row.mapId &&
            samePoint(_self._p_actorPose(row.actor), row.location) &&
            samePoint(_self._p_actorOffset(row.actor), row.offset),
        ),
        'final physical owner poses must install before population',
      )
      c.renderStarted = true
      c.render.apply()
      c.renderApplied = true
      _self._p_world = c.after
      _self._p_bindings = c.bindings
      _self._p_populationReferences = new WeakRef(c.references)
      _self._p_populationRevision = c.references.allocationRevision()
      _self._p_epoch++
      c.appliedEpoch = _self._p_epoch
      c.status = 'applied'
      if (c.resetTimestamp) _self._p_lastTimestamp = null
      _self._p_expire(token)
      return
    } catch (error) {
      const failures: unknown[] = [error]
      let undone = !c.renderStarted
      if (c.renderStarted)
        try {
          c.render.preflightRollback()
          c.render.rollback()
          undone = true
        } catch (cleanup) {
          failures.push(cleanup)
        }
      if (undone && c.status === 'applied') {
        _self._p_world = c.before
        _self._p_bindings = c.beforeBindings
        _self._p_populationReferences = c.beforeReferences
        _self._p_populationRevision = c.beforeRevision
        _self._p_lastTimestamp = c.last
        _self._p_epoch++
      }
      try {
        c.render.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
      c.failure =
        failures.length === 1 ? error : new AggregateError(failures, 'Population apply and canonical cleanup failed')
      c.status = failures.length === 1 ? 'failed-clean' : 'failed-sticky'
      throw c.failure
    }
  }
  if (c.status === 'pending') {
    check(operation !== 'publish', 'publication requires installed population')
    if (operation === 'rollback') _self._p_retirePopulation(token)
    return
  }
  const reviewInstalled = () => {
    guard(true)
    review('installed')
    check(
      c.references.allocationRevision() === _self._p_populationRevision,
      'installed reference population was superseded',
    )
    c.render.preflightRollback()
  }
  if (operation === 'publish') {
    // Publication is terminal even when an observer/review reports failure.
    // Release every candidate closure; root's commit remains committed.
    const failures: unknown[] = []
    // Common registration may already be irreversibly published. Its
    // reversible candidate/seed proof is no longer consumable; apply already
    // authenticated it. Review live leases/activation and canonical words.
    try {
      _self._p_live()
      guard(true)
      c.render.preflightRollback()
      c.render.publish()
    } catch (error) {
      failures.push(error)
    }
    try {
      _self._p_retirePopulation(token, true)
    } catch (error) {
      failures.push(error)
    }
    if (failures.length === 1) throw failures[0]
    if (failures.length > 1) throw new AggregateError(failures, 'Population publication and release failed')
    return
  }
  try {
    reviewInstalled()
  } catch (error) {
    c.status = 'failed-sticky'
    c.failure = error
    throw error
  }
  if (operation === 'rollback') {
    try {
      c.render.rollback()
      _self._p_world = c.before
      _self._p_bindings = c.beforeBindings
      _self._p_populationReferences = c.beforeReferences
      _self._p_populationRevision = c.beforeRevision
      _self._p_lastTimestamp = c.last
      _self._p_epoch++
      _self._p_retirePopulation(token)
      _self._p_expire()
    } catch (error) {
      c.status = 'failed-sticky'
      c.failure = error
      throw error
    }
  }
}

export function _m_readPointLight(_self: AuthorityObjectLights, 
  mapId: string,
  at: OriginalSpellLocation,
  offset: readonly [number, number],
  geometry: OriginalSpellGeometryContext,
  exterior: 0 | 1,
  draft?: ScriptTransactionDraft,
): Readonly<{ rgb: number; sectors: number; sampled: number; revision: number }> | null {
  _self._p_worldLive()
  check(
    _self._p_maps.has(mapId) && (exterior === 0 || exterior === 1),
    'actual light map and exterior selector required',
  )
  if (draft !== undefined) {
    _self._p_overlayScope(draft, true)
    const work = _self._p_overlayDrafts.get(draft)
    check(
      !work || work.operations.every(op => op.kind === 'object-color'),
      'point query needs its pending light-operation frame before sampling',
    )
  }
  _self._p_live()
  const world = _self._p_world,
    epoch = _self._p_epoch,
    query = originalPointLightQuery(at, offset, geometry)
  if (!query) return null
  const firstX = Math.floor(query.firstX / 64),
    lastX = Math.floor(query.lastX / 64),
    firstY = Math.floor(query.firstY / 64),
    lastY = Math.floor(query.lastY / 64)
  check((lastX - firstX + 1) * (lastY - firstY + 1) <= 4096, 'point query sector bound exceeded')
  const nodes = new Map<string, OriginalObjectLightNode>()
  for (const owner of world.owners)
    if (owner.mapId === mapId)
      for (let slot = 0; slot < 5; slot++) {
        const node = owner.state.nodes[slot]
        if (node) nodes.set(nodeId(owner, slot, node), node)
      }
  for (const row of world.statics) if (row.mapId === mapId) nodes.set(row.id, row)
  //4D02E0 prepends each ascending y/x sector; visit descending native y/x.
  // Stored list coordinates are runtime axes, transposed once.
  const lists = world.lists
    .filter(
      row =>
        row.mapId === mapId &&
        row.sector[1] >= firstX &&
        row.sector[1] <= lastX &&
        row.sector[0] >= firstY &&
        row.sector[0] <= lastY,
    )
    .sort((a, b) => b.sector[0] - a.sector[0] || b.sector[1] - a.sector[1])
  let rgb = exterior ? world.ambient.outdoor : world.ambient.indoor,
    sampled = 0
  for (const list of lists)
    for (const id of list.nodes) {
      const node = nodes.get(id)
      check(node, 'registered native point light node missing')
      if (node.flags & 1) continue
      const position = originalSpellLocationXY({ low: node.location[1], high: node.location[0] }, geometry)
      if (
        position.x < -0x80000000n ||
        position.x > 0x7fffffffn ||
        position.y < -0x80000000n ||
        position.y > 0x7fffffffn
      )
        continue
      const art = _self._p_sourceContent().art(node.aid),
        left = (Number(position.x) + node.offset[0] + 40 - art.hotspot[0]) | 0,
        top = (Number(position.y) + node.offset[1] + 20 - art.hotspot[1]) | 0
      if (
        query.x < left ||
        query.y < top ||
        query.x >= ((left + art.width) | 0) ||
        query.y >= ((top + art.height) | 0)
      )
        continue
      const x = (query.x - left) | 0,
        y = (query.y - top) | 0,
        pixel = art.pixel(art.visual.flipped === true ? art.width - x - 1 : x, y)
      if (pixel === null) continue
      check(
        !(node.flags & 8) || node.color === world.ambient.indoor,
        'stale indoor-follow palette requires its native refresh transaction',
      )
      check(
        node.flags & 8 || !(node.flags & 0x10) || node.color === world.ambient.outdoor,
        'stale outdoor-follow palette requires its native refresh transaction',
      )
      rgb = originalPointLightContribution(rgb, pixel, node.color, (node.flags & 2) !== 0)
      sampled++
    }
  const close = () => {
    _self._p_metadataLive()
    check(_self._p_world === world && _self._p_epoch === epoch, 'point light world changed during the read')
  }
  close()
  if (draft !== undefined) draft.enlist({ preflightApply: close, apply() {}, rollback() {} })
  return Object.freeze({ rgb, sectors: lists.length, sampled, revision: epoch })
}

export function _m_diagnosticStateFingerprint(_self: AuthorityObjectLights): string {
  check(!_self._p_disposed && _self._p_scope && lightDiagnosticGlobals(), 'live callback-free light diagnostics required')
  const world = _self._p_world,
    bindings = _self._p_bindings,
    last = _self._p_lastTimestamp,
    digest = lightDiagnosticHash('sha256')
      .update(lightDiagnosticJson(['object-light-storage-v1', world, last]))
      .digest('hex')
  check(
    _self._p_world === world && _self._p_bindings === bindings && _self._p_lastTimestamp === last && !_self._p_disposed,
    'lights changed during diagnostics',
  )
  return digest
}

export function _m_snapshot(_self: AuthorityObjectLights): AuthorityObjectLightCheckpoint {
  _self._p_live()
  const view = _self._p_view()
  const objectColors = Object.freeze(
    view.owners.map(row =>
      Object.freeze({
        sourcePath: row.sourcePath,
        color: selectedColorRead.call(_self._p_renderState, _self._p_bindings.get(row.sourcePath)!.actor),
      }),
    ),
  )
  const memo = _self._p_checkpointMemo.get(view)
  if (memo && objectColors.every((row, index) => row.color === memo.objectColors[index]!.color)) return memo
  const value = Object.freeze({ ...view, version: 3 as const, storageVersion: view.version, objectColors })
  _self._p_checkpointMemo.set(view, value)
  return value
}

export function _m__p_decodeCheckpoint(_self: AuthorityObjectLights, input: unknown): { light: Record<string, unknown>; colors: Map<string, number | null> } {
  const raw = data(input, [
    'format',
    'version',
    'storageVersion',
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
    'objectColors',
  ])
  check(
    raw.version === 3 && (raw.storageVersion === 1 || raw.storageVersion === 2),
    'object-color checkpoint version differs',
  )
  const colors = new Map<string, number | null>()
  for (const value of array(raw.objectColors, MAX_OWNERS)) {
    const row = data(value, ['sourcePath', 'color']),
      path = name(row.sourcePath)
    check(
      !colors.has(path) && (row.color === null || (uint(row.color) && row.color <= 0xffffff)),
      'unique saved RGB24 color allocation required',
    )
    colors.set(path, row.color as number | null)
  }
  const { storageVersion, objectColors: _colors, ...light } = raw
  return { light: { ...light, version: storageVersion }, colors }
}

export function _m__p_checkpointColors(_self: AuthorityObjectLights, 
  saved: Map<string, number | null>,
  after: AuthorityObjectLightSnapshot,
  bindings: Map<string, OwnerBinding>,
): Map<AuthorityEntity, number | null> {
  check(saved.size === after.owners.length, 'checkpoint color roster differs')
  const result = new Map<AuthorityEntity, number | null>()
  for (const row of after.owners) {
    check(saved.has(row.sourcePath), 'checkpoint omitted an object color')
    result.set(bindings.get(row.sourcePath)!.actor, saved.get(row.sourcePath)!)
  }
  return result
}
