// SPDX-License-Identifier: GPL-3.0-or-later
import { buildOriginalInventoryOccupancy } from '../trade/OriginalInventoryGrid'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type AuthorityGold from './AuthorityGold'
import type { OriginalGoldGridHost } from './AuthorityGold'
import type InventoryOwnership from './InventoryOwnership'
import type { ItemEntity } from './AuthorityTypes'
import type { OriginalStartupContent } from './OriginalStartup'
import { originalStartingInventoryEcsItemMatches } from './OriginalStartingInventoryEcs'

/** The reviewed default PC's native insertion policy. Unmanaged source NPC
 * inventories/caches are outside this opt-in and remain unchanged. */
export function originalStartupGoldGrid(
  startup: OriginalStartupContent,
  ownership: InventoryOwnership,
  carryCapacity: () => number | null,
  gold?: () => AuthorityGold | null,
): OriginalGoldGridHost {
  const actorId = ownership.actor.sourcePath,
    { templates } = startup
  const unsupported = (detail: string): never => {
    throw new Error(`Original startup Gold grid: ${detail}`)
  }
  const shape = (entity: ItemEntity) => {
    const template =
      entity.base.prototype === 9076
        ? templates.gold
        : entity.base.prototype === 8069
          ? templates.clothing
          : entity.base.prototype === 8130
            ? templates.fallbackClothing
            : undefined
    if (
      !template ||
      !originalStartingInventoryEcsItemMatches(
        entity,
        template,
        ownership.itemFlagsForIdentity(entity),
        gold?.()?.sourceMember(entity) ?? undefined,
      )
    )
      return unsupported('item has no reviewed source footprint')
    return template.footprint
  }
  const weight = (entity: ItemEntity) => {
    shape(entity)
    if (entity.base.type === 'Gold') return 0
    const template = entity.base.prototype === 8069 ? templates.clothing : templates.fallbackClothing
    const value = template.fields.ITEM_WEIGHT
    if (!Number.isSafeInteger(value) || (value as number) < 0) return unsupported('item weight is unavailable')
    return value as number
  }
  return {
    validateOwnership(snapshot, records) {
      const owner = snapshot.owners.find(row => row.id === actorId)
      if (!owner) return unsupported('PC candidate inventory is missing')
      buildOriginalInventoryOccupancy(
        'Pc',
        owner.items.map(entry => {
          const record = records.get(entry.id),
            saved = snapshot.items.find(row => row.id === entry.id)
          if (!record || !saved || saved.parent !== actorId) return unsupported('candidate ownership is not reciprocal')
          return {
            id: entry.id,
            inventoryLocation: record.mutableGold ? saved.inventoryLocation! : record.invLocation,
            footprint: () => shape(record.entity),
          }
        }),
      )
    },
    insertionHost(itemId, recipientId, draft: ScriptTransactionDraft) {
      if (recipientId !== actorId) unsupported('recipient is outside the reviewed starting PC profile')
      const incoming = ownership.itemView(itemId, draft)
      if (
        !incoming ||
        incoming.destroyed ||
        incoming.entity.base.type !== 'Gold' ||
        incoming.entity.base.prototype !== 9076
      )
        unsupported('incoming object is not reviewed Gold')
      const entries = () => ownership.ownedEntries(actorId, draft)
      const view = (id: string) => ownership.itemView(id, draft) ?? unsupported('candidate item is missing')
      return {
        itemId,
        itemType: 'Gold',
        holderType: 'Pc',
        keyRingPresent: () => unsupported('Gold does not use key-ring insertion'),
        readCurrentWeight: () => entries().reduce((total, entry) => total + weight(view(entry.id).entity), 0),
        readIncomingWeight: () => 0,
        readCarryCapacity: () => {
          const capacity = carryCapacity()
          if (!Number.isInteger(capacity) || capacity === null || capacity < 1 || capacity > 0x7fffffff)
            return unsupported('effective carry capacity is unavailable')
          return capacity
        },
        readMagicTechComplexity: () => 0,
        readBackgroundId: () => unsupported('ordinary Gold does not read Technophobia'),
        findMatchingStack: () =>
          entries().find(
            entry =>
              entry.id !== itemId &&
              view(entry.id).entity.base.type === 'Gold' &&
              view(entry.id).entity.base.prototype === 9076,
          )?.id ?? null,
        readEntries: () =>
          entries().map(entry => ({
            id: entry.id,
            inventoryLocation: view(entry.id).invLocation,
            footprint: () => shape(view(entry.id).entity),
          })),
        readIncomingFootprint: () => templates.gold.footprint,
      }
    },
    stageNpcCheckWield: () => unsupported('NPC inventory maintenance is outside this starting PC profile'),
  }
}
