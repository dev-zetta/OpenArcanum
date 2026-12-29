import type { SchematicState } from '../../@openarcanum/agate/src/client/ClientSchematicTypes'
import type { PrivateExpertise } from '../../@openarcanum/agate/src/client/PrivateInventoryTypes'
import type { MovementMode, MovementModeState } from '../../@openarcanum/agate/src/shared/MovementModes'
export type { MovementMode, MovementModeState }
import type { CreationState, CreationBuild } from '../../@openarcanum/agate/src/client/ClientCreationTypes'
export type { CreationState, CreationBuild }
import type { ScriptMessageState } from '../../@openarcanum/agate/src/client/ClientScriptTypes'
import type { NewspaperReading } from '../../@openarcanum/agate/src/client/NewspaperReading'
import type { WrittenReading } from '../../@openarcanum/agate/src/client/WrittenReading'
import type { CompanionState, CompanionOrder } from '../../@openarcanum/agate/src/client/ClientCompanionTypes'
export type { CompanionState, CompanionOrder }
import type { CarryingState } from '../../@openarcanum/agate/src/shared/character/CarryWeight'
import type {
  EquipmentSlot,
  EquipmentView,
  PrivateItemUse,
  PrivateItemTransfer,
  PrivateAmmunition,
} from '../../@openarcanum/agate/src/client/PrivateInventoryTypes'
import type { NativeCombatMode } from '../../@openarcanum/agate/src/shared/equipment/Equipment'
export type { EquipmentSlot, EquipmentView }
import type { CombatState, CombatSnapshot } from '../../@openarcanum/agate/src/client/ClientCombatTypes'
import type { ResourcesSnapshot } from '../../@openarcanum/agate/src/client/ClientResourcesTypes'
export type { ResourcesSnapshot }
export type { CombatState }
import type { TravelState, TravelSnapshot } from '../../@openarcanum/agate/src/client/ClientTravelTypes'
import type { TownmapState } from '../../@openarcanum/agate/src/client/ClientTownmapTypes'
import type { ExamineState } from '../../@openarcanum/agate/src/client/ClientExamineTypes'
export type { ExamineState }
export type { TownmapState }
export type { TravelState }
import type {
  BetaAudioCueEvent,
  BetaChatEnvelope,
  BetaEpilogueSnapshot,
  GameplaySnapshot,
  BetaKickedEvent,
  BetaWorldTargetInfo,
} from '../../@openarcanum/agate/src/shared/AuthorityProtocol'
import type {
  CharacterAttribute,
  CharacterState,
  ConversationState,
  MerchantState,
  JournalState,
  SessionActor,
} from '../../@openarcanum/agate/src/client/SessionTypes'
import type { DesktopBridge as FullDesktopBridge } from '../../ember-electron/desktop-contracts.cjs'
export type { CharacterAttribute as AttributeRow, CharacterState, ConversationState, MerchantState, JournalState }

/** The UI consumes validated client views, never the server's mutable ledger. */
export interface RuntimeConfig {
  dataPath?: string
  scriptsPath?: string
  moduleId?: string
  moduleManifestPath?: string
  scriptManifestPath?: string
  developmentMap?: string
}

export interface DataStatus {
  ready: boolean
  dataPath: string
  message: string
  mapId?: string
  moduleId?: string
  ownedModule?: boolean
  alphaWorld?: true
  oamodModule?: true
}

export interface DataFileSystem {
  existsSync(path: string): boolean
  statSync(path: string): { isDirectory(): boolean; isFile?(): boolean; size?: number }
  readdirSync(path: string): string[]
  readFileSync(path: string, encoding: 'utf8'): string
}

export interface DataPaths {
  join(...parts: string[]): string
}

export interface DesktopRequire {
  (name: 'node:fs'): DataFileSystem
  (name: 'node:path'): DataPaths
  (name: '@openarcanum/agate'): RuntimeConstructor | { default: RuntimeConstructor }
  (name: string): unknown
}

