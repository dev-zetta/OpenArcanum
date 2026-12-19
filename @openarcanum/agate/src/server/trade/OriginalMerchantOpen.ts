// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalGoldPile } from './OriginalGoldTransfer'
import type { OriginalInventoryArrangementPlan } from './OriginalInventoryArrangement'
import type { OriginalInventoryHolder } from './OriginalInventoryGrid'

export interface OriginalMerchantOpenRequest {
  readonly sessionId: string
  /** The authority's current private owner generation, never a client claim. */
  readonly ownerGeneration: number
  readonly pcId: string
  readonly merchantId: string
}
export interface OriginalMerchantLease extends OriginalMerchantOpenRequest {
  readonly mode: 'barter'
  /** Final substitute or merchant inventory, resolved again after Gold hooks. */
  readonly stockId: string
}
export interface OriginalMerchantLeaseHost {
  /** Bind to the enclosing ScriptTransactionDraft.guard. No capability may
   * commit, publish or mutate live authoritative state independently. */
  guard<T>(action: () => T): T
  readLease(pcId: string): OriginalMerchantLease | null
  /** Release precisely this session/generation and its PC->stock UI lease. */
  stageReleaseLease(lease: OriginalMerchantLease): void
  /** This bounded UI has no authoritative item-drag state. A host with a live
   * drag must reject until native575770 settlement has been implemented. */
  assertNoDraggedItem(pcId: string): void
}
export interface OriginalMerchantOpenHost extends OriginalMerchantLeaseHost {
  /** Prove current local PC/merchant identity, life, source profile, permission,
   * map and owner generation. Direct Container Use is a different operation;
   * mode1 must preserve the substitute's lock/trap flags and attachments. */
  assertCanOpen(request: OriginalMerchantOpenRequest): void
  /** Native572510 pops DIALOG before Gold/identification/UI work. Stage the
   * actual close/met-memory effects, not a suspended source82 continuation. */
  stageDialogueClose(pcId: string, merchantId: string): void
  readHolderType(ownerId: string): OriginalInventoryHolder
  resolveSubstitute(merchantId: string): string | null
  /** Native typed Gold scan in current dense owner order, not a scalar wallet. */
  readFirstGold(ownerId: string): OriginalGoldPile | null
  /** Native464830 with its explicit selected source pile and captured amount.
   * Stage real Gold hooks, destruction/credit/cache/birth effects together. */
  stageGoldTransfer(request: Readonly<{ fromId: string; toId: string; pileId: string; amount: number }>): void
  /** Immediate NPC leader controls arrangement's exact-PC exemption. */
  readImmediateLeader(merchantId: string): string | null
  /** Recursive PC ancestor controls whether identifyALL is skipped. */
  readPcLeader(merchantId: string): string | null
  readInventory(ownerId: string): readonly string[]
  /** OR original ITEM_FLAGS Identified1, preserving every other bit. */
  stageIdentify(itemId: string): void
  stageLease(lease: OriginalMerchantLease): void
  /** Native count across the eight PC UI-owner slots, including this lease. */
  readUiOwnerCount(stockId: string): number
  /** Native5761D0, or a source-bound proof that all its repair branches are
   * already no-ops. Missing ART/invalid lists are never silently normalized. */
  stageRepairInventory(ownerId: string): void
  /** Adapt the reviewed4670A0 horizontal kernel. A no-room result preserves
   * all old icon locations; it does not prevent native merchant opening. */
  stageArrangeInventory(ownerId: string, direction: 'horizontal'): OriginalInventoryArrangementPlan
  /** Real saved type22 service: check641A0 first, cancel matching retained
   * events and draw/schedule43200000..86400000 only when eligible. */
  stageStockRefresh(stockId: string): void
  /** Native final PC CRITTER_FLAGS2 ItemStolen1 branch, or a checked zero-bit
   * proof. It is unrelated to the item's Identified flag. */
  stageClearItemStolen(pcId: string): void
}

