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
  copyCurrentWorld,
  damageRoutes,
  descriptorEqual,
  fail,
  namespace,
  occupiedWords,
  owners,
  sourceLights,
  sourcePath,
  weakValue,
  wordInvalidation,
  type Actor,
  type AuthorityEyeCandyPublicationContext,
  type CurrentAllocation,
  type CurrentDraft,
  type CurrentWords,
  type CurrentWorld,
  type NativeDamageRestoreRows,
  type OriginalOverlayCurrentWords,
  type OriginalOverlayCurrentWordsOptions,
} from './support'
import {
  assertSourceSceneryTargetsExcluded as _tailAssertSourceSceneryTargetsExcluded,
} from '../AuthorityEyeCandyPool'

export function _p_captureActor(_self: AuthorityEyeCandyPool, id: string, entity: AuthorityEntity): Actor {
  const options = _self._p_options
  if (!options) fail('pool ended during actor capture')
  const manager = options.map.entityManager
  if (!(manager instanceof Manager)) fail('actual source Manager required')
  const world = new WeakRef(options.map),
    factory = new WeakRef(manager),
    pool = new WeakRef(_self)

  if (
    !id ||
    _self._p_actors.has(id) ||
    !(entity instanceof Entity) ||
    entity.manager !== manager ||
    !entity.critter ||
    !sameAuthorityWorld(options.map, entity.map) ||
    (entity.id !== '0' && entity.sourcePath !== id) ||
    (entity.id === '0' && id !== '0')
  )
    fail('actor allocation or public identity is unavailable')
  const lease = manager.captureEntityAllocation(entity),
    actor = new WeakRef(entity),
    base = new WeakRef(entity.base),
    critter = new WeakRef(entity.critter),
    canonical = manager.prototypes.get(String(entity.base.prototype)),
    runtimeId = entity.id,
    source = entity.sourcePath,
    type = entity.base.type,
    prototypeId = entity.base.prototype,
    alias = weakValue(entity.prototype),
    basePrototype = weakValue(Reflect.get(entity.base, '_prototype')),
    critterPrototype = weakValue(Reflect.get(entity.critter, '_prototype'))
  if (!canonical || !['Pc', 'Npc'].includes(type)) fail('canonical actor prototype is unavailable')
  const prototype = new WeakRef(canonical),
    sourceContent = _self._p_originalEmptyOverlays,
    sourceCatalog = sourceContent ? new WeakRef(sourceContent) : null,
    initialOverlayOwner = sourceContent ? sourceContent.owner(source) : null,
    initialMap = new WeakRef(entity.map),
    registry = weakValue(manager.entities),
    prototypeRegistry = weakValue(manager.prototypes),
    worldScope = weakValue(options.map.authorityWorld),
    worldMaps = weakValue(options.map.authorityWorld?.maps),
    mapId = authorityMapId(entity.map)
  if (sourceContent) {
    if (
      !initialOverlayOwner ||
      initialOverlayOwner.mapId !== mapId ||
      (entity.prototype !== undefined && entity.prototype !== canonical) ||
      (runtimeId === '0'
        ? initialOverlayOwner.kind !== 'controlled-prototype'
        : initialOverlayOwner.kind !== 'source')
    )
      fail('exact initial source overlay owner is unavailable')
    assertOriginalObjectLightOwnerSource(initialOverlayOwner, entity, manager)
    const words = initialOverlayOwner.overlays.words
    if (
      words.fore.length !== 7 ||
      words.back.length !== 7 ||
      words.underlay.length !== 4 ||
      ![...words.fore, ...words.back, ...words.underlay].every(word => word === 0xffffffff)
    )
      fail('initial source overlay words are not explicitly empty')
  }
  const validate = () => {
    const owner = pool.deref(),
      map = world.deref(),
      manager = factory.deref(),
      current = actor.deref(),
      b = base.deref(),
      c = critter.deref()
    if (
      !owner ||
      !owners.has(owner) ||
      !map ||
      !manager ||
      !current ||
      !b ||
      !c ||
      map.entityManager !== manager ||
      current.manager !== manager ||
      !lease.isCurrent() ||
      current.id !== runtimeId ||
      current.sourcePath !== source ||
      current.base !== b ||
      current.critter !== c ||
      current.prototype !== alias() ||
      b.type !== type ||
      b.prototype !== prototypeId ||
      manager.prototypes.get(String(prototypeId)) !== prototype.deref() ||
      Reflect.get(b, '_prototype') !== basePrototype() ||
      Reflect.get(c, '_prototype') !== critterPrototype() ||
      !sameAuthorityWorld(map, current.map)
    )
      fail('actor allocation was retired')
    if (initialOverlayOwner) {
      const content = owner._p_originalEmptyOverlays,
        sourceMap = initialMap.deref()
      const geometry =
        runtimeId === '0' && owner._p_currentOptions
          ? readAuthorityOriginalPcAidMap(owner._p_currentOptions.currentAid, current)
          : sourceMap
      if (
        !content ||
        content !== sourceCatalog?.deref() ||
        content.owner(source) !== initialOverlayOwner ||
        manager.entities !== (owner._p_currentRegistry?.() ?? registry()) ||
        manager.prototypes !== prototypeRegistry() ||
        current.map !== geometry ||
        current.map.entityManager !== manager ||
        !authorityMapId(current.map) ||
        map.authorityWorld !== worldScope() ||
        map.authorityWorld?.maps !== worldMaps() ||
        !mapId ||
        !sourceMap ||
        authorityMapId(sourceMap) !== mapId ||
        (map.authorityWorld &&
          (map.authorityWorld.maps.get(mapId) !== sourceMap ||
            map.authorityWorld.maps.get(current.map.id!) !== current.map))
      )
        fail('initial source overlay binding was retired')
      assertOriginalObjectLightContent(content)
      assertOriginalObjectLightOwnerSource(initialOverlayOwner, current, manager)
    }
    return current
  }
  _self._p_actors.set(
    id,
    Object.freeze({ id, entity: actor, incarnation: randomBytes(16).toString('hex'), initialOverlayOwner, validate }),
  )
  return _self._p_actors.get(id)!
}

export function _p_definition(_self: AuthorityEyeCandyPool, scope: EyeCandyNamespace, id: number): ScriptEyeCandyDefinition {
  const content = _self._p_content(scope),
    definition =
      scope === 'script'
        ? (content as OriginalScriptEyeCandyContent).definition(id)
        : id === 902
          ? (content as OriginalSpellEyeCandyContent).definition(150, 2)
          : id === 1136
            ? (content as OriginalSpellEyeCandyContent).definition(189, 2)
            : null
  if (!definition) fail(`effect ${id} has no admitted ${scope} source catalog`)
  return definition
}

export function assertBindings(_self: AuthorityEyeCandyPool, 
  map: AuthorityMap,
  actors: readonly { readonly id: string; readonly entity: AuthorityEntity }[],
): void {
  if (_self._p_currentOptions) {
    _self._p_reviewCurrent()
    _self._p_checkCurrentFlags(_self._p_currentWorld!)
  }
  if (_self._p_live().map !== map) fail('pool belongs to another map')
  for (const { id, entity } of actors)
    if (_self._p_actors.get(id)?.validate() !== entity) fail('pool actor belongs to another allocation')
}

export function assertSourceSceneryTargetsExcluded(_self: AuthorityEyeCandyPool, map: AuthorityMap, expected: OriginalOverlayCurrentWordsOptions): void {
  const current = _self._p_currentOptions
  if (
    _self._p_live().map !== map ||
    !current ||
    !_self._p_originalEmptyOverlays ||
    current.profile !== expected.profile ||
    current.maps !== expected.maps ||
    current.currentAid !== expected.currentAid ||
    current.resources !== expected.resources ||
    current.scripts !== expected.scripts ||
    current.lights !== expected.lights
  )
    fail('Scenery exclusion requires the same retained Source effect policy')
  assertOriginalObjectLightContent(_self._p_originalEmptyOverlays)
  for (const actor of _self._p_actors.values())
    if (!['Pc', 'Npc'].includes(actor.validate().base.type))
      fail('Scenery exclusion requires a closed critter effect target set')
}

export function _p_ownedNativeDamage(_self: AuthorityEyeCandyPool, 
  actor: Actor,
  play: Readonly<{
    nativeDamage?: Readonly<{ definitionId: number }> | null
    effectId: string
    fore: number
    back: number
    catalogIdentity: string
    definitionIdentity: string
  }>,
  prefix: 'before' | 'current' | 'restore' = 'current',
): boolean {
  if (!play.nativeDamage) return false
  const binding = _self._p_nativeDamage,
    world = binding?.world.deref(),
    definition = binding?.content.definition(play.nativeDamage.definitionId)
  if (
    !binding ||
    !world ||
    !definition ||
    play.back !== -1 ||
    play.catalogIdentity !== binding.content.identity ||
    play.definitionIdentity !== definition.identity
  )
    fail('native actor effect lost its actual content owner')
  damageRoutes().assertAuthorityOriginalDamageOverlayActor(
    world,
    _self,
    binding.grant,
    actor.validate(),
    play.effectId,
    play.nativeDamage.definitionId,
    play.fore,
    prefix,
  )
  return true
}

export function assertSourceActorNoActiveEffects(_self: AuthorityEyeCandyPool, 
  map: AuthorityMap,
  expected: OriginalOverlayCurrentWordsOptions,
  actor: AuthorityEntity,
): void {
  void _self._p_currentWorld
  _tailAssertSourceSceneryTargetsExcluded.call(_self, map, expected)
  _self._p_reviewCurrent()
  if (_self._p_contents.has('script') || _self._p_currentRestore)
    fail('standing defender rotation requires unreserved Source FX policy')
  const worlds = [_self._p_currentWorld!, ...(_self._p_currentPending ? [_self._p_currentPending.after] : [])],
    selected = [..._self._p_actors.values()].filter(row => row.validate() === actor)
  if (selected.length !== 1) fail('standing defender must be the actual registered Source FX actor')
  const target = selected[0]!
  _self._p_checkCurrentFlags(_self._p_currentWorld!)
  for (const world of worlds) {
    const row = world.rows.get(target),
      plays = world.allocations.filter(play => play.actor === target)
    if (
      !row ||
      [...row.back, ...row.underlay].some(word => word !== EMPTY_WORD) ||
      row.backOwners.some(owner => owner !== null) ||
      row.foreOwners.some(
        (owner, index) =>
          owner !== null &&
          (row.fore[index] === EMPTY_WORD || !plays.some(play => play.fore === index && play.effectId === owner)),
      ) ||
      plays.some(
        play => !_self._p_ownedNativeDamage(target, play, world === _self._p_currentPending?.before ? 'before' : 'current'),
      ) ||
      row.fore.some(
        (word, index) =>
          word !== EMPTY_WORD && !plays.some(play => play.fore === index && row.foreOwners[index] === play.effectId),
      )
    )
      fail('standing defender rotation reached active Source FX without its native damage owner')
  }
  if (
    [..._self._p_reservations.values()].some(row => row.actor === target) ||
    [..._self._p_active.values()].some(row => row.actor === target)
  )
    fail('standing defender rotation reached an active FX reservation')
}

