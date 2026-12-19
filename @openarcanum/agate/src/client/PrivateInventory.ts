import type {
  PrivateItem,
  EquipmentSlot,
  EquipmentView,
  ActorAppearance,
  PrivateItemUse,
  PrivateItemTransfer,
  ItemUseTarget,
  PrivateAmmunition,
} from './PrivateInventoryTypes'
import { EQUIPMENT_SLOTS, EQUIPMENT_LOCATIONS, isEquipmentSlot } from '../shared/equipment/Equipment'
import { calculateEncumbrance, type CarryingState } from '../shared/character/CarryWeight'
import { isRecord, isInteger } from './SessionTypes'
import { types } from 'node:util'
import type { NativeCombatMode } from '../shared/equipment/Equipment'
import type { PrivateExpertise } from './PrivateInventoryTypes'

export function readPrivateExpertise(value: unknown): PrivateExpertise | undefined {
  if (value === undefined) return undefined
  const row = useData(value, ['profile', 'values'], 'expertise'),
    values = row.values
  if (
    row.profile !== 'original-expertise-v1' ||
    !Array.isArray(values) ||
    types.isProxy(values) ||
    Object.getPrototypeOf(values) !== Array.prototype ||
    Object.getOwnPropertyDescriptor(values, 'length')?.value !== 8 ||
    Reflect.ownKeys(values).length !== 9
  )
    throw new Error('Local server supplied invalid private expertise')
  const copied: number[] = []
  for (let i = 0; i < 8; i++) {
    const d = Object.getOwnPropertyDescriptor(values, String(i))
    if (!d || !Object.hasOwn(d, 'value') || !isInteger(d.value) || d.value < -0x80000000 || d.value > 0x7fffffff)
      throw new Error('Local server supplied invalid private expertise value')
    copied.push(d.value)
  }
  return Object.freeze({ profile: 'original-expertise-v1', values: Object.freeze(copied) })
}

export function readNativeCombatMode(value: unknown): NativeCombatMode | undefined {
  if (value === undefined) return undefined
  const row = useData(value, ['enabled'], 'combat-mode')
  if (typeof row.enabled !== 'boolean') throw new Error('Local server supplied invalid private combat-mode capability')
  return Object.freeze({ enabled: row.enabled })
}

function useData(
  value: unknown,
  keys: readonly string[],
  capability = 'item-use',
  optional: readonly string[] = [],
): Record<string, unknown> {
  if (
    !isRecord(value) ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    !keys.every(key => Object.hasOwn(value, key)) ||
    Reflect.ownKeys(value).some(key => typeof key !== 'string' || (!keys.includes(key) && !optional.includes(key)))
  ) {
    throw new Error(`Local server supplied invalid private ${capability} capability`)
  }
  const row: Record<string, unknown> = {}
  for (const key of Reflect.ownKeys(value) as string[]) {
    const field = Object.getOwnPropertyDescriptor(value, key)!
    if (!Object.hasOwn(field, 'value'))
      throw new Error(`Local server supplied invalid private ${capability} capability`)
    row[key] = field.value
  }
  return row
}
function privateItemUse(value: unknown): PrivateItemUse {
  const row = useData(value, ['profile'], 'item-use', ['targetIds'])
  if (row.profile === 'original-potion-use-v1' && !Object.hasOwn(row, 'targetIds'))
    return Object.freeze({ profile: 'original-potion-use-v1' })
  if (
    (row.profile !== 'original-item-spell-use-v1' &&
      row.profile !== 'original-newspaper-use-v1' &&
      row.profile !== 'original-written-use-v1' &&
      row.profile !== 'original-manual-use-v1' &&
      row.profile !== 'original-schematic-use-v1') ||
    !Object.hasOwn(row, 'targetIds') ||
    types.isProxy(row.targetIds) ||
    !Array.isArray(row.targetIds) ||
    Object.getPrototypeOf(row.targetIds) !== Array.prototype ||
    row.targetIds.length > 1024 ||
    Reflect.ownKeys(row.targetIds).length !== row.targetIds.length + 1
  )
    throw new Error('Local server supplied unsupported private item-use capability')
  const ids = new Set<string>(),
    targetIds: string[] = []
  for (let index = 0; index < row.targetIds.length; index++) {
    const field = Object.getOwnPropertyDescriptor(row.targetIds, String(index))
    if (
      !field ||
      !Object.hasOwn(field, 'value') ||
      typeof field.value !== 'string' ||
      !field.value ||
      field.value.length > 1024 ||
      /[\x00-\x1f\x7f]/.test(field.value) ||
      ids.has(field.value)
    )
      throw new Error('Local server supplied invalid private item-use target IDs')
    ids.add(field.value)
    targetIds.push(field.value)
  }
  if (
    row.profile === 'original-newspaper-use-v1' ||
    row.profile === 'original-written-use-v1' ||
    row.profile === 'original-manual-use-v1' ||
    row.profile === 'original-schematic-use-v1'
  ) {
    if (targetIds.length !== 1) throw new Error('Local server supplied invalid private newspaper target')
    return Object.freeze({ profile: row.profile, targetIds: Object.freeze([targetIds[0]!] as [string]) })
  }
  return Object.freeze({ profile: 'original-item-spell-use-v1', targetIds: Object.freeze(targetIds) })
}
function privateItemTransfer(value: unknown): PrivateItemTransfer {
  const { profile } = useData(value, ['profile'], 'item-transfer')
  if (
    profile !== 'original-potion-transfer-v1' &&
    profile !== 'original-gold-transfer-v1' &&
    profile !== 'original-item-transfer-v1'
  )
    throw new Error('Local server supplied unsupported private item-transfer capability')
  return Object.freeze({ profile })
}
/** Detached server-selected native batch manifest. Read only dense own DATA;
 * neither callbacks nor a malformed ACK may substitute or repeat a selection. */
