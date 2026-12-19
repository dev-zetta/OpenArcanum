// SPDX-License-Identifier: GPL-3.0-or-later

/** Private browse facts. An item row grants no ownership, price or transfer
 * capability, and its artwork proof is ITEM_INV_AID rather than ground ART. */
export interface MerchantItemRow {
  id: string
  type: 'Weapon' | 'Ammo' | 'Armor' | 'Gold' | 'Food' | 'Scroll' | 'Key' | 'KeyRing' | 'Written' | 'Generic'
  prototypeId: number
  label: string
  inventoryLocation: number
  footprint: { columns: number; rows: number }
  identified: boolean
  inventoryArt:
    | {
        rawId: number
        sourceEntry: string
        sha256: string
        rotation: number
        frame: number
        width: number
        height: number
      }
    | { rawId: number; sourceSha256: string; width: number; height: number }
  quantity?: number
}

/** An opaque private purchase capability. Clients never submit its price. */
export interface MerchantOffer {
  offerId: string
  itemId: string
  price: number
}
/** A private sale capability. Native cash clamping may make its price zero. */
export interface MerchantSaleOffer {
  offerId: string
  itemId: string
  price: number
}

export type MerchantPage =
  | { kind: 'merchant'; closed: true; targetId: string; sessionId: string }
  | {
      kind: 'merchant'
      closed: false
      targetId: string
      sessionId: string
      stockId: string
      speaker: string
      items: MerchantItemRow[]
      merchantGold: number
      offers?: readonly MerchantOffer[]
      pcGold?: number
      pcItems?: MerchantItemRow[]
      sellOffers?: readonly MerchantSaleOffer[]
    }

const itemTypes = new Set<MerchantItemRow['type']>([
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
])
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
const text = (value: unknown, max: number): value is string =>
  typeof value === 'string' && !!value.trim() && value.length <= max && !/[\x00-\x1f\x7f]/.test(value)
const sha = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
const invalid = (): never => {
  throw Object.assign(new Error('Local server supplied an invalid merchant page'), { code: 'INVALID_MERCHANT' })
}

/** Capture only plain data properties before reading. This also prevents a
 * hostile getter from changing a later field or shrinking the item array. */
function data(value: unknown): Record<string, unknown> {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return invalid()
  const captured: Record<string, unknown> = Object.create(null)
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (typeof key !== 'string' || !descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.enumerable)
      return invalid()
    captured[key] = descriptor.value
  }
  return captured
}
function exact(value: Record<string, unknown>, keys: readonly string[]): void {
  if (Object.keys(value).length !== keys.length || !keys.every(key => Object.hasOwn(value, key))) invalid()
}
function rows(value: unknown, maximum = 960): unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return invalid()
  const descriptors = Object.getOwnPropertyDescriptors(value) as Record<string, PropertyDescriptor>
  const length = descriptors.length?.value
  if (!integer(length, 0, maximum) || Reflect.ownKeys(descriptors).length !== length + 1) return invalid()
  const result: unknown[] = []
  for (let index = 0; index < length; index++) {
    const descriptor = descriptors[String(index)]
    if (!descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.enumerable) return invalid()
    result.push(descriptor.value)
  }
  return result
}
function artwork(value: unknown): MerchantItemRow['inventoryArt'] {
  const row = data(value),
    full = Object.hasOwn(row, 'sourceEntry')
  exact(
    row,
    full
      ? ['rawId', 'sourceEntry', 'sha256', 'rotation', 'frame', 'width', 'height']
      : ['rawId', 'sourceSha256', 'width', 'height'],
  )
  if (
    !integer(row.rawId, 0, 0xffffffff) ||
    row.rawId >>> 28 !== 6 ||
    ((row.rawId >>> 12) & 3) !== 1 ||
    !integer(row.width, 1, 320) ||
    !integer(row.height, 1, 3072)
  )
    return invalid()
  if (!full) {
    if (!sha(row.sourceSha256)) return invalid()
    return { rawId: row.rawId, sourceSha256: row.sourceSha256, width: row.width, height: row.height }
  }
  if (!text(row.sourceEntry, 2048) || !sha(row.sha256) || !integer(row.rotation, 0, 7) || !integer(row.frame, 0, 65535))
    return invalid()
  return {
    rawId: row.rawId,
    sourceEntry: row.sourceEntry,
    sha256: row.sha256,
    rotation: row.rotation,
    frame: row.frame,
    width: row.width,
    height: row.height,
  }
}

