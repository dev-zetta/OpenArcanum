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
import StreamZip from 'node-stream-zip'
import DoorInteractions from './DoorInteractions'
import AuthorityCompanions from './AuthorityCompanions'
import { COMPANION_ORDERS, type CompanionOrderName } from '../../shared/ai/Companion'
import AuthorityAi, { type PreparedAiRestore } from './AuthorityAi'
import { isAuthorityTileOpaque } from './AuthorityPerception'
import AiDoorActions from './AiDoorActions'
import { loadAiDoorPermissions } from './AiPackets'
import { prepareOriginalWaypointProfiles } from './OriginalWaypointProfiles'
import AuthorityScripts, { type PreparedAuthorityRestore } from './AuthorityScripts'
import type { ScriptPresentation } from '../../shared/scripting/ScriptApi'
import { createHash } from 'node:crypto'
import ContainerInteractions from './ContainerInteractions'
import GroundInteractions from './GroundInteractions'
import ConversationInteractions from './ConversationInteractions'
import CharacterProgression from './CharacterProgression'
import { ATTRIBUTE_IDS } from '../../shared/character/NeutralStats'
import InventoryOwnership, { prepareOwnWrites } from './InventoryOwnership'
import AuthorityEquipment from './AuthorityEquipment'
import { parseEquipmentRules, isEquipmentSlot, type EquipmentSlot } from '../../shared/equipment/Equipment'
import AuthorityCombat from './AuthorityCombat'
import { parseCombatRules } from '../../shared/combat/Combat'
import { loadItemDisplayCatalog } from './ItemDisplayCatalog'
import CheckpointStore from './CheckpointStore'
import { captureContentIdentity, CHECKPOINT_RULES_VERSION as RULES_VERSION } from './ContentIdentity'

export const PROTOCOL_VERSION = 3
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
interface HeadlessWorld { init(options: object): Promise<void>; loadMap(mapId: string): Promise<AuthorityMap>; addPlayer(location: Location): Promise<ActorEntity>; entityManager: { systems: Map<string, unknown>; entities: Map<string, AuthorityEntity>; dynamicEntities: Map<string, AuthorityEntity> } }
// The headless host deliberately provides only the subset consumed by loading
// converted geometry. No renderer, physics or legacy network engine is created.
const HeadlessAssetLoader = AssetLoader as unknown as { new(): AuthorityAssetLoader }
const HeadlessGameWorld = GameWorld as unknown as { new(engine: HeadlessEngine, options: { id: string }): HeadlessWorld }
interface CommandBase { version: number; id: number; actorId: string }
type TargetType = 'use' | 'inspect' | 'talk'
type PlainType = 'combat' | 'companions' | 'inventory' | 'journal' | 'character' | 'save' | 'load' | 'pause' | 'resume'
type TargetCommand = CommandBase & { type: TargetType; targetId: string }
type PlainCommand = CommandBase & { type: PlainType }
type TransferCommand = CommandBase & ({ type: 'take' | 'put'; targetId: string; itemId: string; expectedRevision: number } | { type: 'take-all'; targetId: string; expectedRevision: number })
type GroundCommand = CommandBase & ({ type: 'drop'; itemId: string; expectedRevision: number } | { type: 'pickup'; targetId: string; expectedRevision: number })
type ReplyCommand = CommandBase & { type: 'reply'; targetId: string; conversationId: string; optionId: string; expectedRevision: number }
type AttributeCommand = CommandBase & { type: 'buy-attribute'; statId: AttributeId; expectedRevision: number }
type CompanionOrderCommand = CommandBase & { type: 'companion-order'; targetId: string; order: CompanionOrderName; expectedRevision: number }
type EquipmentCommand = CommandBase & ({ type: 'equip'; itemId: string; slot: EquipmentSlot; expectedRevision: number } |
  { type: 'unequip'; slot: EquipmentSlot; expectedRevision: number } | { type: 'combat-mode'; enabled: boolean; expectedRevision: number })
