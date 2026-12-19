// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalWholeItemTransferResult } from './OriginalWholeItemTransfer'

export interface OriginalPurchaseQuote {
  readonly price: number
  readonly worth: number
}
export interface OriginalMerchantPurchaseHost {
  guard<T>(action: () => T): T
  /** Exact owner/session/offer and current source identity. No hook runs here. */
  validateOffer(): void
  /** Native00461F80 for the validated offer before item hooks. */
  quote(): OriginalPurchaseQuote
  /** Native00461F20 reread after goods, before payment hooks. */
  worth(): number
  funds(): number
  /** Native00461810, including permission, removal, insertion and maintenance. */
  transferGoods(): OriginalWholeItemTransferResult
  /** Native00464830 through the authoritative conserving Gold service. */
  transferPayment(amount: number): void
  /** Native004C11D0 after Gold hooks, using captured paid-minus-worth. */
  tradeReaction(profit: number): void
  /** Exact retained delivered object and final same-draft ownership/source. */
  assertDelivery(): void
}
export type OriginalMerchantPurchaseResult =
  | Readonly<{ ok: true; initialPrice: number; paid: number; worth: number }>
  | Readonly<{ ok: false; reason: 'insufficient-funds'; hooksRan: false }>
  | Readonly<{ ok: false; reason: 'script-veto' | 'cannot-remove' | 'cannot-insert'; hooksRan: true; code?: number }>

function fault(detail: string): never {
  throw Object.assign(new Error(`Original merchant purchase: ${detail}`), { code: 'ORIGINAL_MERCHANT_FAULT' })
}
function synchronous(value: unknown): void {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fault('host capabilities must finish synchronously')
  }
}
function mutation(value: unknown): void {
  synchronous(value)
  if (value !== undefined) fault('mutation returned a value')
}
function integer(value: unknown, minimum: number): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || value > 0x7fffffff)
    fault('invalid signed native amount')
}
function quote(host: OriginalMerchantPurchaseHost): OriginalPurchaseQuote {
  const value = host.quote()
  synchronous(value)
  if (!value || typeof value !== 'object') fault('missing current quote')
  integer(value.price, 1)
  integer(value.worth, 2)
  return Object.freeze({ price: value.price, worth: value.worth })
}
function funds(host: OriginalMerchantPurchaseHost): number {
  const value = host.funds()
  synchronous(value)
  integer(value, 0)
  return value
}
function worth(host: OriginalMerchantPurchaseHost): number {
  const value = host.worth()
  synchronous(value)
  integer(value, 2)
  return value
}

/** Source00578EA0 ordinary NPC-sells/PC-buys sequence. Offer validation/funds
 * precede goods; the captured price survives item hooks, while worth is reread
 * before payment/reaction. The native0x10 reprice branch skips goods transfer
 * and is outside this ordinary-item driver. A normal transfer veto retains permitted hook effects in the
 * enclosing transaction and makes no payment. A fault poisons/rolls back all
 * stages. This kernel owns no ledger, commit, publication or synthetic wallet.
 * Stack splitting, equipment and sale direction require their native drivers. */
export function stageOriginalMerchantPurchase(host: OriginalMerchantPurchaseHost): OriginalMerchantPurchaseResult {
  if (!host || typeof host.guard !== 'function') fault('a shared draft guard is required')
  return host.guard(() => {
    mutation(host.validateOffer())
    const initial = quote(host)
    if (funds(host) < initial.price) return { ok: false, reason: 'insufficient-funds', hooksRan: false }
    const moved = host.transferGoods()
    synchronous(moved)
    if (!moved || typeof moved !== 'object' || typeof moved.ok !== 'boolean') fault('invalid goods result')
    if (!moved.ok) {
      if (!['script-veto', 'cannot-remove', 'cannot-insert'].includes(moved.reason)) fault('unknown goods rejection')
      if (moved.reason !== 'script-veto') integer(moved.code, 0)
      return { ok: false, reason: moved.reason, hooksRan: true, ...('code' in moved ? { code: moved.code } : {}) }
    }
    mutation(host.assertDelivery())
    const currentWorth = worth(host)
    // Source Gold fall-through cannot certify a completed conserving purchase.
    // An exhausted/changed payer is a transaction fault, never free goods.
    if (funds(host) < initial.price) fault('funds changed after goods processing')
    mutation(host.transferPayment(initial.price))
    if (initial.price >= currentWorth) mutation(host.tradeReaction(initial.price - currentWorth))
    mutation(host.assertDelivery())
    return Object.freeze({ ok: true, initialPrice: initial.price, paid: initial.price, worth: currentWorth })
  })
}