export type MicroProfilerBridge = Pick<Required<FullDesktopBridge>, 'profileLocal'> &
  Pick<FullDesktopBridge, 'profileRemote' | 'saveProfile'> &
  Partial<Pick<FullDesktopBridge, 'profileRefreshTiming'>>
export type DesktopBridge = Pick<FullDesktopBridge, 'config' | 'startLocalServer' | 'stopLocalServer'> &
  Partial<
    Pick<
      FullDesktopBridge,
      | 'getDataStatus'
      | 'getRendererRuntime'
      | 'assets'
      | 'editor'
      | 'clientScripts'
      | 'compatibilityMode'
      | 'legacyFloorSprites'
      | 'reportUiTestsDone'
      | 'getLocalServerState'
      | 'videoProfileControl'
      | 'getDisplayState'
      | 'applyDisplaySettings'
      | 'softReload'
      | 'platform'
      | 'versions'
    >
  > &
  Partial<MicroProfilerBridge>
export type LocalAuthoritySession = Awaited<ReturnType<DesktopBridge['startLocalServer']>>
export interface RemoteAuthoritySession {
  protocolVersion: number
  url: string
  role: 'player' | 'observer'
  displayName: string
  password?: string
  remote: true
}

export interface DisplayTarget {
  id: string
  label?: string
  reason?: string
}
export interface DoorTarget extends DisplayTarget {
  open: boolean
  locked?: boolean
}
export interface ContainerTarget extends DisplayTarget {
  locked?: boolean
}
export interface ItemRow extends DisplayTarget {
  label: string
  quantity: number
  type: string
  prototypeId?: number
  keyId?: number
  isEquippedOnNpc?: boolean
  ammunition?: PrivateAmmunition
  canDrop?: boolean
  weight?: number
  equipSlots?: EquipmentSlot[]
  equippedSlot?: EquipmentSlot
  use?: PrivateItemUse
  transfer?: PrivateItemTransfer
}

export interface OperationState {
  status: string
  message: string
}
export interface InteractionState extends OperationState {
  kind?: 'door' | 'corpse' | 'container' | 'ground' | 'conversation' | 'script'
  targetId: string
  open?: boolean
  inspected?: boolean
  canTake?: boolean
  canPut?: boolean
  items?: ItemRow[]
}
export interface InventoryState extends OperationState {
  expertise?: PrivateExpertise
  known: boolean
  items: ItemRow[]
  ownerId?: string
  carrying?: CarryingState
  equipment?: EquipmentView
  nativeCombatMode?: NativeCombatMode
  useTargets?: readonly { readonly id: string; readonly label: string }[]
}
export interface GroundState extends OperationState {
  action?: 'drop' | 'pickup'
  targetId?: string
}
export interface PauseState extends OperationState {
  paused?: boolean
  supported?: boolean
  moving?: boolean
}
export interface CheckpointState extends OperationState {
  action?: 'save' | 'load'
  savedAt?: string
}

