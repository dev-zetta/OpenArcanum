/** Named original equipment locations. Inventory owner-list indices and the
 * historical Item.invLocation UI field remain separate from this ledger. */
export const EQUIPMENT_SLOTS = Object.freeze([
  'helmet',
  'ring1',
  'ring2',
  'medallion',
  'weapon',
  'shield',
  'torso',
  'gauntlets',
  'boots',
] as const)
export type EquipmentSlot = (typeof EQUIPMENT_SLOTS)[number]
export const EQUIPMENT_LOCATIONS = Object.freeze(
  Object.fromEntries(EQUIPMENT_SLOTS.map((slot, index) => [slot, 1000 + index])) as Record<EquipmentSlot, number>,
)
export const isEquipmentSlot = (value: unknown): value is EquipmentSlot =>
  typeof value === 'string' && (EQUIPMENT_SLOTS as readonly string[]).includes(value)
export interface EquipmentWeaponDefinition {
  readonly subtype: string
  readonly minStrength: number
  readonly twoHanded: boolean
  readonly fixedHandedness: boolean
  readonly damage: readonly [number, number]
  readonly fatigue: readonly [number, number]
  readonly speedFactor: number
}
export interface EquipmentItemDefinition {
  readonly id: string
  readonly slots: readonly EquipmentSlot[]
  readonly armorClassAdjustment?: number
  readonly weapon?: EquipmentWeaponDefinition
  readonly appearance?: { readonly armor: string; readonly variant: number }
}
export interface ParsedEquipmentRules {
  readonly format: 'openarcanum-equipment'
  readonly version: 1
  readonly actorId: '16086.json'
  readonly baseArmorClass: 0
  readonly items: readonly EquipmentItemDefinition[]
  readonly itemIds: ReadonlySet<string>
}
export interface EquipmentSlotState {
  slot: EquipmentSlot
  location: number
  itemId: string | null
}
export interface EquipmentState {
  combatMode: boolean
  slots: EquipmentSlotState[]
}
export interface EquipmentWeaponView extends EquipmentWeaponDefinition {
  itemId: string
  effectiveMinStrength: number
  effectiveStrength: number
  strengthPenalty: number
}
export type EquipmentView =
  { supported: false } | ({ supported: true; armorClass: number; weapon?: EquipmentWeaponView } & EquipmentState)
export interface EquipmentAppearance {
  armor: string
  variant: number
  weapon: string
  shield: 'None' | 'Shield'
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
const keys = (value: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []) =>
  required.every(key => Object.hasOwn(value, key)) &&
  Reflect.ownKeys(value).every(key => typeof key === 'string' && [...required, ...optional].includes(key))
const segment = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value)
const identifier = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part !== '.' && part !== '..')
const range = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && integer(value[0], 0, 10000) && integer(value[1], value[0], 10000)
function invalid(): never {
  throw new Error('Invalid or unsupported authored equipment rules')
}

