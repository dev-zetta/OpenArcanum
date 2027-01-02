import { rendererProfile } from '../../shared/profiler/runtime'
import ClientSoundSchemes from '../ClientSoundSchemes'
import { readSnapshotMovementModes, type MovementMode, type MovementModeState } from '../../shared/MovementModes'
import {
  AUTHORITY_PROTOCOL_VERSION,
  type BetaRemoteActorPresence,
  type GameplaySnapshot,
} from '../../shared/AuthorityProtocol'
import type { ScriptedConversationEvent } from '../../shared/ScriptedConversation'
import OriginalCorpsePresentation from '../OriginalCorpsePresentation'
import OriginalNpcLifecyclePresentation, {
  validateOriginalNpcLifecycles,
  validateCorpseLootTargets,
} from '../OriginalNpcLifecyclePresentation'
import ClientScriptEngine from '../../shared/scripting/ClientScriptEngine'
import NodeScriptLoader from '../../shared/scripting/NodeScriptLoader'
import { defineScript, type ClientScriptDefinition, type ScriptPresentation } from '../../shared/scripting/ScriptApi'
import type {
  AuthorityPresentation,
  AuthorityInventoryInvalidation,
  ScriptMessageState,
  ScriptObjectState,
} from '../ClientScriptTypes'
import { readAuthorityPresentation } from '../../shared/written/WrittenPresentationEvent'
import type { NewspaperReading } from '../NewspaperReading'
import { readPrivateNewspaperDocument } from '../../shared/written/ReadNewspaperDocument'
import { loadClientNewspaperGlyphs } from '../ClientNewspaperGlyphs'
import type { WrittenReading } from '../WrittenReading'
import { prepareWrittenPages, writtenBitmapUrl, type WrittenPages } from '../ClientWrittenBitmap'
import { loadOriginalWrittenAssets, type OriginalWrittenAssets } from '../../shared/written/OriginalWrittenAssets'
import { readWrittenPresentationDocument } from '../../shared/written/WrittenImage'
import { snapshotNpcs, readActorSourcePose, type SnapshotNpc } from '../ClientNpcTypes'
import {
  originalNpcBodyVisual,
  originalNpcBodyClipReady,
  applyOriginalNpcBodyFrame,
  prepareOriginalNpcBodyClips,
} from '../OriginalNpcBodyPresentation'
import { originalNpcBodySelection } from '../../shared/render/OriginalNpcBodyPose'
import {
  readManagedNpcSnapshot,
  prepareManagedNpcPlacements,
  type ManagedNpcRoster,
  type ManagedNpcPlacementDraft,
} from '../ClientManagedNpcs'
import {
  readCritterTerrainSnapshot,
  publishedCritterTerrainIds,
  prepareCritterTerrain,
  type CritterTerrainDraft,
} from '../ClientCritterTerrain'
import {
  readGeneratedNpcSnapshot,
  validateGeneratedNpcTimeline,
  captureGeneratedNpcTemplates,
  emptyGeneratedNpcTemplates,
  prepareGeneratedNpcs,
  type GeneratedNpcTemplates,
  type GeneratedNpcRoster,
  type GeneratedNpcProjection,
} from '../ClientGeneratedNpcs'
import {
  readItemLifecycleSnapshot,
  prepareItemLifecycleProjection,
  type ItemLifecycleRoster,
  type ItemLifecycleDraft,
  type LegacyGroundRoster,
} from '../ClientItemLifecycle'
import {
  captureNativeItemTemplates,
  emptyNativeItemTemplates,
  stageNativeItems,
  type NativeItemTemplates,
  type NativeItemRoster,
  type NativeItemProjection,
} from '../ClientNativeItems'
import {
  readNativeItemSnapshot,
  validateNativeItemTimeline,
  type NativeItemSnapshot,
} from '../../shared/entity/NativeItemProjection'
import {
  captureNativeContainerTemplates,
  emptyNativeContainerTemplates,
  stageNativeContainers,
  type NativeContainerTemplates,
  type NativeContainerRoster,
  type NativeContainerProjection,
} from '../ClientNativeContainers'
import {
  captureNativeBloodTemplates,
  emptyNativeBloodTemplates,
  stageNativeBlood,
  type NativeBloodTemplates,
  type NativeBloodRoster,
  type NativeBloodProjection,
} from '../ClientNativeBlood'
import {
  readNativeContainerSnapshot,
  validateNativeContainerTimeline,
  type NativeContainerSnapshot,
} from '../../shared/entity/NativeContainerProjection'
import {
  readNativeBloodSnapshot,
  validateNativeBloodTimeline,
  type NativeBloodSnapshot,
} from '../../shared/entity/NativeBloodProjection'
import CompanionSession from '../CompanionSession'
import CombatSession from '../CombatSession'
import {
  readCombatSnapshot,
  readCombatView,
  combatAnimationFrame,
  type CombatActor,
  type CombatSnapshot,
  type CombatState,
} from '../ClientCombatTypes'
import { warmOriginalPlayerCombatClips } from '../OriginalPlayerCombatArtwork'
import { ownedCombatSpriteVisual } from '../OwnedCombatPresentation'
import { snapshotVisual } from '../SpriteVisual'
import { readResourcesSnapshot, validateResourcesTimeline, type ResourcesSnapshot } from '../ClientResourcesTypes'
import { COMBAT_GAME_TIME_SCALE } from '../../shared/combat/Combat'
import { ORIGINAL_ART_DIRECTIONS } from '../../shared/ai/OriginalLocomotion'
import { readTravelSnapshot, travelMapId, type TravelState } from '../ClientTravelTypes'
import type { CompanionOrder, CompanionState } from '../ClientCompanionTypes'
import type { AssetDescriptor, AssetTarget } from '../../shared/assets/AssetLoader'
import ClientPositionPresentation from '../ClientPositionPresentation'
import {
  readPositionPresentationMarker,
  type PositionPresentationContext,
  type PositionPresentationEvent,
  type PositionPresentationMarker,
} from '../../shared/render/PositionPresentation'
import type ClientMap from '../Map'
import type Visual from '../../shared/entity/components/Visual'
import type { VisualClass } from '../../shared/entity/components/Visual'
import type Sprite from '../Sprite'
import type Entity from '../../shared/entity/Entity'
import type {
  AuthoritySession,
  AuthoritySnapshot,
  PrivateItem,
  GroundItem,
  MovementCompletion,
  PendingMovement,
  OfflineMovement,
  InteractionState,
  ResponsePayload,
  InventoryState,
  ActionRequest,
  InventoryRequest,
  CheckpointPending,
  PausePending,
  ActionState,
  PauseState,
  CheckpointCompletion,
  PauseCompletion,
  InteractionTarget,
} from '../ClientTypes'
import type {
  CharacterState,
  CharacterRequest,
  ConversationState,
  ConversationRequest,
  MerchantState,
  JournalState,
  JournalRequest,
  SessionClient,
} from '../SessionTypes'
import { errorCode } from '../ClientTypes'
import {
  privateItems,
  readCarryingState,
  readEquipmentView,
  readNativeCombatMode,
  readActorAppearance,
  readItemUseTargets,
  readPrivateItemBatchIds,
  readPrivateExpertise,
} from '../PrivateInventory'
import type { EntityAllocationLease } from '../../shared/entity/Manager'
import type { EquipmentSlot, ActorAppearance, PrivateItemUse } from '../PrivateInventoryTypes'
import {
  hasPrivateItemUse,
  isPrivateReadingUse,
  isPrivateReadAction,
  privateItemUseAllowsTarget,
  isPrivateItemTransferable,
  supportsPrivateItemTakeAll,
  supportsPrivateNativeItemTakeAll,
} from '../PrivateInventoryTypes'
import { isEquipmentSlot } from '../../shared/equipment/Equipment'
import {
  isRecord,
  isInteger,
  isCurrentRevision,
  isSupersededRevision,
  errorMessage,
  isActorMoving,
  isCombatApproach,
} from '../SessionTypes'
import type GameEngine from '../../shared/GameEngine'
import type GameMap from '../../shared/map/GameMap'
import type AssetLoader from '../../shared/assets/AssetLoader'
import type EventEmitter from '../../shared/misc/EventEmitter'

import ClientNetwork from '../network/ClientNetwork'
import AuthorityClient from '../network/AuthorityClient'
import ConversationSession from '../ConversationSession'
import MerchantSession from '../MerchantSession'
import CharacterSession from '../CharacterSession'
import SchematicSession from '../SchematicSession'
import { readSchematicsView, readSchematicLearning, type SchematicState } from '../ClientSchematicTypes'
import CreationSession from '../CreationSession'
import TownmapSession from '../TownmapSession'
import ExamineSession from '../ExamineSession'
import type { ExamineState } from '../ClientExamineTypes'
import type { TownmapState } from '../ClientTownmapTypes'
import type { CreationBuild, CreationState } from '../ClientCreationTypes'
import Scene from '../Scene'
import { loadWallOcclusionContent } from '../WallOcclusion'
import { loadRoofOcclusionContent } from '../RoofOcclusion'
import ClientObjectLights from '../ClientObjectLights'
import { createObjectLightResourceLoader } from '../ClientObjectLightResources'
import { readLightProjection } from '../../shared/render/LightProjection'
import ClientOriginalFloatingSpeech, {
  loadClientOriginalFloatingSpeechFont,
  type OriginalFloatingSpeechViewport,
} from '../ClientOriginalFloatingSpeech'
import {
  readOriginalFloatingSpeechState,
  readOriginalFloatingSpeechEnvelope,
  type OriginalFloatingSpeechEnvelope,
} from '../../shared/render/OriginalFloatingSpeech'
import ClientSpellEyeCandy from '../ClientSpellEyeCandy'
import ClientEyeCandyPool from '../ClientEyeCandyPool'
import ClientOriginalOverlayPlayback from '../ClientOriginalOverlayPlayback'
import type { ClientScriptEyeCandyHost } from '../ClientEyeCandyPlayback'
import { readOriginalOverlayPresentation } from '../../shared/render/OriginalOverlayPresentation'
import ClientScriptEyeCandy, { type ScriptEyeCandyActorBinding, type ScriptEyeCandyPose } from '../ClientScriptEyeCandy'
import {
  createScriptEyeCandyResourceLoader,
  createPreparedSpellEyeCandyResources,
} from '../ClientScriptEyeCandyResources'
import { createScriptEyeCandySpriteGroups } from '../ClientScriptEyeCandySprites'
import {
  readScriptEyeCandyEvent,
  readScriptEyeCandyState,
  readSpellEyeCandyEvent,
  readSpellEyeCandyState,
  readEyeCandyPlaybackState,
  readEyeCandyRemovalEvent,
  type EyeCandyPlaybackAction,
  type EyeCandyRemovalEvent,
  type ScriptEyeCandyEvent,
} from '../../shared/render/ScriptEyeCandy'
import { effectiveWading } from '../../shared/entity/EntityTerrain'
import ClientNativePickupTargets, {
  readNativePickupTargets,
  readNativePickupReceipt,
} from '../ClientNativePickupTargets'
import { readGoldGroundTransferOutcome, type GoldGroundTransferOutcome } from '../../shared/network/GoldGroundTransfer'
import World from '../World'
import Location from '../../shared/Location'
import Sector from '../../shared/map/Sector'
import { MAX_LOADED_SECTORS } from '../../shared/map/GameMap'
import Manager from '../Gui'
import Renderer from '../Renderer'
import Utils from '../Utils'
import EntityUtils from '../../shared/entity/Utils'

import GfxPathBuilder from '../../shared/assets/GfxPathBuilder'
import Player from '../../shared/player/Player'
import StepState from '../../shared/StepState'
import * as PlayerLogic from '../logic/player'
import type ClientEngine from '../ClientEngine'
import {
  compactedPrivateSurvivors,
  comparePrivateItemWire,
  defaultPresentation,
  getDesktopClientScriptBridge,
  groundItems,
  hasOriginalPotionTransfer,
  nativeBloodCatalogSignature,
  nativeContainerCatalogSignature,
  nativeItemCatalogSignature,
  ownershipReceipts,
  positivePrivateGold,
  validateGoldGroundInventory,
  validateOriginalItemSurvivor,
  type DesktopClientScriptBridge,
  type InventoryMovementRetry,
  type ItemUseRequest,
  type NpcWorldCandidate,
  type OwnershipReceiptContext,
  type RenderedPlayer,
} from '../ClientEngine'

export function queueReadingAction(self: ClientEngine, action: () => Promise<void>): Promise<void> {
  const generation = self.readingGeneration ?? 0
  if ((self.readingPending ?? 0) >= 64) throw Error('Too many pending written presentations')
  self.readingPending = (self.readingPending ?? 0) + 1
  const work = (self.readingTail ?? Promise.resolve()).then(async () => {
    if ((self.readingGeneration ?? 0) === generation) await action()
  })
  const settled = work.finally(() => {
    if ((self.readingGeneration ?? 0) === generation) self.readingPending--
  })
  self.readingTail = settled.then(
    () => {},
    () => {},
  )
  return settled
}