export function assertSourceActorRestoreNoActiveEffects(_self: AuthorityEyeCandyPool, input: unknown, actor: AuthorityEntity): void {
  _self._p_live()
  _self._p_reviewCurrent()
  const selected = [..._self._p_actors.values()].filter(row => row.validate() === actor)
  if (selected.length !== 1) fail('standing defender restore requires actual Source FX actor')
  const image = readOriginalOverlayCurrentWordSnapshot(
      input,
      _self._p_content('spell') as OriginalSpellEyeCandyContent,
      _self._p_originalEmptyOverlays!,
      _self._p_nativeDamage?.content,
    ),
    id = selected[0]!.id,
    row = image.actors.find(row => row.id === id)
  const plays = image.continuations.filter(play => play.actorId === id)
  if (
    !row ||
    [...row.back, ...row.underlay].some(word => word !== EMPTY_WORD) ||
    row.backOwners.some(owner => owner !== null) ||
    row.foreOwners.some(
      (owner, index) =>
        owner !== null &&
        (row.fore[index] === EMPTY_WORD || !plays.some(play => play.fore === index && play.effectId === owner)),
    ) ||
    plays.some(play => !_self._p_ownedNativeDamage(selected[0]!, play, 'restore')) ||
    row.fore.some(
      (word, index) =>
        word !== EMPTY_WORD && !plays.some(play => play.fore === index && row.foreOwners[index] === play.effectId),
    )
  )
    fail('standing defender restore reached active Source FX without its native damage owner')
}

export function assertSourceActorPoseEffects(_self: AuthorityEyeCandyPool, 
  map: AuthorityMap,
  expected: OriginalOverlayCurrentWordsOptions,
  actor: AuthorityEntity,
): void {
  _tailAssertSourceSceneryTargetsExcluded.call(_self, map, expected)
  _self._p_reviewCurrent()
  if (_self._p_contents.has('script') || _self._p_currentRestore) fail('body pose requires unreserved Source effects')
  const selected = [..._self._p_actors.values()].filter(row => row.validate() === actor)
  if (selected.length !== 1) fail('body pose requires its actual registered Source actor')
  _self._p_checkCurrentFlags(_self._p_currentWorld!)
  for (const world of [_self._p_currentWorld!, ...(_self._p_currentPending ? [_self._p_currentPending.after] : [])])
    _self._p_presentationEffects(
      _self._p_currentImage(world),
      actor,
      world === _self._p_currentPending?.before ? 'before' : 'current',
    )
  if (
    [..._self._p_reservations.values()].some(row => row.actor === selected[0]) ||
    [..._self._p_active.values()].some(row => row.actor === selected[0])
  )
    fail('body pose reached an active FX reservation')
}

export function _p_presentationEffects(_self: AuthorityEyeCandyPool, 
  image: OriginalOverlayCurrentWordSnapshot,
  actor: AuthorityEntity,
  prefix: 'before' | 'current' | 'restore',
): void {
  const selected = [..._self._p_actors.values()].filter(row => row.validate() === actor)
  if (selected.length !== 1 || !image.actors.some(row => row.id === selected[0]!.id))
    fail('body presentation requires its actual registered Source actor')
  for (const play of image.continuations.filter(row => row.actorId === selected[0]!.id)) {
    if (play.nativeDamage) {
      _self._p_ownedNativeDamage(selected[0]!, play, prefix)
      continue
    }
    const spell = play.nativeSpell ? 189 : 150,
      content = _self._p_content('spell') as OriginalSpellEyeCandyContent,
      definition = content.definition(spell, 2)
    if (!definition || play.catalogIdentity !== content.identity || play.definitionIdentity !== definition.identity)
      fail('body spell effect lost its genuine content')
  }
}

export function _p_damageScope(_self: AuthorityEyeCandyPool, world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
  const binding = _self._p_nativeDamage
  if (!binding || binding.world.deref() !== world || binding.grant !== grant)
    fail('actual native damage binding required')
  const claim = damageRoutes().readAuthorityOriginalDamageOverlayClaim(world, _self, grant, draft),
    actor = [..._self._p_actors.values()].find(row => row.entity.deref() === claim.actor)
  if (!actor || actor.validate() !== claim.actor || binding.content !== claim.content)
    fail('native damage claim belongs to another actor/content')
  _self._p_reviewCurrent()
  const work = _self._p_currentWork(draft)
  damageRoutes().readAuthorityOriginalDamageOverlayClaim(world, _self, grant, draft)
  return { claim, actor, work, content: binding.content }
}

export function nativeDamageMetadata(_self: AuthorityEyeCandyPool, 
  world: AuthorityOriginalSpellWorld,
  grant: object,
  word: number,
  draft: ScriptTransactionDraft,
): OriginalEyeCandyArtMetadata | null {
  const { content } = _self._p_damageScope(world, grant, draft)
  return (
    readOriginalDamageEyeCandyArtMetadata(content, word) ??
    readOriginalSpellEyeCandyArtMetadata(_self._p_content('spell'), word)
  )
}

export function assertNativeDamageRestore(_self: AuthorityEyeCandyPool, 
  world: AuthorityOriginalSpellWorld,
  grant: object,
  rows: readonly {
    readonly actor: AuthorityEntity
    readonly effectId: string
    readonly definitionId: number
    readonly foreIndex: number
    readonly started: boolean
  }[],
): void {
  const binding = _self._p_nativeDamage
  if (!binding || binding.world.deref() !== world || binding.grant !== grant)
    fail('actual native damage restore binding required')
  damageRoutes().assertAuthorityOriginalDamageOverlayBinding(world, _self, grant, binding.content)
  if (_self._p_currentRestore || _self._p_currentPending) fail('publish native overlay restoration before native goals')
  _self._p_live()
  _self._p_reviewCurrent()
  const state = _self._p_currentWorld!
  for (const row of rows) {
    const play = state.allocations.find(play => play.effectId === row.effectId)
    // Native callbacks re-read their slot, which may have been cleared or
    // reused. A started goal need not still own visible presentation.
    if (!play) continue
    const words = state.rows.get(play.actor)
    if (
      play.actor.validate() !== row.actor ||
      play.nativeDamage?.definitionId !== row.definitionId ||
      play.catalogIdentity !== binding.content.identity ||
      play.fore !== row.foreIndex ||
      words?.foreOwners[row.foreIndex] !== row.effectId
    )
      fail('native damage restored play differs')
  }
  for (const play of state.allocations)
    if (play.nativeDamage && !rows.some(row => row.effectId === play.effectId))
      fail('native damage presentation retains an orphan restored play')
}

export function _p_damageRestoreImage(_self: AuthorityEyeCandyPool, saved: OriginalOverlayCurrentWordSnapshot, rows: NativeDamageRestoreRows | null): void {
  if (!rows) return
  for (const play of saved.continuations)
    if (play.nativeDamage) {
      const row = rows.find(row => row.effectId === play.effectId),
        art = row && decodeOriginalEyeCandyArtId(row.artWord)
      if (
        !row ||
        !row.started ||
        row.actor !== _self._p_actors.get(play.actorId)?.validate() ||
        row.definitionId !== play.nativeDamage.definitionId ||
        row.foreIndex !== play.fore ||
        art?.rotation !== play.rotation ||
        art?.scale !== play.nativeScaleCode
      )
        fail('native overlay image differs from actual restored damage goals')
    }
}

export function nativeDamageWriteFore(_self: AuthorityEyeCandyPool, 
  world: AuthorityOriginalSpellWorld,
  grant: object,
  index: number,
  word: number,
  draft: ScriptTransactionDraft,
): void {
  const { claim, actor, work, content } = _self._p_damageScope(world, grant, draft)
  if (
    claim.operation !== 'write' ||
    claim.index !== index ||
    claim.word !== word ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= 7
  )
    fail('actual native write claim required')
  const row = work.after.rows.get(actor)!
  if (word !== EMPTY_WORD && claim.begin) {
    const definition = content.definition(claim.definitionId),
      art = decodeOriginalEyeCandyArtId(word)
    if (
      !definition ||
      work.after.allocations.some(value => value.effectId === claim.effectId) ||
      work.after.allocations.length >= 512 ||
      work.after.sequence >= Number.MAX_SAFE_INTEGER
    )
      fail('native play identity/capacity required')
    const play: CurrentAllocation = {
      actor,
      fore: index,
      back: -1,
      interval: Math.floor(1000 / definition.fps),
      frameCount: definition.frameCount,
      nextMs: 0,
      effectId: claim.effectId,
      playSequence: ++work.after.sequence,
      beginAnimationMs: work.after.animationMs,
      rotation: art.rotation,
      nativeScaleCode: art.scale,
      catalogIdentity: content.identity,
      definitionIdentity: definition.identity,
      nativeDamage: Object.freeze({ definitionId: claim.definitionId }),
    }
    work.after.allocations.push(play)
    row.foreOwners[index] = play.effectId
  }
  _self._p_currentSetter(work, actor, 6, index, word, draft)
  work.after.allocations = work.after.allocations.filter(
    play =>
      !play.nativeDamage ||
      [...work.after.rows.values()].some(
        words => words.foreOwners.includes(play.effectId) || words.backOwners.includes(play.effectId),
      ),
  )
  damageRoutes().readAuthorityOriginalDamageOverlayClaim(world, _self, grant, draft)
  _self._p_reviewCurrent()
}

