// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import type { StagedEntityAllocation, StagedEntityRegistration } from '../../shared/entity/Manager'
import {
  readInventoryOwnershipFinalizedDraftTerrainFlags,
  type OwnershipTerrainFlags,
  type OwnershipTransaction,
} from './InventoryOwnership'
import type InventoryOwnership from './InventoryOwnership'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityOriginalProjectileRegistration } from './AuthorityOriginalSpellWorld'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'
import { types } from 'node:util'

/** A service owns its metadata and retained allocation proofs. The common
 * coordinator owns the one registration/ownership commit for the whole draft. */
export interface AuthorityItemContributor {
  allocations(): readonly StagedEntityAllocation[]
  seal(registration: StagedEntityRegistration): OwnershipTransaction
  preflight?(): void
  validateCurrent?(): void
  publish?(): void
  /** Revoke allocation proofs before returning unpublished objects to pools. */
  discard(): void
}
interface DeferredDelivery {
  armed: boolean
  phase: 'prepared' | 'applied' | 'undone'
  readonly close: () => void
}
interface AllocationActions {
  preflight(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
}
interface Candidate {
  actions?: AllocationActions
  delivery?: DeferredDelivery
  readonly engine?: WeakRef<ScriptEngine>
  readonly contributors: AuthorityItemContributor[]
  readonly ownership: OwnershipTransaction
  registration?: StagedEntityRegistration
  metadata: OwnershipTransaction[]
  sealed: boolean
  phase: 'collecting' | 'prepared' | 'applied' | 'published' | 'rolled-back' | 'discarded'
  token?: AuthorityItemFinalCandidate
  registryRows?: readonly (readonly [string, Entity])[]
}
export interface AuthorityItemFinalCandidate {
  readonly profile: 'authority-item-final-candidate-v1'
  readonly version: 1
}
export interface AuthorityItemFinalCandidateView {
  readonly registration: StagedEntityRegistration
  readonly entityRegistry: ReadonlyMap<string, Entity>
  /** Actual sealed coordinator partitions, including zero-allocation contributors. */
  readonly contributorCount: number
  readonly metadataCount: number
  readonly draft: ScriptTransactionDraft
  readonly phase: 'prepared' | 'applied' | 'published'
}
const finalCandidates = new WeakMap<
  AuthorityItemFinalCandidate,
  {
    readonly owner: WeakRef<AuthorityItemTransactions>
    readonly draft: WeakRef<ScriptTransactionDraft>
    readonly candidate: WeakRef<Candidate>
  }
>()
export function readAuthorityItemFinalCandidate(
  value: AuthorityItemFinalCandidate,
  owner: AuthorityItemTransactions,
): AuthorityItemFinalCandidateView {
  const proof = value && typeof value === 'object' ? finalCandidates.get(value) : undefined,
    candidate = proof?.candidate.deref(),
    draft = proof?.draft.deref()
  if (
    !proof ||
    proof.owner.deref() !== owner ||
    !candidate ||
    !draft ||
    !candidate.sealed ||
    !candidate.registration ||
    !candidate.registryRows ||
    candidate.token !== value ||
    !['prepared', 'applied', 'published'].includes(candidate.phase)
  )
    fail('unreviewed or expired final candidate')
  const registry = candidate.registration.entityRegistry,
    rows = [...registry]
  if (
    rows.length !== candidate.registryRows.length ||
    rows.some(
      ([id, entity], index) =>
        id !== candidate.registryRows![index]![0] || entity !== candidate.registryRows![index]![1],
    )
  )
    fail('final candidate registry was superseded')
  if (candidate.phase !== 'published') candidate.registration.preflight()
  else if ((owner.ownership.bindingMap.entityManager.entities as unknown) !== registry)
    fail('published final candidate left the live registry')
  return Object.freeze({
    registration: candidate.registration,
    entityRegistry: registry,
    draft,
    contributorCount: candidate.contributors.length,
    metadataCount: candidate.metadata.length,
    phase: candidate.phase as AuthorityItemFinalCandidateView['phase'],
  })
}
const coordinators = new WeakSet<AuthorityItemTransactions>()
const coordinatorEngines = new WeakMap<AuthorityItemTransactions, WeakRef<ScriptEngine>>()
const assertDraft = ScriptEngine.prototype.assertDraft
/** Exact engine/coordinator binding for non-inventory allocation contributors.
 * The coordinator grants no ItemRecord or ownership role to those objects. */
export function assertAuthorityAllocationTransactions(
  owner: AuthorityItemTransactions,
  engine: ScriptEngine,
  manager: Manager,
): void {
  if (
    !coordinators.has(owner) ||
    Object.getPrototypeOf(owner) !== AuthorityItemTransactions.prototype ||
    coordinatorEngines.get(owner)?.deref() !== engine ||
    owner.factory !== manager
  )
    fail('actual bound allocation coordinator/engine/Manager required')
}
export interface AuthorityItemFinalCandidateFlagsContext {
  readonly draft: ScriptTransactionDraft
  readonly engine: ScriptEngine
  readonly ownership: InventoryOwnership
}
/** Exact sealed item/Ownership association, also valid in the outer rollback
 * tail before discard. This is NOT a physical Flags/registry approval; the
 * consumer must readOwnershipTerrainFlags afresh for each phase. */
export function readAuthorityItemFinalCandidateOwnershipFlags(
  value: AuthorityItemFinalCandidate,
  owner: AuthorityItemTransactions,
  expected: AuthorityItemFinalCandidateFlagsContext,
): OwnershipTerrainFlags | undefined {
  const proof = value && typeof value === 'object' ? finalCandidates.get(value) : undefined,
    candidate = proof?.candidate.deref(),
    draft = proof?.draft.deref(),
    engine = coordinatorEngines.get(owner)?.deref()
  if (
    !coordinators.has(owner) ||
    !expected ||
    proof?.owner.deref() !== owner ||
    !candidate ||
    !draft ||
    draft !== expected.draft ||
    !engine ||
    engine !== expected.engine ||
    candidate.engine?.deref() !== engine ||
    owner.ownership !== expected.ownership ||
    !candidate.sealed ||
    !candidate.registration ||
    !candidate.registryRows ||
    candidate.token !== value ||
    !['prepared', 'applied', 'published', 'rolled-back'].includes(candidate.phase)
  )
    fail('unreviewed or expired finalized Ownership association')
  const registry = candidate.registration.entityRegistry,
    rows = [...registry]
  if (
    rows.length !== candidate.registryRows.length ||
    rows.some(
      ([id, entity], index) =>
        id !== candidate.registryRows![index]![0] || entity !== candidate.registryRows![index]![1],
    )
  )
    fail('final candidate registry was superseded')
  return readInventoryOwnershipFinalizedDraftTerrainFlags(expected.ownership, draft, candidate.ownership)
}
function fail(detail: string): never {
  throw new Error(`Item transaction: ${detail}`)
}
function synchronous<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('contributors must finish synchronously')
  }
  return value
}
const mutation = (value: void): void => {
  if (synchronous(value) !== undefined) fail('contributor mutation returned a value')
}

