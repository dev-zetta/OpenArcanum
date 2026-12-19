// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { CapturedOriginalNpcCopySource, OriginalNpcCopyMember } from './OriginalNpcCopyEcs'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { AuthorityAmmoCopyReading } from './AuthorityAmmo'

export const NPC_COPY_AMMO_SLOTS = ['arrowsId', 'bulletsId', 'powerCellsId', 'fuelId'] as const
export interface OriginalNpcCopyConstructionSnapshot {
  readonly version: 1
  readonly sourceIdentity: string
  readonly inventoryIndex: number
  readonly children: readonly string[]
  readonly ammo: readonly Readonly<{ sourceId: string; quantity: number }>[]
  readonly caches: readonly Readonly<{
    slot: (typeof NPC_COPY_AMMO_SLOTS)[number]
    present: boolean
    available: boolean
    value: string | null
  }>[]
}
function fail(message: string): never {
  throw new Error(`Original NPC copy construction: ${message}`)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    fail('ordinary DATA record required')
  const descriptors = Object.getOwnPropertyDescriptors(value)
  if (
    Reflect.ownKeys(descriptors).length !== keys.length ||
    keys.some(key => !Object.hasOwn(descriptors, key) || !Object.hasOwn(descriptors[key]!, 'value'))
  )
    fail('exact DATA fields required')
  return Object.fromEntries(keys.map(key => [key, descriptors[key]!.value]))
}
function rows(value: unknown, limit: number): unknown[] {
  if (!Array.isArray(value) || types.isProxy(value)) fail('dense DATA array required')
  const length = Object.getOwnPropertyDescriptor(value, 'length')
  if (
    !length ||
    !Object.hasOwn(length, 'value') ||
    !Number.isSafeInteger(length.value) ||
    length.value < 0 ||
    length.value > limit
  )
    fail('bounded array required')
  const result: unknown[] = []
  for (let index = 0; index < length.value; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('array entry DATA required')
    result.push(descriptor.value)
  }
  if (Reflect.ownKeys(value).length !== length.value + 1) fail('array has unexpected fields')
  return result
}
function frozen<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) frozen(item)
    Object.freeze(value)
  }
  return value
}
/** Codec only. This finite DTO grants no Source role or historical authority.
 * Normal construction obtains it from the actual Ammo owner; restoration must
 * join it to the genuine birth/Reference/Ownership/Ammo prepared participants. */
export function validateOriginalNpcCopyConstruction(
  value: unknown,
  source: CapturedOriginalNpcCopySource,
): OriginalNpcCopyConstructionSnapshot {
  const row = data(value, ['version', 'sourceIdentity', 'inventoryIndex', 'children', 'ammo', 'caches']),
    children = rows(row.children, 7)
  if (
    row.version !== 1 ||
    row.sourceIdentity !== source.identity ||
    row.inventoryIndex !== children.length ||
    children.some(id => typeof id !== 'string') ||
    new Set(children).size !== children.length
  )
    fail('construction identity/dense list differs')
  const members = new Map(source.children.map(member => [member.sourceId, member]))
  let previous = -1
  for (const id of children as string[]) {
    const index = source.children.findIndex(member => member.sourceId === id)
    if (index < 0 || index <= previous) fail('construction changes immutable source order or expands membership')
    previous = index
  }
  if (source.children.some(member => !member.raw.Ammo && !children.includes(member.sourceId)))
    fail('construction omitted an immutable non-Ammo source member')
  const ammo = rows(row.ammo, 7).map(value => {
    const item = data(value, ['sourceId', 'quantity']),
      member = typeof item.sourceId === 'string' ? members.get(item.sourceId) : undefined
    if (
      !member ||
      !children.includes(item.sourceId) ||
      !member.raw.Ammo ||
      !Number.isInteger(item.quantity) ||
      Number(item.quantity) < 0 ||
      Number(item.quantity) > 0x7fffffff
    )
      fail('construction Ammo is outside its immutable ancestry')
    return { sourceId: item.sourceId as string, quantity: item.quantity as number }
  })
  const expectedAmmo = (children as string[]).filter(id => !!members.get(id)!.raw.Ammo)
  if (ammo.length !== expectedAmmo.length || ammo.some((row, index) => row.sourceId !== expectedAmmo[index]))
    fail('construction Ammo coverage/order differs')
  const caches = rows(row.caches, 4).map((value, index) => {
    const cache = data(value, ['slot', 'present', 'available', 'value'])
    if (
      cache.slot !== NPC_COPY_AMMO_SLOTS[index] ||
      typeof cache.present !== 'boolean' ||
      typeof cache.available !== 'boolean' ||
      (cache.value !== null &&
        (typeof cache.value !== 'string' ||
          !cache.value ||
          cache.value.length > 900 ||
          /[\x00-\x1f\x7f]/.test(cache.value))) ||
      (!cache.available && cache.value !== null)
    )
      fail('construction literal cache metadata differs')
    return {
      slot: NPC_COPY_AMMO_SLOTS[index]!,
      present: cache.present,
      available: cache.available,
      value: cache.value as string | null,
    }
  })
  if (caches.length !== 4) fail('construction cache coverage differs')
  return frozen({
    version: 1 as const,
    sourceIdentity: source.identity,
    inventoryIndex: children.length,
    children: [...children] as string[],
    ammo,
    caches,
  })
}
/** The caller must surround this pure projection with the actual private
 * Ammo construction token's before/after closes. Structural equality here is
 * not a substitute for that token. */
