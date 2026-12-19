// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
const pcInputOwnedRegistry = readOwnedRegistryGenerationMetadata,
  pcInputOwnedProperty = readOwnedRegistryProperty,
  pcInputOwnedGet = registryMapGet
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Flags from '../../shared/Flags'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { ATTRIBUTE_IDS } from '../../shared/character/NeutralStats'
import { originalEncumbranceLevel } from '../../shared/character/OriginalEncumbrance'
import { authorityProfile } from '../../shared/profiler/runtime'
import InventoryOwnership from './InventoryOwnership'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalCurrentAid,
  peekAuthorityOriginalCurrentAid,
  assertAuthorityOriginalCurrentAid,
  readAuthorityOriginalPcAidMap,
} from './AuthorityOriginalCurrentAid'
import CharacterProgression from './CharacterProgression'
import OriginalCampaignState from './OriginalCampaignState'
import OriginalConversationState, {
  readOriginalSocialCampaignPrimaryStats,
  type OriginalSocialCampaignBindings,
} from './OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'

export interface AuthorityOriginalPcMotionInputOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly currentAid: AuthorityOriginalCurrentAid
  readonly social: OriginalConversationState
  readonly catalog: OriginalSocialCatalog
  readonly campaign: OriginalCampaignState
  readonly progression: CharacterProgression
  readonly run?: Readonly<{ profile: 'selected-source-pc16086-empty-flags-run-v1'; ownership: InventoryOwnership }>
}
export interface AuthorityOriginalPcMotionInputReading {
  readonly profile: 'selected-source-pc16086-ordinary-motion-inputs-v1'
  readonly actorId: '0'
  readonly sourcePath: '16086.json'
  readonly currentAid: number
  readonly bodyType: 0
  readonly strength: number
  readonly dexterity: number
  readonly speed: number
  readonly run?: Readonly<{
    life: 'conscious' | 'unconscious' | 'dead'
    fatiguePoints: number
    encumbrance: number
    weight: number
    capacity: number
  }>
}
interface Field {
  readonly object: object
  readonly key: PropertyKey
  readonly descriptor: PropertyDescriptor | undefined
  readonly ownedRegistry: ReadonlyMap<unknown, unknown> | undefined
}
interface Node {
  readonly object: object
  readonly prototype: object | null
}
interface RegistrationBinding {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly options: AuthorityOriginalPcMotionInputOptions
  readonly beforeFields: Field[]
  readonly afterFields: Field[]
  readonly beforeNodes: Node[]
  readonly afterNodes: Node[]
  readonly mode: 'registration' | 'restore'
  readonly beforeEpoch: string
  readonly afterEpoch: string
  phase: 'prepared' | 'applied' | 'undone'
}
const allocation = Manager.prototype.captureEntityAllocation,
  assertDraft = ScriptEngine.prototype.assertDraft,
  validateProgression = CharacterProgression.prototype.validateCurrent,
  primaryState = CharacterProgression.prototype.stateForDraft,
  actorInventory = InventoryOwnership.prototype.actorInventory,
  setSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!
