import { creationTraits, deriveCreatedStats, type CreationTraits } from '../../shared/character/CharacterCreation'
import { deriveNeutralStats, type Attributes } from '../../shared/character/NeutralStats'
import { armorClassDifficulty, criticalHitChance, criticalMissChance, dodgeEffectiveness, meleeDamageRange, meleeEffectiveness, meleeFrameDurationMs,
  resistedDamage, FATIGUE_RECOVERY_INTERVAL_MS, COMBAT_WEAPONS, type CombatAction, type CombatActorRule, type CombatActorState, type CombatLife,
  type CombatRules, type CombatState, type CombatPublicView, type CombatPublicActor, type CombatPrivateView } from '../../shared/combat/Combat'
import type { EquipmentWeaponDefinition } from '../../shared/equipment/Equipment'
import { exactKeys, integer, near, position, record, type ActorEntity, type AuthorityEntity, type AuthorityMap, type OwnWrite, type Position, type Transaction } from './AuthorityTypes'
import { prepareOwnWrites } from './InventoryOwnership'
import type CharacterProgression from './CharacterProgression'
import type { ProgressionState } from './CharacterProgression'
import type AuthorityEquipment from './AuthorityEquipment'
import { authorityEntities, activeAuthorityMap, sameAuthorityWorld, authorityMapId } from './AuthorityWorldScope'

