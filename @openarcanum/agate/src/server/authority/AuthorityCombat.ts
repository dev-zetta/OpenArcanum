import { authorityProfile } from '../../shared/profiler/runtime'
import { creationTraits, deriveCreatedStats, type CreationTraits } from '../../shared/character/CharacterCreation'
import { deriveNeutralStats, type Attributes } from '../../shared/character/NeutralStats'
import {
  armorClassDifficulty,
  criticalHitChance,
  criticalMissChance,
  dodgeEffectiveness,
  meleeDamageRange,
  meleeEffectiveness,
  meleeFrameDurationMs,
  resistedDamage,
  FATIGUE_RECOVERY_INTERVAL_MS,
  COMBAT_HIT_REACTION_MS,
  COMBAT_WEAPONS,
  type CombatAction,
  type CombatActorRule,
  type CombatActorState,
  type CombatLife,
  type CombatRules,
  type CombatState,
  type CombatPublicView,
  type CombatPublicActor,
  type CombatPrivateView,
} from '../../shared/combat/Combat'
import type { EquipmentWeaponDefinition } from '../../shared/equipment/Equipment'
import {
  exactKeys,
  integer,
  near,
  position,
  record,
  type ActorEntity,
  type AuthorityEntity,
  type AuthorityMap,
  type OwnWrite,
  type Position,
  type Transaction,
} from './AuthorityTypes'
import { prepareOwnWrites } from './InventoryOwnership'
import type CharacterProgression from './CharacterProgression'
import type { ProgressionState } from './CharacterProgression'
import type AuthorityEquipment from './AuthorityEquipment'
import { authorityEntities, activeAuthorityMap, sameAuthorityWorld, authorityMapId } from './AuthorityWorldScope'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Location from '../../shared/Location'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceRevision,
  type AuthorityResourceReading,
  type AuthorityOwnedResourceCandidate,
  type PreparedAuthorityResources,
  type AuthorityVitalsChange,
} from './AuthorityResources'

export interface CombatDependencies {
  canAttackActor(id: string): boolean
  rewardWrites(encounterIds: readonly string[]): OwnWrite[]
  /** Required by the resource API only. Authenticate the actual world's active
   * ScriptEngine capability before reading any draft-supplied properties. */
  assertDraft?(draft: ScriptTransactionDraft): void
  publishVitals?(changes: readonly AuthorityVitalsChange[]): void
}
export interface CombatTransaction extends Transaction {
  readonly rollbackBarrier: true
  preflightRollback(): void
  publish(): void
  discard(): void
}
export interface CombatRestore extends CombatTransaction {
  completedEncounterIds: readonly string[]
  lifeById: Readonly<Record<string, CombatLife>>
}
interface ResourceContext {
  readonly owned?: AuthorityOwnedResourceCandidate
  readonly prepared?: PreparedAuthorityResources
  readonly draft?: ScriptTransactionDraft
}
export interface AuthorityCombatSpellActor {
  readonly clockMs: number
  readonly stunned: boolean
  readonly prone: boolean
  readonly hit: boolean
  readonly action: Readonly<CombatAction> | null
}
const spellActorReaders = new WeakMap<
  AuthorityCombat,
  (actor: AuthorityEntity, draft?: ScriptTransactionDraft) => AuthorityCombatSpellActor
>()
/** Private-owner authenticated status, rather than interpreting the public Hit
 * animation as either prone or stunned. This is the authored combat policy. */