export function _p_initializeCurrentWords(_self: AuthorityEyeCandyPool, options: OriginalOverlayCurrentWordsOptions): void {
  const world = _self._p_live(),
    content = _self._p_originalEmptyOverlays,
    manager = world.map.entityManager,
    player = _self._p_actors.get('0')?.validate(),
    target = _self._p_actors.get(sourcePath)?.validate()
  if (
    options.profile !== 'selected-source-salve-current-words-v1' ||
    !(manager instanceof Manager) ||
    !content ||
    _self._p_actors.size !== 2 ||
    !player ||
    !target ||
    player.base.prototype !== 16086 ||
    target.base.prototype !== 17190 ||
    !(options.currentAid instanceof AuthorityOriginalCurrentAid) ||
    !(options.resources instanceof AuthorityResources) ||
    !(options.scripts instanceof AuthorityScripts) ||
    !(options.lights instanceof AuthorityObjectLights) ||
    !world.map.authorityWorld ||
    readAuthorityScriptsBindingMap(options.scripts, player) !== world.map
  )
    fail('exact selected source current-word world required')
  assertAuthorityOriginalCurrentAid(options.currentAid, options.resources)
  const prefix = readAuthorityResourceRevision(options.resources)
  sourceLights.call(options.lights, content, manager, options.maps, player, options.scripts, [player, target])
  const rows = new Map<Actor, CurrentWords>()
  for (const actor of _self._p_actors.values()) {
    const entity = actor.validate(),
      owner = actor.initialOverlayOwner!,
      flags = entity.base.flags
    if (
      !(flags instanceof Flags) ||
      !(flags._set instanceof Set) ||
      readAuthorityResourceActor(options.resources, entity).profile !==
        (entity === player ? 'original-pc64' : 'original-npc82-68')
    )
      fail('genuine source resource/flag storage required')
    // The AID owner authenticates the exact own UniqueNpc MOB separately from
    // its Critter PRO. A copied visual/Resource DTO cannot supply this read.
    readAuthorityOriginalCurrentAid(options.currentAid, entity)
    const row: CurrentWords = {
      fore: [...owner.overlays.words.fore],
      back: [...owner.overlays.words.back],
      underlay: [...owner.overlays.words.underlay],
      foreOwners: Array(7).fill(null),
      backOwners: Array(7).fill(null),
    }
    const occupied = occupiedWords(row)
    if (
      Set.prototype.has.call(flags._set, 'HasOverlays') !== occupied[0] ||
      Set.prototype.has.call(flags._set, 'HasUnderlays') !== occupied[1]
    )
      fail('source overlay flag/storage mismatch')
    const baseFlags = Object.getOwnPropertyDescriptor(entity.base, 'flags'),
      storageDescriptor = Object.getOwnPropertyDescriptor(flags, '_set')
    if (
      !baseFlags ||
      !Object.hasOwn(baseFlags, 'value') ||
      baseFlags.value !== flags ||
      !storageDescriptor ||
      !Object.hasOwn(storageDescriptor, 'value') ||
      storageDescriptor.value !== flags._set
    )
      fail('source own flag storage required')
    _self._p_currentFlags.set(actor, { base: entity.base, baseFlags, flags, storage: flags._set, storageDescriptor })
    rows.set(actor, row)
    _self._p_currentIncarnations.set(actor, actor.incarnation)
  }
  assertAuthorityOriginalCurrentAid(options.currentAid, options.resources)
  if (readAuthorityResourceRevision(options.resources) !== prefix)
    fail('resource provider changed current-word admission')
  _self._p_currentOptions = Object.freeze({ ...options })
  _self._p_currentWorld = { rows, allocations: [], animationMs: 0, fractionMs: 0, sequence: 0 }
  _self._p_reviewCurrent()
}

export function _p_appendNativeDamageActor(_self: AuthorityEyeCandyPool, 
  world: AuthorityOriginalSpellWorld,
  grant: object,
  content: OriginalAnimEyeCandyContent,
): void {
  const admitted = damageRoutes().readAuthorityOriginalNativeDamageActorEnrollment(world, _self, grant, content),
    options = _self._p_reviewCurrent(),
    entity = admitted.actor
  if (_self._p_actors.has(entity.sourcePath)) fail('Native damage actor is already registered')
  if (
    admitted.currentAid !== options.currentAid ||
    admitted.lights !== options.lights ||
    admitted.resources !== options.resources ||
    admitted.scripts !== options.scripts ||
    admitted.maps !== options.maps
  )
    fail('Native damage actor services differ')
  const before = _self._p_currentWorld!,
    actor = _self._p_captureActor(entity.sourcePath, entity)
  try {
    sourceLights.call(
      options.lights,
      _self._p_originalEmptyOverlays!,
      _self._p_live().map.entityManager as unknown as Manager,
      options.maps,
      _self._p_actors.get('0')!.validate(),
      options.scripts,
      [entity],
    )
    const owner = actor.initialOverlayOwner!,
      flags = entity.base.flags
    if (
      owner.type !== 'Npc' ||
      owner.kind !== 'source' ||
      !(flags instanceof Flags) ||
      !(flags._set instanceof Set) ||
      readAuthorityResourceActor(options.resources, entity).profile !== admitted.resourceProfile
    )
      fail('Native damage actor Source/resource profile differs')
    readAuthorityOriginalCurrentAid(options.currentAid, entity)
    readAuthorityOriginalCurrentAidPresentation(options.currentAid, entity)
    const baseFlags = Object.getOwnPropertyDescriptor(entity.base, 'flags'),
      storageDescriptor = Object.getOwnPropertyDescriptor(flags, '_set')
    if (
      !baseFlags ||
      !Object.hasOwn(baseFlags, 'value') ||
      baseFlags.value !== flags ||
      !storageDescriptor ||
      !Object.hasOwn(storageDescriptor, 'value') ||
      storageDescriptor.value !== flags._set
    )
      fail('Native damage own flag storage required')
    const row: CurrentWords = {
      fore: [...owner.overlays.words.fore],
      back: [...owner.overlays.words.back],
      underlay: [...owner.overlays.words.underlay],
      foreOwners: Array(7).fill(null),
      backOwners: Array(7).fill(null),
    }
    const occupied = occupiedWords(row)
    if (
      occupied.some(Boolean) ||
      Set.prototype.has.call(flags._set, 'HasOverlays') ||
      Set.prototype.has.call(flags._set, 'HasUnderlays')
    )
      fail('Native damage actor requires its verified empty initial overlays')
    const rows = new Map(before.rows)
    rows.set(actor, row)
    _self._p_currentFlags.set(actor, { base: entity.base, baseFlags, flags, storage: flags._set, storageDescriptor })
    _self._p_currentIncarnations.set(actor, actor.incarnation)
    _self._p_currentWorld = { ...before, rows }
    _self._p_reviewCurrent()
    _self._p_checkCurrentFlags(_self._p_currentWorld)
  } catch (error) {
    _self._p_actors.delete(entity.sourcePath)
    _self._p_currentFlags.delete(actor)
    _self._p_currentIncarnations.delete(actor)
    _self._p_currentWorld = before
    throw error
  }
}

export function _p_reviewCurrent(_self: AuthorityEyeCandyPool): OriginalOverlayCurrentWordsOptions {
  if (_self._p_currentRestoreBlocked) fail('source restore awaits complete outer rewind')
  const options = _self._p_currentOptions,
    world = _self._p_currentWorld
  if (!options || !world) fail('source current-word owner is unavailable')
  _self._p_content('spell') // Genuine catalog disposal revokes this ledger too.
  // Inspect captured storage descriptors BEFORE touching any replacement edge.
  for (const binding of _self._p_currentFlags.values()) {
    if (
      !descriptorEqual(binding.baseFlags, Object.getOwnPropertyDescriptor(binding.base, 'flags')) ||
      !descriptorEqual(binding.storageDescriptor, Object.getOwnPropertyDescriptor(binding.flags, '_set'))
    )
      fail('source overlay flag storage changed')
  }
  assertAuthorityOriginalCurrentAid(options.currentAid, options.resources)
  const map = _self._p_live().map,
    player = _self._p_actors.get('0')!.validate(),
    target = _self._p_actors.get(sourcePath)!.validate()
  if (!map.authorityWorld || readAuthorityScriptsBindingMap(options.scripts, player) !== map)
    fail('source current-word script binding changed')
  const manager = map.entityManager
  if (!(manager instanceof Manager)) fail('genuine source current-word Manager required')
  sourceLights.call(
    options.lights,
    _self._p_originalEmptyOverlays!,
    manager,
    options.maps,
    player,
    options.scripts,
    [..._self._p_actors.values()].map(actor => actor.validate()),
  )
  assertAuthorityOriginalCurrentAid(options.currentAid, options.resources)
  return options
}

export function _p_writeCurrentFlags(_self: AuthorityEyeCandyPool, state: CurrentWorld, touched: ReadonlySet<Actor>): void {
  // Own only these two names. In particular the Script host may already have
  // applied Off; an old full Flags snapshot must never overwrite that write.
  for (const actor of touched) {
    const storage = _self._p_currentFlags.get(actor)!.storage,
      occupied = occupiedWords(state.rows.get(actor)!)
    for (const [name, present] of [
      ['HasOverlays', occupied[0]],
      ['HasUnderlays', occupied[1]],
    ] as const) {
      if (present) Set.prototype.add.call(storage, name)
      else Set.prototype.delete.call(storage, name)
    }
  }
}

