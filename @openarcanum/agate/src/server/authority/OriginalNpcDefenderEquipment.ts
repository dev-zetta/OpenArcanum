// SPDX-License-Identifier: GPL-3.0-or-later
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import type { AuthorityOriginalSourceAttackReadScope } from './AuthorityOriginalSourceAttackInputs'
import type { OriginalNpcRecoveryQueryBindings } from './OriginalNpcRecoveryQueries'
import { assertOriginalNpcEquipmentContent, readOriginalNpcEquipmentItem } from './OriginalNpcEquipmentContent'
import { assertInventoryOwnershipBindings, readInventoryNativePlanningHeld } from './InventoryOwnership'
import {
  createAuthorityRawPlanningData,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import {
  captureOriginalNpcEquipmentFacts,
  originalNpcEquipmentSlot,
  originalNpcEquipmentNonweaponScore,
  originalNpcEquipmentEligibility,
} from './OriginalNpcEquipmentFacts'
import {
  maintainOriginalNpcEquipment,
  selectOriginalNpcEquipmentSlot,
  type NativeEquipmentHandle,
  type NativeEquipmentSlot,
  type OriginalNpcEquipmentSelectionHost,
} from './OriginalNpcEquipmentSelection'
import { originalAttackAmmoType, originalAttackWeaponSkill } from '../combat/OriginalAttackItem'
import { originalWeaponDamageRange } from '../combat/OriginalWeaponDamage'
import { originalItemAdjustedMagicValue } from '../combat/OriginalArmorClass'
import { originalWeaponRange } from '../combat/OriginalWeaponRange'
import { readAuthorityResourceSourceCombatSkillTerms } from './AuthorityResources'
import {
  originalSourceCombatSkillFacts,
  originalNpcCombatSkillChance,
  readOriginalCombatSkillId,
} from '../combat/OriginalSourceCombatSkill'
import { originalCurrentAidAnimationChange } from '../../shared/entity/OriginalCurrentAid'
import { originalItemCombatWeapon, withOriginalCombatShield } from '../combat/OriginalCombatMode'
import type AuthorityAmmo from './AuthorityAmmo'
import type { OriginalSourceAttackMotionContent } from './OriginalSourceAttackMotionContent'
import type { OriginalItemSpellContent } from './OriginalItemSpellContent'

/** Describes one actual combat NPC's read owners. It grants no item
 * transfer, ART, Script attachment or movement/agenda equipment capability. */
export interface OriginalNpcDefenderEquipmentBindings extends OriginalNpcRecoveryQueryBindings {
  readonly references: AuthorityRuntimeReferences
}
export interface OriginalNpcNativeEquipmentBindings extends OriginalNpcRecoveryQueryBindings {
  readonly ammunition: AuthorityAmmo
  readonly motionContent: OriginalSourceAttackMotionContent
  readonly itemSpellContent: OriginalItemSpellContent
}
export interface OriginalNpcDefenderEquipmentPorts {
  assertCurrent(): void
  readonly read: Pick<AuthorityOriginalSourceAttackReadScope, 'intField' | 'intArrayField' | 'location'>
  unsupported(operation: string): never
  /** Each optional operation needs this actor's genuine owner. Reached missing
   * operations fault; absence never substitutes a score or an asset success. */
  ammoQuantity?(type: number): number
  artValidity?(aid: number): number
  aptitude?(): number
  damageBonus?(): number
  meleeDamagePercent?(): number
  effectiveItemWeight?(item: ItemEntity): number
  technicalSkillLevel?(skill: number): number
  technicalSkillChance?(skill: number, target: AuthorityEntity | null): number
}
export interface OriginalNpcDefenderEquipmentObservation {
  readonly kind: 'all' | 'weapon'
  readonly slots: readonly NativeEquipmentSlot[]
  readonly inventoryCounts: readonly number[]
  readonly targetDistanceReads: number
  readonly emptyWeaponRemovals: number
  readonly ammunition: readonly Readonly<{ type: number; quantity: number }>[]
  readonly damageRanges: readonly Readonly<{ itemId: string; channel: number; minimum: number; maximum: number }>[]
  readonly skills: readonly Readonly<{ skill: number; level: number; chance: number }>[]
  readonly ranges: readonly Readonly<{ itemId: string; range: number }>[]
}
const apply = Reflect.apply,
  assertDraft = ScriptEngine.prototype.assertDraft,
  capture = Manager.prototype.captureEntityAllocation,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error('Original defender equipment: ' + detail), {
      code: 'UNSUPPORTED_ORIGINAL_NPC_EQUIPMENT',
    })
}

