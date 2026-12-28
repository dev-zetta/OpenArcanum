import { rendererProfile } from '../../shared/profiler/runtime'
import ClientSoundSchemes from '../ClientSoundSchemes'
import { readSnapshotMovementModes, type MovementMode, type MovementModeState } from '../../shared/MovementModes'
import { AUTHORITY_PROTOCOL_VERSION, type GameplaySnapshot } from '../../shared/AuthorityProtocol'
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

export function applyAuthorityGroundItems(self: ClientEngine, rows: unknown) {
  const items = groundItems(rows)
  const signature = JSON.stringify(items)
  if (signature === self.authorityGroundSignature) return
  if (self.itemLifecycleRoster) {
    for (const item of items) {
      const identity = self.itemLifecycleRoster.get(item.id) || self.legacyGroundRoster?.get(item.id),
        lifecycle = self.authorityState?.itemLifecycle.objects.find(row => row.id === item.id)
      if (
        !identity ||
        identity.entity.base.prototype !== item.prototypeId ||
        identity.entity.base.type !== item.type ||
        (item.mapId !== undefined && item.mapId !== self.map.id) ||
        (lifecycle &&
          (lifecycle.destroyed ||
            lifecycle.mapId !== self.map.id ||
            lifecycle.location[0] !== item.location[0] ||
            lifecycle.location[1] !== item.location[1]))
      )
        throw new Error('Local server ground item disagrees with its lifecycle')
    }
    // Placement and tombstones were already committed atomically with NPCs.
    // An absent public ground row can be held; never infer or reveal an owner.
    self.authorityGroundSignature = signature
    self.publishGroundInteractionTargets()
    self.reconcileItemLifecycleSprites()
    if (!self.itemLifecycleRoster.size && !self.legacyGroundRoster?.size) return
    const map = self.map,
      generation = self.mapGeneration
    self.groundVisualReady = Promise.resolve(self.groundVisualReady).then(async () => {
      for (const { entity } of [
        ...(self.itemLifecycleRoster?.values() || []),
        ...(self.legacyGroundRoster?.values() || []),
      ]) {
        if (self.stopped || generation !== self.mapGeneration) return
        if (
          entity.ground &&
          entity.map === map &&
          !entity.base.flags.has('Destroyed') &&
          entity.visual?.classes.current?.sprite?.iso.parent !== map.objectGroup
        ) {
          await self.scene.addEntity(entity, map.objectGroup)
        }
        self.reconcileItemLifecycleSprites()
      }
      if (!self.stopped && generation === self.mapGeneration) self.scene.sortGroup(map.objectGroup)
    })
    self.groundVisualReady.catch(error => {
      if (!self.stopped && generation === self.mapGeneration) self.onRuntimeError(error)
    })
    return
  }
  const entities = new Map(
    [...self.world.entityManager.entities.values()]
      .filter(entity => entity.sourcePath)
      .map(entity => [entity.sourcePath, entity]),
  )
  for (const item of items) {
    const entity = entities.get(item.id)
    if (
      !entity ||
      entity.item?.groundTransferSupported !== true ||
      entity.base.type !== 'Generic' ||
      entity.base.prototype !== item.prototypeId ||
      !entity.base.flags.has('NoBlock') ||
      (self.authorityState?.mapEpoch !== undefined && item.mapId !== self.map.id) ||
      !self.map.getTile(...item.location)
    )
      throw new Error('Local server ground item has no matching authored map object')
  }
  const visible = new Map(items.map(item => [item.id, item]))
  const managed = [...entities.values()].filter(
    entity =>
      entity.item?.groundTransferSupported === true &&
      entity.base.type === 'Generic' &&
      (entity.map === self.map || visible.has(entity.sourcePath)),
  )
  self.groundOrigins ||= new WeakMap()
  for (const entity of managed) {
    if (!entity.groundInitialLocation) entity.groundInitialLocation = Location.transformToRaw(entity.base.location)
    if (!self.groundOrigins.has(entity)) self.groundOrigins.set(entity, entity.map || self.map)
    const row = visible.get(entity.sourcePath)
    const location = row?.location || entity.groundInitialLocation
    const next = new Location(location)
    const targetMap = row ? self.map : self.groundOrigins.get(entity)!
    if (entity.map !== targetMap) self.world.placeEntity(entity, targetMap, next)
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
  self.authorityGroundSignature = signature
  self.publishGroundInteractionTargets()
  if (!managed.length) return
  // Keep loaded artwork for later drops. Recheck the latest committed state
  // after an asynchronous first load so an older drop cannot revive a pickup.
  const map = self.map,
    generation = self.mapGeneration
  self.groundVisualReady = Promise.resolve(self.groundVisualReady).then(async () => {
    if (self.stopped || generation !== self.mapGeneration) return
    for (const entity of managed) {
      if (
        entity.ground &&
        entity.map === map &&
        entity.visual?.classes?.current?.sprite?.iso.parent !== map.objectGroup
      ) {
        await self.scene.addEntity(entity, map.objectGroup)
      }
      if (self.stopped || generation !== self.mapGeneration) return
      const sprite = entity.visual?.classes?.current?.sprite
      if (sprite) {
        sprite.iso.visible = entity.ground === true
        if (!entity.ground) sprite.iso.removeFromParent()
        sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
      }
    }
    self.scene.sortGroup(map.objectGroup)
  })
  self.groundVisualReady.catch(error => {
    if (generation === self.mapGeneration) self.onRuntimeError(error)
  })
}

export function disposeClientScripts(self: ClientEngine): void {
  const runtime = self.scriptRuntime
  const loader = self.scriptLoader
  self.scriptRuntime = undefined
  self.scriptLoader = undefined
  self.scriptPacket = undefined
  self.scriptPrograms = []
  self.scriptHostMode = false
  runtime?.dispose()
  loader?.dispose()
}

export function initializeClientScripts(self: ClientEngine): void {
  self.disposeClientScripts()
  const epoch = self.scriptEpoch
  const emitPresentation = (effect: ScriptPresentation) => {
    const packet = self.scriptPacket
    if (self.stopped || !packet || epoch !== self.scriptEpoch) return
    if (effect.type !== 'message') throw Error('Client scripts cannot emit authoritative sound requests')
    self.scriptMessage = {
      text: effect.text,
      epoch: packet.epoch,
      sequence: packet.sequence,
      ...(effect.targetId ? { targetId: effect.targetId } : {}),
    }
    self.events.emit('Player:ScriptMessage', self.scriptMessage)
  }
  const hostBridge = getDesktopClientScriptBridge()
  if (hostBridge) {
    const sessionEpoch = epoch ?? 0
    const initialized = hostBridge.initSession(sessionEpoch)
    if (!initialized.ok) {
      const failure = new Error(initialized.message) as Error & { code?: string }
      if (initialized.code) failure.code = initialized.code
      throw failure
    }
    let cachedState = initialized.state
    self.scriptHostMode = true
    self.scriptRuntime = {
      snapshot: () => structuredClone(cachedState) as ReturnType<ClientScriptEngine['snapshot']>,
      dispose: () => {
        cachedState = {}
        hostBridge.dispose()
      },
      run: (_scriptId, _entryLine, event) => {
        const reply = hostBridge.dispatch(sessionEpoch, event ?? {})
        if (!reply.ok) throw new Error(reply.message)
        cachedState = reply.state
        for (const effect of reply.effects) emitPresentation(effect)
      },
    }
    return
  }
  const programs: ClientScriptDefinition[] = []
  if (typeof self.options.scriptManifestPath === 'string') {
    try {
      const loader = new NodeScriptLoader(self.options.scriptManifestPath, { realm: 'client' })
      self.scriptLoader = loader
      for (const entry of loader.manifest.scripts.filter(entry => entry.realm === 'client')) {
        const definition = loader.resolve(entry.id, 'client')
        if (!definition || definition.realm !== 'client')
          throw new Error('Client presentation module has an invalid realm')
        programs.push(definition)
      }
    } catch (error) {
      self.scriptLoader?.dispose()
      self.scriptLoader = undefined
      if (errorCode(error) !== 'ENOENT' || self.options.moduleId === 'inventory-workshop') throw error
    }
  }
  self.scriptPrograms = programs.length ? programs : [defaultPresentation]
  self.scriptRuntime = new ClientScriptEngine({ scripts: self.scriptPrograms, emitPresentation })
}

export function receiveScriptPresentation(self: ClientEngine, event: AuthorityPresentation): void {
  if (!self.stopped && (self.mapLoading || self.mapActivationPending)) {
    if (event.epoch !== self.authorityState?.scriptEpoch) return
    if (self.mapPresentationQueue.length >= 64) throw new Error('Too many presentation events during map loading')
    self.mapPresentationQueue.push(event)
    return
  }
  if (self.stopped || event.epoch !== self.scriptEpoch) return
  if (event.type === 'written') {
    const packet = readAuthorityPresentation(event)
    if (packet.type !== 'written') throw Error('Written presentation type changed')
    const world = self.world,
      player = self.player,
      map = self.map,
      authority = self.authority,
      state = self.authorityState,
      generation = self.readingGeneration ?? 0
    if (
      !world ||
      !player ||
      !map ||
      !state ||
      packet.mapId !== state.mapId ||
      packet.mapEpoch !== (state.mapEpoch ?? 1) ||
      packet.revision > state.revision
    )
      return
    if (packet.targetId !== player.id) throw Error('Written presentation belongs to another player')
    const context = {
      world,
      player,
      map,
      allocation: world.entityManager.captureEntityAllocation(player),
      mapGeneration: self.mapGeneration,
    }
    const current = () =>
      !self.stopped &&
      self.authority === authority &&
      self.world === world &&
      self.player === player &&
      self.map === map &&
      self.mapGeneration === context.mapGeneration &&
      context.allocation.isCurrent() &&
      (self.readingGeneration ?? 0) === generation &&
      self.scriptEpoch === packet.epoch &&
      self.authorityState?.scriptEpoch === packet.epoch &&
      self.authorityState.mapId === packet.mapId &&
      (self.authorityState.mapEpoch ?? 1) === packet.mapEpoch
    const pending = self.queueReadingAction(async () => {
      if (!current()) return
      const assets = await self.loadWrittenAssets()
      if (!current()) return
      if (assets.identity !== packet.assetsIdentity) throw Error('Written art differs from the authoritative content')
      const pages = prepareWrittenPages(assets, packet.document),
        spread = pages.spread(0),
        src = writtenBitmapUrl(spread.bitmap)
      if (!current()) return
      if (self.newspaperReading || self.writtenReading) {
        self.closeNewspaper()
        self.closeWritten()
        return
      }
      self.writtenSession = { pages, context }
      self.writtenReading = Object.freeze({
        itemId: null,
        document: packet.document,
        page: 0,
        pages: pages.count,
        src,
        text: spread.text,
        scriptEpoch: packet.epoch,
        mapId: packet.mapId,
        mapEpoch: packet.mapEpoch,
      })
      self.events.emit('Player:WrittenUpdated', self.writtenReading)
    })
    self.writtenVisualReady = pending
    void pending.catch(error => {
      if (current()) self.events.emit('Game:Error', error instanceof Error ? error : new Error(String(error)))
    })
    return
  }
  if (!self.scriptRuntime) self.initializeClientScripts()
  self.scriptPacket = event
  try {
    if (self.scriptHostMode) self.scriptRuntime!.run('host', 0, { ...event })
    else for (const program of self.scriptPrograms) self.scriptRuntime!.run(program.id, 0, { ...event })
  } finally {
    self.scriptPacket = undefined
  }
}

export function applyScriptObjects(self: ClientEngine, rows: ScriptObjectState[]): void {
  const map = self.map,
    generation = self.mapGeneration
  const states = new Map(rows.map(row => [row.id, row.off]))
  const entities = [...self.world.entityManager.entities.values()].filter(
    entity => entity.map === self.map && entity.base.type === 'Npc',
  )
  for (const id of states.keys()) {
    if (entities.filter(entity => entity.sourcePath === id).length !== 1)
      throw new Error('Unknown authoritative script object')
  }
  self.scriptObjects = states
  const loading: Promise<unknown>[] = []
  for (const entity of entities) {
    if (states.has(entity.sourcePath)) entity.scriptOff = states.get(entity.sourcePath)!
    else if (!self.generatedNpcRoster?.has(entity.sourcePath)) delete entity.scriptOff
    const off = entity.scriptOff ?? entity.base.flags.has('Off')
    const sprites = new Set(
      Object.values(entity.visual?.classes || {})
        .map(value => value.sprite)
        .filter((value): value is Sprite => !!value),
    )
    if (!off && !sprites.size && entity.visual) {
      self.scriptSpriteLoads ||= new Map()
      let pending = self.scriptSpriteLoads.get(entity)
      if (!pending) {
        const component = entity.visual
        const generated = self.generatedNpcRoster?.get(entity.sourcePath)?.entity === entity
        const task = self.scene
          .addEntity(entity, map.objectGroup)
          .then(() => {
            if (self.stopped) {
              if (generated) self.hideGeneratedNpcVisual(component)
              return
            }
            self.reconcileManagedNpcSprites(entity)
            if (!self.stopped && generation === self.mapGeneration && entity.map === self.map)
              self.updateScriptObjectVisibility(entity)
          })
          .finally(() => {
            if (self.scriptSpriteLoads.get(entity) === task) self.scriptSpriteLoads.delete(entity)
          })
        pending = task
        self.scriptSpriteLoads.set(entity, task)
        self.trackGeneratedNpcLoad(entity, task)
      }
      loading.push(pending)
    } else self.updateScriptObjectVisibility(entity)
    if (off && self.interactionState?.targetId === entity.sourcePath) {
      self.interactionState = null
      self.events.emit('Player:InteractionUpdated', null)
    }
    if (off && self.conversationState?.targetId === entity.sourcePath) self.invalidateConversation()
  }
  self.scriptVisualReady = Promise.all(loading)
  self.scriptVisualReady.catch(error => {
    if (generation === self.mapGeneration) self.onRuntimeError(error)
  })
}

export function updateScriptObjectVisibility(self: ClientEngine, entity: Entity): void {
  const off = entity.scriptOff ?? entity.base.flags.has('Off')
  self.scriptSpriteState ||= new WeakMap()
  for (const sprite of new Set(Object.values(entity.visual?.classes || {}).map(value => value.sprite))) {
    if (!sprite) continue
    const iso = sprite.iso
    const previous = self.scriptSpriteState.get(iso)
    if (off) {
      if (!previous)
        self.scriptSpriteState.set(iso, {
          visible: iso.visible,
          renderable: iso.renderable,
          eventMode: iso.eventMode,
        })
      iso.visible = false
      iso.renderable = false
      iso.eventMode = 'none'
    } else if (previous) {
      iso.renderable = previous.renderable
      iso.eventMode = previous.eventMode
      iso.visible = self.scene.roofLayer
        ? self.scene.roofLayer.isInteriorVisible(entity.base.location, true)
        : previous.visible
      self.scriptSpriteState.delete(iso)
    }
  }
  self.guiManager?.setEntityVisibility?.(entity, !off)
}

export function verifiedMultiplayerRemoteActorIds(
  self: ClientEngine,
  snapshot: AuthoritySnapshot,
): ReadonlySet<string> {
  if (!Array.isArray(snapshot.players) || snapshot.players.length === 0) return new Set()
  const ownId = self.player?.id ?? self.authority?.actorId
  const actorCounts = new Map<string, number>()
  for (const actor of snapshot.actors) actorCounts.set(actor.id, (actorCounts.get(actor.id) ?? 0) + 1)
  const remote = new Set<string>()
  for (const p of snapshot.players) {
    if (!p.connected || (p.role !== 'owner' && p.role !== 'player')) continue
    if (ownId !== undefined && p.actorId === ownId) continue
    if (actorCounts.get(p.actorId) === 1) remote.add(p.actorId)
  }
  return remote
}

export function prepareNpcWorld(self: ClientEngine, snapshot: AuthoritySnapshot, map: GameMap): NpcWorldCandidate {
  const worldMaps = self.world.maps || new Map([[map.id, map]])
  const terrain = readCritterTerrainSnapshot(snapshot.critterTerrain, publishedCritterTerrainIds(snapshot))
  const wading = new Map(terrain.objects.map(row => [row.id, row.wading]))
  const managed = prepareManagedNpcPlacements(
    readManagedNpcSnapshot(snapshot.managedNpcs),
    self.world.entityManager.entities.values(),
    worldMaps,
    self.managedNpcRoster,
  )
  const declaration = readGeneratedNpcSnapshot(snapshot.generatedNpcs)
  if (declaration.objects.some(row => managed.roster.has(row.id)))
    throw new Error('Generated NPC also appeared in the static roster')
  if (!self.generatedNpcTemplates) {
    if (declaration.templates.length) throw new Error('Generated NPC templates have not been verified')
    self.generatedNpcTemplates = emptyGeneratedNpcTemplates()
    self.generatedNpcTemplateSignature = '[]'
  }
  if (JSON.stringify(declaration.templates) !== self.generatedNpcTemplateSignature)
    throw new Error('Generated NPC template declarations changed')
  const nativeDeclaration = readNativeItemSnapshot(snapshot.nativeItems)
  readNativePickupTargets(snapshot.nativePickupTargets, nativeDeclaration, snapshot.mapId, snapshot.mapEpoch)
  if (
    nativeDeclaration.objects.some(
      row => managed.roster.has(row.id) || declaration.objects.some(npc => npc.id === row.id),
    )
  ) {
    throw new Error('Native item also appeared in an NPC roster')
  }
  if (!self.nativeItemTemplates) {
    if (nativeDeclaration.templates.length) throw new Error('Native item templates have not been verified')
    self.nativeItemTemplates = emptyNativeItemTemplates()
    self.nativeItemTemplateSignature = '[]'
  }
  if (nativeItemCatalogSignature(nativeDeclaration.templates) !== self.nativeItemTemplateSignature)
    throw new Error('Native item template declarations changed')
  const containerDeclaration = readNativeContainerSnapshot(snapshot.nativeContainers)
  const npcIds = new Set([...managed.roster.keys(), ...declaration.objects.map(row => row.id)]),
    itemIds = new Set(nativeDeclaration.objects.map(row => row.id))
  if (containerDeclaration.objects.some(row => npcIds.has(row.id) || itemIds.has(row.id)))
    throw new Error('Native Container also appeared in an item or NPC roster')
  if (!self.nativeContainerTemplates) {
    if (containerDeclaration.templates.length) throw new Error('Native Container templates have not been verified')
    self.nativeContainerTemplates = emptyNativeContainerTemplates()
    self.nativeContainerTemplateSignature = '[]'
  }
  if (nativeContainerCatalogSignature(containerDeclaration.templates) !== self.nativeContainerTemplateSignature)
    throw new Error('Native Container template declarations changed')
  const bloodDeclaration = readNativeBloodSnapshot(snapshot.nativeBlood)
  if (
    bloodDeclaration.objects.some(
      row =>
        npcIds.has(row.id) || itemIds.has(row.id) || containerDeclaration.objects.some(other => other.id === row.id),
    )
  )
    throw new Error('Blood also appeared in another authoritative roster')
  if (!self.nativeBloodTemplates) {
    if (bloodDeclaration.templates.length) throw new Error('Blood templates have not been verified')
    self.nativeBloodTemplates = emptyNativeBloodTemplates()
    self.nativeBloodTemplateSignature = '[]'
  }
  if (nativeBloodCatalogSignature(bloodDeclaration.templates) !== self.nativeBloodTemplateSignature)
    throw new Error('Blood template declarations changed')
  const legacyDeclaration = readItemLifecycleSnapshot(snapshot.itemLifecycle),
    legacyGround = groundItems(snapshot.groundItems || [])
  const nativeIds = new Set([
    ...nativeDeclaration.objects.map(row => row.id),
    ...containerDeclaration.objects.map(row => row.id),
    ...bloodDeclaration.objects.map(row => row.id),
  ])
  if (
    legacyDeclaration.objects.some(row => nativeIds.has(row.id)) ||
    legacyGround.some(row => nativeIds.has(row.id))
  ) {
    throw new Error('Native item also appeared in the legacy ground roster')
  }
  const resources = stageNativeItems(
    nativeDeclaration,
    self.world.entityManager,
    worldMaps,
    self.nativeItemTemplates,
    self.nativeItemRoster,
  )
  let containerResources: ReturnType<typeof stageNativeContainers> | undefined
  let bloodResources: ReturnType<typeof stageNativeBlood> | undefined
  let generated: GeneratedNpcProjection | undefined
  try {
    containerResources = stageNativeContainers(
      containerDeclaration,
      self.world.entityManager,
      worldMaps,
      self.nativeContainerTemplates,
      self.nativeContainerRoster,
    )
    bloodResources = stageNativeBlood(
      bloodDeclaration,
      self.world.entityManager,
      worldMaps,
      self.nativeBloodTemplates,
      self.nativeBloodRoster,
    )
    generated = prepareGeneratedNpcs(declaration, self.world.entityManager, worldMaps, self.generatedNpcTemplates, {
      pinned: self.generatedNpcRoster,
      sectorEntities: managed.sectorEntities,
      npcBuckets: managed.npcBuckets,
      wading,
      additionalAllocations: [
        ...resources.allocations,
        ...containerResources.allocations,
        ...bloodResources.allocations,
      ],
    })
    const maps = new Map([...managed.maps, ...generated.maps])
    const objects = [
      ...managed.objects,
      ...declaration.objects.map(({ id, mapId, location }) => ({ id, mapId, location })),
    ]
    const native = resources.prepare(generated.entityRegistry, generated.sectorEntities)
    const containers = containerResources.prepare(generated.entityRegistry, native.sectorEntities, native.typeBuckets)
    const blood = bloodResources.prepare(generated.entityRegistry, containers.sectorEntities, containers.typeBuckets)
    const lifecycle = prepareItemLifecycleProjection(
      legacyDeclaration,
      generated.entityRegistry.values(),
      worldMaps,
      {
        activeMapId: map.id,
        groundItems: legacyGround,
        epoch: snapshot.scriptEpoch,
        previousEpoch: self.authorityState?.scriptEpoch,
        previousObjects: self.authorityState?.itemLifecycle?.objects,
        pinned: self.itemLifecycleRoster,
        legacy: self.legacyGroundRoster,
        sectorEntities: blood.sectorEntities,
        typeBuckets: blood.typeBuckets,
      },
    )
    const actorIds = new Set(snapshot.actors.map(row => row.id))
    const remoteActorIds = self.player ? verifiedMultiplayerRemoteActorIds(self, snapshot) : undefined
    const critterTerrain = prepareCritterTerrain(terrain, self.world.entityManager, generated.entityRegistry, {
      actorIds,
      generatedIds: new Set(declaration.objects.map(row => row.id)),
      deferActors: !self.player,
      remoteActorIds,
    })
    blood.seal()
    containers.seal()
    native.seal()
    // Retain original spatial references too. A late participant can mutate
    // an earlier reference after the candidate has replaced the live field.
    const retirementBuckets = new Set<object>(),
      retirementSectors = new Set<Map<string, Entity>>()
    const captureBucket = (tile: object, type: string) => {
      const descriptor = Object.getOwnPropertyDescriptor(tile, type)
      if (descriptor && Object.hasOwn(descriptor, 'value') && descriptor.value)
        retirementBuckets.add(descriptor.value)
    }
    for (const tile of generated.npcBuckets.keys()) captureBucket(tile, 'Npc')
    for (const [tile, types] of native.typeBuckets) for (const type of types.keys()) captureBucket(tile, type)
    for (const [tile, types] of containers.typeBuckets) for (const type of types.keys()) captureBucket(tile, type)
    for (const [tile, types] of blood.typeBuckets) for (const type of types.keys()) captureBucket(tile, type)
    for (const sector of new Set([
      ...generated.sectorEntities.keys(),
      ...native.sectorEntities.keys(),
      ...containers.sectorEntities.keys(),
      ...blood.sectorEntities.keys(),
    ]))
      retirementSectors.add(sector.entities)
    const retirementSpatial = Object.freeze({
      buckets: Object.freeze([...retirementBuckets]),
      sectors: Object.freeze([...retirementSectors]),
    })
    return {
      managed,
      generated,
      native,
      containers,
      blood,
      lifecycle,
      terrain: critterTerrain,
      entityRegistry: generated.entityRegistry,
      maps,
      objects,
      retirementSpatial,
    }
  } catch (error) {
    generated?.discard()
    bloodResources?.discard()
    containerResources?.discard()
    resources.discard()
    throw error
  }
}

export function prepareAuthorityNpcProjection(self: ClientEngine, snapshot: AuthoritySnapshot) {
  const map = self.world.maps?.get(snapshot.mapId) || (snapshot.mapId === self.map.id ? self.map : undefined)
  const actor = snapshot.actors.find(row => row.id === self.player.id)
  if (
    !map ||
    !actor ||
    !Array.isArray(actor.location) ||
    actor.location.length !== 2 ||
    !actor.location.every(Number.isSafeInteger)
  ) {
    throw new Error('Local server supplied an invalid actor state')
  }
  readActorAppearance(actor.appearance)
  if (
    actor.sourcePose &&
    (self.player.visual?.classes.current.type !== 'Critter' ||
      self.player.visual.classes.current.resourcePath !== undefined)
  )
    throw new Error('Authoritative player source pose requires dynamic Critter artwork')
  if (
    actor.location.some(coordinate => coordinate < 0) ||
    (typeof map.getTile === 'function' && !map.getTile(...actor.location)) ||
    (typeof map.getSectorFromLocation === 'function' && !map.getSectorFromLocation(new Location(actor.location)))
  )
    throw new Error('Local server actor is outside loaded geometry')
  if (snapshot.pause && (typeof snapshot.pause.supported !== 'boolean' || typeof snapshot.pause.paused !== 'boolean'))
    throw new Error('Local server supplied an invalid pause state')
  const candidate = self.prepareNpcWorld(snapshot, map)
  try {
    const npcs = snapshotNpcs(snapshot.npcs),
      npcEntities = self.validateNpcEntities(npcs, map, candidate)
    validateOriginalNpcLifecycles(npcs, readResourcesSnapshot(snapshot.resources))
    validateCorpseLootTargets(snapshot.containers, npcs)
    const combat = readCombatSnapshot(snapshot.combat)
    const combatEntities = self.validateCombatEntities(
      combat,
      map,
      candidate,
      map === self.map && snapshot.mapEpoch === self.activeMapEpoch,
      verifiedMultiplayerRemoteActorIds(self, snapshot),
    )
    if (npcs.some(row => row.sourceBody && combat?.actors.some(actor => actor.id === row.id)))
      throw new Error('Authoritative NPC body conflicts with combat presentation')
    self.validateSnapshotObjects(snapshot, map, candidate)
    return { ...candidate, npcs, npcEntities, combat, combatEntities }
  } catch (error) {
    candidate.generated.discard()
    candidate.native.discard()
    candidate.containers.discard()
    candidate.blood.discard()
    throw error
  }
}

export function validateResourceAllocations(self: ClientEngine, 
  snapshot: AuthoritySnapshot,
  map: GameMap,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, GameMap>,
  phase: 'initial-before-player' | 'current' = 'current',
): void {
  const resources = readResourcesSnapshot(snapshot.resources)
  if (!resources) return
  const controlledId = self.authority?.actorId,
    player = self.player,
    remoteActorIds = verifiedMultiplayerRemoteActorIds(self, snapshot),
    entities = [...registry.values()],
    actorCounts = new Map<string, number>()
  for (const actor of snapshot.actors) actorCounts.set(actor.id, (actorCounts.get(actor.id) ?? 0) + 1)
  for (const row of resources?.actors ?? []) {
    const isPublishedActor = actorCounts.get(row.id) === 1
    if (remoteActorIds.has(row.id)) {
      const remotePcMatches = entities.filter(entity => entity.id === row.id && entity.base.type === 'Pc')
      if (remotePcMatches.length === 0) continue
      const remotePc = remotePcMatches[0]
      if (
        remotePcMatches.length !== 1 ||
        !remotePc ||
        remotePc.map !== map ||
        !self.world.entityManager.captureEntityAllocation(remotePc).isCurrent()
      )
        throw new Error('Canonical resource actor has no current map allocation')
      continue
    }
    if (
      phase === 'initial-before-player' &&
      !player &&
      !self.ready &&
      controlledId !== undefined &&
      row.id === controlledId &&
      isPublishedActor
    )
      continue
    const controlled = !!player && row.id === player.id
    const matches = controlled
      ? [player]
      : entities.filter(entity => entity.sourcePath === row.id && entity.base.type === 'Npc')
    const entity = matches[0]
    if (
      matches.length !== 1 ||
      !entity ||
      (controlled && (entity.base.type !== 'Pc' || (controlledId !== undefined && row.id !== controlledId))) ||
      (!controlled && (maps.get(entity.sourcePath) || entity.map) !== map) ||
      !['Pc', 'Npc'].includes(entity.base.type) ||
      !self.world.entityManager.captureEntityAllocation(entity).isCurrent()
    )
      throw new Error('Canonical resource actor has no current map allocation')
  }
}

export function validateInitialAuthorityPlayer(self: ClientEngine, snapshot: AuthoritySnapshot): void {
  const player = self.player,
    controlledId = self.authority?.actorId
  if (
    !player ||
    controlledId === undefined ||
    player.id !== controlledId ||
    player.base.type !== 'Pc' ||
    player.map !== self.map ||
    snapshot.actors.filter(actor => actor.id === controlledId).length !== 1 ||
    !self.world.entityManager.captureEntityAllocation(player).isCurrent()
  )
    throw new Error('Local server controlled actor has no current player allocation')
  self.validateResourceAllocations(snapshot, self.map, self.world.entityManager.entities, new Map())
}

export function validateSnapshotObjects(self: ClientEngine, 
  snapshot: AuthoritySnapshot,
  map: GameMap,
  managed: NpcWorldCandidate,
  phase: 'initial-before-player' | 'current' = 'current',
): void {
  const entities = [...managed.entityRegistry.values()],
    generated = new Map(snapshot.generatedNpcs.objects.map(row => [row.id, row]))
  self.validateResourceAllocations(snapshot, map, managed.entityRegistry, managed.maps, phase)
  for (const row of snapshot.scriptObjects || []) {
    if (
      entities.filter(
        entity =>
          (managed.maps.get(entity.sourcePath) || entity.map) === map &&
          entity.base.type === 'Npc' &&
          entity.sourcePath === row.id,
      ).length !== 1
    ) {
      throw new Error('Unknown authoritative script object')
    }
    if (generated.has(row.id) && generated.get(row.id)!.off !== row.off)
      throw new Error('Generated NPC script visibility disagrees with its retained state')
  }
  for (const row of snapshot.doors || []) {
    if (!entities.some(entity => entity.map === map && entity.sourcePath === row.id))
      throw new Error('Local server door has no matching map object')
  }
  for (const item of groundItems(snapshot.groundItems || [])) {
    const matching = entities.filter(entity => entity.sourcePath === item.id),
      entity = matching[0]
    if (
      matching.length !== 1 ||
      !entity ||
      entity.item?.groundTransferSupported !== true ||
      entity.base.type !== 'Generic' ||
      entity.base.prototype !== item.prototypeId ||
      !entity.base.flags.has('NoBlock') ||
      (snapshot.mapEpoch !== undefined && item.mapId !== map.id) ||
      !map.getTile(...item.location)
    ) {
      throw new Error('Local server ground item has no matching authored map object')
    }
  }
  for (const target of snapshot.scriptTargets || []) {
    const matching = entities.filter(
      entity => (managed.maps.get(entity.sourcePath) || entity.map) === map && entity.sourcePath === target.id,
    )
    const placement = managed.objects.find(row => row.id === target.id),
      entity = matching[0]
    if (
      matching.length !== 1 ||
      !entity ||
      generated.get(target.id)?.off ||
      JSON.stringify(target.location) !==
        JSON.stringify(placement?.location || [entity.base.location.x, entity.base.location.y])
    )
      throw new Error('Unknown authoritative script target')
  }
  // ConversationSession.targets also publishes UI events. Validate its wire
  // shape here without publishing a capability from an unaccepted packet.
  const targets = snapshot.conversationTargets || [],
    ids = new Set<string>()
  const text = (value: unknown, limit: number): value is string =>
    typeof value === 'string' && value.length > 0 && value.length <= limit && !/[\x00-\x08\x0b-\x1f\x7f]/.test(value)
  if (!Array.isArray(targets) || targets.length > 64)
    throw new Error('Local server supplied invalid conversation targets')
  for (const row of targets) {
    if (
      !isRecord(row) ||
      !text(row.id, 1024) ||
      ids.has(row.id) ||
      row.kind !== 'conversation' ||
      !text(row.label, 128) ||
      !Array.isArray(row.location) ||
      row.location.length !== 2 ||
      !isInteger(row.location[0]) ||
      !isInteger(row.location[1])
    )
      throw new Error('Local server supplied invalid conversation targets')
    ids.add(row.id)
    const birth = generated.get(row.id)
    if (
      birth &&
      (birth.off || birth.mapId !== map.id || JSON.stringify(birth.location) !== JSON.stringify(row.location))
    )
      throw new Error('Generated NPC conversation target disagrees with its retained state')
  }
}

export function applyInitialManagedNpcs(self: ClientEngine, snapshot: AuthoritySnapshot): void {
  const candidate = self.prepareNpcWorld(snapshot, self.map)
  let npcs: SnapshotNpc[], entities: Map<string, Entity>, resources: ResourcesSnapshot | undefined
  try {
    npcs = snapshotNpcs(snapshot.npcs)
    entities = self.validateNpcEntities(npcs, self.map, candidate)
    resources = readResourcesSnapshot(snapshot.resources)
    validateOriginalNpcLifecycles(npcs, resources)
    validateCorpseLootTargets(snapshot.containers, npcs)
    const combat = readCombatSnapshot(snapshot.combat)
    if (npcs.some(row => row.sourceBody && combat?.actors.some(actor => actor.id === row.id)))
      throw new Error('Authoritative NPC body conflicts with combat presentation')
    for (const row of combat?.actors || []) {
      if (snapshot.actors.some(actor => actor.id === row.id)) continue
      const matching = [...candidate.entityRegistry.values()].filter(
        entity =>
          entity.sourcePath === row.id &&
          entity.base.type === 'Npc' &&
          (candidate.maps.get(row.id) || entity.map) === self.map,
      )
      if (matching.length !== 1) throw new Error('Unknown authoritative combat actor')
    }
    self.validateSnapshotObjects(snapshot, self.map, candidate, 'initial-before-player')
  } catch (error) {
    candidate.generated.discard()
    candidate.native.discard()
    candidate.containers.discard()
    candidate.blood.discard()
    throw error
  }
  self.commitAuthorityWorldProjection(candidate)
  ;(self.originalNpcLifecycles ??= new OriginalNpcLifecyclePresentation()).apply(npcs, entities, resources)
}

export function commitAuthorityWorldProjection(self: ClientEngine, candidate: NpcWorldCandidate): void {
  const { managed: prepared, generated, native, containers, blood, lifecycle, terrain } = candidate
  let applied = false,
    birthsApplied = false,
    nativeApplied = false,
    containersApplied = false,
    bloodApplied = false,
    lifecycleApplied = false,
    terrainApplied = false
  try {
    prepared.apply()
    applied = true
    generated.apply()
    birthsApplied = true
    native.apply()
    nativeApplied = true
    containers.apply()
    containersApplied = true
    blood.apply()
    bloodApplied = true
    lifecycle.apply()
    lifecycleApplied = true
    terrainApplied = true
    terrain.apply()
  } catch (error) {
    try {
      // Every participant must accept rollback before any shared world
      // collection is rewound. A stale candidate cannot undo newer state.
      if (terrainApplied) terrain.preflightRollback()
      if (lifecycleApplied) lifecycle.preflightRollback()
      if (bloodApplied) blood.preflightRollback()
      if (containersApplied) containers.preflightRollback()
      if (nativeApplied) native.preflightRollback()
      if (birthsApplied) generated.preflightRollback()
      if (applied) prepared.preflightRollback()
      if (terrainApplied) terrain.rollback()
      if (lifecycleApplied) lifecycle.rollback()
      if (bloodApplied) blood.rollback()
      if (containersApplied) containers.rollback()
      if (nativeApplied) native.rollback()
      if (birthsApplied) generated.rollback()
      if (applied) prepared.rollback()
    } catch (rollbackError) {
      self.failedWorldProjections ||= new Set()
      self.failedWorldProjections.add(candidate)
      throw new AggregateError([error, rollbackError], 'Authoritative world projection could not safely roll back')
    }
    generated.discard()
    native.discard()
    containers.discard()
    blood.discard()
    throw error
  }
  self.managedNpcRoster ||= prepared.roster
  self.generatedNpcRoster = generated.roster
  self.nativeItemRoster = native.roster
  self.nativeContainerRoster = containers.roster
  self.nativeBloodRoster = blood.roster
  self.itemLifecycleRoster ||= lifecycle.roster
  self.legacyGroundRoster = lifecycle.legacyRoster
  if (prepared.relocated.size || generated.relocated.size || generated.changed.size || terrain.changed.size) {
    self.npcVisualEpoch = (self.npcVisualEpoch || 0) + 1
    for (const entity of prepared.relocated) self.npcDirections?.delete(entity.sourcePath)
    for (const entity of generated.relocated) self.npcDirections?.delete(entity.sourcePath)
  }
  if (native.changed.size) self.nativeItemVisualEpoch = (self.nativeItemVisualEpoch || 0) + 1
  if (containers.changed.size) self.nativeContainerVisualEpoch = (self.nativeContainerVisualEpoch || 0) + 1
  if (blood.changed.size) self.nativeBloodVisualEpoch = (self.nativeBloodVisualEpoch || 0) + 1
  // Native publication has no observer callbacks; finish its guarded state
  // before the common Manager registration emits irreversible birth events.
  blood.publish()
  containers.publish()
  native.publish()
  generated.publish()
  self.reconcileManagedNpcSprites()
  self.reconcileItemLifecycleSprites()
  self.reconcileNativeItemSprites()
  self.queueNativeItemVisuals()
  self.reconcileNativeContainerSprites()
  self.reconcileNativeBloodSprites()
  self.queueNativeContainerVisuals()
  self.queueNativeBloodVisuals()
}

export function reconcileItemLifecycleSprites(self: ClientEngine): void {
  self.itemSpriteState ||= new WeakMap()
  for (const { entity } of [
    ...(self.itemLifecycleRoster?.values() || []),
    ...(self.legacyGroundRoster?.values() || []),
  ]) {
    const active =
      !self.stopped &&
      !self.mapLoading &&
      entity.map === self.map &&
      entity.ground === true &&
      !entity.base.flags.hasAny(['Destroyed', 'Off', 'DontDraw'])
    const current = entity.visual?.classes.current?.sprite
    for (const sprite of new Set(Object.values(entity.visual?.classes || {}).map(visual => visual.sprite))) {
      if (!sprite) continue
      const iso = sprite.iso,
        visible = active && sprite === current
      if (!visible) {
        if (!self.itemSpriteState.has(iso))
          self.itemSpriteState.set(iso, { renderable: iso.renderable, eventMode: iso.eventMode })
        iso.visible = false
        iso.renderable = false
        iso.eventMode = 'none'
        iso.removeFromParent()
      } else {
        const previous = self.itemSpriteState.get(iso)
        if (previous) {
          iso.renderable = previous.renderable
          iso.eventMode = previous.eventMode
          self.itemSpriteState.delete(iso)
        }
        if (iso.parent !== self.map.objectGroup) self.map.objectGroup.addChild(iso)
        iso.visible = self.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true
        self.scene.roofLayer?.trackEntity?.(entity, sprite)
      }
      sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
    }
    self.guiManager?.setEntityVisibility?.(entity, active)
    if (!active && self.interactionState?.targetId === entity.sourcePath) {
      self.interactionState = null
      self.events.emit('Player:InteractionUpdated', null)
    }
  }
}

export function nativeItemIsVisible(self: ClientEngine, entity: Entity): boolean {
  const identity = self.nativeItemRoster?.get(entity.sourcePath)
  return (
    !!identity &&
    identity.entity === entity &&
    identity.base === entity.base &&
    identity.visual === entity.visual &&
    self.world?.entityManager.entities.get(identity.runtimeId) === entity &&
    !self.stopped &&
    !self.mapLoading &&
    entity.map === self.map &&
    entity.ground === true &&
    !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
    !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'Off', 'DontDraw'])
  )
}

