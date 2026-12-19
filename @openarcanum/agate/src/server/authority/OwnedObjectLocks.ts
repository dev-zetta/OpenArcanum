// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import ScriptEngine, { assertScriptHostEventDispatch, type ScriptSnapshot } from '../../shared/scripting/ScriptEngine'
import type {
  PreparedScriptParticipant,
  ScriptObjectLockEvent,
  ScriptTransactionDraft,
} from '../../shared/scripting/ScriptApi'
import {
  originalObjectLocked,
  setOriginalObjectLocked,
  setOriginalObjectJammed,
  processOriginalObjectLockEvent,
  type OriginalObjectLockEventHost,
} from './OriginalObjectLocks'

export interface OwnedLockObject {
  readonly id: string
  readonly type: 'Portal' | 'Container'
  readonly flags: number
  readonly basicPrototype: number
}
export interface OwnedObjectLocksSnapshot {
  readonly version: 1
  readonly profile: 'owned-object-locks-v1'
  readonly contentIdentity: string
  readonly objects: readonly Readonly<{ id: string; flags: number }>[]
}
export interface OwnedObjectLocksOptions {
  readonly profile: 'owned-object-locks-v1'
  readonly engine: ScriptEngine
  readonly objects: readonly OwnedLockObject[]
  readonly clockIdentity: string
  /** All callbacks are trusted defining-world capabilities, not script APIs.
   * Artwork callbacks must stage into the SAME draft and support its undo. */
  assertObject(id: string, type: 'Portal' | 'Container', draft: ScriptTransactionDraft): void
  /** Capture a passive allocation/source read fence while the draft is live.
   * Its preflight/apply must recheck identity after normal draft revocation. */
  prepareObjectReview(
    id: string,
    type: 'Portal' | 'Container',
    draft: ScriptTransactionDraft,
  ): PreparedScriptParticipant
  hour(draft: ScriptTransactionDraft): number
  portalIsOpen(id: string, draft: ScriptTransactionDraft): boolean
  togglePortal(id: string, draft: ScriptTransactionDraft): void
  currentArtFrame(id: string, draft: ScriptTransactionDraft): number
  decrementCurrentAid(id: string, draft: ScriptTransactionDraft): void
}
interface Pending {
  readonly before: OwnedObjectLocksSnapshot
  after: OwnedObjectLocksSnapshot
  readonly epoch: number
  phase: 'prepared' | 'applied' | 'closed' | 'published'
}
const engineAssert = ScriptEngine.prototype.assertDraft
const u32 = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff
const i32 = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
const id = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= 1024 && !/[\x00-\x1f\x7f]/.test(v)
function fail(detail: string): never {
  throw Object.assign(new Error(`Owned object locks: ${detail}`), { code: 'UNSUPPORTED_OWNED_OBJECT_LOCKS' })
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
function exact(v: unknown, keys: readonly string[]): v is Record<string, unknown> {
  return (
    !!v &&
    typeof v === 'object' &&
    !types.isProxy(v) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(v)) &&
    Reflect.ownKeys(v).length === keys.length &&
    keys.every(k => Object.hasOwn(Object.getOwnPropertyDescriptor(v, k) ?? {}, 'value'))
  )
}
function voidResult(v: unknown): void {
  if (v && (typeof v === 'object' || typeof v === 'function') && typeof Reflect.get(v, 'then') === 'function')
    void Promise.resolve(v).catch(() => {})
  check(v === undefined, 'defining-world writer must finish synchronously without a result')
}

/** World-local, saved flag store for explicitly authored modules. This is not
 * a Source grant: AuthoritySourceObjectLocks supplies the separate immutable
 * record/prototype, Reference, planning and current-AID joins for retail data.
 * ScriptEngine owns timer IDs, clock, ordering and persistence; this owner
 * commits flags with that queue and the defining owner's artwork effects. */
