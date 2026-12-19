import type { CarryingState } from '../shared/character/CarryWeight'
import type { EquipmentSlot, EquipmentView, NativeCombatMode } from '../shared/equipment/Equipment'
export type { EquipmentSlot, EquipmentView } from '../shared/equipment/Equipment'

export type PrivateItemUse =
  | { readonly profile: 'original-potion-use-v1' }
  | { readonly profile: 'original-item-spell-use-v1'; readonly targetIds: readonly string[] }
  | { readonly profile: 'original-newspaper-use-v1'; readonly targetIds: readonly [string] }
  | { readonly profile: 'original-written-use-v1'; readonly targetIds: readonly [string] }
  | { readonly profile: 'original-manual-use-v1'; readonly targetIds: readonly [string] }
  | { readonly profile: 'original-schematic-use-v1'; readonly targetIds: readonly [string] }
export function isPrivateReadingUse(
  use: PrivateItemUse | undefined,
): use is Extract<PrivateItemUse, { profile: 'original-newspaper-use-v1' | 'original-written-use-v1' }> {
  return use?.profile === 'original-newspaper-use-v1' || use?.profile === 'original-written-use-v1'
}
export function isPrivateReadAction(
  use: PrivateItemUse | undefined,
): use is Extract<PrivateItemUse, { targetIds: readonly [string] }> {
  return (
    isPrivateReadingUse(use) ||
    use?.profile === 'original-manual-use-v1' ||
    use?.profile === 'original-schematic-use-v1'
  )
}
export interface PrivateExpertise {
  readonly profile: 'original-expertise-v1'
  readonly values: readonly number[]
}
const EXPERTISE_LABELS = [
  'Herbology',
  'Chemistry',
  'Electrical',
  'Explosives',
  'Gunsmithy',
  'Mechanical',
  'Smithy',
  'Therapeutics',
] as const
export function privateExpertiseRows(
  value: PrivateExpertise | undefined,
): readonly { id: number; label: string; value: number }[] {
  return value ? value.values.map((n, id) => ({ id, label: EXPERTISE_LABELS[id]!, value: n })) : []
}
export type PrivateItemTransfer =
  | { readonly profile: 'original-potion-transfer-v1' }
  | { readonly profile: 'original-gold-transfer-v1' }
  | { readonly profile: 'original-item-transfer-v1' }
export interface PrivateAmmunition {
  readonly profile: 'original-ammunition-v1'
  readonly type: 0 | 1 | 2 | 3
}
export interface ItemUseTarget {
  readonly id: string
  readonly label: string
}
export interface PrivateItem {
  id: string
  slot: number
  label: string
  type: string
  prototypeId: number
  quantity?: number
  ammunition?: PrivateAmmunition
  canDrop?: true
  weight?: number
  weightProfile?: 'original-starting-armor-v1'
  equipSlots?: EquipmentSlot[]
  equippedSlot?: EquipmentSlot
  use?: PrivateItemUse
  transfer?: PrivateItemTransfer
}
const AMMUNITION_LABELS = ['Arrows', 'Bullets', 'Power cells', 'Fuel'] as const
/** Read-only private metadata never grants transfer, use or equipment. */
export function privateAmmunitionLabel(item: Pick<PrivateItem, 'type' | 'ammunition'>): string | null {
  const ammunition = item.ammunition
  return item.type === 'Ammo' &&
    ammunition?.profile === 'original-ammunition-v1' &&
    Number.isInteger(ammunition.type) &&
    ammunition.type >= 0 &&
    ammunition.type <= 3
    ? AMMUNITION_LABELS[ammunition.type]
    : null
}
export function privateItemDisplayLabel(item: Pick<PrivateItem, 'label' | 'type' | 'quantity' | 'ammunition'>): string {
  const countedAmmo =
    privateAmmunitionLabel(item) !== null &&
    Number.isInteger(item.quantity) &&
    item.quantity! >= 0 &&
    item.quantity! <= 0x7fffffff
  return `${item.label}${countedAmmo || item.quantity! > 1 ? ` × ${item.quantity}` : ''}`
}
/** Capabilities arrive only in parsed owner-private rows. The global target
 * list supplies labels; an item-spell row further restricts its eligible IDs. */
