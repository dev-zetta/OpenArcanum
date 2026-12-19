// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptInvocation, ScriptItemTransfers, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityItemTransactions from './AuthorityItemTransactions'
import AuthorityWholeItemTransfer from './AuthorityWholeItemTransfer'
import InventoryOwnership from './InventoryOwnership'
import type { AuthorityEntity } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'

function unsupported(detail: string): never {
  throw Object.assign(new Error(`Native named item transfer: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
const signed = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
type EntityRegistry = ReadonlyMap<string, unknown>
type ReadCheck = (liveRegistry: EntityRegistry, preparedRegistry?: EntityRegistry) => void
interface Reads {
  readonly checks: Map<AuthorityEntity, ReadCheck>
  readonly registry: EntityRegistry
  closed: boolean
}

/** Shared 00462480 lookup for opcode41 and dialogue IN/NI: cache the native
 * count and visit logical slots until the first NAME match.
 * This service contributes read proofs to the existing ownership transaction;
 * it neither creates a second inventory ledger nor publishes effects. */
export default class AuthorityNamedItemTransfers implements ScriptItemTransfers {
  private readonly reads = new WeakMap<ScriptTransactionDraft, Reads>()
  constructor(
    readonly ownership: InventoryOwnership,
    private readonly transfers: AuthorityWholeItemTransfer,
    private readonly transactions: AuthorityItemTransactions,
  ) {
    if (
      !(ownership instanceof InventoryOwnership) ||
      !(transfers instanceof AuthorityWholeItemTransfer) ||
      !(transactions instanceof AuthorityItemTransactions) ||
      transfers.ownership !== ownership ||
      transactions.ownership !== ownership
    ) {
      unsupported('one reviewed ownership, whole-item transfer and coordinator are required')
    }
  }

  private pin(entity: AuthorityEntity, draft: ScriptTransactionDraft): void {
    let reads = this.reads.get(draft)
    if (!reads) {
      reads = { checks: new Map(), registry: this.ownership.bindingMap.entityManager.entities, closed: false }
      this.reads.set(draft, reads)
      let prepared: EntityRegistry | undefined, registration: { readonly entityRegistry: EntityRegistry } | undefined
      const pending = reads,
        validate = (after = false) => {
          if (pending.closed) unsupported('source read proof was revoked')
          if (registration && registration.entityRegistry !== prepared) unsupported('prepared source registry changed')
          if (after && !prepared) unsupported('source read proof was not sealed')
          for (const check of pending.checks.values()) check(after ? prepared! : pending.registry, prepared)
        },
        close = () => {
          pending.closed = true
          this.reads.delete(draft)
        }
      this.transactions.contribute(draft, {
        allocations: () => [],
        preflight: () => validate(),
        seal: candidate => {
          // The common Manager installs a new registry before metadata applies.
          // Retain that exact private candidate, including pending selections;
          // an equivalent copied registry cannot satisfy this read proof.
          registration = candidate
          prepared = candidate.entityRegistry
          validate()
          return { preflight: validate, apply: () => validate(true), rollback: () => validate(true) }
        },
        validateCurrent: () => validate(true),
        publish: close,
        discard: close,
      })
    }
    if (reads.closed) unsupported('source read proof was revoked')
    const earlier = reads.checks.get(entity)
    if (earlier) {
      earlier(reads.registry)
      return
    }
    const base = entity.base,
      id = entity.id,
      sourcePath = entity.sourcePath,
      type = base.type,
      prototypeId = base.prototype,
      name = Reflect.get(base, 'nameIndex'),
      prototype = Reflect.get(entity, 'prototype'),
      manager = this.ownership.bindingMap.entityManager,
      registry = manager.entities,
      registered = registry.get(id) === entity,
      prototypes = Reflect.get(manager, 'prototypes'),
      sourcePrototype = prototypes instanceof Map ? prototypes.get(String(prototypeId)) : undefined
    if (registry.has(id) && !registered) unsupported('source allocation is shadowed')
    const check: ReadCheck = (liveRegistry, preparedRegistry) => {
      if (
        entity.id !== id ||
        entity.sourcePath !== sourcePath ||
        entity.base !== base ||
        base.type !== type ||
        base.prototype !== prototypeId ||
        Reflect.get(base, 'nameIndex') !== name ||
        Reflect.get(entity, 'prototype') !== prototype ||
        Reflect.get(manager, 'prototypes') !== prototypes ||
        (prototypes instanceof Map && prototypes.get(String(prototypeId)) !== sourcePrototype) ||
        !sameAuthorityWorld(this.ownership.bindingMap, entity.map) ||
        entity.map.entityManager !== manager ||
        manager.entities !== liveRegistry ||
        registry !== reads!.registry ||
        (registered ? registry.get(id) !== entity : registry.has(id)) ||
        (preparedRegistry !== undefined && preparedRegistry.get(id) !== entity)
      )
        unsupported('selected source TYPE/NAME or allocation changed')
    }
    check(reads.registry)
    reads.checks.set(entity, check)
  }

  /** Lookup does not run transfer/removal hooks. The returned handle remains
   * the selected item even if subsequent hooks reparent it or another item
   * acquires the same NAME. Callers must not search again after a veto. */
  findNamed(nameId: number, fromId: string | null, draft: ScriptTransactionDraft): string | null {
    return draft.guard(() => {
      if (!signed(nameId)) unsupported('NAME must be a signed32 integer')
      if (fromId === null) return null
      this.ownership.beginItemLifecycle(draft)
      const ownerId = fromId === this.ownership.actor.id ? this.ownership.actor.sourcePath : fromId
      const owner = this.ownership.inventoryOwnerRecord(ownerId, draft)
      if (!owner) {
        const entity =
          this.ownership.itemView(ownerId, draft)?.entity ??
          [...this.ownership.bindingMap.entityManager.entities.values()].find(value => value.sourcePath === ownerId)
        if (!entity) unsupported(`FROM has no retained source allocation: ${fromId}`)
        this.pin(entity, draft)
        // Native lookup returns nil for every non-inventory object type.
        if (!['Container', 'Pc', 'Npc'].includes(entity.base.type)) return null
        unsupported(`FROM inventory is not admitted: ${fromId}`)
      }
      this.pin(owner.entity, draft)
      const inventory = this.ownership.inventoryOwnerView(ownerId, draft),
        count = inventory.inventoryIndex
      if (!Number.isSafeInteger(count) || count < 0 || count > 1024)
        unsupported('native inventory count is outside the admitted bounds')
      const seen = new Set<string>()
      for (let slot = 0; slot < count; slot++) {
        const matches = inventory.entries.filter(entry => entry.slot === slot)
        // Sparse-hole reads are not independently established. Reject the
        // reached malformed prefix rather than skipping or compacting it.
        if (matches.length !== 1 || seen.has(matches[0]!.id))
          unsupported(`native inventory prefix is not dense at slot ${slot}`)
        const id = matches[0]!.id,
          item = this.ownership.itemView(id, draft)
        seen.add(id)
        if (!item || item.destroyed || item.parent !== ownerId || !item.projectedInventory)
          unsupported('native inventory prefix is not reciprocal')
        this.pin(item.entity, draft)
        const name = Reflect.get(item.entity.base, 'nameIndex')
        if (!signed(name)) unsupported('source item NAME is unavailable')
        if (name !== nameId) continue
        return id
      }
      return null
    })
  }

  transferNamed(
    nameId: number,
    fromId: string | null,
    toId: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    draft.guard(() => {
      const id = this.findNamed(nameId, fromId, draft)
      if (id === null) return
      // Native matched-item/null-TO behavior has no retained null guard.
      // Faulting is our explicit admission policy, not an invented no-op.
      if (toId === null) unsupported('matched item with null TO has no reviewed native outcome')
      // Opcode41 discards an ordinary native transfer veto. Dialogue keeps the
      // selected handle and independently applies its source fallback rules.
      this.transfers.transfer(id, toId, draft, invocation)
    })
  }
}