export function _p_currentWork(_self: AuthorityEyeCandyPool, draft: ScriptTransactionDraft): CurrentDraft {
  const options = _self._p_live()
  if (options.assertDraft(draft) !== undefined) fail('draft authentication returned a result')
  _self._p_synchronizeEpoch()
  _self._p_reviewCurrent()
  let work = _self._p_currentDrafts.get(draft)
  if (work) {
    if (work.phase !== 'preparing' || _self._p_currentPending !== work) fail('current-word draft was sealed')
    return work
  }
  if (_self._p_currentPending || _self._p_currentRestore) fail('another current-word transaction is outstanding')
  if (_self._p_currentRevision >= Number.MAX_SAFE_INTEGER) fail('current-word revision exhausted')
  // Authenticate this exact active draft against the captured AID owner's
  // genuine ScriptEngine too. A same-map second Script service cannot drive
  // this ledger with an otherwise same-shaped scope. This is an authority
  // receipt, not an additional claim about the native setter's delegate order.
  const destroyed = new Map(
    [..._self._p_currentFlags].map(([actor, binding]) => [actor, Set.prototype.has.call(binding.storage, 'Destroyed')]),
  )
  readAuthorityOriginalCurrentAid(_self._p_currentOptions!.currentAid, _self._p_actors.get('0')!.validate(), draft)
  _self._p_reviewCurrent()
  _self._p_checkCurrentFlags(_self._p_currentWorld!)
  for (const [actor, before] of destroyed)
    if (Set.prototype.has.call(_self._p_currentFlags.get(actor)!.storage, 'Destroyed') !== before)
      fail('source overlay lifecycle changed during draft authentication')
  work = {
    before: _self._p_currentWorld!,
    after: copyCurrentWorld(_self._p_currentWorld!),
    epoch: _self._p_epoch,
    revision: _self._p_currentRevision,
    events: [],
    touched: new Set(),
    destroyed,
    phase: 'preparing',
    receiptApplied: false,
  }
  _self._p_currentDrafts.set(draft, work)
  _self._p_currentPending = work
  const retained = work,
    reference = new WeakRef(_self)
  const owner = () => {
    const pool = reference.deref()
    if (!pool) fail('source current-word owner expired')
    return pool
  }
  // This receipt keeps the genuine finalized-world join mandatory. The actual
  // words/clock/flags mutate only in the separately returned world participant.
  try {
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: () => {
        owner()._p_reviewCurrentWork(retained, 'sealed')
      },
      apply: () => {
        owner()._p_reviewCurrentWork(retained, 'sealed')
        retained.receiptApplied = true
      },
      preflightRollback: () => {
        const pool = owner()
        if (retained.phase === 'applied') pool._p_reviewCurrentWork(retained, 'applied')
      },
      rollback: () => {
        const pool = owner()
        if (retained.phase === 'applied') fail('undo current words through their world participant first')
        pool._p_closeCurrentWork(retained, 'undone')
      },
      publish: () => {
        if (!retained.receiptApplied || retained.phase !== 'applied') fail('current-word world was not applied')
        owner()._p_reviewCurrentWork(retained, 'applied')
      },
      discard: () => {
        const pool = owner()
        if (retained.phase === 'applied') fail('undo current words before discard')
        if (!['published', 'undone', 'discarded'].includes(retained.phase))
          pool._p_closeCurrentWork(retained, 'discarded')
      },
    })
  } catch (error) {
    _self._p_closeCurrentWork(work, 'discarded')
    throw error
  }
  return work
}

export function _p_reviewCurrentWork(_self: AuthorityEyeCandyPool, work: CurrentDraft, phase: 'preparing' | 'sealed' | 'applied'): void {
  const epoch = _self._p_live().epoch()
  _self._p_reviewCurrent()
  if (
    _self._p_currentPending !== work ||
    work.phase !== phase ||
    _self._p_epoch !== work.epoch ||
    epoch !== work.epoch ||
    _self._p_currentWorld !== (phase === 'applied' ? work.after : work.before) ||
    _self._p_currentRevision !== work.revision + (phase === 'applied' ? 1 : 0)
  )
    fail('current-word candidate was superseded')
  _self._p_checkCurrentFlags(phase === 'applied' ? work.after : work.before)
  for (const [actor, destroyed] of work.destroyed) {
    const lifecycle =
        work.corpseLifecycle?.actor === actor.entity.deref()
          ? work.corpseLifecycle
          : work.npcDestructionLifecycles?.find(row => row.actor === actor.entity.deref()),
      expected = lifecycle ? lifecycle.destroyed() : destroyed
    if (Set.prototype.has.call(_self._p_currentFlags.get(actor)!.storage, 'Destroyed') !== expected)
      fail('source overlay lifecycle changed after preparation')
  }
}

export function reserveNpcCorpseClock(_self: AuthorityEyeCandyPool, 
  owner: import('../AuthorityOriginalNpcCorpse').default,
  world: import('../AuthorityOriginalSpellWorld').default,
  draft: ScriptTransactionDraft,
): void {
  const s = (
    require('../AuthorityOriginalNpcCorpse') as typeof import('../AuthorityOriginalNpcCorpse')
  ).readAuthorityNpcCorpseOperation(owner, world, draft, 'admission')
  if (s.pool !== _self || _self._p_actors.get(s.actor.sourcePath)?.entity.deref() !== s.actor)
    fail('actual NPC corpse overlay pool required')
  _self._p_currentWork(draft)
}

export function reserveNpcDestructionClock(_self: AuthorityEyeCandyPool, 
  owner: import('../AuthorityOriginalNpcDestruction').default,
  world: import('../AuthorityOriginalSpellWorld').default,
  draft: ScriptTransactionDraft,
): void {
  const s = (
    require('../AuthorityOriginalNpcDestruction') as typeof import('../AuthorityOriginalNpcDestruction')
  ).readAuthorityNpcDestructionOperation(owner, world, draft, 'admission')
  if (s.pool !== _self || _self._p_actors.get(s.actor.sourcePath)?.entity.deref() !== s.actor)
    fail('actual direct NPC destruction overlay pool required')
  _self._p_currentWork(draft)
}

export function adoptNpcDestructionLifecycles(_self: AuthorityEyeCandyPool, 
  owner: import('../AuthorityOriginalNpcDestruction').default,
  world: import('../AuthorityOriginalSpellWorld').default,
  draft: ScriptTransactionDraft,
): void {
  const rows = (
      require('../AuthorityOriginalNpcDestruction') as typeof import('../AuthorityOriginalNpcDestruction')
    ).readAuthorityNpcDestructionLifecycles(owner, _self, world, draft),
    work = _self._p_currentDrafts.get(draft)
  if (
    !work ||
    work !== _self._p_currentPending ||
    work.phase !== 'preparing' ||
    work.corpseLifecycle ||
    work.npcDestructionLifecycles ||
    rows.length === 0 ||
    rows.some(row => _self._p_actors.get(row.actor.sourcePath)?.entity.deref() !== row.actor)
  )
    fail('actual preparing direct NPC overlay lifecycle required')
  _self._p_reviewCurrentWork(work, 'preparing')
  work.npcDestructionLifecycles = rows
}

export function adoptPcCorpseLifecycle(_self: AuthorityEyeCandyPool, 
  owner: import('../AuthorityOriginalPcCorpse').default,
  world: import('../AuthorityOriginalSpellWorld').default,
  draft: ScriptTransactionDraft,
): void {
  const lifecycle = (
      require('../AuthorityOriginalPcCorpse') as typeof import('../AuthorityOriginalPcCorpse')
    ).readAuthorityPcCorpseOverlayLifecycle(owner, _self, world, draft),
    work = _self._p_currentDrafts.get(draft)
  if (
    !work ||
    work !== _self._p_currentPending ||
    work.phase !== 'preparing' ||
    work.corpseLifecycle ||
    _self._p_actors.get('0')?.entity.deref() !== lifecycle.actor
  )
    fail('actual preparing corpse clock prefix required')
  _self._p_reviewCurrentWork(work, 'preparing')
  work.corpseLifecycle = lifecycle
}

export function adoptNpcCorpseLifecycle(_self: AuthorityEyeCandyPool, 
  owner: import('../AuthorityOriginalNpcCorpse').default,
  world: import('../AuthorityOriginalSpellWorld').default,
  draft: ScriptTransactionDraft,
): void {
  const lifecycle = (
      require('../AuthorityOriginalNpcCorpse') as typeof import('../AuthorityOriginalNpcCorpse')
    ).readAuthorityNpcCorpseOverlayLifecycle(owner, _self, world, draft),
    work = _self._p_currentDrafts.get(draft)
  if (
    !work ||
    work !== _self._p_currentPending ||
    work.phase !== 'preparing' ||
    work.corpseLifecycle ||
    _self._p_actors.get(lifecycle.actor.sourcePath)?.entity.deref() !== lifecycle.actor ||
    lifecycle.actor.base.type !== 'Npc'
  )
    fail('actual preparing NPC corpse clock prefix required')
  _self._p_reviewCurrentWork(work, 'preparing')
  work.corpseLifecycle = lifecycle
}

export function prepareFinalizedWorld(_self: AuthorityEyeCandyPool, draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves | undefined {
  if (!_self._p_currentOptions) return undefined
  const work = _self._p_currentDrafts.get(draft)
  if (!work) return undefined
  _self._p_reviewCurrentWork(work, 'preparing')
  for (const row of work.after.rows.values()) {
    Object.freeze(row.fore)
    Object.freeze(row.back)
    Object.freeze(row.underlay)
    Object.freeze(row.foreOwners)
    Object.freeze(row.backOwners)
    Object.freeze(row)
  }
  for (const row of work.after.allocations) Object.freeze(row)
  Object.freeze(work.after.allocations)
  Object.freeze(work.after)
  work.phase = 'sealed'
  let applied = false,
    terminal = false
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => {
      if (terminal) fail('current-word commit is terminal')
      _self._p_reviewCurrentWork(work, 'sealed')
    },
    apply: () => {
      if (terminal || applied || !work.receiptApplied) fail('current-word commit requires the genuine draft receipt')
      _self._p_reviewCurrentWork(work, 'sealed')
      _self._p_writeCurrentFlags(work.after, work.touched)
      _self._p_currentWorld = work.after
      _self._p_currentRevision++
      work.phase = 'applied'
      applied = true
    },
    preflightRollback: () => {
      if (terminal) fail('current-word undo is terminal')
      if (applied) _self._p_reviewCurrentWork(work, 'applied')
    },
    rollback: () => {
      if (terminal) fail('current-word undo is terminal')
      if (applied) {
        _self._p_reviewCurrentWork(work, 'applied')
        _self._p_writeCurrentFlags(work.before, work.touched)
        _self._p_currentWorld = work.before
        _self._p_currentRevision = work.revision
        applied = false
      }
      terminal = true
      _self._p_closeCurrentWork(work, 'undone')
    },
    publish: () => {
      if (terminal || !applied) fail('only installed current words can publish')
      _self._p_reviewCurrentWork(work, 'applied')
      _self._p_queue.push(...work.events)
      terminal = true
      _self._p_closeCurrentWork(work, 'published')
    },
    discard: () => {
      if (terminal) return
      if (applied) fail('undo current words before release')
      terminal = true
      _self._p_closeCurrentWork(work, 'discarded')
    },
  })
}