export default class AuthorityItemTransactions {
  private readonly candidates = new WeakMap<ScriptTransactionDraft, Candidate>()
  constructor(
    readonly ownership: InventoryOwnership,
    readonly factory: Pick<Manager, 'prepareStagedEntities'> &
      Partial<Pick<Manager, 'prepareUnchangedEntityRegistration'>>,
  ) {
    coordinators.add(this)
  }
  /** Bind once before source-capable contributions. Legacy coordinators retain
   * their generic API, but cannot mint an engine-authenticated Flags association. */
  bindScriptEngine(engine: ScriptEngine): void {
    if (
      !coordinators.has(this) ||
      coordinatorEngines.has(this) ||
      !(engine instanceof ScriptEngine) ||
      types.isProxy(engine)
    )
      fail('genuine engine may be bound only once')
    coordinatorEngines.set(this, new WeakRef(engine))
  }

  /** Same genuine coordinator for lifecycle-only Ownership writes. No caller
   * contributor or allocation proof is invented; finalizeDraft supplies the
   * actual unchanged Manager registration and sealed Ownership association. */
  coordinateLifecycleDraft(draft: ScriptTransactionDraft, ownership: InventoryOwnership): void {
    assertAuthorityItemLifecycleTransactions(this, ownership)
    const engine = coordinatorEngines.get(this)?.deref()
    if (!engine) fail('lifecycle coordination requires the bound Script engine')
    assertDraft.call(engine, draft)
    draft.guard(() => {
      if (this.draftCandidate(draft).sealed) fail('lifecycle draft is already sealed')
    })
  }
  private draftCandidate(draft: ScriptTransactionDraft): Candidate {
    const engine = coordinatorEngines.get(this)?.deref()
    if (coordinatorEngines.has(this) && !engine) fail('bound engine expired')
    if (engine) assertDraft.call(engine, draft)
    let candidate = this.candidates.get(draft)
    if (candidate && candidate.engine?.deref() !== engine) fail('candidate engine association changed')
    if (!candidate) {
      candidate = {
        ...(engine ? { engine: new WeakRef(engine) } : {}),
        contributors: [],
        ownership: this.ownership.coordinateItemDraft(draft),
        metadata: [],
        sealed: false,
        phase: 'collecting',
      }
      this.candidates.set(draft, candidate)
      this.enlist(draft, candidate)
    }
    return candidate
  }
  contribute(draft: ScriptTransactionDraft, contributor: AuthorityItemContributor): void {
    draft.guard(() => {
      if (
        !contributor ||
        typeof contributor.allocations !== 'function' ||
        typeof contributor.seal !== 'function' ||
        typeof contributor.discard !== 'function'
      )
        fail('invalid contributor')
      const candidate = this.draftCandidate(draft)
      if (candidate.sealed || candidate.contributors.includes(contributor)) fail('contributor is sealed or duplicated')
      candidate.contributors.push(contributor)
    })
  }
  /** Compatibility only for isolated legacy factories. This unbranded value
   * is deliberately not accepted by native allocation/reference services. */
  private noRegistration(): StagedEntityRegistration {
    const manager = this.ownership.bindingMap.entityManager,
      registry = manager.entities
    const rows = [...registry]
    const preflight = () => {
      if (
        manager.entities !== registry ||
        registry.size !== rows.length ||
        [...registry].some(([id, entity], index) => id !== rows[index]![0] || entity !== rows[index]![1])
      )
        fail('unchanged registration was superseded')
    }
    return {
      entities: [],
      entityRegistry: registry as unknown as ReadonlyMap<string, Entity>,
      preflight,
      apply: preflight,
      rollback: preflight,
      publish() {},
    }
  }
  prepareRegistration(allocations: readonly StagedEntityAllocation[]): StagedEntityRegistration {
    return allocations.length
      ? this.factory.prepareStagedEntities(allocations)
      : this.factory.prepareUnchangedEntityRegistration
        ? this.factory.prepareUnchangedEntityRegistration()
        : this.noRegistration()
  }
  private enlist(draft: ScriptTransactionDraft, candidate: Candidate): void {
    let registered = false,
      owned = false,
      metadataApplied = 0
    const preflightRollback = () => {
      if (!registered && !owned && !metadataApplied) return
      candidate.registration!.preflight()
      for (let index = 0; index < metadataApplied; index++) candidate.metadata[index]!.preflight(true)
      if (owned) candidate.ownership.preflight(true)
    }
    const rollback = () => {
      preflightRollback()
      while (metadataApplied) candidate.metadata[--metadataApplied]!.rollback()
      if (owned) {
        candidate.ownership.rollback()
        owned = false
      }
      if (registered) {
        candidate.registration!.rollback()
        registered = false
      }
      candidate.phase = 'rolled-back'
    }
    const apply = () => {
      if (!candidate.sealed || !candidate.registration) fail('draft was not finalized')
      for (const contributor of candidate.contributors) if (contributor.preflight) mutation(contributor.preflight())
      candidate.registration.preflight()
      try {
        candidate.registration.apply()
        registered = true
        candidate.ownership.apply()
        owned = true
        for (const metadata of candidate.metadata) {
          metadata.apply()
          metadataApplied++
        }
        // All partitions are installed before any service validates the world.
        for (const contributor of candidate.contributors)
          if (contributor.validateCurrent) mutation(contributor.validateCurrent())
        candidate.phase = 'applied'
      } catch (error) {
        rollback()
        throw error
      }
    }
    candidate.actions = {
      preflight: () => {
        if (!candidate.sealed || !candidate.registration) fail('draft was not finalized')
        candidate.registration.preflight()
      },
      apply,
      preflightRollback,
      rollback,
    }
    draft.enlist({
      apply: () => {
        if (candidate.delivery) {
          candidate.delivery.close()
          if (candidate.delivery.armed) fail('deferred allocation enlisted guard replay')
          candidate.delivery.armed = true
          return
        }
        apply()
      },
      rollback: () => {
        if (candidate.delivery) {
          if (registered || owned || metadataApplied) fail('undo the actual deferred world delivery first')
          return
        }
        rollback()
      },
      preflightRollback: () => {
        if (!candidate.delivery) preflightRollback()
      },
      publish: () => {
        if (candidate.phase !== 'applied') fail('only an applied candidate may publish')
        candidate.phase = 'published'
        const errors: unknown[] = []
        const publish = (action: () => void) => {
          try {
            mutation(action())
          } catch (error) {
            errors.push(error)
          }
        }
        // Registration is irreversible before observers run. A delivery fault
        // cannot stop later services from publishing or releasing pending state.
        if (candidate.registration) publish(() => candidate.registration!.publish())
        for (const contributor of candidate.contributors) if (contributor.publish) publish(() => contributor.publish!())
        if (errors.length)
          throw new AggregateError(errors, `Item transaction publication failed in ${errors.length} actions`)
      },
      discard: () => {
        candidate.phase = 'discarded'
        for (const contributor of candidate.contributors) mutation(contributor.discard())
      },
    })
  }
  /** The actual Native/common World owns delivery order, while this SAME
   * coordinator retains all registration, Ownership and contributor effects. */
  deferProjectileWorld(
    world: AuthorityOriginalSpellWorld,
    grant: AuthorityOriginalProjectileRegistration,
    draft: ScriptTransactionDraft,
    value: AuthorityItemFinalCandidate,
  ): PreparedAuthoritySpatialMoves {
    if (!coordinators.has(this)) fail('actual allocation coordinator required')
    const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    const close = () => api.readAuthorityOriginalProjectileRegistrationWorld(world, grant, this, draft)
    const reading = close(),
      engine = coordinatorEngines.get(this)?.deref(),
      candidate = this.candidates.get(draft)
    if (!engine) fail('actual bound allocation engine required')
    assertScriptFinalizingDraft(engine, draft)
    if (
      !candidate ||
      candidate.engine?.deref() !== engine ||
      !candidate.sealed ||
      candidate.phase !== 'prepared' ||
      candidate.token !== value ||
      candidate.registration !== reading.registration ||
      reading.value !== value ||
      candidate.delivery ||
      !candidate.actions
    )
      fail('actual sealed allocating World candidate required')
    const actions = candidate.actions,
      delivery: DeferredDelivery = {
        armed: false,
        phase: 'prepared',
        close: () => {
          const next = close()
          if (
            next.registration !== candidate.registration ||
            next.registry !== reading.registry ||
            next.value !== value
          )
            fail('deferred allocation World association changed')
        },
      }
    candidate.delivery = delivery
    return Object.freeze({
      preflightApply: () => {
        delivery.close()
        if (delivery.phase !== 'prepared') fail('deferred allocation apply replay')
        actions.preflight()
      },
      apply: () => {
        delivery.close()
        if (!delivery.armed || delivery.phase !== 'prepared') fail('actual enlisted allocation guard required')
        actions.apply()
        delivery.phase = 'applied'
      },
      preflightRollback: () => {
        delivery.close()
        actions.preflightRollback()
      },
      rollback: () => {
        delivery.close()
        actions.rollback()
        delivery.phase = 'undone'
      },
      publish: () => {
        if (delivery.phase !== 'applied' || candidate.phase !== 'published')
          fail('actual allocation publication must precede World delivery publication')
      },
      discard: () => {
        if (delivery.phase === 'applied' && candidate.phase !== 'published')
          fail('undo deferred allocations before discard')
      },
    })
  }
  finalizeDraft(draft: ScriptTransactionDraft): void {
    const candidate = this.candidates.get(draft)
    if (!candidate || candidate.sealed) return
    const allocations: StagedEntityAllocation[] = [],
      seen = new Set<StagedEntityAllocation>()
    for (const contributor of candidate.contributors) {
      if (contributor.preflight) mutation(contributor.preflight())
      const rows = synchronous(contributor.allocations())
      if (!Array.isArray(rows)) fail('invalid allocation list')
      for (const allocation of rows) {
        if (!allocation || seen.has(allocation)) fail('duplicate or invalid allocation')
        seen.add(allocation)
        allocations.push(allocation)
      }
    }
    candidate.registration = this.prepareRegistration(allocations)
    for (const contributor of candidate.contributors) {
      const metadata = synchronous(contributor.seal(candidate.registration))
      if (
        !metadata ||
        typeof metadata.preflight !== 'function' ||
        typeof metadata.apply !== 'function' ||
        typeof metadata.rollback !== 'function'
      )
        fail('invalid metadata participant')
      candidate.metadata.push(metadata)
    }
    this.ownership.prepareNativeOwnerDraft(draft, candidate.registration.entityRegistry)
    this.ownership.prepareNativeItemDraft(draft, candidate.registration.entityRegistry)
    this.ownership.finalizeDraft(draft)
    candidate.sealed = true
    candidate.phase = 'prepared'
    candidate.registryRows = Object.freeze([...candidate.registration.entityRegistry].map(row => Object.freeze(row)))
  }
  /** Called only after the common finalizer sealed every allocation and the
   * ownership partition. No observer, extra registration or mutation occurs. */
  finalCandidate(draft: ScriptTransactionDraft): AuthorityItemFinalCandidate | null {
    const candidate = this.candidates.get(draft)
    if (!candidate) return null
    if (!candidate.sealed || !candidate.registration) fail('final candidate is not sealed')
    if (!candidate.token) {
      candidate.token = Object.freeze({ profile: 'authority-item-final-candidate-v1', version: 1 })
      finalCandidates.set(candidate.token, {
        owner: new WeakRef(this),
        draft: new WeakRef(draft),
        candidate: new WeakRef(candidate),
      })
    }
    readAuthorityItemFinalCandidate(candidate.token, this)
    return candidate.token
  }
}