export function readAuthorityCombatSpellActor(
  combat: AuthorityCombat,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityCombatSpellActor {
  const read = spellActorReaders.get(combat)
  if (!read) throw failure('COMBAT_UNAVAILABLE', 'Genuine authored combat owner required')
  return read(actor, draft)
}
declare const activityBrand: unique symbol
/** Read-only current activity; no weapon, attack or effect permission. */
export interface AuthorityCombatActivity {
  readonly profile: 'authority-combat-activity-v1'
  readonly [activityBrand]: true
}
export interface AuthorityCombatActivityReading extends AuthorityCombatSpellActor {
  readonly epoch: number
  readonly resources: AuthorityResourceReading
}
const activityCapturers = new WeakMap<
  AuthorityCombat,
  (actor: AuthorityEntity, draft?: ScriptTransactionDraft) => AuthorityCombatActivity
>()
const activityReaders = new WeakMap<
  AuthorityCombatActivity,
  { readonly owner: WeakRef<AuthorityCombat>; readonly read: () => AuthorityCombatActivityReading }
>()
const readActivityResourceState = AuthorityResources.prototype.publicView
const readActivityDraftResources = AuthorityResources.prototype.readingForDraft
export function captureAuthorityCombatActivity(
  owner: AuthorityCombat,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityCombatActivity {
  const capture = activityCapturers.get(owner)
  if (!capture) throw failure('COMBAT_UNAVAILABLE', 'Genuine authored combat activity owner required')
  return capture(actor, draft)
}
export function readAuthorityCombatActivity(
  receipt: AuthorityCombatActivity,
  expectedOwner?: AuthorityCombat,
): AuthorityCombatActivityReading {
  const row = activityReaders.get(receipt)
  if (!row || (expectedOwner !== undefined && row.owner.deref() !== expectedOwner))
    throw failure('COMBAT_UNAVAILABLE', 'Genuine same-owner combat activity receipt required')
  return row.read()
}
interface ActionDraft {
  readonly before: CombatState
  after: CombatState
  readonly epoch: number
  prepared?: Transaction
  applied: boolean
}
interface BoundActor {
  entity: AuthorityEntity
  rule: CombatActorRule
  base: AuthorityEntity['base']
  critter: AuthorityEntity['critter']
  prototype: number
  basePrototype: unknown
  critterPrototype: unknown
  entityPrototype: unknown
  allocation?: ReturnType<Manager['captureEntityAllocation']>
  canonicalPrototype?: Entity['prototype']
}
interface Fighter {
  attributes: Attributes
  level: number
  armorClass: number
  weapon?: EquipmentWeaponDefinition
  strengthPenalty: number
  maxHealth: number
  maxFatigue: number
  damageBonus: number
  speed: number
  healRate: number
  traits?: CreationTraits
  meleeSkill: number
  dodgeSkill: number
}
const failure = (code = 'COMBAT_UNAVAILABLE', message = 'Combat state could not be safely verified') =>
  Object.assign(new Error(message), { code })
const emptyTransaction = (): CombatTransaction => ({
  rollbackBarrier: true,
  apply() {},
  preflightRollback() {},
  rollback() {},
  publish() {},
  discard() {},
})
const uint = (value: unknown, minimum = 0): value is number => integer(value) && value >= minimum && value <= 0xffffffff
const clock = (value: unknown): value is number =>
  integer(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER - 100000000
const clone = (state: CombatState): CombatState => ({
  ...state,
  actors: state.actors.map(actor => ({
    ...actor,
    action: actor.action ? { ...actor.action } : null,
    ...(actor.lastHostileHit ? { lastHostileHit: { ...actor.lastHostileHit } } : {}),
  })),
  completedEncounterIds: [...state.completedEncounterIds],
})
const freeze = (state: CombatState): CombatState =>
  Object.freeze({
    ...state,
    actors: Object.freeze(
      state.actors.map(actor =>
        Object.freeze({
          ...actor,
          action: actor.action ? Object.freeze({ ...actor.action }) : null,
          ...(actor.lastHostileHit ? { lastHostileHit: Object.freeze({ ...actor.lastHostileHit }) } : {}),
        }),
      ),
    ),
    completedEncounterIds: Object.freeze([...state.completedEncounterIds]),
  }) as unknown as CombatState
const actorStateKeys = ['id', 'stunUntilMs', 'knockdownUntilMs', 'hitUntilMs', 'action'] as const
/** Session-owned deterministic RNG. Its seed/state/order are checkpointed; this
 * modern stream does not claim byte-for-byte original global RNG compatibility. */
function roll(state: CombatState, minimum: number, maximum: number): number {
  const count = maximum - minimum + 1,
    limit = 0x100000000 - (0x100000000 % count)
  let value: number
  do {
    let next = state.rngState
    next ^= next << 13
    next ^= next >>> 17
    next ^= next << 5
    value = next >>> 0
    state.rngState = value
  } while (value >= limit)
  return minimum + (value % count)
}
function actorState(id: string): CombatActorState {
  return { id, stunUntilMs: 0, knockdownUntilMs: 0, hitUntilMs: 0, action: null }
}

/** Authoritative owned encounter service. Original hit/dodge/damage/critical
 * chances are combined with an explicitly authored critical outcome profile.
 * No original health, flags, fatigue components or inventory positions change. */
export default class AuthorityCombat {
  readonly supported: boolean
  readonly encounterRewards: Readonly<Record<string, number>>
  private readonly bound = new Map<string, BoundActor>()
  private state: CombatState | null = null
  private epoch = 1
  private disposed = false
  private readonly resourceDrafts = new WeakMap<ScriptTransactionDraft, object>()
  private readonly pendingResources = new Map<object, ActionDraft>()
  readonly resources: AuthorityResources
  private readonly ownsResources: boolean
  private publishedVitals: readonly AuthorityVitalsChange[] = Object.freeze([])
  get lastVitalsChanges(): readonly AuthorityVitalsChange[] {
    return this.publishedVitals
  }
  /** Owned encounters advance on the real-time clock. They do not activate
   * native turn-based AP accounting (004B7CD0's 005FC22C gate). Support for
   * attacking is independent of that mode, including during an active attack. */
  get actionPointMode(): 'realtime' {
    if (this.disposed) throw failure('COMBAT_UNAVAILABLE', 'Combat timing owner was disposed')
    return 'realtime'
  }
  private get map(): AuthorityMap {
    return activeAuthorityMap(this.bindingMap)
  }
  constructor(
    private readonly bindingMap: AuthorityMap,
    private readonly player: ActorEntity,
    private readonly progression: CharacterProgression,
    private readonly equipment: AuthorityEquipment,
    private readonly rules: CombatRules | null,
    private readonly dependencies: CombatDependencies,
    resources?: AuthorityResources,
  ) {
    this.encounterRewards = Object.freeze(
      Object.fromEntries((rules?.encounters ?? []).map(encounter => [encounter.id, encounter.experiencePoints])),
    )
    const optedIn = authorityEntities(this.bindingMap).filter(entity => entity.critter?.combatSupported === true)
    this.supported = !!rules && player.critter?.combatSupported === true
    if (!rules && optedIn.length) throw failure('COMBAT_UNAVAILABLE', 'Authored combat requires its rules catalog')
    this.ownsResources = !resources
    this.resources =
      resources ??
      new AuthorityResources({
        map: bindingMap,
        player,
        progression,
        ownedRules: this.supported ? rules : null,
        assertDraft: draft => {
          if (!dependencies.assertDraft)
            throw failure('COMBAT_RESOURCE_UNAVAILABLE', 'Active script capability required')
          dependencies.assertDraft(draft)
        },
        publishVitals: changes => {
          this.publishedVitals = Object.freeze(changes.slice())
          dependencies.publishVitals?.(changes)
        },
      })
    if (!this.supported) {
      if (optedIn.length)
        throw failure('COMBAT_UNAVAILABLE', 'Combat NPCs require the explicitly authored combat player')
      return
    }
    if (
      player.id !== '0' ||
      player.sourcePath !== rules!.actorId ||
      player.base.type !== 'Pc' ||
      progression.actor !== player ||
      !progression.supported ||
      !equipment.supported
    )
      throw failure()
    for (const rule of rules!.actors) {
      const entity =
        rule.side === 'player' ? player : authorityEntities(this.bindingMap).find(value => value.sourcePath === rule.id)
      if (
        !entity ||
        this.bound.has(rule.id) ||
        !sameAuthorityWorld(this.bindingMap, entity.map) ||
        this.bindingMap.entityManager.entities.get(entity.id) !== entity ||
        entity.critter?.combatSupported !== true ||
        entity.base.type !== (rule.side === 'player' ? 'Pc' : 'Npc') ||
        entity.base.flags.hasAny(['Destroyed', 'Inventory']) ||
        (entity.scriptOff ?? entity.base.flags.has('Off')) ||
        (rule.side === 'hostile' &&
          authorityEntities(this.bindingMap).filter(value => value.sourcePath === rule.id).length !== 1)
      )
        throw failure('COMBAT_UNAVAILABLE', 'Combat actor is absent, duplicated or not an explicitly authored critter')
      const manager = this.bindingMap.entityManager as unknown
      this.bound.set(rule.id, {
        entity,
        rule,
        base: entity.base,
        critter: entity.critter,
        prototype: entity.base.prototype,
        basePrototype: Reflect.get(entity.base, '_prototype'),
        critterPrototype: Reflect.get(entity.critter!, '_prototype'),
        entityPrototype: Reflect.get(entity, 'prototype'),
        ...(manager instanceof Manager
          ? {
              allocation: manager.captureEntityAllocation(entity as unknown as Entity),
              canonicalPrototype: manager.prototypes.get(String(entity.base.prototype)),
            }
          : {}),
      })
    }
    if (optedIn.length !== this.bound.size)
      throw failure('COMBAT_UNAVAILABLE', 'Every opted-in combat actor requires a declaration')
    this.progression.validateCurrent()
    this.equipment.validateCurrent()
    this.state = freeze({
      version: 2,
      clockMs: 0,
      rngState: rules!.seed || 0x6d2b79f5,
      nextActionId: 1,
      actors: rules!.actors.map(rule => actorState(rule.id)),
      completedEncounterIds: [],
    })
    this.resources.validateCurrent()
    this.validateCurrent()
    const readSpellStatus = AuthorityCombat.prototype.readSpellActorStatus
    spellActorReaders.set(this, (actor, draft) => readSpellStatus.call(this, actor, draft))
    const owner = new WeakRef(this),
      capture = AuthorityCombat.prototype.captureActivity
    activityCapturers.set(this, (actor, draft) => {
      const live = owner.deref()
      if (!live) throw failure()
      return capture.call(live, actor, draft)
    })
  }
  private captureActivity(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityCombatActivity {
    // Authenticate before touching any caller-supplied draft property. This is
    // a committed observation, not a staged resource/action permission.
    if (draft) {
      if (!this.dependencies.assertDraft) throw failure('COMBAT_UNAVAILABLE', 'Active script capability required')
      this.dependencies.assertDraft(draft)
    }
    this.validateBindings()
    this.progression.validateCurrent()
    if (!this.supported || !this.state) throw failure()
    const id = actor === this.player ? '0' : actor.sourcePath,
      bound = this.bound.get(id),
      manager = this.bindingMap.entityManager as unknown
    if (!(manager instanceof Manager) || bound?.entity !== actor || !bound.allocation?.isCurrent())
      throw failure('UNKNOWN_COMBAT_ACTOR', 'Current genuine Manager authored actor required')
    const resource = readAuthorityResourceActor(this.resources, actor)
    if (resource.profile !== 'owned-combat' || actor.combatLife !== resource.life) throw failure()
    const checked = this.checkedState(this.state, this.state.clockMs),
      row = checked.actors.find(value => value.id === id)!
    const state = new WeakRef(this.state),
      epoch = this.epoch,
      signature = JSON.stringify(this.state),
      owner = new WeakRef(this),
      target = new WeakRef(actor),
      actorMap = new WeakRef(actor.map),
      actorPosition = position(actor),
      playerMap = new WeakRef(this.player.map),
      playerPosition = position(this.player),
      world = new WeakRef(this.bindingMap),
      managerRef = new WeakRef(manager),
      registry = new WeakRef(manager.entities),
      sourceIdentity = Manager.prototype.sourceDocumentIdentity.call(manager, actor as unknown as Entity),
      resourceOwner = new WeakRef(this.resources),
      view = readActivityResourceState.call(this.resources),
      resourceStamp = JSON.stringify([view.epoch, view.clockMs, view.sequence]),
      resourceSignature = JSON.stringify(resource),
      draftRef = draft && new WeakRef(draft)
    const reading: AuthorityCombatActivityReading = Object.freeze({
      epoch,
      clockMs: checked.clockMs,
      stunned: row.stunUntilMs > checked.clockMs,
      prone: row.knockdownUntilMs > checked.clockMs,
      hit: row.hitUntilMs > checked.clockMs,
      action: row.action ? Object.freeze({ ...row.action }) : null,
      resources: resource,
    })
    const review = (): AuthorityCombatActivityReading => {
      const live = owner.deref(),
        entity = target.deref(),
        resources = resourceOwner.deref(),
        currentDraft = draftRef?.deref(),
        manager = managerRef.deref()
      if (
        !live ||
        !entity ||
        !resources ||
        !manager ||
        live.disposed ||
        live.bindingMap !== world.deref() ||
        live.bindingMap.entityManager !== (manager as unknown) ||
        manager.entities !== registry.deref() ||
        entity.map !== actorMap.deref() ||
        !position(entity).every((value, index) => value === actorPosition[index]) ||
        live.player.map !== playerMap.deref() ||
        !position(live.player).every((value, index) => value === playerPosition[index]) ||
        live.resources !== resources ||
        live.epoch !== epoch ||
        live.state !== state.deref() ||
        JSON.stringify(live.state) !== signature ||
        (draftRef && !currentDraft) ||
        (currentDraft && live.resourceDrafts.has(currentDraft))
      )
        throw failure('COMBAT_UNAVAILABLE', 'Combat activity receipt became stale')
      live.validateBindings()
      live.progression.validateCurrent()
      if (
        live.bound.get(id)?.entity !== entity ||
        Manager.prototype.sourceDocumentIdentity.call(manager, entity as unknown as Entity) !== sourceIdentity
      )
        throw failure()
      const current = readAuthorityResourceActor(resources, entity),
        stamp = readActivityResourceState.call(resources)
      if (
        entity.combatLife !== current.life ||
        JSON.stringify(current) !== resourceSignature ||
        JSON.stringify([stamp.epoch, stamp.clockMs, stamp.sequence]) !== resourceStamp ||
        (currentDraft &&
          JSON.stringify(readActivityDraftResources.call(resources, id, currentDraft)) !== resourceSignature)
      )
        throw failure('COMBAT_UNAVAILABLE', 'Canonical activity resources changed')
      // Resource/progression source reviewers may call external providers. Fence
      // state and epoch again after those calls instead of caching across them.
      if (
        live.disposed ||
        live.bindingMap !== world.deref() ||
        live.bindingMap.entityManager !== (manager as unknown) ||
        manager.entities !== registry.deref() ||
        entity.map !== actorMap.deref() ||
        !position(entity).every((value, index) => value === actorPosition[index]) ||
        live.player.map !== playerMap.deref() ||
        !position(live.player).every((value, index) => value === playerPosition[index]) ||
        live.resources !== resources ||
        live.epoch !== epoch ||
        live.state !== state.deref() ||
        JSON.stringify(live.state) !== signature ||
        (currentDraft && live.resourceDrafts.has(currentDraft))
      )
        throw failure('COMBAT_UNAVAILABLE', 'Combat activity changed during review')
      live.validateBindings()
      return reading
    }
    review()
    const receipt = Object.freeze({ profile: 'authority-combat-activity-v1' }) as AuthorityCombatActivity
    activityReaders.set(receipt, { owner, read: review })
    return receipt
  }
  get completedEncounterIds(): readonly string[] {
    return this.state ? [...this.state.completedEncounterIds] : []
  }
  private binding(id: string): BoundActor {
    const bound = this.bound.get(id)
    if (!bound) throw failure('UNKNOWN_COMBAT_ACTOR', 'This actor does not participate in the authored encounter')
    return bound
  }
  private fighter(id: string, candidate?: ProgressionState | null, pure = false): Fighter {
    const bound = this.binding(id),
      rule = bound.rule
    const character =
      rule.side === 'player'
        ? candidate === undefined
          ? pure
            ? this.progression.combatStats()
            : this.progression.validateCurrent()
          : candidate
        : null
    const attributes = rule.side === 'player' ? character?.attributes : rule.attributes
    const level = rule.side === 'player' ? character?.level : rule.level
    if (!attributes || level === undefined) throw failure()
    const derived = {
      ...(character?.creation ? deriveCreatedStats(attributes, level) : deriveNeutralStats(attributes, level)),
      ...this.resources.maximum(id, character ?? null),
    }
    const traits = character?.creation
      ? creationTraits(character.creation.race, character.creation.gender, attributes)
      : undefined
    const meleeSkill =
      rule.side === 'player' && character?.skills
        ? this.progression.effectiveSkill('melee', character)!
        : Math.max(0, Math.min(20, rule.meleeSkill + (traits?.skills.melee ?? 0)))
    const dodgeSkill =
      rule.side === 'player' && character?.skills
        ? this.progression.effectiveSkill('dodge', character)!
        : Math.max(0, Math.min(20, rule.dodgeSkill + (traits?.skills.dodge ?? 0)))
    if (rule.side === 'player') {
      if (pure)
        return { ...derived, attributes, level, armorClass: 0, strengthPenalty: 0, traits, meleeSkill, dodgeSkill }
      const equipment = this.equipment.view()
      if (!equipment.supported) throw failure()
      return {
        ...derived,
        attributes,
        level,
        traits,
        meleeSkill,
        dodgeSkill,
        armorClass: equipment.armorClass,
        weapon: equipment.combatMode ? equipment.weapon : undefined,
        strengthPenalty: equipment.combatMode ? (equipment.weapon?.strengthPenalty ?? 0) : 0,
      }
    }
    const effectiveMin = rule.weapon
      ? rule.weapon.minStrength + (!rule.weapon.fixedHandedness && !rule.weapon.twoHanded ? -2 : 0)
      : 0
    return {
      ...derived,
      attributes,
      level,
      meleeSkill,
      dodgeSkill,
      armorClass: rule.armorClass!,
      weapon: rule.weapon,
      strengthPenalty: 5 * Math.max(0, effectiveMin - attributes.strength),
    }
  }
  private life(
    actor: CombatActorState,
    candidate?: ProgressionState | null,
    _pure = false,
    context?: ResourceContext,
  ): CombatLife {
    if (context?.draft) return this.resources.readingForDraft(actor.id, context.draft).life
    if (context?.prepared) return this.resources.readingForPrepared(actor.id, context.prepared).life
    return this.resources.readCurrent(actor.id, candidate, context?.owned).life
  }
  private active(
    actor: CombatActorState,
    at: number,
    candidate?: ProgressionState | null,
    context?: ResourceContext,
  ): boolean {
    return this.life(actor, candidate, false, context) === 'conscious' && !this.hasActionBlockingReaction(actor, at)
  }
  private hasActionBlockingReaction(actor: CombatActorState, at: number): boolean {
    return (
      actor.stunUntilMs > at ||
      actor.knockdownUntilMs > at ||
      (actor.hitUntilMs > at && this.binding(actor.id).rule.staggerOnHit === true)
    )
  }
  private present(id: string): boolean {
    const entity = this.binding(id).entity
    return (
      sameAuthorityWorld(this.bindingMap, entity.map) &&
      this.bindingMap.entityManager.entities.get(entity.id) === entity &&
      !entity.base.flags.hasAny(['Destroyed', 'Inventory']) &&
      !(entity.scriptOff ?? entity.base.flags.has('Off'))
    )
  }
  private validateBindings(): void {
    if (this.disposed) throw failure('COMBAT_UNAVAILABLE', 'Combat session has ended')
    if (!this.supported) {
      if (this.state !== null) throw failure()
      return
    }
    for (const [id, bound] of this.bound) {
      if (
        !sameAuthorityWorld(this.bindingMap, bound.entity.map) ||
        this.map.entityManager.entities.get(bound.entity.id) !== bound.entity ||
        bound.entity.critter !== bound.critter ||
        bound.critter?.combatSupported !== true ||
        bound.entity.base !== bound.base ||
        Reflect.get(bound.entity.base, '_prototype') !== bound.basePrototype ||
        Reflect.get(bound.entity.critter!, '_prototype') !== bound.critterPrototype ||
        Reflect.get(bound.entity, 'prototype') !== bound.entityPrototype ||
        (bound.allocation &&
          (!bound.allocation.isCurrent() ||
            (this.bindingMap.entityManager as unknown as Manager).prototypes.get(String(bound.prototype)) !==
              bound.canonicalPrototype)) ||
        bound.entity.base.prototype !== bound.prototype ||
        (id === '0'
          ? bound.entity !== this.player ||
            bound.entity.id !== '0' ||
            bound.entity.sourcePath !== this.rules!.actorId ||
            bound.entity.base.type !== 'Pc'
          : bound.entity.sourcePath !== id || bound.entity.base.type !== 'Npc')
      )
        throw failure('COMBAT_UNAVAILABLE', 'Combat content changed after binding')
    }
  }
  validateCurrent(): void {
    this.validateBindings()
    this.resources.validateCurrent()
    if (!this.supported) return
    this.progression.validateCurrent()
    this.equipment.validateCurrent()
    this.checkedState(this.state, this.state!.clockMs)
    for (const row of this.state!.actors)
      if (this.binding(row.id).entity.combatLife !== this.life(row))
        throw failure('COMBAT_UNAVAILABLE', 'Instance combat life changed outside its ledger')
  }
  /** Action status is not an equipment/attack permission. The full public
   * validator remains mandatory at the backend transaction boundaries. Every
   * provider below is fenced against the exact committed/private draft prefix. */
  private readSpellActorStatus(actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityCombatSpellActor {
    const state = this.state,
      epoch = this.epoch,
      bindingMap = this.bindingMap,
      map = this.map,
      manager = bindingMap.entityManager,
      registry = manager.entities,
      player = this.player,
      resources = this.resources,
      resourceRevision = readAuthorityResourceRevision(resources),
      progression = this.progression,
      equipment = this.equipment,
      rules = this.rules,
      dependencies = this.dependencies,
      assertDraft = dependencies.assertDraft,
      bindings = this.bound,
      boundRows = [...bindings],
      lives = boundRows.map(([, bound]) => [bound.entity, bound.entity.combatLife] as const),
      token = draft && this.resourceDrafts.get(draft),
      pending = token && this.pendingResources.get(token),
      before = pending?.before,
      after = pending?.after,
      pendingEpoch = pending?.epoch,
      prepared = pending?.prepared,
      applied = pending?.applied,
      pendingSignature = after && JSON.stringify(after)
    if (!this.supported || !state) throw failure('COMBAT_UNAVAILABLE', 'Authored action state required')
    const authenticate = () => {
      if (draft) {
        if (!assertDraft) throw failure('COMBAT_RESOURCE_UNAVAILABLE', 'Active script capability required')
        assertDraft.call(dependencies, draft)
      }
    }
    const current = () => {
      if (
        this.disposed ||
        this.state !== state ||
        this.epoch !== epoch ||
        this.bindingMap !== bindingMap ||
        this.map !== map ||
        bindingMap.entityManager !== manager ||
        manager.entities !== registry ||
        this.player !== player ||
        this.resources !== resources ||
        readAuthorityResourceRevision(resources) !== resourceRevision ||
        this.progression !== progression ||
        this.equipment !== equipment ||
        this.rules !== rules ||
        this.dependencies !== dependencies ||
        dependencies.assertDraft !== assertDraft ||
        this.bound !== bindings ||
        bindings.size !== boundRows.length ||
        boundRows.some(([id, bound]) => bindings.get(id) !== bound) ||
        lives.some(([entity, life]) => entity.combatLife !== life)
      ) {
        throw failure('COMBAT_UNAVAILABLE', 'Combat action inputs changed during status review')
      }
      this.validateBindings()
      if (
        (draft && this.resourceDrafts.get(draft) !== token) ||
        (token &&
          (this.pendingResources.get(token) !== pending ||
            !pending ||
            pending.before !== before ||
            pending.epoch !== pendingEpoch ||
            pending.epoch !== epoch ||
            pending.after !== after ||
            pending.prepared !== prepared ||
            pending.applied !== applied ||
            (pending.applied ? !pending.prepared || state !== pending.after : state !== pending.before) ||
            JSON.stringify(pending.after) !== pendingSignature))
      ) {
        throw failure('COMBAT_RESOURCE_UNAVAILABLE', 'Action draft changed during status review')
      }
    }
    authenticate()
    current()
    resources.validateCurrent()
    current()
    progression.validateCurrent()
    current()
    this.checkedState(state, state.clockMs)
    current()
    for (const row of state.actors) {
      const life = this.life(row)
      current()
      if (this.binding(row.id).entity.combatLife !== life)
        throw failure('COMBAT_UNAVAILABLE', 'Instance combat life changed outside its ledger')
    }
    const resource = readAuthorityResourceActor(resources, actor, draft)
    current()
    const id = actor === player ? '0' : actor.sourcePath,
      bound = bindings.get(id)
    if (resource.profile !== 'owned-combat' || bound?.entity !== actor)
      throw failure('UNKNOWN_COMBAT_ACTOR', 'Current authored combat actor required')
    const selected = pending ? pending.after : state
    if (pending) {
      this.checkedState(selected, state.clockMs, undefined, undefined, undefined, { draft })
      current()
    }
    const row = selected.actors.find(value => value.id === id)
    if (!row) throw failure()
    const result = Object.freeze({
      clockMs: selected.clockMs,
      stunned: row.stunUntilMs > selected.clockMs,
      prone: row.knockdownUntilMs > selected.clockMs,
      hit: row.hitUntilMs > selected.clockMs,
      action: row.action ? Object.freeze({ ...row.action }) : null,
    })
    // Reauthenticate the actual invocation after providers, then use only
    // private scalar/reference and binding checks before publishing the DTO.
    authenticate()
    current()
    return result
  }
  private requireSupported(): void {
    this.validateCurrent()
    if (!this.supported) throw failure('COMBAT_UNAVAILABLE', 'Combat is not supported for this world')
  }
  readResources(id: string | null, draft: ScriptTransactionDraft) {
    const reading = this.resources.readResources(id, draft)
    return reading
      ? Object.freeze({
          hitPoints: reading.hitPoints,
          maxHitPoints: reading.maxHitPoints,
          fatiguePoints: reading.fatiguePoints,
          maxFatigue: reading.maxFatigue,
        })
      : null
  }
  private actionDraft(draft: ScriptTransactionDraft): void {
    if (!this.state) return
    const prior = this.resourceDrafts.get(draft)
    if (prior) {
      if (!this.pendingResources.has(prior)) throw failure('COMBAT_RESOURCE_UNAVAILABLE', 'Action draft expired')
      return
    }
    const token = Object.freeze({}),
      row: ActionDraft = { before: this.state, after: clone(this.state), epoch: this.epoch, applied: false }
    this.resourceDrafts.set(draft, token)
    this.pendingResources.set(token, row)
    const owner = new WeakRef(this)
    const step = (kind: 'preflight' | 'apply' | 'preflightUndo' | 'undo' | 'publish' | 'discard') => {
      const service = owner.deref(),
        candidate = service?.pendingResources.get(token)
      if (!service || !candidate) {
        if (kind === 'discard') return
        throw failure('COMBAT_RESOURCE_UNAVAILABLE', 'Action draft expired')
      }
      const release = () => service.pendingResources.delete(token)
      if (kind === 'publish') {
        if (!candidate.applied) throw failure()
        release()
        return
      }
      if (kind === 'discard') {
        if (candidate.applied) throw failure()
        release()
        return
      }
      if (!candidate.prepared) {
        if (kind === 'undo') {
          release()
          return
        }
        throw failure('COMBAT_RESOURCE_UNAVAILABLE', 'Action draft not finalized')
      }
      if (kind === 'preflight' || kind === 'apply') {
        if (
          service.disposed ||
          candidate.epoch !== service.epoch ||
          candidate.applied ||
          service.state !== candidate.before
        )
          throw failure('COMBAT_RESOURCE_UNAVAILABLE', 'Action draft stale')
        if (kind === 'apply') {
          candidate.prepared.apply()
          candidate.applied = true
        }
      } else {
        if (candidate.applied && service.state !== candidate.after)
          throw failure('COMBAT_RESOURCE_UNAVAILABLE', 'Cannot undo superseded action state')
        if (kind === 'undo') {
          if (candidate.applied) candidate.prepared.rollback()
          candidate.applied = false
          release()
        }
      }
    }
    const participant: PreparedScriptParticipant = Object.freeze({
      preflightApply: () => step('preflight'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightUndo'),
      rollback: () => step('undo'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
    try {
      draft.enlist(participant)
    } catch (error) {
      this.pendingResources.delete(token)
      this.resourceDrafts.delete(draft)
      throw error
    }
  }
  healHp(id: string | null, amount: number, draft: ScriptTransactionDraft): void {
    this.resources.healHp(id, amount, draft)
    this.actionDraft(draft)
  }
  healFatigue(id: string | null, amount: number, draft: ScriptTransactionDraft): void {
    this.resources.healFatigue(id, amount, draft)
    this.actionDraft(draft)
  }
  finalizeDraft(draft: ScriptTransactionDraft): void {
    const token = this.resourceDrafts.get(draft),
      row = token && this.pendingResources.get(token)
    if (row) {
      if (row.prepared || this.state !== row.before || this.epoch !== row.epoch)
        throw failure('COMBAT_RESOURCE_UNAVAILABLE', 'Action draft stale')
      for (const actor of row.after.actors)
        if (this.resources.readingForDraft(actor.id, draft).life !== 'conscious') {
          actor.action = null
          actor.stunUntilMs = 0
          actor.knockdownUntilMs = 0
          actor.hitUntilMs = 0
        }
      row.after = freeze(this.checkedState(row.after, row.after.clockMs, undefined, undefined, undefined, { draft }))
      row.prepared = prepareOwnWrites([[this, 'state', row.after]])
    }
    this.resources.finalizeDraft(draft)
  }
  has(id: string): boolean {
    return !this.disposed && this.supported && this.bound.has(id)
  }
  label(id: string): string | null {
    return this.has(id) ? this.rules!.actors.find(actor => actor.id === id)!.label : null
  }
  isConscious(id: string): boolean {
    return !this.disposed && this.resources.has(id) && this.resources.readCurrent(id).life === 'conscious'
  }
  canAct(id: string): boolean {
    return (
      !this.disposed &&
      (!this.resources.has(id) || this.resources.readCurrent(id).life === 'conscious') &&
      (!this.supported ||
        !this.bound.has(id) ||
        (!!this.state &&
          this.present(id) &&
          this.active(this.state.actors.find(actor => actor.id === id)!, this.state.clockMs)))
    )
  }
  alive(id: string): boolean {
    return !this.disposed && (!this.resources.has(id) || this.resources.readCurrent(id).life !== 'dead')
  }
  isBusy(id: string): boolean {
    return !this.disposed && !!this.state?.actors.find(actor => actor.id === id)?.action
  }
  canCancelAction(id: string): boolean {
    if (this.disposed || !this.supported || !this.state) return false
    const actor = this.state.actors.find(row => row.id === id)
    return !!actor?.action && !actor.action.resolved && actor.action.impactAtMs > this.state.clockMs && this.canAct(id)
  }
  lastHostileHitAtMs(victimId: string, attackerId: string): number | null {
    if (this.disposed) return null
    const hit = this.state?.actors.find(actor => actor.id === victimId)?.lastHostileHit
    return hit?.attackerId === attackerId ? hit.atMs : null
  }
  private attackReason(
    actorId: string,
    targetId: string,
    state = this.state!,
    requireRange = true,
    continuingApproach = false,
  ): string | null {
    const actor = state.actors.find(value => value.id === actorId),
      target = state.actors.find(value => value.id === targetId)
    if (
      !actor ||
      !target ||
      actorId === targetId ||
      this.binding(actorId).rule.side === this.binding(targetId).rule.side
    )
      return 'Choose a hostile combat actor.'
    if (
      !this.present(actorId) ||
      !this.present(targetId) ||
      this.binding(actorId).entity.map !== this.binding(targetId).entity.map
    )
      return 'This actor is unavailable on the current map.'
    if (!this.active(actor, state.clockMs)) return 'This actor cannot act.'
    if (actor.action) return 'Finish the current attack first.'
    if (this.life(target) === 'dead') return 'This target is dead.'
    if (
      requireRange &&
      (!near(position(this.binding(actorId).entity), position(this.binding(targetId).entity)) ||
        position(this.binding(actorId).entity).every(
          (value, index) => value === position(this.binding(targetId).entity)[index],
        ))
    )
      return 'Move next to the target.'
    if (!continuingApproach && !this.dependencies.canAttackActor(actorId))
      return 'Finish moving or the current interaction first.'
    return null
  }
  /** A read of the bound hostile, never permission to strike. The host owns
   * the retained movement; attack() still rechecks its full admission at arrival. */
  approachTarget(actorId: string, targetId: string, continuingApproach = false): AuthorityEntity {
    this.requireSupported()
    this.binding(actorId)
    this.binding(targetId)
    const reason = this.attackReason(actorId, targetId, this.state!, false, continuingApproach)
    if (reason) throw failure('ATTACK_UNAVAILABLE', reason)
    const fighter = this.fighter(actorId),
      subtype = fighter.weapon?.subtype ?? 'Unarmed'
    if (
      !this.rules!.animations.some(row => row.weapon === subtype) ||
      !(COMBAT_WEAPONS as readonly string[]).includes(subtype)
    ) {
      throw failure('UNSUPPORTED_COMBAT_WEAPON', 'No reviewed attack animation is declared for this weapon')
    }
    return this.binding(targetId).entity
  }
  /** Deterministic modern owned-world approach: shortest available cardinal
   * neighbour, north/east/south/west tie order, at most 128 committed steps. */
  planApproach(
    actorId: string,
    targetId: string,
    continuingApproach = false,
  ): { target: AuthorityEntity; path: Position[] } {
    const target = this.approachTarget(actorId, targetId, continuingApproach),
      actor = this.binding(actorId).entity,
      origin = position(actor),
      point = position(target),
      map = actor.map
    const finish = (path: Position[]) => {
      if (
        this.approachTarget(actorId, targetId, continuingApproach) !== target ||
        this.binding(actorId).entity !== actor ||
        actor.map !== map ||
        target.map !== map ||
        !origin.every((value, index) => value === position(actor)[index]) ||
        !point.every((value, index) => value === position(target)[index])
      ) {
        throw failure('ATTACK_UNAVAILABLE', 'The combat approach changed during route planning')
      }
      return { target, path }
    }
    if (near(origin, point) && !origin.every((value, index) => value === point[index])) return finish([origin])
    let path: Position[] | null = null
    for (const [dx, dy] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const destination: Position = [point[0] + dx!, point[1] + dy!]
      if (
        destination[0] < 0 ||
        destination[1] < 0 ||
        destination[0] >= map.width * 64 ||
        destination[1] >= map.height * 64 ||
        map.isTileBlocked(...destination)
      )
        continue
      const route = map.pathFind
        .findPath(new Location(origin), new Location(destination))
        .map((row): Position => [row.x, row.y])
      if (
        route.length < 2 ||
        route.length > 129 ||
        !route[0]!.every((value, index) => value === origin[index]) ||
        !route.at(-1)!.every((value, index) => value === destination[index]) ||
        route.some(
          (row, index) =>
            !row.every(integer) ||
            row[0] < 0 ||
            row[1] < 0 ||
            row[0] >= map.width * 64 ||
            row[1] >= map.height * 64 ||
            (index > 0 &&
              Math.max(Math.abs(route[index - 1]![0] - row[0]), Math.abs(route[index - 1]![1] - row[1])) !== 1),
        )
      )
        continue
      if (!path || route.length < path.length) path = route
    }
    if (!path) throw failure('NO_PATH', 'No walkable melee approach reaches this opponent')
    return finish(path)
  }
  private transaction(
    candidate: CombatState,
    rewardIds: readonly string[] = [],
    restore = false,
    characterCandidate?: ProgressionState | null,
    owned?: AuthorityOwnedResourceCandidate,
    externalResources?: PreparedAuthorityResources,
  ): CombatTransaction {
    const before = this.state,
      beforeEpoch = this.epoch,
      nextEpoch = restore ? beforeEpoch + 1 : beforeEpoch
    const writes: OwnWrite[] = rewardIds.length ? this.dependencies.rewardWrites(rewardIds) : []
    const rewardedCharacter = rewardIds.length ? { ...this.progression.validateCurrent()! } : undefined
    if (rewardedCharacter)
      for (const [, key, value] of writes) {
        if (key === 'level') rewardedCharacter.level = value as number
        if (key === 'attributes') rewardedCharacter.attributes = value as Attributes
      }
    const resources = externalResources
      ? undefined
      : this.resources.prepareOwnedTransition(
          owned ?? this.resources.beginOwnedTransition(candidate.clockMs),
          characterCandidate ?? rewardedCharacter,
        )
    writes.push([this, 'state', freeze(candidate)], [this, 'epoch', nextEpoch])
    const positions = restore
        ? null
        : JSON.stringify(
            [...this.bound].map(([id, bound]) => [id, authorityMapId(bound.entity.map), position(bound.entity)]),
          ),
      fighters = restore ? null : JSON.stringify([...this.bound.keys()].map(id => this.fighter(id)))
    const committed = writes.find(([object, key]) => object === this && key === 'state')![2],
      write = prepareOwnWrites(writes)
    let applied = false,
      resourceStarted = false,
      terminal = false,
      blocked: Error | null = null
    const reviewUndo = () => {
      if (blocked) throw blocked
      if (terminal) throw failure('COMBAT_UNAVAILABLE', 'Combat transaction terminal')
      if (resourceStarted) resources!.preflightRollback()
      if (applied && this.state !== committed) throw failure('COMBAT_UNAVAILABLE', 'Cannot undo superseded combat')
    }
    return {
      rollbackBarrier: true,
      apply: () => {
        if (blocked) throw blocked
        if (terminal || applied || this.state !== before || this.epoch !== beforeEpoch)
          throw failure('COMBAT_UNAVAILABLE', 'Prepared combat stale')
        if (restore) this.validateBindings()
        else {
          this.validateCurrent()
          if (
            JSON.stringify(
              [...this.bound].map(([id, bound]) => [id, authorityMapId(bound.entity.map), position(bound.entity)]),
            ) !== positions ||
            JSON.stringify([...this.bound.keys()].map(id => this.fighter(id))) !== fighters
          )
            throw failure('COMBAT_UNAVAILABLE', 'Prepared combat inputs stale')
        }
        resources?.preflightApply()
        if (resources) {
          resourceStarted = true
          resources.apply()
        }
        write.apply()
        applied = true
      },
      preflightRollback: reviewUndo,
      rollback: () => {
        try {
          reviewUndo()
          if (resourceStarted) {
            resources!.rollback()
            resourceStarted = false
          }
          if (applied) {
            write.rollback()
            applied = false
          }
          terminal = true
        } catch (error) {
          blocked = Object.assign(new Error('Combat/resource undo barrier failed'), {
            code: 'COMBAT_RESOURCE_ROLLBACK_FAILED',
            cause: error,
          })
          throw blocked
        }
      },
      publish: () => {
        if (blocked) throw blocked
        if (!applied || terminal) throw failure()
        terminal = true
        resources?.publish()
        resources?.discard()
      },
      discard: () => {
        if (blocked) throw blocked
        if (!terminal && (applied || resourceStarted)) throw failure()
        terminal = true
        resources?.discard()
      },
    }
  }
  attack(actorId: string, targetId: string): CombatTransaction {
    this.requireSupported()
    this.binding(actorId)
    this.binding(targetId)
    const reason = this.attackReason(actorId, targetId)
    if (reason) throw failure('ATTACK_UNAVAILABLE', reason)
    const candidate = clone(this.state!),
      actor = candidate.actors.find(value => value.id === actorId)!,
      fighter = this.fighter(actorId)
    const subtype = fighter.weapon?.subtype ?? 'Unarmed',
      animation = this.rules!.animations.find(value => value.weapon === subtype)
    if (!animation || !(COMBAT_WEAPONS as readonly string[]).includes(subtype))
      throw failure('UNSUPPORTED_COMBAT_WEAPON', 'No reviewed attack animation is declared for this weapon')
    if (candidate.nextActionId >= Number.MAX_SAFE_INTEGER) throw failure()
    const frameMs = meleeFrameDurationMs(subtype, fighter.speed, fighter.weapon?.speedFactor ?? 10)
    actor.action = {
      id: candidate.nextActionId++,
      targetId,
      startedAtMs: candidate.clockMs,
      impactAtMs: candidate.clockMs + animation.actionFrame * frameMs,
      endsAtMs: candidate.clockMs + animation.frameCount * frameMs,
      resolved: false,
    }
    if (!clock(actor.action.endsAtMs)) throw failure()
    return this.transaction(candidate)
  }
  cancel(actorId: string): CombatTransaction {
    this.requireSupported()
    const actor = this.state!.actors.find(value => value.id === actorId)
    if (!actor?.action || actor.action.resolved || actor.action.impactAtMs <= this.state!.clockMs)
      throw failure('CANNOT_CANCEL_ATTACK', 'Only a pending attack can be canceled before impact')
    const candidate = clone(this.state!)
    candidate.actors.find(value => value.id === actorId)!.action = null
    return this.transaction(candidate)
  }
  private fatigueDamage(
    state: CombatState,
    actor: CombatActorState,
    amount: number,
    at: number,
    resource: AuthorityOwnedResourceCandidate,
  ): void {
    const vitals = this.resources.ownedActor(resource, actor.id)
    vitals.fatigueDamage = Math.min(100000000, Math.max(0, vitals.fatigueDamage + amount))
    if (vitals.fatigueDamage > 0 && vitals.fatigueRecoveryAtMs === null)
      vitals.fatigueRecoveryAtMs = at + FATIGUE_RECOVERY_INTERVAL_MS
    if (!vitals.fatigueDamage) vitals.fatigueRecoveryAtMs = null
    if (this.life(actor, undefined, false, { owned: resource }) !== 'conscious') actor.action = null
  }
  private criticalEffects(
    state: CombatState,
    attacker: CombatActorState,
    target: CombatActorState,
    attackerStats: Fighter,
    targetStats: Fighter,
    at: number,
    resource: AuthorityOwnedResourceCandidate,
  ): number {
    const effects = this.rules!.criticalEffects,
      crushing = !attackerStats.weapon || ['Mace', 'Staff'].includes(attackerStats.weapon.subtype)
    let bonus = 0,
      changed = false
    const npcAttacksPlayer =
      this.binding(attacker.id).rule.side === 'hostile' && this.binding(target.id).rule.side === 'player'
    if (!npcAttacksPlayer)
      for (const row of effects.damage) {
        if (roll(state, 1, 100) <= row.chance) {
          bonus = row.percent
          changed = true
          break
        }
      }
    // These durations/outcome probabilities are owned rules, not a claim to
    // original injury animation durations or omitted retail critical branches.
    const stunChance = Math.min(100, effects.stunChance + (crushing ? 10 : 0))
    if (roll(state, 1, 100) <= stunChance && roll(state, 1, 20) > targetStats.attributes.constitution - 5) {
      target.stunUntilMs = Math.max(target.stunUntilMs, at + effects.stunDurationMs)
      target.action = null
      changed = true
      if (
        this.binding(target.id).rule.side !== 'player' &&
        roll(state, 1, 100) < effects.knockoutChance &&
        roll(state, 1, 20) > targetStats.attributes.constitution - 5
      ) {
        this.fatigueDamage(
          state,
          target,
          Math.max(0, targetStats.maxFatigue - this.resources.ownedActor(resource, target.id).fatigueDamage) +
            roll(state, 10, 20),
          at,
          resource,
        )
      }
    }
    if (roll(state, 1, 100) <= Math.min(100, effects.knockdownChance + (crushing ? 5 : 0))) {
      target.knockdownUntilMs = Math.max(target.knockdownUntilMs, at + effects.knockdownDurationMs)
      target.action = null
      changed = true
    }
    return changed ? bonus : 50
  }
  private resolve(
    state: CombatState,
    actor: CombatActorState,
    at: number,
    resource: AuthorityOwnedResourceCandidate,
  ): void {
    const action = actor.action!
    action.resolved = true
    const target = state.actors.find(value => value.id === action.targetId)!
    if (
      !this.present(actor.id) ||
      !this.present(target.id) ||
      this.binding(actor.id).entity.map !== this.binding(target.id).entity.map ||
      !this.active(actor, at, undefined, { owned: resource }) ||
      !this.dependencies.canAttackActor(actor.id) ||
      this.life(target, undefined, false, { owned: resource }) === 'dead' ||
      !near(position(this.binding(actor.id).entity), position(this.binding(target.id).entity))
    )
      return
    const attacker = this.fighter(actor.id),
      defender = this.fighter(target.id)
    const traits = attacker.traits
    const effectiveness = meleeEffectiveness(
      attacker.meleeSkill,
      attacker.attributes.dexterity,
      attacker.attributes.intelligence,
    )
    const difficulty =
      armorClassDifficulty(effectiveness, defender.armorClass) +
      attacker.strengthPenalty -
      (this.life(target, undefined, false, { owned: resource }) === 'unconscious'
        ? 50
        : target.stunUntilMs > at || target.knockdownUntilMs > at
          ? 30
          : 0)
    let hit = roll(state, 1, 100) + difficulty <= effectiveness,
      critical =
        roll(state, 1, 100) <=
        (hit ? criticalHitChance(effectiveness) + (traits?.criticalHitChance ?? 0) : criticalMissChance(effectiveness))
    if (hit && this.active(target, at, undefined, { owned: resource })) {
      const dodge =
        roll(state, 1, 100) <=
        dodgeEffectiveness(defender.dodgeSkill, defender.attributes.dexterity, defender.attributes.intelligence)
      // Original skill invocations consume the separate critical roll even for
      // untrained Dodge; training-based critical counterattacks are unsupported.
      roll(state, 1, 100)
      if (dodge) {
        hit = false
        critical = false
      }
    }
    let victim = target,
      victimStats = defender
    if (!hit) {
      if (!critical) return
      // Original critical misses always retarget self; half additionally enter
      // the critical-hit effect pipeline. Owned profiles omit item destruction.
      victim = actor
      victimStats = attacker
      hit = true
      critical = roll(state, 1, 100) <= 50
    }
    const vitals = this.resources.ownedActor(resource, victim.id)
    const beforeHealth = vitals.healthDamage,
      beforeFatigue = vitals.fatigueDamage
    const bonus = critical ? this.criticalEffects(state, actor, victim, attacker, victimStats, at, resource) : 0
    const normal = meleeDamageRange(attacker.weapon?.damage ?? [1, 5], attacker.damageBonus, !attacker.weapon)
    const fatigue = meleeDamageRange(attacker.weapon?.fatigue ?? [1, 5], attacker.damageBonus, !attacker.weapon)
    const victimRule = this.binding(victim.id).rule
    const resistance = Math.min(95, victimRule.normalResistance + (victimStats.traits?.normalResistance ?? 0))
    let damage = resistedDamage(roll(state, normal[0], normal[1]), resistance)
    damage += Math.trunc((damage * bonus) / 100)
    vitals.healthDamage = Math.min(100000000, beforeHealth + damage)
    this.fatigueDamage(
      state,
      victim,
      resistedDamage(roll(state, fatigue[0], fatigue[1]), resistance, true),
      at,
      resource,
    )
    const damaged = vitals.healthDamage > beforeHealth || vitals.fatigueDamage > beforeFatigue
    if (damaged && victim !== actor) victim.lastHostileHit = { attackerId: actor.id, atMs: at }

    const life = this.life(victim, undefined, false, { owned: resource })
    if (life !== 'conscious') {
      victim.action = null
      victim.stunUntilMs = 0
      victim.knockdownUntilMs = 0
      victim.hitUntilMs = 0
      if (life === 'dead') vitals.fatigueRecoveryAtMs = null
    } else if (!victimRule.staggerOnHit || damaged) {
      victim.hitUntilMs = at + COMBAT_HIT_REACTION_MS
      if (victimRule.staggerOnHit) victim.action = null
    }
  }
  tick(clockMs: number): { changed: boolean; transaction: CombatTransaction } {
    const profileSpan = authorityProfile.begin('combat', 'Melee and recovery')
    try {
      this.validateCurrent()
      if (!this.supported)
        return {
          changed: false,
          transaction: this.resources.prepareOwnedTransition(this.resources.beginOwnedTransition(clockMs)),
        }
      if (!clock(clockMs) || clockMs < this.state!.clockMs)
        throw failure('INVALID_COMBAT_CLOCK', 'Combat clock must advance monotonically')
      const candidate = clone(this.state!),
        resource = this.resources.beginOwnedTransition(clockMs),
        beforePublic = JSON.stringify(this.publicView())
      let steps = 0
      while (true) {
        const times = candidate.actors
          .flatMap(actor => [
            actor.action ? (actor.action.resolved ? actor.action.endsAtMs : actor.action.impactAtMs) : null,
            this.resources.ownedActor(resource, actor.id).fatigueRecoveryAtMs,
            actor.stunUntilMs || null,
            actor.knockdownUntilMs || null,
            actor.hitUntilMs || null,
          ])
          .filter((value): value is number => value !== null && value <= clockMs)
        if (!times.length) break
        if (++steps > 100000)
          throw failure('COMBAT_EXECUTION_LIMIT', 'Combat clock advance exceeds the deterministic event limit')
        const at = Math.min(...times)
        candidate.clockMs = at
        // Same-time attacks resolve in action-ID order, independent of map order.
        const attacks = candidate.actors
          .filter(actor => actor.action && !actor.action.resolved && actor.action.impactAtMs === at)
          .sort((a, b) => a.action!.id - b.action!.id)
        for (const actor of attacks)
          if (actor.action && !actor.action.resolved) this.resolve(candidate, actor, at, resource)
        for (const actor of candidate.actors) {
          const vitals = this.resources.ownedActor(resource, actor.id)
          if (actor.action?.resolved && actor.action.endsAtMs <= at) actor.action = null
          if (actor.stunUntilMs && actor.stunUntilMs <= at) actor.stunUntilMs = 0
          if (actor.knockdownUntilMs && actor.knockdownUntilMs <= at) actor.knockdownUntilMs = 0
          if (actor.hitUntilMs && actor.hitUntilMs <= at) actor.hitUntilMs = 0
          if (vitals.fatigueRecoveryAtMs !== null && vitals.fatigueRecoveryAtMs <= at) {
            vitals.fatigueDamage = Math.max(0, vitals.fatigueDamage - this.fighter(actor.id).healRate)
            vitals.fatigueRecoveryAtMs =
              vitals.fatigueDamage > 0 && this.life(actor, undefined, false, { owned: resource }) !== 'dead'
                ? at + FATIGUE_RECOVERY_INTERVAL_MS
                : null
          }
        }
      }
      candidate.clockMs = clockMs
      const rewards = this.rules!.encounters.filter(
        encounter =>
          !candidate.completedEncounterIds.includes(encounter.id) &&
          encounter.hostileIds.every(
            id =>
              this.life(candidate.actors.find(actor => actor.id === id)!, undefined, false, { owned: resource }) ===
              'dead',
          ),
      ).map(encounter => encounter.id)
      candidate.completedEncounterIds.push(...rewards)
      // Clock-only progression is saved without invalidating optimistic gameplay
      // revisions. Pose/vitals/action transitions are authoritative mutations.
      const afterPublic = this.project(candidate, { owned: resource })
      afterPublic.clockMs = this.state!.clockMs
      const changed = beforePublic !== JSON.stringify(afterPublic) || rewards.length > 0
      return { changed, transaction: this.transaction(candidate, rewards, false, undefined, resource) }
    } finally {
      authorityProfile.end(profileSpan)
    }
  }
  private publicActor(actor: CombatActorState, state: CombatState, context?: ResourceContext): CombatPublicActor {
    const vitals = this.resources.readCurrent(actor.id, undefined, context?.owned),
      life = vitals.life
    return {
      id: actor.id,
      life,
      health: vitals.hitPoints,
      maxHealth: vitals.maxHitPoints,
      fatigue: vitals.fatiguePoints,
      maxFatigue: vitals.maxFatigue,
      pose:
        life === 'dead'
          ? 'Death'
          : life === 'unconscious'
            ? 'Unconscious'
            : actor.action
              ? 'Attack'
              : actor.stunUntilMs > state.clockMs ||
                  actor.knockdownUntilMs > state.clockMs ||
                  actor.hitUntilMs > state.clockMs
                ? 'Hit'
                : 'Stand',
      action: actor.action ? { ...actor.action } : null,
    }
  }
  private project(state: CombatState, context?: ResourceContext): CombatPublicView {
    return {
      epoch: this.epoch,
      clockMs: state.clockMs,
      actors: state.actors
        .filter(actor => actor.id === '0' || this.binding(actor.id).entity.map === this.map)
        .map(actor => this.publicActor(actor, state, context)),
    }
  }
  publicView(): CombatPublicView | undefined {
    return this.disposed || !this.supported || !this.state ? undefined : this.project(this.state)
  }
  privateView(): CombatPrivateView {
    this.validateCurrent()
    if (!this.supported) return { supported: false }
    const actor = this.state!.actors.find(value => value.id === '0')!,
      life = this.life(actor),
      action = actor.action
    const activeHostiles = this.state!.actors.filter(
      row => row.id !== '0' && this.binding(row.id).entity.map === this.map,
    )
    return {
      supported: true,
      actorId: '0',
      busy: !!action,
      canCancel: !!action && !action.resolved && action.impactAtMs > this.state!.clockMs,
      outcome:
        life !== 'conscious'
          ? 'defeat'
          : activeHostiles.length > 0 && activeHostiles.every(row => this.life(row) === 'dead')
            ? 'victory'
            : 'ongoing',
      actor: this.publicActor(actor, this.state!),
      targets: this.rules!.actors.filter(
        rule => rule.side === 'hostile' && this.binding(rule.id).entity.map === this.map,
      ).map(rule => {
        const reason = this.attackReason('0', rule.id)
        return { id: rule.id, label: rule.label, attackable: reason === null, ...(reason ? { reason } : {}) }
      }),
    }
  }
  snapshot(): CombatState | null {
    this.validateCurrent()
    return this.state ? clone(this.state) : null
  }
  checkpointEncounters(snapshot: unknown): readonly string[] {
    if (!this.supported) {
      if (snapshot !== null) throw failure()
      return []
    }
    if (
      !record(snapshot) ||
      !Array.isArray(snapshot.completedEncounterIds) ||
      snapshot.completedEncounterIds.length > this.rules!.encounters.length
    )
      throw failure()
    const seen = new Set<string>()
    for (const id of snapshot.completedEncounterIds) {
      if (typeof id !== 'string' || seen.has(id) || !Object.hasOwn(this.encounterRewards, id)) throw failure()
      seen.add(id)
    }
    return [...seen]
  }
  private checkedState(
    raw: unknown,
    clockMs: number,
    candidate?: ProgressionState | null,
    positions?: ReadonlyMap<string, Position>,
    candidateMaps?: ReadonlyMap<string, AuthorityMap>,
    context?: ResourceContext,
  ): CombatState {
    if (
      !exactKeys(raw, ['version', 'clockMs', 'rngState', 'nextActionId', 'actors', 'completedEncounterIds']) ||
      raw.version !== 2 ||
      raw.clockMs !== clockMs ||
      !clock(raw.clockMs) ||
      !uint(raw.rngState, 1) ||
      !integer(raw.nextActionId) ||
      raw.nextActionId < 1 ||
      !Array.isArray(raw.actors) ||
      raw.actors.length !== this.bound.size
    )
      throw failure()
    const seen = new Set<string>(),
      actionIds = new Set<number>(),
      actors: CombatActorState[] = []
    for (const row of raw.actors) {
      const hasHit = record(row) && Object.hasOwn(row, 'lastHostileHit')
      if (
        !exactKeys(row, hasHit ? [...actorStateKeys, 'lastHostileHit'] : actorStateKeys) ||
        typeof row.id !== 'string' ||
        !this.bound.has(row.id) ||
        seen.has(row.id) ||
        !clock(row.stunUntilMs) ||
        !clock(row.knockdownUntilMs) ||
        !clock(row.hitUntilMs) ||
        row.stunUntilMs > clockMs + this.rules!.criticalEffects.stunDurationMs ||
        row.knockdownUntilMs > clockMs + this.rules!.criticalEffects.knockdownDurationMs ||
        row.hitUntilMs > clockMs + COMBAT_HIT_REACTION_MS ||
        [row.stunUntilMs, row.knockdownUntilMs, row.hitUntilMs].some(value => value !== 0 && value <= clockMs)
      )
        throw failure()
      let action: CombatAction | null = null
      if (row.action !== null) {
        const value = row.action
        if (
          !exactKeys(value, ['id', 'targetId', 'startedAtMs', 'impactAtMs', 'endsAtMs', 'resolved']) ||
          !integer(value.id) ||
          value.id < 1 ||
          value.id >= raw.nextActionId ||
          actionIds.has(value.id) ||
          typeof value.targetId !== 'string' ||
          value.targetId === row.id ||
          !this.bound.has(value.targetId) ||
          this.binding(value.targetId).rule.side === this.binding(row.id).rule.side ||
          !clock(value.startedAtMs) ||
          !clock(value.impactAtMs) ||
          !clock(value.endsAtMs) ||
          value.startedAtMs > clockMs ||
          value.impactAtMs < value.startedAtMs ||
          value.endsAtMs <= value.impactAtMs ||
          value.endsAtMs <= clockMs ||
          typeof value.resolved !== 'boolean' ||
          (value.resolved ? value.impactAtMs > clockMs : value.impactAtMs < clockMs)
        )
          throw failure()
        const duration = value.endsAtMs - value.startedAtMs,
          impact = value.impactAtMs - value.startedAtMs
        const declaredCadence = this.rules!.animations.some(animation => {
          const frameMs = duration / animation.frameCount
          return (
            Number.isInteger(frameMs) &&
            frameMs >= 240 &&
            frameMs <= 6400 &&
            frameMs % 8 === 0 &&
            impact === animation.actionFrame * frameMs
          )
        })
        if (!declaredCadence)
          throw failure('COMBAT_UNAVAILABLE', 'Saved attack timing does not match any declared animation cadence')
        actionIds.add(value.id)
        action = {
          id: value.id,
          targetId: value.targetId,
          startedAtMs: value.startedAtMs,
          impactAtMs: value.impactAtMs,
          endsAtMs: value.endsAtMs,
          resolved: value.resolved,
        }
        if (positions) {
          const from = positions.get(row.id),
            target = positions.get(action.targetId)
          const sourceMap = candidateMaps?.get(row.id) ?? this.binding(row.id).entity.map,
            targetMap = candidateMaps?.get(action.targetId) ?? this.binding(action.targetId).entity.map
          if (
            !from ||
            !target ||
            !from.every(integer) ||
            !target.every(integer) ||
            [...from, ...target].some(value => value < 0) ||
            from[0] >= sourceMap.width * 64 ||
            target[0] >= targetMap.width * 64 ||
            from[1] >= sourceMap.height * 64 ||
            target[1] >= targetMap.height * 64 ||
            !sameAuthorityWorld(this.bindingMap, sourceMap) ||
            !sameAuthorityWorld(this.bindingMap, targetMap)
          )
            throw failure('COMBAT_UNAVAILABLE', 'Saved attack actors have invalid positions')
        }
      }
      const actor: CombatActorState = {
        id: row.id,
        stunUntilMs: row.stunUntilMs,
        knockdownUntilMs: row.knockdownUntilMs,
        hitUntilMs: row.hitUntilMs,
        action,
      }
      if (hasHit) {
        const hit = row.lastHostileHit
        if (
          !exactKeys(hit, ['attackerId', 'atMs']) ||
          typeof hit.attackerId !== 'string' ||
          !this.bound.has(hit.attackerId) ||
          this.binding(hit.attackerId).rule.side === this.binding(actor.id).rule.side ||
          !clock(hit.atMs) ||
          hit.atMs > clockMs
        ) {
          throw failure('COMBAT_UNAVAILABLE', 'Invalid saved hostile impact')
        }
        actor.lastHostileHit = { attackerId: hit.attackerId, atMs: hit.atMs }
      }
      const life = this.life(actor, candidate, false, context)
      if (
        (life !== 'conscious' && (action || actor.stunUntilMs || actor.knockdownUntilMs || actor.hitUntilMs)) ||
        (action && this.hasActionBlockingReaction(actor, clockMs))
      )
        throw failure()
      seen.add(row.id)
      actors.push(actor)
    }
    const completedEncounterIds = [...this.checkpointEncounters(raw)]
    for (const encounter of this.rules!.encounters) {
      const dead = encounter.hostileIds.every(
        id => this.life(actors.find(actor => actor.id === id)!, candidate, false, context) === 'dead',
      )
      if (completedEncounterIds.includes(encounter.id) !== dead)
        throw failure('COMBAT_UNAVAILABLE', 'Encounter completion does not agree with the saved combat actors')
    }
    return {
      version: 2,
      clockMs,
      rngState: raw.rngState,
      nextActionId: raw.nextActionId,
      actors: this.rules!.actors.map(rule => actors.find(actor => actor.id === rule.id)!),
      completedEncounterIds,
    }
  }
  prepareRestore(
    snapshot: unknown,
    clockMs: number,
    positions?: ReadonlyMap<string, Position>,
    characterCandidate?: ProgressionState | null,
    candidateMaps?: ReadonlyMap<string, AuthorityMap>,
    resourceCandidate?: PreparedAuthorityResources,
  ): CombatRestore {
    this.validateBindings()
    if (!this.supported) {
      if (snapshot !== null) throw failure()
      if (resourceCandidate)
        for (const row of this.resources.publicView().actors)
          this.resources.readingForPrepared(row.id, resourceCandidate)
      return {
        ...emptyTransaction(),
        completedEncounterIds: [],
        lifeById: resourceCandidate?.lifeById ?? Object.freeze({}),
      }
    }
    const candidate = this.checkedState(
      snapshot,
      clockMs,
      characterCandidate,
      positions,
      candidateMaps,
      resourceCandidate ? { prepared: resourceCandidate } : undefined,
    )
    return {
      ...this.transaction(candidate, [], true, characterCandidate, undefined, resourceCandidate),
      completedEncounterIds: [...candidate.completedEncounterIds],
      lifeById: Object.freeze(
        Object.fromEntries(
          candidate.actors.map(actor => [
            actor.id,
            this.life(
              actor,
              characterCandidate,
              false,
              resourceCandidate ? { prepared: resourceCandidate } : undefined,
            ),
          ]),
        ),
      ),
    }
  }
  clear(): void {
    this.pendingResources.clear()
    if (this.ownsResources) this.resources.clear()
    this.disposed = true
    this.state = null
    this.bound.clear()
  }
}
