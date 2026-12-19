// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type {
  ScriptTransactionDraft,
  PreparedScriptParticipant,
  ScriptInvocation,
} from '../../shared/scripting/ScriptApi'
import AuthorityScripts, {
  readAuthorityRetainedDialogInvocation,
  assertAuthorityScriptsRestoreCandidate,
  type PreparedAuthorityRestore,
} from './AuthorityScripts'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import AuthorityOriginalNpcHealSkill, {
  reviewAuthorityOriginalNpcHealCheckpointInputs,
} from './AuthorityOriginalNpcHealSkill'
import type { PreparedAuthorityResources } from './AuthorityResources'
import type { OwnershipTerrainFlags } from './InventoryOwnership'
import {
  readOriginalNpcHealingCheckpoint,
  assertOriginalNpcHealingCheckpointBody,
  type OriginalNpcHealingCheckpoint,
  type OriginalHealingSavedReference,
} from './OriginalNpcHealingCheckpoint'
import OriginalAnimationScheduler, {
  beginOriginalAnimationScheduler,
  readOriginalAnimationSchedulerView,
  snapshotOriginalAnimationScheduler,
  prepareOriginalAnimationSchedulerRestore,
  disposeOriginalAnimationScheduler,
  checkpointOriginalAnimationScheduler,
  prepareOriginalAnimationSchedulerCheckpointRestore,
  type OriginalAnimationSchedulerPlan,
  type OriginalAnimationCellView,
  type OriginalAnimationPhysicalScratch,
  type OriginalAnimationSchedulerSnapshot,
  type PreparedOriginalAnimationScheduler,
} from './OriginalAnimationScheduler'
import {
  createOriginalNpcHealingGoalRun,
  stepOriginalNpcHealingGoalRun,
  type OriginalHealingGoalState,
  type OriginalHealingGoalContext,
  type OriginalHealingGoalHost,
  type OriginalHealingWordResult,
} from './OriginalNpcHealingGoalRun'
import type { OriginalSpellGoalRow } from './OriginalSpellGoalContent'
import {
  assertOriginalNpcHealingAnimationContentBindings,
  readOriginalNpcHealingAnimationClip,
  readOriginalNpcHealingAnimationWord,
  withOriginalNpcHealingAnimationAction,
  withOriginalNpcHealingAnimationFrame,
  type OriginalNpcHealingAnimationContent,
  type OriginalNpcHealingAnimationBindings,
} from './OriginalNpcHealingAnimationContent'

/** Fixed defining-Server operations. Every method must use THIS actual draft;
 * in particular Near must not open OriginalPortalActions.preparePermission's
 * second transaction. Source validate proves the genuine private Server owner,
 * exact supplied owners, and the exclusive no-SpellWorld/no-run profile.
 * This interface is not a caller-extensible native-address dispatcher. */