/** Constructor/operation pairing only. The engine is bound later by Server. */
export function assertAuthorityItemLifecycleTransactions(
  owner: AuthorityItemTransactions,
  ownership: InventoryOwnership,
): void {
  if (!coordinators.has(owner) || owner.ownership !== ownership)
    fail('lifecycle belongs to another genuine item coordinator')
}
const lifecycleCoordinate = AuthorityItemTransactions.prototype.coordinateLifecycleDraft,
  lifecycleApply = Reflect.apply
export function coordinateAuthorityItemLifecycleDraft(
  owner: AuthorityItemTransactions,
  ownership: InventoryOwnership,
  draft: ScriptTransactionDraft,
): void {
  lifecycleApply(lifecycleCoordinate, owner, [draft, ownership])
}
const allocationContribute = AuthorityItemTransactions.prototype.contribute
const allocationFinalCandidate = AuthorityItemTransactions.prototype.finalCandidate
/** The defining coordinator, not a replaceable public lifecycle method. */
export function contributeAuthorityAllocationDraft(
  owner: AuthorityItemTransactions,
  engine: ScriptEngine,
  manager: Manager,
  draft: ScriptTransactionDraft,
  contributor: AuthorityItemContributor,
): void {
  assertAuthorityAllocationTransactions(owner, engine, manager)
  lifecycleApply(allocationContribute, owner, [draft, contributor])
}
export function readAuthorityAllocationFinalCandidate(
  owner: AuthorityItemTransactions,
  draft: ScriptTransactionDraft,
): AuthorityItemFinalCandidate | null {
  return lifecycleApply(allocationFinalCandidate, owner, [draft])
}

const deferProjectileWorld = AuthorityItemTransactions.prototype.deferProjectileWorld
export function prepareAuthorityProjectileWorldDelivery(
  owner: AuthorityItemTransactions,
  world: AuthorityOriginalSpellWorld,
  grant: AuthorityOriginalProjectileRegistration,
  draft: ScriptTransactionDraft,
  value: AuthorityItemFinalCandidate,
): PreparedAuthoritySpatialMoves {
  return Reflect.apply(deferProjectileWorld, owner, [world, grant, draft, value])
}
