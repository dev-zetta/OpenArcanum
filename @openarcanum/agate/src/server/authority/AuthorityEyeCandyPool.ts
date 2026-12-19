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
export { readOriginalOverlayCurrentWordSnapshot } from './OriginalOverlayCurrentWordSnapshot'
export type {
  OriginalOverlayCurrentWordSnapshot,
  OriginalOverlayCurrentWordLane,
} from './OriginalOverlayCurrentWordSnapshot'

export interface OriginalOverlayCurrentWordsOptions {
  readonly profile: 'selected-source-salve-current-words-v1'
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly currentAid: AuthorityOriginalCurrentAid
  readonly resources: AuthorityResources
  readonly scripts: AuthorityScripts
  readonly lights: AuthorityObjectLights
}
export interface OriginalOverlayCurrentWords {
  readonly fore: readonly number[]
  readonly back: readonly number[]
  readonly underlay: readonly number[]
  readonly animationMs: number
  readonly revision: number
}
interface CurrentWords {
  fore: number[]
  back: number[]
  underlay: number[]
  foreOwners: (string | null)[]
  backOwners: (string | null)[]
}
interface CurrentAllocation extends OriginalOverlayPlayProvenance {
  readonly actor: Actor
  readonly fore: number
  readonly back: number
  readonly interval: number
  readonly frameCount: number
  nextMs: number
  readonly nativeDamage?: Readonly<{ definitionId: number }>
}
interface CurrentWorld {
  rows: Map<Actor, CurrentWords>
  allocations: CurrentAllocation[]
  animationMs: number
  fractionMs: number
  sequence: number
}
interface CurrentDraft {
  readonly before: CurrentWorld
  readonly epoch: number
  readonly revision: number
  after: CurrentWorld
  corpseLifecycle?: Readonly<{ actor: AuthorityEntity; destroyed(): boolean }>
  npcDestructionLifecycles?: readonly Readonly<{ actor: AuthorityEntity; destroyed(): boolean }>[]
  readonly events: EyeCandyPlaybackAction[]
  readonly touched: Set<Actor>
  readonly destroyed: ReadonlyMap<Actor, boolean>
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
  receiptApplied: boolean
}
interface CurrentFlags {
  readonly base: object
  readonly baseFlags: PropertyDescriptor | undefined
  readonly flags: Flags
  readonly storage: Set<string>
  readonly storageDescriptor: PropertyDescriptor | undefined
}
const sourceLights = AuthorityObjectLights.prototype.assertSelectedSourceBindings
const wordInvalidation = AuthorityObjectLights.prototype.stageOverlayWordInvalidation
const sourcePath = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const EMPTY_WORD = 0xffffffff
type NativeDamageRoutes = Pick<
  typeof import('./AuthorityOriginalSpellWorld'),
  | 'assertAuthorityOriginalDamageOverlayBinding'
  | 'assertAuthorityOriginalDamageOverlayActor'
  | 'readAuthorityOriginalDamageOverlayClaim'
  | 'readAuthorityOriginalDamageOverlayRestore'
  | 'publishAuthorityOriginalDamageOverlayRestore'
  | 'readAuthorityOriginalNativeDamageActorEnrollment'
>
type NativeDamageRestoreRows = ReturnType<NativeDamageRoutes['readAuthorityOriginalDamageOverlayRestore']>
let nativeDamageRoutes: NativeDamageRoutes | null = null
function damageRoutes(): NativeDamageRoutes {
  if (!nativeDamageRoutes) {
    const m = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    nativeDamageRoutes = Object.freeze({
      assertAuthorityOriginalDamageOverlayBinding: m.assertAuthorityOriginalDamageOverlayBinding,
      assertAuthorityOriginalDamageOverlayActor: m.assertAuthorityOriginalDamageOverlayActor,
      readAuthorityOriginalDamageOverlayClaim: m.readAuthorityOriginalDamageOverlayClaim,
      readAuthorityOriginalDamageOverlayRestore: m.readAuthorityOriginalDamageOverlayRestore,
      publishAuthorityOriginalDamageOverlayRestore: m.publishAuthorityOriginalDamageOverlayRestore,
      readAuthorityOriginalNativeDamageActorEnrollment: m.readAuthorityOriginalNativeDamageActorEnrollment,
    })
  }
  return nativeDamageRoutes
}
function descriptorEqual(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
  return a === undefined
    ? b === undefined
    : b !== undefined &&
        a.value === b.value &&
        a.get === b.get &&
        a.set === b.set &&
        a.writable === b.writable &&
        a.enumerable === b.enumerable &&
        a.configurable === b.configurable
}
function copyCurrentWorld(value: CurrentWorld): CurrentWorld {
  return {
    rows: new Map(
      [...value.rows].map(([actor, row]) => [
        actor,
        {
          fore: [...row.fore],
          back: [...row.back],
          underlay: [...row.underlay],
          foreOwners: [...row.foreOwners],
          backOwners: [...row.backOwners],
        },
      ]),
    ),
    allocations: value.allocations.map(row => ({ ...row })),
    animationMs: value.animationMs,
    fractionMs: value.fractionMs,
    sequence: value.sequence,
  }
}
function occupiedWords(row: CurrentWords): readonly [boolean, boolean] {
  return [
    row.fore.some(word => word !== EMPTY_WORD) || row.back.some(word => word !== EMPTY_WORD),
    row.underlay.some(word => word !== EMPTY_WORD),
  ]
}