export function reconcileNativeItemSprites(self: ClientEngine, only?: Entity, capturePlacement = false): void {
  self.itemSpriteState ||= new WeakMap()
  self.nativeItemSpriteOffsets ||= new WeakMap()
  for (const { entity, visual } of self.nativeItemRoster?.values() || []) {
    if (only && entity !== only) continue
    const active = self.nativeItemIsVisible(entity),
      current = visual.classes.current?.sprite
    for (const sprite of new Set(Object.values(visual.classes).map(value => value.sprite))) {
      if (!sprite) continue
      const iso = sprite.iso
      if (capturePlacement && active && sprite === current && iso.parent && iso.offset) {
        self.nativeItemSpriteOffsets.set(sprite, [
          iso.offset.x - entity.base.offset.x,
          iso.offset.y - entity.base.offset.y,
        ])
      }
      const correction = self.nativeItemSpriteOffsets.get(sprite),
        visible =
          active && sprite === current && !!correction && !!self.map.objectGroup && !self.map.objectGroup.destroyed
      if (!visible) {
        if (!self.itemSpriteState.has(iso))
          self.itemSpriteState.set(iso, { renderable: iso.renderable, eventMode: iso.eventMode })
        iso.visible = false
        iso.renderable = false
        iso.eventMode = 'none'
        iso.removeFromParent()
      } else {
        const previous = self.itemSpriteState.get(iso)
        if (previous) {
          iso.renderable = previous.renderable
          iso.eventMode = previous.eventMode
          self.itemSpriteState.delete(iso)
        }
        if (iso.offset) {
          iso.offset.x = entity.base.offset.x + correction[0]
          iso.offset.y = entity.base.offset.y + correction[1]
        }
        if (iso.parent !== self.map.objectGroup) self.map.objectGroup.addChild(iso)
        iso.visible = self.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true
        self.scene.roofLayer?.trackEntity?.(entity, sprite)
      }
      sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
    }
    self.guiManager?.setEntityVisibility?.(entity, active)
    if (!active && self.interactionState?.targetId === entity.sourcePath) {
      self.interactionState = null
      self.events.emit('Player:InteractionUpdated', null)
    }
  }
}

