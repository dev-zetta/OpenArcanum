// SPDX-License-Identifier: GPL-3.0-or-later
import { readOwnedRegistryGenerationMetadata, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
const movementOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  movementOwnedRegistryGet = registryMapGet
import type { AuthorityServer } from './AuthorityServer'
import type Entity from '../../shared/entity/Entity'
import type AuthorityOriginalNpcRunQueue from './AuthorityOriginalNpcRunQueue'
import type { AuthorityOriginalNpcRunQueueOptions } from './AuthorityOriginalNpcRunQueue'
import type AuthorityOriginalNpcAnimationPump from './AuthorityOriginalNpcAnimationPump'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import { deriveReviewedOriginalOrdinaryStats } from '../dialogue/OriginalSocialCatalog'
import { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import { assertAuthorityOriginalNpcPlannerInputBindings } from './AuthorityOriginalNpcMotionInputs'
import { requestAuthorityOriginalNpcRunShared } from './AuthorityOriginalNpcRunQueue'
import type { OriginalRunNativePoint } from './OriginalQueuedRun'
import Sector from '../../shared/map/Sector'
import type { AuthorityEntity } from './AuthorityTypes'

export interface AuthorityOriginalNpcScriptMovementOwners {
  readonly options: AuthorityOriginalNpcRunQueueOptions
  readonly queue: AuthorityOriginalNpcRunQueue
  readonly pump: AuthorityOriginalNpcAnimationPump
}
/** Stable private Server root. This shape itself grants no runtime role. */
export type AuthorityOriginalNpcScriptMovementRoot = Readonly<
  Pick<
    AuthorityOriginalNpcRunQueueOptions,
    | 'manager'
    | 'map'
    | 'player'
    | 'scripts'
    | 'resources'
    | 'references'
    | 'world'
    | 'ownership'
    | 'catalog'
    | 'sources'
  >
>
type Owners = AuthorityOriginalNpcScriptMovementOwners
type Root = AuthorityOriginalNpcScriptMovementRoot
type Operation = 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'
interface ActorFence {
  readonly owners: WeakRef<Owners>
  readonly actor: WeakRef<AuthorityEntity>
  readonly sourcePath: string
  readonly handle: Readonly<{ low: number; high: number }>
}
interface Fence {
  readonly token: object
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly actors: Map<string, ActorFence>
  phase: 'preparing' | 'applied' | 'undone'
}
const ownerBrand = new WeakSet<object>(),
  assertDraft = ScriptEngine.prototype.assertDraft,
  allocationFor = AuthorityRuntimeReferences.prototype.allocationFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  apply = Reflect.apply,
  mapGet = Map.prototype.get
const rootKeys = [
  'manager',
  'map',
  'player',
  'scripts',
  'resources',
  'references',
  'world',
  'ownership',
  'catalog',
  'sources',
] as const
let rootReader: typeof import('./AuthorityServer').readAuthorityOriginalNpcScriptMovementRoot | undefined,
  rowResolver: typeof import('./AuthorityServer').resolveAuthorityOriginalNpcScriptMovementOwners | undefined
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC script movement: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_SCRIPT_MOVEMENT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function sourceRoot(server: AuthorityServer): Root {
  const read = (rootReader ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .readAuthorityOriginalNpcScriptMovementRoot)
  return read(server)
}
function sourceOwners(server: AuthorityServer, root: Root, targetId: string): Owners | null {
  const read = (rowResolver ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .resolveAuthorityOriginalNpcScriptMovementOwners)
  return read(server, root, targetId)
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'SCR74 signed32 operand required',
  )
  return value
}
/** Native SCR74 packs its two signed operands with the lower sign extension
 * OR'd into the upper DWORD. This numeric helper grants no Source authority. */
export function packOriginalNpcScriptRunLocation(first: number, second: number): OriginalRunNativePoint {
  first = signed(first)
  second = signed(second)
  return Object.freeze({ low: first >>> 0, high: (second | (first >> 31)) >>> 0 })
}
/** SCR74 finite host for actual Server-enrolled source rows. No caller
 * supplies a resolver/provider or creates a Queue/actor permission by DTO. */
export default class AuthorityOriginalNpcScriptMovement {
  #server: WeakRef<AuthorityServer> | null
  readonly #engine: WeakRef<ScriptEngine>
  readonly #rootIdentity: WeakRef<Root>
  readonly #mapWidth: number
  readonly #mapHeight: number
  readonly #widthLimit: number
  readonly #heightLimit: number
  readonly #drafts = new WeakMap<ScriptTransactionDraft, Fence>()
  readonly #open = new Map<object, Fence>()
  #busy = false
  constructor(server: AuthorityServer) {
    const root = sourceRoot(server)
    check(
      root && readAuthorityScriptsBindingMap(root.scripts, root.player) === root.map,
      'actual paired Source movement root required',
    )
    this.#mapWidth = root.map.width
    this.#mapHeight = root.map.height
    this.#widthLimit = this.#mapWidth * Sector.Width
    this.#heightLimit = this.#mapHeight * Sector.Height
    check(
      Number.isSafeInteger(this.#mapWidth) &&
        this.#mapWidth > 0 &&
        Number.isSafeInteger(this.#mapHeight) &&
        this.#mapHeight > 0 &&
        Number.isSafeInteger(this.#widthLimit) &&
        Number.isSafeInteger(this.#heightLimit),
      'finite Source map bounds required',
    )
    this.#server = new WeakRef(server)
    this.#engine = new WeakRef(root.scripts.engine)
    this.#rootIdentity = new WeakRef(root)
    ownerBrand.add(this)
  }
  #root(): Readonly<{ server: AuthorityServer; root: Root }> {
    check(ownerBrand.has(this), 'disposed or foreign movement owner')
    const server = this.#server?.deref()
    check(server, 'Source movement Server expired')
    const root = sourceRoot(server)
    check(
      root === this.#rootIdentity.deref() &&
        root.scripts.engine === this.#engine.deref() &&
        readAuthorityScriptsBindingMap(root.scripts, root.player) === root.map &&
        root.map.width === this.#mapWidth &&
        root.map.height === this.#mapHeight,
      'Source movement root changed',
    )
    return { server, root }
  }
  #owners(server: AuthorityServer, root: Root, targetId: string): Owners {
    const o = sourceOwners(server, root, targetId)
    check(o && o.options && o.queue && o.pump, 'Script target is not an actual enrolled Source movement actor')
    for (const key of rootKeys) check(o.options[key] === root[key], 'Source movement row belongs to another root')
    return o
  }
  #actor(o: Owners): AuthorityEntity {
    const p = o.options,
      actor = p.actor
    check(
      actor &&
        actor.map === p.map &&
        (actor as unknown as Entity).manager === p.manager &&
        (movementOwnedRegistryMetadata(p.manager.entities)
          ? movementOwnedRegistryGet(p.manager.entities, actor.id)
          : mapGet.call(p.manager.entities, actor.id)) === actor &&
        actor.base.type === 'Npc',
      'actual Source NPC allocation required',
    )
    const ordinary = deriveReviewedOriginalOrdinaryStats(p.catalog, actor.sourcePath),
      human = actor.base.prototype === 17106 && ordinary.profile === 'source-human-lukan84-64',
      halfOgre = actor.base.prototype === 17262 && ordinary.profile === 'source-halfogre-hench85-71'
    check(human || halfOgre, 'actual checked Human/HalfOgre source family required')
    const row = apply(allocationFor, p.references, [actor]) as ReturnType<AuthorityRuntimeReferences['allocationFor']>
    check(
      row &&
        row.actor === actor &&
        row.row.active &&
        row.row.typeId === 16 &&
        row.row.prototypeId === actor.base.prototype &&
        apply(resolve, p.references, [row.row.handle])?.entity === actor,
      'Source NPC Reference execution changed',
    )
    return actor
  }
  #review(f: Fence): void {
    check(this.#open.get(f.token) === f, 'movement fence expired')
    const { server, root } = this.#root()
    for (const row of f.actors.values()) {
      const o = this.#owners(server, root, row.sourcePath),
        actor = this.#actor(o)
      check(row.owners.deref() === o && row.actor.deref() === actor, 'movement fence owner/allocation changed')
      const current = apply(allocationFor, o.options.references, [actor]) as NonNullable<
        ReturnType<AuthorityRuntimeReferences['allocationFor']>
      >
      check(
        current && current.row.handle.low === row.handle.low && current.row.handle.high === row.handle.high,
        'movement fence Reference lifetime changed',
      )
    }
  }
  #release(f: Fence): void {
    const draft = f.draft.deref()
    if (draft && this.#drafts.get(draft) === f) this.#drafts.delete(draft)
    this.#open.delete(f.token)
    f.actors.clear()
  }
  #fence(draft: ScriptTransactionDraft, o: Owners, actor: AuthorityEntity): void {
    let f = this.#drafts.get(draft)
    if (f) {
      check(f.phase === 'preparing' && this.#open.get(f.token) === f, 'movement draft fence was closed')
      this.#review(f)
    }
    const row = apply(allocationFor, o.options.references, [actor]) as ReturnType<
      AuthorityRuntimeReferences['allocationFor']
    >
    check(row && row.actor === actor && row.row.active, 'movement actor allocation expired before fencing')
    const prior = f?.actors.get(actor.sourcePath)
    if (prior) {
      check(
        prior.owners.deref() === o &&
          prior.actor.deref() === actor &&
          prior.handle.low === row.row.handle.low &&
          prior.handle.high === row.row.handle.high,
        'same source actor changed within one movement draft',
      )
      return
    }
    if (!f) {
      f = { token: Object.freeze({}), draft: new WeakRef(draft), actors: new Map(), phase: 'preparing' }
      this.#drafts.set(draft, f)
      this.#open.set(f.token, f)
    }
    f.actors.set(actor.sourcePath, {
      owners: new WeakRef(o),
      actor: new WeakRef(actor),
      sourcePath: actor.sourcePath,
      handle: Object.freeze({ low: row.row.handle.low, high: row.row.handle.high }),
    })
    if (f.actors.size === 1)
      try {
        draft.enlist(AuthorityOriginalNpcScriptMovement.#receipt(new WeakRef(this), f.token))
      } catch (error) {
        this.#release(f)
        throw error
      }
  }
  static #receipt(owner: WeakRef<AuthorityOriginalNpcScriptMovement>, token: object): PreparedScriptParticipant {
    let closed = false
    const step = (op: Operation) => {
      if (closed) {
        check(op === 'discard', 'movement fence is terminal')
        return
      }
      const self = owner.deref()
      if (!self && op === 'discard') {
        closed = true
        return
      }
      check(self, 'movement owner expired')
      self.#step(token, op)
      if (!self.#open.has(token)) closed = true
    }
    return Object.freeze({
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  #step(token: object, op: Operation): void {
    const f = this.#open.get(token)
    check(f, 'movement fence expired')
    if (op === 'preflightApply' || op === 'apply') {
      check(f.phase === 'preparing', 'movement fence apply replay')
      this.#review(f)
      if (op === 'apply') f.phase = 'applied'
      return
    }
    // Outer rollback/discard may still hold installed Source records. Only the
    // private multi-row fence is released; no live Source provider is called.
    if (op === 'preflightRollback') {
      check(f.phase === 'preparing' || f.phase === 'applied', 'movement fence undo replay')
      return
    }
    if (op === 'rollback') {
      check(f.phase === 'preparing' || f.phase === 'applied', 'movement fence rollback replay')
      f.phase = 'undone'
      return
    }
    if (op === 'publish') {
      check(f.phase === 'applied', 'movement fence publication before apply')
      try {
        this.#review(f)
      } finally {
        this.#release(f)
      }
      return
    }
    check(f.phase !== 'applied', 'undo or publish movement fence before discard')
    this.#release(f)
  }
  runTo(targetId: string | null, first: number, second: number, draft: ScriptTransactionDraft): void {
    const engine = this.#engine.deref()
    check(engine, 'movement Engine expired')
    apply(assertDraft, engine, [draft])
    draft.guard(() => {
      check(!this.#busy, 'Source movement call is nonreentrant')
      this.#busy = true
      try {
        const { server, root } = this.#root()
        // NULL is a native void no-op after the genuine global owner/Draft guard;
        // it does not resolve an arbitrary cohort row or pack coordinates.
        if (targetId === null) return
        check(typeof targetId === 'string' && targetId.length > 0, 'non-NULL Script actor identity required')
        const o = this.#owners(server, root, targetId),
          p = o.options,
          actor = this.#actor(o)
        check(targetId === actor.sourcePath || targetId === actor.id, 'resolved Source movement identity differs')
        assertAuthorityOriginalNpcPlannerInputBindings(
          p.inputs,
          p.manager,
          p.map,
          p.player,
          actor,
          p.scripts,
          p.resources,
          p.ownership,
          p.catalog,
          p.sources,
        )
        const target = packOriginalNpcScriptRunLocation(first, second)
        check(
          target.low <= 0x7fffffff &&
            target.high <= 0x7fffffff &&
            target.high < this.#widthLimit &&
            target.low < this.#heightLimit,
          'packed SCR74 LOCATION is outside the admitted nonnegative Source map',
        )
        this.#fence(draft, o, actor)
        // Native ignores Queue refusal. One actual Draft may visit several real
        // enrolled rows; each Queue joins the same World scheduler/global budget.
        requestAuthorityOriginalNpcRunShared(o.queue, target, 3, draft)
        this.#review(this.#drafts.get(draft)!)
      } finally {
        this.#busy = false
      }
    })
  }
  dispose(): void {
    check(!this.#busy && this.#open.size === 0, 'finish movement draft before disposal')
    ownerBrand.delete(this)
    this.#server = null
  }
}
const run = AuthorityOriginalNpcScriptMovement.prototype.runTo,
  dispose = AuthorityOriginalNpcScriptMovement.prototype.dispose
export function runAuthorityOriginalNpcScriptMovement(
  owner: AuthorityOriginalNpcScriptMovement,
  targetId: string | null,
  first: number,
  second: number,
  draft: ScriptTransactionDraft,
): void {
  apply(run, owner, [targetId, first, second, draft])
}
export function disposeAuthorityOriginalNpcScriptMovement(owner: AuthorityOriginalNpcScriptMovement): void {
  apply(dispose, owner, [])
}