function inventory(value: unknown, height: number, ids: Set<string>): MerchantItemRow[] {
  const cells = new Set<number>()
  return rows(value, height * 10).map(value => {
    const item = data(value),
      hasQuantity = Object.hasOwn(item, 'quantity')
    exact(item, [
      'id',
      'type',
      'prototypeId',
      'label',
      'inventoryLocation',
      'footprint',
      'identified',
      'inventoryArt',
      ...(hasQuantity ? ['quantity'] : []),
    ])
    if (
      !text(item.id, 2048) ||
      ids.has(item.id) ||
      !itemTypes.has(item.type as MerchantItemRow['type']) ||
      !integer(item.prototypeId, 1, 0x7fffffff) ||
      !text(item.label, 128) ||
      !integer(item.inventoryLocation, 0, height * 10 - 1) ||
      typeof item.identified !== 'boolean' ||
      (hasQuantity && (!integer(item.quantity, 1, 0x7fffffff) || (item.type !== 'Gold' && item.type !== 'Ammo')))
    )
      return invalid()
    ids.add(item.id)
    const shape = data(item.footprint),
      art = artwork(item.inventoryArt)
    if ('sourceSha256' in art && item.type !== 'Gold') return invalid()
    exact(shape, ['columns', 'rows'])
    if (
      !integer(shape.columns, 1, 10) ||
      !integer(shape.rows, 1, height) ||
      shape.columns !== Math.ceil(art.width / 32) ||
      shape.rows !== Math.ceil(art.height / 32) ||
      (item.inventoryLocation % 10) + shape.columns > 10 ||
      Math.floor(item.inventoryLocation / 10) + shape.rows > height
    )
      return invalid()
    for (let y = 0; y < shape.rows; y++)
      for (let x = 0; x < shape.columns; x++) {
        const cell = item.inventoryLocation + y * 10 + x
        if (cells.has(cell)) return invalid()
        cells.add(cell)
      }
    return {
      id: item.id,
      type: item.type as MerchantItemRow['type'],
      prototypeId: item.prototypeId,
      label: item.label,
      inventoryLocation: item.inventoryLocation,
      footprint: { columns: shape.columns, rows: shape.rows },
      identified: item.identified,
      inventoryArt: art,
      ...(hasQuantity ? { quantity: item.quantity as number } : {}),
    }
  })
}
function offers(
  value: unknown,
  items: readonly MerchantItemRow[],
  minimum: number,
  ids: Set<string>,
  maximum: number,
): MerchantOffer[] {
  const offeredItems = new Set<string>()
  return rows(value, maximum).map(value => {
    const offer = data(value)
    exact(offer, ['offerId', 'itemId', 'price'])
    if (
      typeof offer.offerId !== 'string' ||
      !/^[a-f0-9]{32}$/.test(offer.offerId) ||
      ids.has(offer.offerId) ||
      !text(offer.itemId, 2048) ||
      offeredItems.has(offer.itemId) ||
      !items.some(item => item.id === offer.itemId && item.type !== 'Gold') ||
      !integer(offer.price, minimum, 0x7fffffff)
    )
      return invalid()
    ids.add(offer.offerId)
    offeredItems.add(offer.itemId)
    return { offerId: offer.offerId, itemId: offer.itemId, price: offer.price }
  })
}

/** Exact bounded wire validation shared by the authority and private client.
 * Return a detached copy; callers cannot mutate an accepted view via its ACK. */
export function readMerchantPage(value: unknown): MerchantPage {
  const row = data(value)
  if (
    row.kind !== 'merchant' ||
    typeof row.closed !== 'boolean' ||
    !text(row.targetId, 2048) ||
    !text(row.sessionId, 128) ||
    /\s/.test(row.sessionId)
  )
    return invalid()
  if (row.closed) {
    exact(row, ['kind', 'closed', 'targetId', 'sessionId'])
    return { kind: 'merchant', closed: true, targetId: row.targetId, sessionId: row.sessionId }
  }
  const hasOffers = Object.hasOwn(row, 'offers'),
    hasWallet = Object.hasOwn(row, 'pcGold')
  const hasPcItems = Object.hasOwn(row, 'pcItems'),
    hasSellOffers = Object.hasOwn(row, 'sellOffers')
  if (hasOffers !== hasWallet || hasPcItems !== hasSellOffers || (hasPcItems && !hasOffers)) return invalid()
  exact(row, [
    'kind',
    'closed',
    'targetId',
    'sessionId',
    'stockId',
    'speaker',
    'items',
    'merchantGold',
    ...(hasOffers ? ['offers', 'pcGold'] : []),
    ...(hasPcItems ? ['pcItems', 'sellOffers'] : []),
  ])
  if (
    !text(row.stockId, 2048) ||
    !text(row.speaker, 128) ||
    !integer(row.merchantGold, 0, 0x7fffffff) ||
    (hasOffers && !integer(row.pcGold, 0, 0x7fffffff))
  )
    return invalid()
  const ids = new Set<string>(),
    offerIds = new Set<string>()
  const items = inventory(row.items, 96, ids)
  const pcItems = hasPcItems ? inventory(row.pcItems, 12, ids) : undefined
  const buyOffers = hasOffers ? offers(row.offers, items, 1, offerIds, 960) : undefined
  const sellOffers = pcItems ? offers(row.sellOffers, pcItems, 0, offerIds, 120) : undefined
  return {
    kind: 'merchant',
    closed: false,
    targetId: row.targetId,
    sessionId: row.sessionId,
    stockId: row.stockId,
    speaker: row.speaker,
    items,
    merchantGold: row.merchantGold,
    ...(buyOffers ? { offers: buyOffers, pcGold: row.pcGold as number } : {}),
    ...(pcItems ? { pcItems, sellOffers } : {}),
  }
}