export function queueNativeItemVisuals(self: ClientEngine): void {
  self.nativeItemSpriteLoads ||= new Map()
  self.nativeItemArtFailures ||= new WeakMap()
  if (self.ready && !self.stopped)
    for (const { entity } of self.nativeItemRoster?.values() || []) {
      if (!self.nativeItemIsVisible(entity) || self.nativeItemSpriteLoads.has(entity)) continue
      const failure = self.nativeItemArtFailures.get(entity)
      if (failure) {
        self.onRuntimeError(failure)
        break
      }
      const current = entity.visual?.classes.current?.sprite
      if (current && self.nativeItemSpriteOffsets?.has(current)) continue
      const identity = self.nativeItemRoster!.get(entity.sourcePath)!,
        component = identity.visual,
        map = self.map,
        generation = self.mapGeneration,
        epoch = self.nativeItemVisualEpoch
      if (!map.objectGroup || map.objectGroup.destroyed) continue
      const retained = () =>
        self.nativeItemRoster?.get(identity.publicId)?.entity === entity &&
        entity.base === identity.base &&
        entity.visual === component &&
        self.world?.entityManager.entities.get(identity.runtimeId) === entity
      const task = (async () => {
        await self.scene.addEntity(entity, map.objectGroup)
        if (self.stopped || !retained()) {
          self.hideGeneratedNpcVisual(component)
          return
        }
        if (
          generation === self.mapGeneration &&
          epoch === self.nativeItemVisualEpoch &&
          self.nativeItemIsVisible(entity)
        ) {
          self.reconcileNativeItemSprites(entity, true)
        } else self.reconcileNativeItemSprites(entity)
      })()
        .catch(error => {
          if (!self.stopped && retained()) {
            const failure = new Error(errorMessage(error))
            self.nativeItemArtFailures.set(entity, failure)
            if (self.nativeItemIsVisible(entity)) throw failure
          }
        })
        .finally(() => {
          if (self.stopped || !retained()) self.hideGeneratedNpcVisual(component)
          else self.reconcileNativeItemSprites(entity)
          if (self.nativeItemSpriteLoads.get(entity) !== task) return
          self.nativeItemSpriteLoads.delete(entity)
          if (
            !self.stopped &&
            retained() &&
            self.nativeItemIsVisible(entity) &&
            !self.nativeItemArtFailures.has(entity) &&
            (generation !== self.mapGeneration || epoch !== self.nativeItemVisualEpoch)
          )
            self.queueNativeItemVisuals()
        })
      self.nativeItemSpriteLoads.set(entity, task)
      self.trackNativeItemLoad(task)
      task.catch(error => {
        if (!self.stopped && retained() && self.nativeItemIsVisible(entity)) self.onRuntimeError(error)
      })
    }
  self.nativeItemVisualReady = (async () => {
    // A newer checkpoint/map can replace an in-flight request. Await its
    // replacement too before reporting the accepted native view as ready.
    while (!self.stopped) {
      const active = [...self.nativeItemSpriteLoads]
        .filter(([entity]) => self.nativeItemIsVisible(entity))
        .map(([, task]) => task)
      if (!active.length) return
      await Promise.all(active)
    }
  })()
  self.nativeItemVisualReady.catch(() => {})
}

