// SPDX-License-Identifier: GPL-3.0-or-later

export interface OriginalKeyInventory {
  readonly count: number
  readonly entries: readonly { readonly slot: number; readonly id: string }[]
}
export type OriginalKeyItem =
  | { readonly type: 'Key'; readonly keyId: number }
  | { readonly type: 'KeyRing'; readonly keys: readonly { readonly slot: number; readonly keyId: number }[] }
  | { readonly type: 'Other' }

/** Real same-draft party/inventory capabilities belong to the caller. This
 * pure local-party algorithm grants no source membership or ownership proof.
 * Followers are ordered ACTIVE DIRECT children; pcLeaderId is the recursive
 * ultimate PC leader. No native multiplayer sharing branch is exposed. */
export interface OriginalKeyAccessHost {
  actorType(id: string): number
  pcLeaderId(id: string): string | null
  leaderId(id: string): string | null
  activeFollowers(id: string): readonly string[]
  inventory(id: string): OriginalKeyInventory
  item(id: string): OriginalKeyItem
}
export class OriginalKeyAccessUnsupportedError extends Error {
  readonly code = 'ORIGINAL_KEY_ACCESS_UNSUPPORTED'
  constructor(detail: string) {
    super(`Original key access: ${detail}`)
    this.name = 'OriginalKeyAccessUnsupportedError'
  }
}

// Explicit representability budgets, not native party/inventory limits.
const MAX_ROWS = 4096,
  MAX_HOLDERS = 4096,
  MAX_DEPTH = 128,
  MAX_WORK = 65536
function unsupported(detail: string): never {
  throw new OriginalKeyAccessUnsupportedError(detail)
}
function sync(value: unknown): unknown {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    unsupported('capabilities must finish synchronously')
  }
  return value
}
function identity(value: unknown): string {
  sync(value)
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    unsupported('invalid retained object identity')
  return value
}
function word(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    unsupported('key/lock ID must be a native DWORD')
  return value >>> 0
}
function integer(value: unknown, max: number, label: string): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) unsupported(`invalid ${label}`)
  return value
}
function plain(value: unknown, names: readonly string[], label: string): object {
  sync(value)
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    unsupported(`${label} must be plain data`)
  if (Reflect.ownKeys(value).some(name => typeof name !== 'string' || !names.includes(name)))
    unsupported(`unexpected ${label} field`)
  return value
}
function field(value: object, name: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, name)
  if (!descriptor || !('value' in descriptor)) unsupported(`${name} must be an own data field`)
  return descriptor.value
}
function array(value: unknown, label: string, work: () => void): readonly unknown[] {
  sync(value)
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype)
    unsupported(`${label} must be a plain array`)
  // Reject oversized arrays before copying/enumerating all their descriptors.
  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, 'length')
  const length = integer(lengthDescriptor?.value, MAX_ROWS, `${label} length`)
  const descriptors = Object.getOwnPropertyDescriptors(value)
  const copiedLength = Reflect.get(descriptors, 'length') as PropertyDescriptor | undefined
  if (copiedLength?.value !== length) unsupported(`${label} length changed`)
  if (
    Reflect.ownKeys(descriptors).some(
      name =>
        typeof name !== 'string' || (name !== 'length' && (!/^(0|[1-9][0-9]*)$/.test(name) || Number(name) >= length)),
    )
  )
    unsupported(`unexpected ${label} array field`)
  const snapshot: unknown[] = []
  for (let index = 0; index < length; index++) {
    work()
    const descriptor = descriptors[String(index)]
    if (!descriptor || !('value' in descriptor)) unsupported(`${label} entries must be own data fields`)
    snapshot.push(descriptor.value)
  }
  return snapshot
}
function matches(lock: number, key: number): boolean {
  return lock !== 0 && key !== 0 && (lock === 1 || key === 1 || lock === key)
}

/** Primary463370 local branch,463240 inventory scan,463340 DWORD comparison,
 * and441260 follower flattening. Retained privately under
 * local-data/research/original-door-actions-2026-10-17/primary-attempt{3,4}/.
 * The root inventory is scanned first. On a miss, native441260 constructs its
 * COMPLETE list before any follower inventory scan: all direct children, then
 * each direct child's similarly ordered subtree. Lock0 skips inventory reads,
 * but the native local branch still resolves the root and builds that list. */