export function clearWrittenAssets(self: ClientEngine): void {
  self.readingGeneration = (self.readingGeneration ?? 0) + 1
  self.readingPending = 0
  self.readingTail = undefined
  self.writtenVisualReady = Promise.resolve()
  self.closeWritten()
  const loading = self.writtenAssetLoad
  self.writtenAssetLoad = undefined
  if (loading) void loading.then(assets => assets.dispose()).catch(() => {})
}

export function loadWrittenAssets(self: ClientEngine): Promise<OriginalWrittenAssets> {
  if (self.writtenAssetLoad) return self.writtenAssetLoad
  const loader = self.assetLoader
  const loading = (async () => {
    const declaration = await loader.loadJsonFile('rules/OriginalWrittenAssets.json')
    const assets = await loadOriginalWrittenAssets(declaration, {
      readBytes: async filename => {
        const bytes = await loader.loadFile(filename)
        if (bytes === null) return undefined
        if (!(bytes instanceof Uint8Array)) throw Error('Written art loader returned nonbinary data')
        return bytes
      },
    })
    if (!assets) throw Error('Missing local original written art declaration')
    return assets
  })()
  self.writtenAssetLoad = loading
  void loading
    .then(assets => {
      if (self.writtenAssetLoad !== loading) assets.dispose()
    })
    .catch(() => {
      if (self.writtenAssetLoad === loading) self.writtenAssetLoad = undefined
    })
  return loading
}

export function turnWrittenPage(self: ClientEngine, delta: -1 | 1): void {
  const reading = self.writtenReading,
    session = self.writtenSession,
    state = self.authorityState
  if (!reading || !session) return
  if (
    !state ||
    state.scriptEpoch !== reading.scriptEpoch ||
    (state.mapEpoch ?? 1) !== reading.mapEpoch ||
    state.mapId !== reading.mapId ||
    self.world !== session.context.world ||
    self.player !== session.context.player ||
    self.map !== session.context.map ||
    self.mapGeneration !== session.context.mapGeneration ||
    !session.context.allocation.isCurrent()
  ) {
    self.closeWritten()
    return
  }
  const page = reading.page + delta
  if ((delta !== -1 && delta !== 1) || page < 0 || page >= reading.pages) return
  try {
    const spread = session.pages.spread(page),
      src = writtenBitmapUrl(spread.bitmap)
    self.writtenReading = Object.freeze({ ...reading, page, src, text: spread.text })
    self.events.emit('Player:WrittenUpdated', self.writtenReading)
  } catch (error) {
    self.closeWritten()
    if (self.inventoryState) self.setInventoryState({ ...self.inventoryState, message: errorMessage(error) })
  }
}

export type RemoteCoopAvatarMember = Pick<
  BetaRemoteActorPresence,
  'actorId' | 'displayName' | 'mapId' | 'location' | 'hp' | 'maxHp' | 'prowling' | 'alive'
>

export function isOwnerAuthority(self: ClientEngine): boolean {
  return !self.authority?.role || self.authority.role === 'owner'
}

export function syncRemoteCoopAvatars(self: ClientEngine): void {
  if (!self.map?.id || !self.scene?.syncRemotePartyAvatars) return
  const localActorId = self.authority?.actorId ?? self.player?.id ?? '0'
  const byActorId = new Map<string, RemoteCoopAvatarMember>()
  for (const row of self.latestBetaPartyActors ?? []) {
    byActorId.set(row.actorId, { ...row })
  }
  const snap = self.authorityState
  const hasMultiplayerRoster = Array.isArray(snap?.players) || self.latestBetaPartyActors !== undefined
  if (snap) {
    const actorById = new Map(snap.actors.map(a => [a.id, a]))
    if (Array.isArray(snap.players)) {
      const connectedActorIds = new Set<string>()
      for (const p of snap.players) {
        if (!p.connected || p.role === 'observer') continue
        connectedActorIds.add(p.actorId)
        const liveActor = actorById.get(p.actorId)
        const prev = byActorId.get(p.actorId)
        const sameSnapshotMap = p.mapId === snap.mapId
        byActorId.set(p.actorId, {
          actorId: p.actorId,
          displayName: p.displayName || prev?.displayName || p.actorId,
          mapId: p.mapId,
          location: sameSnapshotMap && liveActor ? (liveActor.location as readonly [number, number]) : p.location,
          hp: prev?.hp ?? 40,
          maxHp: prev?.maxHp ?? 40,
          prowling: prev?.prowling ?? false,
          alive: prev?.alive ?? true,
        })
      }
      for (const existingId of [...byActorId.keys()]) {
        if (!connectedActorIds.has(existingId)) byActorId.delete(existingId)
      }
      if (self.latestBetaPartyActors) {
        self.latestBetaPartyActors = self.latestBetaPartyActors.filter(row => connectedActorIds.has(row.actorId))
      }
    }
  }
  if (!hasMultiplayerRoster && byActorId.size === 0) return
  self.scene.syncRemotePartyAvatars(
    [...byActorId.values()],
    localActorId,
    self.map.id,
    (actorId, displayName, hp, maxHp, location) => {
      self.events.emit('Game:TargetSelected', {
        id: actorId,
        name: displayName,
        kind: 'player',
        hp,
        maxHp,
        location,
      })
    },
  )
}

export async function startLocalAuthority(self: ClientEngine, mapId: string, session: AuthoritySession) {
  if (self.authority) throw new Error('This client already owns a local authority session')
  const authority: AuthorityClient = new AuthorityClient(session, {
    onSnapshot: snapshot => {
      if (self.authority === authority) self.applyAuthoritySnapshot(snapshot)
    },
    onPresentation: event => self.receiveScriptPresentation(event),
    onInventoryInvalidated: event => self.receiveInventoryInvalidated(event),
    onTownmap: event => self.getTownmapSession().receiveInvalidation(event),
    onPosition: event => {
      if (self.authority === authority) self.receivePositionPresentation(event)
    },
    onScriptEyeCandy: event => {
      if (self.authority === authority) self.receiveScriptEyeCandy(event)
    },
    onOriginalFloatingSpeech: (event, receivedAt) => {
      if (self.authority === authority) self.receiveOriginalFloatingSpeech(event, receivedAt)
    },
    onScriptedConversation: event => {
      if (self.authority === authority) self.receiveScriptedConversation(event)
    },
    onSpellEyeCandy: event => {
      if (self.authority === authority) self.receiveSpellEyeCandy(event)
    },
    onEyeCandyRemoval: event => {
      if (self.authority === authority) self.receiveEyeCandyRemoval(event)
    },
    onBetaSnapshot: event => {
      if (self.authority !== authority) return
      const snap = event.snapshot as GameplaySnapshot
      self.events.emit('Game:BetaSnapshot', snap)
      if (snap.partyActors) {
        self.latestBetaPartyActors = snap.partyActors
        syncRemoteCoopAvatars(self)
      }
    },
    onAudioCue: cue => {
      if (self.authority === authority) self.events.emit('Game:AudioCue', cue)
    },
    onEnding: event => {
      if (self.authority === authority) self.events.emit('Game:Ending', event.epilogue)
    },
    onChat: envelope => {
      if (self.authority === authority) self.events.emit('Game:Chat', envelope.message)
    },
    onKicked: event => {
      if (self.authority !== authority) return
      self.events.emit('Game:Kicked', event)
      self.onRuntimeError(new Error(`Disconnected by host: ${event.reason}`))
    },
    onError: error => self.onRuntimeError(error),
  })
  self.authority = authority
  try {
    const joined = await authority.start()
    self.assertStartupActive()
    if (self.authority !== authority) throw new Error('Local authority startup was superseded')
    const resolvedMapId = session.remote ? joined.mapId || mapId : mapId
    if (!session.remote && joined.mapId !== mapId) throw new Error('Local server loaded a different map')
    const actor = authority.snapshot!.actors.find(actor => actor.id === joined.actorId) ?? authority.snapshot!.actors[0]
    if (!actor) throw new Error('Local server did not provide the controlled actor')
    await self.startOffline(resolvedMapId, actor.location)
    if (self.authority !== authority) throw new Error('Local authority startup was superseded')
    if (self.player.id !== joined.actorId) {
      throw new Error('Controlled actor identity differs from the server')
    }
    self.applyAuthoritySnapshot(authority.snapshot!)
    await self.groundVisualReady
    await self.scriptVisualReady
    await self.npcVisualReady
    await self.nativeItemVisualReady
    await self.nativeContainerVisualReady
    await self.nativeBloodVisualReady
    await self.objectLightVisualReady
    if (joined.role === 'owner') {
      if (self.authorityState.creationRequired !== undefined) await self.refreshCreation()
      if (!self.authorityState.creationRequired) await self.refreshCreatedCharacterPrivateViews()
    }
    self.scriptedConversationReady = true
    self.flushScriptedConversations()
    return self
  } catch (error) {
    authority.close()
    if (
      self.authority === authority &&
      (self.generatedNpcRoster?.size ||
        self.nativeItemRoster?.size ||
        self.nativeContainerRoster?.size ||
        self.nativeBloodRoster?.size ||
        self.failedWorldProjections?.size)
    )
      self.stop()
    throw error
  }
}

export async function startOffline(self: ClientEngine, mapId: string, spawn: Array<number> | null | undefined) {
  self.assertStartupActive()
  if (!mapId) throw new Error('Offline startup requires a converted map ID')
  if (self.positionPresentation && self.positionRendererWorld)
    throw new Error('Position-profile world replacement requires a new authority session')
  self.positionRendererContext = null
  self.scene.configurePositionPresentation?.(!!self.positionPresentation)
  const wallGeneration = ++self.wallOcclusionGeneration
  self.scene.wallOcclusion?.dispose()
  self.scene.wallOcclusion = null
  self.scene.disposeRoofOcclusion()
  self.scene.disposeRemotePartyAvatars?.()
  self.latestBetaPartyActors = undefined
  self.disposeObjectLights()
  self.disposeOriginalFloatingSpeech()
  self.disposeScriptEyeCandy()
  self.disposeSpellEyeCandy()
  self.eyeCandyRemovalPending = []
  self.disposeNativePickupTargets()
  self.scene.configureObjectLights(
    self.authorityState?.objectLights != null,
    self.authorityState?.objectLights?.ambient !== undefined,
  )
  self.world = new World(self.gameEngine, { id: 'offline' })
  self.gameEngine.world = self.world
  await self.world.init({})
  self.assertStartupActive()
  const visualWorld = self.world
  const wallContent = await loadWallOcclusionContent(self.assetLoader)
  const roofContent = await loadRoofOcclusionContent(self.assetLoader)
  self.assertStartupActive()
  if (
    wallGeneration !== self.wallOcclusionGeneration ||
    self.world !== visualWorld ||
    self.gameEngine.world !== visualWorld
  )
    throw new Error('Wall occlusion startup was superseded')
  self.scene.configureWallOcclusion(wallContent, visualWorld)
  self.scene.configureRoofOcclusion(roofContent, visualWorld)
  const worldMaps = self.authorityState?.travel?.mapIds
  if (worldMaps) {
    self.deferMapAttachment = true
    try {
      let sectorCount = 0
      for (const id of worldMaps) {
        const map = await self.world.loadMap(id)
        const coordinates = map.getLoadableSectorCoordinates()
        sectorCount += coordinates.length
        if (sectorCount > MAX_LOADED_SECTORS) throw new Error('Travel world exceeds the supported sector limit')
        for (const [x, y] of coordinates) await map.loadSector(x, y)
        self.assertStartupActive()
      }
      self.map = (await self.world.loadMap(mapId, spawn ? new Location(spawn) : undefined)) as ClientMap
      // A fresh checkpoint may leave a waiting or dismissed follower on an
      // inactive map. Relocate the original instance before rendering its
      // authored home sector, so it cannot appear there for even one frame.
      if (self.authorityState) {
        await self.initializeGeneratedNpcTemplates(self.authorityState)
        await self.initializeNativeItemTemplates(self.authorityState)
        await self.initializeNativeContainerTemplates(self.authorityState)
        await self.initializeNativeBloodTemplates(self.authorityState)
        self.applyInitialManagedNpcs(self.authorityState)
      }
      await self.trackGeneratedWorldLoad(self.scene.addMap(self.map))
      self.reconcileNativeItemSprites(undefined, true)
      self.reconcileNativeContainerSprites(undefined, true)
      self.reconcileNativeBloodSprites(undefined, true)
    } finally {
      self.deferMapAttachment = false
    }
  } else {
    self.deferMapAttachment = !!self.authorityState
    try {
      self.map = (await self.world.loadMap(mapId)) as ClientMap
    } finally {
      self.deferMapAttachment = false
    }
    self.assertStartupActive()
    if (self.authorityState) {
      await self.initializeGeneratedNpcTemplates(self.authorityState)
      await self.initializeNativeItemTemplates(self.authorityState)
      await self.initializeNativeContainerTemplates(self.authorityState)
      await self.initializeNativeBloodTemplates(self.authorityState)
      self.applyInitialManagedNpcs(self.authorityState)
      await self.trackGeneratedWorldLoad(self.scene.addMap(self.map))
      self.reconcileNativeItemSprites(undefined, true)
      self.reconcileNativeContainerSprites(undefined, true)
      self.reconcileNativeBloodSprites(undefined, true)
    } else await self.scene.mapReady
  }
  self.assertStartupActive()
  const location = spawn ? new Location(spawn) : self.map.getStartLocation()
  if (!self.authority && self.map.isTileBlocked(location)) throw new Error('Converted map start tile is blocked')
  const controlledActorId = self.authority?.actorId ?? '0'
  self.player = (await self.world.addPlayer(location, self.map, controlledActorId)) as RenderedPlayer
  self.assertStartupActive()
  // Initial NPC projection precedes controlled-PC allocation. Apply that
  // single already-validated deferred row before its first sprite attaches.
  if (self.authorityState) {
    const terrain = readCritterTerrainSnapshot(
      self.authorityState.critterTerrain,
      publishedCritterTerrainIds(self.authorityState),
    )
    const playerTerrain = terrain.objects.filter(row => row.id === self.player.id)
    if (playerTerrain.length !== 1) throw new Error('Local server omitted controlled actor terrain')
    prepareCritterTerrain(
      { version: 1, objects: playerTerrain },
      self.world.entityManager,
      self.world.entityManager.entities,
      { actorIds: new Set([self.player.id]) },
    ).apply()
  }
  await self.scene.addEntity(self.player, self.map.objectGroup)
  self.assertStartupActive()
  self.scene.sortGroup(self.map.objectGroup)
  self.scene.setCameraLocation(location)
  await self.world.start()
  self.assertStartupActive()
  // Snapshot delivery can continue during scene/world awaits. Only the joined
  // PC row was deferred before allocation; validate the latest packet against
  // the live world before exposing readiness or publishing Player:Joined.
  if (self.authorityState) self.validateInitialAuthorityPlayer(self.authorityState)
  await self.prepareInitialSourcePlayerCombat()
  self.assertStartupActive()
  if (self.authorityState) self.validateInitialAuthorityPlayer(self.authorityState)
  self.ready = true
  self.activeMapEpoch = self.authorityState?.mapEpoch
  self.completePositionRendererContext(self.authorityState)
  await self.start()
  self.assertStartupActive()
  self.events.emit('Player:Joined', self.player)
  return self
}

