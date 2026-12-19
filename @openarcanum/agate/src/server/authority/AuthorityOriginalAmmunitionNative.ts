// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type {
  AuthorityServer,
  AuthorityAmmoNativeServerContext,
  AuthorityAmmoNativeServerOwners,
} from './AuthorityServer'
import type AuthorityAmmo from './AuthorityAmmo'
import {
  readAuthorityAmmoOwnerIdentity,
  readAuthorityAmmoTransferItem,
  type AuthorityAmmoNativeBindings,
} from './AuthorityAmmo'
import InventoryOwnership from './InventoryOwnership'
import type Manager from '../../shared/entity/Manager'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
} from '../../shared/entity/Manager'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityRuntimeReferences, {
  isAuthorityRuntimeReferenceAllocationTableMetadataCurrent,
} from './AuthorityRuntimeReferences'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import OriginalConversationState from './OriginalConversationState'
import AuthorityOriginalInventoryEffects from './AuthorityOriginalInventoryEffects'
import { ORIGINAL_AMMO_TYPES, ORIGINAL_NO_AMMO, type OriginalAmmoType } from '../trade/OriginalAmmunition'
import {
  assertOriginalAmmoBirthContent,
  assertOriginalAmmoBirthTemplate,
  type OriginalAmmoBirthTemplate,
} from './OriginalAmmoBirthContent'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type Entity from '../../shared/entity/Entity'
import { registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
export interface AuthorityOriginalAmmunitionRetirement {
  readonly active: boolean
  readonly idle: Promise<void>
}
interface NativeObjectReading {
  readonly entity: AuthorityEntity
  readonly row: NonNullable<ReturnType<AuthorityRuntimeReferences['allocationFor']>>['row']
}
interface NativeObjectLease extends NativeObjectReading {
  readonly stamp: ReturnType<typeof captureManagerPlanningAllocation>
  readonly registry: Manager['entities']
}
type SelectObject = (id: string) => NativeObjectReading

interface ServerReader {
  (
    server: AuthorityServer,
    token: AuthorityAmmoNativeServerContext,
    service?: AuthorityOriginalAmmunitionNative,
  ): AuthorityAmmoNativeServerOwners
}
interface RecipientReader {
  (
    server: AuthorityServer,
    token: AuthorityAmmoNativeServerContext,
    service: AuthorityOriginalAmmunitionNative,
    entity: AuthorityEntity,
  ): void
}
interface ServerMetadataReader {
  (
    server: AuthorityServer,
    token: AuthorityAmmoNativeServerContext,
    service: AuthorityOriginalAmmunitionNative,
    expected: AuthorityAmmoNativeServerOwners,
  ): void
}
let serverReader: ServerReader | undefined,
  recipientReader: RecipientReader | undefined,
  serverMetadataReader: ServerMetadataReader | undefined
function definingServerReader(): ServerReader {
  // Server imports this class. Capture its defining export only after the
  // actual Server class/factory has initialized, avoiding another Host TDZ.
  return (serverReader ??= (require('./AuthorityServer') as { readAuthorityAmmoNativeServerOwners: ServerReader })
    .readAuthorityAmmoNativeServerOwners)
}
function definingRecipientReader(): RecipientReader {
  return (recipientReader ??= (require('./AuthorityServer') as { assertAuthorityAmmoNativeRecipient: RecipientReader })
    .assertAuthorityAmmoNativeRecipient)
}
function definingServerMetadataReader(): ServerMetadataReader {
  return (serverMetadataReader ??= (
    require('./AuthorityServer') as { assertAuthorityAmmoNativeServerMetadata: ServerMetadataReader }
  ).assertAuthorityAmmoNativeServerMetadata)
}
const NativePromise = Promise,
  nativePromiseResolve = Promise.resolve
const apply = Reflect.apply,
  freeze = Object.freeze,
  define = Object.defineProperty,
  isProxy = types.isProxy,
  isInteger = Number.isInteger,
  assertDraft = ScriptEngine.prototype.assertDraft,
  allocationFor = AuthorityRuntimeReferences.prototype.allocationFor,
  allocationRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  tableCurrent = isAuthorityRuntimeReferenceAllocationTableMetadataCurrent,
  sourceWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorld,
  itemSource = OriginalMerchantInventoryHost.prototype.nativeInventorySource,
  weaponField = OriginalMerchantInventoryHost.prototype.ammunitionWeaponField,
  stockSource = OriginalMerchantInventoryHost.prototype.reviewStockContainer,
  pcLeader = OriginalConversationState.prototype.pcLeaderId,
  inventoryChanged = AuthorityOriginalInventoryEffects.prototype.inventoryChanged,
  ammoIdentity = readAuthorityAmmoOwnerIdentity,
  ammoItem = readAuthorityAmmoTransferItem,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  ownerRecord = InventoryOwnership.prototype.inventoryOwnerRecord,
  nativeRegistryGet = registryMapGet
function fail(detail: string): never {
  throw Object.assign(new Error('Original native ammunition: ' + detail), { code: 'UNSUPPORTED_OPERATION' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function identity(value: unknown): asserts value is string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 2048 && !/[\x00-\x1f\x7f]/.test(value),
    'bounded object identity required',
  )
}
function signed(value: unknown): asserts value is number {
  check(
    typeof value === 'number' && isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'explicit signed native field required',
  )
}

/** Actual existing-pile native providers. Construction requires the private
 * one-time Server startup context. Neither callback objects, matching scalar
 * fields nor caller maps can mint this capability. Created/append transfer is
 * intentionally absent; the real kernel faults/undoes if that branch is reached. */
export default class AuthorityOriginalAmmunitionNative {
  readonly #server: AuthorityServer
  readonly #token: AuthorityAmmoNativeServerContext
  readonly #owners: AuthorityAmmoNativeServerOwners
  readonly #templates: readonly OriginalAmmoBirthTemplate[]
  readonly #bindings: Readonly<AuthorityAmmoNativeBindings>
  #closed = false
  #retiring = false
  #depth = 0
  #retirement: Promise<void> | null = null
  #resolveIdle: (() => void) | null = null
  constructor(server: AuthorityServer, token: AuthorityAmmoNativeServerContext) {
    this.#server = server
    this.#token = token
    const o = definingServerReader()(server, token)
    apply(ammoIdentity, undefined, [o.ammo, o.ownership])
    apply(sourceWorld, o.host, [o.ownership])
    assertOriginalAmmoBirthContent(o.content)
    const templates: OriginalAmmoBirthTemplate[] = []
    for (let kind = 0; kind < 4; kind++) {
      let selected: OriginalAmmoBirthTemplate | undefined
      for (let i = 0; i < o.content.templates.length; i++) {
        const row = o.content.templates[i]!
        assertOriginalAmmoBirthTemplate(row, o.content)
        if (row.basicPrototypeId === ORIGINAL_AMMO_TYPES[kind]!.prototype) {
          check(!selected && row.ammoType === kind, 'unique genuine basic/serialized Ammo pairing required')
          selected = row
        }
      }
      check(selected, 'genuine four-type Ammo template missing')
      Object.defineProperty(templates, String(kind), {
        value: selected,
        enumerable: true,
        writable: false,
        configurable: false,
      })
    }
    this.#owners = o
    this.#templates = freeze(templates)
    this.#bindings = freeze({
      objectType: (id: string, draft: ScriptTransactionDraft) =>
        this.#within(draft, (o, select) => select(id).row.type),
      pcLeader: (id: string, draft: ScriptTransactionDraft) =>
        this.#within(draft, (o, select) => {
          const selected = select(id)
          check(selected.row.type === 'Npc', 'PC-leader port requires its reached actual NPC')
          const value = apply(pcLeader, o.social, [selected.entity.sourcePath, draft])
          check(value === null || (typeof value === 'string' && value.length > 0), 'native PC-leader result invalid')
          return value
        }),
      weaponAmmoType: (id: string | null, draft: ScriptTransactionDraft) =>
        this.#within(draft, (o, select) => {
          if (id === null) return ORIGINAL_NO_AMMO
          const selected = select(id)
          if (selected.row.type !== 'Weapon') return ORIGINAL_NO_AMMO
          return this.#weapon(selected.entity, 'ammoType', o)
        }),
      weaponAmmoConsumption: (id: string | null, draft: ScriptTransactionDraft) =>
        this.#within(draft, (o, select) => {
          check(id !== null, 'consumption field was reached with a null weapon')
          const selected = select(id)
          check(selected.row.type === 'Weapon', 'consumption field requires its actual Weapon')
          return this.#weapon(selected.entity, 'consumption', o)
        }),
      containerAmmo: (id: string, kind: OriginalAmmoType, draft: ScriptTransactionDraft) =>
        this.#within(draft, (o, select) => this.#container(id, kind, draft, o, select)),
      // This is a genuine authoritative Server, never a multiplayer CLIENT.
      multiplayerClient: (draft: ScriptTransactionDraft) => this.#within(draft, () => false),
      invokeInsert: (
        request: Parameters<AuthorityAmmoNativeBindings['invokeInsert']>[0],
        draft: ScriptTransactionDraft,
        invocation: Readonly<ScriptInvocation>,
      ) =>
        this.#within(draft, (o, select) => {
          check(request.attachmentPoint === 21 && request.extraObjectId === null, 'exact native Insert21 required')
          const item = apply(ammoItem, undefined, [o.ammo, request.attacheeId, draft]) as ReturnType<
              typeof readAuthorityAmmoTransferItem
            >,
            target = select(request.triggererId)
          check(item.entity.sourcePath === request.attacheeId, 'Insert21 Ammo allocation changed')
          const attachmentId = `${item.entity.sourcePath}#21`,
            binding = draft.attachmentBinding(attachmentId)
          return binding
            ? draft.invoke({
                scriptId: binding.scriptId,
                attachmentId,
                attachmentPoint: 21,
                attacheeId: item.entity.id,
                triggererId: target.entity.id,
                extraId: null,
                playerId: invocation.playerId ?? null,
              })
            : true
        }),
      inventoryChanged: (id: string | null, draft: ScriptTransactionDraft) =>
        this.#operation(draft, () => {
          // Native466D60 null returns before any Source/Reference/UI lookup.
          if (id === null) return apply(inventoryChanged, this.#owners.effects, [null, draft])
          return this.#within(draft, (o, select) => {
            const selected = select(id)
            definingRecipientReader()(this.#server, this.#token, this, selected.entity)
            apply(inventoryChanged, o.effects, [id, draft])
            definingRecipientReader()(this.#server, this.#token, this, selected.entity)
          })
        }),
    })
  }
  #open(): void {
    check(!this.#closed && !this.#retiring, 'native service disposed or retiring')
  }
  #operation<T>(draft: ScriptTransactionDraft, body: () => T): T {
    this.#open()
    this.#depth++
    try {
      apply(assertDraft, this.#owners.engine, [draft])
      return draft.guard(() => {
        this.#open()
        const value = body()
        this.#open()
        return value
      })
    } finally {
      this.#depth--
      if (this.#depth === 0 && this.#resolveIdle) {
        const resolve = this.#resolveIdle
        this.#resolveIdle = null
        resolve()
      }
    }
  }
  /** Revoke new entry immediately; resolving only schedules an awaiter after
   * this synchronous Owner/kernel stack has returned and draft cleanup ran. */
  beginRetirement(): AuthorityOriginalAmmunitionRetirement {
    const active = this.#depth !== 0
    this.#retiring = true
    if (!this.#retirement)
      this.#retirement = active
        ? new NativePromise<void>(resolve => {
            this.#resolveIdle = resolve
          })
        : (apply(nativePromiseResolve, NativePromise, []) as Promise<void>)
    return freeze({ active, idle: this.#retirement })
  }
  #live(): AuthorityAmmoNativeServerOwners {
    this.#open()
    const current = definingServerReader()(this.#server, this.#token, this)
    check(current === this.#owners, 'native service startup binding changed')
    apply(ammoIdentity, undefined, [current.ammo, current.ownership])
    return current
  }
  #within<T>(draft: ScriptTransactionDraft, body: (o: AuthorityAmmoNativeServerOwners, select: SelectObject) => T): T {
    return this.#operation(draft, () => {
      const o = this.#live(),
        revision = apply(allocationRevision, o.references, []),
        leases: NativeObjectLease[] = [],
        select: SelectObject = id => this.#object(id, o, leases, draft)
      let failed = false,
        fault: unknown,
        result: T | undefined
      const faulted = (error: unknown) => {
        fault = failed
          ? new AggregateError([fault, error], 'Native ammunition provider and independent close failed')
          : error
        failed = true
      }
      try {
        result = body(o, select)
      } catch (error) {
        faulted(error)
      }
      // Keep each selected lease through the reached Host/social/script provider.
      // The Server tuple alone cannot authenticate the selected incarnation.
      for (let i = 0; i < leases.length; i++) {
        const lease = leases[i]!
        try {
          assertManagerPlanningAllocation(o.manager, lease.stamp, lease.entity as unknown as Entity, lease.registry)
          const member = apply(allocationFor, o.references, [lease.entity]) as ReturnType<
            AuthorityRuntimeReferences['allocationFor']
          >
          check(
            member &&
              member.actor === lease.entity &&
              member.row.active &&
              member.row.type === lease.row.type &&
              member.row.key === lease.row.key &&
              member.row.incarnation === lease.row.incarnation &&
              member.row.handle.low === lease.row.handle.low &&
              member.row.handle.high === lease.row.handle.high,
            'selected native Source/Reference changed during provider',
          )
          assertManagerPlanningAllocation(o.manager, lease.stamp, lease.entity as unknown as Entity, lease.registry)
        } catch (error) {
          faulted(error)
        }
      }
      try {
        check(this.#live() === o, 'native operation owner changed')
      } catch (error) {
        faulted(error)
      }
      // Full Source/History validation remains a real provider. Only after it
      // finishes may passive table identity plus all native stamps close the
      // selected immutable allocation fields. Current-ID overlays are unused.
      try {
        check(
          apply(allocationRevision, o.references, []) === revision,
          'native Reference allocation table changed during providers',
        )
      } catch (error) {
        faulted(error)
      }
      try {
        apply(assertDraft, o.engine, [draft])
      } catch (error) {
        faulted(error)
      }
      try {
        this.#open()
        definingServerMetadataReader()(this.#server, this.#token, this, o)
      } catch (error) {
        faulted(error)
      }
      try {
        check(
          apply(tableCurrent, undefined, [o.references, revision]),
          'native Reference private allocation table expired',
        )
      } catch (error) {
        faulted(error)
      }
      for (let i = 0; i < leases.length; i++)
        try {
          const lease = leases[i]!
          assertManagerPlanningAllocation(o.manager, lease.stamp, lease.entity as unknown as Entity, lease.registry)
        } catch (error) {
          faulted(error)
        }
      for (let i = 0; i < leases.length; i++)
        try {
          disposeManagerPlanningAllocation(o.manager, leases[i]!.stamp)
        } catch (error) {
          faulted(error)
        }
      if (failed) throw fault
      return result as T
    })
  }
  #object(
    id: string,
    o: AuthorityAmmoNativeServerOwners,
    leases: NativeObjectLease[],
    draft: ScriptTransactionDraft,
  ): NativeObjectReading {
    identity(id)
    const pc = o.ownership.actor,
      registry = o.manager.entities,
      owned = apply(ownerRecord, o.ownership, [id, draft]) as ReturnType<InventoryOwnership['inventoryOwnerRecord']>,
      held = owned ? null : (apply(itemView, o.ownership, [id, draft]) as ReturnType<InventoryOwnership['itemView']>),
      entity = (id === pc.id || id === pc.sourcePath
        ? pc
        : (owned?.entity ?? held?.entity ?? nativeRegistryGet(registry, id))) as unknown as AuthorityEntity | undefined
    check(
      entity && !isProxy(entity) && (entity.id === id || entity.sourcePath === id),
      'actual current object identity required',
    )
    const stamp = captureManagerPlanningAllocation(o.manager, entity as unknown as Entity, registry)
    let adopted = false,
      failed = false,
      fault: unknown,
      value: NativeObjectReading | undefined
    try {
      const member = apply(allocationFor, o.references, [entity]) as ReturnType<
        AuthorityRuntimeReferences['allocationFor']
      >
      check(
        member && member.actor === entity && member.row.active && member.row.type === entity.base.type,
        'actual active Source/Reference object required',
      )
      assertManagerPlanningAllocation(o.manager, stamp, entity as unknown as Entity, registry)
      const lease: NativeObjectLease = { entity, row: member.row, stamp, registry }
      define(leases, '' + leases.length, { value: lease, enumerable: true, writable: false, configurable: false })
      adopted = true
      value = lease
    } catch (error) {
      failed = true
      fault = error
    }
    if (!adopted)
      try {
        disposeManagerPlanningAllocation(o.manager, stamp)
      } catch (error) {
        if (failed) throw new AggregateError([fault, error], 'Native object read and allocation cleanup failed')
        throw error
      }
    if (failed) throw fault
    return value!
  }
  #weapon(entity: AuthorityEntity, field: 'ammoType' | 'consumption', o: AuthorityAmmoNativeServerOwners): number {
    check(entity.item, 'actual Weapon Item component required')
    const value = apply(weaponField, o.host, [entity as ItemEntity, field])
    signed(value)
    return value
  }
  #container(
    id: string,
    kind: OriginalAmmoType,
    draft: ScriptTransactionDraft,
    o: AuthorityAmmoNativeServerOwners,
    select: SelectObject,
  ): string | null {
    check(isInteger(kind) && kind >= 0 && kind <= 3, 'known native Ammo kind required')
    const selected = select(id),
      holder = selected.entity
    check(
      selected.row.type === 'Container' &&
        holder.sourcePath === o.merchantContent.stockId &&
        apply(stockSource, o.host, [holder]),
      'Container Ammo lookup requires the genuine captured stock profile',
    )
    const current = () => {
        const view = apply(ownerView, o.ownership, [holder.sourcePath, draft]) as ReturnType<
          InventoryOwnership['inventoryOwnerView']
        >
        check(
          view.entity === holder && view.inventoryIndex === view.entries.length && view.entries.length <= 1024,
          'actual bounded dense inventory count required',
        )
        for (let i = 0; i < view.entries.length; i++)
          check(view.entries[i]!.slot === i, 'native dense list order changed')
        return view
      },
      count = current().inventoryIndex,
      target = this.#templates[kind]!
    let fallback: string | null = null
    for (let index = 0; index < count; index++) {
      const entry = current().entries[index]
      check(entry, 'native list entry disappeared during Source read')
      const view = apply(itemView, o.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
      check(view, 'native list points outside actual item ownership')
      // Native462540 reads location BEFORE comparing its basic prototype,
      // including nonmatching rows. Keep the actual candidate field order.
      const location = view.invLocation
      signed(location)
      select(entry.id)
      const source = apply(itemSource, o.host, [view.entity]) as ReturnType<
        OriginalMerchantInventoryHost['nativeInventorySource']
      >
      check(source, 'inventory entry lacks its full genuine Source')
      const after = apply(itemView, o.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
      check(
        after && after.entity === view.entity && after.invLocation === location,
        'selected inventory allocation/location changed during Source proof',
      )
      // Compare the actual serialized identity to its privately authenticated
      //7038..7041 <->7058..7061 pair, never description math or a live subtype.
      if (source.prototypeId !== target.prototypeId) continue
      check(source.type === 'Ammo', 'native Ammo prototype has a different Source type')
      if (location < 2000 || location > 2009) return entry.id
      fallback = entry.id
    }
    return fallback
  }
  static operation<T>(value: unknown, owner: AuthorityAmmo, draft: ScriptTransactionDraft, body: () => T): T {
    check(
      value && typeof value === 'object' && !isProxy(value) && #bindings in value,
      'actual privately minted native ammunition service required',
    )
    check(
      value.#owners.ammo === owner && typeof body === 'function',
      'native operation requires its original actual Owner',
    )
    return value.#operation(draft, body)
  }
  static metadata(
    value: unknown,
    ammo: AuthorityAmmo,
    ownership: InventoryOwnership,
    manager: Manager,
    engine: ScriptEngine,
    references: AuthorityRuntimeReferences,
  ): void {
    check(
      value && typeof value === 'object' && !isProxy(value) && #bindings in value,
      'actual privately minted native ammunition service required',
    )
    value.#open()
    const o = value.#owners
    check(
      o.ammo === ammo &&
        o.ownership === ownership &&
        o.manager === manager &&
        o.engine === engine &&
        o.references === references,
      'native ammunition service belongs to another owner/world',
    )
  }
  static bindings(
    value: unknown,
    ammo: AuthorityAmmo,
    ownership: InventoryOwnership,
    manager: Manager,
    engine: ScriptEngine,
    references: AuthorityRuntimeReferences,
  ): Readonly<AuthorityAmmoNativeBindings> {
    apply(nativeMetadata, undefined, [value, ammo, ownership, manager, engine, references])
    const actual = value as AuthorityOriginalAmmunitionNative,
      o = actual.#live()
    check(o === actual.#owners, 'native ammunition startup tuple changed')
    return actual.#bindings
  }
  dispose(): void {
    check(this.#depth === 0, 'wait for the native operation stack before disposal')
    this.#retiring = true
    this.#closed = true
  }
}
const nativeBindings = AuthorityOriginalAmmunitionNative.bindings,
  nativeMetadata = AuthorityOriginalAmmunitionNative.metadata
export function readAuthorityOriginalAmmunitionNativeBindings(
  value: unknown,
  ammo: AuthorityAmmo,
  ownership: InventoryOwnership,
  manager: Manager,
  engine: ScriptEngine,
  references: AuthorityRuntimeReferences,
): Readonly<AuthorityAmmoNativeBindings> {
  return apply(nativeBindings, undefined, [value, ammo, ownership, manager, engine, references])
}
export function assertAuthorityOriginalAmmunitionNativeMetadata(
  value: unknown,
  ammo: AuthorityAmmo,
  ownership: InventoryOwnership,
  manager: Manager,
  engine: ScriptEngine,
  references: AuthorityRuntimeReferences,
): void {
  apply(nativeMetadata, undefined, [value, ammo, ownership, manager, engine, references])
}

const nativeOperation = AuthorityOriginalAmmunitionNative.operation,
  nativeRetirement = AuthorityOriginalAmmunitionNative.prototype.beginRetirement
export function withAuthorityOriginalAmmunitionNativeOperation<T>(
  value: unknown,
  owner: AuthorityAmmo,
  draft: ScriptTransactionDraft,
  body: () => T,
): T {
  return apply(nativeOperation, undefined, [value, owner, draft, body]) as T
}
export function beginAuthorityOriginalAmmunitionRetirement(
  value: AuthorityOriginalAmmunitionNative,
): AuthorityOriginalAmmunitionRetirement {
  return apply(nativeRetirement, value, [])
}
