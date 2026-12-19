// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalWholeItemTransferResult } from './OriginalWholeItemTransfer'

export interface OriginalMerchantSaleQuote {
  /** Positive native PC-seller quote, before the UI's merchant-cash clamp. */
  readonly quotedPrice: number
  /** Captured offered payment; zero is valid after that clamp. */
  readonly price: number
}
export interface OriginalMerchantSaleHost {
  guard<T>(action: () => T): T
  validateOffer(): void
  quote(): OriginalMerchantSaleQuote
  funds(): number
  transferGoods(): OriginalWholeItemTransferResult
  worth(): number
  transferPayment(amount: number): void
  tradeReaction(profit: number): void
  identifySoldItem(): void
  assertDelivery(): void
}
export type OriginalMerchantSaleResult =
  | Readonly<{ ok: true; quotedPrice: number; paid: number; worth: number }>
  | Readonly<{ ok: false; reason: 'script-veto' | 'cannot-remove' | 'cannot-insert'; hooksRan: true; code?: number }>

function fault(detail: string): never {
  throw Object.assign(new Error(`Original merchant sale: ${detail}`), { code: 'ORIGINAL_MERCHANT_FAULT' })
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
function amount(value: unknown, minimum: number): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || value > 0x7fffffff)
    fault('invalid signed native amount')
}
function funds(host: OriginalMerchantSaleHost): number {
  const value = host.funds()
  synchronous(value)
  amount(value, 0)
  return value
}

/** Original00575360 cash clamp and ordinary00578EA0 PC-sells sequence.
 * Goods go to substitute stock; the captured offer survives goods hooks.
 * Fresh worth precedes Gold hooks. Positive payment precedes worth-minus-paid
 * reaction, then identification. A zero cash-clamped offer still moves goods
 * and identifies them, but runs neither payment nor trade reaction.
 * The authority additionally faults/rolls back a payer exhausted by hooks,
 * rather than accepting native Gold fall-through. No commit or ledger here. */
export function stageOriginalMerchantSale(host: OriginalMerchantSaleHost): OriginalMerchantSaleResult {
  if (!host || typeof host.guard !== 'function') fault('a shared draft guard is required')
  return host.guard(() => {
    mutation(host.validateOffer())
    const quoted = host.quote()
    synchronous(quoted)
    if (!quoted || typeof quoted !== 'object') fault('missing current sale quote')
    amount(quoted.quotedPrice, 1)
    amount(quoted.price, 0)
    const initial = Object.freeze({ quotedPrice: quoted.quotedPrice, price: quoted.price })
    if (initial.price !== Math.min(initial.quotedPrice, funds(host)))
      fault('captured offer differs from merchant-cash clamp')
    const moved = host.transferGoods()
    synchronous(moved)
    if (!moved || typeof moved !== 'object' || typeof moved.ok !== 'boolean') fault('invalid goods result')
    if (!moved.ok) {
      if (!['script-veto', 'cannot-remove', 'cannot-insert'].includes(moved.reason)) fault('unknown goods rejection')
      if (moved.reason !== 'script-veto') amount(moved.code, 0)
      return { ok: false, reason: moved.reason, hooksRan: true, ...('code' in moved ? { code: moved.code } : {}) }
    }
    mutation(host.assertDelivery())
    const worth = host.worth()
    synchronous(worth)
    amount(worth, 2)
    if (initial.price > 0) {
      if (funds(host) < initial.price) fault('merchant funds changed after goods processing')
      mutation(host.transferPayment(initial.price))
      if (initial.price <= worth) mutation(host.tradeReaction(worth - initial.price))
    }
    mutation(host.identifySoldItem())
    mutation(host.assertDelivery())
    return Object.freeze({ ok: true, quotedPrice: initial.quotedPrice, paid: initial.price, worth })
  })
}
