// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import type { StagedEntityAllocation, StagedEntityRegistration } from '../../shared/entity/Manager'
import type InventoryOwnership from './InventoryOwnership'
import type { OwnershipTransaction } from './InventoryOwnership'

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
interface Candidate {
  readonly contributors: AuthorityItemContributor[]
  readonly ownership: OwnershipTransaction
  registration?: StagedEntityRegistration
  metadata: OwnershipTransaction[]
  sealed: boolean
}
function fail(detail: string): never { throw new Error(`Item transaction: ${detail}`) }
function synchronous<T>(value: T): T {
  if (value && (typeof value === 'object' || typeof value === 'function') && typeof Reflect.get(value, 'then') === 'function') {
    void Promise.resolve(value).catch(() => {})
    fail('contributors must finish synchronously')
  }
  return value
}
const mutation = (value: void): void => { if (synchronous(value) !== undefined) fail('contributor mutation returned a value') }

export default class AuthorityItemTransactions {
  private readonly candidates = new WeakMap<ScriptTransactionDraft, Candidate>()
  constructor(readonly ownership: InventoryOwnership, readonly factory: Pick<Manager, 'prepareStagedEntities'>) {}

  contribute(draft: ScriptTransactionDraft, contributor: AuthorityItemContributor): void {
    draft.guard(() => {
      if (!contributor || typeof contributor.allocations !== 'function' || typeof contributor.seal !== 'function' || typeof contributor.discard !== 'function') fail('invalid contributor')
      let candidate = this.candidates.get(draft)
      if (!candidate) {
        candidate = { contributors: [], ownership: this.ownership.coordinateItemDraft(draft), metadata: [], sealed: false }
        this.candidates.set(draft, candidate)
        this.enlist(draft, candidate)
      }
      if (candidate.sealed || candidate.contributors.includes(contributor)) fail('contributor is sealed or duplicated')
      candidate.contributors.push(contributor)
    })
  }
  private noRegistration(): StagedEntityRegistration {
    const manager = this.ownership.bindingMap.entityManager, registry = manager.entities
    const rows = [...registry]
    const preflight = () => {
      if (manager.entities !== registry || registry.size !== rows.length || [...registry].some(([id, entity], index) =>
        id !== rows[index]![0] || entity !== rows[index]![1])) fail('unchanged registration was superseded')
    }
    return { entities: [], entityRegistry: registry as unknown as ReadonlyMap<string, Entity>, preflight,
      apply: preflight, rollback: preflight, publish() {} }
  }
  prepareRegistration(allocations: readonly StagedEntityAllocation[]): StagedEntityRegistration {
    return allocations.length ? this.factory.prepareStagedEntities(allocations) : this.noRegistration()
  }
  private enlist(draft: ScriptTransactionDraft, candidate: Candidate): void {
    let registered = false, owned = false, metadataApplied = 0
    const preflightRollback = () => {
      if (!registered && !owned && !metadataApplied) return
      candidate.registration!.preflight()
      for (let index = 0; index < metadataApplied; index++) candidate.metadata[index]!.preflight(true)
      if (owned) candidate.ownership.preflight(true)
    }
    const rollback = () => {
      preflightRollback()
      while (metadataApplied) candidate.metadata[--metadataApplied]!.rollback()
      if (owned) { candidate.ownership.rollback(); owned = false }
      if (registered) { candidate.registration!.rollback(); registered = false }
    }
    draft.enlist({
      apply: () => {
        if (!candidate.sealed || !candidate.registration) fail('draft was not finalized')
        for (const contributor of candidate.contributors) if (contributor.preflight) mutation(contributor.preflight())
        candidate.registration.preflight()
        try {
          candidate.registration.apply(); registered = true
          candidate.ownership.apply(); owned = true
          for (const metadata of candidate.metadata) { metadata.apply(); metadataApplied++ }
          // All partitions are installed before any service validates the world.
          for (const contributor of candidate.contributors) if (contributor.validateCurrent) mutation(contributor.validateCurrent())
        } catch (error) { rollback(); throw error }
      },
      rollback, preflightRollback,
      publish: () => {
        const errors: unknown[] = []
        const publish = (action: () => void) => {
          try { mutation(action()) } catch (error) { errors.push(error) }
        }
        // Registration is irreversible before observers run. A delivery fault
        // cannot stop later services from publishing or releasing pending state.
        if (candidate.registration) publish(() => candidate.registration!.publish())
        for (const contributor of candidate.contributors) if (contributor.publish) publish(() => contributor.publish!())
        if (errors.length) throw new AggregateError(errors, `Item transaction publication failed in ${errors.length} actions`)
      },
      discard: () => { for (const contributor of candidate.contributors) mutation(contributor.discard()) },
    })
  }
  finalizeDraft(draft: ScriptTransactionDraft): void {
    const candidate = this.candidates.get(draft)
    if (!candidate || candidate.sealed) return
    const allocations: StagedEntityAllocation[] = [], seen = new Set<StagedEntityAllocation>()
    for (const contributor of candidate.contributors) {
      if (contributor.preflight) mutation(contributor.preflight())
      const rows = synchronous(contributor.allocations())
      if (!Array.isArray(rows)) fail('invalid allocation list')
      for (const allocation of rows) {
        if (!allocation || seen.has(allocation)) fail('duplicate or invalid allocation')
        seen.add(allocation); allocations.push(allocation)
      }
    }
    candidate.registration = this.prepareRegistration(allocations)
    for (const contributor of candidate.contributors) {
      const metadata = synchronous(contributor.seal(candidate.registration))
      if (!metadata || typeof metadata.preflight !== 'function' || typeof metadata.apply !== 'function' || typeof metadata.rollback !== 'function') fail('invalid metadata participant')
      candidate.metadata.push(metadata)
    }
    this.ownership.prepareNativeItemDraft(draft, candidate.registration.entityRegistry)
    this.ownership.finalizeDraft(draft)
    candidate.sealed = true
  }
}