export async function prepareInitialSourcePlayerCombat(self: ClientEngine): Promise<void> {
  const authority = self.authority,
    player: RenderedPlayer = self.player,
    snapshot: AuthoritySnapshot = self.authorityState
  if (!authority || !isOwnerAuthority(self) || !snapshot?.actors.find(actor => actor.id === player.id)?.sourcePose)
    return
  const world: World = self.world,
    manager = world.entityManager,
    map: GameMap = self.map,
    allocation: EntityAllocationLease = manager.captureEntityAllocation(player),
    component: Visual = player.visual,
    visual: VisualClass = component.classes.current,
    sprite: Sprite = player.visual.classes.current.sprite,
    current = (): boolean =>
      !self.stopped &&
      self.authority === authority &&
      self.world === world &&
      world.entityManager === manager &&
      self.map === map &&
      self.player === player &&
      allocation.isCurrent() &&
      player.visual === component &&
      component.classes.current === visual &&
      visual.sprite === sprite &&
      self.authorityState.scriptEpoch === snapshot.scriptEpoch &&
      self.authorityState.mapEpoch === snapshot.mapEpoch
  const response = await authority.combat(player.id)
  if (!current()) throw new Error('Source player combat artwork preparation was superseded')
  if (response.status !== 'completed' || !isInteger(response.revision) || response.revision < 0)
    throw new Error('Invalid initial combat artwork query')
  const view = readCombatView(response.result, player.id)
  if (!view.supported || view.backend !== 'source-native') return
  // Loading these after scene.start() competes with every full-map redraw.
  // The private view selects the supported asset profile only; normal private
  // views are fetched again after startup, and still authorize every attack.
  if (!(await warmOriginalPlayerCombatClips(sprite, visual, current)))
    throw new Error('Source player combat artwork preparation was superseded')
}

export async function initializeGeneratedNpcTemplates(self: ClientEngine, snapshot: AuthoritySnapshot): Promise<void> {
  const declaration = readGeneratedNpcSnapshot(snapshot.generatedNpcs),
    signature = JSON.stringify(declaration.templates)
  const world = self.world,
    manager = world.entityManager
  const rows = declaration.templates.map(row => {
    const matching = [...manager.entities.values()].filter(
      entity => entity.sourcePath === row.sourceId && entity.base.type === 'Npc',
    )
    if (matching.length !== 1) throw new Error('Generated NPC template has no unique local source')
    return { ...row, entity: matching[0]! }
  })
  const templates = await captureGeneratedNpcTemplates(rows)
  self.assertStartupActive()
  if (
    self.world !== world ||
    self.world.entityManager !== manager ||
    signature !== JSON.stringify(self.authorityState.generatedNpcs.templates)
  )
    throw new Error('Generated NPC template initialization was superseded')
  self.generatedNpcTemplates = templates
  self.generatedNpcTemplateSignature = signature
}

export async function initializeNativeItemTemplates(self: ClientEngine, snapshot: AuthoritySnapshot): Promise<void> {
  const declaration = readNativeItemSnapshot(snapshot.nativeItems),
    signature = nativeItemCatalogSignature(declaration.templates)
  const world = self.world,
    manager = world.entityManager
  const templates = await captureNativeItemTemplates(declaration)
  self.assertStartupActive()
  if (
    self.world !== world ||
    world.entityManager !== manager ||
    signature !== nativeItemCatalogSignature(readNativeItemSnapshot(self.authorityState.nativeItems).templates)
  ) {
    throw new Error('Native item template initialization was superseded')
  }
  self.nativeItemTemplates = templates
  self.nativeItemTemplateSignature = signature
}

export async function initializeNativeContainerTemplates(
  self: ClientEngine,
  snapshot: AuthoritySnapshot,
): Promise<void> {
  const declaration = readNativeContainerSnapshot(snapshot.nativeContainers),
    signature = nativeContainerCatalogSignature(declaration.templates)
  const world = self.world,
    manager = world.entityManager
  const templates = await captureNativeContainerTemplates(declaration)
  self.assertStartupActive()
  if (
    self.world !== world ||
    world.entityManager !== manager ||
    signature !==
      nativeContainerCatalogSignature(readNativeContainerSnapshot(self.authorityState.nativeContainers).templates)
  ) {
    throw new Error('Native item template initialization was superseded')
  }
  self.nativeContainerTemplates = templates
  self.nativeContainerTemplateSignature = signature
}

export async function initializeNativeBloodTemplates(self: ClientEngine, snapshot: AuthoritySnapshot): Promise<void> {
  const declaration = readNativeBloodSnapshot(snapshot.nativeBlood),
    signature = nativeBloodCatalogSignature(declaration.templates)
  const world = self.world,
    manager = world.entityManager
  const templates = await captureNativeBloodTemplates(declaration)
  self.assertStartupActive()
  if (
    self.world !== world ||
    world.entityManager !== manager ||
    signature !== nativeBloodCatalogSignature(readNativeBloodSnapshot(self.authorityState.nativeBlood).templates)
  ) {
    throw new Error('Blood template initialization was superseded')
  }
  self.nativeBloodTemplates = templates
  self.nativeBloodTemplateSignature = signature
}

export function onRuntimeError(self: ClientEngine, failure: unknown) {
  rendererProfile.log('error', 'Client runtime error')
  const error = failure instanceof Error ? failure : new Error(errorMessage(failure))
  if (self.stopped) return
  self.runtimeError = errorMessage(error)
  self.ready = false
  if (self.movement) {
    self.movement.reject(error)
    self.movement = null
  }
  if (self.pendingRetargetQueue) {
    const waiters = self.pendingRetargetQueue.waiters
    self.pendingRetargetQueue = null
    for (const waiter of waiters) waiter.reject(error)
  }
  self.stop()
  self.events.emit('Game:Error', error)
  // Electron's console-message bridge otherwise retains only Error.message.
  // Keep a bounded stack in local diagnostics for asynchronous startup faults.
  console.error(typeof error.stack === 'string' ? error.stack.slice(0, 16384) : error)
}

export function stop(self: ClientEngine) {
  self.scriptedConversationReady = false
  self.pendingScriptedConversations?.splice(0)
  self.originalNpcLifecycles?.clear()
  self.originalCorpsePresentation?.clear()
  self.soundSchemes?.dispose()
  self.soundSchemes = undefined
  globalThis.removeEventListener?.('pointerdown', self.unlockSound)
  globalThis.removeEventListener?.('keydown', self.unlockSound)
  self.revokeItemUse('Client stopped during item Use')
  self.stopped = true
  self.ready = false
  self.preferredMovementMode = 'walk'
  self.movementModeSignature = undefined
  self.events.emit('Player:MovementModeUpdated', null)
  if (self.player) delete self.player.authoritativeSourcePose
  self.disposePositionPresentation()
  self.wallOcclusionGeneration = (self.wallOcclusionGeneration || 0) + 1
  self.scene?.wallOcclusion?.dispose()
  self.scene?.disposeRoofOcclusion?.()
  self.scene?.disposeRemotePartyAvatars?.()
  self.latestBetaPartyActors = undefined
  self.disposeObjectLights()
  self.disposeOriginalFloatingSpeech()
  self.disposeScriptEyeCandy()
  self.disposeSpellEyeCandy()
  self.eyeCandyRemovalPending = []
  self.disposeNativePickupTargets()
  if (self.scene) self.scene.wallOcclusion = null
  self.mapGeneration++
  self.mapLoading = false
  self.mapActivationPending = false
  self.pendingMapSnapshot = undefined
  self.travelRequest = undefined
  self.travelState = null
  if (self.mapPresentationQueue) self.mapPresentationQueue.length = 0
  self.scriptMessage = null
  self.closeNewspaper()
  self.clearWrittenAssets()
  self.companionSession?.dispose()
  self.companionState = null
  self.combatSession?.dispose()
  self.creationSession?.dispose()
  self.creationState = null
  self.combatState = null
  self.resourceState = null
  self.events.emit('Player:ResourcesUpdated', null)
  for (const entity of self.combatEntities?.values() || []) delete entity.combatLife
  self.combatEntities = new Map()
  self.combatPoseStarts?.clear()
  self.combatProjection = undefined
  self.combatMapId = undefined
  self.disposeClientScripts()
  self.scriptObjects?.clear()
  self.retireGeneratedNpcReplicas()
  self.retireNativeItemReplicas()
  self.retireNativeContainerReplicas()
  self.retireNativeBloodReplicas()
  self.retireFailedWorldProjections()
  self.scriptSpriteLoads?.clear()
  self.npcVisualEpoch = (self.npcVisualEpoch || 0) + 1
  for (const entity of self.npcEntities?.values() || [])
    if (!self.generatedNpcRoster?.has(entity.sourcePath)) delete entity.authoritativeNpc
  self.npcPoses?.clear()
  self.npcEntities = new Map()
  self.npcDirections?.clear()
  self.npcSpriteLoads?.clear()
  self.managedNpcRoster = undefined
  self.generatedNpcRoster = undefined
  self.generatedNpcTemplates = undefined
  self.generatedNpcTemplateSignature = undefined
  self.nativeItemRoster = undefined
  self.nativeItemTemplates = undefined
  self.nativeItemTemplateSignature = undefined
  self.nativeItemVisualEpoch = (self.nativeItemVisualEpoch || 0) + 1
  self.nativeItemSpriteLoads?.clear()
  self.nativeContainerRoster = undefined
  self.nativeContainerTemplates = undefined
  self.nativeContainerTemplateSignature = undefined
  self.nativeContainerVisualEpoch = (self.nativeContainerVisualEpoch || 0) + 1
  self.nativeContainerSpriteLoads?.clear()
  self.nativeBloodRoster = undefined
  self.nativeBloodTemplates = undefined
  self.nativeBloodTemplateSignature = undefined
  self.nativeBloodVisualEpoch = (self.nativeBloodVisualEpoch || 0) + 1
  self.nativeBloodSpriteLoads?.clear()
  self.failedWorldProjections?.clear()
  self.itemLifecycleRoster = undefined
  self.legacyGroundRoster = undefined
  self.events.emit('Player:ScriptMessage', null)
  self.conversationSession?.invalidate()
  self.merchantSession?.dispose()
  self.schematicSession?.dispose()
  self.schematicSession = undefined
  self.schematicState = null
  self.characterSession?.dispose()
  self.townmapSession?.dispose()
  self.townmapSession = undefined
  self.townmapState = null
  self.events.emit('Player:TownmapUpdated', null)
  self.examineSession?.dispose()
  self.examineSession = undefined
  self.examineState = null
  self.conversationRequest = null
  self.journalRequest = null
  self.conversationState = null
  self.journalState = null
  self.characterState = null
  self.characterRequest = null
  if (['container', 'corpse'].includes(self.interactionState?.kind || '')) self.interactionState = null
  self.inventoryEpoch = (self.inventoryEpoch || 0) + 1
  self.inventoryState = null
  self.inventoryRequest = null
  self.inventoryInvalidation = undefined
  self.inventoryMovementRetry = undefined
  self.authorityMovementRequestId = undefined
  self.transferRequest = null
  self.groundRequest = null
  self.groundState = null
  self.checkpointRequest = null
  self.authority?.close()
  if (self.checkpointPending) {
    self.checkpointPending.reject(new Error('Client stopped during checkpoint request'))
    self.checkpointPending = null
  }
  self.pauseRequest = null
  if (self.pausePending) {
    clearTimeout(self.pausePending.timer)
    self.pausePending.reject(new Error('Client stopped during pause request'))
    self.pausePending = null
  }
  if (self.scene) self.scene.stop()
  if (self.movement) {
    self.movement.reject(new Error('Client stopped during movement'))
    self.movement = null
  }
  if (self.pendingRetargetQueue) {
    const waiters = self.pendingRetargetQueue.waiters
    self.pendingRetargetQueue = null
    const stopError = new Error('Client stopped during movement')
    for (const waiter of waiters) waiter.reject(stopError)
  }
}

