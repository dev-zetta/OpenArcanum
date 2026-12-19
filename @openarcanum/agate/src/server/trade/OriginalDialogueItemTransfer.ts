// SPDX-License-Identifier: GPL-3.0-or-later

export interface OriginalDialogueItemRequest {
  readonly pcId: string
  readonly npcId: string
  /** Signed native NAME (field0x16), not a prototype or KEY_KEY_ID.
   * Zero follows the PC-to-NPC branch. INT_MIN is outside this profile. */
  readonly nameId: number
}
export type OriginalDialogueItemLocation = readonly [number, number]

/** Read capabilities use the SAME authoritative script draft and retain exact
 * source allocations. This pure driver supplies neither ownership permission
 * nor source admission. Every callback is required when its branch is reached.
 * Bounds/dense arrays are explicit modern admission limits. */
export interface OriginalDialogueItemSearchHost {
  /** Bind to the actual ScriptTransactionDraft.guard so a caught error still
   * poisons the whole transaction. This driver never starts/commits a draft. */
  guard<T>(action: () => T): T
  /** Native00462480: cache count and search logical inventory slots in order,
   * returning the first NAME equality, without permission hooks or filtering. */
  findByName(ownerId: string, nameId: number): string | null
  /** Native004411C0 snapshot: ordered DIRECT followers only. Do not recurse,
   * sort, or omit waiting/dead/jilted/mind-controlled followers. */
  directFollowers(pcId: string): readonly string[]
  objectType(objectId: string): number
  /** Immediate0045DE00 leader; distinct from pcLeaderId below. */
  leaderId(npcId: string): string | null
  /** Raw NPC_SUBSTITUTE_INVENTORY0x126, read only after own-inventory miss,
   * Npc16 and absent immediate leader. */
  substituteInventory(npcId: string): string | null
  /** Native00441AE0 current-LOCATION Chebyshev distance, with source/map
   * identity proof owned by the host. The substitute gate is strictly <21. */
  distance(firstId: string, secondId: string): number
}

export interface OriginalDialogueItemTransferHost extends OriginalDialogueItemSearchHost {
  /** Native void004617F0 wrapper. The adapter must discard the underlying
   * ordinary transfer decision; a veto still reaches the fresh parent read. */
  transfer(itemId: string, recipientId: string): void
  /** Fresh004612A0: return ITEM_PARENT only while Base.Inventory is set.
   * Nested hooks can move/remove/destroy the retained selected item. */
  parent(itemId: string): string | null
  /** Ultimate PC leader0045DDA0, queried only on failed PC-to-NPC delivery. */
  pcLeaderId(npcId: string): string | null
  /** High-level0043CCA0/Destroy2. Its ordinary veto is not a DLG failure. */
  destroy(itemId: string): void
  /** Complete00466E00 forced removal: re-read the current parent and perform
   * maintenance/Remove28. Do not reuse ordinary NoDrop/permission checks. */
  forceRemove(itemId: string): void
  /** Read the destination's THEN-current native LOCATION after Remove28.
   * Map binding/travel support belongs to the authoritative host. */
  location(destinationId: string): OriginalDialogueItemLocation
  /** Complete00466E50 service, including applicable network deferral,
   * ordered junk-pile collection/direct insertion, ground pose and decay.
   * A ground-only shortcut or silent unsupported no-op is not this contract. */
  completeNativeDrop(itemId: string, location: OriginalDialogueItemLocation): void
}

