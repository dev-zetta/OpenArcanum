// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine, { assertScriptHostEventDispatch } from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft, ScriptFatigueEvent, ScriptRestingEvent } from '../../shared/scripting/ScriptApi'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { AuthorityServer } from './AuthorityServer'
import type AuthorityScripts from './AuthorityScripts'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type OriginalCalendar from './OriginalCalendar'
import type { OriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import type { OriginalGroundSources } from './OriginalGroundSources'
import OriginalConversationState from './OriginalConversationState'
import type { OriginalCombatContext } from '../combat/OriginalCombatContext'
import type { OriginalDamagePreparation } from '../combat/OriginalDamagePreparation'
import type AuthorityResources from './AuthorityResources'
import {
  bindAuthorityResourceOriginalNpcFatigueCoordinator,
  readAuthorityResourceActor,
  readAuthorityResourceOriginalNpcFatigueState,
  readAuthorityResourceSourceNpcHealRate,
  stageAuthorityResourceOriginalNpcHpAbsolute,
  stageAuthorityResourceOriginalNpcFatigueAbsolute,
  stageAuthorityResourceOriginalNpcZeroPoison,
  stageAuthorityResourceOriginalNpcDeath,
} from './AuthorityResources'
import { originalFatigueRecovery } from '../combat/OriginalFatigue'
import { originalRestingRecovery } from '../combat/OriginalResting'
import { planOriginalCritterHpHealing } from '../../shared/character/OriginalCritterHpHealing'
import { originalNpcHpPercentage } from './OriginalNpcRecovery'
import { selectOriginalDamageDeathAnimation } from '../combat/OriginalCritterDeath'

/** The separately declared Native defender owns no movement/agenda service.
 * These are the Server's retained, genuine factory identities, not a caller DTO. */
export interface AuthorityNativeNpcDamageOwners {
  readonly world: AuthorityOriginalSpellWorld
  readonly native: AuthorityOriginalAttackNative
  readonly attacker: AuthorityEntity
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
type PreparedDamage = Extract<OriginalDamagePreparation, { status: 'prepared' }>
export interface AuthorityNativeNpcDeathResult {
  readonly outcome: 'vetoed' | 'completed'
  readonly second: number | null
  readonly decay: Readonly<{ scheduledAtSeconds: number; dueMs: number }> | null
  readonly focus: Readonly<{ scheduledAtSeconds: number; dueMs: number; killerId: string | null }> | null
}
export type AuthorityNativeNpcDamageApplication = Readonly<{
  before: ReturnType<typeof readAuthorityResourceOriginalNpcFatigueState>
  after: ReturnType<typeof readAuthorityResourceOriginalNpcFatigueState>
  totalDamage: number
}>
interface DamageFrame {
  readonly draft: ScriptTransactionDraft
  readonly context: OriginalCombatContext
  readonly origin: 'projectile' | 'pc-strike' | 'npc-self'
  readonly prepared: PreparedDamage
  hpWrite: Readonly<{ damage: number; before: number; tail: boolean }> | null
  lethal: boolean
  death: Readonly<{ token: object; killer: string | null; animation: number }> | null
  result: Readonly<{ record: AuthorityNativeNpcDeathResult; damage: number; healthSequence: number }> | null
}
type Scope = AuthorityNativeNpcDamageOwners & {
  readonly server: AuthorityServer
  readonly lease: EntityAllocationLease
  readonly path: string
}
const owners = new WeakSet<object>(),
  apply = Reflect.apply,
  assertDraft = ScriptEngine.prototype.assertDraft,
  capture = Manager.prototype.captureEntityAllocation,
  leaderId = OriginalConversationState.prototype.leaderId
let serverRoutes: typeof import('./AuthorityServer') | undefined
let worldRoutes: typeof import('./AuthorityOriginalSpellWorld') | undefined
let calendarRoutes: typeof import('./OriginalCalendar') | undefined
let decayRoutes: typeof import('./AuthorityOriginalItemDecay') | undefined
function fail(detail: string): never {
  throw Object.assign(new Error('Original Native NPC damage: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NATIVE_NPC_DAMAGE',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function integer(value: number): number {
  check(Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff, 'native signed32 required')
  return value
}
function serverRead(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  owner?: unknown,
) {
  const routes = (serverRoutes ??= require('./AuthorityServer') as typeof import('./AuthorityServer'))
  return routes.readAuthorityNativeNpcDamageOwners(server, world, actor, owner)
}

/** Native43D530/45D5A0 ownership and type7/type8 recovery for the real defender.
 * Imported Source wounds do not fabricate recovery events. A setter, including
 * an equal-value setter, activates the corresponding native queue.
 * Projectile preparation is authenticated by the World before packet access.
 * This service does not replace SCRIPT60 or implement credit/AI/effect tails. */
export default class AuthorityNativeNpcDamage {
  #scope: Scope | null
  #ready = false
  #draft: ScriptTransactionDraft | null = null
  #depth = 0
  #damageFrames: DamageFrame[] = []

  constructor(server: AuthorityServer, world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) {
    const o = serverRead(server, world, actor),
      reading = readAuthorityResourceActor(o.resources, actor)
    check(
      reading.profile === 'original-npc82-68' && reading.life === 'conscious',
      'actual conscious declared Source defender required',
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
    check(o && !this.#ready, 'initialize the actual defender once')
    bindAuthorityResourceOriginalNpcFatigueCoordinator(o.resources, this, o.actor)
    this.#ready = true
  }
  assertBinding(resources: AuthorityResources, actor: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o && o.resources === resources && o.actor === actor, 'foreign or expired defender damage owner')
    const current = serverRead(o.server, o.world, actor, this)
    for (const key of [
      'world',
      'native',
      'attacker',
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
      check(current[key] === o[key], 'defender damage factory was replaced: ' + key)
    check(o.lease.isCurrent() && actor.sourcePath === o.path, 'defender allocation or identity expired')
    if (draft) {
      apply(assertDraft, o.scripts.engine, [draft])
      check(this.#draft === draft && this.#depth > 0, 'actual defender damage/recovery operation required')
    }
  }
  #operation<T>(draft: ScriptTransactionDraft, body: (o: Scope) => T): T {
    const o = this.#scope
    check(o && this.#ready, 'defender damage owner is not live')
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(this.#draft === null || this.#draft === draft, 'defender cannot borrow another active draft')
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
  #seconds(o: Scope, draft: ScriptTransactionDraft): number {
    const calendar = (calendarRoutes ??= require('./OriginalCalendar') as typeof import('./OriginalCalendar')),
      decay = (decayRoutes ??= require('./AuthorityOriginalItemDecay') as typeof import('./AuthorityOriginalItemDecay'))
    return decay.originalItemDecayGameSeconds(
      calendar.readOriginalCalendarDateTimeAtElapsed(o.calendar, draft.gameClockMs()),
    )
  }
  assertDyingStage(
    resources: AuthorityResources,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    stage: 'hp' | 'fatigue',
    damage: number,
    expected: number,
  ): void {
    apply(binding, this, [resources, actor, draft])
    const frame = this.#damageFrames.at(-1)
    check(frame?.draft === draft, 'actual Native defender damage frame required for lethal Resources')
    if (stage === 'hp')
      check(
        frame.hpWrite?.damage === damage &&
          frame.hpWrite.before === expected &&
          (!frame.hpWrite.tail || (frame.death && damage === 32000)),
        'actual defender HP setter required',
      )
    else check(frame.lethal, 'dead-HP Fatigue requires the same lethal defender operation')
  }
  assertDeathResult(
    resources: AuthorityResources,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    record: AuthorityNativeNpcDeathResult,
    damage: number,
    healthSequence: number,
  ): void {
    apply(binding, this, [resources, actor, draft])
    const frame = this.#damageFrames.at(-1)
    check(
      frame?.draft === draft &&
        frame.result?.record === record &&
        frame.result.damage === damage &&
        frame.result.healthSequence === healthSequence,
      'actual completed defender death kernel result required',
    )
  }
  #writeHp(o: Scope, damage: number, before: number, draft: ScriptTransactionDraft, tail = false): void {
    const frame = this.#damageFrames.at(-1)
    if (!frame) {
      stageAuthorityResourceOriginalNpcHpAbsolute(o.resources, this, o.actor, damage, before, draft)
      return
    }
    check(frame.draft === draft && !frame.hpWrite, 'actual unreserved defender HP writer required')
    frame.hpWrite = Object.freeze({ damage, before, tail })
    try {
      stageAuthorityResourceOriginalNpcHpAbsolute(o.resources, this, o.actor, damage, before, draft)
    } finally {
      frame.hpWrite = null
    }
    frame.lethal = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft).life === 'dead'
  }
  deathClaim(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    token: object,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.#scope,
      frame = this.#damageFrames.at(-1),
      death = frame?.death
    check(
      o &&
        world === o.world &&
        native === o.native &&
        frame?.draft === draft &&
        death?.token === token &&
        frame.lethal &&
        !frame.result,
      'actual active defender death kernel required',
    )
    const live = () => {
      this.assertBinding(o.resources, o.actor, draft)
      check(
        this.#damageFrames.at(-1) === frame && frame.death === death && !frame.result,
        'defender death invocation ended',
      )
    }
    return Object.freeze({
      actor: o.actor,
      attacker: o.attacker,
      resources: o.resources,
      killer: death.killer,
      animation: death.animation,
      hpTail: () => {
        live()
        const before = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
        this.#writeHp(o, 32000, before.healthDamage, draft, true)
        return 1
      },
    })
  }
  #finishLethal(o: Scope, frame: DamageFrame, draft: ScriptTransactionDraft): void {
    const current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
    if (current.life !== 'dead') return
    check(frame.lethal && !frame.death && !frame.result, 'actual uncompleted lethal defender damage required')
    check(frame.origin === 'projectile', 'melee lethal hit needs its genuine kill-credit and NPC death invocation')
    const token = Object.freeze({}),
      animation = selectOriginalDamageDeathAnimation(
        frame.prepared.effectFlags,
        frame.prepared.totalDamage,
        frame.context.hitLocation,
      )
    frame.death = Object.freeze({ token, killer: frame.context.field30Id, animation })
    const routes = (worldRoutes ??=
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')),
      record = routes.processAuthorityOriginalNpcDeath(o.world, o.native, this, token, draft),
      after = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
    check(after.life === 'dead', 'defender death must retain the actual dead HP branch')
    frame.result = Object.freeze({ record, damage: after.healthDamage, healthSequence: after.healthSequence })
    stageAuthorityResourceOriginalNpcDeath(
      o.resources,
      this,
      o.actor,
      record,
      after.healthDamage,
      after.healthSequence,
      draft,
    )
  }
  applyPreparedProjectile(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    context: OriginalCombatContext,
    prepared: PreparedDamage,
    draft: ScriptTransactionDraft,
  ) {
    const routes = (worldRoutes ??=
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')),
      claim = routes.readAuthorityNativeNpcDamageClaim(world, native, this, context, prepared, draft)
    return this.#operation(draft, o => {
      check(
        claim.actor === o.actor && claim.attacker === o.attacker && world === o.world && native === o.native,
        'projectile damage belongs to another defender',
      )
      return this.#applyPrepared(o, 'projectile', context, prepared, draft, claim)
    })
  }
  /** A separately authenticated PC release owns this operation. The target's
   * Resource coordinator is shared; the NPC attacker's permission is not. */
  applyPreparedPcStrike(
    world: AuthorityOriginalSpellWorld,
    context: OriginalCombatContext,
    prepared: PreparedDamage,
    draft: ScriptTransactionDraft,
  ) {
    const routes = (worldRoutes ??=
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')),
      claim = routes.readAuthorityOriginalPcStrikeDamageClaim(world, this, context, prepared, draft)
    return this.#operation(draft, o => {
      check(
        world === o.world &&
          claim.actor === o.actor &&
          claim.resources === o.resources &&
          claim.attacker !== o.attacker,
        'PC damage belongs to another target or origin',
      )
      //4B4390 runs critical physical effects before its HP/FT/Poison setters.
      claim.beforeSetters()
      return this.#applyPrepared(o, 'pc-strike', context, prepared, draft, claim)
    })
  }
  /** Separate secondary common-goal proof; no primary Native or PC token is
   * accepted as permission to damage this NPC with its own attack. */
  applyPreparedSelfMelee(
    world: AuthorityOriginalSpellWorld,
    context: OriginalCombatContext,
    prepared: PreparedDamage,
    draft: ScriptTransactionDraft,
  ) {
    const routes = (worldRoutes ??=
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')),
      claim = routes.readAuthorityOriginalNpcSelfMeleeDamageClaim(world, this, context, prepared, draft)
    return this.#operation(draft, o => {
      check(
        world === o.world && claim.actor === o.actor && claim.attacker === o.actor && claim.resources === o.resources,
        'self-hit damage belongs to another NPC or world',
      )
      return this.#applyPrepared(o, 'npc-self', context, prepared, draft, claim)
    })
  }
  #applyPrepared(
    o: Scope,
    origin: 'projectile' | 'pc-strike' | 'npc-self',
    context: OriginalCombatContext,
    prepared: PreparedDamage,
    draft: ScriptTransactionDraft,
    claim: {
      critterFlags: number
      readPcLeader: () => string | null
      afterSetters: (application: AuthorityNativeNpcDamageApplication) => void
    },
  ) {
    const before = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
    check(before.life === 'conscious', 'unconscious or fatal defender damage needs its status/animation owners')
    const frame: DamageFrame = {
      draft,
      context,
      origin,
      prepared,
      hpWrite: null,
      lethal: false,
      death: null,
      result: null,
    }
    this.#damageFrames.push(frame)
    try {
      const total = integer(prepared.totalDamage),
        percentage = total > 0 ? originalNpcHpPercentage(before.hitPoints, before.maxHitPoints) : 0
      if (total > 0) context.damageFlags = (context.damageFlags | 0x200000) >>> 0
      context.totalDamage = total
      this.#writeHp(o, Math.max(0, (before.healthDamage + total) | 0), before.healthDamage, draft)
      let current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
      if (total > 0) {
        const leader = claim.readPcLeader()
        if (leader !== null && percentage > 19 && originalNpcHpPercentage(current.hitPoints, current.maxHitPoints) < 20)
          fail('4AEAB0 leader injury threshold notification needs its actual owner')
      }
      if ((claim.critterFlags & 0x4000000) === 0) {
        if (context.damage[4] > 0) context.damageFlags = (context.damageFlags | 0x200000) >>> 0
        stageAuthorityResourceOriginalNpcFatigueAbsolute(
          o.resources,
          this,
          o.actor,
          Math.max(0, (current.fatigueDamage + integer(context.damage[4])) | 0),
          current.fatigueDamage,
          draft,
        )
      }
      check(context.damage[1] === 0, '4B0980 nonzero Poison needs its status/effect owner')
      stageAuthorityResourceOriginalNpcZeroPoison(o.resources, this, o.actor, draft)
      current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
      claim.afterSetters(Object.freeze({ before, after: current, totalDamage: total }))
      this.#finishLethal(o, frame, draft)
      return Object.freeze({
        before,
        after: readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft),
        totalDamage: total,
      })
    } finally {
      check(this.#damageFrames.pop() === frame, 'defender damage frame nesting changed')
    }
  }
  healHp(targetId: string | null, amount: number, draft: ScriptTransactionDraft): void {
    this.#operation(draft, o => {
      if (targetId === null) return
      check(targetId === o.path, 'healing requires the actual declared defender')
      const current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft),
        result = planOriginalCritterHpHealing({ damage: current.healthDamage, healing: integer(amount) })
      if (result.writeRequired) this.#writeHp(o, result.damageAfter, current.healthDamage, draft)
    })
  }
  /** Ordinary43D530 host setter on this genuine defender. This conscious
   * branch retains the native Resting/health effects. A lethal absolute write
   * needs a defining damage/death invocation rather than permission from an
   * amount supplied to this API. */
  setHitPointDamage(targetId: string, damage: number, draft: ScriptTransactionDraft): void {
    this.#operation(draft, o => {
      check(targetId === o.path, 'absolute HP requires the actual declared defender')
      const current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft),
        amount = integer(damage)
      check(
        current.life === 'conscious' && amount >= 0 && amount < current.maxHitPoints,
        'absolute HP setter requires its supported conscious branch; lethal writes need their actual damage/death owner',
      )
      this.#writeHp(o, amount, current.healthDamage, draft)
    })
  }
  recoverFatigue(event: Readonly<ScriptFatigueEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'defender damage owner ended')
    assertScriptHostEventDispatch(o.scripts.engine, draft, event)
    this.#operation(draft, o => {
      check(
        event.kind === 'original-fatigue' && event.nativeType === 8 && event.holderId === o.path && event.subtype === 0,
        'actual defender Fatigue event required',
      )
      const current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
      if (current.life === 'dead' || current.fatigueDamage <= 0) return
      check(current.life === 'conscious', 'defender recovery needs its original GetUp/status owners')
      const result = originalFatigueRecovery(
        current.fatigueDamage,
        readAuthorityResourceSourceNpcHealRate(o.resources, o.actor, draft),
        this.#seconds(o, draft),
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
  recoverResting(event: Readonly<ScriptRestingEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'defender damage owner ended')
    assertScriptHostEventDispatch(o.scripts.engine, draft, event)
    this.#operation(draft, o => {
      check(
        event.kind === 'original-resting' && event.nativeType === 7 && event.holderId === o.path,
        'actual defender Resting event required',
      )
      let current = readAuthorityResourceOriginalNpcFatigueState(o.resources, o.actor, draft)
      if (current.life === 'dead') return
      check(current.life === 'conscious', 'defender recovery needs its original GetUp/status owners')
      check(
        apply(leaderId, o.social, [o.path, draft]) === null,
        'defender Resting with a PC leader needs its native party policy',
      )
      const result = originalRestingRecovery(
        current.healthDamage,
        current.fatigueDamage,
        readAuthorityResourceSourceNpcHealRate(o.resources, o.actor, draft),
        this.#seconds(o, draft),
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
    })
  }
  dispose(): void {
    if (!this.#scope) return
    check(this.#draft === null, 'finish defender damage before disposal')
    this.#scope = null
    this.#ready = false
    owners.delete(this)
  }
}
const binding = AuthorityNativeNpcDamage.prototype.assertBinding,
  projectile = AuthorityNativeNpcDamage.prototype.applyPreparedProjectile,
  healing = AuthorityNativeNpcDamage.prototype.healHp
const dyingStage = AuthorityNativeNpcDamage.prototype.assertDyingStage,
  deathResult = AuthorityNativeNpcDamage.prototype.assertDeathResult,
  deathClaim = AuthorityNativeNpcDamage.prototype.deathClaim
export function assertAuthorityNativeNpcDyingStage(
  owner: unknown,
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  stage: 'hp' | 'fatigue',
  damage: number,
  expected: number,
): void {
  check(isAuthorityNativeNpcDamageCoordinator(owner), 'genuine live Native NPC damage coordinator required')
  apply(dyingStage, owner, [resources, actor, draft, stage, damage, expected])
}
export function assertAuthorityNativeNpcDeathResult(
  owner: unknown,
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  record: AuthorityNativeNpcDeathResult,
  damage: number,
  healthSequence: number,
): void {
  check(isAuthorityNativeNpcDamageCoordinator(owner), 'genuine live Native NPC damage coordinator required')
  apply(deathResult, owner, [resources, actor, draft, record, damage, healthSequence])
}
export function readAuthorityNativeNpcDeathClaim(
  owner: AuthorityNativeNpcDamage,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityNativeNpcDamage['deathClaim']> {
  check(isAuthorityNativeNpcDamageCoordinator(owner), 'genuine live Native NPC damage coordinator required')
  return apply(deathClaim, owner, [world, native, token, draft])
}
export function isAuthorityNativeNpcDamageCoordinator(owner: unknown): owner is AuthorityNativeNpcDamage {
  return owner !== null && typeof owner === 'object' && !types.isProxy(owner) && owners.has(owner)
}
export function assertAuthorityNativeNpcDamageCoordinator(
  owner: unknown,
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): void {
  check(isAuthorityNativeNpcDamageCoordinator(owner), 'genuine live Native NPC damage coordinator required')
  apply(binding, owner, [resources, actor, draft])
}
export function applyAuthorityNativeNpcProjectileDamage(
  owner: AuthorityNativeNpcDamage,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  context: OriginalCombatContext,
  prepared: PreparedDamage,
  draft: ScriptTransactionDraft,
) {
  check(isAuthorityNativeNpcDamageCoordinator(owner), 'genuine live Native NPC damage coordinator required')
  return apply(projectile, owner, [world, native, context, prepared, draft]) as ReturnType<
    AuthorityNativeNpcDamage['applyPreparedProjectile']
  >
}
export function healAuthorityNativeNpcHp(
  owner: AuthorityNativeNpcDamage,
  id: string | null,
  amount: number,
  draft: ScriptTransactionDraft,
): void {
  check(isAuthorityNativeNpcDamageCoordinator(owner), 'genuine live Native NPC damage coordinator required')
  apply(healing, owner, [id, amount, draft])
}
const absoluteHp = AuthorityNativeNpcDamage.prototype.setHitPointDamage
export function setAuthorityNativeNpcHitPointDamage(
  owner: AuthorityNativeNpcDamage,
  id: string,
  damage: number,
  draft: ScriptTransactionDraft,
): void {
  check(isAuthorityNativeNpcDamageCoordinator(owner), 'genuine live Native NPC damage coordinator required')
  apply(absoluteHp, owner, [id, damage, draft])
}

const pcStrikeDamage = AuthorityNativeNpcDamage.prototype.applyPreparedPcStrike
export function applyAuthorityNativeNpcPcStrikeDamage(
  owner: AuthorityNativeNpcDamage,
  ...args: Parameters<AuthorityNativeNpcDamage['applyPreparedPcStrike']>
): ReturnType<AuthorityNativeNpcDamage['applyPreparedPcStrike']> {
  check(isAuthorityNativeNpcDamageCoordinator(owner), 'genuine live Native NPC damage coordinator required')
  return apply(pcStrikeDamage, owner, args)
}

const selfMeleeDamage = AuthorityNativeNpcDamage.prototype.applyPreparedSelfMelee
export function applyAuthorityNativeNpcSelfMeleeDamage(
  owner: AuthorityNativeNpcDamage,
  ...args: Parameters<AuthorityNativeNpcDamage['applyPreparedSelfMelee']>
): ReturnType<AuthorityNativeNpcDamage['applyPreparedSelfMelee']> {
  check(isAuthorityNativeNpcDamageCoordinator(owner), 'genuine live Native NPC damage coordinator required')
  return apply(selfMeleeDamage, owner, args)
}