/** Run the same nine-slot/weapon selector as ordinary NPCs, using this
 * defender's canonical same-draft held list and current Source input lease.
 * Empty removal and equal-item equip follow their native early returns.
 * Reached writes still need the defender's own effect owners; this adapter
 * never borrows the separately enrolled movement/agenda equipment service. */
export function maintainOriginalNpcDefenderEquipment(
  b: OriginalNpcDefenderEquipmentBindings,
  draft: ScriptTransactionDraft,
  kind: 'all' | 'weapon',
  target: AuthorityEntity | null,
  ports: OriginalNpcDefenderEquipmentPorts,
): OriginalNpcDefenderEquipmentObservation {
  apply(assertDraft, b.scripts, [draft])
  return draft.guard(() => {
    check(kind === 'all' || kind === 'weapon', 'actual sweep kind required')
    const raw = createAuthorityRawPlanningData(),
      leases: EntityAllocationLease[] = [],
      slots: NativeEquipmentSlot[] = [],
      counts: number[] = []
    let distances = 0,
      emptyRemovals = 0
    const ammunition: { type: number; quantity: number }[] = [],
      damageRanges: { itemId: string; channel: number; minimum: number; maximum: number }[] = [],
      skills: { skill: number; level: number; chance: number }[] = [],
      ranges: { itemId: string; range: number }[] = []
    const close = () => {
        assertAuthorityRawPlanningData(raw)
        for (const lease of leases) check(lease.isCurrent(), 'actual equipment allocation expired')
        assertAuthorityRawPlanningData(raw)
      },
      provider = <T>(body: () => T): T => {
        close()
        let value: T | undefined,
          failed = false,
          fault: unknown
        try {
          value = body()
        } catch (error) {
          failed = true
          fault = error
        }
        try {
          close()
        } catch (error) {
          if (failed) throw new AggregateError([fault, error], 'Defender equipment provider and physical close failed')
          throw error
        }
        if (failed) throw fault
        return value as T
      },
      live = () => {
        ports.assertCurrent()
        apply(assertDraft, b.scripts, [draft])
        assertInventoryOwnershipBindings(b.ownership, b.map, b.player)
        assertOriginalNpcEquipmentContent(b.metadata, {
          sources: b.sources,
          manager: b.manager,
          map: b.map,
          actor: b.actor,
        })
        close()
      },
      held = () => {
        provider(live)
        const value = readInventoryNativePlanningHeld(b.ownership, raw, b.actor, draft)
        close()
        return value
      },
      handle = (actor: AuthorityEntity): NativeEquipmentHandle => {
        provider(live)
        const h = provider(() => apply(handleFor, b.references, [actor])) as NativeEquipmentHandle | null
        check(h, 'current equipment Reference required')
        const row = provider(() => apply(resolve, b.references, [h])) as ReturnType<
          AuthorityRuntimeReferences['resolve']
        >
        check(row?.entity === actor, 'equipment Reference allocation changed')
        return h
      },
      requireActor = (who: NativeEquipmentHandle) => {
        const actual = handle(b.actor)
        check(who.low === actual.low && who.high === actual.high, 'actual defender equipment actor required')
      },
      item = (h: NativeEquipmentHandle): ItemEntity => {
        provider(live)
        const row = provider(() => apply(resolve, b.references, [h])) as ReturnType<
            AuthorityRuntimeReferences['resolve']
          >,
          entity = row?.entity as ItemEntity | undefined
        check(entity, 'actual held equipment Reference required')
        check(
          held().items.some(row => row.entity === entity),
          'equipment item left its same-draft holder',
        )
        check(
          provider(() => readOriginalNpcEquipmentItem(b.metadata, entity)),
          'equipment item requires its own captured Source',
        )
        return entity
      },
      field = (actor: AuthorityEntity, id: number) =>
        provider(() => {
          live()
          return ports.read.intField(actor, id)
        }),
      facts = (actor: ItemEntity) =>
        captureOriginalNpcEquipmentFacts({
          typeId: field(actor, 0x14f),
          currentAid: field(actor, 1) >>> 0,
          inventoryAid: field(actor, 0x5d) >>> 0,
          itemFlags: field(actor, 0x57) >>> 0,
          genericFlags: field(actor, 0x14f) === 14 ? field(actor, 0xd3) >>> 0 : 0,
          complexity: field(actor, 0x60),
          worth: field(actor, 0x5b),
        }),
      missing = (name: string): never => {
        provider(live)
        return ports.unsupported(name)
      },
      slotItem = (slot: NativeEquipmentSlot) => {
        const rows = held().items.filter(row => row.invLocation === slot)
        check(rows.length <= 1, 'duplicate native worn slot')
        return rows[0]?.entity ?? null
      },
      operation = <T>(body: (() => T) | undefined, name: string): T => (body ? provider(body) : missing(name)),
      magic = (actor: ItemEntity, value: number) =>
        originalItemAdjustedMagicValue(
          {
            complexity: () => field(actor, 0x60),
            wearerType: () => field(b.actor, 0x14f),
            aptitude: () => operation(ports.aptitude, '4B0490 equipment aptitude'),
          },
          value,
        ),
      combatAid = () => {
        const weapon = slotItem(1004),
          kind = weapon ? originalItemCombatWeapon(field(weapon, 0x5f)) : 1,
          shield = slotItem(1005),
          current = originalCurrentAidAnimationChange(field(b.actor, 1) >>> 0, 20).aid,
          type = current >>> 28,
          candidate =
            type === 2 || type === 12 || type === 13 ? ((current & 0xfffffff0) | (kind > 14 ? 0 : kind)) >>> 0 : current
        return withOriginalCombatShield(candidate, shield && field(shield, 0x14f) === 7 ? 1 : 0)
      },
      skill = (category: number) => {
        check(category >= 0 && category <= 3, 'actual combat equipment skill0..3 required')
        const selected = readOriginalCombatSkillId(category),
          terms = provider(() => readAuthorityResourceSourceCombatSkillTerms(b.resources, b.actor, selected, draft))
        check(
          provider(() => ports.read.intArrayField(b.actor, 0xdd, selected)) === terms.packed,
          'current equipment skill Source word differs',
        )
        return originalSourceCombatSkillFacts(terms, selected === 2 && (field(b.actor, 0xda) & 0x2000800c) !== 0)
      },
      eligible = (actor: ItemEntity, slot: NativeEquipmentSlot) =>
        originalNpcEquipmentEligibility(
          {
            actorSpellFlags: () => field(b.actor, 0x14) >>> 0,
            itemComplexity: () => field(actor, 0x60),
            actorComplexityCode: () => (field(b.actor, 0x14f) === 15 ? field(b.actor, 0x101) : 0),
            itemCurrentAid: () => field(actor, 1) >>> 0,
            itemSlot: () => originalNpcEquipmentSlot(facts(actor)),
            itemType: () => field(actor, 0x14f),
            itemArmorFlags: () => field(actor, 0x96) >>> 0,
            actorRace: () => provider(() => ports.read.intArrayField(b.actor, 0xdc, 27)),
            actorGender: () => provider(() => ports.read.intArrayField(b.actor, 0xdc, 26)),
            actorCurrentAid: () => field(b.actor, 1) >>> 0,
            itemUseAidFragment: () => field(actor, 0x5f) >>> 0,
            artValidity: aid =>
              operation(
                ports.artValidity ? () => ports.artValidity!(aid) : undefined,
                '502220 defender equipment ART validation',
              ),
            itemWeaponFlags: () => field(actor, 0x70) >>> 0,
            actorCritterFlags: () => field(b.actor, 0xda) >>> 0,
            hasWornShield: () => slotItem(1005) !== null,
            wornWeaponFlags: () => {
              const weapon = slotItem(1004)
              return weapon ? field(weapon, 0x70) >>> 0 : null
            },
            actorCombatAid: combatAid,
          },
          slot,
        )
    try {
      live()
      leases.push(provider(() => apply(capture, b.manager, [b.actor])) as EntityAllocationLease)
      const actor = handle(b.actor),
        targetHandle = target === null ? null : handle(target)
      const host: OriginalNpcEquipmentSelectionHost = {
        guard: body => draft.guard(body),
        inventoryCount: who => {
          requireActor(who)
          const count = held().inventoryIndex
          counts.push(count)
          return count
        },
        currentSlot: (who, slot) => {
          requireActor(who)
          slots.push(slot)
          const found = slotItem(slot)
          return found ? handle(found) : null
        },
        eligible: (h, slot, who) => {
          requireActor(who)
          return eligible(item(h), slot)
        },
        unequip: (who, slot) => {
          requireActor(who)
          if (slotItem(slot) !== null) return missing('464C80 defender occupied-slot removal')
          if (slot === 1004) emptyRemovals++
          return 1
        },
        inventoryItem: (who, index) => {
          requireActor(who)
          const row = held().items[index]
          check(row && row.slot === index, 'dense native held index required')
          return handle(row.entity)
        },
        inventoryLocation: h => {
          const actor = item(h),
            row = held().items.find(row => row.entity === actor)
          check(row, 'actual held item disappeared')
          return row.invLocation
        },
        nonweaponScore: h => originalNpcEquipmentNonweaponScore(facts(item(h))),
        weaponGateKind: h => {
          const who = item(h)
          return originalAttackAmmoType(
            { guard: body => draft.guard(body), intField: (_id, id) => field(who, id) },
            who.sourcePath,
          )
        },
        actorGateValue: (who, type) => {
          requireActor(who)
          const quantity = operation(
            ports.ammoQuantity ? () => ports.ammoQuantity!(type) : undefined,
            '465820 defender ammunition quantity',
          )
          ammunition.push(Object.freeze({ type, quantity }))
          return quantity
        },
        weaponGateMinimum: h => field(item(h), 0x7e),
        weaponCategory: h => {
          const who = item(h)
          return originalAttackWeaponSkill(
            { guard: body => draft.guard(body), intField: (_id, id) => field(who, id) },
            who.sourcePath,
          )
        },
        damageRange: (h, who, channel, category, zero) => {
          requireActor(who)
          const weapon = item(h),
            selected = (id: string) => {
              check(id === weapon.sourcePath, 'actual equipment weapon required')
              return weapon
            },
            value = originalWeaponDamageRange(
              {
                guard: body => draft.guard(body),
                intField: (id, key) => field(selected(id), key),
                intArrayField: (id, key, index) => provider(() => ports.read.intArrayField(selected(id), key, index)),
                damageBonus: () => operation(ports.damageBonus, '4B0490 equipment damage bonus'),
                meleeDamagePercent: () => operation(ports.meleeDamagePercent, '4C6510 equipment melee damage percent'),
                worn: () => missing('465F70 equipment natural gloves'),
                hasNaturalAttacks: () => missing('465F70 equipment natural attacks'),
                naturalAttackDamage: () => missing('465F70 equipment natural damage'),
                effectiveItemWeight: id =>
                  operation(
                    ports.effectiveItemWeight ? () => ports.effectiveItemWeight!(selected(id)) : undefined,
                    '461370 equipment effective weight',
                  ),
                adjustedMagicValue: (id, _actor, value) => magic(selected(id), value),
              },
              weapon.sourcePath,
              b.actor.sourcePath,
              channel,
              category,
              zero,
            )
          damageRanges.push(Object.freeze({ itemId: weapon.sourcePath, channel, ...value }))
          return Object.freeze({ first: value.minimum, second: value.maximum })
        },
        basicSkillAvailable: (who, category) => {
          requireActor(who)
          return skill(category).level
        },
        basicMultiplier: (who, category) => {
          requireActor(who)
          const facts = skill(category),
            chance = originalNpcCombatSkillChance(facts)
          skills.push(Object.freeze({ skill: category, level: facts.level, chance }))
          return chance
        },
        technicalSkillAvailable: (who, category) => {
          requireActor(who)
          return operation(
            ports.technicalSkillLevel ? () => ports.technicalSkillLevel!(category) : undefined,
            '4C65E0 equipment technical skill',
          )
        },
        technicalMultiplier: (who, category) => {
          requireActor(who)
          return operation(
            ports.technicalSkillChance ? () => ports.technicalSkillChance!(category, target) : undefined,
            '4C69F0 equipment technical chance',
          )
        },
        weaponRange: (h, who) => {
          requireActor(who)
          const weapon = item(h),
            range = originalWeaponRange({
              objectType: () => field(weapon, 0x14f),
              field: key => field(weapon, key),
              complexity: () => field(weapon, 0x60),
              wearerType: () => field(b.actor, 0x14f),
              aptitude: () => operation(ports.aptitude, '4B0490 equipment range aptitude'),
            })
          ranges.push(Object.freeze({ itemId: weapon.sourcePath, range }))
          return range
        },
        targetDistance: (who, to) => {
          requireActor(who)
          check(
            target && targetHandle && to.low === targetHandle.low && to.high === targetHandle.high,
            'actual equipment focus required',
          )
          const value = provider(() => {
            live()
            const first = ports.read.location(b.actor),
              second = ports.read.location(target)
            return Math.max(Math.abs(first.low - second.low), Math.abs(first.high - second.high))
          })
          check(Number.isSafeInteger(value) && value >= 0 && value <= 0xffffffff, 'actual tile distance required')
          distances++
          return Object.freeze({ low: value, high: 0 })
        },
        equip: (h, slot) => {
          const actual = item(h)
          if (slotItem(slot) === actual) return 1
          return missing('464AE0 defender equipment insertion and effects')
        },
      }
      if (kind === 'all') maintainOriginalNpcEquipment(host, actor, targetHandle)
      else selectOriginalNpcEquipmentSlot(host, actor, 1004, targetHandle)
      provider(live)
      return Object.freeze({
        kind,
        slots: Object.freeze(slots),
        inventoryCounts: Object.freeze(counts),
        targetDistanceReads: distances,
        emptyWeaponRemovals: emptyRemovals,
        ammunition: Object.freeze(ammunition),
        damageRanges: Object.freeze(damageRanges),
        skills: Object.freeze(skills),
        ranges: Object.freeze(ranges),
      })
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  })
}
