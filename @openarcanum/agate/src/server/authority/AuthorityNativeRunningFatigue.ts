// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine, { assertScriptHostEventDispatch } from '../../shared/scripting/ScriptEngine'
import type { ScriptFatigueEvent, ScriptRestingEvent, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { AuthorityServer } from './AuthorityServer'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type { AuthorityOriginalAttackCallback } from './AuthorityOriginalAttackPayload'
import type AuthorityScripts from './AuthorityScripts'
import type OriginalCalendar from './OriginalCalendar'
import type { OriginalGroundSources } from './OriginalGroundSources'
import type { OriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import type AuthorityResources from './AuthorityResources'
import OriginalConversationState from './OriginalConversationState'
import type { OriginalCombatContext } from '../combat/OriginalCombatContext'
import type { OriginalDamagePreparation } from '../combat/OriginalDamagePreparation'
import {
  bindAuthorityResourceOriginalNpcFatigueCoordinator,
  readAuthorityResourceActor,
  readAuthorityResourceOriginalNpcFatigueState,
  readAuthorityResourceSourceNpcHealRate,
  stageAuthorityResourceOriginalNpcFatigueAbsolute,
  stageAuthorityResourceOriginalNpcHpAbsolute,
  stageAuthorityResourceOriginalNpcZeroPoison,
} from './AuthorityResources'
import { originalFatigueRecovery } from '../combat/OriginalFatigue'
import { originalRestingRecovery } from '../combat/OriginalResting'
import { originalNpcHpPercentage } from './OriginalNpcRecovery'
import { originalSourceNpcCombatResourceProfile } from './OriginalSourceNpcCombatProfiles'

export interface AuthorityNativeRunningFatigueOwners {
  readonly world: AuthorityOriginalSpellWorld
  readonly native: AuthorityOriginalAttackNative
  readonly actor: AuthorityEntity
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly calendar: OriginalCalendar
  readonly sources: OriginalGroundSources
  readonly metadata: OriginalNpcEquipmentContent
  readonly social: OriginalConversationState
}
type Scope = AuthorityNativeRunningFatigueOwners & {
  readonly server: AuthorityServer
  readonly path: string
  readonly lease: EntityAllocationLease
}
const owners = new WeakSet<object>(),
  apply = Reflect.apply,
  assertDraft = ScriptEngine.prototype.assertDraft,
  capture = Manager.prototype.captureEntityAllocation,
  actorLeader = OriginalConversationState.prototype.leaderId
let serverRoutes: typeof import('./AuthorityServer') | undefined,
  worldRoutes: typeof import('./AuthorityOriginalSpellWorld') | undefined,
  calendarRoutes: typeof import('./OriginalCalendar') | undefined,
  decayRoutes: typeof import('./AuthorityOriginalItemDecay') | undefined
function fail(detail: string): never {
  throw Object.assign(new Error('Original Native running fatigue: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NATIVE_RUNNING_FATIGUE',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function read(server: AuthorityServer, world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, owner?: unknown) {
  return (serverRoutes ??=
    require('./AuthorityServer') as typeof import('./AuthorityServer')).readAuthorityNativeRunningFatigueOwners(
    server,
    world,
    actor,
    owner,
  )
}
/** Resource coordinator for the moving Native actor. FT has its running/type8
 * entry; HP/Poison require a distinct authenticated self-hit or type7 entry.
 * No defender or PC resource role is borrowed. */
export default class AuthorityNativeRunningFatigue {
  #scope: Scope | null
  #ready = false
  #draft: ScriptTransactionDraft | null = null
  #depth = 0
  #health:
    | Readonly<{
        kind: 'self'
        world: AuthorityOriginalSpellWorld
        native: AuthorityOriginalAttackNative
        token: AuthorityOriginalAttackCallback
        draft: ScriptTransactionDraft
        context: OriginalCombatContext
        prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>
      }>
    | Readonly<{ kind: 'resting'; event: Readonly<ScriptRestingEvent>; draft: ScriptTransactionDraft }>
    | null = null
  constructor(server: AuthorityServer, world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) {
    const o = read(server, world, actor),
      current = readAuthorityResourceActor(o.resources, actor)
    check(
      (o.metadata.actorSource.prototypeId === 17208 || o.metadata.actorSource.prototypeId === 17092) &&
        current.profile === originalSourceNpcCombatResourceProfile(o.metadata.actorSource.prototypeId) &&
        current.life === 'conscious',
      'actual conscious declared Native actor resources required',
    )
    this.#scope = Object.freeze({
      ...o,
      server,
      path: actor.sourcePath,
      lease: apply(capture, o.manager, [actor]) as EntityAllocationLease,
    })
    owners.add(this)
  }
  initialize(): void {
    const o = this.#scope
    check(o && !this.#ready, 'initialize actual Native fatigue owner once')
    bindAuthorityResourceOriginalNpcFatigueCoordinator(o.resources, this, o.actor)
    this.#ready = true
  }
  assertBinding(resources: AuthorityResources, actor: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o && o.resources === resources && o.actor === actor, 'foreign or expired Native fatigue owner')
    const current = read(o.server, o.world, actor, this)
    for (const key of [
      'world',
      'native',
      'actor',
      'manager',
      'map',
      'scripts',
      'resources',
      'calendar',
      'sources',
      'metadata',
      'social',
    ] as const)
      check(current[key] === o[key], 'Native actor resource factory changed: ' + key)
    check(o.lease.isCurrent() && actor.sourcePath === o.path, 'Native fatigue actor allocation changed')
    if (draft) {
      apply(assertDraft, o.scripts.engine, [draft])
      check(this.#draft === draft && this.#depth > 0, 'actual Native fatigue operation required')
    }
  }
  assertHealthBinding(resources: AuthorityResources, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.assertBinding(resources, actor, draft)
    const h = this.#health,
      o = this.#scope
    check(
      o && h && h.draft === draft,
      'Native running-fatigue owner cannot write HP or Poison outside its health operation',
    )
    if (h.kind === 'resting') assertScriptHostEventDispatch(o.scripts.engine, draft, h.event)
    else {
      const claim = (worldRoutes ??=
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')).readAuthorityNativeSelfMeleeDamageClaim(
        h.world,
        h.native,
        this,
        h.token,
        draft,
      )
      check(
        claim.actor === o.actor && claim.context === h.context && claim.prepared === h.prepared,
        'actual Native self-hit health claim changed',
      )
    }
  }
  applySelfMelee(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ): void {
    const claim = (worldRoutes ??=
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')).readAuthorityNativeSelfMeleeDamageClaim(
      world,
      native,
      this,
      token,
      draft,
    )
    this.#operation(draft, o => {
      check(
        world === o.world && native === o.native && claim.actor === o.actor && !this.#health,
        'actual exclusive Native self-hit resource operation required',
      )
      const h = { kind: 'self' as const, world, native, token, draft, context: claim.context, prepared: claim.prepared }
      this.#health = h
      try {
        this.assertHealthBinding(o.resources, o.actor, draft)
        const before = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft),
          total = claim.prepared.totalDamage
        check(
          Number.isInteger(total) && total >= -0x80000000 && total <= 0x7fffffff && before.life === 'conscious',
          'actual conscious self-hit damage required',
        )
        const percentage = total > 0 ? originalNpcHpPercentage(before.hitPoints, before.maxHitPoints) : 0
        if (total > 0) claim.context.damageFlags = (claim.context.damageFlags | 0x200000) >>> 0
        claim.context.totalDamage = total
        stageAuthorityResourceOriginalNpcHpAbsolute(
          o.resources,
          this,
          o.actor,
          Math.max(0, (before.healthDamage + total) | 0),
          before.healthDamage,
          draft,
        )
        let current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
        if (total > 0) {
          const leader = apply(actorLeader, o.social, [o.path, draft])
          if (
            leader !== null &&
            percentage > 19 &&
            originalNpcHpPercentage(current.hitPoints, current.maxHitPoints) < 20
          )
            fail('4AEAB0 self-hit PC leader injury threshold requires its notification owner')
        }
        if ((claim.critterFlags & 0x4000000) === 0) {
          const fatigue = claim.context.damage[4]
          check(
            Number.isInteger(fatigue) && fatigue >= -0x80000000 && fatigue <= 0x7fffffff,
            'native self-hit Fatigue channel required',
          )
          if (fatigue > 0) claim.context.damageFlags = (claim.context.damageFlags | 0x200000) >>> 0
          stageAuthorityResourceOriginalNpcFatigueAbsolute(
            o.resources,
            this,
            o.actor,
            Math.max(0, (current.fatigueDamage + fatigue) | 0),
            current.fatigueDamage,
            draft,
          )
        }
        check(claim.context.damage[1] === 0, 'nonzero self-hit Poison needs its original status owner')
        stageAuthorityResourceOriginalNpcZeroPoison(o.resources, this, o.actor, draft)
        this.assertHealthBinding(o.resources, o.actor, draft)
      } finally {
        this.#health = null
      }
    })
  }
  recoverResting(event: Readonly<ScriptRestingEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'Native actor resources ended')
    assertScriptHostEventDispatch(o.scripts.engine, draft, event)
    this.#operation(draft, o => {
      check(
        event.kind === 'original-resting' && event.nativeType === 7 && event.holderId === o.path && !this.#health,
        'actual Native actor Resting event required',
      )
      this.#health = { kind: 'resting', event, draft }
      try {
        let current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
        if (current.life === 'dead') return
        check(
          current.life === 'conscious' && apply(actorLeader, o.social, [o.path, draft]) === null,
          'Native actor Resting requires its conscious unled branch',
        )
        const calendar = (calendarRoutes ??= require('./OriginalCalendar') as typeof import('./OriginalCalendar')),
          decay = (decayRoutes ??=
            require('./AuthorityOriginalItemDecay') as typeof import('./AuthorityOriginalItemDecay')),
          seconds = decay.originalItemDecayGameSeconds(
            calendar.readOriginalCalendarDateTimeAtElapsed(o.calendar, draft.gameClockMs()),
          ),
          result = originalRestingRecovery(
            current.healthDamage,
            current.fatigueDamage,
            readAuthorityResourceSourceNpcHealRate(o.resources, o.actor, draft),
            seconds,
            event.scheduledAtSeconds,
          )
        if (result.writeHp)
          stageAuthorityResourceOriginalNpcHpAbsolute(
            o.resources,
            this,
            o.actor,
            result.healthDamage,
            current.healthDamage,
            draft,
          )
        current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
        if (result.writeFatigue)
          stageAuthorityResourceOriginalNpcFatigueAbsolute(
            o.resources,
            this,
            o.actor,
            result.fatigueDamage,
            current.fatigueDamage,
            draft,
          )
      } finally {
        this.#health = null
      }
    })
  }
  #operation<T>(draft: ScriptTransactionDraft, body: (o: Scope) => T): T {
    const o = this.#scope
    check(o && this.#ready, 'Native fatigue owner is not live')
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(this.#draft === null || this.#draft === draft, 'Native fatigue cannot borrow another draft')
      this.#draft = draft
      this.#depth++
      try {
        this.assertBinding(o.resources, o.actor, draft)
        const result = body(o)
        this.assertBinding(o.resources, o.actor, draft)
        return result
      } finally {
        this.#depth--
        if (this.#depth === 0) this.#draft = null
      }
    })
  }
  applyRunning(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ): number {
    const claim = (worldRoutes ??=
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')).readAuthorityNativeRunningFatigueClaim(
      world,
      native,
      this,
      token,
      draft,
    )
    return this.#operation(draft, o => {
      check(
        world === o.world && native === o.native && claim.actor === o.actor,
        'running fatigue belongs to another Native actor',
      )
      const current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
      check(
        current.fatigueDamage === claim.beforeDamage && claim.requestedDamage === ((current.fatigueDamage + 1) | 0),
        'actual430FC0 increment required',
      )
      const damage = Math.max(0, claim.requestedDamage)
      //45D5A0 returns the clamped damage, not a success boolean. Resource's
      //absolute FT operation notifies before scheduling the actual type8 timer.
      stageAuthorityResourceOriginalNpcFatigueAbsolute(o.resources, this, o.actor, damage, current.fatigueDamage, draft)
      return damage
    })
  }
  recover(event: Readonly<ScriptFatigueEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'Native fatigue owner ended')
    assertScriptHostEventDispatch(o.scripts.engine, draft, event)
    this.#operation(draft, o => {
      check(
        event.kind === 'original-fatigue' && event.nativeType === 8 && event.holderId === o.path && event.subtype === 0,
        'actual Native actor type8 event required',
      )
      const current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
      if (current.life === 'dead' || current.fatigueDamage <= 0) return
      check(current.life === 'conscious', 'Native unconscious recovery requires GetUp/status owners')
      const calendar = (calendarRoutes ??= require('./OriginalCalendar') as typeof import('./OriginalCalendar')),
        decay = (decayRoutes ??=
          require('./AuthorityOriginalItemDecay') as typeof import('./AuthorityOriginalItemDecay')),
        seconds = decay.originalItemDecayGameSeconds(
          calendar.readOriginalCalendarDateTimeAtElapsed(o.calendar, draft.gameClockMs()),
        ),
        result = originalFatigueRecovery(
          current.fatigueDamage,
          readAuthorityResourceSourceNpcHealRate(o.resources, o.actor, draft),
          seconds,
          event.scheduledAtSeconds,
        )
      if (result.writeRequired)
        stageAuthorityResourceOriginalNpcFatigueAbsolute(
          o.resources,
          this,
          o.actor,
          result.damageAfter,
          current.fatigueDamage,
          draft,
        )
    })
  }
  dispose(): void {
    if (!this.#scope) return
    check(this.#draft === null, 'finish Native fatigue operation before disposal')
    this.#scope = null
    this.#ready = false
    owners.delete(this)
  }
}
const binding = AuthorityNativeRunningFatigue.prototype.assertBinding,
  running = AuthorityNativeRunningFatigue.prototype.applyRunning
export function isAuthorityNativeRunningFatigueCoordinator(owner: unknown): owner is AuthorityNativeRunningFatigue {
  return owner !== null && typeof owner === 'object' && !types.isProxy(owner) && owners.has(owner)
}
export function assertAuthorityNativeRunningFatigueCoordinator(
  owner: unknown,
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): void {
  check(isAuthorityNativeRunningFatigueCoordinator(owner), 'genuine live Native running-fatigue coordinator required')
  apply(binding, owner, [resources, actor, draft])
}
export function applyAuthorityNativeRunningFatigue(
  owner: AuthorityNativeRunningFatigue,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): number {
  check(isAuthorityNativeRunningFatigueCoordinator(owner), 'genuine live Native running-fatigue coordinator required')
  return apply(running, owner, [world, native, token, draft]) as number
}
const health = AuthorityNativeRunningFatigue.prototype.assertHealthBinding,
  selfMelee = AuthorityNativeRunningFatigue.prototype.applySelfMelee
export function assertAuthorityNativeActorHealthCoordinator(
  owner: unknown,
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  check(isAuthorityNativeRunningFatigueCoordinator(owner), 'genuine Native actor health coordinator required')
  apply(health, owner, [resources, actor, draft])
}
export function applyAuthorityNativeSelfMeleeDamage(
  owner: AuthorityNativeRunningFatigue,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  check(isAuthorityNativeRunningFatigueCoordinator(owner), 'genuine Native actor self-hit coordinator required')
  apply(selfMelee, owner, [world, native, token, draft])
}
