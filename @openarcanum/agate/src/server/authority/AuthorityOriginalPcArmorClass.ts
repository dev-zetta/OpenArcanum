// SPDX-License-Identifier: GPL-3.0-or-later
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import { registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import InventoryOwnership, {
  assertInventoryOwnershipBindings,
  readInventoryOwnershipSourcePcDamageWearFingerprint,
} from './InventoryOwnership'
import type AuthorityResources from './AuthorityResources'
import { readAuthorityResourceSourcePcArmorClass, assertAuthorityResourceSourceMetadata } from './AuthorityResources'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import {
  originalCritterArmorClass,
  originalArmorClassStat,
  originalItemAdjustedMagicValue,
} from '../combat/OriginalArmorClass'
import { foldOriginalResourceEffects } from '../../shared/character/OriginalCritterResources'
import type { ActorEntity, AuthorityEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'
interface Options {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly engine: ScriptEngine
  readonly resources: AuthorityResources
  readonly ownership: InventoryOwnership
}
interface WearImage {
  ownerId: string
  inventoryIndex: number
  items: {
    id: string
    slot: number
    entityId: string
    sourcePath: string
    recordIdentity: string
    parent: string | null
    invLocation: number
    destroyed: boolean
    projectedInventory: boolean
    sameOwnerMap: boolean
    sameOwnerManager: boolean
  }[]
}
export interface OriginalPcArmorClassReading {
  readonly value: number
  readonly base: number
  readonly foldedBase: number
  readonly derivedAdjustment: number
  readonly worn: readonly Readonly<{
    slot: number
    id: string
    armor: boolean
    ordinary?: number
    magic?: number
    adjusted?: number
  }>[]
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  assertDraft = ScriptEngine.prototype.assertDraft,
  validateOwnership = InventoryOwnership.prototype.validateCurrent,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  captureAllocation = Manager.prototype.captureEntityAllocation,
  wearFingerprint = readInventoryOwnershipSourcePcDamageWearFingerprint,
  readSource = readAuthorityResourceSourcePcArmorClass,
  parse = JSON.parse
function fail(detail: string): never {
  throw Object.assign(new Error('Original Source PC armor class: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_PC_ARMOR_CLASS',
  })
}
function check(ok: unknown, detail: string): asserts ok {
  if (!ok) fail(detail)
}
function integer(n: unknown): number {
  check(
    typeof n === 'number' && Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff,
    'native signed32 field required',
  )
  return n
}
/** Read-only source/equipment join. The caller authenticates its World/Input/
 * Native tuple before entering; these defining Resource/Ownership owners then
 * authenticate their own PC/draft independently. No wear or stat write grant. */
export function readAuthorityOriginalPcArmorClass(
  o: Options,
  draft: ScriptTransactionDraft,
  readAptitude: () => number,
): OriginalPcArmorClassReading {
  apply(assertDraft, o.engine, [draft])
  const actor = o.player as ActorEntity // Actual PC metadata is authenticated below before suppliers.
  return draft.guard(() => {
    const raw = createAuthorityRawPlanningData(),
      leases: EntityAllocationLease[] = [],
      held = new Map<string, ItemEntity>(),
      worn: { slot: number; id: string; armor: boolean; ordinary?: number; magic?: number; adjusted?: number }[] = [],
      own = (v: unknown, k: PropertyKey) => readAuthorityRawPlanningOwn(raw, v, k),
      field = (v: unknown, k: PropertyKey) => readAuthorityRawPlanningField(raw, v, k)
    let image: string | undefined,
      base: number | undefined,
      foldedBase: number | undefined,
      derivedAdjustment: number | undefined
    const close = () => {
        assertAuthorityRawPlanningData(raw)
        for (let i = 0; i < leases.length; i++) check(leases[i]!.isCurrent(), 'selected item allocation expired')
        if (image !== undefined)
          check(wearFingerprint(o.ownership, actor, draft) === image, 'current wear changed across a supplier')
        assertAuthorityRawPlanningData(raw)
      },
      provider = <T>(body: () => T): T => {
        close()
        let result: T | undefined,
          failed = false,
          fault: unknown
        try {
          result = body()
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          close()
        } catch (error) {
          if (failed) throw new AggregateError([fault, error], 'PC armor supplier and independent DATA close failed')
          throw error
        }
        if (failed) throw fault
        return result as T
      }
    try {
      check(
        own(o.player, 'manager') === o.manager &&
          own(o.player, 'map') === o.map &&
          own(o.player, 'id') === '0' &&
          own(o.player, 'sourcePath') === '16086.json',
        'actual selected Source PC allocation required',
      )
      const registry = own(o.manager, 'entities') as Manager['entities'],
        playerBase = own(o.player, 'base')
      check(
        registryMapGet(registry, '0') === o.player && field(playerBase, 'type') === 'Pc',
        'actual PC registry/type required',
      )
      for (const key of ['critter', 'pc', 'prototype', 'components']) own(o.player, key)
      assertInventoryOwnershipBindings(o.ownership, o.map, actor)
      assertAuthorityResourceSourceMetadata(o.resources, o.map, '0', o.player, 'original-pc64')
      provider(() => apply(validateOwnership, o.ownership, []))
      // Detached scalar image closes later suppliers; it is never admission.
      image = wearFingerprint(o.ownership, actor, draft)
      const expected = parse(image) as WearImage,
        owner = provider(
          () =>
            apply(ownerView, o.ownership, [o.player.id, draft]) as ReturnType<InventoryOwnership['inventoryOwnerView']>,
        )
      check(
        owner.entity === o.player &&
          expected.ownerId === o.player.sourcePath &&
          owner.inventoryIndex === owner.entries.length &&
          owner.inventoryIndex === expected.inventoryIndex &&
          expected.items.length === owner.entries.length &&
          owner.entries.length <= 1024,
        'complete genuine PC inventory required',
      )
      const slots = new Set<number>(),
        ids = new Set<string>(),
        wear = new Map<number, string>()
      for (let i = 0; i < owner.entries.length; i++) {
        const entry = owner.entries[i]!,
          row = expected.items[i]!
        check(
          typeof entry.id === 'string' &&
            !ids.has(entry.id) &&
            Number.isInteger(entry.slot) &&
            entry.slot >= 0 &&
            entry.slot < owner.entries.length &&
            !slots.has(entry.slot) &&
            entry.id === row.id &&
            entry.slot === row.slot,
          'exact unique native inventory entries required',
        )
        ids.add(entry.id)
        slots.add(entry.slot)
        const view = provider(
          () => apply(itemView, o.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>,
        )
        check(
          view &&
            !view.destroyed &&
            view.projectedInventory &&
            view.parent === o.player.sourcePath &&
            view.parent === row.parent &&
            view.invLocation === row.invLocation &&
            !row.destroyed &&
            row.projectedInventory &&
            row.sameOwnerMap &&
            row.sameOwnerManager,
          'reciprocal current PC item ownership required',
        )
        const entity = view.entity as ItemEntity,
          entityId = own(entity, 'id'),
          sourcePath = own(entity, 'sourcePath')
        check(
          entityId === row.entityId &&
            sourcePath === entry.id &&
            sourcePath === row.sourcePath &&
            own(entity, 'manager') === o.manager &&
            own(entity, 'map') === o.map &&
            registryMapGet(registry, entityId as string) === entity,
          'actual selected inventory allocation required',
        )
        const entityBase = own(entity, 'base'),
          item = own(entity, 'item')
        field(entityBase, 'type')
        field(entityBase, 'prototype')
        field(item, 'parent')
        field(item, 'invLocation')
        leases.push(
          provider(() => apply(captureAllocation, o.manager, [entity as unknown as Entity]) as EntityAllocationLease),
        )
        held.set(entry.id, entity)
        //4649C0 returns the first matching inventory entry for a worn slot.
        if (view.invLocation >= 1000 && view.invLocation <= 1008 && !wear.has(view.invLocation))
          wear.set(view.invLocation, entry.id)
      }
      const entity = (id: string) => {
          const value = held.get(id)
          check(value, 'actual current worn item required')
          return value
        },
        armor = (id: string) => {
          const value = own(entity(id), 'armor')
          check(value && typeof value === 'object', 'actual Armor component required')
          return value
        }
      const value = originalCritterArmorClass({
        guard: body => draft.guard(body),
        baseArmorClass: () => (base = provider(() => readSource(o.resources, o.player, draft)).base),
        worn: slot => {
          close()
          const id = wear.get(slot) ?? null
          if (id !== null) worn.push({ slot, id, armor: false })
          return id
        },
        objectType: id => {
          const type = field(own(entity(id), 'base'), 'type'),
            row = worn[worn.length - 1]!
          row.armor = type === 'Armor'
          return type === 'Armor' ? 7 : 0
        },
        armorAdjustment: id => {
          const value = integer(field(armor(id), 'armorClassAdjustment'))
          worn[worn.length - 1]!.ordinary = value
          return value
        },
        armorMagicAdjustment: id => {
          const value = integer(field(armor(id), 'magicArmorClassAdjustment'))
          worn[worn.length - 1]!.magic = value
          return value
        },
        adjustedMagicValue: (id, value) => {
          const adjusted = originalItemAdjustedMagicValue(
            {
              complexity: () => integer(field(own(entity(id), 'item'), 'magicTechComplexity')),
              wearerType: () => {
                check(field(playerBase, 'type') === 'Pc', 'PC armor wearer changed')
                return 15
              },
              aptitude: () => integer(provider(readAptitude)),
            },
            value,
          )
          worn[worn.length - 1]!.adjusted = adjusted
          return adjusted
        },
        foldArmorEffects: input =>
          (foldedBase = foldOriginalResourceEffects(
            input,
            10,
            provider(() => readSource(o.resources, o.player, draft)).effects,
          )),
        effectiveArmorAdjustment: () =>
          (derivedAdjustment = originalArmorClassStat(provider(() => readSource(o.resources, o.player, draft)))),
      })
      close()
      provider(() => apply(validateOwnership, o.ownership, []))
      check(
        base !== undefined && foldedBase !== undefined && derivedAdjustment !== undefined,
        'actual native armor calculation incomplete',
      )
      return freeze({ value, base, foldedBase, derivedAdjustment, worn: freeze(worn.map(row => freeze({ ...row }))) })
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  })
}