/** A frozen public set facade: callers cannot add/remove opted-in retail IDs. */
class ItemIds implements ReadonlySet<string> {
  readonly #values: Set<string>
  constructor(ids: readonly string[]) {
    this.#values = new Set(ids)
    Object.freeze(this)
  }
  get size() {
    return this.#values.size
  }
  has(value: string) {
    return this.#values.has(value)
  }
  entries() {
    return this.#values.entries()
  }
  keys() {
    return this.#values.keys()
  }
  values() {
    return this.#values.values()
  }
  [Symbol.iterator]() {
    return this.#values[Symbol.iterator]()
  }
  forEach(callback: (value: string, value2: string, set: ReadonlySet<string>) => void, thisArg?: unknown) {
    for (const value of this.#values) callback.call(thisArg, value, value, this)
  }
}

/** This catalog describes an explicitly authored neutral/mundane slice, not a
 * permissive interpretation of original magic, size, gender or effect rules. */
export function parseEquipmentRules(raw: unknown): ParsedEquipmentRules | null {
  if (raw === null || raw === undefined) return null
  if (
    !record(raw) ||
    !keys(raw, ['format', 'version', 'actorId', 'baseArmorClass', 'items']) ||
    raw.format !== 'openarcanum-equipment' ||
    raw.version !== 1 ||
    raw.actorId !== '16086.json' ||
    raw.baseArmorClass !== 0 ||
    !Array.isArray(raw.items) ||
    raw.items.length > 128
  )
    invalid()
  const seen = new Set<string>(),
    items: EquipmentItemDefinition[] = []
  for (const item of (raw as Record<string, unknown>).items as unknown[]) {
    if (
      !record(item) ||
      !keys(item, ['id', 'slots'], ['armorClassAdjustment', 'weapon', 'appearance']) ||
      !identifier(item.id) ||
      seen.has(item.id) ||
      !Array.isArray(item.slots) ||
      !item.slots.length ||
      item.slots.length > EQUIPMENT_SLOTS.length ||
      !item.slots.every(isEquipmentSlot) ||
      new Set(item.slots).size !== item.slots.length
    )
      invalid()
    const slots = item.slots as EquipmentSlot[]
    if (Object.hasOwn(item, 'armorClassAdjustment') && !integer(item.armorClassAdjustment, -1000, 1000)) invalid()
    let weapon: EquipmentWeaponDefinition | undefined
    if (Object.hasOwn(item, 'weapon')) {
      const value = item.weapon
      if (
        !record(value) ||
        !keys(value, ['subtype', 'minStrength', 'twoHanded', 'fixedHandedness', 'damage', 'fatigue', 'speedFactor']) ||
        !segment(value.subtype) ||
        !integer(value.minStrength, 0, 100) ||
        typeof value.twoHanded !== 'boolean' ||
        typeof value.fixedHandedness !== 'boolean' ||
        !range(value.damage) ||
        !range(value.fatigue) ||
        !integer(value.speedFactor, 1, 1000) ||
        slots.length !== 1 ||
        slots[0] !== 'weapon' ||
        Object.hasOwn(item, 'armorClassAdjustment') ||
        Object.hasOwn(item, 'appearance')
      )
        invalid()
      weapon = Object.freeze({
        subtype: value.subtype,
        minStrength: value.minStrength,
        twoHanded: value.twoHanded,
        fixedHandedness: value.fixedHandedness,
        damage: Object.freeze([...value.damage]) as readonly [number, number],
        fatigue: Object.freeze([...value.fatigue]) as readonly [number, number],
        speedFactor: value.speedFactor,
      })
    } else if (slots.includes('weapon')) invalid()
    let appearance: EquipmentItemDefinition['appearance']
    if (Object.hasOwn(item, 'appearance')) {
      const value = item.appearance
      if (
        !record(value) ||
        !keys(value, ['armor', 'variant']) ||
        !segment(value.armor) ||
        !integer(value.variant, 0, 3) ||
        slots.length !== 1 ||
        slots[0] !== 'torso'
      )
        invalid()
      appearance = Object.freeze({ armor: value.armor, variant: value.variant })
    }
    // Only rings may share two slots; no authored object is two pieces of gear.
    if (slots.length > 1 && (slots.length !== 2 || !slots.includes('ring1') || !slots.includes('ring2'))) invalid()
    seen.add(item.id)
    items.push(
      Object.freeze({
        id: item.id,
        slots: Object.freeze([...slots]),
        ...(Object.hasOwn(item, 'armorClassAdjustment')
          ? { armorClassAdjustment: item.armorClassAdjustment as number }
          : {}),
        ...(weapon ? { weapon } : {}),
        ...(appearance ? { appearance } : {}),
      }),
    )
  }
  return Object.freeze({
    format: 'openarcanum-equipment',
    version: 1,
    actorId: '16086.json',
    baseArmorClass: 0,
    items: Object.freeze(items),
    itemIds: new ItemIds([...seen]),
  })
}
/** Owner-private stance capability, independent of equipment support. */
export interface NativeCombatMode {
  readonly enabled: boolean
}