export function nativeContainerIsVisible(self: ClientEngine, entity: Entity): boolean {
  const identity = self.nativeContainerRoster?.get(entity.sourcePath)
  return (
    !!identity &&
    identity.entity === entity &&
    identity.base === entity.base &&
    identity.visual === entity.visual &&
    self.world?.entityManager.entities.get(identity.runtimeId) === entity &&
    !self.stopped &&
    !self.mapLoading &&
    entity.map === self.map &&
    entity.ground === true &&
    !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
    !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'Off', 'DontDraw'])
  )
}

export function reconcileNativeContainerSprites(self: ClientEngine, only?: Entity, capturePlacement = false): void {
  self.nativeContainerSpriteState ||= new WeakMap()
  self.nativeContainerSpriteOffsets ||= new WeakMap()
  for (const { entity, visual } of self.nativeContainerRoster?.values() || []) {
    if (only && entity !== only) continue
    const active = self.nativeContainerIsVisible(entity),
      current = visual.classes.current?.sprite
    for (const sprite of new Set(Object.values(visual.classes).map(value => value.sprite))) {
      if (!sprite) continue
      const iso = sprite.iso
      if (capturePlacement && active && sprite === current && iso.parent && iso.offset) {
        self.nativeContainerSpriteOffsets.set(sprite, [
          iso.offset.x - entity.base.offset.x,
          iso.offset.y - entity.base.offset.y,
        ])
      }
      const correction = self.nativeContainerSpriteOffsets.get(sprite),
        visible =
          active && sprite === current && !!correction && !!self.map.objectGroup && !self.map.objectGroup.destroyed
      if (!visible) {
        if (!self.nativeContainerSpriteState.has(iso))
          self.nativeContainerSpriteState.set(iso, { renderable: iso.renderable, eventMode: iso.eventMode })
        iso.visible = false
        iso.renderable = false
        iso.eventMode = 'none'
        iso.removeFromParent()
      } else {
        const previous = self.nativeContainerSpriteState.get(iso)
        if (previous) {
          iso.renderable = previous.renderable
          iso.eventMode = previous.eventMode
          self.nativeContainerSpriteState.delete(iso)
        }
        if (iso.offset) {
          iso.offset.x = entity.base.offset.x + correction[0]
          iso.offset.y = entity.base.offset.y + correction[1]
        }
        if (iso.parent !== self.map.objectGroup) self.map.objectGroup.addChild(iso)
        iso.visible = self.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true
        self.scene.roofLayer?.trackEntity?.(entity, sprite)
      }
      sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
    }
    self.guiManager?.setEntityVisibility?.(entity, active)
    if (!active && self.interactionState?.targetId === entity.sourcePath) {
      self.interactionState = null
      self.events.emit('Player:InteractionUpdated', null)
    }
  }
}

