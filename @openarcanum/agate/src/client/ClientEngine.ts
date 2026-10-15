import ClientScriptEngine from '../shared/scripting/ClientScriptEngine'
import NodeScriptLoader from '../shared/scripting/NodeScriptLoader'
import { defineScript, type ClientScriptDefinition, type ScriptPresentation } from '../shared/scripting/ScriptApi'
import type { AuthorityPresentation, AuthorityInventoryInvalidation, ScriptMessageState, ScriptObjectState } from './ClientScriptTypes'
import { snapshotNpcs, type SnapshotNpc } from './ClientNpcTypes'
import { readManagedNpcSnapshot, prepareManagedNpcPlacements, type ManagedNpcRoster, type ManagedNpcPlacementDraft } from './ClientManagedNpcs'
import { readGeneratedNpcSnapshot, validateGeneratedNpcTimeline, captureGeneratedNpcTemplates, emptyGeneratedNpcTemplates, prepareGeneratedNpcs,
  type GeneratedNpcTemplates, type GeneratedNpcRoster, type GeneratedNpcProjection } from './ClientGeneratedNpcs'
import { readItemLifecycleSnapshot, prepareItemLifecycleProjection, type ItemLifecycleRoster, type ItemLifecycleDraft, type LegacyGroundRoster } from './ClientItemLifecycle'
import CompanionSession from './CompanionSession'
import CombatSession from './CombatSession'
import { readCombatSnapshot, combatAnimationFrame, type CombatActor, type CombatSnapshot, type CombatState } from './ClientCombatTypes'
import { COMBAT_GAME_TIME_SCALE } from '../shared/combat/Combat'
import { ORIGINAL_ART_DIRECTIONS } from '../shared/ai/OriginalLocomotion'
import { readTravelSnapshot, travelMapId, type TravelState } from './ClientTravelTypes'
import type { CompanionOrder, CompanionState } from './ClientCompanionTypes'
import type { AssetDescriptor, AssetTarget } from '../shared/assets/AssetLoader'
import type ClientMap from './Map'
import type Visual from '../shared/entity/components/Visual'
import type { VisualClass } from '../shared/entity/components/Visual'
import type Sprite from './Sprite'
import type Entity from '../shared/entity/Entity'
import type { AuthoritySession, AuthoritySnapshot, PrivateItem, GroundItem, MovementCompletion, PendingMovement, OfflineMovement, InteractionState, ResponsePayload, InventoryState, ActionRequest, InventoryRequest, CheckpointPending, PausePending, ActionState, PauseState, CheckpointCompletion, PauseCompletion, InteractionTarget } from './ClientTypes'
import type { CharacterState, CharacterRequest, ConversationState, ConversationRequest, JournalState, JournalRequest, SessionClient } from './SessionTypes'
import { errorCode } from './ClientTypes'
import { privateItems, readCarryingState, readEquipmentView, readActorAppearance } from './PrivateInventory'
import type { EquipmentSlot, ActorAppearance } from './PrivateInventoryTypes'
import { isEquipmentSlot } from '../shared/equipment/Equipment'
import { isRecord, isInteger, isCurrentRevision, isSupersededRevision, errorMessage } from './SessionTypes'
import type GameEngine from '../shared/GameEngine'
import type GameMap from '../shared/map/GameMap'
import type AssetLoader from '../shared/assets/AssetLoader';
import type EventEmitter from '../shared/misc/EventEmitter';

import ClientNetwork from './network/ClientNetwork'
import AuthorityClient from './network/AuthorityClient'
import ConversationSession from './ConversationSession'
import CharacterSession from './CharacterSession'
import CreationSession from './CreationSession'
import type { CreationBuild, CreationState } from './ClientCreationTypes'
import Scene from './Scene'
import World from './World'
import Location from '../shared/Location'
import Sector from '../shared/map/Sector'
import { MAX_LOADED_SECTORS } from '../shared/map/GameMap'
import Manager from './Gui'
import Renderer from './Renderer'
import Utils from './Utils'
import EntityUtils from '../shared/entity/Utils'

import GfxPathBuilder from '../shared/assets/GfxPathBuilder';
import Player from '../shared/player/Player'
import StepState from '../shared/StepState';
import * as PlayerLogic from './logic/player'

const defaultPresentation = defineScript({ apiVersion: 1, id: 'openarcanum:presentation', name: 'Private script messages', realm: 'client',
  entryPoints: { 0(context) {
    if (context.event.type === 'message' && typeof context.event.text === 'string') {
      context.ui.message(context.event.text, typeof context.event.targetId === 'string' ? context.event.targetId : undefined)
    }
  } }
})

type RenderedPlayer = Entity & { visual: Visual & { classes: Record<string, VisualClass> & { current: VisualClass & { sprite: Sprite } } } }
interface NpcWorldCandidate {
  managed: ManagedNpcPlacementDraft; generated: GeneratedNpcProjection; lifecycle: ItemLifecycleDraft
  entityRegistry: ReadonlyMap<string, Entity>; maps: ReadonlyMap<string, GameMap>
  objects: readonly { id: string; mapId: string; location: [number, number] }[]
}


function groundItems(rows: unknown): GroundItem[] {
  const ids = new Set()
  if (!Array.isArray(rows) || rows.length > 1024) throw new Error('Local server supplied invalid ground items')
  return rows.map(item => {
    if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 1024 || ids.has(item.id) ||
        item.kind !== 'ground' || item.type !== 'Generic' || typeof item.label !== 'string' || !item.label ||
        item.label.length > 128 || !Number.isSafeInteger(item.prototypeId) || item.prototypeId < 1 ||
        !Array.isArray(item.location) || item.location.length !== 2 || !item.location.every(Number.isSafeInteger)) {
      throw new Error('Local server supplied invalid ground items')
    }
    ids.add(item.id)
    if (item.mapId !== undefined && !travelMapId(item.mapId)) throw new Error('Local server supplied invalid ground item map')
    return { id: item.id, kind: 'ground', label: item.label, type: item.type,
      prototypeId: item.prototypeId, location: [...item.location] as [number, number], ...(item.mapId === undefined ? {} : { mapId: item.mapId }) }
  })
}

export default class ClientEngine extends ClientNetwork {
  private scriptRuntime?: ClientScriptEngine
  private scriptLoader?: NodeScriptLoader
  private scriptPrograms: ClientScriptDefinition[] = []
  private scriptPacket?: AuthorityPresentation
  declare scriptEpoch?: number
  scriptMessage: ScriptMessageState | null = null
  scriptObjects = new Map<string, boolean>()
  scriptVisualReady: Promise<unknown> = Promise.resolve()
  private scriptSpriteLoads = new Map<Entity, Promise<unknown>>()
  private scriptSpriteState = new WeakMap<object, { visible: boolean; renderable: boolean; eventMode: Sprite['iso']['eventMode'] }>()
  private npcPoses = new Map<string, SnapshotNpc>()
  private npcEntities = new Map<string, Entity>()
  private npcDirections = new Map<string, string>()
  private npcSpriteLoads = new Map<Entity, Promise<void>>()
  npcVisualReady: Promise<unknown> = Promise.resolve()
  private npcVisualEpoch = 0
  private managedNpcRoster?: ManagedNpcRoster
  private generatedNpcRoster?: GeneratedNpcRoster
  private generatedNpcTemplates?: GeneratedNpcTemplates
  private generatedNpcTemplateSignature?: string
  private generatedNpcLoads = new Set<Promise<unknown>>()
  generatedNpcTeardown: Promise<void> = Promise.resolve()
  private itemLifecycleRoster?: ItemLifecycleRoster
  private legacyGroundRoster?: LegacyGroundRoster
  private itemSpriteState = new WeakMap<object, { renderable: boolean; eventMode: Sprite['iso']['eventMode'] }>()
  private companionSession?: CompanionSession
  private creationSession?: CreationSession
  creationState: CreationState | null = null
  private combatSession?: CombatSession
  private combatProjection?: CombatSnapshot
  private combatMapId?: string
  private combatEntities = new Map<string, Entity>()
  private combatPoseStarts = new Map<string, { identity: string; clockMs: number; terminal?: boolean }>()
  private authorityCombatIdentity = ''
  travelState: TravelState | null = null
  mapLoading = false
  deferMapAttachment = false
  mapVisualReady: Promise<void> = Promise.resolve()
  private mapGeneration = 0
  private activeMapEpoch?: number
  private pendingMapSnapshot?: AuthoritySnapshot
  private mapActivationPending = false
  private travelRequest?: { commandId: number }
  private groundOrigins = new WeakMap<Entity, GameMap>()
  private mapPresentationQueue: AuthorityPresentation[] = []
  combatState: CombatState | null = null
  companionState: CompanionState | null = null
  declare ready: boolean
  declare runtimeError: string | null
  declare checkpointRequest: ActionRequest | null
  declare checkpointPending: CheckpointPending | null
  declare checkpointState: ActionState | null
  declare pauseRequest: ActionRequest | null
  declare pausePending: PausePending | null
  declare pauseState: PauseState | null
  declare inventoryState: InventoryState | null
  declare inventoryEpoch: number
  declare inventoryRequest: InventoryRequest | null
  private inventoryInvalidation?: AuthorityInventoryInvalidation
  declare transferRequest: ActionRequest | null
  declare groundRequest: ActionRequest | null
  declare groundState: ActionState | null
  declare conversationState: ConversationState | null
  declare journalState: JournalState | null
  declare conversationRequest: ConversationRequest | null
  declare journalRequest: JournalRequest | null
  declare characterState: CharacterState | null
  declare characterRequest: CharacterRequest | null
  declare authority: AuthorityClient
  declare world: World
  declare map: ClientMap
  declare movement: PendingMovement | null
  declare stopped: boolean
  declare interactionState: InteractionState | null
  declare preparingMovement: boolean
  declare authorityLastPath: [number, number][] | null
  declare conversationSession: ConversationSession
  declare characterSession: CharacterSession
  declare ownershipRevision: number
  declare pauseSignature: string
  declare authorityDoorSignature: string
  declare authorityContainerSignature: string
  declare authorityGroundSignature: string
  declare groundVisualReady: Promise<void> | undefined
  declare authorityState: AuthoritySnapshot
  declare authorityReceivedAt: number
  declare ownershipCommandSignature: string
  declare authorityAnimation: string
  private authorityAppearance?: ActorAppearance
  private authorityVisualSignature?: string
  declare authorityVisualLoading: boolean
  declare authorityVisualReady: Promise<void> | undefined
  declare renderer: Renderer
  declare scene: Scene
  declare guiManager: Manager
  declare player: RenderedPlayer
  declare commandEvaluators: Map<string, Map<string, { onCommand(command: Record<string, unknown>): { action?: string; data?: unknown } }>>


  /**
   *
   * @param gameEngine
   * @param options
   * @param canvas
   */
  constructor(gameEngine: GameEngine, options: Record<string, unknown>) {
    options = Object.assign(
      {
        autoConnect: false
      },
      options
    )

    super(gameEngine, options)
    this.guiManager = new Manager(gameEngine)
    this.player = null!
    this.ready = false
    this.runtimeError = null
    this.checkpointRequest = null
    this.checkpointPending = null
    this.checkpointState = null
    this.pauseRequest = null
    this.pausePending = null
    this.pauseState = null
    this.inventoryState = null
    this.inventoryEpoch = 0
    this.inventoryRequest = null
    this.transferRequest = null
    this.groundRequest = null
    this.groundState = null
    this.conversationState = null
    this.journalState = null
    this.conversationRequest = null
    this.journalRequest = null
    this.characterState = null
    this.characterRequest = null

    this.events.on(`Map:Loading`, this.onMapLoading, this)
    this.events.on(`Map:Loaded`, this.onMapLoaded, this)
    this.events.on(`Scene:Created`, this.onSceneCreated, this)
    this.events.on(`Object:Click`, this.onObjectClick, this)
    this.events.on(`Object:Updated`, this.onObjectUpdated, this)
    this.events.on('Game:Start', this.onStartGame, this)

    this.commandEvaluators = new Map()

    //this.events.on(`player.command`, this.onPlayerCommand, this)

    this.addCommandEvaluators(`Player`, PlayerLogic)

  }

  async startLocalAuthority(mapId: string, session: AuthoritySession) {
    if (this.authority) throw new Error('This client already owns a local authority session')
    const authority: AuthorityClient = new AuthorityClient(session, {
      onSnapshot: snapshot => { if (this.authority === authority) this.applyAuthoritySnapshot(snapshot) },
      onPresentation: event => this.receiveScriptPresentation(event),
      onInventoryInvalidated: event => this.receiveInventoryInvalidated(event),
      onError: error => this.onRuntimeError(error)
    })
    this.authority = authority
    try {
      const joined = await authority.start()
      this.assertStartupActive()
      if (this.authority !== authority) throw new Error('Local authority startup was superseded')
      if (joined.mapId !== mapId) throw new Error('Local server loaded a different map')
      const actor = authority.snapshot!.actors.find(actor => actor.id === joined.actorId)
      if (!actor) throw new Error('Local server did not provide the controlled actor')
      await this.startOffline(mapId, actor.location)
      if (this.authority !== authority) throw new Error('Local authority startup was superseded')
      if (this.player.id !== joined.actorId) throw new Error('Controlled actor identity differs from the server')
      this.applyAuthoritySnapshot(authority.snapshot!)
      await this.groundVisualReady
      await this.scriptVisualReady
      await this.npcVisualReady
      if (this.authorityState.creationRequired !== undefined) await this.refreshCreation()
      if (!this.authorityState.creationRequired) await this.refreshCreatedCharacterPrivateViews()
      return this
    } catch (error) {
      authority.close()
      if (this.authority === authority && this.generatedNpcRoster?.size) this.stop()
      throw error
    }
  }

  async startOffline(mapId: string, spawn: Array<number> | null | undefined) {
    this.assertStartupActive()
    if (!mapId) throw new Error('Offline startup requires a converted map ID')
    this.world = new World(this.gameEngine, { id: 'offline' })
    this.gameEngine.world = this.world
    await this.world.init({})
    this.assertStartupActive()
    const worldMaps = this.authorityState?.travel?.mapIds
    if (worldMaps) {
      this.deferMapAttachment = true
      try {
        let sectorCount = 0
        for (const id of worldMaps) {
          const map = await this.world.loadMap(id)
          const coordinates = map.getLoadableSectorCoordinates()
          sectorCount += coordinates.length
          if (sectorCount > MAX_LOADED_SECTORS) throw new Error('Travel world exceeds the supported sector limit')
          for (const [x, y] of coordinates) await map.loadSector(x, y)
          this.assertStartupActive()
        }
        this.map = await this.world.loadMap(mapId, spawn ? new Location(spawn) : undefined) as ClientMap
        // A fresh checkpoint may leave a waiting or dismissed follower on an
        // inactive map. Relocate the original instance before rendering its
        // authored home sector, so it cannot appear there for even one frame.
        if (this.authorityState) { await this.initializeGeneratedNpcTemplates(this.authorityState); this.applyInitialManagedNpcs(this.authorityState) }
        await this.trackGeneratedWorldLoad(this.scene.addMap(this.map))
      } finally { this.deferMapAttachment = false }
    } else {
      this.deferMapAttachment = !!this.authorityState
      try { this.map = await this.world.loadMap(mapId) as ClientMap }
      finally { this.deferMapAttachment = false }
      this.assertStartupActive()
      if (this.authorityState) {
        await this.initializeGeneratedNpcTemplates(this.authorityState)
        this.applyInitialManagedNpcs(this.authorityState)
        await this.trackGeneratedWorldLoad(this.scene.addMap(this.map))
      } else await this.scene.mapReady
    }
    this.assertStartupActive()
    const location = spawn ? new Location(spawn) : this.map.getStartLocation()
    if (!this.authority && this.map.isTileBlocked(location)) throw new Error('Converted map start tile is blocked')
    this.player = await this.world.addPlayer(location, this.map) as RenderedPlayer
    this.assertStartupActive()
    await this.scene.addEntity(this.player, this.map.objectGroup)
    this.assertStartupActive()
    this.scene.sortGroup(this.map.objectGroup)
    this.scene.setCameraLocation(location)
    await this.world.start()
    this.assertStartupActive()
    this.ready = true
    this.activeMapEpoch = this.authorityState?.mapEpoch
    await this.start()
    this.assertStartupActive()
    this.events.emit('Player:Joined', this.player)
    return this
  }

  assertStartupActive() {
    if (this.stopped) throw new Error('Client stopped during startup')
  }

  private async initializeGeneratedNpcTemplates(snapshot: AuthoritySnapshot): Promise<void> {
    const declaration = readGeneratedNpcSnapshot(snapshot.generatedNpcs), signature = JSON.stringify(declaration.templates)
    const world = this.world, manager = world.entityManager
    const rows = declaration.templates.map(row => {
      const matching = [...manager.entities.values()].filter(entity => entity.sourcePath === row.sourceId && entity.base.type === 'Npc')
      if (matching.length !== 1) throw new Error('Generated NPC template has no unique local source')
      return { ...row, entity: matching[0]! }
    })
    const templates = await captureGeneratedNpcTemplates(rows)
    this.assertStartupActive()
    if (this.world !== world || this.world.entityManager !== manager || signature !== JSON.stringify(this.authorityState.generatedNpcs.templates)) throw new Error('Generated NPC template initialization was superseded')
    this.generatedNpcTemplates = templates; this.generatedNpcTemplateSignature = signature
  }

  onRuntimeError(failure: unknown) {
    const error = failure instanceof Error ? failure : new Error(errorMessage(failure))
    if (this.stopped) return
    this.runtimeError = errorMessage(error)
    this.ready = false
    if (this.movement) {
      this.movement.reject(error)
      this.movement = null
    }
    this.stop()
    this.events.emit('Game:Error', error)
    console.error(error)
  }

