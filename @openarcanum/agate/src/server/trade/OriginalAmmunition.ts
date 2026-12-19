// SPDX-License-Identifier: GPL-3.0-or-later
/** Independently authored ports of supplied EXE465820/465870/4658E0/4B65D0.
 * All effects belong to the caller's one authoritative prepared draft. These
 * helpers neither commit a transaction nor infer ownership from a cache. */
export type OriginalAmmoType = 0 | 1 | 2 | 3
export const ORIGINAL_NO_AMMO = 10000
export const ORIGINAL_AMMO_TYPES = Object.freeze([
  Object.freeze({ id: 0 as const, name: 'arrows', cacheField: 233, cacheProperty: 'arrowsId', prototype: 7038 }),
  Object.freeze({ id: 1 as const, name: 'bullets', cacheField: 234, cacheProperty: 'bulletsId', prototype: 7039 }),
  Object.freeze({
    id: 2 as const,
    name: 'powerCells',
    cacheField: 235,
    cacheProperty: 'powerCellsId',
    prototype: 7040,
  }),
  Object.freeze({ id: 3 as const, name: 'fuel', cacheField: 236, cacheProperty: 'fuelId', prototype: 7041 }),
])

export interface OriginalAmmoReadHost {
  objectType(id: string): string
  /** Resolve the actual PC leader; an ordinary NPC is exempt before any
   * weapon or ammunition lookup. A caller-supplied side label is insufficient. */
  pcLeader(id: string): string | null
  weaponAmmoType(weaponId: string | null): number
  weaponAmmoConsumption(weaponId: string | null): number
  /** A literal cached handle, including a still-allocated destroyed pile.
   * A freed/reused incarnation must fault in the modern stable-ID adapter;
   * it must not silently become null or another allocation. */
  cachedAmmo(id: string, type: OriginalAmmoType): string | null
  /** Native basic-prototype lookup: first ordinary match, else last hotkey. */
  containerAmmo(id: string, type: OriginalAmmoType): string | null
  quantity(pileId: string): number
}

export interface OriginalAmmunitionHost extends OriginalAmmoReadHost {
  /** Bind to ScriptTransactionDraft.guard. Caught faults must poison every
   * earlier staged effect. Every capability is synchronous; none may commit. */
  guard<T>(action: () => T): T
  multiplayerClient(): boolean
  invokeInsert(
    request: Readonly<{ attachmentPoint: 21; triggererId: string; attacheeId: string; extraObjectId: null }>,
  ): unknown
  setQuantity(pileId: string, quantity: number): void
  /** High-level Destroy2, physical-parent Remove28 and actual lifetime rules.
   * A veto can retain the pile and its positive quantity. */
  destroy(pileId: string): void
  /** Create at the recipient's CURRENT location, then use normal whole-item
   * transfer. The adapter owns allocation, insertion and failure semantics. */
  createAmmo(quantity: number, type: OriginalAmmoType, recipientId: string): string | null
  transferCreated(pileId: string | null, recipientId: string): unknown
  /** Native466D60 animation/UI fanout. This is not a cache refresh. Removal
   * and insertion own their cache changes; foreign aliases are not cleared. */
  inventoryChanged(id: string | null): void
}

function invalid(message: string): never {
  throw Object.assign(new Error(`Original ammunition: ${message}`), { code: 'UNSUPPORTED_OPERATION' })
}
function id(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    invalid('invalid retained object identity')
}
function nullableId(value: unknown): asserts value is string | null {
  if (value !== null) id(value)
}
function int32(value: unknown): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < -0x80000000 || (value as number) > 0x7fffffff)
    invalid('expected a signed int32')
}
function ammoType(value: unknown): asserts value is OriginalAmmoType {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 3)
    invalid('unknown original ammunition type')
}
function synchronous(result: unknown): void {
  if (
    result &&
    (typeof result === 'object' || typeof result === 'function') &&
    typeof Reflect.get(result, 'then') === 'function'
  ) {
    invalid('a capability returned an asynchronous result')
  }
}
function mutation(result: unknown): void {
  synchronous(result)
  if (result !== undefined) invalid('a mutation capability returned a result')
}

/** The Container branch of native462540 with flags0, as reached by465870.
 * The caller supplies genuine current dense-list and native field readers.
 * Hotkey matches are fallbacks: prefer the first ordinary-location match,
 * otherwise return the last matching hotkey. No subtype/quantity filter. */
export interface OriginalAmmoContainerHost {
  inventoryCount(containerId: string): number
  inventoryAt(containerId: string, index: number): string
  inventoryLocation(itemId: string): number
  basicPrototype(itemId: string): number
}
export function findOriginalContainerAmmo(
  host: OriginalAmmoContainerHost,
  containerId: string,
  type: number,
): string | null {
  id(containerId)
  ammoType(type)
  const count = host.inventoryCount(containerId),
    prototype = ORIGINAL_AMMO_TYPES[type].prototype
  int32(count)
  let fallback: string | null = null
  for (let index = 0; index < count; index++) {
    const item = host.inventoryAt(containerId, index)
    id(item)
    // Native reads the inventory location even for a nonmatching prototype.
    const location = host.inventoryLocation(item)
    int32(location)
    const basic = host.basicPrototype(item)
    int32(basic)
    if (basic !== prototype) continue
    if (location < 2000 || location > 2009) return item
    fallback = item
  }
  return fallback
}