export function queueNativeContainerVisuals(self: ClientEngine): void {
  self.nativeContainerSpriteLoads ||= new Map()
  self.nativeContainerArtFailures ||= new WeakMap()
  if (self.ready && !self.stopped)
    for (const { entity } of self.nativeContainerRoster?.values() || []) {
      if (!self.nativeContainerIsVisible(entity) || self.nativeContainerSpriteLoads.has(entity)) continue
      const failure = self.nativeContainerArtFailures.get(entity)
      if (failure) {
        self.onRuntimeError(failure)
        break
      }
      const current = entity.visual?.classes.current?.sprite
      if (current && self.nativeContainerSpriteOffsets?.has(current)) continue
      const identity = self.nativeContainerRoster!.get(entity.sourcePath)!,
        component = identity.visual,
        map = self.map,
        generation = self.mapGeneration,
        epoch = self.nativeContainerVisualEpoch
      if (!map.objectGroup || map.objectGroup.destroyed) continue
      const retained = () =>
        self.nativeContainerRoster?.get(identity.publicId)?.entity === entity &&
        entity.base === identity.base &&
        entity.visual === component &&
        self.world?.entityManager.entities.get(identity.runtimeId) === entity
      const task = (async () => {
        await self.scene.addEntity(entity, map.objectGroup)
        if (self.stopped || !retained()) {
          self.hideGeneratedNpcVisual(component)
          return
        }
        if (
          generation === self.mapGeneration &&
          epoch === self.nativeContainerVisualEpoch &&
          self.nativeContainerIsVisible(entity)
        ) {
          self.reconcileNativeContainerSprites(entity, true)
        } else self.reconcileNativeContainerSprites(entity)
      })()
        .catch(error => {
          if (!self.stopped && retained()) {
            const failure = new Error(errorMessage(error))
            self.nativeContainerArtFailures.set(entity, failure)
            if (self.nativeContainerIsVisible(entity)) throw failure
          }
        })
        .finally(() => {
          if (self.stopped || !retained()) self.hideGeneratedNpcVisual(component)
          else self.reconcileNativeContainerSprites(entity)
          if (self.nativeContainerSpriteLoads.get(entity) !== task) return
          self.nativeContainerSpriteLoads.delete(entity)
          if (
            !self.stopped &&
            retained() &&
            self.nativeContainerIsVisible(entity) &&
            !self.nativeContainerArtFailures.has(entity) &&
            (generation !== self.mapGeneration || epoch !== self.nativeContainerVisualEpoch)
          )
            self.queueNativeContainerVisuals()
        })
      self.nativeContainerSpriteLoads.set(entity, task)
      self.trackNativeContainerLoad(task)
      task.catch(error => {
        if (!self.stopped && retained() && self.nativeContainerIsVisible(entity)) self.onRuntimeError(error)
      })
    }
  self.nativeContainerVisualReady = (async () => {
    // A newer checkpoint/map can replace an in-flight request. Await its
    // replacement too before reporting the accepted native view as ready.
    while (!self.stopped) {
      const active = [...self.nativeContainerSpriteLoads]
        .filter(([entity]) => self.nativeContainerIsVisible(entity))
        .map(([, task]) => task)
      if (!active.length) return
      await Promise.all(active)
    }
  })()
  self.nativeContainerVisualReady.catch(() => {})
}