export function currentWords(_self: AuthorityEyeCandyPool, targetId: string): OriginalOverlayCurrentWords {
  _self._p_synchronizeEpoch()
  _self._p_reviewCurrent()
  _self._p_checkCurrentFlags(_self._p_currentWorld!)
  const actor = _self._p_actors.get(targetId),
    row = actor && _self._p_currentWorld!.rows.get(actor)
  if (!row) fail('selected source current words are unavailable')
  return Object.freeze({
    fore: Object.freeze([...row.fore]),
    back: Object.freeze([...row.back]),
    underlay: Object.freeze([...row.underlay]),
    animationMs: _self._p_currentWorld!.animationMs,
    revision: _self._p_currentRevision,
  })
}

export function currentWordLanes(_self: AuthorityEyeCandyPool): readonly OriginalOverlayCurrentWordLane[] {
  _self._p_synchronizeEpoch()
  _self._p_reviewCurrent()
  _self._p_checkCurrentFlags(_self._p_currentWorld!)
  const state = _self._p_currentWorld!,
    plays = new Map(state.allocations.map(value => [value.effectId, value])),
    result: OriginalOverlayCurrentWordLane[] = []
  for (const [actor, row] of state.rows)
    for (const [kind, words, owners] of [
      [6, row.fore, row.foreOwners],
      [7, row.back, row.backOwners],
    ] as const)
      for (let index = 0; index < 7; index++) {
        if (words[index] === EMPTY_WORD) continue
        const play = plays.get(owners[index]!)
        if (!play) fail('visible source lane lost its play provenance')
        result.push(
          Object.freeze({
            actorId: actor.id,
            actorIncarnation: _self._p_actorIncarnation(actor),
            kind,
            index,
            word: words[index]!,
            frame: originalEyeCandyArtFrame(words[index]!),
            effectId: play.effectId,
            playSequence: play.playSequence,
            beginAnimationMs: play.beginAnimationMs,
            rotation: play.rotation,
            nativeScaleCode: play.nativeScaleCode,
            catalogIdentity: play.catalogIdentity,
            definitionIdentity: play.definitionIdentity,
            ...(play.nativeDamage ? { nativeDamage: play.nativeDamage } : {}),
            ...(play.nativeSpell ? { nativeSpell: play.nativeSpell } : {}),
          }),
        )
      }
  return Object.freeze(result)
}

export function currentWordPresentation(_self: AuthorityEyeCandyPool, context: AuthorityEyeCandyPublicationContext): OriginalOverlayPresentationState {
  _self._p_synchronizeEpoch()
  const options = _self._p_reviewCurrent(),
    state = _self._p_currentWorld!,
    revision = _self._p_currentRevision,
    epoch = _self._p_epoch,
    activeMap = activeAuthorityMap(_self._p_live().map),
    mapId = authorityMapId(activeMap),
    prefix = readAuthorityResourceRevision(options.resources),
    lanes = _self.currentWordLanes().filter(lane => _self._p_actors.get(lane.actorId)!.validate().map === activeMap)
  if (
    context.epoch !== epoch ||
    context.mapId !== mapId ||
    !clock(context.revision) ||
    (context.mapEpoch !== undefined && (!clock(context.mapEpoch) || context.mapEpoch < 1))
  )
    fail('source presentation context differs')
  const actors = new Map<string, ReturnType<typeof readAuthorityOriginalCurrentAidPresentation>>()
  for (const lane of lanes)
    if (!actors.has(lane.actorId))
      actors.set(
        lane.actorId,
        readAuthorityOriginalCurrentAidPresentation(options.currentAid, _self._p_actors.get(lane.actorId)!.validate()),
      )
  const native = _self._p_nativeDamage
  if (native) {
    const world = native.world.deref()
    if (!world) fail('native damage World expired')
    damageRoutes().assertAuthorityOriginalDamageOverlayBinding(world, _self, native.grant, native.content)
  }
  const timed = (_self._p_content('spell') as OriginalSpellEyeCandyContent).definition(189, 2) !== null
  const result = readOriginalOverlayPresentation({
    version: timed ? 3 : native ? 2 : 1,
    profile: timed
      ? 'source-timed-overlay-presentation-v3'
      : native
        ? 'source-damage-overlay-presentation-v2'
        : 'selected-source-overlay-presentation-v1',
    ...(native ? { damageCatalog: native.content.projection() } : {}),
    epoch,
    mapId,
    ...(context.mapEpoch === undefined ? {} : { mapEpoch: context.mapEpoch }),
    catalogIdentity: _self._p_content('spell').identity,
    animationMs: state.animationMs,
    sequence: state.sequence,
    lanes: lanes.map(lane => {
      const proof = actors.get(lane.actorId)!,
        sourceScale = readSourceEyeCandyScale({
          profile: 'selected-source-overlay-scale-v1',
          nativeCode: lane.nativeScaleCode,
          actorPercent: proof.actorPercent,
          effectivePercent: Math.trunc(
            (proof.actorPercent * sourceEyeCandyDrawingPercent(lane.nativeScaleCode)) / 100,
          ),
        })
      return {
        actorId: lane.actorId,
        actorIncarnation: lane.actorIncarnation,
        kind: lane.kind === 6 ? 'fore' : 'back',
        index: lane.index,
        effectId: lane.effectId,
        playSequence: lane.playSequence,
        beginAnimationMs: lane.beginAnimationMs,
        rotation: lane.rotation,
        frame: lane.frame,
        sourceScale,
        ...(native || timed
          ? {
              namespace: lane.nativeDamage ? 'damage' : 'spell',
              definitionId: lane.nativeDamage?.definitionId ?? lane.nativeSpell?.definitionId ?? 902,
            }
          : {}),
        ...(timed ? { playFlags: lane.nativeSpell?.playFlags ?? 0 } : {}),
      }
    }),
  })
  // Review after every provider/epoch callback, then only compare captured
  // committed storage. A reentrant Pool-only commit cannot mix two images.
  const actualEpoch = _self._p_live().epoch()
  _self._p_reviewCurrent()
  // The captured source geometry reader is callback-free. Recheck after the
  // last epoch callback too: a same-number provider cannot add Shrunk/Wading.
  for (const id of actors.keys())
    readAuthorityOriginalCurrentAidPresentation(options.currentAid, _self._p_actors.get(id)!.validate())
  _self._p_reviewCurrent()
  _self._p_checkCurrentFlags(state)
  if (
    actualEpoch !== epoch ||
    _self._p_epoch !== epoch ||
    activeAuthorityMap(_self._p_live().map) !== activeMap ||
    _self._p_currentWorld !== state ||
    _self._p_currentRevision !== revision ||
    readAuthorityResourceRevision(options.resources) !== prefix
  )
    fail('source presentation changed during projection')
  return result
}

export function prepareMapActivation(_self: AuthorityEyeCandyPool, placement: PreparedPartyPlacement) {
  _self._p_synchronizeEpoch()
  const options = _self._p_reviewCurrent(),
    world = _self._p_live(),
    physical = readAuthorityPartyPlacementPhysical(placement)
  const player = _self._p_actors.get('0')!.validate(),
    row = physical.rows.find(value => value.entity === player)
  if (physical.phase !== 'prepared' || !row || row.source === row.destination)
    fail('source overlay activation requires cross-map PC placement')
  const epoch = _self._p_epoch,
    nextEpoch = epoch + 1,
    state = _self._p_currentWorld!,
    revision = _self._p_currentRevision,
    queue = [..._self._p_queue]
  let applied = false
  const review = (moved: boolean) => {
    const live = readAuthorityPartyPlacementPhysical(placement),
      map = moved ? row.destination : row.source
    if (
      !clock(nextEpoch) ||
      _self._p_currentOptions !== options ||
      _self._p_currentWorld !== state ||
      _self._p_currentRevision !== revision ||
      _self._p_epoch !== (applied ? nextEpoch : epoch) ||
      world.epoch() !== (moved ? nextEpoch : epoch) ||
      _self._p_currentPending ||
      _self._p_currentRestore ||
      _self._p_reservations.size ||
      activeAuthorityMap(world.map) !== map ||
      live.rows !== physical.rows ||
      live.phase !== (moved ? 'applied' : 'prepared')
    )
      fail('source overlay map activation was superseded')
    _self._p_reviewCurrent()
    _self._p_checkCurrentFlags(state)
  }
  review(false)
  return Object.freeze({
    preflightApply: () => review(false),
    apply: () => {
      if (applied) fail('source overlay map activation has already applied')
      review(true)
      _self._p_epoch = nextEpoch
      _self._p_queue.length = 0
      applied = true
    },
    preflightRollback: () => {
      if (applied) review(true)
    },
    rollback: () => {
      if (!applied) return
      review(true)
      _self._p_epoch = epoch
      _self._p_queue.splice(0, _self._p_queue.length, ...queue)
      applied = false
    },
  })
}

export function _p_currentImage(_self: AuthorityEyeCandyPool, state: CurrentWorld): OriginalOverlayCurrentWordSnapshot {
  const content = _self._p_content('spell') as OriginalSpellEyeCandyContent,
    definition = _self._p_definition('spell', 902)
  const native = _self._p_nativeDamage
  if (native) {
    const world = native.world.deref()
    if (!world) fail('native damage World expired')
    damageRoutes().assertAuthorityOriginalDamageOverlayBinding(world, _self, native.grant, native.content)
  }
  const timed = content.definition(189, 2) !== null
  return readOriginalOverlayCurrentWordSnapshot(
    {
      version: timed ? 3 : 2,
      profile: timed ? 'source-overlay-current-words-v3' : 'source-overlay-current-words-v2',
      mapId: authorityMapId(_self._p_live().map),
      sourceIdentity: _self._p_originalEmptyOverlays!.identity,
      catalogIdentity: content.identity,
      definitionIdentity: definition.identity,
      damageCatalogIdentity: native?.content.identity ?? null,
      animationMs: state.animationMs,
      fractionMs: state.fractionMs,
      sequence: state.sequence,
      actors: [
        _self._p_actors.get('0')!,
        _self._p_actors.get(sourcePath)!,
        ...[..._self._p_actors.values()].filter(
          actor =>
            actor.id !== '0' &&
            actor.id !== sourcePath &&
            (occupiedWords(state.rows.get(actor)!).some(Boolean) ||
              state.allocations.some(play => play.actor === actor)),
        ),
      ].map(actor => {
        const owner = actor.initialOverlayOwner!,
          row = state.rows.get(actor)!
        return {
          id: actor.id,
          sourcePath: owner.sourcePath,
          prototypeId: owner.prototypeId,
          rawObjectId: owner.rawObjectId,
          documentSha256: owner.converted.sha256,
          prototypeSha256: owner.converted.prototype?.sha256,
          fore: [...row.fore],
          back: [...row.back],
          underlay: [...row.underlay],
          foreOwners: [...row.foreOwners],
          backOwners: [...row.backOwners],
        }
      }),
      continuations: state.allocations.map(value => ({
        actorId: value.actor.id,
        fore: value.fore,
        back: value.back,
        nextMs: value.nextMs,
        effectId: value.effectId,
        playSequence: value.playSequence,
        beginAnimationMs: value.beginAnimationMs,
        rotation: value.rotation,
        nativeScaleCode: value.nativeScaleCode,
        catalogIdentity: value.catalogIdentity,
        definitionIdentity: value.definitionIdentity,
        nativeDamage: value.nativeDamage ?? null,
        ...(timed ? { nativeSpell: value.nativeSpell ?? null } : {}),
      })),
    },
    content,
    _self._p_originalEmptyOverlays!,
    native?.content,
  )
}