export function hideGeneratedNpcVisual(self: ClientEngine, visual: Entity['visual']): void {
  for (const sprite of new Set(Object.values(visual?.classes || {}).map(value => value.sprite)))
    if (sprite) {
      sprite.iso.visible = false
      sprite.iso.renderable = false
      sprite.iso.eventMode = 'none'
      sprite.iso.removeFromParent()
    }
}

export function destroyRetiredVisual(self: ClientEngine, visual: Entity['visual']): void {
  for (const sprite of new Set(Object.values(visual?.classes || {}).map(value => value.sprite)))
    if (sprite) {
      sprite.iso.removeFromParent()
      // Atlas textures and their sources are shared with other live instances.
      // Only this retired display object and its owned children are released.
      if (!sprite.iso.destroyed) sprite.iso.destroy({ children: true })
    }
}

export function retireGeneratedNpcReplicas(self: ClientEngine): void {
  const roster = self.generatedNpcRoster,
    manager = self.world?.entityManager
  if (!roster?.size || !manager) return
  const pending = [
    ...(self.generatedNpcLoads || []),
    ...(self.npcSpriteLoads?.values() || []),
    ...(self.scriptSpriteLoads?.values() || []),
  ]
  const retained = [...roster.values()]
  for (const { entity, visual } of retained) {
    entity.scriptOff = true
    self.hideGeneratedNpcVisual(visual)
    self.guiManager?.setEntityVisibility?.(entity, false)
  }
  // An atlas loader can still hold its original pooled Visual. Retire that
  // request before returning the components, then detach any late sprite.
  const task = Promise.allSettled(pending).then(() => {
    for (const { entity, base, visual, location } of retained) {
      self.hideGeneratedNpcVisual(visual)
      if (
        manager.entities.get(entity.id) !== entity ||
        entity.base !== base ||
        entity.visual !== visual ||
        base.location !== location
      )
        continue
      const tile = entity.map?.getTile(location.x, location.y),
        sector = entity.map?.getSectorFromLocation(location)
      const bucket = tile?.Npc as Record<string, Entity> | undefined
      if (bucket && Object.hasOwn(bucket, entity.id) && bucket[entity.id] === entity)
        Reflect.deleteProperty(bucket, entity.id)
      if (sector?.entities.get(entity.id) === entity) sector.entities.delete(entity.id)
      self.destroyRetiredVisual(visual)
      manager.removeEntity(entity)
    }
  })
  self.generatedNpcTeardown = Promise.all([self.generatedNpcTeardown, task]).then(() => {})
  self.generatedNpcTeardown.catch(error => console.error(error))
}

export function trackGeneratedWorldLoad<T>(self: ClientEngine, task: Promise<T>): Promise<T> {
  self.generatedNpcLoads ||= new Set()
  self.generatedNpcLoads.add(task)
  task.then(
    () => self.generatedNpcLoads.delete(task),
    () => self.generatedNpcLoads.delete(task),
  )
  return task
}

export function retireNativeItemReplicas(self: ClientEngine): void {
  const manager = self.world?.entityManager
  const retained = new Map<Entity, import('../ClientNativeItems').NativeItemIdentity>()
  for (const roster of [self.nativeItemRoster]) {
    for (const identity of roster?.values() || []) retained.set(identity.entity, identity)
  }
  if (!manager || !retained.size) return
  const pending = [
    ...(self.nativeItemLoads || []),
    ...(self.nativeItemSpriteLoads?.values() || []),
    ...(self.generatedNpcLoads || []),
  ]
  for (const { entity, base, visual, runtimeId } of retained.values()) {
    if (manager.entities.get(runtimeId) !== entity || entity.base !== base || entity.visual !== visual) continue
    entity.scriptOff = true
    self.hideGeneratedNpcVisual(visual)
    self.guiManager?.setEntityVisibility?.(entity, false)
  }
  // Atlas promises retain the original Visual instance. Wait until each is
  // retired before releasing owned components; exact static source adoptees
  // remain registered and are never returned to presentation pools here.
  const task = Promise.allSettled(pending).then(() => {
    for (const { entity, base, visual, runtimeId, publicId, owned } of retained.values()) {
      if (
        manager.entities.get(runtimeId) !== entity ||
        entity.sourcePath !== publicId ||
        entity.base !== base ||
        entity.visual !== visual
      )
        continue
      self.hideGeneratedNpcVisual(visual)
      if (!owned) continue
      const tile = entity.map?.getTile(base.location.x, base.location.y),
        sector = entity.map?.getSectorFromLocation(base.location)
      const bucket = tile
        ? (tile as unknown as Record<string, Record<string, Entity> | undefined>)[base.type]
        : undefined
      if (bucket && Object.hasOwn(bucket, runtimeId) && bucket[runtimeId] === entity)
        Reflect.deleteProperty(bucket, runtimeId)
      if (sector?.entities.get(runtimeId) === entity) sector.entities.delete(runtimeId)
      self.destroyRetiredVisual(visual)
      manager.removeEntity(entity)
    }
  })
  self.nativeItemTeardown = Promise.all([self.nativeItemTeardown, task]).then(() => {})
  // Existing desktop shutdown already awaits this world-retirement promise.
  self.generatedNpcTeardown = Promise.all([self.generatedNpcTeardown, self.nativeItemTeardown]).then(() => {})
  self.nativeItemTeardown.catch(error => console.error(error))
  self.generatedNpcTeardown.catch(error => console.error(error))
}

export function trackNativeItemLoad<T>(self: ClientEngine, task: Promise<T>): Promise<T> {
  self.nativeItemLoads ||= new Set()
  self.nativeItemLoads.add(task)
  task.then(
    () => self.nativeItemLoads.delete(task),
    () => self.nativeItemLoads.delete(task),
  )
  return task
}

export function retireNativeContainerReplicas(self: ClientEngine): void {
  const manager = self.world?.entityManager
  const retained = new Map<Entity, import('../ClientNativeContainers').NativeContainerIdentity>()
  for (const roster of [self.nativeContainerRoster]) {
    for (const identity of roster?.values() || []) retained.set(identity.entity, identity)
  }
  if (!manager || !retained.size) return
  const pending = [
    ...(self.nativeContainerLoads || []),
    ...(self.nativeContainerSpriteLoads?.values() || []),
    ...(self.generatedNpcLoads || []),
  ]
  for (const { entity, base, visual, runtimeId } of retained.values()) {
    if (manager.entities.get(runtimeId) !== entity || entity.base !== base || entity.visual !== visual) continue
    entity.scriptOff = true
    self.hideGeneratedNpcVisual(visual)
    self.guiManager?.setEntityVisibility?.(entity, false)
  }
  // Atlas promises retain the original Visual instance. Wait until each is
  // retired before releasing these owned Container presentation components.
  const task = Promise.allSettled(pending).then(() => {
    for (const { entity, base, visual, runtimeId, publicId } of retained.values()) {
      if (
        manager.entities.get(runtimeId) !== entity ||
        entity.sourcePath !== publicId ||
        entity.base !== base ||
        entity.visual !== visual
      )
        continue
      self.hideGeneratedNpcVisual(visual)
      const tile = entity.map?.getTile(base.location.x, base.location.y),
        sector = entity.map?.getSectorFromLocation(base.location)
      const bucket = tile
        ? (tile as unknown as Record<string, Record<string, Entity> | undefined>)[base.type]
        : undefined
      if (bucket && Object.hasOwn(bucket, runtimeId) && bucket[runtimeId] === entity)
        Reflect.deleteProperty(bucket, runtimeId)
      if (sector?.entities.get(runtimeId) === entity) sector.entities.delete(runtimeId)
      self.destroyRetiredVisual(visual)
      manager.removeEntity(entity)
    }
  })
  self.nativeContainerTeardown = Promise.all([self.nativeContainerTeardown, task]).then(() => {})
  // Existing desktop shutdown already awaits this world-retirement promise.
  self.generatedNpcTeardown = Promise.all([self.generatedNpcTeardown, self.nativeContainerTeardown]).then(() => {})
  self.nativeContainerTeardown.catch(error => console.error(error))
  self.generatedNpcTeardown.catch(error => console.error(error))
}

export function trackNativeContainerLoad<T>(self: ClientEngine, task: Promise<T>): Promise<T> {
  self.nativeContainerLoads ||= new Set()
  self.nativeContainerLoads.add(task)
  task.then(
    () => self.nativeContainerLoads.delete(task),
    () => self.nativeContainerLoads.delete(task),
  )
  return task
}

export function retireNativeBloodReplicas(self: ClientEngine): void {
  const manager = self.world?.entityManager
  const retained = new Map<Entity, import('../ClientNativeBlood').NativeBloodIdentity>()
  for (const roster of [self.nativeBloodRoster]) {
    for (const identity of roster?.values() || []) retained.set(identity.entity, identity)
  }
  if (!manager || !retained.size) return
  const pending = [
    ...(self.nativeBloodLoads || []),
    ...(self.nativeBloodSpriteLoads?.values() || []),
    ...(self.generatedNpcLoads || []),
  ]
  for (const { entity, base, visual, runtimeId } of retained.values()) {
    if (manager.entities.get(runtimeId) !== entity || entity.base !== base || entity.visual !== visual) continue
    entity.scriptOff = true
    self.hideGeneratedNpcVisual(visual)
    self.guiManager?.setEntityVisibility?.(entity, false)
  }
  // Atlas promises retain the original Visual instance. Wait until each is
  // retired before releasing these owned blood presentation components.
  const task = Promise.allSettled(pending).then(() => {
    for (const { entity, base, visual, runtimeId, publicId } of retained.values()) {
      if (
        manager.entities.get(runtimeId) !== entity ||
        entity.sourcePath !== publicId ||
        entity.base !== base ||
        entity.visual !== visual
      )
        continue
      self.hideGeneratedNpcVisual(visual)
      const tile = entity.map?.getTile(base.location.x, base.location.y),
        sector = entity.map?.getSectorFromLocation(base.location)
      const bucket = tile
        ? (tile as unknown as Record<string, Record<string, Entity> | undefined>)[base.type]
        : undefined
      if (bucket && Object.hasOwn(bucket, runtimeId) && bucket[runtimeId] === entity)
        Reflect.deleteProperty(bucket, runtimeId)
      if (sector?.entities.get(runtimeId) === entity) sector.entities.delete(runtimeId)
      self.destroyRetiredVisual(visual)
      manager.removeEntity(entity)
    }
  })
  self.nativeBloodTeardown = Promise.all([self.nativeBloodTeardown, task]).then(() => {})
  // Existing desktop shutdown already awaits this world-retirement promise.
  self.generatedNpcTeardown = Promise.all([self.generatedNpcTeardown, self.nativeBloodTeardown]).then(() => {})
  self.nativeBloodTeardown.catch(error => console.error(error))
  self.generatedNpcTeardown.catch(error => console.error(error))
}