function fail(detail: string): never {
  throw Object.assign(new Error(`Original PC motion inputs: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_PC_MOTION_INPUTS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function same(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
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
function epoch(value: string): string {
  const result = value.split('/')[0]!
  check(/^[1-9][0-9]*$/.test(result), 'genuine Resource epoch required')
  return result
}

/** Trusted-loader construction binds this world's actual controlled PC, not a
 * caller-supplied global flag answer. Native458A80(04000000) observes that same
 * PC's SPELL_FLAGS, so this ordinary empty-current-flags branch proves false.
 *
 * Reads are instantaneous immutable input snapshots, including when an active
 * genuine draft supplies its staged primary ledger. They do not reserve future
 * motion, admit ART, write CURRENT_AID, choose gait or replace Server tile time.
 * Registry changes use an explicit same-allocation generation participant.
 * Resource restore requires its genuine prepared generation; there is no lazy
 * epoch admission, provider replay or replacement input owner.
 */
export default class AuthorityOriginalPcMotionInputs {
  readonly profile = 'selected-source-pc16086-ordinary-motion-inputs-v1' as const
  #options: AuthorityOriginalPcMotionInputOptions | null
  #bindings: OriginalSocialCampaignBindings | null
  #fields: Field[] = []
  #nodes: Node[] = []
  #flags: Set<string>[] = []
  readonly #sourceMapId: string
  #lease: EntityAllocationLease | null
  #epoch: string
  #reading = false
  #registration: RegistrationBinding | null = null
  #registrationReservation: object | null = null
  #registrationTransitioning = false
  #retiredRegistrations = new WeakSet<object>()
  constructor(options: AuthorityOriginalPcMotionInputOptions) {
    check(
      options.manager instanceof Manager &&
        options.player instanceof Entity &&
        !types.isProxy(options.manager) &&
        !types.isProxy(options.player) &&
        options.scripts instanceof AuthorityScripts &&
        options.resources instanceof AuthorityResources &&
        options.currentAid instanceof AuthorityOriginalCurrentAid &&
        options.social instanceof OriginalConversationState &&
        options.campaign instanceof OriginalCampaignState &&
        options.progression instanceof CharacterProgression,
      'genuine selected source owners required',
    )
    const suppliedRun = Object.getOwnPropertyDescriptor(options, 'run')
    check(!suppliedRun || Object.hasOwn(suppliedRun, 'value'), 'Run option must be own DATA')
    const run = suppliedRun?.value as AuthorityOriginalPcMotionInputOptions['run']
    if (run !== undefined) {
      check(
        run && typeof run === 'object' && !types.isProxy(run) && Reflect.ownKeys(run).length === 2,
        'exact Run input option required',
      )
      const profile = Object.getOwnPropertyDescriptor(run, 'profile'),
        ownership = Object.getOwnPropertyDescriptor(run, 'ownership')
      check(
        profile &&
          Object.hasOwn(profile, 'value') &&
          profile.value === 'selected-source-pc16086-empty-flags-run-v1' &&
          ownership &&
          Object.hasOwn(ownership, 'value') &&
          ownership.value instanceof InventoryOwnership &&
          !types.isProxy(ownership.value),
        'genuine Run ownership profile required',
      )
    }
    this.#options = Object.freeze({
      ...options,
      ...(run
        ? {
            run: Object.freeze({
              profile: 'selected-source-pc16086-empty-flags-run-v1' as const,
              ownership: run.ownership,
            }),
          }
        : {}),
    })
    this.#bindings = Object.freeze({
      map: options.map,
      player: options.player,
      catalog: options.catalog,
      progression: options.progression,
      campaign: options.campaign,
      engine: options.scripts.engine,
    })
    // These are the known loader nodes only. Compare captured DATA edges before
    // reading an alias; never inspect a replacement component or foreign Proxy.
    const seen = new Map<object, Set<PropertyKey>>(),
      nodes = new Set<object>()
    const inspect = (value: object, key: PropertyKey, depth = 0): void => {
      check(
        depth <= 16 && this.#fields.length < 1024 && this.#nodes.length < 128,
        'bounded known source inheritance required',
      )
      if (!nodes.has(value)) {
        nodes.add(value)
        this.#nodes.push({ object: value, prototype: Object.getPrototypeOf(value) })
      }
      let keys = seen.get(value)
      if (!keys) {
        keys = new Set()
        seen.set(value, keys)
      }
      if (keys.has(key)) return
      keys.add(key)
      const ownedRegistry = key === 'entities' && !types.isProxy(value) ? pcInputOwnedProperty(value, key) : null
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      check(ownedRegistry || !descriptor || Object.hasOwn(descriptor, 'value'), 'known source DATA edge required')
      this.#fields.push({ object: value, key, descriptor, ownedRegistry: ownedRegistry ?? undefined })
      const inherited = Object.getPrototypeOf(value) as object | null
      if (inherited) inspect(inherited, key, depth + 1)
      if (key !== '_prototype') inspect(value, '_prototype', depth + 1)
      const parent = Object.getOwnPropertyDescriptor(value, '_prototype')?.value
      if (parent && typeof parent === 'object') inspect(parent, key, depth + 1)
    }
    const pin = (value: object, key: PropertyKey): unknown => {
      inspect(value, key)
      return Reflect.get(value, key)
    }
    for (const key of ['entities', 'prototypes'] as const) pin(options.manager, key)
    pin(options.manager.entities, 'get')
    pin(options.manager.prototypes, 'get')
    for (const key of ['manager', 'id', 'sourcePath', 'map', 'base', 'critter', 'spell'] as const)
      pin(options.player, key)
    for (const key of ['type', 'prototype'] as const) pin(options.player.base, key)
    pin(options.progression, 'actor')
    pin(options.scripts, 'engine')
    pin(options.campaign, 'definition')
    if (run)
      check(
        pin(run.ownership, 'actor') === options.player && pin(run.ownership, 'bindingMap') === options.map,
        'Run inventory belongs to another controlled source world',
      )
    for (const component of [options.player.critter, options.player.spell]) {
      check(component && typeof component === 'object', 'current source Critter/Spell components required')
      const flags = pin(component, 'flags')
      check(flags instanceof Flags, 'current genuine Critter/Spell Flags required')
      const storage = pin(flags, '_set')
      check(types.isSet(storage) && !types.isProxy(storage), 'current genuine source flag Set required')
      this.#flags.push(storage as Set<string>)
    }
    const rawStats = pin(options.player.critter!, 'stats')
    check(rawStats && typeof rawStats === 'object', 'current source primary stat projection required')
    const basePrimary = ATTRIBUTE_IDS.map(id => {
      const value = pin(rawStats, id)
      check(typeof value === 'number' && Number.isInteger(value), 'source base primary integer required')
      return value
    })
    // The catalog is branded only after it has been deeply frozen. Decode the
    // source proof once. The live base stats are still pinned as DATA above.
    const catalog = this.#options.catalog
    assertOriginalSocialCatalog(catalog)
    const source = originalSocialActor(catalog, '16086.json'),
      ordinary = deriveReviewedOriginalOrdinaryStats(catalog, '16086.json')
    check(
      source.type === 'Pc' &&
        source.prototype === 16086 &&
        ordinary.profile === 'source-human-pc64' &&
        originalSocialInt(source, 'CURRENT_AID') >>> 0 === 0x28002000 &&
        basePrimary.every((value, index) => value === ordinary.stats[index]),
      'reviewed ordinary PC/effect64 source and base primary projection required',
    )
    this.#sourceMapId = source.mapId
    this.#lease = allocation.call(options.manager, options.player as unknown as Entity)
    this.#epoch = epoch(readAuthorityResourceRevision(options.resources))
    this.read()
  }
  #scope(): AuthorityOriginalPcMotionInputOptions {
    check(this.#options, 'world owner disposed')
    return this.#options
  }
  #bindingScope(): OriginalSocialCampaignBindings {
    check(this.#bindings, 'world owner disposed')
    return this.#bindings
  }
  #edges(): void {
    const o = this.#scope()
    for (const field of this.#fields) {
      const current = Object.getOwnPropertyDescriptor(field.object, field.key),
        expected = field.descriptor
      // The player map value can change through the CurrentAid placement
      // receipt. The descriptor shape and all other captured fields stay exact.
      const matches =
        same(expected, current) ||
        (field.object === o.player &&
          field.key === 'map' &&
          expected &&
          Object.hasOwn(expected, 'value') &&
          same({ ...expected, value: readAuthorityOriginalPcAidMap(o.currentAid, o.player) }, current))
      if (!matches || (field.ownedRegistry && pcInputOwnedProperty(field.object, field.key) !== field.ownedRegistry))
        fail('captured source DATA edge changed: ' + String(field.key))
    }
    for (const node of this.#nodes)
      check(Object.getPrototypeOf(node.object) === node.prototype, 'captured source prototype changed')
  }
  #current(): void {
    this.#edges()
    const o = this.#scope()
    check(
      this.#lease?.isCurrent() &&
        (pcInputOwnedRegistry(o.manager.entities)
          ? pcInputOwnedGet(o.manager.entities, '0')
          : Map.prototype.get.call(o.manager.entities, '0')) === o.player &&
        (o.player as unknown as Entity).manager === o.manager &&
        o.player.id === '0' &&
        o.player.sourcePath === '16086.json' &&
        (o.player.map === o.map || o.player.map === readAuthorityOriginalPcAidMap(o.currentAid, o.player)) &&
        o.player.base.type === 'Pc' &&
        o.player.base.prototype === 16086 &&
        o.progression.actor === o.player,
      'selected controlled PC16086 allocation changed',
    )
    check(
      this.#flags.length === 2 && this.#flags.every(value => setSize.call(value) === 0),
      'ordinary current Spell/Critter flags must remain empty',
    )
    check(
      epoch(readAuthorityResourceRevision(o.resources)) === this.#epoch,
      'Resource restore requires fresh motion input composition',
    )
  }
  #snapshot(draft?: ScriptTransactionDraft, allowCommittedWalkRead = false): AuthorityOriginalPcMotionInputReading {
    this.#current()
    const o = this.#scope(),
      prefix = readAuthorityResourceRevision(o.resources)
    assertAuthorityOriginalCurrentAid(o.currentAid, o.resources)
    check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'controlled Script world differs')
    check(
      readAuthorityResourceActor(o.resources, o.player).profile === 'original-pc64',
      'genuine selected source PC Resource required',
    )
    this.#current()
    validateProgression.call(o.progression)
    this.#current()
    check(this.#sourceMapId === o.map.id, 'reviewed ordinary PC/effect64 source and base primary projection required')
    const currentAid = readAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)
    // Immutable source28002000 remains the provenance. The genuine Aid owner
    // itself authenticates each live gait/frame against its bound source ART;
    // this body mask alone never admits a caller-supplied current word.
    const weaponMask = (currentAid & 15) === 2 ? 0x7ffc2 : 0x7ffc1
    check((currentAid & ~weaponMask) >>> 0 === 0x28000000, 'same controlled source PC current AID body required')
    this.#current()
    const stats = readOriginalSocialCampaignPrimaryStats(o.social, this.#bindingScope(), draft)
    check(readAuthorityResourceActor(o.resources, o.player).profile === 'original-pc64', 'source PC Resource changed')
    this.#current()
    const finalStats = readOriginalSocialCampaignPrimaryStats(o.social, this.#bindingScope(), draft)
    check(
      stats.length === 8 &&
        finalStats.length === 8 &&
        stats.every((value, index) => value === finalStats[index]) &&
        readAuthorityResourceRevision(o.resources) === prefix,
      'source primary/Resource provider changed during read',
    )
    let run: AuthorityOriginalPcMotionInputReading['run']
    if (o.run) {
      // The captured ownership intrinsic consumes the real retained/candidate
      // inventory and native item weight hosts. Its public DTO is not authority:
      // reclassify the genuine total with native signed32 threshold arithmetic.
      const resources = readAuthorityResourceActor(o.resources, o.player, draft)
      check(
        resources.profile === 'original-pc64' &&
          Number.isInteger(resources.fatiguePoints) &&
          resources.fatiguePoints >= -0x80000000 &&
          resources.fatiguePoints <= 0x7fffffff,
        'Run requires genuine current source fatigue/life',
      )
      const inventory = actorInventory.call(o.run.ownership, draft, allowCommittedWalkRead)
      check(
        inventory.code === undefined && inventory.ownerId === o.player.sourcePath && inventory.carrying?.supported,
        'Run requires the complete genuine current carrying profile',
      )
      const { weight, capacity } = inventory.carrying
      check(
        Number.isInteger(weight) &&
          weight >= 0 &&
          weight <= 0x7fffffff &&
          Number.isInteger(capacity) &&
          capacity >= 500 &&
          capacity <= 10000 &&
          finalStats[0]! >= 1 &&
          finalStats[0]! <= 20 &&
          capacity === finalStats[0]! * 500,
        'Run carrying inputs exceed reviewed signed32 ordinary Strength bounds',
      )
      this.#current()
      check(readAuthorityResourceRevision(o.resources) === prefix, 'Resource provider changed during Run admission')
      run = Object.freeze({
        life: resources.life,
        fatiguePoints: resources.fatiguePoints,
        encumbrance: originalEncumbranceLevel(weight, capacity),
        weight,
        capacity,
      })
    }
    // Social snapshots primary values before Campaign.player's point provider.
    // This captured intrinsic is the terminal primary read, with no callback.
    const primary = primaryState.call(o.progression, draft)
    check(
      primary && !primary.creation && ATTRIBUTE_IDS.every((id, index) => primary.attributes[id] === finalStats[index]),
      'primary state changed after final Campaign provider',
    )
    this.#current()
    const strength = finalStats[0]!,
      dexterity = finalStats[1]!
    check(
      Number.isInteger(strength) && strength >= 1 && strength <= 20,
      'ordinary effective Strength outside reviewed bounds',
    )
    check(
      Number.isInteger(dexterity) && dexterity >= 1 && dexterity <= 20,
      'ordinary effective Dexterity outside reviewed bounds',
    )
    // Native4B0740/4B0EE0, empty458A80 bit26 and no CrippledLegsBoth;
    // effect64 is empty and the reviewed speed clamp is1..100.
    const speed = Math.max(1, Math.min(100, dexterity + (dexterity >= 20 ? 5 : 0)))
    // The peek includes the source AID descriptor and word review. Last: no
    // Resource actor or other callback-bearing provider can run after
    // the terminal primary and current-word consistency fences. A real nested
    // direction transaction during Campaign.player cannot mint a stale read.
    check(
      peekAuthorityOriginalCurrentAid(o.currentAid, o.player, draft) === currentAid,
      'current AID changed after final Campaign provider',
    )
    return Object.freeze({
      profile: this.profile,
      actorId: '0',
      sourcePath: '16086.json',
      currentAid,
      bodyType: 0,
      strength,
      dexterity,
      speed,
      ...(run ? { run } : {}),
    })
  }
  /** Private identity pairing only, with no current-stat/AID read or actor
   * permission. Immutable clip content can bind its genuine world even while
   * a future motion owner separately reviews mutable inputs. */
  assertBindings(
    manager: Manager,
    map: AuthorityMap,
    player: AuthorityEntity,
    currentAid: AuthorityOriginalCurrentAid,
  ): void {
    const o = this.#scope()
    check(
      o.manager === manager && o.map === map && o.player === player && o.currentAid === currentAid,
      'motion input owner belongs to another source world or current AID',
    )
  }
  read(draft?: ScriptTransactionDraft, allowCommittedWalkRead = false): AuthorityOriginalPcMotionInputReading {
    const o = this.#scope()
    check(
      !this.#registration && !this.#registrationReservation && !this.#registrationTransitioning,
      'motion input registration reserves ordinary reads',
    )
    check(!this.#reading, 'input read/disposal is nonreentrant')
    this.#reading = true
    const profileSpan = authorityProfile.begin('movement', 'Read PC motion inputs')
    try {
      if (draft) {
        assertDraft.call(o.scripts.engine, draft)
        return draft.guard(() => this.#snapshot(draft, allowCommittedWalkRead))
      }
      return this.#snapshot()
    } finally {
      this.#reading = false
      authorityProfile.end(profileSpan)
    }
  }
  /** Registry edge only. The same controlled allocation, supplier witnesses,
   * Resource epoch and semantic inputs survive; no constructor/provider replay
   * or new lease is permitted during installation. */
  prepareRegistrationBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
  ): PreparedAuthorityOriginalSourceBinding {
    return this.#prepareBinding(generation, target, 'registration')
  }
  /** Same retained input owner, selected source actors and suppliers. Only a
   * genuine NEW Resource/Reference generation may rebase registry and epoch;
   * ordinary input reads remain reserved until publication or completed undo. */
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
  ): PreparedAuthorityOriginalSourceBinding {
    return this.#prepareBinding(generation, target, 'restore')
  }
  #prepareBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    mode: 'registration' | 'restore',
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      !this.#reading && !this.#registration && !this.#registrationReservation && !this.#registrationTransitioning,
      'quiescent motion inputs required for ' + mode,
    )
    const token = Object.freeze({})
    this.#registrationReservation = token
    try {
      this.#current()
      const o = this.#scope(),
        expected = {
          manager: o.manager,
          map: o.map,
          player: o.player,
          target,
          resources: o.resources,
          scripts: o.scripts,
        },
        reading = readAuthorityOriginalSourceRestore(generation, expected, 'before')
      check(
        reading.mode === mode && reading.beforeResourceEpoch === this.#epoch,
        'motion input binding requires its exact current generation',
      )
      check(
        mode === 'registration'
          ? reading.resourceEpoch === this.#epoch
          : reading.resourceEpoch === String(Number(this.#epoch) + 1),
        mode === 'registration'
          ? 'motion inputs require a same-epoch registration'
          : 'motion inputs require a new Resource restore epoch',
      )
      this.#current()
      const afterFields = this.#fields
          .filter(row => row.object !== reading.beforeRegistry)
          .map(row =>
            row.object === o.manager && row.key === 'entities'
              ? row.ownedRegistry
                ? { ...row, ownedRegistry: reading.registry }
                : { ...row, descriptor: { ...row.descriptor, value: reading.registry } }
              : row,
          ),
        afterNodes = this.#nodes.filter(row => row.object !== reading.beforeRegistry)
      check(
        afterFields.some(
          row =>
            row.object === o.manager &&
            row.key === 'entities' &&
            (row.ownedRegistry === reading.registry || row.descriptor?.value === reading.registry),
        ),
        'captured input registry edge required',
      )
      check(
        Object.getPrototypeOf(reading.registry) === Object.getPrototypeOf(reading.beforeRegistry),
        'motion input registry prototype changed',
      )
      for (const key of ['get', '_prototype'] as const)
        afterFields.push({
          object: reading.registry,
          key,
          descriptor: Object.getOwnPropertyDescriptor(reading.registry, key),
          ownedRegistry: undefined,
        })
      afterNodes.push({ object: reading.registry, prototype: Object.getPrototypeOf(reading.registry) })
      check(
        this.#registrationReservation === token && !this.#registration && !this.#reading && this.#options === o,
        'motion input registration changed during preparation',
      )
      this.#registration = {
        token,
        generation,
        expected,
        options: o,
        beforeFields: this.#fields,
        afterFields,
        beforeNodes: this.#nodes,
        afterNodes,
        mode,
        beforeEpoch: this.#epoch,
        afterEpoch: reading.resourceEpoch,
        phase: 'prepared',
      }
    } finally {
      if (this.#registrationReservation === token) this.#registrationReservation = null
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
        const value = owner.deref()
        check(value, 'motion input owner expired')
        value.#registrationStep(token, operation)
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
  #registrationStep(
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
    check(!this.#reading && !this.#registrationTransitioning, 'motion input registration transition is nonreentrant')
    this.#registrationTransitioning = true
    try {
      const work = this.#registration
      if (!work) {
        check(operation === 'discard' && this.#retiredRegistrations.has(token), 'motion input registration expired')
        return
      }
      check(work.token === token && this.#options === work.options, 'foreign motion input registration')
      const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
          const r = readAuthorityOriginalSourceRestore(work.generation, work.expected, phase),
            after = phase === 'installed' || phase === 'publication'
          check(
            r.mode === work.mode && r.resourceEpoch === work.afterEpoch && r.beforeResourceEpoch === work.beforeEpoch,
            'motion input generation changed',
          )
          check(
            this.#epoch === (work.phase === 'applied' ? work.afterEpoch : work.beforeEpoch),
            'motion input private epoch changed',
          )
          const pcMap = after ? r.pcMap : r.beforePcMap,
            prefix = readAuthorityResourceRevision(work.options.resources),
            reviewEdges = () => {
              for (const field of after ? work.afterFields : work.beforeFields) {
                const descriptor =
                  pcMap && field.object === work.options.player && field.key === 'map' && field.descriptor
                    ? { ...field.descriptor, value: pcMap }
                    : field.descriptor
                check(
                  same(descriptor, Object.getOwnPropertyDescriptor(field.object, field.key)) &&
                    (!field.ownedRegistry || pcInputOwnedProperty(field.object, field.key) === field.ownedRegistry),
                  'captured input registration DATA edge changed',
                )
              }
              for (const node of after ? work.afterNodes : work.beforeNodes)
                check(
                  Object.getPrototypeOf(node.object) === node.prototype,
                  'captured input registration prototype changed',
                )
            }
          reviewEdges()
          check(
            this.#lease?.isCurrent() &&
              (pcInputOwnedRegistry(after ? r.registry : r.beforeRegistry)
                ? pcInputOwnedGet(after ? r.registry : r.beforeRegistry, '0')
                : Map.prototype.get.call(after ? r.registry : r.beforeRegistry, '0')) === work.options.player &&
              this.#flags.every(value => setSize.call(value) === 0) &&
              epoch(readAuthorityResourceRevision(work.options.resources)) ===
                (after ? work.afterEpoch : work.beforeEpoch),
            'motion input registration allocation/flags changed',
          )
          reviewEdges()
          check(
            readAuthorityResourceRevision(work.options.resources) === prefix &&
              this.#registration === work &&
              this.#options === work.options,
            'motion input registration changed during review',
          )
        },
        release = () => {
          this.#retiredRegistrations.add(token)
          this.#registration = null
        }
      if (operation === 'preflightApply') {
        check(work.phase === 'prepared', 'motion input registration no longer prepared')
        review('before')
        return
      }
      if (operation === 'apply') {
        check(work.phase === 'prepared', 'motion input registration apply is terminal')
        review('installed')
        this.#fields = work.afterFields
        this.#nodes = work.afterNodes
        this.#epoch = work.afterEpoch
        work.phase = 'applied'
        return
      }
      if (operation === 'preflightRollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'motion input registration undo is terminal')
        if (work.phase === 'applied') review('installed')
        return
      }
      if (operation === 'rollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'motion input registration undo is terminal')
        if (work.phase === 'applied') review('installed')
        this.#fields = work.beforeFields
        this.#nodes = work.beforeNodes
        this.#epoch = work.beforeEpoch
        work.phase = 'undone'
        return
      }
      if (operation === 'rollbackComplete') {
        check(work.phase === 'undone', 'motion input outer rollback not pending')
        review('rollback-complete')
        release()
        return
      }
      if (operation === 'publish') {
        check(work.phase === 'applied', 'unapplied motion input registration publication')
        try {
          review('publication')
        } finally {
          release()
        }
        return
      }
      if (work.phase === 'undone') return
      check(work.phase === 'prepared', 'finish motion input registration before discard')
      release()
    } finally {
      this.#registrationTransitioning = false
    }
  }
  dispose(): void {
    check(!this.#reading, 'input read/disposal is nonreentrant')
    check(
      !this.#registrationReservation && !this.#registrationTransitioning && !this.#registration,
      'finish motion input registration before disposal',
    )
    this.#options = null
    this.#bindings = null
    this.#fields = []
    this.#nodes = []
    this.#flags = []
    this.#lease = null
  }
}
const read = AuthorityOriginalPcMotionInputs.prototype.read
export function readAuthorityOriginalPcMotionInputs(
  owner: AuthorityOriginalPcMotionInputs,
  draft?: ScriptTransactionDraft,
  allowCommittedWalkRead = false,
): AuthorityOriginalPcMotionInputReading {
  check(
    Object.getPrototypeOf(owner) === AuthorityOriginalPcMotionInputs.prototype,
    'genuine PC motion input owner required',
  )
  return read.call(owner, draft, allowCommittedWalkRead)
}

const bindings = AuthorityOriginalPcMotionInputs.prototype.assertBindings
/** Captured genuine private pairing; invoked only after module initialization. */
export function assertAuthorityOriginalPcMotionInputBindings(
  owner: AuthorityOriginalPcMotionInputs,
  manager: Manager,
  map: AuthorityMap,
  player: AuthorityEntity,
  currentAid: AuthorityOriginalCurrentAid,
): void {
  check(
    Object.getPrototypeOf(owner) === AuthorityOriginalPcMotionInputs.prototype,
    'genuine PC motion input owner required',
  )
  bindings.call(owner, manager, map, player, currentAid)
}

const inputRegistrationPrepare = AuthorityOriginalPcMotionInputs.prototype.prepareRegistrationBinding,
  inputRestorePrepare = AuthorityOriginalPcMotionInputs.prototype.prepareRestoreBinding
export function prepareAuthorityOriginalPcInputRegistration(
  owner: AuthorityOriginalPcMotionInputs,
  ...args: Parameters<AuthorityOriginalPcMotionInputs['prepareRegistrationBinding']>
): ReturnType<AuthorityOriginalPcMotionInputs['prepareRegistrationBinding']> {
  return Reflect.apply(inputRegistrationPrepare, owner, args)
}
export function prepareAuthorityOriginalPcInputRestore(
  owner: AuthorityOriginalPcMotionInputs,
  ...args: Parameters<AuthorityOriginalPcMotionInputs['prepareRestoreBinding']>
): ReturnType<AuthorityOriginalPcMotionInputs['prepareRestoreBinding']> {
  return Reflect.apply(inputRestorePrepare, owner, args)
}
