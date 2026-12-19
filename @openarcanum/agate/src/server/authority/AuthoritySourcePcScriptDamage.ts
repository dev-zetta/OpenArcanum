// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine, { assertScriptHostEventDispatch } from '../../shared/scripting/ScriptEngine'
import { runOriginalTakingDamageHook } from './OriginalTakingDamage'
import { runOriginalCritterDying, selectOriginalDamageDeathAnimation } from '../combat/OriginalCritterDeath'
import type {
  ScriptDamageType,
  ScriptInvocation,
  ScriptTransactionDraft,
  ScriptFatigueEvent,
} from '../../shared/scripting/ScriptApi'
import { originalFatigueRecovery } from '../combat/OriginalFatigue'
import { planOriginalCritterFatigueHealing } from '../../shared/character/OriginalCritterFatigueHealing'
import {
  originalScriptDamageChannels,
  applyOriginalDamageResistance,
  effectiveOriginalDamageResistance,
  ORIGINAL_DAMAGE_RESISTANCE_ORDER,
  type OriginalDamageResistanceReads,
} from '../../shared/character/OriginalCritterDamage'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import { registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import type AuthorityResources from './AuthorityResources'
import {
  readAuthorityResourceActor,
  readAuthorityResourcePc64ResistanceSource,
  bindAuthorityResourceOriginalPcDamageCoordinator,
  readAuthorityResourceOriginalPcDamageState,
  stageAuthorityResourceOriginalPcHpDamageAbsolute,
  stageAuthorityResourceOriginalPcDyingVeto,
  stageAuthorityResourceOriginalPcDeath,
  stageAuthorityResourceOriginalPcZeroPoison,
} from './AuthorityResources'
import {
  stageAuthorityResourceOriginalPcFatigueAbsolute,
  readAuthorityResourceSourcePcHealRate,
} from './AuthorityResources'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import InventoryOwnership, {
  assertInventoryOwnershipBindings,
  readInventoryOwnershipSourcePcDamageWearFingerprint,
} from './InventoryOwnership'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningMutableFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { ActorEntity, AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { OriginalCombatContext } from '../combat/OriginalCombatContext'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityOriginalAttackCallback } from './AuthorityOriginalAttackPayload'

// Resources imports this defining owner while the Server/World graph is still
// initializing. Resolve combat-only routes on the first actual operation;
// loading them here would enter Ammo/Resources again before its class exists.
let combatRoutes:
  | Readonly<{
      readWorld: typeof import('./AuthorityOriginalSpellWorld').readAuthorityOriginalProjectileImpactDamageOwners
      withInputs: typeof import('./AuthorityOriginalSourceAttackInputs').withAuthorityOriginalSourceAttackInputs
      readMelee: typeof import('./AuthorityOriginalSpellWorld').readAuthorityNativeMeleeDamageOwners
      readNpcMelee: typeof import('./AuthorityOriginalSpellWorld').readAuthorityNpcPcMeleeDamageOwners
      readSelfMelee: typeof import('./AuthorityOriginalSpellWorld').readAuthorityPcSelfMeleeDamageOwners
      withActiveInputs: typeof import('./AuthorityOriginalSourceAttackInputs').withAuthorityOriginalSourceAttackActiveInputs
      stun: typeof import('./AuthorityOriginalSpellWorld').applyAuthorityOriginalPcMeleeStun
      knockdown: typeof import('./AuthorityOriginalSpellWorld').applyAuthorityOriginalPcIncomingMeleeKnockdown
      critical: typeof import('./AuthorityOriginalAttackNative').resolveAuthorityOriginalNativeMeleeCritical
    }>
  | undefined
function projectileRoutes(): NonNullable<typeof combatRoutes> {
  if (!combatRoutes) {
    const world = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      inputs =
        require('./AuthorityOriginalSourceAttackInputs') as typeof import('./AuthorityOriginalSourceAttackInputs')
    combatRoutes = Object.freeze({
      readWorld: world.readAuthorityOriginalProjectileImpactDamageOwners,
      withInputs: inputs.withAuthorityOriginalSourceAttackInputs,
      stun: world.applyAuthorityOriginalPcMeleeStun,
      knockdown: world.applyAuthorityOriginalPcIncomingMeleeKnockdown,
      readMelee: world.readAuthorityNativeMeleeDamageOwners,
      readNpcMelee: world.readAuthorityNpcPcMeleeDamageOwners,
      readSelfMelee: world.readAuthorityPcSelfMeleeDamageOwners,
      withActiveInputs: inputs.withAuthorityOriginalSourceAttackActiveInputs,
      critical: (require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative'))
        .resolveAuthorityOriginalNativeMeleeCritical,
    })
  }
  return combatRoutes
}

export interface AuthoritySourcePcScriptDamageOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly actor: ActorEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly ownership: InventoryOwnership
  readonly gameSeconds: (draft: ScriptTransactionDraft) => number
  readonly deathRuntime?: () => Readonly<{
    world: AuthorityOriginalSpellWorld
    native: AuthorityOriginalAttackNative
  }> | null
  /** Fatigue has its own player lifecycle; a combat recipient is optional. */
  readonly fatigueRuntime?: () => Readonly<{
    world: AuthorityOriginalSpellWorld
    native: AuthorityOriginalAttackNative | null
  }> | null
}
export interface AuthoritySourcePcDeathResult {
  readonly outcome: 'vetoed' | 'completed'
  readonly second: number | null
  readonly decay: Readonly<{ scheduledAtSeconds: number; dueMs: number }> | null
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  weakHas = WeakSet.prototype.has,
  weakAdd = WeakSet.prototype.add,
  weakDelete = WeakSet.prototype.delete,
  assertDraft = ScriptEngine.prototype.assertDraft,
  hasTravel = ScriptEngine.prototype.hasPendingTravel,
  ownershipValidate = InventoryOwnership.prototype.validateCurrent,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  ownershipBindings = assertInventoryOwnershipBindings,
  wearFingerprint = readInventoryOwnershipSourcePcDamageWearFingerprint,
  captureAllocation = Manager.prototype.captureEntityAllocation,
  parseWear = JSON.parse,
  scriptBindings = AuthorityScripts.prototype.assertBindings,
  sourceScriptMap = readAuthorityScriptsBindingMap,
  registryGet = registryMapGet,
  sourceActor = readAuthorityResourceActor,
  sourceResistance = readAuthorityResourcePc64ResistanceSource,
  bindResources = bindAuthorityResourceOriginalPcDamageCoordinator,
  damageState = readAuthorityResourceOriginalPcDamageState,
  writeHp = stageAuthorityResourceOriginalPcHpDamageAbsolute,
  writeZeroPoison = stageAuthorityResourceOriginalPcZeroPoison,
  writeFatigue = stageAuthorityResourceOriginalPcFatigueAbsolute,
  healRate = readAuthorityResourceSourcePcHealRate
const owners = new WeakSet<object>(),
  objectFlags = freeze(projectOriginalFlags('FLAGS', 0x7fffffff)),
  MAX_ITEMS = 1024
function fail(detail: string): never {
  throw Object.assign(new Error('Original Source PC script damage: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_PC_DAMAGE',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const i32 = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
type Scope = AuthoritySourcePcScriptDamageOptions & {
  readonly engine: ScriptEngine
  readonly id: string
  readonly sourcePath: string
}
interface WearImage {
  ownerId: string
  inventoryIndex: number
  items: {
    id: string
    slot: number
    entityId: string
    sourcePath: string
    parent: string | null
    invLocation: number
    destroyed: boolean
    projectedInventory: boolean
    sameOwnerMap: boolean
    sameOwnerManager: boolean
  }[]
}
interface DamageFrame {
  readonly draft: ScriptTransactionDraft
  hpWrite: Readonly<{ damage: number; before: number }> | null
  lethal: boolean
  veto: Readonly<{ damage: number; healthSequence: number }> | null
  death: Readonly<{
    world: AuthorityOriginalSpellWorld
    native: AuthorityOriginalAttackNative | null
    token: object
    killer: string | null
    animation: number
    daggerId: string | null
  }> | null
  deathTailHp: boolean
  result: Readonly<{ record: AuthoritySourcePcDeathResult; damage: number; healthSequence: number }> | null
}
export type AuthorityPcFatigueOperation = 'spells' | 'worn' | 'knockdown' | 'end-turn'
interface FatigueWrite {
  readonly token: object
  readonly draft: ScriptTransactionDraft
  readonly damage: number
  readonly before: number
  next: number
}
interface HealingFrame {
  readonly token: object
  readonly draft: ScriptTransactionDraft
  expectedDamage: number
  phase: 'before' | 'written' | 'complete'
}

/** SCRIPT60 keeps its genuine null attacker and actual no-wear/zero-Poison
 * profile. Conscious Fatigue uses the same native Resource/time-event owner
 * as projectile hits. Unsupported reached effects poison the same draft. */
export default class AuthoritySourcePcScriptDamage {
  #scope: Scope | null
  #activeDraft: ScriptTransactionDraft | null = null
  #activeDepth = 0
  #damageFrames: DamageFrame[] = []
  #fatigueWrites: FatigueWrite[] = []
  #healingFrames: HealingFrame[] = []
  #wake: Readonly<{ token: object; draft: ScriptTransactionDraft; review: () => void }> | null = null
  constructor(options: AuthoritySourcePcScriptDamageOptions) {
    const actor = options.actor,
      engine = options.scripts.engine
    check(
      actor.id === '0' &&
        actor.sourcePath === '16086.json' &&
        actor.base.type === 'Pc' &&
        sourceActor(options.resources, actor).profile === 'original-pc64',
      'actual controlled Source PC64 required',
    )
    apply(scriptBindings, options.scripts, [options.map, actor])
    ownershipBindings(options.ownership, options.map, actor)
    this.#scope = freeze({ ...options, engine, id: actor.id, sourcePath: actor.sourcePath })
    apply(weakAdd, owners, [this])
    try {
      bindResources(options.resources, this, actor)
    } catch (error) {
      this.#scope = null
      apply(weakDelete, owners, [this])
      throw error
    }
  }
  /** Defining-owner join only. A frozen invocation is provenance, not an
   * attacker or an arbitrary caller's permission to mutate Resources. */
  assertBinding(resources: AuthorityResources, actor: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o && resources === o.resources && actor === o.actor, 'foreign or expired damage coordinator')
    if (draft) {
      apply(assertDraft, o.engine, [draft])
      check(
        this.#activeDraft === draft && this.#activeDepth > 0,
        'Resource writes require this coordinator actual damage operation',
      )
    }
  }
  /** Resource admission for this exact setter or completed Dying veto. No
   * caller-provided record can authorize provisional or persistent dead HP. */
  assertDyingStage(
    resources: AuthorityResources,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    stage: 'hp' | 'fatigue' | 'veto' | 'death-hp',
    damage: number,
    expected: number,
  ): void {
    apply(ownerAssert, this, [resources, actor, draft])
    const frame = this.#damageFrames.at(-1)
    check(frame?.draft === draft, 'actual active damage frame required for lethal Resource state')
    if (stage === 'hp' || stage === 'death-hp')
      check(
        frame.hpWrite?.damage === damage &&
          frame.hpWrite.before === expected &&
          (stage === 'hp' || (frame.deathTailHp && damage === 32000)),
        'actual absolute HP setter required for provisional lethal damage',
      )
    else if (stage === 'fatigue') check(frame.lethal, 'FT on dead HP requires this same provisional lethal operation')
    else
      check(
        stage === 'veto' && frame.lethal && frame.veto?.damage === damage && frame.veto.healthSequence === expected,
        'actual completed Dying12 veto required',
      )
  }
  assertDeathResult(
    resources: AuthorityResources,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    record: AuthoritySourcePcDeathResult,
    damage: number,
    healthSequence: number,
  ): void {
    apply(ownerAssert, this, [resources, actor, draft])
    const frame = this.#damageFrames.at(-1)
    check(
      frame?.draft === draft &&
        frame.result?.record === record &&
        frame.result.damage === damage &&
        frame.result.healthSequence === healthSequence,
      'actual completed death kernel result required',
    )
  }
  deathClaim(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative | null,
    token: object,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.#current(draft),
      frame = this.#damageFrames.at(-1),
      death = frame?.death
    check(
      frame?.draft === draft &&
        death &&
        death.world === world &&
        death.native === native &&
        death.token === token &&
        frame.lethal &&
        !frame.result,
      'actual active Source PC death kernel required',
    )
    const live = () => {
      check(
        this.#damageFrames.at(-1) === frame &&
          frame.death === death &&
          this.#activeDraft === draft &&
          this.#activeDepth > 0,
        'PC death kernel invocation ended',
      )
      this.#current(draft)
    }
    return freeze({
      actor: o.actor,
      resources: o.resources,
      killer: death.killer,
      animation: death.animation,
      trim: () => {
        live()
        check((this.#status(draft) & 0x200000) === 0, '4D5620 pending effects require their actual trim participant')
      },
      hook: () => {
        live()
        return this.#dyingHook(draft, death.killer)
      },
      flags: () => {
        live()
        return this.#status(draft)
      },
      worn: () => {
        live()
        this.#damageWear(draft, death.daggerId)
      },
      hpTail: () => {
        live()
        check(!frame.deathTailHp, 'nonreentrant death HP tail required')
        frame.deathTailHp = true
        try {
          this.#writeHp(32000, damageState(o.resources, o.actor, draft).healthDamage, draft)
        } finally {
          frame.deathTailHp = false
        }
        return 32000
      },
    })
  }
  assertDeathWear(
    resources: AuthorityResources,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    daggerId: string | null = null,
  ): void {
    apply(ownerAssert, this, [resources, actor])
    this.#damageWear(draft, daggerId)
  }
  #dyingHook(draft: ScriptTransactionDraft, killer: string | null): number {
    const o = this.#current(draft),
      attached = draft.attachmentBinding(`${o.id}#12`) ?? draft.attachmentBinding(`${o.sourcePath}#12`)
    return attached
      ? Number(
          draft.invoke({
            scriptId: attached.scriptId,
            attachmentId: attached.id,
            attachmentPoint: 12,
            triggererId: killer,
            attacheeId: o.id,
            extraId: null,
            playerId: o.id,
          }),
        )
      : 1
  }
  #writeHp(damage: number, before: number, draft: ScriptTransactionDraft): void {
    const o = this.#scope,
      frame = this.#damageFrames.at(-1)
    check(o && frame?.draft === draft && !frame.hpWrite, 'actual unreserved HP operation required')
    frame.hpWrite = freeze({ damage, before })
    try {
      writeHp(o.resources, this, o.actor, damage, before, draft)
    } finally {
      frame.hpWrite = null
    }
    frame.lethal = damageState(o.resources, o.actor, draft).life === 'dead'
  }
  #writeFatigue(damage: number, before: number, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'fatigue coordinator ended')
    const frame: FatigueWrite = { token: freeze({}), draft, damage, before, next: 0 }
    this.#fatigueWrites.push(frame)
    try {
      writeFatigue(o.resources, this, o.actor, damage, before, draft)
    } finally {
      check(this.#fatigueWrites.pop() === frame, 'fatigue write lifetime changed')
    }
  }
  #fatigueRuntime(o: AuthoritySourcePcScriptDamageOptions) {
    return o.fatigueRuntime ? o.fatigueRuntime() : o.deathRuntime?.()
  }
  fatigueOperation(
    resources: AuthorityResources,
    actor: AuthorityEntity,
    damage: number,
    before: number,
    operation: AuthorityPcFatigueOperation,
    draft: ScriptTransactionDraft,
  ): void {
    apply(ownerAssert, this, [resources, actor, draft])
    const frame = this.#fatigueWrites.at(-1),
      order = ['spells', 'worn', 'knockdown', 'end-turn'] as const
    check(
      frame?.draft === draft && frame.damage === damage && frame.before === before && order[frame.next] === operation,
      'actual ordered fatigue setter required',
    )
    const runtime = this.#fatigueRuntime(this.#scope!)
    check(runtime, 'unconscious fatigue requires the actual player World')
    const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    api.performAuthorityOriginalPcFatigueOperation(runtime.world, runtime.native, this, frame.token, operation, draft)
    check(
      this.#fatigueWrites.at(-1) === frame && order[frame.next] === operation,
      'fatigue transition changed its invocation',
    )
    frame.next++
  }
  fatigueClaim(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative | null,
    token: object,
    operation: AuthorityPcFatigueOperation,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.#current(draft, false),
      frame = this.#fatigueWrites.at(-1),
      runtime = this.#fatigueRuntime(o),
      order = ['spells', 'worn', 'knockdown', 'end-turn'] as const
    apply(ownerAssert, this, [o.resources, o.actor, draft])
    check(
      frame?.token === token &&
        frame.draft === draft &&
        runtime?.world === world &&
        runtime.native === native &&
        order[frame.next] === operation,
      'actual live Native fatigue transition required',
    )
    const review = () => {
      this.#current(draft, false)
      const current = this.#fatigueRuntime(o)
      check(
        current?.world === world &&
          current.native === native &&
          this.#fatigueWrites.at(-1) === frame &&
          frame.token === token &&
          order[frame.next] === operation,
        'fatigue transition expired',
      )
    }
    return freeze({
      player: o.actor,
      manager: o.manager,
      map: o.map,
      scripts: o.scripts,
      resources: o.resources,
      ownership: o.ownership,
      damage: frame.damage,
      review,
    })
  }
  wakeClaim(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative | null,
    token: object,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.#current(draft, false),
      wake = this.#wake,
      runtime = this.#fatigueRuntime(o)
    apply(ownerAssert, this, [o.resources, o.actor, draft])
    check(
      wake?.token === token && wake.draft === draft && runtime?.world === world && runtime.native === native,
      'actual recovery GetUp invocation required',
    )
    const review = () => {
      const current = this.#fatigueRuntime(o)
      check(
        current?.world === world && current.native === native && this.#wake === wake,
        'recovery GetUp invocation expired',
      )
      wake.review()
      this.#current(draft, false)
      check(damageState(o.resources, o.actor, draft).life === 'conscious', 'recovery GetUp requires positive fatigue')
    }
    review()
    return freeze({
      player: o.actor,
      manager: o.manager,
      map: o.map,
      scripts: o.scripts,
      resources: o.resources,
      ownership: o.ownership,
      review,
    })
  }
  #requestGetUp(draft: ScriptTransactionDraft, review: () => void): void {
    const o = this.#scope,
      runtime = o && this.#fatigueRuntime(o)
    check(o && runtime && !this.#wake, 'actual unreserved wake World required')
    review()
    const wake = freeze({ token: freeze({}), draft, review })
    this.#wake = wake
    try {
      ;(
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).requestAuthorityOriginalPcRecoveryGetUp(runtime.world, runtime.native, this, wake.token, draft)
    } finally {
      this.#wake = null
    }
  }
  healingClaim(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative | null,
    token: object,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.#current(draft, false),
      frame = this.#healingFrames.at(-1),
      runtime = this.#fatigueRuntime(o)
    apply(ownerAssert, this, [o.resources, o.actor, draft])
    check(
      frame?.token === token &&
        frame.draft === draft &&
        frame.phase === 'complete' &&
        runtime?.world === world &&
        runtime.native === native,
      'actual completed fatigue healing required',
    )
    const review = () => {
      const current = this.#fatigueRuntime(o)
      check(
        current?.world === world &&
          current.native === native &&
          this.#healingFrames.at(-1) === frame &&
          frame.phase === 'complete',
        'healing invocation expired',
      )
      this.#current(draft, false)
      check(damageState(o.resources, o.actor, draft).fatigueDamage === frame.expectedDamage, 'healing result changed')
    }
    review()
    return freeze({
      player: o.actor,
      manager: o.manager,
      map: o.map,
      scripts: o.scripts,
      resources: o.resources,
      ownership: o.ownership,
      review,
    })
  }
  /**4B58C0 flags0 fatigue branch. The Resource service routes its actual PC
   * here; the generic ledger cannot invent unconsciousness or GetUp. */
  healFatigue(
    resources: AuthorityResources,
    actor: AuthorityEntity,
    amount: number,
    draft: ScriptTransactionDraft,
  ): void {
    apply(ownerAssert, this, [resources, actor])
    const o = this.#scope
    check(o && i32(amount), 'signed32 healing on the actual Source PC required')
    apply(assertDraft, o.engine, [draft])
    draft.guard(() => {
      check(this.#activeDraft === null || this.#activeDraft === draft, 'healing cannot borrow another active draft')
      this.#activeDraft = draft
      this.#activeDepth++
      const frame: HealingFrame = { token: freeze({}), draft, expectedDamage: 0, phase: 'before' }
      this.#healingFrames.push(frame)
      try {
        this.#current(draft, false)
        const before = damageState(resources, actor, draft)
        if (before.life === 'dead') return
        check(
          before.life === 'conscious' ||
            (
              require('./AuthorityResources') as typeof import('./AuthorityResources')
            ).hasAuthorityResourceOriginalPcUnconscious(resources, actor, draft),
          'healing requires actual native unconsciousness',
        )
        const plan = planOriginalCritterFatigueHealing({
          damage: before.fatigueDamage,
          healing: amount,
          maximum: before.maxFatigue,
        })
        frame.expectedDamage = before.fatigueDamage
        if (plan.writeRequired) {
          this.#writeFatigue(plan.damageAfter, before.fatigueDamage, draft)
          frame.expectedDamage = damageState(resources, actor, draft).fatigueDamage
          frame.phase = 'written'
          if (before.fatiguePoints < 1 && damageState(resources, actor, draft).fatiguePoints > 0)
            this.#requestGetUp(draft, () => {
              check(
                this.#healingFrames.at(-1) === frame &&
                  frame.phase === 'written' &&
                  damageState(resources, actor, draft).fatigueDamage === frame.expectedDamage,
                'actual completed healing setter required for wake',
              )
            })
        }
        frame.phase = 'complete'
        const runtime = this.#fatigueRuntime(o)
        if (runtime)
          (
            require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
          ).assertAuthorityOriginalPcHealingTail(runtime.world, runtime.native, this, frame.token, draft)
        this.#current(draft, false)
      } finally {
        check(this.#healingFrames.pop() === frame, 'healing lifetime changed')
        this.#activeDepth--
        if (this.#activeDepth === 0) this.#activeDraft = null
      }
    })
  }
  #finishLethal(
    draft: ScriptTransactionDraft,
    killer: string | null,
    effectFlags: number,
    total: number,
    hitLocation: number,
    shield?: Readonly<{ world: AuthorityOriginalSpellWorld; daggerId: string | null }>,
  ): void {
    const o = this.#current(draft),
      current = damageState(o.resources, o.actor, draft)
    if (current.life !== 'dead') return
    const frame = this.#damageFrames.at(-1)
    check(frame?.draft === draft && frame.lethal && !frame.veto, 'actual uncompleted lethal damage operation required')
    const animation = selectOriginalDamageDeathAnimation(effectFlags, total, hitLocation),
      same = (id: string) => check(id === o.sourcePath, 'actual Dying victim required')
    const runtime = o.deathRuntime?.() ?? (shield ? { world: shield.world, native: null } : null)
    if (runtime) {
      const token = freeze({})
      frame.death = freeze({
        world: runtime.world,
        native: runtime.native,
        token,
        killer,
        animation,
        daggerId: shield?.daggerId ?? null,
      })
      const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
        record = api.processAuthorityOriginalPcDeath(runtime.world, runtime.native, this, token, draft),
        after = damageState(o.resources, o.actor, draft)
      check(after.life === 'dead', 'completed death kernel must retain actual dead HP')
      frame.result = freeze({ record, damage: after.healthDamage, healthSequence: after.healthSequence })
      stageAuthorityResourceOriginalPcDeath(
        o.resources,
        this,
        o.actor,
        record,
        after.healthDamage,
        after.healthSequence,
        draft,
      )
      this.#current(draft)
      return
    }
    const outcome = runOriginalCritterDying(
      {
        guard: body => draft.guard(body),
        trimPendingEffects: id => {
          same(id)
          //4D5620 returns before touching its pending effect/text list when this
          // actual object flag is clear. Active pending effects need their owner.
          check((this.#status(draft) & 0x200000) === 0, '4D5620 pending effects require their actual trim participant')
        },
        objectEvent: (triggerer, attachee, extra, event, argument) => {
          same(attachee)
          check(
            triggerer === killer && extra === null && event === 12 && argument === 0,
            'actual441980 Dying operands required',
          )
          return this.#dyingHook(draft, killer)
        },
        intField: (id, field) => {
          same(id)
          check(field === 0x13, 'Dying prefix reads only actual object flags')
          return this.#status(draft)
        },
      },
      o.sourcePath,
      killer,
    )
    // A veto is a complete native branch, even though the earlier HP write
    // left the actor dead. RunDefault must still own all45DA20 tail effects.
    check(
      outcome === 'vetoed',
      'Dying12 ' + outcome + ' requires the complete combat/spell/deathGoal31/corpse24 tail; animation=' + animation,
    )
    const after = damageState(o.resources, o.actor, draft)
    check(after.life === 'dead', 'Dying veto unexpectedly changed the Source dead-resource branch')
    frame.veto = freeze({ damage: after.healthDamage, healthSequence: after.healthSequence })
    stageAuthorityResourceOriginalPcDyingVeto(
      o.resources,
      this,
      o.actor,
      after.healthDamage,
      after.healthSequence,
      draft,
    )
    this.#current(draft)
  }
  #current(draft: ScriptTransactionDraft, stationary = true): Scope {
    const o = this.#scope
    check(o, 'damage coordinator ended')
    apply(assertDraft, o.engine, [draft])
    apply(scriptBindings, o.scripts, [o.map, o.actor])
    ownershipBindings(o.ownership, o.map, o.actor)
    check(
      o.scripts.engine === o.engine &&
        sourceScriptMap(o.scripts, o.actor) === o.map &&
        o.actor.id === o.id &&
        o.actor.sourcePath === o.sourcePath &&
        o.actor.map === o.map &&
        o.actor.base.type === 'Pc' &&
        registryGet(o.manager.entities, o.id) === o.actor,
      'controlled Source PC context changed',
    )
    check(!apply(hasTravel, o.engine, [draft, o.id]), 'queued travel is outside the script damage slice')
    // Identity/lifetime only; do not enlist a Resource plan before the hook.
    check(sourceActor(o.resources, o.actor).profile === 'original-pc64', 'actual Source PC resource lifetime changed')
    // The service cannot adopt a live pose while this draft has queued travel.
    // Ordinary accepted tile crossings occurred before this SCR transaction.
    if (stationary) draft.stationaryObjectPose(o.id)
    return o
  }
  #status(draft: ScriptTransactionDraft, stationary = true): number {
    const o = this.#current(draft, stationary),
      recipe = createAuthorityRawPlanningData()
    try {
      const base = readAuthorityRawPlanningField(recipe, o.actor, 'base'),
        critter = readAuthorityRawPlanningField(recipe, o.actor, 'critter'),
        spell = readAuthorityRawPlanningField(recipe, o.actor, 'spell'),
        flags = readAuthorityRawPlanningField(recipe, base, 'flags'),
        critterFlags = readAuthorityRawPlanningField(recipe, critter, 'flags'),
        spellFlags = readAuthorityRawPlanningField(recipe, spell, 'flags'),
        word = readAuthorityRawPlanningFlags(recipe, flags, objectFlags)
      // OriginalResourceSources already binds actual native Flags2=0 and the
      // empty effect64/cause0 profile. A changed live critter/spell word is not
      // silently treated as the original ordinary packet's empty status.
      readAuthorityRawPlanningMutableFlags(recipe, critterFlags, [])
      readAuthorityRawPlanningMutableFlags(recipe, spellFlags, [])
      this.#current(draft, stationary)
      assertAuthorityRawPlanningData(recipe)
      return word
    } finally {
      disposeAuthorityRawPlanningData(recipe)
    }
  }
  #damageWear(draft: ScriptTransactionDraft, daggerId: string | null = null): string {
    const o = this.#current(draft)
    apply(ownershipValidate, o.ownership, [])
    const before = wearFingerprint(o.ownership, o.actor, draft),
      image = parseWear(before) as WearImage,
      stable = () =>
        check(
          wearFingerprint(o.ownership, o.actor, draft) === before,
          'current selected wear changed during its provider boundary',
        ),
      owner = apply(ownerView, o.ownership, [o.id, draft]) as ReturnType<InventoryOwnership['inventoryOwnerView']>,
      entries = owner.entries,
      count = owner.inventoryIndex,
      seen = new Set<string>(),
      slots = new Set<number>(),
      leases: EntityAllocationLease[] = []
    stable()
    check(
      owner.entity === o.actor &&
        Number.isInteger(count) &&
        count >= 0 &&
        count <= MAX_ITEMS &&
        entries.length === count,
      'current PC inventory count/list differs',
    )
    check(
      image.ownerId === o.sourcePath && image.inventoryIndex === count && image.items.length === count,
      'selected owner view differs from its genuine inventory image',
    )
    for (let index = 0; index < count; index++) {
      const entry = entries[index],
        expected = image.items[index]!
      check(
        entry &&
          typeof entry.id === 'string' &&
          !seen.has(entry.id) &&
          Number.isInteger(entry.slot) &&
          entry.slot >= 0 &&
          entry.slot < count &&
          !slots.has(entry.slot),
        'current PC inventory must retain its exact unique native indices',
      )
      check(
        entry.id === expected.id && entry.slot === expected.slot,
        'selected owner row differs from its genuine inventory image',
      )
      seen.add(entry.id)
      slots.add(entry.slot)
      const item = apply(itemView, o.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
      stable()
      check(
        item && !item.destroyed && item.parent === o.sourcePath && item.projectedInventory && i32(item.invLocation),
        'current PC item ownership is unavailable',
      )
      const entity = item.entity as unknown as Entity
      check(
        entity.sourcePath === entry.id &&
          entity.id === expected.entityId &&
          entity.sourcePath === expected.sourcePath &&
          item.parent === expected.parent &&
          item.invLocation === expected.invLocation &&
          item.destroyed === expected.destroyed &&
          item.projectedInventory === expected.projectedInventory &&
          expected.sameOwnerMap &&
          expected.sameOwnerManager,
        'item view differs from the genuine selected record',
      )
      check(
        item.map === o.map &&
          entity.map === o.map &&
          entity.manager === o.manager &&
          registryGet(o.manager.entities, entity.id) === entity,
        'selected inventory item lost its actual map/manager/registry allocation',
      )
      const lease = apply(captureAllocation, o.manager, [entity]) as EntityAllocationLease
      leases.push(lease)
      stable()
      check(lease.isCurrent(), 'selected inventory allocation expired')
      stable()
      check(
        item.invLocation < 1000 || item.invLocation > 1008 || (item.invLocation === 1004 && entry.id === daggerId),
        'actual worn item needs the durability/equipment damage participant',
      )
    }
    for (let index = 0; index < leases.length; index++) {
      check(leases[index]!.isCurrent(), 'selected inventory allocation expired during later reads')
      stable()
    }
    apply(ownershipValidate, o.ownership, [])
    this.#current(draft)
    stable()
    return before
  }
  #takingDamageHook(draft: ScriptTransactionDraft, triggererId: string | null = null): boolean {
    const o = this.#current(draft)
    return runOriginalTakingDamageHook(o.engine, draft, () => {
      // Fixed Source attachment identities use the source path; owned runtime
      // bindings may name0. Both are looked up in the SAME current candidate.
      const runtimeId = `${o.id}#23`,
        sourceId = `${o.sourcePath}#23`,
        attached = draft.attachmentBinding(runtimeId) ?? draft.attachmentBinding(sourceId)
      if (!attached) return true
      return draft.invoke({
        scriptId: attached.scriptId,
        attachmentId: attached.id,
        attachmentPoint: 23,
        triggererId,
        attacheeId: o.id,
        extraId: null,
        playerId: o.id,
      })
    })
  }
  damage(
    targetId: string | null,
    amount: number,
    type: ScriptDamageType,
    draft: ScriptTransactionDraft,
    _invocation: Readonly<ScriptInvocation>,
  ): void {
    this.#applyScriptDamage(targetId, amount, type, draft)
  }
  electricalShieldImpact(
    world: AuthorityOriginalSpellWorld,
    wearer: AuthorityEntity,
    daggerId: string | null,
    amount: number,
    draft: ScriptTransactionDraft,
  ): void {
    world.assertIndependentNpcMelee(wearer, draft)
    const o = this.#current(draft)
    check(
      wearer !== o.actor &&
        wearer.map === o.map &&
        wearer.base.type === 'Npc' &&
        i32(amount) &&
        amount >= 3 &&
        amount <= 5,
      'actual Electrical Shield impact wearer and damage required',
    )
    this.#applyScriptDamage(o.id, amount, 2, draft, { world, wearer, daggerId })
  }
  #applyScriptDamage(
    targetId: string | null,
    amount: number,
    type: ScriptDamageType,
    draft: ScriptTransactionDraft,
    impact?: Readonly<{ world: AuthorityOriginalSpellWorld; wearer: AuthorityEntity; daggerId: string | null }>,
  ): void {
    const o = this.#scope
    check(o, 'damage coordinator ended')
    apply(assertDraft, o.engine, [draft])
    draft.guard(() => {
      check(
        this.#activeDraft === null || this.#activeDraft === draft,
        'damage coordinator cannot borrow another active draft',
      )
      this.#activeDraft = draft
      this.#activeDepth++
      const frame: DamageFrame = {
        draft,
        hpWrite: null,
        lethal: false,
        veto: null,
        death: null,
        deathTailHp: false,
        result: null,
      }
      this.#damageFrames.push(frame)
      try {
        check(
          i32(amount) && Number.isInteger(type) && type >= 0 && type <= 4,
          'signed32 amount and native damage type0..4 required',
        )
        // B4390 does not demand an actor/resource record for its NULL target.
        if (targetId === null) return
        check(targetId === o.id || targetId === o.sourcePath, 'only the actual controlled Source PC64 is admitted')
        this.#current(draft)
        let channels = originalScriptDamageChannels(amount, type)
        this.#status(draft)
        if (!this.#takingDamageHook(draft, impact?.wearer.sourcePath)) return
        // Native post-TakingDamage object-mask400001 is Destroyed|Invulnerable.
        // Off/Inventory are not substituted for this exact guard.
        if ((this.#status(draft) & 0x400001) !== 0) return
        const resistance: number[] = []
        for (let index = 0; index < 5; index++) {
          this.#damageWear(draft, impact?.daggerId)
          const kind = ORIGINAL_DAMAGE_RESISTANCE_ORDER[index]!,
            source = sourceResistance(o.resources, o.actor, kind, draft)
          this.#damageWear(draft, impact?.daggerId)
          resistance.push(
            effectiveOriginalDamageResistance({
              resistanceType: kind,
              base: source.base,
              armor: [],
              effects: source.effects,
              ...(source.constitution === undefined ? {} : { constitution: source.constitution }),
            }),
          )
        }
        channels = applyOriginalDamageResistance(channels, resistance as unknown as OriginalDamageResistanceReads)
        let current = damageState(o.resources, o.actor, draft)
        // Original already-dead test occurs after the genuine five resistance
        // queries. No negative amount revives an already-dead target here.
        if (current.life === 'dead') return
        check(channels[1] === 0, 'nonzero Poison needs its original setter/status owner')
        check(
          (current.life === 'conscious' ||
            (
              require('./AuthorityResources') as typeof import('./AuthorityResources')
            ).hasAuthorityResourceOriginalPcUnconscious(o.resources, o.actor, draft)) &&
            current.fatigueRecoveryAtMs === null,
          'unconscious Fatigue needs native status/animation ownership',
        )
        //4B4390 does not issue434DE0. A genuine pending/running62 observes
        // positive FT itself and replaces its own frame with63 at42E460.
        if (
          current.life === 'unconscious' &&
          Math.max(0, (current.fatigueDamage + channels[4]) | 0) < current.maxFatigue
        ) {
          const runtime = o.deathRuntime?.()
          check(runtime, 'direct damage wake requires its original FallDown owner')
          ;(
            require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
          ).assertAuthorityOriginalPcDamageWakeBody(runtime.world, runtime.native, this, draft)
        }
        const finalWear = this.#damageWear(draft, impact?.daggerId)
        current = damageState(o.resources, o.actor, draft)
        check(
          wearFingerprint(o.ownership, o.actor, draft) === finalWear,
          'selected wear changed during the current HP read',
        )
        const total = (channels[0] + channels[2] + channels[3]) | 0,
          requested = (current.healthDamage + total) | 0
        // Fresh no-wear includes body1006 for positive Fire and B23B0's actual
        // wielded slot0x3EC(decimal1004); neither native lookup is fabricated.
        const absolute = requested < 0 ? 0 : requested
        this.#writeHp(absolute, current.healthDamage, draft)
        check(wearFingerprint(o.ownership, o.actor, draft) === finalWear, 'selected wear changed during the HP setter')
        current = damageState(o.resources, o.actor, draft)
        const requestedFatigue = (current.fatigueDamage + channels[4]) | 0
        this.#writeFatigue(requestedFatigue < 0 ? 0 : requestedFatigue, current.fatigueDamage, draft)
        check(
          wearFingerprint(o.ownership, o.actor, draft) === finalWear,
          'selected wear changed during the zero FT setter',
        )
        writeZeroPoison(o.resources, this, o.actor, draft)
        check(
          wearFingerprint(o.ownership, o.actor, draft) === finalWear,
          'selected wear changed during the zero Poison setter',
        )
        current = damageState(o.resources, o.actor, draft)
        this.#finishLethal(draft, impact?.wearer.sourcePath ?? null, 0, total, 0, impact)
        this.#current(draft)
        check(
          wearFingerprint(o.ownership, o.actor, draft) === finalWear,
          'selected wear changed during the closing source review',
        )
      } finally {
        check(this.#damageFrames.pop() === frame, 'damage frame lifetime changed')
        this.#activeDepth--
        if (this.#activeDepth === 0) this.#activeDraft = null
      }
    })
  }
  /** Ordinary nonfatal ranged hit on the real controlled PC. The active World
   * operation is authenticated before reading the supplied mutable context.
   * Other reached effects fault the same draft; SCRIPT60 is never substituted
   * for a weapon hit and TakeDamage23 retains the actual attacker. */
  projectileDamage(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    context: OriginalCombatContext,
    draft: ScriptTransactionDraft,
  ): boolean {
    const routes = projectileRoutes(),
      actual = routes.readWorld(world, native, this, context, draft)
    check(actual.weapon, 'actual retained projectile weapon required')
    return this.#combatDamage(actual, context, draft, () =>
      routes.withInputs(actual.inputs, draft, read => {
        check(
          read.intField(actual.attacker, 0x14f) === 16 &&
            read.intField(actual.player, 0x14f) === 15 &&
            read.intField(actual.weapon!, 0x14f) === 5,
          'actual NPC ranged attacker and PC damage target required',
        )
        return read.intField(actual.weapon!, 0x70)
      }),
    )
  }
  meleeDamage(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
  ): boolean {
    const routes = projectileRoutes(),
      actual = routes.readMelee(world, native, this, token, draft)
    return this.#combatDamage(
      actual,
      actual.context,
      draft,
      () =>
        routes.withActiveInputs(actual.inputs, world, draft, read => {
          check(
            read.actor() === actual.attacker &&
              read.target() === actual.player &&
              read.intField(actual.attacker, 0x14f) === 16 &&
              read.intField(actual.player, 0x14f) === 15,
            'actual NPC melee attacker and PC damage target required',
          )
          if (actual.weapon) {
            check(read.intField(actual.weapon, 0x14f) === 5, 'actual melee weapon type required')
            return read.intField(actual.weapon, 0x70)
          }
          check(read.worn(1004) === null, 'actual unarmed melee equipment required')
          return 0
        }),
      () => routes.critical(native, world, token, draft),
      () => routes.stun(world, native, this, token, draft),
      undefined,
      () => routes.knockdown(world, native, this, token, draft),
    )
  }
  /** A separately authenticated common NPC goal may damage this same PC.
   * Its metadata scope retains the primary NPC identity; it does not borrow
   * that Native's callback token or substitute a Source actor. */
  npcMeleeDamage(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    const routes = projectileRoutes(),
      actual = routes.readNpcMelee(world, this, token, draft)
    return this.#combatDamage(
      actual,
      actual.context,
      draft,
      () =>
        routes.withActiveInputs(actual.inputs, world, draft, read => {
          check(
            read.actor() === actual.metadataActor &&
              read.target() === actual.attacker &&
              read.intField(actual.attacker, 0x14f) === 16,
            'actual counterattacking NPC metadata tuple required',
          )
          const weapon = read.targetWorn(1004)
          check(weapon === actual.weapon, 'actual counterattack melee weapon changed')
          if (weapon) {
            check(read.intField(weapon, 0x14f) === 5, 'actual counterattack melee weapon type required')
            return read.intField(weapon, 0x70)
          }
          return 0
        }),
      actual.criticalEffects,
      undefined,
      undefined,
      actual.knockdown,
    )
  }
  /** The player's own selected release has no NPC Input mutation grant. Its
   * single-use World claim carries the actual PC, context and read closures. */
  selfMeleeDamage(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    const actual = projectileRoutes().readSelfMelee(world, this, token, draft)
    return this.#combatDamage(
      actual,
      actual.context,
      draft,
      actual.weaponFlags,
      actual.criticalEffects,
      undefined,
      actual.difficulty,
      actual.knockdown,
    )
  }
  #combatDamage(
    actual: Pick<
      ReturnType<AuthorityOriginalSpellWorld['nativeMeleeDamageOwners']>,
      'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'ownership' | 'attacker' | 'weapon'
    >,
    context: OriginalCombatContext,
    draft: ScriptTransactionDraft,
    weaponFlagsRead: () => number,
    criticalEffects?: () => void,
    stunEffect?: () => void,
    pcDifficulty?: () => number,
    knockdownEffect?: () => void,
  ): boolean {
    const o = this.#scope
    check(
      o &&
        actual.manager === o.manager &&
        actual.map === o.map &&
        actual.player === o.actor &&
        actual.scripts === o.scripts &&
        actual.resources === o.resources &&
        actual.ownership === o.ownership,
      'projectile impact must use this coordinator actual Source roles',
    )
    apply(assertDraft, o.engine, [draft])
    return draft.guard(() => {
      check(this.#activeDraft === null || this.#activeDraft === draft, 'projectile damage cannot borrow another draft')
      this.#activeDraft = draft
      this.#activeDepth++
      const frame: DamageFrame = {
        draft,
        hpWrite: null,
        lethal: false,
        veto: null,
        death: null,
        deathTailHp: false,
        result: null,
      }
      this.#damageFrames.push(frame)
      try {
        check(
          context.attackerId === actual.attacker.sourcePath &&
            context.targetId === o.sourcePath &&
            context.weaponId === (actual.weapon?.sourcePath ?? null),
          'actual retained Source NPC/weapon/PC impact required',
        )
        this.#current(draft)
        let channels = context.damage.slice() as [number, number, number, number, number]
        check(
          channels.length === 5 && channels.every(i32) && i32(context.flags) && i32(context.damageFlags),
          'native impact channels and flags required',
        )
        this.#status(draft)
        if (!this.#takingDamageHook(draft, actual.attacker.sourcePath)) return false
        if ((this.#status(draft) & 0x400001) !== 0) return false
        // Current PC64 has empty Spell/Flags2 and effect64. World supplies its
        // canonical combat-mode word separately;40000 does not grant immunity.
        if ((context.flags & 4) !== 0) {
          check(criticalEffects, '4B5F40 critical transformation requires its actual impact owner')
          criticalEffects()
          channels = context.damage.slice() as [number, number, number, number, number]
          check(channels.length === 5 && channels.every(i32), 'native critical channels required')
        }
        const weaponFlags = weaponFlagsRead()
        if ((context.damageFlags & 0x1000000) === 0 && (weaponFlags & 0x80) === 0) {
          const resistance: number[] = []
          for (let index = 0; index < 5; index++) {
            this.#damageWear(draft)
            const kind = ORIGINAL_DAMAGE_RESISTANCE_ORDER[index]!,
              source = sourceResistance(o.resources, o.actor, kind, draft)
            this.#damageWear(draft)
            resistance.push(
              effectiveOriginalDamageResistance({
                resistanceType: kind,
                base: source.base,
                armor: [],
                effects: source.effects,
                ...(source.constitution === undefined ? {} : { constitution: source.constitution }),
              }),
            )
          }
          channels = [
            ...applyOriginalDamageResistance(channels, resistance as unknown as OriginalDamageResistanceReads),
          ]
        }
        for (let index = 0; index < 5; index++) context.damage[index] = channels[index]!
        const deathEffects = context.damageFlags
        // Keep special damage flags explicit. They include severing, stun,
        // knockout, disarm and item destruction, each with additional owners.
        check(
          (context.damageFlags & ~(knockdownEffect ? 0xf8 : 0x78)) === 0,
          '4B4390 critical status/equipment flags require their original effect owners; flags=' + context.damageFlags,
        )
        if (context.damageFlags & 0x80) {
          check(knockdownEffect, '4B4390 knockdown requires its actual damage invocation')
          knockdownEffect()
        }
        if ((context.damageFlags & 0x40) !== 0 && (context.damageFlags & 0x180) === 0) {
          check(stunEffect, '4B4390 stun requires its actual damage invocation')
          stunEffect()
        }
        check((context.flags & 0x80000) === 0, '4B6930 special impact requires its original owner')
        let current = damageState(o.resources, o.actor, draft)
        if (current.life === 'dead') return false
        check(channels[1] === 0, 'nonzero Poison requires its native setter/status owner')
        check(
          (current.life === 'conscious' ||
            (
              require('./AuthorityResources') as typeof import('./AuthorityResources')
            ).hasAuthorityResourceOriginalPcUnconscious(o.resources, o.actor, draft)) &&
            current.fatigueRecoveryAtMs === null,
          'unconscious Fatigue requires its original status/animation owner',
        )
        if (current.life === 'unconscious')
          check(
            Math.max(0, (current.fatigueDamage + channels[4]) | 0) >= current.maxFatigue,
            'direct combat damage wake requires its original conscious-prone owner',
          )
        const finalWear = this.#damageWear(draft)
        current = damageState(o.resources, o.actor, draft)
        check(wearFingerprint(o.ownership, o.actor, draft) === finalWear, 'selected wear changed during impact HP read')
        let total = (channels[0] + channels[2] + channels[3]) | 0
        if (actual.attacker === o.actor) {
          check(pcDifficulty, 'player self damage requires its actual release difficulty reader')
          const difficulty = pcDifficulty()
          check(i32(difficulty), 'actual player damage difficulty required')
          context.difficulty = difficulty
          if (difficulty === 0) total = (total + Math.trunc(total / 2)) | 0
          else if (difficulty === 2) total = (total - Math.trunc(total / 4)) | 0
        }
        if (context.damageFlags & 0x20) total = Math.imul(total, 3)
        else if (context.damageFlags & 0x10) total = Math.imul(total, 2)
        else if (context.damageFlags & 8) total = (total + Math.trunc(total / 2)) | 0
        const requested = (current.healthDamage + total) | 0
        // PC64's genuine no-wear excludes B54B0's armor and B23B0's wielded
        // item. An ordinary PC has no NPC leader threshold response.4AB400
        // still evaluates fresh current/max HP before the HP write.
        if (total > 0) {
          check(current.maxHitPoints > 0, '4AB400 requires positive maximum HP')
          Math.trunc(Math.imul(current.hitPoints, 100) / current.maxHitPoints)
          context.damageFlags = (context.damageFlags | 0x200000) >>> 0
        }
        context.totalDamage = total
        this.#writeHp(requested < 0 ? 0 : requested, current.healthDamage, draft)
        check(
          wearFingerprint(o.ownership, o.actor, draft) === finalWear,
          'selected wear changed during impact HP setter',
        )
        current = damageState(o.resources, o.actor, draft)
        const requestedFatigue = (current.fatigueDamage + channels[4]) | 0
        if (channels[4] > 0) context.damageFlags = (context.damageFlags | 0x200000) >>> 0
        this.#writeFatigue(requestedFatigue < 0 ? 0 : requestedFatigue, current.fatigueDamage, draft)
        check(
          wearFingerprint(o.ownership, o.actor, draft) === finalWear,
          'selected wear changed during impact FT setter',
        )
        writeZeroPoison(o.resources, this, o.actor, draft)
        check(
          wearFingerprint(o.ownership, o.actor, draft) === finalWear,
          'selected wear changed during impact Poison setter',
        )
        current = damageState(o.resources, o.actor, draft)
        check(
          actual.attacker !== o.actor || current.life !== 'dead',
          'player self-hit death requires its defining Dying/credit invocation',
        )
        check(
          (deathEffects & 0x80) === 0 ||
            current.life === 'conscious' ||
            (
              require('./AuthorityResources') as typeof import('./AuthorityResources')
            ).hasAuthorityResourceOriginalPcUnconscious(o.resources, o.actor, draft),
          'unconscious knockdown requires its retained prone/fatigue owner',
        )
        this.#finishLethal(draft, context.field30Id, deathEffects, total, context.hitLocation)
        this.#current(draft)
        return true
      } finally {
        check(this.#damageFrames.pop() === frame, 'damage frame lifetime changed')
        this.#activeDepth--
        if (this.#activeDepth === 0) this.#activeDraft = null
      }
    })
  }
  /**45E610 recovery subtype0. An event DATA copy cannot authorize a setter:
   * Engine must currently be dispatching this exact object in this draft. */
  recoverFatigue(event: Readonly<ScriptFatigueEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#scope
    check(o, 'damage coordinator ended')
    assertScriptHostEventDispatch(o.engine, draft, event)
    draft.guard(() => {
      check(
        event.kind === 'original-fatigue' &&
          event.nativeType === 8 &&
          event.holderId === o.id &&
          event.subtype === 0 &&
          i32(event.scheduledAtSeconds),
        'actual PC recovery subtype0 required',
      )
      check(
        this.#activeDraft === null || this.#activeDraft === draft,
        'Fatigue recovery cannot borrow another active draft',
      )
      this.#activeDraft = draft
      this.#activeDepth++
      try {
        this.#current(draft, false)
        this.#status(draft, false)
        let current = damageState(o.resources, o.actor, draft)
        if (current.life === 'dead') return
        check(
          current.life === 'conscious' ||
            (
              require('./AuthorityResources') as typeof import('./AuthorityResources')
            ).hasAuthorityResourceOriginalPcUnconscious(o.resources, o.actor, draft),
          'Fatigue recovery requires the actual unconsciousness writer',
        )
        const now = o.gameSeconds(draft)
        check(i32(now), 'actual native game seconds required')
        this.#current(draft, false)
        if (current.fatigueDamage <= 0) return
        const rate = healRate(o.resources, o.actor, draft)
        current = damageState(o.resources, o.actor, draft)
        const result = originalFatigueRecovery(current.fatigueDamage, rate, now, event.scheduledAtSeconds)
        if (result.writeRequired) this.#writeFatigue(result.damageAfter, current.fatigueDamage, draft)
        if (current.fatiguePoints < 1 && damageState(o.resources, o.actor, draft).fatiguePoints > 0) {
          this.#requestGetUp(draft, () => assertScriptHostEventDispatch(o.engine, draft, event))
        }
        this.#current(draft, false)
      } finally {
        this.#activeDepth--
        if (this.#activeDepth === 0) this.#activeDraft = null
      }
    })
  }
  /**430FC0 reaches45D5A0 directly, without damage resistance, TakingDamage or
   * a fabricated NPC recipient. Only the active World cost invocation owns it. */
  runningFatigue(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative | null,
    token: object,
    draft: ScriptTransactionDraft,
  ): number {
    const claim = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityOriginalPcRunningFatigueClaim(world, native, this, token, draft),
      o = this.#scope
    check(
      o &&
        claim.player === o.actor &&
        claim.manager === o.manager &&
        claim.map === o.map &&
        claim.scripts === o.scripts &&
        claim.resources === o.resources,
      'actual player movement fatigue tuple required',
    )
    return draft.guard(() => {
      check(
        this.#activeDraft === null || this.#activeDraft === draft,
        'running fatigue cannot borrow another active draft',
      )
      this.#activeDraft = draft
      this.#activeDepth++
      try {
        claim.review()
        this.#current(draft, false)
        const before = damageState(o.resources, o.actor, draft),
          requested = claim.requestedDamage
        check(
          before.life === 'conscious' &&
            before.fatigueDamage === claim.beforeDamage &&
            i32(requested) &&
            requested === ((before.fatigueDamage + 1) | 0),
          'actual430FC0 player fatigue increment required',
        )
        const damage = Math.max(0, requested)
        this.#writeFatigue(damage, before.fatigueDamage, draft)
        claim.review()
        this.#current(draft, false)
        return damage
      } finally {
        this.#activeDepth--
        if (this.#activeDepth === 0) this.#activeDraft = null
      }
    })
  }
  dispose(): void {
    if (!this.#scope) return
    this.#scope = null
    apply(weakDelete, owners, [this])
  }
}
const ownerAssert = AuthoritySourcePcScriptDamage.prototype.assertBinding
const fatigueOperation = AuthoritySourcePcScriptDamage.prototype.fatigueOperation,
  fatigueClaim = AuthoritySourcePcScriptDamage.prototype.fatigueClaim
export function performAuthoritySourcePcFatigueOperation(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['fatigueOperation']>
): void {
  actualOwner(owner)
  apply(fatigueOperation, owner, args)
}
export function readAuthoritySourcePcFatigueClaim(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['fatigueClaim']>
): ReturnType<AuthoritySourcePcScriptDamage['fatigueClaim']> {
  actualOwner(owner)
  return apply(fatigueClaim, owner, args)
}
const wakeClaim = AuthoritySourcePcScriptDamage.prototype.wakeClaim
export function readAuthoritySourcePcRecoveryWakeClaim(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['wakeClaim']>
): ReturnType<AuthoritySourcePcScriptDamage['wakeClaim']> {
  actualOwner(owner)
  return apply(wakeClaim, owner, args)
}
const runningFatigue = AuthoritySourcePcScriptDamage.prototype.runningFatigue
export function applyAuthoritySourcePcRunningFatigue(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['runningFatigue']>
): number {
  actualOwner(owner)
  return apply(runningFatigue, owner, args)
}
const deathClaim = AuthoritySourcePcScriptDamage.prototype.deathClaim,
  deathResult = AuthoritySourcePcScriptDamage.prototype.assertDeathResult,
  deathWear = AuthoritySourcePcScriptDamage.prototype.assertDeathWear
function actualOwner(owner: unknown): asserts owner is AuthoritySourcePcScriptDamage {
  check(
    owner !== null && typeof owner === 'object' && !types.isProxy(owner) && apply(weakHas, owners, [owner]),
    'genuine live Source PC death coordinator required',
  )
}
export function readAuthoritySourcePcDeathClaim(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['deathClaim']>
): ReturnType<AuthoritySourcePcScriptDamage['deathClaim']> {
  actualOwner(owner)
  return apply(deathClaim, owner, args)
}
export function assertAuthoritySourcePcDeathResult(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['assertDeathResult']>
): void {
  actualOwner(owner)
  apply(deathResult, owner, args)
}
export function assertAuthoritySourcePcDeathWear(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['assertDeathWear']>
): void {
  actualOwner(owner)
  apply(deathWear, owner, args)
}
const dyingAssert = AuthoritySourcePcScriptDamage.prototype.assertDyingStage
export function assertAuthoritySourcePcDyingStage(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['assertDyingStage']>
): void {
  check(
    owner !== null && typeof owner === 'object' && !types.isProxy(owner) && apply(weakHas, owners, [owner]),
    'genuine live Source PC Dying coordinator required',
  )
  apply(dyingAssert, owner, args)
}
const projectileDamage = AuthoritySourcePcScriptDamage.prototype.projectileDamage
export function applyAuthoritySourcePcProjectileDamage(
  owner: AuthoritySourcePcScriptDamage,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  context: OriginalCombatContext,
  draft: ScriptTransactionDraft,
): boolean {
  check(
    owner !== null && typeof owner === 'object' && !types.isProxy(owner) && apply(weakHas, owners, [owner]),
    'genuine live Source PC damage coordinator required',
  )
  return apply(projectileDamage, owner, [world, native, context, draft])
}
const meleeDamage = AuthoritySourcePcScriptDamage.prototype.meleeDamage
export function applyAuthoritySourcePcMeleeDamage(
  owner: AuthoritySourcePcScriptDamage,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): boolean {
  check(
    owner !== null && typeof owner === 'object' && !types.isProxy(owner) && apply(weakHas, owners, [owner]),
    'genuine live Source PC damage coordinator required',
  )
  return apply(meleeDamage, owner, [world, native, token, draft])
}
const npcMeleeDamage = AuthoritySourcePcScriptDamage.prototype.npcMeleeDamage
export function applyAuthoritySourcePcNpcMeleeDamage(
  owner: AuthoritySourcePcScriptDamage,
  world: AuthorityOriginalSpellWorld,
  token: object,
  draft: ScriptTransactionDraft,
): boolean {
  check(
    owner !== null && typeof owner === 'object' && !types.isProxy(owner) && apply(weakHas, owners, [owner]),
    'genuine live Source PC damage coordinator required',
  )
  return apply(npcMeleeDamage, owner, [world, token, draft])
}
const selfMeleeDamage = AuthoritySourcePcScriptDamage.prototype.selfMeleeDamage
export function applyAuthoritySourcePcSelfMeleeDamage(
  owner: AuthoritySourcePcScriptDamage,
  world: AuthorityOriginalSpellWorld,
  token: object,
  draft: ScriptTransactionDraft,
): boolean {
  check(
    owner !== null && typeof owner === 'object' && !types.isProxy(owner) && apply(weakHas, owners, [owner]),
    'genuine live Source PC damage coordinator required',
  )
  return apply(selfMeleeDamage, owner, [world, token, draft])
}
/** Only the real live defining owner can bind the Resource writer policy. */
export function assertAuthoritySourcePcScriptDamageCoordinator(
  owner: unknown,
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): void {
  check(
    owner !== null && typeof owner === 'object' && !types.isProxy(owner) && apply(weakHas, owners, [owner]),
    'genuine live Source PC damage coordinator required',
  )
  apply(ownerAssert, owner, [resources, actor, draft])
}

const fatigueHeal = AuthoritySourcePcScriptDamage.prototype.healFatigue,
  healingClaim = AuthoritySourcePcScriptDamage.prototype.healingClaim
export function healAuthoritySourcePcFatigue(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['healFatigue']>
): void {
  actualOwner(owner)
  apply(fatigueHeal, owner, args)
}
export function readAuthoritySourcePcHealingClaim(
  owner: unknown,
  ...args: Parameters<AuthoritySourcePcScriptDamage['healingClaim']>
): ReturnType<AuthoritySourcePcScriptDamage['healingClaim']> {
  actualOwner(owner)
  return apply(healingClaim, owner, args)
}