export class OriginalMerchantOpenError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_MERCHANT_OPEN'
  constructor(
    readonly operation: string,
    detail: string,
    cause?: unknown,
  ) {
    super(`Original merchant ${operation}: ${detail}`, cause === undefined ? undefined : { cause })
    this.name = 'OriginalMerchantOpenError'
  }
}
function fail(operation: string, detail: string): never {
  throw new OriginalMerchantOpenError(operation, detail)
}
function identity(value: unknown, operation: string): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    fail(operation, 'retained object/session identity is required')
}
function call<T>(operation: string, action: () => T): T {
  try {
    const result = action()
    if (
      result &&
      (typeof result === 'object' || typeof result === 'function') &&
      typeof Reflect.get(result as object, 'then') === 'function'
    ) {
      void Promise.resolve(result).catch(() => {})
      fail(operation, 'host capability must finish synchronously')
    }
    return result
  } catch (error) {
    if (error instanceof OriginalMerchantOpenError) throw error
    throw new OriginalMerchantOpenError(operation, error instanceof Error ? error.message : String(error), error)
  }
}
function effect(operation: string, action: () => unknown): void {
  if (call(operation, action) !== undefined) fail(operation, 'staged effect must return no result')
}
function request(value: OriginalMerchantOpenRequest): OriginalMerchantOpenRequest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('request', 'invalid request')
  const { sessionId, ownerGeneration, pcId, merchantId } = value
  for (const id of [sessionId, pcId, merchantId]) identity(id, 'request')
  if (!Number.isSafeInteger(ownerGeneration) || ownerGeneration < 0 || pcId === merchantId)
    fail('request', 'invalid owner generation or PC/merchant identity')
  return Object.freeze({ sessionId, ownerGeneration, pcId, merchantId })
}
function lease(value: OriginalMerchantLease): OriginalMerchantLease {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Reflect.ownKeys(value).length !== 6 ||
    !['mode', 'sessionId', 'ownerGeneration', 'pcId', 'merchantId', 'stockId'].every(key =>
      Object.hasOwn(value, key),
    ) ||
    value.mode !== 'barter'
  )
    fail('lease', 'invalid barter lease')
  const captured = request(value)
  identity(value.stockId, 'lease')
  return Object.freeze({ ...captured, mode: 'barter', stockId: value.stockId })
}
function sameLease(left: OriginalMerchantLease, right: OriginalMerchantLease): boolean {
  return (
    left.sessionId === right.sessionId &&
    left.ownerGeneration === right.ownerGeneration &&
    left.pcId === right.pcId &&
    left.merchantId === right.merchantId &&
    left.stockId === right.stockId &&
    left.mode === right.mode
  )
}
function nullableId(value: unknown, operation: string): string | null {
  if (value === null) return null
  identity(value, operation)
  return value
}
function holder(value: unknown): OriginalInventoryHolder {
  if (value !== 'Pc' && value !== 'Npc' && value !== 'Container') fail('holder', 'unreviewed inventory holder type')
  return value
}
function inventory(value: readonly string[], operation: string): readonly string[] {
  if (!Array.isArray(value) || value.length > 960) fail(operation, 'bounded dense owner list is required')
  const result: string[] = [],
    ids = new Set<string>()
  for (const id of value) {
    identity(id, operation)
    if (ids.has(id)) fail(operation, 'duplicate owner-list identity')
    ids.add(id)
    result.push(id)
  }
  return Object.freeze(result)
}
function arrangement(value: OriginalInventoryArrangementPlan): void {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    fail('arrange-inventory', 'invalid arrangement result')
  if (value.kind === 'no-room') {
    identity(value.itemId, 'arrange-inventory')
    return
  }
  if (value.kind !== 'arranged' || !Array.isArray(value.locations) || value.locations.length > 960)
    fail('arrange-inventory', 'invalid arrangement result')
  const ids = new Set<string>()
  for (const row of value.locations) {
    if (!row || typeof row !== 'object') fail('arrange-inventory', 'invalid arranged location')
    identity(row.id, 'arrange-inventory')
    if (
      ids.has(row.id) ||
      !Number.isInteger(row.inventoryLocation) ||
      row.inventoryLocation < 0 ||
      row.inventoryLocation > 959
    )
      fail('arrange-inventory', 'invalid arranged location')
    ids.add(row.id)
  }
}
const openCapabilities = [
  'assertCanOpen',
  'stageDialogueClose',
  'readHolderType',
  'resolveSubstitute',
  'readFirstGold',
  'stageGoldTransfer',
  'readImmediateLeader',
  'readPcLeader',
  'readInventory',
  'stageIdentify',
  'stageLease',
  'readLease',
  'readUiOwnerCount',
  'stageRepairInventory',
  'stageArrangeInventory',
  'stageStockRefresh',
  'stageClearItemStolen',
  'stageReleaseLease',
  'assertNoDraggedItem',
] as const
function capabilities<T extends object, K extends keyof T>(host: T, names: readonly K[]): Pick<T, K> {
  const result: Partial<T> = {}
  for (const name of names) {
    const method = host[name]
    if (typeof method !== 'function') fail('capabilities', `missing ${String(name)}`)
    Object.defineProperty(result, name, { value: method.bind(host) })
  }
  return Object.freeze(result) as Pick<T, K>
}

/** Native572640/5727B0 mode1 orchestration in one fault-poisonable draft.
 * The host owns every state/identity guard and atomic participant. This kernel
 * neither commits nor publishes and never grants direct container access. */