export function originalNpcCopyConstructionFromAmmo(
  value: AuthorityAmmoCopyReading,
  source: CapturedOriginalNpcCopySource,
): OriginalNpcCopyConstructionSnapshot {
  const inventory = rows(value.inventory, 7).map((entry, index) => {
    const row = data(entry, ['id', 'slot'])
    if (typeof row.id !== 'string' || row.slot !== index)
      fail('actual owner list is not the supported dense source list')
    return row.id
  })
  const ammo = rows(value.ammo, 7).map(value => {
    const row = data(value, ['id', 'sourceId', 'type', 'quantity']),
      member = source.children.find(member => member.sourceId === row.id),
      raw = member?.raw.Ammo as { type?: unknown } | undefined
    if (!member || row.sourceId !== row.id || !raw || row.type !== raw.type)
      fail('actual Ammo owner has another source/subtype')
    return { sourceId: row.sourceId, quantity: row.quantity }
  })
  return validateOriginalNpcCopyConstruction(
    {
      version: 1,
      sourceIdentity: source.identity,
      inventoryIndex: value.inventoryIndex,
      children: inventory,
      ammo,
      caches: value.caches,
    },
    source,
  )
}
export function originalNpcCopyBaselineConstruction(
  source: CapturedOriginalNpcCopySource,
): OriginalNpcCopyConstructionSnapshot {
  const critter = source.npc.raw.Critter as Record<string, unknown>
  return validateOriginalNpcCopyConstruction(
    {
      version: 1,
      sourceIdentity: source.identity,
      inventoryIndex: source.children.length,
      children: source.children.map(member => member.sourceId),
      ammo: source.children.flatMap(member =>
        member.raw.Ammo
          ? [{ sourceId: member.sourceId, quantity: (member.raw.Ammo as { quantity: number }).quantity }]
          : [],
      ),
      caches: NPC_COPY_AMMO_SLOTS.map(slot => ({
        slot,
        present: Object.hasOwn(critter, slot),
        available: critter[slot] !== undefined,
        value: critter[slot] ?? null,
      })),
    },
    source,
  )
}
/** Immutable expected Source documents. Untouched subtrees are already frozen
 * provenance; actual staged ECS documents still receive the original complete
 * structuredClone at the original per-member allocation point. */
export function projectOriginalNpcCopyConstruction(
  source: CapturedOriginalNpcCopySource,
  snapshot: OriginalNpcCopyConstructionSnapshot,
): CapturedOriginalNpcCopySource {
  const value = validateOriginalNpcCopyConstruction(snapshot, source),
    critter: Record<string, unknown> = {
      ...(source.npc.raw.Critter as Record<string, unknown>),
      inventory: value.children.map((id, slot) => ({ id, slot })),
      inventoryIndex: value.inventoryIndex,
    }
  for (const cache of value.caches) {
    if (cache.available) critter[cache.slot] = cache.value
    else delete critter[cache.slot]
  }
  const npc: OriginalNpcCopyMember = {
      ...source.npc,
      raw: { ...source.npc.raw, Critter: critter } as RawEntityDocument,
    },
    children = value.children.map(id => {
      const member = source.children.find(member => member.sourceId === id)!,
        quantity = value.ammo.find(row => row.sourceId === id)?.quantity
      return quantity === undefined
        ? member
        : {
            ...member,
            raw: {
              ...member.raw,
              Ammo: { ...(member.raw.Ammo as Record<string, unknown>), quantity },
            } as RawEntityDocument,
          }
    })
  return frozen({ ...source, npc, children })
}
