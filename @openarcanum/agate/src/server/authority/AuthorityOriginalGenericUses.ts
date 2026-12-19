// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type {
  PreparedScriptParticipant,
  ScriptInvocation,
  ScriptTransactionDraft,
} from '../../shared/scripting/ScriptApi'
import InventoryOwnership from './InventoryOwnership'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import type AuthorityGold from './AuthorityGold'
import {
  assertOriginalNpcHealingInputBindings,
  readOriginalNpcHealingKnownKit,
  readOriginalNpcHealingKit,
  readOriginalNpcHealingSupplementary,
  type OriginalNpcHealingInputs,
  type OriginalNpcHealingKit,
  type OriginalNpcHealingKnownKit,
} from './OriginalNpcHealingInputs'

/** Only changed canonical counts are saved. Raw Source Generic fields remain
 * immutable seeds. A destroyed or moved kit retains its previous count; its
 * actual ownership/destruction is saved by the existing Ownership owner. */
export interface AuthorityOriginalGenericUsesState {
  readonly version: 1
  readonly kits: readonly { readonly sourcePath: string; readonly usageCountRemaining: number }[]
}
export interface AuthorityOriginalGenericUsesOptions {
  readonly inputs: OriginalNpcHealingInputs
  readonly scripts: ScriptEngine
  readonly ownership: InventoryOwnership
  readonly lifecycle: AuthorityItemLifecycle
}
interface Bindings {
  readonly inputs: OriginalNpcHealingInputs
  readonly scripts: WeakRef<ScriptEngine>
  readonly ownership: WeakRef<InventoryOwnership>
  readonly lifecycle: WeakRef<AuthorityItemLifecycle>
}
interface Plan {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly before: AuthorityOriginalGenericUsesState
  readonly revision: number
  after: AuthorityOriginalGenericUsesState
  phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
  appliedRevision: number | null
}
interface RestorePlan {
  readonly before: AuthorityOriginalGenericUsesState
  readonly revision: number
  after: AuthorityOriginalGenericUsesState
  phase: 'validating' | 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
  appliedRevision: number | null
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  NativeWeakRef = WeakRef,
  deref = WeakRef.prototype.deref,
  assertDraft = ScriptEngine.prototype.assertDraft,
  assertScriptsAlive = (ScriptEngine.prototype as unknown as { assertAlive(): void }).assertAlive,
  destroy = AuthorityItemLifecycle.prototype.destroy,
  isDestroyed = InventoryOwnership.prototype.isDestroyed,
  itemView = InventoryOwnership.prototype.itemView,
  validateOwnership = InventoryOwnership.prototype.validateCurrent
function fail(detail: string): never {
  throw Object.assign(new Error(`Original Generic uses: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_GENERIC_USES' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function word(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'ordinary own-DATA record required',
  )
  const names = Reflect.ownKeys(value)
  check(
    names.length === keys.length && names.every(key => typeof key === 'string' && keys.includes(key)),
    'record shape differs',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'accessor fields are unsupported')
    result[key] = descriptor.value
  }
  return result
}
function rows(value: unknown): readonly unknown[] {
  check(
    Array.isArray(value) && !types.isProxy(value) && Object.getPrototypeOf(value) === Array.prototype,
    'ordinary dense kit rows required',
  )
  const length: unknown = Object.getOwnPropertyDescriptor(value, 'length')?.value
  check(
    typeof length === 'number' &&
      Number.isInteger(length) &&
      length >= 0 &&
      length <= 3 &&
      Reflect.ownKeys(value).length === length + 1,
    'at most three distinct Source kits required',
  )
  const result: unknown[] = []
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'dense own-DATA kit rows required')
    result.push(descriptor.value)
  }
  return result
}
function copy(state: AuthorityOriginalGenericUsesState): AuthorityOriginalGenericUsesState {
  return freeze({
    version: 1 as const,
    kits: freeze(
      state.kits.map(row => freeze({ sourcePath: row.sourcePath, usageCountRemaining: row.usageCountRemaining })),
    ),
  })
}
function live<T extends object>(reference: WeakRef<T>): T {
  const result = apply(deref, reference, []) as T | undefined
  check(result, 'world owner expired')
  return result
}

/** One canonical Generic D5 owner, using the existing real ScriptDraft and
 * item lifecycle. This is neither a second item ledger nor an authorization
 * token: actual selection/source/world/parent checks stay in their owners. */
export default class AuthorityOriginalGenericUses {
  #bindings: Bindings | null
  #state: AuthorityOriginalGenericUsesState = freeze({ version: 1, kits: freeze([]) })
  #revision = 0
  #restoring: RestorePlan | null = null
  #operations = 0
  readonly #plans = new WeakMap<ScriptTransactionDraft, Plan>()
  readonly #pending = new Set<Plan>()
  readonly #active = new WeakMap<ScriptTransactionDraft, Set<string>>()
  constructor(options: AuthorityOriginalGenericUsesOptions) {
    const record = data(options, ['inputs', 'scripts', 'ownership', 'lifecycle'])
    const { inputs, scripts, ownership, lifecycle } = record as unknown as AuthorityOriginalGenericUsesOptions
    check(
      scripts &&
        !types.isProxy(scripts) &&
        Object.getPrototypeOf(scripts) === ScriptEngine.prototype &&
        ownership &&
        !types.isProxy(ownership) &&
        Object.getPrototypeOf(ownership) === InventoryOwnership.prototype &&
        lifecycle &&
        !types.isProxy(lifecycle) &&
        Object.getPrototypeOf(lifecycle) === AuthorityItemLifecycle.prototype,
      'actual ScriptEngine, Ownership and ItemLifecycle required',
    )
    const owner = Object.getOwnPropertyDescriptor(lifecycle, 'ownership')
    check(
      owner && Object.hasOwn(owner, 'value') && owner.value === ownership,
      'ItemLifecycle belongs to another Ownership owner',
    )
    assertOriginalNpcHealingInputBindings(inputs, scripts, ownership)
    this.#bindings = {
      inputs,
      scripts: new NativeWeakRef(scripts),
      ownership: new NativeWeakRef(ownership),
      lifecycle: new NativeWeakRef(lifecycle),
    }
  }
  #live(draft?: ScriptTransactionDraft) {
    check(draft === undefined || this.#restoring === null, 'standalone restore reserves this owner')
    const binding = this.#bindings
    check(binding, 'disposed world')
    const scripts = live(binding.scripts),
      ownership = live(binding.ownership),
      lifecycle = live(binding.lifecycle)
    assertOriginalNpcHealingInputBindings(binding.inputs, scripts, ownership)
    const owner = Object.getOwnPropertyDescriptor(lifecycle, 'ownership')
    check(owner && Object.hasOwn(owner, 'value') && owner.value === ownership, 'ItemLifecycle binding changed')
    if (draft !== undefined) apply(assertDraft, scripts, [draft])
    check(this.#bindings === binding, 'world disposed during validation')
    check(draft === undefined || this.#restoring === null, 'standalone restore began during draft validation')
    return { binding, scripts, ownership, lifecycle }
  }
  #checkState(value: unknown): AuthorityOriginalGenericUsesState {
    const { binding } = this.#live(),
      image = data(value, ['version', 'kits'])
    check(image.version === 1, 'saved version differs')
    const seen = new Set<string>(),
      kits: { sourcePath: string; usageCountRemaining: number }[] = []
    for (const input of rows(image.kits)) {
      const row = data(input, ['sourcePath', 'usageCountRemaining']),
        path = row.sourcePath,
        count = row.usageCountRemaining
      check(
        typeof path === 'string' && !seen.has(path) && word(count) && count >= 1,
        'distinct live signed32 count required',
      )
      const known = readOriginalNpcHealingKnownKit(binding.inputs, path)
      check(
        known && (known.genericFlags & 8) !== 0 && count <= known.usageCountRemaining,
        'saved kit is foreign or count exceeds immutable Source seed',
      )
      seen.add(path)
      kits.push({ sourcePath: path, usageCountRemaining: count })
    }
    this.#live()
    return copy({ version: 1, kits })
  }
  #guard(plan: Plan, after: boolean): void {
    this.#live()
    check(
      this.#pending.has(plan) &&
        plan.phase === (after ? 'applied' : 'prepared') &&
        this.#state === (after ? plan.after : plan.before) &&
        this.#revision === (after ? plan.appliedRevision : plan.revision),
      'stale or closed draft',
    )
    this.#checkState(plan.after)
    this.#live()
    check(
      this.#pending.has(plan) &&
        plan.phase === (after ? 'applied' : 'prepared') &&
        this.#state === (after ? plan.after : plan.before) &&
        this.#revision === (after ? plan.appliedRevision : plan.revision),
      'draft changed during validation',
    )
  }
  #close(plan: Plan): void {
    const draft = apply(deref, plan.draft, []) as ScriptTransactionDraft | undefined
    if (draft && this.#plans.get(draft) === plan) this.#plans.delete(draft)
    this.#pending.delete(plan)
  }
  #plan(draft: ScriptTransactionDraft): Plan {
    this.#live(draft)
    const current = this.#plans.get(draft)
    if (current) {
      check(current.phase === 'prepared', 'draft is sealed')
      return current
    }
    const plan: Plan = {
      draft: new NativeWeakRef(draft),
      before: this.#state,
      revision: this.#revision,
      after: this.#state,
      phase: 'prepared',
      appliedRevision: null,
    }
    this.#plans.set(draft, plan)
    this.#pending.add(plan)
    const participant: PreparedScriptParticipant = {
      rollbackBarrier: true,
      preflightApply: () => this.#guard(plan, false),
      apply: () => {
        this.#guard(plan, false)
        this.#state = plan.after
        this.#revision++
        plan.appliedRevision = this.#revision
        plan.phase = 'applied'
      },
      preflightRollback: () => {
        if (plan.phase === 'applied') this.#guard(plan, true)
      },
      rollback: () => {
        if (plan.phase === 'applied') {
          this.#guard(plan, true)
          this.#state = plan.before
          this.#revision++
        }
        plan.phase = 'undone'
        this.#close(plan)
      },
      publish: () => {
        check(
          plan.phase === 'applied' && this.#state === plan.after && this.#revision === plan.appliedRevision,
          'unapplied or stale publication',
        )
        plan.phase = 'published'
        this.#close(plan)
      },
      discard: () => {
        if (plan.phase === 'prepared') plan.phase = 'discarded'
        this.#close(plan)
      },
    }
    try {
      draft.enlist(participant)
    } catch (fault) {
      plan.phase = 'discarded'
      this.#close(plan)
      throw fault
    }
    return plan
  }
  #overlay<T extends OriginalNpcHealingKnownKit>(source: T, draft: ScriptTransactionDraft): T {
    const plan = this.#plans.get(draft)
    if (plan) check(plan.phase === 'prepared', 'draft is sealed')
    const state = plan?.after ?? this.#state,
      row = state.kits.find(row => row.sourcePath === source.sourcePath)
    this.#live(draft)
    check(
      plan ? this.#plans.get(draft) === plan && plan.after === state : !this.#plans.has(draft) && this.#state === state,
      'selected count changed during review',
    )
    return freeze({ ...source, usageCountRemaining: row?.usageCountRemaining ?? source.usageCountRemaining })
  }
  #known(path: string, draft: ScriptTransactionDraft): OriginalNpcHealingKnownKit {
    const { binding } = this.#live(draft)
    const source = readOriginalNpcHealingKnownKit(binding.inputs, path)
    check(source && (source.genericFlags & 8) !== 0, 'actual retained Source healing kit required')
    return this.#overlay(source, draft)
  }
  /** Initial selection only. A queued effect retains this Source identity;
   * later HP/hooks must not cause consumption to select another first item. */
  readSelectedKit(draft: ScriptTransactionDraft): OriginalNpcHealingKit {
    this.#live(draft)
    return draft.guard(() => {
      const { binding } = this.#live(draft)
      return this.#overlay(readOriginalNpcHealingKit(binding.inputs, draft), draft)
    })
  }
  /** Nullable menu query only. Its Source selector authenticates the full
   * current list and NULL substitute branch; non-null counts use this actual
   * same-draft canonical overlay, never the immutable Generic Source seed. */
  readSupplementary(draft: ScriptTransactionDraft, gold?: AuthorityGold): OriginalNpcHealingKit | null {
    this.#live(draft)
    return draft.guard(() => {
      const { binding } = this.#live(draft),
        source = readOriginalNpcHealingSupplementary(binding.inputs, draft, gold)
      const result = source === null ? null : this.#overlay(source, draft)
      this.#live(draft)
      return result
    })
  }
  /** Fresh canonical uses for the EXACT kit wrapper retained by the queue,
   * independent of its current parent/first-match position. Source allocation
   * retirement/replacement still refuses through the genuine known-kit owner. */
  readKit(path: string, draft: ScriptTransactionDraft): OriginalNpcHealingKnownKit {
    this.#live(draft)
    return draft.guard(() => this.#known(path, draft))
  }
  #operation<T>(
    path: string,
    expectedBefore: number,
    draft: ScriptTransactionDraft,
    body: (kit: OriginalNpcHealingKnownKit) => T,
  ): T {
    check(this.#restoring === null, 'standalone restore reserves this owner')
    this.#operations++
    try {
      this.#live(draft)
      return draft.guard(() => {
        check(typeof path === 'string' && word(expectedBefore), 'actual selected kit/count required')
        let active = this.#active.get(draft)
        if (!active) this.#active.set(draft, (active = new Set()))
        check(!active.has(path), 'reentrant selected-kit mutation')
        active.add(path)
        try {
          const kit = this.#known(path, draft)
          check(kit.sourcePath === path && kit.usageCountRemaining === expectedBefore, 'selected kit or count changed')
          return body(kit)
        } finally {
          active.delete(path)
        }
      })
    } finally {
      this.#operations--
    }
  }
  /** Positive native D5 write only. It cannot replenish or write an exhausted
   * zero before the destruction hook. The processor supplies its real1/5 use. */
  writeKitUses(path: string, expectedBefore: number, remaining: number, draft: ScriptTransactionDraft): void {
    this.#operation(path, expectedBefore, draft, kit => {
      check(
        word(remaining) && remaining >= 1 && (expectedBefore - remaining === 1 || expectedBefore - remaining === 5),
        'positive native decrement1/5 required',
      )
      const plan = this.#plan(draft),
        previous = plan.after
      const kits = previous.kits.filter(row => row.sourcePath !== path).map(row => ({ ...row }))
      kits.push({ sourcePath: path, usageCountRemaining: remaining })
      const next = this.#checkState({ version: 1, kits })
      const current = this.#known(path, draft)
      check(
        plan.phase === 'prepared' &&
          plan.after === previous &&
          current.sourcePath === path &&
          current.usageCountRemaining === expectedBefore &&
          kit.usageCountRemaining === expectedBefore,
        'count preparation changed',
      )
      plan.after = next
    })
  }
  /** Delegate existing Destroy2/Remove28/check-wield/Ownership effects in this
   * exact draft. Veto or a hook that moves the retained kit does not write D5.
   * The same Source identity is reviewed after hooks, without reselecting. */
  destroyKit(
    path: string,
    expectedBefore: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): 'destroyed' | 'retained' {
    return this.#operation(path, expectedBefore, draft, () => {
      check(expectedBefore <= 5, 'unreached exhaustion branch')
      const { binding, ownership, lifecycle } = this.#live(draft),
        existing = this.#plans.get(draft),
        before = existing?.after ?? this.#state
      const result: unknown = apply(destroy, lifecycle, [path, draft, invocation])
      check(result === undefined, 'ItemLifecycle must return synchronously without a value')
      check(readOriginalNpcHealingKnownKit(binding.inputs, path), 'selected source kit expired during destruction')
      apply(validateOwnership, ownership, [])
      const destroyed = apply(isDestroyed, ownership, [path, draft]) as boolean
      const view = apply(itemView, ownership, [path, draft]) as ReturnType<InventoryOwnership['itemView']>
      check(view && view.destroyed === destroyed, 'actual destruction outcome differs')
      this.#live(draft)
      check(
        existing
          ? this.#plans.get(draft) === existing && existing.after === before
          : !this.#plans.has(draft) && this.#state === before,
        'canonical uses changed during destruction',
      )
      return destroyed ? 'destroyed' : 'retained'
    })
  }
  snapshot(): AuthorityOriginalGenericUsesState {
    check(this.#restoring === null, 'standalone restore reserves this owner')
    this.#live()
    const before = this.#state,
      revision = this.#revision,
      result = this.#checkState(before)
    check(
      this.#restoring === null && this.#state === before && this.#revision === revision,
      'canonical snapshot changed during validation',
    )
    return result
  }
  /** Root joins this with the real Ownership/World restore; no checkpoint
   * fields or raw Generic component writes are invented here. */
  restore(document: unknown, draft: ScriptTransactionDraft): void {
    this.#live(draft)
    draft.guard(() => {
      const previous = this.#plans.get(draft),
        before = previous?.after ?? this.#state,
        revision = this.#revision
      const after = this.#checkState(document)
      check(
        this.#revision === revision &&
          (previous
            ? this.#plans.get(draft) === previous && previous.after === before
            : !this.#plans.has(draft) && this.#state === before),
        'restore changed during validation',
      )
      const plan = this.#plan(draft)
      plan.after = after
    })
  }
  #restoreGuard(plan: RestorePlan, after: boolean): void {
    const current = () =>
      check(
        this.#restoring === plan &&
          this.#pending.size === 0 &&
          this.#operations === 0 &&
          plan.phase === (after ? 'applied' : 'prepared') &&
          this.#state === (after ? plan.after : plan.before) &&
          this.#revision === (after ? plan.appliedRevision : plan.revision),
        'stale or closed standalone restore',
      )
    current()
    const { scripts } = this.#live()
    apply(assertScriptsAlive, scripts, [])
    this.#checkState(plan.before)
    this.#checkState(plan.after)
    this.#live()
    apply(assertScriptsAlive, scripts, [])
    current()
  }
  /** The ordinary world checkpoint transaction joins this participant directly.
   * Validation reserves the real owner; no synthetic ScriptDraft is created.
   * Source Generic counts remain immutable seeds and keep their saved bounds. */
  prepareRestore(document: unknown): PreparedScriptParticipant {
    check(
      this.#restoring === null && this.#pending.size === 0 && this.#operations === 0,
      'quiescent standalone restore required',
    )
    const plan: RestorePlan = {
      before: this.#state,
      revision: this.#revision,
      after: this.#state,
      phase: 'validating',
      appliedRevision: null,
    }
    this.#restoring = plan
    try {
      this.#live()
      plan.after = this.#checkState(document)
      plan.phase = 'prepared'
      this.#restoreGuard(plan, false)
    } catch (fault) {
      plan.phase = 'discarded'
      if (this.#restoring === plan) this.#restoring = null
      throw fault
    }
    const owner = new NativeWeakRef(this)
    const step = (
      operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
    ): void => {
      const self = apply(deref, owner, []) as AuthorityOriginalGenericUses | undefined
      if (operation === 'discard') {
        if (plan.phase === 'published' || plan.phase === 'undone' || plan.phase === 'discarded') return
        check(plan.phase !== 'applied', 'rewind applied standalone restore before release')
        plan.phase = 'discarded'
        if (self && self.#restoring === plan) self.#restoring = null
        return
      }
      check(self, 'standalone restore owner expired')
      if (operation === 'preflightApply' || operation === 'apply') {
        self.#restoreGuard(plan, false)
        if (operation === 'apply') {
          self.#state = plan.after
          self.#revision++
          plan.appliedRevision = self.#revision
          plan.phase = 'applied'
        }
      } else if (operation === 'publish') {
        self.#restoreGuard(plan, true)
        plan.phase = 'published'
        self.#restoring = null
      } else {
        check(plan.phase === 'prepared' || plan.phase === 'applied', 'standalone restore undo replay')
        self.#restoreGuard(plan, plan.phase === 'applied')
        if (operation === 'rollback') {
          if (plan.phase === 'applied') {
            self.#state = plan.before
            self.#revision++
          }
          plan.phase = 'undone'
          self.#restoring = null
        }
      }
    }
    return freeze({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  clear(): void {
    this.#bindings = null
    if (this.#restoring) {
      this.#restoring.phase = 'discarded'
      this.#restoring = null
    }
    for (const plan of this.#pending) {
      plan.phase = 'discarded'
      this.#close(plan)
    }
    this.#state = freeze({ version: 1, kits: freeze([]) })
    this.#revision++
  }
}