export function stageOriginalMerchantOpen(
  host: OriginalMerchantOpenHost,
  input: OriginalMerchantOpenRequest,
): OriginalMerchantLease {
  if (!host || typeof host.guard !== 'function') fail('guard', 'a draft fault guard is required')
  return host.guard(() => {
    const captured = request(input),
      ops = capabilities(host, openCapabilities)
    effect('admission', () => ops.assertCanOpen(captured))
    if (
      holder(call('pc-type', () => ops.readHolderType(captured.pcId))) !== 'Pc' ||
      holder(call('merchant-type', () => ops.readHolderType(captured.merchantId))) !== 'Npc'
    )
      fail('admission', 'native barter requires a PC and NPC')
    if (call('lease', () => ops.readLease(captured.pcId)) !== null)
      fail('lease', 'owner already has an active inventory lease')
    effect('dialogue-close', () => ops.stageDialogueClose(captured.pcId, captured.merchantId))
    const substitute = nullableId(
      call('substitute', () => ops.resolveSubstitute(captured.merchantId)),
      'substitute',
    )
    if (substitute === captured.merchantId)
      fail('substitute', 'self-substitution is outside the reviewed opening profile')
    if (substitute !== null) {
      holder(call('substitute-type', () => ops.readHolderType(substitute)))
      const swept = new Set<string>()
      while (true) {
        const value: OriginalGoldPile | null = call('gold-scan', (): OriginalGoldPile | null =>
          ops.readFirstGold(substitute),
        )
        if (value === null) break
        if (!value || typeof value !== 'object' || Array.isArray(value)) fail('gold-scan', 'invalid retained Gold pile')
        const id: string = value.id,
          ownerId: string = value.ownerId,
          quantity: number = value.quantity
        identity(id, 'gold-scan')
        if (ownerId !== substitute || !Number.isInteger(quantity) || quantity <= 0 || quantity > 0x7fffffff)
          fail('gold-scan', 'Gold requires current owner and positive signed quantity')
        if (swept.has(id) || swept.size >= 960)
          fail('gold-sweep', 'Gold sweep did not progress or exceeded the native inventory bound')
        swept.add(id)
        effect('gold-transfer', () =>
          ops.stageGoldTransfer(
            Object.freeze({ fromId: substitute, toId: captured.merchantId, pileId: id, amount: quantity }),
          ),
        )
      }
    }
    if (
      nullableId(
        call('pc-leader', () => ops.readPcLeader(captured.merchantId)),
        'pc-leader',
      ) === null
    ) {
      for (const owner of [captured.merchantId, ...(substitute === null ? [] : [substitute])]) {
        const items = inventory(
          call('identify-inventory', () => ops.readInventory(owner)),
          'identify-inventory',
        )
        for (const id of items) effect('identify', () => ops.stageIdentify(id))
      }
    }
    const finalSubstitute = nullableId(
        call('substitute', () => ops.resolveSubstitute(captured.merchantId)),
        'substitute',
      ),
      stockId = finalSubstitute ?? captured.merchantId,
      stockType = holder(call('stock-type', () => ops.readHolderType(stockId))),
      followingPc =
        nullableId(
          call('immediate-leader', () => ops.readImmediateLeader(captured.merchantId)),
          'immediate-leader',
        ) === captured.pcId,
      result = Object.freeze({ ...captured, mode: 'barter' as const, stockId })
    effect('lease', () => ops.stageLease(result))
    const staged = call('lease', () => ops.readLease(captured.pcId))
    if (staged === null || !sameLease(lease(staged), result))
      fail('lease', 'staged lease differs from the bound owner session')
    effect('repair-pc', () => ops.stageRepairInventory(captured.pcId))
    effect('repair-stock', () => ops.stageRepairInventory(stockId))
    if (!followingPc && stockType !== 'Pc') {
      const count = call('ui-owner-count', () => ops.readUiOwnerCount(stockId))
      if (!Number.isInteger(count) || count < 1 || count > 8)
        fail('ui-owner-count', 'current lease must be present in the native eight-owner table')
      if (count < 2) arrangement(call('arrange-inventory', () => ops.stageArrangeInventory(stockId, 'horizontal')))
    }
    effect('stock-refresh', () => ops.stageStockRefresh(stockId))
    effect('item-stolen', () => ops.stageClearItemStolen(captured.pcId))
    const finalLease = call('lease', () => ops.readLease(captured.pcId))
    if (finalLease === null || !sameLease(lease(finalLease), result))
      fail('lease', 'opening callbacks superseded the owner session')
    return result
  })
}

/** Native local barter closes to the world. Stored source return82 is not an
 * automatic close callback; another DLG/core invocation would be required. */
export function stageOriginalMerchantClose(
  host: OriginalMerchantLeaseHost,
  input: OriginalMerchantLease,
): Readonly<{ kind: 'closed'; destination: 'world' }> {
  if (!host || typeof host.guard !== 'function') fail('guard', 'a draft fault guard is required')
  return host.guard(() => {
    const captured = lease(input),
      ops = capabilities(host, ['readLease', 'stageReleaseLease', 'assertNoDraggedItem'] as const),
      current = call('lease', () => ops.readLease(captured.pcId))
    if (current === null || !sameLease(lease(current), captured))
      fail('lease', 'stale owner generation, stock, merchant or session')
    effect('drag-state', () => ops.assertNoDraggedItem(captured.pcId))
    effect('lease-release', () => ops.stageReleaseLease(captured))
    if (call('lease', () => ops.readLease(captured.pcId)) !== null)
      fail('lease-release', 'closed session retained its owner lease')
    return Object.freeze({ kind: 'closed', destination: 'world' })
  })
}