export function prepareCurrentWordRestore(_self: AuthorityEyeCandyPool, 
  input: unknown,
  generation?: AuthorityOriginalSourceRestoreGeneration,
  restoredEpoch?: number,
  corpse?: {
    readonly owner: import('../AuthorityOriginalPcCorpse').default
    readonly world: import('../AuthorityOriginalSpellWorld').default
    readonly restore: PreparedAuthoritySpatialMoves
  },
  npcCorpse?: {
    readonly owner: import('../AuthorityOriginalNpcCorpse').default
    readonly world: import('../AuthorityOriginalSpellWorld').default
    readonly restore: PreparedAuthoritySpatialMoves
  },
  npcDestruction?: {
    readonly owner: import('../AuthorityOriginalNpcDestruction').default
    readonly world: import('../AuthorityOriginalSpellWorld').default
    readonly restore: PreparedAuthoritySpatialMoves
  },
): PreparedAuthoritySpatialMoves & { rollbackComplete(): void } {
  _self._p_live()
  const corpseLifecycles = [
    ...(corpse
      ? [
          (
            require('../AuthorityOriginalPcCorpse') as typeof import('../AuthorityOriginalPcCorpse')
          ).readAuthorityPcCorpseRestoreLifecycle(corpse.owner, _self, corpse.world, corpse.restore),
        ]
      : []),
    ...(npcCorpse
      ? [
          (
            require('../AuthorityOriginalNpcCorpse') as typeof import('../AuthorityOriginalNpcCorpse')
          ).readAuthorityNpcCorpseRestoreLifecycle(npcCorpse.owner, _self, npcCorpse.world, npcCorpse.restore),
        ]
      : []),
  ]
  if (new Set(corpseLifecycles.map(row => row.actor)).size !== corpseLifecycles.length)
    fail('separate genuine corpse restore actors required')
  // Direct lifetime and corpse24 may attest the same actual NPC allocation.
  // Both defining owners must agree on its physical bit throughout restore.
  const directLifecycles = npcDestruction
    ? (
        require('../AuthorityOriginalNpcDestruction') as typeof import('../AuthorityOriginalNpcDestruction')
      ).readAuthorityNpcDestructionRestoreLifecycles(
        npcDestruction.owner,
        _self,
        npcDestruction.world,
        npcDestruction.restore,
      )
    : []
  for (const direct of directLifecycles) {
    const index = corpseLifecycles.findIndex(row => row.actor === direct.actor)
    if (index < 0) corpseLifecycles.push(direct)
    else {
      const existing = corpseLifecycles[index]!
      corpseLifecycles[index] = Object.freeze({
        actor: direct.actor,
        destroyed: () => {
          const value = existing.destroyed()
          if (direct.destroyed() !== value) fail('genuine NPC physical lifetime owners disagree')
          return value
        },
      })
    }
  }
  if (_self._p_currentPending || _self._p_currentRestore || _self._p_reservations.size)
    fail('another source transaction is outstanding')
  const token = Object.freeze({})
  _self._p_currentRestore = token
  try {
    // Reserve before the first public epoch callback as well as AID reviewers.
    _self._p_synchronizeEpoch()
    const options = _self._p_reviewCurrent()
    _self._p_checkCurrentFlags(_self._p_currentWorld!)
    const map = _self._p_live().map,
      manager = map.entityManager,
      player = _self._p_actors.get('0')!.validate(),
      target = _self._p_actors.get(sourcePath)!.validate()
    if (!(manager instanceof Manager)) fail('genuine source restore Manager required')
    const refs = {
        manager: new WeakRef(manager),
        map: new WeakRef(map),
        player: new WeakRef(player),
        target: new WeakRef(target),
        resources: new WeakRef(options.resources),
        scripts: new WeakRef(options.scripts),
      },
      sourceGeneration = generation ? new WeakRef(generation) : null,
      expected = (): AuthorityOriginalSourceRestoreOwners => {
        const manager = refs.manager.deref(),
          map = refs.map.deref(),
          player = refs.player.deref(),
          target = refs.target.deref(),
          resources = refs.resources.deref(),
          scripts = refs.scripts.deref()
        if (!manager || !map || !player || !target || !resources || !scripts) fail('source restore owners retired')
        return { manager, map, player, target, resources, scripts }
      },
      generationRead = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
        const value = sourceGeneration?.deref()
        if (!value) fail('source restore generation retired')
        return readAuthorityOriginalSourceRestore(value, expected(), phase)
      },
      binding = sourceGeneration ? generationRead('before') : null
    if (binding && binding.mode !== 'restore') fail('word image restore requires a Resource restore generation')
    if (binding ? !clock(restoredEpoch) || restoredEpoch <= _self._p_epoch : restoredEpoch !== undefined)
      fail('exact future publication epoch required with a genuine generation')
    const nativeReading = _self._p_damageRestoreReading(generation, 'before'),
      saved = readOriginalOverlayCurrentWordSnapshot(
        input,
        _self._p_content('spell') as OriginalSpellEyeCandyContent,
        _self._p_originalEmptyOverlays!,
        _self._p_nativeDamage?.content,
      ),
      prefix = readAuthorityResourceRevision(options.resources)
    _self._p_damageRestoreImage(saved, nativeReading)
    for (const row of saved.actors)
      if (!_self._p_actors.has(row.id)) fail('saved overlay actor has no genuine live registration')
    for (const actor of _self._p_actors.values()) readAuthorityOriginalCurrentAid(options.currentAid, actor.validate())
    _self._p_reviewCurrent()
    if (readAuthorityResourceRevision(options.resources) !== prefix)
      fail('resource provider changed source restore admission')
    const interval = Math.floor(1000 / _self._p_definition('spell', 902).fps),
      frameCount = _self._p_definition('spell', 902).frameCount,
      before = _self._p_currentWorld!,
      revision = _self._p_currentRevision,
      epoch = _self._p_epoch,
      registry = _self._p_currentRegistry,
      incarnations = _self._p_currentIncarnations,
      nextRegistry = binding ? weakValue(binding.registry) : registry,
      nextEpoch = restoredEpoch ?? epoch,
      nextIncarnations = sourceGeneration
        ? new Map([..._self._p_actors.values()].map(actor => [actor, randomBytes(16).toString('hex')]))
        : incarnations,
      queue = [..._self._p_queue],
      touched = new Set(_self._p_actors.values()),
      destroyed = new Map(
        [..._self._p_currentFlags].map(([actor, value]) => [actor, Set.prototype.has.call(value.storage, 'Destroyed')]),
      ),
      after: CurrentWorld = {
        animationMs: saved.animationMs,
        fractionMs: saved.fractionMs,
        sequence: saved.sequence,
        rows: new Map(
          [..._self._p_actors.values()].map(actor => {
            const value = saved.actors.find(row => row.id === actor.id),
              initial = actor.initialOverlayOwner!.overlays.words
            if (!value && (actor.id === '0' || actor.id === sourcePath))
              fail('required spell actor missing from overlay image')
            return [
              actor,
              {
                fore: [...(value?.fore ?? initial.fore)],
                back: [...(value?.back ?? initial.back)],
                underlay: [...(value?.underlay ?? initial.underlay)],
                foreOwners: value ? [...value.foreOwners] : Array(7).fill(null),
                backOwners: value ? [...value.backOwners] : Array(7).fill(null),
              },
            ]
          }),
        ),
        allocations: saved.continuations.map(value => {
          const { actorId, nativeDamage, ...fields } = value,
            definition = nativeDamage
              ? _self._p_nativeDamage!.content.definition(nativeDamage.definitionId)!
              : value.nativeSpell
                ? _self._p_definition('spell', value.nativeSpell.definitionId)
                : null
          return {
            ...fields,
            actor: _self._p_actors.get(actorId)!,
            interval: definition ? Math.floor(1000 / definition.fps) : interval,
            frameCount: definition?.frameCount ?? frameCount,
            ...(nativeDamage ? { nativeDamage } : {}),
          }
        }),
      }
    if (revision >= Number.MAX_SAFE_INTEGER) fail('current-word revision exhausted')
    for (const row of after.rows.values()) {
      Object.freeze(row.fore)
      Object.freeze(row.back)
      Object.freeze(row.underlay)
      Object.freeze(row.foreOwners)
      Object.freeze(row.backOwners)
      Object.freeze(row)
    }
    for (const allocation of after.allocations) Object.freeze(allocation)
    Object.freeze(after.allocations)
    Object.freeze(after)
    let applied = false,
      terminal = false,
      undone = false,
      running = false
    const transition = (action: () => void): void => {
      if (running) fail('source restore transition is nonreentrant')
      running = true
      try {
        action()
      } finally {
        running = false
      }
    }
    // This pure OWN-storage check is also valid during reverse derived undo,
    // before the outer Resource/registration generations have rewound.
    const storage = () => {
      for (const value of _self._p_currentFlags.values())
        if (
          !descriptorEqual(value.baseFlags, Object.getOwnPropertyDescriptor(value.base, 'flags')) ||
          !descriptorEqual(value.storageDescriptor, Object.getOwnPropertyDescriptor(value.flags, '_set'))
        )
          fail('source overlay flag storage changed')
      for (const [actor, value] of destroyed) {
        const lifecycle = corpseLifecycles.find(row => actor.entity.deref() === row.actor)
        if (
          Set.prototype.has.call(_self._p_currentFlags.get(actor)!.storage, 'Destroyed') !==
          (lifecycle ? lifecycle.destroyed() : value)
        )
          fail('source restore lifecycle changed')
      }
    }
    const own = () => {
      _self._p_live()
      storage()
      if (
        _self._p_currentRestore !== token ||
        _self._p_currentPending ||
        _self._p_currentWorld !== (applied ? after : before) ||
        _self._p_currentIncarnations !== (applied ? nextIncarnations : incarnations) ||
        _self._p_currentRevision !== revision + (applied ? 1 : 0)
      )
        fail('source restore candidate was superseded')
      _self._p_checkCurrentFlags(applied ? after : before)
    }
    const review = (phase: 'before' | 'installed' | 'publication') => {
      if (sourceGeneration) generationRead(phase)
      _self._p_damageRestoreImage(saved, _self._p_damageRestoreReading(sourceGeneration?.deref(), phase))
      const actualEpoch = _self._p_live().epoch()
      own()
      if (_self._p_epoch !== (applied ? nextEpoch : epoch) || actualEpoch !== (applied ? nextEpoch : epoch))
        fail('source restore publication epoch differs')
      _self._p_reviewCurrent()
    }
    const release = () => {
      _self._p_currentRestore = null
      queue.length = 0
      touched.clear()
      destroyed.clear()
    }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () =>
        transition(() => {
          if (terminal || undone) fail('source restore is terminal')
          review('before')
        }),
      apply: () =>
        transition(() => {
          if (terminal || undone || applied) fail('source restore cannot apply')
          own()
          if (sourceGeneration) {
            generationRead('installed')
            const actualEpoch = _self._p_live().epoch()
            own()
            if (actualEpoch !== nextEpoch) fail('future source publication epoch not installed')
            _self._p_currentRegistry = nextRegistry
            _self._p_epoch = nextEpoch
            _self._p_currentIncarnations = nextIncarnations
            try {
              _self._p_reviewCurrent()
              _self._p_damageRestoreImage(saved, _self._p_damageRestoreReading(sourceGeneration.deref(), 'installed'))
            } catch (error) {
              _self._p_currentRegistry = registry
              _self._p_epoch = epoch
              _self._p_currentIncarnations = incarnations
              throw error
            }
          } else review('before')
          _self._p_writeCurrentFlags(after, touched)
          _self._p_currentWorld = after
          _self._p_currentRevision++
          _self._p_queue.length = 0
          applied = true
        }),
      preflightRollback: () =>
        transition(() => {
          if (terminal || undone) fail('source restore undo is terminal')
          if (sourceGeneration) {
            generationRead('installed')
            own()
          } else review(applied ? 'installed' : 'before')
        }),
      rollback: () =>
        transition(() => {
          if (terminal || undone) fail('source restore undo is terminal')
          if (sourceGeneration) {
            generationRead('installed')
            own()
          } else review(applied ? 'installed' : 'before')
          if (applied) {
            _self._p_writeCurrentFlags(before, touched)
            _self._p_currentWorld = before
            _self._p_currentRevision = revision
            _self._p_queue.splice(0, _self._p_queue.length, ...queue)
            applied = false
          }
          _self._p_currentRegistry = registry
          _self._p_epoch = epoch
          _self._p_currentIncarnations = incarnations
          undone = true
          if (sourceGeneration) {
            _self._p_currentRestoreBlocked = true
          } else {
            terminal = true
            release()
          }
        }),
      rollbackComplete: () =>
        transition(() => {
          if (!sourceGeneration) {
            if (!terminal || !undone) fail('source restore was not undone')
            return
          }
          if (terminal || !undone || !_self._p_currentRestoreBlocked) fail('source restore has no pending outer rewind')
          generationRead('rollback-complete')
          const actualEpoch = _self._p_live().epoch()
          own()
          if (actualEpoch !== epoch) fail('old source publication epoch not restored')
          _self._p_currentRestoreBlocked = false
          try {
            _self._p_reviewCurrent()
          } catch (error) {
            _self._p_currentRestoreBlocked = true
            throw error
          }
          terminal = true
          release()
        }),
      publish: () =>
        transition(() => {
          if (terminal || undone || !applied) fail('only installed source restore can publish')
          review(sourceGeneration ? 'publication' : 'installed')
          const native = _self._p_nativeDamage
          if (native) {
            const world = native.world.deref(),
              generation = sourceGeneration?.deref()
            if (!world || !generation) fail('native overlay restore owners retired')
            damageRoutes().publishAuthorityOriginalDamageOverlayRestore(world, _self, native.grant, generation)
          }
          terminal = true
          release()
        }),
      discard: () =>
        transition(() => {
          if (terminal || undone) return
          if (applied) fail('undo source restore before discard')
          terminal = true
          if (_self._p_currentRestore === token) release()
        }),
    })
  } catch (error) {
    if (_self._p_currentRestore === token) _self._p_currentRestore = null
    throw error
  }
}

