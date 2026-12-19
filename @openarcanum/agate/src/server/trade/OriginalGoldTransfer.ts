// SPDX-License-Identifier: GPL-3.0-or-later
/** Original EXE464780/4647D0/464830/464970. CRITTER_GOLD is a cached
 * object handle; the balance is the selected Gold object's int32 quantity.
 * The planners are pure; orchestration delegates mutation and fresh identities
 * to the enclosing prepared host draft and never commits them.
 * It deliberately requires a real payer instead of exposing the native missing
 * source-pile fallthrough which can credit gold without a matching debit. */
export const ORIGINAL_GOLD_BASIC_PROTOTYPE = 9056
export const ORIGINAL_GOLD_INSERT_ITEM = 21
export const ORIGINAL_GOLD_MAX_QUANTITY = 0x7fffffff
export interface OriginalGoldPile {
  readonly id: string
  readonly ownerId: string
  readonly quantity: number
}
export interface OriginalGoldDebitInput {
  readonly amount: number
  readonly fromId: string
  readonly toId: string
  /** Resolve a critter's cached Gold handle, or a container's first matching
   * basic prototype9056. The host validates live identity and reciprocity. */
  readonly sourcePile: OriginalGoldPile | null
}
export interface OriginalGoldCreditRequest {
  readonly fromId: string
  readonly toId: string
  readonly sourcePileId: string
  readonly amount: number
}
export type OriginalGoldDebitIntent =
  | Readonly<{
      kind: 'insert-item-hook'
      point: 21
      triggererId: string
      attacheeId: string
      extraId: null
      defaultResult: 'ignored'
    }>
  | Readonly<{ kind: 'set-quantity'; pileId: string; capturedQuantity: number; quantity: number }>
  | Readonly<{ kind: 'destroy-gold'; pileId: string; lifecycle: 'high-level-object-destroy' }>
export type OriginalGoldDebitPlan =
  | Readonly<{ kind: 'no-op'; amount: 0; intents: readonly [] }>
  | Readonly<{ kind: 'insufficient-funds'; amount: number; available: number; intents: readonly [] }>
  | Readonly<{
      kind: 'debit'
      sourcePile: OriginalGoldPile
      intents: readonly OriginalGoldDebitIntent[]
      credit: OriginalGoldCreditRequest
    }>
export interface OriginalGoldCreditState {
  /** MUST be resolved after all debit intents, including script hooks and
   * high-level destruction, have been staged in the same transaction draft. */
  readonly recipientPile: OriginalGoldPile | null
  readonly mapId?: string
  readonly location?: readonly [number, number]
}
export type OriginalGoldCreditIntent =
  | Readonly<{ kind: 'set-quantity'; pileId: string; capturedQuantity: number; quantity: number }>
  | Readonly<{
      kind: 'create-gold'
      result: 'created-credit-gold'
      basicPrototypeId: 9056
      quantity: number
      mapId: string
      location: readonly [number, number]
    }>
  | Readonly<{ kind: 'transfer-created-gold'; source: 'created-credit-gold'; toId: string; inventoryLocation: -1 }>
export type OriginalGoldCreditPlan = Readonly<{
  kind: 'existing-pile' | 'new-pile'
  intents: readonly OriginalGoldCreditIntent[]
}>
export class OriginalGoldTransferError extends Error {
  constructor(
    readonly code: 'INVALID_GOLD_TRANSFER' | 'GOLD_QUANTITY_OVERFLOW' | 'GOLD_INSERT_FAILED',
    message: string,
  ) {
    super(message)
    this.name = 'OriginalGoldTransferError'
  }
}
function invalid(message: string): never {
  throw new OriginalGoldTransferError('INVALID_GOLD_TRANSFER', message)
}
function identity(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > 1024)
    invalid('Gold transfer requires a stable object identity')
}
function quantity(value: unknown): asserts value is number {
  if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > ORIGINAL_GOLD_MAX_QUANTITY)
    invalid('Gold quantity must be a nonnegative signed int32')
}
function pile(value: OriginalGoldPile, ownerId: string): OriginalGoldPile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Invalid Gold pile snapshot')
  identity(value.id)
  identity(value.ownerId)
  quantity(value.quantity)
  if (value.ownerId !== ownerId) invalid('Gold pile belongs to a different owner')
  return Object.freeze({ id: value.id, ownerId: value.ownerId, quantity: value.quantity })
}

