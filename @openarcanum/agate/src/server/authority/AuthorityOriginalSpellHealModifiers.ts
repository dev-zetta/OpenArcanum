// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual, types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
} from '../../shared/entity/OwnedRegistryGeneration'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import GameMap from '../../shared/map/GameMap'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import CharacterProgression from './CharacterProgression'
import { ATTRIBUTE_IDS } from '../../shared/character/NeutralStats'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import {
  readAuthorityOriginalPcAidMap,
  type default as AuthorityOriginalCurrentAid,
} from './AuthorityOriginalCurrentAid'
import OriginalCampaignState from './OriginalCampaignState'
import OriginalConversationState, {
  readOriginalSocialCampaignPrimaryStats,
  type OriginalSocialCampaignBindings,
} from './OriginalConversationState'
import { originalCampaignBasicSkill, type OriginalCampaignDefinition } from '../dialogue/OriginalCampaignContent'
import { originalCombatSkillChance } from '../combat/OriginalSourceCombatSkill'
import { originalLockpickLevel, originalLockpickChance } from './OriginalLockpickSkill'
import { readCharacterSkillsState } from '../../shared/character/CharacterSkills'
import {
  originalFateMask,
  selectOriginalFate,
  cancelOriginalFate,
  useOriginalFate,
  type OriginalFateChoice,
  type OriginalFateHost,
} from '../combat/OriginalFate'
import {
  originalSocialActor,
  originalSocialInt,
  originalSocialIntCell,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'

export interface AuthorityOriginalSpellHealModifiersOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly engine: ScriptEngine
  readonly resources: AuthorityResources
  readonly progression: CharacterProgression
  readonly social: OriginalConversationState
  readonly campaign: OriginalCampaignState
  readonly content: OriginalCampaignDefinition
  readonly catalog: OriginalSocialCatalog
  readonly currentAid?: AuthorityOriginalCurrentAid
}
export interface AuthorityOriginalSpellHealModifiersReading {
  readonly flags: 0
}
export interface AuthorityOriginalPcCombatSkillReading<S extends 1 | 2> {
  readonly skill: S
  readonly packed: number
  readonly level: number
  readonly training: number
  readonly intelligenceBonus: boolean
  readonly difficulty: 0 | 1 | 2
  readonly chance: number
}
export type AuthorityOriginalPcDodgeReading = AuthorityOriginalPcCombatSkillReading<1>
export type AuthorityOriginalPcMeleeReading = AuthorityOriginalPcCombatSkillReading<2>
export interface AuthorityOriginalPcLockpickReading {
  readonly skill: 14
  readonly technicalIndex: 2
  readonly packed: number
  readonly level: number
  readonly training: number
  readonly intelligenceBonus: boolean
  readonly difficulty: 0 | 1 | 2
  readonly chance: number
}
export interface AuthorityOriginalPcFateReading {
  readonly choice: OriginalFateChoice
  readonly nativeReturn: 0 | 1
  readonly beforeFlags: number
  readonly afterFlags: number
  readonly bankBefore: number | null
  readonly bankAfter: number | null
  readonly notification: 'headless-no-legacy-callback'
}
const healOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  healOwnedRegistryProperty = readOwnedRegistryProperty
const allocation = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft,
  campaignPlayer = OriginalCampaignState.prototype.player,
  socialDraft = OriginalConversationState.prototype.draft,
  validateProgression = CharacterProgression.prototype.validateCurrent,
  readProgressionState = CharacterProgression.prototype.stateForDraft,
  reserveFate = CharacterProgression.prototype.stageOriginalFateReservation