/** Critters select a literal cache; containers search by basic prototype.
 * This lookup does not test physical parent, Destroyed flags or quantity. */
export function originalAmmoObject(host: OriginalAmmoReadHost, objectId: string, type: number): string | null {
  id(objectId)
  const kind = host.objectType(objectId)
  if (typeof kind !== 'string') invalid('invalid object type')
  let selected: string | null
  if (kind === 'Pc' || kind === 'Npc') {
    ammoType(type)
    selected = host.cachedAmmo(objectId, type)
  } else if (kind === 'Container') {
    ammoType(type)
    selected = host.containerAmmo(objectId, type)
  } else return null
  nullableId(selected)
  return selected
}

/** Ammo objects read their own quantity irrespective of the requested kind. */
export function originalAmmoQuantity(host: OriginalAmmoReadHost, objectId: string, type: number): number {
  id(objectId)
  const kind = host.objectType(objectId)
  if (typeof kind !== 'string') invalid('invalid object type')
  const pile = kind === 'Ammo' ? objectId : originalAmmoObject(host, objectId, type)
  if (pile === null) return 0
  const value = host.quantity(pile)
  int32(value)
  return value
}

/** Native transfer orchestration, not a public permission to mint ammunition.
 * In particular, the original missing-source fallthrough can credit a recipient.
 * An owner must authenticate which higher-level operations may request that
 * path. Hooks/destruction are staged before the destination is resolved again.
 * Signed arithmetic wraps exactly as x86 ADD/SUB; an adapter may explicitly
 * refuse states outside its admitted quantity domain rather than clamp them. */
export function transferOriginalAmmo(
  host: OriginalAmmunitionHost,
  fromId: string | null,
  toId: string | null,
  amount: number,
  type: number,
  explicitPileId: string | null = null,
): boolean {
  return host.guard(() => {
    int32(amount)
    // This fast path precedes even native multiplayer gating and object reads.
    if (amount === 0) return true
    const client = host.multiplayerClient()
    if (typeof client !== 'boolean') invalid('invalid multiplayer authority state')
    if (client) return false
    nullableId(fromId)
    nullableId(toId)
    if (fromId !== null) {
      nullableId(explicitPileId)
      const pile = explicitPileId ?? originalAmmoObject(host, fromId, type)
      if (pile !== null) {
        const before = host.quantity(pile)
        int32(before)
        if (before < amount) return false
        if (toId !== null) {
          synchronous(
            host.invokeInsert(
              Object.freeze({ attachmentPoint: 21, triggererId: toId, attacheeId: pile, extraObjectId: null }),
            ),
          )
        }
        if (before === amount) mutation(host.destroy(pile))
        else mutation(host.setQuantity(pile, (before - amount) | 0))
      }
    }
    if (toId !== null) {
      const recipient = originalAmmoObject(host, toId, type)
      if (recipient === null) {
        ammoType(type)
        const created = host.createAmmo(amount, type, toId)
        nullableId(created)
        synchronous(host.transferCreated(created, toId))
      } else {
        const before = host.quantity(recipient)
        int32(before)
        mutation(host.setQuantity(recipient, (before + amount) | 0))
      }
    }
    // Preserve both calls even when the IDs are equal or null.
    mutation(host.inventoryChanged(fromId))
    mutation(host.inventoryChanged(toId))
    return true
  })
}

/** Native4B65D0: a leaderless NPC and a no-ammo weapon return success without
 * reading quantity. A normal shot checks signed IMUL/count before transfer.
 * The transfer's boolean result is deliberately ignored by the original; a
 * staged callback fault still poisons the enclosing authoritative transaction. */
export function consumeOriginalAmmo(
  host: OriginalAmmunitionHost,
  weaponId: string | null,
  actorId: string,
  count: number,
  destroyAll = false,
): boolean {
  return host.guard(() => {
    id(actorId)
    const kind = host.objectType(actorId)
    if (typeof kind !== 'string') invalid('invalid object type')
    if (kind === 'Npc') {
      const leader = host.pcLeader(actorId)
      nullableId(leader)
      if (leader === null) return true
    }
    nullableId(weaponId)
    const type = host.weaponAmmoType(weaponId)
    int32(type)
    if (type === ORIGINAL_NO_AMMO) return true
    let amount = originalAmmoQuantity(host, actorId, type)
    if (!destroyAll) {
      const consumption = host.weaponAmmoConsumption(weaponId)
      int32(consumption)
      int32(count)
      const requested = Math.imul(consumption, count)
      if (amount < requested) return false
      amount = requested
    }
    transferOriginalAmmo(host, actorId, null, amount, type)
    return true
  })
}
