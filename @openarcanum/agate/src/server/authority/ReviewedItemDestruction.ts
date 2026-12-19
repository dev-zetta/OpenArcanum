// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import path from 'node:path'
import type InventoryOwnership from './InventoryOwnership'
import type { ItemEntity } from './AuthorityTypes'

/** A bounded retail profile, established from the original MOB/PRO and the
 * executable's object_destroy/item_force_remove paths. This is not a general
 * Food Use, equipment, spell maintenance or NPC inventory acquisition policy. */
export const REVIEWED_WINE_ID = 'Arcanum1-024-fixed/Sector/1315/1410/Food/80C65B19-C385-4F31-BF91-A8EC667CE22C.json'
const SOURCE_JSON_SHA256 = 'd7638ab5c02091e2433f6887cc03bac5353ca59e1236d8eacf36b6e1a00e2a55'
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, child]) => [key, canonical(child)]),
    )
  return value
}
const fingerprint = (value: unknown) =>
  createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex')

export async function loadReviewedWineDestruction(
  ownership: InventoryOwnership,
  dataPath: string,
  loader: { loadJsonFile(filename: string): Promise<unknown> },
): Promise<(entity: ItemEntity) => boolean> {
  const original = ownership.items.get(REVIEWED_WINE_ID)?.entity
  if (!original) return () => false
  const raw = await loader.loadJsonFile(path.join(dataPath, REVIEWED_WINE_ID))
  if (fingerprint(raw) !== SOURCE_JSON_SHA256) return () => false
  const food = (original as ItemEntity & { food?: { flags?: Iterable<string> } }).food
  const base = original.base,
    item = original.item,
    spell = original.spell
  const itemFlags = item.flags,
    spellFlags = spell?.flags,
    foodFlags = food?.flags
  const stableBaseFlags = () =>
    [...base.flags]
      .filter(flag => flag !== 'Destroyed' && flag !== 'Inventory')
      .sort()
      .join(',')
  const scalarKeys = [
    'weight',
    'magicWeightAdj',
    'worth',
    'manaStore',
    'magicTechComplexity',
    'discipline',
    'descriptionUnknown',
    'descriptionEffects',
    'spellManaStore',
    'aiAction',
  ] as const
  const scalars = () => scalarKeys.map(key => (item as unknown as Record<string, unknown>)[key])
  const expectedScalars = JSON.stringify(scalars()),
    expectedBaseFlags = stableBaseFlags(),
    expectedItemFlags = JSON.stringify([...item.flags])
  return entity =>
    entity === original &&
    entity.sourcePath === REVIEWED_WINE_ID &&
    entity.base === base &&
    entity.item === item &&
    entity.spell === spell &&
    (entity as ItemEntity & { food?: unknown }).food === food &&
    entity.base.type === 'Food' &&
    entity.base.prototype === 10113 &&
    (entity.base as typeof base & { nameIndex?: number }).nameIndex === 3608 &&
    item.flags === itemFlags &&
    spell?.flags === spellFlags &&
    food?.flags === foodFlags &&
    !!spellFlags &&
    [...spellFlags].length === 0 &&
    !!foodFlags &&
    [...foodFlags].length === 0 &&
    stableBaseFlags() === expectedBaseFlags &&
    JSON.stringify([...item.flags]) === expectedItemFlags &&
    JSON.stringify(scalars()) === expectedScalars
}