/** Source464830 samples the payer quantity BEFORE InsertItem21 and uses that
 * captured value for a partial debit. Full debit calls object_destroy, retaining
 * its Destroy2 veto and RemoveItem28 machinery. The host must not replace this
 * with direct deletion, a zero-quantity write or an unreviewed Gold bypass.
 * Native settlement does not inspect a Destroy2 veto: it continues to credit
 * even if the payer pile survives. A purchase host must verify its actual
 * staged debit and conservation before committing; this plan alone cannot.
 * Purchase578EA0 first checks quoted funds, moves goods, then settles currency;
 * that earlier binding remains mandatory even though this kernel also fails
 * closed for a missing/insufficient source pile. */
export function planOriginalGoldDebit(input: OriginalGoldDebitInput): OriginalGoldDebitPlan {
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('Invalid Gold debit request')
  quantity(input.amount)
  if (input.amount === 0) return Object.freeze({ kind: 'no-op', amount: 0, intents: Object.freeze([] as const) })
  identity(input.fromId)
  identity(input.toId)
  const source = input.sourcePile === null ? null : pile(input.sourcePile, input.fromId)
  if (!source || source.quantity < input.amount)
    return Object.freeze({
      kind: 'insufficient-funds',
      amount: input.amount,
      available: source?.quantity ?? 0,
      intents: Object.freeze([] as const),
    })
  const credit = Object.freeze({
    fromId: input.fromId,
    toId: input.toId,
    sourcePileId: source.id,
    amount: input.amount,
  })
  const hook: OriginalGoldDebitIntent = Object.freeze({
    kind: 'insert-item-hook',
    point: ORIGINAL_GOLD_INSERT_ITEM,
    triggererId: input.toId,
    attacheeId: source.id,
    extraId: null,
    defaultResult: 'ignored',
  })
  const debit: OriginalGoldDebitIntent =
    source.quantity === input.amount
      ? Object.freeze({ kind: 'destroy-gold', pileId: source.id, lifecycle: 'high-level-object-destroy' })
      : Object.freeze({
          kind: 'set-quantity',
          pileId: source.id,
          capturedQuantity: source.quantity,
          quantity: source.quantity - input.amount,
        })
  return Object.freeze({ kind: 'debit', sourcePile: source, intents: Object.freeze([hook, debit]), credit })
}

/** Continue only an accepted, host-bound debit in the SAME prepared draft.
 * Neither this request nor recipient snapshots are network command payloads.
 * Deferred resolution preserves self-transfer and hook-modified recipients.
 * New credit creates basic prototype9056 at the recipient's current location
 * and invokes normal item_transfer617F0 (Get4, capacity/grid, InsertItem21).
 * Creation/transfer failure must discard every earlier staged effect. The host
 * owns fresh stable IDs, cached handles, inventory/sectors and saved tombstones.
 * Signed-overflow currency states remain explicitly unsupported. */