export interface AuthorityEyeCandyPoolWorldOptions {
  readonly map: AuthorityMap
  readonly actors: readonly { readonly id: string; readonly entity: AuthorityEntity }[]
  epoch(): number
  assertDraft(draft: ScriptTransactionDraft): void
}
export interface AuthorityEyeCandyPoolOptions extends AuthorityEyeCandyPoolWorldOptions {
  readonly script?: OriginalScriptEyeCandyContent
  readonly spell?: OriginalSpellEyeCandyContent
  /** Selected INITIAL source emptiness only; no current native word storage,
   * underlay mutation, source cleanup or persistence grant follows. */
  readonly originalEmptyOverlays?: OriginalObjectLightContent
  /** Private current source7/7/4 ledger; no checkpoint or kind8 playback grant. */
  readonly originalCurrentWords?: OriginalOverlayCurrentWordsOptions
}
export interface AuthorityEyeCandyPublicationContext {
  readonly epoch: number
  readonly revision: number
  readonly mapId: string
  readonly mapEpoch?: number
}
type Content = OriginalScriptEyeCandyContent | OriginalSpellEyeCandyContent
interface Actor {
  readonly id: string
  readonly entity: WeakRef<AuthorityEntity>
  readonly incarnation: string
  readonly initialOverlayOwner: OriginalObjectLightOwner | null
  validate(): AuthorityEntity
}
interface Allocation {
  readonly actor: Actor
  readonly until: number
  readonly fore: number
  readonly back: number | null
}
interface ActorSlots {
  readonly fore: (Allocation | null)[]
  readonly back: (Allocation | null)[]
}
type Reservation = { readonly actor: Actor; readonly epoch: number; phase: 'prepared' | 'applied' } & (
  | { readonly namespace: EyeCandyNamespace; readonly definitionId: number }
  | { readonly namespace: 'overlay'; readonly kind: 6 | 7; readonly index: number }
)
const owners = new WeakSet<object>()
function fail(detail: string): never {
  throw Object.assign(new Error(`EyeCandy pool unavailable: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function clock(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}
function namespace(value: unknown): asserts value is EyeCandyNamespace {
  if (value !== 'script' && value !== 'spell') fail('explicit content namespace required')
}
// Separate closure factories: an object reader must not share the primitive
// fallback's captured value context, which would retain that same object.
function weakObjectValue(reference: WeakRef<object>): () => unknown {
  return () => reference.deref()
}
function primitiveValue(value: unknown): () => unknown {
  return () => value
}
function weakValue(value: unknown): () => unknown {
  if (value && (typeof value === 'object' || typeof value === 'function')) return weakObjectValue(new WeakRef(value))
  return primitiveValue(value)
}
export function assertAuthorityEyeCandyPool(value: unknown): asserts value is AuthorityEyeCandyPool {
  if (!value || typeof value !== 'object' || !owners.has(value)) fail('genuine live world pool required')
}

/** One foreground[7]/background[7] owner across both content lists.
 *4CCF70 searches first-empty slots and never evicts an existing overlay.
 * The admitted paired layers share a single source deadline. Allocation and
 * the public sequence in the default transient profile occur only at committed publication; rollback grants no
 * slot. Initial empty storage, normalized clock and transient reset-on-epoch
 * remain explicit modern policies, independent of saved SCR/game time. The
 * optional source-empty admission authenticates INITIAL words only. Explicit
 * originalCurrentWords instead journals selected genuine source7/7/4 storage,
 * reversible flags/frame/clear and normalized clock through the common world
 * commit. It does not enable checkpoint restore or public underlay playback. */
export default class AuthorityEyeCandyPool {
  #options: AuthorityEyeCandyPoolWorldOptions | null
  readonly #contents = new Map<EyeCandyNamespace, Content>()
  #originalEmptyOverlays: OriginalObjectLightContent | null = null
  readonly #actors = new Map<string, Actor>()
  readonly #slots = new Map<Actor, ActorSlots>()
  readonly #active = new Set<Allocation>()
  readonly #reservations = new Map<object, Reservation>()
  readonly #queue: EyeCandyPlaybackAction[] = []
  #epoch: number
  #sequence = 0
  #animationMs = 0
  #fractionMs = 0
  #currentOptions: OriginalOverlayCurrentWordsOptions | null = null
  #currentWorld: CurrentWorld | null = null
  #currentRevision = 0
  #currentDrafts = new WeakMap<ScriptTransactionDraft, CurrentDraft>()
  #currentPending: CurrentDraft | null = null
  readonly #currentFlags = new Map<Actor, CurrentFlags>()
  #currentRestore: object | null = null
  #currentRegistry: (() => unknown) | null = null
  #currentRestoreBlocked = false
  #nativeDamage: Readonly<{
    world: WeakRef<AuthorityOriginalSpellWorld>
    grant: object
    content: OriginalAnimEyeCandyContent
  }> | null = null
  #currentIncarnations = new Map<Actor, string>()
  constructor(options: AuthorityEyeCandyPoolOptions) {
    if (typeof options.epoch !== 'function' || typeof options.assertDraft !== 'function')
      fail('explicit epoch and genuine draft services required')
    this.#options = Object.freeze({
      map: options.map,
      actors: Object.freeze([]),
      epoch: options.epoch.bind(options),
      assertDraft: options.assertDraft.bind(options),
    })
    if (options.script) {
      assertOriginalScriptEyeCandyContent(options.script)
      this.#contents.set('script', options.script)
    }
    if (options.spell) {
      assertOriginalSpellEyeCandyContent(options.spell)
      this.#contents.set('spell', options.spell)
    }
    if (!this.#contents.size) fail('at least one genuine source catalog required')
    if (options.originalEmptyOverlays !== undefined) {
      assertOriginalObjectLightContent(options.originalEmptyOverlays)
      this.#originalEmptyOverlays = options.originalEmptyOverlays
    }
    this.#epoch = options.epoch()
    if (!clock(this.#epoch) || this.#epoch < 1) fail('invalid world epoch')
    const manager = options.map.entityManager as unknown
    if (!(manager instanceof Manager) || !options.actors.length || options.actors.length > 4096)
      fail('genuine actor world required')
    for (const scope of this.#contents.keys())
      for (const definition of this.#content(scope).projection().definitions) {
        if (definition.layers.some(layer => layer.stages.length !== 1))
          fail('this host requires reviewed single-rotation effects')
      }
    for (const { id, entity } of options.actors) this.#captureActor(id, entity)
    owners.add(this)
    try {
      for (const actor of this.#actors.values()) actor.validate()
      if (options.originalCurrentWords !== undefined) this.#initializeCurrentWords(options.originalCurrentWords)
    } catch (error) {
      this.clear()
      throw error
    }
  }
  /** Captures the actual allocation and immutable source, never a saved ID.
   * Native pairing may append its genuine primary actor before play starts. */
  #captureActor(id: string, entity: AuthorityEntity): Actor {
    const options = this.#options
    if (!options) fail('pool ended during actor capture')
    const manager = options.map.entityManager
    if (!(manager instanceof Manager)) fail('actual source Manager required')
    const world = new WeakRef(options.map),
      factory = new WeakRef(manager),
      pool = new WeakRef(this)

    if (
      !id ||
      this.#actors.has(id) ||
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
      sourceContent = this.#originalEmptyOverlays,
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
        const content = owner.#originalEmptyOverlays,
          sourceMap = initialMap.deref()
        const geometry =
          runtimeId === '0' && owner.#currentOptions
            ? readAuthorityOriginalPcAidMap(owner.#currentOptions.currentAid, current)
            : sourceMap
        if (
          !content ||
          content !== sourceCatalog?.deref() ||
          content.owner(source) !== initialOverlayOwner ||
          manager.entities !== (owner.#currentRegistry?.() ?? registry()) ||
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
    this.#actors.set(
      id,
      Object.freeze({ id, entity: actor, incarnation: randomBytes(16).toString('hex'), initialOverlayOwner, validate }),
    )
    return this.#actors.get(id)!
  }
  #live(): AuthorityEyeCandyPoolWorldOptions {
    const options = this.#options
    if (!options || !owners.has(this)) fail('world was retired')
    return options
  }
  #content(scope: EyeCandyNamespace): Content {
    const content = this.#contents.get(scope)
    if (!content) fail(`no admitted ${scope} catalog`)
    if (scope === 'script') assertOriginalScriptEyeCandyContent(content)
    else assertOriginalSpellEyeCandyContent(content)
    return content
  }
  #definition(scope: EyeCandyNamespace, id: number): ScriptEyeCandyDefinition {
    const content = this.#content(scope),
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
  /** Read-only pairing check for the already admitted shared slot owner.
   * Stable ID equality alone does not identify an actor in another world. */
  assertBindings(
    map: AuthorityMap,
    actors: readonly { readonly id: string; readonly entity: AuthorityEntity }[],
  ): void {
    if (this.#currentOptions) {
      this.#reviewCurrent()
      this.#checkCurrentFlags(this.#currentWorld!)
    }
    if (this.#live().map !== map) fail('pool belongs to another map')
    for (const { id, entity } of actors)
      if (this.#actors.get(id)?.validate() !== entity) fail('pool actor belongs to another allocation')
  }
  assertContent(scope: EyeCandyNamespace, content: Content): void {
    this.#live()
    namespace(scope)
    if (this.#content(scope) !== content) fail('content belongs to another pool')
  }
  /** Exact opt-in source policy pairing; grants no slot, write or new actor. */
  assertOriginalEmptyOverlays(expectedContent: OriginalObjectLightContent): void {
    this.#live()
    assertOriginalObjectLightContent(expectedContent)
    if (this.#originalEmptyOverlays !== expectedContent)
      fail('initial source overlay content belongs to another policy')
    for (const actor of this.#actors.values()) actor.validate()
  }
  /** The Source effect target set is closed at construction: restore and
   * registration retain these same actor records. Authenticate that policy
   * without reading pending overlay words. This excludes runtime Scenery FX
   * targets only; initial Scenery overlays and native fire animation bootstrap
   * require separate source proof at the query which reaches them. */
  assertSourceSceneryTargetsExcluded(map: AuthorityMap, expected: OriginalOverlayCurrentWordsOptions): void {
    const current = this.#currentOptions
    if (
      this.#live().map !== map ||
      !current ||
      !this.#originalEmptyOverlays ||
      current.profile !== expected.profile ||
      current.maps !== expected.maps ||
      current.currentAid !== expected.currentAid ||
      current.resources !== expected.resources ||
      current.scripts !== expected.scripts ||
      current.lights !== expected.lights
    )
      fail('Scenery exclusion requires the same retained Source effect policy')
    assertOriginalObjectLightContent(this.#originalEmptyOverlays)
    for (const actor of this.#actors.values())
      if (!['Pc', 'Npc'].includes(actor.validate().base.type))
        fail('Scenery exclusion requires a closed critter effect target set')
  }
  /** Target records are fixed across current publication/registration/restore. */
  assertSourceActorTargetsExcluded(
    map: AuthorityMap,
    expected: OriginalOverlayCurrentWordsOptions,
    actor: AuthorityEntity,
  ): void {
    assertSourceSceneryTargetsExcluded.call(this, map, expected)
    if (this.#contents.has('script')) fail('selected actor exclusion does not admit a Script FX writer')
    for (const target of this.#actors.values())
      if (target.validate() === actor) fail('selected actor is an actual Source effect target')
  }
  /** A declared defender is already a real Salve target. Its standing-turn
   * role does not borrow Lukan's excluded-target policy. Read the defining
   * committed and pending ledgers; mixed active FX remain unsupported. */
  #ownedNativeDamage(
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
    const binding = this.#nativeDamage,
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
      this,
      binding.grant,
      actor.validate(),
      play.effectId,
      play.nativeDamage.definitionId,
      play.fore,
      prefix,
    )
    return true
  }
  assertSourceActorNoActiveEffects(
    map: AuthorityMap,
    expected: OriginalOverlayCurrentWordsOptions,
    actor: AuthorityEntity,
  ): void {
    void this.#currentWorld
    assertSourceSceneryTargetsExcluded.call(this, map, expected)
    this.#reviewCurrent()
    if (this.#contents.has('script') || this.#currentRestore)
      fail('standing defender rotation requires unreserved Source FX policy')
    const worlds = [this.#currentWorld!, ...(this.#currentPending ? [this.#currentPending.after] : [])],
      selected = [...this.#actors.values()].filter(row => row.validate() === actor)
    if (selected.length !== 1) fail('standing defender must be the actual registered Source FX actor')
    const target = selected[0]!
    this.#checkCurrentFlags(this.#currentWorld!)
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
          play => !this.#ownedNativeDamage(target, play, world === this.#currentPending?.before ? 'before' : 'current'),
        ) ||
        row.fore.some(
          (word, index) =>
            word !== EMPTY_WORD && !plays.some(play => play.fore === index && row.foreOwners[index] === play.effectId),
        )
      )
        fail('standing defender rotation reached active Source FX without its native damage owner')
    }
    if (
      [...this.#reservations.values()].some(row => row.actor === target) ||
      [...this.#active.values()].some(row => row.actor === target)
    )
      fail('standing defender rotation reached an active FX reservation')
  }
  assertSourceActorRestoreNoActiveEffects(input: unknown, actor: AuthorityEntity): void {
    this.#live()
    this.#reviewCurrent()
    const selected = [...this.#actors.values()].filter(row => row.validate() === actor)
    if (selected.length !== 1) fail('standing defender restore requires actual Source FX actor')
    const image = readOriginalOverlayCurrentWordSnapshot(
        input,
        this.#content('spell') as OriginalSpellEyeCandyContent,
        this.#originalEmptyOverlays!,
        this.#nativeDamage?.content,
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
      plays.some(play => !this.#ownedNativeDamage(selected[0]!, play, 'restore')) ||
      row.fore.some(
        (word, index) =>
          word !== EMPTY_WORD && !plays.some(play => play.fore === index && row.foreOwners[index] === play.effectId),
      )
    )
      fail('standing defender restore reached active Source FX without its native damage owner')
  }
  /**42C0F0 installs body rotation through43EB30. That setter preserves the
   * separate overlay words, and43F710's animation branch is Scenery-only.
   * Authenticate both actual ledgers before a separately authorized pose
   * writer proceeds; this grants no effect cleanup or death transition. */
  assertSourceActorPoseEffects(
    map: AuthorityMap,
    expected: OriginalOverlayCurrentWordsOptions,
    actor: AuthorityEntity,
  ): void {
    assertSourceSceneryTargetsExcluded.call(this, map, expected)
    this.#reviewCurrent()
    if (this.#contents.has('script') || this.#currentRestore) fail('body pose requires unreserved Source effects')
    const selected = [...this.#actors.values()].filter(row => row.validate() === actor)
    if (selected.length !== 1) fail('body pose requires its actual registered Source actor')
    this.#checkCurrentFlags(this.#currentWorld!)
    for (const world of [this.#currentWorld!, ...(this.#currentPending ? [this.#currentPending.after] : [])])
      this.#presentationEffects(
        this.#currentImage(world),
        actor,
        world === this.#currentPending?.before ? 'before' : 'current',
      )
    if (
      [...this.#reservations.values()].some(row => row.actor === selected[0]) ||
      [...this.#active.values()].some(row => row.actor === selected[0])
    )
      fail('body pose reached an active FX reservation')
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
    if (this.#currentPending || this.#currentRestore || this.#contents.has('script'))
      fail('body publication requires committed Source effects')
    this.#presentationEffects(this.currentWordSnapshot(), actor, 'current')
  }
  #presentationEffects(
    image: OriginalOverlayCurrentWordSnapshot,
    actor: AuthorityEntity,
    prefix: 'before' | 'current' | 'restore',
  ): void {
    const selected = [...this.#actors.values()].filter(row => row.validate() === actor)
    if (selected.length !== 1 || !image.actors.some(row => row.id === selected[0]!.id))
      fail('body presentation requires its actual registered Source actor')
    for (const play of image.continuations.filter(row => row.actorId === selected[0]!.id)) {
      if (play.nativeDamage) {
        this.#ownedNativeDamage(selected[0]!, play, prefix)
        continue
      }
      const spell = play.nativeSpell ? 189 : 150,
        content = this.#content('spell') as OriginalSpellEyeCandyContent,
        definition = content.definition(spell, 2)
      if (!definition || play.catalogIdentity !== content.identity || play.definitionIdentity !== definition.identity)
        fail('body spell effect lost its genuine content')
    }
  }
  assertSourceActorRestorePresentationEffects(input: unknown, actor: AuthorityEntity): void {
    this.#live()
    this.#reviewCurrent()
    const image = readOriginalOverlayCurrentWordSnapshot(
      input,
      this.#content('spell') as OriginalSpellEyeCandyContent,
      this.#originalEmptyOverlays!,
      this.#nativeDamage?.content,
    )
    this.#presentationEffects(image, actor, 'restore')
  }
  /** Native-word mode is opt-in and cannot be checkpointed/reset yet. */
  get usesOriginalOverlayWords(): boolean {
    return this.#currentOptions !== null
  }
  /** Bind the same current7/7/4 store to a distinct genuine World policy.
   * Native goals retain their own clock, selection and callback lifetime. */
  bindNativeDamage(world: AuthorityOriginalSpellWorld, grant: object, content: OriginalAnimEyeCandyContent): void {
    this.#reviewCurrent()
    assertOriginalAnimEyeCandyContent(content)
    if (this.#nativeDamage || this.#currentPending || this.#currentRestore)
      fail('native damage binding requires an unreserved source store')
    damageRoutes().assertAuthorityOriginalDamageOverlayBinding(world, this, grant, content)
    this.#appendNativeDamageActor(world, grant, content)
    this.#nativeDamage = Object.freeze({ world: new WeakRef(world), grant, content })
  }
  #damageScope(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    const binding = this.#nativeDamage
    if (!binding || binding.world.deref() !== world || binding.grant !== grant)
      fail('actual native damage binding required')
    const claim = damageRoutes().readAuthorityOriginalDamageOverlayClaim(world, this, grant, draft),
      actor = [...this.#actors.values()].find(row => row.entity.deref() === claim.actor)
    if (!actor || actor.validate() !== claim.actor || binding.content !== claim.content)
      fail('native damage claim belongs to another actor/content')
    this.#reviewCurrent()
    const work = this.#currentWork(draft)
    damageRoutes().readAuthorityOriginalDamageOverlayClaim(world, this, grant, draft)
    return { claim, actor, work, content: binding.content }
  }
  nativeDamageForeWords(
    world: AuthorityOriginalSpellWorld,
    grant: object,
    draft: ScriptTransactionDraft,
  ): readonly number[] {
    const { actor, work } = this.#damageScope(world, grant, draft)
    return Object.freeze([...work.after.rows.get(actor)!.fore])
  }
  nativeActorOverlayBits(world: AuthorityOriginalSpellWorld, grant: object, entity: AuthorityEntity): number {
    const binding = this.#nativeDamage
    if (!binding || binding.world.deref() !== world || binding.grant !== grant)
      fail('actual Native overlay flag owner required')
    const actor = [...this.#actors.values()].find(actor => actor.entity.deref() === entity)
    if (!actor || actor.validate() !== entity) fail('Native overlay flag actor differs')
    this.#reviewCurrent()
    this.#checkCurrentFlags(this.#currentWorld!)
    const flags = occupiedWords(this.#currentWorld!.rows.get(actor)!)
    return (flags[0] ? 0x8000 : 0) | (flags[1] ? 0x10000 : 0)
  }
  nativeDamageMetadata(
    world: AuthorityOriginalSpellWorld,
    grant: object,
    word: number,
    draft: ScriptTransactionDraft,
  ): OriginalEyeCandyArtMetadata | null {
    const { content } = this.#damageScope(world, grant, draft)
    return (
      readOriginalDamageEyeCandyArtMetadata(content, word) ??
      readOriginalSpellEyeCandyArtMetadata(this.#content('spell'), word)
    )
  }
  /** Publication fence only. Numeric goal restoration cannot invent a play
   * in this independent source store; its real restore must have joined. */
  assertNativeDamageRestore(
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
    const binding = this.#nativeDamage
    if (!binding || binding.world.deref() !== world || binding.grant !== grant)
      fail('actual native damage restore binding required')
    damageRoutes().assertAuthorityOriginalDamageOverlayBinding(world, this, grant, binding.content)
    if (this.#currentRestore || this.#currentPending) fail('publish native overlay restoration before native goals')
    this.#live()
    this.#reviewCurrent()
    const state = this.#currentWorld!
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
  #damageRestoreReading(
    generation: AuthorityOriginalSourceRestoreGeneration | undefined,
    phase: AuthorityOriginalSourceRestorePhase,
  ) {
    const binding = this.#nativeDamage
    if (!binding) return null
    const world = binding.world.deref()
    if (!world) fail('native damage World expired')
    return damageRoutes().readAuthorityOriginalDamageOverlayRestore(world, this, binding.grant, generation!, phase)
  }
  #damageRestoreImage(saved: OriginalOverlayCurrentWordSnapshot, rows: NativeDamageRestoreRows | null): void {
    if (!rows) return
    for (const play of saved.continuations)
      if (play.nativeDamage) {
        const row = rows.find(row => row.effectId === play.effectId),
          art = row && decodeOriginalEyeCandyArtId(row.artWord)
        if (
          !row ||
          !row.started ||
          row.actor !== this.#actors.get(play.actorId)?.validate() ||
          row.definitionId !== play.nativeDamage.definitionId ||
          row.foreIndex !== play.fore ||
          art?.rotation !== play.rotation ||
          art?.scale !== play.nativeScaleCode
        )
          fail('native overlay image differs from actual restored damage goals')
      }
  }
  nativeDamageWriteFore(
    world: AuthorityOriginalSpellWorld,
    grant: object,
    index: number,
    word: number,
    draft: ScriptTransactionDraft,
  ): void {
    const { claim, actor, work, content } = this.#damageScope(world, grant, draft)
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
    this.#currentSetter(work, actor, 6, index, word, draft)
    work.after.allocations = work.after.allocations.filter(
      play =>
        !play.nativeDamage ||
        [...work.after.rows.values()].some(
          words => words.foreOwners.includes(play.effectId) || words.backOwners.includes(play.effectId),
        ),
    )
    damageRoutes().readAuthorityOriginalDamageOverlayClaim(world, this, grant, draft)
    this.#reviewCurrent()
  }
  #initializeCurrentWords(options: OriginalOverlayCurrentWordsOptions): void {
    const world = this.#live(),
      content = this.#originalEmptyOverlays,
      manager = world.map.entityManager,
      player = this.#actors.get('0')?.validate(),
      target = this.#actors.get(sourcePath)?.validate()
    if (
      options.profile !== 'selected-source-salve-current-words-v1' ||
      !(manager instanceof Manager) ||
      !content ||
      this.#actors.size !== 2 ||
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
    for (const actor of this.#actors.values()) {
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
      this.#currentFlags.set(actor, { base: entity.base, baseFlags, flags, storage: flags._set, storageDescriptor })
      rows.set(actor, row)
      this.#currentIncarnations.set(actor, actor.incarnation)
    }
    assertAuthorityOriginalCurrentAid(options.currentAid, options.resources)
    if (readAuthorityResourceRevision(options.resources) !== prefix)
      fail('resource provider changed current-word admission')
    this.#currentOptions = Object.freeze({ ...options })
    this.#currentWorld = { rows, allocations: [], animationMs: 0, fractionMs: 0, sequence: 0 }
    this.#reviewCurrent()
  }
  #appendNativeDamageActor(
    world: AuthorityOriginalSpellWorld,
    grant: object,
    content: OriginalAnimEyeCandyContent,
  ): void {
    const admitted = damageRoutes().readAuthorityOriginalNativeDamageActorEnrollment(world, this, grant, content),
      options = this.#reviewCurrent(),
      entity = admitted.actor
    if (this.#actors.has(entity.sourcePath)) fail('Native damage actor is already registered')
    if (
      admitted.currentAid !== options.currentAid ||
      admitted.lights !== options.lights ||
      admitted.resources !== options.resources ||
      admitted.scripts !== options.scripts ||
      admitted.maps !== options.maps
    )
      fail('Native damage actor services differ')
    const before = this.#currentWorld!,
      actor = this.#captureActor(entity.sourcePath, entity)
    try {
      sourceLights.call(
        options.lights,
        this.#originalEmptyOverlays!,
        this.#live().map.entityManager as unknown as Manager,
        options.maps,
        this.#actors.get('0')!.validate(),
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
      this.#currentFlags.set(actor, { base: entity.base, baseFlags, flags, storage: flags._set, storageDescriptor })
      this.#currentIncarnations.set(actor, actor.incarnation)
      this.#currentWorld = { ...before, rows }
      this.#reviewCurrent()
      this.#checkCurrentFlags(this.#currentWorld)
    } catch (error) {
      this.#actors.delete(entity.sourcePath)
      this.#currentFlags.delete(actor)
      this.#currentIncarnations.delete(actor)
      this.#currentWorld = before
      throw error
    }
  }
  #reviewCurrent(): OriginalOverlayCurrentWordsOptions {
    if (this.#currentRestoreBlocked) fail('source restore awaits complete outer rewind')
    const options = this.#currentOptions,
      world = this.#currentWorld
    if (!options || !world) fail('source current-word owner is unavailable')
    this.#content('spell') // Genuine catalog disposal revokes this ledger too.
    // Inspect captured storage descriptors BEFORE touching any replacement edge.
    for (const binding of this.#currentFlags.values()) {
      if (
        !descriptorEqual(binding.baseFlags, Object.getOwnPropertyDescriptor(binding.base, 'flags')) ||
        !descriptorEqual(binding.storageDescriptor, Object.getOwnPropertyDescriptor(binding.flags, '_set'))
      )
        fail('source overlay flag storage changed')
    }
    assertAuthorityOriginalCurrentAid(options.currentAid, options.resources)
    const map = this.#live().map,
      player = this.#actors.get('0')!.validate(),
      target = this.#actors.get(sourcePath)!.validate()
    if (!map.authorityWorld || readAuthorityScriptsBindingMap(options.scripts, player) !== map)
      fail('source current-word script binding changed')
    const manager = map.entityManager
    if (!(manager instanceof Manager)) fail('genuine source current-word Manager required')
    sourceLights.call(
      options.lights,
      this.#originalEmptyOverlays!,
      manager,
      options.maps,
      player,
      options.scripts,
      [...this.#actors.values()].map(actor => actor.validate()),
    )
    assertAuthorityOriginalCurrentAid(options.currentAid, options.resources)
    return options
  }
  #actorIncarnation(actor: Actor): string {
    return this.#currentOptions
      ? (this.#currentIncarnations.get(actor) ?? fail('source actor incarnation unavailable'))
      : actor.incarnation
  }
  #checkCurrentFlags(state: CurrentWorld): void {
    for (const [actor, row] of state.rows) {
      const binding = this.#currentFlags.get(actor)!,
        expected = occupiedWords(row)
      if (
        Set.prototype.has.call(binding.storage, 'HasOverlays') !== expected[0] ||
        Set.prototype.has.call(binding.storage, 'HasUnderlays') !== expected[1]
      )
        fail('current overlay-owned flags changed')
    }
  }
  #writeCurrentFlags(state: CurrentWorld, touched: ReadonlySet<Actor>): void {
    // Own only these two names. In particular the Script host may already have
    // applied Off; an old full Flags snapshot must never overwrite that write.
    for (const actor of touched) {
      const storage = this.#currentFlags.get(actor)!.storage,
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
  #currentWork(draft: ScriptTransactionDraft): CurrentDraft {
    const options = this.#live()
    if (options.assertDraft(draft) !== undefined) fail('draft authentication returned a result')
    this.#synchronizeEpoch()
    this.#reviewCurrent()
    let work = this.#currentDrafts.get(draft)
    if (work) {
      if (work.phase !== 'preparing' || this.#currentPending !== work) fail('current-word draft was sealed')
      return work
    }
    if (this.#currentPending || this.#currentRestore) fail('another current-word transaction is outstanding')
    if (this.#currentRevision >= Number.MAX_SAFE_INTEGER) fail('current-word revision exhausted')
    // Authenticate this exact active draft against the captured AID owner's
    // genuine ScriptEngine too. A same-map second Script service cannot drive
    // this ledger with an otherwise same-shaped scope. This is an authority
    // receipt, not an additional claim about the native setter's delegate order.
    const destroyed = new Map(
      [...this.#currentFlags].map(([actor, binding]) => [actor, Set.prototype.has.call(binding.storage, 'Destroyed')]),
    )
    readAuthorityOriginalCurrentAid(this.#currentOptions!.currentAid, this.#actors.get('0')!.validate(), draft)
    this.#reviewCurrent()
    this.#checkCurrentFlags(this.#currentWorld!)
    for (const [actor, before] of destroyed)
      if (Set.prototype.has.call(this.#currentFlags.get(actor)!.storage, 'Destroyed') !== before)
        fail('source overlay lifecycle changed during draft authentication')
    work = {
      before: this.#currentWorld!,
      after: copyCurrentWorld(this.#currentWorld!),
      epoch: this.#epoch,
      revision: this.#currentRevision,
      events: [],
      touched: new Set(),
      destroyed,
      phase: 'preparing',
      receiptApplied: false,
    }
    this.#currentDrafts.set(draft, work)
    this.#currentPending = work
    const retained = work,
      reference = new WeakRef(this)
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
          owner().#reviewCurrentWork(retained, 'sealed')
        },
        apply: () => {
          owner().#reviewCurrentWork(retained, 'sealed')
          retained.receiptApplied = true
        },
        preflightRollback: () => {
          const pool = owner()
          if (retained.phase === 'applied') pool.#reviewCurrentWork(retained, 'applied')
        },
        rollback: () => {
          const pool = owner()
          if (retained.phase === 'applied') fail('undo current words through their world participant first')
          pool.#closeCurrentWork(retained, 'undone')
        },
        publish: () => {
          if (!retained.receiptApplied || retained.phase !== 'applied') fail('current-word world was not applied')
          owner().#reviewCurrentWork(retained, 'applied')
        },
        discard: () => {
          const pool = owner()
          if (retained.phase === 'applied') fail('undo current words before discard')
          if (!['published', 'undone', 'discarded'].includes(retained.phase))
            pool.#closeCurrentWork(retained, 'discarded')
        },
      })
    } catch (error) {
      this.#closeCurrentWork(work, 'discarded')
      throw error
    }
    return work
  }
  #reviewCurrentWork(work: CurrentDraft, phase: 'preparing' | 'sealed' | 'applied'): void {
    const epoch = this.#live().epoch()
    this.#reviewCurrent()
    if (
      this.#currentPending !== work ||
      work.phase !== phase ||
      this.#epoch !== work.epoch ||
      epoch !== work.epoch ||
      this.#currentWorld !== (phase === 'applied' ? work.after : work.before) ||
      this.#currentRevision !== work.revision + (phase === 'applied' ? 1 : 0)
    )
      fail('current-word candidate was superseded')
    this.#checkCurrentFlags(phase === 'applied' ? work.after : work.before)
    for (const [actor, destroyed] of work.destroyed) {
      const lifecycle =
          work.corpseLifecycle?.actor === actor.entity.deref()
            ? work.corpseLifecycle
            : work.npcDestructionLifecycles?.find(row => row.actor === actor.entity.deref()),
        expected = lifecycle ? lifecycle.destroyed() : destroyed
      if (Set.prototype.has.call(this.#currentFlags.get(actor)!.storage, 'Destroyed') !== expected)
        fail('source overlay lifecycle changed after preparation')
    }
  }
  #closeCurrentWork(work: CurrentDraft, phase: 'published' | 'undone' | 'discarded'): void {
    work.phase = phase
    work.events.length = 0
    work.touched.clear()
    if (this.#currentPending === work) this.#currentPending = null
  }
  /** Revoked-draft-safe lookup of this owner's private operation receipt. */
  hasCurrentWordOperations(draft: ScriptTransactionDraft): boolean {
    if (!this.#currentOptions) return false
    this.#reviewCurrent()
    const work = this.#currentDrafts.get(draft)
    if (!work) return false
    this.#reviewCurrentWork(work, 'preparing')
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
    this.#currentWork(draft)
  }
  reserveNpcCorpseClock(
    owner: import('./AuthorityOriginalNpcCorpse').default,
    world: import('./AuthorityOriginalSpellWorld').default,
    draft: ScriptTransactionDraft,
  ): void {
    const s = (
      require('./AuthorityOriginalNpcCorpse') as typeof import('./AuthorityOriginalNpcCorpse')
    ).readAuthorityNpcCorpseOperation(owner, world, draft, 'admission')
    if (s.pool !== this || this.#actors.get(s.actor.sourcePath)?.entity.deref() !== s.actor)
      fail('actual NPC corpse overlay pool required')
    this.#currentWork(draft)
  }
  reserveNpcDestructionClock(
    owner: import('./AuthorityOriginalNpcDestruction').default,
    world: import('./AuthorityOriginalSpellWorld').default,
    draft: ScriptTransactionDraft,
  ): void {
    const s = (
      require('./AuthorityOriginalNpcDestruction') as typeof import('./AuthorityOriginalNpcDestruction')
    ).readAuthorityNpcDestructionOperation(owner, world, draft, 'admission')
    if (s.pool !== this || this.#actors.get(s.actor.sourcePath)?.entity.deref() !== s.actor)
      fail('actual direct NPC destruction overlay pool required')
    this.#currentWork(draft)
  }
  adoptNpcDestructionLifecycles(
    owner: import('./AuthorityOriginalNpcDestruction').default,
    world: import('./AuthorityOriginalSpellWorld').default,
    draft: ScriptTransactionDraft,
  ): void {
    const rows = (
        require('./AuthorityOriginalNpcDestruction') as typeof import('./AuthorityOriginalNpcDestruction')
      ).readAuthorityNpcDestructionLifecycles(owner, this, world, draft),
      work = this.#currentDrafts.get(draft)
    if (
      !work ||
      work !== this.#currentPending ||
      work.phase !== 'preparing' ||
      work.corpseLifecycle ||
      work.npcDestructionLifecycles ||
      rows.length === 0 ||
      rows.some(row => this.#actors.get(row.actor.sourcePath)?.entity.deref() !== row.actor)
    )
      fail('actual preparing direct NPC overlay lifecycle required')
    this.#reviewCurrentWork(work, 'preparing')
    work.npcDestructionLifecycles = rows
  }
  adoptPcCorpseLifecycle(
    owner: import('./AuthorityOriginalPcCorpse').default,
    world: import('./AuthorityOriginalSpellWorld').default,
    draft: ScriptTransactionDraft,
  ): void {
    const lifecycle = (
        require('./AuthorityOriginalPcCorpse') as typeof import('./AuthorityOriginalPcCorpse')
      ).readAuthorityPcCorpseOverlayLifecycle(owner, this, world, draft),
      work = this.#currentDrafts.get(draft)
    if (
      !work ||
      work !== this.#currentPending ||
      work.phase !== 'preparing' ||
      work.corpseLifecycle ||
      this.#actors.get('0')?.entity.deref() !== lifecycle.actor
    )
      fail('actual preparing corpse clock prefix required')
    this.#reviewCurrentWork(work, 'preparing')
    work.corpseLifecycle = lifecycle
  }
  adoptNpcCorpseLifecycle(
    owner: import('./AuthorityOriginalNpcCorpse').default,
    world: import('./AuthorityOriginalSpellWorld').default,
    draft: ScriptTransactionDraft,
  ): void {
    const lifecycle = (
        require('./AuthorityOriginalNpcCorpse') as typeof import('./AuthorityOriginalNpcCorpse')
      ).readAuthorityNpcCorpseOverlayLifecycle(owner, this, world, draft),
      work = this.#currentDrafts.get(draft)
    if (
      !work ||
      work !== this.#currentPending ||
      work.phase !== 'preparing' ||
      work.corpseLifecycle ||
      this.#actors.get(lifecycle.actor.sourcePath)?.entity.deref() !== lifecycle.actor ||
      lifecycle.actor.base.type !== 'Npc'
    )
      fail('actual preparing NPC corpse clock prefix required')
    this.#reviewCurrentWork(work, 'preparing')
    work.corpseLifecycle = lifecycle
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves | undefined {
    if (!this.#currentOptions) return undefined
    const work = this.#currentDrafts.get(draft)
    if (!work) return undefined
    this.#reviewCurrentWork(work, 'preparing')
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
        this.#reviewCurrentWork(work, 'sealed')
      },
      apply: () => {
        if (terminal || applied || !work.receiptApplied) fail('current-word commit requires the genuine draft receipt')
        this.#reviewCurrentWork(work, 'sealed')
        this.#writeCurrentFlags(work.after, work.touched)
        this.#currentWorld = work.after
        this.#currentRevision++
        work.phase = 'applied'
        applied = true
      },
      preflightRollback: () => {
        if (terminal) fail('current-word undo is terminal')
        if (applied) this.#reviewCurrentWork(work, 'applied')
      },
      rollback: () => {
        if (terminal) fail('current-word undo is terminal')
        if (applied) {
          this.#reviewCurrentWork(work, 'applied')
          this.#writeCurrentFlags(work.before, work.touched)
          this.#currentWorld = work.before
          this.#currentRevision = work.revision
          applied = false
        }
        terminal = true
        this.#closeCurrentWork(work, 'undone')
      },
      publish: () => {
        if (terminal || !applied) fail('only installed current words can publish')
        this.#reviewCurrentWork(work, 'applied')
        this.#queue.push(...work.events)
        terminal = true
        this.#closeCurrentWork(work, 'published')
      },
      discard: () => {
        if (terminal) return
        if (applied) fail('undo current words before release')
        terminal = true
        this.#closeCurrentWork(work, 'discarded')
      },
    })
  }
  /** Detached diagnostic/current-state view; never a restore or actor grant. */
  currentWords(targetId: string): OriginalOverlayCurrentWords {
    this.#synchronizeEpoch()
    this.#reviewCurrent()
    this.#checkCurrentFlags(this.#currentWorld!)
    const actor = this.#actors.get(targetId),
      row = actor && this.#currentWorld!.rows.get(actor)
    if (!row) fail('selected source current words are unavailable')
    return Object.freeze({
      fore: Object.freeze([...row.fore]),
      back: Object.freeze([...row.back]),
      underlay: Object.freeze([...row.underlay]),
      animationMs: this.#currentWorld!.animationMs,
      revision: this.#currentRevision,
    })
  }
  /** Committed lane state, independent of delivery drain and historical event
   * age. Aliased native continuations can advance the two visible frames apart. */
  currentWordLanes(): readonly OriginalOverlayCurrentWordLane[] {
    this.#synchronizeEpoch()
    this.#reviewCurrent()
    this.#checkCurrentFlags(this.#currentWorld!)
    const state = this.#currentWorld!,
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
              actorIncarnation: this.#actorIncarnation(actor),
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
  /** Public current-lane projection, authenticated by the genuine source AID
   * geometry provider. Raw words/source provenance stay private. This is a
   * current frame image, never historical event replay or a new expiry clock. */
  currentWordPresentation(context: AuthorityEyeCandyPublicationContext): OriginalOverlayPresentationState {
    this.#synchronizeEpoch()
    const options = this.#reviewCurrent(),
      state = this.#currentWorld!,
      revision = this.#currentRevision,
      epoch = this.#epoch,
      activeMap = activeAuthorityMap(this.#live().map),
      mapId = authorityMapId(activeMap),
      prefix = readAuthorityResourceRevision(options.resources),
      lanes = this.currentWordLanes().filter(lane => this.#actors.get(lane.actorId)!.validate().map === activeMap)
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
          readAuthorityOriginalCurrentAidPresentation(options.currentAid, this.#actors.get(lane.actorId)!.validate()),
        )
    const native = this.#nativeDamage
    if (native) {
      const world = native.world.deref()
      if (!world) fail('native damage World expired')
      damageRoutes().assertAuthorityOriginalDamageOverlayBinding(world, this, native.grant, native.content)
    }
    const timed = (this.#content('spell') as OriginalSpellEyeCandyContent).definition(189, 2) !== null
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
      catalogIdentity: this.#content('spell').identity,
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
    const actualEpoch = this.#live().epoch()
    this.#reviewCurrent()
    // The captured source geometry reader is callback-free. Recheck after the
    // last epoch callback too: a same-number provider cannot add Shrunk/Wading.
    for (const id of actors.keys())
      readAuthorityOriginalCurrentAidPresentation(options.currentAid, this.#actors.get(id)!.validate())
    this.#reviewCurrent()
    this.#checkCurrentFlags(state)
    if (
      actualEpoch !== epoch ||
      this.#epoch !== epoch ||
      activeAuthorityMap(this.#live().map) !== activeMap ||
      this.#currentWorld !== state ||
      this.#currentRevision !== revision ||
      readAuthorityResourceRevision(options.resources) !== prefix
    )
      fail('source presentation changed during projection')
    return result
  }
  /** Private bounded source image. Reads never expire or step a continuation. */
  currentWordSnapshot(): OriginalOverlayCurrentWordSnapshot {
    this.#synchronizeEpoch()
    this.#reviewCurrent()
    this.#checkCurrentFlags(this.#currentWorld!)
    if (this.#currentPending || this.#currentRestore) fail('snapshot requires no outstanding source transaction')
    return this.#currentImage(this.#currentWorld!)
  }
  /** Travel retires delivery from the previous public map while retaining the
   * native words and their game clock on every registered actor. */
  prepareMapActivation(placement: PreparedPartyPlacement) {
    this.#synchronizeEpoch()
    const options = this.#reviewCurrent(),
      world = this.#live(),
      physical = readAuthorityPartyPlacementPhysical(placement)
    const player = this.#actors.get('0')!.validate(),
      row = physical.rows.find(value => value.entity === player)
    if (physical.phase !== 'prepared' || !row || row.source === row.destination)
      fail('source overlay activation requires cross-map PC placement')
    const epoch = this.#epoch,
      nextEpoch = epoch + 1,
      state = this.#currentWorld!,
      revision = this.#currentRevision,
      queue = [...this.#queue]
    let applied = false
    const review = (moved: boolean) => {
      const live = readAuthorityPartyPlacementPhysical(placement),
        map = moved ? row.destination : row.source
      if (
        !clock(nextEpoch) ||
        this.#currentOptions !== options ||
        this.#currentWorld !== state ||
        this.#currentRevision !== revision ||
        this.#epoch !== (applied ? nextEpoch : epoch) ||
        world.epoch() !== (moved ? nextEpoch : epoch) ||
        this.#currentPending ||
        this.#currentRestore ||
        this.#reservations.size ||
        activeAuthorityMap(world.map) !== map ||
        live.rows !== physical.rows ||
        live.phase !== (moved ? 'applied' : 'prepared')
      )
        fail('source overlay map activation was superseded')
      this.#reviewCurrent()
      this.#checkCurrentFlags(state)
    }
    review(false)
    return Object.freeze({
      preflightApply: () => review(false),
      apply: () => {
        if (applied) fail('source overlay map activation has already applied')
        review(true)
        this.#epoch = nextEpoch
        this.#queue.length = 0
        applied = true
      },
      preflightRollback: () => {
        if (applied) review(true)
      },
      rollback: () => {
        if (!applied) return
        review(true)
        this.#epoch = epoch
        this.#queue.splice(0, this.#queue.length, ...queue)
        applied = false
      },
    })
  }
  #currentImage(state: CurrentWorld): OriginalOverlayCurrentWordSnapshot {
    const content = this.#content('spell') as OriginalSpellEyeCandyContent,
      definition = this.#definition('spell', 902)
    const native = this.#nativeDamage
    if (native) {
      const world = native.world.deref()
      if (!world) fail('native damage World expired')
      damageRoutes().assertAuthorityOriginalDamageOverlayBinding(world, this, native.grant, native.content)
    }
    const timed = content.definition(189, 2) !== null
    return readOriginalOverlayCurrentWordSnapshot(
      {
        version: timed ? 3 : 2,
        profile: timed ? 'source-overlay-current-words-v3' : 'source-overlay-current-words-v2',
        mapId: authorityMapId(this.#live().map),
        sourceIdentity: this.#originalEmptyOverlays!.identity,
        catalogIdentity: content.identity,
        definitionIdentity: definition.identity,
        damageCatalogIdentity: native?.content.identity ?? null,
        animationMs: state.animationMs,
        fractionMs: state.fractionMs,
        sequence: state.sequence,
        actors: [
          this.#actors.get('0')!,
          this.#actors.get(sourcePath)!,
          ...[...this.#actors.values()].filter(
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
      this.#originalEmptyOverlays!,
      native?.content,
    )
  }
  /** Private reversible image installation. Optional generation is a GENUINE
   * prepared outer restore proof, never a serialized capability/epoch bypass.
   * Root installs it and the AID binding before this downstream participant. */
  prepareCurrentWordRestore(
    input: unknown,
    generation?: AuthorityOriginalSourceRestoreGeneration,
    restoredEpoch?: number,
    corpse?: {
      readonly owner: import('./AuthorityOriginalPcCorpse').default
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly restore: PreparedAuthoritySpatialMoves
    },
    npcCorpse?: {
      readonly owner: import('./AuthorityOriginalNpcCorpse').default
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly restore: PreparedAuthoritySpatialMoves
    },
    npcDestruction?: {
      readonly owner: import('./AuthorityOriginalNpcDestruction').default
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly restore: PreparedAuthoritySpatialMoves
    },
  ): PreparedAuthoritySpatialMoves & { rollbackComplete(): void } {
    this.#live()
    const corpseLifecycles = [
      ...(corpse
        ? [
            (
              require('./AuthorityOriginalPcCorpse') as typeof import('./AuthorityOriginalPcCorpse')
            ).readAuthorityPcCorpseRestoreLifecycle(corpse.owner, this, corpse.world, corpse.restore),
          ]
        : []),
      ...(npcCorpse
        ? [
            (
              require('./AuthorityOriginalNpcCorpse') as typeof import('./AuthorityOriginalNpcCorpse')
            ).readAuthorityNpcCorpseRestoreLifecycle(npcCorpse.owner, this, npcCorpse.world, npcCorpse.restore),
          ]
        : []),
    ]
    if (new Set(corpseLifecycles.map(row => row.actor)).size !== corpseLifecycles.length)
      fail('separate genuine corpse restore actors required')
    // Direct lifetime and corpse24 may attest the same actual NPC allocation.
    // Both defining owners must agree on its physical bit throughout restore.
    const directLifecycles = npcDestruction
      ? (
          require('./AuthorityOriginalNpcDestruction') as typeof import('./AuthorityOriginalNpcDestruction')
        ).readAuthorityNpcDestructionRestoreLifecycles(
          npcDestruction.owner,
          this,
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
    if (this.#currentPending || this.#currentRestore || this.#reservations.size)
      fail('another source transaction is outstanding')
    const token = Object.freeze({})
    this.#currentRestore = token
    try {
      // Reserve before the first public epoch callback as well as AID reviewers.
      this.#synchronizeEpoch()
      const options = this.#reviewCurrent()
      this.#checkCurrentFlags(this.#currentWorld!)
      const map = this.#live().map,
        manager = map.entityManager,
        player = this.#actors.get('0')!.validate(),
        target = this.#actors.get(sourcePath)!.validate()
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
      if (binding ? !clock(restoredEpoch) || restoredEpoch <= this.#epoch : restoredEpoch !== undefined)
        fail('exact future publication epoch required with a genuine generation')
      const nativeReading = this.#damageRestoreReading(generation, 'before'),
        saved = readOriginalOverlayCurrentWordSnapshot(
          input,
          this.#content('spell') as OriginalSpellEyeCandyContent,
          this.#originalEmptyOverlays!,
          this.#nativeDamage?.content,
        ),
        prefix = readAuthorityResourceRevision(options.resources)
      this.#damageRestoreImage(saved, nativeReading)
      for (const row of saved.actors)
        if (!this.#actors.has(row.id)) fail('saved overlay actor has no genuine live registration')
      for (const actor of this.#actors.values()) readAuthorityOriginalCurrentAid(options.currentAid, actor.validate())
      this.#reviewCurrent()
      if (readAuthorityResourceRevision(options.resources) !== prefix)
        fail('resource provider changed source restore admission')
      const interval = Math.floor(1000 / this.#definition('spell', 902).fps),
        frameCount = this.#definition('spell', 902).frameCount,
        before = this.#currentWorld!,
        revision = this.#currentRevision,
        epoch = this.#epoch,
        registry = this.#currentRegistry,
        incarnations = this.#currentIncarnations,
        nextRegistry = binding ? weakValue(binding.registry) : registry,
        nextEpoch = restoredEpoch ?? epoch,
        nextIncarnations = sourceGeneration
          ? new Map([...this.#actors.values()].map(actor => [actor, randomBytes(16).toString('hex')]))
          : incarnations,
        queue = [...this.#queue],
        touched = new Set(this.#actors.values()),
        destroyed = new Map(
          [...this.#currentFlags].map(([actor, value]) => [actor, Set.prototype.has.call(value.storage, 'Destroyed')]),
        ),
        after: CurrentWorld = {
          animationMs: saved.animationMs,
          fractionMs: saved.fractionMs,
          sequence: saved.sequence,
          rows: new Map(
            [...this.#actors.values()].map(actor => {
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
                ? this.#nativeDamage!.content.definition(nativeDamage.definitionId)!
                : value.nativeSpell
                  ? this.#definition('spell', value.nativeSpell.definitionId)
                  : null
            return {
              ...fields,
              actor: this.#actors.get(actorId)!,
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
        for (const value of this.#currentFlags.values())
          if (
            !descriptorEqual(value.baseFlags, Object.getOwnPropertyDescriptor(value.base, 'flags')) ||
            !descriptorEqual(value.storageDescriptor, Object.getOwnPropertyDescriptor(value.flags, '_set'))
          )
            fail('source overlay flag storage changed')
        for (const [actor, value] of destroyed) {
          const lifecycle = corpseLifecycles.find(row => actor.entity.deref() === row.actor)
          if (
            Set.prototype.has.call(this.#currentFlags.get(actor)!.storage, 'Destroyed') !==
            (lifecycle ? lifecycle.destroyed() : value)
          )
            fail('source restore lifecycle changed')
        }
      }
      const own = () => {
        this.#live()
        storage()
        if (
          this.#currentRestore !== token ||
          this.#currentPending ||
          this.#currentWorld !== (applied ? after : before) ||
          this.#currentIncarnations !== (applied ? nextIncarnations : incarnations) ||
          this.#currentRevision !== revision + (applied ? 1 : 0)
        )
          fail('source restore candidate was superseded')
        this.#checkCurrentFlags(applied ? after : before)
      }
      const review = (phase: 'before' | 'installed' | 'publication') => {
        if (sourceGeneration) generationRead(phase)
        this.#damageRestoreImage(saved, this.#damageRestoreReading(sourceGeneration?.deref(), phase))
        const actualEpoch = this.#live().epoch()
        own()
        if (this.#epoch !== (applied ? nextEpoch : epoch) || actualEpoch !== (applied ? nextEpoch : epoch))
          fail('source restore publication epoch differs')
        this.#reviewCurrent()
      }
      const release = () => {
        this.#currentRestore = null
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
              const actualEpoch = this.#live().epoch()
              own()
              if (actualEpoch !== nextEpoch) fail('future source publication epoch not installed')
              this.#currentRegistry = nextRegistry
              this.#epoch = nextEpoch
              this.#currentIncarnations = nextIncarnations
              try {
                this.#reviewCurrent()
                this.#damageRestoreImage(saved, this.#damageRestoreReading(sourceGeneration.deref(), 'installed'))
              } catch (error) {
                this.#currentRegistry = registry
                this.#epoch = epoch
                this.#currentIncarnations = incarnations
                throw error
              }
            } else review('before')
            this.#writeCurrentFlags(after, touched)
            this.#currentWorld = after
            this.#currentRevision++
            this.#queue.length = 0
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
              this.#writeCurrentFlags(before, touched)
              this.#currentWorld = before
              this.#currentRevision = revision
              this.#queue.splice(0, this.#queue.length, ...queue)
              applied = false
            }
            this.#currentRegistry = registry
            this.#epoch = epoch
            this.#currentIncarnations = incarnations
            undone = true
            if (sourceGeneration) {
              this.#currentRestoreBlocked = true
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
            if (terminal || !undone || !this.#currentRestoreBlocked) fail('source restore has no pending outer rewind')
            generationRead('rollback-complete')
            const actualEpoch = this.#live().epoch()
            own()
            if (actualEpoch !== epoch) fail('old source publication epoch not restored')
            this.#currentRestoreBlocked = false
            try {
              this.#reviewCurrent()
            } catch (error) {
              this.#currentRestoreBlocked = true
              throw error
            }
            terminal = true
            release()
          }),
        publish: () =>
          transition(() => {
            if (terminal || undone || !applied) fail('only installed source restore can publish')
            review(sourceGeneration ? 'publication' : 'installed')
            const native = this.#nativeDamage
            if (native) {
              const world = native.world.deref(),
                generation = sourceGeneration?.deref()
              if (!world || !generation) fail('native overlay restore owners retired')
              damageRoutes().publishAuthorityOriginalDamageOverlayRestore(world, this, native.grant, generation)
            }
            terminal = true
            release()
          }),
        discard: () =>
          transition(() => {
            if (terminal || undone) return
            if (applied) fail('undo source restore before discard')
            terminal = true
            if (this.#currentRestore === token) release()
          }),
      })
    } catch (error) {
      if (this.#currentRestore === token) this.#currentRestore = null
      throw error
    }
  }
  /** Rebind ONLY the genuine registry edge. Committed native words, queued
   * delivery, continuation timing, actor incarnation and revision are retained.
   * Outstanding draft work is deliberately not adopted by this narrow path. */
  prepareCurrentWordRegistration(
    generation: AuthorityOriginalSourceRestoreGeneration,
    draft?: ScriptTransactionDraft,
  ): PreparedAuthoritySpatialMoves & { rollbackComplete(): void } {
    this.#live()
    const pending = draft ? this.#currentDrafts.get(draft) : undefined
    if (
      this.#currentPending !== (pending ?? null) ||
      (pending &&
        (pending.phase !== 'sealed' || (!pending.corpseLifecycle && !pending.npcDestructionLifecycles?.length))) ||
      this.#currentRestore ||
      this.#reservations.size
    )
      fail('quiescent or exact sealed corpse source registry binding required')
    const token = Object.freeze({})
    this.#currentRestore = token
    try {
      this.#synchronizeEpoch()
      const options = this.#reviewCurrent()
      this.#checkCurrentFlags(this.#currentWorld!)
      const map = this.#live().map,
        manager = map.entityManager,
        player = this.#actors.get('0')!.validate(),
        target = this.#actors.get(sourcePath)!.validate()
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
        beforeRegistry = this.#currentRegistry,
        expectedOptions = new WeakRef(options),
        world = this.#currentWorld,
        revision = this.#currentRevision,
        epoch = this.#epoch,
        incarnations = this.#currentIncarnations,
        queue = [...this.#queue],
        pendingEvents = pending ? [...pending.events] : [],
        destroyed = new Map(
          [...this.#currentFlags].map(([actor, value]) => [actor, Set.prototype.has.call(value.storage, 'Destroyed')]),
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
          this.#live()
          const wordsApplied = pending?.phase === 'applied' || pending?.phase === 'published',
            expectedWorld = pending ? (wordsApplied ? pending.after : pending.before) : world,
            expectedRevision = revision + (wordsApplied ? 1 : 0),
            expectedQueue = pending?.phase === 'published' ? [...queue, ...pendingEvents] : queue
          if (
            this.#currentRestore !== token ||
            this.#currentPending !==
              (pending && pending.phase !== 'undone' && pending.phase !== 'published' ? pending : null) ||
            this.#currentOptions !== expectedOptions.deref() ||
            this.#currentWorld !== expectedWorld ||
            this.#currentRevision !== expectedRevision ||
            this.#epoch !== epoch ||
            this.#currentIncarnations !== incarnations ||
            this.#currentRegistry !== (applied ? nextRegistry : beforeRegistry) ||
            this.#queue.length !== expectedQueue.length ||
            this.#queue.some((row, index) => row !== expectedQueue[index])
          )
            fail('source registry candidate was superseded')
          for (const [actor, value] of this.#currentFlags) {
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
          this.#checkCurrentFlags(expectedWorld!)
        },
        review = (phase: 'before' | 'installed' | 'publication') => {
          read(phase)
          const actualEpoch = this.#live().epoch()
          own()
          if (actualEpoch !== epoch) fail('source registry publication epoch changed')
          this.#reviewCurrent()
        },
        release = () => {
          this.#currentRestore = null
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
            const actualEpoch = this.#live().epoch()
            own()
            if (actualEpoch !== epoch) fail('source registry publication epoch changed')
            this.#currentRegistry = nextRegistry
            applied = true
            try {
              this.#reviewCurrent()
            } catch (error) {
              this.#currentRegistry = beforeRegistry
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
            this.#currentRegistry = beforeRegistry
            applied = false
            undone = true
            this.#currentRestoreBlocked = true
          }),
        rollbackComplete: () =>
          transition(() => {
            if (terminal || !undone || !this.#currentRestoreBlocked) fail('source registry awaits outer rewind')
            read('rollback-complete')
            const actualEpoch = this.#live().epoch()
            own()
            if (actualEpoch !== epoch) fail('old source publication epoch changed')
            this.#currentRestoreBlocked = false
            try {
              this.#reviewCurrent()
            } catch (error) {
              this.#currentRestoreBlocked = true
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
            if (this.#currentRestore === token) release()
          }),
      })
    } catch (error) {
      if (this.#currentRestore === token) this.#currentRestore = null
      throw error
    }
  }
  #currentSetter(
    work: CurrentDraft,
    actor: Actor,
    kind: 6 | 7,
    index: number,
    word: number,
    draft: ScriptTransactionDraft,
  ): boolean {
    if (work.events.length + this.#queue.length >= 1000) fail('current-word event queue exhausted')
    const entity = actor.validate(),
      row = work.after.rows.get(actor)!
    if (Set.prototype.has.call(this.#currentFlags.get(actor)!.storage, 'Destroyed')) return false
    row[kind === 6 ? 'fore' : 'back'][index] = word
    if (word === EMPTY_WORD) row[kind === 6 ? 'foreOwners' : 'backOwners'][index] = null
    work.touched.add(actor)
    wordInvalidation.call(this.#currentOptions!.lights, entity, draft)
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
            actorIncarnation: this.#actorIncarnation(actor),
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
  #removeCurrent(targetId: string, kind: 6 | 7 | 8, index: number, draft: ScriptTransactionDraft): void {
    // Kind8 remains closed at the public/protocol boundary; its four words still
    // participate in occupancy and owned flag calculations.
    if (kind !== 6 && kind !== 7) fail('underlay fields are not admitted by this presentation profile')
    if (!Number.isInteger(index) || index < 0 || index >= 7) fail('overlay slot is out of bounds')
    this.#reviewCurrent()
    const actor = this.#actors.get(targetId)
    if (!actor) fail('target has no public actor allocation')
    const entity = actor.validate(),
      pose = draft.stationaryObjectPose(targetId)
    if (pose.mapId !== authorityMapId(entity.map)) fail('staged actor map differs from the admitted presentation map')
    if (Set.prototype.has.call(this.#currentFlags.get(actor)!.storage, 'Destroyed')) return
    const work = this.#currentWork(draft)
    this.#currentSetter(work, actor, kind, index, EMPTY_WORD, draft)
    this.#reviewCurrent()
  }
  #playCurrent(
    scope: EyeCandyNamespace,
    targetId: string | null,
    id: number,
    draft: ScriptTransactionDraft,
    playFlags: 0 | 1 = 0,
  ): void {
    if (scope !== 'spell' || (id !== 902 && id !== 1136) || (id === 902 && playFlags !== 0))
      fail('source current words require an admitted spell component/direction')
    const o = this.#reviewCurrent()
    if (targetId === null) return
    const actor = this.#actors.get(targetId)
    if (!actor) fail('target has no public actor allocation')
    const entity = actor.validate(),
      pose = draft.stationaryObjectPose(targetId)
    if (pose.mapId !== authorityMapId(entity.map)) fail('staged actor map differs from the admitted presentation map')
    if (Set.prototype.has.call(this.#currentFlags.get(actor)!.storage, 'Destroyed')) return
    const prefix = readAuthorityResourceRevision(o.resources),
      aid = readAuthorityOriginalCurrentAid(o.currentAid, entity, draft),
      family = aid >>> 28,
      content = this.#content('spell') as OriginalSpellEyeCandyContent,
      facts = readOriginalSpellEyeCandyNativeFacts(content, id === 1136 ? 189 : 150),
      definition = this.#definition('spell', id)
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
      work = this.#currentWork(draft),
      row = work.after.rows.get(actor)!,
      fore = row.fore.indexOf(EMPTY_WORD)
    //004CCD20 initializes duplicate-limit parameter[8] to-1, disabling the
    // positive duplicate-number gate. First-empty seven-slot capacity still applies.
    if (Set.prototype.has.call(this.#currentFlags.get(actor)!.storage, 'Destroyed'))
      fail('source actor was destroyed during playback admission')
    if (fore < 0) return
    if (!this.#currentSetter(work, actor, 6, fore, foreWord, draft))
      fail('source actor lifecycle changed during fore setter')
    const back = row.back.indexOf(EMPTY_WORD)
    if (back < 0) {
      this.#currentSetter(work, actor, 6, fore, EMPTY_WORD, draft)
      return
    }
    if (!this.#currentSetter(work, actor, 7, back, backWord, draft))
      fail('source actor lifecycle changed during back setter')
    if (playFlags === 1) {
      //431E50 starts BOTH words at the final frame.431C40 subsequently
      // decrements fore before back; it does not reverse/remove an old play.
      this.#currentSetter(
        work,
        actor,
        6,
        fore,
        setOriginalEyeCandyArtFrame(foreWord, definition.frameCount - 1, definition.frameCount),
        draft,
      )
      this.#currentSetter(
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
    if (work.events.length + this.#queue.length >= 1000) fail('current-word event queue exhausted')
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
          actorIncarnation: this.#actorIncarnation(actor),
          rotation,
          beginAnimationMs: work.after.animationMs,
          overlaySlots: Object.freeze({ fore, back }),
          revision: 0,
          mapId: authorityMapId(entity.map)!,
        }),
      }),
    )
    this.#reviewCurrent()
    if (readAuthorityResourceRevision(o.resources) !== prefix) fail('resource provider changed source playback prefix')
  }
  /** The same genuine script draft owns animation clock, frames and expiry.
   * Uses the existing normalized real-elapsed clamp, not native wall-time parity. */
  stageAdvance(elapsedMs: number, paused: boolean, draft: ScriptTransactionDraft): boolean {
    const options = this.#live()
    if (options.assertDraft(draft) !== undefined) fail('draft authentication returned a result')
    return draft.guard(() => {
      if (!this.#currentOptions) fail('source current-word animation profile required')
      if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || typeof paused !== 'boolean') fail('invalid animation clock')
      this.#reviewCurrent()
      if (paused) return false
      const work = this.#currentWork(draft),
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
              : (readOriginalSpellEyeCandyArtMetadata(this.#content('spell'), word) ??
                (this.#nativeDamage ? readOriginalDamageEyeCandyArtMetadata(this.#nativeDamage.content, word) : null))
          const foreMeta = metadata(fore)
          const reverse = allocation.nativeSpell?.playFlags === 1
          if (foreMeta === null || originalEyeCandyArtFrame(fore) === (reverse ? 0 : foreMeta.frameCount - 1))
            alive = false
          else {
            this.#currentSetter(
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
              this.#currentSetter(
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
            this.#currentSetter(work, allocation.actor, 6, allocation.fore, EMPTY_WORD, draft)
            this.#currentSetter(work, allocation.actor, 7, allocation.back, EMPTY_WORD, draft)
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
      this.#reviewCurrent()
      return changed
    })
  }
  #synchronizeEpoch(): void {
    const epoch = this.#live().epoch()
    if (!clock(epoch) || epoch < this.#epoch) fail('invalid world epoch')
    if (epoch !== this.#epoch) {
      if (this.#currentOptions) fail('source current words require restored-world recomposition')
      this.reset()
      this.#epoch = epoch
    }
  }
  #retire(allocation: Allocation): void {
    this.#active.delete(allocation)
    const slots = this.#slots.get(allocation.actor)
    if (slots) {
      if (slots.fore[allocation.fore] === allocation) slots.fore[allocation.fore] = null
      if (allocation.back !== null && slots.back[allocation.back] === allocation) slots.back[allocation.back] = null
      if (!slots.fore.some(Boolean) && !slots.back.some(Boolean)) this.#slots.delete(allocation.actor)
    }
  }
  #remove(actor: Actor, kind: 6 | 7, index: number): void {
    const slots = this.#slots.get(actor),
      lane = kind === 6 ? 'fore' : 'back',
      allocation = slots?.[lane][index]
    if (!slots || !allocation) return
    slots[lane][index] = null
    // A scalar field write does not cancel the paired layer or its clock.
    if (!slots.fore.includes(allocation) && !slots.back.includes(allocation)) this.#active.delete(allocation)
    if (!slots.fore.some(Boolean) && !slots.back.some(Boolean)) this.#slots.delete(actor)
  }
  #expire(): void {
    for (const allocation of this.#active) if (allocation.until <= this.#animationMs) this.#retire(allocation)
  }
  advance(elapsedMs: number, paused: boolean): boolean {
    if (this.#currentOptions) fail('source current animation requires a genuine world draft')
    this.#synchronizeEpoch()
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || typeof paused !== 'boolean') fail('invalid animation clock')
    if (paused) return false
    const elapsed = Math.min(elapsedMs, 250) + this.#fractionMs,
      whole = Math.floor(elapsed)
    if (!clock(this.#animationMs + whole)) fail('animation clock exhausted')
    const changed = this.#active.size > 0 && whole > 0
    this.#animationMs += whole
    this.#fractionMs = elapsed - whole
    this.#expire()
    return changed
  }
  #play(
    scope: EyeCandyNamespace,
    targetId: string | null,
    id: number,
    draft: ScriptTransactionDraft,
    playFlags: 0 | 1 = 0,
  ): void {
    const options = this.#live()
    if (options.assertDraft(draft) !== undefined) fail('draft authentication returned a result')
    if (playFlags !== 0 && playFlags !== 1) fail('native play flags0/1 required')
    if (this.#currentOptions) {
      draft.guard(() => this.#playCurrent(scope, targetId, id, draft, playFlags))
      return
    }
    if (id === 1136 || playFlags !== 0) fail('timed spell playback requires actual Source current words')
    draft.guard(() => {
      this.#synchronizeEpoch()
      this.#definition(scope, id)
      if (targetId === null) return
      const actor = this.#actors.get(targetId)
      if (!actor) fail('target has no public actor allocation')
      const entity = actor.validate(),
        pose = draft.stationaryObjectPose(targetId)
      if (pose.mapId !== authorityMapId(entity.map)) fail('staged actor map differs from the admitted presentation map')
      if (this.#queue.length + this.#reservations.size >= 1000) fail('presentation queue exhausted')
      const token = Object.freeze({}),
        owner = new WeakRef(this)
      this.#reservations.set(token, {
        namespace: scope,
        actor,
        definitionId: id,
        epoch: this.#epoch,
        phase: 'prepared',
      })
      const invoke = (step: 'review' | 'apply' | 'publish' | 'close') => {
        const pool = owner.deref()
        if (!pool) {
          if (step === 'close') return
          fail('world was retired')
        }
        pool.#step(token, step)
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
        this.#reservations.delete(token)
        throw error
      }
    })
  }
  #step(token: object, step: 'review' | 'apply' | 'publish' | 'close'): void {
    if (step === 'close') {
      this.#reservations.delete(token)
      return
    }
    const options = this.#live(),
      pending = this.#reservations.get(token)
    if (!pending || options.epoch() !== pending.epoch || this.#epoch !== pending.epoch) fail('effect draft expired')
    const current = pending.actor.validate()
    if (pending.namespace === 'overlay' && current.base.flags.has('Destroyed'))
      fail('overlay actor was destroyed after preparation')
    const definition =
      pending.namespace === 'overlay' ? null : this.#definition(pending.namespace, pending.definitionId)
    if (step === 'review') return
    if (step === 'apply') {
      if (pending.phase !== 'prepared') fail('effect already applied')
      pending.phase = 'applied'
      return
    }
    if (pending.phase !== 'applied') fail('uncommitted effect publication')
    this.#expire()
    const mapId = authorityMapId(current.map)
    if (!mapId) fail('published actor map identity is unavailable')
    if (pending.namespace === 'overlay') {
      if (this.#sequence >= Number.MAX_SAFE_INTEGER) fail('overlay sequence exhausted')
      this.#remove(pending.actor, pending.kind, pending.index)
      // Even an empty slot is a real ordered setter/invalidation operation.
      this.#queue.push(
        Object.freeze({
          namespace: 'overlay',
          event: Object.freeze({
            version: 1,
            epoch: pending.epoch,
            sequence: ++this.#sequence,
            actorId: pending.actor.id,
            actorIncarnation: pending.actor.incarnation,
            kind: pending.kind,
            index: pending.index,
            animationMs: this.#animationMs,
            revision: 0,
            mapId,
          }),
        }),
      )
      this.#reservations.delete(token)
      return
    }
    if (!definition) fail('effect definition unavailable')
    let slots = this.#slots.get(pending.actor)
    if (!slots) {
      slots = { fore: Array(7).fill(null), back: Array(7).fill(null) }
      this.#slots.set(pending.actor, slots)
    }
    const fore = slots.fore.indexOf(null),
      back = definition.layers.length === 2 ? slots.back.indexOf(null) : null
    // No eviction or second namespace pool. The selected animated pair has
    // one lifetime, so required background exhaustion also refuses the play.
    //512 is the existing modern client-wide safety bound, not a native
    // per-actor slot count. A refusal grants no event or additional overlay.
    if (fore < 0 || back === -1 || this.#active.size >= 512) {
      this.#reservations.delete(token)
      return
    }
    const until = this.#animationMs + definition.frameCount * Math.floor(1000 / definition.fps)
    if (!clock(until) || this.#sequence >= Number.MAX_SAFE_INTEGER) fail('effect deadline or sequence exhausted')
    const allocation = Object.freeze({ actor: pending.actor, until, fore, back })
    slots.fore[fore] = allocation
    if (back !== null) slots.back[back] = allocation
    this.#active.add(allocation)
    this.#queue.push(
      Object.freeze({
        namespace: pending.namespace,
        event: Object.freeze({
          version: 1,
          epoch: pending.epoch,
          sequence: ++this.#sequence,
          effectId: randomBytes(16).toString('hex'),
          definitionId: pending.definitionId,
          catalogIdentity: this.#content(pending.namespace).identity,
          actorId: pending.actor.id,
          actorIncarnation: pending.actor.incarnation,
          rotation: 0,
          beginAnimationMs: this.#animationMs,
          overlaySlots: Object.freeze({ fore, back }),
          revision: 0,
          mapId,
        }),
      }),
    )
    this.#reservations.delete(token)
  }
  playScript(targetId: string | null, definitionId: number, draft: ScriptTransactionDraft): void {
    this.#play('script', targetId, definitionId, draft)
  }
  /** Exact selected 43ECF0 scalar clear. The modern presentation profile owns
   * seven fore/back fields; four native underlays are not admitted here. */
  stageRemoveOverlay(targetId: string, kind: 6 | 7 | 8, index: number, draft: ScriptTransactionDraft): void {
    const options = this.#live()
    if (options.assertDraft(draft) !== undefined) fail('draft authentication returned a result')
    if (this.#currentOptions) {
      draft.guard(() => this.#removeCurrent(targetId, kind, index, draft))
      return
    }
    draft.guard(() => {
      this.#synchronizeEpoch()
      if (kind !== 6 && kind !== 7) fail('underlay fields are not admitted by this presentation profile')
      if (!Number.isInteger(index) || index < 0 || index >= 7) fail('overlay slot is out of bounds')
      const actor = this.#actors.get(targetId)
      if (!actor) fail('target has no public actor allocation')
      const entity = actor.validate(),
        pose = draft.stationaryObjectPose(targetId)
      if (pose.mapId !== authorityMapId(entity.map)) fail('staged actor map differs from the admitted presentation map')
      if (entity.base.flags.has('Destroyed')) return // actual source early return, Off is not this gate
      if (this.#queue.length + this.#reservations.size >= 1000) fail('presentation queue exhausted')
      const token = Object.freeze({}),
        owner = new WeakRef(this)
      this.#reservations.set(token, { namespace: 'overlay', actor, kind, index, epoch: this.#epoch, phase: 'prepared' })
      const invoke = (step: 'review' | 'apply' | 'publish' | 'close') => {
        const pool = owner.deref()
        if (!pool) {
          if (step === 'close') return
          fail('world was retired')
        }
        pool.#step(token, step)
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
        this.#reservations.delete(token)
        throw error
      }
    })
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
    this.#play('spell', targetId, spellId === 189 ? 1136 : 902, draft, playFlags)
  }
  state(scope: EyeCandyNamespace, mapId: string): ScriptEyeCandyState {
    this.#synchronizeEpoch()
    namespace(scope)
    if (this.#currentOptions) {
      this.#reviewCurrent()
      this.#checkCurrentFlags(this.#currentWorld!)
    } else this.#expire()
    const content = this.#contents.has(scope) ? this.#content(scope) : null
    const actors = content
      ? [...this.#actors.values()].filter(actor => authorityMapId(actor.validate().map) === mapId)
      : []
    return Object.freeze({
      version: 1,
      catalog: content?.projection() ?? null,
      animationMs: this.#currentWorld?.animationMs ?? this.#animationMs,
      actors: Object.freeze(
        actors.map(actor => Object.freeze({ id: actor.id, incarnation: this.#actorIncarnation(actor) })),
      ),
    })
  }
  states(mapId: string): EyeCandyPlaybackState {
    return Object.freeze({ script: this.state('script', mapId), spell: this.state('spell', mapId) })
  }
  /** Mixed worlds drain once, then preserve this global order across lanes.
   * The optional scope is solely backwards-compatible standalone facade API. */
  drain(context: AuthorityEyeCandyPublicationContext, scope?: EyeCandyNamespace): EyeCandyPlaybackAction[] {
    this.#synchronizeEpoch()
    if (this.#currentOptions) {
      this.#reviewCurrent()
      this.#checkCurrentFlags(this.#currentWorld!)
      if (this.#currentRestore) fail('delivery is reserved by current-word restore')
    }
    if (scope !== undefined) namespace(scope)
    if (scope !== undefined && this.#contents.size > 1) fail('mixed worlds must drain the shared owner once')
    if (
      context.epoch !== this.#epoch ||
      !clock(context.revision) ||
      !context.mapId ||
      (context.mapEpoch !== undefined && (!clock(context.mapEpoch) || !context.mapEpoch))
    )
      fail('invalid publication context')
    if (scope !== undefined && this.#queue.some(row => row.namespace === 'overlay'))
      fail('overlay changes require the shared owner drain')
    const result: EyeCandyPlaybackAction[] = [],
      retained: EyeCandyPlaybackAction[] = []
    for (const pending of this.#queue) {
      if (scope !== undefined && pending.namespace !== scope) {
        retained.push(pending)
        continue
      }
      const actor = this.#actors.get(pending.event.actorId)
      if (!actor) fail('queued actor allocation expired')
      if (pending.namespace !== 'overlay') this.#content(pending.namespace)
      const entity = actor.validate()
      if (authorityMapId(entity.map) !== context.mapId || pending.event.mapId !== context.mapId) continue
      if (pending.namespace === 'overlay')
        result.push(Object.freeze({ namespace: 'overlay', event: Object.freeze({ ...pending.event, ...context }) }))
      else
        result.push(
          Object.freeze({ namespace: pending.namespace, event: Object.freeze({ ...pending.event, ...context }) }),
        )
    }
    this.#queue.splice(0, this.#queue.length, ...retained)
    return result
  }
  reset(): void {
    this.#live()
    if (this.#currentOptions) fail('source current words cannot reset without checkpoint composition')
    this.#reservations.clear()
    this.#queue.length = 0
    this.#slots.clear()
    this.#active.clear()
    this.#sequence = 0
    this.#animationMs = 0
    this.#fractionMs = 0
  }
  clear(): void {
    this.#options = null
    owners.delete(this)
    this.#reservations.clear()
    this.#queue.length = 0
    this.#slots.clear()
    this.#active.clear()
    this.#actors.clear()
    this.#contents.clear()
    this.#originalEmptyOverlays = null
    this.#currentOptions = null
    this.#currentWorld = null
    this.#currentPending = null
    this.#currentRestore = null
    this.#currentRegistry = null
    this.#currentRestoreBlocked = false
    this.#currentDrafts = new WeakMap()
    this.#currentFlags.clear()
    this.#currentIncarnations.clear()
    this.#nativeDamage = null
  }
}

const assertSourceSceneryTargetsExcluded = AuthorityEyeCandyPool.prototype.assertSourceSceneryTargetsExcluded
export function assertAuthoritySourceSceneryEffectTargetsExcluded(
  pool: AuthorityEyeCandyPool,
  map: AuthorityMap,
  expected: OriginalOverlayCurrentWordsOptions,
): void {
  assertSourceSceneryTargetsExcluded.call(pool, map, expected)
}

const sourceActorTargetsExcluded = AuthorityEyeCandyPool.prototype.assertSourceActorTargetsExcluded
const sourceActorNoEffects = AuthorityEyeCandyPool.prototype.assertSourceActorNoActiveEffects,
  sourceActorRestoreNoEffects = AuthorityEyeCandyPool.prototype.assertSourceActorRestoreNoActiveEffects
const sourceActorPoseEffects = AuthorityEyeCandyPool.prototype.assertSourceActorPoseEffects
export function assertAuthoritySourceActorPoseEffects(
  owner: AuthorityEyeCandyPool,
  map: AuthorityMap,
  expected: OriginalOverlayCurrentWordsOptions,
  actor: AuthorityEntity,
): void {
  sourceActorPoseEffects.call(owner, map, expected, actor)
}
const sourceActorPresentationEffects = AuthorityEyeCandyPool.prototype.assertSourceActorPresentationEffects,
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

const overlayWordSnapshot = AuthorityEyeCandyPool.prototype.currentWordSnapshot,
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