const MAX_DIRECT_FOLLOWERS = 4096
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original dialogue item transfer: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    invalid('capabilities must finish synchronously')
  }
  return value
}
function id(value: unknown): asserts value is string {
  sync(value)
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    invalid('invalid retained object identity')
}
function nullableId(value: unknown): string | null {
  sync(value)
  if (value === null) return null
  id(value)
  return value
}
function mutation(value: unknown): void {
  sync(value)
  if (value !== undefined) invalid('mutation capabilities must finish without a result')
}
function request(value: OriginalDialogueItemRequest): OriginalDialogueItemRequest {
  sync(value)
  if (!value || typeof value !== 'object') invalid('missing PC/NPC/NAME request')
  const read = (name: 'pcId' | 'npcId' | 'nameId'): unknown => {
    const field = Object.getOwnPropertyDescriptor(value, name)
    if (!field || !('value' in field)) invalid('request must contain plain PC/NPC/NAME data fields')
    return field.value
  }
  const pcId = read('pcId'),
    npcId = read('npcId'),
    nameId = read('nameId')
  id(pcId)
  id(npcId)
  sync(nameId)
  if (typeof nameId !== 'number' || !Number.isInteger(nameId) || nameId < -0x7fffffff || nameId > 0x7fffffff)
    invalid('NAME must be signed32 excluding INT_MIN')
  return { pcId, npcId, nameId }
}
function followers(value: readonly string[], pcId: string): readonly string[] {
  if (!Array.isArray(value)) {
    sync(value)
    invalid('direct followers must be a plain bounded array')
  }
  if (Object.getPrototypeOf(value) !== Array.prototype) invalid('direct followers must be a plain bounded array')
  const length = Object.getOwnPropertyDescriptor(value, 'length')
  if (
    !length ||
    !('value' in length) ||
    !Number.isInteger(length.value) ||
    length.value < 0 ||
    length.value > MAX_DIRECT_FOLLOWERS
  )
    invalid('direct follower count is outside the admitted bounds')
  const count = length.value as number,
    descriptors = Object.getOwnPropertyDescriptors(value),
    result: string[] = [],
    seen = new Set([pcId])
  if (Reflect.ownKeys(descriptors).length !== count + 1)
    invalid('direct followers must contain only dense data entries')
  for (let index = 0; index < count; index++) {
    const entry = descriptors[String(index)]
    if (!entry || !('value' in entry)) invalid('direct followers must contain only dense data entries')
    id(entry.value)
    if (seen.has(entry.value)) invalid('duplicate or self direct follower identity')
    seen.add(entry.value)
    result.push(entry.value)
  }
  return result
}
function location(value: OriginalDialogueItemLocation): OriginalDialogueItemLocation {
  if (!Array.isArray(value)) {
    sync(value)
    invalid('native LOCATION must be a plain two-DWORD array')
  }
  if (Object.getPrototypeOf(value) !== Array.prototype) invalid('native LOCATION must be a plain two-DWORD array')
  const length = Object.getOwnPropertyDescriptor(value, 'length')
  if (!length || !('value' in length) || length.value !== 2)
    invalid('native LOCATION must contain exactly two data entries')
  const descriptors = Object.getOwnPropertyDescriptors(value)
  if (Reflect.ownKeys(descriptors).length !== 3) invalid('native LOCATION must contain exactly two data entries')
  const coordinates: number[] = []
  for (const key of ['0', '1']) {
    const entry = descriptors[key],
      coordinate = entry && 'value' in entry ? entry.value : undefined
    if (typeof coordinate !== 'number' || !Number.isInteger(coordinate) || coordinate < 0 || coordinate > 0xffffffff)
      invalid('native LOCATION coordinate must be an unsigned DWORD')
    coordinates.push(coordinate)
  }
  // Native passes LOCATION by value; a later callback cannot mutate the value
  // already read by this driver through a shared candidate-position array.
  return Object.freeze([coordinates[0]!, coordinates[1]!] as const)
}

function findInDraft(host: OriginalDialogueItemSearchHost, value: OriginalDialogueItemRequest): string | null {
  const name = Math.abs(value.nameId),
    firstOwner = value.nameId < 0 ? value.npcId : value.pcId
  const first = nullableId(host.findByName(firstOwner, name))
  if (first !== null) return first
  if (value.nameId >= 0) {
    const direct = followers(host.directFollowers(value.pcId), value.pcId)
    for (const ownerId of direct) {
      const found = nullableId(host.findByName(ownerId, name))
      if (found !== null) return found
    }
    return null
  }
  // Exact0045F650 order. An own-inventory match above bypasses these reads.
  const type = sync(host.objectType(value.npcId))
  if (typeof type !== 'number' || !Number.isInteger(type) || type < 0 || type > 17)
    invalid('object TYPE must be an original0..17 value')
  if (type !== 16 || nullableId(host.leaderId(value.npcId)) !== null) return null
  const substitute = nullableId(host.substituteInventory(value.npcId))
  if (substitute === null) return null
  const distance = sync(host.distance(value.npcId, substitute))
  if (typeof distance !== 'number' || !Number.isInteger(distance) || distance < 0 || distance > 0xffffffff)
    invalid('native LOCATION distance must be an unsigned DWORD')
  return distance < 21 ? nullableId(host.findByName(substitute, name)) : null
}

/** Native004150D0 IN/NI search only. A found identity grants no transfer or
 * inventory UI permission. NI is the absence of the same first-match result. */
export function findOriginalDialogueItem(
  host: OriginalDialogueItemSearchHost,
  value: OriginalDialogueItemRequest,
): string | null {
  if (!host || typeof host.guard !== 'function') invalid('a shared script draft guard is required')
  return host.guard(() => findInDraft(host, request(value)))
}

/** Native00415BA0 case9. Primary evidence is retained privately at
 * local-data/research/original-key-gifts-2026-10-17/dlg-in-primary-review-attempt1.md.
 * No match, ordinary veto, or Destroy2 veto does not stop subsequent DLG
 * effects. A host fault instead poisons the shared draft. The selected object
 * is retained once; there is no duplicate retry or post-hook NAME relookup. */
export function transferOriginalDialogueItem(
  host: OriginalDialogueItemTransferHost,
  value: OriginalDialogueItemRequest,
): void {
  if (!host || typeof host.guard !== 'function') invalid('a shared script draft guard is required')
  host.guard(() => {
    const input = request(value),
      itemId = findInDraft(host, input)
    if (itemId === null) return
    const destinationId = input.nameId < 0 ? input.pcId : input.npcId
    mutation(host.transfer(itemId, destinationId))
    if (nullableId(host.parent(itemId)) === destinationId) return
    if (input.nameId >= 0 && nullableId(host.pcLeaderId(input.npcId)) === null) {
      mutation(host.destroy(itemId))
      return
    }
    mutation(host.forceRemove(itemId))
    const target = location(host.location(destinationId))
    mutation(host.completeNativeDrop(itemId, target))
  })
}