export interface OriginalNpcHealingAnimationSourceHost {
  validate(draft?: ScriptTransactionDraft): void
  /** Native4348E0/4350F0 admission in the supported fresh, empty same-actor
   * writer universe. Require actual Near1 here as explicit profile eligibility
   * BEFORE a fee+queue draft can publish; the real due callback rechecks it. */
  admitRequest(draft: ScriptTransactionDraft): void
  /** Actual4350F0 post-registration tail:436ED0 sets4000;436AB0 may
   * additionally set40 only after fresh native currentFT/encumbrance queries. */
  requestTail(context: OriginalHealingGoalContext, draft: ScriptTransactionDraft): 0x4000 | 0x4040
  recover(context: OriginalHealingGoalContext, row: OriginalSpellGoalRow, draft: ScriptTransactionDraft): number
  nearTarget(context: OriginalHealingGoalContext, draft: ScriptTransactionDraft): number
  facts(draft: ScriptTransactionDraft): Readonly<{
    actorSpellFlags: number
    actorCritterFlags: number
    actorCritterFlags2: number
    targetBaseFlags: number
  }>
  faceTarget(
    context: OriginalHealingGoalContext,
    currentAid: number,
    draft: ScriptTransactionDraft,
  ): OriginalHealingWordResult
  /** Stage the actual native render147 bit27 and bounds/notification policy.
   * The queue owns the canonical AID; never write loader Source Visual fields.
   *43F7F0 is distinct from43EB30. All captured clip motion must be0 below. */
  writeAid(before: number, after: number, operation: '43EB30' | '43F7F0', draft: ScriptTransactionDraft): void
  actionPoints4(draft: ScriptTransactionDraft): number
  controlledActor(draft: ScriptTransactionDraft): number
  rawInterruptMode(draft: ScriptTransactionDraft): number
  cleanupRoot(
    context: OriginalHealingGoalContext,
    scratch: OriginalAnimationPhysicalScratch,
    currentAid: number,
    draft: ScriptTransactionDraft,
  ): Readonly<{ result: number; scratch: OriginalAnimationPhysicalScratch; word: number | null }>
  resetPathOnPop(
    context: OriginalHealingGoalContext,
    control: number,
    scratch: OriginalAnimationPhysicalScratch,
    draft: ScriptTransactionDraft,
  ): OriginalAnimationPhysicalScratch
  resetPathOnTerminate(
    context: OriginalHealingGoalContext,
    scratch: OriginalAnimationPhysicalScratch,
    draft: ScriptTransactionDraft,
  ): OriginalAnimationPhysicalScratch
  goalChanged(kind: 'added' | 'removed', context: OriginalHealingGoalContext, draft: ScriptTransactionDraft): void
  /** Actual423690/4B4320 tail. Use its freshly authenticated DA/DB immediate
   * return, or stage reached fidget2 through its real owner; otherwise refuse. */
  afterInterrupt(draft: ScriptTransactionDraft): void
}
export interface AuthorityOriginalNpcHealingAnimationOptions extends OriginalNpcHealingAnimationBindings {
  readonly player: OriginalNpcHealingAnimationBindings['actor']
  readonly scripts: AuthorityScripts
  readonly references: AuthorityRuntimeReferences
  readonly backend: AuthorityOriginalNpcHealSkill
  readonly content: OriginalNpcHealingAnimationContent
  readonly sourceHost: OriginalNpcHealingAnimationSourceHost
}
interface Cell {
  readonly retained: Readonly<{
    self: { low: number; high: number }
    target: { low: number; high: number }
    kit: { low: number; high: number }
  }>
  readonly common: OriginalAnimationCellView
  readonly kitSourcePath: string
  readonly invocation: Readonly<ScriptInvocation>
  readonly state: OriginalHealingGoalState
  readonly freed: boolean
}
interface State {
  readonly revision: number
  readonly currentAid: number
  readonly cell: Cell | null
}
interface Work {
  readonly draft: ScriptTransactionDraft
  readonly before: State
  after: State
  readonly plan: OriginalAnimationSchedulerPlan
  readonly beforeClock: number
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
  guardApplied: boolean
  wordOperations: boolean
  receipt: PreparedOriginalAnimationScheduler | null
}
type StepResult = Readonly<{ status: 'continued' | 'scheduled' | 'ended'; operation: number | string | null }>
export interface OriginalNpcHealingAnimationSnapshot {
  readonly version: 1
  readonly profile: 'source-npc17102-healing-animation-idle-v1'
  readonly contentIdentity: string
  readonly currentAid: number
  readonly scheduler: OriginalAnimationSchedulerSnapshot
}
export interface OriginalNpcHealingCheckpointRestoreContext {
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly registry: ReadonlyMap<string, Entity>
  readonly resources: PreparedAuthorityResources
  readonly ownership: OwnershipTerrainFlags
  readonly scripts: PreparedAuthorityRestore
}
export interface PreparedOriginalNpcHealingAnimation extends PreparedScriptParticipant {
  readonly wordOperations: boolean
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
const freeze = Object.freeze,
  apply = Reflect.apply,
  assertDraft = ScriptEngine.prototype.assertDraft,
  prepareDraft = ScriptEngine.prototype.prepareDraft,
  checkpointScriptsAlive = (ScriptEngine.prototype as unknown as { assertAlive(): void }).assertAlive,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  backendSkill = AuthorityOriginalNpcHealSkill.prototype.readSkill,
  backendKit = AuthorityOriginalNpcHealSkill.prototype.readSelectedKit,
  backendPerform = AuthorityOriginalNpcHealSkill.prototype.perform,
  backendKnownKit = AuthorityOriginalNpcHealSkill.prototype.reviewKnownKit,
  allocationRow = AuthorityRuntimeReferences.prototype.allocationRow,
  keys = [
    'sources',
    'manager',
    'map',
    'actor',
    'metadata',
    'player',
    'scripts',
    'references',
    'backend',
    'content',
    'sourceHost',
  ] as const,
  hostKeys = [
    'validate',
    'admitRequest',
    'requestTail',
    'recover',
    'nearTarget',
    'facts',
    'faceTarget',
    'writeAid',
    'actionPoints4',
    'controlledActor',
    'rawInterruptMode',
    'cleanupRoot',
    'resetPathOnPop',
    'resetPathOnTerminate',
    'goalChanged',
    'afterInterrupt',
  ] as const
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC healing animation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_ANIMATION',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function u32(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
}
function exact(value: unknown, names: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === names.length &&
      names.every(k => {
        const d = Object.getOwnPropertyDescriptor(value, k)
        return d && Object.hasOwn(d, 'value')
      }),
    'exact own DATA tuple required',
  )
}
/** One standalone owner, ONE common216 pool. The Source host must refuse any
 * existing SourceSpellWorld/Casting/ActorAnimation/NPC Run writer. There is no
 * local replacement allocator, clock, event sort or delayed-heal timer. */