const mapManagerGetter = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!
interface BindingEdge {
  readonly object: object
  readonly key: PropertyKey
  readonly descriptor: PropertyDescriptor | undefined
  readonly prototype: object | null
  readonly ownedRegistry: ReadonlyMap<unknown, unknown> | undefined
}
function sameEdge(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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
interface ModifierRestore {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly before: BindingEdge[]
  readonly after: BindingEdge[]
  readonly beforeGeneration: object
  readonly afterGeneration: object
  readonly native?: ModifierNativeRegistration
  readonly fate?: FatePending
  readonly nativeCombat?: WeakRef<import('./AuthorityOriginalSpellWorld').default>
  readonly beforeFate: number
  readonly afterFate: number
  readonly beforeFateRevision: number
  appliedFateRevision: number | null
  phase: 'prepared' | 'applied' | 'undone'
}
interface ModifierNativeRegistration {
  readonly world: import('./AuthorityOriginalSpellWorld').default
  readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
  readonly draft: ScriptTransactionDraft
}
interface FatePending {
  readonly token: object
  before: number
  after: number
  revision: number
  applied: boolean
  closed: boolean
}
function assertNativeRegistration(
  native: ModifierNativeRegistration,
  owner: AuthorityOriginalSpellHealModifiers,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: 'before' | 'installed',
): void {
  const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
  api.assertAuthorityOriginalProjectileModifierRegistration(
    native.world,
    native.grant,
    owner,
    generation,
    native.draft,
    phase,
  )
}
const readers = new WeakMap<
  AuthorityOriginalSpellHealModifiers,
  {
    read(
      parent: AuthorityEntity,
      target: AuthorityEntity,
      draft?: ScriptTransactionDraft,
    ): AuthorityOriginalSpellHealModifiersReading
    dodge(parent: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalPcDodgeReading
    melee(parent: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalPcMeleeReading
    fate(
      parent: AuthorityEntity,
      choice: OriginalFateChoice,
      operation: 'select' | 'cancel' | 'use',
      draft: ScriptTransactionDraft,
    ): AuthorityOriginalPcFateReading
    lockpick(parent: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalPcLockpickReading
    fateCheckpoint(): void
    fateSnapshot(): number
    fateState(
      parent: AuthorityEntity,
      draft?: ScriptTransactionDraft,
    ): Readonly<{ flags: number; points: number | null }>
  }
>()
function fail(detail: string): never {
  throw Object.assign(new Error(`Original spell Heal modifiers: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_SPELL_HEAL_MODIFIERS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function readAuthorityOriginalSpellHealModifiers(
  owner: AuthorityOriginalSpellHealModifiers,
  parent: AuthorityEntity,
  target: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalSpellHealModifiersReading {
  const read = readers.get(owner)
  check(read, 'genuine modifier owner required')
  return read.read(parent, target, draft)
}
/** Read-only extension of the existing private Source PC skill owner. No
 * alternate Campaign, detached facts or caller-supplied rank can grant it. */
export function readAuthorityOriginalSourcePcDodge(
  owner: AuthorityOriginalSpellHealModifiers,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcDodgeReading {
  const read = readers.get(owner)
  check(read, 'genuine source PC skill owner required')
  return read.dodge(parent, draft)
}
/** Original basic skill2 from this PC's actual Campaign/progression/effect64
 * owner. A Melee chance is an input, never permission to execute a strike. */
export function readAuthorityOriginalSourcePcMelee(
  owner: AuthorityOriginalSpellHealModifiers,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcMeleeReading {
  const read = readers.get(owner)
  check(read, 'genuine source PC skill owner required')
  return read.melee(parent, draft)
}
/** Source technical2 facts only. This is no item-use/common-goal grant. */
export function readAuthorityOriginalSourcePcLockpick(
  owner: AuthorityOriginalSpellHealModifiers,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcLockpickReading {
  const read = readers.get(owner)
  check(read, 'genuine Source PC skill owner required')
  return read.lockpick(parent, draft)
}
export function performAuthorityOriginalSourcePcFate(
  owner: AuthorityOriginalSpellHealModifiers,
  parent: AuthorityEntity,
  choice: OriginalFateChoice,
  operation: 'select' | 'cancel' | 'use',
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcFateReading {
  const read = readers.get(owner)
  check(read, 'genuine Source PC Fate owner required')
  return read.fate(parent, choice, operation, draft)
}
export function assertAuthorityOriginalSourcePcFateCheckpointable(owner: AuthorityOriginalSpellHealModifiers): void {
  const read = readers.get(owner)
  check(read, 'genuine Source PC Fate owner required')
  read.fateCheckpoint()
}
export function readAuthorityOriginalSourcePcFateState(
  owner: AuthorityOriginalSpellHealModifiers,
  parent: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): Readonly<{ flags: number; points: number | null }> {
  const read = readers.get(owner)
  check(read, 'genuine Source PC Fate owner required')
  return read.fateState(parent, draft)
}
/** Reached45F9D0 effective skill4==0 gate for the exact source Human/effect64
 * parent. Campaign owns packed training/high bits and merges bound canonical
 * point counts; the genuine Social provider supplies current/staged effective
 * stats. No Skills declaration, raw-training inference or null-to-zero grant.
 * Normal world disposal revokes this owner; genuine ScriptEngine and Social
 * draft participants own epoch/prefix invalidation. This adds no new journal. */
export default class AuthorityOriginalSpellHealModifiers {
  #options: AuthorityOriginalSpellHealModifiersOptions | null
  #bindings: OriginalSocialCampaignBindings | null
  #lease: EntityAllocationLease | null
  #definition: OriginalCampaignDefinition | null
  #bindingEdges: BindingEdge[] = []
  #generation = Object.freeze({})
  #restore: ModifierRestore | null = null
  #restoreTransitioning = false
  #restoreReservation: object | null = null
  #activeReads = 0
  #combatSkillActive = false
  #retiredRestores = new WeakSet<object>()
  #pendingReads = new Set<object>()
  #fateSeed: number | null = null
  #fateFlags: number | null = null
  #fateRevision = 0
  #fatePending = new WeakMap<ScriptTransactionDraft, FatePending>()
  #lockpickActive = false
  #fateReceipts = new Set<object>()
  #fateActive = false
  constructor(options: AuthorityOriginalSpellHealModifiersOptions) {
    this.#options = Object.freeze({ ...options })
    check(
      options.manager instanceof Manager &&
        options.engine instanceof ScriptEngine &&
        options.progression instanceof CharacterProgression &&
        options.social instanceof OriginalConversationState &&
        options.campaign instanceof OriginalCampaignState,
      'actual source owners required',
    )
    // Trusted loader construction precedes all source/stat providers. These
    // are only the exact registry/world edges called by the binding tail, not
    // an inspector for arbitrary graphs. Global primordials remain trusted.
    const pin = (object: object, key: PropertyKey, allowedGetter?: () => unknown): PropertyDescriptor | undefined => {
      let node: object | null = object
      for (let depth = 0; node; depth++) {
        check(depth < 8 && !types.isProxy(node), 'bounded known binding inheritance required')
        const descriptor = Object.getOwnPropertyDescriptor(node, key),
          prototype = Object.getPrototypeOf(node) as object | null
        const ownedRegistry =
          node === options.manager && key === 'entities'
            ? (healOwnedRegistryProperty(node, key) ?? undefined)
            : undefined
        this.#bindingEdges.push({ object: node, key, descriptor, prototype, ownedRegistry })
        if (descriptor) {
          check(
            Object.hasOwn(descriptor, 'value') ||
              ownedRegistry !== undefined ||
              (allowedGetter !== undefined &&
                node === GameMap.prototype &&
                key === 'entityManager' &&
                descriptor.get === allowedGetter &&
                descriptor.set === undefined),
            'known binding data edge required',
          )
          return descriptor
        }
        node = prototype
      }
      return undefined
    }
    const registryDescriptor = pin(options.manager, 'entities'),
      registry = healOwnedRegistryProperty(options.manager, 'entities') ?? registryDescriptor?.value
    check(
      (types.isMap(registry) || healOwnedRegistryMetadata(registry) !== null) &&
        !types.isProxy(registry) &&
        (healOwnedRegistryMetadata(registry) !== null
          ? !!pin(registry, 'get')
          : pin(registry, 'get')?.value === Map.prototype.get),
      'genuine entity registry required',
    )
    const mapManager = pin(options.map, 'entityManager', mapManagerGetter)
    if (mapManager && Object.hasOwn(mapManager, 'value'))
      check(mapManager.value === options.manager, 'source map manager changed')
    else {
      check(
        options.map instanceof GameMap && mapManager?.get === mapManagerGetter,
        'known source map manager getter required',
      )
      const world = pin(options.map, 'world')?.value
      check(
        world && typeof world === 'object' && pin(world, 'entityManager')?.value === options.manager,
        'source map world manager changed',
      )
    }
    const world = pin(options.map, 'authorityWorld')?.value
    if (world !== undefined) {
      check(world && typeof world === 'object' && !types.isProxy(world), 'known authority world required')
      const maps = pin(world, 'maps')?.value
      check(
        types.isMap(maps) && !types.isProxy(maps) && pin(maps, 'values')?.value === Map.prototype.values,
        'genuine authority map registry required',
      )
    }
    for (const key of ['manager', 'id', 'map', 'sourcePath', 'base'] as const) pin(options.player, key)
    this.#definition = options.campaign.definition
    this.#bindings = Object.freeze({
      map: options.map,
      player: options.player,
      catalog: options.catalog,
      progression: options.progression,
      campaign: options.campaign,
      engine: options.engine,
    })
    this.#lease = allocation.call(options.manager, options.player as unknown as Entity)
    this.#live()
    check(
      isDeepStrictEqual(this.#definition, options.content),
      'campaign definition differs from the captured source content',
    )
    // The formula's unforgeable content admission is checked even before the
    // first request; the supplied stat reader must belong to these exact owners.
    const stats = readOriginalSocialCampaignPrimaryStats(options.social, this.#bindingScope())
    originalCampaignBasicSkill(options.content, options.player.id, 4, 0, stats)
    this.#fateSeed = this.#fateFlags =
      originalSocialInt(originalSocialActor(options.catalog, options.player.sourcePath), 'PC_FLAGS_FATE') >>> 0
    readers.set(this, {
      read: (parent, target, draft) => (draft ? this.#read(parent, target, draft) : this.#current(parent, target)),
      dodge: (parent, draft) => this.#combatSkill(parent, draft, 1),
      melee: (parent, draft) => this.#combatSkill(parent, draft, 2),
      lockpick: (parent, draft) => this.#lockpick(parent, draft),
      fate: (parent, choice, operation, draft) => this.#fate(parent, choice, operation, draft),
      fateCheckpoint: () => this.#fateCheckpoint(),
      fateSnapshot: () => this.#fateSnapshot(),
      fateState: (parent, draft) => this.#fateState(parent, draft),
    })
  }
  #scope(): AuthorityOriginalSpellHealModifiersOptions {
    check(this.#options, 'world owner disposed')
    return this.#options
  }
  #bindingScope(): OriginalSocialCampaignBindings {
    check(this.#bindings, 'world owner disposed')
    return this.#bindings
  }
  // Methods retain no constructor locals or raw options. The only lease is
  // Manager's weak allocation witness, and dispose clears even that witness.
  #reviewBindingEdges(): void {
    check(this.#restore?.phase !== 'undone', 'source restore requires outer rollback completion')
    this.#reviewCapturedEdges(this.#bindingEdges)
  }
  #reviewCapturedEdges(edges: readonly BindingEdge[]): void {
    const o = this.#scope()
    // Reflect only the originally known nodes. A replaced edge or injected
    // accessor rejects before lease.isCurrent or sameAuthorityWorld can call it.
    for (const row of edges) {
      const descriptor = Object.getOwnPropertyDescriptor(row.object, row.key)
      const matches =
        sameEdge(row.descriptor, descriptor) ||
        (o.currentAid &&
          row.object === o.player &&
          row.key === 'map' &&
          row.descriptor &&
          sameEdge({ ...row.descriptor, value: readAuthorityOriginalPcAidMap(o.currentAid, o.player) }, descriptor))
      check(
        (row.ownedRegistry === undefined || healOwnedRegistryProperty(row.object, row.key) === row.ownedRegistry) &&
          matches &&
          Object.getPrototypeOf(row.object) === row.prototype,
        'source binding dependency changed',
      )
    }
  }
  #playerBinding(): void {
    this.#reviewBindingEdges()
    this.#playerBindingCaptured(this.#bindingEdges)
  }
  #playerBindingCaptured(edges: readonly BindingEdge[]): void {
    const o = this.#scope(),
      lease = this.#lease,
      definition = this.#definition
    this.#reviewCapturedEdges(edges)
    check(
      lease &&
        definition &&
        lease.isCurrent() &&
        sameAuthorityWorld(o.map, o.player.map) &&
        o.manager.entities.get(o.player.id) === (o.player as unknown) &&
        o.player.id === '0' &&
        o.player.sourcePath === '16086.json' &&
        o.player.base.type === 'Pc' &&
        o.progression.actor === o.player &&
        o.campaign.definition === definition &&
        definition.contentIdentity === o.content.contentIdentity,
      'source player or campaign binding changed',
    )
  }
  #playerReview(): void {
    const o = this.#scope()
    this.#playerBinding()
    check(
      readAuthorityResourceActor(o.resources, o.player).profile === 'original-pc64',
      'genuine selected source player required',
    )
  }
  #live(reservation?: object): void {
    check(
      !this.#restore && (!this.#restoreReservation || this.#restoreReservation === reservation),
      'source restore reserves modifier entry reads',
    )
    const o = this.#scope()
    this.#playerReview()
    validateProgression.call(o.progression)
  }
  #zero(parent: AuthorityEntity, target: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    check(!this.#restore && !this.#restoreReservation, 'source restore reserves modifier entry reads')
    this.#activeReads++
    try {
      this.#zeroRead(parent, target, draft)
    } finally {
      this.#activeReads--
    }
  }
  #zeroRead(
    parent: AuthorityEntity,
    target: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    registration?: ModifierRestore,
  ): void {
    if (registration) this.#registeredReview(registration)
    else this.#live()
    this.#reviewBindingEdges()
    const o = this.#scope()
    check(parent === o.player, 'controlled source parent required')
    check(target && typeof target === 'object' && !types.isProxy(target), 'genuine source target required')
    // These Entity aliases are actual own data. Check their descriptors before
    // the final lease touches target.manager/id or any public target aliases.
    const targetEdges = (['manager', 'id', 'map', 'sourcePath', 'base', 'critter'] as const).map(key => {
      const descriptor = Object.getOwnPropertyDescriptor(target, key)
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'source target data binding required')
      return { key, descriptor }
    })
    const prefix = readAuthorityResourceRevision(o.resources),
      targetLease = allocation.call(o.manager, target as unknown as Entity),
      targetMap = target.map,
      targetId = target.id,
      targetSource = target.sourcePath,
      targetBase = target.base,
      targetCritter = target.critter
    // This branch consumes only the immutable admitted source profile, never
    // HP/FT/damage. Authenticate the actual current actor; Resources owns its
    // separate staged HP journal, which may publish before this participant.
    check(
      readAuthorityResourceActor(o.resources, target).profile === 'original-npc82-68' || target === parent,
      'selected source target required',
    )
    const stats = readOriginalSocialCampaignPrimaryStats(o.social, this.#bindingScope(), draft),
      packed = campaignPlayer.call(o.campaign, parent.id, draft).skills[4]
    check(
      typeof packed === 'number' && Number.isInteger(packed) && packed >= 0 && packed <= 0xffffffff,
      'actual packed Backstab word required',
    )
    const level = originalCampaignBasicSkill(o.content, parent.id, 4, packed, stats)
    // Resource authentication may call the progression provider. Complete it
    // before the terminal semantic comparison; only pure bindings follow.
    if (registration) this.#registeredReview(registration)
    else this.#playerReview()
    readAuthorityResourceActor(o.resources, target)
    const finalStats = readOriginalSocialCampaignPrimaryStats(o.social, this.#bindingScope(), draft),
      finalPacked = campaignPlayer.call(o.campaign, parent.id, draft).skills[4]
    check(
      packed === finalPacked &&
        stats.length === finalStats.length &&
        stats.every((value, index) => value === finalStats[index]) &&
        readAuthorityResourceRevision(o.resources) === prefix,
      'source skill/stat provider changed during read',
    )
    // Social's alignment read and the final packed-word read can invoke the
    // bound point provider after primary stats were copied. This captured
    // intrinsic reads the real selected ledger without another provider call.
    const finalPrimary = readProgressionState.call(o.progression, draft)
    check(
      finalPrimary &&
        !finalPrimary.creation &&
        ATTRIBUTE_IDS.every((id, index) => finalPrimary.attributes[id] === finalStats[index]),
      'source primary state changed after the final campaign provider',
    )
    this.#playerBinding()
    check(
      targetEdges.every(row => sameEdge(row.descriptor, Object.getOwnPropertyDescriptor(target, row.key))),
      'source target binding changed during read',
    )
    check(
      targetLease.isCurrent() &&
        target.map === targetMap &&
        sameAuthorityWorld(o.map, targetMap) &&
        target.id === targetId &&
        target.sourcePath === targetSource &&
        o.manager.entities.get(targetId) === (target as unknown) &&
        target.base === targetBase &&
        target.critter === targetCritter,
      'source target allocation changed during read',
    )
    check(level === 0, 'nonzero effective Backstab requires native facing and perception delegates')
  }
  #current(parent: AuthorityEntity, target: AuthorityEntity): AuthorityOriginalSpellHealModifiersReading {
    this.#zero(parent, target)
    return Object.freeze({ flags: 0 })
  }
  #registeredReview(work: ModifierRestore): void {
    const o = this.#scope()
    check(
      this.#restore === work && work.phase === 'applied' && !this.#restoreTransitioning,
      'actual applied modifier registration required',
    )
    check(
      readAuthorityOriginalSourceRestore(work.generation, work.expected, 'installed').mode === 'registration',
      'private modifiers cannot borrow a checkpoint restore',
    )
    this.#reviewCapturedEdges(work.after)
    this.#playerBindingCaptured(work.after)
    check(
      readAuthorityResourceActor(o.resources, o.player).profile === 'original-pc64',
      'genuine registered source player required',
    )
    validateProgression.call(o.progression)
    check(
      this.#restore === work && work.phase === 'applied' && !this.#restoreTransitioning,
      'modifier registration changed during private projection',
    )
  }
  /** Read-only private projection; neither public modifier reads nor skill/Fate
   * operations gain access while an applied registry still owns undo. */
  readAppliedRegistrationCurrent(
    generation: AuthorityOriginalSourceRestoreGeneration,
    parent: AuthorityEntity,
    target: AuthorityEntity,
  ): AuthorityOriginalSpellHealModifiersReading {
    const work = this.#restore
    check(
      work && work.generation === generation && work.phase === 'applied' && !this.#restoreTransitioning,
      'actual applied modifier registration required',
    )
    this.#activeReads++
    try {
      this.#registeredReview(work)
      this.#zeroRead(parent, target, undefined, work)
      this.#registeredReview(work)
      return Object.freeze({ flags: 0 })
    } finally {
      this.#activeReads--
    }
  }
  #fateSnapshot(): number {
    this.#live()
    check(
      !this.#fateActive &&
        this.#activeReads === 0 &&
        this.#fateReceipts.size === 0 &&
        this.#pendingReads.size === 0 &&
        this.#fateFlags !== null,
      'finish Fate and modifier transactions before checkpoint capture',
    )
    return this.#fateFlags
  }
  #fateCheckpoint(): void {
    this.#live()
    check(
      this.#fateFlags === this.#fateSeed && this.#fateReceipts.size === 0,
      'selected Fate effects require their versioned checkpoint state',
    )
  }
  #fateState(
    parent: AuthorityEntity,
    draft?: ScriptTransactionDraft,
  ): Readonly<{ flags: number; points: number | null }> {
    check(
      !this.#restore && !this.#restoreReservation && !this.#fateActive,
      'source restore or Fate operation reserves Fate state',
    )
    this.#fateActive = true
    this.#activeReads++
    try {
      const o = this.#scope()
      if (draft) assertDraft.call(o.engine, draft)
      const read = () => {
        this.#live()
        check(parent === o.player && this.#fateFlags !== null, 'actual Source PC Fate state required')
        const flags = draft ? (this.#fatePending.get(draft)?.after ?? this.#fateFlags) : this.#fateFlags,
          state = readProgressionState.call(o.progression, draft),
          points = state?.fatePoints ?? null
        check(
          state && !state.creation && (points === null || (Number.isInteger(points) && points >= 0 && points <= 100)),
          'current Source Fate state differs',
        )
        this.#playerReview()
        validateProgression.call(o.progression)
        check(
          flags === (draft ? (this.#fatePending.get(draft)?.after ?? this.#fateFlags) : this.#fateFlags) &&
            (readProgressionState.call(o.progression, draft)?.fatePoints ?? null) === points,
          'Source Fate snapshot changed during read',
        )
        this.#playerBinding()
        return Object.freeze({ flags, points })
      }
      return draft ? draft.guard(read) : read()
    } finally {
      this.#activeReads--
      this.#fateActive = false
    }
  }
  #writeFate(value: number, draft: ScriptTransactionDraft): void {
    check(
      Number.isInteger(value) && value >= 0 && value <= 0xffffffff && this.#fateFlags !== null,
      'current Fate DWORD required',
    )
    let row = this.#fatePending.get(draft)
    if (!row) {
      row = {
        token: Object.freeze({}),
        before: this.#fateFlags,
        after: this.#fateFlags,
        revision: this.#fateRevision,
        applied: false,
        closed: false,
      }
      this.#fatePending.set(draft, row)
      const pending = row,
        token = row.token,
        generation = this.#generation
      this.#pendingReads.add(token)
      this.#fateReceipts.add(token)
      const current = () => {
          this.#liveFateReceipt(pending, generation)
          check(!pending.closed && this.#generation === generation, 'Fate receipt expired')
        },
        before = () => {
          current()
          check(
            !pending.applied && this.#fateFlags === pending.before && this.#fateRevision === pending.revision,
            'Fate candidate was superseded',
          )
        },
        after = () => {
          current()
          check(
            pending.applied && this.#fateFlags === pending.after && this.#fateRevision === pending.revision + 1,
            'Fate applied state was superseded',
          )
        },
        close = () => {
          pending.closed = true
          this.#pendingReads.delete(token)
          this.#fateReceipts.delete(token)
          this.#fatePending.delete(draft)
        }
      try {
        draft.enlist(
          Object.freeze({
            rollbackBarrier: true,
            preflightApply: before,
            apply: () => {
              before()
              this.#fateFlags = pending.after
              this.#fateRevision++
              pending.applied = true
            },
            preflightRollback: () => {
              if (pending.applied) after()
            },
            rollback: () => {
              if (pending.applied) {
                after()
                this.#fateFlags = pending.before
                this.#fateRevision++
                pending.applied = false
              }
              close()
            },
            publish: () => {
              after()
              close()
            },
            discard: () => {
              check(!pending.applied, 'applied Fate candidate cannot discard')
              close()
            },
          }),
        )
      } catch (error) {
        close()
        throw error
      }
    }
    check(!row.closed && !row.applied, 'Fate candidate is sealed')
    row.after = value
  }
  /** Continue only the already-enlisted Fate writer across its own projectile
   * registration. New Fate/modifier entry reads remain reserved by #live. */
  #liveFateReceipt(pending: FatePending, generation: object): void {
    const work = this.#restore
    if (!work) {
      this.#live()
      return
    }
    check(
      work.native &&
        work.fate === pending &&
        !pending.closed &&
        work.beforeGeneration === generation &&
        work.afterGeneration === generation &&
        this.#generation === generation &&
        work.phase !== 'undone',
      'Fate receipt is not joined to this Native registration',
    )
    assertNativeRegistration(work.native, this, work.generation, work.phase === 'applied' ? 'installed' : 'before')
    this.#playerReview()
    validateProgression.call(this.#scope().progression)
  }
  #fate(
    parent: AuthorityEntity,
    choice: OriginalFateChoice,
    operation: 'select' | 'cancel' | 'use',
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalPcFateReading {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#fateActive &&
        !this.#lockpickActive &&
        !this.#combatSkillActive,
      'source restore or active Fate/skill operation reserves Fate reads',
    )
    this.#fateActive = true
    this.#activeReads++
    try {
      const o = this.#scope()
      assertDraft.call(o.engine, draft)
      return draft.guard(() => {
        this.#live()
        check(
          parent === o.player && (operation === 'select' || operation === 'cancel' || operation === 'use'),
          'actual controlled Source PC Fate operation required',
        )
        const mask = originalFateMask(choice)
        const flags = () => {
            this.#live()
            const row = this.#fatePending.get(draft)
            check(!row?.closed && this.#fateFlags !== null, 'Fate state expired')
            return row?.after ?? this.#fateFlags
          },
          bank = () => {
            this.#live()
            const state = readProgressionState.call(o.progression, draft)
            check(state && !state.creation, 'actual neutral Fate progression required')
            const value = state.fatePoints
            check(
              value === undefined || (Number.isInteger(value) && value >= 0 && value <= 100),
              'current Fate bank changed',
            )
            return value ?? null
          },
          beforeFlags = flags(),
          bankBefore = bank(),
          host: OriginalFateHost = {
            guard: body => draft.guard(body),
            flags,
            writeFlags: value => this.#writeFate(value, draft),
            points: () => {
              const value = bank()
              check(value !== null, 'Source Fate bank is not bound')
              return value
            },
            writePoints: value => {
              const current = bank()
              check(
                current !== null && (value === current - 1 || value === current + 1),
                'native Fate reservation/refund required',
              )
              reserveFate.call(o.progression, draft, value === current - 1 ? 'reserve' : 'refund')
            },
            immediate: () => {
              throw Object.assign(
                new Error('Original Source Fate choice0 requires complete healing, poison and resurrection owners'),
                { code: 'UNSUPPORTED_ORIGINAL_FATE_IMMEDIATE' },
              )
            },
            // No603D48 legacy UI callback is registered on this server. A
            // future client projection is a separate post-commit subscriber.
            notify: null,
          }
        const nativeReturn =
            operation === 'select'
              ? selectOriginalFate(host, choice)
              : operation === 'cancel'
                ? cancelOriginalFate(host, choice)
                : useOriginalFate(host, choice),
          afterFlags = flags(),
          bankAfter = bank()
        const expectedFlags =
            nativeReturn === 0
              ? beforeFlags
              : operation === 'select'
                ? (beforeFlags | mask) >>> 0
                : (beforeFlags & ~mask) >>> 0,
          expectedBank =
            nativeReturn === 0 || operation === 'use'
              ? bankBefore
              : operation === 'select'
                ? bankBefore! - 1
                : Math.min(100, bankBefore! + 1),
          terminal = readProgressionState.call(o.progression, draft)
        check(
          afterFlags === expectedFlags && bankAfter === expectedBank && (terminal?.fatePoints ?? null) === bankAfter,
          'Fate flag/bank prefix changed during operation',
        )
        this.#playerBinding()
        return Object.freeze({
          choice,
          nativeReturn,
          beforeFlags,
          afterFlags,
          bankBefore,
          bankAfter,
          notification: 'headless-no-legacy-callback' as const,
        })
      })
    } finally {
      this.#activeReads--
      this.#fateActive = false
    }
  }
  #combatSkill<S extends 1 | 2>(
    parent: AuthorityEntity,
    draft: ScriptTransactionDraft,
    skill: S,
  ): AuthorityOriginalPcCombatSkillReading<S> {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#combatSkillActive &&
        !this.#fateActive &&
        !this.#lockpickActive,
      'source restore or active combat skill operation reserves PC skill reads',
    )
    this.#combatSkillActive = true
    this.#activeReads++
    try {
      const o = this.#scope()
      assertDraft.call(o.engine, draft)
      return draft.guard(() => {
        this.#live()
        check(parent === o.player, 'actual controlled Source PC combat skill actor required')
        const prefix = readAuthorityResourceRevision(o.resources),
          stats = readOriginalSocialCampaignPrimaryStats(o.social, this.#bindingScope(), draft),
          packed = campaignPlayer.call(o.campaign, parent.id, draft).skills[skill]!
        const level = originalCampaignBasicSkill(o.content, parent.id, skill, packed, stats),
          training = (packed >>> 6) & 3,
          intelligenceBonus = stats[4]! >= 20,
          difficulty = this.#definition!.difficulty
        // Both providers may invoke the canonical point reader. Close them
        // before the final callback-free progression comparison and lease.
        this.#playerReview()
        validateProgression.call(o.progression)
        const finalStats = readOriginalSocialCampaignPrimaryStats(o.social, this.#bindingScope(), draft),
          finalPacked = campaignPlayer.call(o.campaign, parent.id, draft).skills[skill]!
        validateProgression.call(o.progression)
        const state = readProgressionState.call(o.progression, draft),
          baseline = this.#definition!.players.find(row => row.id === parent.id)!
        check(
          state &&
            !state.creation &&
            stats.length === finalStats.length &&
            stats.every((value, index) => value === finalStats[index]) &&
            ATTRIBUTE_IDS.every((id, index) => state.attributes[id] === stats[index]) &&
            packed === finalPacked &&
            (packed & 0x3f) === (state.skills ? state.skills.points[skill]! : baseline.skills[skill]! & 0x3f) &&
            readAuthorityResourceRevision(o.resources) === prefix,
          'Source PC combat skill/stat prefix changed',
        )
        this.#playerBinding()
        const facts = { skill, packed: packed | 0, level, training, intelligenceBonus }
        // This owner proves PC stats/training and module difficulty, never a
        // legacy local-player handle. The World owns that separate identity.
        return Object.freeze({ ...facts, difficulty, chance: originalCombatSkillChance(facts, null) })
      })
    } finally {
      this.#activeReads--
      this.#combatSkillActive = false
    }
  }
  #lockpick(parent: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalPcLockpickReading {
    check(
      !this.#restore &&
        !this.#restoreReservation &&
        !this.#fateActive &&
        !this.#lockpickActive &&
        !this.#combatSkillActive,
      'source restore or active skill operation reserves Lockpick reads',
    )
    this.#lockpickActive = true
    this.#activeReads++
    try {
      const o = this.#scope()
      assertDraft.call(o.engine, draft)
      return draft.guard(() => {
        this.#live()
        check(parent === o.player, 'actual controlled Source PC Lockpick actor required')
        const source = originalSocialActor(o.catalog, parent.sourcePath),
          cell = originalSocialIntCell(source, 'CRITTER_TECH_SKILL_IDX', 2),
          seed = cell.kind === 'value' ? cell.value >>> 0 : 0,
          prefix = readAuthorityResourceRevision(o.resources),
          stats = readOriginalSocialCampaignPrimaryStats(o.social, this.#bindingScope(), draft),
          state = readProgressionState.call(o.progression, draft)
        check(state && !state.creation, 'canonical neutral technical skill ledger required')
        //6680's array read zero-fills missing Source cells. Canonical CP owns
        // only low-six-bit rank; technology training stays in the Source word.
        const points = o.progression.skillRules ? readCharacterSkillsState(state.skills).points[14]! : seed & 0x3f,
          packed = ((seed & ~0x3f) | points) >>> 0,
          level = originalLockpickLevel(points, stats[1]!),
          training = (seed >>> 6) & 3,
          intelligenceBonus = stats[4]! >= 20
        this.#playerReview()
        validateProgression.call(o.progression)
        const finalStats = readOriginalSocialCampaignPrimaryStats(o.social, this.#bindingScope(), draft),
          finalState = readProgressionState.call(o.progression, draft)
        validateProgression.call(o.progression)
        check(
          finalState &&
            !finalState.creation &&
            stats.length === finalStats.length &&
            stats.every((v, i) => v === finalStats[i]) &&
            ATTRIBUTE_IDS.every((id, i) => finalState.attributes[id] === stats[i]) &&
            (o.progression.skillRules ? readCharacterSkillsState(finalState.skills).points[14] : seed & 0x3f) ===
              points &&
            originalSocialActor(o.catalog, parent.sourcePath) === source &&
            readAuthorityResourceRevision(o.resources) === prefix,
          'Source PC Lockpick skill/stat prefix changed',
        )
        this.#playerBinding()
        // This source/effect64 owner proves neither the legacy local-PC handle
        // nor its difficulty adjustment. The World supplies that separate role.
        return Object.freeze({
          skill: 14 as const,
          technicalIndex: 2 as const,
          packed,
          level,
          training,
          intelligenceBonus,
          difficulty: this.#definition!.difficulty,
          chance: originalLockpickChance(level, intelligenceBonus, null),
        })
      })
    } finally {
      this.#activeReads--
      this.#lockpickActive = false
    }
  }
  #read(
    parent: AuthorityEntity,
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalSpellHealModifiersReading {
    check(!this.#restore && !this.#restoreReservation, 'source restore reserves modifier entry reads')
    this.#activeReads++
    try {
      const o = this.#scope()
      assertDraft.call(o.engine, draft)
      return draft.guard(() => {
        socialDraft.call(o.social, o.player, draft)
        this.#zero(parent, target, draft)
        const token = Object.freeze({}),
          generation = this.#generation
        this.#pendingReads.add(token)
        let applied = false,
          closed = false
        const close = () => {
          closed = true
          this.#pendingReads.delete(token)
        }
        const current = () => {
          check(!closed && this.#generation === generation, 'modifier receipt expired')
          this.#zero(parent, target)
        }
        const planned = () => {
          current()
          this.#zero(parent, target, draft)
        }
        try {
          draft.enlist(
            Object.freeze({
              rollbackBarrier: true,
              preflightApply: planned,
              apply: () => {
                planned()
                applied = true
              },
              preflightRollback: () => {
                if (applied) current()
              },
              rollback: () => {
                if (applied) current()
                close()
              },
              publish: () => {
                check(applied, 'unapplied modifier publication')
                try {
                  planned()
                } finally {
                  close()
                }
              },
              discard: () => {
                check(!applied, 'applied modifier cannot discard')
                close()
              },
            }),
          )
        } catch (error) {
          close()
          throw error
        }
        return Object.freeze({ flags: 0 as const })
      })
    } finally {
      this.#activeReads--
    }
  }
  /** Pure private-owner pairing; a same-world alternate Campaign/Social
   * ledger must not supply another backend's effective zero branch. */
  assertBindings(
    manager: Manager,
    map: AuthorityMap,
    player: AuthorityEntity,
    engine: ScriptEngine,
    resources: AuthorityResources,
    social: OriginalConversationState,
    catalog: OriginalSocialCatalog,
  ): void {
    const o = this.#scope()
    this.#playerBinding()
    check(
      o.manager === manager &&
        o.map === map &&
        o.player === player &&
        o.engine === engine &&
        o.resources === resources &&
        o.social === social &&
        o.catalog === catalog,
      'modifier belongs to another source owner composition',
    )
  }
  readCurrent(parent: AuthorityEntity, target: AuthorityEntity): AuthorityOriginalSpellHealModifiersReading {
    return this.#current(parent, target)
  }
  read(
    parent: AuthorityEntity,
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalSpellHealModifiersReading {
    return this.#read(parent, target, draft)
  }
  /** Prepared selected-world registry change; semantic skill reads remain per call. */
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    scripts: AuthorityOriginalSourceRestoreOwners['scripts'],
    native?: ModifierNativeRegistration,
    nativeCombat?: import('./AuthorityOriginalSpellWorld').default,
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      !this.#restore && !this.#restoreReservation && this.#activeReads === 0,
      'quiescent source modifier composition required',
    )
    const token = Object.freeze({})
    this.#restoreReservation = token
    try {
      this.#live(token)
      const o = this.#scope()
      let joined: ModifierNativeRegistration | undefined, fate: FatePending | undefined
      if (native) {
        check(
          native &&
            typeof native === 'object' &&
            !types.isProxy(native) &&
            Object.getPrototypeOf(native) === Object.prototype &&
            Reflect.ownKeys(native).length === 3,
          'Native modifier registration requires exact DATA',
        )
        const fields = ['world', 'grant', 'draft'] as const,
          copy: Record<string, unknown> = Object.create(null)
        for (const key of fields) {
          const d = Object.getOwnPropertyDescriptor(native, key)
          check(d && Object.hasOwn(d, 'value'), 'Native modifier registration requires own DATA')
          copy[key] = d.value
        }
        joined = Object.freeze({
          world: copy.world,
          grant: copy.grant,
          draft: copy.draft,
        }) as ModifierNativeRegistration
        assertScriptFinalizingDraft(o.engine, joined.draft)
        assertNativeRegistration(joined, this, generation, 'before')
        fate = this.#fatePending.get(joined.draft)
        if (this.#pendingReads.size) {
          check(
            fate &&
              !fate.closed &&
              !fate.applied &&
              this.#pendingReads.size === 1 &&
              this.#fateReceipts.size === 1 &&
              this.#pendingReads.has(fate.token) &&
              this.#fateReceipts.has(fate.token) &&
              fate.before === this.#fateFlags &&
              fate.revision === this.#fateRevision,
            'Native modifier registration cannot adopt unrelated pending reads',
          )
        }
      }
      check(this.#pendingReads.size === 0 || (joined && fate), 'quiescent source modifier composition required')
      const expected = { manager: o.manager, map: o.map, player: o.player, target, resources: o.resources, scripts }
      const reading = readAuthorityOriginalSourceRestore(generation, expected, 'before')
      check(reading.scripts.engine === o.engine, 'source modifier Script engine differs')
      this.#playerBinding()
      let afterFate = this.#fateFlags
      check(afterFate !== null, 'actual Fate state required')
      if (reading.mode === 'restore') {
        check(!joined && this.#fateReceipts.size === 0, 'finish Fate operations before restore')
        if (nativeCombat) {
          const saved = (
            require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
          ).readAuthorityOriginalNativePcFateRestore(nativeCombat, this, generation, 'before')
          check(
            saved.actor === o.player && this.#fateSeed !== null && ((saved.flags ^ this.#fateSeed) & ~0x7ff) === 0,
            'saved Fate reserved bits differ from actual Source',
          )
          afterFate = saved.flags
        } else
          check(this.#fateFlags === this.#fateSeed, 'selected Fate effects require their versioned checkpoint state')
      } else check(!nativeCombat, 'Fate checkpoint requires an actual restore generation')
      check(
        this.#restoreReservation === token &&
          !this.#restore &&
          this.#activeReads === 0 &&
          (this.#pendingReads.size === 0 ||
            (joined &&
              fate &&
              this.#fatePending.get(joined.draft) === fate &&
              !fate.closed &&
              !fate.applied &&
              this.#pendingReads.size === 1 &&
              this.#pendingReads.has(fate.token))),
        'source modifier preparation changed during provider read',
      )
      const after = this.#bindingEdges
        .filter(row => row.object !== reading.beforeRegistry)
        .map(row =>
          row.object === o.manager && row.key === 'entities'
            ? row.ownedRegistry !== undefined
              ? { ...row, ownedRegistry: reading.registry }
              : { ...row, descriptor: { ...row.descriptor, value: reading.registry } }
            : row,
        )
      after.push({
        object: reading.registry,
        key: 'get',
        descriptor: Object.getOwnPropertyDescriptor(reading.registry, 'get'),
        prototype: Object.getPrototypeOf(reading.registry),
        ownedRegistry: undefined,
      })
      this.#restore = {
        token,
        generation,
        expected,
        ...(nativeCombat ? { nativeCombat: new WeakRef(nativeCombat) } : {}),
        beforeFate: this.#fateFlags!,
        afterFate,
        beforeFateRevision: this.#fateRevision,
        appliedFateRevision: null,
        before: this.#bindingEdges,
        after,
        beforeGeneration: this.#generation,
        afterGeneration: reading.mode === 'registration' ? this.#generation : Object.freeze({}),
        ...(joined ? { native: joined, fate } : {}),
        phase: 'prepared',
      }
    } finally {
      if (this.#restoreReservation === token) this.#restoreReservation = null
    }
    const owner = new WeakRef(this),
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
        check(current, 'source modifier owner expired')
        current.#restoreStep(token, operation)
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
  #restoreStep(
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
    check(!this.#restoreTransitioning, 'source modifier restore transition is nonreentrant')
    this.#restoreTransitioning = true
    try {
      this.#restoreOperation(token, operation)
    } finally {
      this.#restoreTransitioning = false
    }
  }
  #restoreOperation(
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
    const work = this.#restore
    if (!work) {
      check(operation === 'discard' && this.#retiredRestores.has(token), 'modifier restore expired')
      return
    }
    check(work.token === token, 'foreign modifier restore')
    this.#scope()
    const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
      readAuthorityOriginalSourceRestore(work.generation, work.expected, phase)
      if (work.nativeCombat && phase !== 'rollback-complete') {
        const world = work.nativeCombat.deref()
        check(world, 'Fate restore World expired')
        const saved = (
          require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
        ).readAuthorityOriginalNativePcFateRestore(world, this, work.generation, phase)
        check(
          saved.actor === this.#scope().player && saved.flags === work.afterFate,
          'Fate checkpoint reservation changed',
        )
      }
      this.#playerBindingCaptured(phase === 'installed' || phase === 'publication' ? work.after : work.before)
    }
    const release = () => {
      this.#retiredRestores.add(token)
      this.#restore = null
    }
    if (operation === 'preflightApply') {
      check(work.phase === 'prepared', 'modifier restore no longer prepared')
      review('before')
      if (work.nativeCombat)
        check(
          this.#fateFlags === work.beforeFate && this.#fateRevision === work.beforeFateRevision,
          'Fate restore candidate was superseded',
        )
      return
    }
    if (operation === 'apply') {
      check(work.phase === 'prepared', 'modifier restore apply is terminal')
      review('installed')
      this.#bindingEdges = work.after
      this.#generation = work.afterGeneration
      if (work.nativeCombat) {
        check(
          this.#fateFlags === work.beforeFate && this.#fateRevision === work.beforeFateRevision,
          'Fate restore prefix changed',
        )
        this.#fateFlags = work.afterFate
        work.appliedFateRevision = ++this.#fateRevision
      }
      work.phase = 'applied'
      return
    }
    if (operation === 'preflightRollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'modifier restore undo is terminal')
      if (work.phase === 'applied') review('installed')
      return
    }
    if (operation === 'rollback') {
      check(work.phase === 'prepared' || work.phase === 'applied', 'modifier restore undo is terminal')
      if (work.phase === 'applied') review('installed')
      if (work.nativeCombat && work.phase === 'applied') {
        check(
          this.#fateFlags === work.afterFate && this.#fateRevision === work.appliedFateRevision,
          'Fate applied state was superseded',
        )
        this.#fateFlags = work.beforeFate
        this.#fateRevision++
      }
      this.#bindingEdges = work.before
      this.#generation = work.beforeGeneration
      work.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(work.phase === 'undone', 'modifier outer rollback not pending')
      review('rollback-complete')
      release()
      return
    }
    if (operation === 'publish') {
      check(work.phase === 'applied', 'unapplied modifier restore publication')
      try {
        review('publication')
      } finally {
        release()
      }
      return
    }
    if (work.phase === 'undone') return // retained by the outer rollback-complete tail
    check(work.phase === 'prepared', 'finish modifier restore/outer undo before release')
    release()
  }
  dispose(): void {
    check(!this.#restoreTransitioning, 'source modifier restore transition is nonreentrant')
    this.#options = null
    this.#bindings = null
    this.#lease = null
    this.#definition = null
    this.#bindingEdges = []
    this.#restore = null
    this.#restoreReservation = null
    this.#pendingReads.clear()
    this.#retiredRestores = new WeakSet()
    this.#fateSeed = this.#fateFlags = null
    this.#fatePending = new WeakMap()
    this.#fateReceipts.clear()
    readers.delete(this)
  }
}

export function readAuthorityOriginalSourcePcFateCheckpoint(owner: AuthorityOriginalSpellHealModifiers): number {
  const read = readers.get(owner)
  check(read, 'genuine Source PC Fate owner required')
  return read.fateSnapshot()
}

const registeredModifiers = AuthorityOriginalSpellHealModifiers.prototype.readAppliedRegistrationCurrent
export function readAuthorityOriginalRegisteredHealModifiers(
  owner: AuthorityOriginalSpellHealModifiers,
  generation: AuthorityOriginalSourceRestoreGeneration,
  parent: AuthorityEntity,
  target: AuthorityEntity,
): AuthorityOriginalSpellHealModifiersReading {
  return Reflect.apply(registeredModifiers, owner, [generation, parent, target])
}
