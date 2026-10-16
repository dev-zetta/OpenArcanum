import type { Socket } from 'socket.io'
import type { AddressInfo } from 'node:net'
import type { AttributeId } from '../../shared/character/NeutralStats'
import type { InventoryItem, ItemResult, GroundItem, ActorInventory } from './InventoryOwnership'
import { exactKeys, record, integer, validPosition, errorCode, errorMessage, type AuthorityEntity, type ActorEntity, type AuthorityMap, type Position, type PendingUse, type OwnWrite, type Transaction, type Outcome, type UseResult } from './AuthorityTypes'
import fs from 'node:fs/promises'
import path from 'node:path'
import http from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { Server } from 'socket.io'
import AssetLoader from '../../shared/assets/AssetLoader'
import EventEmitter from '../../shared/misc/EventEmitter'
import GameWorld from '../../shared/GameWorld'
import Location from '../../shared/Location'
import Utils from '../../shared/misc/Utils'
import Sector from '../../shared/map/Sector'
import { MAX_LOADED_SECTORS } from '../../shared/map/GameMap'
import StreamZip from 'node-stream-zip'
import DoorInteractions from './DoorInteractions'
import AuthorityCompanions from './AuthorityCompanions'
import { COMPANION_ORDERS, type CompanionOrderName } from '../../shared/ai/Companion'
import AuthorityAi, { reviewItemAiRegistry, type AiRestoreMetadata, type PreparedWorldAiRestore, type ManagedNpcPlacement } from './AuthorityAi'
import { isAuthorityTileOpaque } from './AuthorityPerception'
import AiDoorActions from './AiDoorActions'
import { loadAiDoorPermissions } from './AiPackets'
import { prepareOriginalWaypointProfiles } from './OriginalWaypointProfiles'
import AuthorityScripts, { type PreparedAuthorityRestore } from './AuthorityScripts'
import type { ScriptPresentation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { createHash } from 'node:crypto'
import ContainerInteractions from './ContainerInteractions'
import GroundInteractions from './GroundInteractions'
import ConversationInteractions from './ConversationInteractions'
import OriginalConversations from './OriginalConversations'
import OriginalConversationState from './OriginalConversationState'
import OriginalCampaignState, { type OriginalCampaignHost } from './OriginalCampaignState'
import { loadOriginalCampaignContent, originalCampaignBasicSkill, type OriginalCampaignDefinition } from '../dialogue/OriginalCampaignContent'
import { loadOriginalConversationContent } from '../dialogue/OriginalConversationContent'
import { authorityEntities } from './AuthorityWorldScope'
import type { PreparedScriptParticipant, ScriptCampaign } from '../../shared/scripting/ScriptApi'
import CharacterProgression from './CharacterProgression'
import { ATTRIBUTE_IDS, deriveNeutralStats } from '../../shared/character/NeutralStats'
import { parseCreationRules } from '../../shared/character/CharacterCreation'
import InventoryOwnership, { prepareOwnWrites, validateOwnership, keyMatchesLock } from './InventoryOwnership'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityWholeItemTransfer from './AuthorityWholeItemTransfer'
import AuthorityGold from './AuthorityGold'
import AuthorityItemTransactions from './AuthorityItemTransactions'
import AuthorityItemBirths, { type PreparedItemBirthRestore, type PreparedItemBirthRestoreResources } from './AuthorityItemBirths'
import AuthorityNpcBirths, { type PreparedNpcBirthResources, type PreparedNpcBirthWorld } from './AuthorityNpcBirths'
import AuthorityOriginalNpcAi from './AuthorityOriginalNpcAi'
import { loadOriginalGenerators, matchesOriginalGeneratorDocument } from './OriginalGenerators'
import { loadOriginalInventorySources } from './OriginalInventorySources'
import { loadOriginalMerchantInventory, type OriginalMerchantInventoryContent } from './OriginalMerchantInventoryContent'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import { loadOriginalInventoryRecipes, type OriginalInventoryRecipeContent } from './OriginalInventoryRecipeContent'
import initializeOriginalInventoryRecipePrototypes, { type OriginalInventoryRecipePrototypeInitialization } from './OriginalInventoryRecipePrototypes'
import { reviewOriginalGaylin } from '../dialogue/OriginalMerchantProfile'
import type { OriginalGeneratorContext } from './OriginalGenerator'
import OriginalCalendar, { loadOriginalCalendar, type PreparedOriginalCalendar } from './OriginalCalendar'
import { parseGoldRules } from './GoldRules'
import OriginalStartingInventory, { type PreparedOriginalStartingInventory } from './OriginalStartingInventory'
import { loadOriginalStartup } from './OriginalStartup'
import { createOriginalStartingInventoryEcsHost, originalStartingInventoryEcsItemMatches, type OriginalStartingInventoryEcsOptions } from './OriginalStartingInventoryEcs'
import { originalStartupGoldGrid } from './OriginalStartupGoldGrid'
import type Manager from '../../shared/entity/Manager'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import { loadReviewedWineDestruction } from './ReviewedItemDestruction'
import AuthorityEquipment from './AuthorityEquipment'
import { parseEquipmentRules, isEquipmentSlot, type EquipmentSlot } from '../../shared/equipment/Equipment'
import AuthorityCombat from './AuthorityCombat'
import { parseCombatRules } from '../../shared/combat/Combat'
import { loadItemDisplayCatalog } from './ItemDisplayCatalog'
import CheckpointStore from './CheckpointStore'
import { parseTravelRules, type TravelRules } from '../../shared/travel/Travel'
import { bindAuthorityWorld } from './AuthorityWorldScope'
import { preparePartyPlacement, type PartyPlacementRow } from './AuthorityPartyPlacement'
import AuthorityTravel from './AuthorityTravel'
import { travellingFollowers, partyArrivalPositions } from './AuthorityPartyTravel'
import type { PartySnapshot } from './PartyMembership'
import type { OriginalFollowerOrder } from './OriginalFollowerPolicy'
import { loadOriginalFollowerLocomotion } from './OriginalFollowerContent'
import { createOriginalFollowerWorld, originalNearTileOutdoor } from './OriginalFollowerWorld'
import { OriginalNearUnsupportedError, originalNearPortalAdjacent, originalNearPortalLockBypass, type OriginalNearPortalPermission } from './OriginalFollowerNear'
import ScriptUseInteractions from './ScriptUseInteractions'
import { captureContentIdentity, CHECKPOINT_RULES_VERSION as RULES_VERSION } from './ContentIdentity'

export const PROTOCOL_VERSION = 7
export const DEFAULT_MAP = 'Bates Mansion Lev 2'
const STEP_DURATION_MS = 1000
const ACTOR_ID = '0'
const CHECKPOINT_FORMAT = 'openarcanum-local-checkpoint'
const CHECKPOINT_ERRORS = {
  CHECKPOINT_NOT_FOUND: 'No local checkpoint has been saved yet',
  CHECKPOINT_INVALID: 'The local checkpoint is invalid or cannot be safely restored',
  CHECKPOINT_INCOMPATIBLE: 'The local checkpoint belongs to different content or rules',
  CHECKPOINT_IO_ERROR: 'The local checkpoint could not be read or written',
}

export interface AuthorityOptions { dataPath: string; mapId?: string; port?: number; tickMs?: number; allowPause?: boolean; ownerToken?: string; observerToken?: string; checkpointPath?: string; sessionFile?: string; scriptManifestPath?: string; initialScriptFlags?: Record<string, Record<number, 0 | 1>> }
interface ResolvedOptions extends AuthorityOptions { port: number; tickMs: number; allowPause: boolean }
interface AuthorityCore { config: { dataPath: string }; Utils: typeof Utils; getDataPath(value?: string): string; getAppPath(value?: string): string }
type Logger = (...args: unknown[]) => void
interface AuthorityGlobals { AGate?: AuthorityCore; lll?: Logger; lle?: Logger }
const globals = globalThis as unknown as AuthorityGlobals
interface ArchiveEntry extends StreamZip.ZipEntry { zipId: number }
interface ArchiveTree extends Map<string, ArchiveTree | ArchiveEntry> {}
interface GeometryArchive extends StreamZip { once(event: 'error', listener: (error: Error) => void): this; once(event: 'ready', listener: () => void): this }
interface AuthorityAssetLoader { archives: GeometryArchive[]; archiveEntries: ArchiveTree; loadFile(filename: string): Promise<Buffer | undefined>; loadJsonFile(filename: string, ...args: unknown[]): Promise<unknown> }
interface HeadlessEngine { options: { headless: true; standaloneMode: true }; assetLoader: AuthorityAssetLoader; events: EventEmitter }
interface HeadlessWorld { init(options: object): Promise<void>; loadMap(mapId: string): Promise<AuthorityMap & { loadSector(x: number, y: number): Promise<unknown>; getLoadableSectorCoordinates(): readonly (readonly [number, number])[] }>; addPlayer(location: Location, map?: AuthorityMap): Promise<ActorEntity>; entityManager: Pick<Manager, 'stageEntity' | 'prepareStagedEntities' | 'loadPrototype' | 'prototypes'> & { systems: Map<string, unknown>; entities: Map<string, AuthorityEntity>; dynamicEntities: Map<string, AuthorityEntity> } }
// The headless host deliberately provides only the subset consumed by loading
// converted geometry. No renderer, physics or legacy network engine is created.
const HeadlessAssetLoader = AssetLoader as unknown as { new(): AuthorityAssetLoader }
const HeadlessGameWorld = GameWorld as unknown as { new(engine: HeadlessEngine, options: { id: string }): HeadlessWorld }
interface CommandBase { mapEpoch?: number; version: number; id: number; actorId: string }
type TargetType = 'use' | 'inspect' | 'talk'
type PlainType = 'creation' | 'combat' | 'companions' | 'inventory' | 'journal' | 'character' | 'save' | 'load' | 'pause' | 'resume'
type TargetCommand = CommandBase & { type: TargetType; targetId: string }
type PlainCommand = CommandBase & { type: PlainType }
type TransferCommand = CommandBase & ({ type: 'take' | 'put'; targetId: string; itemId: string; expectedRevision: number } | { type: 'take-all'; targetId: string; expectedRevision: number })
type GroundCommand = CommandBase & ({ type: 'drop'; itemId: string; expectedRevision: number } | { type: 'pickup'; targetId: string; expectedRevision: number })
type CloseConversationCommand = CommandBase & { type: 'close-conversation'; targetId: string; conversationId: string }
type ReplyCommand = CommandBase & { type: 'reply'; targetId: string; conversationId: string; optionId: string; expectedRevision: number }
type AttributeCommand = CommandBase & { type: 'buy-attribute'; statId: AttributeId; expectedRevision: number }
type CreationCommand = CommandBase & ({ type: 'preview-character'; build: unknown } | { type: 'create-character'; build: unknown; expectedRevision: number })
type CompanionOrderCommand = CommandBase & { type: 'companion-order'; targetId: string; order: CompanionOrderName; expectedRevision: number }
type EquipmentCommand = CommandBase & ({ type: 'equip'; itemId: string; slot: EquipmentSlot; expectedRevision: number } |
  { type: 'unequip'; slot: EquipmentSlot; expectedRevision: number } | { type: 'combat-mode'; enabled: boolean; expectedRevision: number })
type MoveCommand = CommandBase & { type: 'move'; target: Position }
type CombatCommand = CommandBase & ({ type: 'attack'; targetId: string; expectedRevision: number } | { type: 'cancel-attack'; expectedRevision: number })
type TravelCommand = CommandBase & { type: 'travel'; targetId: string; expectedRevision: number }
type Command = CreationCommand | TravelCommand | TargetCommand | PlainCommand | TransferCommand | GroundCommand | ReplyCommand | CloseConversationCommand | AttributeCommand | CompanionOrderCommand | EquipmentCommand | MoveCommand | CombatCommand
interface CommandSocket { data: { joined?: boolean; role?: string } }
interface LastCommand { id?: number; type?: string; targetId?: string; status: string; code?: string; message?: string; result?: { kind?: string; targetId?: string; open?: boolean; savedAt?: string; defaultAction?: 'skip' | 'run' } }
interface Movement { commandId: number; path: Position[]; index: number; elapsedMs: number; durationMs: number; startedAt: number; pendingUse?: PendingUse; pendingUseKind?: 'container' | 'ground' | 'conversation' | 'original-conversation' | 'door' | 'script'; pendingTravelId?: string }
interface CheckpointStatus { supported: boolean; busy: boolean; lastAction?: string; savedAt?: string; error?: { code: string; message: string } }
interface CheckpointCandidate { campaign?: PreparedScriptParticipant; calendar?: PreparedOriginalCalendar; registration?: ReturnType<Manager['prepareStagedEntities']>; npcBirths?: PreparedNpcBirthWorld; npcResources?: PreparedNpcBirthResources; itemBirths?: PreparedItemBirthRestore; itemResources?: PreparedItemBirthRestoreResources; sectors: AuthoritySectorPlacement; social: readonly PreparedScriptParticipant[]; map: AuthorityMap; worldAi: PreparedWorldAiRestore; location: Location; doors: Map<string, boolean>; ownership: Transaction; gold?: ReturnType<AuthorityGold['prepareRestore']>; quests: Transaction; progression: Transaction; equipment: Transaction; combat: ReturnType<AuthorityCombat['prepareRestore']>; scripts: PreparedAuthorityRestore }
interface PartyAiDraft { party: PartySnapshot; orders: readonly OriginalFollowerOrder[]; relocations: readonly ManagedNpcPlacement[]; prepared?: PreparedWorldAiRestore }
type CheckpointErrorCode = keyof typeof CHECKPOINT_ERRORS

function checkpointError(code: CheckpointErrorCode, cause?: unknown) {
  return Object.assign(new Error(CHECKPOINT_ERRORS[code], cause === undefined ? undefined : { cause }), { code })
}

function tokenMatches(actual: unknown, expected: string) {
  if (typeof actual !== 'string') return false
  const left = Buffer.from(actual)
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}

function validateMapId(mapId: unknown): string {
  if (typeof mapId !== 'string' || !mapId.trim() || mapId.length > 128 ||
      /[\\/\x00-\x1f]/.test(mapId) || mapId === '.' || mapId === '..') {
    throw new Error('mapId must be a converted map directory name')
  }
  return mapId
}

function openGeometryArchive(loader: AuthorityAssetLoader, filename: string): Promise<GeometryArchive> {
  return new Promise((resolve, reject) => {
    const zipId = loader.archives.length
    const archive = new StreamZip({ file: filename, storeEntries: false,
      skipEntryNameValidation: true }) as GeometryArchive
    // Retain the handle before indexing, so failed or interrupted startup can
    // close it as reliably as a successfully loaded map.
    loader.archives.push(archive)
    archive.on('entry', entry => {
      if (entry.isDirectory) return
      const parts = entry.name.split('/')
      let parent = loader.archiveEntries
      for (let index = 0; index < parts.length; index++) {
        const part = parts[index]
        if (index === parts.length - 1) {
          (entry as ArchiveEntry).zipId = zipId
          parent.set(part, entry as ArchiveEntry)
        } else {
          if (!parent.has(part)) parent.set(part, new Map())
          parent = parent.get(part) as ArchiveTree
        }
      }
    })
    archive.once('error', reject)
    archive.once('ready', () => resolve(archive))
  })
}

async function loadOptionalRules(loader: AuthorityAssetLoader, dataPath: string, filename: string, maxBytes: number) {
  const [directory, name] = filename.split('/')
  let present = (loader.archiveEntries.get(directory) as ArchiveTree | undefined)?.has(name) === true
  try { await fs.access(path.join(dataPath, filename)); present = true }
  catch (error) { if (errorCode(error) !== 'ENOENT') throw error }
  if (!present) return null
  const bytes = await loader.loadFile(filename)
  if (bytes && bytes.length > maxBytes) throw new Error('Authored rules are too large')
  const rules = await loader.loadJsonFile(filename)
  if (!rules) throw new Error('Authored rules could not be read')
  return rules
}

/**
 * A single-actor local authority checkpoint. Geometry and pathfinding belong to
 * the host; clients submit only an integer destination and render snapshots.
 * This is not the legacy multiplayer experiment or a public hosting service.
 */
export class AuthorityServer {
  declare options: ResolvedOptions
  declare mapId: string
  declare ownerToken: string
  declare observerToken: string
  declare mutationRevision: number
  declare revision: number
  declare lastCommandId: number
  declare lastCommand: LastCommand | null
  declare movement: Movement | null
  declare timer: NodeJS.Timeout | null
  declare stopped: boolean
  declare started: boolean
  declare _stopPromise: Promise<void> | null
  declare checkpointBusy: boolean
  declare checkpointState: CheckpointStatus
  declare paused: boolean
  declare pausedAt: number | null
  declare previousAGate: AuthorityCore | undefined
  declare previousLog: Logger | undefined
  declare previousErrorLog: Logger | undefined
  declare core: AuthorityCore
  declare assetLoader: AuthorityAssetLoader
  declare checkpointStore: CheckpointStore
  declare engine: HeadlessEngine
  declare world: HeadlessWorld
  declare map: AuthorityMap
  readonly maps = new Map<string, AuthorityMap>()
  readonly ais = new Map<string, AuthorityAi>()
  readonly aiDoorServices = new Map<string, AiDoorActions>()
  private readonly partyDrafts = new WeakMap<ScriptTransactionDraft, PartyAiDraft>()
  declare travelRules: TravelRules | null
  declare travel: AuthorityTravel | null
  declare scriptedUse: ScriptUseInteractions
  mapEpoch = 1
  declare doors: DoorInteractions
  declare containers: ContainerInteractions
  declare ownership: InventoryOwnership
  gold: AuthorityGold | null = null
  itemBirths: AuthorityItemBirths | null = null
  nativeItemTransfers: AuthorityWholeItemTransfer | null = null
  private itemTransactions: AuthorityItemTransactions | null = null
  npcBirths: AuthorityNpcBirths | null = null
  calendar: OriginalCalendar | null = null
  private generatorContext: ((clockGameMs: number) => OriginalGeneratorContext) | null = null
  startingInventory: OriginalStartingInventory | null = null
  private startingInventoryPending: PreparedOriginalStartingInventory | null = null
  private loadingWorld: Promise<void> | null = null
  private readonly startupAbort = new AbortController()
  declare items: AuthorityItemLifecycle
  declare ground: GroundInteractions
  declare progression: CharacterProgression
  declare conversations: ConversationInteractions
  originalConversations: OriginalConversations | null = null
  originalSocial: OriginalConversationState | null = null
  originalCampaign: OriginalCampaignState | null = null
  private originalCampaignContent: OriginalCampaignDefinition | null = null
  private merchantInventoryContent: OriginalMerchantInventoryContent | null = null
  private merchantInventoryHost: OriginalMerchantInventoryHost | null = null
  private inventoryRecipeContent: OriginalInventoryRecipeContent | null = null
  private inventoryRecipePrototypes: OriginalInventoryRecipePrototypeInitialization | null = null
  get originalMerchantInventoryContent(): OriginalMerchantInventoryContent | null { return this.merchantInventoryContent }
  get originalInventoryRecipeContent(): OriginalInventoryRecipeContent | null { return this.inventoryRecipeContent }
  declare player: ActorEntity
  declare companions: AuthorityCompanions
  declare ai: AuthorityAi
  declare aiDoors: AiDoorActions
  private aiActionsChanged = false
  private publishedItemLifecycleRevision = 0
  declare scripts: AuthorityScripts
  declare scriptEpoch: number
  declare scriptSequence: number
  declare scriptTickAt: number
  declare scriptEffects: ScriptPresentation[]
  declare contentIdentity: string
  declare itemDisplay: Awaited<ReturnType<typeof loadItemDisplayCatalog>> | null
  declare equipment: AuthorityEquipment
  declare combat: AuthorityCombat
  declare httpServer: http.Server
  declare io: Server
  constructor(options: Partial<AuthorityOptions> = {}) {
    if (typeof options.dataPath !== 'string' || !options.dataPath) {
      throw new Error('A converted dataPath is required')
    }
    this.options = { port: 0, tickMs: 50, allowPause: true, ...options, dataPath: options.dataPath }
    this.mapId = validateMapId(options.mapId || DEFAULT_MAP)
    if (!Number.isInteger(this.options.port) || this.options.port < 0 || this.options.port > 65535) {
      throw new Error('port must be an integer between 0 and 65535')
    }
    if (!Number.isInteger(this.options.tickMs) || this.options.tickMs < 10 || this.options.tickMs > 1000) {
      throw new Error('tickMs must be an integer between 10 and 1000')
    }
    if (typeof this.options.allowPause !== 'boolean') throw new Error('allowPause must be a boolean')
    this.ownerToken = options.ownerToken || randomBytes(32).toString('hex')
    this.observerToken = options.observerToken || randomBytes(32).toString('hex')
    if (![this.ownerToken, this.observerToken].every(value => typeof value === 'string' && value.length >= 32) ||
        this.ownerToken === this.observerToken) {
      throw new Error('Distinct owner and observer tokens of at least 32 characters are required')
    }
    this.scriptEpoch = 1
    this.scriptSequence = 0
    this.scriptTickAt = performance.now()
    this.scriptEffects = []
    this.mutationRevision = 0
    this.revision = 0
    this.lastCommandId = 0
    this.lastCommand = null
    this.movement = null
    this.timer = null
    this.stopped = false
    this.started = false
    this._stopPromise = null
    this.checkpointBusy = false
    this.checkpointState = { supported: true, busy: false }
    // Pause is a transient host policy and never part of a checkpoint. The
    // monotonic timestamp excludes suspended time from an accepted movement.
    this.paused = false
    this.pausedAt = null
  }

  loadWorld(): Promise<void> {
    if (this.loadingWorld || this.stopped) return Promise.reject(new Error('Authority world cannot be loaded twice or after stopping'))
    this.loadingWorld = this.loadWorldContent()
    return this.loadingWorld
  }
  private assertWorldLoading(): void { if (this.stopped) throw new Error('Authority world startup was cancelled') }
  private async loadWorldContent() {
    const dataPath = await fs.realpath(this.options.dataPath)
    this.assertWorldLoading()
    if (!(await fs.stat(dataPath)).isDirectory()) throw new Error('dataPath must be a directory')
    // Existing converted-data classes resolve through AGate. Keep the adapter
    // deliberately small: it neither creates a client nor opens a graphics API.
    this.previousAGate = globals.AGate
    this.previousLog = globals.lll
    this.previousErrorLog = globals.lle
    this.core = {
      config: { dataPath },
      Utils,
      getDataPath: value => value || '',
      getAppPath: value => path.isAbsolute(value || '') ? value! : path.join(dataPath, value || ''),
    }
    globals.AGate = this.core
    globals.lll = () => {}
    globals.lle = (...args) => console.error(...args)
    this.assetLoader = new HeadlessAssetLoader()
    const capture = captureContentIdentity(this.assetLoader, { dataPath })
    this.checkpointStore = new CheckpointStore(this.options.checkpointPath || path.join(dataPath, 'saves', 'local-checkpoint.json'))
    // Graphics archives can contain millions of entries. The headless host
    // needs prototypes and its own map only; loose recovered geometry still
    // takes precedence through AssetLoader.loadFile.
    this.assetLoader.archiveEntries = new Map()
    for (const name of ['Prototypes.zip']) {
      const filename = path.join(dataPath, 'archives', name)
      try { await fs.access(filename) } catch { continue }
      await openGeometryArchive(this.assetLoader, filename)
    }
    this.travelRules = parseTravelRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Travel.json', 1024 * 1024))
    if (this.travelRules && this.mapId !== this.travelRules.entryMapId) throw new Error('Travel world must start at its declared entry map')
    const mapIds = this.travelRules?.maps.map(row => row.id) || [this.mapId]
    for (const id of mapIds) {
      const filename = path.join(dataPath, 'archives', `${id}.zip`)
      try { await fs.access(filename) } catch { continue }
      await openGeometryArchive(this.assetLoader, filename)
    }
    const events = new EventEmitter()
    this.engine = { options: { headless: true, standaloneMode: true },
      assetLoader: this.assetLoader, events }
    this.world = new HeadlessGameWorld(this.engine, { id: 'local-authority' })
    await this.world.init({})
    let sectorCount = 0
    for (const id of mapIds) {
      const map = await this.world.loadMap(id)
      this.maps.set(id, map)
      if (this.travelRules) {
        const coordinates = map.getLoadableSectorCoordinates()
        sectorCount += coordinates.length
        if (sectorCount > MAX_LOADED_SECTORS) throw new Error('Travel world exceeds the loaded sector limit')
        for (const [x, y] of coordinates) await map.loadSector(x, y)
      }
    }
    this.map = this.maps.get(this.mapId)!
    if (this.travelRules) bindAuthorityWorld(this.maps, this.map)
    this.doors = new DoorInteractions(this.map, {
      canUseKey: (actor, keyId) => this.ownership?.hasKey(actor, keyId) === true,
      canEverUseKey: keyId => this.ownership?.canEverUseKey(keyId) === true,
    })
    this.containers = new ContainerInteractions(this.map, {
      canUseKey: (actor, keyId) => this.ownership?.hasKey(actor, keyId) === true,
    })
    const spawn = this.map.getStartLocation()
    // Never let an actor's converted file move the authoritative spawn or let
    // a client select it. Fail closed if this checkpoint does not fit the map.
    if (this.map.isTileBlocked(spawn)) throw new Error(`Authoritative spawn is blocked or absent on ${this.mapId}`)
    this.player = await this.world.addPlayer(spawn, this.map)
    this.assertWorldLoading()
    if (this.player.id !== ACTOR_ID || !this.player.base) throw new Error('Authoritative actor failed to load')
    const sourceWorld = authorityEntities(this.map).map(entity => ({ sourcePath: entity.sourcePath, mapId: entity.map.id!, type: entity.base.type,
      prototype: entity.base.prototype, role: entity === this.player ? 'controlled-prototype' as const : 'source' as const }))
    // The exact original registry describes source instances before startup
    // births. Validate both independent opt-ins against that same source world.
    const originalContent = await loadOriginalConversationContent(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalConversations.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
    })
    const startup = await loadOriginalStartup(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalStartup.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
    })
    const generatorContent = await loadOriginalGenerators(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalGenerators.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
      entities: new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity])),
    })
    const inventorySources = await loadOriginalInventorySources(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalInventorySources.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
      entities: new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity])),
    })
    const merchantInventoryDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalMerchantInventory.json', 1024 * 1024)
    if (merchantInventoryDocument !== null && merchantInventoryDocument !== undefined) {
      if (!generatorContent) throw new Error('Original merchant inventory requires its reviewed generator source')
      // Capture before startup births or mutable inventory services. Loading
      // these facts grants no access to stock and admits no dialogue target.
      const content = await loadOriginalMerchantInventory(merchantInventoryDocument, {
        readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
        entities: new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity])), generator: generatorContent, inventorySources,
      })
      if (!content) throw new Error('Declared original merchant inventory did not load')
      this.assertWorldLoading()
      this.merchantInventoryContent = content
    }
    this.inventoryRecipeContent = await loadOriginalInventoryRecipes(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalInventoryRecipes.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename),
    })
    if (this.inventoryRecipeContent && (!this.merchantInventoryContent || this.inventoryRecipeContent.recipes.length !== 1 ||
      this.inventoryRecipeContent.recipes[0]!.id !== this.merchantInventoryContent.stockRecipe)) throw new Error('Original item births require the reviewed merchant recipe closure')
    const calendarContent = await loadOriginalCalendar(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalCalendar.json', 16384), {
      readBytes: filename => this.assetLoader.loadFile(filename),
    })
    if (generatorContent && !calendarContent) throw new Error('Original generator AI requires its reviewed module calendar')
    if (calendarContent) this.calendar = new OriginalCalendar(calendarContent)
    const creationRules = parseCreationRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Creation.json', 1024 * 1024))
    const progressionRules = await loadOptionalRules(this.assetLoader, dataPath, 'rules/Progression.json', 16384)
    this.progression = new CharacterProgression(this.player, progressionRules, creationRules)
    const campaignDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalCampaign.json', 1024 * 1024)
    if (campaignDocument !== null && campaignDocument !== undefined) {
      if (!originalContent || !calendarContent || creationRules || !this.progression.supported) throw new Error('Original campaign requires its reviewed neutral PC, social source and calendar')
      // Explicit modern host policy for this source profile. Difficulty is
      // fixed for a world and included in campaign/content identities.
      const campaign = await loadOriginalCampaignContent(campaignDocument, { readBytes: filename => this.assetLoader.loadFile(filename),
        readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld, calendar: calendarContent, difficulty: 1 })
      if (!campaign) throw new Error('Declared original campaign did not load')
      this.originalCampaignContent = campaign
      this.originalCampaign = new OriginalCampaignState(campaign)
      this.progression.bindOriginalQuests(Object.fromEntries(campaign.quests.map(quest => [quest.id, quest.experience])), () => this.originalCampaign!.rewardedQuestIds(this.player.id))
    }
    if (startup && creationRules) throw new Error('Original startup requires the reviewed default character; creation profiles need their own complete initialization sequence')
    if (startup) {
      if (!this.progression.supported || !this.progression.baseline || deriveNeutralStats(this.progression.baseline.attributes, this.progression.baseline.level).carryWeight !== startup.carryCapacity ||
        this.progression.baseline.level !== 1 || this.progression.baseline.experiencePoints !== 0 || this.progression.baseline.unspentPoints !== 5 ||
        ATTRIBUTE_IDS.some(id => this.progression.baseline!.attributes[id] !== 8)) throw new Error('Original startup requires the matching reviewed live default progression and carrying profile')
      for (const name of ['gold', 'clothing', 'fallbackClothing'] as const) {
        const id = String(startup.templates[name].prototypeId)
        if (!this.world.entityManager.prototypes.has(id)) await this.world.entityManager.loadPrototype(id, startup.runtimePaths[name])
        this.assertWorldLoading()
      }
      this.assertWorldLoading()
      this.startingInventory = new OriginalStartingInventory(startup.content)
      this.startingInventoryPending = this.startingInventory.prepare(createOriginalStartingInventoryEcsHost({ actor: this.player,
        manager: this.world.entityManager as unknown as OriginalStartingInventoryEcsOptions['manager'], content: startup.content, templates: startup.templates, carryCapacity: startup.carryCapacity }))
      this.startingInventoryPending.apply()
    }
    const starterMarker = this.startingInventory?.snapshot()
    const containerPolicy = (entity: AuthorityEntity) => {
      const state = this.containers.states.get(entity.sourcePath)
      return state && this.containers.present(state) ? this.containers.policy(state) :
        { code: 'UNSUPPORTED_CONTAINER', message: 'Container was not verified for item transfers' }
    }
    const equipmentRules = parseEquipmentRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Equipment.json', 1024 * 1024))
    this.ownership = new InventoryOwnership(this.map, this.player, { containerPolicy, inventorySources,
      ...(generatorContent ? { reviewedUnlistedItems: generatorContent.reviewedUnlistedItems.map(member => {
        const entity = authorityEntities(this.map).find(entity => entity.sourcePath === member.sourceId)!
        const owner = authorityEntities(this.map).find(entity => entity.sourcePath === member.ownerId)!
        return { entity: entity as import('./AuthorityTypes').ItemEntity, owner,
          review: () => matchesOriginalGeneratorDocument(entity, member.raw) && this.world.entityManager.entities.get(entity.id) === entity }
      }) } : {}),
      equipmentItems: equipmentRules?.itemIds, isEquipped: id => this.equipment?.containsEquipped(id) === true,
      ...(startup && starterMarker ? { reviewedCarriedArmor: [{ id: starterMarker.clothingId,
        source: starterMarker.clothingPrototypeId === 8069 ? startup.content.clothing : startup.content.fallbackClothing,
        review: entity => entity.sourcePath === starterMarker.clothingId && this.world.entityManager.entities.get(entity.id) === entity &&
          originalStartingInventoryEcsItemMatches(entity, starterMarker.clothingPrototypeId === 8069 ? startup.templates.clothing : startup.templates.fallbackClothing) }] } : {}),
      ...(this.player.critter?.progressionSupported === true ? { getCarryCapacity: () => this.progression?.carryCapacity() ?? null } : {}),
      canAccessContainer: (entity, actor) => {
      const state = this.containers.states.get(entity.sourcePath)
      return state && this.containers.present(state) ? this.containers.access(state, actor) :
        { code: 'UNSUPPORTED_CONTAINER', message: 'Container was not verified for item transfers' }
    } })
    this.ground = new GroundInteractions(this.map, this.ownership)
    // Authored declarative rules affect simulation and belong in the content
    // fingerprint. A missing optional file is safe only with no opted-in NPCs.
    if (creationRules) for (const portrait of creationRules.portraits) {
      const bytes = await this.assetLoader.loadFile(portrait.path)
      if (!bytes || bytes.length < 26 || bytes.length > 1024 * 1024 || !(bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || bytes.subarray(0, 2).toString() === 'BM')) {
        throw new Error('Declared character portrait is missing or invalid')
      }
    }
    const conversationRules = await loadOptionalRules(this.assetLoader, dataPath, 'rules/Conversations.json', 1024 * 1024)
    this.conversations = new ConversationInteractions(this.map, this.ownership, conversationRules, { progression: this.progression })
    if (startup && this.progression.carryCapacity() !== startup.carryCapacity) throw new Error('Original startup live carrying profile differs from its source baseline')
    this.equipment = new AuthorityEquipment(this.map, this.ownership, this.progression, equipmentRules)
    if (this.world.entityManager.systems.size !== 0) throw new Error('Headless host activated legacy systems')
    if (originalContent) this.originalSocial = new OriginalConversationState({ map: this.map, player: this.player, catalog: originalContent.catalog,
      progression: this.progression, targetIds: originalContent.definitions.map(row => row.id), clockMs: () => this.scripts.clockMs,
      areaId: entity => { const originalMapId = this.travelRules?.maps.find(row => row.id === entity.map.id)?.mapListId
        if (!originalMapId) throw new Error('Original dialogue requires its declared MapList binding')
        return originalContent.areas.areaOfObject(originalMapId, [entity.base.location.y, entity.base.location.x]).areaId },
      npcName: id => originalContent.names.npcName(id),
      inventoryNames: (id, draft) => this.ownership.inventoryNames(id, draft),
      ...(this.originalCampaign ? { campaign: this.originalCampaign, campaignServices: this.campaignServices(), partyGold: (ids: readonly string[], draft: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft) => {
        // This Gold profile currently proves only the controlled PC's cache.
        // A party with other holders needs its reviewed native money sweep.
        return ids.length === 1 && ids[0] === this.player.id && this.gold ? this.gold.amount(this.player.sourcePath, draft) : undefined
      } } : {}),
      prepareFollowers: (party, script, orders) => this.preparePartyDraft(party, script, orders),
    })
    const reviewWine = originalContent ? await loadReviewedWineDestruction(this.ownership, dataPath, this.assetLoader) : undefined
    this.itemTransactions = new AuthorityItemTransactions(this.ownership, this.world.entityManager)
    if (this.inventoryRecipeContent) {
      this.inventoryRecipePrototypes = initializeOriginalInventoryRecipePrototypes(this.world.entityManager as unknown as Manager, this.inventoryRecipeContent)
      this.itemBirths = new AuthorityItemBirths({ ownership: this.ownership, factory: this.world.entityManager,
        catalog: this.inventoryRecipeContent, transactions: this.itemTransactions })
    }
    this.items = new AuthorityItemLifecycle({ ownership: this.ownership, reviewItem: entity => reviewWine?.(entity) === true || this.gold?.reviewGold(entity) === true ||
      !!this.itemBirths && (this.itemBirths.reviewItem(entity) || this.merchantInventoryHost?.reviewNativeItem(entity) === true),
      invokeHook: (point, itemId, triggererId, draft, invocation) => {
        const attachmentId = `${itemId}#${point}`, binding = draft.attachmentBinding(attachmentId)
        return binding ? draft.invoke({ scriptId: binding.scriptId, attachmentId, attachmentPoint: point,
          triggererId, attacheeId: itemId, playerId: invocation.playerId ?? null }) : true
      }, stageNpcCheckWield: (id, draft) => {
        if (!this.originalSocial) throw new Error('NPC inventory maintenance requires a reviewed source social profile')
        this.originalSocial.stageNpcCheckWield(id, draft)
      } })
    const goldRules = parseGoldRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Gold.json', 1024 * 1024))
    if (startup && goldRules) throw new Error('Original startup and owned Gold module declarations cannot overlap')
    if (this.merchantInventoryContent) {
      if (!startup || !starterMarker || !generatorContent || !originalContent || !this.originalSocial) throw new Error('Original merchant runtime requires startup, generator and social source services')
      const profile = reviewOriginalGaylin(originalContent.catalog, this.merchantInventoryContent.sourceNpcId)
      const sourceStats = (generatorContent.copySource.npc.raw.Critter as { stats: Record<string, unknown> }).stats
      this.merchantInventoryHost = new OriginalMerchantInventoryHost({ content: this.merchantInventoryContent, generator: generatorContent, startup,
        ownership: this.ownership, gold: () => this.gold ?? null, sourceMember: (entity, universe) => this.npcBirths?.sourceMember(entity, universe) ?? null,
        itemSourceMember: (entity, universe) => this.itemBirths?.sourceMember(entity, universe) ?? null,
        pcCarryCapacity: () => this.progression.carryCapacity(), npcCarryCapacity: entity => {
          const stats = Reflect.get(entity.critter!, 'stats') as Record<string, unknown>
          if (!stats || !Object.entries(sourceStats).every(([key, value]) => Reflect.get(stats, key) === value) || entity.spell && [...entity.spell.flags].length ||
            ['effectIds', 'effectCauses'].some(key => Reflect.has(entity.critter!, key)) || profile.stats[0] !== 8) {
            throw new Error('Original merchant carrying requires unchanged reviewed stats and source effects 79/330/66')
          }
          // Native carry-weight clamp for verified effective ST 8, including
          // the source racial/gender/effect modifiers (raw converted ST is 10).
          return 4000
        }, stageNpcCheckWield: (id, draft) => this.originalSocial!.stageNpcCheckWield(id, draft),
      })
      this.ownership.bindIdentificationProfile(entity => this.merchantInventoryHost!.identificationSource(entity))
      this.ownership.bindOriginalItemGrid(entity => this.merchantInventoryHost!.itemGridSource(entity),
        (snapshot, records) => this.merchantInventoryHost!.validateOwnership(snapshot, records))
    }
    if (startup && starterMarker) this.gold = new AuthorityGold({ ownership: this.ownership, factory: this.world.entityManager, transactions: this.itemTransactions,
      template: { basicPrototypeId: 9056, prototypeId: 9076, raw: startup.templates.gold.raw }, existingIds: [starterMarker.goldId,
        ...(this.merchantInventoryContent ? [this.merchantInventoryContent.initialStockGold.sourceId] : [])],
      insertionProfile: 'original-grid-v1', recipientIds: [this.player.sourcePath, ...(this.merchantInventoryContent ? [this.merchantInventoryContent.stockId] : [])], cacheOwnerIds: [this.player.sourcePath],
      originalGrid: this.merchantInventoryHost?.originalGrid ?? originalStartupGoldGrid(startup, this.ownership, () => this.progression.carryCapacity()),
      ...(this.merchantInventoryHost ? { reviewAdditionalRecipient: (entity: AuthorityEntity, universe?: import('./InventoryOwnership').GoldOwnershipUniverse) => this.merchantInventoryHost!.reviewAdditionalRecipient(entity, universe) } : {}),
      lifecycle: () => this.items,
      invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
        const attachmentId = `${itemId}#${point}`, binding = draft.attachmentBinding(attachmentId)
        return binding ? draft.invoke({ scriptId: binding.scriptId, attachmentId, attachmentPoint: point,
          triggererId, attacheeId: itemId, extraId, playerId: invocation.playerId ?? null }) : true
      } })
    if (goldRules) this.gold = new AuthorityGold({ ownership: this.ownership, factory: this.world.entityManager, transactions: this.itemTransactions,
      template: { basicPrototypeId: goldRules.basicPrototypeId, prototypeId: goldRules.prototypeId, raw: goldRules.template }, existingIds: goldRules.existingIds,
      insertionProfile: goldRules.insertionProfile, recipientIds: goldRules.recipientIds,
      lifecycle: () => this.items,
      invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
        const attachmentId = `${itemId}#${point}`, binding = draft.attachmentBinding(attachmentId)
        return binding ? draft.invoke({ scriptId: binding.scriptId, attachmentId, attachmentPoint: point,
          triggererId, attacheeId: itemId, extraId, playerId: invocation.playerId ?? null }) : true
      } })
    if (this.itemBirths) this.ownership.bindNativeItemProfile(entity => this.itemBirths!.reviewItem(entity) || this.merchantInventoryHost!.reviewNativeItem(entity))
    if (this.itemBirths && this.merchantInventoryHost) {
      // The admitted source5 path ends inside its exact stock Container. The
      // native decay eligibility test is false while held there. This world
      // has no native decay events to import/cancel; ground/junk-pile outcomes
      // need that saved event service before their transfers can be admitted.
      const heldStockDecay = (id: string, draft: ScriptTransactionDraft) => {
        const view = this.ownership.itemView(id, draft), holder = view?.parent ? this.ownership.owners.get(view.parent)?.entity : null
        // Native00468010 permits decay inside basic prototype3023 (runtime
        // 3043), the junk pile. Ordinary stock must not use that exception.
        if (!view || view.destroyed || view.parent !== this.merchantInventoryContent!.stockId || !holder || holder.base.prototype === 3043 || !this.ownership.isNativeItem(id, draft)) {
          throw new Error('Native item decay requires a reviewed held stock outcome; ground and junk-pile events are unavailable')
        }
        this.merchantInventoryHost!.reviewStockContainer(this.ownership.owners.get(view.parent)!.entity)
      }
      this.nativeItemTransfers = new AuthorityWholeItemTransfer({ ownership: this.ownership, lifecycle: this.items,
        insertionHost: (id, recipient, draft) => this.merchantInventoryHost!.nativeItemInsertionHost(id, recipient, draft),
        invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
          const attachmentId = `${itemId}#${point}`, binding = draft.attachmentBinding(attachmentId)
          return binding ? draft.invoke({ scriptId: binding.scriptId, attachmentId, attachmentPoint: point,
            triggererId, attacheeId: itemId, extraId, playerId: invocation.playerId ?? null }) : true
        }, stageNpcCheckWield: (id, draft) => this.originalSocial!.stageNpcCheckWield(id, draft),
        cancelDecay: heldStockDecay, scheduleDecay: (id, _delayMs, draft) => heldStockDecay(id, draft),
      })
    }
    const scriptBindings = await loadOptionalRules(this.assetLoader, dataPath, 'rules/ScriptBindings.json', 4 * 1024 * 1024)
    const scriptModule = await loadOptionalRules(this.assetLoader, dataPath, 'rules/ScriptModule.json', 16384)
    this.scripts = await AuthorityScripts.load({ map: this.map, player: this.player, dataPath,
      manifestPath: this.options.scriptManifestPath, bindings: scriptBindings, descriptor: scriptModule,
      initialFlags: this.options.initialScriptFlags,
      ...(this.merchantInventoryHost ? { randomProfile: 'original-lcg15-v1' as const } : {}),
      items: this.items, ...(this.gold ? { currency: this.gold } : {}), itemObject: (id, draft) => {
        if (this.itemBirths?.isActive(id, draft) === false) return null
        const view = this.ownership.itemView(id, draft)
        return view ? { id, type: view.entity.base.type, prototype: view.entity.base.prototype,
          ...(view.map.id ? { mapId: view.map.id } : {}), location: view.location } : null
      },
      ...(this.originalCampaign ? { campaign: this.campaignService() } : {}),
      ...(originalContent ? { party: { leaderId: (id: string) => this.originalConversations ? this.originalConversations.leaderId(id) : this.originalSocial!.leaderId(id),
        isJilted: (id: string) => this.originalConversations ? this.originalConversations.isJilted(id) : this.originalSocial!.isJilted(id) },
        prepareDialogues: (requests, draft) => { if (!this.originalConversations || !draft) throw new Error('Original dialogue service is unavailable'); return this.originalConversations.prepareDialogues(requests, draft) } } : {}),
      prepareTeleports: (writes, objects, draft) => {
        if (!this.travel) throw new Error('Teleport requires a declared travel world')
        if (writes.length && draft && this.ownership.hasPendingItemLifecycle(draft)) throw new Error('Teleport and item destruction in one script transaction require a reviewed placement policy')
        return this.travel.prepareTeleports(writes, objects, draft)
      }, finalizeDraft: draft => {
        this.inventoryRecipePrototypes?.assertCurrent()
        this.itemTransactions?.finalizeDraft(draft); this.ownership.finalizeDraft(draft); this.originalSocial?.finalizeDraft(draft); this.originalCampaign?.finalizeDraft(draft); this.progression.finalizeDraft(draft); this.finalizePartyDraft(draft)
      }, effects: effect => this.scriptEffects.push(effect) })
    if (generatorContent) {
      const members = generatorContent.sourceIds.map(id => authorityEntities(this.map).find(entity => entity.sourcePath === id)!)
      const map = this.maps.get(generatorContent.mapId)!
      const [x, y] = generatorContent.definition.location
      if (!originalContent || !this.originalSocial || !this.calendar) throw new Error('Native generator AI requires its reviewed social world and calendar')
      const originalAi = new AuthorityOriginalNpcAi({ content: generatorContent, map, player: this.player, scripts: this.scripts,
        calendar: this.calendar, ownership: this.ownership, sourceCatalog: originalContent.catalog,
        lifecycle: entity => ({ dead: entity.combatLife === 'dead' || !this.combat.alive(entity.sourcePath),
          unconscious: entity.combatLife === 'unconscious', dialogue: this.activeConversation?.targetId === entity.sourcePath,
          busy: this.combat.isBusy(entity.sourcePath), turnBased: false }), // This server implements real-time combat only.
        hasNavigation: entity => entity === this.player && !!this.movement || [...this.ais.values()].some(ai => ai.snapshot().brains.some(row => row.id === entity.sourcePath)),
        // This bounded peaceful profile requires no party relationship in
        // either direction, including a newly assigned leader on a target.
        hasFollowers: entity => {
          const id = entity === this.player ? entity.id : entity.sourcePath
          return this.originalSocial!.party.snapshot().members.some(row => row.leaderId === id || row.id === id && row.leaderId !== null)
        },
        critterFlags2: entity => this.originalSocial!.readFlags(entity === this.player ? entity.id : entity.sourcePath).critterFlags2,
        readNpcFlags: (graph, draft) => this.originalSocial!.readFlags(graph.npc.sourcePath, draft).npcFlags,
        stageNpcFlags: (graph, before, after, draft) => this.originalSocial!.stageNativeAiFlags(graph.npc.sourcePath, before, after, draft),
        pcReaction: graph => this.originalSocial!.generatedNpcReaction(graph.npc.sourcePath),
        ...(this.merchantInventoryHost ? { copiedInventory: (graph: import('./OriginalNpcCopyEcs').StagedOriginalNpcCopy, draft?: ScriptTransactionDraft) =>
          this.merchantInventoryHost!.assertCopiedInventory(graph, draft) } : {}),
      })
      this.npcBirths = new AuthorityNpcBirths({ content: generatorContent, map,
        manager: this.world.entityManager as unknown as import('./OriginalNpcCopyEcs').OriginalNpcCopyEcsOptions['manager'],
        npc: members[0]!, children: members.slice(1), ownership: this.ownership, scripts: this.scripts, originalAi, social: this.originalSocial,
        clockGameMs: this.scripts.clockMs, nearestDistance: this.player.map === map ? Math.max(Math.abs(this.player.base.location.x - x), Math.abs(this.player.base.location.y - y)) : null,
        reviewSource: () => members.every((entity, index) => this.world.entityManager.entities.get(entity.id) === entity &&
          matchesOriginalGeneratorDocument(entity, index ? generatorContent.copySource.children[index - 1]!.raw : generatorContent.copySource.npc.raw)),
      })
      const sourceScreen = new Location(x, y).worldToScreen(), frame = generatorContent.artFrame
      const sourceRect = { x: sourceScreen.x - frame.hotspot[0], y: sourceScreen.y - frame.hotspot[1], width: frame.width, height: frame.height }
      // This server approves one fixed 1280x900 interest region following the
      // controlled actor. Observers share it; client camera coordinates grant
      // no ability to force native off-screen births. Both day/night bits are
      // enabled in this reviewed source profile, so the gate is time-neutral.
      this.generatorContext = clockGameMs => {
        const nearby = this.player.map === map, center = this.player.base.location.worldToScreen()
        return { clockGameMs, nearestDistance: nearby ? Math.max(Math.abs(this.player.base.location.x - x), Math.abs(this.player.base.location.y - y)) : null,
          day: this.calendar!.isDay(), generatorDisabled: false, sourceRect,
          viewports: nearby ? [{ x: center.x - 640, y: center.y - 450, width: 1280, height: 900 }] : [], visibility: 'approved-interest-regions-v1' }
      }
    }
    this.combat = new AuthorityCombat(this.map, this.player, this.progression, this.equipment,
      parseCombatRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Combat.json', 1024 * 1024)), {
        canAttackActor: id => id === ACTOR_ID ? !this.movement && !this.activeConversation :
          this.scripts.canRunAi(id) && this.activeConversation?.targetId !== id,
        rewardWrites: ids => this.progression.encounterWritesBatch(ids),
      })
    this.progression.bindEncounters(this.combat.encounterRewards, () => this.combat.completedEncounterIds)
    const packets = new Map(loadAiDoorPermissions(await loadOptionalRules(this.assetLoader, dataPath, 'rules/AiPackets.json', 1024 * 1024)))
    for (const packet of originalContent?.catalog.aiPackets.rows || []) {
      const canOpen = packet.values[16] !== 0
      if (packet.values.length !== 17 || packets.has(packet.id) && packets.get(packet.id) !== canOpen) throw new Error('Original AI packet door permission disagrees with the module projection')
      packets.set(packet.id, canOpen)
    }
    const authoredAi = await loadOptionalRules(this.assetLoader, dataPath, 'rules/AiProfiles.json', 1024 * 1024)
    const originalAi = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalWaypointProfiles.json', 1024 * 1024)
    // Every map receives the immutable world catalogue, including definitions
    // initially owned elsewhere. A migrated NPC keeps its original home.
    const dynamicFollowers = await Promise.all(originalContent?.definitions.map(async row => {
      const entity = authorityEntities(this.map).find(entity => entity.sourcePath === row.id)!
      return { objectId: row.id, policy: 'original-follow-v1' as const, home: [entity.base.location.x, entity.base.location.y] as Position, label: row.label,
        locomotion: await loadOriginalFollowerLocomotion(originalContent!.catalog, entity, this.assetLoader),
        commandRange: 16, stepGameMs: 1000, thinkGameMs: 250, switchMargin: 0.1, minCommitGameMs: 250 }
    }) || [])
    if (dynamicFollowers.length) this.options.tickMs = Math.min(this.options.tickMs, 25)
    for (const [id, map] of this.maps) {
      const aiDoors = new AiDoorActions(map, this.doors, this.scripts, packets, () => {
        this.aiActionsChanged = true; this.invalidateConversations()
      })
      this.aiDoorServices.set(id, aiDoors)
      let originalCatalog = originalAi
      if (this.travelRules && record(originalAi) && Array.isArray(originalAi.bindings)) {
        originalCatalog = { ...originalAi, bindings: originalAi.bindings.filter(row => record(row) &&
          [...map.entityManager.entities.values()].some(entity => entity.sourcePath === row.objectId && entity.map === map)) }
      }
      const waypointProfiles = prepareOriginalWaypointProfiles(map, authoredAi, originalCatalog)
      const ai = new AuthorityAi(map, waypointProfiles.rules, new Map([[this.player.id, this.player]]),
        (x, y) => isAuthorityTileOpaque(map, this.doors, x, y), aiDoors, waypointProfiles.bindings, {
          available: actorId => this.combat.isConscious(actorId),
          busy: actorId => this.combat.isBusy(actorId),
          strike: (actorId, targetId) => {
            try { this.combat.attack(actorId, targetId).apply(); this.aiActionsChanged = true; return true }
            catch (_) { return false }
          },
        }, dynamicFollowers, originalContent ? createOriginalFollowerWorld(map, {
          canOpen: actor => integer(actor.npc?.aiData) && packets.get(actor.npc.aiData) === true,
          sourceOffset: entity => this.ais.get(map.id!)?.originalScreenOffset(entity.sourcePath) ?? null,
          portalPermission: (actor, portal, rotation) => this.originalNearPortalPermission(actor, portal, rotation),
        }) : undefined)
      this.ais.set(id, ai)
    }
    if (originalContent) this.originalConversations = new OriginalConversations({ map: this.map, scripts: this.scripts, world: this.originalSocial!,
      definitions: originalContent.definitions, programs: originalContent.programs, text: originalContent.text,
      mapEpoch: () => this.mapEpoch, mutationRevision: () => this.mutationRevision })
    this.ai = this.ais.get(this.mapId)!
    this.aiDoors = this.aiDoorServices.get(this.mapId)!
    this.companions = this.companionsFor(this.ai)
    this.scriptedUse = new ScriptUseInteractions(this.scripts)
    this.travel = this.travelRules ? new AuthorityTravel(this.travelRules, this.maps, this.player, {
      activeMap: () => this.map,
      canTravel: () => this.combat.canAct(ACTOR_ID) && !this.combat.isBusy(ACTOR_ID),
      blocked: (map, point, off) => this.checkpointLocationBlocked(point[0], point[1],
        new Map([...this.doors.states].map(([id, state]) => [id, state.open])),
        { ...Object.fromEntries([...this.map.entityManager.entities.values()].map(entity => [entity.sourcePath, entity.scriptOff ?? entity.base.flags.has('Off')])), ...off },
        new Map(), undefined, {}, map) || this.ais.get(map.id!)!.isReserved(point),
      activate: map => this.prepareActivation(map),
      preparePartyTravel: (map, point, off, draft) => this.preparePartyTravel(map, point, off, draft),
    }) : null
    this.contentIdentity = createHash('sha256').update(capture.finish(this.mapId)).update(this.scripts.contentIdentity).update(generatorContent?.identity ?? '').update(calendarContent?.identity ?? '').update(this.originalCampaign?.definition.contentIdentity ?? '').update(this.inventoryRecipeContent?.identity ?? '').digest('hex')
    // Names are private presentation only. Text edits must not invalidate an
    // otherwise compatible ownership checkpoint, and never hot-reload rules.
    this.itemDisplay = await loadItemDisplayCatalog(dataPath)
    this.assertWorldLoading()
    // Notification is irreversible even if a local observer throws.
    const startupPublication = this.startingInventoryPending
    this.startingInventoryPending = null
    startupPublication?.publish()
  }

  private get activeConversation() { return this.originalConversations?.active ?? this.conversations?.active ?? null }

  private campaignServices(): Omit<OriginalCampaignHost, 'reaction' | 'adjustReaction'> {
    const character = (id: string, draft: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      if (!this.originalCampaign || !this.originalSocial || id !== this.player.id || this.stopped) throw new Error('Original campaign character is unavailable')
      return this.originalSocial.campaignPrimaryStats(draft)
    }
    return {
      dateTime: draft => { if (!this.calendar) throw new Error('Original campaign calendar is unavailable'); return this.calendar.dateTimeAt(draft.gameClockMs()) },
      awardQuestExperience: (id, questId, amount, completed, draft) => {
        character(id, draft)
        if (!this.combat.alive(id) || this.player.combatLife === 'dead' || this.originalCampaign!.definition.quests.find(quest => quest.id === questId)?.experience !== amount) throw new Error('Unreviewed original quest XP death or reward policy')
        // The captured neutral PC has no XP modifier op in its reviewed
        // source effect. Reward difficulty was fixed when content loaded.
        this.progression.stageOriginalQuestAwards(draft, [questId], completed)
      },
      adjustAlignment: (id, before, delta, draft) => {
        character(id, draft)
        if (delta !== 0 || before !== this.originalCampaign!.player(id, draft).alignment) throw new Error('Original alignment changes require follower reaction flags')
        return before
      },
      effectiveBasicSkill: (id, skill, packed, draft) => {
        if (!this.originalCampaignContent || this.originalCampaignContent.contentIdentity !== this.originalCampaign?.definition.contentIdentity) throw new Error('Original campaign source binding changed')
        return originalCampaignBasicSkill(this.originalCampaignContent, id, skill, packed, character(id, draft))
      },
      trainingChanged: (id, _skill, draft) => {
        // Both the content loader and the live social profile require source
        // background0. Native Educator propagation runs only for background51.
        character(id, draft)
      },
      notify: (notification, draft) => {
        character(notification.playerId, draft)
        draft.enlist({ apply() {}, rollback() {}, publish: () => {
          this.scriptEffects.push({ type: 'message', text: notification.kind === 'quest' ? 'Quest journal updated.' : 'World map updated.', targetId: notification.playerId })
        } })
      },
    }
  }

  private campaignService(): ScriptCampaign {
    const campaign = this.originalCampaign
    if (!campaign) throw new Error('Original campaign is unavailable')
    const host: OriginalCampaignHost = { ...this.campaignServices(),
      reaction: () => { throw new Error('Quest-giver reaction requires its social draft') },
      adjustReaction: () => { throw new Error('Quest-giver reaction requires its social draft') },
    }
    return {
      storyState: draft => campaign.storyState(draft), advanceStory: (value, draft) => campaign.advanceStory(value, draft),
      questState: (id, quest, draft) => campaign.questState(id, quest, draft),
      advanceQuest: (id, quest, state, draft) => { campaign.advanceQuest(id, quest, state, null, draft, host) },
      knowsRumor: (id, rumor, draft) => campaign.knowsRumor(id, rumor, draft), learnRumor: (id, rumor, draft) => campaign.learnRumor(id, rumor, draft, host),
      areaKnown: (id, area, draft) => campaign.areaKnown(id, area, draft), revealArea: (id, area, draft) => campaign.revealArea(id, area, draft, host),
      skillTraining: (id, skill, draft) => campaign.skillTraining(id, skill, draft), train: (id, skill, tier, draft) => { campaign.train(id, skill, tier, draft, host) },
    }
  }
  /** Original Near queries portal permission through Unlock only. Script
   * effects commit even when the default permission is vetoed; opening and Use
   * remain the later movement action. Unsupported lock families fail visibly. */
  private originalNearPortalPermission(actor: AuthorityEntity, portal: AuthorityEntity, rotation: number): OriginalNearPortalPermission {
    const state = this.doors.states.get(portal.sourcePath)
    if (!state || state.entity !== portal || actor.map !== portal.map || !this.doors.present(state)) return 'unsupported'
    // Native Busted exits before Unlock. Its damaged-art lifecycle is outside
    // this reviewed policy; do not execute a hook for an unsupported branch.
    if (portal.portal!.flags.has('Busted')) return 'unsupported'
    const actorMap = actor.map, actorLocation: Position = [actor.base.location.x, actor.base.location.y]
    let hooks: ReturnType<AuthorityScripts['prepareNpcUnlock']> = null
    try {
      hooks = this.scripts.prepareNpcUnlock(state.id, actor)
      hooks?.commit()
      if (hooks) { this.aiActionsChanged = true; this.invalidateConversations() }
    } catch (error) {
      hooks?.rollback()
      throw new OriginalNearUnsupportedError(portal.sourcePath, `Unlock permission failed: ${errorMessage(error)}`)
    }
    try {
      if ((hooks && !hooks.runDefault) || !this.scripts.canRunAi(actor.sourcePath) || actor.base.flags.hasAny(['Destroyed', 'Inventory']) ||
        (actor.scriptOff ?? actor.base.flags.has('Off')) || actor.map !== actorMap || actor.base.location.x !== actorLocation[0] ||
        actor.base.location.y !== actorLocation[1] || portal.map !== actorMap || !this.doors.present(state)) return 'deny'
      const flags = [...portal.portal!.flags]
      if (flags.some(flag => !['Locked', 'NeverLocked'].includes(flag))) return 'unsupported'
      if (flags.includes('NeverLocked') || !flags.includes('Locked')) return 'allow'
      if (!this.originalSocial) return 'unsupported'
      const hasPcLeader = this.originalSocial.party.pcLeaderId(actor.sourcePath) !== null
      if (!hasPcLeader) return 'allow'
      const aid = portal.visual?.getCurrent().rawId
      if (!integer(aid) || aid < 0 || aid > 0xffffffff || aid >>> 28 !== 3) return 'unsupported'
      const portalRotation = aid >>> 11 & 7, adjacent = originalNearPortalAdjacent([portal.base.location.x, portal.base.location.y], portalRotation)
      if (originalNearPortalLockBypass({ actorType: 'npc', hasPcLeader,
        alwaysLocked: false, portalRotation, traversalRotation: rotation,
        portalOutdoor: originalNearTileOutdoor(actor.map.getTile(portal.base.location.x, portal.base.location.y)),
        adjacentOutdoor: originalNearTileOutdoor(actor.map.getTile(...adjacent)) })) return 'allow'
      const inventory = validateOwnership(actor.map, actor)
      if (inventory.code !== undefined) return 'unsupported'
      if (inventory.items.some(item => ['KeyRing', 'Keyring'].includes(item.type))) return 'unsupported'
      const items = new Map(authorityEntities(actor.map).map(entity => [entity.sourcePath, entity]))
      if (inventory.items.some(item => item.type === 'Key' && keyMatchesLock(items.get(item.id)?.key?.keyId, portal.portal!.keyID))) return 'allow'
      return 'deny'
    } finally { hooks?.flushEffects() }
  }
  private preparePartyDraft(party: PartySnapshot, draft: ScriptTransactionDraft, orders: readonly OriginalFollowerOrder[] = []): readonly PreparedScriptParticipant[] {
    if (this.partyDrafts.has(draft)) throw new Error('Party effects already prepared in this draft')
    const state: PartyAiDraft = { party: structuredClone(party), orders: structuredClone(orders), relocations: [] }
    this.partyDrafts.set(draft, state)
    return [{ apply() { if (!state.prepared) throw new Error('Party AI draft was not sealed'); state.prepared.apply() },
      rollback() { state.prepared?.rollback() } }]
  }
  private finalizePartyDraft(draft: ScriptTransactionDraft): void {
    const state = this.partyDrafts.get(draft)
    if (state && this.gold?.hasPendingRegistrations(draft)) throw Object.assign(new Error('Gold creation and party AI changes in one draft require a coordinated registration policy'), { code: 'UNSUPPORTED_OPERATION' })
    if (state) state.prepared = AuthorityAi.prepareWorldFollowers(this.ais, state.party, this.scripts.clockMs, state.relocations, state.orders)
  }
  private preparePartyTravel(map: AuthorityMap, point: Position, off: Readonly<Record<string, boolean>>, draft?: ScriptTransactionDraft): Transaction {
    const pending = draft ? this.partyDrafts.get(draft) : undefined
    const party = pending?.party ?? this.originalSocial?.party.snapshot()
    const ids = party ? travellingFollowers(party, ACTOR_ID) : []
    const entities = new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity]))
    const excluded = new Set(ids)
    const candidateMaps = new Map<string, AuthorityMap | null>(ids.map(id => [id, null]))
    for (const id of ids) {
      const entity = entities.get(id)
      if (!entity || entity.map !== this.map || entity.base.type !== 'Npc' || (this.combat.has(id) && !this.combat.isConscious(id))) throw new Error('Party member cannot use this travel transition')
    }
    const doors = new Map([...this.doors.states].map(([id, state]) => [id, state.open]))
    const pendingOff = { ...Object.fromEntries(authorityEntities(this.map).map(entity => [entity.sourcePath, entity.scriptOff ?? entity.base.flags.has('Off')])), ...off }
    const arrivals = partyArrivalPositions(point, ids, target =>
      this.checkpointLocationBlocked(...target, doors, pendingOff, new Map(), undefined, {}, map, candidateMaps) ||
      this.ais.get(map.id!)!.isReserved(target, undefined, excluded))
    const relocations = [...arrivals].map(([id, location]) => ({ id, mapId: map.id!, location }))
    const placement = preparePartyPlacement([{ entity: this.player, destination: map, position: point },
      ...relocations.map(row => ({ entity: entities.get(row.id)!, destination: map, position: row.location }))])
    const activation = this.prepareActivation(map)
    // Social effects enlist one AI participant. Seal it after the teleport
    // contributes its relocations, rather than preparing conflicting registries.
    if (pending) pending.relocations = relocations
    const ai = !pending && party ? AuthorityAi.prepareWorldFollowers(this.ais, party, this.scripts.clockMs, relocations) : undefined
    let applied = false, finished = false
    return { apply() {
      if (applied || finished) throw new Error('Stale or replayed party travel transaction')
      try { placement.apply(); activation.apply(); ai?.apply(); applied = true }
      catch (error) { finished = true; ai?.rollback(); activation.rollback(); placement.rollback(); throw error }
    }, rollback() {
      if (!applied) { finished = true; return }
      ai?.rollback(); activation.rollback(); placement.rollback(); applied = false; finished = true
    } }
  }
  private invalidateConversations(socket?: object) {
    this.conversations?.invalidate(socket)
    return this.originalConversations?.invalidate(socket) ?? false
  }

  private companionsFor(ai: AuthorityAi) {
    return new AuthorityCompanions(ai, this.player, { paused: () => this.paused,
      blocked: id => this.activeConversation?.targetId === id ? 'Finish the conversation before giving orders' :
        !this.scripts.canRunAi(id) ? 'This companion is controlled by a game script' : null })
  }
  private prepareActivation(map: AuthorityMap): Transaction {
    const ai = this.ais.get(map.id!)!, aiDoors = this.aiDoorServices.get(map.id!)!
    if (!ai || !aiDoors || !this.map.authorityWorld) throw new Error('Destination world services are absent')
    return prepareOwnWrites([[this.map.authorityWorld, 'activeMap', map], [this, 'map', map], [this, 'mapId', map.id],
      [this, 'ai', ai], [this, 'aiDoors', aiDoors], [this, 'companions', this.companionsFor(ai)],
      [this, 'mapEpoch', this.mapEpoch + 1], [this, 'scriptEpoch', this.scriptEpoch + 1],
      [this, 'scriptSequence', 0], [this, 'scriptEffects', []],
      [this, 'lastCommand', this.movement ? { ...this.lastCommand, id: this.movement.commandId, status: 'interrupted',
        code: 'MAP_CHANGED', message: 'World travel interrupted the previous approach' } : this.lastCommand], [this, 'movement', null]])
  }

  async start() {
    if (this.started || this.stopped) throw new Error('Authority server cannot be started twice')
    try {
      await this.loadWorld()
      this.assertWorldLoading()
      this.httpServer = http.createServer((_request, response) => {
        response.writeHead(404, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
        response.end('Not found\n')
      })
      this.io = new Server(this.httpServer, { serveClient: false, maxHttpBufferSize: 4096,
        transports: ['websocket', 'polling'] })
      this.io.use((socket, next) => {
        let code
        const auth = socket.handshake.auth
        if (auth?.version !== PROTOCOL_VERSION) code = 'VERSION_MISMATCH'
        else if (tokenMatches(auth.token, this.ownerToken)) socket.data.role = 'owner'
        else if (tokenMatches(auth.token, this.observerToken)) socket.data.role = 'observer'
        else code = 'UNAUTHORIZED'
        if (code) {
          const error = Object.assign(new Error(code === 'UNAUTHORIZED' ? 'Invalid local session token' : 'Unsupported authority protocol version'), { data: { code } })
          return next(error)
        }
        next()
      })
      this.io.on('connection', socket => this.onConnection(socket))
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => { this.httpServer.off('error', failed); this.startupAbort.signal.removeEventListener('abort', cancelled) }
        const failed = (error: Error) => { cleanup(); reject(error) }
        const cancelled = () => failed(new Error('Authority listener startup was cancelled'))
        this.httpServer.once('error', failed)
        this.startupAbort.signal.addEventListener('abort', cancelled, { once: true })
        if (this.startupAbort.signal.aborted) return cancelled()
        this.httpServer.listen({ port: this.options.port, host: '127.0.0.1', signal: this.startupAbort.signal }, () => { cleanup(); resolve() })
      })
      this.assertWorldLoading()
      this.started = true
      this.revision++
      this.mutationRevision = this.revision
      this.scriptTickAt = performance.now()
      this.timer = setInterval(() => this.advanceSimulation(performance.now()), this.options.tickMs)
      const port = (this.httpServer.address() as AddressInfo).port
      return { host: '127.0.0.1', port, url: `http://127.0.0.1:${port}`,
        version: PROTOCOL_VERSION, mapId: this.mapId,
        ownerToken: this.ownerToken, observerToken: this.observerToken }
    } catch (error) {
      await this.stop()
      throw error
    }
  }

  onConnection(socket: Socket) {
    socket.data.joined = false
    socket.on('disconnect', () => this.invalidateConversations(socket))
    socket.on('authority:join', (request: unknown, acknowledge: unknown) => {
      if (typeof acknowledge !== 'function') return
      if (!record(request) || request.version !== PROTOCOL_VERSION) {
        acknowledge(this.reject(null, 'VERSION_MISMATCH', 'Unsupported authority protocol version'))
        return
      }
      socket.data.joined = true
      socket.join('authority:joined')
      if (socket.data.role === 'owner') socket.join('authority:owner')
      acknowledge({ ok: true, version: PROTOCOL_VERSION, role: socket.data.role,
        mapId: this.mapId, actorId: ACTOR_ID, nextCommandId: this.lastCommandId + 1,
        snapshot: this.getSnapshot() })
    })
    socket.on('authority:command', async (command: unknown, acknowledge: unknown) => {
      if (typeof acknowledge !== 'function') return
      let result
      try { result = await this.command(socket, command) }
      catch (error) {
        console.error('Authority command failed:', errorMessage(error))
        result = this.reject(record(command) ? command.id : undefined, 'INTERNAL_ERROR', 'Host could not process command')
      }
      acknowledge(result)
    })
  }

  reject(id: unknown, code: string, message: string) {
    return { ok: false, version: PROTOCOL_VERSION,
      id: integer(id) && id > 0 ? id : null,
      code, message, reason: message, revision: this.revision }
  }

  command(socket: CommandSocket, input: unknown) {
    const result = this.dispatchCommand(socket, input)
    const stamp = <T extends object>(value: T) => this.travel ? { ...value, mapId: this.mapId, mapEpoch: this.mapEpoch } : value
    return result instanceof Promise ? result.then(stamp) : stamp(result)
  }

  private dispatchCommand(socket: CommandSocket, input: unknown) {
    const raw = record(input) ? input : {}
    if (this.stopped) return this.reject(raw.id, 'SERVER_STOPPED', 'The local server has stopped')
    if (!socket.data.joined) return this.reject(raw.id, 'NOT_JOINED', 'Join the local session before submitting a command')
    if (!record(input) || raw.version !== PROTOCOL_VERSION) return this.reject(raw.id, 'VERSION_MISMATCH', 'Unsupported authority protocol version')
    if (socket.data.role !== 'owner' || raw.actorId !== ACTOR_ID) {
      return this.reject(raw.id, 'FORBIDDEN', 'This session cannot control that actor')
    }
    const travel = raw.type === 'travel'
    const move = raw.type === 'move'
    const use = raw.type === 'use'
    const inspect = raw.type === 'inspect'
    const take = raw.type === 'take'
    const put = raw.type === 'put'
    const takeAll = raw.type === 'take-all'
    const transfer = take || put || takeAll
    const drop = raw.type === 'drop', pickup = raw.type === 'pickup', groundTransfer = drop || pickup
    const companions = raw.type === 'companions', companionOrder = raw.type === 'companion-order'
    const inventory = raw.type === 'inventory'
    const talk = raw.type === 'talk', reply = raw.type === 'reply', closeConversation = raw.type === 'close-conversation', journal = raw.type === 'journal'
    const character = raw.type === 'character'
    const creation = raw.type === 'creation', previewCharacter = raw.type === 'preview-character', createCharacter = raw.type === 'create-character'
    const creationIntention = creation || previewCharacter || createCharacter
    const purchase = raw.type === 'buy-attribute'
    const equip = raw.type === 'equip', unequip = raw.type === 'unequip', combatMode = raw.type === 'combat-mode'
    const equipment = equip || unequip || combatMode
    const combat = raw.type === 'combat', attack = raw.type === 'attack', cancelAttack = raw.type === 'cancel-attack', combatAction = attack || cancelAttack
    const checkpoint = raw.type === 'save' || raw.type === 'load'
    const pause = raw.type === 'pause' || raw.type === 'resume'
    const allowed = ['version', 'id', 'actorId', 'type', ...(this.travel ? ['mapEpoch'] : []), ...(travel ? ['targetId', 'expectedRevision'] : attack ? ['targetId', 'expectedRevision'] : cancelAttack ? ['expectedRevision'] : equip ? ['itemId', 'slot', 'expectedRevision'] : unequip ? ['slot', 'expectedRevision'] : combatMode ? ['enabled', 'expectedRevision'] : companionOrder ? ['targetId', 'order', 'expectedRevision'] : move ? ['target'] : drop ? ['itemId', 'expectedRevision'] : pickup ? ['targetId', 'expectedRevision'] : takeAll ? ['targetId', 'expectedRevision'] :
      transfer ? ['targetId', 'itemId', 'expectedRevision'] :
      closeConversation ? ['targetId', 'conversationId'] : reply ? ['targetId', 'conversationId', 'optionId', 'expectedRevision'] : purchase ? ['statId', 'expectedRevision'] : createCharacter ? ['build', 'expectedRevision'] : previewCharacter ? ['build'] : use || inspect || talk ? ['targetId'] : [])]
    if ((!creationIntention && !travel && !move && !use && !inspect && !transfer && !groundTransfer && !inventory && !checkpoint && !pause && !talk && !reply && !closeConversation && !journal && !character && !purchase && !companions && !companionOrder && !equipment && !combat && !combatAction) || !integer(raw.id) || raw.id < 1 ||
        (move && (!Array.isArray(raw.target) || raw.target.length !== 2 ||
          !raw.target.every(Number.isSafeInteger))) ||
        ((travel || use || inspect || transfer || pickup || talk || reply || closeConversation || companionOrder || attack) && (typeof raw.targetId !== 'string' || !raw.targetId || raw.targetId.length > 1024)) ||
        (closeConversation && (typeof raw.conversationId !== 'string' || !raw.conversationId || raw.conversationId.length > 128)) ||
        (reply && (typeof raw.conversationId !== 'string' || !raw.conversationId || raw.conversationId.length > 128 ||
          typeof raw.optionId !== 'string' || !raw.optionId || raw.optionId.length > 128 ||
          !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (companionOrder && (!COMPANION_ORDERS.some(order => order === raw.order) || !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (purchase && (!ATTRIBUTE_IDS.some(id => id === raw.statId) || !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (createCharacter && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        ((travel || equipment || combatAction) && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        ((equip || unequip) && !isEquipmentSlot(raw.slot)) ||
        (equip && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
        (combatMode && typeof raw.enabled !== 'boolean') ||
        (drop && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
        (groundTransfer && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (transfer && ((!takeAll && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
          !integer(raw.expectedRevision) || raw.expectedRevision < 0)) || (this.travel && (!integer(raw.mapEpoch) || raw.mapEpoch < 1)) || !exactKeys(raw, allowed)) {
      return this.reject(raw.id, 'INVALID_COMMAND', 'Expected a supported intention with a positive integer id and its exact fields')
    }
    // The exact intention-specific fields above have now been validated.
    const command = raw as unknown as Command
    if (command.id <= this.lastCommandId) return this.reject(command.id, 'REPLAYED_COMMAND', 'Command id has already been consumed')
    this.lastCommandId = command.id
    if (this.travel && command.mapEpoch !== this.mapEpoch) return this.reject(command.id, 'STALE_MAP', 'The active map changed; use the current map snapshot')
    if (this.checkpointBusy) return this.reject(command.id, 'BUSY', 'A checkpoint operation is already in progress')
    if (this.progression.creationRequired && !creationIntention && !character && command.type !== 'load') return this.reject(command.id, 'CREATION_REQUIRED', 'Create a character before entering the world')
    if (creationIntention) return this.characterCreation(command as CreationCommand | PlainCommand)
    if (pause) return this.setPaused(command as PlainCommand)
    if (this.paused && !closeConversation && !checkpoint && !inventory && !journal && !character && !companions && !combat) return this.reject(command.id, 'PAUSED', 'The local game is paused')
    if (this.movement) return this.reject(command.id, 'BUSY', 'The actor is already moving')
    if (!closeConversation && !checkpoint && !inventory && !journal && !character && !companions && !combat && !combatAction && this.combat &&
      (!this.combat.canAct(ACTOR_ID) || this.combat.isBusy(ACTOR_ID))) return this.reject(command.id, 'COMBAT_BUSY', 'The actor cannot do that during this combat action')
    // A successful mutation must also be projectable. Validate immutable gear
    // bindings before committing ownership, script, pose or companion changes;
    // equipment annotations in the private ACK must not fault after a transfer.
    if (!checkpoint && !inventory && !journal && !character && !companions && !purchase) {
      try { this.equipment?.validateCurrent() }
      catch (failure) {
        // Existing inventory, lock and conversation validators retain their
        // own failure semantics when unrelated ownership/build data is bad.
        // A bound gear fault itself must fail before any mutation commits.
        const code = errorCode(failure)
        if (code !== undefined && code !== 'PROGRESSION_UNAVAILABLE') {
          return this.reject(command.id, 'EQUIPMENT_UNAVAILABLE', 'Equipment content could not be safely verified')
        }
      }
    }
    // Closing is a separate lifecycle action and must succeed before another
    // intention mutates character/ownership/placement. A close fault therefore
    // cannot leave an applied purchase behind an unacknowledged command.
    if (!talk && !reply && !closeConversation && !character && !inventory && !journal && !companions && !combat) {
      try { this.originalConversations?.invalidate() }
      catch (error) { return this.reject(command.id, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error)) }
    }
    if (checkpoint) return this.checkpoint(command as PlainCommand)
    if (combat) return this.inspectCombat(command)
    if (combatAction) return this.changeCombat(command as CombatCommand)
    if (companions) return this.inspectCompanions(command)
    if (companionOrder) return this.orderCompanion(command as CompanionOrderCommand)
    if (inventory) return this.inspectInventory(command)
    if (journal) return this.inspectJournal(command)
    if (character) return this.inspectCharacter(command)
    if (purchase) return this.buyAttribute(command as AttributeCommand)
    if (equipment) return this.changeEquipment(command as EquipmentCommand)
    if (talk || reply || closeConversation) return this.converse(socket, command as TargetCommand | ReplyCommand | CloseConversationCommand)
    if (groundTransfer) return this.transferGroundItem(command as GroundCommand)
    if (transfer) return this.transferItem(command as TransferCommand)
    if (inspect) return this.inspectContainer(command as TargetCommand)
    if (travel) return this.travelToExit(command as TravelCommand)
    if (use) return this.useTarget(command as TargetCommand)
    return this.beginMove(command, (command as MoveCommand).target)
  }

  private travelToExit(command: TravelCommand) {
    if (!this.travel || !this.currentRevision(command.expectedRevision)) return this.reject(command.id,
      this.travel ? 'STALE_REVISION' : 'TRAVEL_UNAVAILABLE', 'Refresh the active map before travelling')
    const exit = this.travel.target(command.targetId)
    if (!exit) return this.reject(command.id, 'UNKNOWN_TARGET', 'This exit is not on the active map')
    return this.beginMove(command, [...exit.location], exit.id)
  }
  private activateExit(id: string) {
    const exit = this.travel?.target(id)
    if (!exit) throw new Error('Exit is no longer on this map')
    this.travel!.prepareExit(exit).apply()
    this.invalidateConversations()
    this.lastCommand = { id: this.lastCommand?.id, type: this.lastCommand?.type, status: 'completed', result: { kind: 'travel', targetId: id } }
  }
  private beginMove(command: CommandBase, target: Position, pendingTravelId?: string) {
    const [x, y] = target
    if (x < 0 || y < 0 || x >= this.map.width * Sector.Width || y >= this.map.height * Sector.Height) {
      return this.reject(command.id, 'OUT_OF_BOUNDS', 'Destination is outside the map')
    }
    const origin = this.player.base.location
    if (x === origin.x && y === origin.y) {
      if (pendingTravelId) {
        try { this.activateExit(pendingTravelId) } catch (error) { return this.reject(command.id, 'TRAVEL_UNAVAILABLE', errorMessage(error)) }
      }
      const result = { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', path: [[x, y]] }
      this.lastCommand = { id: command.id, status: 'completed', ...(pendingTravelId ? { type: 'travel', targetId: pendingTravelId, result: { kind: 'travel', targetId: pendingTravelId } } : {}) }
      this.invalidateConversations()
      this.publish()
      return { ...result, revision: this.revision }
    }
    if (this.map.isTileBlocked(x, y)) return this.reject(command.id, 'BLOCKED', 'Destination is blocked, empty or unloaded')
    const path = this.map.pathFind.findPath(origin, new Location(x, y))
      .map((point): Position => [point.x, point.y])
    if (path.length < 2) return this.reject(command.id, 'NO_PATH', 'No walkable path reaches the destination')
    this.movement = { commandId: command.id, path, index: 0, elapsedMs: 0,
      durationMs: STEP_DURATION_MS, startedAt: performance.now(), ...(pendingTravelId ? { pendingTravelId } : {}) }
    this.invalidateConversations()
    this.lastCommand = { id: command.id, status: 'accepted', ...(pendingTravelId ? { type: 'travel', targetId: pendingTravelId } : {}) }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'accepted', path: path.map(point => [...point]), revision: this.revision }
  }

  private applyUse(interactions: DoorInteractions | ContainerInteractions | GroundInteractions | ConversationInteractions | OriginalConversations | ScriptUseInteractions, pending: PendingUse): Outcome<UseResult> {
    if (interactions === this.scriptedUse) {
      if (!this.scriptedUse.validate(pending, this.player)) return { code: 'TARGET_CHANGED', message: 'Scripted object changed during the approach' }
      let script: ReturnType<AuthorityScripts['prepareUse']> = null
      try {
        script = this.scripts.prepareUse(pending.targetId, this.player.id)
        if (!script || script.runDefault) throw new Error('Default Scenery Use is not implemented; this hook must explicitly SkipDefault')
        script.commit(); script.flushEffects(); this.syncAi(); this.aiActionsChanged = false
        return { result: { kind: 'script', targetId: pending.targetId, defaultAction: 'skip' } }
      } catch (error) { script?.rollback(); return { code: 'SCRIPT_FAULT', message: errorMessage(error) } }
    }
    if (interactions instanceof ScriptUseInteractions) return { code: 'SCRIPT_FAULT', message: 'Invalid script interaction binding' }
    if (interactions !== this.doors) return interactions.apply(pending, this.player)
    const defaultAction = this.doors.prepareApply(pending, this.player)
    if (defaultAction.code !== undefined) return defaultAction
    let script: ReturnType<AuthorityScripts['prepareUse']> = null
    try {
      script = this.scripts.prepareUse(pending.targetId, this.player.id)
      script?.commit()
      if (!script || script.runDefault) defaultAction.transaction.apply()
      script?.flushEffects()
      // A committed Off/veto change cancels reservations before the command's
      // snapshot/checkpoint can expose stale autonomous movement.
      this.syncAi()
      this.aiActionsChanged = false // This owner action already publishes a mutation.
      return { result: script && !script.runDefault ? { kind: 'script', targetId: pending.targetId, defaultAction: 'skip' } : defaultAction.result }
    } catch (error) {
      defaultAction.transaction.rollback()
      script?.rollback()
      return { code: 'SCRIPT_FAULT', message: errorMessage(error) }
    }
  }

  useTarget(command: TargetCommand) {
    const interactions = this.doors.states.has(command.targetId) ? this.doors : this.scriptedUse?.has(command.targetId) ? this.scriptedUse :
      this.ownership.items.get(command.targetId)?.groundCapable ? this.ground :
        this.conversations?.targets.has(command.targetId) ? this.conversations : this.originalConversations?.targets.has(command.targetId) ? this.originalConversations : this.containers
    const prepared = interactions.prepare(command.targetId, this.player)
    if (prepared.code !== undefined) return this.reject(command.id, prepared.code, prepared.message)
    const { path, pending } = prepared
    const record = { id: command.id, type: 'use', targetId: command.targetId }
    if (path.length === 1) {
      const applied = this.applyUse(interactions, pending)
      if (applied.code !== undefined) return this.reject(command.id, applied.code, applied.message)
      this.invalidateConversations()
      this.lastCommand = { ...record, status: 'completed', result: applied.result }
      this.publish()
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', targetId: command.targetId, path, result: applied.result, revision: this.revision }
    }
    this.movement = { commandId: command.id, path, index: 0, elapsedMs: 0,
      durationMs: STEP_DURATION_MS, startedAt: performance.now(), pendingUse: pending,
      pendingUseKind: interactions === this.containers ? 'container' : interactions === this.ground ? 'ground' :
        interactions === this.conversations ? 'conversation' : interactions === this.originalConversations ? 'original-conversation' : interactions === this.scriptedUse ? 'script' : 'door' }
    this.invalidateConversations()
    this.lastCommand = { ...record, status: 'accepted' }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'accepted', targetId: command.targetId, path: path.map(point => [...point]), revision: this.revision }
  }

  inspectContainer(command: TargetCommand) {
    const inspected = this.containers.inspect(command.targetId, this.player)
    if (inspected.code !== undefined) return this.reject(command.id, inspected.code, inspected.message)
    // Contents travel only in this owner's acknowledgement. Public snapshots,
    // including later joins and observers, retain a summary without item data.
    const summary = { kind: 'container', targetId: command.targetId }
    this.invalidateConversations()
    this.lastCommand = { id: command.id, type: 'inspect', targetId: command.targetId, status: 'completed', result: summary }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', targetId: command.targetId, result: this.privateItemResult(inspected.result), revision: this.revision }
  }

  inspectInventory(command: CommandBase) {
    const inventory = this.ownership.actorInventory()
    if (inventory.code !== undefined) return this.reject(command.id, inventory.code, inventory.message)
    try { this.equipment?.validateCurrent() }
    catch (_) { return this.reject(command.id, 'EQUIPMENT_UNAVAILABLE', 'Equipment content changed or could not be safely verified') }
    // A private read consumes its command id without invalidating inspected
    // revisions or replacing another client's public completion record.
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: this.privateItemResult({ kind: 'inventory', ...inventory }), revision: this.revision }
  }

  inspectCompanions(command: CommandBase) {
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: this.companions.view(), revision: this.revision }
  }

  inspectCombat(command: CommandBase) {
    try {
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: { kind: 'combat', ...this.combat.privateView() }, revision: this.revision }
    } catch (_) { return this.reject(command.id, 'COMBAT_UNAVAILABLE', 'Combat state could not be safely verified') }
  }

  changeCombat(command: CombatCommand) {
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh combat before issuing another intention')
    let transaction: Transaction | undefined
    let result
    try {
      transaction = command.type === 'attack' ? this.combat.attack(ACTOR_ID, command.targetId) : this.combat.cancel(ACTOR_ID)
      transaction.apply()
      result = { kind: 'combat', ...this.combat.privateView() }
    } catch (error) {
      transaction?.rollback()
      const code = errorCode(error)
      const allowed = ['COMBAT_UNAVAILABLE', 'ATTACK_UNAVAILABLE', 'CANNOT_CANCEL_ATTACK', 'UNKNOWN_COMBAT_ACTOR', 'UNSUPPORTED_COMBAT_WEAPON']
      return this.reject(command.id, typeof code === 'string' && allowed.includes(code) ? code : 'COMBAT_UNAVAILABLE', errorMessage(error))
    }
    this.invalidateConversations()
    this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'combat' } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision }
  }

  changeEquipment(command: EquipmentCommand) {
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh your inventory before changing equipment')
    let transaction: Transaction | undefined, result: ItemResult
    try {
      transaction = command.type === 'equip' ? this.equipment.equip(command.itemId, command.slot) :
        command.type === 'unequip' ? this.equipment.unequip(command.slot) : this.equipment.setCombatMode(command.enabled)
      transaction.apply()
      const inventory = this.ownership.actorInventory()
      if (inventory.code !== undefined) throw Object.assign(new Error(inventory.message), { code: inventory.code })
      result = this.privateItemResult({ kind: command.type, inventory })
    } catch (failure) {
      transaction?.rollback()
      const allowed = ['EQUIPMENT_UNAVAILABLE', 'UNKNOWN_ITEM', 'INVALID_SLOT', 'INCOMPATIBLE_ITEM', 'HANDEDNESS_CONFLICT']
      const code = allowed.includes(String(errorCode(failure))) ? String(errorCode(failure)) : 'EQUIPMENT_UNAVAILABLE'
      return this.reject(command.id, code, code === 'EQUIPMENT_UNAVAILABLE' ? 'Equipment could not be changed safely' : errorMessage(failure))
    }
    this.invalidateConversations()
    this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision }
  }

  orderCompanion(command: CompanionOrderCommand) {
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh companions before giving another order')
    const ordered = this.companions.order(command.targetId, command.order)
    if (ordered.code !== undefined) return this.reject(command.id, ordered.code, ordered.message)
    if (ordered.changed) {
      this.invalidateConversations()
      // Companion identity, leader and selected order remain owner-private.
      this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'companion-order' } }
      this.publish()
    }
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: ordered.result, revision: this.revision }
  }

  inspectJournal(command: CommandBase) {
    try {
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: { kind: 'journal', ...this.conversations.journal(), character: this.progression.view() }, revision: this.revision }
    } catch (_) { return this.reject(command.id, 'QUEST_UNAVAILABLE', 'The quest journal could not be safely read') }
  }

  inspectCharacter(command: CommandBase) {
    try {
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: this.progression.view(), revision: this.revision }
    } catch (_) { return this.reject(command.id, 'PROGRESSION_UNAVAILABLE', 'Character progression could not be safely read') }
  }

  characterCreation(command: CreationCommand | PlainCommand) {
    let transaction: Transaction | undefined
    try {
      if (command.type === 'creation') return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: this.progression.creationView(), revision: this.revision }
      if (command.type === 'preview-character') return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: this.progression.previewCreation(command.build), revision: this.revision }
      if (command.type !== 'create-character') throw new Error('Invalid creation command')
      if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh character creation before accepting a build')
      if (this.movement || this.paused) return this.reject(command.id, 'BUSY', 'The world must be idle before character creation')
      transaction = prepareOwnWrites(this.progression.creationWrites(command.build))
      transaction.apply()
      this.equipment.validateCurrent(); this.combat.validateCurrent()
      const creation = this.progression.creationView(), character = this.progression.view()
      const owned = this.ownership.actorInventory()
      if (owned.code !== undefined) throw Object.assign(new Error(owned.message), { code: owned.code })
      const inventory = this.privateItemResult({ kind: 'inventory', ...owned })
      this.invalidateConversations()
      this.lastCommand = { id: command.id, type: 'create-character', status: 'completed', result: { kind: 'create-character' } }
      this.scriptTickAt = performance.now()
      this.publish()
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed',
        result: { kind: 'create-character', creation, character, inventory }, revision: this.revision }
    } catch (failure) {
      transaction?.rollback()
      const code = errorCode(failure)
      return this.reject(command.id, code === 'INVALID_CREATION' || code === 'CREATION_UNAVAILABLE' ? code : 'CREATION_UNAVAILABLE',
        code === 'INVALID_CREATION' || code === 'CREATION_UNAVAILABLE' ? errorMessage(failure) : 'Character creation could not be safely verified')
    }
  }

  buyAttribute(command: AttributeCommand) {
    try { this.originalConversations?.invalidate() } catch (error) { return this.reject(command.id, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error)) }
    if (!this.currentRevision(command.expectedRevision)) {
      return this.reject(command.id, 'STALE_REVISION', 'The character view changed; refresh it before purchasing')
    }
    let transaction: Transaction | undefined, character: ReturnType<CharacterProgression['view']>
    let inventory: ActorInventory
    try {
      transaction = prepareOwnWrites(this.progression.purchaseWrites(command.statId))
      transaction.apply()
      character = this.progression.view()
      const owned = this.ownership.actorInventory()
      if (owned.code !== undefined) throw Object.assign(new Error(owned.message), { code: owned.code })
      inventory = this.privateItemResult({ kind: 'buy-attribute', inventory: owned }).inventory!
    } catch (failure) {
      transaction?.rollback()
      const code = ['INSUFFICIENT_POINTS', 'ATTRIBUTE_AT_MAX', 'PROGRESSION_UNAVAILABLE', 'INVENTORY_UNAVAILABLE'].includes(String(errorCode(failure))) ?
        String(errorCode(failure)) : 'PROGRESSION_UNAVAILABLE'
      return this.reject(command.id, code, code === 'INSUFFICIENT_POINTS' ? 'Not enough Character Points.' :
        code === 'ATTRIBUTE_AT_MAX' ? 'Attribute is at its maximum.' : code === 'INVENTORY_UNAVAILABLE' ?
          'Carried item weights could not be safely verified.' : 'Character progression could not be safely updated')
    }
    this.invalidateConversations()
    // Attribute choices, balances and derived values stay in the owner's ACK.
    this.lastCommand = { id: command.id, type: 'buy-attribute', status: 'completed', result: { kind: 'buy-attribute' } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed',
      result: { kind: 'buy-attribute', statId: command.statId, character, inventory }, revision: this.revision }
  }

  converse(socket: CommandSocket, command: TargetCommand | ReplyCommand | CloseConversationCommand) {
    if (command.type === 'reply' && !this.currentRevision(command.expectedRevision)) {
      return this.reject(command.id, 'STALE_REVISION', 'The world changed; speak to the NPC again')
    }
    const source = this.originalConversations?.targets.has(command.targetId) ? this.originalConversations : null
    let outcome
    try {
      if (command.type === 'talk') {
        if (source && this.conversations.active && this.conversations.active.socket !== socket) return this.reject(command.id, 'CONVERSATION_BUSY', 'Another owner session is speaking to this NPC')
        if (!source) {
          if (this.originalConversations?.active && this.originalConversations.active.socket !== socket) return this.reject(command.id, 'CONVERSATION_BUSY', 'Another owner session is speaking to this NPC')
          this.originalConversations?.invalidate(socket)
        }
      }
      const service = source ?? this.conversations
      outcome = command.type === 'talk' ? service.talk(command.targetId, socket, this.player) :
        command.type === 'close-conversation' ? service.closeConversation(command, socket, this.player) : service.reply(command as ReplyCommand, socket, this.player)
    } catch (_) {
      return this.reject(command.id, 'QUEST_UNAVAILABLE', 'The conversation could not be safely read')
    }
    if (outcome.code !== undefined) return this.reject(command.id, outcome.code, outcome.message)
    if (source && command.type === 'talk') this.conversations.invalidate()
    const aiChanged = this.ai.cancel(this.activeConversation?.targetId, 'conversation')
    if (outcome.changed) {
      this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
      this.publish()
    } else if (aiChanged) this.publish(false)
    source?.recordRevision(this.mutationRevision)
    const result = source ? { ...outcome.result, journal: this.conversations.journal(), character: this.progression.view(), kind: 'conversation' } : outcome.result
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result, revision: this.revision }
  }

  privateItemResult<T extends ItemResult>(result: T): T {
    // Ownership validation, approach signatures and the immutable ledger retain
    // their generic rows. Only the requesting owner's ACK receives these names.
    const rows = (items: InventoryItem[]) => (this.equipment?.annotate(this.ownership.privateItems(items)) || this.ownership.privateItems(items)).map(row => ({ ...row,
      label: this.itemDisplay?.labelFor(this.ownership.items.get(row.id)?.entity, row.label) || row.label,
      ...(this.ownership.canDrop(row.id) ? { canDrop: true } : {}) }))
    const equipment = this.equipment?.view()
    const equipmentView = equipment?.supported ? { equipment } : {}
    return { ...result, ...(result.kind === 'inventory' ? equipmentView : {}),
      ...(Array.isArray(result.items) ? { items: rows(result.items) } : {}),
      ...(result.ground ? { ground: this.groundDescriptor(result.ground) } : {}),
      ...(result.inventory ? { inventory: { ...result.inventory, items: rows(result.inventory.items), ...equipmentView } } : {}) }
  }

  groundDescriptor(row: GroundItem) {
    return { ...row, label: this.itemDisplay?.labelFor(this.ownership.items.get(row.id)?.entity, row.label) || row.label }
  }

  transferGroundItem(command: GroundCommand) {
    if (!this.currentRevision(command.expectedRevision)) {
      return this.reject(command.id, 'STALE_REVISION', 'The world changed; inspect the current state again')
    }
    const transferred = command.type === 'drop' ? this.ownership.drop(command.itemId) : this.ownership.pickup(command.targetId)
    if (transferred.code !== undefined) return this.reject(command.id, transferred.code, transferred.message)
    this.invalidateConversations()
    // A picked-up identity stops being public in the same committed snapshot.
    // Drop reveals only the item that now visibly exists on the floor.
    this.lastCommand = { id: command.id, type: command.type, status: 'completed',
      result: { kind: command.type, ...(command.type === 'drop' ? { targetId: command.itemId } : {}) } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: this.privateItemResult(transferred.result), revision: this.revision }
  }

  transferItem(command: TransferCommand) {
    if (!this.currentRevision(command.expectedRevision)) {
      return this.reject(command.id, 'STALE_REVISION', 'The inspected world changed; inspect the container again')
    }
    const inspected = this.containers.inspect(command.targetId, this.player)
    if (inspected.code !== undefined) return this.reject(command.id, inspected.code, inspected.message)
    const state = this.containers.states.get(command.targetId)!
    const transferred = command.type === 'take-all' ? this.ownership.takeAll(state.entity) : this.ownership[command.type](state.entity, command.itemId)
    if (transferred.code !== undefined) return this.reject(command.id, transferred.code, transferred.message)
    this.invalidateConversations()
    // Item ids, counts and contents never enter public state or late joins.
    this.lastCommand = { id: command.id, type: command.type, targetId: command.targetId, status: 'completed',
      result: { kind: command.type, targetId: command.targetId } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', targetId: command.targetId, result: this.privateItemResult(transferred.result), revision: this.revision }
  }

  setPaused(command: PlainCommand) {
    if (!this.options.allowPause) return this.reject(command.id, 'PAUSE_UNAVAILABLE', 'This host does not allow pausing')
    this.invalidateConversations()
    const paused = command.type === 'pause'
    if (paused !== this.paused) {
      const now = performance.now()
      if (paused) {
        // Commit all progress through this instant, including an interaction
        // that genuinely completes before the pause. Later ticks are frozen.
        this.advanceSimulation(now)
        this.pausedAt = now
      } else {
        if (this.movement) this.movement.startedAt += Math.max(0, now - this.pausedAt!)
        this.scriptTickAt = now
        this.pausedAt = null
      }
      this.paused = paused
      this.publish()
    }
    // A pause command must not replace the active movement's completion record.
    // Owners observe this separate capability/state and the private ACK instead.
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: { kind: command.type, paused: this.paused }, revision: this.revision }
  }

  createCheckpoint() {
    this.originalConversations?.invalidate()
    let ownership, quests, character, equipment, combat, currency, originalStartup, originalGenerators, originalItems
    try {
      this.inventoryRecipePrototypes?.assertCurrent()
      ownership = this.ownership.checkpointStates()
      currency = this.gold?.checkpoint() ?? null
      originalStartup = this.startingInventory?.snapshot() ?? null
      originalGenerators = this.npcBirths?.snapshot() ?? null
      originalItems = this.itemBirths?.checkpoint() ?? null
      if (this.startingInventory) this.startingInventory.validateCheckpoint(originalStartup)
      quests = this.conversations.checkpointStates()
      character = this.progression.checkpointState()
      equipment = this.equipment.checkpointState()
      combat = this.combat.snapshot()
      this.ownership.validateCheckpointWeight(ownership, this.progression.carryCapacity())
    }
    catch (error) { throw checkpointError('CHECKPOINT_INVALID', error) }
    return { format: CHECKPOINT_FORMAT, version: 29, rulesVersion: RULES_VERSION,
      mapId: this.mapId, contentIdentity: this.contentIdentity, savedAt: new Date().toISOString(),
      actor: { id: ACTOR_ID, location: [this.player.base.location.x, this.player.base.location.y] },
      doors: this.doors.checkpointStates(), ownership, currency, originalStartup, originalGenerators, originalItems, originalCalendar: this.calendar?.snapshot() ?? null, originalCampaign: this.originalCampaign?.snapshot() ?? null, quests, character, equipment, combat, originalSocial: this.originalSocial?.snapshot() ?? null, scripts: this.scripts.snapshot(), ai: AuthorityAi.snapshotWorld(this.ais) }
  }

  validateCheckpoint(document: unknown): CheckpointCandidate {
    if (record(document) && document.format === CHECKPOINT_FORMAT && integer(document.version) && document.version >= 1 && document.version < 29) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    if (!exactKeys(document, ['format', 'version', 'rulesVersion', 'mapId', 'contentIdentity', 'savedAt', 'actor', 'doors', 'ownership', 'currency', 'originalStartup', 'originalGenerators', 'originalItems', 'originalCalendar', 'originalCampaign', 'quests', 'character', 'equipment', 'combat', 'scripts', 'ai', 'originalSocial']) ||
        typeof document.savedAt !== 'string' || !Number.isFinite(Date.parse(document.savedAt)) ||
        new Date(document.savedAt).toISOString() !== document.savedAt ||
        !exactKeys(document.actor, ['id', 'location']) || document.actor.id !== ACTOR_ID ||
        !validPosition(document.actor.location) ||
        typeof document.contentIdentity !== 'string' || !/^[a-f0-9]{64}$/.test(document.contentIdentity)) {
      throw checkpointError('CHECKPOINT_INVALID')
    }
    if (document.format !== CHECKPOINT_FORMAT || document.version !== 29 ||
        document.rulesVersion !== RULES_VERSION || document.contentIdentity !== this.contentIdentity || typeof document.mapId !== 'string' || !this.maps.has(document.mapId)) {
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    }
    const candidateMap = this.maps.get(document.mapId as string)!
    const doors = this.doors.validateCheckpoint(document.doors)
    if (doors.code !== undefined) throw checkpointError('CHECKPOINT_INVALID')
    let ownership, quests, progression, equipment, combat, scripts, worldAi, gold: ReturnType<AuthorityGold['prepareRestore']> | undefined
    let calendar: PreparedOriginalCalendar | undefined
    let campaign: PreparedScriptParticipant | undefined, originalQuestIds: readonly number[] = []
    let npcResources: PreparedNpcBirthResources | undefined, npcBirths: PreparedNpcBirthWorld | undefined, registration: ReturnType<Manager['prepareStagedEntities']> | undefined
    let goldResources: ReturnType<AuthorityGold['stageRestore']> | undefined
    let itemResources: PreparedItemBirthRestoreResources | undefined, itemBirths: PreparedItemBirthRestore | undefined
    let social: readonly PreparedScriptParticipant[] = []
    let candidateParty: ReturnType<OriginalConversationState['snapshot']>['party'] | undefined
    const candidateNpcMaps = new Map<string, AuthorityMap | null>()
    const candidateNpcs = new Map<string, Position>()
    const sectors = new AuthoritySectorPlacement()
    try {
      this.inventoryRecipePrototypes?.assertCurrent()
      if (this.startingInventory) this.startingInventory.validateCheckpoint(document.originalStartup)
      else if (document.originalStartup !== null) throw new Error('Unexpected original startup checkpoint')
      if (this.calendar) {
        if (!record(document.scripts) || !record(document.scripts.engine) || !integer(document.scripts.engine.clockMs)) throw new Error('Missing calendar game clock')
        calendar = this.calendar.prepareRestore(document.originalCalendar, document.scripts.engine.clockMs)
      } else if (document.originalCalendar !== null) throw new Error('Unexpected original calendar checkpoint')
      if (this.originalCampaign) {
        if (!calendar) throw new Error('Missing original campaign calendar')
        const snapshot = this.originalCampaign.validateCheckpoint(document.originalCampaign, calendar.candidate)
        for (const player of snapshot.players) {
          const baseline = this.originalCampaign.definition.players.find(initial => initial.id === player.id)!
          // This first live source profile cannot yet buy original skill
          // points or stage alignment-dependent follower reaction flags.
          if (player.alignment !== baseline.alignment || player.skills.some((packed, index) => packed !== baseline.skills[index])) throw new Error('Unreviewed saved original alignment or training')
        }
        originalQuestIds = Object.freeze(snapshot.players.find(player => player.id === this.player.id)!.quests.filter(quest => quest.rewarded).map(quest => quest.id))
        campaign = this.originalCampaign.prepareRestore(snapshot, calendar.candidate)
      } else if (document.originalCampaign !== null) throw new Error('Unexpected original campaign checkpoint')
      if (this.npcBirths) {
        if (!record(document.scripts) || !record(document.scripts.engine) || !integer(document.scripts.engine.clockMs)) throw new Error('Missing generator game clock')
        npcResources = this.npcBirths.stageRestore(document.originalGenerators, document.scripts.engine.clockMs)
      } else if (document.originalGenerators !== null) throw new Error('Unexpected original generator checkpoint')
      if (this.itemBirths) itemResources = this.itemBirths.stageRestore(document.originalItems, document.ownership)
      else if (document.originalItems !== null) throw new Error('Unexpected original item birth checkpoint')
      if (this.gold) goldResources = this.gold.stageRestore(document.currency, document.ownership)
      else if (document.currency !== null) throw new Error('Unexpected currency checkpoint')
      if (npcResources || itemResources || goldResources) {
        const allocations = [...(npcResources?.allocations ?? []), ...(itemResources?.allocations ?? []), ...(goldResources?.allocations ?? [])]
        registration = this.itemTransactions?.prepareRegistration(allocations) ?? this.world.entityManager.prepareStagedEntities(allocations)
        npcBirths = npcResources?.prepare(registration, sectors)
        itemBirths = itemResources?.prepare(registration, sectors, npcBirths?.universe)
        gold = goldResources?.prepare(sectors, itemBirths?.universe ?? npcBirths?.universe, registration)
      }
      const universe = gold?.universe ?? itemBirths?.universe ?? npcBirths?.universe
      ownership = gold?.ownership ?? this.ownership.validateCheckpoint(document.ownership, sectors, universe)
      scripts = this.scripts.prepareRestore(document.scripts, gold || itemBirths ? id => {
        const item = itemBirths?.getObject(id)
        if (item !== undefined) return item
        const candidate = gold?.getObject(id)
        return candidate === undefined ? this.scripts.engine.host.getObject(id) : candidate
      } : undefined, npcBirths?.scripts)
      if (this.originalSocial) {
        const rows = (document.ownership as ReturnType<InventoryOwnership['checkpointStates']>).destroyed
        const removedNpcHolders = new Set(rows.map(row => (universe?.records ?? this.ownership.items).get(row.id)?.initialOwner).filter((id): id is string => !!id && this.ownership.owners.get(id)?.entity.base.type === 'Npc'))
        const prepared = this.originalSocial.prepareRestore(document.originalSocial, this.originalSocial.checkpointCheckWield(removedNpcHolders), npcBirths?.socialUniverse); social = prepared.participants; candidateParty = prepared.party
      }
      else if (document.originalSocial !== null) throw new Error('Unexpected original social checkpoint')
      // The headless facade refines real ECS entities into the reviewed
      // authority shapes; the Gold service has validated this exact universe.
      const registeredGold = gold?.registration.entityRegistry as unknown as ReadonlyMap<string, AuthorityEntity> | undefined
      const itemRegistry = itemBirths ? reviewItemAiRegistry(registration!.entityRegistry, this.itemBirths!, universe!) : undefined
      worldAi = AuthorityAi.prepareWorldRestore(this.ais, document.ai, scripts.transaction.candidate.clockMs, candidateParty, npcBirths ? undefined : registeredGold, npcBirths?.aiRegistry, itemRegistry)
      for (const [mapId, prepared] of worldAi.byMap) for (const [id, point] of prepared.positions) {
        candidateNpcs.set(id, point); candidateNpcMaps.set(id, this.maps.get(mapId)!)
      }
      quests = this.conversations.validateCheckpoint(document.quests)
      const encounters = this.combat.checkpointEncounters(document.combat)
      const character = this.progression.checkpointCandidate(document.character, document.quests, encounters, originalQuestIds)
      const combatPositions = new Map<string, Position>([...this.map.entityManager.entities.values()]
        .filter(entity => entity.base.type === 'Npc').map(entity => [entity.sourcePath, [entity.base.location.x, entity.base.location.y]]))
      for (const [id, point] of candidateNpcs) combatPositions.set(id, point)
      combatPositions.set(ACTOR_ID, document.actor.location)
      combat = this.combat.prepareRestore(document.combat, scripts.transaction.candidate.clockMs,
        combatPositions, character, new Map([[ACTOR_ID, candidateMap], ...[...candidateNpcMaps].map(([id, map]) => [id, map!] as const)]))
      progression = prepareOwnWrites(this.progression.checkpointWrites(document.character, document.quests, encounters, originalQuestIds))
      equipment = this.equipment.prepareRestore(document.equipment, document.ownership,
        character, universe)
      this.ownership.validateCheckpointWeight(document.ownership,
        this.progression.checkpointCarryCapacity(document.character, document.quests, encounters, originalQuestIds), universe)
      const [x, y] = document.actor.location
      if (x < 0 || y < 0 || x >= candidateMap.width * Sector.Width || y >= candidateMap.height * Sector.Height ||
          this.checkpointLocationBlocked(x, y, doors.candidate, { ...scripts.transaction.candidate.off, ...npcBirths?.off }, candidateNpcs, undefined, combat.lifeById, candidateMap, candidateNpcMaps, npcBirths?.entities as unknown as ReadonlyMap<string, AuthorityEntity>)) throw checkpointError('CHECKPOINT_INVALID')
      for (const [id, prepared] of worldAi.byMap) this.validateAiPlacements(this.maps.get(id)!, prepared, scripts, combat, doors.candidate, candidateMap, document.actor.location, candidateNpcs, candidateNpcMaps, npcBirths?.entities as unknown as ReadonlyMap<string, AuthorityEntity>, npcBirths?.off)
    }
    catch (error) { scripts?.transaction.rollback(); gold?.discard(); goldResources?.discard(); itemResources?.discard(); npcResources?.discard(); calendar?.discard(); throw checkpointError('CHECKPOINT_INVALID', error) }
    return { sectors, social, ...(campaign ? { campaign } : {}), ...(calendar ? { calendar } : {}), ...(registration ? { registration } : {}), ...(npcBirths ? { npcBirths, npcResources } : {}), ...(itemBirths ? { itemBirths, itemResources } : {}), map: candidateMap, worldAi: worldAi!, location: new Location(document.actor.location), doors: doors.candidate, ownership, ...(gold ? { gold } : {}), quests, progression, equipment: equipment!, combat: combat!, scripts: scripts! }
  }

  private validateAiPlacements(map: AuthorityMap, ai: AiRestoreMetadata, scripts: PreparedAuthorityRestore,
    combat: ReturnType<AuthorityCombat['prepareRestore']>, doors: Map<string, boolean>, playerMap: AuthorityMap, playerPoint: Position,
    candidateNpcs: ReadonlyMap<string, Position>, candidateMaps: ReadonlyMap<string, AuthorityMap | null>,
    candidateRegistry: ReadonlyMap<string, AuthorityEntity> = this.map.entityManager.entities, generatedOff: Readonly<Record<string, boolean>> = {}) {
    const candidateOff = { ...scripts.transaction.candidate.off, ...generatedOff }
    const [x, y] = playerPoint
    // Validate all NPC placements and reservations against the restored world,
    // including the restored player, rather than against their current poses.
    const occupied = new Set<string>()
    for (const [id, point] of ai.positions) {
      const disabled = (candidateOff[id] ?? [...candidateRegistry.values()].find(entity => entity.sourcePath === id)!.base.flags.has('Off')) ||
        combat.lifeById[id] === 'dead'
      if ((!disabled && this.checkpointLocationBlocked(point[0], point[1], doors, candidateOff, candidateNpcs, id, combat.lifeById, map, candidateMaps, candidateRegistry)) ||
        (!disabled && (map === playerMap && point[0] === x && point[1] === y))) throw checkpointError('CHECKPOINT_INVALID')
      if (!disabled) occupied.add(point.join(','))
    }
    const reserved = new Set<string>()
    for (const point of ai.reservations) {
      if (reserved.has(point.join(',')) || occupied.has(point.join(',')) || (map === playerMap && point[0] === x && point[1] === y) ||
        this.checkpointLocationBlocked(point[0], point[1], doors, candidateOff, candidateNpcs, undefined, combat.lifeById, map, candidateMaps, candidateRegistry)) throw checkpointError('CHECKPOINT_INVALID')
      reserved.add(point.join(','))
    }
    for (const segment of ai.segments) {
      if (segment.from[0] === segment.to[0] || segment.from[1] === segment.to[1]) continue
      const corners: Position[] = [[segment.from[0], segment.to[1]], [segment.to[0], segment.from[1]]]
      for (const point of corners) {
        if (reserved.has(point.join(',')) || (map === playerMap && point[0] === x && point[1] === y) ||
          this.checkpointLocationBlocked(point[0], point[1], doors, candidateOff, candidateNpcs, undefined, combat.lifeById, map, candidateMaps, candidateRegistry)) throw checkpointError('CHECKPOINT_INVALID')
      }
    }
    for (const pending of ai.pendingDoors) {
      const actor = [...candidateRegistry.values()].find(entity => entity.sourcePath === pending.actorId)
      const origin = ai.positions.get(pending.actorId), door = this.doors.states.get(pending.id)
      const disabled = actor && (candidateOff[pending.actorId] ?? actor.base.flags.has('Off'))
      if (!actor || (candidateMaps.get(pending.actorId) ?? actor.map) !== map || !origin || disabled || !door || !doors.has(pending.id) ||
        door.entity.base.location.x !== pending.location[0] || door.entity.base.location.y !== pending.location[1] ||
        Math.abs(origin[0] - pending.location[0]) + Math.abs(origin[1] - pending.location[1]) !== 1 ||
        !this.aiDoorServices.get(map.id!)!.canRestorePending(actor, pending, candidateMaps.get(pending.actorId) ?? actor.map)) throw checkpointError('CHECKPOINT_INVALID')
    }
    for (const segment of ai.segments) if (combat.lifeById[segment.id] !== undefined && combat.lifeById[segment.id] !== 'conscious') throw checkpointError('CHECKPOINT_INVALID')
  }

  checkpointLocationBlocked(x: number, y: number, candidateDoors: Map<string, boolean>, candidateOff: Readonly<Record<string, boolean>>, candidateNpcs: ReadonlyMap<string, Position> = new Map(), exceptId?: string,
    candidateLife: Readonly<Record<string, string>> = {}, geometry: AuthorityMap = this.map, candidateMaps: ReadonlyMap<string, AuthorityMap | null> = new Map(), candidateRegistry: ReadonlyMap<string, AuthorityEntity> = this.map.entityManager.entities) {
    const tile = geometry.getTile(x, y)
    if (!tile?.type || tile.blocked) return true
    // Inspect the candidate without editing live collision state or moving the
    // player temporarily. The current player occupancy is replaced on load.
    for (const entity of candidateRegistry.values()) {
      const candidatePosition = candidateNpcs.get(entity.sourcePath) || [entity.base.location.x, entity.base.location.y]
      if (entity === this.player || entity.sourcePath === exceptId || (candidateMaps.has(entity.sourcePath) ? candidateMaps.get(entity.sourcePath) : entity.map) !== geometry || !entity.base ||
          candidatePosition[0] !== x || candidatePosition[1] !== y ||
          !['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(entity.base.type) ||
          entity.base.flags.hasAny(['Inventory', 'Destroyed']) || (candidateOff[entity.sourcePath] ?? entity.base.flags.has('Off')) ||
          (candidateLife[entity.sourcePath] ?? entity.combatLife) === 'dead') continue
      const door = this.doors.states.get(entity.sourcePath)
      if (entity.base.type === 'Portal' && door?.artSupported && candidateDoors.has(door.id)) {
        if (candidateDoors.get(door.id)) continue
        return true
      }
      if (!entity.base.flags.has('NoBlock')) return true
    }
    return false
  }

  applyCheckpoint(candidate: CheckpointCandidate) { return this.applyWorldCheckpoint(candidate) }

  private applyWorldCheckpoint(candidate: CheckpointCandidate) {
    let placement: Transaction, activation: Transaction, doors: Transaction
    let sectors: ReturnType<AuthoritySectorPlacement['prepare']>
    try {
      const rows: PartyPlacementRow[] = [{ entity: this.player, destination: candidate.map, position: [candidate.location.x, candidate.location.y] }]
      const entities = new Map([...this.map.entityManager.entities.values()].map(entity => [entity.sourcePath, entity]))
      for (const [mapId, prepared] of candidate.worldAi.byMap) for (const [id, point] of prepared.positions) {
        const entity = entities.get(id), map = this.maps.get(mapId)
        if (!entity || !map || entity.base.type !== 'Npc') throw new Error('Checkpoint NPC placement identity changed')
        rows.push({ entity, destination: map, position: [...point] })
      }
      // PC and NPC restoration must share sector-map candidates. Independently
      // prepared clones can otherwise overwrite another actor's membership.
      placement = preparePartyPlacement(rows, 'validated-overlap', candidate.sectors)
      activation = this.travel ? this.prepareActivation(candidate.map) : prepareOwnWrites([
        [this, 'scriptEpoch', this.scriptEpoch + 1], [this, 'scriptSequence', 0], [this, 'scriptEffects', []], [this, 'movement', null],
      ])
      const writes: OwnWrite[] = []
      for (const [id, open] of candidate.doors) {
        const state = this.doors.states.get(id)!
        writes.push([state, 'open', open]); if (state.artSupported) writes.push([state.entity, 'portalOpen', open])
      }
      doors = prepareOwnWrites(writes)
      sectors = candidate.sectors.prepare()
    } catch (error) { candidate.scripts.transaction.rollback(); candidate.gold?.discard(); candidate.itemResources?.discard(); candidate.npcResources?.discard(); candidate.calendar?.discard(); throw checkpointError('CHECKPOINT_INVALID', error) }
    try {
      placement.apply(); activation.apply(); (candidate.registration ?? candidate.gold?.registration)?.apply(); candidate.ownership.apply(); sectors.apply(); candidate.npcBirths?.apply(); candidate.itemBirths?.metadata.apply(); candidate.gold?.currency.apply(); doors.apply(); candidate.quests.apply()
      candidate.progression.apply(); candidate.campaign?.apply(); candidate.combat.apply(); candidate.equipment.apply()
      for (const participant of candidate.social) participant.apply()
      candidate.worldAi.apply()
      candidate.calendar?.apply()
      this.scripts.restore(candidate.scripts)
      sectors.preflight(true)
      candidate.npcBirths?.assertApplied()
      this.itemBirths?.validateCurrent()
      this.gold?.validateCurrent()
      candidate.campaign?.preflightRollback?.()
      this.scriptTickAt = performance.now()
    } catch (error) {
      this.scripts.rollbackRestore(candidate.scripts)
      candidate.calendar?.rollback()
      candidate.worldAi.rollback()
      for (const participant of [...candidate.social].reverse()) participant.rollback()
      candidate.equipment.rollback(); candidate.combat.rollback(); candidate.campaign?.rollback(); candidate.progression.rollback()
      candidate.quests.rollback(); doors.rollback(); candidate.gold?.currency.rollback(); candidate.itemBirths?.metadata.rollback(); candidate.npcBirths?.rollback(); sectors.rollback(); candidate.ownership.rollback(); (candidate.registration ?? candidate.gold?.registration)?.rollback(); candidate.gold?.discard(); candidate.itemResources?.discard(); candidate.npcResources?.discard(); activation.rollback(); placement.rollback()
      throw checkpointError('CHECKPOINT_INVALID', error)
    }
    // Notifications follow the complete world commit. Delivery cannot turn a
    // successful checkpoint into a replayable partial restore.
    try { candidate.calendar?.publish(); for (const participant of candidate.social) participant.publish?.(); candidate.npcBirths?.publish?.(); (candidate.registration ?? candidate.gold?.registration)?.publish() }
    catch (error) { console.error('World restore publication failed:', errorMessage(error)) }
    finally { candidate.calendar?.discard(); candidate.gold?.discard() }
  }

  async checkpoint(command: PlainCommand) {
    const kind = command.type
    this.invalidateConversations()
    this.checkpointBusy = true
    this.checkpointState = { supported: true, busy: true, lastAction: kind,
      ...(this.checkpointState.savedAt ? { savedAt: this.checkpointState.savedAt } : {}) }
    this.publish()
    try {
      let document
      if (kind === 'save') {
        // Capture once before awaiting disk IO; mutation commands are blocked
        // until the operation completes, independent of client connectivity.
        document = this.createCheckpoint()
        await this.checkpointStore.write(document)
      } else {
        document = await this.checkpointStore.read()
        if (this.stopped) return this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
        const candidate = this.validateCheckpoint(document)
        // Validation above has no side effects. Applying the validated state is
        // synchronous, so no tick/socket can observe a partially restored world.
        this.applyCheckpoint(candidate)
      }
      if (this.stopped) return this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
      const savedAt = (document as { savedAt: string }).savedAt
      const result = { kind, savedAt }
      this.lastCommand = { id: command.id, type: kind, status: 'completed', result }
      this.checkpointBusy = false
      this.checkpointState = { supported: true, busy: false, lastAction: kind, savedAt }
      this.publish()
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result, revision: this.revision }
    } catch (failure) {
      if (this.stopped) return this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
      const failureCode = errorCode(failure)
      const code: CheckpointErrorCode = typeof failureCode === 'string' && Object.hasOwn(CHECKPOINT_ERRORS, failureCode) ? failureCode as CheckpointErrorCode : 'CHECKPOINT_IO_ERROR'
      const message = CHECKPOINT_ERRORS[code]
      this.checkpointBusy = false
      this.checkpointState = { ...this.checkpointState, busy: false, error: { code, message } }
      this.publish()
      return this.reject(command.id, code, message)
    }
  }

  advanceSimulation(now: number) {
    const elapsed = Math.max(0, now - this.scriptTickAt)
    this.scriptTickAt = now
    if (this.stopped || this.paused || this.checkpointBusy || this.progression?.creationRequired) return
    const wasMoving = !!this.movement
    const moved = this.advanceMovement(now, false)
    const movementFinished = wasMoving && !this.movement
    const priorItemLifecycle = this.ownership.lifecycleRevision
    let changed = this.scripts?.tick(elapsed, this.player)
    try {
      if (this.calendar) { const advance = this.calendar.prepareAdvance(this.scripts.clockMs); advance.apply(); advance.publish(); advance.discard() }
    } catch (error) { console.error('Authoritative original calendar halted:', errorMessage(error)); void this.stop(); return }
    try { if (this.npcBirths && this.generatorContext) changed = this.npcBirths.tick(this.generatorContext(this.scripts.clockMs)) || changed }
    catch (error) { console.error('Authoritative original generator halted:', errorMessage(error)); void this.stop(); return }
    changed ||= this.ownership.lifecycleRevision !== priorItemLifecycle
    let combatTick: ReturnType<AuthorityCombat['tick']> | undefined
    try {
      combatTick = this.combat?.tick(this.scripts.clockMs)
      combatTick?.transaction.apply()
    } catch (error) {
      // A corrupt rules binding must not turn into an uncaught timer exception
      // or leave a host running with an uncommitted combat clock.
      combatTick?.transaction.rollback()
      console.error('Authoritative combat halted:', errorMessage(error))
      void this.stop()
      return
    }
    if (this.movement && !this.combat.canAct(ACTOR_ID)) {
      this.lastCommand = { id: this.movement.commandId, status: 'interrupted', code: 'COMBAT_INCAPACITATED', message: 'Combat interrupted movement' }
      this.movement = null
    }
    if (this.originalSocial?.dueWaits().length) {
      try { this.invalidateConversations(); if (this.originalSocial.expireWaits(this.scripts.engine)) changed = true }
      catch (error) { console.error('Authoritative original party halted:', errorMessage(error)); void this.stop(); return }
    }
    const aiChanged = this.syncAi()
    const actionsChanged = this.aiActionsChanged
    this.aiActionsChanged = false
    if (moved || changed || aiChanged || actionsChanged || combatTick?.changed || this.scriptEffects.length) this.publish(movementFinished || changed || actionsChanged || combatTick?.changed || this.scriptEffects.length > 0)
  }

  private syncAi(): boolean {
    let changed = false
    const services = this.ais?.size ? this.ais : new Map([[this.mapId, this.ai]])
    for (const [id, ai] of services) {
      const route = id === this.mapId && this.movement ? this.movement.path.slice(this.movement.index + 1) : []
      const reserved = route[0] || null
      changed = ai?.tick(this.scripts.clockMs, objectId => this.scripts.canRunAi(objectId) &&
        this.activeConversation?.targetId !== objectId && this.combat.canAct(objectId), reserved, route) || changed
    }
    if (this.aiActionsChanged) for (const [mapId, ai] of services) {
      const map = this.maps.get(mapId) ?? this.map
      for (const row of ai.snapshots()) {
        const entity = [...map.entityManager.entities.values()].find(value => value.sourcePath === row.id)
        if (!entity || entity.base.flags.has('DontDraw') || (entity.scriptOff ?? entity.base.flags.has('Off')) || !this.scripts.canRunAi(row.id) || this.activeConversation?.targetId === row.id || !this.combat.canAct(row.id)) {
          changed = ai.cancel(row.id, this.activeConversation?.targetId === row.id ? 'conversation' : 'door-script-gate') || changed
        }
      }
    }
    return changed
  }

  advanceMovement(now: number, publish = true): boolean {
    const movement = this.movement
    if (!movement || this.stopped || this.paused) return false
    const elapsed = Math.max(0, now - movement.startedAt)
    const reached = Math.min(movement.path.length - 1, Math.floor(elapsed / STEP_DURATION_MS))
    while (movement.index < reached) {
      const target = new Location(movement.path[movement.index + 1])
      if (this.map.isTileBlocked(target) || this.ai?.isReserved([target.x, target.y])) {
        this.lastCommand = { ...this.lastCommand, id: movement.commandId, status: 'interrupted',
          code: 'BLOCKED', message: 'The route became blocked during movement' }
        this.movement = null
        if (publish) this.publish()
        return true
      }
      const origin = new Location(this.player.base.location.x, this.player.base.location.y)
      this.map.moveEntity(this.player, origin, target)
      this.player.base.location.set([target.x, target.y])
      movement.index++
      const exit = this.travel?.at([target.x, target.y])
      if (exit) {
        try { this.activateExit(exit.id) }
        catch (error) {
          this.movement = null
          this.lastCommand = { ...this.lastCommand, id: movement.commandId, status: 'interrupted', code: 'TRAVEL_UNAVAILABLE', message: errorMessage(error) }
        }
        if (publish) this.publish()
        return true
      }
    }
    if (movement.index >= movement.path.length - 1) {
      this.movement = null
      if (movement.pendingUse) {
        const interactions = movement.pendingUseKind === 'container' ? this.containers : movement.pendingUseKind === 'ground' ? this.ground :
          movement.pendingUseKind === 'conversation' ? this.conversations : movement.pendingUseKind === 'original-conversation' ? this.originalConversations! : movement.pendingUseKind === 'script' ? this.scriptedUse : this.doors
        const applied = this.applyUse(interactions, movement.pendingUse)
        this.lastCommand = applied.code !== undefined ? { ...this.lastCommand, status: 'interrupted',
          code: applied.code, message: applied.message } :
          { ...this.lastCommand, status: 'completed', result: applied.result }
      } else this.lastCommand = { id: movement.commandId, status: 'completed' }
    } else movement.elapsedMs = elapsed - movement.index * STEP_DURATION_MS
    if (publish) this.publish()
    return true
  }

  getSnapshot() {
    if (!this.player) return null
    const movement = this.movement
    const combat = this.combat?.publicView()
    const npcs = this.ai?.snapshots() || []
    for (const actor of combat?.actors || []) if (actor.id !== ACTOR_ID && !npcs.some(row => row.id === actor.id)) {
      const entity = [...this.map.entityManager.entities.values()].find(value => value.sourcePath === actor.id)!
      npcs.push({ id: actor.id, location: [entity.base.location.x, entity.base.location.y], movement: null, sourcePose: null })
    }
    return { version: PROTOCOL_VERSION, ...(this.progression?.creationRules ? { creationRequired: this.progression.creationRequired } : {}), ...(this.travel ? { mapEpoch: this.mapEpoch, travel: this.travel.projection() } : {}), ...(combat ? { combat } : {}), scriptTargets: this.scriptedUse?.snapshots() || [], scriptEpoch: this.scriptEpoch, scriptObjects: this.scripts?.publicObjects() || [], itemLifecycle: { version: 1, objects: this.ownership?.publicObjects() || [] }, mapId: this.mapId, revision: this.revision, mutationRevision: this.mutationRevision,
      serverTime: Date.now(), npcs, generatedNpcs: this.stopped ? { version: 1, templates: [], objects: [] } : this.npcBirths?.projection() ?? { version: 1, templates: [], objects: [] }, managedNpcs: { version: 1, objects: this.stopped ? [] : AuthorityAi.managedNpcPlacements(this.ais) }, pause: { supported: this.options.allowPause, paused: this.paused }, checkpoint: { ...this.checkpointState,
        ...(this.checkpointState.error ? { error: { ...this.checkpointState.error } } : {}) },
      doors: this.doors?.snapshots() || [], containers: this.containers?.snapshots() || [],
      conversationTargets: [...(this.conversations?.snapshots() || []), ...(this.originalConversations?.snapshots() || [])],
      groundItems: this.ownership?.groundItems().map(row => this.groundDescriptor(row)) || [], actors: [{ id: ACTOR_ID,
        ...(this.equipment?.appearance() || this.progression?.creationAppearance() ? { appearance: { ...this.equipment?.appearance(), ...this.progression?.creationAppearance() } } : {}),
        location: [this.player.base.location.x, this.player.base.location.y],
        movement: movement ? { commandId: movement.commandId,
          path: movement.path.map(point => [...point]), index: movement.index,
          elapsedMs: movement.elapsedMs, durationMs: movement.durationMs,
          progress: movement.index + movement.elapsedMs / movement.durationMs } : null,
        lastCommand: this.lastCommand ? { ...this.lastCommand,
          ...(this.lastCommand.result ? { result: { ...this.lastCommand.result } } : {}) } : null }] }
  }

  /** Poses have their own ordered snapshots without expiring unrelated private
   * interaction views. Every mutation still revalidates its live preconditions. */
  currentRevision(revision: number): boolean {
    return integer(revision) && revision >= this.mutationRevision && revision <= this.revision
  }

  publish(mutated = true) {
    this.revision++
    if (mutated) this.mutationRevision = this.revision
    this.io?.to('authority:joined').emit('authority:snapshot', this.getSnapshot())
    if (this.ownership && this.ownership.lifecycleRevision !== this.publishedItemLifecycleRevision) {
      this.publishedItemLifecycleRevision = this.ownership.lifecycleRevision
      // The owner's private view may contain an initially-held item which
      // intentionally has no public lifecycle row. Publish no item identity.
      this.io?.to('authority:owner').emit('authority:inventory-invalidated', {
        version: PROTOCOL_VERSION, epoch: this.scriptEpoch, revision: this.revision,
      })
    }
    for (const effect of this.scriptEffects.splice(0)) {
      this.io?.to('authority:owner').emit('authority:presentation', { version: PROTOCOL_VERSION, epoch: this.scriptEpoch,
        sequence: ++this.scriptSequence, revision: this.revision, ...effect })
    }
  }

  stop() {
    if (this._stopPromise) return this._stopPromise
    this.stopped = true
    this.merchantInventoryContent = null
    this.merchantInventoryHost = null
    this.startupAbort.abort()
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.movement = null
    this._stopPromise = (async () => {
      // A stopped load may still be awaiting a bounded local read. Let it
      // reach its cancellation gate before tearing down its staged resources.
      await this.loadingWorld?.catch(() => {})
      let startupError: unknown
      try { this.startingInventoryPending?.rollback() } catch (error) { startupError = error }
      this.startingInventoryPending = null
      if (this.io) await new Promise<void>(resolve => this.io.close(() => resolve()))
      else if (this.httpServer?.listening) await new Promise<void>(resolve => this.httpServer.close(() => resolve()))
      if (this.assetLoader) {
        await Promise.all(this.assetLoader.archives.map(archive => new Promise<void>(resolve => archive.close(() => resolve()))))
        this.assetLoader.archives.length = 0
        this.assetLoader.archiveEntries?.clear()
      }
      this.engine?.events.removeAllListeners()
      for (const ai of this.ais.values()) ai.dispose()
      this.ais.clear(); this.aiDoorServices.clear(); this.maps.clear()
      this.npcBirths?.dispose(); this.npcBirths = null
      this.calendar?.dispose(); this.calendar = null
      this.scripts?.dispose()
      this.scriptEffects = []
      this.doors?.clear()
      this.containers?.clear()
      this.originalConversations?.dispose()
      this.conversations?.clear()
      this.combat?.clear()
      this.progression?.clear()
      this.equipment?.clear()
      this.itemBirths?.clear(); this.itemBirths = null
      this.nativeItemTransfers = null
      this.gold?.clear(); this.gold = null
      this.itemTransactions = null; this.inventoryRecipeContent = null; this.inventoryRecipePrototypes = null
      this.ownership?.clear()
      this.itemDisplay = null
      this.world?.entityManager.entities.clear()
      this.world?.entityManager.dynamicEntities.clear()
      if (globals.AGate === this.core) {
        if (this.previousAGate === undefined) delete globals.AGate
        else globals.AGate = this.previousAGate
        if (this.previousLog === undefined) delete globals.lll
        else globals.lll = this.previousLog
        if (this.previousErrorLog === undefined) delete globals.lle
        else globals.lle = this.previousErrorLog
      }
      if (startupError) throw startupError
    })()
    return this._stopPromise
  }
}

export function createAuthorityServer(options: AuthorityOptions) {
  return new AuthorityServer(options)
}
