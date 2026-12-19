// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type {
  PreparedScriptParticipant,
  ScriptHostEvent,
  ScriptItemDecayEvent,
  ScriptTransactionDraft,
} from '../../shared/scripting/ScriptApi'
import type { ScriptSnapshot } from '../../shared/scripting/ScriptEngine'
import type { OriginalDateTime } from './OriginalCalendar'
import InventoryOwnership from './InventoryOwnership'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import OriginalPotionInventoryProfile, { assertOriginalPotionInventoryProfile } from './OriginalPotionInventoryProfile'
import AuthorityGold, { readAuthorityGoldLightTemplate, type AuthorityGoldLightTemplate } from './AuthorityGold'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import type Manager from '../../shared/entity/Manager'
import type { ItemRecord } from './InventoryOwnership'
import type { ItemEntity } from './AuthorityTypes'

export interface OriginalItemDecaySnapshot {
  readonly version: 1
  readonly profile: 'original-item-decay-v1'
  readonly contentIdentity: string
  readonly processCount: number
}
export interface AuthorityOriginalItemDecayOptions {
  readonly ownership: InventoryOwnership
  readonly lifecycle: AuthorityItemLifecycle
  readonly profile?: OriginalPotionInventoryProfile
  /** Privately reviewed same-world Gold, including retained runtime births.
   * A public Gold type or presentation template is not decay authority. */
  readonly gold?: AuthorityGold
  /** Captured retail item fields, including genuine retained recipe births. */
  readonly merchant?: OriginalMerchantInventoryHost
  /** Explicit modern fresh-world initializer, not a captured native global. */
  readonly initialProcessCount: 1
  readonly editor: false
  readonly clockIdentity: string
  /** This must use the SAME candidate game clock as the draft's timer queue.
   * A source Calendar or an explicitly declared owned origin supplies it. */
  dateTime(draft: ScriptTransactionDraft): OriginalDateTime
  assertDraft(draft: ScriptTransactionDraft): void
}
interface Context {
  readonly ownership: InventoryOwnership
  readonly lifecycle: AuthorityItemLifecycle
  readonly profile?: OriginalPotionInventoryProfile
  readonly gold?: AuthorityGold
  readonly goldTemplate?: AuthorityGoldLightTemplate
  readonly merchant?: OriginalMerchantInventoryHost
  readonly dateTime: AuthorityOriginalItemDecayOptions['dateTime']
  readonly assertDraft: AuthorityOriginalItemDecayOptions['assertDraft']
}
interface Pending {
  readonly before: OriginalItemDecaySnapshot
  after: OriginalItemDecaySnapshot
  readonly baseEpoch: number
  readonly sources: Map<string, WeakRef<ItemEntity>>
  phase: 'prepared' | 'applied' | 'closed' | 'published'
  appliedEpoch: number | null
}
const i32 = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
const u32 = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 0xffffffff
const captureGoldTemplate = AuthorityGold.prototype.captureLightTemplate
const reviewGold = AuthorityGold.prototype.reviewGold
const assertMerchantWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorld
const merchantIdentity = OriginalMerchantInventoryHost.prototype.sourceContentIdentity
const merchantDecaySource = OriginalMerchantInventoryHost.prototype.itemDecaySource
function fail(detail: string): never {
  throw Object.assign(new Error(`Original item decay: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_ITEM_DECAY' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('host capability must finish synchronously')
  }
  return value
}
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
    Reflect.ownKeys(value).length === keys.length &&
    keys.every(key => {
      const field = Object.getOwnPropertyDescriptor(value, key)
      return field && Object.hasOwn(field, 'value')
    })
  )
}

/**00468010's detached DATA predicate. It grants no object, queue or profile
 * authority. The live adapter reads the parent only after null/editor/flags. */
export function originalItemDecayEligibility(facts: {
  readonly isNull: boolean
  readonly editor: boolean
  readonly itemFlags: number
  readonly parentBasicPrototype: number | null
}): boolean {
  check(
    exact(facts, ['isNull', 'editor', 'itemFlags', 'parentBasicPrototype']) &&
      typeof facts.isNull === 'boolean' &&
      typeof facts.editor === 'boolean' &&
      u32(facts.itemFlags) &&
      (facts.parentBasicPrototype === null || i32(facts.parentBasicPrototype)),
    'invalid detached eligibility facts',
  )
  return (
    !facts.isNull &&
    !facts.editor &&
    !(facts.itemFlags & 0x20000) &&
    (facts.parentBasicPrototype === null || facts.parentBasicPrototype === 0xbcf)
  )
}
/**0045A7F0: unsigned source milliseconds /1000 plus the low DWORD of
 * days*86400. Event param1 retains its signed int32 view, including overflow. */
export function originalItemDecayGameSeconds(value: OriginalDateTime): number {
  check(
    exact(value, ['days', 'milliseconds']) && u32(value.days) && u32(value.milliseconds),
    'candidate native DateTime required',
  )
  return Number((BigInt(value.days) * 86400n + BigInt(Math.floor(value.milliseconds / 1000))) & 0xffffffffn) | 0
}

/** Exact bounded467FC0/468010/468090/468110 orchestration over genuine fixed
 * Food and privately reviewed Gold allocations. ScriptEngine owns the saved type25 FIFO and candidate
 * clock; Ownership/Lifecycle own every physical drop, hook and destruction.
 * This does not mint native pointer references or infer startup timers. */
export default class AuthorityOriginalItemDecay {
  readonly contentIdentity: string
  #context: Context | null
  #state: OriginalItemDecaySnapshot
  #epoch = 0
  readonly #pending = new WeakMap<ScriptTransactionDraft, Pending>()
  constructor(options: AuthorityOriginalItemDecayOptions) {
    check(
      options &&
        options.ownership instanceof InventoryOwnership &&
        options.lifecycle instanceof AuthorityItemLifecycle &&
        options.lifecycle.ownership === options.ownership &&
        options.initialProcessCount === 1 &&
        options.editor === false &&
        typeof options.clockIdentity === 'string' &&
        options.clockIdentity.length > 0 &&
        options.clockIdentity.length <= 1024 &&
        !/[\x00-\x1f\x7f]/.test(options.clockIdentity) &&
        typeof options.dateTime === 'function' &&
        typeof options.assertDraft === 'function',
      'genuine same-world lifecycle and explicit fresh enabled/clock policy required',
    )
    check(options.profile || options.gold || options.merchant, 'a genuine item source profile is required')
    if (options.profile) assertOriginalPotionInventoryProfile(options.profile, options.ownership)
    check(
      !options.gold || (options.gold instanceof AuthorityGold && options.gold.ownership === options.ownership),
      'Gold belongs to another inventory world',
    )
    if (options.merchant) assertMerchantWorld.call(options.merchant, options.ownership)
    const goldTemplate = options.gold && captureGoldTemplate.call(options.gold)
    const goldIdentity =
      goldTemplate &&
      readAuthorityGoldLightTemplate(
        goldTemplate,
        options.gold!,
        options.ownership.bindingMap.entityManager as unknown as Manager,
      ).templateIdentity
    const sourceIdentity = options.merchant
      ? [
          'retail-items-v1',
          merchantIdentity.call(options.merchant, options.ownership),
          options.profile?.contentIdentity ?? null,
          goldIdentity ?? null,
        ]
      : goldIdentity
        ? ['food-and-gold-v1', options.profile?.contentIdentity ?? null, goldIdentity]
        : options.profile!.contentIdentity
    this.contentIdentity = createHash('sha256')
      .update(
        JSON.stringify(['original-item-decay-v1', sourceIdentity, options.clockIdentity, 'modern-initial-enabled1']),
      )
      .digest('hex')
    this.#context = {
      ownership: options.ownership,
      lifecycle: options.lifecycle,
      profile: options.profile,
      gold: options.gold,
      goldTemplate,
      merchant: options.merchant,
      dateTime: options.dateTime.bind(options),
      assertDraft: options.assertDraft.bind(options),
    }
    this.#state = Object.freeze({
      version: 1,
      profile: 'original-item-decay-v1',
      contentIdentity: this.contentIdentity,
      processCount: 1,
    })
  }
  #live(): Context {
    const context = this.#context
    check(context, 'world was disposed')
    if (context.profile) assertOriginalPotionInventoryProfile(context.profile, context.ownership)
    if (context.merchant) assertMerchantWorld.call(context.merchant, context.ownership)
    if (context.gold && context.goldTemplate)
      readAuthorityGoldLightTemplate(
        context.goldTemplate,
        context.gold,
        context.ownership.bindingMap.entityManager as unknown as Manager,
      )
    return context
  }
  assertWorld(ownership: InventoryOwnership): void {
    check(this.#live().ownership === ownership, 'decay belongs to another inventory world')
  }
  processingEnabled(draft: ScriptTransactionDraft): boolean {
    return this.#within(draft, () => (this.#pending.get(draft)?.after ?? this.#state).processCount > 0)
  }
  #source(id: string, entity: ItemEntity, context: Context): number {
    check(entity.sourcePath === id, 'source allocation identity changed')
    const potion = context.profile?.source(entity)
    if (potion) {
      const flags = potion.fields.ITEM_FLAGS
      check(i32(flags), 'source ITEM_FLAGS required')
      return flags >>> 0
    }
    // AuthorityGold's private proof admits only an empty Item flag set and
    // rechecks the exact component/flag owner. Zero is that proved mask,
    // never a default for an unreviewed item family.
    if (context.gold && reviewGold.call(context.gold, entity)) {
      check([...entity.item.flags].length === 0, 'Gold ITEM_FLAGS changed')
      return 0
    }
    const retail = context.merchant && merchantDecaySource.call(context.merchant, entity)
    check(retail && u32(retail.itemFlags), 'target is outside genuine item source profiles')
    return retail.itemFlags
  }
  #within<T>(draft: ScriptTransactionDraft, action: (context: Context) => T): T {
    const context = this.#live()
    check(sync(context.assertDraft(draft)) === undefined, 'draft authentication returned a result')
    return draft.guard(() => action(context))
  }
  #prepare(
    after: OriginalItemDecaySnapshot,
    sources: Map<string, WeakRef<ItemEntity>>,
    draft?: ScriptTransactionDraft,
  ): { pending: Pending; participant: PreparedScriptParticipant } {
    this.#live()
    const pending: Pending = {
        before: this.#state,
        after,
        baseEpoch: this.#epoch,
        sources,
        phase: 'prepared',
        appliedEpoch: null,
      },
      weak = draft ? new WeakRef(draft) : null
    const validate = (applied: boolean) => {
      const context = this.#live()
      check(
        pending.phase === (applied ? 'applied' : 'prepared') &&
          this.#state === (applied ? pending.after : pending.before) &&
          this.#epoch === (applied ? pending.appliedEpoch : pending.baseEpoch),
        'prepared state or epoch was superseded',
      )
      for (const [id, reference] of pending.sources) {
        const entity = reference.deref()
        check(entity, 'source allocation expired')
        this.#source(id, entity, context)
      }
    }
    const close = (published = false) => {
      pending.phase = published ? 'published' : 'closed'
      pending.sources.clear()
      const current = weak?.deref()
      if (current && this.#pending.get(current) === pending) this.#pending.delete(current)
    }
    return {
      pending,
      participant: Object.freeze({
        rollbackBarrier: true,
        preflightApply: () => validate(false),
        preflightRollback: () => {
          check(pending.phase !== 'published', 'published state cannot roll back')
          if (pending.phase === 'applied') validate(true)
        },
        apply: () => {
          validate(false)
          this.#state = pending.after
          pending.appliedEpoch = ++this.#epoch
          pending.phase = 'applied'
        },
        rollback: () => {
          check(pending.phase !== 'published', 'published state cannot roll back')
          if (pending.phase === 'closed') return
          if (pending.phase === 'applied') {
            validate(true)
            this.#state = pending.before
            this.#epoch++
          }
          close()
        },
        publish: () => {
          validate(true)
          close(true)
        },
        discard: () => {
          if (pending.phase === 'closed' || pending.phase === 'published') return
          check(pending.phase !== 'applied', 'applied state requires rollback before discard')
          close()
        },
      }),
    }
  }
  #candidate(draft: ScriptTransactionDraft): Pending {
    let pending = this.#pending.get(draft)
    if (!pending) {
      const prepared = this.#prepare(Object.freeze({ ...this.#state }), new Map(), draft)
      pending = prepared.pending
      this.#pending.set(draft, pending)
      try {
        draft.enlist(prepared.participant)
      } catch (error) {
        prepared.participant.discard!()
        throw error
      }
    }
    check(pending.phase === 'prepared', 'draft decay state expired')
    return pending
  }
  #eligible(id: string | null, draft: ScriptTransactionDraft, context: Context): boolean {
    if (id === null) return false
    check(
      typeof id === 'string' && id.length > 0 && id.length <= 2048 && !/[\x00-\x1f\x7f]/.test(id),
      'invalid retained item identity',
    )
    const view = context.ownership.itemView(id, draft)
    check(view, 'target has no current inventory allocation')
    const flags = this.#source(id, view.entity, context)
    const sources = this.#candidate(draft).sources,
      previous = sources.get(id)
    check(!previous || previous.deref() === view.entity, 'source allocation changed in this draft')
    sources.set(id, new WeakRef(view.entity))
    if (flags & 0x20000) return false
    let parent: number | null = null
    if (view.projectedInventory && view.parent !== null) {
      const holder = context.ownership.inventoryOwnerView(view.parent, draft).entity
      check(i32(holder.base.prototype) && holder.base.prototype >= 20, 'current parent basic prototype is unavailable')
      parent = holder.base.prototype - 20
    }
    return originalItemDecayEligibility({
      isNull: false,
      editor: false,
      itemFlags: flags >>> 0,
      parentBasicPrototype: parent,
    })
  }
  schedule(id: string | null, delayGameMs: number, draft: ScriptTransactionDraft): string | null {
    return this.#within(draft, context => {
      check(u32(delayGameMs), 'native delay must be uint32 game milliseconds')
      if (!this.#eligible(id, draft, context)) return null
      draft.cancelHostEvents('original-item-decay', id)
      const scheduledAtSeconds = originalItemDecayGameSeconds(sync(context.dateTime(draft)))
      return draft.enqueueHostEvent(
        { kind: 'original-item-decay', nativeType: 25, holderId: id, scheduledAtSeconds },
        delayGameMs || 1,
      )
    })
  }
  cancel(id: string | null, draft: ScriptTransactionDraft): boolean {
    return this.#within(draft, context => {
      if (this.#eligible(id, draft, context)) return false
      draft.cancelHostEvents('original-item-decay', id)
      return true
    })
  }
  enable(draft: ScriptTransactionDraft): void {
    this.#within(draft, () => {
      const pending = this.#candidate(draft)
      pending.after = Object.freeze({ ...pending.after, processCount: (pending.after.processCount + 1) | 0 })
    })
  }
  disable(draft: ScriptTransactionDraft): void {
    this.#within(draft, () => {
      const pending = this.#candidate(draft)
      pending.after = Object.freeze({ ...pending.after, processCount: (pending.after.processCount - 1) | 0 })
    })
  }
  dispatch(event: Readonly<ScriptHostEvent>, draft: ScriptTransactionDraft): void {
    this.#within(draft, context => {
      check(
        exact(event, ['kind', 'nativeType', 'holderId', 'scheduledAtSeconds']) &&
          event.kind === 'original-item-decay' &&
          event.nativeType === 25 &&
          (event.holderId === null || typeof event.holderId === 'string') &&
          i32(event.scheduledAtSeconds),
        'actual type25 event required',
      )
      const pending = this.#candidate(draft)
      if (pending.after.processCount < 1) {
        this.schedule(event.holderId, 60000, draft)
        return
      }
      if (this.#eligible(event.holderId, draft, context))
        context.lifecycle.destroy(event.holderId, draft, { scriptId: 'engine:item-decay', entryLine: 0 })
    })
  }
  snapshot(): OriginalItemDecaySnapshot {
    this.#live()
    return Object.freeze({ ...this.#state })
  }
  prepareRestore(value: unknown): PreparedScriptParticipant {
    this.#live()
    check(
      exact(value, ['version', 'profile', 'contentIdentity', 'processCount']) &&
        value.version === 1 &&
        value.profile === 'original-item-decay-v1' &&
        value.contentIdentity === this.contentIdentity &&
        i32(value.processCount),
      'invalid checkpoint source identity or processing counter',
    )
    return this.#prepare(
      Object.freeze({
        version: 1,
        profile: 'original-item-decay-v1',
        contentIdentity: this.contentIdentity,
        processCount: value.processCount,
      }),
      new Map(),
    ).participant
  }
  validateQueue(snapshot: Pick<ScriptSnapshot, 'scheduled'>, candidateRecords?: ReadonlyMap<string, ItemRecord>): void {
    const context = this.#live()
    check(
      snapshot && Array.isArray(snapshot.scheduled) && snapshot.scheduled.length <= 4096,
      'invalid saved item-decay queue',
    )
    for (const call of snapshot.scheduled) {
      const event = call.event
      if (!event || event.kind !== 'original-item-decay') continue
      check(
        exact(event, ['kind', 'nativeType', 'holderId', 'scheduledAtSeconds']) &&
          event.nativeType === 25 &&
          i32(event.scheduledAtSeconds),
        'invalid saved type25 event',
      )
      if (event.holderId !== null) {
        const entity = candidateRecords
          ? candidateRecords.get(event.holderId)?.entity
          : context.ownership.itemView(event.holderId)?.entity
        check(entity, 'saved type25 target has no retained candidate allocation in source profiles')
        this.#source(event.holderId, entity, context)
      }
    }
  }
  dispose(): void {
    this.#context = null
    this.#epoch++
  }
}
export type { ScriptItemDecayEvent }
