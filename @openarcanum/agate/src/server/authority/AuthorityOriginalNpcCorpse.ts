// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from './AuthorityServer'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type AuthorityScripts from './AuthorityScripts'
import type AuthorityResources from './AuthorityResources'
import type AuthorityItemLifecycle from './AuthorityItemLifecycle'
import { readAuthorityResourceOriginalNpcDeath } from './AuthorityResources'
import type AuthorityObjectLights from './AuthorityObjectLights'
import type AuthorityEyeCandyPool from './AuthorityEyeCandyPool'
import type AuthoritySourceGroundOrder from './AuthoritySourceGroundOrder'
import type AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import type InventoryOwnership from './InventoryOwnership'
import type Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import Flags from '../../shared/Flags'
import type { PreparedAuthorityResources } from './AuthorityResources'
import { readAuthorityResourcePreparedNpcDeath } from './AuthorityResources'
import type { OriginalNpcDeathCheckpoint } from './OriginalNpcDeathCheckpoint'
import { validateOriginalNpcCorpseDeath } from './OriginalNpcCorpseCheckpoint'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { ScriptTransactionDraft, ScriptCorpseDecayEvent } from '../../shared/scripting/ScriptApi'
import { assertScriptHostEventDispatch, assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import { dispatchOriginalCorpseDecay } from '../combat/OriginalCorpseDecay'
import { destroyOriginalCritter } from '../combat/OriginalCritterDestruction'
import type AuthorityWholeItemDrop from './AuthorityWholeItemDrop'
import { spillAuthorityOriginalInventory, spillAuthorityOriginalInvulnerableInventory } from './AuthorityWholeItemDrop'
import { readOriginalNpcCorpseCheckpoint, type OriginalNpcCorpseCheckpoint } from './OriginalNpcCorpseCheckpoint'
import type { AuthorityItemSpatialOperation } from './AuthorityItemSpatialOperations'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'

export interface AuthorityNpcCorpseServices {
  readonly world: AuthorityOriginalSpellWorld
  readonly native: AuthorityOriginalAttackNative
  readonly player: AuthorityEntity
  readonly actor: AuthorityEntity
  readonly map: AuthorityMap
  readonly manager: Manager
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly lights: AuthorityObjectLights
  readonly pool: AuthorityEyeCandyPool
  readonly references: AuthorityRuntimeReferences
  readonly ground: AuthoritySourceGroundOrder
  readonly drops: AuthorityWholeItemDrop
  readonly ownership: InventoryOwnership
  readonly items: AuthorityItemLifecycle
}
type Phase = 'preparing' | 'applied' | 'undone' | 'published' | 'discarded'
interface Work {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly before: OriginalNpcCorpseCheckpoint | null
  after: OriginalNpcCorpseCheckpoint
  phase: Phase
  physical?: PreparedAuthoritySpatialMoves
  bodyApplied: boolean
  operations: readonly AuthorityItemSpatialOperation[]
}
export type NpcCorpseOperation =
  | 'admission'
  | 'remove'
  | 'ai'
  | 'animations'
  | 'spells'
  | 'notice'
  | 'presentation'
  | 'reaction-pc'
  | 'reaction-notice'
  | 'seal-party'
function fail(s: string): never {
  throw Object.assign(new Error('Original NPC corpse: ' + s), { code: 'UNSUPPORTED_ORIGINAL_NPC_CORPSE' })
}
function check(v: unknown, s: string): asserts v {
  if (!v) fail(s)
}
const apply = Reflect.apply,
  values = Set.prototype.values,
  add = Set.prototype.add,
  remove = Set.prototype.delete
const restoreLifecycles = new WeakMap<
  PreparedAuthoritySpatialMoves,
  { owner: WeakRef<AuthorityOriginalNpcCorpse>; lifecycle: Readonly<{ actor: AuthorityEntity; destroyed(): boolean }> }
>()
/** Owns only genuine NPC corpse24 consumption and its physical Destroyed bit.
 * Inventory, animation, spells, References and presentation keep their owners. */
export default class AuthorityOriginalNpcCorpse {
  #server: WeakRef<AuthorityServer> | null
  readonly #bindings: AuthorityNpcCorpseServices
  #state: OriginalNpcCorpseCheckpoint | null = null
  #pending: Work | null = null
  #restoring: object | null = null
  #active: Readonly<{
    work: Work
    event: Readonly<ScriptCorpseDecayEvent>
    operation: NpcCorpseOperation | null
  }> | null = null
  constructor(server: AuthorityServer, token: object) {
    this.#server = new WeakRef(server)
    this.#bindings = (require('./AuthorityServer') as typeof import('./AuthorityServer')).readAuthorityNpcCorpseFactory(
      server,
      token,
    )
  }
  #live(): AuthorityNpcCorpseServices {
    const server = this.#server?.deref()
    check(server, 'owner retired')
    const actual = (require('./AuthorityServer') as typeof import('./AuthorityServer')).readAuthorityNpcCorpseServices(
      server,
      this,
    )
    for (const key of Object.keys(this.#bindings) as (keyof AuthorityNpcCorpseServices)[])
      check(actual[key] === this.#bindings[key], 'actual world services changed: ' + key)
    return actual
  }
  consumed(draft?: ScriptTransactionDraft): boolean {
    const s = this.#live()
    if (draft) assertScriptFinalizingDraft(s.scripts.engine, draft)
    return !!(draft && this.#pending?.draft.deref() === draft ? this.#pending.after : this.#state)
  }
  snapshot(): OriginalNpcCorpseCheckpoint | null {
    const s = this.#live()
    check(!this.#pending && !this.#restoring, 'finish corpse transaction before capture')
    this.#body()
    if (this.#state) {
      const r = readAuthorityResourceOriginalNpcDeath(s.resources, s.actor)
      check(r, 'actual NPC death Resource required')
      const d = r.result.decay
      check(
        r.result.outcome === 'completed' &&
          r.healthSequence === this.#state.healthSequence &&
          d &&
          d.dueMs === this.#state.dueMs &&
          d.scheduledAtSeconds === this.#state.scheduledAtSeconds,
        'corpse lost its actual death Resource provenance',
      )
    }
    return this.#state
  }
  #body(): boolean {
    const s = this.#live(),
      destroyed = s.actor.base.flags.has('Destroyed'),
      work = this.#pending
    const expected = work?.physical
      ? work.bodyApplied
        ? work.after.destroyed
        : (work.before?.destroyed ?? false)
      : (this.#state?.destroyed ?? false)
    const server = this.#server!.deref()!,
      direct = (
        require('./AuthorityServer') as typeof import('./AuthorityServer')
      ).readAuthorityNpcDirectPhysicalExpected(server, this, s.actor)
    check(destroyed === (expected || direct), 'physical Destroyed flag changed outside its owner')
    return destroyed
  }
  destroyed(): boolean {
    return this.#body()
  }
  physicalExpected(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity): boolean {
    const s = this.#live()
    check(s.world === world, 'actual corpse World required')
    if (s.actor !== actor) return false
    const w = this.#pending
    return w?.physical
      ? w.bodyApplied
        ? w.after.destroyed
        : (w.before?.destroyed ?? false)
      : (this.#state?.destroyed ?? false)
  }

  #draftDestroyed(draft?: ScriptTransactionDraft): boolean {
    const live = this.#live()
    if (draft) live.scripts.engine.assertDraft(draft)
    this.#body()
    const pending = this.#pending
    if (draft && pending?.draft.deref() === draft) {
      check(pending.phase === 'preparing', 'NPC corpse draft projection requires its preparing phase')
      return pending.after.destroyed
    }
    return this.#state?.destroyed ?? false
  }
  destroyedForDraft(draft: ScriptTransactionDraft): boolean {
    return this.#draftDestroyed(draft)
  }
  itemLifecycleBinding(
    items: AuthorityItemLifecycle,
  ): Readonly<{ actorId: string; isDestroyed(draft?: ScriptTransactionDraft): boolean }> {
    const s = this.#live()
    check(s.items === items && items.ownership === s.ownership, 'actual NPC corpse item lifecycle required')
    const owner = new WeakRef(this)
    return Object.freeze({
      actorId: s.actor.sourcePath,
      isDestroyed: (draft?: ScriptTransactionDraft) => {
        const current = owner.deref()
        check(current, 'NPC corpse lifecycle owner retired')
        const live = current.#live()
        check(live.items === items, 'NPC corpse item lifecycle changed')
        return current.#draftDestroyed(draft)
      },
    })
  }
  overlayLifecycle(
    pool: AuthorityEyeCandyPool,
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): Readonly<{ actor: AuthorityEntity; destroyed(): boolean }> {
    const s = this.#live(),
      w = this.#pending
    assertScriptFinalizingDraft(s.scripts.engine, draft)
    check(
      s.pool === pool &&
        s.world === world &&
        w &&
        w.draft.deref() === draft &&
        w.phase === 'preparing' &&
        !this.#active,
      'actual finalizing corpse overlay lifecycle required',
    )
    const owner = new WeakRef(this)
    return Object.freeze({
      actor: s.actor,
      destroyed: () => {
        const live = owner.deref()
        check(live, 'corpse overlay owner retired')
        live.#live()
        check(
          (live.#pending === w && ['preparing', 'applied'].includes(w.phase)) ||
            (w.phase === 'published' && live.#state === w.after) ||
            (w.phase === 'undone' && live.#state === w.before),
          'corpse overlay lifecycle expired',
        )
        return live.#body()
      },
    })
  }
  restoreLifecycle(
    pool: AuthorityEyeCandyPool,
    world: AuthorityOriginalSpellWorld,
    restore: PreparedAuthoritySpatialMoves,
  ): Readonly<{ actor: AuthorityEntity; destroyed(): boolean }> {
    const s = this.#live(),
      proof = restoreLifecycles.get(restore)
    check(
      s.pool === pool && s.world === world && proof?.owner.deref() === this,
      'actual corpse restore lifecycle required',
    )
    proof.lifecycle.destroyed()
    return proof.lifecycle
  }
  scriptSlotRegistration(scripts: AuthorityScripts, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    const s = this.#live()
    check(s.scripts === scripts && s.world === world, 'actual corpse Scripts required')
    return Object.freeze({
      manager: s.manager,
      actor: s.actor,
      ownership: s.ownership,
      lifecycle: this.overlayLifecycle(s.pool, world, draft),
    })
  }
  operation(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    operation: NpcCorpseOperation,
  ): AuthorityNpcCorpseServices {
    const s = this.#live(),
      active = this.#active
    check(
      s.world === world &&
        active &&
        active.work === this.#pending &&
        active.work.draft.deref() === draft &&
        active.operation === operation &&
        active.work.phase === 'preparing',
      'actual executing corpse operation required',
    )
    assertScriptHostEventDispatch(s.scripts.engine, draft, active.event)
    return s
  }
  activeWorld(draft: ScriptTransactionDraft): AuthorityOriginalSpellWorld {
    const s = this.#live()
    check(this.#active?.work.draft.deref() === draft, 'actual active corpse frame required')
    return s.world
  }
  history(references: AuthorityRuntimeReferences, actor: AuthorityEntity): AuthorityNpcCorpseServices {
    const s = this.#live()
    check(
      s.references === references && s.actor === actor && this.#body() && this.#state?.destroyed,
      'actual retained destroyed NPC history required',
    )
    return s
  }
  #port<T>(work: Work, event: Readonly<ScriptCorpseDecayEvent>, operation: NpcCorpseOperation, body: () => T): T {
    check(this.#active?.work === work && this.#active.operation === null, 'corpse operation reentry')
    this.#active = Object.freeze({ work, event, operation })
    try {
      return body()
    } finally {
      this.#active = Object.freeze({ work, event, operation: null })
    }
  }
  dispatch(event: Readonly<ScriptCorpseDecayEvent>, draft: ScriptTransactionDraft): void {
    const s = this.#live()
    assertScriptHostEventDispatch(s.scripts.engine, draft, event)
    draft.guard(() => {
      check(
        !this.#pending &&
          !this.#active &&
          event.kind === 'original-corpse-decay' &&
          event.nativeType === 24 &&
          event.holderId === s.actor.sourcePath &&
          !this.#state,
        'actual unconsumed NPC corpse event required',
      )
      this.#body()
      const r = readAuthorityResourceOriginalNpcDeath(s.resources, s.actor)
      check(r, 'actual NPC death Resource required')
      const d = r.result.decay
      check(
        r.result.outcome === 'completed' &&
          d &&
          d.scheduledAtSeconds === event.scheduledAtSeconds &&
          d.dueMs <= draft.gameClockMs(),
        'corpse event differs from its actual death request',
      )
      const after = readOriginalNpcCorpseCheckpoint({
        version: 1,
        profile: 'original-source-npc-corpse-v1',
        actorId: s.actor.sourcePath,
        healthSequence: r.healthSequence,
        scheduledAtSeconds: d.scheduledAtSeconds,
        dueMs: d.dueMs,
        consumedAtMs: draft.gameClockMs(),
        destroyed: false,
      })!
      const w: Work = {
        draft: new WeakRef(draft),
        before: this.#state,
        after,
        phase: 'preparing',
        bodyApplied: false,
        operations: [],
      }
      this.#pending = w
      try {
        draft.enlist({
          apply: () => {
            check(
              this.#pending === w && w.phase === 'preparing' && this.#state === w.before,
              'corpse metadata candidate changed',
            )
            this.#state = w.after
            w.phase = 'applied'
          },
          rollback: () => {
            check(!w.bodyApplied, 'undo physical corpse before metadata')
            if (w.phase === 'applied') this.#state = w.before
            w.phase = 'undone'
            if (this.#pending === w) this.#pending = null
          },
          publish: () => {
            check(w.phase === 'applied' && this.#state === w.after, 'corpse metadata publication changed')
            w.phase = 'published'
            if (this.#pending === w) this.#pending = null
          },
          discard: () => {
            check(w.phase !== 'applied', 'undo corpse metadata before discard')
            if (this.#pending === w) this.#pending = null
          },
        })
      } catch (error) {
        if (this.#pending === w) this.#pending = null
        throw error
      }
      const invocation = Object.freeze({
          scriptId: 'engine:original-npc-corpse24',
          attacheeId: s.actor.sourcePath,
          triggererId: s.actor.sourcePath,
          playerId: s.player.id,
        }),
        world = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
        cleanup = (operation: NpcCorpseOperation) =>
          this.#port(w, event, operation, () => world.performAuthorityNpcCorpseCleanup(s.world, this, operation, draft))
      this.#active = Object.freeze({ work: w, event, operation: null })
      try {
        // Reserve the existing Source read receipt before the spill may enlist
        // a new Manager registry. Its semantic cleanup still follows43CCA0.
        cleanup('admission')
        const result = dispatchOriginalCorpseDecay(
          {
            guard: fn => draft.guard(fn),
            objectType: id => {
              check(id === s.actor.sourcePath && s.actor.base.type === 'Npc', 'actual NPC corpse TYPE required')
              return 16
            },
            isDead: () => 1,
            spillInventory: (id, mode) => {
              check(id === s.actor.sourcePath && mode === 1, 'actual corpse spill operands required')
              spillAuthorityOriginalInventory(s.drops, id, mode, draft, invocation)
            },
            destroy: () => {
              let depth = 0
              const flags = () => s.ground.read(s.references.handleFor(s.actor)!).facts.baseFlags
              destroyOriginalCritter({
                guard: fn => draft.guard(fn),
                editorMode: () => false,
                objectFlags: flags,
                objectType: () => 16,
                destroyHook: () => {
                  const binding = draft.attachmentBinding(s.actor.sourcePath + '#2')
                  return (
                    !binding ||
                    draft.invoke({
                      scriptId: binding.scriptId,
                      attachmentId: binding.id,
                      attachmentPoint: 2,
                      triggererId: s.actor.sourcePath,
                      attacheeId: s.actor.sourcePath,
                      extraId: null,
                      playerId: s.player.id,
                    })
                  )
                },
                processingAllowed: () => true,
                multiplayerFlags: () => 0,
                notifyRemoteDestruction: () => fail('legacy network destruction requires its owner'),
                enterProcessing: () => {
                  depth++
                },
                redrawBeforeDestruction: () => {},
                removeCritter: () => cleanup('remove') as number,
                cancelCritterAiEvents: () => {
                  cleanup('ai')
                },
                firstReactionPc: () => cleanup('reaction-pc') as string | null,
                notifyReactionPc: (pc, mode) => {
                  check(mode === 0, 'actual NPC reaction mode0 required')
                  this.#port(w, event, 'reaction-notice', () =>
                    world.performAuthorityNpcCorpseCleanup(s.world, this, 'reaction-notice', draft, pc),
                  )
                },
                spillInvulnerableInventory: mode =>
                  spillAuthorityOriginalInvulnerableInventory(s.drops, s.actor.sourcePath, mode, draft, invocation),
                cancelAnimations: () => cleanup('animations') as number,
                stopSpells: () => {
                  cleanup('spells')
                },
                notifyDestroyed: () => {
                  cleanup('notice')
                },
                releasePresentation: () => {
                  this.#port(w, event, 'presentation', () => s.lights.stageNpcCorpseDestruction(this, draft))
                },
                setObjectFlags: value => {
                  check(value === (flags() | 1) >>> 0, 'exact final corpse Destroyed write required')
                  this.#stageBody(w, draft)
                },
                leaveProcessing: () => {
                  check(depth > 0, 'processing depth underflow')
                  depth--
                },
              })
              check(depth === 0, 'corpse processing depth leaked')
            },
            nullTargetDiagnostic: () => fail('NPC timer lost its target'),
            livingCritterDiagnostic: () => fail('NPC corpse target became living'),
          },
          s.actor.sourcePath,
        )
        check(result === 1, 'NPC corpse callback did not finish')
        cleanup('seal-party')
      } finally {
        this.#active = null
      }
    })
  }
  #stageBody(w: Work, draft: ScriptTransactionDraft): void {
    const s = this.#live()
    check(
      this.#pending === w && w.phase === 'preparing' && !w.physical && this.#active?.work === w,
      'actual once-only corpse flag write required',
    )
    const actor = s.actor,
      base = actor.base,
      flags = base.flags as Flags,
      set = flags._set,
      prototype = s.manager.prototypes.get(String(base.prototype)),
      prototypeFlags = prototype?.base.flags as Flags | undefined,
      lease = s.manager.captureEntityAllocation(actor as unknown as Entity),
      before = Array.from(apply(values, set, []) as IterableIterator<string>),
      prototypeBefore = prototypeFlags ? JSON.stringify([...prototypeFlags]) : ''
    check(
      prototype && prototypeFlags && set !== prototypeFlags._set && !before.includes('Destroyed'),
      'instance-owned live NPC flags required',
    )
    const handle = s.references.handleFor(actor)
    check(handle, 'actual NPC Reference required')
    const current = s.ground.read(handle),
      from = Object.freeze({
        map: s.map,
        location: current.pose.location,
        offset: current.facts.screenOffset,
        parent: null,
        facts: current.facts,
      }),
      to = Object.freeze({
        ...from,
        facts: Object.freeze({ ...from.facts, baseFlags: (from.facts.baseFlags | 1) >>> 0 }),
      })
    check(current.facts.type === 16, 'actual NPC Ground row required')
    w.operations = Object.freeze([Object.freeze({ kind: 'destroy' as const, actor, from, to })])
    w.after = Object.freeze({ ...w.after, destroyed: true })
    const body = (names: readonly string[]) => names.filter(n => n !== 'HasOverlays' && n !== 'HasUnderlays'),
      beforeBody = body(before),
      afterBody = [...beforeBody, 'Destroyed']
    const review = () => {
      check(
        lease.isCurrent() &&
          actor.base === base &&
          base.flags === flags &&
          flags._set === set &&
          s.manager.prototypes.get(String(base.prototype)) === prototype &&
          prototype.base.flags === prototypeFlags &&
          JSON.stringify([...prototypeFlags]) === prototypeBefore,
        'corpse flag allocation/prototype changed',
      )
      check(
        JSON.stringify(body(Array.from(apply(values, set, []) as IterableIterator<string>))) ===
          JSON.stringify(w.bodyApplied ? afterBody : beforeBody),
        'corpse flag prefix changed',
      )
    }
    w.physical = Object.freeze({
      preflightApply: () => {
        check(!w.bodyApplied, 'corpse body apply replay')
        review()
      },
      apply: () => {
        check(w.phase === 'applied' && !w.bodyApplied, 'corpse body requires actual metadata apply')
        review()
        apply(add, set, ['Destroyed'])
        w.bodyApplied = true
      },
      preflightRollback: review,
      rollback: () => {
        review()
        if (w.bodyApplied) apply(remove, set, ['Destroyed'])
        w.bodyApplied = false
      },
      publish: () => {
        check(w.bodyApplied, 'corpse body publication requires apply')
        review()
      },
      discard: () => {
        check(!w.bodyApplied || w.phase === 'published', 'undo corpse body before discard')
      },
    })
  }
  frame(
    draft: ScriptTransactionDraft,
  ):
    | Readonly<{ physical?: PreparedAuthoritySpatialMoves; operations: readonly AuthorityItemSpatialOperation[] }>
    | undefined {
    const s = this.#live()
    assertScriptFinalizingDraft(s.scripts.engine, draft)
    const w = this.#pending
    if (!w) return
    check(w.draft.deref() === draft && w.phase === 'preparing' && !this.#active, 'actual sealed corpse frame required')
    return Object.freeze({ ...(w.physical ? { physical: w.physical } : {}), operations: w.operations })
  }
  prepareRestore(
    raw: unknown,
    death: OriginalNpcDeathCheckpoint | null,
    resources: PreparedAuthorityResources,
  ): PreparedAuthoritySpatialMoves {
    const s = this.#live(),
      server = this.#server!.deref()!
    check(!this.#pending && !this.#active && !this.#restoring, 'corpse restore already reserved')
    ;(require('./AuthorityServer') as typeof import('./AuthorityServer')).assertAuthorityNpcCorpseRestore(
      server,
      this,
      raw,
      death,
      resources,
    )
    const after = readOriginalNpcCorpseCheckpoint(raw),
      prepared = readAuthorityResourcePreparedNpcDeath(s.resources, s.actor, resources)
    validateOriginalNpcCorpseDeath(after, death, prepared?.clockMs ?? 0)
    if (after) {
      const decay = prepared?.result.decay
      check(
        prepared &&
          decay &&
          prepared.healthSequence === after.healthSequence &&
          decay.dueMs === after.dueMs &&
          decay.scheduledAtSeconds === after.scheduledAtSeconds,
        'corpse restore lost its actual prepared Resource death',
      )
    }
    const before = this.#state,
      beforeFlag = this.#body(),
      actor = s.actor,
      base = actor.base,
      flags = base.flags as Flags,
      set = flags._set,
      lease = s.manager.captureEntityAllocation(actor as unknown as Entity),
      token = Object.freeze({})
    this.#restoring = token
    let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared'
    const review = () => {
        const installed = phase === 'applied' || phase === 'published'
        check(
          (this.#restoring === token ||
            (this.#restoring === null && ['published', 'undone', 'discarded'].includes(phase))) &&
            lease.isCurrent() &&
            actor.base === base &&
            base.flags === flags &&
            flags._set === set,
          'corpse restore allocation changed',
        )
        check(
          set.has('Destroyed') ===
            ((installed ? (after?.destroyed ?? false) : beforeFlag) ||
              (
                require('./AuthorityServer') as typeof import('./AuthorityServer')
              ).readAuthorityNpcDirectPhysicalExpected(server, this, actor)),
          'corpse restore physical prefix changed',
        )
        check(this.#state === (installed ? after : before), 'corpse restore metadata changed')
      },
      install = (value: boolean) => {
        const direct = (
          require('./AuthorityServer') as typeof import('./AuthorityServer')
        ).readAuthorityNpcDirectPhysicalExpected(server, this, actor)
        apply(value || direct ? add : remove, set, ['Destroyed'])
      }
    const receipt = Object.freeze({
      preflightApply: () => {
        check(phase === 'prepared', 'corpse restore apply replay')
        review()
      },
      apply: () => {
        check(phase === 'prepared', 'corpse restore apply replay')
        review()
        install(after?.destroyed ?? false)
        this.#state = after
        phase = 'applied'
      },
      preflightRollback: () => {
        check(phase === 'prepared' || phase === 'applied', 'corpse restore undo replay')
        review()
      },
      rollback: () => {
        check(phase === 'prepared' || phase === 'applied', 'corpse restore undo replay')
        review()
        if (phase === 'applied') {
          install(beforeFlag)
          this.#state = before
        }
        phase = 'undone'
      },
      publish: () => {
        check(phase === 'applied', 'corpse restore publication requires apply')
        review()
        phase = 'published'
        this.#restoring = null
      },
      discard: () => {
        check(phase !== 'applied', 'undo corpse restore before discard')
        if (phase === 'published') return
        if (this.#restoring === token) this.#restoring = null
        phase = 'discarded'
      },
    })
    restoreLifecycles.set(receipt, {
      owner: new WeakRef(this),
      lifecycle: Object.freeze({
        actor,
        destroyed: () => {
          this.#live()
          review()
          return set.has('Destroyed')
        },
      }),
    })
    return receipt
  }
  dispose(): void {
    check(!this.#pending && !this.#active && !this.#restoring, 'finish corpse work before disposal')
    this.#state = null
    this.#server = null
  }
}
const operation = AuthorityOriginalNpcCorpse.prototype.operation,
  history = AuthorityOriginalNpcCorpse.prototype.history
export function readAuthorityNpcCorpseOperation(
  owner: AuthorityOriginalNpcCorpse,
  ...args: Parameters<AuthorityOriginalNpcCorpse['operation']>
): AuthorityNpcCorpseServices {
  return apply(operation, owner, args)
}
export function readAuthorityNpcCorpseHistory(
  owner: AuthorityOriginalNpcCorpse,
  ...args: Parameters<AuthorityOriginalNpcCorpse['history']>
): AuthorityNpcCorpseServices {
  return apply(history, owner, args)
}

const activeWorld = AuthorityOriginalNpcCorpse.prototype.activeWorld
export function readAuthorityNpcCorpseActiveWorld(
  owner: AuthorityOriginalNpcCorpse,
  draft: ScriptTransactionDraft,
): AuthorityOriginalSpellWorld {
  return apply(activeWorld, owner, [draft])
}
const overlayLifecycle = AuthorityOriginalNpcCorpse.prototype.overlayLifecycle
export function readAuthorityNpcCorpseOverlayLifecycle(
  owner: AuthorityOriginalNpcCorpse,
  ...args: Parameters<AuthorityOriginalNpcCorpse['overlayLifecycle']>
): ReturnType<AuthorityOriginalNpcCorpse['overlayLifecycle']> {
  return apply(overlayLifecycle, owner, args)
}
const restoreLifecycle = AuthorityOriginalNpcCorpse.prototype.restoreLifecycle
export function readAuthorityNpcCorpseRestoreLifecycle(
  owner: AuthorityOriginalNpcCorpse,
  ...args: Parameters<AuthorityOriginalNpcCorpse['restoreLifecycle']>
): ReturnType<AuthorityOriginalNpcCorpse['restoreLifecycle']> {
  return apply(restoreLifecycle, owner, args)
}
const scriptSlotRegistration = AuthorityOriginalNpcCorpse.prototype.scriptSlotRegistration
export function readAuthorityNpcCorpseScriptSlotRegistration(
  owner: AuthorityOriginalNpcCorpse,
  ...args: Parameters<AuthorityOriginalNpcCorpse['scriptSlotRegistration']>
): ReturnType<AuthorityOriginalNpcCorpse['scriptSlotRegistration']> {
  return apply(scriptSlotRegistration, owner, args)
}

const itemLifecycleBinding = AuthorityOriginalNpcCorpse.prototype.itemLifecycleBinding
export function readAuthorityNpcCorpseItemLifecycleBinding(
  owner: AuthorityOriginalNpcCorpse,
  items: AuthorityItemLifecycle,
): ReturnType<AuthorityOriginalNpcCorpse['itemLifecycleBinding']> {
  return apply(itemLifecycleBinding, owner, [items])
}

const draftDestroyed = AuthorityOriginalNpcCorpse.prototype.destroyedForDraft
export function readAuthorityNpcCorpseDraftDestroyed(
  owner: AuthorityOriginalNpcCorpse,
  draft: ScriptTransactionDraft,
): boolean {
  return apply(draftDestroyed, owner, [draft])
}

const physicalExpected = AuthorityOriginalNpcCorpse.prototype.physicalExpected
export function readAuthorityNpcCorpsePhysicalExpected(
  owner: AuthorityOriginalNpcCorpse,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): boolean {
  return apply(physicalExpected, owner, [world, actor])
}
