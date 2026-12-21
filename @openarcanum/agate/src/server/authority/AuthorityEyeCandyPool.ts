// SPDX-License-Identifier: GPL-3.0-or-later
import { randomBytes } from 'node:crypto'
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type {
  EyeCandyNamespace,
  EyeCandyPlaybackAction,
  EyeCandyPlaybackState,
  ScriptEyeCandyDefinition,
  ScriptEyeCandyState,
} from '../../shared/render/ScriptEyeCandy'
import {
  assertOriginalScriptEyeCandyContent,
  type OriginalScriptEyeCandyContent,
} from './OriginalScriptEyeCandyContent'
import {
  assertOriginalSpellEyeCandyContent,
  readOriginalSpellEyeCandyNativeFacts,
  readOriginalSpellEyeCandyArtMetadata,
  type OriginalSpellEyeCandyContent,
} from './OriginalSpellEyeCandyContent'
import {
  assertOriginalAnimEyeCandyContent,
  readOriginalDamageEyeCandyArtMetadata,
  type OriginalAnimEyeCandyContent,
} from './OriginalAnimEyeCandyContent'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { OriginalEyeCandyArtMetadata } from './OriginalScriptEyeCandyContent'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from './OriginalObjectLightContent'
import { activeAuthorityMap, authorityMapId, sameAuthorityWorld } from './AuthorityWorldScope'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import Flags from '../../shared/Flags'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import AuthorityObjectLights from './AuthorityObjectLights'
import AuthorityOriginalCurrentAid, {
  assertAuthorityOriginalCurrentAid,
  readAuthorityOriginalCurrentAid,
  readAuthorityOriginalCurrentAidPresentation,
  readAuthorityOriginalPcAidMap,
} from './AuthorityOriginalCurrentAid'
import type { PreparedPartyPlacement } from './AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from './AuthorityPartyPlacementPhysical'
import { originalCurrentAidRotation, originalCurrentAidCritterRace } from '../../shared/entity/OriginalCurrentAid'
import {
  setOriginalEyeCandyArtRotation,
  setOriginalEyeCandyArtScale,
  setOriginalEyeCandyArtFrame,
  originalEyeCandyArtFrame,
  decodeOriginalEyeCandyArtId,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
} from './AuthorityOriginalSourceRestore'
import {
  readOriginalOverlayPresentation,
  type OriginalOverlayPresentationState,
} from '../../shared/render/OriginalOverlayPresentation'
import { readSourceEyeCandyScale, sourceEyeCandyDrawingPercent } from '../../shared/render/ScriptEyeCandy'
import {
  readOriginalOverlayCurrentWordSnapshot,
  type OriginalOverlayCurrentWordSnapshot,
  type OriginalOverlayCurrentWordLane,
  type OriginalOverlayPlayProvenance,
} from './OriginalOverlayCurrentWordSnapshot'
import {
  clock,
  damageRoutes,
  fail,
  namespace,
  occupiedWords,
  owners,
  type Actor,
  type ActorSlots,
  type Allocation,
  type AuthorityEyeCandyPoolOptions,
  type AuthorityEyeCandyPoolWorldOptions,
  type AuthorityEyeCandyPublicationContext,
  type Content,
  type CurrentDraft,
  type CurrentFlags,
  type CurrentWorld,
  type NativeDamageRestoreRows,
  type OriginalOverlayCurrentWordsOptions,
  type Reservation,
} from './eyecandy-pool/support'
import {
  _p_captureActor as __p_captureActorImpl,
  _p_definition as __p_definitionImpl,
  assertBindings as _assertBindingsImpl,
  assertSourceSceneryTargetsExcluded as _assertSourceSceneryTargetsExcludedImpl,
  _p_ownedNativeDamage as __p_ownedNativeDamageImpl,
  assertSourceActorNoActiveEffects as _assertSourceActorNoActiveEffectsImpl,
  assertSourceActorRestoreNoActiveEffects as _assertSourceActorRestoreNoActiveEffectsImpl,
  assertSourceActorPoseEffects as _assertSourceActorPoseEffectsImpl,
  _p_presentationEffects as __p_presentationEffectsImpl,
  _p_damageScope as __p_damageScopeImpl,
  nativeDamageMetadata as _nativeDamageMetadataImpl,
  assertNativeDamageRestore as _assertNativeDamageRestoreImpl,
  _p_damageRestoreImage as __p_damageRestoreImageImpl,
  nativeDamageWriteFore as _nativeDamageWriteForeImpl,
  _p_initializeCurrentWords as __p_initializeCurrentWordsImpl,
  _p_appendNativeDamageActor as __p_appendNativeDamageActorImpl,
  _p_reviewCurrent as __p_reviewCurrentImpl,
  _p_writeCurrentFlags as __p_writeCurrentFlagsImpl,
  _p_currentWork as __p_currentWorkImpl,
  _p_reviewCurrentWork as __p_reviewCurrentWorkImpl,
  reserveNpcCorpseClock as _reserveNpcCorpseClockImpl,
  reserveNpcDestructionClock as _reserveNpcDestructionClockImpl,
  adoptNpcDestructionLifecycles as _adoptNpcDestructionLifecyclesImpl,
  adoptPcCorpseLifecycle as _adoptPcCorpseLifecycleImpl,
  adoptNpcCorpseLifecycle as _adoptNpcCorpseLifecycleImpl,
  prepareFinalizedWorld as _prepareFinalizedWorldImpl,
  currentWords as _currentWordsImpl,
  currentWordLanes as _currentWordLanesImpl,
  currentWordPresentation as _currentWordPresentationImpl,
  prepareMapActivation as _prepareMapActivationImpl,
  _p_currentImage as __p_currentImageImpl,
  prepareCurrentWordRestore as _prepareCurrentWordRestoreImpl,
  prepareCurrentWordRegistration as _prepareCurrentWordRegistrationImpl,
  _p_currentSetter as __p_currentSetterImpl,
  _p_removeCurrent as __p_removeCurrentImpl,
  _p_playCurrent as __p_playCurrentImpl,
} from './eyecandy-pool/methods-1'
import {
  stageAdvance as _stageAdvanceImpl,
  advance as _advanceImpl,
  _p_play as __p_playImpl,
  _p_step as __p_stepImpl,
  stageRemoveOverlay as _stageRemoveOverlayImpl,
  state as _stateImpl,
  drain as _drainImpl,
  clear as _clearImpl,
} from './eyecandy-pool/methods-2'
export {
  assertAuthorityEyeCandyPool,
  type AuthorityEyeCandyPoolOptions,
  type AuthorityEyeCandyPoolWorldOptions,
  type AuthorityEyeCandyPublicationContext,
  type OriginalOverlayCurrentWords,
  type OriginalOverlayCurrentWordsOptions,
} from './eyecandy-pool/support'