export function readPrivateItemBatchIds(value: unknown): readonly string[] {
  const invalid = (): never => {
    throw new Error('Local server supplied an invalid native item batch')
  }
  if (!Array.isArray(value) || types.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype)
    return invalid()
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (!Number.isInteger(length) || length < 1 || length > 1024 || Reflect.ownKeys(value).length !== length + 1)
    return invalid()
  const ids: string[] = [],
    seen = new Set<string>()
  for (let index = 0; index < length; index++) {
    const field = Object.getOwnPropertyDescriptor(value, String(index))
    if (
      !field ||
      !Object.hasOwn(field, 'value') ||
      typeof field.value !== 'string' ||
      !field.value ||
      field.value.length > 1024 ||
      /[\x00-\x1f\x7f]/.test(field.value) ||
      seen.has(field.value)
    )
      return invalid()
    ids.push(field.value)
    seen.add(field.value)
  }
  return Object.freeze(ids)
}
function privateAmmunition(value: unknown): PrivateAmmunition {
  const row = useData(value, ['profile', 'type'], 'ammunition')
  if (row.profile !== 'original-ammunition-v1' || !isInteger(row.type) || row.type < 0 || row.type > 3)
    throw new Error('Local server supplied invalid private ammunition metadata')
  return Object.freeze({ profile: 'original-ammunition-v1', type: row.type as 0 | 1 | 2 | 3 })
}
function readOnlyAmmo(item: PrivateItem): boolean {
  return (
    item.type === 'Ammo' &&
    item.ammunition?.profile === 'original-ammunition-v1' &&
    isInteger(item.ammunition.type) &&
    item.ammunition.type >= 0 &&
    item.ammunition.type <= 3 &&
    isInteger(item.quantity) &&
    item.quantity >= 0 &&
    item.quantity <= 0x7fffffff &&
    item.canDrop === undefined &&
    item.use === undefined &&
    item.transfer === undefined &&
    item.weightProfile === undefined &&
    item.equipSlots === undefined &&
    item.equippedSlot === undefined
  )
}
/** Owner-private eligibility is authoritative. Full-health, unconscious and
 * dead targets are not filtered by a client-side health assumption. */