type MoveCommand = CommandBase & { type: 'move'; target: Position }
type CombatCommand = CommandBase & ({ type: 'attack'; targetId: string; expectedRevision: number } | { type: 'cancel-attack'; expectedRevision: number })
type Command = TargetCommand | PlainCommand | TransferCommand | GroundCommand | ReplyCommand | AttributeCommand | CompanionOrderCommand | EquipmentCommand | MoveCommand | CombatCommand
interface CommandSocket { data: { joined?: boolean; role?: string } }
interface LastCommand { id?: number; type?: string; targetId?: string; status: string; code?: string; message?: string; result?: { kind?: string; targetId?: string; open?: boolean; savedAt?: string; defaultAction?: 'skip' | 'run' } }
interface Movement { commandId: number; path: Position[]; index: number; elapsedMs: number; durationMs: number; startedAt: number; pendingUse?: PendingUse; pendingUseKind?: 'container' | 'ground' | 'conversation' | 'door' }
interface CheckpointStatus { supported: boolean; busy: boolean; lastAction?: string; savedAt?: string; error?: { code: string; message: string } }
interface CheckpointCandidate { location: Location; doors: Map<string, boolean>; ownership: Transaction; quests: Transaction; progression: Transaction; equipment: Transaction; combat: ReturnType<AuthorityCombat['prepareRestore']>; scripts: PreparedAuthorityRestore; ai: PreparedAiRestore }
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
  declare doors: DoorInteractions
  declare containers: ContainerInteractions
  declare ownership: InventoryOwnership
  declare ground: GroundInteractions
  declare progression: CharacterProgression
  declare conversations: ConversationInteractions
  declare player: ActorEntity
  declare companions: AuthorityCompanions
  declare ai: AuthorityAi
  declare aiDoors: AiDoorActions
  private aiActionsChanged = false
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

  async loadWorld() {
    const dataPath = await fs.realpath(this.options.dataPath)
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
    for (const name of ['Prototypes.zip', `${this.mapId}.zip`]) {
      const filename = path.join(dataPath, 'archives', name)
      try { await fs.access(filename) } catch { continue }
      await openGeometryArchive(this.assetLoader, filename)
    }
    const events = new EventEmitter()
    this.engine = { options: { headless: true, standaloneMode: true },
      assetLoader: this.assetLoader, events }
    this.world = new HeadlessGameWorld(this.engine, { id: 'local-authority' })
    await this.world.init({})
    this.map = await this.world.loadMap(this.mapId)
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
    this.player = await this.world.addPlayer(spawn)
    if (this.player.id !== ACTOR_ID || !this.player.base) throw new Error('Authoritative actor failed to load')
    const containerPolicy = (entity: AuthorityEntity) => {
      const state = this.containers.states.get(entity.sourcePath)
      return state && this.containers.present(state) ? this.containers.policy(state) :
        { code: 'UNSUPPORTED_CONTAINER', message: 'Container was not verified for item transfers' }
    }
    const equipmentRules = parseEquipmentRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Equipment.json', 1024 * 1024))
    this.ownership = new InventoryOwnership(this.map, this.player, { containerPolicy,
      equipmentItems: equipmentRules?.itemIds, isEquipped: id => this.equipment?.isEquipped(id) === true,
      ...(this.player.critter?.progressionSupported === true ? { getCarryCapacity: () => this.progression?.carryCapacity() ?? null } : {}),
      canAccessContainer: (entity, actor) => {
      const state = this.containers.states.get(entity.sourcePath)
      return state && this.containers.present(state) ? this.containers.access(state, actor) :
        { code: 'UNSUPPORTED_CONTAINER', message: 'Container was not verified for item transfers' }
    } })
    this.ground = new GroundInteractions(this.map, this.ownership)
    // Authored declarative rules affect simulation and belong in the content
    // fingerprint. A missing optional file is safe only with no opted-in NPCs.
    const progressionRules = await loadOptionalRules(this.assetLoader, dataPath, 'rules/Progression.json', 16384)
    this.progression = new CharacterProgression(this.player, progressionRules)
    const conversationRules = await loadOptionalRules(this.assetLoader, dataPath, 'rules/Conversations.json', 1024 * 1024)
    this.conversations = new ConversationInteractions(this.map, this.ownership, conversationRules, { progression: this.progression })
    this.equipment = new AuthorityEquipment(this.map, this.ownership, this.progression, equipmentRules)
    if (this.world.entityManager.systems.size !== 0) throw new Error('Headless host activated legacy systems')
    const scriptBindings = await loadOptionalRules(this.assetLoader, dataPath, 'rules/ScriptBindings.json', 4 * 1024 * 1024)
    const scriptModule = await loadOptionalRules(this.assetLoader, dataPath, 'rules/ScriptModule.json', 16384)
    this.scripts = await AuthorityScripts.load({ map: this.map, player: this.player, dataPath,
      manifestPath: this.options.scriptManifestPath, bindings: scriptBindings, descriptor: scriptModule,
      initialFlags: this.options.initialScriptFlags, effects: effect => this.scriptEffects.push(effect) })
    this.combat = new AuthorityCombat(this.map, this.player, this.progression, this.equipment,
      parseCombatRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Combat.json', 1024 * 1024)), {
        canAttackActor: id => id === ACTOR_ID ? !this.movement && !this.conversations.active :
          this.scripts.canRunAi(id) && this.conversations.active?.targetId !== id,
        rewardWrites: ids => this.progression.encounterWritesBatch(ids),
      })
    this.progression.bindEncounters(this.combat.encounterRewards, () => this.combat.completedEncounterIds)
    const packets = loadAiDoorPermissions(await loadOptionalRules(this.assetLoader, dataPath, 'rules/AiPackets.json', 1024 * 1024))
    this.aiDoors = new AiDoorActions(this.map, this.doors, this.scripts, packets, () => {
      this.aiActionsChanged = true
      this.conversations.invalidate()
    })
    const waypointProfiles = prepareOriginalWaypointProfiles(this.map,
      await loadOptionalRules(this.assetLoader, dataPath, 'rules/AiProfiles.json', 1024 * 1024),
      await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalWaypointProfiles.json', 1024 * 1024))
    this.ai = new AuthorityAi(this.map, waypointProfiles.rules,
      new Map([[this.player.id, this.player]]), (x, y) => isAuthorityTileOpaque(this.map, this.doors, x, y), this.aiDoors, waypointProfiles.bindings, {
        available: id => this.combat.publicView()?.actors.find(actor => actor.id === id)?.life === 'conscious',
        busy: id => this.combat.isBusy(id),
        strike: (id, targetId) => {
          try { this.combat.attack(id, targetId).apply(); this.aiActionsChanged = true; return true }
          catch (_) { return false }
        },
      })
    this.companions = new AuthorityCompanions(this.ai, this.player, { paused: () => this.paused,
      blocked: id => this.conversations.active?.targetId === id ? 'Finish the conversation before giving orders' :
        !this.scripts.canRunAi(id) ? 'This companion is controlled by a game script' : null })
    this.contentIdentity = createHash('sha256').update(capture.finish(this.mapId)).update(this.scripts.contentIdentity).digest('hex')
    // Names are private presentation only. Text edits must not invalidate an
    // otherwise compatible ownership checkpoint, and never hot-reload rules.
    this.itemDisplay = await loadItemDisplayCatalog(dataPath)
  }

  async start() {
    if (this.started || this.stopped) throw new Error('Authority server cannot be started twice')
    try {
      await this.loadWorld()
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
        this.httpServer.once('error', reject)
        this.httpServer.listen(this.options.port, '127.0.0.1', () => {
          this.httpServer.off('error', reject)
          resolve()
        })
      })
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
    socket.on('disconnect', () => this.conversations?.invalidate(socket))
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
    const raw = record(input) ? input : {}
    if (this.stopped) return this.reject(raw.id, 'SERVER_STOPPED', 'The local server has stopped')
    if (!socket.data.joined) return this.reject(raw.id, 'NOT_JOINED', 'Join the local session before submitting a command')
    if (!record(input) || raw.version !== PROTOCOL_VERSION) return this.reject(raw.id, 'VERSION_MISMATCH', 'Unsupported authority protocol version')
    if (socket.data.role !== 'owner' || raw.actorId !== ACTOR_ID) {
      return this.reject(raw.id, 'FORBIDDEN', 'This session cannot control that actor')
    }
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
    const talk = raw.type === 'talk', reply = raw.type === 'reply', journal = raw.type === 'journal'
    const character = raw.type === 'character'
    const purchase = raw.type === 'buy-attribute'
    const equip = raw.type === 'equip', unequip = raw.type === 'unequip', combatMode = raw.type === 'combat-mode'
    const equipment = equip || unequip || combatMode
    const combat = raw.type === 'combat', attack = raw.type === 'attack', cancelAttack = raw.type === 'cancel-attack', combatAction = attack || cancelAttack
    const checkpoint = raw.type === 'save' || raw.type === 'load'
    const pause = raw.type === 'pause' || raw.type === 'resume'
    const allowed = ['version', 'id', 'actorId', 'type', ...(attack ? ['targetId', 'expectedRevision'] : cancelAttack ? ['expectedRevision'] : equip ? ['itemId', 'slot', 'expectedRevision'] : unequip ? ['slot', 'expectedRevision'] : combatMode ? ['enabled', 'expectedRevision'] : companionOrder ? ['targetId', 'order', 'expectedRevision'] : move ? ['target'] : drop ? ['itemId', 'expectedRevision'] : pickup ? ['targetId', 'expectedRevision'] : takeAll ? ['targetId', 'expectedRevision'] :
      transfer ? ['targetId', 'itemId', 'expectedRevision'] :
      reply ? ['targetId', 'conversationId', 'optionId', 'expectedRevision'] : purchase ? ['statId', 'expectedRevision'] : use || inspect || talk ? ['targetId'] : [])]
    if ((!move && !use && !inspect && !transfer && !groundTransfer && !inventory && !checkpoint && !pause && !talk && !reply && !journal && !character && !purchase && !companions && !companionOrder && !equipment && !combat && !combatAction) || !integer(raw.id) || raw.id < 1 ||
        (move && (!Array.isArray(raw.target) || raw.target.length !== 2 ||
          !raw.target.every(Number.isSafeInteger))) ||
        ((use || inspect || transfer || pickup || talk || reply || companionOrder || attack) && (typeof raw.targetId !== 'string' || !raw.targetId || raw.targetId.length > 1024)) ||
        (reply && (typeof raw.conversationId !== 'string' || !raw.conversationId || raw.conversationId.length > 128 ||
          typeof raw.optionId !== 'string' || !raw.optionId || raw.optionId.length > 128 ||
          !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (companionOrder && (!COMPANION_ORDERS.some(order => order === raw.order) || !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (purchase && (!ATTRIBUTE_IDS.some(id => id === raw.statId) || !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        ((equipment || combatAction) && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        ((equip || unequip) && !isEquipmentSlot(raw.slot)) ||
        (equip && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
        (combatMode && typeof raw.enabled !== 'boolean') ||
        (drop && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
        (groundTransfer && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (transfer && ((!takeAll && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
          !integer(raw.expectedRevision) || raw.expectedRevision < 0)) || !exactKeys(raw, allowed)) {
      return this.reject(raw.id, 'INVALID_COMMAND', 'Expected a supported intention with a positive integer id and its exact fields')
    }
    // The exact intention-specific fields above have now been validated.
    const command = raw as unknown as Command
    if (command.id <= this.lastCommandId) return this.reject(command.id, 'REPLAYED_COMMAND', 'Command id has already been consumed')
    this.lastCommandId = command.id
    if (this.checkpointBusy) return this.reject(command.id, 'BUSY', 'A checkpoint operation is already in progress')
    if (pause) return this.setPaused(command as PlainCommand)
    if (this.paused && !checkpoint && !inventory && !journal && !character && !companions && !combat) return this.reject(command.id, 'PAUSED', 'The local game is paused')
    if (this.movement) return this.reject(command.id, 'BUSY', 'The actor is already moving')
    if (!checkpoint && !inventory && !journal && !character && !companions && !combat && !combatAction && this.combat &&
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
    if (talk || reply) return this.converse(socket, command as TargetCommand | ReplyCommand)
    if (groundTransfer) return this.transferGroundItem(command as GroundCommand)
    if (transfer) return this.transferItem(command as TransferCommand)
    if (inspect) return this.inspectContainer(command as TargetCommand)
    if (use) return this.useTarget(command as TargetCommand)
    const [x, y] = (command as MoveCommand).target
    if (x < 0 || y < 0 || x >= this.map.width * Sector.Width || y >= this.map.height * Sector.Height) {
      return this.reject(command.id, 'OUT_OF_BOUNDS', 'Destination is outside the map')
    }
    const origin = this.player.base.location
    if (x === origin.x && y === origin.y) {
      const result = { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', path: [[x, y]] }
      this.lastCommand = { id: command.id, status: 'completed' }
      this.conversations?.invalidate()
      this.publish()
      return { ...result, revision: this.revision }
    }
    if (this.map.isTileBlocked(x, y)) return this.reject(command.id, 'BLOCKED', 'Destination is blocked, empty or unloaded')
    const path = this.map.pathFind.findPath(origin, new Location(x, y))
      .map((point): Position => [point.x, point.y])
    if (path.length < 2) return this.reject(command.id, 'NO_PATH', 'No walkable path reaches the destination')
    this.movement = { commandId: command.id, path, index: 0, elapsedMs: 0,
      durationMs: STEP_DURATION_MS, startedAt: performance.now() }
    this.conversations?.invalidate()
    this.lastCommand = { id: command.id, status: 'accepted' }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'accepted', path: path.map(point => [...point]), revision: this.revision }
  }

  private applyUse(interactions: DoorInteractions | ContainerInteractions | GroundInteractions | ConversationInteractions, pending: PendingUse): Outcome<UseResult> {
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
    const interactions = this.doors.states.has(command.targetId) ? this.doors :
      this.ownership.items.get(command.targetId)?.groundCapable ? this.ground :
        this.conversations?.targets.has(command.targetId) ? this.conversations : this.containers
    const prepared = interactions.prepare(command.targetId, this.player)
    if (prepared.code !== undefined) return this.reject(command.id, prepared.code, prepared.message)
    const { path, pending } = prepared
    const record = { id: command.id, type: 'use', targetId: command.targetId }
    if (path.length === 1) {
      const applied = this.applyUse(interactions, pending)
      if (applied.code !== undefined) return this.reject(command.id, applied.code, applied.message)
      this.conversations?.invalidate()
      this.lastCommand = { ...record, status: 'completed', result: applied.result }
      this.publish()
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', targetId: command.targetId, path, result: applied.result, revision: this.revision }
    }
    this.movement = { commandId: command.id, path, index: 0, elapsedMs: 0,
      durationMs: STEP_DURATION_MS, startedAt: performance.now(), pendingUse: pending,
      pendingUseKind: interactions === this.containers ? 'container' : interactions === this.ground ? 'ground' :
        interactions === this.conversations ? 'conversation' : 'door' }
    this.conversations?.invalidate()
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
    this.conversations?.invalidate()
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
    this.conversations.invalidate()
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
    this.conversations.invalidate()
    this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision }
  }

  orderCompanion(command: CompanionOrderCommand) {
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh companions before giving another order')
    const ordered = this.companions.order(command.targetId, command.order)
    if (ordered.code !== undefined) return this.reject(command.id, ordered.code, ordered.message)
    if (ordered.changed) {
      this.conversations.invalidate()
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

  buyAttribute(command: AttributeCommand) {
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
    this.conversations.invalidate()
    // Attribute choices, balances and derived values stay in the owner's ACK.
    this.lastCommand = { id: command.id, type: 'buy-attribute', status: 'completed', result: { kind: 'buy-attribute' } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed',
      result: { kind: 'buy-attribute', statId: command.statId, character, inventory }, revision: this.revision }
  }

  converse(socket: CommandSocket, command: TargetCommand | ReplyCommand) {
    if (command.type === 'reply' && !this.currentRevision(command.expectedRevision)) {
      return this.reject(command.id, 'STALE_REVISION', 'The world changed; speak to the NPC again')
    }
    let outcome
    try {
      outcome = command.type === 'talk' ? this.conversations.talk(command.targetId, socket, this.player) :
        this.conversations.reply(command as ReplyCommand, socket, this.player)
    } catch (_) {
      this.conversations.invalidate()
      return this.reject(command.id, 'QUEST_UNAVAILABLE', 'The conversation could not be safely read')
    }
    if (outcome.code !== undefined) return this.reject(command.id, outcome.code, outcome.message)
    const aiChanged = this.ai.cancel(this.conversations.active?.targetId, 'conversation')
    if (outcome.changed) {
      // A reply's effects and held-item conditions remain owner-private. Public
      // completion cannot reveal the journal, choices or inventory possession.
      this.lastCommand = { id: command.id, type: 'reply', status: 'completed', result: { kind: 'reply' } }
      this.publish()
    } else if (aiChanged) this.publish(false)
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: outcome.result, revision: this.revision }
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
    this.conversations?.invalidate()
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
    this.conversations?.invalidate()
    // Item ids, counts and contents never enter public state or late joins.
    this.lastCommand = { id: command.id, type: command.type, targetId: command.targetId, status: 'completed',
      result: { kind: command.type, targetId: command.targetId } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', targetId: command.targetId, result: this.privateItemResult(transferred.result), revision: this.revision }
  }

  setPaused(command: PlainCommand) {
    if (!this.options.allowPause) return this.reject(command.id, 'PAUSE_UNAVAILABLE', 'This host does not allow pausing')
    this.conversations?.invalidate()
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
    let ownership, quests, character, equipment, combat
    try {
      ownership = this.ownership.checkpointStates()
      quests = this.conversations.checkpointStates()
      character = this.progression.checkpointState()
      equipment = this.equipment.checkpointState()
      combat = this.combat.snapshot()
      this.ownership.validateCheckpointWeight(ownership, this.progression.carryCapacity())
    }
    catch (error) { throw checkpointError('CHECKPOINT_INVALID', error) }
    return { format: CHECKPOINT_FORMAT, version: 13, rulesVersion: RULES_VERSION,
      mapId: this.mapId, contentIdentity: this.contentIdentity, savedAt: new Date().toISOString(),
      actor: { id: ACTOR_ID, location: [this.player.base.location.x, this.player.base.location.y] },
      doors: this.doors.checkpointStates(), ownership, quests, character, equipment, combat, scripts: this.scripts.snapshot(), ai: this.ai.snapshot() }
  }

  validateCheckpoint(document: unknown): CheckpointCandidate {
    if (record(document) && document.format === CHECKPOINT_FORMAT && integer(document.version) && document.version >= 1 && document.version < 13) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    if (!exactKeys(document, ['format', 'version', 'rulesVersion', 'mapId', 'contentIdentity', 'savedAt', 'actor', 'doors', 'ownership', 'quests', 'character', 'equipment', 'combat', 'scripts', 'ai']) ||
        typeof document.savedAt !== 'string' || !Number.isFinite(Date.parse(document.savedAt)) ||
        new Date(document.savedAt).toISOString() !== document.savedAt ||
        !exactKeys(document.actor, ['id', 'location']) || document.actor.id !== ACTOR_ID ||
        !validPosition(document.actor.location) ||
        typeof document.contentIdentity !== 'string' || !/^[a-f0-9]{64}$/.test(document.contentIdentity)) {
      throw checkpointError('CHECKPOINT_INVALID')
    }
    if (document.format !== CHECKPOINT_FORMAT || document.version !== 13 ||
        document.rulesVersion !== RULES_VERSION || document.contentIdentity !== this.contentIdentity || document.mapId !== this.mapId) {
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    }
    const doors = this.doors.validateCheckpoint(document.doors)
    if (doors.code !== undefined) throw checkpointError('CHECKPOINT_INVALID')
    let ownership, quests, progression, equipment, combat, scripts, ai
    try {
      scripts = this.scripts.prepareRestore(document.scripts)
      ai = this.ai.prepareRestore(document.ai, scripts.transaction.candidate.clockMs)
      ownership = this.ownership.validateCheckpoint(document.ownership)
      quests = this.conversations.validateCheckpoint(document.quests)
      const encounters = this.combat.checkpointEncounters(document.combat)
      const character = this.progression.checkpointCandidate(document.character, document.quests, encounters)
      const combatPositions = new Map<string, Position>([...this.map.entityManager.entities.values()]
        .filter(entity => entity.base.type === 'Npc').map(entity => [entity.sourcePath, [entity.base.location.x, entity.base.location.y]]))
      for (const [id, point] of ai.positions) combatPositions.set(id, point)
      combatPositions.set(ACTOR_ID, document.actor.location)
      combat = this.combat.prepareRestore(document.combat, scripts.transaction.candidate.clockMs,
        combatPositions, character)
      progression = prepareOwnWrites(this.progression.checkpointWrites(document.character, document.quests, encounters))
      equipment = this.equipment.prepareRestore(document.equipment, document.ownership,
        character)
      this.ownership.validateCheckpointWeight(document.ownership,
        this.progression.checkpointCarryCapacity(document.character, document.quests, encounters))
    }
    catch (error) { throw checkpointError('CHECKPOINT_INVALID', error) }
    const [x, y] = document.actor.location
    if (x < 0 || y < 0 || x >= this.map.width * Sector.Width || y >= this.map.height * Sector.Height ||
        this.checkpointLocationBlocked(x, y, doors.candidate, scripts!.transaction.candidate.off, ai!.positions, undefined, combat!.lifeById)) throw checkpointError('CHECKPOINT_INVALID')
    // Validate all NPC placements and reservations against the restored world,
    // including the restored player, rather than against their current poses.
    const occupied = new Set<string>()
    for (const [id, point] of ai!.positions) {
      const disabled = (scripts!.transaction.candidate.off[id] ?? [...this.map.entityManager.entities.values()].find(entity => entity.sourcePath === id)!.base.flags.has('Off')) ||
        combat!.lifeById[id] === 'dead'
      if ((!disabled && this.checkpointLocationBlocked(point[0], point[1], doors.candidate, scripts!.transaction.candidate.off, ai!.positions, id, combat!.lifeById)) ||
        (!disabled && (point[0] === x && point[1] === y))) throw checkpointError('CHECKPOINT_INVALID')
      if (!disabled) occupied.add(point.join(','))
    }
    const reserved = new Set<string>()
    for (const point of ai!.reservations) {
      if (reserved.has(point.join(',')) || occupied.has(point.join(',')) || (point[0] === x && point[1] === y) ||
        this.checkpointLocationBlocked(point[0], point[1], doors.candidate, scripts!.transaction.candidate.off, ai!.positions, undefined, combat!.lifeById)) throw checkpointError('CHECKPOINT_INVALID')
      reserved.add(point.join(','))
    }
    for (const segment of ai!.segments) {
      if (segment.from[0] === segment.to[0] || segment.from[1] === segment.to[1]) continue
      const corners: Position[] = [[segment.from[0], segment.to[1]], [segment.to[0], segment.from[1]]]
      for (const point of corners) {
        if (reserved.has(point.join(',')) || (point[0] === x && point[1] === y) ||
          this.checkpointLocationBlocked(point[0], point[1], doors.candidate, scripts!.transaction.candidate.off, ai!.positions, undefined, combat!.lifeById)) throw checkpointError('CHECKPOINT_INVALID')
      }
    }
    for (const pending of ai!.pendingDoors) {
      const actor = [...this.map.entityManager.entities.values()].find(entity => entity.sourcePath === pending.actorId)
      const origin = ai!.positions.get(pending.actorId), door = this.doors.states.get(pending.id)
      const disabled = actor && (scripts!.transaction.candidate.off[pending.actorId] ?? actor.base.flags.has('Off'))
      if (!actor || !origin || disabled || !door || !doors.candidate.has(pending.id) ||
        door.entity.base.location.x !== pending.location[0] || door.entity.base.location.y !== pending.location[1] ||
        Math.abs(origin[0] - pending.location[0]) + Math.abs(origin[1] - pending.location[1]) !== 1 ||
        !this.aiDoors.canRestorePending(actor, pending)) throw checkpointError('CHECKPOINT_INVALID')
    }
    for (const segment of ai!.segments) if (combat!.lifeById[segment.id] !== undefined && combat!.lifeById[segment.id] !== 'conscious') throw checkpointError('CHECKPOINT_INVALID')
    return { location: new Location(document.actor.location), doors: doors.candidate, ownership, quests, progression, equipment: equipment!, combat: combat!, scripts: scripts!, ai: ai! }
  }

  checkpointLocationBlocked(x: number, y: number, candidateDoors: Map<string, boolean>, candidateOff: Readonly<Record<string, boolean>>, candidateNpcs: ReadonlyMap<string, Position> = new Map(), exceptId?: string,
    candidateLife: Readonly<Record<string, string>> = {}) {
    const tile = this.map.getTile(x, y)
    if (!tile?.type || tile.blocked) return true
    // Inspect the candidate without editing live collision state or moving the
    // player temporarily. The current player occupancy is replaced on load.
    for (const entity of this.map.entityManager.entities.values()) {
      const candidatePosition = candidateNpcs.get(entity.sourcePath) || [entity.base.location.x, entity.base.location.y]
      if (entity === this.player || entity.sourcePath === exceptId || entity.map !== this.map || !entity.base ||
          candidatePosition[0] !== x || candidatePosition[1] !== y ||
          !['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(entity.base.type) ||
          entity.base.flags.hasAny(['Inventory', 'Destroyed']) || (candidateOff[entity.sourcePath] ?? entity.base.flags.has('Off')) ||
          candidateLife[entity.sourcePath] === 'dead') continue
      const door = this.doors.states.get(entity.sourcePath)
      if (entity.base.type === 'Portal' && door?.artSupported && candidateDoors.has(door.id)) {
        if (candidateDoors.get(door.id)) continue
        return true
      }
      if (!entity.base.flags.has('NoBlock')) return true
    }
    return false
  }

  applyCheckpoint(candidate: CheckpointCandidate) {
    const origin = new Location(this.player.base.location.x, this.player.base.location.y)
    const sourceTile = this.map.getTile(origin.x, origin.y)
    const targetTile = this.map.getTile(candidate.location.x, candidate.location.y)
    const sourcePlayers = sourceTile?.Pc
    if (!sourcePlayers || sourcePlayers[ACTOR_ID] !== this.player) throw checkpointError('CHECKPOINT_INVALID')
    let doors
    try {
      const values: OwnWrite[] = []
      for (const [id, open] of candidate.doors) {
        const state = this.doors.states.get(id)!
        values.push([state, 'open', open])
        if (state.artSupported) values.push([state.entity, 'portalOpen', open])
      }
      doors = prepareOwnWrites(values)
    } catch (_) { throw checkpointError('CHECKPOINT_INVALID') }
    let targetPlayers
    if (!origin.equals(candidate.location)) {
      targetPlayers = targetTile?.Pc
      // Legacy movement deletes the old tile entry before inserting the new
      // one. Preflight both writes before committing any door or actor state.
      const targetDescriptor = targetTile && Object.getOwnPropertyDescriptor(targetTile, 'Pc')
      if (!Object.isExtensible(sourcePlayers) || Object.getOwnPropertyDescriptor(sourcePlayers, ACTOR_ID)?.configurable !== true ||
          !targetTile || (targetPlayers !== undefined &&
            (!targetPlayers || typeof targetPlayers !== 'object' || Array.isArray(targetPlayers) ||
              !Object.isExtensible(targetPlayers) || Object.hasOwn(targetPlayers, ACTOR_ID))) ||
          (targetPlayers === undefined && (!Object.isExtensible(targetTile) ||
            (targetDescriptor && (!targetDescriptor.writable || !targetDescriptor.configurable))))) {
        throw checkpointError('CHECKPOINT_INVALID')
      }
    }
    try {
      if (!origin.equals(candidate.location)) {
        this.map.moveEntity(this.player, origin, candidate.location)
        this.player.base.location.set([candidate.location.x, candidate.location.y])
      }
      candidate.ownership.apply()
      doors.apply()
      candidate.quests.apply()
      candidate.progression.apply()
      // Ownership's equipment preflight reads carrying capacity. Its character
      // history must already agree with the restored encounter-completion ledger.
      candidate.combat.apply()
      candidate.equipment.apply()
      candidate.ai.apply()
      this.scripts.restore(candidate.scripts)
      this.scriptEpoch++
      this.scriptSequence = 0
      this.scriptEffects = []
      this.scriptTickAt = performance.now()
    } catch (error) {
      candidate.ai.rollback()
      candidate.equipment.rollback()
      candidate.combat.rollback()
      candidate.progression.rollback()
      candidate.quests.rollback()
      doors.rollback()
      candidate.ownership.rollback()
      if (!origin.equals(candidate.location)) {
        // Sector event hooks can throw synchronously. Restore just this actor's
        // occupancy without emitting another hook or exposing a partial load.
        sourcePlayers[ACTOR_ID] = this.player
        if (targetPlayers === undefined) delete targetTile!.Pc
        else delete targetPlayers[ACTOR_ID]
        this.player.base.location.set([origin.x, origin.y])
      }
      throw checkpointError('CHECKPOINT_INVALID', error)
    }
  }

  async checkpoint(command: PlainCommand) {
    const kind = command.type
    this.conversations?.invalidate()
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
    if (this.stopped || this.paused || this.checkpointBusy) return
    const wasMoving = !!this.movement
    const moved = this.advanceMovement(now, false)
    const movementFinished = wasMoving && !this.movement
    const changed = this.scripts?.tick(elapsed, this.player)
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
    const aiChanged = this.syncAi()
    const actionsChanged = this.aiActionsChanged
    this.aiActionsChanged = false
    if (moved || changed || aiChanged || actionsChanged || combatTick?.changed || this.scriptEffects.length) this.publish(movementFinished || changed || actionsChanged || combatTick?.changed || this.scriptEffects.length > 0)
  }

  private syncAi(): boolean {
    const reserved = this.movement?.path[this.movement.index + 1] || null
    let changed = this.ai?.tick(this.scripts.clockMs, id => this.scripts.canRunAi(id) && this.conversations.active?.targetId !== id && this.combat.canAct(id), reserved) || false
    if (this.aiActionsChanged) {
      // A later NPC hook may disable an earlier actor in the stable tick order.
      // Cancel only affected actors, without recursively ticking the world.
      for (const row of this.ai.snapshots()) {
        const entity = [...this.map.entityManager.entities.values()].find(value => value.sourcePath === row.id)
        if (!entity || entity.base.flags.has('DontDraw') || (entity.scriptOff ?? entity.base.flags.has('Off')) || !this.scripts.canRunAi(row.id) || this.conversations.active?.targetId === row.id || !this.combat.canAct(row.id)) {
          changed = this.ai.cancel(row.id, 'door-script-gate') || changed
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
    }
    if (movement.index >= movement.path.length - 1) {
      this.movement = null
      if (movement.pendingUse) {
        const interactions = movement.pendingUseKind === 'container' ? this.containers : movement.pendingUseKind === 'ground' ? this.ground :
          movement.pendingUseKind === 'conversation' ? this.conversations : this.doors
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
      npcs.push({ id: actor.id, location: [entity.base.location.x, entity.base.location.y], movement: null })
    }
    return { version: PROTOCOL_VERSION, ...(combat ? { combat } : {}), scriptEpoch: this.scriptEpoch, scriptObjects: this.scripts?.publicObjects() || [], mapId: this.mapId, revision: this.revision, mutationRevision: this.mutationRevision,
      serverTime: Date.now(), npcs, pause: { supported: this.options.allowPause, paused: this.paused }, checkpoint: { ...this.checkpointState,
        ...(this.checkpointState.error ? { error: { ...this.checkpointState.error } } : {}) },
      doors: this.doors?.snapshots() || [], containers: this.containers?.snapshots() || [],
      conversationTargets: this.conversations?.snapshots() || [],
      groundItems: this.ownership?.groundItems().map(row => this.groundDescriptor(row)) || [], actors: [{ id: ACTOR_ID,
        ...(this.equipment?.appearance() ? { appearance: this.equipment.appearance() } : {}),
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
    for (const effect of this.scriptEffects.splice(0)) {
      this.io?.to('authority:owner').emit('authority:presentation', { version: PROTOCOL_VERSION, epoch: this.scriptEpoch,
        sequence: ++this.scriptSequence, revision: this.revision, ...effect })
    }
  }

  stop() {
    if (this._stopPromise) return this._stopPromise
    this.stopped = true
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.movement = null
    this._stopPromise = (async () => {
      if (this.io) await new Promise<void>(resolve => this.io.close(() => resolve()))
      else if (this.httpServer?.listening) await new Promise<void>(resolve => this.httpServer.close(() => resolve()))
      if (this.assetLoader) {
        await Promise.all(this.assetLoader.archives.map(archive => new Promise<void>(resolve => archive.close(() => resolve()))))
        this.assetLoader.archives.length = 0
        this.assetLoader.archiveEntries?.clear()
      }
      this.engine?.events.removeAllListeners()
      this.ai?.dispose()
      this.scripts?.dispose()
      this.scriptEffects = []
      this.doors?.clear()
      this.containers?.clear()
      this.conversations?.clear()
      this.combat?.clear()
      this.progression?.clear()
      this.equipment?.clear()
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
    })()
    return this._stopPromise
  }
}

export function createAuthorityServer(options: AuthorityOptions) {
  return new AuthorityServer(options)
}