export function trackNativeBloodLoad<T>(self: ClientEngine, task: Promise<T>): Promise<T> {
  self.nativeBloodLoads ||= new Set()
  self.nativeBloodLoads.add(task)
  task.then(
    () => self.nativeBloodLoads.delete(task),
    () => self.nativeBloodLoads.delete(task),
  )
  return task
}

export function retireFailedWorldProjections(self: ClientEngine): void {
  const candidates = [...(self.failedWorldProjections || [])]
  if (!candidates.length) return
  const pending = [
    ...(self.generatedNpcLoads || []),
    ...(self.nativeItemLoads || []),
    ...(self.nativeContainerLoads || []),
    ...(self.nativeBloodLoads || []),
    ...(self.npcSpriteLoads?.values() || []),
    ...(self.scriptSpriteLoads?.values() || []),
    ...(self.nativeItemSpriteLoads?.values() || []),
    ...(self.nativeContainerSpriteLoads?.values() || []),
    ...(self.nativeBloodSpriteLoads?.values() || []),
  ]
  const hide = () => {
    for (const candidate of candidates) {
      for (const { entity, base, visual } of [
        ...candidate.generated.roster.values(),
        ...candidate.native.roster.values(),
        ...candidate.containers.roster.values(),
        ...candidate.blood.roster.values(),
      ]) {
        if (entity.base !== base || entity.visual !== visual || base.entity !== entity || visual.entity !== entity)
          continue
        entity.scriptOff = true
        self.hideGeneratedNpcVisual(visual)
        self.guiManager?.setEntityVisibility?.(entity, false)
      }
    }
  }
  hide()
  // A late individual atlas can attach before a different scene worker is
  // finished. Hide that completion immediately while retaining its pools.
  const task = Promise.allSettled(pending.map(load => load.then(hide, hide))).then(() => {
    for (const candidate of candidates) {
      const retirement = candidate.generated.retirement
      if (!retirement) continue // This rejected candidate allocated nothing.
      retirement.preflight()
      const entities = new Set(retirement.entities),
        buckets = new Set<object>(candidate.retirementSpatial.buckets),
        indices = new Set<Map<string, Entity>>(candidate.retirementSpatial.sectors)
      const tiles = new Set([
        ...candidate.generated.npcBuckets.keys(),
        ...candidate.native.typeBuckets.keys(),
        ...candidate.containers.typeBuckets.keys(),
        ...candidate.blood.typeBuckets.keys(),
      ])
      for (const bucket of candidate.generated.npcBuckets.values()) buckets.add(bucket)
      for (const types of candidate.native.typeBuckets.values())
        for (const bucket of types.values()) buckets.add(bucket)
      for (const types of candidate.containers.typeBuckets.values())
        for (const bucket of types.values()) buckets.add(bucket)
      for (const types of candidate.blood.typeBuckets.values()) for (const bucket of types.values()) buckets.add(bucket)
      for (const [sector, entries] of [
        ...candidate.generated.sectorEntities,
        ...candidate.native.sectorEntities,
        ...candidate.containers.sectorEntities,
        ...candidate.blood.sectorEntities,
      ]) {
        if (!(sector.entities instanceof Map) || !(entries instanceof Map))
          throw new Error('Failed presentation sector ownership changed')
        indices.add(sector.entities)
        indices.add(entries)
      }
      for (const entity of entities) {
        const map = entity.map,
          location = entity.base.location,
          tile = map?.getTile(location.x, location.y),
          sector = map?.getSectorFromLocation(location)
        if (!tile || !sector || !(sector.entities instanceof Map))
          throw new Error('Failed presentation geometry ownership changed')
        tiles.add(tile)
        indices.add(sector.entities)
      }
      for (const tile of tiles)
        for (const type of ['Npc', 'Food', 'Generic', 'Written', 'Gold', 'Ammo', 'Weapon', 'Container', 'Scenery']) {
          const descriptor = Object.getOwnPropertyDescriptor(tile, type)
          if (
            descriptor &&
            (!Object.hasOwn(descriptor, 'value') || (descriptor.value && typeof descriptor.value !== 'object'))
          )
            throw new Error('Failed presentation bucket ownership changed')
          if (descriptor?.value) buckets.add(descriptor.value)
        }
      if ([...indices].some(index => !(index instanceof Map)))
        throw new Error('Failed presentation captured sector ownership changed')
      const deletes: { bucket: object; key: PropertyKey }[] = []
      for (const bucket of buckets)
        for (const key of Reflect.ownKeys(bucket)) {
          const descriptor = Object.getOwnPropertyDescriptor(bucket, key)!
          if (Object.hasOwn(descriptor, 'value') && entities.has(descriptor.value)) {
            if (!descriptor.configurable) throw new Error('Failed presentation bucket member is sealed')
            deletes.push({ bucket, key })
          }
        }
      // All ownership checks precede removal. Only exact owned references
      // are detached; unrelated additions and replacement IDs stay intact.
      retirement.preflight()
      for (const { bucket, key } of deletes) Reflect.deleteProperty(bucket, key)
      for (const index of indices)
        for (const [key, entity] of index) if (entities.has(entity)) Map.prototype.delete.call(index, key)
      for (const entity of entities) {
        self.hideGeneratedNpcVisual(entity.visual)
        self.destroyRetiredVisual(entity.visual)
      }
      retirement.retire()
    }
  })
  self.nativeItemTeardown = Promise.all([self.nativeItemTeardown, task]).then(() => {})
  self.nativeContainerTeardown = Promise.all([self.nativeContainerTeardown, task]).then(() => {})
  self.nativeBloodTeardown = Promise.all([self.nativeBloodTeardown, task]).then(() => {})
  self.generatedNpcTeardown = Promise.all([self.generatedNpcTeardown, self.nativeItemTeardown]).then(() => {})
  self.nativeItemTeardown.catch(error => console.error(error))
  self.nativeContainerTeardown.catch(error => console.error(error))
  self.nativeBloodTeardown.catch(error => console.error(error))
  self.generatedNpcTeardown.catch(error => console.error(error))
}

export function getDevelopmentState(self: ClientEngine) {
  const map = self.map
  const sectors = map ? map.getActiveSectors() : []
  let tiles = 0,
    renderedTiles = 0,
    roofs = 0,
    roofRows = 0,
    lights = 0,
    renderedEntities = 0
  let renderedRoofs = 0,
    visibleRoofs = 0
  for (const sector of sectors) {
    const instancedSector = self.scene?.hasInstancedSectorFloor?.(sector) === true
    if (instancedSector) {
      renderedTiles += self.scene.getInstancedSectorTileCount(sector)
    }
    sector.inspectTiles((value: unknown) => {
      const tile = value as import('../RenderTypes').RenderedTile | undefined
      if (tile && tile.type) tiles++
      if (!instancedSector && tile && tile.sprite && tile.sprite.iso.parent) renderedTiles++
    })
    roofRows += sector.roofs ? sector.roofs.length : 0
    roofs += sector.roofs ? sector.roofs.flat().filter(roof => roof != null).length : 0
    for (const roof of (sector.roofs as unknown as Array<import('../RenderTypes').RoofData[]>)?.flat() || []) {
      if (roof?.sprite?.iso.parent) {
        renderedRoofs++
        if (roof.sprite.iso.visible) visibleRoofs++
      }
    }
    lights += sector.lights ? sector.lights.length : 0
  }
  const duplicateSourceIds = []
  if (self.world) {
    for (const entity of self.world.entityManager.entities.values()) {
      const visual = entity.visual && entity.visual.classes.current
      if (entity.map === map && visual && visual.sprite && visual.sprite.iso.parent) renderedEntities++
      if (entity.sourceId) duplicateSourceIds.push(entity.sourceId)
    }
  }
  const sprite = self.player && self.player.visual.classes.current.sprite
  const center = self.scene?.renderer?.viewport?.center
  const interaction = self.interactionState
    ? {
        ...self.interactionState,
        ...(self.interactionState.items ? { items: self.interactionState.items.map(item => ({ ...item })) } : {}),
      }
    : null
  return {
    ready: self.ready,
    running: self.ready && !self.scene.stopped,
    frameCount: self.scene ? self.scene.frameCount : 0,
    error: self.runtimeError || (self.scene && self.scene.error),
    map: map ? { id: map.id, width: map.width, height: map.height } : null,
    sectors: sectors.length,
    tiles,
    renderedTiles,
    entities: self.world ? self.world.entityManager.entities.size : 0,
    prototypes: self.world ? self.world.entityManager.prototypes.size : 0,
    renderedEntities,
    duplicateSourceIds,
    roofs,
    roofRows,
    renderedRoofs,
    visibleRoofs,
    lights,
    lighting: self.scene?.lightLayer?.diagnostics || null,
    lightingAvailable: !!map?.lighting,
    authority: self.authority
      ? {
          mode: 'local-server',
          protocolVersion: AUTHORITY_PROTOCOL_VERSION,
          connected: !!self.authority.socket?.connected,
          serverPid: (self.options.authoritySession as AuthoritySession | undefined)?.pid || null,
          revision: self.authorityState?.revision ?? null,
          mutationRevision: self.authorityState?.mutationRevision ?? null,
          mapEpoch: self.authorityState?.mapEpoch ?? null,
          serverTime: self.authorityState?.serverTime ?? null,
          doors: self.authorityState?.doors || [],
          containers: self.authorityState?.containers || [],
          groundItems: self.authorityState?.groundItems || [],
          nativePickupTargets: self.nativePickupTargets?.rows() ?? [],
          conversationTargets: self.authorityState?.conversationTargets || [],
          npcs: self.authorityState?.npcs || [],
          generatedNpcs: self.authorityState?.generatedNpcs || { version: 1, templates: [], objects: [] },
          nativeItems: self.authorityState?.nativeItems || { version: 1, templates: [], objects: [] },
          nativeContainers: self.authorityState?.nativeContainers || { version: 1, templates: [], objects: [] },
          nativeBlood: readNativeBloodSnapshot(self.authorityState?.nativeBlood),
          checkpoint: self.getCheckpointDevelopmentState(),
          pause: self.getPauseDevelopmentState(),
          actor: self.authorityState?.actors.find(actor => actor.id === self.player?.id) || null,
        }
      : null,
    interaction,
    scriptMessage: self.scriptMessage ? { ...self.scriptMessage } : null,
    clientScriptState: self.scriptRuntime?.snapshot() || {},
    companions: self.companionState
      ? {
          ...self.companionState,
          companions: self.companionState.companions.map(row => ({
            ...row,
            actions: row.actions.map(action => ({ ...action })),
          })),
        }
      : null,
    scriptObjects: [...(self.scriptObjects || [])].map(([id, off]) => ({ id, off })),
    npcs: [...(self.npcEntities?.entries() || [])].map(([id, entity]) => {
      const sprite = entity.visual?.classes.current?.sprite
      return {
        id,
        location: Location.transformToRaw(entity.base.location),
        animation: entity.visual?.classes.current?.animation,
        direction: sprite?.stage,
        spritePosition: sprite ? [sprite.iso.isoX, sprite.iso.isoY] : null,
        rendered: !!sprite?.iso.parent,
        visible: !!sprite?.iso.visible,
        off: entity.scriptOff ?? entity.base.flags.has('Off'),
        life: entity.combatLife ?? null,
        corpse: self.npcPoses.get(id)?.sourceLifecycle?.corpseApplied ?? false,
      }
    }),
    ground: self.groundState ? { ...self.groundState } : null,
    conversation: self.conversationState
      ? { ...self.conversationState, options: self.conversationState.options?.map(option => ({ ...option })) }
      : null,
    journal: self.journalState
      ? { ...self.journalState, entries: self.journalState.entries?.map(entry => ({ ...entry })) }
      : null,
    townmap: self.townmapState ? structuredClone(self.townmapState) : null,
    character: self.characterState
      ? {
          ...self.characterState,
          ...('disciplines' in self.characterState && self.characterState.disciplines
            ? {
                disciplines: {
                  ...self.characterState.disciplines,
                  rows: self.characterState.disciplines.rows.map(row => ({ ...row })),
                },
              }
            : {}),
          ...('attributes' in self.characterState
            ? { attributes: self.characterState.attributes.map(row => ({ ...row })) }
            : {}),
          ...('skills' in self.characterState && self.characterState.skills
            ? {
                skills: {
                  ...self.characterState.skills,
                  rows: self.characterState.skills.rows.map(row => ({ ...row })),
                  ...(self.characterState.skills.basicTraining
                    ? {
                        basicTraining: {
                          ...self.characterState.skills.basicTraining,
                          tiers: [...self.characterState.skills.basicTraining.tiers],
                        },
                      }
                    : {}),
                },
              }
            : {}),
          ...('derived' in self.characterState ? { derived: { ...self.characterState.derived } } : {}),
        }
      : null,
    inventory: self.inventoryState
      ? {
          ...self.inventoryState,
          ...(self.inventoryState.carrying ? { carrying: { ...self.inventoryState.carrying } } : {}),
          ...(self.inventoryState.equipment ? { equipment: structuredClone(self.inventoryState.equipment) } : {}),
          ...(self.inventoryState.expertise
            ? { expertise: { ...self.inventoryState.expertise, values: [...self.inventoryState.expertise.values] } }
            : {}),
          ...(self.inventoryState.nativeCombatMode
            ? { nativeCombatMode: { ...self.inventoryState.nativeCombatMode } }
            : {}),
          items: self.inventoryState.items?.map(item => ({ ...item })),
        }
      : null,
    equipment: self.inventoryState?.equipment ? structuredClone(self.inventoryState.equipment) : null,
    creation: self.creationState ? structuredClone(self.creationState) : null,
    combat: self.combatState ? structuredClone(self.combatState) : null,
    resources: self.resourceState ? structuredClone(self.resourceState) : null,
    combatPublic: self.combatProjection ? structuredClone(self.combatProjection) : null,
    travel: self.travelState ? structuredClone(self.travelState) : null,
    maps: self.world ? [...self.world.maps.keys()] : [],
    pause: self.pauseState ? { ...self.pauseState } : null,
    player: self.player
      ? {
          id: self.player.id,
          type: self.player.base.type,
          location: Location.transformToRaw(self.player.base.location),
          spritePosition: sprite ? [sprite.iso.x, sprite.iso.y] : null,
          rendered: !!(sprite && sprite.iso.parent),
          moving:
            !!self.movement || isActorMoving(self.authorityState?.actors.find(actor => actor.id === self.player?.id)),
        }
      : null,
    camera: center ? [center.x, center.y] : null,
    unsupported: [
      'campaign',
      'remaining NPC AI behaviors',
      'remaining combat rules and encounters',
      'remaining original dialogue/script/quest coverage',
      'inventory rules',
      'party',
      'magic',
      'campaign saves',
      'network play',
      'roof edge fading',
      'animated/dynamic lighting',
      'wall light gradients',
      'lighting shadows',
    ],
  }
}

