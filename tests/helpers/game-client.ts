import type { SchematicState } from '../../@openarcanum/agate/src/client/ClientSchematicTypes'
import type { CreationState, CreationBuild } from '../../@openarcanum/agate/src/client/ClientCreationTypes'
import type { CarryingState } from '../../@openarcanum/agate/src/shared/character/CarryWeight'
import type { CompanionState, CompanionOrder } from '../../@openarcanum/agate/src/client/ClientCompanionTypes'
import type {
  EquipmentSlot,
  EquipmentView,
  PrivateItemUse,
  PrivateItemTransfer,
  PrivateExpertise,
} from '../../@openarcanum/agate/src/client/PrivateInventoryTypes'
import type { CombatState, CombatSnapshot } from '../../@openarcanum/agate/src/client/ClientCombatTypes'
import type { TravelState } from '../../@openarcanum/agate/src/client/ClientTravelTypes'
import type { CharacterSkillsView } from '../../@openarcanum/agate/src/shared/character/CharacterSkills'
import type { CharacterDisciplinesView } from '../../@openarcanum/agate/src/shared/character/CharacterDisciplines'
import type { ResourcesSnapshot } from '../../@openarcanum/agate/src/client/ClientResourcesTypes'
/** Mutable, deliberately partial replicas used to exercise the view in isolation.
 * Events accept unknown payloads so rejection and redaction tests can inject
 * incomplete/untrusted messages without pretending they passed wire validation. */
export interface FixtureItem {
  id: string
  label: string
  type: string
  slot?: number
  prototypeId?: number
  quantity?: number
  canDrop?: boolean
  weight?: number
  reason?: string
  location?: number[]
  kind?: string
  equipSlots?: EquipmentSlot[]
  equippedSlot?: EquipmentSlot
  use?: PrivateItemUse
  transfer?: PrivateItemTransfer
}
export interface FixtureTarget {
  id: string
  label: string
  kind?: string
  open?: boolean
  locked?: boolean
  usable?: boolean
  reason?: string
  items?: unknown[]
  location?: number[]
  text?: string
  options?: { id: string; text: string }[]
}
export interface FixtureCharacter {
  status: string
  supported: boolean
  message: string
  revision?: number
  experiencePoints?: number
  level?: number
  unspentPoints?: number
  nextLevelExperience?: number | null
  attributes?: FixtureAttribute[]
  derived?: Record<string, number>
  skills?: CharacterSkillsView
  disciplines?: CharacterDisciplinesView
}
export interface FixtureAttribute {
  id: string
  label: string
  value: number
  maximum: number
  pointCost: number
  canIncrease: boolean
  reason?: string
}
export interface FixtureClient {
  player?: { id: string }
  resourceState?: ResourcesSnapshot | null
  events: {
    on(name: string, callback: (value: unknown) => void): void
    off(name: string, callback: (value: unknown) => void): void
    emit(name: string, value: unknown): void
  }
  authorityState: {
    doors: FixtureTarget[]
    containers?: FixtureTarget[]
    groundItems?: FixtureItem[]
    conversationTargets?: FixtureTarget[]
    pause?: { supported: boolean; paused: boolean; moving?: boolean }
    checkpoint?: { supported: boolean; busy: boolean }
    combat?: CombatSnapshot
    creationRequired?: boolean
    mapId?: string
    mapEpoch?: number
    scriptEpoch?: number
  }
  guiManager: { setRootWidget(): void; setMouseSprite(): void }
  emitUI(): void
  stop(): void
  useTarget(targetId: string): unknown
  inventoryState?: {
    status: string
    known: boolean
    ownerId: string
    items: Partial<FixtureItem>[]
    message: string
    carrying?: CarryingState
    equipment?: EquipmentView
    expertise?: PrivateExpertise
    useTargets?: readonly { readonly id: string; readonly label: string }[]
  }
  conversationState?: {
    status: string
    message: string
    targetId?: string
    revision?: number
    speaker?: string
    text?: string
    options?: { id: string; text: string }[]
  }
  journalState?: {
    status: string
    message: string
    entries: { id?: string; title: string; text?: string; status?: string }[]
  }
  creationState?: CreationState | null
  refreshCreation?(): unknown
  previewCharacter?(build: CreationBuild): unknown
  createCharacter?(build: CreationBuild): unknown
  schematicState?: SchematicState | null
  refreshSchematics?(): unknown
  craftSchematic?(id: number): unknown
  characterState?: FixtureCharacter
  companionState?: CompanionState | null
  combatState?: CombatState | null
  travelState?: TravelState | null
  travelToExit?(targetId: string): unknown
  refreshCombat?(): unknown
  attackTarget?(targetId: string): unknown
  cancelAttack?(): unknown
  refreshCompanions?(): unknown
  orderCompanion?(targetId: string, order: CompanionOrder): unknown
  saveCheckpoint?(): unknown
  loadCheckpoint?(): unknown
  takeItem?(targetId: string, itemId: string): unknown
  putItem?(targetId: string, itemId: string): unknown
  equipInventoryItem?(itemId: string, slot?: EquipmentSlot): unknown
  unequipInventorySlot?(slot: EquipmentSlot): unknown
  setCombatMode?(enabled: boolean): unknown
  takeAllItems?(targetId: string): unknown
  pickupGroundItem?(targetId: string): unknown
  getGroundInteractionTargets?(): FixtureItem[]
  dropItem?(itemId: string, quantity?: number): unknown
  useInventoryItem?(itemId: string, targetId: string): unknown
  beginConversation?(targetId: string): unknown
  replyConversation?(optionId: string): unknown
  refreshJournal?(): unknown
  closeConversation?(): unknown
  refreshCharacter?(...args: unknown[]): unknown
  spendCharacterPoint?(...args: unknown[]): unknown
  spendSkillPoint?(...args: unknown[]): unknown
  learnDiscipline?(disciplineId: string): unknown
  setPaused?(paused: boolean): unknown
}
export type TargetAction = (client: FixtureClient, targetId: string) => unknown
export type ItemAction = (client: FixtureClient, targetId: string, itemId: string) => unknown
export type ClientAction = (client: FixtureClient) => unknown
export type ArgsAction = (client: FixtureClient, args: unknown[]) => unknown