  stop() {
    this.stopped = true
    this.ready = false
    this.mapGeneration++; this.mapLoading = false; this.mapActivationPending = false
    this.pendingMapSnapshot = undefined; this.travelRequest = undefined; this.travelState = null
    if (this.mapPresentationQueue) this.mapPresentationQueue.length = 0
    this.scriptMessage = null
    this.companionSession?.dispose()
    this.companionState = null
    this.combatSession?.dispose()
    this.creationSession?.dispose()
    this.creationState = null
    this.combatState = null
    for (const entity of this.combatEntities?.values() || []) delete entity.combatLife
    this.combatEntities?.clear(); this.combatPoseStarts?.clear(); this.combatProjection = undefined; this.combatMapId = undefined
    this.disposeClientScripts()
    this.scriptObjects?.clear()
    this.retireGeneratedNpcReplicas()
    this.scriptSpriteLoads?.clear()
    this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
    for (const entity of this.npcEntities?.values() || []) if (!this.generatedNpcRoster?.has(entity.sourcePath)) delete entity.authoritativeNpc
    this.npcPoses?.clear()
    this.npcEntities?.clear()
    this.npcDirections?.clear()
    this.npcSpriteLoads?.clear()
    this.managedNpcRoster = undefined
    this.generatedNpcRoster = undefined; this.generatedNpcTemplates = undefined; this.generatedNpcTemplateSignature = undefined
    this.itemLifecycleRoster = undefined
    this.legacyGroundRoster = undefined
    this.events.emit('Player:ScriptMessage', null)
    this.conversationSession?.invalidate()
    this.characterSession?.dispose()
    this.conversationRequest = null
    this.journalRequest = null
    this.conversationState = null
    this.journalState = null
    this.characterState = null
    this.characterRequest = null
    if (this.interactionState?.kind === 'container') this.interactionState = null
    this.inventoryEpoch = (this.inventoryEpoch || 0) + 1
    this.inventoryState = null
    this.inventoryRequest = null
    this.inventoryInvalidation = undefined
    this.transferRequest = null
    this.groundRequest = null
    this.groundState = null
    this.checkpointRequest = null
    this.authority?.close()
    if (this.checkpointPending) {
      this.checkpointPending.reject(new Error('Client stopped during checkpoint request'))
      this.checkpointPending = null
    }
    this.pauseRequest = null
    if (this.pausePending) {
      clearTimeout(this.pausePending.timer)
      this.pausePending.reject(new Error('Client stopped during pause request'))
      this.pausePending = null
    }
    if (this.scene) this.scene.stop()
    if (this.movement) {
      this.movement.reject(new Error('Client stopped during movement'))
      this.movement = null
    }
  }

  private hideGeneratedNpcVisual(visual: Entity['visual']): void {
    for (const sprite of new Set(Object.values(visual?.classes || {}).map(value => value.sprite))) if (sprite) {
      sprite.iso.visible = false; sprite.iso.renderable = false; sprite.iso.eventMode = 'none'; sprite.iso.removeFromParent()
    }
  }

  private retireGeneratedNpcReplicas(): void {
    const roster = this.generatedNpcRoster, manager = this.world?.entityManager
    if (!roster?.size || !manager) return
    const pending = [...this.generatedNpcLoads || [], ...this.npcSpriteLoads?.values() || [], ...this.scriptSpriteLoads?.values() || []]
    const retained = [...roster.values()]
    for (const { entity, visual } of retained) { entity.scriptOff = true; this.hideGeneratedNpcVisual(visual); this.guiManager?.setEntityVisibility?.(entity, false) }
    // An atlas loader can still hold its original pooled Visual. Retire that
    // request before returning the components, then detach any late sprite.
    const task = Promise.allSettled(pending).then(() => {
      for (const { entity, base, visual, location } of retained) {
        this.hideGeneratedNpcVisual(visual)
        if (manager.entities.get(entity.id) !== entity || entity.base !== base || entity.visual !== visual || base.location !== location) continue
        const tile = entity.map?.getTile(location.x, location.y), sector = entity.map?.getSectorFromLocation(location)
        const bucket = tile?.Npc as Record<string, Entity> | undefined
        if (bucket && Object.hasOwn(bucket, entity.id) && bucket[entity.id] === entity) Reflect.deleteProperty(bucket, entity.id)
        if (sector?.entities.get(entity.id) === entity) sector.entities.delete(entity.id)
        manager.removeEntity(entity)
      }
    })
    this.generatedNpcTeardown = Promise.all([this.generatedNpcTeardown, task]).then(() => {})
    this.generatedNpcTeardown.catch(error => console.error(error))
  }

  private trackGeneratedNpcLoad(entity: Entity, task: Promise<unknown>): void {
    if (!this.generatedNpcRoster?.has(entity.sourcePath)) return
    this.trackGeneratedWorldLoad(task)
  }

  private trackGeneratedWorldLoad<T>(task: Promise<T>): Promise<T> {
    this.generatedNpcLoads ||= new Set()
    this.generatedNpcLoads.add(task)
    task.then(() => this.generatedNpcLoads.delete(task), () => this.generatedNpcLoads.delete(task))
    return task
  }

  getDevelopmentState() {
    const map = this.map
    const sectors = map ? map.getActiveSectors() : []
    let tiles = 0, renderedTiles = 0, roofs = 0, roofRows = 0, lights = 0, renderedEntities = 0
    let renderedRoofs = 0, visibleRoofs = 0
    for (const sector of sectors) {
      sector.inspectTiles((value: unknown) => {
        const tile = value as import('./RenderTypes').RenderedTile | undefined
        if (tile && tile.type) tiles++
        if (tile && tile.sprite && tile.sprite.iso.parent) renderedTiles++
      })
      roofRows += sector.roofs ? sector.roofs.length : 0
      roofs += sector.roofs ? sector.roofs.flat().filter(roof => roof != null).length : 0
      for (const roof of (sector.roofs as unknown as Array<import('./RenderTypes').RoofData[]>)?.flat() || []) {
        if (roof?.sprite?.iso.parent) {
          renderedRoofs++
          if (roof.sprite.iso.visible) visibleRoofs++
        }
      }
      lights += sector.lights ? sector.lights.length : 0
    }
    const duplicateSourceIds = []
    if (this.world) {
      for (const entity of this.world.entityManager.entities.values()) {
        const visual = entity.visual && entity.visual.classes.current
        if (entity.map === map && visual && visual.sprite && visual.sprite.iso.parent) renderedEntities++
        if (entity.sourceId) duplicateSourceIds.push(entity.sourceId)
      }
    }
    const sprite = this.player && this.player.visual.classes.current.sprite
    const center = this.scene && this.scene.renderer.viewport.center
    const interaction = this.interactionState ? { ...this.interactionState,
      ...(this.interactionState.items ? { items: this.interactionState.items.map( (item)=>({...item}))}:{})}:null
    return {
      ready: this.ready, running: this.ready && !this.scene.stopped,
      frameCount: this.scene ? this.scene.frameCount : 0,
      error: this.runtimeError ||( this.scene && this.scene.error),
      map: map ? { id: map.id, width: map.width, height: map.height } : null,
      sectors: sectors.length, tiles, renderedTiles,
      entities: this.world ? this.world.entityManager.entities.size : 0,
      prototypes: this.world ? this.world.entityManager.prototypes.size : 0,
      renderedEntities, duplicateSourceIds, roofs, roofRows, renderedRoofs, visibleRoofs, lights,
      lighting: this.scene?.lightLayer?.diagnostics || null,
      lightingAvailable: !!map?.lighting,
      authority: this.authority ? {
        mode: 'local-server', protocolVersion: 7, connected: !!this.authority.socket?.connected,
        serverPid: (this.options.authoritySession as AuthoritySession | undefined)?.pid || null,
        revision: this.authorityState?.revision ?? null,
        mutationRevision: this.authorityState?.mutationRevision ?? null,
        mapEpoch: this.authorityState?.mapEpoch ?? null,
        serverTime: this.authorityState?.serverTime ?? null,
        doors: this.authorityState?.doors || [],
        containers: this.authorityState?.containers || [],
        groundItems: this.authorityState?.groundItems || [],
        conversationTargets: this.authorityState?.conversationTargets || [],
        npcs: this.authorityState?.npcs || [],
        generatedNpcs: this.authorityState?.generatedNpcs || { version: 1, templates: [], objects: [] },
        checkpoint: this.getCheckpointDevelopmentState(),
        pause: this.getPauseDevelopmentState(),
        actor: this.authorityState?.actors.find(actor => actor.id === this.player?.id) || null
      } : null,
      interaction,
      scriptMessage: this.scriptMessage ? { ...this.scriptMessage } : null,
      clientScriptState: this.scriptRuntime?.snapshot() || {},
      companions: this.companionState ? { ...this.companionState, companions: this.companionState.companions.map(row => ({ ...row, actions: row.actions.map(action => ({ ...action })) })) } : null,
      scriptObjects: [...(this.scriptObjects || [])].map(([id, off]) => ({ id, off })),
      npcs: [...(this.npcEntities?.entries() || [])].map(([id, entity]) => {
        const sprite = entity.visual?.classes.current?.sprite
        return { id, location: Location.transformToRaw(entity.base.location), animation: entity.visual?.classes.current?.animation,
          direction: sprite?.stage, spritePosition: sprite ? [sprite.iso.isoX, sprite.iso.isoY] : null,
          rendered: !!sprite?.iso.parent, visible: !!sprite?.iso.visible, off: entity.scriptOff ?? entity.base.flags.has('Off') }
      }),
      ground: this.groundState ? { ...this.groundState } : null,
      conversation: this.conversationState ? { ...this.conversationState,
        options: this.conversationState.options?.map( (option)=>({...option}))}:null,
      journal: this.journalState ? { ...this.journalState,
        entries: this.journalState.entries?.map( (entry)=>({...entry}))}:null,
      character: this.characterState ? { ...this.characterState,
        ...('attributes' in this.characterState ? { attributes: this.characterState.attributes.map( (row)=>({...row}))}:{}),
        ...('derived' in this.characterState ? { derived: { ...this.characterState.derived } } : {}) } : null,
      inventory: this.inventoryState ? { ...this.inventoryState,
        ...(this.inventoryState.carrying ? { carrying: { ...this.inventoryState.carrying } } : {}),
        ...(this.inventoryState.equipment ? { equipment: structuredClone(this.inventoryState.equipment) } : {}),
        items: this.inventoryState.items?.map( (item)=>({...item}))}:null,
      equipment: this.inventoryState?.equipment ? structuredClone(this.inventoryState.equipment) : null,
      creation: this.creationState ? structuredClone(this.creationState) : null,
      combat: this.combatState ? structuredClone(this.combatState) : null,
      combatPublic: this.combatProjection ? structuredClone(this.combatProjection) : null,
      travel: this.travelState ? structuredClone(this.travelState) : null,
      maps: this.world ? [...this.world.maps.keys()] : [],
      pause: this.pauseState ? { ...this.pauseState } : null,
      player: this.player ? { id: this.player.id, type: this.player.base.type,
        location: Location.transformToRaw(this.player.base.location),
        spritePosition: sprite ? [sprite.iso.x, sprite.iso.y] : null,
        rendered: !!(sprite && sprite.iso.parent), moving: !!this.movement } : null,
      camera: center ? [center.x, center.y] : null,
      unsupported: ['campaign', 'remaining NPC AI behaviors', 'remaining combat rules and encounters', 'remaining original dialogue/script/quest coverage', 'inventory rules',
        'party', 'magic', 'campaign saves', 'network play', 'roof edge fading',
        'animated/dynamic lighting', 'wall light gradients', 'lighting shadows']
    }
  }

  async movePlayerTo(destination: Location | Array<number>): Promise<MovementCompletion> {
    if (this.authority) return this.moveAuthoritativePlayer(destination)
    if (!this.ready || this.options.standaloneMode !== true) throw new Error('Offline player is not ready')
    if (this.movement || this.preparingMovement) throw new Error('Player is already moving')
    const target = new Location(Location.transformToRaw(destination))
    const start = new Location(Location.transformToRaw(this.player.base.location))
    if (start.equals(target)) return { path: [Location.transformToRaw(start)] }
    const path = this.map.pathFind.findPath(start, target)
    if (!path.length) throw new Error(`No walkable path to ${target.x},${target.y}`)
    if (path.length === 1) return { path: path.map((p: Location) => Location.transformToRaw(p)) }
    this.preparingMovement = true
    try {
      const visual = this.player.visual.classes.current
      const direction = String(Location.velocityToDirection(Location.calculateVelocity(path[0], path[1])))
      visual.animation = 'Walk'
      visual.stage = direction
      await visual.sprite.change(visual)
      if (!this.ready || this.stopped) throw new Error('Client stopped during movement preparation')
      return await new Promise<MovementCompletion>((resolve, reject) => {
        this.movement = { path, index: 1, elapsed: 0, resolve, reject }
      })
    } finally {
      this.preparingMovement = false
    }
  }

  advancePlayerMovement(dt: number) {
    if (this.authority) {
      this.updateAuthorityPresentation()
      return
    }
    const movement = this.movement as OfflineMovement | null
    if (!movement) return
    movement.elapsed += Math.max(0, dt)
    const sprite = this.player.visual.classes.current.sprite
    while (movement.elapsed >= 1000 && movement.index < movement.path.length) {
      const previous = movement.path[movement.index - 1]
      const next = movement.path[movement.index]
      this.map.moveEntity(this.player, previous, next)
      this.player.base.location.set([next.x, next.y])
      movement.index++
      movement.elapsed -= 1000
    }
    if (movement.index >= movement.path.length) {
      const last = movement.path.length - 1
      sprite.stage = String(Location.velocityToDirection(
        Location.calculateVelocity(movement.path[last - 1], movement.path[last])))
      sprite.setPosition(this.player.base.location.x * 40, this.player.base.location.y * 40)
      this.movement = null
      const visual = this.player.visual.classes.current
      visual.animation = 'Stand'
      sprite.change(visual).then(() => movement.resolve({ path: movement.path.map((p: Location) => Location.transformToRaw(p)) }),
        error => { movement.reject(error); this.onRuntimeError(error) })
      return
    }
    const previous = movement.path[movement.index - 1]
    const next = movement.path[movement.index]
    const fraction = movement.elapsed / 1000
    sprite.stage = String(Location.velocityToDirection(Location.calculateVelocity(previous, next)))
    sprite.setFrame(sprite.frame)
    sprite.setPosition((previous.x + (next.x - previous.x) * fraction) * 40,
      (previous.y + (next.y - previous.y) * fraction) * 40)
  }

  async moveAuthoritativePlayer(destination: Location | number[]): Promise<MovementCompletion> {
    this.assertAuthorityCommandReady()
    this.invalidateConversation()
    this.clearContainerInspection()
    this.preparingMovement = true
    const mapEpoch = this.activeMapEpoch
    try {
      const result = await this.authority.move(this.player.id, Location.transformToRaw(destination))
      if (!this.ready || this.stopped) throw new Error('Client stopped during movement request')
      if (mapEpoch !== this.authorityState?.mapEpoch) {
        await this.mapVisualReady
        const completed = this.authorityState.actors.find(row => row.id === this.player.id)?.lastCommand
        if (this.stopped || completed?.id !== result.id || completed.status !== 'completed') throw Object.assign(new Error('Movement response belongs to a departed map'), { code: 'STALE_MAP' })
        return { commandId: result.id, path: result.path }
      }
      this.authorityLastPath = result.path
      if (result.status === 'completed') {
        await this.authorityVisualReady
        return { path: result.path, commandId: result.id }
      }
      return await new Promise<MovementCompletion>((resolve, reject) => {
        this.movement = { commandId: result.id, path: result.path, resolve, reject }
        // A delayed acknowledgement can arrive after a completion snapshot.
        this.applyAuthoritySnapshot(this.authority.snapshot!)
      })
    } finally { this.preparingMovement = false }
  }

  getInteractionTarget(targetId: string): InteractionTarget | undefined {
    if (this.scriptObjects?.get(targetId) === true) return undefined
    const publicItem = (this.itemLifecycleRoster?.get(targetId) || this.legacyGroundRoster?.get(targetId))?.entity
    if (publicItem && (publicItem.ground !== true || publicItem.base.flags.has('Destroyed'))) return undefined
    return this.authorityState?.doors?.find(target => target.id === targetId) ||
      this.authorityState?.containers?.find(target => target.id === targetId) ||
      this.authorityState?.groundItems?.find(target => target.id === targetId) ||
      this.authorityState?.conversationTargets?.find(target => target.id === targetId) ||
      this.authorityState?.scriptTargets?.find(target => target.id === targetId)
  }

  getConversationSession() {
    if (!this.conversationSession) this.conversationSession = new ConversationSession(this)
    return this.conversationSession
  }

  private async conversationWithCompanions(action: Promise<ConversationState | null>) {
    const page = await action
    // Recruitment may create the first companion; refresh its private view even
    // when there was no existing panel. Read failure cannot retry a committed reply.
    if (!this.stopped && this.ready) await this.getCompanionSession().fetch().catch(() => undefined)
    return page
  }
  beginConversation(targetId: string) { return this.conversationWithCompanions(this.getConversationSession().begin(targetId)) }
  replyConversation(optionId: string) { return this.conversationWithCompanions(this.getConversationSession().reply(optionId)) }
  refreshJournal() { return this.getConversationSession().refreshJournal() }
  closeConversation() { return this.conversationWithCompanions(this.getConversationSession().close()) }
  invalidateConversation(message?: string) { this.conversationSession?.invalidate(message) }

  getCharacterSession() {
    if (!this.characterSession) this.characterSession = new CharacterSession(this)
    return this.characterSession
  }

  private getCreationSession(): CreationSession { return this.creationSession ||= new CreationSession(this) }
  refreshCreation() { return this.getCreationSession().refresh() }
  previewCharacter(build: CreationBuild) { return this.getCreationSession().preview(build) }
  createCharacter(build: CreationBuild) { return this.getCreationSession().create(build) }
  async refreshCreatedCharacterPrivateViews(): Promise<void> {
    if (this.authorityState.creationRequired) return
    await this.refreshInventory()
    await this.getConversationSession().fetchJournal()
    await this.getCompanionSession().fetch()
    if (this.authorityState.combat) await this.getCombatSession().fetch()
  }

