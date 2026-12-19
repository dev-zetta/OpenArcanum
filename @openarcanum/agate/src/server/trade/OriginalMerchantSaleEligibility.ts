// SPDX-License-Identifier: GPL-3.0-or-later

export interface OriginalMerchantSaleEligibilityRequest {
  readonly itemId: string
  readonly merchantId: string
  readonly sellerId: string
}
/** Same-draft source capabilities only. This driver owns no inventory,
 * currency, source membership, lease or authority permission. The host must
 * bind guard to the real ScriptTransactionDraft.guard and validate the exact
 * item/merchant/PC allocations behind these reads and BuyObject17 invocation. */
export interface OriginalMerchantSaleEligibilityHost {
  guard<T>(action: () => T): T
  readRawWorth(itemId: string): number
  readCurrentAid(itemId: string): number
  readSellerHaggleTraining(sellerId: string): number
  /** Native441980 SECOND handle is attachee, THIRD triggerer, FIRST extra.
   * Missing native slot returns1. Every other signed result refuses. */
  invokeBuyObject(request: Readonly<{ attacheeId: string; triggererId: string; extraObjectId: string }>): number
  acceptsInventorySource(itemId: string, merchantId: string): boolean
  readNpcFlags(merchantId: string): number
  readItemFlags(itemId: string): number
}
function fault(detail: string): never {
  throw Object.assign(new Error(`Original merchant sale eligibility: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_MERCHANT_SALE',
  })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fault('capabilities must finish synchronously')
  }
  return value
}
function signed(value: unknown, detail: string): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fault(detail)
  return value
}
function word(value: unknown, detail: string): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fault(detail)
  return value >>> 0
}
function id(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    fault('retained object identity')
}

/** Primary00462170, without bypass: raw worth and current destroyed ART are
 * outer gates; Expert2/Master3 skip only BuyObject17 and source-list matching.
 * Fence/Stolen are read AFTER any hook/list work. This is acceptance only:
 * native UI00578330's additional BuyObject17 call and00575360's positive quote
 * gate/cash clamp are intentionally separate, not fictional per-row hooks. */
export function acceptOriginalMerchantSale(
  host: OriginalMerchantSaleEligibilityHost,
  request: OriginalMerchantSaleEligibilityRequest,
): boolean {
  if (!host || typeof host.guard !== 'function') fault('a shared script draft guard is required')
  return host.guard(() => {
    if (!request || typeof request !== 'object') fault('missing retained identities')
    id(request.itemId)
    id(request.merchantId)
    id(request.sellerId)
    if (signed(host.readRawWorth(request.itemId), 'raw item worth must be signed int32') === 0) return false
    const currentAid = word(host.readCurrentAid(request.itemId), 'current ART must be a DWORD')
    if (currentAid >>> 28 === 6 && (currentAid & 0x400) !== 0) return false
    const training = signed(host.readSellerHaggleTraining(request.sellerId), 'Haggle training must be an ordinary tier')
    if (training < 0 || training > 3) fault('Haggle training must be an ordinary tier')
    if (training < 2) {
      const allowed = signed(
        host.invokeBuyObject({
          attacheeId: request.merchantId,
          triggererId: request.sellerId,
          extraObjectId: request.itemId,
        }),
        'BuyObject17 must return a signed native decision',
      )
      if (allowed !== 1) return false
      const accepted = sync(host.acceptsInventorySource(request.itemId, request.merchantId))
      if (typeof accepted !== 'boolean') fault('source buyer list must return a boolean')
      if (!accepted) return false
    }
    const npcFlags = word(host.readNpcFlags(request.merchantId), 'NPC flags must be a DWORD')
    if ((npcFlags & 0x4000) !== 0) return true
    return (word(host.readItemFlags(request.itemId), 'item flags must be a DWORD') & 0x8000) === 0
  })
}