export interface ClientEvents {
  'Game:Error': Error
  'World:InteractionsUpdated': DoorTarget[]
  'World:ContainersUpdated': ContainerTarget[]
  'World:GroundItemsUpdated': ItemRow[]
  'World:ConversationTargetsUpdated': DisplayTarget[]
  'Player:InteractionUpdated': InteractionState | null
  'Player:ScriptMessage': ScriptMessageState | null
  'Player:NewspaperUpdated': NewspaperReading | null
  'Player:WrittenUpdated': WrittenReading | null
  'Player:CheckpointUpdated': CheckpointState | null
  'Player:PauseUpdated': PauseState | null
  'Player:MovementModeUpdated': MovementModeState | null
  'Player:SchematicsUpdated': SchematicState | null
  'Player:InventoryUpdated': InventoryState | null
  'Player:GroundUpdated': GroundState | null
  'Player:ConversationUpdated': ConversationState | null
  'Player:MerchantUpdated': MerchantState | null
  'Player:JournalUpdated': JournalState | null
  'Player:TownmapUpdated': TownmapState | null
  'Player:ExamineUpdated': ExamineState | null
  'Player:CreationUpdated': CreationState | null
  'Player:CharacterUpdated': CharacterState | null
  'Player:CompanionsUpdated': CompanionState | null
  'Player:CombatUpdated': CombatState | null
  'Player:ResourcesUpdated': ResourcesSnapshot | null
  'World:TravelUpdated': TravelState | null
  'Game:BetaSnapshot': GameplaySnapshot
  'Game:AudioCue': BetaAudioCueEvent
  'Game:Ending': BetaEpilogueSnapshot
  'Game:Chat': BetaChatEnvelope['message']
  'Game:Kicked': BetaKickedEvent
  'Game:TargetSelected': BetaWorldTargetInfo | null
}

export interface ClientEventBus {
  on<K extends keyof ClientEvents>(name: K, callback: (value: ClientEvents[K]) => void): void
  off<K extends keyof ClientEvents>(name: K, callback: (value: ClientEvents[K]) => void): void
}

export interface PortholeFrameInfo {
  readonly canvas: HTMLCanvasElement
  readonly resolution: number
  readonly screenWidth: number
  readonly screenHeight: number
  readonly zoom: number
  readonly playerScreenX: number
  readonly playerScreenY: number
  readonly hasPlayer: boolean
}

export interface GameClient {
  examineState?: ExamineState | null
  scriptMessage?: ScriptMessageState | null
  newspaperReading?: NewspaperReading | null
  closeNewspaper?(): void
  writtenReading?: WrittenReading | null
  closeWritten?(): void
  turnWrittenPage?(direction: -1 | 1): void
  events: ClientEventBus
  guiManager: import('./widgets').GuiManager
  player?: { id: string }
  authorityState?: {
    doors?: DoorTarget[]
    containers?: ContainerTarget[]
    groundItems?: ItemRow[]
    conversationTargets?: DisplayTarget[]
    pause?: { paused?: boolean; supported?: boolean }
    checkpoint?: { supported?: boolean }
    combat?: CombatSnapshot
    resources?: ResourcesSnapshot
    travel?: TravelSnapshot
    mapId?: string
    mapEpoch?: number
    scriptEpoch?: number
    actors?: (SessionActor & { id: string })[]
  }
  interactionState?: InteractionState
  checkpointState?: CheckpointState
  pauseState?: PauseState
  movementModeState?: MovementModeState | null
  setMovementMode?(mode: MovementMode): void
  schematicState?: SchematicState | null
  refreshSchematics?(): Promise<unknown>
  craftSchematic?(id: number): Promise<unknown>
  inventoryState?: InventoryState
  resourceState?: ResourcesSnapshot | null
  groundState?: GroundState
  conversationState?: ConversationState
  merchantState?: MerchantState | null
  journalState?: JournalState
  townmapState?: TownmapState | null
  refreshTownmap?(id?: number): Promise<unknown>
  setTownmapOpen?(open: boolean): Promise<unknown>
  creationState?: CreationState | null
  refreshCreation(): Promise<unknown>
  previewCharacter(build: CreationBuild): Promise<unknown>
  createCharacter(build: CreationBuild): Promise<unknown>
  characterState?: CharacterState
  companionState?: CompanionState | null
  combatState?: CombatState | null
  travelState?: TravelState | null
  travelToExit(targetId: string): Promise<unknown>
  refreshCombat(): Promise<unknown>
  attackTarget(targetId: string): Promise<unknown>
  cancelAttack(): Promise<unknown>
  refreshCompanions(): Promise<unknown>
  orderCompanion(targetId: string, order: CompanionOrder): Promise<unknown>
  useTarget(targetId: string): Promise<unknown>
  takeAllItems(targetId: string): Promise<unknown>
  takeItem(targetId: string, itemId: string): Promise<unknown>
  putItem(targetId: string, itemId: string): Promise<unknown>
  equipInventoryItem(itemId: string, slot?: EquipmentSlot): Promise<unknown>
  unequipInventorySlot(slot: EquipmentSlot): Promise<unknown>
  setCombatMode(enabled: boolean): Promise<unknown>
  pickupGroundItem(itemId: string): Promise<unknown>
  getGroundInteractionTargets?(): ItemRow[]
  dropItem(itemId: string, quantity?: number): Promise<unknown>
  useInventoryItem(itemId: string, targetId: string): Promise<unknown>
  beginConversation(targetId: string): Promise<unknown>
  replyConversation(optionId: string): Promise<unknown>
  closeConversation(): Promise<unknown>
  closeMerchant(): Promise<unknown>
  buyMerchant?(offerId: string): Promise<unknown>
  sellMerchant?(offerId: string): Promise<unknown>
  refreshJournal(): Promise<unknown>
  refreshCharacter(): Promise<unknown>
  spendCharacterPoint(statId: string): Promise<unknown>
  spendSkillPoint(skillId: string): Promise<unknown>
  learnDiscipline?(disciplineId: string): Promise<unknown>
  saveCheckpoint(): Promise<{ savedAt: string }>
  loadCheckpoint(): Promise<{ savedAt: string }>
  setPaused(paused: boolean): Promise<unknown>
  getGfxPath(art: unknown): string
  subscribePostRender?(listener: (info: PortholeFrameInfo) => void): () => void
  requestImmediatePostRender?(ensurePlayerVisible?: boolean): void
  emitUI(name: string, ...args: unknown[]): void
  listenUI(name: string, callback: (...args: unknown[]) => unknown, context?: unknown): void
  listenOnceUI(name: string, callback: (...args: unknown[]) => unknown, context?: unknown): void
  stop(): void
}

