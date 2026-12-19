// SPDX-License-Identifier: GPL-3.0-or-later
/** Original415BA0 case0 and its464830 callee. These are native script effects,
 * including ignored ordinary hook/transfer decisions. Purchase settlement has
 * an additional conservation policy and continues to use OriginalGoldTransfer.
 * Signed overflow and network deferral require separate reviewed host profiles. */
export interface OriginalScriptGoldHost {
  guard<T>(action: () => T): T
  readPile(ownerId: string): Readonly<{ id: string; quantity: number }> | null
  notifyInsertItem(pileId: string, recipientId: string): boolean
  setQuantity(pileId: string, quantity: number): void
  destroy(pileId: string): void
  createAtRecipient(recipientId: string, quantity: number): string
  transferCreated(pileId: string, recipientId: string): boolean
}
export interface OriginalDialogueMoneyHost {
  guard<T>(action: () => T): T
  money(ownerId: string): number
  directFollowers(pcId: string): readonly string[]
  transfer(fromId: string | null, toId: string, amount: number): boolean
}
const MAX = 0x7fffffff
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original dialogue money: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function identity(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 1024) invalid('stable owner/item identity required')
}
function quantity(value: unknown): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > MAX)
    invalid('nonnegative INT32 quantity required')
}
function mutation(value: unknown): void {
  if (value !== undefined) invalid('mutation must finish synchronously without a result')
}
function decision(value: unknown): void {
  if (typeof value !== 'boolean') invalid('ordinary native decision must finish synchronously')
}
function pile(host: OriginalScriptGoldHost, owner: string) {
  const value = host.readPile(owner)
  if (value === null) return null
  if (!value || typeof value !== 'object') invalid('synchronous selected Gold read required')
  identity(value.id)
  quantity(value.quantity)
  // Capture the native read before hooks can modify the selected pile.
  return { id: value.id, quantity: value.quantity }
}

/**464830 under the authoritative local execution profile. A null payer or a
 * missing cached payer pile still reaches credit. An insufficient existing pile
 * returns false. Destroy2 and InsertItem decisions do not cancel the credit. */
export function transferOriginalScriptGold(
  host: OriginalScriptGoldHost,
  fromId: string | null,
  toId: string | null,
  amount: number,
): boolean {
  return host.guard(() => {
    quantity(amount)
    if (amount === 0) return true
    if (fromId !== null) identity(fromId)
    if (toId !== null) identity(toId)
    const source = fromId === null ? null : pile(host, fromId)
    if (source) {
      if (source.quantity < amount) return false
      if (toId !== null) decision(host.notifyInsertItem(source.id, toId))
      if (source.quantity === amount) mutation(host.destroy(source.id))
      else mutation(host.setQuantity(source.id, source.quantity - amount))
    }
    if (toId !== null) {
      const recipient = pile(host, toId)
      if (recipient) {
        quantity(recipient.quantity + amount)
        mutation(host.setQuantity(recipient.id, recipient.quantity + amount))
      } else {
        const created = host.createAtRecipient(toId, amount)
        identity(created)
        decision(host.transferCreated(created, toId))
      }
    }
    return true
  })
}

/**415BA0 samples each payer's cached balance BEFORE its requested transfer,
 * subtracts that sampled balance and ignores the transfer's return. The ordered
 * direct-follower list is acquired only if the PC's sampled balance falls short.
 * It is not an active-party filter or a proportional payment algorithm. */
export function applyOriginalDialogueMoney(
  host: OriginalDialogueMoneyHost,
  pcId: string,
  npcId: string,
  delta: number,
): void {
  host.guard(() => {
    if (!Number.isInteger(delta) || delta < -MAX || delta > MAX) invalid('supported signed INT32 delta required')
    if (delta === 0) return
    identity(pcId)
    identity(npcId)
    if (delta > 0) {
      decision(host.transfer(null, pcId, delta))
      return
    }
    const requested = -delta,
      before = host.money(pcId)
    quantity(before)
    decision(host.transfer(pcId, npcId, requested))
    let remaining = requested - before
    if (remaining <= 0) return
    const direct = host.directFollowers(pcId)
    if (!Array.isArray(direct) || direct.length > 65536) invalid('ordered native follower snapshot required')
    const followers = Array.from(direct)
    for (const follower of followers) identity(follower)
    for (const follower of followers) {
      if (remaining <= 0) break
      const balance = host.money(follower)
      quantity(balance)
      decision(host.transfer(follower, npcId, remaining))
      remaining -= balance
    }
  })
}
