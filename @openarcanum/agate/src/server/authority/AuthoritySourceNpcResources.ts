// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine, { assertScriptHostEventDispatch } from '../../shared/scripting/ScriptEngine'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import OriginalConversationState from './OriginalConversationState'
import type {
  ScriptTransactionDraft,
  ScriptDamageType,
  ScriptFatigueEvent,
  ScriptRestingEvent,
} from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { AuthorityServer } from './AuthorityServer'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityScripts from './AuthorityScripts'
import type AuthorityResources from './AuthorityResources'
import type OriginalCalendar from './OriginalCalendar'
import type { OriginalGroundSources } from './OriginalGroundSources'
import InventoryOwnership from './InventoryOwnership'
import { readOriginalSourceActorState } from './OriginalSpellActorState'
import { runOriginalTakingDamageHook } from './OriginalTakingDamage'
import { assertOriginalNpcEquipmentContent, type OriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import {
  bindAuthorityResourceOriginalNpcFatigueCoordinator,
  readAuthorityResourceActor,
  readAuthorityResourceOriginalNpcFatigueState,
  readAuthorityResourceSourceNpcHealRate,
  readAuthorityResourceSourceNpcResistanceSource,
  stageAuthorityResourceOriginalNpcHpAbsolute,
  stageAuthorityResourceOriginalNpcFatigueAbsolute,
} from './AuthorityResources'
import {
  applyOriginalDamageResistance,
  effectiveOriginalDamageResistance,
  originalScriptDamageChannels,
  type OriginalDamageChannels,
} from '../../shared/character/OriginalCritterDamage'
import { planOriginalCritterHpHealing } from '../../shared/character/OriginalCritterHpHealing'
import { originalFatigueRecovery } from '../combat/OriginalFatigue'
import { originalRestingRecovery } from '../combat/OriginalResting'

/** Initial Source NPC resources, with a separate opt-in for body impact reactions. */
export interface AuthoritySourceNpcResourceOwners {
  readonly world: AuthorityOriginalSpellWorld
  readonly actor: AuthorityEntity
  readonly metadata: OriginalNpcEquipmentContent
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly calendar: OriginalCalendar
  readonly social: OriginalConversationState
  readonly sources: OriginalGroundSources
  readonly damage: Readonly<{ ownership: InventoryOwnership; playerId: string }> | null
}
type Scope = AuthoritySourceNpcResourceOwners & {
  readonly server: AuthorityServer
  readonly id: string
  readonly path: string
  readonly lease: EntityAllocationLease
}
const apply = Reflect.apply,
  owners = new WeakSet<object>(),
  assertDraft = ScriptEngine.prototype.assertDraft,
  capture = Manager.prototype.captureEntityAllocation,
  leader = OriginalConversationState.prototype.leaderId
const inventoryOwnerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView
let serverRead: typeof import('./AuthorityServer').readAuthoritySourceNpcResourceOwners | undefined
let calendarRead: typeof import('./OriginalCalendar').readOriginalCalendarDateTimeAtElapsed | undefined
let seconds: typeof import('./AuthorityOriginalItemDecay').originalItemDecayGameSeconds | undefined
let stageHit: AuthorityOriginalSpellWorld['stageIndependentNpcHit'] | undefined
function read(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  owner?: unknown,
): AuthoritySourceNpcResourceOwners {
  const fn = (serverRead ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .readAuthoritySourceNpcResourceOwners)
  return fn(server, world, actor, owner)
}
function check(v: unknown, detail: string): asserts v {
  if (!v) throw Object.assign(Error('Source NPC resources: ' + detail), { code: 'UNSUPPORTED_SOURCE_NPC_RESOURCES' })
}
function signed(v: number): number {
  check(Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff, 'native signed32 required')
  return v
}
export default class AuthoritySourceNpcResources {
  #scope: Scope | null
  #ready = false
  #draft: ScriptTransactionDraft | null = null
  #depth = 0
  constructor(server: AuthorityServer, world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) {
    const o = read(server, world, actor),
      r = readAuthorityResourceActor(o.resources, actor)
    check(
      actor.base.type === 'Npc' &&
        r.profile !== 'owned-combat' &&
        r.profile !== 'original-pc64' &&
        r.life === 'conscious' &&
        r.hitPoints <= r.maxHitPoints &&
        r.fatiguePoints <= r.maxFatigue,
      'actual conscious Source NPC with nonnegative injury counters required',
    )
    this.#scope = Object.freeze({
      ...o,
      server,
      id: actor.id,
      path: actor.sourcePath,
      lease: apply(capture, o.manager, [actor]) as EntityAllocationLease,
    })
    owners.add(this)
  }
  initialize(): void {
    const o = this.#scope
    check(o && !this.#ready, 'initialize the actual NPC once')
    bindAuthorityResourceOriginalNpcFatigueCoordinator(o.resources, this, o.actor)
    this.#ready = true
  }
  assertBinding(resources: AuthorityResources, actor: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o && o.resources === resources && o.actor === actor, 'foreign or expired Source NPC resource owner')
    const now = read(o.server, o.world, actor, this)
    for (const key of [
      'world',
      'actor',
      'metadata',
      'manager',
      'map',
      'scripts',
      'resources',
      'calendar',
      'social',
      'sources',
      'damage',
    ] as const)
      check(now[key] === o[key], 'Source NPC resource tuple changed: ' + key)
    check(
      o.lease.isCurrent() && actor.id === o.id && actor.sourcePath === o.path && actor.map === o.map,
      'Source NPC resource allocation expired',
    )
    assertOriginalNpcEquipmentContent(o.metadata, { sources: o.sources, manager: o.manager, map: o.map, actor })
    if (draft) {
      apply(assertDraft, o.scripts.engine, [draft])
      check(this.#draft === draft && this.#depth > 0, 'actual Source NPC resource operation required')
    }
  }
  #operation<T>(draft: ScriptTransactionDraft, body: (o: Scope) => T): T {
    const o = this.#scope
    check(o && this.#ready, 'Source NPC resource owner ended or uninitialized')
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(this.#draft === null || this.#draft === draft, 'Source NPC resources cannot borrow another draft')
      this.#draft = draft
      this.#depth++
      try {
        apply(binding, this, [o.resources, o.actor, draft])
        const value = body(o)
        apply(binding, this, [o.resources, o.actor, draft])
        return value
      } finally {
        if (--this.#depth === 0) this.#draft = null
      }
    })
  }
  #seconds(o: Scope, draft: ScriptTransactionDraft): number {
    const date = (calendarRead ??= (require('./OriginalCalendar') as typeof import('./OriginalCalendar'))
        .readOriginalCalendarDateTimeAtElapsed),
      convert = (seconds ??= (require('./AuthorityOriginalItemDecay') as typeof import('./AuthorityOriginalItemDecay'))
        .originalItemDecayGameSeconds)
    return convert(date(o.calendar, draft.gameClockMs()))
  }
  healHp(id: string | null, amount: number, draft: ScriptTransactionDraft): void {
    this.#operation(draft, o => {
      if (id === null) return
      check(id === o.path || id === o.id, 'actual Source NPC healing target required')
      const before = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft),
        healing = signed(amount)
      if (before.life === 'dead') return
      check(before.life === 'conscious', 'NPC healing needs its actual wake/status owner')
      const plan = planOriginalCritterHpHealing({ damage: before.healthDamage, healing })
      if (plan.writeRequired)
        stageAuthorityResourceOriginalNpcHpAbsolute(
          o.resources,
          this,
          o.actor,
          plan.damageAfter,
          before.healthDamage,
          draft,
        )
    })
  }
  damage(id: string, amount: number, type: ScriptDamageType, draft: ScriptTransactionDraft): void {
    this.#operation(draft, o => {
      check(o.damage && (id === o.path || id === o.id), 'actual independent NPC impact enrollment required')
      check(
        signed(amount) >= 0 && (type === 0 || type === 4),
        'body impacts support nonnegative normal or fatigue damage',
      )
      this.#impact(o, originalScriptDamageChannels(amount, type), null, draft)
    })
  }
  applyMelee(source: AuthorityEntity, normal: number, fatigue: number, draft: ScriptTransactionDraft): boolean {
    return this.#operation(draft, o => {
      check(o.damage && source.id === o.damage.playerId, 'actual controlled PC melee source required')
      check(signed(normal) >= 0 && signed(fatigue) >= 0, 'nonnegative melee damage required')
      return this.#impact(o, [normal, 0, 0, 0, fatigue], source, draft)
    })
  }
  #impact(
    o: Scope,
    input: OriginalDamageChannels,
    source: AuthorityEntity | null,
    draft: ScriptTransactionDraft,
  ): boolean {
    const damage = o.damage
    check(damage && this.#depth === 1, 'NPC body impact cannot damage the same actor recursively')
    if (input[0] === 0 && input[4] === 0) return false

    const allowed = runOriginalTakingDamageHook(o.scripts.engine, draft, () => {
      const binding = draft.attachmentBinding(o.path + '#23') ?? draft.attachmentBinding(o.id + '#23')
      return (
        !binding ||
        draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: binding.id,
          attachmentPoint: 23,
          triggererId: source?.id ?? null,
          attacheeId: o.path,
          extraId: null,
          playerId: damage.playerId,
        })
      )
    })
    if (
      !allowed ||
      draft.objectIsOff(o.path) ||
      (readOriginalSourceActorState(o.resources, o.actor, draft).objectFlags & 0x400001) !== 0
    )
      return false

    const inventory = apply(inventoryOwnerView, damage.ownership, [o.path, draft]) as ReturnType<
      InventoryOwnership['inventoryOwnerView']
    >
    check(
      inventory.entity === o.actor && inventory.entries.length === inventory.inventoryIndex,
      'body impact requires the actual complete NPC inventory',
    )
    let hasWornArmor = false
    for (const { id: itemId } of inventory.entries) {
      const item = apply(itemView, damage.ownership, [itemId, draft]) as ReturnType<InventoryOwnership['itemView']>
      check(
        item?.parent === o.path && !item.destroyed && item.projectedInventory,
        'body impact inventory member changed',
      )
      if (item.entity.base.type === 'Armor' && item.invLocation >= 1000 && item.invLocation <= 1008) hasWornArmor = true
    }
    if (apply(leader, o.social, [o.path, draft]) !== null) {
      if (source) return false
      check(false, 'body impact on a follower requires its party owner')
    }
    // Defender inputs reach inventory through the NPC lifecycle. Resolve them
    // at the armor read so inventory can load resource owners independently.
    const defender = hasWornArmor
      ? (require('./AuthoritySourceDefenderInputs') as typeof import('./AuthoritySourceDefenderInputs'))
      : null
    const armor = defender
      ? defender.withAuthoritySourceDefenderInputs(o.world, o.server, o.actor, draft, defender.readSourceDefenderArmor)
      : []
    const terms = readAuthorityResourceSourceNpcResistanceSource(o.resources, o.actor, 0, draft)
    const resistance = effectiveOriginalDamageResistance({
      resistanceType: 0,
      base: terms.base,
      armor: armor.map(item => item.resistance),
      effects: terms.effects,
    })
    const [health, , , , fatigue] = applyOriginalDamageResistance(input, [resistance, 0, 0, 0, resistance])
    if (health <= 0 && fatigue <= 0) return false
    const before = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
    check(o.actor.map === o.map && before.life === 'conscious', 'body impact requires a conscious loaded actor')
    // Leave impacts that require an additional lifecycle owner unapplied.
    if (source && (health >= before.hitPoints || fatigue >= before.fatiguePoints)) return false
    check(health < before.hitPoints, 'lethal body impacts require the NPC death owner')
    check(fatigue < before.fatiguePoints, 'body impacts that cause unconsciousness require the NPC wake owner')
    if (health > 0)
      stageAuthorityResourceOriginalNpcHpAbsolute(
        o.resources,
        this,
        o.actor,
        before.healthDamage + health,
        before.healthDamage,
        draft,
      )
    if (fatigue > 0)
      stageAuthorityResourceOriginalNpcFatigueAbsolute(
        o.resources,
        this,
        o.actor,
        before.fatigueDamage + fatigue,
        before.fatigueDamage,
        draft,
      )

    const hit = (stageHit ??= (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).default.prototype.stageIndependentNpcHit)
    apply(hit, o.world, [o.actor, this, draft])
    return true
  }
  recoverFatigue(event: Readonly<ScriptFatigueEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'Source NPC resource owner ended')
    assertScriptHostEventDispatch(o.scripts.engine, draft, event)
    this.#operation(draft, o => {
      check(
        event.kind === 'original-fatigue' && event.nativeType === 8 && event.holderId === o.path && event.subtype === 0,
        'actual Source NPC Fatigue8 dispatch required',
      )
      const before = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
      if (before.life === 'dead' || before.fatigueDamage <= 0) return
      check(before.life === 'conscious', 'NPC fatigue recovery needs its actual GetUp/status owner')
      const plan = originalFatigueRecovery(
        before.fatigueDamage,
        readAuthorityResourceSourceNpcHealRate(o.resources, o.actor, draft),
        this.#seconds(o, draft),
        event.scheduledAtSeconds,
      )
      if (plan.writeRequired)
        stageAuthorityResourceOriginalNpcFatigueAbsolute(
          o.resources,
          this,
          o.actor,
          plan.damageAfter,
          before.fatigueDamage,
          draft,
        )
    })
  }
  recoverResting(event: Readonly<ScriptRestingEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'Source NPC resource owner ended')
    assertScriptHostEventDispatch(o.scripts.engine, draft, event)
    this.#operation(draft, o => {
      check(
        event.kind === 'original-resting' && event.nativeType === 7 && event.holderId === o.path,
        'actual Source NPC Resting7 dispatch required',
      )
      let before = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
      if (before.life === 'dead') return
      check(before.life === 'conscious', 'NPC resting needs its actual GetUp/status owner')
      check(
        apply(leader, o.social, [o.path, draft]) === null,
        'NPC resting with a PC leader needs its actual party policy',
      )
      const plan = originalRestingRecovery(
        before.healthDamage,
        before.fatigueDamage,
        readAuthorityResourceSourceNpcHealRate(o.resources, o.actor, draft),
        this.#seconds(o, draft),
        event.scheduledAtSeconds,
      )
      if (plan.writeHp)
        stageAuthorityResourceOriginalNpcHpAbsolute(
          o.resources,
          this,
          o.actor,
          plan.healthDamage,
          before.healthDamage,
          draft,
        )
      before = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
      if (plan.writeFatigue)
        stageAuthorityResourceOriginalNpcFatigueAbsolute(
          o.resources,
          this,
          o.actor,
          plan.fatigueDamage,
          before.fatigueDamage,
          draft,
        )
    })
  }
  dispose(): void {
    if (!this.#scope) return
    check(this.#draft === null, 'finish Source NPC resource work before disposal')
    this.#scope = null
    this.#ready = false
    owners.delete(this)
  }
}
const binding = AuthoritySourceNpcResources.prototype.assertBinding,
  healing = AuthoritySourceNpcResources.prototype.healHp,
  harm = AuthoritySourceNpcResources.prototype.damage
export function isAuthoritySourceNpcResourceCoordinator(owner: unknown): owner is AuthoritySourceNpcResources {
  return !!owner && typeof owner === 'object' && !types.isProxy(owner) && owners.has(owner)
}
export function assertAuthoritySourceNpcResourceCoordinator(
  owner: unknown,
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): void {
  check(isAuthoritySourceNpcResourceCoordinator(owner), 'genuine live Source NPC resource coordinator required')
  apply(binding, owner, [resources, actor, draft])
}
export function healAuthoritySourceNpcResourceHp(
  owner: AuthoritySourceNpcResources,
  id: string | null,
  amount: number,
  draft: ScriptTransactionDraft,
): void {
  check(isAuthoritySourceNpcResourceCoordinator(owner), 'genuine live Source NPC resource coordinator required')
  apply(healing, owner, [id, amount, draft])
}
export function damageAuthoritySourceNpcBody(
  owner: AuthoritySourceNpcResources,
  id: string,
  amount: number,
  type: ScriptDamageType,
  draft: ScriptTransactionDraft,
): void {
  check(isAuthoritySourceNpcResourceCoordinator(owner), 'genuine live Source NPC resource coordinator required')
  apply(harm, owner, [id, amount, type, draft])
}