export function nativeBloodIsVisible(self: ClientEngine, entity: Entity): boolean {
  const identity = self.nativeBloodRoster?.get(entity.sourcePath)
  return (
    !!identity &&
    identity.entity === entity &&
    identity.base === entity.base &&
    identity.visual === entity.visual &&
    self.world?.entityManager.entities.get(identity.runtimeId) === entity &&
    !self.stopped &&
    !self.mapLoading &&
    entity.map === self.map &&
    entity.ground === true &&
    !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
    !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'Off', 'DontDraw'])
  )
}

export function reconcileNativeBloodSprites(self: ClientEngine, only?: Entity, capturePlacement = false): void {
  self.nativeBloodSpriteState ||= new WeakMap()
  self.nativeBloodSpriteOffsets ||= new WeakMap()
  for (const { entity, visual } of self.nativeBloodRoster?.values() || []) {
    if (only && entity !== only) continue
    const active = self.nativeBloodIsVisible(entity),
      current = visual.classes.current?.sprite
    if (current?.artworkReady) current.setFrame(visual.classes.current.frame ?? 0)
    for (const sprite of new Set(Object.values(visual.classes).map(value => value.sprite))) {
      if (!sprite) continue
      const iso = sprite.iso
      if (capturePlacement && active && sprite === current && iso.parent && iso.offset) {
        self.nativeBloodSpriteOffsets.set(sprite, [
          iso.offset.x - entity.base.offset.x,
          iso.offset.y - entity.base.offset.y,
        ])
      }
      const correction = self.nativeBloodSpriteOffsets.get(sprite),
        visible =
          active && sprite === current && !!correction && !!self.map.objectGroup && !self.map.objectGroup.destroyed
      if (!visible) {
        if (!self.nativeBloodSpriteState.has(iso))
          self.nativeBloodSpriteState.set(iso, { renderable: iso.renderable, eventMode: iso.eventMode })
        iso.visible = false
        iso.renderable = false
        iso.eventMode = 'none'
        iso.removeFromParent()
      } else {
        const previous = self.nativeBloodSpriteState.get(iso)
        if (previous) {
          iso.renderable = previous.renderable
          iso.eventMode = previous.eventMode
          self.nativeBloodSpriteState.delete(iso)
        }
        // Blood is a presentation-only Scenery replica, never a pointer target.
        iso.eventMode = 'none'
        if (iso.offset) {
          iso.offset.x = entity.base.offset.x + correction[0]
          iso.offset.y = entity.base.offset.y + correction[1]
        }
        if (iso.parent !== self.map.objectGroup) self.map.objectGroup.addChild(iso)
        iso.visible = self.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true
        self.scene.roofLayer?.trackEntity?.(entity, sprite)
      }
      sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
    }
    self.guiManager?.setEntityVisibility?.(entity, active)
    if (!active && self.interactionState?.targetId === entity.sourcePath) {
      self.interactionState = null
      self.events.emit('Player:InteractionUpdated', null)
    }
  }
}

export function queueNativeBloodVisuals(self: ClientEngine): void {
  self.nativeBloodSpriteLoads ||= new Map()
  self.nativeBloodArtFailures ||= new WeakMap()
  if (self.ready && !self.stopped)
    for (const { entity } of self.nativeBloodRoster?.values() || []) {
      if (!self.nativeBloodIsVisible(entity) || self.nativeBloodSpriteLoads.has(entity)) continue
      const failure = self.nativeBloodArtFailures.get(entity)
      if (failure) {
        self.onRuntimeError(failure)
        break
      }
      const current = entity.visual?.classes.current?.sprite
      if (current && self.nativeBloodSpriteOffsets?.has(current)) continue
      const identity = self.nativeBloodRoster!.get(entity.sourcePath)!,
        component = identity.visual,
        map = self.map,
        generation = self.mapGeneration,
        epoch = self.nativeBloodVisualEpoch
      if (!map.objectGroup || map.objectGroup.destroyed) continue
      const retained = () =>
        self.nativeBloodRoster?.get(identity.publicId)?.entity === entity &&
        entity.base === identity.base &&
        entity.visual === component &&
        self.world?.entityManager.entities.get(identity.runtimeId) === entity
      const task = (async () => {
        await self.scene.addEntity(entity, map.objectGroup)
        if (self.stopped || !retained()) {
          self.hideGeneratedNpcVisual(component)
          return
        }
        if (
          generation === self.mapGeneration &&
          epoch === self.nativeBloodVisualEpoch &&
          self.nativeBloodIsVisible(entity)
        ) {
          self.reconcileNativeBloodSprites(entity, true)
        } else self.reconcileNativeBloodSprites(entity)
      })()
        .catch(error => {
          if (!self.stopped && retained()) {
            const failure = new Error(errorMessage(error))
            self.nativeBloodArtFailures.set(entity, failure)
            if (self.nativeBloodIsVisible(entity)) throw failure
          }
        })
        .finally(() => {
          if (self.stopped || !retained()) self.hideGeneratedNpcVisual(component)
          else self.reconcileNativeBloodSprites(entity)
          if (self.nativeBloodSpriteLoads.get(entity) !== task) return
          self.nativeBloodSpriteLoads.delete(entity)
          if (
            !self.stopped &&
            retained() &&
            self.nativeBloodIsVisible(entity) &&
            !self.nativeBloodArtFailures.has(entity) &&
            (generation !== self.mapGeneration || epoch !== self.nativeBloodVisualEpoch)
          )
            self.queueNativeBloodVisuals()
        })
      self.nativeBloodSpriteLoads.set(entity, task)
      self.trackNativeBloodLoad(task)
      task.catch(error => {
        if (!self.stopped && retained() && self.nativeBloodIsVisible(entity)) self.onRuntimeError(error)
      })
    }
  self.nativeBloodVisualReady = (async () => {
    // A newer checkpoint/map can replace an in-flight request. Await its
    // replacement too before reporting the accepted native view as ready.
    while (!self.stopped) {
      const active = [...self.nativeBloodSpriteLoads]
        .filter(([entity]) => self.nativeBloodIsVisible(entity))
        .map(([, task]) => task)
      if (!active.length) return
      await Promise.all(active)
    }
  })()
  self.nativeBloodVisualReady.catch(() => {})
}

export function reconcileManagedNpcSprites(self: ClientEngine, only?: Entity): void {
  for (const { entity } of [
    ...(self.managedNpcRoster?.values() || []),
    ...(self.generatedNpcRoster?.values() || []),
  ]) {
    if (only && only !== entity) continue
    const map = entity.map as ClientMap,
      current = entity.visual?.classes.current?.sprite
    const active = !self.stopped && entity.map === self.map && !self.mapLoading
    const generatedOff = self.generatedNpcRoster?.has(entity.sourcePath) && entity.scriptOff === true
    for (const sprite of new Set(Object.values(entity.visual?.classes || {}).map(visual => visual.sprite))) {
      if (!sprite) continue
      if (sprite !== current || self.stopped || generatedOff || !map.objectGroup || map.objectGroup.destroyed)
        sprite.iso.removeFromParent()
      else if (sprite.iso.parent !== map.objectGroup) map.objectGroup.addChild(sprite.iso)
      if (active && sprite === current) self.scene.roofLayer?.trackEntity?.(entity, sprite)
      const followerControlled = (entity as unknown as Record<string, unknown>).__clientFollowerControlled === true
      if (!followerControlled && (!active || !self.npcPoses?.has(entity.sourcePath)))
        sprite.setPosition(
          entity.base.location.x * 40 + (entity.base.offset?.x || 0),
          entity.base.location.y * 40 + (entity.base.offset?.y || 0),
        )
      sprite.iso.visible =
        active &&
        sprite === current &&
        !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
        !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
        (self.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true)
    }
  }
}

export function validateNpcEntities(self: ClientEngine, 
  rows: SnapshotNpc[],
  map: GameMap = self.map,
  managed?: NpcWorldCandidate,
): Map<string, Entity> {
  const entities = new Map<string, Entity>()
  for (const row of rows) {
    const matching = [...(managed?.entityRegistry || self.world.entityManager.entities).values()].filter(
      entity =>
        (managed?.maps.get(entity.sourcePath) || entity.map) === map &&
        entity.base.type === 'Npc' &&
        entity.sourcePath === row.id,
    )
    if (matching.length !== 1) throw new Error('Unknown authoritative NPC identity')
    for (const position of [row.location, ...(row.movement ? [row.movement.from, row.movement.to] : [])]) {
      if (
        position[0] >= map.width * Sector.Width ||
        position[1] >= map.height * Sector.Height ||
        !map.getTile(position[0], position[1])
      ) {
        throw new Error('Authoritative NPC position is outside the loaded map')
      }
    }
    if (row.sourceBody) originalNpcBodyVisual(matching[0]!, row.sourceBody)
    const placement = managed?.objects.find(placement => placement.id === row.id)
    if (placement && (row.location[0] !== placement.location[0] || row.location[1] !== placement.location[1]))
      throw new Error('Authoritative NPC pose disagrees with world placement')
    entities.set(row.id, matching[0])
  }
  return entities
}