  refreshCharacter() { return this.getCharacterSession().refresh() }
  spendCharacterPoint(statId: string) { return this.getCharacterSession().buy(statId) }
  private getCompanionSession(): CompanionSession { return this.companionSession ||= new CompanionSession(this) }
  refreshCompanions() { return this.getCompanionSession().refresh() }
  orderCompanion(targetId: string, order: CompanionOrder) { return this.getCompanionSession().order(targetId, order) }
  private getCombatSession(): CombatSession { return this.combatSession ||= new CombatSession(this) }
  refreshCombat() { return this.getCombatSession().refresh() }
  attackTarget(targetId: string) { return this.getCombatSession().attack(targetId) }
  cancelAttack() { return this.getCombatSession().cancel() }

  private publishTravel(status: TravelState['status'] = 'ready', message?: string): void {
    const snapshot = this.authorityState
    if (this.stopped || !snapshot?.travel || snapshot.mapEpoch === undefined) return
    this.travelState = { ...structuredClone(snapshot.travel), mapId: snapshot.mapId, mapEpoch: snapshot.mapEpoch, status,
      message: message || (status === 'loading' ? `Loading ${snapshot.mapId}…` : status === 'pending' ? 'Approaching the exit…' : `Exploring ${snapshot.mapId}.`) }
    this.events.emit('World:TravelUpdated', this.travelState)
  }

  async travelToExit(targetId: string): Promise<{ commandId: number; mapId: string; mapEpoch: number }> {
    this.assertAuthorityCommandReady()
    if (!this.authorityState.travel?.targets.some(target => target.id === targetId)) throw Object.assign(new Error('Choose an advertised exit'), { code: 'UNKNOWN_EXIT' })
    const request = { commandId: this.authority.nextId }, revision = this.authorityState.revision
    this.travelRequest = request
    this.invalidateConversation(); this.clearContainerInspection(); this.publishTravel('pending')
    try {
      const accepted = await this.authority.travel(this.player.id, targetId, revision)
      if (this.stopped || this.travelRequest !== request || !['accepted', 'completed'].includes(accepted.status)) throw new Error('Travel request was superseded')
      const deadline = performance.now() + 30000
      while (!this.stopped && this.travelRequest === request) {
        await this.mapVisualReady
        const command = this.authorityState.actors.find(actor => actor.id === this.player.id)?.lastCommand
        if (command?.id === accepted.id && command.type === 'travel') {
          if (command.status === 'interrupted') throw Object.assign(new Error(command.message || 'Travel was interrupted'), { code: command.code })
          if (command.status === 'completed') return { commandId: accepted.id, mapId: this.map.id, mapEpoch: this.authorityState.mapEpoch! }
        }
        if (performance.now() >= deadline) throw new Error('Travel completion did not arrive')
        await new Promise(resolve => setTimeout(resolve, 10))
      }
      throw new Error('Travel request was superseded')
    } catch (error) {
      if (!this.stopped && this.travelRequest === request) this.publishTravel('rejected', errorMessage(error))
      throw error
    } finally {
      if (this.travelRequest === request) {
        this.travelRequest = undefined
        if (!this.stopped && this.travelState?.status !== 'rejected') this.publishTravel()
      }
    }
  }

  /** Map objects and the controlled actor are cached in one World. Only active
   * rendering and capabilities change at this boundary. */
  private activateAuthorityMap(): void {
    if (this.mapActivationPending) return
    this.mapActivationPending = true
    const generation = ++this.mapGeneration
    this.mapVisualReady = (async () => {
      while (this.pendingMapSnapshot) {
        const requested = this.pendingMapSnapshot
        try {
        this.mapLoading = true
        this.resetMapProjections()
        this.publishTravel('loading')
        this.scene.retireMap(this.map, this.player)
        const actor = requested.actors.find(row => row.id === this.player.id)
        if (!actor || !Array.isArray(actor.location) || actor.location.length !== 2 || !actor.location.every(Number.isSafeInteger)) throw new Error('Invalid map landing actor')
        this.deferMapAttachment = true
        let map: ClientMap
        try { map = await this.world.loadMap(requested.mapId, new Location(actor.location)) as ClientMap }
        finally { this.deferMapAttachment = false }
        if (this.stopped || generation !== this.mapGeneration) return
        if (this.pendingMapSnapshot.mapEpoch !== requested.mapEpoch || this.pendingMapSnapshot.mapId !== requested.mapId) continue
        this.map = map
        this.activeMapEpoch = requested.mapEpoch
        this.world.placeEntity(this.player, map, new Location(actor.location))
        await this.trackGeneratedWorldLoad(this.scene.addMap(map))
        if (this.stopped || generation !== this.mapGeneration) return
        this.reconcileManagedNpcSprites()
        this.reconcileItemLifecycleSprites()
        await this.scene.addEntity(this.player, map.objectGroup)
        if (this.stopped || generation !== this.mapGeneration) return
        const latest = this.pendingMapSnapshot
        if (latest.mapEpoch !== requested.mapEpoch || latest.mapId !== requested.mapId) continue
        this.pendingMapSnapshot = undefined
        this.mapLoading = false
        this.applyCurrentAuthoritySnapshot(latest)
        await Promise.all([this.authorityVisualReady, this.groundVisualReady, this.npcVisualReady, this.scriptVisualReady])
        if (this.stopped || generation !== this.mapGeneration) return
        if (this.pendingMapSnapshot) continue
        this.scene.sortGroup(map.objectGroup)
        this.scene.setCameraLocation(this.player.base.location)
        if (!this.authorityState.creationRequired) {
        await this.refreshInventory({ allowMapActivation: true })
        if (this.stopped || generation !== this.mapGeneration) return
        if (this.pendingMapSnapshot) continue
        await this.getConversationSession().fetchJournal()
        if (this.pendingMapSnapshot) continue
        await this.getCompanionSession().fetch()
        if (this.pendingMapSnapshot) continue
        if (this.authorityState.combat) await this.getCombatSession().fetch()
        }
        if (this.stopped || generation !== this.mapGeneration) return
        } catch (error) {
          if (this.stopped || generation !== this.mapGeneration) return
          if (this.pendingMapSnapshot && (this.pendingMapSnapshot.mapEpoch !== requested.mapEpoch || this.pendingMapSnapshot.mapId !== requested.mapId)) continue
          throw error
        }
      }
      this.mapActivationPending = false
      this.publishTravel(this.travelRequest ? 'pending' : 'ready')
      for (const event of this.mapPresentationQueue.splice(0)) this.receiveScriptPresentation(event)
      this.reconcileCheckpoint()
    })().catch(error => {
      if (!this.stopped && generation === this.mapGeneration) {
        this.mapLoading = false; this.mapActivationPending = false
        this.publishTravel('rejected', `Unable to load the authoritative map: ${errorMessage(error)}`)
        this.onRuntimeError(error)
      }
      throw error
    })
    this.mapVisualReady.catch(() => {})
  }

  private resetMapProjections(): void {
    this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
    this.npcPoses.clear(); this.npcEntities.clear(); this.npcDirections.clear(); this.npcSpriteLoads.clear()
    this.combatSession?.dispose(); this.combatSession = undefined
    // The next public projection uses the previous combat epoch to restore
    // terminal body poses and removes life overlays from omitted actors.
    this.authorityCombatIdentity = ''
    this.scriptSpriteLoads.clear(); this.scriptObjects.clear(); this.scriptMessage = null
    this.companionSession?.invalidate(); this.conversationSession?.invalidate('You changed maps. Choose a speaker in this area.')
    this.characterSession?.invalidateCombatObservation()
    this.conversationRequest = null; this.journalRequest = null; this.characterRequest = null
    this.inventoryRequest = null; this.transferRequest = null; this.groundRequest = null
    this.inventoryEpoch = (this.inventoryEpoch || 0) + 1
    this.inventoryState = null; this.groundState = null; this.interactionState = null
    this.conversationState = null; this.journalState = null; this.characterState = null
    this.authorityLastPath = null
    if (this.movement) {
      const command = this.authorityState.actors.find(row => row.id === this.player.id)?.lastCommand
      if (!command || command.id !== this.movement.commandId || !['completed', 'interrupted'].includes(command.status)) {
        this.movement.reject(Object.assign(new Error('Movement was superseded by a map transition'), { code: 'STALE_MAP' }))
        this.movement = null; this.preparingMovement = false
      }
    }
    this.authorityDoorSignature = ''; this.authorityContainerSignature = ''; this.authorityGroundSignature = ''
    this.authorityVisualSignature = undefined
    this.groundVisualReady = undefined; this.scriptVisualReady = Promise.resolve(); this.npcVisualReady = Promise.resolve()
    for (const name of ['World:InteractionsUpdated', 'World:ContainersUpdated', 'World:GroundItemsUpdated', 'World:ConversationTargetsUpdated']) this.events.emit(name, [])
    for (const name of ['Player:InteractionUpdated', 'Player:InventoryUpdated', 'Player:GroundUpdated', 'Player:ConversationUpdated', 'Player:JournalUpdated', 'Player:CharacterUpdated', 'Player:CombatUpdated', 'Player:ScriptMessage']) this.events.emit(name, null)
  }

  clearContainerInspection() {
    if (this.interactionState?.kind !== 'container') return
    this.interactionState = null
    if (!this.stopped) this.events.emit('Player:InteractionUpdated', null)
  }

  setInteractionState(targetId: string, status: string, message: string, result: ResponsePayload | null = null, items: PrivateItem[] | null = null, revision: number | null = null) {
    if (this.stopped) return
    const target = this.getInteractionTarget(targetId)
    const current = this.inventoryState?.known === true && this.inventoryState.status === 'ready' &&
      isCurrentRevision(this.authorityState, revision)
    this.interactionState = {
      targetId,
      kind: target?.kind ||( this.interactionState?.targetId === targetId ? this.interactionState?.kind : null) || 'door',
      label: target?.label || 'Object',
      status,
      message,
      open: typeof result?.open === 'boolean' ? result.open : target?.open,
      locked: target?.locked,
      // Item rows enter presentation only through the requesting owner's
      // private inspection acknowledgement, never a public world snapshot.
      ...(Array.isArray(items) ? { inspected: true, items, revision,
        canTake: current, canPut: current } : {})
    }
    this.events.emit('Player:InteractionUpdated', this.interactionState)
  }

  async useTarget(targetId: string, { groundAction = false, conversationAction = false } = {}) {
    let preparing = false
    const mapEpoch = this.authorityState?.mapEpoch
    try {
      this.assertAuthorityCommandReady({ allowGroundRequest: groundAction, allowConversationRequest: conversationAction })
      if (!conversationAction) this.invalidateConversation()
      const container = this.getInteractionTarget(targetId)?.kind === 'container'
      const ground = this.getInteractionTarget(targetId)?.kind === 'ground'
      const conversation = this.getInteractionTarget(targetId)?.kind === 'conversation'
      const scripted = this.getInteractionTarget(targetId)?.kind === 'script'
      this.preparingMovement = true
      preparing = true
      this.setInteractionState(targetId, 'pending', container ? 'Inspecting container…' : ground ? 'Reaching item…' : conversation ? 'Reaching speaker…' : scripted ? 'Using object…' : 'Using door…')
      const accepted = await this.authority.use(this.player.id, targetId)
      if (!this.ready || this.stopped) throw new Error('Client stopped during interaction request')
      if (mapEpoch === this.authorityState?.mapEpoch) this.authorityLastPath = accepted.path
      let completed: MovementCompletion
      if (accepted.status === 'completed') {
        await Promise.all([this.mapVisualReady, this.authorityVisualReady])
        completed = { path: accepted.path, commandId: accepted.id, result: accepted.result }
      } else {
        this.setInteractionState(targetId, 'approaching', container ? 'Approaching container…' : ground ? 'Approaching item…' : conversation ? 'Approaching speaker…' : 'Approaching door…')
        completed = await new Promise<MovementCompletion>((resolve, reject) => {
          this.movement = { commandId: accepted.id, path: accepted.path,
            type: 'use', targetId, resolve, reject }
          // Completion can precede a delayed command acknowledgement.
          this.applyAuthoritySnapshot(this.authority.snapshot!)
        })
      }
      if (!this.ready || this.stopped) throw new Error('Client stopped during interaction completion')
      if (mapEpoch !== this.authorityState?.mapEpoch) { await this.mapVisualReady; return completed }
      if (container) {
        if (completed.result?.kind !== 'container' || completed.result.targetId !== targetId) {
          throw new Error('Local server supplied an invalid container interaction')
        }
        const inspection = await this.authority.inspect(this.player.id, targetId)
        if (!this.ready || this.stopped) throw new Error('Client stopped during container inspection')
        if (this.pauseRequest || this.authorityState?.pause?.paused) {
          throw Object.assign(new Error('The local game is paused'), { code: 'PAUSED' })
        }
        const result = inspection.result
        if (Number.isSafeInteger(inspection.revision) && (inspection.revision < (this.ownershipRevision || 0) || isSupersededRevision(this.authorityState, inspection.revision))) {
          throw Object.assign(new Error('Container inspection was superseded; inspect again'), { code: 'STALE_REVISION' })
        }
        if (inspection.status !== 'completed' || result?.kind !== 'container' || result.targetId !== targetId) {
          throw new Error('Local server supplied invalid container contents')
        }
        let items
        try { items = privateItems(result.items) }
        catch (_) { throw new Error('Local server supplied invalid container contents') }
        completed = { path: completed.path, commandId: inspection.id, approachCommandId: completed.commandId,
          result: { kind: 'container', targetId, items } }
        this.setInteractionState(targetId, 'completed', items.length ? 'Container inspected.' : 'This container is empty.', null, items, inspection.revision)
      } else if (conversation) {
        if (completed.result?.kind !== 'conversation' || completed.result.targetId !== targetId) {
          throw new Error('Local server supplied an invalid conversation approach')
        }
        this.setInteractionState(targetId, 'completed', 'Speaker reached.', completed.result)
      } else if (ground) {
        if (completed.result?.kind !== 'ground' || completed.result.targetId !== targetId) {
          throw new Error('Local server supplied an invalid ground interaction')
        }
        this.setInteractionState(targetId, 'completed', 'Item reached.', completed.result)
      } else if (completed.result?.kind === 'script' && completed.result.defaultAction === 'skip') {
        this.setInteractionState(targetId, 'completed', 'The script prevented the default action.', completed.result)
      } else if (scripted) {
        this.setInteractionState(targetId, 'completed', 'Object used.', completed.result)
      } else this.setInteractionState(targetId, 'completed', completed.result?.open ? 'Door opened.' : 'Door closed.', completed.result)
      return completed
    } catch (error) {
      if (mapEpoch === this.authorityState?.mapEpoch) this.setInteractionState(targetId, 'rejected', errorMessage(error))
      throw error
    } finally { if (preparing) this.preparingMovement = false }
  }

  readPrivateInventory(value: unknown, revision: number, { receiptOnly = false } = {}): InventoryState {
    if (!isRecord(value) || value.ownerId !== this.player.sourcePath ||
        !Number.isSafeInteger(revision) || !receiptOnly && (revision < (this.ownershipRevision || 0) || isSupersededRevision(this.authorityState, revision))) {
      throw new Error('Local server supplied invalid private inventory')
    }
    const items = privateItems(value.items)
    const carrying = readCarryingState(value.carrying, items)
    const equipment = readEquipmentView(value.equipment, items)
    return { status: 'ready', known: true, ownerId: value.ownerId, items, carrying, ...(equipment ? { equipment } : {}), revision,
      message: items.length ? 'Inventory loaded.' : 'Your inventory is empty.' }
  }

  setInventoryState(state: InventoryState) {
    if (this.stopped) return
    this.inventoryState = state
    this.events.emit('Player:InventoryUpdated', state)
  }

  invalidateInventory(message = 'Refreshing inventory…') {
    this.inventoryEpoch = (this.inventoryEpoch || 0) + 1
    this.inventoryRequest = null
    this.setInventoryState({ status: 'pending', known: false, items: [], message })
  }

  receiveInventoryInvalidated(event: AuthorityInventoryInvalidation): void {
    if (this.stopped || !this.authorityState || event.epoch !== this.authorityState.scriptEpoch || event.revision > this.authorityState.revision ||
        this.inventoryInvalidation?.epoch === event.epoch && event.revision <= this.inventoryInvalidation.revision) return
    this.inventoryInvalidation = { ...event }
    this.ownershipRevision = Math.max(this.ownershipRevision || 0, event.revision)
    if (this.interactionState?.inspected && (this.interactionState.revision ?? -1) < event.revision) this.clearContainerInspection()
    // A public tombstone or a load may already have started a current read.
    // Supersede only reads from before this committed ownership change.
    if (this.inventoryRequest && this.inventoryRequest.revision >= event.revision ||
        this.inventoryState?.status === 'ready' && this.inventoryState.known && (this.inventoryState.revision ?? -1) >= event.revision) return
    if (!this.inventoryRequest && !(this.inventoryState?.status === 'ready' && this.inventoryState.known)) return
    this.invalidateInventory('An owned item changed. Refreshing inventory…')
    // Startup, checkpoint loading and map activation already fetch inventory
    // after accepting their final world state.
    if (this.ready && this.player && !this.authorityState.creationRequired && !this.mapLoading && !this.mapActivationPending && this.checkpointRequest?.action !== 'load') {
      this.refreshInventory().catch(() => {})
    }
  }