export interface CombatDependencies { canAttackActor(id: string): boolean; rewardWrites(encounterIds: readonly string[]): OwnWrite[] }
export interface CombatRestore extends Transaction { completedEncounterIds: readonly string[]; lifeById: Readonly<Record<string, CombatLife>> }
interface BoundActor { entity: AuthorityEntity; rule: CombatActorRule; critter: AuthorityEntity['critter']; prototype: number; previousLife: PropertyDescriptor | undefined }
interface Fighter {
  attributes: Attributes; level: number; armorClass: number; weapon?: EquipmentWeaponDefinition; strengthPenalty: number
  maxHealth: number; maxFatigue: number; damageBonus: number; speed: number; healRate: number; traits?: CreationTraits
}
const failure = (code = 'COMBAT_UNAVAILABLE', message = 'Combat state could not be safely verified') => Object.assign(new Error(message), { code })
const emptyTransaction = (): Transaction => ({ apply() {}, rollback() {} })
const uint = (value: unknown, minimum = 0): value is number => integer(value) && value >= minimum && value <= 0xffffffff
const clock = (value: unknown): value is number => integer(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER - 100000000
const clone = (state: CombatState): CombatState => ({ ...state, actors: state.actors.map(actor => ({ ...actor, action: actor.action ? { ...actor.action } : null })), completedEncounterIds: [...state.completedEncounterIds] })
const freeze = (state: CombatState): CombatState => Object.freeze({ ...state, actors: Object.freeze(state.actors.map(actor => Object.freeze({ ...actor,
  action: actor.action ? Object.freeze({ ...actor.action }) : null }))), completedEncounterIds: Object.freeze([...state.completedEncounterIds]) }) as unknown as CombatState
/** Session-owned deterministic RNG. Its seed/state/order are checkpointed; this
 * modern stream does not claim byte-for-byte original global RNG compatibility. */
function roll(state: CombatState, minimum: number, maximum: number): number {
  const count = maximum - minimum + 1, limit = 0x100000000 - (0x100000000 % count)
  let value: number
  do { let next = state.rngState; next ^= next << 13; next ^= next >>> 17; next ^= next << 5; value = next >>> 0; state.rngState = value } while (value >= limit)
  return minimum + value % count
}
function actorState(id: string): CombatActorState {
  return { id, healthDamage: 0, fatigueDamage: 0, fatigueRecoveryAtMs: null, stunUntilMs: 0, knockdownUntilMs: 0, hitUntilMs: 0, action: null }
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
  private get map(): AuthorityMap { return activeAuthorityMap(this.bindingMap) }
  constructor(private readonly bindingMap: AuthorityMap, private readonly player: ActorEntity, private readonly progression: CharacterProgression,
    private readonly equipment: AuthorityEquipment, private readonly rules: CombatRules | null, private readonly dependencies: CombatDependencies) {
    this.encounterRewards = Object.freeze(Object.fromEntries((rules?.encounters ?? []).map(encounter => [encounter.id, encounter.experiencePoints])))
    const optedIn = authorityEntities(this.bindingMap).filter(entity => entity.critter?.combatSupported === true)
    this.supported = !!rules && player.critter?.combatSupported === true
    if (!rules && optedIn.length) throw failure('COMBAT_UNAVAILABLE', 'Authored combat requires its rules catalog')
    if (!this.supported) { if (optedIn.length) throw failure('COMBAT_UNAVAILABLE', 'Combat NPCs require the explicitly authored combat player'); return }
    if (player.id !== '0' || player.sourcePath !== rules!.actorId || player.base.type !== 'Pc' || progression.actor !== player || !progression.supported || !equipment.supported) throw failure()
    for (const rule of rules!.actors) {
      const entity = rule.side === 'player' ? player : authorityEntities(this.bindingMap).find(value => value.sourcePath === rule.id)
      if (!entity || this.bound.has(rule.id) || !sameAuthorityWorld(this.bindingMap, entity.map) || this.bindingMap.entityManager.entities.get(entity.id) !== entity || entity.critter?.combatSupported !== true ||
        entity.base.type !== (rule.side === 'player' ? 'Pc' : 'Npc') || entity.base.flags.hasAny(['Destroyed', 'Inventory']) || (entity.scriptOff ?? entity.base.flags.has('Off')) ||
        (rule.side === 'hostile' && authorityEntities(this.bindingMap).filter(value => value.sourcePath === rule.id).length !== 1)) throw failure('COMBAT_UNAVAILABLE', 'Combat actor is absent, duplicated or not an explicitly authored critter')
      const previousLife = Object.getOwnPropertyDescriptor(entity, 'combatLife')
      if (previousLife || !Object.isExtensible(entity)) throw failure('COMBAT_UNAVAILABLE', 'Combat life must belong to this session')
      this.bound.set(rule.id, { entity, rule, critter: entity.critter, prototype: entity.base.prototype, previousLife })
    }
    if (optedIn.length !== this.bound.size) throw failure('COMBAT_UNAVAILABLE', 'Every opted-in combat actor requires a declaration')
    this.progression.validateCurrent(); this.equipment.validateCurrent()
    this.state = freeze({ version: 1, clockMs: 0, rngState: rules!.seed || 0x6d2b79f5, nextActionId: 1, actors: rules!.actors.map(rule => actorState(rule.id)), completedEncounterIds: [] })
    for (const [id, bound] of this.bound) Object.defineProperty(bound.entity, 'combatLife', { value: 'conscious', writable: true, enumerable: true, configurable: true })
    this.validateCurrent()
  }
  get completedEncounterIds(): readonly string[] { return this.state ? [...this.state.completedEncounterIds] : [] }
  private binding(id: string): BoundActor { const bound = this.bound.get(id); if (!bound) throw failure('UNKNOWN_COMBAT_ACTOR', 'This actor does not participate in the authored encounter'); return bound }
  private fighter(id: string, candidate?: ProgressionState | null, pure = false): Fighter {
    const bound = this.binding(id), rule = bound.rule
    const character = rule.side === 'player' ? candidate === undefined ? pure ? this.progression.combatStats() : this.progression.validateCurrent() : candidate : null
    const attributes = rule.side === 'player' ? character?.attributes : rule.attributes
    const level = rule.side === 'player' ? character?.level : rule.level
    if (!attributes || level === undefined) throw failure()
    const derived = character?.creation ? deriveCreatedStats(attributes, level) : deriveNeutralStats(attributes, level)
    const traits = character?.creation ? creationTraits(character.creation.race, character.creation.gender, attributes) : undefined
    if (rule.side === 'player') {
      if (pure) return { ...derived, attributes, level, armorClass: 0, strengthPenalty: 0, traits }
      const equipment = this.equipment.view()
      if (!equipment.supported) throw failure()
      return { ...derived, attributes, level, traits, armorClass: equipment.armorClass, weapon: equipment.combatMode ? equipment.weapon : undefined,
        strengthPenalty: equipment.combatMode ? equipment.weapon?.strengthPenalty ?? 0 : 0 }
    }
    const effectiveMin = rule.weapon ? rule.weapon.minStrength + (!rule.weapon.fixedHandedness && !rule.weapon.twoHanded ? -2 : 0) : 0
    return { ...derived, attributes, level, armorClass: rule.armorClass!, weapon: rule.weapon, strengthPenalty: 5 * Math.max(0, effectiveMin - attributes.strength) }
  }
  private life(actor: CombatActorState, candidate?: ProgressionState | null, _pure = false): CombatLife {
    // Life depends only on the trusted character build, never on equipment.
    const stats = this.fighter(actor.id, candidate, true)
    return stats.maxHealth - actor.healthDamage <= 0 ? 'dead' : stats.maxFatigue - actor.fatigueDamage <= 0 ? 'unconscious' : 'conscious'
  }
  private active(actor: CombatActorState, at: number, candidate?: ProgressionState | null): boolean {
    return this.life(actor, candidate) === 'conscious' && actor.stunUntilMs <= at && actor.knockdownUntilMs <= at
  }
  private present(id: string): boolean {
    const entity = this.binding(id).entity
    return sameAuthorityWorld(this.bindingMap, entity.map) && this.bindingMap.entityManager.entities.get(entity.id) === entity && !entity.base.flags.hasAny(['Destroyed', 'Inventory']) && !(entity.scriptOff ?? entity.base.flags.has('Off'))
  }
  private validateBindings(): void {
    if (this.disposed) throw failure('COMBAT_UNAVAILABLE', 'Combat session has ended')
    if (!this.supported) { if (this.state !== null) throw failure(); return }
    for (const [id, bound] of this.bound) {
      if (!sameAuthorityWorld(this.bindingMap, bound.entity.map) || this.map.entityManager.entities.get(bound.entity.id) !== bound.entity || bound.entity.critter !== bound.critter || bound.critter?.combatSupported !== true ||
        bound.entity.base.prototype !== bound.prototype || (id === '0' ? bound.entity !== this.player || bound.entity.id !== '0' || bound.entity.sourcePath !== this.rules!.actorId || bound.entity.base.type !== 'Pc'
          : bound.entity.sourcePath !== id || bound.entity.base.type !== 'Npc')) throw failure('COMBAT_UNAVAILABLE', 'Combat content changed after binding')
    }
  }
  validateCurrent(): void {
    this.validateBindings()
    if (!this.supported) return
    this.progression.validateCurrent(); this.equipment.validateCurrent()
    this.checkedState(this.state, this.state!.clockMs)
    for (const row of this.state!.actors) if (this.binding(row.id).entity.combatLife !== this.life(row)) throw failure('COMBAT_UNAVAILABLE', 'Instance combat life changed outside its ledger')
  }
  private requireSupported(): void { this.validateCurrent(); if (!this.supported) throw failure('COMBAT_UNAVAILABLE', 'Combat is not supported for this world') }
  has(id: string): boolean { return !this.disposed && this.supported && this.bound.has(id) }
  isConscious(id: string): boolean { return this.has(id) && !!this.state && this.life(this.state.actors.find(actor => actor.id === id)!, undefined, true) === 'conscious' }
  canAct(id: string): boolean { return !this.disposed && (!this.supported || !this.bound.has(id) || (!!this.state && this.present(id) && this.active(this.state.actors.find(actor => actor.id === id)!, this.state.clockMs))) }
  alive(id: string): boolean { return !this.disposed && (!this.supported || !this.bound.has(id) || this.life(this.state!.actors.find(actor => actor.id === id)!, undefined, true) !== 'dead') }
  isBusy(id: string): boolean { return !this.disposed && !!this.state?.actors.find(actor => actor.id === id)?.action }
  private attackReason(actorId: string, targetId: string, state = this.state!): string | null {
    const actor = state.actors.find(value => value.id === actorId), target = state.actors.find(value => value.id === targetId)
    if (!actor || !target || actorId === targetId || this.binding(actorId).rule.side === this.binding(targetId).rule.side) return 'Choose a hostile combat actor.'
    if (!this.present(actorId) || !this.present(targetId) || this.binding(actorId).entity.map !== this.binding(targetId).entity.map) return 'This actor is unavailable on the current map.'
    if (!this.active(actor, state.clockMs)) return 'This actor cannot act.'
    if (actor.action) return 'Finish the current attack first.'
    if (this.life(target) === 'dead') return 'This target is dead.'
    if (!near(position(this.binding(actorId).entity), position(this.binding(targetId).entity)) || position(this.binding(actorId).entity).every((value, index) => value === position(this.binding(targetId).entity)[index])) return 'Move next to the target.'
    if (!this.dependencies.canAttackActor(actorId)) return 'Finish moving or the current interaction first.'
    return null
  }
  private transaction(candidate: CombatState, rewardIds: readonly string[] = [], restore = false, characterCandidate?: ProgressionState | null): Transaction {
    const before = this.state, beforeEpoch = this.epoch, nextEpoch = restore ? beforeEpoch + 1 : beforeEpoch
    const writes: OwnWrite[] = rewardIds.length ? this.dependencies.rewardWrites(rewardIds) : []
    const rewardedCharacter = rewardIds.length ? { ...this.progression.validateCurrent()! } : undefined
    if (rewardedCharacter) for (const [, key, value] of writes) {
      if (key === 'level') rewardedCharacter.level = value as number
      if (key === 'attributes') rewardedCharacter.attributes = value as Attributes
    }
    writes.push([this, 'state', freeze(candidate)], [this, 'epoch', nextEpoch])
    for (const row of candidate.actors) writes.push([this.binding(row.id).entity, 'combatLife', this.life(row, characterCandidate ?? rewardedCharacter)])
    const expectedPositions = restore ? null : JSON.stringify([...this.bound].map(([id, bound]) => [id, authorityMapId(bound.entity.map), position(bound.entity)]))
    const expectedFighters = restore ? null : JSON.stringify([...this.bound.keys()].map(id => this.fighter(id)))
    const committed = writes.find(([object, key]) => object === this && key === 'state')![2]
    const write = prepareOwnWrites(writes); let applied = false
    return { apply: () => {
      if (applied || this.state !== before || this.epoch !== beforeEpoch) throw failure('COMBAT_UNAVAILABLE', 'Prepared combat state became stale')
      if (restore) this.validateBindings(); else {
        this.validateCurrent()
        if (JSON.stringify([...this.bound].map(([id, bound]) => [id, authorityMapId(bound.entity.map), position(bound.entity)])) !== expectedPositions ||
          JSON.stringify([...this.bound.keys()].map(id => this.fighter(id))) !== expectedFighters) throw failure('COMBAT_UNAVAILABLE', 'Prepared combat inputs became stale')
      }
      write.apply(); applied = true
    }, rollback: () => { if (applied) {
      if (this.state !== committed) throw failure('COMBAT_UNAVAILABLE', 'Cannot roll back combat after another transaction')
      write.rollback(); applied = false
    } } }
  }
  attack(actorId: string, targetId: string): Transaction {
    this.requireSupported(); this.binding(actorId); this.binding(targetId)
    const reason = this.attackReason(actorId, targetId)
    if (reason) throw failure('ATTACK_UNAVAILABLE', reason)
    const candidate = clone(this.state!), actor = candidate.actors.find(value => value.id === actorId)!, fighter = this.fighter(actorId)
    const subtype = fighter.weapon?.subtype ?? 'Unarmed', animation = this.rules!.animations.find(value => value.weapon === subtype)
    if (!animation || !(COMBAT_WEAPONS as readonly string[]).includes(subtype)) throw failure('UNSUPPORTED_COMBAT_WEAPON', 'No reviewed attack animation is declared for this weapon')
    if (candidate.nextActionId >= Number.MAX_SAFE_INTEGER) throw failure()
    const frameMs = meleeFrameDurationMs(subtype, fighter.speed, fighter.weapon?.speedFactor ?? 10)
    actor.action = { id: candidate.nextActionId++, targetId, startedAtMs: candidate.clockMs, impactAtMs: candidate.clockMs + animation.actionFrame * frameMs,
      endsAtMs: candidate.clockMs + animation.frameCount * frameMs, resolved: false }
    if (!clock(actor.action.endsAtMs)) throw failure()
    return this.transaction(candidate)
  }
  cancel(actorId: string): Transaction {
    this.requireSupported(); const actor = this.state!.actors.find(value => value.id === actorId)
    if (!actor?.action || actor.action.resolved || actor.action.impactAtMs <= this.state!.clockMs) throw failure('CANNOT_CANCEL_ATTACK', 'Only a pending attack can be canceled before impact')
    const candidate = clone(this.state!); candidate.actors.find(value => value.id === actorId)!.action = null
    return this.transaction(candidate)
  }
  private fatigueDamage(state: CombatState, actor: CombatActorState, amount: number, at: number): void {
    actor.fatigueDamage = Math.min(100000000, Math.max(0, actor.fatigueDamage + amount))
    if (actor.fatigueDamage > 0 && actor.fatigueRecoveryAtMs === null) actor.fatigueRecoveryAtMs = at + FATIGUE_RECOVERY_INTERVAL_MS
    if (!actor.fatigueDamage) actor.fatigueRecoveryAtMs = null
    if (this.life(actor) !== 'conscious') actor.action = null
  }
  private criticalEffects(state: CombatState, attacker: CombatActorState, target: CombatActorState, attackerStats: Fighter, targetStats: Fighter, at: number): number {
    const effects = this.rules!.criticalEffects, crushing = !attackerStats.weapon || ['Mace', 'Staff'].includes(attackerStats.weapon.subtype)
    let bonus = 0, changed = false
    const npcAttacksPlayer = this.binding(attacker.id).rule.side === 'hostile' && this.binding(target.id).rule.side === 'player'
    if (!npcAttacksPlayer) for (const row of effects.damage) { if (roll(state, 1, 100) <= row.chance) { bonus = row.percent; changed = true; break } }
    // These durations/outcome probabilities are owned rules, not a claim to
    // original injury animation durations or omitted retail critical branches.
    const stunChance = Math.min(100, effects.stunChance + (crushing ? 10 : 0))
    if (roll(state, 1, 100) <= stunChance && roll(state, 1, 20) > targetStats.attributes.constitution - 5) {
      target.stunUntilMs = Math.max(target.stunUntilMs, at + effects.stunDurationMs); target.action = null; changed = true
      if (this.binding(target.id).rule.side !== 'player' && roll(state, 1, 100) < effects.knockoutChance && roll(state, 1, 20) > targetStats.attributes.constitution - 5) {
        this.fatigueDamage(state, target, Math.max(0, targetStats.maxFatigue - target.fatigueDamage) + roll(state, 10, 20), at)
      }
    }
    if (roll(state, 1, 100) <= Math.min(100, effects.knockdownChance + (crushing ? 5 : 0))) {
      target.knockdownUntilMs = Math.max(target.knockdownUntilMs, at + effects.knockdownDurationMs); target.action = null; changed = true
    }
    return changed ? bonus : 50
  }
  private resolve(state: CombatState, actor: CombatActorState, at: number): void {
    const action = actor.action!
    action.resolved = true
    const target = state.actors.find(value => value.id === action.targetId)!
    if (!this.present(actor.id) || !this.present(target.id) || this.binding(actor.id).entity.map !== this.binding(target.id).entity.map || !this.active(actor, at) || !this.dependencies.canAttackActor(actor.id) || this.life(target) === 'dead' ||
      !near(position(this.binding(actor.id).entity), position(this.binding(target.id).entity))) return
    const attacker = this.fighter(actor.id), defender = this.fighter(target.id), rule = this.binding(actor.id).rule
    const traits = attacker.traits
    const effectiveness = meleeEffectiveness(Math.max(0, Math.min(20, rule.meleeSkill + (traits?.skills.melee ?? 0))), attacker.attributes.dexterity, attacker.attributes.intelligence)
    const difficulty = armorClassDifficulty(effectiveness, defender.armorClass) + attacker.strengthPenalty - (this.life(target) === 'unconscious' ? 50
      : target.stunUntilMs > at || target.knockdownUntilMs > at ? 30 : 0)
    let hit = roll(state, 1, 100) + difficulty <= effectiveness, critical = roll(state, 1, 100) <= (hit ? criticalHitChance(effectiveness) + (traits?.criticalHitChance ?? 0) : criticalMissChance(effectiveness))
    if (hit && this.active(target, at)) {
      const targetRule = this.binding(target.id).rule
      const targetTraits = defender.traits
      const dodge = roll(state, 1, 100) <= dodgeEffectiveness(Math.max(0, Math.min(20, targetRule.dodgeSkill + (targetTraits?.skills.dodge ?? 0))), defender.attributes.dexterity, defender.attributes.intelligence)
      // Original skill invocations consume the separate critical roll even for
      // untrained Dodge; training-based critical counterattacks are unsupported.
      roll(state, 1, 100)
      if (dodge) { hit = false; critical = false }
    }
    let victim = target, victimStats = defender
    if (!hit) {
      if (!critical) return
      // Original critical misses always retarget self; half additionally enter
      // the critical-hit effect pipeline. Owned profiles omit item destruction.
      victim = actor; victimStats = attacker; hit = true; critical = roll(state, 1, 100) <= 50
    }
    const bonus = critical ? this.criticalEffects(state, actor, victim, attacker, victimStats, at) : 0
    const normal = meleeDamageRange(attacker.weapon?.damage ?? [1, 5], attacker.damageBonus, !attacker.weapon)
    const fatigue = meleeDamageRange(attacker.weapon?.fatigue ?? [1, 5], attacker.damageBonus, !attacker.weapon)
    const victimRule = this.binding(victim.id).rule
    const resistance = Math.min(95, victimRule.normalResistance + (victimStats.traits?.normalResistance ?? 0))
    let damage = resistedDamage(roll(state, normal[0], normal[1]), resistance)
    damage += Math.trunc(damage * bonus / 100)
    victim.healthDamage = Math.min(100000000, victim.healthDamage + damage)
    this.fatigueDamage(state, victim, resistedDamage(roll(state, fatigue[0], fatigue[1]), resistance, true), at)
    victim.hitUntilMs = at + 1600
    if (this.life(victim) !== 'conscious') { victim.action = null; victim.stunUntilMs = 0; victim.knockdownUntilMs = 0; victim.hitUntilMs = 0 }
    if (this.life(victim) === 'dead') victim.fatigueRecoveryAtMs = null
  }
  tick(clockMs: number): { changed: boolean; transaction: Transaction } {
    this.validateCurrent()
    if (!this.supported) return { changed: false, transaction: emptyTransaction() }
    if (!clock(clockMs) || clockMs < this.state!.clockMs) throw failure('INVALID_COMBAT_CLOCK', 'Combat clock must advance monotonically')
    const candidate = clone(this.state!), beforePublic = JSON.stringify(this.publicView())
    let steps = 0
    while (true) {
      const times = candidate.actors.flatMap(actor => [actor.action ? actor.action.resolved ? actor.action.endsAtMs : actor.action.impactAtMs : null,
        actor.fatigueRecoveryAtMs, actor.stunUntilMs || null, actor.knockdownUntilMs || null, actor.hitUntilMs || null]).filter((value): value is number => value !== null && value <= clockMs)
      if (!times.length) break
      if (++steps > 100000) throw failure('COMBAT_EXECUTION_LIMIT', 'Combat clock advance exceeds the deterministic event limit')
      const at = Math.min(...times); candidate.clockMs = at
      // Same-time attacks resolve in action-ID order, independent of map order.
      const attacks = candidate.actors.filter(actor => actor.action && !actor.action.resolved && actor.action.impactAtMs === at).sort((a, b) => a.action!.id - b.action!.id)
      for (const actor of attacks) if (actor.action && !actor.action.resolved) this.resolve(candidate, actor, at)
      for (const actor of candidate.actors) {
        if (actor.action?.resolved && actor.action.endsAtMs <= at) actor.action = null
        if (actor.stunUntilMs && actor.stunUntilMs <= at) actor.stunUntilMs = 0
        if (actor.knockdownUntilMs && actor.knockdownUntilMs <= at) actor.knockdownUntilMs = 0
        if (actor.hitUntilMs && actor.hitUntilMs <= at) actor.hitUntilMs = 0
        if (actor.fatigueRecoveryAtMs !== null && actor.fatigueRecoveryAtMs <= at) {
          actor.fatigueDamage = Math.max(0, actor.fatigueDamage - this.fighter(actor.id).healRate)
          actor.fatigueRecoveryAtMs = actor.fatigueDamage > 0 && this.life(actor) !== 'dead' ? at + FATIGUE_RECOVERY_INTERVAL_MS : null
        }
      }
    }
    candidate.clockMs = clockMs
    const rewards = this.rules!.encounters.filter(encounter => !candidate.completedEncounterIds.includes(encounter.id) && encounter.hostileIds.every(id => this.life(candidate.actors.find(actor => actor.id === id)!) === 'dead')).map(encounter => encounter.id)
    candidate.completedEncounterIds.push(...rewards)
    // Clock-only progression is saved without invalidating optimistic gameplay
    // revisions. Pose/vitals/action transitions are authoritative mutations.
    const afterPublic = this.project(candidate); afterPublic.clockMs = this.state!.clockMs
    const changed = beforePublic !== JSON.stringify(afterPublic) || rewards.length > 0
    return { changed, transaction: this.transaction(candidate, rewards) }
  }
  private publicActor(actor: CombatActorState, state: CombatState): CombatPublicActor {
    const stats = this.fighter(actor.id, undefined, true), life = this.life(actor, undefined, true)
    return { id: actor.id, life, health: stats.maxHealth - actor.healthDamage, maxHealth: stats.maxHealth, fatigue: stats.maxFatigue - actor.fatigueDamage, maxFatigue: stats.maxFatigue,
      pose: life === 'dead' ? 'Death' : life === 'unconscious' ? 'Unconscious' : actor.action ? 'Attack' : actor.stunUntilMs > state.clockMs || actor.knockdownUntilMs > state.clockMs || actor.hitUntilMs > state.clockMs ? 'Hit' : 'Stand',
      action: actor.action ? { ...actor.action } : null }
  }
  private project(state: CombatState): CombatPublicView { return { epoch: this.epoch, clockMs: state.clockMs, actors: state.actors.filter(actor => actor.id === '0' || this.binding(actor.id).entity.map === this.map).map(actor => this.publicActor(actor, state)) } }
  publicView(): CombatPublicView | undefined { return this.disposed || !this.supported || !this.state ? undefined : this.project(this.state) }
  privateView(): CombatPrivateView {
    this.validateCurrent()
    if (!this.supported) return { supported: false }
    const actor = this.state!.actors.find(value => value.id === '0')!, life = this.life(actor), action = actor.action
    const activeHostiles = this.state!.actors.filter(row => row.id !== '0' && this.binding(row.id).entity.map === this.map)
    return { supported: true, actorId: '0', busy: !!action, canCancel: !!action && !action.resolved && action.impactAtMs > this.state!.clockMs,
      outcome: life !== 'conscious' ? 'defeat' : activeHostiles.length > 0 && activeHostiles.every(row => this.life(row) === 'dead') ? 'victory' : 'ongoing',
      actor: this.publicActor(actor, this.state!), targets: this.rules!.actors.filter(rule => rule.side === 'hostile' && this.binding(rule.id).entity.map === this.map).map(rule => {
        const reason = this.attackReason('0', rule.id)
        return { id: rule.id, label: rule.label, attackable: reason === null, ...(reason ? { reason } : {}) }
      }) }
  }
  snapshot(): CombatState | null { this.validateCurrent(); return this.state ? clone(this.state) : null }
  checkpointEncounters(snapshot: unknown): readonly string[] {
    if (!this.supported) { if (snapshot !== null) throw failure(); return [] }
    if (!record(snapshot) || !Array.isArray(snapshot.completedEncounterIds) || snapshot.completedEncounterIds.length > this.rules!.encounters.length) throw failure()
    const seen = new Set<string>()
    for (const id of snapshot.completedEncounterIds) { if (typeof id !== 'string' || seen.has(id) || !Object.hasOwn(this.encounterRewards, id)) throw failure(); seen.add(id) }
    return [...seen]
  }
  private checkedState(raw: unknown, clockMs: number, candidate?: ProgressionState | null, positions?: ReadonlyMap<string, Position>, candidateMaps?: ReadonlyMap<string, AuthorityMap>): CombatState {
    if (!exactKeys(raw, ['version', 'clockMs', 'rngState', 'nextActionId', 'actors', 'completedEncounterIds']) || raw.version !== 1 || raw.clockMs !== clockMs || !clock(raw.clockMs) || !uint(raw.rngState, 1) ||
      !integer(raw.nextActionId) || raw.nextActionId < 1 || !Array.isArray(raw.actors) || raw.actors.length !== this.bound.size) throw failure()
    const seen = new Set<string>(), actionIds = new Set<number>(), actors: CombatActorState[] = []
    for (const row of raw.actors) {
      if (!exactKeys(row, ['id', 'healthDamage', 'fatigueDamage', 'fatigueRecoveryAtMs', 'stunUntilMs', 'knockdownUntilMs', 'hitUntilMs', 'action']) || typeof row.id !== 'string' || !this.bound.has(row.id) || seen.has(row.id) ||
        !integer(row.healthDamage) || row.healthDamage < 0 || row.healthDamage > 100000000 || !integer(row.fatigueDamage) || row.fatigueDamage < 0 || row.fatigueDamage > 100000000 ||
        !clock(row.stunUntilMs) || !clock(row.knockdownUntilMs) || !clock(row.hitUntilMs) || row.stunUntilMs > clockMs + this.rules!.criticalEffects.stunDurationMs ||
        row.knockdownUntilMs > clockMs + this.rules!.criticalEffects.knockdownDurationMs || row.hitUntilMs > clockMs + 1600 || [row.stunUntilMs, row.knockdownUntilMs, row.hitUntilMs].some(value => value !== 0 && value <= clockMs) ||
        (row.fatigueRecoveryAtMs !== null && (!clock(row.fatigueRecoveryAtMs) || row.fatigueRecoveryAtMs <= clockMs || row.fatigueRecoveryAtMs > clockMs + FATIGUE_RECOVERY_INTERVAL_MS))) throw failure()
      let action: CombatAction | null = null
      if (row.action !== null) {
        const value = row.action
        if (!exactKeys(value, ['id', 'targetId', 'startedAtMs', 'impactAtMs', 'endsAtMs', 'resolved']) || !integer(value.id) || value.id < 1 || value.id >= raw.nextActionId || actionIds.has(value.id) ||
          typeof value.targetId !== 'string' || value.targetId === row.id || !this.bound.has(value.targetId) || this.binding(value.targetId).rule.side === this.binding(row.id).rule.side ||
          !clock(value.startedAtMs) || !clock(value.impactAtMs) || !clock(value.endsAtMs) || value.startedAtMs > clockMs || value.impactAtMs < value.startedAtMs || value.endsAtMs <= value.impactAtMs || value.endsAtMs <= clockMs ||
          typeof value.resolved !== 'boolean' || (value.resolved ? value.impactAtMs > clockMs : value.impactAtMs < clockMs)) throw failure()
        const duration = value.endsAtMs - value.startedAtMs, impact = value.impactAtMs - value.startedAtMs
        const declaredCadence = this.rules!.animations.some(animation => {
          const frameMs = duration / animation.frameCount
          return Number.isInteger(frameMs) && frameMs >= 240 && frameMs <= 6400 && frameMs % 8 === 0 && impact === animation.actionFrame * frameMs
        })
        if (!declaredCadence) throw failure('COMBAT_UNAVAILABLE', 'Saved attack timing does not match any declared animation cadence')
        actionIds.add(value.id); action = { id: value.id, targetId: value.targetId, startedAtMs: value.startedAtMs, impactAtMs: value.impactAtMs, endsAtMs: value.endsAtMs, resolved: value.resolved }
        if (positions) {
          const from = positions.get(row.id), target = positions.get(action.targetId)
          const sourceMap = candidateMaps?.get(row.id) ?? this.binding(row.id).entity.map, targetMap = candidateMaps?.get(action.targetId) ?? this.binding(action.targetId).entity.map
          if (!from || !target || !from.every(integer) || !target.every(integer) || [...from, ...target].some(value => value < 0) || from[0] >= sourceMap.width * 64 || target[0] >= targetMap.width * 64 || from[1] >= sourceMap.height * 64 || target[1] >= targetMap.height * 64 || !sameAuthorityWorld(this.bindingMap, sourceMap) || !sameAuthorityWorld(this.bindingMap, targetMap)) throw failure('COMBAT_UNAVAILABLE', 'Saved attack actors have invalid positions')
        }
      }
      const actor: CombatActorState = { id: row.id, healthDamage: row.healthDamage, fatigueDamage: row.fatigueDamage, fatigueRecoveryAtMs: row.fatigueRecoveryAtMs as number | null,
        stunUntilMs: row.stunUntilMs, knockdownUntilMs: row.knockdownUntilMs, hitUntilMs: row.hitUntilMs, action }
      const life = this.life(actor, candidate)
      if ((life !== 'conscious' && (action || actor.stunUntilMs || actor.knockdownUntilMs || actor.hitUntilMs)) || (action && (actor.stunUntilMs > clockMs || actor.knockdownUntilMs > clockMs)) || (life === 'dead' && actor.fatigueRecoveryAtMs !== null) || (life !== 'dead' && ((actor.fatigueDamage > 0) !== (actor.fatigueRecoveryAtMs !== null)))) throw failure()
      seen.add(row.id); actors.push(actor)
    }
    const completedEncounterIds = [...this.checkpointEncounters(raw)]
    for (const encounter of this.rules!.encounters) {
      const dead = encounter.hostileIds.every(id => this.life(actors.find(actor => actor.id === id)!, candidate) === 'dead')
      if (completedEncounterIds.includes(encounter.id) !== dead) throw failure('COMBAT_UNAVAILABLE', 'Encounter completion does not agree with the saved combat actors')
    }
    return { version: 1, clockMs, rngState: raw.rngState, nextActionId: raw.nextActionId, actors: this.rules!.actors.map(rule => actors.find(actor => actor.id === rule.id)!), completedEncounterIds }
  }
  prepareRestore(snapshot: unknown, clockMs: number, positions?: ReadonlyMap<string, Position>, characterCandidate?: ProgressionState | null, candidateMaps?: ReadonlyMap<string, AuthorityMap>): CombatRestore {
    this.validateBindings()
    if (!this.supported) { if (snapshot !== null) throw failure(); return { ...emptyTransaction(), completedEncounterIds: [], lifeById: Object.freeze({}) } }
    const candidate = this.checkedState(snapshot, clockMs, characterCandidate, positions, candidateMaps)
    return { ...this.transaction(candidate, [], true, characterCandidate), completedEncounterIds: [...candidate.completedEncounterIds],
      lifeById: Object.freeze(Object.fromEntries(candidate.actors.map(actor => [actor.id, this.life(actor, characterCandidate)]))) }
  }
  clear(): void {
    for (const bound of this.bound.values()) {
      if (bound.previousLife) Object.defineProperty(bound.entity, 'combatLife', bound.previousLife)
      else delete bound.entity.combatLife
    }
    this.disposed = true; this.state = null; this.bound.clear()
  }
}