export function planOriginalGoldCredit(
  request: OriginalGoldCreditRequest,
  state: OriginalGoldCreditState,
): OriginalGoldCreditPlan {
  if (
    !request ||
    typeof request !== 'object' ||
    Array.isArray(request) ||
    !state ||
    typeof state !== 'object' ||
    Array.isArray(state)
  )
    invalid('Invalid Gold credit continuation')
  identity(request.fromId)
  identity(request.toId)
  identity(request.sourcePileId)
  quantity(request.amount)
  if (request.amount === 0) invalid('Gold credit requires an accepted nonzero debit')
  const recipient = state.recipientPile === null ? null : pile(state.recipientPile, request.toId)
  if (recipient) {
    if (recipient.quantity > ORIGINAL_GOLD_MAX_QUANTITY - request.amount)
      throw new OriginalGoldTransferError(
        'GOLD_QUANTITY_OVERFLOW',
        'Recipient Gold quantity would overflow signed int32',
      )
    return Object.freeze({
      kind: 'existing-pile',
      intents: Object.freeze([
        Object.freeze({
          kind: 'set-quantity',
          pileId: recipient.id,
          capturedQuantity: recipient.quantity,
          quantity: recipient.quantity + request.amount,
        }),
      ]),
    })
  }
  identity(state.mapId)
  if (
    !Array.isArray(state.location) ||
    state.location.length !== 2 ||
    !state.location.every(value => Number.isSafeInteger(value) && value >= 0 && value <= 0xffffffff)
  )
    invalid('New Gold requires a valid recipient location')
  const location = Object.freeze([state.location[0], state.location[1]]) as readonly [number, number]
  const create: OriginalGoldCreditIntent = Object.freeze({
    kind: 'create-gold',
    result: 'created-credit-gold',
    basicPrototypeId: ORIGINAL_GOLD_BASIC_PROTOTYPE,
    quantity: request.amount,
    mapId: state.mapId,
    location,
  })
  const transfer: OriginalGoldCreditIntent = Object.freeze({
    kind: 'transfer-created-gold',
    source: 'created-credit-gold',
    toId: request.toId,
    inventoryLocation: -1,
  })
  return Object.freeze({ kind: 'new-pile', intents: Object.freeze([create, transfer]) })
}

export interface OriginalGoldTransferHost {
  /** All capabilities are synchronous and scoped to ONE enclosing prepared
   * draft. They validate real instances/caches/reciprocity, stage changes and
   * poison callback faults; none may commit or write live authoritative state. */
  /** Bind directly to ScriptTransactionDraft.guard so even a caught kernel
   * validation error poisons every earlier staged mutation. */
  guard<T>(action: () => T): T
  readPile(ownerId: string): OriginalGoldPile | null
  invoke(
    request: Readonly<{ attachmentPoint: 21; triggererId: string; attacheeId: string; extraObjectId: null }>,
  ): boolean
  setQuantity(pileId: string, value: number): void
  /** Must use a reviewed high-level lifecycle, including Destroy2/RemoveItem28.
   * An unreviewed Gold destruction capability must throw, never erase directly. */
  destroy(pileId: string): void
  recipientPose(ownerId: string): Readonly<{ mapId: string; location: readonly [number, number] }>
  /** The host allocates a fresh stable identity in its candidate registry. */
  create(
    request: Extract<OriginalGoldCreditIntent, { kind: 'create-gold' }>,
  ): Readonly<{ id: string; quantity: number }>
  /** Adapt the normal whole-item transfer kernel with default location-1.
   * Failed insertion is a fail-closed transaction fault, not a partial payment. */
  transferCreatedGold(pileId: string, ownerId: string): Readonly<{ ok: boolean }>
}
export type OriginalGoldTransferResult =
  | Readonly<{ kind: 'no-op' }>
  | Readonly<{ kind: 'insufficient-funds'; available: number; amount: number }>
  | Readonly<{
      kind: 'staged'
      debit: Extract<OriginalGoldDebitPlan, { kind: 'debit' }>
      credit: OriginalGoldCreditPlan
      createdPileId: string | null
    }>
function synchronous(value: unknown): void {
  if (value !== undefined) invalid('Gold mutation capabilities must finish synchronously without a result')
}

/** Reusable source-ordered orchestration for a real prepared purchase host.
 * No commits or rollback machinery live here: the enclosing ScriptDraft owns
 * every capability effect, new object, allocator counter and private message.
 * Overflow, capability failure and insertion rejection abort that whole draft.
 * Native464830 ignores a failed transfer of newly created credit; this bounded
 * authoritative adapter deliberately fails closed instead of losing payment.
 * A purchase host must bind sufficient funds BEFORE moving goods578EA0. */