  async refreshInventory({ allowMapActivation = false } = {}): Promise<InventoryState | null | undefined> {
    if (!this.authority || !this.ready || !this.player || this.stopped) throw new Error('Local player is not ready')
    if (this.authorityState.creationRequired) throw Object.assign(new Error('Create your character before beginning the game'), { code: 'CREATION_REQUIRED' })
    if (!allowMapActivation && (this.mapLoading || this.mapActivationPending)) throw Object.assign(new Error('A map is loading'), { code: 'BUSY' })
    if (this.inventoryRequest) return this.inventoryRequest.promise
    const request: InventoryRequest = { epoch: this.inventoryEpoch || 0, revision: Math.max(this.ownershipRevision || 0, this.authorityState.mutationRevision) }
    this.inventoryRequest = request
    this.setInventoryState({ status: 'pending', known: false, items: [], message: 'Refreshing inventory…' })
    request.promise = (async()=>{
      try {
        const response = await this.authority.inventory(this.player.id)
        if (this.stopped || !this.ready) throw new Error('Client stopped during inventory request')
        if (request.epoch !==( this.inventoryEpoch || 0)) {
          throw Object.assign(new Error('Inventory request was superseded'), { code: 'INVENTORY_SUPERSEDED' })
        }
        const result = response.result
        if (response.status !== 'completed' || !Number.isSafeInteger(response.revision) || response.revision < 0 ||
            result?.kind !== 'inventory' || typeof result.ownerId !== 'string' || !result.ownerId || result.ownerId !== this.player.sourcePath ||
            (response.revision < (this.ownershipRevision || 0) || isSupersededRevision(this.authorityState, response.revision))) throw new Error('Local server supplied invalid private inventory')
        const inventory = this.readPrivateInventory(result, response.revision)
        this.setInventoryState(inventory)
        if (this.interactionState?.inspected && isCurrentRevision(this.authorityState, this.interactionState.revision)) {
          this.interactionState = { ...this.interactionState, canTake: true, canPut: true }
          this.events.emit('Player:InteractionUpdated', this.interactionState)
        }
        return this.inventoryState
      } catch (error) {
        if (!this.stopped && request.epoch ===( this.inventoryEpoch || 0)) {
          this.setInventoryState({ status: errorCode(error) === 'INVENTORY_UNAVAILABLE' ? 'unavailable' : 'rejected',
            known: false, items: [], message: errorMessage(error) })
        }
        if (errorCode(error) === 'INVENTORY_UNAVAILABLE') return this.inventoryState
        throw error
      } finally { if (this.inventoryRequest === request) this.inventoryRequest = null }
    })()
    return request.promise
  }

  takeItem(targetId: string, itemId: string) { return this.transferItem('take', targetId, itemId) }

  takeAllItems(targetId: string) { return this.transferItem('take-all', targetId) }

  putItem(targetId: string, itemId: string) { return this.transferItem('put', targetId, itemId) }

  equipInventoryItem(itemId: string, slot?: EquipmentSlot) { return this.changeEquipment('equip', itemId, slot) }
  unequipInventorySlot(slot: EquipmentSlot) { return this.changeEquipment('unequip', undefined, slot) }
  setCombatMode(enabled: boolean) { return this.changeEquipment('combat-mode', undefined, undefined, enabled) }

  private async changeEquipment(action: 'equip' | 'unequip' | 'combat-mode', itemId?: string, requestedSlot?: EquipmentSlot, enabled?: boolean) {
    let request: ActionRequest | undefined
    try {
      this.assertAuthorityCommandReady()
      let before = this.inventoryState
      // Movement, pause and checkpoint actions can advance the mutation floor
      // without changing equipment. Refresh its private view before composing
      // a new intention instead of leaving the player with unusable controls.
      if (before?.known && before.status === 'ready' && before.equipment?.supported && !isCurrentRevision(this.authorityState, before.revision)) {
        await this.refreshInventory()
        this.assertAuthorityCommandReady()
        before = this.inventoryState
      }
      const equipment = before?.equipment
      if (!before?.known || before.status !== 'ready' || !equipment?.supported || !isCurrentRevision(this.authorityState, before.revision)) {
        throw Object.assign(new Error('Refresh supported inventory before changing equipment'), { code: 'EQUIPMENT_UNAVAILABLE' })
      }
      const items = privateItems(before.items)
      let slot = requestedSlot
      if (action === 'equip') {
        const item = items.find(row => row.id === itemId)
        if (!item?.equipSlots?.length) throw Object.assign(new Error('This item cannot be equipped'), { code: 'UNSUPPORTED_ITEM' })
        slot ??= item.equipSlots.find(candidate => equipment.slots.find(row => row.slot === candidate)?.itemId === null) ?? item.equipSlots[0]
        if (!isEquipmentSlot(slot) || !item.equipSlots.includes(slot)) throw Object.assign(new Error('This item does not fit that slot'), { code: 'INVALID_EQUIPMENT_SLOT' })
      } else if (action === 'unequip') {
        if (!isEquipmentSlot(slot) || !equipment.slots.some(row => row.slot === slot && row.itemId !== null)) {
          throw Object.assign(new Error('That equipment slot is empty'), { code: 'NOT_EQUIPPED' })
        }
      } else if (typeof enabled !== 'boolean') throw Object.assign(new Error('Combat mode requires an enabled state'), { code: 'INVALID_COMMAND' })
      if (action === 'combat-mode' && equipment.combatMode === enabled) return before
      const revision = this.authorityState.revision
      request = { action, commandId: this.authority.nextId, epoch: this.inventoryEpoch || 0 }
      this.transferRequest = request
      this.invalidateConversation(); this.clearContainerInspection()
      this.setInventoryState({ ...before, status: 'pending', message: action === 'equip' ? 'Equipping item…' : action === 'unequip' ? 'Removing equipment…' : 'Changing combat stance…' })
      const response = await (action === 'equip' ? this.authority.equip(this.player.id, itemId!, slot!, revision) :
        action === 'unequip' ? this.authority.unequip(this.player.id, slot!, revision) : this.authority.combatMode(this.player.id, enabled!, revision))
      if (this.stopped || !this.ready || request.epoch !== (this.inventoryEpoch || 0)) throw new Error('Equipment action was superseded')
      const result = response.result
      if (response.status !== 'completed' || !Number.isSafeInteger(response.revision) || response.revision < revision || result?.kind !== action || !result.inventory) {
        throw new Error('Local server supplied an invalid equipment action')
      }
      const after = this.readPrivateInventory(result.inventory, response.revision)
      const unchanged = (rows: PrivateItem[]) => rows.map(({ equippedSlot: _worn, ...row }) => row)
      if (!after.equipment?.supported || JSON.stringify(unchanged(after.items)) !== JSON.stringify(unchanged(items)) ||
          JSON.stringify(after.carrying) !== JSON.stringify(before.carrying) ||
          (action === 'equip' && after.equipment.slots.find(row => row.slot === slot)?.itemId !== itemId) ||
          (action === 'unequip' && after.equipment.slots.find(row => row.slot === slot)?.itemId !== null) ||
          (action === 'combat-mode' ? after.equipment.combatMode !== enabled : after.equipment.combatMode !== equipment.combatMode)) {
        throw new Error('Local server supplied inconsistent equipment ownership or stance')
      }
      const deadline = performance.now() + 10000
      while ((this.authorityState?.revision ?? -1) < response.revision) {
        if (this.stopped || !this.ready || request.epoch !== (this.inventoryEpoch || 0)) throw new Error('Equipment action was superseded')
        if (performance.now() >= deadline) throw new Error('Equipment snapshot did not arrive')
        await new Promise(resolve => setTimeout(resolve, 10))
      }
      if (isSupersededRevision(this.authorityState, response.revision)) throw new Error('Equipment response was superseded by a world change')
      const committed = this.authorityState.actors.find(actor => actor.id === this.player.id)?.lastCommand
      if (committed?.id !== response.id || committed.status !== 'completed' || committed.result?.kind !== action) {
        throw new Error('Equipment snapshot did not confirm the acknowledged command')
      }
      await this.authorityVisualReady
      if (this.stopped || !this.ready || request.epoch !== (this.inventoryEpoch || 0) || isSupersededRevision(this.authorityState, response.revision)) throw new Error('Equipment action was superseded')
      this.ownershipRevision = response.revision
      const message = action === 'equip' ? 'Item equipped.' : action === 'unequip' ? 'Item unequipped.' : enabled ? 'Weapons drawn.' : 'Weapons stowed.'
      this.setInventoryState({ ...after, message })
      return this.inventoryState
    } catch (error) {
      if (request && !this.stopped && request.epoch === (this.inventoryEpoch || 0)) {
        // Read after an uncertain acknowledgement; never resubmit an equip.
        this.invalidateInventory('Checking equipment…')
        await this.refreshInventory().catch(() => {})
      }
      throw error
    } finally { if (this.transferRequest === request) this.transferRequest = null }
  }

  setGroundState(action: string, status: string, message: string) {
    if (this.stopped) return
    this.groundState = { action, status, message }
    this.events.emit('Player:GroundUpdated', this.groundState)
  }

  pickupGroundItem(targetId: string) { return this.transferGroundItem('pickup', targetId) }

  dropItem(itemId: string) { return this.transferGroundItem('drop', itemId) }

  async transferGroundItem(action: 'pickup' | 'drop', itemId: string) {
    let request: ActionRequest | undefined
    const mapGeneration = this.mapGeneration
    try {
      this.assertAuthorityCommandReady()
      if (!this.inventoryState?.known || this.inventoryState.status !== 'ready') {
        throw Object.assign(new Error('Actor inventory is unavailable; ownership must be explicitly known'), { code: 'INVENTORY_UNAVAILABLE' })
      }
      const before = privateItems(this.inventoryState.items)
      const source = action === 'pickup' ? groundItems(this.authorityState?.groundItems || []).find(item => item.id === itemId) :
        before.find(item => item.id === itemId && item.canDrop === true)
      if (!source ||( action !== 'pickup' && action !== 'drop')) {
        throw Object.assign(new Error('This item does not support the requested ground action'), { code: 'UNSUPPORTED_ITEM' })
      }
      if (action === 'pickup' && before.some(item => item.id === itemId)) throw new Error('Ground and inventory views disagree')
      request = { action, epoch: this.inventoryEpoch || 0 }
      this.groundRequest = request
      this.invalidateConversation()
      this.clearContainerInspection()
      this.setGroundState(action, 'pending', action === 'pickup' ? 'Picking up item…' : 'Dropping item…')
      if (action === 'pickup') await this.useTarget(itemId, { groundAction: true })
      this.assertAuthorityCommandReady({ allowGroundRequest: true })
      if (request.epoch !==( this.inventoryEpoch || 0)) throw Object.assign(new Error('Ground action was superseded'), { code: 'INVENTORY_SUPERSEDED' })
      const revision = this.authorityState.revision
      const actorLocation = [...this.authorityState.actors.find(actor => actor.id === this.player.id)!.location]
      request.commandId = this.authority.nextId
      this.transferRequest = request
      const response = await this.authority[action](this.player.id, itemId, revision)
      if (this.stopped || !this.ready) throw new Error('Client stopped during ground action')
      if (request.epoch !==( this.inventoryEpoch || 0)) throw Object.assign(new Error('Ground action was superseded'), { code: 'INVENTORY_SUPERSEDED' })
      const result = response.result
      if (response.status !== 'completed' || !Number.isSafeInteger(response.revision) || response.revision <= revision ||
          result?.kind !== action || result[action === 'pickup' ? 'targetId' : 'itemId'] !== itemId ||
          result.inventory?.ownerId !== this.player.sourcePath) throw new Error('Local server supplied an invalid ground transfer')
      const inventoryView = this.readPrivateInventory(result.inventory, response.revision)
      const inventory = inventoryView.items
      const unchanged = before.filter(item => item.id !== itemId)
      if (unchanged.some(item => JSON.stringify(inventory.find(row => row.id === item.id)) !== JSON.stringify(item)) ||
          inventory.length !== before.length +( action === 'pickup' ? 1 : -1)) throw new Error('Local server supplied inconsistent ground ownership')
      if (action === 'pickup') {
        const item = inventory.find(row => row.id === itemId)
        const occupied = new Set(before.map(row => row.slot))
        let slot = 0
        while (occupied.has(slot)) slot++
        if (!item || item.slot !== slot || item.label !== source.label || item.type !== source.type ||
            item.prototypeId !== source.prototypeId || item.canDrop !== true || item.quantity !== undefined) {
          throw new Error('Local server changed the picked-up item')
        }
      } else {
        const [ground] = groundItems([result.ground])
        if (inventory.some(item => item.id === itemId) || ground.id !== itemId || ground.label !== source.label ||
            ground.type !== source.type || ground.prototypeId !== source.prototypeId ||
            JSON.stringify(ground.location) !== JSON.stringify(actorLocation)) throw new Error('Local server changed the dropped item')
      }
      this.ownershipRevision = response.revision
      const message = action === 'pickup' ? 'Item picked up.' : 'Item dropped.'
      this.setInventoryState({ ...inventoryView, message: inventory.length ? message : `${message} Your inventory is empty.` })
      await this.groundVisualReady
      if (this.stopped || request.epoch !==( this.inventoryEpoch || 0)) throw new Error('Ground action was superseded')
      this.setGroundState(action, 'completed', message)
      return { commandId: response.id, revision: response.revision, result: { ...result,
        inventory: { ownerId: result.inventory!.ownerId, items: inventory, carrying: inventoryView.carrying } } }
    } catch (error) {
      const currentRequest = !request || request.epoch === (this.inventoryEpoch || 0)
      if (request?.commandId && !this.stopped && request.epoch ===( this.inventoryEpoch || 0)) {
        this.invalidateInventory('Checking item ownership…')
        await this.refreshInventory().catch(() => {})
      }
      if (!this.stopped && currentRequest && mapGeneration === this.mapGeneration &&( !this.groundRequest || this.groundRequest === request)) this.setGroundState(action, 'rejected', errorMessage(error))
      throw error
    } finally {
      if (this.transferRequest === request) this.transferRequest = null
      if (this.groundRequest === request) this.groundRequest = null
    }
  }

