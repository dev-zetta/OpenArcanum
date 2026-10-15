import type { PrivateItem, EquipmentSlot, EquipmentView, ActorAppearance } from './PrivateInventoryTypes'
import { EQUIPMENT_SLOTS, EQUIPMENT_LOCATIONS, isEquipmentSlot } from '../shared/equipment/Equipment'
import { calculateEncumbrance, type CarryingState } from '../shared/character/CarryWeight'
import { isRecord, isInteger } from './SessionTypes'

/** Owner-private weight admission does not confer equipment or item actions. */
function originalStartingArmorWeight(item: { weightProfile?: unknown; type?: unknown; prototypeId?: unknown; weight?: unknown; quantity?: unknown; canDrop?: unknown; equipSlots?: unknown; equippedSlot?: unknown }): boolean {
  return item.weightProfile === 'original-starting-armor-v1' && item.type === 'Armor' && [8069, 8130].includes(item.prototypeId as number) &&
    isInteger(item.weight) && item.weight >= 0 && item.weight <= 0x7fffffff && item.quantity === undefined && item.canDrop === undefined &&
    item.equipSlots === undefined && item.equippedSlot === undefined
}

export function privateItems(rows: unknown): PrivateItem[] {
  const ids = new Set<string>(), slots = new Set<number>()
  const invalid = () => new Error('Local server supplied invalid private inventory contents')
  if (!Array.isArray(rows) || rows.length > 1024) throw invalid()
  return rows.map((item: unknown): PrivateItem => {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id || item.id.length > 1024 || ids.has(item.id) ||
        !isInteger(item.slot) || item.slot < 0 || slots.has(item.slot) ||
        typeof item.label !== 'string' || !item.label || item.label.length > 128 ||
        typeof item.type !== 'string' || !item.type || item.type.length > 32 ||
        !isInteger(item.prototypeId) || item.prototypeId < 1 ||
        (item.quantity !== undefined && (!isInteger(item.quantity) || item.quantity < 1 || item.type === 'Gold' && item.quantity > 0x7fffffff)) ||
        (item.canDrop !== undefined && (item.canDrop !== true || item.type !== 'Generic')) ||
        (item.weight !== undefined && (!isInteger(item.weight) || item.weight < 0)) ||
        (item.weightProfile !== undefined && !originalStartingArmorWeight(item)) ||
        (item.equipSlots !== undefined && (!['Weapon', 'Armor'].includes(item.type) || !Array.isArray(item.equipSlots) ||
          !item.equipSlots.length || item.equipSlots.length > 9 || item.equipSlots.some(slot => !isEquipmentSlot(slot)) || new Set(item.equipSlots).size !== item.equipSlots.length)) ||
        (item.equippedSlot !== undefined && (!isEquipmentSlot(item.equippedSlot) || !Array.isArray(item.equipSlots) || !item.equipSlots.includes(item.equippedSlot)))) throw invalid()
    ids.add(item.id); slots.add(item.slot)
    const { id, slot, label, type, prototypeId, quantity, canDrop, weight, weightProfile, equipSlots, equippedSlot } = item
    return { id, slot, label, type, prototypeId, ...(quantity === undefined ? {} : { quantity }),
      ...(canDrop === true ? { canDrop: true } : {}), ...(weight === undefined ? {} : { weight }),
      ...(weightProfile === undefined ? {} : { weightProfile: weightProfile as PrivateItem['weightProfile'] }),
      ...(equipSlots === undefined ? {} : { equipSlots: [...equipSlots as EquipmentSlot[]] }),
      ...(equippedSlot === undefined ? {} : { equippedSlot: equippedSlot as PrivateItem['equippedSlot'] }) }
  })
}

/** Only owner-private acknowledgements can supply carrying metadata. */
export function readCarryingState(value: unknown, items: readonly PrivateItem[]): CarryingState {
  const invalid = () => new Error('Local server supplied invalid carrying metadata')
  if (value === undefined) {
    if (items.some(item => item.weight !== undefined)) throw invalid()
    return { supported: false }
  }
  if (!isRecord(value) || typeof value.supported !== 'boolean') throw invalid()
  if (!value.supported) {
    if (Object.keys(value).length !== 1 || items.some(item => item.weight !== undefined)) throw invalid()
    return { supported: false }
  }
  if (Object.keys(value).length !== 4 || !['supported', 'weight', 'capacity', 'encumbrance'].every(key => Object.hasOwn(value, key)) ||
      !isInteger(value.weight) || value.weight < 0 || !isInteger(value.capacity) || value.capacity < 1 ||
      items.some(item => item.weight === undefined || item.weightProfile !== undefined && !originalStartingArmorWeight(item) || (item.type === 'Gold' ?
        item.prototypeId !== 9076 || item.weight !== 0 || !isInteger(item.quantity) || item.quantity < 1 || item.quantity > 0x7fffffff :
        !(['Generic', 'Key'].includes(item.type) || ['Weapon', 'Armor'].includes(item.type) && !!item.equipSlots?.length || originalStartingArmorWeight(item)) || item.quantity !== undefined))) throw invalid()
  const total = items.reduce((sum, item) => sum + item.weight!, 0)
  if (!Number.isSafeInteger(total) || total !== value.weight ||
      calculateEncumbrance(value.weight, value.capacity) !== value.encumbrance) throw invalid()
  return { supported: true, weight: value.weight, capacity: value.capacity,
    encumbrance: calculateEncumbrance(value.weight, value.capacity) }
}