export function readItemUseTargets(
  value: unknown,
  items: readonly PrivateItem[],
): readonly ItemUseTarget[] | undefined {
  if (value === undefined) {
    if (items.some(item => item.use !== undefined)) throw new Error('Local server omitted private item-use targets')
    return undefined
  }
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > 1024 ||
    Reflect.ownKeys(value).length !== value.length + 1
  )
    throw new Error('Local server supplied invalid private item-use targets')
  const ids = new Set<string>(),
    targets: ItemUseTarget[] = []
  for (let index = 0; index < value.length; index++) {
    const field = Object.getOwnPropertyDescriptor(value, String(index))
    if (!field || !Object.hasOwn(field, 'value'))
      throw new Error('Local server supplied invalid private item-use targets')
    const row = useData(field.value, ['id', 'label'])
    if (
      typeof row.id !== 'string' ||
      !row.id ||
      row.id.length > 1024 ||
      /[\x00-\x1f\x7f]/.test(row.id) ||
      ids.has(row.id) ||
      typeof row.label !== 'string' ||
      !row.label.trim() ||
      row.label.length > 128 ||
      /[\x00]/.test(row.label)
    ) {
      throw new Error('Local server supplied invalid private item-use target')
    }
    ids.add(row.id)
    targets.push(Object.freeze({ id: row.id, label: row.label }))
  }
  if (
    items.some(
      item =>
        (item.use?.profile === 'original-item-spell-use-v1' ||
          item.use?.profile === 'original-newspaper-use-v1' ||
          item.use?.profile === 'original-written-use-v1' ||
          item.use?.profile === 'original-manual-use-v1' ||
          item.use?.profile === 'original-schematic-use-v1') &&
        item.use.targetIds.some(id => !ids.has(id)),
    )
  ) {
    throw new Error('Local server supplied unannounced private item-use target IDs')
  }
  return Object.freeze(targets)
}

/** Owner-private weight admission does not confer equipment or item actions. */
function originalStartingArmorWeight(item: {
  weightProfile?: unknown
  type?: unknown
  prototypeId?: unknown
  weight?: unknown
  quantity?: unknown
  canDrop?: unknown
  equipSlots?: unknown
  equippedSlot?: unknown
}): boolean {
  return (
    item.weightProfile === 'original-starting-armor-v1' &&
    item.type === 'Armor' &&
    [8069, 8130].includes(item.prototypeId as number) &&
    isInteger(item.weight) &&
    item.weight >= 0 &&
    item.weight <= 0x7fffffff &&
    item.quantity === undefined &&
    item.canDrop === undefined &&
    item.equipSlots === undefined &&
    item.equippedSlot === undefined
  )
}