export function validateCombatEntities(self: ClientEngine, 
  snapshot: CombatSnapshot | undefined,
  map: GameMap = self.map,
  managed?: NpcWorldCandidate,
  sameTimeline = true,
  remoteActorIds?: ReadonlySet<string>,
): Map<string, Entity> {
  const result = new Map<string, Entity>()
  if (!snapshot) return result
  if (
    sameTimeline &&
    (self.combatMapId === undefined || self.combatMapId === map.id) &&
    self.combatProjection &&
    (snapshot.epoch < self.combatProjection.epoch ||
      (snapshot.epoch === self.combatProjection.epoch && snapshot.clockMs < self.combatProjection.clockMs))
  )
    throw new Error('Authoritative combat timeline regressed')
  const ownerAuthority = !self.authority?.role || self.authority.role === 'owner'
  if (ownerAuthority && !snapshot.actors.some(row => row.id === self.player.id))
    throw new Error('Combat snapshot omitted the controlled actor')
  const verifiedRemote =
    remoteActorIds ?? (self.authorityState ? verifiedMultiplayerRemoteActorIds(self, self.authorityState) : new Set())
  const allEntities = [...(managed?.entityRegistry || self.world.entityManager.entities).values()]
  for (const row of snapshot.actors) {
    if (row.id === self.player.id) {
      result.set(row.id, self.player)
      continue
    }
    if (verifiedRemote.has(row.id)) {
      const remotePc = allEntities.filter(entity => entity.base.type === 'Pc' && entity.id === row.id)
      if (remotePc.length === 0) continue
      const pcEntity = remotePc[0]
      if (
        remotePc.length !== 1 ||
        !pcEntity ||
        pcEntity.map !== map ||
        !self.world.entityManager.captureEntityAllocation(pcEntity).isCurrent()
      )
        throw new Error('Unknown authoritative combat actor')
      result.set(row.id, pcEntity)
      continue
    }
    const matching = allEntities.filter(
      entity =>
        (managed?.maps.get(entity.sourcePath) || entity.map) === map &&
        entity.base.type === 'Npc' &&
        entity.sourcePath === row.id,
    )
    if (matching.length !== 1) throw new Error('Unknown authoritative combat actor')
    result.set(row.id, matching[0])
  }
  return result
}

export function applyCombatProjection(self: ClientEngine, snapshot: CombatSnapshot | undefined, entities: ReadonlyMap<string, Entity>): void {
  self.combatPoseStarts ||= new Map()
  const changedMap = self.combatMapId !== undefined && self.combatMapId !== self.map?.id
  const restored =
    !!self.combatProjection && !!snapshot && (changedMap || snapshot.epoch !== self.combatProjection.epoch)
  if (self.combatProjection && (changedMap || snapshot?.epoch !== self.combatProjection.epoch)) {
    self.combatPoseStarts.clear()
    self.npcVisualEpoch = (self.npcVisualEpoch || 0) + 1
  }
  for (const [id, entity] of self.combatEntities || []) if (!entities.has(id)) delete entity.combatLife
  for (const id of [...self.combatPoseStarts.keys()]) if (!entities.has(id)) self.combatPoseStarts.delete(id)
  self.combatProjection = snapshot
  self.combatEntities = entities
  self.combatMapId = self.map?.id
  if (!snapshot) return
  for (const row of snapshot.actors) {
    const entity = entities.get(row.id)
    if (!entity) continue
    Object.defineProperty(entity, 'combatLife', {
      value: row.life,
      writable: true,
      configurable: true,
      enumerable: true,
    })
    const identity = self.combatIdentity(row),
      previous = self.combatPoseStarts.get(row.id)
    if (previous?.identity !== identity)
      self.combatPoseStarts.set(row.id, {
        identity,
        clockMs: snapshot.clockMs,
        ...(restored && row.life !== 'conscious' ? { terminal: true } : {}),
      })
  }
}

export function combatIdentity(self: ClientEngine, actor: CombatActor): string {
  return JSON.stringify([
    self.combatProjection?.epoch ?? 0,
    actor.pose,
    actor.life,
    actor.action?.id ?? null,
    actor.pose === 'Hit' ? [actor.health, actor.fatigue] : null,
  ])
}

export function combatAnimation(self: ClientEngine, 
  actor: CombatActor | undefined,
  moving: boolean,
  mode: 'walk' | 'run' | 'stealth' | 'vault' = 'walk',
): string {
  return actor?.life === 'dead'
    ? 'Death'
    : actor?.life === 'unconscious'
      ? 'Unconscious'
      : actor && actor.pose !== 'Stand'
        ? actor.pose
        : moving
          ? mode === 'vault'
            ? 'Vault'
            : mode === 'run'
              ? 'Run'
              : mode === 'stealth'
                ? 'StealthWalk'
                : 'Walk'
          : 'Stand'
}

export function updateCombatPresentation(self: ClientEngine): void {
  const snapshot = self.combatProjection
  if (!snapshot || self.stopped) return
  // Combat publishes transitions rather than every clock tick. Continue its
  // presentation clock between snapshots, clamped to the announced action.
  const lag =
    self.authorityState?.pause?.paused || self.authorityState?.checkpoint?.busy
      ? 0
      : Math.max(0, performance.now() - self.authorityReceivedAt)
  const clock = snapshot.clockMs + lag * COMBAT_GAME_TIME_SCALE
  for (const actor of snapshot.actors) {
    const entity = self.combatEntities.get(actor.id),
      visual = entity?.visual?.classes.current,
      sprite = visual?.sprite
    if (
      !sprite ||
      sprite.loading ||
      sprite.totalFrames < 1 ||
      visual?.animation !== self.combatAnimation(actor, false)
    )
      continue
    const facing = self.combatDirection(actor)
    if (facing) sprite.stage = facing
    if (actor.pose === 'Attack' && actor.action)
      sprite.setFrame(combatAnimationFrame(actor.action, clock, sprite.totalFrames, sprite.triggerFrame))
    else if (['Hit', 'Unconscious', 'Death'].includes(actor.pose) || actor.life !== 'conscious') {
      const pose = self.combatPoseStarts.get(actor.id),
        started = pose?.clockMs ?? snapshot.clockMs
      // A saved unconscious/dead body is already down. Restoring its final
      // pose also works while paused, without replaying the fall or effects.
      const frame =
        !pose?.terminal && sprite.frameRate > 0
          ? Math.floor((Math.max(0, clock - started) * sprite.frameRate) / (1000 * COMBAT_GAME_TIME_SCALE))
          : sprite.totalFrames - 1
      sprite.setFrame(Math.min(sprite.totalFrames - 1, frame))
    }
  }
}

interface NpcVisualTween {
  fromX: number
  fromY: number
  toX: number
  toY: number
  curX: number
  curY: number
  elapsedMs: number
  durationMs: number
  waitLoadMs: number
  dir: string
  walking: boolean
}

const npcVisualTweens = new WeakMap<Entity, NpcVisualTween>()

export function applyNpcPoses(self: ClientEngine, rows: SnapshotNpc[], entities: ReadonlyMap<string, Entity>): void {
  for (const row of rows)
    if (row.sourceBody) {
      const entity = entities.get(row.id)
      if (!entity) throw new Error('Authoritative NPC body has no loaded entity')
      originalNpcBodyVisual(entity, row.sourceBody)
      if (self.combatProjection?.actors.some(actor => actor.id === row.id))
        throw new Error('Authoritative NPC body conflicts with combat presentation')
    }
  ;(self.originalNpcLifecycles ??= new OriginalNpcLifecyclePresentation()).apply(rows, entities, self.resourceState)
  self.npcDirections ||= new Map()
  self.npcSpriteLoads ||= new Map()
  for (const [id, entity] of self.npcEntities || []) {
    if (!entities.has(id) && !self.generatedNpcRoster?.has(id)) delete entity.authoritativeNpc
  }
  self.npcEntities = entities
  self.npcPoses = new Map(rows.map(row => [row.id, row]))
  for (const row of rows) {
    const entity = entities.get(row.id)!
    if ((entity as unknown as Record<string, unknown>).__clientFollowerControlled === true) continue
    entity.authoritativeNpc = true
    const previous = entity.base.location,
      prevX = previous.x,
      prevY = previous.y,
      next = new Location(row.location)
    if (!previous.equals(next)) {
      self.map.moveEntity(entity, previous, next)
      previous.set(row.location)
    }
    if (row.movement) {
      npcVisualTweens.delete(entity)
      self.npcDirections.set(
        row.id,
        String(
          Location.velocityToDirection(
            Location.calculateVelocity(new Location(row.movement.from), new Location(row.movement.to)),
          ),
        ),
      )
    } else if (row.sourcePose) {
      npcVisualTweens.delete(entity)
      self.npcDirections.set(row.id, ORIGINAL_ART_DIRECTIONS[row.sourcePose.direction])
    } else if (row.sourceBody) {
      npcVisualTweens.delete(entity)
      self.npcDirections.set(row.id, originalNpcBodySelection(row.sourceBody).stage)
    } else {
      const existing = npcVisualTweens.get(entity)
      if (
        existing &&
        existing.walking &&
        Math.abs(existing.toX - row.location[0]) < 0.01 &&
        Math.abs(existing.toY - row.location[1]) < 0.01
      ) {
        // Already smoothly walking to this exact tile; keep the existing tween
        // running rather than resetting elapsedMs on every snapshot.
      } else {
        const startX = existing ? existing.curX : prevX
        const startY = existing ? existing.curY : prevY
        const dist = Math.hypot(row.location[0] - startX, row.location[1] - startY)
        if (dist > 0.05 && dist <= 12) {
          const dir = String(
            Location.velocityToDirection(
              Location.calculateVelocity(new Location([startX, startY]), new Location(row.location)),
            ),
          )
          npcVisualTweens.set(entity, {
            fromX: startX,
            fromY: startY,
            toX: row.location[0],
            toY: row.location[1],
            curX: startX,
            curY: startY,
            elapsedMs: 0,
            durationMs: Math.max(220, Math.min(2000, Math.round(dist * 300))),
            waitLoadMs: 0,
            dir,
            walking: true,
          })
          self.npcDirections.set(row.id, dir)
        } else if (dist > 12) {
          npcVisualTweens.delete(entity)
        }
      }
    }
    self.queueNpcAnimation(entity)
  }
  self.npcVisualReady = self.waitNpcVisuals()
  const epoch = self.npcVisualEpoch || 0
  self.npcVisualReady.catch(error => {
    if (!self.stopped && epoch === (self.npcVisualEpoch || 0)) self.onRuntimeError(error)
  })
  self.updateNpcPresentation()
}