  async transferItem(action: 'take' | 'put' | 'take-all', targetId: string, itemId?: string) {
    let request: ActionRequest | undefined
    const mapGeneration = this.mapGeneration
    try {
      if (!['take', 'take-all', 'put'].includes(action)) throw new Error('Unsupported item transfer')
      this.assertAuthorityCommandReady()
      this.invalidateConversation()
      const inspected = this.interactionState
      if (!inspected?.inspected || inspected.targetId !== targetId || !Number.isSafeInteger(inspected.revision) ||
          !isCurrentRevision(this.authorityState, inspected.revision)) {
        throw Object.assign(new Error('Inspect the container again before transferring an item'), { code: 'STALE_REVISION' })
      }
      if (!this.inventoryState?.known || this.inventoryState.status !== 'ready') {
        throw Object.assign(new Error('Actor inventory is unavailable; ownership must be explicitly known'), { code: 'INVENTORY_UNAVAILABLE' })
      }
      const before = privateItems(this.inventoryState.items)
      const containerBefore = privateItems(inspected.items)
      const taking = action !== 'put', batch = action === 'take-all'
      const source = taking ? containerBefore : before
      const destination = taking ? before : containerBefore
      // A batch names only its container on the wire. Keep the entire inspected
      // set locally to check the private ACK; the server selects and validates
      // every item, including behavior flags that presentation cannot inspect.
      const selected = batch ? [...source].sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id)) : source.filter(item => item.id === itemId)
      if (batch && !selected.length) throw Object.assign(new Error('This container is empty'), { code: 'EMPTY_CONTAINER' })
      const transferable = (item: PrivateItem) => ['Generic', 'Key'].includes(item.type) || ['Weapon', 'Armor'].includes(item.type) && !!item.equipSlots?.length
      if (!batch && (!selected.length || selected.some(item => !transferable(item) || item.equippedSlot !== undefined))) {
        throw Object.assign(new Error('Only a supported whole item can be transferred'), { code: 'UNSUPPORTED_ITEM' })
      }
      if (before.some(entry => containerBefore.some(other => other.id === entry.id))) {
        throw Object.assign(new Error('Private inventory views disagree; inspect again'), { code: 'INVENTORY_UNAVAILABLE' })
      }
      request = { action, commandId: this.authority.nextId, targetId, epoch: this.inventoryEpoch || 0 }
      this.transferRequest = request
      this.setInteractionState(targetId, 'pending', batch ? 'Taking all items…' : taking ? 'Taking item…' : 'Putting item in container…')
      const response = await( batch ? this.authority.takeAll(this.player.id, targetId, inspected.revision) :
        this.authority[action as 'take' | 'put'](this.player.id, targetId, itemId!, inspected.revision!))
      if (this.stopped || !this.ready) throw new Error('Client stopped during item transfer')
      if (request.epoch !==( this.inventoryEpoch || 0)) {
        throw Object.assign(new Error('Item transfer was superseded; inspect again'), { code: 'INVENTORY_SUPERSEDED' })
      }
      const result = response.result
      if (response.status !== 'completed' || !Number.isSafeInteger(response.revision) || response.revision <= inspected.revision ||
          result?.kind !== action || result.targetId !== targetId ||(
           batch ? selected.some(item => !transferable(item)) || !Array.isArray(result.itemIds) ||
            JSON.stringify(result.itemIds) !== JSON.stringify(selected.map(item => item.id)) : result.itemId !== itemId) ||
          result.inventory?.ownerId !== this.player.sourcePath) throw new Error('Local server supplied an invalid item transfer')
      const remaining = privateItems(result.items), inventoryView = this.readPrivateInventory(result.inventory, response.revision)
      const inventory = inventoryView.items
      const sourceAfter = taking ? remaining : inventory
      const destinationAfter = taking ? inventory : remaining
      const selectedIds = new Set(selected.map(item => item.id))
      const expected = source.filter(entry => !selectedIds.has(entry.id))
      const expectedIds = new Set([...destination.map(entry => entry.id), ...selectedIds])
      const occupied = new Set(destination.map(entry => entry.slot))
      const changedItem = selected.some(item => {
        const moved = destinationAfter.find(entry => entry.id === item.id)
        let slot = 0
        while (occupied.has(slot)) slot++
        occupied.add(slot)
        return !moved ||( batch && moved.slot !== slot) || JSON.stringify({ ...moved, slot: item.slot }) !== JSON.stringify(item)
      })
      if (sourceAfter.length !== expected.length || expected.some(entry =>
            JSON.stringify(sourceAfter.find(other => other.id === entry.id)) !== JSON.stringify(entry)) ||
          destinationAfter.length !== destination.length + selected.length || changedItem ||
          destinationAfter.some(entry => !expectedIds.has(entry.id)) ||
          destination.some(entry => JSON.stringify(destinationAfter.find(other => other.id === entry.id)) !== JSON.stringify(entry)) ||
          remaining.some(entry => inventory.some(other => other.id === entry.id))) throw new Error('Local server supplied inconsistent item ownership')
      this.ownershipRevision = response.revision
      const message = batch ? 'All items taken.' : taking ? 'Item taken.' : 'Item put in container.'
      this.setInventoryState({ ...inventoryView, message: inventory.length ? message : `${message} Your inventory is empty.` })
      this.setInteractionState(targetId, 'completed', remaining.length ? message : `${message} This container is empty.`, null, remaining, response.revision)
      return { commandId: response.id, revision: response.revision, result: { ...result, items: remaining,
        inventory: { ownerId: result.inventory!.ownerId, items: inventory, carrying: inventoryView.carrying } } }
    } catch (error) {
      const currentRequest = !request || request.epoch === (this.inventoryEpoch || 0)
      if (request && !this.stopped && request.epoch ===( this.inventoryEpoch || 0)) {
        // A timeout may hide a committed transfer. Re-read; never retry it.
        this.invalidateInventory('Checking item ownership…')
        await this.refreshInventory().catch(() => {})
      }
      if (!this.stopped && currentRequest && mapGeneration === this.mapGeneration &&( !this.transferRequest || this.transferRequest === request)) {
        this.setInteractionState(targetId, 'rejected', errorMessage(error))
      }
      throw error
    } finally { if (this.transferRequest === request) this.transferRequest = null }
  }

  assertAuthorityCommandReady({ allowPaused = false, allowGroundRequest = false, allowConversationRequest = false,
    allowCombatAction = false, allowUnable = false, allowCombatRequest = false, allowCreation = false, allowCreationRequest = false } = {}) {
    if (!this.authority || !this.ready || !this.player || this.stopped) throw new Error('Local player is not ready')
    if (this.authorityState.creationRequired && !allowCreation) throw Object.assign(new Error('Create your character before beginning the game'), { code: 'CREATION_REQUIRED' })
    if (this.creationSession?.busy && !allowCreationRequest) throw Object.assign(new Error('A character creation request is in progress'), { code: 'BUSY' })
    if (this.mapLoading || this.mapActivationPending || this.travelRequest) throw Object.assign(new Error('A map transition is in progress'), { code: 'BUSY' })
    if (this.companionSession?.busy) throw Object.assign(new Error('A companion action is already in progress'), { code: 'BUSY' })
    if (this.combatSession?.busy && !allowCombatRequest) throw Object.assign(new Error('A combat request is already in progress'), { code: 'BUSY' })
    const combatActor = this.authorityState?.combat?.actors.find(row => row.id === this.player.id)
    if (!allowUnable && combatActor && combatActor.life !== 'conscious') throw Object.assign(new Error(combatActor.life === 'unconscious' ?
      'Your character is unconscious. Wait for fatigue recovery or load a checkpoint.' : 'Your character has died. Load a checkpoint to continue.'),
      { code: combatActor.life === 'dead' ? 'DEFEATED' : 'UNCONSCIOUS' })
    if (!allowCombatAction && combatActor?.action) throw Object.assign(new Error('Your character is already attacking'), { code: 'BUSY' })
    if (this.pauseRequest || this.pausePending) {
      throw Object.assign(new Error('A pause action is already in progress'), { code: 'BUSY' })
    }
    if (!allowPaused && this.authorityState?.pause?.paused) {
      throw Object.assign(new Error('The local game is paused'), { code: 'PAUSED' })
    }
    if (this.checkpointRequest || this.checkpointPending || this.authorityState?.checkpoint?.busy) {
      throw Object.assign(new Error('A checkpoint action is already in progress'), { code: 'BUSY' })
    }
    if (this.transferRequest || this.inventoryRequest ||( this.groundRequest && !allowGroundRequest)) {
      throw Object.assign(new Error('An inventory action is already in progress'), { code: 'BUSY' })
    }
    if (this.characterRequest || this.journalRequest ||( this.conversationRequest && !allowConversationRequest)) {
      throw Object.assign(new Error('A conversation or journal action is already in progress'), { code: 'BUSY' })
    }
    if (this.movement || this.preparingMovement ||
        this.authorityState?.actors.find(actor => actor.id === this.player.id)?.movement) {
      throw Object.assign(new Error('Player is already moving'), { code: 'BUSY' })
    }
  }

  getCheckpointDevelopmentState() {
    const state = this.authorityState?.checkpoint
    if (!state) return { supported: false, busy: false }
    // Diagnostics expose capability and outcomes, never private save paths or
    // credentials. Error fields also follow an explicit public allowlist.
    return { supported: state.supported === true, busy: state.busy === true,
      ...(['save', 'load'].includes(state.lastAction || '') ? { lastAction: state.lastAction } : {}),
      ...(typeof state.savedAt === 'string' ? { savedAt: state.savedAt } : {}),
      ...(state.error && typeof state.error.message === 'string' ? { error: {
        ...(typeof state.error.code === 'string' ? { code: state.error.code } : {}),
        message: state.error.message } } : {}) }
  }

  getPauseDevelopmentState() {
    const state = this.authorityState?.pause
    return { supported: state?.supported === true, paused: state?.paused === true }
  }

  publishPauseState(status = this.pauseState?.status || 'idle', message?: string) {
    if (this.stopped) return
    const state = this.getPauseDevelopmentState()
    this.pauseState = { ...state, moving: !!this.authorityState?.actors.find(actor => actor.id === this.player?.id)?.movement,
      status, message: message ||( status === 'pending' ? this.pauseState?.message :
        state.paused ? 'Local game paused.' : 'Local game running.') }
    const signature = JSON.stringify(this.pauseState)
    if (signature !== this.pauseSignature) {
      this.pauseSignature = signature
      this.events.emit('Player:PauseUpdated', this.pauseState)
    }
  }

  async setPaused(paused: boolean) {
    let request: ActionRequest | undefined
    try {
      if (!this.authority || !this.ready || !this.player || this.stopped) throw new Error('Local player is not ready')
      if (this.mapLoading || this.mapActivationPending || this.travelRequest) throw Object.assign(new Error('A map transition is in progress'), { code: 'BUSY' })
      if (this.authorityState.creationRequired || this.creationSession?.busy) throw Object.assign(new Error('Create your character before beginning the game'), { code: 'CREATION_REQUIRED' })
      if (typeof paused !== 'boolean') throw new Error('Pause state must be a boolean')
      if (this.pauseRequest || this.pausePending || this.checkpointRequest || this.checkpointPending || this.transferRequest || this.inventoryRequest || this.groundRequest || this.conversationRequest || this.journalRequest || this.characterRequest || this.companionSession?.busy || this.combatSession?.busy ||
          this.authorityState?.checkpoint?.busy) {
        throw Object.assign(new Error('Another session action is already in progress'), { code: 'BUSY' })
      }
      if (this.authorityState?.pause?.supported !== true) {
        throw Object.assign(new Error('Pausing is unavailable for this session'), { code: 'PAUSE_UNAVAILABLE' })
      }
      const action = paused ? 'pause' : 'resume'
      request = { action, paused }
      this.pauseRequest = request
      this.invalidateConversation()
      this.clearContainerInspection()
      this.publishPauseState('pending', paused ? 'Pausing local game…' : 'Resuming local game…')
      // Pause is permitted while an existing movement or approach is pending.
      // Its acknowledgement must never replace that command's completion wait.
      const accepted = await this.authority[action](this.player.id)
      if (!this.ready || this.stopped) throw new Error('Client stopped during pause request')
      if (accepted.status !== 'completed' || accepted.result?.kind !== action || accepted.result.paused !== paused ||
          !Number.isSafeInteger(accepted.id) || accepted.id < 1 ||
          !Number.isSafeInteger(accepted.revision) || accepted.revision < 0) {
        throw new Error('Local server supplied an invalid pause result')
      }
      const completed = await new Promise<PauseCompletion>((resolve, reject) => {
        const pending: PausePending = { action, paused, commandId: accepted.id, revision: accepted.revision, resolve, reject }
        this.pausePending = pending
        pending.timer = setTimeout(() => {
          if (this.pausePending !== pending) return
          this.pausePending = null
          reject(Object.assign(new Error('Timed out waiting for the local pause state'), { code: 'PAUSE_TIMEOUT' }))
        }, 5000)
        // A pause leaves actor.lastCommand intact. Reconcile the acknowledged
        // revision and server pause state, including broadcasts received first.
        this.reconcilePause()
      })
      if (!this.ready || this.stopped) throw new Error('Client stopped during pause completion')
      this.publishPauseState('completed')
      return completed
    } catch (error) {
      if (request ||( !this.pauseRequest && !this.pausePending)) this.publishPauseState('rejected', errorMessage(error))
      throw error
    } finally {
      if (this.pauseRequest === request) this.pauseRequest = null
    }
  }

  reconcilePause() {
    const pending = this.pausePending
    if (!pending || this.stopped || !this.ready || (this.authorityState?.revision ?? -1) < pending.revision) return
    this.pausePending = null
    clearTimeout(pending.timer)
    if (this.authorityState?.pause?.paused !== pending.paused) {
      pending.reject(Object.assign(new Error('A newer session action changed the local pause state'), { code: 'PAUSE_SUPERSEDED' }))
      return
    }
    pending.resolve({ commandId: pending.commandId, kind: pending.action, paused: pending.paused })
  }

  setCheckpointState(action: string, status: string, message: string, savedAt?: string) {
    if (this.stopped) return
    this.checkpointState = { action, status, message,
      ...(typeof savedAt === 'string' ? { savedAt } : {}) }
    this.events.emit('Player:CheckpointUpdated', this.checkpointState)
  }

  saveCheckpoint() { return this.requestCheckpoint('save') }

  loadCheckpoint() { return this.requestCheckpoint('load') }

  async requestCheckpoint(action: 'save' | 'load') {
    let request: ActionRequest | undefined
    try {
      this.assertAuthorityCommandReady({ allowPaused: true, allowCombatAction: true, allowUnable: true, allowCreation: true })
      this.invalidateConversation()
      if (action === 'load') {
        this.clearContainerInspection()
        if (this.inventoryState) this.invalidateInventory('Loading inventory…')
      }
      request = { action }
      this.checkpointRequest = request
      this.setCheckpointState(action, 'pending', action === 'save' ? 'Saving checkpoint…' : 'Loading checkpoint…')
      const accepted = await this.authority[action](this.player.id)
      if (!this.ready || this.stopped) throw new Error('Client stopped during checkpoint request')
      if (accepted.status !== 'completed' || accepted.result?.kind !== action ||
          typeof accepted.result.savedAt !== 'string') throw new Error('Local server supplied an invalid checkpoint result')
      const completed = await new Promise<CheckpointCompletion>((resolve, reject) => {
        this.checkpointPending = { action, commandId: accepted.id, resolve, reject }
        // A terminal snapshot can precede its acknowledgement. Reconcile the
        // newest received state without writing the acknowledgement into it.
        this.reconcileCheckpoint()
      })
      if (!this.ready || this.stopped) throw new Error('Client stopped during checkpoint completion')
      if (action === 'load' && this.authorityState.creationRequired !== undefined) {
        this.creationSession?.invalidate()
        await this.getCreationSession().fetch()
        if (!this.authorityState.creationRequired) await this.refreshCreatedCharacterPrivateViews()
      }
      if (action === 'load' && this.authorityState.creationRequired === undefined && this.inventoryState) await this.refreshInventory()
      if (action === 'load' && this.authorityState.creationRequired === undefined && this.journalState) await this.getConversationSession().fetchJournal()
      if (action === 'load' && this.authorityState.creationRequired === undefined && this.companionSession) await this.companionSession.fetch()
      if (action === 'load' && this.authorityState.creationRequired === undefined && this.authorityState.combat) await this.getCombatSession().fetch()
      this.setCheckpointState(action, 'completed', action === 'save' ? 'Checkpoint saved.' : 'Checkpoint loaded.', completed.savedAt)
      return completed
    } catch (error) {
      // A second local request must not replace an outstanding action's status.
      if (request ||( !this.checkpointRequest && !this.checkpointPending)) {
        this.setCheckpointState(action, 'rejected', errorMessage(error))
      }
      if (request && action === 'load' && this.inventoryState && !this.stopped && !this.inventoryRequest) {
        await this.refreshInventory().catch(() => {})
      }
      throw error
    } finally {
      if (this.checkpointRequest === request) this.checkpointRequest = null
    }
  }

  reconcileCheckpoint() {
    const pending = this.checkpointPending
    if (!pending || pending.finishing || this.mapLoading || this.mapActivationPending) return
    const command = this.authorityState?.actors.find(actor => actor.id === this.player?.id)?.lastCommand
    if (command?.id !== pending.commandId || command.type !== pending.action) return
    if (command.status === 'interrupted') {
      this.checkpointPending = null
      pending.reject(Object.assign(new Error(command.message || 'Checkpoint action was interrupted'), { code: command.code }))
    } else if (command.status === 'completed' && command.result?.kind === pending.action &&
        typeof command.result.savedAt === 'string') {
      pending.finishing = true
      Promise.all([this.authorityVisualReady, this.groundVisualReady, this.npcVisualReady, this.scriptVisualReady]).then(() => {
        if (this.checkpointPending !== pending || this.stopped) return
        this.checkpointPending = null
        pending.resolve({ commandId: pending.commandId, kind: pending.action, savedAt: command.result!.savedAt! })
      }, error => this.onRuntimeError(error))
    }
  }

  applyAuthorityDoors(doors: InteractionTarget[]) {
    const entities = new Map()
    for (const entity of this.world.entityManager.entities.values()) {
      if (entity.sourcePath && entity.map === this.map) entities.set(entity.sourcePath, entity)
    }
    for (const door of doors) {
      const entity = entities.get(door.id)
      if (!entity) throw new Error('Local server door has no matching map object')
      // Unsupported artwork has no managed pose on the host. Preserve its
      // converted collision flags here too, including an inherited NoBlock.
      if (!Number.isInteger(door.closedFrame) || !Number.isInteger(door.openFrame)) continue
      entity.portalOpen = door.open
      const sprite = entity.visual?.classes?.current?.sprite
      const frame = door.open ? door.openFrame : door.closedFrame
      if (sprite && Number.isInteger(door.openFrame) && Number.isInteger(door.closedFrame)) sprite.setPortalState(frame)
    }
    const signature = JSON.stringify(doors)
    if (signature !== this.authorityDoorSignature) {
      this.authorityDoorSignature = signature
      this.events.emit('World:InteractionsUpdated', doors)
    }
  }

  applyAuthorityContainers(containers: InteractionTarget[]) {
    const signature = JSON.stringify(containers)
    if (signature !== this.authorityContainerSignature) {
      this.authorityContainerSignature = signature
      this.events.emit('World:ContainersUpdated', containers)
    }
  }

  applyAuthorityGroundItems(rows: unknown) {
    const items = groundItems(rows)
    const signature = JSON.stringify(items)
    if (signature === this.authorityGroundSignature) return
    if (this.itemLifecycleRoster) {
      for (const item of items) {
        const identity = this.itemLifecycleRoster.get(item.id) || this.legacyGroundRoster?.get(item.id), lifecycle = this.authorityState?.itemLifecycle.objects.find(row => row.id === item.id)
        if (!identity || identity.entity.base.prototype !== item.prototypeId || identity.entity.base.type !== item.type ||
            item.mapId !== undefined && item.mapId !== this.map.id || lifecycle && (lifecycle.destroyed || lifecycle.mapId !== this.map.id ||
            lifecycle.location[0] !== item.location[0] || lifecycle.location[1] !== item.location[1])) throw new Error('Local server ground item disagrees with its lifecycle')
      }
      // Placement and tombstones were already committed atomically with NPCs.
      // An absent public ground row can be held; never infer or reveal an owner.
      this.authorityGroundSignature = signature
      this.events.emit('World:GroundItemsUpdated', items)
      this.reconcileItemLifecycleSprites()
      if (!this.itemLifecycleRoster.size && !this.legacyGroundRoster?.size) return
      const map = this.map, generation = this.mapGeneration
      this.groundVisualReady = Promise.resolve(this.groundVisualReady).then(async () => {
        for (const { entity } of [...this.itemLifecycleRoster?.values() || [], ...this.legacyGroundRoster?.values() || []]) {
          if (this.stopped || generation !== this.mapGeneration) return
          if (entity.ground && entity.map === map && !entity.base.flags.has('Destroyed') && entity.visual?.classes.current?.sprite?.iso.parent !== map.objectGroup) {
            await this.scene.addEntity(entity, map.objectGroup)
          }
          this.reconcileItemLifecycleSprites()
        }
        if (!this.stopped && generation === this.mapGeneration) this.scene.sortGroup(map.objectGroup)
      })
      this.groundVisualReady.catch(error => { if (!this.stopped && generation === this.mapGeneration) this.onRuntimeError(error) })
      return
    }
    const entities = new Map([...this.world.entityManager.entities.values()]
      .filter(entity => entity.sourcePath).map(entity => [entity.sourcePath, entity]))
    for (const item of items) {
      const entity = entities.get(item.id)
      if (!entity || entity.item?.groundTransferSupported !== true || entity.base.type !== 'Generic' ||
          entity.base.prototype !== item.prototypeId || !entity.base.flags.has('NoBlock') ||
          (this.authorityState?.mapEpoch !== undefined && item.mapId !== this.map.id) ||
          !this.map.getTile(...item.location)) throw new Error('Local server ground item has no matching authored map object')
    }
    const visible = new Map(items.map(item => [item.id, item]))
    const managed = [...entities.values()].filter(entity => entity.item?.groundTransferSupported === true && entity.base.type === 'Generic' &&
      (entity.map === this.map || visible.has(entity.sourcePath)))
    this.groundOrigins ||= new WeakMap()
    for (const entity of managed) {
      if (!entity.groundInitialLocation) entity.groundInitialLocation = Location.transformToRaw(entity.base.location)
      if (!this.groundOrigins.has(entity)) this.groundOrigins.set(entity, entity.map || this.map)
      const row = visible.get(entity.sourcePath)
      const location = row?.location || entity.groundInitialLocation
      const next = new Location(location)
      const targetMap = row ? this.map : this.groundOrigins.get(entity)!
      if (entity.map !== targetMap) this.world.placeEntity(entity, targetMap, next)
      else if (!entity.base.location.equals(next)) {
        targetMap.moveEntity(entity, entity.base.location, next)
        entity.base.location.set(location)
      }
      entity.ground = !!row
      const sprite = entity.visual?.classes?.current?.sprite
      if (sprite) {
        sprite.iso.visible = entity.ground
        if (!entity.ground) sprite.iso.removeFromParent()
        sprite.setPosition(location[0] * 40, location[1] * 40)
      }
    }
    this.authorityGroundSignature = signature
    this.events.emit('World:GroundItemsUpdated', items)
    if (!managed.length) return
    // Keep loaded artwork for later drops. Recheck the latest committed state
    // after an asynchronous first load so an older drop cannot revive a pickup.
    const map = this.map, generation = this.mapGeneration
    this.groundVisualReady = Promise.resolve(this.groundVisualReady).then(async () => {
      if (this.stopped || generation !== this.mapGeneration) return
      for (const entity of managed) {
        if (entity.ground && entity.map === map && entity.visual?.classes?.current?.sprite?.iso.parent !== map.objectGroup) {
          await this.scene.addEntity(entity, map.objectGroup)
        }
        if (this.stopped || generation !== this.mapGeneration) return
        const sprite = entity.visual?.classes?.current?.sprite
        if (sprite) {
          sprite.iso.visible = entity.ground === true
          if (!entity.ground) sprite.iso.removeFromParent()
          sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
        }
      }
      this.scene.sortGroup(map.objectGroup)
    })
    this.groundVisualReady.catch(error => { if (generation === this.mapGeneration) this.onRuntimeError(error) })
  }

  private disposeClientScripts(): void {
    const runtime = this.scriptRuntime
    const loader = this.scriptLoader
    this.scriptRuntime = undefined
    this.scriptLoader = undefined
    this.scriptPacket = undefined
    this.scriptPrograms = []
    runtime?.dispose()
    loader?.dispose()
  }

  initializeClientScripts(): void {
    this.disposeClientScripts()
    const programs: ClientScriptDefinition[] = []
    if (typeof this.options.scriptManifestPath === 'string') {
      try {
        const loader = new NodeScriptLoader(this.options.scriptManifestPath, { realm: 'client' })
        this.scriptLoader = loader
        for (const entry of loader.manifest.scripts.filter(entry => entry.realm === 'client')) {
          const definition = loader.resolve(entry.id, 'client')
          if (!definition || definition.realm !== 'client') throw new Error('Client presentation module has an invalid realm')
          programs.push(definition)
        }
      } catch (error) {
        this.scriptLoader?.dispose()
        this.scriptLoader = undefined
        if (errorCode(error) !== 'ENOENT' || this.options.moduleId === 'inventory-workshop') throw error
      }
    }
    this.scriptPrograms = programs.length ? programs : [defaultPresentation]
    const epoch = this.scriptEpoch
    this.scriptRuntime = new ClientScriptEngine({ scripts: this.scriptPrograms, emitPresentation: (effect: ScriptPresentation) => {
      const packet = this.scriptPacket
      if (this.stopped || !packet || epoch !== this.scriptEpoch) return
      this.scriptMessage = { text: effect.text, epoch: packet.epoch, sequence: packet.sequence,
        ...(effect.targetId ? { targetId: effect.targetId } : {}) }
      this.events.emit('Player:ScriptMessage', this.scriptMessage)
    } })
  }

  receiveScriptPresentation(event: AuthorityPresentation): void {
    if (!this.stopped && (this.mapLoading || this.mapActivationPending)) {
      if (event.epoch !== this.authorityState?.scriptEpoch) return
      if (this.mapPresentationQueue.length >= 64) throw new Error('Too many presentation events during map loading')
      this.mapPresentationQueue.push(event)
      return
    }
    if (this.stopped || event.epoch !== this.scriptEpoch) return
    if (!this.scriptRuntime) this.initializeClientScripts()
    this.scriptPacket = event
    try {
      for (const program of this.scriptPrograms) this.scriptRuntime!.run(program.id, 0, { ...event })
    } finally { this.scriptPacket = undefined }
  }

  applyScriptObjects(rows: ScriptObjectState[]): void {
    const map = this.map, generation = this.mapGeneration
    const states = new Map(rows.map(row => [row.id, row.off]))
    const entities = [...this.world.entityManager.entities.values()].filter(entity => entity.map === this.map && entity.base.type === 'Npc')
    for (const id of states.keys()) {
      if (entities.filter(entity => entity.sourcePath === id).length !== 1) throw new Error('Unknown authoritative script object')
    }
    this.scriptObjects = states
    const loading: Promise<unknown>[] = []
    for (const entity of entities) {
      if (states.has(entity.sourcePath)) entity.scriptOff = states.get(entity.sourcePath)!
      else if (!this.generatedNpcRoster?.has(entity.sourcePath)) delete entity.scriptOff
      const off = entity.scriptOff ?? entity.base.flags.has('Off')
      const sprites = new Set(Object.values(entity.visual?.classes || {}).map(value => value.sprite).filter((value): value is Sprite => !!value))
      if (!off && !sprites.size && entity.visual) {
        this.scriptSpriteLoads ||= new Map()
        let pending = this.scriptSpriteLoads.get(entity)
        if (!pending) {
          const component = entity.visual
          const generated = this.generatedNpcRoster?.get(entity.sourcePath)?.entity === entity
          const task = this.scene.addEntity(entity, map.objectGroup).then(() => {
            if (this.stopped) { if (generated) this.hideGeneratedNpcVisual(component); return }
            this.reconcileManagedNpcSprites(entity)
            if (!this.stopped && generation === this.mapGeneration && entity.map === this.map) this.updateScriptObjectVisibility(entity)
          }).finally(() => { if (this.scriptSpriteLoads.get(entity) === task) this.scriptSpriteLoads.delete(entity) })
          pending = task; this.scriptSpriteLoads.set(entity, task); this.trackGeneratedNpcLoad(entity, task)
        }
        loading.push(pending)
      } else this.updateScriptObjectVisibility(entity)
      if (off && this.interactionState?.targetId === entity.sourcePath) {
        this.interactionState = null
        this.events.emit('Player:InteractionUpdated', null)
      }
      if (off && this.conversationState?.targetId === entity.sourcePath) this.invalidateConversation()
    }
    this.scriptVisualReady = Promise.all(loading)
    this.scriptVisualReady.catch(error => { if (generation === this.mapGeneration) this.onRuntimeError(error) })
  }

  private updateScriptObjectVisibility(entity: Entity): void {
    const off = entity.scriptOff ?? entity.base.flags.has('Off')
    this.scriptSpriteState ||= new WeakMap()
    for (const sprite of new Set(Object.values(entity.visual?.classes || {}).map(value => value.sprite))) {
      if (!sprite) continue
      const iso = sprite.iso
      const previous = this.scriptSpriteState.get(iso)
      if (off) {
        if (!previous) this.scriptSpriteState.set(iso, { visible: iso.visible, renderable: iso.renderable, eventMode: iso.eventMode })
        iso.visible = false
        iso.renderable = false
        iso.eventMode = 'none'
      } else if (previous) {
        iso.renderable = previous.renderable
        iso.eventMode = previous.eventMode
        const tile = this.map.getTile(entity.base.location.x, entity.base.location.y)
        iso.visible = this.scene.roofLayer ? tile?.outdoor !== false || !this.scene.roofLayer.isCovered(entity.base.location, true) : previous.visible
        this.scriptSpriteState.delete(iso)
      }
    }
    this.guiManager?.setEntityVisibility?.(entity, !off)
  }

  private prepareNpcWorld(snapshot: AuthoritySnapshot, map: GameMap): NpcWorldCandidate {
    const worldMaps = this.world.maps || new Map([[map.id, map]])
    const managed = prepareManagedNpcPlacements(readManagedNpcSnapshot(snapshot.managedNpcs),
      this.world.entityManager.entities.values(), worldMaps, this.managedNpcRoster)
    const declaration = readGeneratedNpcSnapshot(snapshot.generatedNpcs)
    if (declaration.objects.some(row => managed.roster.has(row.id))) throw new Error('Generated NPC also appeared in the static roster')
    if (!this.generatedNpcTemplates) {
      if (declaration.templates.length) throw new Error('Generated NPC templates have not been verified')
      this.generatedNpcTemplates = emptyGeneratedNpcTemplates(); this.generatedNpcTemplateSignature = '[]'
    }
    if (JSON.stringify(declaration.templates) !== this.generatedNpcTemplateSignature) throw new Error('Generated NPC template declarations changed')
    const generated = prepareGeneratedNpcs(declaration, this.world.entityManager, worldMaps, this.generatedNpcTemplates,
      { pinned: this.generatedNpcRoster, sectorEntities: managed.sectorEntities, npcBuckets: managed.npcBuckets })
    try {
      const maps = new Map([...managed.maps, ...generated.maps])
      const objects = [...managed.objects, ...declaration.objects.map(({ id, mapId, location }) => ({ id, mapId, location }))]
      const lifecycle = prepareItemLifecycleProjection(readItemLifecycleSnapshot(snapshot.itemLifecycle), generated.entityRegistry.values(), worldMaps,
        { activeMapId: map.id, groundItems: groundItems(snapshot.groundItems || []), epoch: snapshot.scriptEpoch,
          previousEpoch: this.authorityState?.scriptEpoch, previousObjects: this.authorityState?.itemLifecycle?.objects,
          pinned: this.itemLifecycleRoster, legacy: this.legacyGroundRoster, sectorEntities: generated.sectorEntities })
      return { managed, generated, lifecycle, entityRegistry: generated.entityRegistry, maps, objects }
    } catch (error) { generated.discard(); throw error }
  }

  private prepareAuthorityNpcProjection(snapshot: AuthoritySnapshot) {
    const map = this.world.maps?.get(snapshot.mapId) || (snapshot.mapId === this.map.id ? this.map : undefined)
    const actor = snapshot.actors.find(row => row.id === this.player.id)
    if (!map || !actor || !Array.isArray(actor.location) || actor.location.length !== 2 || !actor.location.every(Number.isSafeInteger)) {
      throw new Error('Local server supplied an invalid actor state')
    }
    readActorAppearance(actor.appearance)
    if (actor.location.some(coordinate => coordinate < 0) || typeof map.getTile === 'function' && !map.getTile(...actor.location) ||
        typeof map.getSectorFromLocation === 'function' && !map.getSectorFromLocation(new Location(actor.location))) throw new Error('Local server actor is outside loaded geometry')
    if (snapshot.pause && (typeof snapshot.pause.supported !== 'boolean' || typeof snapshot.pause.paused !== 'boolean')) throw new Error('Local server supplied an invalid pause state')
    const candidate = this.prepareNpcWorld(snapshot, map)
    try {
      const npcs = snapshotNpcs(snapshot.npcs), npcEntities = this.validateNpcEntities(npcs, map, candidate)
      const combat = readCombatSnapshot(snapshot.combat)
      const combatEntities = this.validateCombatEntities(combat, map, candidate, map === this.map && snapshot.mapEpoch === this.activeMapEpoch)
      this.validateSnapshotObjects(snapshot, map, candidate)
      return { ...candidate, npcs, npcEntities, combat, combatEntities }
    } catch (error) { candidate.generated.discard(); throw error }
  }

  private validateSnapshotObjects(snapshot: AuthoritySnapshot, map: GameMap, managed: NpcWorldCandidate): void {
    const entities = [...managed.entityRegistry.values()], generated = new Map(snapshot.generatedNpcs.objects.map(row => [row.id, row]))
    for (const row of snapshot.scriptObjects || []) {
      if (entities.filter(entity => (managed.maps.get(entity.sourcePath) || entity.map) === map && entity.base.type === 'Npc' && entity.sourcePath === row.id).length !== 1) {
        throw new Error('Unknown authoritative script object')
      }
      if (generated.has(row.id) && generated.get(row.id)!.off !== row.off) throw new Error('Generated NPC script visibility disagrees with its retained state')
    }
    for (const row of snapshot.doors || []) {
      if (!entities.some(entity => entity.map === map && entity.sourcePath === row.id)) throw new Error('Local server door has no matching map object')
    }
    for (const item of groundItems(snapshot.groundItems || [])) {
      const matching = entities.filter(entity => entity.sourcePath === item.id), entity = matching[0]
      if (matching.length !== 1 || !entity || entity.item?.groundTransferSupported !== true || entity.base.type !== 'Generic' ||
          entity.base.prototype !== item.prototypeId || !entity.base.flags.has('NoBlock') ||
          (snapshot.mapEpoch !== undefined && item.mapId !== map.id) || !map.getTile(...item.location)) {
        throw new Error('Local server ground item has no matching authored map object')
      }
    }
    for (const target of snapshot.scriptTargets || []) {
      const matching = entities.filter(entity => (managed.maps.get(entity.sourcePath) || entity.map) === map && entity.sourcePath === target.id)
      const placement = managed.objects.find(row => row.id === target.id), entity = matching[0]
      if (matching.length !== 1 || !entity || generated.get(target.id)?.off ||
          JSON.stringify(target.location) !== JSON.stringify(placement?.location || [entity.base.location.x, entity.base.location.y])) throw new Error('Unknown authoritative script target')
    }
    // ConversationSession.targets also publishes UI events. Validate its wire
    // shape here without publishing a capability from an unaccepted packet.
    const targets = snapshot.conversationTargets || [], ids = new Set<string>()
    const text = (value: unknown, limit: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= limit && !/[\x00-\x08\x0b-\x1f\x7f]/.test(value)
    if (!Array.isArray(targets) || targets.length > 64) throw new Error('Local server supplied invalid conversation targets')
    for (const row of targets) {
      if (!isRecord(row) || !text(row.id, 1024) || ids.has(row.id) || row.kind !== 'conversation' || !text(row.label, 128) ||
          !Array.isArray(row.location) || row.location.length !== 2 || !isInteger(row.location[0]) || !isInteger(row.location[1])) throw new Error('Local server supplied invalid conversation targets')
      ids.add(row.id)
      const birth = generated.get(row.id)
      if (birth && (birth.off || birth.mapId !== map.id || JSON.stringify(birth.location) !== JSON.stringify(row.location))) throw new Error('Generated NPC conversation target disagrees with its retained state')
    }
  }

  /** Startup has loaded every declared travel map, but has not exposed any of
   * their sectors to the scene. Validate the full roster and active identities
   * in that state so restored inactive-map followers never flash at home. */
  private applyInitialManagedNpcs(snapshot: AuthoritySnapshot): void {
    const candidate = this.prepareNpcWorld(snapshot, this.map)
    try {
      this.validateNpcEntities(snapshotNpcs(snapshot.npcs), this.map, candidate)
      const combat = readCombatSnapshot(snapshot.combat)
      for (const row of combat?.actors || []) {
        if (snapshot.actors.some(actor => actor.id === row.id)) continue
        const matching = [...candidate.entityRegistry.values()].filter(entity =>
          entity.sourcePath === row.id && entity.base.type === 'Npc' && (candidate.maps.get(row.id) || entity.map) === this.map)
        if (matching.length !== 1) throw new Error('Unknown authoritative combat actor')
      }
      this.validateSnapshotObjects(snapshot, this.map, candidate)
    } catch (error) { candidate.generated.discard(); throw error }
    this.commitAuthorityWorldProjection(candidate)
  }

  private commitAuthorityWorldProjection(candidate: NpcWorldCandidate): void {
    const { managed: prepared, generated, lifecycle } = candidate
    let applied = false, birthsApplied = false
    try { prepared.apply(); applied = true; generated.apply(); birthsApplied = true; lifecycle.apply() }
    catch (error) {
      if (birthsApplied) generated.preflightRollback()
      if (birthsApplied) generated.rollback()
      if (applied) prepared.rollback()
      generated.discard(); throw error
    }
    this.managedNpcRoster ||= prepared.roster; this.generatedNpcRoster = generated.roster
    this.itemLifecycleRoster ||= lifecycle.roster
    this.legacyGroundRoster = lifecycle.legacyRoster
    if (prepared.relocated.size || generated.relocated.size || generated.changed.size) {
      this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
      for (const entity of prepared.relocated) this.npcDirections?.delete(entity.sourcePath)
      for (const entity of generated.relocated) this.npcDirections?.delete(entity.sourcePath)
    }
    generated.publish()
    this.reconcileManagedNpcSprites()
    this.reconcileItemLifecycleSprites()
  }

  private reconcileItemLifecycleSprites(): void {
    this.itemSpriteState ||= new WeakMap()
    for (const { entity } of [...this.itemLifecycleRoster?.values() || [], ...this.legacyGroundRoster?.values() || []]) {
      const active = !this.stopped && !this.mapLoading && entity.map === this.map && entity.ground === true &&
        !entity.base.flags.hasAny(['Destroyed', 'Off', 'DontDraw'])
      const current = entity.visual?.classes.current?.sprite
      for (const sprite of new Set(Object.values(entity.visual?.classes || {}).map(visual => visual.sprite))) {
        if (!sprite) continue
        const iso = sprite.iso, visible = active && sprite === current
        if (!visible) {
          if (!this.itemSpriteState.has(iso)) this.itemSpriteState.set(iso, { renderable: iso.renderable, eventMode: iso.eventMode })
          iso.visible = false; iso.renderable = false; iso.eventMode = 'none'; iso.removeFromParent()
        } else {
          const previous = this.itemSpriteState.get(iso)
          if (previous) { iso.renderable = previous.renderable; iso.eventMode = previous.eventMode; this.itemSpriteState.delete(iso) }
          if (iso.parent !== this.map.objectGroup) this.map.objectGroup.addChild(iso)
          const tile = this.map.getTile(entity.base.location.x, entity.base.location.y)
          iso.visible = tile?.outdoor !== false || !this.scene.roofLayer?.isCovered(entity.base.location, true)
          this.scene.roofLayer?.trackEntity?.(entity, sprite)
        }
        sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
      }
      this.guiManager?.setEntityVisibility?.(entity, active)
      if (!active && this.interactionState?.targetId === entity.sourcePath) {
        this.interactionState = null; this.events.emit('Player:InteractionUpdated', null)
      }
    }
  }

  /** Cached artwork belongs to the same NPC instance across maps. An older
   * atlas promise can finish at any time; always attach using current placement,
   * never the map captured by that promise. Inactive sprites stay hidden. */
  private reconcileManagedNpcSprites(only?: Entity): void {
    for (const { entity } of [...this.managedNpcRoster?.values() || [], ...this.generatedNpcRoster?.values() || []]) {
      if (only && only !== entity) continue
      const map = entity.map as ClientMap, current = entity.visual?.classes.current?.sprite
      const active = !this.stopped && entity.map === this.map && !this.mapLoading
      const generatedOff = this.generatedNpcRoster?.has(entity.sourcePath) && entity.scriptOff === true
      for (const sprite of new Set(Object.values(entity.visual?.classes || {}).map(visual => visual.sprite))) {
        if (!sprite) continue
        if (sprite !== current || this.stopped || generatedOff || !map.objectGroup || map.objectGroup.destroyed) sprite.iso.removeFromParent()
        else if (sprite.iso.parent !== map.objectGroup) map.objectGroup.addChild(sprite.iso)
        if (active && sprite === current) this.scene.roofLayer?.trackEntity?.(entity, sprite)
        if (!active || !this.npcPoses?.has(entity.sourcePath)) sprite.setPosition(entity.base.location.x * 40 + (entity.base.offset?.x || 0), entity.base.location.y * 40 + (entity.base.offset?.y || 0))
        const tile = map.getTile(entity.base.location.x, entity.base.location.y)
        sprite.iso.visible = active && sprite === current && !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
          !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
          (tile?.outdoor !== false || !this.scene.roofLayer?.isCovered(entity.base.location, true))
      }
    }
  }

  private validateNpcEntities(rows: SnapshotNpc[], map: GameMap = this.map, managed?: NpcWorldCandidate): Map<string, Entity> {
    const entities = new Map<string, Entity>()
    for (const row of rows) {
      const matching = [...(managed?.entityRegistry || this.world.entityManager.entities).values()].filter(entity =>
        (managed?.maps.get(entity.sourcePath) || entity.map) === map && entity.base.type === 'Npc' && entity.sourcePath === row.id)
      if (matching.length !== 1) throw new Error('Unknown authoritative NPC identity')
      for (const position of [row.location, ...(row.movement ? [row.movement.from, row.movement.to] : [])]) {
        if (position[0] >= map.width * Sector.Width || position[1] >= map.height * Sector.Height || !map.getTile(position[0], position[1])) {
          throw new Error('Authoritative NPC position is outside the loaded map')
        }
      }
      const placement = managed?.objects.find(placement => placement.id === row.id)
      if (placement && (row.location[0] !== placement.location[0] || row.location[1] !== placement.location[1])) throw new Error('Authoritative NPC pose disagrees with world placement')
      entities.set(row.id, matching[0])
    }
    return entities
  }

  private validateCombatEntities(snapshot: CombatSnapshot | undefined, map: GameMap = this.map, managed?: NpcWorldCandidate, sameTimeline = true): Map<string, Entity> {
    const result = new Map<string, Entity>()
    if (!snapshot) return result
    if (sameTimeline && (this.combatMapId === undefined || this.combatMapId === map.id) && this.combatProjection && (snapshot.epoch < this.combatProjection.epoch ||
        snapshot.epoch === this.combatProjection.epoch && snapshot.clockMs < this.combatProjection.clockMs)) throw new Error('Authoritative combat timeline regressed')
    if (!snapshot.actors.some(row => row.id === this.player.id)) throw new Error('Combat snapshot omitted the controlled actor')
    for (const row of snapshot.actors) {
      if (row.id === this.player.id) { result.set(row.id, this.player); continue }
      const matching = [...(managed?.entityRegistry || this.world.entityManager.entities).values()].filter(entity => (managed?.maps.get(entity.sourcePath) || entity.map) === map && entity.base.type === 'Npc' && entity.sourcePath === row.id)
      if (matching.length !== 1) throw new Error('Unknown authoritative combat actor')
      result.set(row.id, matching[0])
    }
    return result
  }

  private applyCombatProjection(snapshot: CombatSnapshot | undefined, entities: Map<string, Entity>): void {
    this.combatPoseStarts ||= new Map()
    const changedMap = this.combatMapId !== undefined && this.combatMapId !== this.map?.id
    const restored = !!this.combatProjection && !!snapshot && (changedMap || snapshot.epoch !== this.combatProjection.epoch)
    if (this.combatProjection && (changedMap || snapshot?.epoch !== this.combatProjection.epoch)) {
      this.combatPoseStarts.clear(); this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
    }
    for (const [id, entity] of this.combatEntities || []) if (!entities.has(id)) delete entity.combatLife
    this.combatProjection = snapshot; this.combatEntities = entities; this.combatMapId = this.map?.id
    if (!snapshot) return
    for (const row of snapshot.actors) {
      Object.defineProperty(entities.get(row.id)!, 'combatLife', { value: row.life, writable: true, configurable: true, enumerable: true })
      const identity = this.combatIdentity(row), previous = this.combatPoseStarts.get(row.id)
      if (previous?.identity !== identity) this.combatPoseStarts.set(row.id, { identity, clockMs: snapshot.clockMs,
        ...(restored && row.life !== 'conscious' ? { terminal: true } : {}) })
    }
  }

  private combatIdentity(actor: CombatActor): string {
    return JSON.stringify([this.combatProjection?.epoch ?? 0, actor.pose, actor.life, actor.action?.id ?? null,
      actor.pose === 'Hit' ? [actor.health, actor.fatigue] : null])
  }

  private combatAnimation(actor: CombatActor | undefined, moving: boolean, mode: 'walk' | 'run' = 'walk'): string {
    return actor?.life === 'dead' ? 'Death' : actor?.life === 'unconscious' ? 'Unconscious' : actor && actor.pose !== 'Stand' ? actor.pose : moving ? mode === 'run' ? 'Run' : 'Walk' : 'Stand'
  }

  private combatDirection(actor: CombatActor | undefined): string | undefined {
    if (!actor?.action) return undefined
    const origin = this.combatEntities?.get(actor.id)?.base.location, target = this.combatEntities?.get(actor.action.targetId)?.base.location
    if (!origin || !target || origin.equals(target)) return undefined
    return String(Location.velocityToDirection(Location.calculateVelocity(origin, target)))
  }

  /** Called after legacy world rendering so only server time chooses melee
   * frames. Attack callbacks and animation clocks never apply damage. */
  updateCombatPresentation(): void {
    const snapshot = this.combatProjection
    if (!snapshot || this.stopped) return
    // Combat publishes transitions rather than every clock tick. Continue its
    // presentation clock between snapshots, clamped to the announced action.
    const lag = this.authorityState?.pause?.paused || this.authorityState?.checkpoint?.busy ? 0 : Math.max(0, performance.now() - this.authorityReceivedAt)
    const clock = snapshot.clockMs + lag * COMBAT_GAME_TIME_SCALE
    for (const actor of snapshot.actors) {
      const entity = this.combatEntities.get(actor.id), visual = entity?.visual?.classes.current, sprite = visual?.sprite
      if (!sprite || sprite.loading || sprite.totalFrames < 1 || visual?.animation !== this.combatAnimation(actor, false)) continue
      const facing = this.combatDirection(actor)
      if (facing) sprite.stage = facing
      if (actor.pose === 'Attack' && actor.action) sprite.setFrame(combatAnimationFrame(actor.action, clock, sprite.totalFrames, sprite.triggerFrame))
      else if (['Hit', 'Unconscious', 'Death'].includes(actor.pose) || actor.life !== 'conscious') {
        const pose = this.combatPoseStarts.get(actor.id), started = pose?.clockMs ?? snapshot.clockMs
        // A saved unconscious/dead body is already down. Restoring its final
        // pose also works while paused, without replaying the fall or effects.
        const frame = !pose?.terminal && sprite.frameRate > 0 ? Math.floor(Math.max(0, clock - started) * sprite.frameRate / (1000 * COMBAT_GAME_TIME_SCALE)) : sprite.totalFrames - 1
        sprite.setFrame(Math.min(sprite.totalFrames - 1, frame))
      }
    }
  }

  private applyNpcPoses(rows: SnapshotNpc[], entities: Map<string, Entity>): void {
    this.npcDirections ||= new Map()
    this.npcSpriteLoads ||= new Map()
    for (const [id, entity] of this.npcEntities || []) {
      if (!entities.has(id) && !this.generatedNpcRoster?.has(id)) delete entity.authoritativeNpc
    }
    this.npcEntities = entities
    this.npcPoses = new Map(rows.map(row => [row.id, row]))
    for (const row of rows) {
      const entity = entities.get(row.id)!
      entity.authoritativeNpc = true
      const previous = entity.base.location, next = new Location(row.location)
      if (!previous.equals(next)) {
        this.map.moveEntity(entity, previous, next)
        previous.set(row.location)
      }
      if (row.movement) this.npcDirections.set(row.id, String(Location.velocityToDirection(
        Location.calculateVelocity(new Location(row.movement.from), new Location(row.movement.to)))))
      else if (row.sourcePose) this.npcDirections.set(row.id, ORIGINAL_ART_DIRECTIONS[row.sourcePose.direction])
      this.queueNpcAnimation(entity)
    }
    this.npcVisualReady = this.waitNpcVisuals()
    const epoch = this.npcVisualEpoch || 0
    this.npcVisualReady.catch(error => { if (!this.stopped && epoch === (this.npcVisualEpoch || 0)) this.onRuntimeError(error) })
    this.updateNpcPresentation()
  }

  private async waitNpcVisuals(): Promise<void> {
    // A completed request can enqueue a replacement after a checkpoint epoch.
    // Do not acknowledge the restored view until that replacement also loads.
    while (!this.stopped && this.npcSpriteLoads.size) await Promise.all([...this.npcSpriteLoads.values()])
  }

  private queueNpcAnimation(entity: Entity): void {
    if (!entity.visual || this.npcSpriteLoads.has(entity) || (entity.scriptOff ?? entity.base.flags.has('Off'))) return
    const component = entity.visual
    const generated = this.generatedNpcRoster?.get(entity.sourcePath)?.entity === entity
    const epoch = this.npcVisualEpoch || 0
    const task = (async () => {
      if (!component.classes.current?.sprite) {
        const pending = this.scriptSpriteLoads?.get(entity)
        if (pending) await pending
        else await this.scene.addEntity(entity, this.map.objectGroup)
      }
      if (this.stopped && generated) this.hideGeneratedNpcVisual(component)
      else this.reconcileManagedNpcSprites(entity)
      while (!this.stopped && epoch === (this.npcVisualEpoch || 0) && this.npcEntities.get(entity.sourcePath) === entity) {
        const row = this.npcPoses.get(entity.sourcePath)
        const visual = component.classes.current, sprite = visual?.sprite
        if (!row || !sprite) return
        const combat = this.combatProjection?.actors.find(actor => actor.id === row.id)
        const gait = row.sourcePose?.animation?.mode ?? row.movement?.mode
        const animation = this.combatAnimation(combat, row.sourcePose ? row.sourcePose.animation !== null : !!row.movement, gait)
        const stage = this.combatDirection(combat) || (row.sourcePose ? ORIGINAL_ART_DIRECTIONS[row.sourcePose.direction] : this.npcDirections.get(row.id)) || String(visual.stage || 'SouthEast')
        const poseIdentity = combat ? this.combatIdentity(combat) : ''
        if (visual.animation === animation && String(visual.stage) === stage && (!combat || sprite.meta?.combatIdentity === poseIdentity) && !sprite.loading) break
        visual.animation = animation
        visual.stage = stage
        await sprite.change(visual)
        if (combat && !this.stopped && epoch === (this.npcVisualEpoch || 0)) sprite.meta.combatIdentity = poseIdentity
      }
      if (!this.stopped && epoch === (this.npcVisualEpoch || 0)) this.updateNpcPresentation()
    })().catch(error => {
      if (!this.stopped && epoch === (this.npcVisualEpoch || 0)) throw error
    }).finally(() => {
      if (this.stopped && generated) this.hideGeneratedNpcVisual(component)
      else this.reconcileManagedNpcSprites(entity)
      if (this.npcSpriteLoads.get(entity) !== task) return
      this.npcSpriteLoads.delete(entity)
      // An epoch can change while an atlas is loading. Finish the old request,
      // then reconcile the current pose without attaching an obsolete sprite.
      if (!this.stopped && epoch !== (this.npcVisualEpoch || 0) && this.npcEntities.get(entity.sourcePath) === entity) this.queueNpcAnimation(entity)
    })
    this.npcSpriteLoads.set(entity, task)
    this.trackGeneratedNpcLoad(entity, task)
    task.catch(error => { if (!this.stopped && epoch === (this.npcVisualEpoch || 0)) this.onRuntimeError(error) })
  }

  updateNpcPresentation(elapsedMs = 0): void {
    const paused = this.authorityState?.pause?.paused === true
    for (const [id, row] of this.npcPoses || []) {
      const entity = this.npcEntities.get(id), sprite = entity?.visual?.classes.current?.sprite
      if (!entity || !sprite) continue
      let x = row.location[0], y = row.location[1]
      if (row.sourcePose) {
        // Sprite.iso.offset already contributes screen pixels during projection.
        // Replace that authored offset with the exact server source offset,
        // using inverse plane coordinates, rather than adding it twice.
        const offset = sprite.iso.offset, dx = row.sourcePose.screenOffset[0] - (offset?.x || 0), dy = row.sourcePose.screenOffset[1] - (offset?.y || 0)
        sprite.setPosition(x * 40 + dy + dx / 2, y * 40 + dy - dx / 2)
        const animation = row.sourcePose.animation
        if (!sprite.loading && animation && entity.visual!.classes.current.animation === (animation.mode === 'run' ? 'Run' : 'Walk')) {
          if (animation.frame >= sprite.totalFrames) throw new Error('Authoritative source frame is outside the loaded NPC clip')
          sprite.setFrame(animation.frame)
        } else if (!sprite.loading && !animation && entity.visual!.classes.current.animation === 'Stand') sprite.setFrame(0)
      } else if (row.movement) {
        const lag = paused ? 0 : Math.min(150, Math.max(0, performance.now() - this.authorityReceivedAt))
        const fraction = Math.min(1, (row.movement.elapsedMs + lag) / row.movement.durationMs)
        x += (row.movement.to[0] - row.movement.from[0]) * fraction
        y += (row.movement.to[1] - row.movement.from[1]) * fraction
      }
      if (!row.sourcePose) {
        sprite.setPosition(x * 40 + (entity.base.offset?.x || 0), y * 40 + (entity.base.offset?.y || 0))
        if (!paused && elapsedMs > 0 && !sprite.loading && !(entity.scriptOff ?? entity.base.flags.has('Off'))) sprite.update(elapsedMs)
      }
      const tile = this.map.getTile(entity.base.location.x, entity.base.location.y)
      sprite.iso.visible = entity.map === this.map && !(entity.scriptOff ?? entity.base.flags.has('Off')) && !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
        (tile?.outdoor !== false || !this.scene.roofLayer?.isCovered(entity.base.location, true))
    }
  }

  applyAuthoritySnapshot(snapshot: AuthoritySnapshot) {
    if (this.stopped) return
    readManagedNpcSnapshot(snapshot.managedNpcs)
    const generated = readGeneratedNpcSnapshot(snapshot.generatedNpcs)
    validateGeneratedNpcTimeline(generated, this.authorityState?.generatedNpcs)
    readItemLifecycleSnapshot(snapshot.itemLifecycle)
    if (snapshot.creationRequired !== undefined && typeof snapshot.creationRequired !== 'boolean' || this.authorityState?.creationRequired !== undefined && snapshot.creationRequired === undefined) throw new Error('Invalid authoritative creation phase')
    const travel = readTravelSnapshot(snapshot.travel, snapshot.mapId, snapshot.mapEpoch)
    if (this.ready && travel && snapshot.mapEpoch! < Math.max(this.activeMapEpoch || 0, this.pendingMapSnapshot?.mapEpoch || 0)) throw new Error('Authoritative map timeline regressed')
    if (this.ready && travel && snapshot.mapEpoch === this.activeMapEpoch && snapshot.mapId !== this.map.id) throw new Error('Authoritative map identity changed within its epoch')
    if (this.authorityState && snapshot.scriptEpoch < this.authorityState.scriptEpoch) throw new Error('Authoritative script epoch regressed')
    if (this.ready && this.map && travel && (this.mapLoading || snapshot.mapId !== this.map.id || snapshot.mapEpoch !== this.activeMapEpoch)) {
      if (this.activeMapEpoch !== undefined && snapshot.mapEpoch! < this.activeMapEpoch) throw new Error('Authoritative map timeline regressed')
      const prepared = this.prepareAuthorityNpcProjection(snapshot)
      this.commitAuthorityWorldProjection(prepared)
      this.pendingMapSnapshot = snapshot
      this.authorityState = snapshot
      this.authorityReceivedAt = performance.now()
      this.activateAuthorityMap()
      return
    }
    this.applyCurrentAuthoritySnapshot(snapshot)
  }

  private applyCurrentAuthoritySnapshot(snapshot: AuthoritySnapshot) {
    if (this.stopped) return
    // Resolve active NPC/combat identities against the proposed complete world
    // placement, before changing any entity map, script epoch or renderer state.
    const prepared = this.ready && this.player && this.map ? this.prepareAuthorityNpcProjection(snapshot) : undefined
    if (prepared) this.commitAuthorityWorldProjection(prepared)
    if (snapshot.scriptEpoch !== undefined && snapshot.scriptEpoch !== this.scriptEpoch) {
      this.companionSession?.invalidate()
      this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
      this.npcDirections?.clear()
      if (this.interactionState && this.npcEntities?.has(this.interactionState.targetId)) {
        this.interactionState = null
        this.events.emit('Player:InteractionUpdated', null)
      }
      this.scriptEpoch = snapshot.scriptEpoch
      this.initializeClientScripts()
      this.scriptMessage = null
      this.events.emit('Player:ScriptMessage', null)
    }
    this.authorityState = snapshot
    this.authorityReceivedAt = performance.now()
    if (!this.ready || !this.player || !this.map) return
    if (this.inventoryState?.status === 'ready' && this.inventoryState.known &&
        this.inventoryState.items.some(item => snapshot.itemLifecycle.objects.some(row => row.id === item.id && row.destroyed))) {
      this.receiveInventoryInvalidated({ version: 7, epoch: snapshot.scriptEpoch, revision: snapshot.mutationRevision })
    }
    const actor = snapshot.actors.find(actor => actor.id === this.player.id)
    if (!actor || snapshot.mapId !== this.map.id || !Array.isArray(actor.location) ||
        actor.location.length !== 2 || !actor.location.every(Number.isInteger)) {
      throw new Error('Local server supplied an invalid actor state')
    }
    const appearance = readActorAppearance(actor.appearance)
    const { combat, combatEntities, npcs, npcEntities } = prepared!
    if (snapshot.scriptObjects) this.applyScriptObjects(snapshot.scriptObjects)
    this.applyAuthorityDoors(snapshot.doors || [])
    this.applyAuthorityContainers(snapshot.containers || [])
    this.applyAuthorityGroundItems(snapshot.groundItems || [])
    this.applyCombatProjection(combat, combatEntities)
    this.applyNpcPoses(npcs, npcEntities)
    this.reconcileManagedNpcSprites()
    this.getConversationSession().observe(snapshot, actor)
    this.getCharacterSession().observe(snapshot, actor)
    this.companionSession?.observe(snapshot)
    if (combat && !snapshot.creationRequired) this.getCombatSession().observe(combat, snapshot)
    if (snapshot.pause &&( typeof snapshot.pause.supported !== 'boolean' || typeof snapshot.pause.paused !== 'boolean')) {
      throw new Error('Local server supplied an invalid pause state')
    }
    this.publishPauseState()
    const next = new Location(actor.location)
    const previous = this.player.base.location
    if (!previous.equals(next)) {
      this.map.moveEntity(this.player, previous, next)
      previous.set(actor.location)
    }
    if (actor.movement && this.interactionState?.inspected) this.clearContainerInspection()
    const ownershipCommand = actor.lastCommand
    if (ownershipCommand?.status === 'completed' && ['load', 'take', 'take-all', 'put', 'pickup', 'drop', 'buy-attribute', 'equip', 'unequip', 'combat-mode'].includes(ownershipCommand.type || '') &&
        ownershipCommand.result?.kind === ownershipCommand.type) {
      const signature = `${ownershipCommand.type}:${ownershipCommand.id}`
      if (signature !== this.ownershipCommandSignature) {
        this.ownershipCommandSignature = signature
        this.ownershipRevision = snapshot.mutationRevision
        if (this.interactionState?.inspected && (this.interactionState.revision ?? -1) < snapshot.mutationRevision) this.clearContainerInspection()
        const ownTransfer = this.transferRequest?.commandId === ownershipCommand.id || this.characterRequest?.commandId === ownershipCommand.id
        const ownLoad = this.checkpointRequest?.action === 'load'
        if (this.inventoryState && !ownTransfer && !ownLoad && (this.inventoryState.revision ?? -1) < snapshot.mutationRevision) {
          this.invalidateInventory()
          this.refreshInventory().catch(() => {})
        }
      }
    }
    if (this.interactionState?.inspected) {
      const canTake = this.inventoryState?.known === true && this.inventoryState.status === 'ready' &&
        isCurrentRevision(snapshot, this.interactionState.revision)
      if (this.interactionState.canTake !== canTake || this.interactionState.canPut !== canTake) {
        this.interactionState = { ...this.interactionState, canTake, canPut: canTake }
        this.events.emit('Player:InteractionUpdated', this.interactionState)
      }
    }
    if (actor.lastCommand?.type === 'load' && actor.lastCommand.status === 'completed' &&
        actor.lastCommand.result?.kind === 'load') {
      this.authorityLastPath = null
      this.clearContainerInspection()
    }
    if (actor.movement) this.authorityLastPath = actor.movement.path
    this.authorityAppearance = appearance
    const ownCombat = combat?.actors.find(row => row.id === this.player.id)
    this.authorityCombatIdentity = ownCombat ? this.combatIdentity(ownCombat) : ''
    this.queueAuthorityAnimation(this.combatAnimation(ownCombat, !!actor.movement))
    if (snapshot.travel) this.publishTravel(this.mapActivationPending ? 'loading' : this.travelRequest ? 'pending' : 'ready')
    this.updateAuthorityPresentation()
    this.reconcileCheckpoint()
    this.reconcilePause()
    const pending = this.movement
    const lastCommand = actor.lastCommand
    if (pending && lastCommand && lastCommand.id === pending.commandId && lastCommand.status === 'interrupted') {
      this.movement = null
      const error = Object.assign(new Error(lastCommand.message || `${pending.type === 'use' ? 'Interaction' : 'Movement'} interrupted: ${lastCommand.code}`), { code: lastCommand.code })
      pending.reject(error)
    } else if (pending && !pending.finishing && lastCommand && lastCommand.id === pending.commandId &&
        lastCommand.status === 'completed') {
      pending.finishing = true
      Promise.all([this.authorityVisualReady, this.groundVisualReady]).then(() => {
        if (this.movement !== pending) return
        this.movement = null
        pending.resolve({ path: pending.path as [number, number][], commandId: pending.commandId,
          ...(lastCommand!.result ? { result: lastCommand!.result } : {}) })
      }, error => this.onRuntimeError(error))
    }
  }

  queueAuthorityAnimation(animation: string) {
    this.authorityAnimation = animation
    if (this.authorityVisualLoading) return
    const visual = this.player.visual.classes.current
    const identity = () => JSON.stringify([this.authorityAnimation, this.authorityAppearance ?? null, this.authorityCombatIdentity || '', this.mapGeneration || 0])
    if (!visual.sprite.loading && (this.authorityVisualSignature === identity() ||
        this.authorityVisualSignature === undefined && this.authorityAppearance === undefined && visual.animation === animation)) return
    this.authorityVisualLoading = true
    this.authorityVisualReady = (async()=>{
      do {
        const requested = this.authorityAnimation, signature = identity(), appearance = this.authorityAppearance
        if (appearance?.body !== undefined) {
          Object.defineProperty(visual, 'race', { value: appearance.body, writable: true, configurable: true, enumerable: true })
          Object.defineProperty(visual, 'gender', { value: appearance.gender, writable: true, configurable: true, enumerable: true })
          Object.defineProperty(visual, 'artIdentityVersion', { value: appearance.artIdentityVersion, writable: true, configurable: true, enumerable: true })
        }
        if (appearance) for (const key of ['armor', 'variant', 'weapon', 'shield'] as const) {
          Object.defineProperty(visual, key, { value: appearance[key], writable: true, configurable: true, enumerable: true })
        }
        visual.animation = requested
        await visual.sprite.change(visual)
        if (this.stopped) return
        this.updateAuthorityPresentation()
        this.authorityVisualSignature = signature
        if (signature === identity()) break
      } while (!this.stopped)
    })().finally(()=>{this.authorityVisualLoading=false})
    this.authorityVisualReady.catch(error => this.onRuntimeError(error))
  }

  updateAuthorityPresentation() {
    if (this.mapLoading) return
    const actor = this.authorityState?.actors.find(actor => actor.id === this.player?.id)
    if (!actor || !this.player) return
    const sprite = this.player.visual.classes.current.sprite
    const movement = actor.movement
    let x = actor.location[0], y = actor.location[1]
    const path = movement?.path || this.authorityLastPath
    const combat = this.combatProjection?.actors.find(row => row.id === this.player.id)
    if (path && path.length > 1) {
      const index = movement ? Math.min(movement.index, path.length - 2) : path.length - 2
      const previous = new Location(path[index]), next = new Location(path[index + 1])
      sprite.stage = String(Location.velocityToDirection(Location.calculateVelocity(previous, next)))
      if (movement) {
        // Extrapolate only the displayed position within the current segment.
        // Authoritative location and occupancy change only on server snapshots.
        const lag = this.authorityState?.pause?.paused ? 0 : Math.min(150, Math.max(0, performance.now() - this.authorityReceivedAt))
        const fraction = Math.min(1, (movement.elapsedMs + lag) / movement.durationMs)
        x = previous.x + (next.x - previous.x) * fraction
        y = previous.y + (next.y - previous.y) * fraction
      }
    }
    const facing = this.combatDirection(combat)
    if (facing) sprite.stage = facing
    if (!sprite.loading) sprite.setFrame(sprite.frame)
    sprite.setPosition(x * 40, y * 40)
  }

  /**
   *
   * @returns {AssetLoader}
   */
  get assetLoader(): AssetLoader {
    return this.gameEngine.assetLoader
  }

  /**
   *
   * @returns {{width: number, height: number}}
   */
  getWindowRect(): Record<string, unknown> {
    return {
      width: window.innerWidth,
      height: window.innerHeight
    }
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async create(canvas: HTMLCanvasElement) {
    lll('Client: Creating gameEngine')

    this.scene = new Scene(this)
    await this.scene.create(canvas)
    if (this.options.authoredGui !== false) await this.guiManager.loadAssets()

    /*this.listenUI(`window.resize`, () => {
      let rect = this.getWindowRect()

      //this.physics.world.setBounds(x, y, width, height, true, true, true, true);
      //this.scene.resizeViewport(rect.width, rect.height)
    })*/

    this.listenUI('startGameBtn:click', () => {
      this.events.emit('Game:Start')
    })

    //this.events.on(`objectAdded`, this.onObjectAdded.bind(this))
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async onStartGame() {
    if (this.options.standaloneMode === true) return
    await this.start()
    await this.connect()
  }

  /**
   *
   */
  updateEntities() {
    let entities = this.world.getDynamicEntities()

    for (let [id, entity] of entities) {
      this.updateEntity(entity)
    }
  }

  /**
   *
   * @param entity
   */
  updateEntity(entity: Entity) {
    this.guiManager.updateEntityBubble(entity)
  }

  /**
   *
   * @param state
   */
  step(state: StepState | number, dt?: number, physicsOnly?: boolean) {
    if (this.options.standaloneMode === true) {
      if (!this.ready || !this.world || this.mapLoading) return
      this.advancePlayerMovement(dt!)
      if (!this.authorityState?.pause?.paused) {
        this.world.entityManager.update(state as number, dt!)
        this.world.stepCount++
      }
      if (this.authority) this.updateNpcPresentation(Math.max(0, dt || 0))
      if (this.authority) this.updateCombatPresentation()
      this.updateEntities()
      return
    }
    if (!this.world) {
      return
    }

    super.step(state)
    this.updateEntities()
  }

  /**
   *
   */
  async start() {
    this.assertStartupActive()
    lll('Client: Starting')

    await this.scene.start()
    if (this.stopped) {
      this.scene.stop()
      this.assertStartupActive()
    }

    await super.start()
    //await this.connect()

    this.events.emit(`Client:Started`, `default`)

    //this.gameEngine.once('renderer.ready', () => {
    //  Game input
    /*if (Utils.isTouchDevice()){
        this.controls = new MobileControls(this.renderer);
      } else {*/
    //this.controls = new Lance.KeyboardControls(this)
    //}

    //play sound when user fire missle
    // this.events.on(`fireMissile`, () => {
    //   lll(`fireM`)
    //
    //   if (this.renderer.scene) {
    //     //this.renderer.scene.soundFX_lasergun.play();
    //   }
    //})
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async connect(options: Record<string, unknown> = {}) {
    lll('Client: Joining server')
    const config = this.gameEngine.getConfig(`client`)
    this.options.serverURL = config.serverURL as string
    await super.connect(options)

    await this.joinServer({ login: { user: 'test', password: 'test' } })
  }

  /**
   * Disconnect from game server
   * @returns {*}
   */
  disconnect() {
    return super.disconnect()
  }

  /**
   *
   * @param scene
   */
  onSceneCreated(scene: Scene) {
    this.events.emit(`Client:Created`, this)
  }

  /**
   *
   * @param map
   */
  onMapLoading(map: GameMap) {}

  /**
   *
   * @param map
   */
  onMapLoaded(map: GameMap) {

  }

  /**
   *
   * @param entity
   */
  onObjectAdded(entity: Entity) {
    this.guiManager.addEntityBubble(entity)
  }

  /**
   *
   * @param entity
   */
  onObjectUpdated(entity: Entity) {

  }

  /**
   *
   * @param gameObject
   */
  onObjectClick(gameObject: Record<string, unknown>) {
    if (!gameObject) return
    if (isRecord(gameObject.data) && gameObject.data.scriptOff === true) return
    if (this.options.standaloneMode === true) {
      const sourcePath = isRecord(gameObject.data) && typeof gameObject.data.sourcePath === 'string' ? gameObject.data.sourcePath : undefined
      if (this.authority && sourcePath && this.combatState?.supported && this.combatState.targets.some(target => target.id === sourcePath)) {
        this.attackTarget(sourcePath).catch(() => {})
        return
      }
      if (isRecord(gameObject.data) && ['Tile', 'Facade'].includes(gameObject.data.type as string)) {
        this.movePlayerTo(gameObject.data.location as Location | number[]).catch(error => {
          this.events.emit('Player:MovementRejected', errorMessage(error))
          console.warn(errorMessage(error))
        })
      } else if (this.authority && isRecord(gameObject.data) && typeof gameObject.data.sourcePath === 'string' &&
          this.getInteractionTarget(gameObject.data.sourcePath)) {
        const targetId = gameObject.data.sourcePath
        if (this.getInteractionTarget(targetId)?.kind === 'ground') this.pickupGroundItem(targetId).catch(() => {})
        else if (this.getInteractionTarget(targetId)?.kind === 'conversation') this.beginConversation(targetId).catch(() => {})
        else this.useTarget(targetId).catch(() => {})
      }
      return
    }
    lll(gameObject)
    if (isRecord(gameObject.data)) {
      let data = gameObject.data

      const isObject = Utils.isUndefined(data.type)
      if (isObject) {
        this.sendCommand(`Player:EntitySelect`, { entity: data })
      } else {
        this.sendCommand(`Player:TileSelect`, { tile: data })
      }

      if (data.type !== `Tile`) {
        this.guiManager.addDatGui(data)
      }
    } else {
      this.guiManager.addDatGui(gameObject)
    }
  }

  /**
   *
   * @param map
   * @param location
   * @returns {Promise<void>}
   */
  async addPlayer(location: Location) {
    let player = await this.world.addPlayer(location)
    this.player = player as RenderedPlayer

    this.events.emit(`Player:Joined`, player)
  }

  /**
   *
   * @param path
   * @param command
   */
  sendCommand(path: string | string[], command: Record<string, unknown>) {
    lll(`Client: Sending command`, path, command)

    let result = this.evaluateCommand(path, command)
    let {source, name, action, data} = result

    if (action) {
      this.sendRequest(action, data!)
    }

    this.events.emit(`${source}.Command`, {
      type: name,
      command
    })
  }

  /**
   *
   * @param name
   * @param logics
   */
  addCommandEvaluators(name: string, logics: Record<string, new (options: { engine: ClientEngine }) => { onCommand(command: Record<string, unknown>): { action?: string; data?: unknown } }>) {
    let instances = new Map()
    for (let name in logics) {
      let classType = logics[name]
      instances.set(name, new classType({ engine: this }))
    }

    this.commandEvaluators.set(name, instances)
  }

  /**
   *
   * @param path
   * @param command
   * @returns {{source: string, name: string, action: *, data: *}}
   */
  evaluateCommand(path: string[] | string, command: Record<string, unknown>) {
    if (typeof path === 'string') {
      path = path.split(`:`)
    }

    let source = path[0]
    let name = path[1]

    let evaluators = this.commandEvaluators.get(source)!

    let evaluator = evaluators.get(name)!

    let result = evaluator.onCommand(command)

    lle(`command`, { command, result })
    return {source, name, action: result.action, data: result.data}
  }

  /**
   *  handle a message that has been received from the server
   * @param syncData
   */
  handleInboundMessage(syncData: Record<string, unknown>) {
    let buffer = Uint8Array.from(syncData.dataBuffer as ArrayLike<number>)
    syncData.dataBuffer = buffer.buffer
    super.handleInboundMessage(syncData)
  }

  // emit an input to the authoritative server
  handleOutboundInput() {
    super.handleOutboundInput()
  }

  /**
   *
   * @param name
   * @param listener
   * @param context
   * @returns {EventEmitter}
   */
  listenUI<T extends unknown[]>(name: string, listener: (...args: T) => unknown, context?: object) {
    return this.events.on(`ui.${name}`, listener, context)
  }

  /**
   *
   * @param name
   * @param listener
   * @param context
   * @returns {EventEmitter}
   */
  listenOnceUI<T extends unknown[]>(name: string, listener: (...args: T) => unknown, context?: object) {
    return this.events.once(`ui.${name}`, listener, context)
  }

  /**
   *
   * @param name
   * @param args
   * @returns {boolean}
   */
  emitUI(name: string, ...args: unknown[]) {
    return this.events.emit(`ui.${name}`, ...args)
  }

  /**
   *
   * @param key
   * @param type
   * @param options
   * @param target
   * @returns {Promise<Object>}
   */
  async loadAsset(
    key: string,
    type: string,
    options: Record<string, unknown>,
    target?: AssetTarget | null
  ): Promise<AssetDescriptor | null> {

    let descriptor = this.assetLoader.getCachedAsset(key)
    if (descriptor) {
      return descriptor
    }

    descriptor = Utils.merge(options, { key, type }) as AssetDescriptor

    let loaded = await this.assetLoader.loadAsset(descriptor, target)
    if (!loaded) {
      return null
    }

    switch (descriptor.type) {
      case `atlas`: {
        break
      }
      case `shader`: {

        break
      }
    }

    return descriptor
  }

  /**
   *
   * @param art
   */
  getGfxPath(art: Record<string, unknown>) {
    return GfxPathBuilder.build(art)
  }

}