export function hasPrivateItemUse(item: Pick<PrivateItem, 'use'>): boolean {
  return (
    item.use?.profile === 'original-potion-use-v1' ||
    item.use?.profile === 'original-item-spell-use-v1' ||
    isPrivateReadAction(item.use)
  )
}
export function privateItemUseAllowsTarget(
  item: Pick<PrivateItem, 'use'>,
  targets: readonly ItemUseTarget[] | undefined,
  targetId: string,
): boolean {
  return (
    targets?.some(target => target.id === targetId) === true &&
    (item.use?.profile === 'original-potion-use-v1' ||
      ((item.use?.profile === 'original-item-spell-use-v1' || isPrivateReadAction(item.use)) &&
        item.use.targetIds.includes(targetId)))
  )
}
/** Eligibility consumes already parsed private rows. Food and Gold require
 * independent owner-private capabilities; their type alone grants no action. */
export function isPrivateItemTransferable(
  item: Pick<
    PrivateItem,
    'type' | 'weight' | 'quantity' | 'use' | 'weightProfile' | 'equipSlots' | 'equippedSlot' | 'transfer'
  > &
    Partial<Pick<PrivateItem, 'prototypeId'>>,
): boolean {
  return (
    item.equippedSlot === undefined &&
    (item.transfer?.profile === 'original-item-transfer-v1'
      ? ['Food', 'Generic', 'Written'].includes(item.type) &&
        item.quantity === undefined &&
        item.equipSlots === undefined &&
        item.weightProfile === undefined
      : item.type === 'Gold'
        ? item.transfer?.profile === 'original-gold-transfer-v1' &&
          item.prototypeId === 9076 &&
          item.weight === 0 &&
          Number.isInteger(item.quantity) &&
          item.quantity! > 0 &&
          item.quantity! <= 0x7fffffff &&
          item.use === undefined &&
          item.weightProfile === undefined &&
          item.equipSlots === undefined
        : item.type === 'Food'
          ? item.transfer?.profile === 'original-potion-transfer-v1' &&
            item.quantity === undefined &&
            item.equipSlots === undefined
          : ['Generic', 'Key'].includes(item.type) ||
            (['Weapon', 'Armor'].includes(item.type) && !!item.equipSlots?.length))
  )
}
/** Ordinary native batches use one server draft, including every item's hooks.
 * Independent item families and legacy items cannot be mixed into that batch. */
export function supportsPrivateNativeItemTakeAll(items: readonly Pick<PrivateItem, 'type' | 'transfer'>[]): boolean {
  return (
    items.length > 0 &&
    items.every(
      item =>
        ['Food', 'Generic', 'Written'].includes(item.type) && item.transfer?.profile === 'original-item-transfer-v1',
    )
  )
}
export function supportsPrivateItemTakeAll(items: readonly Pick<PrivateItem, 'type' | 'transfer'>[]): boolean {
  return (
    supportsPrivateNativeItemTakeAll(items) ||
    (items.length > 0 &&
      !items.some(
        item => item.type === 'Food' || item.type === 'Gold' || item.type === 'Ammo' || item.transfer !== undefined,
      ))
  )
}
export function isPrivateItemDroppable(item: {
  type: string
  canDrop?: boolean
  transfer?: PrivateItemTransfer
}): boolean {
  return (
    item.canDrop === true &&
    (['Generic', 'Food', 'Gold'].includes(item.type) ||
      (item.type === 'Written' && item.transfer?.profile === 'original-item-transfer-v1'))
  )
}
export interface InventoryState {
  status: string
  known: boolean
  items: PrivateItem[]
  ownerId?: string
  revision?: number
  message: string
  carrying?: CarryingState
  equipment?: EquipmentView
  nativeCombatMode?: NativeCombatMode
  useTargets?: readonly ItemUseTarget[]
  expertise?: PrivateExpertise
}
export interface ActorAppearance {
  body?: string
  gender?: 'Male' | 'Female'
  artIdentityVersion?: 1
  armor: string
  variant: number
  weapon: string
  shield: 'None' | 'Shield'
}