export async function movePlayerTo(
  self: ClientEngine,
  destination: Location | Array<number>,
): Promise<MovementCompletion> {
  if (self.authority) return self.moveAuthoritativePlayer(destination)
  if (!self.ready || self.options.standaloneMode !== true) throw new Error('Offline player is not ready')
  if (self.movement || self.preparingMovement) throw new Error('Player is already moving')
  const target = new Location(Location.transformToRaw(destination))
  const start = new Location(Location.transformToRaw(self.player.base.location))
  if (start.equals(target)) return { path: [Location.transformToRaw(start)] }
  const path = self.map.pathFind.findPath(start, target)
  if (!path.length) throw new Error(`No walkable path to ${target.x},${target.y}`)
  if (path.length === 1) return { path: path.map((p: Location) => Location.transformToRaw(p)) }
  self.preparingMovement = true
  try {
    const visual = self.player.visual.classes.current
    const direction = String(Location.velocityToDirection(Location.calculateVelocity(path[0], path[1])))
    visual.animation = 'Walk'
    visual.stage = direction
    await visual.sprite.change(visual)
    if (!self.ready || self.stopped) throw new Error('Client stopped during movement preparation')
    return await new Promise<MovementCompletion>((resolve, reject) => {
      self.movement = { path, index: 1, elapsed: 0, resolve, reject }
    })
  } finally {
    self.preparingMovement = false
  }
}

export function advancePlayerMovement(self: ClientEngine, dt: number) {
  if (self.authority) {
    self.updateAuthorityPresentation()
    return
  }
  const movement = self.movement as OfflineMovement | null
  if (!movement) return
  movement.elapsed += Math.max(0, dt)
  const sprite = self.player.visual.classes.current.sprite
  while (movement.elapsed >= 1000 && movement.index < movement.path.length) {
    const previous = movement.path[movement.index - 1]
    const next = movement.path[movement.index]
    self.map.moveEntity(self.player, previous, next)
    self.player.base.location.set([next.x, next.y])
    movement.index++
    movement.elapsed -= 1000
  }
  if (movement.index >= movement.path.length) {
    const last = movement.path.length - 1
    sprite.stage = String(
      Location.velocityToDirection(Location.calculateVelocity(movement.path[last - 1], movement.path[last])),
    )
    sprite.setPosition(self.player.base.location.x * 40, self.player.base.location.y * 40)
    self.movement = null
    const visual = self.player.visual.classes.current
    visual.animation = 'Stand'
    sprite.change(visual).then(
      () => movement.resolve({ path: movement.path.map((p: Location) => Location.transformToRaw(p)) }),
      error => {
        movement.reject(error)
        self.onRuntimeError(error)
      },
    )
    return
  }
  const previous = movement.path[movement.index - 1]
  const next = movement.path[movement.index]
  const fraction = movement.elapsed / 1000
  sprite.stage = String(Location.velocityToDirection(Location.calculateVelocity(previous, next)))
  sprite.setFrame(sprite.frame)
  sprite.setPosition(
    (previous.x + (next.x - previous.x) * fraction) * 40,
    (previous.y + (next.y - previous.y) * fraction) * 40,
  )
}

export async function ensureStreamedMoveDestination(self: ClientEngine, rawDest: number[]): Promise<void> {
  if (!Array.isArray(rawDest) || rawDest.length !== 2) return
  const [tx, ty] = rawDest
  if (typeof tx !== 'number' || typeof ty !== 'number' || !Number.isFinite(tx) || !Number.isFinite(ty)) return
  const streamMap = self.map as unknown as {
    width?: number
    height?: number
    isOverlandStreamed?: () => boolean
    streamToLocation?: (loc: Location) => Promise<void>
    ensureLocationLoaded?: (loc: Location) => Promise<void>
    getActiveSectors?: () => { x: number; y: number }[]
  }
  const destLoc = new Location([Math.trunc(tx), Math.trunc(ty)])
  const active = streamMap?.getActiveSectors?.() ?? []
  if (!streamMap?.isOverlandStreamed?.() || typeof streamMap.streamToLocation !== 'function') {
    if (
      ((streamMap?.width ?? 0) > 3 || (streamMap?.height ?? 0) > 3) &&
      typeof streamMap?.ensureLocationLoaded === 'function'
    ) {
      if (!active.some(s => s.x === destLoc.sectorX && s.y === destLoc.sectorY)) {
        await streamMap.ensureLocationLoaded(destLoc).catch(() => {})
        if (self.scene && typeof self.scene.addMap === 'function') {
          await self.scene.addMap(self.map).catch(() => {})
        }
        const authAny = self.authority as unknown as {
          command?: (actorId: string, type: string, payload: Record<string, unknown>) => Promise<unknown>
        }
        if (typeof authAny?.command === 'function' && self.player?.id) {
          await authAny.command(self.player.id, 'stream-sector', { x: destLoc.x, y: destLoc.y }).catch(() => {})
        }
      }
    }
    return
  }
  if (active.some(s => s.x === destLoc.sectorX && s.y === destLoc.sectorY)) return
  const ox = Math.round(self.player?.base?.location?.x ?? destLoc.x)
  const oy = Math.round(self.player?.base?.location?.y ?? destLoc.y)
  const dist = Math.hypot(destLoc.x - ox, destLoc.y - oy)
  if (dist > 128) {
    // Long-distance overland jump: stream directly to destination instead of
    // hydrating 8 intermediate unvisited wilderness sector grids.
    await streamMap.streamToLocation(destLoc).catch(() => {})
    if (self.scene && typeof self.scene.addMap === 'function') {
      await self.scene.addMap(self.map).catch(() => {})
    }
  } else {
    const steps = Math.min(2, Math.max(1, Math.ceil(dist / 48)))
    for (let i = 1; i <= steps; i++) {
      const sx = Math.round(ox + ((destLoc.x - ox) * i) / steps)
      const sy = Math.round(oy + ((destLoc.y - oy) * i) / steps)
      await streamMap.streamToLocation(new Location([sx, sy])).catch(() => {})
      if (self.scene && typeof self.scene.addMap === 'function') {
        await self.scene.addMap(self.map).catch(() => {})
      }
    }
  }
  const authAny = self.authority as unknown as {
    command?: (actorId: string, type: string, payload: Record<string, unknown>) => Promise<unknown>
  }
  if (typeof authAny?.command === 'function' && self.player?.id) {
    await authAny.command(self.player.id, 'stream-sector', { x: destLoc.x, y: destLoc.y }).catch(() => {})
  }
}

function shouldStreamMoveDestination(self: ClientEngine, rawDest: readonly number[]): boolean {
  const [tx, ty] = rawDest
  if (typeof tx !== 'number' || typeof ty !== 'number') return false
  const streamMap = self.map as unknown as {
    width?: number
    height?: number
    isOverlandStreamed?: () => boolean
    streamToLocation?: (loc: Location) => Promise<void>
    ensureLocationLoaded?: (loc: Location) => Promise<void>
    getActiveSectors?: () => { x: number; y: number }[]
  }
  const destLoc = new Location([Math.trunc(tx), Math.trunc(ty)])
  const active = streamMap?.getActiveSectors?.() ?? []
  if (!streamMap?.isOverlandStreamed?.() || typeof streamMap.streamToLocation !== 'function') {
    return (
      ((streamMap?.width ?? 0) > 3 || (streamMap?.height ?? 0) > 3) &&
      typeof streamMap?.ensureLocationLoaded === 'function' &&
      !active.some(s => s.x === destLoc.sectorX && s.y === destLoc.sectorY)
    )
  }
  return !active.some(s => s.x === destLoc.sectorX && s.y === destLoc.sectorY)
}

function canInterruptActiveClientAction(self: ClientEngine): {
  readonly canInterruptMove: boolean
  readonly canInterruptCombatWindup: boolean
} {
  const actor = self.authorityState?.actors?.find(row => row.id === self.player?.id)
  const hasSourcePose = Boolean(actor?.sourcePose)
  if (hasSourcePose) {
    return { canInterruptMove: false, canInterruptCombatWindup: false }
  }
  const combatSnap = self.authorityState?.combat
  const combatOwn = combatSnap?.actors.find(row => row.id === self.player?.id)
  const windupCancellable = Boolean(
    combatOwn?.action && !combatOwn.action.resolved && combatSnap && combatSnap.clockMs < combatOwn.action.impactAtMs,
  )
  return {
    canInterruptMove: true,
    canInterruptCombatWindup: windupCancellable,
  }
}

export function settleSupersededClientMovement(
  self: ClientEngine,
  superseded: PendingMovement | null | undefined,
): void {
  if (!superseded || self.movement !== superseded) return
  self.movement = null
  if (superseded.type === 'use') {
    superseded.reject(
      Object.assign(new Error('Interaction approach was superseded by a newer player action'), {
        code: 'MOVEMENT_SUPERSEDED',
      }),
    )
  } else {
    superseded.resolve({ path: superseded.path as [number, number][], commandId: superseded.commandId })
  }
}

function enqueuePendingRetarget(
  self: ClientEngine,
  destination: Location | number[],
): Promise<MovementCompletion> {
  return new Promise<MovementCompletion>((resolve, reject) => {
    if (self.pendingRetargetQueue) {
      self.pendingRetargetQueue.destination = destination
      self.pendingRetargetQueue.waiters.push({ resolve, reject })
    } else {
      self.pendingRetargetQueue = { destination, waiters: [{ resolve, reject }] }
    }
  })
}

export function drainPendingRetarget(self: ClientEngine): void {
  if (!self.pendingRetargetQueue) return
  const { destination, waiters } = self.pendingRetargetQueue
  self.pendingRetargetQueue = null
  if (self.stopped || !self.ready) {
    const stopError = new Error('Client stopped during movement')
    for (const waiter of waiters) waiter.reject(stopError)
    return
  }
  void self.retargetAuthoritativePlayerMove(destination).then(
    result => {
      for (const waiter of waiters) waiter.resolve(result)
    },
    error => {
      for (const waiter of waiters) waiter.reject(error)
    },
  )
}