export function privateItems(rows: unknown): PrivateItem[] {
  const ids = new Set<string>(),
    slots = new Set<number>()
  const invalid = () => new Error('Local server supplied invalid private inventory contents')
  if (!Array.isArray(rows) || rows.length > 1024) throw invalid()
  return rows.map((input: unknown): PrivateItem => {
    let item = input,
      ammunition: PrivateAmmunition | undefined
    if (isRecord(item) && !types.isProxy(item)) {
      const kind = Object.getOwnPropertyDescriptor(item, 'type')
      if ((kind && Object.hasOwn(kind, 'value') && kind.value === 'Ammo') || Object.hasOwn(item, 'ammunition')) {
        const ammoRow = useData(
          item,
          ['id', 'slot', 'label', 'type', 'prototypeId', 'quantity', 'ammunition'],
          'ammunition row',
          ['weight'],
        )
        if (ammoRow.type !== 'Ammo') throw invalid()
        ammunition = privateAmmunition(ammoRow.ammunition)
        item = ammoRow
      }
    }
    if (
      !isRecord(item) ||
      types.isProxy(item) ||
      typeof item.id !== 'string' ||
      !item.id ||
      item.id.length > 1024 ||
      ids.has(item.id) ||
      !isInteger(item.slot) ||
      item.slot < 0 ||
      slots.has(item.slot) ||
      typeof item.label !== 'string' ||
      !item.label ||
      item.label.length > 128 ||
      typeof item.type !== 'string' ||
      !item.type ||
      item.type.length > 32 ||
      !isInteger(item.prototypeId) ||
      item.prototypeId < 1 ||
      (item.quantity !== undefined &&
        (!isInteger(item.quantity) ||
          item.quantity < (item.type === 'Ammo' ? 0 : 1) ||
          ((item.type === 'Gold' || item.type === 'Ammo') && item.quantity > 0x7fffffff))) ||
      (item.type === 'Ammo' &&
        (ammunition === undefined ||
          !isInteger(item.quantity) ||
          item.quantity < 0 ||
          item.quantity > 0x7fffffff ||
          (item.weight !== undefined && (!isInteger(item.weight) || item.weight < 0 || item.weight > 0x7fffffff)))) ||
      (item.canDrop !== undefined &&
        (item.canDrop !== true ||
          !['Generic', 'Food', 'Gold', 'Written', 'Weapon'].includes(item.type as string) ||
          (item.type === 'Food' && item.quantity !== undefined) ||
          (item.type === 'Gold' &&
            (item.prototypeId !== 9076 ||
              !isInteger(item.quantity) ||
              item.quantity < 1 ||
              item.quantity > 0x7fffffff ||
              item.weight !== 0 ||
              item.use !== undefined ||
              item.equipSlots !== undefined ||
              item.equippedSlot !== undefined ||
              item.weightProfile !== undefined)))) ||
      (item.weight !== undefined && (!isInteger(item.weight) || item.weight < 0)) ||
      (item.weightProfile !== undefined && !originalStartingArmorWeight(item)) ||
      (item.equipSlots !== undefined &&
        (!['Weapon', 'Armor'].includes(item.type) ||
          !Array.isArray(item.equipSlots) ||
          !item.equipSlots.length ||
          item.equipSlots.length > 9 ||
          item.equipSlots.some(slot => !isEquipmentSlot(slot)) ||
          new Set(item.equipSlots).size !== item.equipSlots.length)) ||
      (item.equippedSlot !== undefined &&
        (!isEquipmentSlot(item.equippedSlot) ||
          !Array.isArray(item.equipSlots) ||
          !item.equipSlots.includes(item.equippedSlot)))
    )
      throw invalid()
    ids.add(item.id)
    slots.add(item.slot)
    let use: PrivateItemUse | undefined
    if (Object.hasOwn(item, 'use')) {
      const field = Object.getOwnPropertyDescriptor(item, 'use')!
      if (!Object.hasOwn(field, 'value')) throw invalid()
      use = privateItemUse(field.value)
      if (
        use.profile === 'original-item-spell-use-v1' &&
        (item.type !== 'Food' ||
          item.quantity !== undefined ||
          item.equipSlots !== undefined ||
          item.equippedSlot !== undefined ||
          item.weightProfile !== undefined)
      )
        throw invalid()
      if (
        (use.profile === 'original-newspaper-use-v1' ||
          use.profile === 'original-written-use-v1' ||
          use.profile === 'original-schematic-use-v1') &&
        (item.type !== 'Written' ||
          item.quantity !== undefined ||
          item.equipSlots !== undefined ||
          item.equippedSlot !== undefined ||
          item.weightProfile !== undefined)
      )
        throw invalid()
      if (
        use.profile === 'original-manual-use-v1' &&
        (item.type !== 'Generic' ||
          item.prototypeId < 15208 ||
          item.prototypeId > 15215 ||
          item.quantity !== undefined ||
          item.equipSlots !== undefined ||
          item.equippedSlot !== undefined ||
          item.weightProfile !== undefined)
      )
        throw invalid()
    } else if (item.use !== undefined) throw invalid()
    let transfer: PrivateItemTransfer | undefined
    const dagger =
      item.type === 'Weapon' &&
      item.prototypeId === 6049 &&
      item.use === undefined &&
      (item.equipSlots === undefined ||
        (Array.isArray(item.equipSlots) && item.equipSlots.length === 1 && item.equipSlots[0] === 'weapon'))
    if (Object.hasOwn(item, 'transfer')) {
      const field = Object.getOwnPropertyDescriptor(item, 'transfer')!
      if (!Object.hasOwn(field, 'value')) throw invalid()
      transfer = privateItemTransfer(field.value)
      if (
        transfer.profile === 'original-item-transfer-v1'
          ? item.quantity !== undefined ||
            item.weightProfile !== undefined ||
            (!dagger &&
              (!['Food', 'Generic', 'Written'].includes(item.type as string) ||
                item.equipSlots !== undefined ||
                item.equippedSlot !== undefined))
          : transfer.profile === 'original-potion-transfer-v1'
            ? item.type !== 'Food' ||
              item.quantity !== undefined ||
              item.equipSlots !== undefined ||
              item.equippedSlot !== undefined ||
              item.weightProfile !== undefined
            : item.type !== 'Gold' ||
              item.prototypeId !== 9076 ||
              !isInteger(item.quantity) ||
              item.quantity < 1 ||
              item.quantity > 0x7fffffff ||
              item.weight !== 0 ||
              item.use !== undefined ||
              item.equipSlots !== undefined ||
              item.equippedSlot !== undefined ||
              item.weightProfile !== undefined
      )
        throw invalid()
    } else if ('transfer' in item) throw invalid()
    if (
      (item.type === 'Written' || item.type === 'Weapon') &&
      item.canDrop !== undefined &&
      transfer?.profile !== 'original-item-transfer-v1'
    )
      throw invalid()
    const { id, slot, label, type, prototypeId, quantity, canDrop, weight, weightProfile, equipSlots, equippedSlot } =
      item
    return {
      id,
      slot,
      label,
      type,
      prototypeId,
      ...(quantity === undefined ? {} : { quantity }),
      ...(ammunition ? { ammunition } : {}),
      ...(canDrop === true ? { canDrop: true } : {}),
      ...(weight === undefined ? {} : { weight }),
      ...(weightProfile === undefined ? {} : { weightProfile: weightProfile as PrivateItem['weightProfile'] }),
      ...(equipSlots === undefined ? {} : { equipSlots: [...(equipSlots as EquipmentSlot[])] }),
      ...(equippedSlot === undefined ? {} : { equippedSlot: equippedSlot as PrivateItem['equippedSlot'] }),
      ...(use ? { use } : {}),
      ...(transfer ? { transfer } : {}),
    }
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
  if (
    Object.keys(value).length !== 4 ||
    !['supported', 'weight', 'capacity', 'encumbrance'].every(key => Object.hasOwn(value, key)) ||
    !isInteger(value.weight) ||
    value.weight < 0 ||
    !isInteger(value.capacity) ||
    value.capacity < 1 ||
    items.some(
      item =>
        item.weight === undefined ||
        (item.weightProfile !== undefined && !originalStartingArmorWeight(item)) ||
        (item.type === 'Gold'
          ? item.prototypeId !== 9076 ||
            item.weight !== 0 ||
            !isInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 0x7fffffff
          : item.type === 'Ammo'
            ? !readOnlyAmmo(item)
            : !(
                ['Generic', 'Key', 'Food'].includes(item.type) ||
                (item.type === 'Written' && item.transfer?.profile === 'original-item-transfer-v1') ||
                (['Weapon', 'Armor'].includes(item.type) && !!item.equipSlots?.length) ||
                originalStartingArmorWeight(item)
              ) || item.quantity !== undefined),
    )
  )
    throw invalid()
  const total = items.reduce((sum, item) => sum + item.weight!, 0)
  if (
    !Number.isSafeInteger(total) ||
    total !== value.weight ||
    calculateEncumbrance(value.weight, value.capacity) !== value.encumbrance
  )
    throw invalid()
  return {
    supported: true,
    weight: value.weight,
    capacity: value.capacity,
    encumbrance: calculateEncumbrance(value.weight, value.capacity),
  }
}

const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  isRecord(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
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
  if (
    !isRecord(value) ||
    !exact(value, [
      'supported',
      'combatMode',
      'slots',
      'armorClass',
      ...(value.weapon === undefined ? [] : ['weapon']),
    ]) ||
    value.supported !== true ||
    typeof value.combatMode !== 'boolean' ||
    !nonnegative(value.armorClass) ||
    value.armorClass > 95 ||
    !Array.isArray(value.slots) ||
    value.slots.length !== EQUIPMENT_SLOTS.length
  )
    throw invalid()
  const seen = new Set<string>(),
    worn = new Set<string>()
  const slots = value.slots.map(row => {
    if (
      !exact(row, ['slot', 'location', 'itemId']) ||
      !isEquipmentSlot(row.slot) ||
      seen.has(row.slot) ||
      row.location !== EQUIPMENT_LOCATIONS[row.slot] ||
      (row.itemId !== null && (typeof row.itemId !== 'string' || !row.itemId || worn.has(row.itemId)))
    )
      throw invalid()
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
    const keys = [
      'itemId',
      'subtype',
      'minStrength',
      'effectiveMinStrength',
      'effectiveStrength',
      'strengthPenalty',
      'twoHanded',
      'fixedHandedness',
      'damage',
      'fatigue',
      'speedFactor',
    ]
    const pair = (input: unknown) =>
      Array.isArray(input) &&
      input.length === 2 &&
      input.every(value => nonnegative(value) && value <= 10000) &&
      input[0] <= input[1]
    if (
      !exact(weapon, keys) ||
      weapon.itemId !== weaponSlot.itemId ||
      typeof weapon.subtype !== 'string' ||
      !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(weapon.subtype) ||
      !nonnegative(weapon.minStrength) ||
      weapon.minStrength > 100 ||
      !isInteger(weapon.effectiveMinStrength) ||
      weapon.effectiveMinStrength < -2 ||
      weapon.effectiveMinStrength > 104 ||
      !isInteger(weapon.effectiveStrength) ||
      weapon.effectiveStrength < 1 ||
      weapon.effectiveStrength > 26 ||
      !nonnegative(weapon.strengthPenalty) ||
      weapon.strengthPenalty !== 5 * Math.max(0, weapon.effectiveMinStrength - weapon.effectiveStrength) ||
      typeof weapon.twoHanded !== 'boolean' ||
      typeof weapon.fixedHandedness !== 'boolean' ||
      !pair(weapon.damage) ||
      !pair(weapon.fatigue) ||
      !isInteger(weapon.speedFactor) ||
      weapon.speedFactor < 1 ||
      weapon.speedFactor > 1000
    )
      throw invalid()
  }
  return structuredClone({ ...value, slots }) as unknown as EquipmentView
}

/** Public appearance contains only reviewed render selectors, never item IDs. */
export function readActorAppearance(value: unknown): ActorAppearance | undefined {
  if (value === undefined) return undefined
  const body = isRecord(value) && Object.hasOwn(value, 'body')
  if (
    !exact(value, [
      'armor',
      'variant',
      'weapon',
      'shield',
      ...(body ? ['body', 'gender', 'artIdentityVersion'] : []),
    ]) ||
    typeof value.armor !== 'string' ||
    ![
      'Underwear',
      'Villager',
      'Leather',
      'ChainMail',
      'PlateMail',
      'Robe',
      'PlateClassic',
      'Barbarian',
      'CityDweller',
      'Coat',
    ].includes(value.armor) ||
    !isInteger(value.variant) ||
    value.variant < 0 ||
    value.variant > 3 ||
    typeof value.weapon !== 'string' ||
    ![
      'Unarmed',
      'Default',
      'Dagger',
      'Sword',
      'Axe',
      'Mace',
      'Pistol',
      'Longsword',
      'Bow',
      'TechGun',
      'Staff',
    ].includes(value.weapon) ||
    typeof value.shield !== 'string' ||
    !['None', 'Shield'].includes(value.shield) ||
    (body &&
      (typeof value.body !== 'string' ||
        !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value.body) ||
        !['Male', 'Female'].includes(String(value.gender)) ||
        value.artIdentityVersion !== 1))
  )
    throw new Error('Local server supplied invalid actor appearance')
  return {
    armor: value.armor,
    variant: value.variant,
    weapon: value.weapon,
    shield: value.shield as ActorAppearance['shield'],
    ...(body
      ? { body: value.body as string, gender: value.gender as 'Male' | 'Female', artIdentityVersion: 1 as const }
      : {}),
  }
}