export default class AuthorityEyeCandyPool {
  _p_options: AuthorityEyeCandyPoolWorldOptions | null
  readonly _p_contents = new Map<EyeCandyNamespace, Content>()
  _p_originalEmptyOverlays: OriginalObjectLightContent | null = null
  readonly _p_actors = new Map<string, Actor>()
  readonly _p_slots = new Map<Actor, ActorSlots>()
  readonly _p_active = new Set<Allocation>()
  readonly _p_reservations = new Map<object, Reservation>()
  readonly _p_queue: EyeCandyPlaybackAction[] = []
  _p_epoch: number
  _p_sequence = 0
  _p_animationMs = 0
  _p_fractionMs = 0
  _p_currentOptions: OriginalOverlayCurrentWordsOptions | null = null
  _p_currentWorld: CurrentWorld | null = null
  _p_currentRevision = 0
  _p_currentDrafts = new WeakMap<ScriptTransactionDraft, CurrentDraft>()
  _p_currentPending: CurrentDraft | null = null
  readonly _p_currentFlags = new Map<Actor, CurrentFlags>()
  _p_currentRestore: object | null = null
  _p_currentRegistry: (() => unknown) | null = null
  _p_currentRestoreBlocked = false
  _p_nativeDamage: Readonly<{
    world: WeakRef<AuthorityOriginalSpellWorld>
    grant: object
    content: OriginalAnimEyeCandyContent
  }> | null = null
  _p_currentIncarnations = new Map<Actor, string>()
  constructor(options: AuthorityEyeCandyPoolOptions) {
    if (typeof options.epoch !== 'function' || typeof options.assertDraft !== 'function')
      fail('explicit epoch and genuine draft services required')
    this._p_options = Object.freeze({
      map: options.map,
      actors: Object.freeze([]),
      epoch: options.epoch.bind(options),
      assertDraft: options.assertDraft.bind(options),
    })
    if (options.script) {
      assertOriginalScriptEyeCandyContent(options.script)
      this._p_contents.set('script', options.script)
    }
    if (options.spell) {
      assertOriginalSpellEyeCandyContent(options.spell)
      this._p_contents.set('spell', options.spell)
    }
    if (!this._p_contents.size) fail('at least one genuine source catalog required')
    if (options.originalEmptyOverlays !== undefined) {
      assertOriginalObjectLightContent(options.originalEmptyOverlays)
      this._p_originalEmptyOverlays = options.originalEmptyOverlays
    }
    this._p_epoch = options.epoch()
    if (!clock(this._p_epoch) || this._p_epoch < 1) fail('invalid world epoch')
    const manager = options.map.entityManager as unknown
    if (!(manager instanceof Manager) || !options.actors.length || options.actors.length > 4096)
      fail('genuine actor world required')
    for (const scope of this._p_contents.keys())
      for (const definition of this._p_content(scope).projection().definitions) {
        if (definition.layers.some(layer => layer.stages.length !== 1))
          fail('this host requires reviewed single-rotation effects')
      }
    for (const { id, entity } of options.actors) this._p_captureActor(id, entity)
    owners.add(this)
    try {
      for (const actor of this._p_actors.values()) actor.validate()
      if (options.originalCurrentWords !== undefined) this._p_initializeCurrentWords(options.originalCurrentWords)
    } catch (error) {
      this.clear()
      throw error
    }
  }
  /** Captures the actual allocation and immutable source, never a saved ID.
   * Native pairing may append its genuine primary actor before play starts. */
  _p_captureActor(id: string, entity: AuthorityEntity) {
    return __p_captureActorImpl(this, id, entity)
  }
  _p_live(): AuthorityEyeCandyPoolWorldOptions {
    const options = this._p_options
    if (!options || !owners.has(this)) fail('world was retired')
    return options
  }
  _p_content(scope: EyeCandyNamespace): Content {
    const content = this._p_contents.get(scope)
    if (!content) fail(`no admitted ${scope} catalog`)
    if (scope === 'script') assertOriginalScriptEyeCandyContent(content)
    else assertOriginalSpellEyeCandyContent(content)
    return content
  }
  _p_definition(scope: EyeCandyNamespace, id: number) {
    return __p_definitionImpl(this, scope, id)
  }
  /** Read-only pairing check for the already admitted shared slot owner.
   * Stable ID equality alone does not identify an actor in another world. */
  assertBindings(map: AuthorityMap, actors: readonly { readonly id: string; readonly entity: AuthorityEntity }[]) {
    return _assertBindingsImpl(this, map, actors)
  }
  assertContent(scope: EyeCandyNamespace, content: Content): void {
    this._p_live()
    namespace(scope)
    if (this._p_content(scope) !== content) fail('content belongs to another pool')
  }
  /** Exact opt-in source policy pairing; grants no slot, write or new actor. */
  assertOriginalEmptyOverlays(expectedContent: OriginalObjectLightContent): void {
    this._p_live()
    assertOriginalObjectLightContent(expectedContent)
    if (this._p_originalEmptyOverlays !== expectedContent)
      fail('initial source overlay content belongs to another policy')
    for (const actor of this._p_actors.values()) actor.validate()
  }
  /** The Source effect target set is closed at construction: restore and
   * registration retain these same actor records. Authenticate that policy
   * without reading pending overlay words. This excludes runtime Scenery FX
   * targets only; initial Scenery overlays and native fire animation bootstrap
   * require separate source proof at the query which reaches them. */
  assertSourceSceneryTargetsExcluded(map: AuthorityMap, expected: OriginalOverlayCurrentWordsOptions) {
    return _assertSourceSceneryTargetsExcludedImpl(this, map, expected)
  }
  /** Target records are fixed across current publication/registration/restore. */
  assertSourceActorTargetsExcluded(
    map: AuthorityMap,
    expected: OriginalOverlayCurrentWordsOptions,
    actor: AuthorityEntity,
  ): void {
    assertSourceSceneryTargetsExcluded.call(this, map, expected)
    if (this._p_contents.has('script')) fail('selected actor exclusion does not admit a Script FX writer')
    for (const target of this._p_actors.values())
      if (target.validate() === actor) fail('selected actor is an actual Source effect target')
  }
  /** A declared defender is already a real Salve target. Its standing-turn
   * role does not borrow Lukan's excluded-target policy. Read the defining
   * committed and pending ledgers; mixed active FX remain unsupported. */
  _p_ownedNativeDamage(actor: Actor, play: Readonly<{
      nativeDamage?: Readonly<{ definitionId: number }> | null
      effectId: string
      fore: number
      back: number
      catalogIdentity: string
      definitionIdentity: string
    }>, prefix: 'before' | 'current' | 'restore' = 'current') {
    return __p_ownedNativeDamageImpl(this, actor, play, prefix)
  }
  assertSourceActorNoActiveEffects(map: AuthorityMap, expected: OriginalOverlayCurrentWordsOptions, actor: AuthorityEntity) {
    return _assertSourceActorNoActiveEffectsImpl(this, map, expected, actor)
  }
  assertSourceActorRestoreNoActiveEffects(input: unknown, actor: AuthorityEntity) {
    return _assertSourceActorRestoreNoActiveEffectsImpl(this, input, actor)
  }
  /**42C0F0 installs body rotation through43EB30. That setter preserves the
   * separate overlay words, and43F710's animation branch is Scenery-only.
   * Authenticate both actual ledgers before a separately authorized pose
   * writer proceeds; this grants no effect cleanup or death transition. */
  assertSourceActorPoseEffects(map: AuthorityMap, expected: OriginalOverlayCurrentWordsOptions, actor: AuthorityEntity) {
    return _assertSourceActorPoseEffectsImpl(this, map, expected, actor)
  }
  /** Reading a body does not rotate, terminate or mutate its effects. The
   * actual word ledger may contain authenticated spell pairs as well as the
   * independently owned native damage. Death writers keep their separate
   * exclusion; pose writers authenticate the two actual ledgers above. */
  assertSourceActorPresentationEffects(
    map: AuthorityMap,
    expected: OriginalOverlayCurrentWordsOptions,
    actor: AuthorityEntity,
  ): void {
    assertSourceSceneryTargetsExcluded.call(this, map, expected)
    if (this._p_currentPending || this._p_currentRestore || this._p_contents.has('script'))
      fail('body publication requires committed Source effects')
    this._p_presentationEffects(this.currentWordSnapshot(), actor, 'current')
  }
  _p_presentationEffects(image: OriginalOverlayCurrentWordSnapshot, actor: AuthorityEntity, prefix: 'before' | 'current' | 'restore') {
    return __p_presentationEffectsImpl(this, image, actor, prefix)
  }
  assertSourceActorRestorePresentationEffects(input: unknown, actor: AuthorityEntity): void {
    this._p_live()
    this._p_reviewCurrent()
    const image = readOriginalOverlayCurrentWordSnapshot(
      input,
      this._p_content('spell') as OriginalSpellEyeCandyContent,
      this._p_originalEmptyOverlays!,
      this._p_nativeDamage?.content,
    )
    this._p_presentationEffects(image, actor, 'restore')
  }
  /** Native-word mode is opt-in and cannot be checkpointed/reset yet. */
  get usesOriginalOverlayWords(): boolean {
    return this._p_currentOptions !== null
  }
  /** Bind the same current7/7/4 store to a distinct genuine World policy.
   * Native goals retain their own clock, selection and callback lifetime. */
  bindNativeDamage(world: AuthorityOriginalSpellWorld, grant: object, content: OriginalAnimEyeCandyContent): void {
    this._p_reviewCurrent()
    assertOriginalAnimEyeCandyContent(content)
    if (this._p_nativeDamage || this._p_currentPending || this._p_currentRestore)
      fail('native damage binding requires an unreserved source store')
    damageRoutes().assertAuthorityOriginalDamageOverlayBinding(world, this, grant, content)
    this._p_appendNativeDamageActor(world, grant, content)
    this._p_nativeDamage = Object.freeze({ world: new WeakRef(world), grant, content })
  }
  _p_damageScope(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    return __p_damageScopeImpl(this, world, grant, draft)
  }
  nativeDamageForeWords(
    world: AuthorityOriginalSpellWorld,
    grant: object,
    draft: ScriptTransactionDraft,
  ): readonly number[] {
    const { actor, work } = this._p_damageScope(world, grant, draft)
    return Object.freeze([...work.after.rows.get(actor)!.fore])
  }
  nativeActorOverlayBits(world: AuthorityOriginalSpellWorld, grant: object, entity: AuthorityEntity): number {
    const binding = this._p_nativeDamage
    if (!binding || binding.world.deref() !== world || binding.grant !== grant)
      fail('actual Native overlay flag owner required')
    const actor = [...this._p_actors.values()].find(actor => actor.entity.deref() === entity)
    if (!actor || actor.validate() !== entity) fail('Native overlay flag actor differs')
    this._p_reviewCurrent()
    this._p_checkCurrentFlags(this._p_currentWorld!)
    const flags = occupiedWords(this._p_currentWorld!.rows.get(actor)!)
    return (flags[0] ? 0x8000 : 0) | (flags[1] ? 0x10000 : 0)
  }
  nativeDamageMetadata(world: AuthorityOriginalSpellWorld, grant: object, word: number, draft: ScriptTransactionDraft) {
    return _nativeDamageMetadataImpl(this, world, grant, word, draft)
  }
  /** Publication fence only. Numeric goal restoration cannot invent a play
   * in this independent source store; its real restore must have joined. */
  assertNativeDamageRestore(world: AuthorityOriginalSpellWorld, grant: object, rows: readonly {
      readonly actor: AuthorityEntity
      readonly effectId: string
      readonly definitionId: number
      readonly foreIndex: number
      readonly started: boolean
    }[]) {
    return _assertNativeDamageRestoreImpl(this, world, grant, rows)
  }
  _p_damageRestoreReading(
    generation: AuthorityOriginalSourceRestoreGeneration | undefined,
    phase: AuthorityOriginalSourceRestorePhase,
  ) {
    const binding = this._p_nativeDamage
    if (!binding) return null
    const world = binding.world.deref()
    if (!world) fail('native damage World expired')
    return damageRoutes().readAuthorityOriginalDamageOverlayRestore(world, this, binding.grant, generation!, phase)
  }
  _p_damageRestoreImage(saved: OriginalOverlayCurrentWordSnapshot, rows: NativeDamageRestoreRows | null) {
    return __p_damageRestoreImageImpl(this, saved, rows)
  }
  nativeDamageWriteFore(world: AuthorityOriginalSpellWorld, grant: object, index: number, word: number, draft: ScriptTransactionDraft) {
    return _nativeDamageWriteForeImpl(this, world, grant, index, word, draft)
  }
  _p_initializeCurrentWords(options: OriginalOverlayCurrentWordsOptions) {
    return __p_initializeCurrentWordsImpl(this, options)
  }
  _p_appendNativeDamageActor(world: AuthorityOriginalSpellWorld, grant: object, content: OriginalAnimEyeCandyContent) {
    return __p_appendNativeDamageActorImpl(this, world, grant, content)
  }
  _p_reviewCurrent() {
    return __p_reviewCurrentImpl(this)
  }
  _p_actorIncarnation(actor: Actor): string {
    return this._p_currentOptions
      ? (this._p_currentIncarnations.get(actor) ?? fail('source actor incarnation unavailable'))
      : actor.incarnation
  }
  _p_checkCurrentFlags(state: CurrentWorld): void {
    for (const [actor, row] of state.rows) {
      const binding = this._p_currentFlags.get(actor)!,
        expected = occupiedWords(row)
      if (
        Set.prototype.has.call(binding.storage, 'HasOverlays') !== expected[0] ||
        Set.prototype.has.call(binding.storage, 'HasUnderlays') !== expected[1]
      )
        fail('current overlay-owned flags changed')
    }
  }
  _p_writeCurrentFlags(state: CurrentWorld, touched: ReadonlySet<Actor>) {
    return __p_writeCurrentFlagsImpl(this, state, touched)
  }
  _p_currentWork(draft: ScriptTransactionDraft) {
    return __p_currentWorkImpl(this, draft)
  }
  _p_reviewCurrentWork(work: CurrentDraft, phase: 'preparing' | 'sealed' | 'applied') {
    return __p_reviewCurrentWorkImpl(this, work, phase)
  }
  _p_closeCurrentWork(work: CurrentDraft, phase: 'published' | 'undone' | 'discarded'): void {
    work.phase = phase
    work.events.length = 0
    work.touched.clear()
    if (this._p_currentPending === work) this._p_currentPending = null
  }
  /** Revoked-draft-safe lookup of this owner's private operation receipt. */
  hasCurrentWordOperations(draft: ScriptTransactionDraft): boolean {
    if (!this._p_currentOptions) return false
    this._p_reviewCurrent()
    const work = this._p_currentDrafts.get(draft)
    if (!work) return false
    this._p_reviewCurrentWork(work, 'preparing')
    return true
  }
  /** Called once by the common world finalizer, after the draft is revoked. */
  reservePcCorpseClock(
    owner: import('./AuthorityOriginalPcCorpse').default,
    world: import('./AuthorityOriginalSpellWorld').default,
    draft: ScriptTransactionDraft,
  ): void {
    const s = (
      require('./AuthorityOriginalPcCorpse') as typeof import('./AuthorityOriginalPcCorpse')
    ).readAuthorityPcCorpseOperation(owner, world, draft, 'admission')
    if (s.pool !== this) fail('actual corpse overlay pool required')
    this._p_currentWork(draft)
  }
  reserveNpcCorpseClock(owner: import('./AuthorityOriginalNpcCorpse').default, world: import('./AuthorityOriginalSpellWorld').default, draft: ScriptTransactionDraft) {
    return _reserveNpcCorpseClockImpl(this, owner, world, draft)
  }
  reserveNpcDestructionClock(owner: import('./AuthorityOriginalNpcDestruction').default, world: import('./AuthorityOriginalSpellWorld').default, draft: ScriptTransactionDraft) {
    return _reserveNpcDestructionClockImpl(this, owner, world, draft)
  }
  adoptNpcDestructionLifecycles(owner: import('./AuthorityOriginalNpcDestruction').default, world: import('./AuthorityOriginalSpellWorld').default, draft: ScriptTransactionDraft) {
    return _adoptNpcDestructionLifecyclesImpl(this, owner, world, draft)
  }
  adoptPcCorpseLifecycle(owner: import('./AuthorityOriginalPcCorpse').default, world: import('./AuthorityOriginalSpellWorld').default, draft: ScriptTransactionDraft) {
    return _adoptPcCorpseLifecycleImpl(this, owner, world, draft)
  }
  adoptNpcCorpseLifecycle(owner: import('./AuthorityOriginalNpcCorpse').default, world: import('./AuthorityOriginalSpellWorld').default, draft: ScriptTransactionDraft) {
    return _adoptNpcCorpseLifecycleImpl(this, owner, world, draft)
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft) {
    return _prepareFinalizedWorldImpl(this, draft)
  }
  /** Detached diagnostic/current-state view; never a restore or actor grant. */
  currentWords(targetId: string) {
    return _currentWordsImpl(this, targetId)
  }
  /** Committed lane state, independent of delivery drain and historical event
   * age. Aliased native continuations can advance the two visible frames apart. */
  currentWordLanes() {
    return _currentWordLanesImpl(this)
  }
  /** Public current-lane projection, authenticated by the genuine source AID
   * geometry provider. Raw words/source provenance stay private. This is a
   * current frame image, never historical event replay or a new expiry clock. */
  currentWordPresentation(context: AuthorityEyeCandyPublicationContext) {
    return _currentWordPresentationImpl(this, context)
  }
  /** Private bounded source image. Reads never expire or step a continuation. */
  currentWordSnapshot(): OriginalOverlayCurrentWordSnapshot {
    this._p_synchronizeEpoch()
    this._p_reviewCurrent()
    this._p_checkCurrentFlags(this._p_currentWorld!)
    if (this._p_currentPending || this._p_currentRestore) fail('snapshot requires no outstanding source transaction')
    return this._p_currentImage(this._p_currentWorld!)
  }
  /** Travel retires delivery from the previous public map while retaining the
   * native words and their game clock on every registered actor. */
  prepareMapActivation(placement: PreparedPartyPlacement) {
    return _prepareMapActivationImpl(this, placement)
  }
  _p_currentImage(state: CurrentWorld) {
    return __p_currentImageImpl(this, state)
  }
  /** Private reversible image installation. Optional generation is a GENUINE
   * prepared outer restore proof, never a serialized capability/epoch bypass.
   * Root installs it and the AID binding before this downstream participant. */
  prepareCurrentWordRestore(input: unknown, generation?: AuthorityOriginalSourceRestoreGeneration, restoredEpoch?: number, corpse?: {
      readonly owner: import('./AuthorityOriginalPcCorpse').default
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly restore: PreparedAuthoritySpatialMoves
    }, npcCorpse?: {
      readonly owner: import('./AuthorityOriginalNpcCorpse').default
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly restore: PreparedAuthoritySpatialMoves
    }, npcDestruction?: {
      readonly owner: import('./AuthorityOriginalNpcDestruction').default
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly restore: PreparedAuthoritySpatialMoves
    }) {
    return _prepareCurrentWordRestoreImpl(this, input, generation, restoredEpoch, corpse, npcCorpse, npcDestruction)
  }
  /** Rebind ONLY the genuine registry edge. Committed native words, queued
   * delivery, continuation timing, actor incarnation and revision are retained.
   * Outstanding draft work is deliberately not adopted by this narrow path. */
  prepareCurrentWordRegistration(generation: AuthorityOriginalSourceRestoreGeneration, draft?: ScriptTransactionDraft) {
    return _prepareCurrentWordRegistrationImpl(this, generation, draft)
  }
  _p_currentSetter(work: CurrentDraft, actor: Actor, kind: 6 | 7, index: number, word: number, draft: ScriptTransactionDraft) {
    return __p_currentSetterImpl(this, work, actor, kind, index, word, draft)
  }
  _p_removeCurrent(targetId: string, kind: 6 | 7 | 8, index: number, draft: ScriptTransactionDraft) {
    return __p_removeCurrentImpl(this, targetId, kind, index, draft)
  }
  _p_playCurrent(scope: EyeCandyNamespace, targetId: string | null, id: number, draft: ScriptTransactionDraft, playFlags: 0 | 1 = 0) {
    return __p_playCurrentImpl(this, scope, targetId, id, draft, playFlags)
  }
  /** The same genuine script draft owns animation clock, frames and expiry.
   * Uses the existing normalized real-elapsed clamp, not native wall-time parity. */
  stageAdvance(elapsedMs: number, paused: boolean, draft: ScriptTransactionDraft) {
    return _stageAdvanceImpl(this, elapsedMs, paused, draft)
  }
  _p_synchronizeEpoch(): void {
    const epoch = this._p_live().epoch()
    if (!clock(epoch) || epoch < this._p_epoch) fail('invalid world epoch')
    if (epoch !== this._p_epoch) {
      if (this._p_currentOptions) fail('source current words require restored-world recomposition')
      this.reset()
      this._p_epoch = epoch
    }
  }
  _p_retire(allocation: Allocation): void {
    this._p_active.delete(allocation)
    const slots = this._p_slots.get(allocation.actor)
    if (slots) {
      if (slots.fore[allocation.fore] === allocation) slots.fore[allocation.fore] = null
      if (allocation.back !== null && slots.back[allocation.back] === allocation) slots.back[allocation.back] = null
      if (!slots.fore.some(Boolean) && !slots.back.some(Boolean)) this._p_slots.delete(allocation.actor)
    }
  }
  _p_remove(actor: Actor, kind: 6 | 7, index: number): void {
    const slots = this._p_slots.get(actor),
      lane = kind === 6 ? 'fore' : 'back',
      allocation = slots?.[lane][index]
    if (!slots || !allocation) return
    slots[lane][index] = null
    // A scalar field write does not cancel the paired layer or its clock.
    if (!slots.fore.includes(allocation) && !slots.back.includes(allocation)) this._p_active.delete(allocation)
    if (!slots.fore.some(Boolean) && !slots.back.some(Boolean)) this._p_slots.delete(actor)
  }
  _p_expire(): void {
    for (const allocation of this._p_active) if (allocation.until <= this._p_animationMs) this._p_retire(allocation)
  }
  advance(elapsedMs: number, paused: boolean) {
    return _advanceImpl(this, elapsedMs, paused)
  }
  _p_play(scope: EyeCandyNamespace, targetId: string | null, id: number, draft: ScriptTransactionDraft, playFlags: 0 | 1 = 0) {
    return __p_playImpl(this, scope, targetId, id, draft, playFlags)
  }
  _p_step(token: object, step: 'review' | 'apply' | 'publish' | 'close') {
    return __p_stepImpl(this, token, step)
  }
  playScript(targetId: string | null, definitionId: number, draft: ScriptTransactionDraft): void {
    this._p_play('script', targetId, definitionId, draft)
  }
  /** Exact selected 43ECF0 scalar clear. The modern presentation profile owns
   * seven fore/back fields; four native underlays are not admitted here. */
  stageRemoveOverlay(targetId: string, kind: 6 | 7 | 8, index: number, draft: ScriptTransactionDraft) {
    return _stageRemoveOverlayImpl(this, targetId, kind, index, draft)
  }
  playSpellComponent(
    targetId: string | null,
    spellId: number,
    componentIndex: number,
    draft: ScriptTransactionDraft,
    playFlags: 0 | 1 = 0,
  ): void {
    if ((spellId !== 150 && spellId !== 189) || componentIndex !== 2)
      fail('unsupported original spell EyeCandy component')
    this._p_play('spell', targetId, spellId === 189 ? 1136 : 902, draft, playFlags)
  }
  state(scope: EyeCandyNamespace, mapId: string) {
    return _stateImpl(this, scope, mapId)
  }
  states(mapId: string): EyeCandyPlaybackState {
    return Object.freeze({ script: this.state('script', mapId), spell: this.state('spell', mapId) })
  }
  /** Mixed worlds drain once, then preserve this global order across lanes.
   * The optional scope is solely backwards-compatible standalone facade API. */
  drain(context: AuthorityEyeCandyPublicationContext, scope?: EyeCandyNamespace) {
    return _drainImpl(this, context, scope)
  }
  reset(): void {
    this._p_live()
    if (this._p_currentOptions) fail('source current words cannot reset without checkpoint composition')
    this._p_reservations.clear()
    this._p_queue.length = 0
    this._p_slots.clear()
    this._p_active.clear()
    this._p_sequence = 0
    this._p_animationMs = 0
    this._p_fractionMs = 0
  }
  clear() {
    return _clearImpl(this)
  }
}