export async function moveAuthoritativePlayer(
  self: ClientEngine,
  destination: Location | number[],
): Promise<MovementCompletion> {
  const { canInterruptMove, canInterruptCombatWindup } = canInterruptActiveClientAction(self)
  if (canInterruptMove && !self.mapLoading && !self.mapActivationPending && self.travelRequest) {
    self.travelRequest = undefined
  }
  const movingActor = self.authorityState?.actors?.find(actor => actor.id === self.player?.id)
  if (canInterruptMove && (self.preparingMovement || self.movement || isActorMoving(movingActor))) {
    return retargetAuthoritativePlayerMove(self, destination)
  }
  self.assertAuthorityCommandReady({
    allowCombatAction: canInterruptCombatWindup,
    allowCombatApproach: canInterruptMove,
  })
  self.invalidateConversation()
  self.clearContainerInspection()
  self.preparingMovement = true
  const rawDest = Location.transformToRaw(destination)
  let movementRequestId: number | undefined
  let pendingCompletion: Promise<MovementCompletion> | undefined
  try {
    if (shouldStreamMoveDestination(self, rawDest)) {
      await self.ensureStreamedMoveDestination(rawDest)
      if (!self.ready || self.stopped) throw new Error('Client stopped during movement request')
      if (self.pendingRetargetQueue) {
        return await enqueuePendingRetarget(self, self.pendingRetargetQueue.destination)
      }
    }
    const mapEpoch = self.activeMapEpoch,
      runRequested = self.movementModeState.modes ? self.preferredMovementMode === 'run' : undefined
    movementRequestId = self.authority.nextId
    self.authorityMovementRequestId = movementRequestId
    self.combatSession?.invalidateForMovement()
    const result =
      runRequested === undefined
        ? await self.authority.move(self.player.id, rawDest)
        : await self.authority.move(self.player.id, rawDest, runRequested)
    if (!self.ready || self.stopped) throw new Error('Client stopped during movement request')
    if (mapEpoch !== self.authorityState?.mapEpoch) {
      await self.mapVisualReady
      const completed = self.authorityState.actors.find(row => row.id === self.player.id)?.lastCommand
      if (self.stopped || completed?.id !== result.id || completed.status !== 'completed')
        throw Object.assign(new Error('Movement response belongs to a departed map'), { code: 'STALE_MAP' })
      return { commandId: result.id, path: result.path }
    }
    self.authorityLastPath = result.path
    if (result.status === 'completed') {
      await self.authorityVisualReady
      return { path: result.path, commandId: result.id }
    }
    pendingCompletion = new Promise<MovementCompletion>((resolve, reject) => {
      self.movement = { commandId: result.id, path: result.path, resolve, reject }
      // A delayed acknowledgement can arrive after a completion snapshot.
      self.applyAuthoritySnapshot(self.authority.snapshot!)
    })
  } finally {
    self.preparingMovement = false
    if (movementRequestId !== undefined) {
      self.finishInventoryMovementRequest(movementRequestId)
    }
    drainPendingRetarget(self)
  }
  return pendingCompletion
}

export async function retargetAuthoritativePlayerMove(
  self: ClientEngine,
  destination: Location | number[],
): Promise<MovementCompletion> {
  if (!self.authority) return self.movePlayerTo(destination)
  const { canInterruptMove, canInterruptCombatWindup } = canInterruptActiveClientAction(self)
  if (canInterruptMove && !self.mapLoading && !self.mapActivationPending && self.travelRequest) {
    self.travelRequest = undefined
  }
  if (self.preparingMovement) {
    return enqueuePendingRetarget(self, destination)
  }
  const movingActor = self.authorityState?.actors.find(actor => actor.id === self.player?.id)
  if (!self.movement && !isActorMoving(movingActor)) return self.moveAuthoritativePlayer(destination)
  self.assertAuthorityCommandReady({
    allowMovementRetarget: canInterruptMove,
    allowCombatApproach: canInterruptMove,
    allowCombatAction: canInterruptCombatWindup,
  })
  self.invalidateConversation()
  self.clearContainerInspection()
  const superseded = self.movement
  self.preparingMovement = true
  const rawDest = Location.transformToRaw(destination)
  let movementRequestId: number | undefined
  let pendingCompletion: Promise<MovementCompletion> | undefined
  try {
    if (shouldStreamMoveDestination(self, rawDest)) {
      await self.ensureStreamedMoveDestination(rawDest)
      if (!self.ready || self.stopped) throw new Error('Client stopped during movement request')
      if (self.pendingRetargetQueue) {
        return await enqueuePendingRetarget(self, self.pendingRetargetQueue.destination)
      }
    }
    const mapEpoch = self.activeMapEpoch,
      runRequested = self.movementModeState.modes ? self.preferredMovementMode === 'run' : undefined
    movementRequestId = self.authority.nextId
    self.authorityMovementRequestId = movementRequestId
    self.combatSession?.invalidateForMovement()
    const result =
      runRequested === undefined
        ? await self.authority.move(self.player.id, rawDest)
        : await self.authority.move(self.player.id, rawDest, runRequested)
    if (!self.ready || self.stopped) throw new Error('Client stopped during movement request')
    settleSupersededClientMovement(self, superseded)
    if (mapEpoch !== self.authorityState?.mapEpoch) {
      await self.mapVisualReady
      return { commandId: result.id, path: result.path }
    }
    self.authorityLastPath = result.path
    if (result.status === 'completed') {
      await self.authorityVisualReady
      return { path: result.path, commandId: result.id }
    }
    pendingCompletion = new Promise<MovementCompletion>((resolve, reject) => {
      self.movement = { commandId: result.id, path: result.path, resolve, reject }
      self.applyAuthoritySnapshot(self.authority.snapshot!)
    })
  } finally {
    self.preparingMovement = false
    if (movementRequestId !== undefined) {
      self.finishInventoryMovementRequest(movementRequestId)
    }
    drainPendingRetarget(self)
  }
  return pendingCompletion
}

export function getInteractionTarget(self: ClientEngine, targetId: string): InteractionTarget | undefined {
  const corpse = self.authorityState?.containers?.find(target => target.id === targetId && target.kind === 'corpse')
  if (
    self.scriptObjects?.get(targetId) === true ||
    (corpse
      ? !self.originalNpcLifecycles?.corpseLootTarget(targetId)
      : self.originalNpcLifecycles?.unavailableTarget(targetId))
  )
    return undefined
  const nativeItem = self.nativeItemRoster?.get(targetId),
    nativePickup = self.nativePickupTargets?.target(targetId)
  const manager = self.world?.entityManager
  // The public presentation roster can outlive a retired pooled allocation.
  // An advertised native action additionally requires its captured live lease.
  if (
    nativeItem &&
    (!manager ||
      nativeItem.entity.manager !== manager ||
      manager.entities.get(nativeItem.runtimeId) !== nativeItem.entity ||
      nativeItem.entity.base !== nativeItem.base ||
      nativeItem.entity.visual !== nativeItem.visual ||
      nativeItem.entity.sourcePath !== targetId ||
      (self.authorityState?.nativePickupTargets?.some(target => target.id === targetId) && !nativePickup))
  )
    return undefined
  const identity = nativeItem || self.itemLifecycleRoster?.get(targetId) || self.legacyGroundRoster?.get(targetId)
  const publicItem = identity?.entity,
    base = publicItem?.base
  if (
    publicItem &&
    (!base ||
      base !== identity!.base ||
      typeof base.flags?.hasAny !== 'function' ||
      publicItem.ground !== true ||
      publicItem.scriptOff === true ||
      base.flags.hasAny(['Destroyed', 'Off']))
  )
    return undefined
  return (
    self.authorityState?.doors?.find(target => target.id === targetId) ||
    self.authorityState?.containers?.find(target => target.id === targetId) ||
    self.authorityState?.groundItems?.find(target => target.id === targetId) ||
    nativePickup ||
    self.authorityState?.conversationTargets?.find(target => target.id === targetId) ||
    self.authorityState?.scriptTargets?.find(target => target.id === targetId)
  )
}

export function flushScriptedConversations(self: ClientEngine): void {
  if (
    self.stopped ||
    !self.scriptedConversationReady ||
    !self.ready ||
    !self.player ||
    self.mapLoading ||
    self.mapActivationPending ||
    !self.authorityState
  )
    return
  const snapshot = self.authorityState
  for (const event of self.pendingScriptedConversations.splice(0)) {
    if (
      event.actorId !== self.player.id ||
      event.mapId !== snapshot.mapId ||
      event.mapEpoch !== snapshot.mapEpoch ||
      event.scriptEpoch !== snapshot.scriptEpoch ||
      event.revision < snapshot.mutationRevision
    )
      continue
    if (event.revision > snapshot.revision) throw new Error('Scripted dialogue arrived before its renderer snapshot')
    self.getConversationSession().receiveScripted(event.result, event.revision)
  }
}

export async function conversationWithCompanions(self: ClientEngine, action: Promise<ConversationState | null>) {
  const page = await action
  // The dialogue command is complete. Recruitment may need a private view,
  // but its optional read cannot retain the command lock or reject/retry an
  // already committed reply/Close, including a synchronous fetch-start fault.
  if (!self.stopped && self.ready) {
    try {
      void self
        .getCompanionSession()
        .fetch()
        .catch(() => undefined)
    } catch {
      /* best-effort projection only */
    }
  }
  return page
}

export function captureExamineTarget(self: ClientEngine, targetId: string): (() => boolean) | null {
  if (!self.examineReadReady() || !self.map) return null
  const manager = self.world.entityManager,
    map = self.map,
    isPlayer = targetId === self.player.id
  const matches = isPlayer
    ? [self.player]
    : [...manager.entities.values()].filter(entity => entity.map === map && entity.sourcePath === targetId)
  if (matches.length !== 1) return null
  const entity = matches[0]!,
    sourcePath = entity.sourcePath
  if (entity.manager !== manager || manager.entities.get(entity.id) !== entity) return null
  const lease = manager.captureEntityAllocation(entity),
    target = new WeakRef(entity)
  const current = () => {
    const object = target.deref()
    return (
      lease.isCurrent() &&
      !!object &&
      self.map === map &&
      object.map === map &&
      object.sourcePath === sourcePath &&
      (!isPlayer || object === self.player) &&
      !object.base.flags.hasAny(['Destroyed', 'DontDraw', 'Inventory']) &&
      !(object.scriptOff ?? object.base.flags.has('Off')) &&
      (!(object.item || object.authoritativeItem) || object.ground === true)
    )
  }
  return current() ? current : null
}

export function townmapReadReady(self: ClientEngine): boolean {
  return !!(
    self.authority &&
    self.ready &&
    !self.stopped &&
    self.player &&
    self.authorityState &&
    !self.authorityState.creationRequired &&
    !self.creationSession?.busy &&
    !self.mapLoading &&
    !self.mapActivationPending &&
    !self.checkpointRequest &&
    !self.checkpointPending &&
    !self.authorityState.checkpoint?.busy
  )
}

export function captureSchematicContext(self: ClientEngine): () => boolean {
  const world = self.world,
    player = self.player,
    map = self.map,
    generation = self.mapGeneration,
    lease = world.entityManager.captureEntityAllocation(player)
  return () =>
    !self.stopped &&
    self.ready &&
    !self.mapLoading &&
    !self.mapActivationPending &&
    self.world === world &&
    self.player === player &&
    self.map === map &&
    self.mapGeneration === generation &&
    lease.isCurrent()
}

export function publishTravel(self: ClientEngine, status: TravelState['status'] = 'ready', message?: string): void {
  const snapshot = self.authorityState
  if (self.stopped || !snapshot?.travel || snapshot.mapEpoch === undefined) return
  self.travelState = {
    ...structuredClone(snapshot.travel),
    mapId: snapshot.mapId,
    mapEpoch: snapshot.mapEpoch,
    status,
    message:
      message ||
      (status === 'loading'
        ? `Loading ${snapshot.mapId}…`
        : status === 'pending'
          ? 'Approaching the exit…'
          : `Exploring ${snapshot.mapId}.`),
  }
  self.events.emit('World:TravelUpdated', self.travelState)
}