export default class OwnedObjectLocks {
  readonly contentIdentity: string
  readonly #objects: ReadonlyMap<string, OwnedLockObject>
  #context: Readonly<OwnedObjectLocksOptions> | null
  #state: OwnedObjectLocksSnapshot
  #epoch = 0
  readonly #pending = new WeakMap<ScriptTransactionDraft, Pending>()
  readonly #reviewedObjects = new WeakMap<ScriptTransactionDraft, Set<string>>()
  constructor(options: OwnedObjectLocksOptions) {
    check(
      options &&
        !types.isProxy(options) &&
        options.profile === 'owned-object-locks-v1' &&
        options.engine instanceof ScriptEngine &&
        id(options.clockIdentity) &&
        Array.isArray(options.objects) &&
        !types.isProxy(options.objects) &&
        options.objects.length <= 65536,
      'explicit owned module, genuine engine and bounded object declaration required',
    )
    for (const name of [
      'assertObject',
      'prepareObjectReview',
      'hour',
      'portalIsOpen',
      'togglePortal',
      'currentArtFrame',
      'decrementCurrentAid',
    ] as const) {
      const field = Object.getOwnPropertyDescriptor(options, name)
      check(
        field &&
          Object.hasOwn(field, 'value') &&
          typeof field.value === 'function' &&
          !types.isProxy(field.value) &&
          !types.isAsyncFunction(field.value),
        'synchronous defining-world capability required',
      )
    }
    const objects = options.objects
      .map(row => {
        check(
          exact(row, ['id', 'type', 'flags', 'basicPrototype']) &&
            id(row.id) &&
            (row.type === 'Portal' || row.type === 'Container') &&
            (u32(row.flags) || i32(row.flags)) &&
            i32(row.basicPrototype),
          'invalid owned lock declaration',
        )
        return Object.freeze({ id: row.id, type: row.type, flags: row.flags >>> 0, basicPrototype: row.basicPrototype })
      })
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    check(new Set(objects.map(row => row.id)).size === objects.length, 'duplicate owned lock identity')
    this.#objects = new Map(objects.map(row => [row.id, row]))
    this.contentIdentity = createHash('sha256')
      .update(JSON.stringify(['owned-object-locks-v1', options.clockIdentity, objects]))
      .digest('hex')
    this.#context = Object.freeze({ ...options, objects: Object.freeze(objects) })
    this.#state = this.#snapshot(objects.map(({ id, flags }) => Object.freeze({ id, flags })))
  }
  #live(): Readonly<OwnedObjectLocksOptions> {
    check(this.#context, 'world was disposed')
    return this.#context
  }
  #snapshot(objects: readonly Readonly<{ id: string; flags: number }>[]): OwnedObjectLocksSnapshot {
    return Object.freeze({
      version: 1,
      profile: 'owned-object-locks-v1',
      contentIdentity: this.contentIdentity,
      objects: Object.freeze([...objects]),
    })
  }
  #participant(
    after: OwnedObjectLocksSnapshot,
    draft?: ScriptTransactionDraft,
  ): { pending: Pending; participant: PreparedScriptParticipant } {
    this.#live()
    const p: Pending = { before: this.#state, after, epoch: this.#epoch, phase: 'prepared' },
      weak = draft && new WeakRef(draft)
    const review = (applied: boolean) => {
      this.#live()
      check(
        p.phase === (applied ? 'applied' : 'prepared') &&
          this.#state === (applied ? p.after : p.before) &&
          this.#epoch === p.epoch + (applied ? 1 : 0),
        'prepared state was superseded',
      )
    }
    const close = () => {
      const held = weak?.deref()
      if (held && this.#pending.get(held) === p) this.#pending.delete(held)
    }
    return {
      pending: p,
      participant: {
        rollbackBarrier: true,
        preflightApply: () => review(false),
        apply: () => {
          review(false)
          this.#state = p.after
          this.#epoch++
          p.phase = 'applied'
        },
        preflightRollback: () => review(true),
        rollback: () => {
          if (p.phase === 'prepared') {
            p.phase = 'closed'
            close()
            return
          }
          review(true)
          this.#state = p.before
          this.#epoch = p.epoch
          p.phase = 'closed'
          close()
        },
        publish: () => {
          review(true)
          p.phase = 'published'
          close()
        },
        discard: () => {
          if (p.phase === 'prepared') {
            p.phase = 'closed'
            close()
          }
        },
      },
    }
  }
  #write(objectId: string, flags: number, draft: ScriptTransactionDraft): void {
    let p = this.#pending.get(draft)
    if (!p) {
      const prepared = this.#participant(this.#state, draft)
      p = prepared.pending
      this.#pending.set(draft, p)
      draft.enlist(prepared.participant)
    }
    check(p.phase === 'prepared', 'draft flag owner is no longer preparing')
    p.after = this.#snapshot(
      p.after.objects.map(row => (row.id === objectId ? Object.freeze({ id: objectId, flags }) : row)),
    )
  }
  #host(objectId: string, draft: ScriptTransactionDraft): OriginalObjectLockEventHost {
    const c = this.#live()
    engineAssert.call(c.engine, draft)
    return draft.guard(() => {
      const row = this.#objects.get(objectId)
      check(row, 'object is outside this owned declaration')
      const review = () => {
        check(this.#live() === c, 'world owner changed')
        engineAssert.call(c.engine, draft)
        voidResult(c.assertObject(objectId, row.type, draft))
      }
      review()
      let reviewed = this.#reviewedObjects.get(draft)
      if (!reviewed) {
        reviewed = new Set()
        this.#reviewedObjects.set(draft, reviewed)
      }
      if (!reviewed.has(objectId)) {
        const fence = c.prepareObjectReview(objectId, row.type, draft)
        check(
          fence && typeof fence === 'object' && !types.isProxy(fence) && !types.isPromise(fence),
          'passive defining-object review required',
        )
        draft.enlist(fence)
        reviewed.add(objectId)
      }
      return {
        guard: body =>
          draft.guard(() => {
            review()
            return body()
          }),
        isLockable: () => {
          review()
          return row.basicPrototype !== 0xbcf
        },
        objectType: () => {
          review()
          return row.type === 'Portal' ? 1 : 2
        },
        readFlags: nativeType => {
          review()
          check(nativeType === (row.type === 'Portal' ? 1 : 2), 'flag layout changed')
          return (this.#pending.get(draft)?.after ?? this.#state).objects.find(value => value.id === objectId)!.flags
        },
        writeFlags: (nativeType, flags) => {
          review()
          check(nativeType === (row.type === 'Portal' ? 1 : 2) && u32(flags), 'invalid flag write')
          this.#write(objectId, flags, draft)
        },
        hour: () => {
          review()
          return c.hour(draft)
        },
        enqueueLockEvent: delay => {
          review()
          draft.enqueueHostEvent({ kind: 'original-object-lock', nativeType: 21, holderId: objectId }, delay)
        },
        portalIsOpen: () => {
          review()
          return c.portalIsOpen(objectId, draft)
        },
        togglePortal: () => {
          review()
          voidResult(c.togglePortal(objectId, draft))
        },
        currentArtFrame: () => {
          review()
          return c.currentArtFrame(objectId, draft)
        },
        decrementCurrentAid: () => {
          review()
          voidResult(c.decrementCurrentAid(objectId, draft))
        },
      }
    })
  }
  locked(objectId: string, draft: ScriptTransactionDraft): 0 | 1 {
    return originalObjectLocked(this.#host(objectId, draft))
  }
  flags(objectId: string, draft: ScriptTransactionDraft): number {
    const host = this.#host(objectId, draft)
    return host.guard(() => host.readFlags(host.objectType()))
  }
  setLocked(objectId: string, value: number, draft: ScriptTransactionDraft): void {
    setOriginalObjectLocked(this.#host(objectId, draft), value)
  }
  setJammed(objectId: string, value: number, draft: ScriptTransactionDraft): 0 | 1 {
    return setOriginalObjectJammed(this.#host(objectId, draft), value)
  }
  dispatch(event: Readonly<ScriptObjectLockEvent>, draft: ScriptTransactionDraft): void {
    const c = this.#live()
    assertScriptHostEventDispatch(c.engine, draft, event)
    check(
      event.kind === 'original-object-lock' && event.nativeType === 21 && event.holderId !== null,
      'actual nonnull Lock21 dispatch required',
    )
    processOriginalObjectLockEvent(this.#host(event.holderId, draft))
  }
  snapshot(): OwnedObjectLocksSnapshot {
    this.#live()
    return this.#state
  }
  /** Internal DATA projection only; this grants no defining-world role. */
  planningState(draft?: ScriptTransactionDraft): OwnedObjectLocksSnapshot {
    const c = this.#live()
    if (draft) engineAssert.call(c.engine, draft)
    return draft ? (this.#pending.get(draft)?.after ?? this.#state) : this.#state
  }
  assertPlanningState(state: OwnedObjectLocksSnapshot, draft?: ScriptTransactionDraft): void {
    this.#live()
    check(
      (draft ? (this.#pending.get(draft)?.after ?? this.#state) : this.#state) === state,
      'planning flags were superseded',
    )
  }
  validateQueue(snapshot: ScriptSnapshot): void {
    this.#live()
    for (const call of snapshot.scheduled)
      if (call.event?.kind === 'original-object-lock' && call.event.holderId !== null)
        check(this.#objects.has(call.event.holderId), 'saved Lock21 target is outside the owned declaration')
  }
  prepareRestore(raw: unknown, scripts: ScriptSnapshot): PreparedScriptParticipant {
    this.#live()
    this.validateQueue(scripts)
    check(
      exact(raw, ['version', 'profile', 'contentIdentity', 'objects']) &&
        raw.version === 1 &&
        raw.profile === 'owned-object-locks-v1' &&
        raw.contentIdentity === this.contentIdentity &&
        Array.isArray(raw.objects) &&
        !types.isProxy(raw.objects) &&
        raw.objects.length === this.#objects.size,
      'incompatible lock checkpoint',
    )
    const objects = raw.objects.map((row, index) => {
      const original = this.#state.objects[index]!,
        seed = this.#objects.get(original.id)!
      check(
        exact(row, ['id', 'flags']) &&
          row.id === original.id &&
          u32(row.flags) &&
          (row.flags & ~3) >>> 0 === (seed.flags & ~3) >>> 0,
        'saved lock identity or immutable flag bits changed',
      )
      return Object.freeze({ id: row.id, flags: row.flags })
    })
    return this.#participant(this.#snapshot(objects)).participant
  }
  dispose(): void {
    this.#context = null
  }
}
