// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from './AuthorityServer'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type AuthorityScripts from './AuthorityScripts'
import type AuthorityResources from './AuthorityResources'
import { readAuthorityResourceOriginalPcDeathCheckpoint } from './AuthorityResources'
import type AuthorityObjectLights from './AuthorityObjectLights'
import type AuthorityEyeCandyPool from './AuthorityEyeCandyPool'
import type AuthoritySourceGroundOrder from './AuthoritySourceGroundOrder'
import type AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import type InventoryOwnership from './InventoryOwnership'
import type Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import Flags from '../../shared/Flags'
import type { PreparedAuthorityResources } from './AuthorityResources'
import { readAuthorityResourcePreparedPcDeath } from './AuthorityResources'
import type { OriginalPcDeathCheckpoint } from './OriginalPcDeathCheckpoint'
import { validateOriginalPcCorpseDeath } from './OriginalPcCorpseCheckpoint'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { activeAuthorityMap } from './AuthorityWorldScope'
import type { ScriptTransactionDraft, ScriptCorpseDecayEvent } from '../../shared/scripting/ScriptApi'
import { assertScriptHostEventDispatch, assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import { dispatchOriginalCorpseDecay } from '../combat/OriginalCorpseDecay'
import { destroyOriginalCritter } from '../combat/OriginalCritterDestruction'
import type AuthorityWholeItemDrop from './AuthorityWholeItemDrop'
import { spillAuthorityOriginalInventory, spillAuthorityOriginalInvulnerableInventory } from './AuthorityWholeItemDrop'
import { readOriginalPcCorpseCheckpoint, type OriginalPcCorpseCheckpoint } from './OriginalPcCorpseCheckpoint'
import type { AuthorityItemSpatialOperation } from './AuthorityItemSpatialOperations'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'

export interface AuthorityPcCorpseServices {
  readonly world: AuthorityOriginalSpellWorld
  readonly native: AuthorityOriginalAttackNative | null
  readonly player: AuthorityEntity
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
}
type Phase = 'preparing' | 'applied' | 'undone' | 'published' | 'discarded'
interface Work {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly before: OriginalPcCorpseCheckpoint | null
  after: OriginalPcCorpseCheckpoint
  phase: Phase
  physical?: PreparedAuthoritySpatialMoves
  bodyApplied: boolean
  operations: readonly AuthorityItemSpatialOperation[]
}
export type PcCorpseOperation = 'admission' | 'remove' | 'ai' | 'animations' | 'spells' | 'notice' | 'presentation'
function fail(s: string): never {
  throw Object.assign(new Error('Original PC corpse: ' + s), { code: 'UNSUPPORTED_ORIGINAL_PC_CORPSE' })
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
  { owner: WeakRef<AuthorityOriginalPcCorpse>; lifecycle: Readonly<{ actor: AuthorityEntity; destroyed(): boolean }> }
>()
/** Owns only genuine PC corpse24 consumption and its physical Destroyed bit.
 * Inventory, animation, spells, References and presentation keep their owners. */
export default class AuthorityOriginalPcCorpse {
  #server: WeakRef<AuthorityServer> | null
  readonly #bindings: AuthorityPcCorpseServices
  #state: OriginalPcCorpseCheckpoint | null = null
  #pending: Work | null = null
  #restoring: object | null = null
  #active: Readonly<{
    work: Work
    event: Readonly<ScriptCorpseDecayEvent>
    operation: PcCorpseOperation | null
  }> | null = null
  constructor(server: AuthorityServer, token: object) {
    this.#server = new WeakRef(server)
    this.#bindings = (require('./AuthorityServer') as typeof import('./AuthorityServer')).readAuthorityPcCorpseFactory(
      server,
      token,
    )
  }
  #live(): AuthorityPcCorpseServices {
    const server = this.#server?.deref()
    check(server, 'owner retired')
    const actual = (require('./AuthorityServer') as typeof import('./AuthorityServer')).readAuthorityPcCorpseServices(
      server,
      this,
    )
    for (const key of Object.keys(this.#bindings) as (keyof AuthorityPcCorpseServices)[])
      check(actual[key] === this.#bindings[key], 'actual world services changed: ' + key)
    return actual
  }
  consumed(draft?: ScriptTransactionDraft): boolean {
    const s = this.#live()
    if (draft) assertScriptFinalizingDraft(s.scripts.engine, draft)
    return !!(draft && this.#pending?.draft.deref() === draft ? this.#pending.after : this.#state)
  }
  snapshot(): OriginalPcCorpseCheckpoint | null {
    const s = this.#live()
    check(!this.#pending && !this.#restoring, 'finish corpse transaction before capture')
    this.#body()
    if (this.#state) {
      const r = readAuthorityResourceOriginalPcDeathCheckpoint(s.resources, s.player),
        d = r.result.decay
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
      destroyed = s.player.base.flags.has('Destroyed'),
      work = this.#pending
    const expected = work?.physical
      ? work.bodyApplied
        ? work.after.destroyed
        : (work.before?.destroyed ?? false)
      : (this.#state?.destroyed ?? false)
    check(destroyed === expected, 'physical Destroyed flag changed outside its owner')
    return destroyed
  }
  destroyed(): boolean {
    return this.#body()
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
      actor: s.player,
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
      player: s.player,
      ownership: s.ownership,
      lifecycle: this.overlayLifecycle(s.pool, world, draft),
    })
  }
  operation(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    operation: PcCorpseOperation,
  ): AuthorityPcCorpseServices {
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
  history(references: AuthorityRuntimeReferences, actor: AuthorityEntity): AuthorityPcCorpseServices {
    const s = this.#live()
    check(
      s.references === references && s.player === actor && this.#body() && this.#state?.destroyed,
      'actual retained destroyed PC history required',
    )
    return s
  }
  #port<T>(work: Work, event: Readonly<ScriptCorpseDecayEvent>, operation: PcCorpseOperation, body: () => T): T {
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
          event.holderId === s.player.id &&
          !this.#state,
        'actual unconsumed PC corpse event required',
      )
      this.#body()
      const r = readAuthorityResourceOriginalPcDeathCheckpoint(s.resources, s.player),
        d = r.result.decay
      check(
        r.result.outcome === 'completed' &&
          d &&
          d.scheduledAtSeconds === event.scheduledAtSeconds &&
          d.dueMs <= draft.gameClockMs(),
        'corpse event differs from its actual death request',
      )
      const after = readOriginalPcCorpseCheckpoint({
        version: 1,
        profile: 'original-source-pc-corpse-v1',
        actorId: s.player.sourcePath,
        playerId: s.player.id,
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
      const invocation = Object.freeze({
          scriptId: 'engine:original-pc-corpse24',
          attacheeId: s.player.id,
          triggererId: s.player.id,
          playerId: s.player.id,
        }),
        world = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
        cleanup = (operation: PcCorpseOperation) =>
          this.#port(w, event, operation, () => world.performAuthorityPcCorpseCleanup(s.world, this, operation, draft))
      this.#active = Object.freeze({ work: w, event, operation: null })
      try {
        // Reserve the existing Source read receipt before the spill may enlist
        // a new Manager registry. Its semantic cleanup still follows43CCA0.
        cleanup('admission')
        const result = dispatchOriginalCorpseDecay(
          {
            guard: fn => draft.guard(fn),
            objectType: id => {
              check(id === s.player.sourcePath && s.player.base.type === 'Pc', 'actual PC corpse TYPE required')
              return 15
            },
            isDead: () => 1,
            spillInventory: (id, mode) => {
              check(id === s.player.sourcePath && mode === 1, 'actual corpse spill operands required')
              spillAuthorityOriginalInventory(s.drops, id, mode, draft, invocation)
            },
            destroy: () => {
              let depth = 0
              const flags = () => s.ground.read(s.references.handleFor(s.player)!).facts.baseFlags
              destroyOriginalCritter({
                guard: fn => draft.guard(fn),
                editorMode: () => false,
                objectFlags: flags,
                objectType: () => 15,
                destroyHook: () => {
                  const binding =
                    draft.attachmentBinding(s.player.id + '#2') ?? draft.attachmentBinding(s.player.sourcePath + '#2')
                  return (
                    !binding ||
                    draft.invoke({
                      scriptId: binding.scriptId,
                      attachmentId: binding.id,
                      attachmentPoint: 2,
                      triggererId: s.player.id,
                      attacheeId: s.player.id,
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
                firstReactionPc: () => fail('PC cannot read NPC reaction state'),
                notifyReactionPc: () => fail('PC cannot notify NPC reaction state'),
                spillInvulnerableInventory: mode =>
                  spillAuthorityOriginalInvulnerableInventory(s.drops, s.player.sourcePath, mode, draft, invocation),
                cancelAnimations: () => cleanup('animations') as number,
                stopSpells: () => {
                  cleanup('spells')
                },
                notifyDestroyed: () => {
                  cleanup('notice')
                },
                releasePresentation: () => {
                  this.#port(w, event, 'presentation', () => s.lights.stagePcCorpseDestruction(this, draft))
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
            nullTargetDiagnostic: () => fail('PC timer lost its target'),
            livingCritterDiagnostic: () => fail('PC corpse target became living'),
          },
          s.player.sourcePath,
        )
        check(result === 1, 'PC corpse callback did not finish')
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
    const actor = s.player,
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
      'instance-owned live PC flags required',
    )
    const handle = s.references.handleFor(actor),
      map = actor.map
    check(handle && activeAuthorityMap(s.map) === map, 'actual active PC Reference required')
    const current = s.ground.read(handle),
      from = Object.freeze({
        map,
        location: current.pose.location,
        offset: current.facts.screenOffset,
        parent: null,
        facts: current.facts,
      }),
      to = Object.freeze({
        ...from,
        facts: Object.freeze({ ...from.facts, baseFlags: (from.facts.baseFlags | 1) >>> 0 }),
      })
    check(current.facts.type === 15, 'actual PC Ground row required')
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
    death: OriginalPcDeathCheckpoint | null,
    resources: PreparedAuthorityResources,
  ): PreparedAuthoritySpatialMoves {
    const s = this.#live(),
      server = this.#server!.deref()!
    check(!this.#pending && !this.#active && !this.#restoring, 'corpse restore already reserved')
    ;(require('./AuthorityServer') as typeof import('./AuthorityServer')).assertAuthorityPcCorpseRestore(
      server,
      this,
      raw,
      death,
      resources,
    )
    const after = readOriginalPcCorpseCheckpoint(raw),
      prepared = readAuthorityResourcePreparedPcDeath(s.resources, s.player, resources)
    validateOriginalPcCorpseDeath(after, death, prepared?.clockMs ?? 0)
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
      actor = s.player,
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
          set.has('Destroyed') === (installed ? (after?.destroyed ?? false) : beforeFlag),
          'corpse restore physical prefix changed',
        )
        check(this.#state === (installed ? after : before), 'corpse restore metadata changed')
      },
      install = (value: boolean) => {
        apply(value ? add : remove, set, ['Destroyed'])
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
const operation = AuthorityOriginalPcCorpse.prototype.operation,
  history = AuthorityOriginalPcCorpse.prototype.history
export function readAuthorityPcCorpseOperation(
  owner: AuthorityOriginalPcCorpse,
  ...args: Parameters<AuthorityOriginalPcCorpse['operation']>
): AuthorityPcCorpseServices {
  return apply(operation, owner, args)
}
export function readAuthorityPcCorpseHistory(
  owner: AuthorityOriginalPcCorpse,
  ...args: Parameters<AuthorityOriginalPcCorpse['history']>
): AuthorityPcCorpseServices {
  return apply(history, owner, args)
}

const activeWorld = AuthorityOriginalPcCorpse.prototype.activeWorld
export function readAuthorityPcCorpseActiveWorld(
  owner: AuthorityOriginalPcCorpse,
  draft: ScriptTransactionDraft,
): AuthorityOriginalSpellWorld {
  return apply(activeWorld, owner, [draft])
}
const overlayLifecycle = AuthorityOriginalPcCorpse.prototype.overlayLifecycle
export function readAuthorityPcCorpseOverlayLifecycle(
  owner: AuthorityOriginalPcCorpse,
  ...args: Parameters<AuthorityOriginalPcCorpse['overlayLifecycle']>
): ReturnType<AuthorityOriginalPcCorpse['overlayLifecycle']> {
  return apply(overlayLifecycle, owner, args)
}
const restoreLifecycle = AuthorityOriginalPcCorpse.prototype.restoreLifecycle
export function readAuthorityPcCorpseRestoreLifecycle(
  owner: AuthorityOriginalPcCorpse,
  ...args: Parameters<AuthorityOriginalPcCorpse['restoreLifecycle']>
): ReturnType<AuthorityOriginalPcCorpse['restoreLifecycle']> {
  return apply(restoreLifecycle, owner, args)
}
const scriptSlotRegistration = AuthorityOriginalPcCorpse.prototype.scriptSlotRegistration
export function readAuthorityPcCorpseScriptSlotRegistration(
  owner: AuthorityOriginalPcCorpse,
  ...args: Parameters<AuthorityOriginalPcCorpse['scriptSlotRegistration']>
): ReturnType<AuthorityOriginalPcCorpse['scriptSlotRegistration']> {
  return apply(scriptSlotRegistration, owner, args)
}