export async function travelToExit(
  self: ClientEngine,
  targetId: string,
): Promise<{ commandId: number; mapId: string; mapEpoch: number }> {
  const { canInterruptMove, canInterruptCombatWindup } = canInterruptActiveClientAction(self)
  if (canInterruptMove && !self.mapLoading && !self.mapActivationPending && self.travelRequest) {
    self.travelRequest = undefined
  }
  self.assertAuthorityCommandReady({
    allowMovementRetarget: canInterruptMove,
    allowCombatApproach: canInterruptMove,
    allowCombatAction: canInterruptCombatWindup,
  })
  if (!self.authorityState.travel?.targets.some(target => target.id === targetId))
    throw Object.assign(new Error('Choose an advertised exit'), { code: 'UNKNOWN_EXIT' })
  const superseded = self.movement
  const request = { commandId: self.authority.nextId },
    revision = self.authorityState.revision
  self.travelRequest = request
  self.invalidateConversation()
  self.clearContainerInspection()
  self.combatSession?.invalidateForMovement()
  self.publishTravel('pending')
  try {
    const accepted = await self.authority.travel(self.player.id, targetId, revision)
    if (self.stopped || self.travelRequest !== request || !['accepted', 'completed'].includes(accepted.status))
      throw new Error('Travel request was superseded')
    if (canInterruptMove) settleSupersededClientMovement(self, superseded)
    const deadline = performance.now() + 30000
    while (!self.stopped && self.travelRequest === request) {
      await self.mapVisualReady
      const command = self.authorityState.actors.find(actor => actor.id === self.player.id)?.lastCommand
      if (command?.id === accepted.id && command.type === 'travel') {
        if (command.status === 'interrupted')
          throw Object.assign(new Error(command.message || 'Travel was interrupted'), { code: command.code })
        if (command.status === 'completed')
          return { commandId: accepted.id, mapId: self.map.id, mapEpoch: self.authorityState.mapEpoch! }
      }
      if (performance.now() >= deadline) throw new Error('Travel completion did not arrive')
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    throw new Error('Travel request was superseded')
  } catch (error) {
    if (!self.stopped && self.travelRequest === request) self.publishTravel('rejected', errorMessage(error))
    throw error
  } finally {
    if (self.travelRequest === request) {
      self.travelRequest = undefined
      if (!self.stopped && self.travelState?.status !== 'rejected') self.publishTravel()
    }
  }
}

export function activateAuthorityMap(self: ClientEngine): void {
  if (self.mapActivationPending) return
  if (self.pendingMapSnapshot) self.preparePositionMapChange(self.pendingMapSnapshot)
  self.mapActivationPending = true
  const generation = ++self.mapGeneration
  self.mapVisualReady = (async () => {
    while (self.pendingMapSnapshot) {
      const requested = self.pendingMapSnapshot
      try {
        self.preparePositionMapChange(requested)
        self.positionStageReady = false
        if (requested.positionPresentation) {
          const prepared = self.prepareAuthorityNpcProjection(requested)
          self.commitAuthorityWorldProjection(prepared)
          self.authorityState = requested
          self.authorityReceivedAt = performance.now()
        }
        self.mapLoading = true
        self.resetMapProjections()
        self.reconcileNativeItemSprites()
        self.reconcileNativeContainerSprites()
        self.reconcileNativeBloodSprites()
        self.publishTravel('loading')
        self.disposeObjectLights()
        self.disposeScriptEyeCandy(false)
        self.disposeSpellEyeCandy(false)
        self.scene.retireMap(self.map, self.player)
        const actor = requested.actors.find(row => row.id === self.player.id)
        if (
          !actor ||
          !Array.isArray(actor.location) ||
          actor.location.length !== 2 ||
          !actor.location.every(Number.isSafeInteger)
        )
          throw new Error('Invalid map landing actor')
        self.deferMapAttachment = true
        let map: ClientMap
        const mapLoad = rendererProfile.startElapsed()
        try {
          map = (await self.world.loadMap(requested.mapId, new Location(actor.location))) as ClientMap
        } finally {
          rendererProfile.endElapsed(mapLoad, 'travel', 'Load map')
          self.deferMapAttachment = false
        }
        if (self.stopped || generation !== self.mapGeneration) return
        if (
          self.pendingMapSnapshot.mapEpoch !== requested.mapEpoch ||
          self.pendingMapSnapshot.mapId !== requested.mapId ||
          (requested.positionPresentation &&
            self.pendingMapSnapshot.positionPresentation?.positionEpoch !==
              requested.positionPresentation.positionEpoch)
        )
          continue
        self.map = map
        self.activeMapEpoch = requested.mapEpoch
        self.world.placeEntity(self.player, map, new Location(actor.location))
        const mapActivation = rendererProfile.startElapsed()
        try {
          await self.trackGeneratedWorldLoad(self.scene.addMap(map))
        } finally {
          rendererProfile.endElapsed(mapActivation, 'travel', 'Activate map')
        }
        if (self.stopped || generation !== self.mapGeneration) return
        self.reconcileManagedNpcSprites()
        self.reconcileItemLifecycleSprites()
        self.reconcileNativeItemSprites(undefined, true)
        self.reconcileNativeContainerSprites(undefined, true)
        self.reconcileNativeBloodSprites(undefined, true)
        await self.scene.addEntity(self.player, map.objectGroup)
        if (self.stopped || generation !== self.mapGeneration) return
        const latest = self.pendingMapSnapshot
        if (
          latest.mapEpoch !== requested.mapEpoch ||
          latest.mapId !== requested.mapId ||
          (requested.positionPresentation &&
            latest.positionPresentation?.positionEpoch !== requested.positionPresentation.positionEpoch)
        )
          continue
        self.positionTransitionFinishing = !!requested.positionPresentation
        self.pendingMapSnapshot = undefined
        self.mapLoading = false
        self.applyCurrentAuthoritySnapshot(latest)
        await Promise.all([
          self.authorityVisualReady,
          self.groundVisualReady,
          self.npcVisualReady,
          self.scriptVisualReady,
          self.nativeItemVisualReady,
          self.nativeContainerVisualReady,
          self.nativeBloodVisualReady,
          self.objectLightVisualReady,
        ])
        if (self.stopped || generation !== self.mapGeneration) return
        if (self.pendingMapSnapshot) continue
        self.scene.sortGroup(map.objectGroup)
        self.scene.setCameraLocation(self.player.base.location)
        if (!self.authorityState.creationRequired && isOwnerAuthority(self)) {
          await self.refreshInventory({ allowMapActivation: true })
          if (self.stopped || generation !== self.mapGeneration) return
          if (self.pendingMapSnapshot) continue
          await self.getConversationSession().fetchJournal()
          if (self.pendingMapSnapshot) continue
          await self.getCompanionSession().fetch()
          if (self.pendingMapSnapshot) continue
          try {
            await self.getCombatSession().fetch()
          } catch (error) {
            // A final approach snapshot can retire this private read while the
            // destination map settles. CombatSession refreshes the current view.
            if (!isRecord(error) || error.code !== 'COMBAT_SUPERSEDED') throw error
          }
        }
        if (self.stopped || generation !== self.mapGeneration) return
        if (requested.positionPresentation) {
          const head = self.positionMapSnapshots?.[0]
          if (
            !head ||
            head.mapId !== requested.mapId ||
            head.mapEpoch !== requested.mapEpoch ||
            head.positionPresentation?.positionEpoch !== requested.positionPresentation.positionEpoch
          ) {
            self.positionTransitionFinishing = false
            self.pendingMapSnapshot = head
            continue
          }
          if (head.revision > self.authorityState.revision) self.applyCurrentAuthoritySnapshot(head)
          self.positionStageReady = true
          self.completePositionRendererContext(head)
          self.positionMapSnapshots.shift()
          self.pendingMapSnapshot = self.positionMapSnapshots[0]
          self.positionTransitionFinishing = false
        }
      } catch (error) {
        if (self.stopped || generation !== self.mapGeneration) return
        if (
          self.pendingMapSnapshot &&
          (self.pendingMapSnapshot.mapEpoch !== requested.mapEpoch ||
            self.pendingMapSnapshot.mapId !== requested.mapId ||
            (requested.positionPresentation &&
              self.pendingMapSnapshot.positionPresentation?.positionEpoch !==
                requested.positionPresentation.positionEpoch))
        )
          continue
        throw error
      }
    }
    self.mapActivationPending = false
    self.positionStageReady = false
    self.completePositionRendererContext(self.authorityState)
    self.publishTravel(self.travelRequest ? 'pending' : 'ready')
    for (const event of self.mapPresentationQueue.splice(0)) self.receiveScriptPresentation(event)
    self.reconcileCheckpoint()
    self.townmapSession?.resume()
    self.flushScriptedConversations()
  })().catch(error => {
    if (!self.stopped && generation === self.mapGeneration) {
      self.positionStageReady = false
      self.positionTransitionFinishing = false
      self.mapLoading = false
      self.mapActivationPending = false
      self.publishTravel('rejected', `Unable to load the authoritative map: ${errorMessage(error)}`)
      self.onRuntimeError(error)
    }
    throw error
  })
  self.mapVisualReady.catch(() => {})
}

export function resetMapProjections(self: ClientEngine): void {
  self.originalNpcLifecycles?.clear()
  self.originalCorpsePresentation?.clear()
  self.disposeOriginalFloatingSpeech(self.authority?.snapshot ?? self.pendingMapSnapshot ?? self.authorityState)
  if (self.player) delete self.player.authoritativeSourcePose
  self.disposeNativePickupTargets()
  self.schematicSession?.reset()
  self.townmapSession?.reset()
  self.examineSession?.reset()
  self.npcVisualEpoch = (self.npcVisualEpoch || 0) + 1
  self.npcPoses.clear()
  self.npcEntities = new Map()
  self.npcDirections.clear()
  self.npcSpriteLoads.clear()
  self.combatSession?.dispose()
  self.combatSession = undefined
  // The next public projection uses the previous combat epoch to restore
  // terminal body poses and removes life overlays from omitted actors.
  self.authorityCombatIdentity = ''
  self.scriptSpriteLoads.clear()
  self.scriptObjects.clear()
  self.scriptMessage = null
  self.closeNewspaper()
  self.clearWrittenAssets()
  self.companionSession?.invalidate()
  self.conversationSession?.invalidate('You changed maps. Choose a speaker in this area.')
  self.conversationSession?.resetTargets()
  self.merchantSession?.revoke('You changed maps. Talk to a merchant in this area.')
  self.characterSession?.invalidateCombatObservation()
  self.conversationRequest = null
  self.journalRequest = null
  self.characterRequest = null
  self.revokeItemUse('Item Use was superseded by a map transition', 'STALE_MAP')
  self.inventoryRequest = null
  self.transferRequest = null
  self.groundRequest = null
  self.inventoryMovementRetry = undefined
  self.authorityMovementRequestId = undefined
  self.inventoryEpoch = (self.inventoryEpoch || 0) + 1
  self.inventoryState = null
  self.groundState = null
  self.interactionState = null
  self.conversationState = null
  self.merchantState = null
  self.journalState = null
  self.characterState = null
  self.authorityLastPath = null
  if (self.movement) {
    const command = self.authorityState.actors.find(row => row.id === self.player.id)?.lastCommand
    if (!command || command.id !== self.movement.commandId || !['completed', 'interrupted'].includes(command.status)) {
      self.movement.reject(
        Object.assign(new Error('Movement was superseded by a map transition'), { code: 'STALE_MAP' }),
      )
      self.movement = null
      self.preparingMovement = false
    }
  }
  self.authorityDoorSignature = ''
  self.authorityContainerSignature = ''
  self.authorityGroundSignature = ''
  self.authorityVisualSignature = undefined
  self.groundVisualReady = undefined
  self.scriptVisualReady = Promise.resolve()
  self.npcVisualReady = Promise.resolve()
  for (const name of [
    'World:InteractionsUpdated',
    'World:ContainersUpdated',
    'World:GroundItemsUpdated',
    'World:ConversationTargetsUpdated',
  ])
    self.events.emit(name, [])
  for (const name of [
    'Player:InteractionUpdated',
    'Player:InventoryUpdated',
    'Player:GroundUpdated',
    'Player:ConversationUpdated',
    'Player:MerchantUpdated',
    'Player:JournalUpdated',
    'Player:CharacterUpdated',
    'Player:CombatUpdated',
    'Player:ScriptMessage',
  ])
    self.events.emit(name, null)
}

export function refreshInspectedInventoryControls(self: ClientEngine, snapshot: AuthoritySnapshot) {
  if (self.interactionState?.inspected) {
    const canTake =
      self.inventoryState?.known === true &&
      self.inventoryState.status === 'ready' &&
      isCurrentRevision(snapshot, self.interactionState.revision)
    const canPut = canTake && self.interactionState.kind !== 'corpse'
    if (self.interactionState.canTake !== canTake || self.interactionState.canPut !== canPut) {
      self.interactionState = { ...self.interactionState, canTake, canPut }
      self.events.emit('Player:InteractionUpdated', self.interactionState)
    }
  }
}

export function setInteractionState(
  self: ClientEngine,
  targetId: string,
  status: string,
  message: string,
  result: ResponsePayload | null = null,
  items: PrivateItem[] | null = null,
  revision: number | null = null,
) {
  if (self.stopped) return
  const target = self.getInteractionTarget(targetId)
  const current =
    self.inventoryState?.known === true &&
    self.inventoryState.status === 'ready' &&
    isCurrentRevision(self.authorityState, revision)
  self.interactionState = {
    targetId,
    kind: target?.kind || (self.interactionState?.targetId === targetId ? self.interactionState?.kind : null) || 'door',
    label: target?.label || 'Object',
    status,
    message,
    open: typeof result?.open === 'boolean' ? result.open : target?.open,
    locked: target?.locked,
    // Item rows enter presentation only through the requesting owner's
    // private inspection acknowledgement, never a public world snapshot.
    ...(Array.isArray(items)
      ? { inspected: true, items, revision, canTake: current, canPut: current && target?.kind !== 'corpse' }
      : {}),
  }
  self.events.emit('Player:InteractionUpdated', self.interactionState)
}
