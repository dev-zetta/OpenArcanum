import type { CarryingState } from '../shared/character/CarryWeight'
import type { EquipmentSlot, EquipmentView } from '../shared/equipment/Equipment'
export type { EquipmentSlot, EquipmentView } from '../shared/equipment/Equipment'

export interface PrivateItem { id: string; slot: number; label: string; type: string; prototypeId: number; quantity?: number; canDrop?: true; weight?: number; weightProfile?: 'original-starting-armor-v1'; equipSlots?: EquipmentSlot[]; equippedSlot?: EquipmentSlot }
export interface InventoryState { status: string; known: boolean; items: PrivateItem[]; ownerId?: string; revision?: number; message: string; carrying?: CarryingState; equipment?: EquipmentView }
export interface ActorAppearance { body?: string; gender?: 'Male' | 'Female'; artIdentityVersion?: 1; armor: string; variant: number; weapon: string; shield: 'None' | 'Shield' }