export function queueNpcAnimation(self: ClientEngine, entity: Entity): void {
  if ((entity as unknown as Record<string, unknown>).__clientFollowerControlled === true) return
  if (!entity.visual || self.npcSpriteLoads.has(entity) || (entity.scriptOff ?? entity.base.flags.has('Off'))) return
  const component = entity.visual,
    allocation = entity.manager.captureEntityAllocation(entity)
  const owned = () => allocation.isCurrent() && entity.visual === component
  const generated = self.generatedNpcRoster?.get(entity.sourcePath)?.entity === entity
  const epoch = self.npcVisualEpoch || 0
  const task = (async () => {
    if (!component.classes.current?.sprite) {
      const pending = self.scriptSpriteLoads?.get(entity)
      if (pending) await pending
      else await self.scene.addEntity(entity, self.map.objectGroup)
    }
    if (!owned()) return
    if (self.stopped && generated) self.hideGeneratedNpcVisual(component)
    else self.reconcileManagedNpcSprites(entity)
    while (
      owned() &&
      !self.stopped &&
      epoch === (self.npcVisualEpoch || 0) &&
      self.npcEntities.get(entity.sourcePath) === entity
    ) {
      const row = self.npcPoses.get(entity.sourcePath)
      const visual = component.classes.current,
        sprite = visual?.sprite
      if (!row || !sprite) return
      // Initial Scene acquisition and native pose playback share one Sprite.
      // Do not force a replacement merely because that first load is pending.
      if (sprite.loading) {
        if (!(await sprite.whenReady())) return
        if (
          !owned() ||
          self.stopped ||
          epoch !== (self.npcVisualEpoch || 0) ||
          entity.visual !== component ||
          self.npcEntities.get(entity.sourcePath) !== entity
        )
          return
        continue // consume the latest row/visual after the provider boundary
      }
      const combat = self.combatProjection?.actors.find(actor => actor.id === row.id)
      if (row.sourceBody) {
        if (combat) throw new Error('Authoritative NPC body conflicts with combat presentation')
        const contentIdentity = row.sourceBody.contentIdentity,
          bodyCurrent = () =>
            owned() &&
            !self.stopped &&
            epoch === (self.npcVisualEpoch || 0) &&
            entity.map === self.map &&
            self.npcEntities.get(entity.sourcePath) === entity &&
            self.npcPoses.get(entity.sourcePath)?.sourceBody?.contentIdentity === contentIdentity
        if (!(await prepareOriginalNpcBodyClips(entity, row.sourceBody, sprite, bodyCurrent))) return
        if (!bodyCurrent()) return
        const latest = self.npcPoses.get(entity.sourcePath)
        if (latest !== row) continue // acquire once, consume the newest real packet
        const selected = originalNpcBodyVisual(entity, row.sourceBody)
        if (originalNpcBodyClipReady(sprite, row.sourceBody)) break
        await sprite.change(selected)
        if (!owned()) return
        continue // a newer committed body frame can arrive during loading
      }
      const tween = npcVisualTweens.get(entity)
      const gait = row.sourcePose?.animation?.mode ?? row.movement?.mode ?? 'walk'
      const animation = self.combatAnimation(
        combat,
        row.sourcePose ? row.sourcePose.animation !== null : Boolean(row.movement || tween?.walking),
        gait,
      )
      const stage =
        self.combatDirection(combat) ||
        (row.sourcePose ? ORIGINAL_ART_DIRECTIONS[row.sourcePose.direction] : self.npcDirections.get(row.id)) ||
        String(visual.stage || 'SouthEast')
      const poseIdentity = combat ? self.combatIdentity(combat) : ''
      if (
        visual.animation === animation &&
        String(visual.stage) === stage &&
        (!combat || sprite.meta?.combatIdentity === poseIdentity) &&
        !sprite.loading &&
        sprite.meta?.authoritativeBodyContentIdentity === undefined
      )
        break
      visual.animation = animation
      visual.stage = stage
      await sprite.change(ownedCombatSpriteVisual(visual, !!combat))
      if (!owned()) return
      if (combat && !self.stopped && epoch === (self.npcVisualEpoch || 0)) sprite.meta.combatIdentity = poseIdentity
    }
    if (owned() && !self.stopped && epoch === (self.npcVisualEpoch || 0)) self.updateNpcPresentation()
  })()
    .catch(error => {
      if (owned() && !self.stopped && epoch === (self.npcVisualEpoch || 0)) throw error
    })
    .finally(() => {
      if (owned()) {
        if (self.stopped && generated) self.hideGeneratedNpcVisual(component)
        else self.reconcileManagedNpcSprites(entity)
      }
      if (self.npcSpriteLoads.get(entity) !== task) return
      self.npcSpriteLoads.delete(entity)
      // An epoch can change while an atlas is loading. Finish the old request,
      // then reconcile the current pose without attaching an obsolete sprite.
      if (
        owned() &&
        !self.stopped &&
        epoch !== (self.npcVisualEpoch || 0) &&
        self.npcEntities.get(entity.sourcePath) === entity
      )
        self.queueNpcAnimation(entity)
    })
  self.npcSpriteLoads.set(entity, task)
  self.trackGeneratedNpcLoad(entity, task)
  task.catch(error => {
    if (owned() && !self.stopped && epoch === (self.npcVisualEpoch || 0)) self.onRuntimeError(error)
  })
}

export function updateNpcPresentation(self: ClientEngine, elapsedMs = 0): void {
  const paused = self.authorityState?.pause?.paused === true
  self.originalNpcLifecycles?.refreshSprites()
  for (const [id, row] of self.npcPoses || []) {
    const entity = self.npcEntities.get(id),
      sprite = entity?.visual?.classes.current?.sprite
    if (!entity || !sprite) continue
    if ((entity as unknown as Record<string, unknown>).__clientFollowerControlled === true) {
      sprite.iso.visible =
        entity.map === self.map &&
        !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
        !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
        (self.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true)
      continue
    }
    let x = row.location[0],
      y = row.location[1]
    if (row.sourceBody) {
      originalNpcBodyVisual(entity, row.sourceBody)
      const offset = sprite.iso.offset,
        dx = row.sourceBody.screenOffset[0] - (offset?.x || 0),
        dy = row.sourceBody.screenOffset[1] - (offset?.y || 0)
      sprite.setPosition(x * 40 + dy + dx / 2, y * 40 + dy - dx / 2)
      applyOriginalNpcBodyFrame(sprite, row.sourceBody)
    } else if (row.sourcePose) {
      // Sprite.iso.offset already contributes screen pixels during projection.
      // Replace that authored offset with the exact server source offset,
      // using inverse plane coordinates, rather than adding it twice.
      const offset = sprite.iso.offset,
        dx = row.sourcePose.screenOffset[0] - (offset?.x || 0),
        dy = row.sourcePose.screenOffset[1] - (offset?.y || 0)
      sprite.setPosition(x * 40 + dy + dx / 2, y * 40 + dy - dx / 2)
      const animation = row.sourcePose.animation
      if (
        !sprite.loading &&
        animation &&
        entity.visual!.classes.current.animation ===
          (animation.mode === 'vault' ? 'Vault' : animation.mode === 'run' ? 'Run' : 'Walk')
      ) {
        if (animation.frame >= sprite.totalFrames)
          throw new Error('Authoritative source frame is outside the loaded NPC clip')
        sprite.setFrame(animation.frame)
      } else if (!sprite.loading && !animation && entity.visual!.classes.current.animation === 'Stand')
        sprite.setFrame(0)
    } else if (row.movement) {
      const lag = paused ? 0 : Math.min(row.movement.durationMs, Math.max(0, performance.now() - self.authorityReceivedAt))
      const fraction = Math.min(1, (row.movement.elapsedMs + lag) / Math.max(1, row.movement.durationMs))
      x = row.movement.from[0] + (row.movement.to[0] - row.movement.from[0]) * fraction
      y = row.movement.from[1] + (row.movement.to[1] - row.movement.from[1]) * fraction
    } else {
      const tween = npcVisualTweens.get(entity)
      if (tween && tween.walking) {
        if (!paused && elapsedMs > 0) {
          const walkReady = !sprite.loading && entity.visual?.classes.current?.animation === 'Walk'
          if (walkReady || tween.waitLoadMs >= 500) {
            tween.elapsedMs += elapsedMs
          } else {
            tween.waitLoadMs += elapsedMs
          }
        }
        const frac = Math.min(1, tween.elapsedMs / Math.max(1, tween.durationMs))
        x = tween.fromX + (tween.toX - tween.fromX) * frac
        y = tween.fromY + (tween.toY - tween.fromY) * frac
        tween.curX = x
        tween.curY = y
        if (frac >= 1) {
          tween.walking = false
          npcVisualTweens.delete(entity)
          self.queueNpcAnimation(entity)
        }
      }
    }
    if (!row.sourcePose && !row.sourceBody) {
      sprite.setPosition(x * 40 + (entity.base.offset?.x || 0), y * 40 + (entity.base.offset?.y || 0))
      if (!paused && elapsedMs > 0 && !sprite.loading && !(entity.scriptOff ?? entity.base.flags.has('Off')))
        sprite.update(elapsedMs)
    }
    sprite.iso.visible =
      entity.map === self.map &&
      !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
      !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
      (self.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true)
  }
}

export function originalFloatingSpeechMatches(self: ClientEngine, 
  event: OriginalFloatingSpeechEnvelope,
  snapshot: AuthoritySnapshot | null | undefined,
): boolean {
  return (
    !!snapshot &&
    snapshot.originalFloatingSpeech?.sessionId === event.sessionId &&
    snapshot.scriptEpoch === event.scriptEpoch &&
    snapshot.mapEpoch === event.mapEpoch &&
    snapshot.mapId === event.mapId &&
    event.revision <= snapshot.revision
  )
}

export function disposeOriginalFloatingSpeech(self: ClientEngine, preserve?: AuthoritySnapshot): void {
  const controller = self.originalFloatingSpeech
  self.originalFloatingSpeech = undefined
  self.originalFloatingSpeechContext = undefined
  self.originalFloatingSpeechPending = (self.originalFloatingSpeechPending ?? []).filter(row =>
    self.originalFloatingSpeechMatches(row.event, preserve),
  )
  self.originalFloatingSpeechVisualReady = Promise.resolve()
  controller?.dispose()
}
