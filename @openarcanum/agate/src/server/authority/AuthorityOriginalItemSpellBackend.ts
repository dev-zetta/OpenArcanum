// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type Manager from '../../shared/entity/Manager'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { originalCurrentAidAnimation, originalIsProne } from '../../shared/entity/OriginalCurrentAid'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import AuthorityScripts from './AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import type InventoryOwnership from './InventoryOwnership'
import {
  assertAuthoritySpellAdmissionBindings,
  authoritySpellRangeAllows,
  authoritySpellRayAllows,
  type AuthoritySpellAdmissionWorld,
  type AuthoritySpellAdmissionMode,
} from './AuthoritySpellAdmissionWorld'
import AuthoritySpellActorFacts, { readAuthoritySpellActorFacts } from './AuthoritySpellActorFacts'
import AuthorityOriginalSpellHealContext from './AuthorityOriginalSpellHealContext'
import AuthorityOriginalSpellHealModifiers, {
  readAuthorityOriginalRegisteredHealModifiers,
  readAuthorityOriginalSpellHealModifiers,
} from './AuthorityOriginalSpellHealModifiers'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalRegisteredPcWord,
  readAuthorityOriginalCurrentAid,
  assertAuthorityOriginalCurrentAid,
  readAuthorityOriginalPcAidMap,
  prepareAuthorityOriginalAidRestore as prepareAidBinding,
} from './AuthorityOriginalCurrentAid'
import AuthorityObjectLights from './AuthorityObjectLights'
import AuthorityEyeCandyPool, { assertAuthorityEyeCandyPool } from './AuthorityEyeCandyPool'
import AuthoritySpellEyeCandy from './AuthoritySpellEyeCandy'
import type { OriginalObjectLightContent } from './OriginalObjectLightContent'
import { readOriginalSpellEyeCandyNativeFacts, type OriginalSpellEyeCandyContent } from './OriginalSpellEyeCandyContent'
import type OriginalConversationState from './OriginalConversationState'
import type { OriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'
import type {
  AuthorityOriginalSpellCastingBackend,
  AuthorityOriginalSpellCastingFacts,
} from './AuthorityOriginalSpellCasting'
import type { OriginalSpell150Invocation } from './OriginalSpell150Runtime'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import type { AuthorityOriginalSpellRun } from './AuthorityOriginalSpellRuns'
import type { AuthorityServer } from './AuthorityServer'
type TimedComponentServices = Pick<
  typeof import('./AuthorityServer'),
  | 'assertAuthorityOriginalTimedSpellComponentOwner'
  | 'assertAuthorityOriginalTimedSpellComponentRun'
  | 'stageAuthorityOriginalTimedSpellComponent'
>

export const ORIGINAL_SALVE_17190_TARGET =
  'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
export type AuthorityOriginalSpellBackendRestorePhase = 'before' | 'installed' | 'publication'
export type AuthorityOriginalSpellUseEligibility =
  Readonly<{ ready: true }> | Readonly<{ ready: false; code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL'; reason: string }>
export type AuthorityOriginalItemSpellId = 150 | 189
export interface AuthorityOriginalItemSpellBackendOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly player: AuthorityEntity
  readonly target: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly ownership: InventoryOwnership
  readonly catalog: OriginalSocialCatalog
  readonly social: OriginalConversationState
  readonly modifiers: AuthorityOriginalSpellHealModifiers
  readonly currentAid: AuthorityOriginalCurrentAid
  readonly admission: AuthoritySpellAdmissionWorld
  readonly lightContent: OriginalObjectLightContent
  readonly overlayLights: AuthorityObjectLights
  readonly overlayPool: AuthorityEyeCandyPool
  readonly eyeCandyContent: OriginalSpellEyeCandyContent
  readonly realtime: true
  retired(parent: AuthorityEntity, target: AuthorityEntity, runId: number): void
}
const assertDraft = ScriptEngine.prototype.assertDraft,
  assertScripts = AuthorityScripts.prototype.assertBindings,
  prepareModifierBinding = AuthorityOriginalSpellHealModifiers.prototype.prepareRestoreBinding,
  modifierBindings = AuthorityOriginalSpellHealModifiers.prototype.assertBindings,
  unarmed = AuthorityOriginalSpellHealContext.prototype.assertUnarmedInventory,
  prepareContext = AuthorityOriginalSpellHealContext.prototype.prepare,
  livingTail = AuthorityOriginalSpellHealContext.prototype.assertLivingTargetTail,
  sourceLights = AuthorityObjectLights.prototype.assertSelectedSourceBindings,
  removeLight = AuthorityObjectLights.prototype.stageOverlayLightRemoval,
  poolBindings = AuthorityEyeCandyPool.prototype.assertBindings,
  poolContent = AuthorityEyeCandyPool.prototype.assertContent,
  poolSourceEmpty = AuthorityEyeCandyPool.prototype.assertOriginalEmptyOverlays,
  removeOverlay = AuthorityEyeCandyPool.prototype.stageRemoveOverlay,
  play = AuthoritySpellEyeCandy.prototype.playComponent,
  healHp = AuthorityResources.prototype.healHp
interface SourceBackendRestore {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  aid?: PreparedAuthorityOriginalSourceBinding
  modifiers?: PreparedAuthorityOriginalSourceBinding
  phase: 'prepared' | 'applying' | 'applied' | 'undone'
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original item spell backend: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}

/** Selected genuine source PC16086 -> NPC17190 Salve20 and explicit retained
 * Invigorator resource components, with no owned actor,
 * Combat, self-ray, light-slot or skill policy. Construct all supplied owners
 * during genuine source load. Restored allocations/Resource epochs require a
 * explicit genuine prepared composition; ordinary reads never rebind. The
 * binding-only restore seam grants no actor, run or checkpoint authority.
 * Source modifiers/AID/lights/pool are caller-owned and are not disposed here.
 */
export default class AuthorityOriginalItemSpellBackend implements AuthorityOriginalSpellCastingBackend {
  readonly policyIdentity: string
  #options: AuthorityOriginalItemSpellBackendOptions | null
  #facts: AuthoritySpellActorFacts | null
  #context: AuthorityOriginalSpellHealContext | null
  #restore: SourceBackendRestore | null = null
  #restoreTransitioning = false
  #restoreReservation: object | null = null
  #activeReads = 0
  #retiredRestores = new WeakSet<object>()
  #eyeCandy: AuthoritySpellEyeCandy | null
  #timedServer: WeakRef<AuthorityServer> | null = null
  #timedServices: Readonly<TimedComponentServices> | null = null
  constructor(options: AuthorityOriginalItemSpellBackendOptions) {
    check(options.realtime === true, 'explicit real-time declaration required')
    assertAuthoritySpellAdmissionBindings(
      options.admission,
      options.manager,
      options.map,
      options.player,
      options.scripts,
      options.resources,
    )
    check(
      typeof options.retired === 'function' &&
        !types.isAsyncFunction(options.retired) &&
        !types.isGeneratorFunction(options.retired),
      'synchronous retirement notification required',
    )
    this.#options = Object.freeze({ ...options })
    assertAuthorityOriginalCurrentAid(options.currentAid, options.resources)
    this.#facts = new AuthoritySpellActorFacts({
      manager: options.manager,
      map: options.map,
      engine: options.scripts.engine,
      resources: options.resources,
    })
    this.#context = new AuthorityOriginalSpellHealContext({
      ...options,
      engine: options.scripts.engine,
      readContextModifiers: (parent, target, draft) =>
        readAuthorityOriginalSpellHealModifiers(this.#scope().modifiers, parent, target, draft),
    })
    assertAuthorityEyeCandyPool(options.overlayPool)
    poolContent.call(options.overlayPool, 'spell', options.eyeCandyContent)
    // The exact facade is constructed over the authenticated shared pool.
    this.#eyeCandy = new AuthoritySpellEyeCandy({ pool: options.overlayPool, content: options.eyeCandyContent })
    const admission = this.#validate()
    const profile =
      options.eyeCandyContent.definition(189, 2) !== null
        ? 'source-pc16086-self-npc17190-salve20-invigorator-v3'
        : 'source-pc16086-self-npc17190-salve20-v2'
    this.policyIdentity = admission === 'native' ? profile : profile + ':editor-occupancy'
  }
  #scope(): AuthorityOriginalItemSpellBackendOptions {
    check(this.#options, 'world disposed')
    return this.#options
  }
  #checked<T>(action: () => T, restoreToken?: object): T {
    const work = this.#restore
    check(
      work
        ? restoreToken !== undefined &&
            restoreToken === work.token &&
            (work.phase === 'prepared' || work.phase === 'applied' || work.phase === 'undone')
        : !this.#restoreReservation || this.#restoreReservation === restoreToken,
      'source backend restore is incomplete',
    )
    this.#activeReads++
    try {
      return this.#checkedRead(action)
    } finally {
      this.#activeReads--
    }
  }
  #checkedRead<T>(action: () => T): T {
    const o = this.#scope()
    assertAuthorityOriginalCurrentAid(o.currentAid, o.resources)
    const prefix = readAuthorityResourceRevision(o.resources),
      result = action()
    // Genuine resource/skill/source readers may call providers. Only the
    // captured unchanged-source descriptor/lease fence follows them here.
    check(this.#options === o, 'world disposed during provider read')
    check(
      readAuthorityResourceRevision(o.resources) === prefix,
      'committed resource prefix changed during provider read',
    )
    assertAuthorityOriginalCurrentAid(o.currentAid, o.resources)
    return result
  }
  #read(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    const o = this.#scope()
    check(actor === o.player || actor === o.target, 'actor is outside the selected source pair')
    const row = readAuthoritySpellActorFacts(this.#facts!, actor, draft)
    check(
      row.profile === (actor === o.player ? 'original-pc64' : 'original-npc82-68'),
      'genuine selected source resource profile required',
    )
    return row
  }
  #parent(actor: AuthorityEntity): void {
    check(actor === this.#scope().player, 'controlled source parent required')
  }
  #target(actor: AuthorityEntity): void {
    const o = this.#scope()
    check(actor === o.target || actor === o.player, 'selected actual source target required')
  }
  #targetId(actor: AuthorityEntity): string {
    this.#target(actor)
    return actor === this.#scope().player ? '0' : actor.sourcePath
  }
  #active(draft: ScriptTransactionDraft): void {
    assertDraft.call(this.#scope().scripts.engine, draft)
  }
  validate(): void {
    this.#validate()
  }
  #validate(restoreToken?: object): AuthoritySpellAdmissionMode {
    return this.#checked(() => {
      const o = this.#scope()
      assertScripts.call(o.scripts, o.map, o.player)
      check(
        o.map.entityManager === (o.manager as unknown) &&
          o.maps.get(o.map.id!) === o.map &&
          o.map.id === 'Arcanum1-024-fixed' &&
          o.player.id === '0' &&
          o.player.sourcePath === '16086.json' &&
          o.player.base.prototype === 16086 &&
          o.target.sourcePath === ORIGINAL_SALVE_17190_TARGET &&
          o.target.base.prototype === 17190 &&
          o.target.map === o.map &&
          o.player.map === readAuthorityOriginalPcAidMap(o.currentAid, o.player),
        'selected current source world and actor pair required',
      )
      modifierBindings.call(o.modifiers, o.manager, o.map, o.player, o.scripts.engine, o.resources, o.social, o.catalog)
      this.#read(o.player)
      this.#read(o.target)
      const admission = assertAuthoritySpellAdmissionBindings(
        o.admission,
        o.manager,
        o.map,
        o.player,
        o.scripts,
        o.resources,
        o.player.map === o.map ? 'active' : 'retained',
      )
      sourceLights.call(o.overlayLights, o.lightContent, o.manager, o.maps, o.player, o.scripts, [o.player, o.target])
      poolBindings.call(o.overlayPool, o.map, [
        { id: '0', entity: o.player },
        { id: o.target.sourcePath, entity: o.target },
      ])
      poolContent.call(o.overlayPool, 'spell', o.eyeCandyContent)
      poolSourceEmpty.call(o.overlayPool, o.lightContent)
      return admission
    }, restoreToken)
  }
  facts(draft: ScriptTransactionDraft): AuthorityOriginalSpellCastingFacts {
    this.#active(draft)
    const read = (actor: AuthorityEntity) => this.#checked(() => this.#read(actor, draft))
    return {
      objectType: actor => read(actor).type,
      objectFlags: actor => read(actor).objectFlags,
      objectLocation: actor => read(actor).location,
      spellFlags: actor => read(actor).spellFlags,
      critterFlags: actor => read(actor).critterFlags,
      critterFlags2: actor => read(actor).critterFlags2,
      hitPointDamage: actor => read(actor).hitPointDamage,
      isSleeping: actor => read(actor).sleeping,
      isDead: actor => read(actor).dead,
    }
  }
  #ready(target: AuthorityEntity, draft?: ScriptTransactionDraft, requireInjury = true, restoreToken?: object): number {
    return this.#checked(() => {
      const o = this.#scope()
      this.#target(target)
      check(o.player.map === o.map, 'selected Source spell requires its active map')
      const parent = this.#read(o.player, draft),
        recipient = this.#read(target, draft),
        life = readAuthorityResourceActor(o.resources, o.player, draft).life
      check(
        life === 'conscious' && (parent.objectFlags & 0x10001103) === 0 && (parent.critterFlags & 0x1060) === 0,
        'current conscious source parent required',
      )
      const aid = () =>
        restoreToken === undefined
          ? readAuthorityOriginalCurrentAid(o.currentAid, o.player, draft)
          : readAuthorityOriginalRegisteredPcWord(o.currentAid, this.#restore!.generation, o.player)
      check(!originalIsProne(parent.objectFlags, parent.type, aid), 'prone parent requires its native branch')
      check(originalCurrentAidAnimation(aid()) !== 5, 'concealed parent requires native40DA20')
      check(
        !recipient.dead && (recipient.objectFlags & 0x401903) === 0 && (recipient.critterFlags & 0x20000000) === 0,
        'current living source target required',
      )
      if (requireInjury) check(recipient.hitPointDamage > 0, 'current wounded source target required')
      unarmed.call(this.#context!, o.player, draft)
      if (restoreToken === undefined) readAuthorityOriginalSpellHealModifiers(o.modifiers, o.player, target, draft)
      else readAuthorityOriginalRegisteredHealModifiers(o.modifiers, this.#restore!.generation, o.player, target)
      return recipient.hitPointDamage
    }, restoreToken)
  }
  #requiresInjury(spellId: AuthorityOriginalItemSpellId): boolean {
    check(spellId === 150 || spellId === 189, 'selected item-spell definition required')
    if (spellId === 189) readOriginalSpellEyeCandyNativeFacts(this.#scope().eyeCandyContent, 189)
    return spellId === 150
  }
  #evaluateEligibilityBatch(
    requests: readonly { target: AuthorityEntity; spellId: AuthorityOriginalItemSpellId }[],
    restoreToken?: object,
  ): readonly AuthorityOriginalSpellUseEligibility[] {
    const byTarget = new Map<AuthorityEntity, { ok: true; damage: number } | { ok: false; reason: string }>()
    const results: AuthorityOriginalSpellUseEligibility[] = []
    for (let i = 0; i < requests.length; i++) {
      const { target, spellId } = requests[i]!
      let state = byTarget.get(target)
      if (!state) {
        try {
          state = { ok: true, damage: this.#ready(target, undefined, false, restoreToken) }
        } catch (error) {
          state = {
            ok: false,
            reason: error instanceof Error ? error.message : 'Current source spell use is unavailable',
          }
        }
        byTarget.set(target, state)
      }
      if (!state.ok) {
        results.push(Object.freeze({ ready: false, code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL', reason: state.reason }))
        continue
      }
      try {
        const requireInjury = this.#requiresInjury(spellId)
        if (requireInjury) check(state.damage > 0, 'current wounded source target required')
        results.push(Object.freeze({ ready: true }))
      } catch (error) {
        results.push(
          Object.freeze({
            ready: false,
            code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL',
            reason: error instanceof Error ? error.message : 'Current source spell use is unavailable',
          }),
        )
      }
    }
    return Object.freeze(results)
  }
  readUseEligibility(
    target: AuthorityEntity,
    spellId: AuthorityOriginalItemSpellId = 150,
  ): AuthorityOriginalSpellUseEligibility {
    this.#validate()
    try {
      this.#ready(target, undefined, this.#requiresInjury(spellId))
      return Object.freeze({ ready: true })
    } catch (error) {
      return Object.freeze({
        ready: false,
        code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL',
        reason: error instanceof Error ? error.message : 'Current source spell use is unavailable',
      })
    }
  }
  readUseEligibilities(
    requests: readonly { target: AuthorityEntity; spellId: AuthorityOriginalItemSpellId }[],
  ): readonly AuthorityOriginalSpellUseEligibility[] {
    this.#validate()
    return this.#evaluateEligibilityBatch(requests)
  }
  /** A private inventory projection may run after genuine same-epoch registry
   * apply, while its caller still owns undo. Full checkpoint/mixed installation
   * and ordinary public readers retain their existing exclusion barrier. */
  readAppliedRegistrationUseEligibility(
    generation: AuthorityOriginalSourceRestoreGeneration,
    target: AuthorityEntity,
    spellId: AuthorityOriginalItemSpellId = 150,
  ): AuthorityOriginalSpellUseEligibility {
    const work = this.#restore,
      o = this.#scope()
    check(
      work && work.generation === generation && work.phase === 'applied' && !this.#restoreTransitioning,
      'actual applied Source registration required for private projection',
    )
    const current = () => {
      check(
        this.#restore === work && work.phase === 'applied' && !this.#restoreTransitioning,
        'Source registration changed during private projection',
      )
      check(
        readAuthorityOriginalSourceRestore(generation, o, 'installed').mode === 'registration',
        'private projection cannot borrow a checkpoint restore',
      )
    }
    current()
    this.#validate(work.token)
    let result: AuthorityOriginalSpellUseEligibility
    try {
      this.#ready(target, undefined, this.#requiresInjury(spellId), work.token)
      result = Object.freeze({ ready: true })
    } catch (error) {
      result = Object.freeze({
        ready: false,
        code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL',
        reason: error instanceof Error ? error.message : 'Current source spell use is unavailable',
      })
    }
    current()
    this.#validate(work.token)
    current()
    return result
  }
  readAppliedRegistrationUseEligibilities(
    generation: AuthorityOriginalSourceRestoreGeneration,
    requests: readonly { target: AuthorityEntity; spellId: AuthorityOriginalItemSpellId }[],
  ): readonly AuthorityOriginalSpellUseEligibility[] {
    const work = this.#restore,
      o = this.#scope()
    check(
      work && work.generation === generation && work.phase === 'applied' && !this.#restoreTransitioning,
      'actual applied Source registration required for private projection',
    )
    const current = () => {
      check(
        this.#restore === work && work.phase === 'applied' && !this.#restoreTransitioning,
        'Source registration changed during private projection',
      )
      check(
        readAuthorityOriginalSourceRestore(generation, o, 'installed').mode === 'registration',
        'private projection cannot borrow a checkpoint restore',
      )
    }
    current()
    this.#validate(work.token)
    const results = this.#evaluateEligibilityBatch(requests, work.token)
    current()
    this.#validate(work.token)
    current()
    return results
  }
  /** Before real ItemUsed/ConsumeFood. No soon-retired item lease/signature is
   * retained: Ownership owns removal and this guard reviews the final actual
   * dense, unarmed candidate list after that removal. */
  assertUseReady(
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
    spellId: AuthorityOriginalItemSpellId = 150,
  ): void {
    this.#validate()
    this.#active(draft)
    draft.guard(() => {
      this.#ready(target, draft, this.#requiresInjury(spellId))
      // The initial draft read authenticates the selected Resources candidate.
      // Its own before/after guards permit this draft's Heal to remove injury;
      // later phases still recheck living/parent/source/unarmed/skill facts.
      const review = () => {
        this.#validate()
        this.#ready(target, undefined, false)
        unarmed.call(this.#context!, this.#scope().player, draft)
        assertAuthorityOriginalCurrentAid(this.#scope().currentAid, this.#scope().resources)
      }
      draft.enlist({ preflightApply: review, apply: review, rollback() {}, publish: review })
    })
  }
  initialTurnAllows(input: OriginalSpell150Invocation<AuthorityEntity>, draft: ScriptTransactionDraft): boolean {
    this.#active(draft)
    return this.#checked(() => {
      if (!input.parent || !input.target) return false
      this.#parent(input.parent)
      this.#target(input.target)
      this.#read(input.parent, draft)
      return true
    })
  }
  initialRangeAllows(
    input: OriginalSpell150Invocation<AuthorityEntity>,
    distance: number,
    draft: ScriptTransactionDraft,
  ): boolean {
    this.#active(draft)
    return this.#checked(() => {
      if (!input.parent || !input.target) return false
      this.#parent(input.parent)
      this.#target(input.target)
      return authoritySpellRangeAllows(
        this.#scope().admission,
        {
          from: this.#read(input.parent, draft).location,
          target: input.target,
          targetLocation: this.#read(input.target, draft).location,
          range: distance,
        },
        draft,
      )
    })
  }
  initialRayAllows(input: OriginalSpell150Invocation<AuthorityEntity>, draft: ScriptTransactionDraft): boolean {
    this.#active(draft)
    return this.#checked(() => {
      if (!input.parent || !input.target) return false
      this.#parent(input.parent)
      this.#target(input.target)
      return authoritySpellRayAllows(
        this.#scope().admission,
        { parent: input.parent, target: input.target, targetLocation: this.#read(input.target, draft).location },
        draft,
      )
    })
  }
  bypassesInitialTargetPredicate(actor: AuthorityEntity, draft: ScriptTransactionDraft): boolean {
    return this.#checked(() => this.#read(actor, draft).type === 15)
  }
  isProne(actor: AuthorityEntity, draft: ScriptTransactionDraft): boolean {
    this.#active(draft)
    this.#parent(actor)
    return this.#checked(() => {
      const row = this.#read(actor, draft)
      return originalIsProne(row.objectFlags, row.type, () =>
        readAuthorityOriginalCurrentAid(this.#scope().currentAid, actor, draft),
      )
    })
  }
  isConcealed(actor: AuthorityEntity, draft: ScriptTransactionDraft): boolean {
    this.#active(draft)
    this.#parent(actor)
    return this.#checked(() => {
      const row = this.#read(actor, draft)
      if (row.type !== 15 && row.type !== 16) return false
      if (originalCurrentAidAnimation(readAuthorityOriginalCurrentAid(this.#scope().currentAid, actor, draft)) === 5)
        fail('concealment selector5 requires native40DA20')
      return false
    })
  }
  spendActionPoints(actor: AuthorityEntity, amount: 4, draft: ScriptTransactionDraft): boolean {
    this.#active(draft)
    this.#parent(actor)
    return this.#checked(() => {
      this.#read(actor, draft)
      check(amount === 4, 'selected AP4 required')
      return true
    }) //4B7CD0 real-time return1
  }
  heal(target: AuthorityEntity, amount: number, parent: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#active(draft)
    this.#parent(parent)
    this.#target(target)
    this.#checked(() => {
      const o = this.#scope()
      check(amount === 20 && !this.#read(target, draft).dead, 'only source Salve20 living-target Heal is selected')
      prepareContext.call(this.#context!, parent, target, draft)
      healHp.call(o.resources, this.#targetId(target), amount, draft)
      livingTail.call(this.#context!, target, draft)
      readAuthorityOriginalCurrentAid(o.currentAid, parent, draft)
    })
  }
  /** Startup composition with the actual Server. This retains no callback or
   * caller-provided resource/effect service. Every operation reauthenticates
   * that Server's private factory, run owner and current transaction. */
  bindTimedComponentServer(server: AuthorityServer): void {
    check(this.#timedServer === null, 'timed component Server is already bound')
    // Server imports the genuine Backend/World classes. Resolve this reverse
    // edge only after module initialization, then retain the captured exports.
    const services = require('./AuthorityServer') as TimedComponentServices
    services.assertAuthorityOriginalTimedSpellComponentOwner(server, this)
    this.#timedServices = Object.freeze({
      assertAuthorityOriginalTimedSpellComponentOwner: services.assertAuthorityOriginalTimedSpellComponentOwner,
      assertAuthorityOriginalTimedSpellComponentRun: services.assertAuthorityOriginalTimedSpellComponentRun,
      stageAuthorityOriginalTimedSpellComponent: services.stageAuthorityOriginalTimedSpellComponent,
    })
    this.#timedServer = new WeakRef(server)
  }
  #timedOwner(): AuthorityServer {
    const server = this.#timedServer?.deref()
    check(server, 'actual timed component Server required')
    this.#timedServices!.assertAuthorityOriginalTimedSpellComponentOwner(server, this)
    return server
  }
  invigoratorEffect(
    token: AuthorityOriginalSpellRun,
    target: AuthorityEntity,
    effect: 318,
    cause: 6 | null,
    draft: ScriptTransactionDraft,
  ): void {
    const server = this.#timedOwner()
    this.#active(draft)
    this.#target(target)
    draft.guard(() =>
      this.#checked(() => {
        check(effect === 318 && (cause === 6 || cause === null), 'selected effect318/cause6 required')
        this.#timedServices!.stageAuthorityOriginalTimedSpellComponent(
          server,
          this,
          token,
          target,
          cause === null ? 'remove' : 'add',
          draft,
        )
      }),
    )
  }
  invigoratorHeal(
    token: AuthorityOriginalSpellRun,
    target: AuthorityEntity,
    amount: 25,
    parent: AuthorityEntity,
    flags: 0,
    damageType: 0 | 4,
    draft: ScriptTransactionDraft,
  ): void {
    const server = this.#timedOwner()
    this.#active(draft)
    this.#parent(parent)
    this.#target(target)
    draft.guard(() =>
      this.#checked(() => {
        check(
          amount === 25 && flags === 0 && (damageType === 0 || damageType === 4),
          'selected Invigorator Heal25 required',
        )
        this.#timedServices!.assertAuthorityOriginalTimedSpellComponentRun(
          server,
          this,
          token,
          target,
          damageType === 0 ? 'hp' : 'fatigue',
          draft,
        )
        check(!this.#read(target, draft).dead, 'selected living Invigorator Heal25 required')
        prepareContext.call(this.#context!, parent, target, draft)
        this.#timedServices!.stageAuthorityOriginalTimedSpellComponent(
          server,
          this,
          token,
          target,
          damageType === 0 ? 'hp' : 'fatigue',
          draft,
        )
        livingTail.call(this.#context!, target, draft)
        readAuthorityOriginalCurrentAid(this.#scope().currentAid, parent, draft)
      }),
    )
  }
  invigoratorEyeCandy(
    token: AuthorityOriginalSpellRun,
    target: AuthorityEntity,
    spell: 189,
    component: 2,
    playFlags: 0 | 1,
    draft: ScriptTransactionDraft,
  ): void {
    const server = this.#timedOwner()
    this.#active(draft)
    this.#target(target)
    draft.guard(() =>
      this.#checked(() => {
        check(
          spell === 189 && component === 2 && (playFlags === 0 || playFlags === 1),
          'selected Invigorator EyeCandy required',
        )
        this.#timedServices!.assertAuthorityOriginalTimedSpellComponentRun(
          server,
          this,
          token,
          target,
          playFlags === 0 ? 'fx-forward' : 'fx-reverse',
          draft,
        )
        this.#read(target, draft)
        play.call(this.#eyeCandy!, this.#targetId(target), spell, component, draft, playFlags)
      }),
    )
  }
  playSpellEyeCandy(target: AuthorityEntity, spell: 150, component: 2, draft: ScriptTransactionDraft): void {
    this.#active(draft)
    this.#target(target)
    this.#checked(() => {
      this.#read(target, draft)
      play.call(this.#eyeCandy!, this.#targetId(target), spell, component, draft)
    })
  }
  removeOverlay(actor: AuthorityEntity, kind: 6 | 7 | 8, index: number, draft: ScriptTransactionDraft): void {
    this.#active(draft)
    this.#checked(() => {
      this.#read(actor, draft)
      removeOverlay.call(
        this.#scope().overlayPool,
        actor === this.#scope().player ? '0' : actor.sourcePath,
        kind,
        index,
        draft,
      )
    })
  }
  removeLight(actor: AuthorityEntity, index: number, draft: ScriptTransactionDraft): void {
    this.#active(draft)
    this.#checked(() => {
      this.#read(actor, draft)
      check(index === 0 || index === 1 || index === 2 || index === 3, 'overlay light index0..3 required')
      removeLight.call(this.#scope().overlayLights, actor, index, draft)
    })
  }
  notifyRetired(parent: AuthorityEntity, target: AuthorityEntity, runId: number, draft: ScriptTransactionDraft): void {
    this.#active(draft)
    this.#parent(parent)
    this.#target(target)
    this.#checked(() => {
      this.#read(parent, draft)
      this.#read(target, draft)
      let published = false
      draft.enlist({
        apply() {},
        rollback() {},
        publish: () => {
          if (published) return
          published = true
          this.#validate()
          const result: unknown = this.#scope().retired(parent, target, runId)
          if (result !== undefined) {
            void Promise.resolve(result).catch(() => {})
            fail('retirement notification must return synchronously without a result')
          }
          assertAuthorityOriginalCurrentAid(this.#scope().currentAid, this.#scope().resources)
        },
      })
    })
  }
  turnBased(): boolean {
    this.#scope()
    return false
  }
  /** Only the captured Casting restore reader may use this phase review.
   * The genuine generation and THIS owner's outstanding work must agree;
   * normal gameplay never receives the private restore token. */
  reviewRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    phase: AuthorityOriginalSpellBackendRestorePhase,
  ): void {
    check(!this.#restoreTransitioning, 'source backend restore transition is nonreentrant')
    this.#restoreTransitioning = true
    try {
      const o = this.#scope(),
        work = this.#restore
      check(
        phase === 'before' || phase === 'installed' || phase === 'publication',
        'source restore review phase differs',
      )
      check(
        work
          ? work.generation === generation && work.phase === (phase === 'before' ? 'prepared' : 'applied')
          : phase === 'before' && !this.#restoreReservation,
        'source backend has no matching prepared restore',
      )
      check(
        readAuthorityOriginalSourceRestore(generation, o, phase).mode === 'restore',
        'Casting requires a Resource restore generation',
      )
      this.#validate(work?.token)
      readAuthorityOriginalSourceRestore(generation, o, phase)
      // Generation Resource reviews can call progression providers. Finish
      // with only captured source/Pool storage guards, after those reviews.
      assertAuthorityOriginalCurrentAid(o.currentAid, o.resources)
      poolBindings.call(o.overlayPool, o.map, [
        { id: '0', entity: o.player },
        { id: o.target.sourcePath, entity: o.target },
      ])
      check(this.#options === o && this.#restore === work, 'source backend changed during restore review')
    } finally {
      this.#restoreTransitioning = false
    }
  }
  /** Owner bindings only. Root joins generation -> bindings -> Pool restore
   * after the common reference/light prefix. Outer rollback-complete tails run
   * Backend -> Pool -> generation, then the caller validates the full Backend. */
  prepareRestoreBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
    pcImage?: unknown,
    native?: {
      readonly world: import('./AuthorityOriginalSpellWorld').default
      readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
      readonly draft: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft
    },
    nativeCombat?: import('./AuthorityOriginalSpellWorld').default,
    corpse?: Parameters<typeof prepareAidBinding>[5],
    npcCorpse?: Parameters<typeof prepareAidBinding>[6],
    stationaryWorld?: import('./AuthorityOriginalSpellWorld').default,
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      !this.#restore && !this.#restoreReservation && this.#activeReads === 0,
      'another source backend restore is outstanding',
    )
    const token = Object.freeze({})
    this.#restoreReservation = token
    let work: SourceBackendRestore | undefined
    try {
      this.#validate(token)
      const o = this.#scope()
      readAuthorityOriginalSourceRestore(generation, o, 'before')
      this.#validate(token)
      check(
        this.#restoreReservation === token && !this.#restore && this.#activeReads === 0,
        'source backend preparation changed during provider read',
      )
      work = { token, generation, phase: 'prepared' }
      this.#restore = work
      work.aid = prepareAidBinding(
        o.currentAid,
        generation,
        pcImage,
        native,
        nativeCombat,
        corpse,
        npcCorpse,
        stationaryWorld,
      )
      work.modifiers = prepareModifierBinding.call(o.modifiers, generation, o.target, o.scripts, native, nativeCombat)
      check(
        this.#restoreReservation === token && this.#restore === work,
        'source backend preparation changed during owner preparation',
      )
    } catch (error) {
      try {
        work?.modifiers?.discard()
        work?.aid?.discard()
      } finally {
        if (this.#restore === work) this.#restore = null
      }
      throw error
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
        check(current, 'source backend owner expired')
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
    check(!this.#restoreTransitioning, 'source backend restore transition is nonreentrant')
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
      check(operation === 'discard' && this.#retiredRestores.has(token), 'source backend restore expired')
      return
    }
    check(work.token === token && work.aid && work.modifiers, 'foreign or incomplete source backend restore')
    const o = this.#scope(),
      release = () => {
        this.#retiredRestores.add(token)
        this.#restore = null
      }
    if (operation === 'preflightApply') {
      check(work.phase === 'prepared', 'backend restore no longer prepared')
      readAuthorityOriginalSourceRestore(work.generation, o, 'before')
      work.aid.preflightApply()
      work.modifiers.preflightApply()
      return
    }
    if (operation === 'apply') {
      check(work.phase === 'prepared', 'backend restore apply is terminal')
      readAuthorityOriginalSourceRestore(work.generation, o, 'installed')
      work.phase = 'applying'
      work.aid.apply()
      work.modifiers.apply()
      work.phase = 'applied'
      return
    }
    if (operation === 'preflightRollback') {
      check(['prepared', 'applying', 'applied'].includes(work.phase), 'backend restore undo is terminal')
      work.modifiers.preflightRollback()
      work.aid.preflightRollback()
      return
    }
    if (operation === 'rollback') {
      check(['prepared', 'applying', 'applied'].includes(work.phase), 'backend restore undo is terminal')
      work.modifiers.preflightRollback()
      work.aid.preflightRollback()
      work.modifiers.rollback()
      work.aid.rollback()
      work.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(work.phase === 'undone', 'backend outer rollback not pending')
      readAuthorityOriginalSourceRestore(work.generation, o, 'rollback-complete')
      // Pool remains quarantined until its following outer tail. Public entry
      // still performs full validation and refuses that incomplete dependency.
      work.aid.rollbackComplete()
      work.modifiers.rollbackComplete()
      release()
      return
    }
    if (operation === 'publish') {
      check(work.phase === 'applied', 'unapplied backend restore publication')
      const failures: unknown[] = []
      try {
        work.aid.publish()
      } catch (error) {
        failures.push(error)
      }
      try {
        work.modifiers.publish()
      } catch (error) {
        failures.push(error)
      }
      try {
        this.#validate(token)
      } catch (error) {
        failures.push(error)
      } finally {
        release()
      }
      if (failures.length) throw new AggregateError(failures, 'Source backend restore publication failed')
      return
    }
    if (work.phase === 'undone') return // common derived release precedes outer rewind
    check(work.phase === 'prepared', 'finish backend restore before release')
    work.modifiers.discard()
    work.aid.discard()
    release()
  }
  dispose(): void {
    check(!this.#restoreTransitioning, 'source backend restore transition is nonreentrant')
    this.#context?.dispose()
    this.#facts?.dispose()
    this.#context = null
    this.#facts = null
    this.#eyeCandy = null
    this.#timedServer = null
    this.#timedServices = null
    this.#options = null
    this.#restore = null
    this.#restoreReservation = null
    this.#retiredRestores = new WeakSet()
  }
}

const privateItemEligibility = AuthorityOriginalItemSpellBackend.prototype.readUseEligibility,
  privateItemEligibilities = AuthorityOriginalItemSpellBackend.prototype.readUseEligibilities,
  privateRegisteredItemEligibility = AuthorityOriginalItemSpellBackend.prototype.readAppliedRegistrationUseEligibility,
  privateRegisteredItemEligibilities =
    AuthorityOriginalItemSpellBackend.prototype.readAppliedRegistrationUseEligibilities
export function readAuthorityOriginalPrivateItemEligibility(
  owner: AuthorityOriginalItemSpellBackend,
  target: AuthorityEntity,
  spellId: AuthorityOriginalItemSpellId = 150,
): AuthorityOriginalSpellUseEligibility {
  return Reflect.apply(privateItemEligibility, owner, [target, spellId])
}
export function readAuthorityOriginalPrivateItemEligibilities(
  owner: AuthorityOriginalItemSpellBackend,
  requests: readonly { target: AuthorityEntity; spellId: AuthorityOriginalItemSpellId }[],
): readonly AuthorityOriginalSpellUseEligibility[] {
  return Reflect.apply(privateItemEligibilities, owner, [requests])
}
export function readAuthorityOriginalRegisteredItemEligibility(
  owner: AuthorityOriginalItemSpellBackend,
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
  spellId: AuthorityOriginalItemSpellId = 150,
): AuthorityOriginalSpellUseEligibility {
  return Reflect.apply(privateRegisteredItemEligibility, owner, [generation, target, spellId])
}
export function readAuthorityOriginalRegisteredItemEligibilities(
  owner: AuthorityOriginalItemSpellBackend,
  generation: AuthorityOriginalSourceRestoreGeneration,
  requests: readonly { target: AuthorityEntity; spellId: AuthorityOriginalItemSpellId }[],
): readonly AuthorityOriginalSpellUseEligibility[] {
  return Reflect.apply(privateRegisteredItemEligibilities, owner, [generation, requests])
}

const sourceRestoreReview = AuthorityOriginalItemSpellBackend.prototype.reviewRestoreBinding
const timedServerBinding = AuthorityOriginalItemSpellBackend.prototype.bindTimedComponentServer
export function bindAuthorityOriginalTimedSpellComponentServer(
  owner: AuthorityOriginalItemSpellBackend,
  server: AuthorityServer,
): void {
  timedServerBinding.call(owner, server)
}
/** Captured genuine receiver, not a caller-selected validation callback. */
export function assertAuthorityOriginalItemSpellBackendRestore(
  owner: AuthorityOriginalItemSpellBackend,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSpellBackendRestorePhase,
): void {
  check(owner instanceof AuthorityOriginalItemSpellBackend && !types.isProxy(owner), 'genuine source Backend required')
  sourceRestoreReview.call(owner, generation, phase)
}