export function stageOriginalGoldTransfer(
  host: OriginalGoldTransferHost,
  input: Omit<OriginalGoldDebitInput, 'sourcePile'>,
): OriginalGoldTransferResult {
  if (input && typeof input === 'object' && !Array.isArray(input) && input.amount === 0)
    return Object.freeze({ kind: 'no-op' })
  if (!host || typeof host !== 'object' || typeof host.guard !== 'function')
    invalid('Gold settlement requires a poisonable draft guard')
  return host.guard(() => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('Invalid Gold settlement request')
    quantity(input.amount)
    identity(input.fromId)
    identity(input.toId)
    if (typeof host.readPile !== 'function') invalid('Gold settlement requires draft-scoped capabilities')
    const debit = planOriginalGoldDebit({ ...input, sourcePile: host.readPile(input.fromId) })
    if (debit.kind === 'insufficient-funds')
      return Object.freeze({ kind: 'insufficient-funds', available: debit.available, amount: debit.amount })
    if (debit.kind !== 'debit') invalid('Gold settlement lost its accepted debit')
    for (const name of [
      'invoke',
      'setQuantity',
      'destroy',
      'recipientPose',
      'create',
      'transferCreatedGold',
    ] as const) {
      if (typeof host[name] !== 'function') invalid(`Missing Gold draft capability: ${name}`)
    }
    for (const intent of debit.intents) {
      if (intent.kind === 'insert-item-hook') {
        const result = host.invoke(
          Object.freeze({
            attachmentPoint: intent.point,
            triggererId: intent.triggererId,
            attacheeId: intent.attacheeId,
            extraObjectId: null,
          }),
        )
        if (typeof result !== 'boolean') invalid('InsertItem21 must return a synchronous default decision')
        // Native464830 deliberately ignores the hook's RunDefault/SkipDefault.
      } else if (intent.kind === 'set-quantity') synchronous(host.setQuantity(intent.pileId, intent.quantity))
      else synchronous(host.destroy(intent.pileId))
    }
    const recipientPile = host.readPile(debit.credit.toId)
    const pose = recipientPile === null ? host.recipientPose(debit.credit.toId) : undefined
    if (pose !== undefined && (!pose || typeof pose !== 'object' || Array.isArray(pose)))
      invalid('Gold credit requires a synchronous recipient pose')
    const credit = planOriginalGoldCredit(debit.credit, {
      recipientPile,
      ...(pose ? { mapId: pose.mapId, location: pose.location } : {}),
    })
    let createdPileId: string | null = null
    for (const intent of credit.intents) {
      if (intent.kind === 'set-quantity') synchronous(host.setQuantity(intent.pileId, intent.quantity))
      else if (intent.kind === 'create-gold') {
        const created = host.create(intent)
        if (!created || typeof created !== 'object' || Array.isArray(created))
          invalid('Gold creation requires a synchronous retained object')
        identity(created.id)
        quantity(created.quantity)
        if (created.quantity !== intent.quantity || created.id === debit.sourcePile.id)
          invalid('Gold creation did not allocate the requested fresh pile')
        createdPileId = created.id
      } else {
        if (createdPileId === null) invalid('Gold insertion has no created pile')
        const inserted = host.transferCreatedGold(createdPileId, intent.toId)
        if (!inserted || typeof inserted !== 'object' || typeof inserted.ok !== 'boolean')
          invalid('Gold insertion requires a synchronous transfer decision')
        if (!inserted.ok)
          throw new OriginalGoldTransferError(
            'GOLD_INSERT_FAILED',
            'Created Gold could not enter the recipient inventory',
          )
      }
    }
    return Object.freeze({ kind: 'staged', debit, credit, createdPileId })
  })
}