export function originalKeyAccess(host: OriginalKeyAccessHost, actorId: string, lockID: number): boolean {
  if (!host || typeof host !== 'object') unsupported('missing source host')
  const actor = identity(actorId),
    lock = word(lockID)
  let workCount = 0
  const work = (): void => {
    if (++workCount > MAX_WORK) unsupported('source traversal work budget exceeded')
  }
  const call = (name: keyof OriginalKeyAccessHost, id: string): unknown => {
    work()
    const callback = host[name]
    if (typeof callback !== 'function') unsupported(`missing ${name} capability`)
    return sync((callback as (id: string) => unknown).call(host, id))
  }
  const critter = (id: string): number => {
    const type = call('actorType', id)
    if (type !== 15 && type !== 16) unsupported('holder must be a native PC or NPC')
    return type
  }
  const optionalId = (value: unknown): string | null => (value === null ? null : identity(value))
  let root = actor
  if (critter(actor) === 16) {
    const pc = optionalId(call('pcLeaderId', actor))
    if (pc !== null) {
      if (pc === actor || critter(pc) !== 15) unsupported('ultimate PC leader must be an actual PC')
      root = pc
    } else {
      const leader = optionalId(call('leaderId', actor))
      if (leader !== null) {
        if (leader === actor) unsupported('leader cycle')
        critter(leader)
        root = leader
      }
    }
  }

  const seenItems = new Set<string>()
  const inventoryHasKey = (holder: string): boolean => {
    if (lock === 0) return false
    const inventory = plain(call('inventory', holder), ['count', 'entries'], 'inventory projection')
    const count = integer(field(inventory, 'count'), MAX_ROWS, 'inventory count')
    if (count === 0) return false
    const entries = array(field(inventory, 'entries'), 'inventory', work),
      slots = new Map<number, string>()
    for (const raw of entries) {
      work()
      const row = plain(raw, ['slot', 'id'], 'inventory entry')
      const slot = integer(field(row, 'slot'), 0x7fffffff, 'inventory logical slot'),
        id = identity(field(row, 'id'))
      if (slots.has(slot) || seenItems.has(id)) unsupported('duplicate inventory slot or item identity')
      slots.set(slot, id)
      seenItems.add(id)
    }
    for (let index = 0; index < count; index++) {
      work()
      const id = slots.get(index)
      if (id === undefined) continue
      const item = plain(call('item', id), ['type', 'keyId', 'keys'], 'item projection'),
        type = field(item, 'type')
      if (type === 'Other') continue
      if (type === 'Key') {
        if (matches(lock, word(field(item, 'keyId')))) return true
      } else if (type === 'KeyRing') {
        const keys = array(field(item, 'keys'), 'keyring', work),
          keySlots = new Map<number, PropertyDescriptor | undefined>()
        for (const rawKey of keys) {
          work()
          const row = plain(rawKey, ['slot', 'keyId'], 'keyring entry'),
            slot = integer(field(row, 'slot'), 0x7fffffff, 'keyring logical slot')
          if (keySlots.has(slot)) unsupported('duplicate keyring slot')
          // Do not evaluate or validate a key value outside the native logical
          // scan, or after an earlier match. Array/slot structure is bounded.
          keySlots.set(slot, Object.getOwnPropertyDescriptor(row, 'keyId'))
        }
        for (let slot = 0; slot < keys.length; slot++) {
          work()
          if (!keySlots.has(slot)) continue
          const descriptor = keySlots.get(slot)
          if (!descriptor || !('value' in descriptor)) unsupported('keyId must be an own data field')
          if (matches(lock, word(descriptor.value))) return true
        }
      } else unsupported('unrepresentable inventory item type')
    }
    return false
  }
  if (inventoryHasKey(root)) return true

  const ordered: string[] = [],
    holders = new Set([root])
  const descendants = (holder: string, depth: number): void => {
    if (depth > MAX_DEPTH) unsupported('follower depth budget exceeded')
    const direct = array(call('activeFollowers', holder), 'active followers', work).map(identity)
    for (const child of direct) {
      work()
      if (holders.has(child)) unsupported('follower cycle or repeated identity')
      if (holders.size >= MAX_HOLDERS) unsupported('follower holder budget exceeded')
      if (critter(child) !== 16) unsupported('active follower must be an actual NPC')
      holders.add(child)
      ordered.push(child)
    }
    for (const child of direct) descendants(child, depth + 1)
  }
  descendants(root, 1)
  for (const holder of ordered) if (inventoryHasKey(holder)) return true
  return false
}