export function prepareCurrentWordRegistration(_self: AuthorityEyeCandyPool, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  draft?: ScriptTransactionDraft,
): PreparedAuthoritySpatialMoves & { rollbackComplete(): void } {
  _self._p_live()
  const pending = draft ? _self._p_currentDrafts.get(draft) : undefined
  if (
    _self._p_currentPending !== (pending ?? null) ||
    (pending &&
      (pending.phase !== 'sealed' || (!pending.corpseLifecycle && !pending.npcDestructionLifecycles?.length))) ||
    _self._p_currentRestore ||
    _self._p_reservations.size
  )
    fail('quiescent or exact sealed corpse source registry binding required')
  const token = Object.freeze({})
  _self._p_currentRestore = token
  try {
    _self._p_synchronizeEpoch()
    const options = _self._p_reviewCurrent()
    _self._p_checkCurrentFlags(_self._p_currentWorld!)
    const map = _self._p_live().map,
      manager = map.entityManager,
      player = _self._p_actors.get('0')!.validate(),
      target = _self._p_actors.get(sourcePath)!.validate()
    if (!(manager instanceof Manager)) fail('genuine source registry Manager required')
    const refs = {
        manager: new WeakRef(manager),
        map: new WeakRef(map),
        player: new WeakRef(player),
        target: new WeakRef(target),
        resources: new WeakRef(options.resources),
        scripts: new WeakRef(options.scripts),
      },
      sourceGeneration = new WeakRef(generation),
      expected = (): AuthorityOriginalSourceRestoreOwners => {
        const manager = refs.manager.deref(),
          map = refs.map.deref(),
          player = refs.player.deref(),
          target = refs.target.deref(),
          resources = refs.resources.deref(),
          scripts = refs.scripts.deref()
        if (!manager || !map || !player || !target || !resources || !scripts) fail('source registry owners retired')
        return { manager, map, player, target, resources, scripts }
      },
      read = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
        const value = sourceGeneration.deref()
        if (!value) fail('source registry generation retired')
        const reading = readAuthorityOriginalSourceRestore(value, expected(), phase)
        if (reading.mode !== 'registration' || reading.resourceEpoch !== reading.beforeResourceEpoch)
          fail('same-epoch registry generation required')
        return reading
      },
      binding = read('before'),
      nextRegistry = weakValue(binding.registry),
      beforeRegistry = _self._p_currentRegistry,
      expectedOptions = new WeakRef(options),
      world = _self._p_currentWorld,
      revision = _self._p_currentRevision,
      epoch = _self._p_epoch,
      incarnations = _self._p_currentIncarnations,
      queue = [..._self._p_queue],
      pendingEvents = pending ? [...pending.events] : [],
      destroyed = new Map(
        [..._self._p_currentFlags].map(([actor, value]) => [actor, Set.prototype.has.call(value.storage, 'Destroyed')]),
      )
    let applied = false,
      undone = false,
      terminal = false,
      running = false
    const transition = (action: () => void) => {
        if (running) fail('source registry transition is nonreentrant')
        running = true
        try {
          action()
        } finally {
          running = false
        }
      },
      own = () => {
        _self._p_live()
        const wordsApplied = pending?.phase === 'applied' || pending?.phase === 'published',
          expectedWorld = pending ? (wordsApplied ? pending.after : pending.before) : world,
          expectedRevision = revision + (wordsApplied ? 1 : 0),
          expectedQueue = pending?.phase === 'published' ? [...queue, ...pendingEvents] : queue
        if (
          _self._p_currentRestore !== token ||
          _self._p_currentPending !==
            (pending && pending.phase !== 'undone' && pending.phase !== 'published' ? pending : null) ||
          _self._p_currentOptions !== expectedOptions.deref() ||
          _self._p_currentWorld !== expectedWorld ||
          _self._p_currentRevision !== expectedRevision ||
          _self._p_epoch !== epoch ||
          _self._p_currentIncarnations !== incarnations ||
          _self._p_currentRegistry !== (applied ? nextRegistry : beforeRegistry) ||
          _self._p_queue.length !== expectedQueue.length ||
          _self._p_queue.some((row, index) => row !== expectedQueue[index])
        )
          fail('source registry candidate was superseded')
        for (const [actor, value] of _self._p_currentFlags) {
          if (
            !descriptorEqual(value.baseFlags, Object.getOwnPropertyDescriptor(value.base, 'flags')) ||
            !descriptorEqual(value.storageDescriptor, Object.getOwnPropertyDescriptor(value.flags, '_set')) ||
            Set.prototype.has.call(value.storage, 'Destroyed') !==
              (pending?.corpseLifecycle && actor.entity.deref() === pending.corpseLifecycle.actor
                ? pending.corpseLifecycle.destroyed()
                : (pending?.npcDestructionLifecycles?.find(row => row.actor === actor.entity.deref())?.destroyed() ??
                  destroyed.get(actor)))
          )
            fail('source registry storage/lifecycle changed')
        }
        _self._p_checkCurrentFlags(expectedWorld!)
      },
      review = (phase: 'before' | 'installed' | 'publication') => {
        read(phase)
        const actualEpoch = _self._p_live().epoch()
        own()
        if (actualEpoch !== epoch) fail('source registry publication epoch changed')
        _self._p_reviewCurrent()
      },
      release = () => {
        _self._p_currentRestore = null
        queue.length = 0
        pendingEvents.length = 0
        destroyed.clear()
      }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () =>
        transition(() => {
          if (terminal || undone) fail('source registry binding is terminal')
          review('before')
        }),
      apply: () =>
        transition(() => {
          if (terminal || undone || applied) fail('source registry binding cannot apply')
          read('installed')
          const actualEpoch = _self._p_live().epoch()
          own()
          if (actualEpoch !== epoch) fail('source registry publication epoch changed')
          _self._p_currentRegistry = nextRegistry
          applied = true
          try {
            _self._p_reviewCurrent()
          } catch (error) {
            _self._p_currentRegistry = beforeRegistry
            applied = false
            throw error
          }
        }),
      preflightRollback: () =>
        transition(() => {
          if (terminal || undone) fail('source registry undo is terminal')
          if (applied) {
            read('installed')
            own()
          } else own()
        }),
      rollback: () =>
        transition(() => {
          if (terminal || undone) fail('source registry undo is terminal')
          if (applied) {
            read('installed')
            own()
          }
          _self._p_currentRegistry = beforeRegistry
          applied = false
          undone = true
          _self._p_currentRestoreBlocked = true
        }),
      rollbackComplete: () =>
        transition(() => {
          if (terminal || !undone || !_self._p_currentRestoreBlocked) fail('source registry awaits outer rewind')
          read('rollback-complete')
          const actualEpoch = _self._p_live().epoch()
          own()
          if (actualEpoch !== epoch) fail('old source publication epoch changed')
          _self._p_currentRestoreBlocked = false
          try {
            _self._p_reviewCurrent()
          } catch (error) {
            _self._p_currentRestoreBlocked = true
            throw error
          }
          terminal = true
          release()
        }),
      publish: () =>
        transition(() => {
          if (terminal || undone || !applied) fail('only installed source registry can publish')
          review('publication')
          terminal = true
          release()
        }),
      discard: () =>
        transition(() => {
          if (terminal || undone) return
          if (applied) fail('undo source registry before discard')
          terminal = true
          if (_self._p_currentRestore === token) release()
        }),
    })
  } catch (error) {
    if (_self._p_currentRestore === token) _self._p_currentRestore = null
    throw error
  }
}