export default class AuthorityOriginalNpcHealingAnimation {
  #options: AuthorityOriginalNpcHealingAnimationOptions | null
  readonly #scheduler = new OriginalAnimationScheduler()
  #state: State
  #work: Work | null = null
  #busy = false
  #draining = false
  #restoring = false
  #checkpointToken: object | null = null
  constructor(options: AuthorityOriginalNpcHealingAnimationOptions) {
    exact(options, keys)
    exact(options.sourceHost, hostKeys)
    for (const name of hostKeys) {
      const f = options.sourceHost[name]
      check(
        typeof f === 'function' && !types.isProxy(f) && !types.isAsyncFunction(f),
        'fixed synchronous Source operation required',
      )
    }
    check(
      Object.isFrozen(options.sourceHost) &&
        options.manager instanceof Manager &&
        options.scripts instanceof AuthorityScripts &&
        options.references instanceof AuthorityRuntimeReferences &&
        Object.getPrototypeOf(options.backend) === AuthorityOriginalNpcHealSkill.prototype,
      'actual Source owners required',
    )
    this.#options = freeze({ ...options })
    this.#state = freeze({ revision: 0, currentAid: options.content.sourceAid, cell: null })
    try {
      this.#live()
      check(options.actor !== options.player, 'NPC and controlled PC must differ')
      // This first executable profile does not silently drop the reached
      //43F7F0 offset writer. Every actual captured rotation/frame must prove0.
      for (const action of [0, 12] as const) {
        const clip = readOriginalNpcHealingAnimationClip(options.content, action)
        check(
          clip.actionFrame >= 0 && clip.actionFrame <= clip.frameCount,
          'signed ART actionFrame sentinel needs an expanded native interpreter',
        )
        check(
          clip.rotations.every(r => r.frames.every(f => f.motion.x === 0 && f.motion.y === 0)),
          'nonzero actual ART motion needs the genuine offset writer',
        )
      }
    } catch (error) {
      disposeOriginalAnimationScheduler(this.#scheduler)
      this.#options = null
      throw error
    }
  }
  #live(draft?: ScriptTransactionDraft): AuthorityOriginalNpcHealingAnimationOptions {
    const o = this.#options
    check(o, 'disposed Source world')
    check(
      o.scripts.engine.randomProfile === 'original-lcg15-v1',
      'actual original LCG engine required before queue admission',
    )
    if (draft) apply(assertDraft, o.scripts.engine, [draft])
    check(o.sourceHost.validate(draft) === undefined, 'Source validation must be void')
    assertOriginalNpcHealingAnimationContentBindings(o.content, {
      sources: o.sources,
      manager: o.manager,
      map: o.map,
      actor: o.actor,
      metadata: o.metadata,
    })
    this.#reference(o, o.actor)
    this.#reference(o, o.player)
    check(this.#options === o, 'Source owner disposed during review')
    return o
  }
  #reference(
    o: AuthorityOriginalNpcHealingAnimationOptions,
    actor: AuthorityOriginalNpcHealingAnimationOptions['actor'],
  ) {
    const handle = apply(handleFor, o.references, [actor]),
      row = handle ? apply(resolve, o.references, [handle]) : null
    check(
      actor instanceof Entity && handle && row?.entity === actor && actor.manager === o.manager && actor.map === o.map,
      'actual active Source Reference allocation required',
    )
    return freeze({ low: handle.low, high: handle.high })
  }
  #host<T>(w: Work, name: (typeof hostKeys)[number], args: unknown[] = []): T {
    const o = this.#live(w.draft)
    check(this.#work === w && w.phase === 'preparing', 'Source queue draft expired')
    let value: T | undefined,
      fault: unknown,
      failed = false
    try {
      value = apply(o.sourceHost[name], undefined, [...args, w.draft]) as T
    } catch (error) {
      fault = error
      failed = true
    }
    try {
      this.#live(w.draft)
      check(this.#work === w && w.phase === 'preparing', 'Source queue draft expired during operation')
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Healing Source operation and closing review failed')
      throw error
    }
    if (failed) throw fault
    return value as T
  }
  #open(draft: ScriptTransactionDraft): Work {
    const o = this.#live(draft),
      old = this.#work
    check(!this.#restoring, 'Source restore reserves healing owner')
    if (old) {
      check(old.draft === draft && old.phase === 'preparing', 'another healing draft is outstanding')
      return old
    }
    const plan = beginOriginalAnimationScheduler(this.#scheduler),
      w: Work = {
        draft,
        before: this.#state,
        after: this.#state,
        plan,
        beforeClock: plan.view().clockNative,
        phase: 'preparing',
        guardApplied: false,
        wordOperations: false,
        receipt: null,
      }
    this.#work = w
    // Item registration can install before the finalized Reference world. This
    // early participant only holds the sealed reservation during that gap;
    // the finalized receipt repeats full Source checks after References apply.
    const reserved = (phase: 'sealed' | 'applied') => {
      check(
        this.#options === o &&
          !this.#restoring &&
          this.#work === w &&
          w.phase === phase &&
          w.receipt &&
          this.#state === (phase === 'applied' ? w.after : w.before),
        'healing sealed reservation changed',
      )
    }
    try {
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: () => {
          this.#review(w, 'sealed')
          reserved('sealed')
        },
        apply: () => {
          reserved('sealed')
          w.guardApplied = true
        },
        preflightRollback: () => {
          check(w.phase === 'sealed' || w.phase === 'applied', 'healing reservation undo phase changed')
          reserved(w.phase)
        },
        rollback() {},
        discard: () => {
          if (this.#work !== w) return
          check(w.phase !== 'applied', 'undo applied healing candidate first')
          if (w.phase === 'preparing') w.plan.discard()
          this.#work = null
        },
        publish() {},
      })
    } catch (error) {
      w.plan.discard()
      this.#work = null
      throw error
    }
    check(this.#options === o, 'queue owner changed during enlist')
    return w
  }
  #review(w: Work, phase: Work['phase']): void {
    this.#live()
    check(
      this.#work === w && w.phase === phase && this.#state === (phase === 'applied' ? w.after : w.before),
      'healing phase prefix changed',
    )
  }
  #cell(w: Work): Cell {
    const c = w.after.cell
    check(c, 'actual healing cell required')
    const actual = w.plan.cell(c.common.key)
    check(
      actual.key === c.common.key &&
        actual.lane === 'heal' &&
        actual.subject === c.state.actorId &&
        actual.slot === c.common.slot &&
        actual.generation === c.common.generation &&
        actual.allocationSerial === c.common.allocationSerial,
      'common allocation changed',
    )
    return c
  }
  #put(w: Work, cell: Cell | null): void {
    w.after = freeze({ ...w.after, cell })
  }
  #write(w: Work, word: number, operation: '43EB30' | '43F7F0'): void {
    const o = this.#live(w.draft)
    readOriginalNpcHealingAnimationWord(o.content, word)
    const before = w.after.currentAid
    //43EB30 still has a reached setter/invalidation when the word is equal;
    //43F7F0 performs no write/notification when frame increment is unchanged.
    if (operation === '43F7F0' && word === before) return
    check(this.#host(w, 'writeAid', [before, word, operation]) === undefined, 'native word operation must be void')
    w.wordOperations = true
    w.after = freeze({ ...w.after, currentAid: word })
  }
  request(
    itemId: string | null,
    flags: 0 | 0x2000,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): Readonly<{ nativeReturn: 1; slot: number; generation: number; dueNative: number }> {
    return draft.guard(() => {
      const o = this.#live(draft)
      check(
        !this.#busy && (flags === 0 || flags === 0x2000) && typeof itemId === 'string' && Object.isFrozen(invocation),
        'actual selected kit and frozen invocation required',
      )
      this.#busy = true
      try {
        const w = this.#open(draft)
        check(w.after.cell === null, 'active same-actor goal requires its native priority arbiter')
        check(this.#host(w, 'admitRequest') === undefined, 'request admission must be void')
        apply(backendSkill, o.backend, [draft])
        const kit = apply(backendKit, o.backend, [draft])
        check(kit.id === itemId || kit.sourcePath === itemId, 'request retained a different selected kit')
        const entity = o.manager.entities.get(kit.id)
        check(entity && entity.sourcePath === kit.sourcePath, 'selected kit lost its actual allocation')
        const self = this.#reference(o, o.actor),
          target = this.#reference(o, o.player),
          kitHandle = this.#reference(o, entity as unknown as typeof o.actor)
        const key = w.plan.allocate('heal', o.actor.sourcePath)
        check(key, 'common216 pool exhausted')
        const common = w.plan.cell(key),
          scratch = w.plan.readScratch(key),
          clock = w.plan.view().clockNative,
          state = createOriginalNpcHealingGoalRun(
            o.actor.sourcePath,
            { self, target, kit: kitHandle, skillId: 10, goalFlags: flags, rangeData: 0, word: w.after.currentAid },
            clock,
            scratch.frameIntervalMs,
          )
        const cell = freeze({
          common,
          retained: freeze({ self, target, kit: kitHandle }),
          kitSourcePath: kit.sourcePath,
          invocation,
          state,
          freed: false,
        })
        this.#put(w, cell)
        check(
          this.#host(w, 'goalChanged', ['added', { state, frame: state.frames[0]!, depth: 0 }]) === undefined,
          'initial GoalAdd must be void',
        )
        w.plan.schedule(key, state.dueNative)
        const tail = this.#host<number>(w, 'requestTail', [{ state, frame: state.frames[0]!, depth: 0 }])
        check(tail === 0x4000 || tail === 0x4040, 'genuine native request tail flags required')
        this.#put(w, freeze({ ...cell, state: freeze({ ...state, flags: (state.flags | tail) >>> 0 }) }))
        return freeze({
          nativeReturn: 1 as const,
          slot: common.slot,
          generation: common.generation,
          dueNative: state.dueNative,
        })
      } finally {
        this.#busy = false
      }
    })
  }
  stageClock(elapsedMs: number, paused: boolean, draft: ScriptTransactionDraft): void {
    const w = this.#open(draft)
    check(
      !this.#busy && !this.#draining && w.plan.view().phase === 'idle',
      'one accepted standalone animation clock required',
    )
    w.plan.advanceClock(elapsedMs, paused)
    if (!paused) w.plan.beginPump()
  }
  #advance(w: Work): StepResult {
    const o = this.#live(w.draft),
      before = this.#cell(w),
      selected = w.plan.peekDue()
    check(
      selected?.continuation && selected.key === before.common.key && selected.lane === 'heal',
      'actual selected healing event required',
    )
    check(
      (before.state.process?.eventMs ?? before.state.dueNative) === selected.dueNative,
      'native payload/event deadline differs',
    )
    const noop = (name: (typeof hostKeys)[number], args: unknown[] = []) => {
        check(this.#host(w, name, args) === undefined, 'native operation must be void')
      },
      facts = () => {
        const f = this.#host<ReturnType<OriginalNpcHealingAnimationSourceHost['facts']>>(w, 'facts')
        exact(f, ['actorSpellFlags', 'actorCritterFlags', 'actorCritterFlags2', 'targetBaseFlags'])
        check(Object.values(f).every(u32), 'native flag words required')
        return f
      },
      scratch = () => w.plan.readScratch(before.common.key)
    let free = before.freed
    const host: OriginalHealingGoalHost = {
      guard: body => w.draft.guard(body),
      validateActor: id => {
        check(id === o.actor.sourcePath, 'foreign actor')
        this.#live(w.draft)
      },
      validate: c => {
        check(c.state.actorId === o.actor.sourcePath && this.#work === w, 'foreign native context')
        this.#live(w.draft)
        const self = this.#reference(o, o.actor),
          target = this.#reference(o, o.player)
        check(
          c.frame.self.low === self.low &&
            c.frame.self.high === self.high &&
            c.frame.target.low === target.low &&
            c.frame.target.high === target.high,
          'native goal handles differ from actual Source actors',
        )
      },
      recover: (c, row) => this.#host(w, 'recover', [c, row]),
      nearTarget: c => this.#host(w, 'nearTarget', [c]),
      faceTarget: c => {
        const result = this.#host<OriginalHealingWordResult>(w, 'faceTarget', [c, w.after.currentAid])
        if (result.word !== null) this.#write(w, result.word, '43EB30')
        return result
      },
      setAction: (_c, action) => {
        let word = withOriginalNpcHealingAnimationAction(o.content, w.after.currentAid, action)
        word = withOriginalNpcHealingAnimationFrame(o.content, word, 0)
        this.#write(w, word, '43EB30')
        return freeze({ result: 1, word, fps: readOriginalNpcHealingAnimationClip(o.content, action).rawFps })
      },
      beginAnimation: () => {
        const f = facts(),
          word = withOriginalNpcHealingAnimationFrame(o.content, w.after.currentAid, 0),
          clip = readOriginalNpcHealingAnimationWord(o.content, word).clip
        if ((f.actorSpellFlags & 0x10000) !== 0 || (f.actorCritterFlags & 0x60) !== 0)
          return freeze({ result: 0, fps: null })
        this.#write(w, word, '43EB30')
        return freeze({ result: 1, fps: clip.rawFps })
      },
      readAnimation: () => {
        const f = facts(),
          pose = readOriginalNpcHealingAnimationWord(o.content, w.after.currentAid)
        if ((f.actorSpellFlags & 0x10000) !== 0 || (f.actorCritterFlags & 0x60) !== 0)
          return freeze({ kind: 'blocked' })
        return freeze({
          kind: 'frame',
          aid: pose.currentAid,
          frame: pose.frame,
          frameCount: pose.clip.frameCount,
          actionFrame: pose.clip.actionFrame,
        })
      },
      applyAnimationFrame: (_c, aid, operation) => {
        check(aid === w.after.currentAid, 'stale animation observation')
        if (operation === 'finish') {
          check(aid >>> 28 === 13, 'native502700 family query')
          return
        }
        const pose = readOriginalNpcHealingAnimationWord(o.content, aid)
        this.#write(w, withOriginalNpcHealingAnimationFrame(o.content, aid, pose.frame + 1), '43F7F0')
      },
      effect: c => {
        if ((facts().targetBaseFlags & 3) !== 0) return freeze({ result: 0, skillSucceeded: false })
        const allowed = this.#host<number>(w, 'actionPoints4')
        check(allowed === 0 || allowed === 1, 'actual AP gate result required')
        if (!allowed) return freeze({ result: 0, skillSucceeded: false })
        const result = apply(backendPerform, o.backend, [
          before.kitSourcePath,
          (c.frame.goalFlags & 1) !== 0 ? 2 : 0,
          w.draft,
          before.invocation,
        ])
        this.#live(w.draft)
        return freeze({ result: 1, skillSucceeded: result.success })
      },
      isControlledSlotActor: () => this.#host(w, 'controlledActor'),
      debitPop4: () => this.#host(w, 'actionPoints4'),
      cleanupRoot: c => {
        const value = this.#host<ReturnType<OriginalNpcHealingAnimationSourceHost['cleanupRoot']>>(w, 'cleanupRoot', [
          c,
          scratch(),
          w.after.currentAid,
        ])
        exact(value, ['result', 'scratch', 'word'])
        if (value.word !== null) this.#write(w, value.word, '43EB30')
        w.plan.stageScratch(before.common.key, value.scratch)
        return value.result
      },
      resetPathOnPop: (c, control) =>
        w.plan.stageScratch(before.common.key, this.#host(w, 'resetPathOnPop', [c, control, scratch()])),
      resetPathOnTerminate: c =>
        w.plan.stageScratch(before.common.key, this.#host(w, 'resetPathOnTerminate', [c, scratch()])),
      goalAdded: c => noop('goalChanged', ['added', c]),
      goalRemoved: c => noop('goalChanged', ['removed', c]),
      rawInterruptMode: () => this.#host(w, 'rawInterruptMode'),
      cancelAnimationEvents: () => {
        w.plan.cancelEvents(before.common.key)
      },
      freeSlot: () => {
        free = true
      },
      afterInterrupt: () => noop('afterInterrupt'),
      budgetInterrupt: () => fail('reached native callback budget requires its supported Source continuation'),
    }
    const result = stepOriginalNpcHealingGoalRun(
      before.state,
      before.state.process?.animationMs ?? w.plan.view().clockNative,
      before.state.process?.scheduleBase ?? 'current',
      host,
    )
    this.#put(w, freeze({ ...before, state: result.state, freed: free }))
    const physical = scratch()
    if (physical.frameIntervalMs !== result.state.frameIntervalMs)
      w.plan.stageScratch(before.common.key, { ...physical, frameIntervalMs: result.state.frameIntervalMs })
    if (result.operation === 'schedule') w.plan.schedule(before.common.key, result.state.dueNative)
    if (result.state.process === null) {
      w.plan.finishEvent(before.common.key)
      if (!result.state.active) {
        check(free, 'native inactive process did not free its slot')
        w.plan.release(before.common.key)
        this.#put(w, null)
      }
    }
    return freeze({
      status: result.state.process ? 'continued' : result.state.active ? 'scheduled' : 'ended',
      operation: result.operation,
    })
  }
  stepEvent(draft: ScriptTransactionDraft): StepResult | null {
    return draft.guard(() => {
      check(!this.#busy, 'healing dispatch is nonreentrant')
      this.#busy = true
      try {
        const w = this.#open(draft),
          v = w.plan.view()
        check(v.phase === 'pumping', 'accept actual animation clock before dispatch')
        const next = w.plan.peekDue()
        if (!next || (!v.inFlight && v.pumpEvents >= 501)) return null
        w.plan.takeDue(next.eventId)
        return this.#advance(w)
      } finally {
        this.#busy = false
      }
    })
  }
  drain(): Readonly<{ operations: number; events: number }> {
    const o = this.#live()
    check(!this.#draining && !this.#busy && !this.#work, 'standalone animation drain requires quiescence')
    this.#draining = true
    let operations = 0,
      events = 0
    try {
      for (;;) {
        const v = readOriginalAnimationSchedulerView(this.#scheduler)
        if (v.phase === 'idle') break
        const next = v.inFlight ?? (v.pumpEvents < 501 && v.main[0]?.dueNative <= v.clockNative ? v.main[0] : null)
        check(operations < 4096, 'native operation budget4096 reached')
        const tx = apply(prepareDraft, o.scripts.engine, [
          (draft: ScriptTransactionDraft) => {
            if (next) {
              check(this.stepEvent(draft), 'actual due event disappeared')
            } else this.#open(draft).plan.finishPump()
          },
          { scriptId: next ? 'engine:original-healing-animation' : 'engine:original-healing-animation-close', line: 0 },
        ])
        try {
          tx.commit()
        } catch (error) {
          tx.rollback()
          throw error
        }
        tx.flushEffects()
        check(tx.publicationErrors.length === 0, 'healing animation publication failed')
        if (next) {
          if (!v.inFlight) events++
          operations++
        } else break
      }
      return freeze({ operations, events })
    } finally {
      this.#draining = false
    }
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft): PreparedOriginalNpcHealingAnimation | undefined {
    const w = this.#work
    if (!w) return
    const o = this.#live()
    assertScriptFinalizingDraft(o.scripts.engine, draft)
    check(
      w.draft === draft && w.phase === 'preparing' && this.#state === w.before,
      'actual healing finalization required',
    )
    check(w.before.revision < Number.MAX_SAFE_INTEGER, 'queue revision exhausted')
    w.after = freeze({ ...w.after, revision: w.before.revision + 1 })
    w.receipt = w.plan.seal()
    w.phase = 'sealed'
    const owner = new WeakRef(this)
    const call = (op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      if (op === 'discard' && (w.phase === 'published' || w.phase === 'discarded')) return
      const self = owner.deref()
      if (!self && op === 'discard') return
      check(self && self.#work === w && w.receipt, 'healing receipt expired')
      if (op === 'discard') {
        check(w.phase !== 'applied', 'undo or publish healing receipt first')
        w.receipt.discard()
        w.phase = 'discarded'
        self.#work = null
        return
      }
      if (op === 'preflightApply' || op === 'apply') {
        self.#review(w, 'sealed')
        w.receipt.preflightApply()
        if (op === 'apply') {
          check(w.guardApplied, 'actual draft guard required')
          w.receipt.apply()
          self.#state = w.after
          w.phase = 'applied'
        }
        return
      }
      if (op === 'publish') {
        self.#review(w, 'applied')
        w.receipt.publish()
        w.phase = 'published'
        self.#work = null
        return
      }
      check(w.phase === 'sealed' || w.phase === 'applied', 'healing undo phase changed')
      self.#review(w, w.phase)
      w.receipt.preflightRollback()
      if (op === 'rollback') {
        w.receipt.rollback()
        self.#state = w.before
        w.phase = 'undone'
      }
    }
    return freeze({
      rollbackBarrier: true,
      wordOperations: w.wordOperations,
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  }
  /** Actual committed or preparing H cell, including its native cleanup tail.
   * Read-only Server policy input: this grants no cancellation/chase permission. */
  hasGoal(): boolean {
    this.#live()
    check(!this.#restoring, 'healing activity is unavailable during restore')
    const work = this.#work
    return this.#state.cell !== null || !!(work && work.phase !== 'undone' && work.after.cell !== null)
  }
  /** Metadata-only canonical-word read for an already-bound Source render
   * provider. No Ref/Resource/Server callback is dispatched from this seam.
   * It grants no draft operation, target, clock or queue permission. */
  peekCurrentAid(draft?: ScriptTransactionDraft): number {
    const o = this.#options
    check(o && !this.#restoring, 'canonical healing word is unavailable')
    assertOriginalNpcHealingAnimationContentBindings(o.content, {
      sources: o.sources,
      manager: o.manager,
      map: o.map,
      actor: o.actor,
      metadata: o.metadata,
    })
    const w = this.#work
    if (draft) {
      check(w?.draft === draft && w.phase !== 'undone', 'actual healing candidate draft required')
      return w.after.currentAid
    }
    return this.#state.currentAid
  }
  readPose(draft?: ScriptTransactionDraft) {
    const o = this.#live(draft),
      work = this.#work,
      state = draft && work?.draft === draft && work.phase !== 'undone' ? work.after : this.#state,
      pose = readOriginalNpcHealingAnimationWord(o.content, state.currentAid),
      clock = work
        ? work.phase === 'undone'
          ? work.beforeClock
          : (work.phase === 'preparing' ? work.plan.view() : work.receipt!.view).clockNative
        : readOriginalAnimationSchedulerView(this.#scheduler).clockNative
    return freeze({
      currentAid: pose.currentAid,
      action: pose.action,
      rotation: pose.rotation,
      frame: pose.frame,
      frameCount: pose.clip.frameCount,
      actionFrame: pose.clip.actionFrame,
      rawFps: pose.clip.rawFps,
      resourcePath: pose.clip.resourcePath,
      contentIdentity: o.content.identity,
      clockNative: clock,
    })
  }
  #savedReference(
    o: AuthorityOriginalNpcHealingAnimationOptions,
    handle: { low: number; high: number },
    sourcePath: string,
  ): OriginalHealingSavedReference {
    const member = apply(allocationRow, o.references, [handle]) as AuthorityRuntimeReferenceCandidateRow | null
    check(
      member && member.actor && member.actor.sourcePath === sourcePath,
      'retained actual Source allocation is unavailable',
    )
    const row = member.row
    return freeze({
      key: row.key,
      incarnation: row.incarnation,
      handle: freeze({ ...row.handle }),
      sourcePath,
      currentObjectId: row.currentObjectId,
      rawObjectId: row.rawObjectId,
      typeId: row.typeId,
      prototypeId: row.prototypeId,
      active: row.active,
    })
  }
  #checkpointRoles(
    image: OriginalNpcHealingCheckpoint,
    o: AuthorityOriginalNpcHealingAnimationOptions,
    rows?: readonly AuthorityRuntimeReferenceCandidateRow[],
  ): void {
    check(image.contentIdentity === o.content.identity, 'healing ART content differs')
    readOriginalNpcHealingAnimationWord(o.content, image.currentAid)
    assertOriginalNpcHealingCheckpointBody(image, {
      standing: readOriginalNpcHealingAnimationClip(o.content, 0),
      skill: readOriginalNpcHealingAnimationClip(o.content, 12),
    })
    const cell = image.cell
    if (!cell) {
      const pose = readOriginalNpcHealingAnimationWord(o.content, image.currentAid)
      check(pose.action === 0 && pose.frame === 0, 'cell-free healing image must retain Standing0')
      return
    }
    check(
      cell.state.actorId === o.actor.sourcePath &&
        cell.references.self.sourcePath === o.actor.sourcePath &&
        cell.references.target.sourcePath === o.player.sourcePath &&
        o.metadata.items.some(
          item => item.sourcePath === cell.kitSourcePath && item.typeId === 14 && item.prototypeId === 15199,
        ),
      'saved H roles differ from this Source owner',
    )
    check(
      o.metadata.actorSource.scriptSlots['9']?.scriptId === cell.invocation.scriptId,
      'saved H invocation differs from the captured Source Dialog9',
    )
    for (const frame of cell.state.frames) readOriginalNpcHealingAnimationWord(o.content, frame.word)
    for (const [name, saved] of Object.entries(cell.references)) {
      const member = rows
          ? rows.find(value => value.row.key === saved.key)
          : (apply(allocationRow, o.references, [saved.handle]) as AuthorityRuntimeReferenceCandidateRow | null),
        actual = member?.row,
        actor = member?.actor
      check(
        actual &&
          actor &&
          actual.key === saved.key &&
          actual.incarnation === saved.incarnation &&
          actual.handle.low === saved.handle.low &&
          actual.handle.high === saved.handle.high &&
          actual.currentObjectId === saved.currentObjectId &&
          actual.rawObjectId === saved.rawObjectId &&
          actual.typeId === saved.typeId &&
          actual.prototypeId === saved.prototypeId &&
          actual.active === saved.active &&
          actor.sourcePath === saved.sourcePath,
        'saved H allocation lineage/current identity differs',
      )
      if (name === 'self' || name === 'target')
        check(
          actor === (name === 'self' ? o.actor : o.player) && actual.active,
          'restored H actors are not the actual selected Source allocations',
        )
      else
        check(
          apply(backendKnownKit, o.backend, [actor]) === true,
          'retained15199 needs its actual captured known-kit allocation; missing destroyed history is unsupported',
        )
    }
  }
  /** Full committed native image. It never drains, finishes or restarts a
   * goal, executes a callback or uses public Save's idle-only policy. */
  checkpoint(): OriginalNpcHealingCheckpoint {
    const o = this.#live()
    apply(checkpointScriptsAlive, o.scripts.engine, [])
    check(
      !this.#work && !this.#busy && !this.#draining && !this.#restoring,
      'finish current draft/callback before checkpoint',
    )
    const state = this.#state,
      scheduler = checkpointOriginalAnimationScheduler(this.#scheduler),
      cell = state.cell,
      invocation = cell ? readAuthorityRetainedDialogInvocation(o.scripts, cell.invocation, o.actor, o.player) : null,
      references = cell
        ? freeze({
            self: this.#savedReference(o, cell.retained.self, o.actor.sourcePath),
            target: this.#savedReference(o, cell.retained.target, o.player.sourcePath),
            kit: this.#savedReference(o, cell.retained.kit, cell.kitSourcePath),
          })
        : null,
      image = readOriginalNpcHealingCheckpoint(
        {
          version: 2,
          profile: 'source-npc17102-healing-animation-checkpoint-v1',
          contentIdentity: o.content.identity,
          currentAid: state.currentAid,
          scheduler,
          cell: cell
            ? {
                common: {
                  slot: cell.common.slot,
                  generation: cell.common.generation,
                  allocationSerial: cell.common.allocationSerial,
                },
                kitSourcePath: cell.kitSourcePath,
                invocation,
                state: cell.state,
                freed: cell.freed,
                references,
              }
            : null,
        },
        scheduler,
      )
    reviewAuthorityOriginalNpcHealCheckpointInputs(o.backend)
    this.#checkpointRoles(image, o)
    this.#live()
    apply(checkpointScriptsAlive, o.scripts.engine, [])
    check(
      this.#state === state && !this.#work && !this.#busy && !this.#draining && !this.#restoring,
      'queue changed during checkpoint review',
    )
    return image
  }
  /** Unexposed full restore pair. All candidate facts come from their actual
   * defining owners; this does not wire public Save/Load or grant a goal. */
  prepareCheckpointRestore(
    input: unknown,
    supplied: OriginalNpcHealingCheckpointRestoreContext,
  ): PreparedOriginalNpcHealingAnimation {
    const o = this.#live()
    check(!this.#work && !this.#busy && !this.#draining && !this.#restoring, 'quiescent committed H owner required')
    exact(supplied, ['allocations', 'registry', 'resources', 'ownership', 'scripts'])
    for (const key of ['allocations', 'registry', 'resources', 'ownership', 'scripts'] as const)
      check(
        supplied[key] && typeof supplied[key] === 'object' && !types.isProxy(supplied[key]),
        'all actual checkpoint owner candidates are mandatory',
      )
    const context = freeze({ ...supplied })
    exact(input, ['version', 'profile', 'contentIdentity', 'currentAid', 'scheduler', 'cell'])
    const receipt = prepareOriginalAnimationSchedulerCheckpointRestore(this.#scheduler, input.scheduler)
    let image: OriginalNpcHealingCheckpoint, after: State, ownershipEpoch: number
    const before = this.#state,
      token = freeze({})
    try {
      image = readOriginalNpcHealingCheckpoint(input, receipt.view)
      this.#checkpointRoles(
        image,
        o,
        readAuthorityRuntimeReferenceCandidate(context.allocations, o.references, o.manager, context.registry),
      )
      const epoch = reviewAuthorityOriginalNpcHealCheckpointInputs(
        o.backend,
        context.resources,
        context.ownership,
        context.registry,
      )
      check(
        epoch !== null && Number.isSafeInteger(epoch) && epoch < Number.MAX_SAFE_INTEGER,
        'actual Ownership restore epoch required',
      )
      ownershipEpoch = epoch
      assertAuthorityScriptsRestoreCandidate(o.scripts, context.scripts, o.player)
      if (image.cell)
        readAuthorityRetainedDialogInvocation(o.scripts, image.cell.invocation, o.actor, o.player, context.scripts)
      let cell: Cell | null = null
      if (image.cell) {
        const saved = image.cell,
          common = receipt.cells.find(value => value.slot === saved.common.slot)
        check(
          common &&
            common.generation === saved.common.generation &&
            common.allocationSerial === saved.common.allocationSerial &&
            common.lane === 'heal' &&
            common.subject === o.actor.sourcePath,
          'actual prepared common H key missing',
        )
        cell = freeze({
          common,
          retained: freeze({
            self: saved.references.self.handle,
            target: saved.references.target.handle,
            kit: saved.references.kit.handle,
          }),
          kitSourcePath: saved.kitSourcePath,
          invocation: readAuthorityRetainedDialogInvocation(
            o.scripts,
            saved.invocation,
            o.actor,
            o.player,
            context.scripts,
          ),
          state: saved.state,
          freed: saved.freed,
        })
      }
      check(before.revision < Number.MAX_SAFE_INTEGER, 'healing revision exhausted')
      after = freeze({ revision: before.revision + 1, currentAid: image.currentAid, cell })
      this.#live()
      check(this.#state === before && !this.#work && !this.#restoring, 'H owner changed during restore preparation')
    } catch (error) {
      receipt.discard()
      throw error
    }
    this.#restoring = true
    this.#checkpointToken = token
    let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared'
    const owner = new WeakRef(this)
    const reserved = () => {
      const self = owner.deref()
      check(
        self &&
          self.#options === o &&
          self.#restoring &&
          self.#checkpointToken === token &&
          !self.#work &&
          !self.#busy &&
          !self.#draining &&
          self.#state === (phase === 'applied' ? after : before),
        'H checkpoint reservation expired',
      )
      return self
    }
    const review = (installed: boolean) => {
      const self = reserved()
      self.#live()
      check(
        reviewAuthorityOriginalNpcHealCheckpointInputs(
          o.backend,
          context.resources,
          context.ownership,
          context.registry,
          installed,
        ) ===
          ownershipEpoch + Number(installed),
        'Ownership restore proof was replayed or superseded',
      )
      assertAuthorityScriptsRestoreCandidate(o.scripts, context.scripts, o.player, installed ? 'installed' : 'before')
      if (image.cell)
        readAuthorityRetainedDialogInvocation(
          o.scripts,
          image.cell.invocation,
          o.actor,
          o.player,
          context.scripts,
          installed ? 'installed' : 'before',
        )
      self.#checkpointRoles(
        image,
        o,
        readAuthorityRuntimeReferenceCandidate(
          context.allocations,
          o.references,
          o.manager,
          context.registry,
          installed ? 'installed' : 'before',
        ),
      )
      self.#live()
      reserved()
    }
    const step = (op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const liveOwner = owner.deref()
      if (op === 'discard' && (phase === 'published' || phase === 'discarded' || !liveOwner || !liveOwner.#options))
        return
      const self = reserved()
      if (op === 'discard') {
        check(phase !== 'applied', 'undo or publish active H restore first')
        // UNDONE release is called only AFTER the outer physical/Ref/Script
        // rewind; before-state source/reference checks are meaningful again.
        if (phase === 'undone') {
          self.#live()
          reviewAuthorityOriginalNpcHealCheckpointInputs(o.backend)
          if (before.cell) readAuthorityRetainedDialogInvocation(o.scripts, before.cell.invocation, o.actor, o.player)
        }
        receipt.discard()
        phase = 'discarded'
        self.#restoring = false
        self.#checkpointToken = null
        return
      }
      if (op === 'preflightApply' || op === 'apply') {
        check(phase === 'prepared', 'H checkpoint apply replay')
        review(op === 'apply')
        receipt.preflightApply()
        if (op === 'apply') {
          receipt.apply()
          self.#state = after
          phase = 'applied'
        }
        return
      }
      if (op === 'publish') {
        check(phase === 'applied', 'H checkpoint publication before apply')
        review(true)
        receipt.publish()
        phase = 'published'
        self.#restoring = false
        self.#checkpointToken = null
        return
      }
      check(phase === 'prepared' || phase === 'applied', 'H checkpoint undo replay')
      if (phase === 'applied') review(true)
      else review(false)
      receipt.preflightRollback()
      if (op === 'rollback') {
        receipt.rollback()
        self.#state = before
        phase = 'undone'
      }
    }
    return freeze({
      rollbackBarrier: true,
      wordOperations: before.currentAid !== after.currentAid,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  snapshot(): OriginalNpcHealingAnimationSnapshot {
    const o = this.#live()
    check(
      !this.#work && !this.#busy && !this.#draining && !this.#restoring && this.#state.cell === null,
      'first profile refuses Save with active or restoring healing goal',
    )
    const scheduler = snapshotOriginalAnimationScheduler(this.#scheduler)
    check(
      scheduler.phase === 'idle' &&
        scheduler.cells.length === 0 &&
        scheduler.main.length === 0 &&
        scheduler.pending.length === 0 &&
        scheduler.inFlight === null,
      'idle checkpoint requires an empty, completely finished native pump',
    )
    const pose = readOriginalNpcHealingAnimationWord(o.content, this.#state.currentAid)
    check(pose.action === 0 && pose.frame === 0, 'idle checkpoint must retain actual Standing0')
    return freeze({
      version: 1,
      profile: 'source-npc17102-healing-animation-idle-v1',
      contentIdentity: o.content.identity,
      currentAid: this.#state.currentAid,
      scheduler,
    })
  }
  /** Idle word/clock persistence only. No saved DTO is a Source permission;
   * actual Source host bindings and canonical Reference allocations close at
   * each phase. Active/pumping H images explicitly require a later full join. */
  prepareRestore(image: unknown): PreparedOriginalNpcHealingAnimation {
    const o = this.#live()
    check(
      !this.#work && !this.#busy && !this.#draining && !this.#restoring && this.#state.cell === null,
      'quiescent idle healing restore required',
    )
    exact(image, ['version', 'profile', 'contentIdentity', 'currentAid', 'scheduler'])
    check(
      image.version === 1 &&
        image.profile === 'source-npc17102-healing-animation-idle-v1' &&
        image.contentIdentity === o.content.identity &&
        u32(image.currentAid),
      'matching idle healing image required',
    )
    const pose = readOriginalNpcHealingAnimationWord(o.content, image.currentAid)
    check(pose.action === 0 && pose.frame === 0, 'idle healing image must retain actual Standing0')
    const before = this.#state
    check(before.revision < Number.MAX_SAFE_INTEGER, 'healing revision exhausted')
    const receipt = prepareOriginalAnimationSchedulerRestore(this.#scheduler, image.scheduler),
      view = receipt.view
    try {
      check(
        view.phase === 'idle' &&
          view.cells.length === 0 &&
          view.main.length === 0 &&
          view.pending.length === 0 &&
          view.inFlight === null,
        'idle Source image contains unknown native slots/events',
      )
    } catch (error) {
      receipt.discard()
      throw error
    }
    const after = freeze({ revision: before.revision + 1, currentAid: image.currentAid, cell: null })
    this.#restoring = true
    let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared'
    const owner = new WeakRef(this)
    const step = (op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      if (op === 'discard' && (phase === 'published' || phase === 'discarded')) return
      const self = owner.deref()
      if (op === 'discard' && (!self || !self.#options)) return
      check(self && self.#restoring, 'healing restore expired')
      if (op === 'discard') {
        if (phase === 'discarded' || phase === 'published') return
        check(phase !== 'applied', 'rewind applied healing restore before release')
        receipt.discard()
        phase = 'discarded'
        self.#restoring = false
        return
      }
      self.#live()
      check(self.#state === (phase === 'applied' ? after : before), 'healing restore prefix changed')
      if (op === 'preflightApply' || op === 'apply') {
        check(phase === 'prepared', 'healing restore replay')
        receipt.preflightApply()
        if (op === 'apply') {
          receipt.apply()
          self.#state = after
          phase = 'applied'
        }
        return
      }
      if (op === 'publish') {
        check(phase === 'applied', 'healing restore publication before apply')
        receipt.publish()
        phase = 'published'
        self.#restoring = false
        return
      }
      check(phase === 'prepared' || phase === 'applied', 'healing restore undo replay')
      receipt.preflightRollback()
      if (op === 'rollback') {
        receipt.rollback()
        self.#state = before
        phase = 'undone'
      }
    }
    return freeze({
      rollbackBarrier: true,
      wordOperations: before.currentAid !== after.currentAid,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  /** Terminal owner retirement (also failed construction), never an undo or
   * successful rollback. An executing callback must finish first; a blocked
   * applied restore must not prevent World teardown. Retained receipts lose
   * their private owner/work and genuine scheduler permission. */
  dispose(): void {
    if (!this.#options) return
    check(!this.#busy && !this.#draining, 'finish executing healing callbacks before retirement')
    const work = this.#work
    if (work) {
      work.phase = 'discarded'
      work.receipt = null
    }
    this.#work = null
    this.#restoring = false
    this.#checkpointToken = null
    this.#options = null
    disposeOriginalAnimationScheduler(this.#scheduler)
    this.#state = freeze({ revision: 0, currentAid: 0, cell: null })
  }
}