export interface GameEngine {
  client?: GameClient
  database?: unknown
  createClient(
    canvas: HTMLCanvasElement,
    options: {
      standaloneMode: true
      moduleId?:
        | 'inventory-workshop'
        | 'perception-workshop'
        | 'combat-workshop'
        | 'travel-workshop'
        | 'creation-workshop'
        | 'potion-expedition'
      authoredGui?: false
      regionalGroundAtlases?: true
      instancedGroundMesh?: boolean
      mapId?: string
      authoritySession: LocalAuthoritySession | RemoteAuthoritySession
      scriptManifestPath?: string
      signal: AbortSignal
    },
  ): Promise<GameClient>
}

export interface RuntimeUtils {
  [key: PropertyKey]: unknown
  loadScripts(path: string, callback: (name: string, definition: import('./widgets').WidgetDefinition) => void): void
  objectToJson(value: unknown): string
  jsonToObject<T = unknown>(value: string): T
  logError(...values: unknown[]): void
  isFunction(value: unknown): value is (...args: unknown[]) => unknown
  isNumber(value: unknown): value is number
  isString(value: unknown): value is string
  isArray(value: unknown): value is unknown[]
  isUndefined(value: unknown): value is undefined
  isObjectLike(value: unknown): value is object
  clamp(value: number, minimum: number, maximum: number): number
}
export interface AGateRuntime {
  Utils: RuntimeUtils
  engine?: GameEngine
  getGfxUrl(path: string): string
  getAppUrl(path: string): string
  createEngine(): GameEngine
}
export interface RuntimeConstructor {
  new (configuration: RuntimeConfig): AGateRuntime
}

declare global {
  var requireNode: DesktopRequire | undefined
  var AGate: AGateRuntime | undefined
  var openArcanumDesktop: DesktopBridge | undefined
  interface Window {
    requireNode?: DesktopRequire
    AGate?: AGateRuntime
    openArcanumDesktop?: DesktopBridge
  }
}