const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> => isRecord(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const nonnegative = (value: unknown): value is number => isInteger(value) && value >= 0
/** The entire equipment view is owner-private and reciprocal with inventory.
 * Named slots retain their fixed original numeric identities. */
export function readEquipmentView(value: unknown, items: readonly PrivateItem[]): EquipmentView | undefined {
  const invalid = () => new Error('Local server supplied invalid private equipment')
  if (value === undefined) {
    if (items.some(item => item.equippedSlot !== undefined)) throw invalid()
    return undefined
  }
  if (exact(value, ['supported']) && value.supported === false) {
    if (items.some(item => item.equippedSlot !== undefined)) throw invalid()
    return { supported: false }
  }
  if (!isRecord(value) || !exact(value, ['supported', 'combatMode', 'slots', 'armorClass', ...(value.weapon === undefined ? [] : ['weapon'])]) ||
      value.supported !== true || typeof value.combatMode !== 'boolean' || !nonnegative(value.armorClass) || value.armorClass > 95 ||
      !Array.isArray(value.slots) || value.slots.length !== EQUIPMENT_SLOTS.length) throw invalid()
  const seen = new Set<string>(), worn = new Set<string>()
  const slots = value.slots.map(row => {
    if (!exact(row, ['slot', 'location', 'itemId']) || !isEquipmentSlot(row.slot) || seen.has(row.slot) ||
        row.location !== EQUIPMENT_LOCATIONS[row.slot] || (row.itemId !== null && (typeof row.itemId !== 'string' || !row.itemId || worn.has(row.itemId)))) throw invalid()
    seen.add(row.slot)
    if (row.itemId !== null) {
      const item = items.find(item => item.id === row.itemId)
      if (!item || item.equippedSlot !== row.slot || !item.equipSlots?.includes(row.slot)) throw invalid()
      worn.add(row.itemId)
    }
    return { slot: row.slot, location: row.location, itemId: row.itemId }
  })
  if (items.some(item => item.equippedSlot !== undefined && !worn.has(item.id))) throw invalid()
  const weaponSlot = slots.find(row => row.slot === 'weapon')!
  if ((value.weapon !== undefined) !== (weaponSlot.itemId !== null)) throw invalid()
  if (value.weapon !== undefined) {
    const weapon = value.weapon
    const keys = ['itemId', 'subtype', 'minStrength', 'effectiveMinStrength', 'effectiveStrength', 'strengthPenalty', 'twoHanded', 'fixedHandedness', 'damage', 'fatigue', 'speedFactor']
    const pair = (input: unknown) => Array.isArray(input) && input.length === 2 && input.every(value => nonnegative(value) && value <= 10000) && input[0] <= input[1]
    if (!exact(weapon, keys) || weapon.itemId !== weaponSlot.itemId || typeof weapon.subtype !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(weapon.subtype) ||
        !nonnegative(weapon.minStrength) || weapon.minStrength > 100 || !isInteger(weapon.effectiveMinStrength) || weapon.effectiveMinStrength < -2 || weapon.effectiveMinStrength > 104 ||
        !isInteger(weapon.effectiveStrength) || weapon.effectiveStrength < 1 || weapon.effectiveStrength > 26 ||
        !nonnegative(weapon.strengthPenalty) || weapon.strengthPenalty !== 5 * Math.max(0, weapon.effectiveMinStrength - weapon.effectiveStrength) ||
        typeof weapon.twoHanded !== 'boolean' || typeof weapon.fixedHandedness !== 'boolean' || !pair(weapon.damage) || !pair(weapon.fatigue) ||
        !isInteger(weapon.speedFactor) || weapon.speedFactor < 1 || weapon.speedFactor > 1000) throw invalid()
  }
  return structuredClone({ ...value, slots }) as unknown as EquipmentView
}

/** Public appearance contains only reviewed render selectors, never item IDs. */
export function readActorAppearance(value: unknown): ActorAppearance | undefined {
  if (value === undefined) return undefined
  const body = isRecord(value) && Object.hasOwn(value, 'body')
  if (!exact(value, ['armor', 'variant', 'weapon', 'shield', ...(body ? ['body', 'gender', 'artIdentityVersion'] : [])]) || typeof value.armor !== 'string' ||
      !['Underwear', 'Villager', 'Leather', 'ChainMail', 'PlateMail', 'Robe', 'PlateClassic', 'Barbarian', 'CityDweller', 'Coat'].includes(value.armor) ||
      !isInteger(value.variant) || value.variant < 0 || value.variant > 3 || typeof value.weapon !== 'string' ||
      !['Unarmed', 'Default', 'Dagger', 'Sword', 'Axe', 'Mace', 'Pistol', 'Longsword', 'Bow', 'TechGun', 'Staff'].includes(value.weapon) ||
      typeof value.shield !== 'string' || !['None', 'Shield'].includes(value.shield) || body && (typeof value.body !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value.body) || !['Male', 'Female'].includes(String(value.gender)) || value.artIdentityVersion !== 1)) throw new Error('Local server supplied invalid actor appearance')
  return { armor: value.armor, variant: value.variant, weapon: value.weapon, shield: value.shield as ActorAppearance['shield'], ...(body ? { body: value.body as string, gender: value.gender as 'Male' | 'Female', artIdentityVersion: 1 as const } : {}) }
}