export const assertSourceSceneryTargetsExcluded = AuthorityEyeCandyPool.prototype.assertSourceSceneryTargetsExcluded
export function assertAuthoritySourceSceneryEffectTargetsExcluded(
  pool: AuthorityEyeCandyPool,
  map: AuthorityMap,
  expected: OriginalOverlayCurrentWordsOptions,
): void {
  assertSourceSceneryTargetsExcluded.call(pool, map, expected)
}

export const sourceActorTargetsExcluded = AuthorityEyeCandyPool.prototype.assertSourceActorTargetsExcluded
export const sourceActorNoEffects = AuthorityEyeCandyPool.prototype.assertSourceActorNoActiveEffects,
  sourceActorRestoreNoEffects = AuthorityEyeCandyPool.prototype.assertSourceActorRestoreNoActiveEffects
export const sourceActorPoseEffects = AuthorityEyeCandyPool.prototype.assertSourceActorPoseEffects
export function assertAuthoritySourceActorPoseEffects(
  owner: AuthorityEyeCandyPool,
  map: AuthorityMap,
  expected: OriginalOverlayCurrentWordsOptions,
  actor: AuthorityEntity,
): void {
  sourceActorPoseEffects.call(owner, map, expected, actor)
}
export const sourceActorPresentationEffects = AuthorityEyeCandyPool.prototype.assertSourceActorPresentationEffects,
  sourceActorRestorePresentationEffects = AuthorityEyeCandyPool.prototype.assertSourceActorRestorePresentationEffects