export function _p_currentSetter(_self: AuthorityEyeCandyPool, 
  work: CurrentDraft,
  actor: Actor,
  kind: 6 | 7,
  index: number,
  word: number,
  draft: ScriptTransactionDraft,
): boolean {
  if (work.events.length + _self._p_queue.length >= 1000) fail('current-word event queue exhausted')
  const entity = actor.validate(),
    row = work.after.rows.get(actor)!
  if (Set.prototype.has.call(_self._p_currentFlags.get(actor)!.storage, 'Destroyed')) return false
  row[kind === 6 ? 'fore' : 'back'][index] = word
  if (word === EMPTY_WORD) row[kind === 6 ? 'foreOwners' : 'backOwners'][index] = null
  work.touched.add(actor)
  wordInvalidation.call(_self._p_currentOptions!.lights, entity, draft)
  if (word === EMPTY_WORD) {
    if (work.after.sequence >= Number.MAX_SAFE_INTEGER) fail('overlay sequence exhausted')
    work.events.push(
      Object.freeze({
        namespace: 'overlay',
        event: Object.freeze({
          version: 1,
          epoch: work.epoch,
          sequence: ++work.after.sequence,
          actorId: actor.id,
          actorIncarnation: _self._p_actorIncarnation(actor),
          kind,
          index,
          animationMs: work.after.animationMs,
          revision: 0,
          mapId: authorityMapId(entity.map)!,
        }),
      }),
    )
  }
  return true
}

export function _p_removeCurrent(_self: AuthorityEyeCandyPool, targetId: string, kind: 6 | 7 | 8, index: number, draft: ScriptTransactionDraft): void {
  // Kind8 remains closed at the public/protocol boundary; its four words still
  // participate in occupancy and owned flag calculations.
  if (kind !== 6 && kind !== 7) fail('underlay fields are not admitted by this presentation profile')
  if (!Number.isInteger(index) || index < 0 || index >= 7) fail('overlay slot is out of bounds')
  _self._p_reviewCurrent()
  const actor = _self._p_actors.get(targetId)
  if (!actor) fail('target has no public actor allocation')
  const entity = actor.validate(),
    pose = draft.stationaryObjectPose(targetId)
  if (pose.mapId !== authorityMapId(entity.map)) fail('staged actor map differs from the admitted presentation map')
  if (Set.prototype.has.call(_self._p_currentFlags.get(actor)!.storage, 'Destroyed')) return
  const work = _self._p_currentWork(draft)
  _self._p_currentSetter(work, actor, kind, index, EMPTY_WORD, draft)
  _self._p_reviewCurrent()
}

export function _p_playCurrent(_self: AuthorityEyeCandyPool, 
  scope: EyeCandyNamespace,
  targetId: string | null,
  id: number,
  draft: ScriptTransactionDraft,
  playFlags: 0 | 1 = 0,
): void {
  if (scope !== 'spell' || (id !== 902 && id !== 1136) || (id === 902 && playFlags !== 0))
    fail('source current words require an admitted spell component/direction')
  const o = _self._p_reviewCurrent()
  if (targetId === null) return
  const actor = _self._p_actors.get(targetId)
  if (!actor) fail('target has no public actor allocation')
  const entity = actor.validate(),
    pose = draft.stationaryObjectPose(targetId)
  if (pose.mapId !== authorityMapId(entity.map)) fail('staged actor map differs from the admitted presentation map')
  if (Set.prototype.has.call(_self._p_currentFlags.get(actor)!.storage, 'Destroyed')) return
  const prefix = readAuthorityResourceRevision(o.resources),
    aid = readAuthorityOriginalCurrentAid(o.currentAid, entity, draft),
    family = aid >>> 28,
    content = _self._p_content('spell') as OriginalSpellEyeCandyContent,
    facts = readOriginalSpellEyeCandyNativeFacts(content, id === 1136 ? 189 : 150),
    definition = _self._p_definition('spell', id)
  //4CCF70 reaches AB80 with provided scale4.00503EA0 reads the
  // authenticated current Critter AID, not modern stats or visual names.
  // PC16086 has race0 ->3 independently of its current animation/frame.
  // Its genuine CurrentAid owner validates the body and actual action. Both
  // captured Unarmed0/Default1 selections use the same race branch; the
  // numeric mask grants no actor, animation or physical-write authority.
  // UniqueNpc keeps4.
  if (facts.nativeFlags !== 0xab || facts.nativeScale !== 4) fail('selected native scale/flags required')
  let scale = 4
  if (family === 2) {
    if (actor.id !== '0' || (aid & ~0x7ffc1) >>> 0 !== 0x28000000 || originalCurrentAidCritterRace(aid) !== 0)
      fail('unreviewed source Critter autoscale selector')
    scale = 3
  } else if (family !== 13) fail('unreviewed source autoscale family')
  if (
    definition.layers.length !== 2 ||
    definition.frameCount < 1 ||
    definition.frameCount > 128 ||
    Math.floor(1000 / definition.fps) < 1
  )
    fail('selected native pair metadata is unsupported')
  const rotation = originalCurrentAidRotation(aid),
    foreWord = setOriginalEyeCandyArtScale(setOriginalEyeCandyArtRotation(facts.foreWord, rotation), scale),
    backWord = setOriginalEyeCandyArtScale(setOriginalEyeCandyArtRotation(facts.backWord, rotation), scale),
    work = _self._p_currentWork(draft),
    row = work.after.rows.get(actor)!,
    fore = row.fore.indexOf(EMPTY_WORD)
  //004CCD20 initializes duplicate-limit parameter[8] to-1, disabling the
  // positive duplicate-number gate. First-empty seven-slot capacity still applies.
  if (Set.prototype.has.call(_self._p_currentFlags.get(actor)!.storage, 'Destroyed'))
    fail('source actor was destroyed during playback admission')
  if (fore < 0) return
  if (!_self._p_currentSetter(work, actor, 6, fore, foreWord, draft))
    fail('source actor lifecycle changed during fore setter')
  const back = row.back.indexOf(EMPTY_WORD)
  if (back < 0) {
    _self._p_currentSetter(work, actor, 6, fore, EMPTY_WORD, draft)
    return
  }
  if (!_self._p_currentSetter(work, actor, 7, back, backWord, draft))
    fail('source actor lifecycle changed during back setter')
  if (playFlags === 1) {
    //431E50 starts BOTH words at the final frame.431C40 subsequently
    // decrements fore before back; it does not reverse/remove an old play.
    _self._p_currentSetter(
      work,
      actor,
      6,
      fore,
      setOriginalEyeCandyArtFrame(foreWord, definition.frameCount - 1, definition.frameCount),
      draft,
    )
    _self._p_currentSetter(
      work,
      actor,
      7,
      back,
      setOriginalEyeCandyArtFrame(backWord, definition.frameCount - 1, definition.frameCount),
      draft,
    )
  }
  if (work.after.allocations.length >= 512 || work.after.sequence >= Number.MAX_SAFE_INTEGER)
    fail('current-word continuation budget exhausted')
  const interval = Math.floor(1000 / definition.fps)
  if (!clock(work.after.animationMs + definition.frameCount * interval))
    fail('current-word animation deadline exhausted')
  const provenance: OriginalOverlayPlayProvenance = Object.freeze({
    effectId: randomBytes(16).toString('hex'),
    playSequence: work.after.sequence + 1,
    beginAnimationMs: work.after.animationMs,
    rotation,
    nativeScaleCode: scale,
    catalogIdentity: content.identity,
    definitionIdentity: definition.identity,
  })
  work.after.allocations.push({
    ...provenance,
    ...(id === 1136 ? { nativeSpell: Object.freeze({ definitionId: 1136 as const, playFlags }) } : {}),
    actor,
    fore,
    back,
    interval,
    frameCount: definition.frameCount,
    nextMs: work.after.animationMs + interval,
  })
  row.foreOwners[fore] = provenance.effectId
  row.backOwners[back] = provenance.effectId
  if (work.events.length + _self._p_queue.length >= 1000) fail('current-word event queue exhausted')
  work.events.push(
    Object.freeze({
      namespace: 'spell',
      event: Object.freeze({
        version: 1,
        epoch: work.epoch,
        sequence: ++work.after.sequence,
        effectId: provenance.effectId,
        definitionId: id,
        catalogIdentity: content.identity,
        actorId: actor.id,
        actorIncarnation: _self._p_actorIncarnation(actor),
        rotation,
        beginAnimationMs: work.after.animationMs,
        overlaySlots: Object.freeze({ fore, back }),
        revision: 0,
        mapId: authorityMapId(entity.map)!,
      }),
    }),
  )
  _self._p_reviewCurrent()
  if (readAuthorityResourceRevision(o.resources) !== prefix) fail('resource provider changed source playback prefix')
}