export function assertAuthoritySourceActorPresentationEffects(
  owner: AuthorityEyeCandyPool,
  map: AuthorityMap,
  expected: OriginalOverlayCurrentWordsOptions,
  actor: AuthorityEntity,
): void {
  sourceActorPresentationEffects.call(owner, map, expected, actor)
}
export function assertAuthoritySourceActorRestorePresentationEffects(
  owner: AuthorityEyeCandyPool,
  input: unknown,
  actor: AuthorityEntity,
): void {
  sourceActorRestorePresentationEffects.call(owner, input, actor)
}
export function assertAuthoritySourceActorNoActiveEffects(
  owner: AuthorityEyeCandyPool,
  map: AuthorityMap,
  expected: OriginalOverlayCurrentWordsOptions,
  actor: AuthorityEntity,
): void {
  sourceActorNoEffects.call(owner, map, expected, actor)
}
export function assertAuthoritySourceActorRestoreNoActiveEffects(
  owner: AuthorityEyeCandyPool,
  input: unknown,
  actor: AuthorityEntity,
): void {
  sourceActorRestoreNoEffects.call(owner, input, actor)
}
export function assertAuthoritySourceActorEffectTargetsExcluded(
  owner: AuthorityEyeCandyPool,
  map: AuthorityMap,
  expected: OriginalOverlayCurrentWordsOptions,
  actor: AuthorityEntity,
): void {
  sourceActorTargetsExcluded.call(owner, map, expected, actor)
}

export const overlayWordSnapshot = AuthorityEyeCandyPool.prototype.currentWordSnapshot,
  overlayWordRestore = AuthorityEyeCandyPool.prototype.prepareCurrentWordRestore
export function snapshotAuthorityOriginalOverlayWords(
  owner: AuthorityEyeCandyPool,
): OriginalOverlayCurrentWordSnapshot {
  return Reflect.apply(overlayWordSnapshot, owner, [])
}
export function prepareAuthorityOriginalOverlayWordRestore(
  owner: AuthorityEyeCandyPool,
  ...args: Parameters<AuthorityEyeCandyPool['prepareCurrentWordRestore']>
): ReturnType<AuthorityEyeCandyPool['prepareCurrentWordRestore']> {
  return Reflect.apply(overlayWordRestore, owner, args)
}
