import { rendererProfile } from '../../shared/profiler/runtime'
import { isOwnerAuthority, syncRemoteCoopAvatars } from './session-and-world'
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

export function applyOriginalFloatingSpeechProjection(self: ClientEngine, snapshot: AuthoritySnapshot): void {
  if (snapshot.originalFloatingSpeech === undefined) {
    self.disposeOriginalFloatingSpeech()
    return
  }
  const state = readOriginalFloatingSpeechState(snapshot.originalFloatingSpeech),
    world = self.world,
    map = self.map,
    root = map.rootGroup,
    parent = self.scene.pixi?.stage
  const mapEpoch = snapshot.mapEpoch
  if (typeof mapEpoch !== 'number' || !Number.isSafeInteger(mapEpoch) || mapEpoch < 1 || snapshot.mapId !== map.id)
    throw new Error('Original floating-speech map epoch is unsupported')
  if (!root || root.destroyed || !parent || parent.destroyed)
    throw new Error('Original floating-speech map renderer is not ready')
  let context = self.originalFloatingSpeechContext
  if (!context) {
    context = { world, map, scriptEpoch: snapshot.scriptEpoch, mapEpoch, sessionId: state.sessionId }
    self.originalFloatingSpeechContext = context
    const retained = context,
      manager = world.entityManager,
      registry = manager.entities
    const current = () =>
      !self.stopped &&
      self.originalFloatingSpeechContext === retained &&
      self.world === world &&
      self.gameEngine.world === world &&
      self.map === map &&
      map.world === world &&
      world.entityManager === manager &&
      manager.entities === registry &&
      world.maps.get(map.id!) === map &&
      map.rootGroup === root &&
      !root.destroyed &&
      self.scene.pixi?.stage === parent &&
      !parent.destroyed &&
      self.authorityState?.mapId === map.id &&
      self.authorityState?.scriptEpoch === retained.scriptEpoch &&
      self.authorityState?.mapEpoch === retained.mapEpoch &&
      self.authorityState?.originalFloatingSpeech?.sessionId === retained.sessionId
    self.originalFloatingSpeechVisualReady = loadClientOriginalFloatingSpeechFont(self.assetLoader, state)
      .then(font => {
        if (!current()) {
          font.dispose()
          return
        }
        let controller: ClientOriginalFloatingSpeech
        try {
          controller = new ClientOriginalFloatingSpeech({
            parent,
            font,
            isCurrent: current,
            actor: row => {
              if (!current()) return null
              const projected = self.npcEntities?.get(row.id) ?? self.combatEntities?.get(row.id)
              const unique = () => {
                let found: Entity | null = null
                for (const value of registry.values())
                  if (value.sourcePath === row.id) {
                    if (found) return null
                    found = value
                  }
                return found
              }
              const entity = unique()
              if (!entity || (projected && projected !== entity)) return null
              if (
                entity.manager !== manager ||
                entity.map !== map ||
                !entity.base ||
                !entity.critter ||
                entity.base.type !== 'Npc' ||
                entity.base.prototype !== row.prototypeId ||
                !entity.id ||
                manager.entities.get(entity.id) !== entity
              )
                return null
              const lease = manager.captureEntityAllocation(entity),
                base = entity.base,
                critter = entity.critter,
                runtimeId = entity.id
              return {
                isCurrent: () =>
                  current() &&
                  lease.isCurrent() &&
                  entity.map === map &&
                  entity.base === base &&
                  entity.critter === critter &&
                  entity.id === runtimeId &&
                  entity.sourcePath === row.id &&
                  manager.entities.get(runtimeId) === entity &&
                  unique() === entity &&
                  !!self.authorityState?.originalFloatingSpeech?.actors.some(
                    actor => actor.id === row.id && actor.allocationId === row.allocationId,
                  ),
              }
            },
          })
        } catch (error) {
          font.dispose()
          throw error
        }
        if (!current()) {
          controller.dispose()
          return
        }
        self.originalFloatingSpeech = controller
        const latest = self.authorityState!
        controller.synchronize(readOriginalFloatingSpeechState(latest.originalFloatingSpeech!), {
          revision: latest.revision,
          scriptEpoch: retained.scriptEpoch,
          mapEpoch: retained.mapEpoch,
          mapId: map.id!,
        })
      })
      .catch(error => {
        if (self.originalFloatingSpeechContext === retained && !self.stopped) self.onRuntimeError(error)
      })
  } else
    self.originalFloatingSpeech?.synchronize(state, {
      revision: snapshot.revision,
      scriptEpoch: snapshot.scriptEpoch,
      mapEpoch,
      mapId: snapshot.mapId,
    })
}

export function receiveOriginalFloatingSpeech(self: ClientEngine, value: OriginalFloatingSpeechEnvelope, receivedAt: number): void {
  const event = readOriginalFloatingSpeechEnvelope(value),
    snapshot = self.authority?.snapshot ?? self.authorityState
  if (self.stopped || !self.originalFloatingSpeechMatches(event, snapshot)) return
  if (!Number.isInteger(receivedAt) || receivedAt < 0 || receivedAt > 0xffffffff)
    throw new Error('Original floating-speech receipt clock is unsupported')
  const pending = (self.originalFloatingSpeechPending ??= [])
  if (pending.length >= 256) throw new Error('Original floating-speech pending channel exhausted')
  pending.push({ event, receivedAt })
}

export function renderOriginalFloatingSpeech(self: ClientEngine, now: number, view: OriginalFloatingSpeechViewport): void {
  const controller = self.originalFloatingSpeech
  if (!controller || self.stopped || self.mapLoading) return
  const pending = self.originalFloatingSpeechPending
  self.originalFloatingSpeechPending = []
  for (const row of pending) {
    if (self.originalFloatingSpeech !== controller) return
    if (self.originalFloatingSpeechMatches(row.event, self.authorityState))
      controller.accept(row.event, row.receivedAt, view)
    else if (self.originalFloatingSpeechMatches(row.event, self.authority?.snapshot))
      self.originalFloatingSpeechPending.push(row)
  }
  if (self.originalFloatingSpeech === controller) controller.frame(now, view)
}

export function disposeScriptEyeCandy(self: ClientEngine, clearPending = true): void {
  const controller = self.scriptEyeCandy,
    groups = self.scriptEyeCandyGroups
  self.scriptEyeCandy = undefined
  self.scriptEyeCandyGroups = undefined
  self.scriptEyeCandyContext = undefined
  if (clearPending) self.scriptEyeCandyPending = []
  const failures: unknown[] = []
  try {
    controller?.dispose()
  } catch (error) {
    failures.push(error)
  }
  try {
    groups?.dispose()
  } catch (error) {
    failures.push(error)
  }
  if (failures.length) throw new AggregateError(failures, 'Script EyeCandy renderer disposal failed')
}

export function applyScriptEyeCandyProjection(self: ClientEngine, snapshot: AuthoritySnapshot): void {
  self.eyeCandyRemovalPending = (self.eyeCandyRemovalPending ?? []).filter(
    event =>
      event.epoch === snapshot.scriptEpoch && event.mapId === snapshot.mapId && event.mapEpoch === snapshot.mapEpoch,
  )
  if (!snapshot.scriptEyeCandy?.catalog && !snapshot.spellEyeCandy?.catalog) self.eyeCandyRemovalPending = []
  if (snapshot.scriptEyeCandy?.catalog && snapshot.spellEyeCandy?.catalog) {
    self.disposeScriptEyeCandy(false)
    return
  }
  if (snapshot.scriptEyeCandy === undefined) {
    self.disposeScriptEyeCandy()
    return
  }
  const state = readScriptEyeCandyState(snapshot.scriptEyeCandy)
  if (!state.catalog) {
    self.disposeScriptEyeCandy()
    return
  }
  const world = self.world,
    map = self.map,
    root = map.rootGroup,
    previous = self.scriptEyeCandyContext
  if (!root || root.destroyed) throw new Error('Script EyeCandy map renderer is not ready')
  if (
    !previous ||
    previous.world !== world ||
    previous.map !== map ||
    previous.epoch !== snapshot.scriptEpoch ||
    previous.mapEpoch !== snapshot.mapEpoch
  ) {
    self.disposeScriptEyeCandy(false)
    const context = { world, map, epoch: snapshot.scriptEpoch, mapEpoch: snapshot.mapEpoch },
      manager = world.entityManager
    const groups = createScriptEyeCandySpriteGroups(root)
    self.scriptEyeCandyContext = context
    self.scriptEyeCandyGroups = groups
    const current = () =>
      !self.stopped &&
      self.scriptEyeCandyContext === context &&
      self.world === world &&
      self.gameEngine.world === world &&
      self.map === map &&
      world.maps.get(map.id!) === map &&
      map.rootGroup === root &&
      !root.destroyed &&
      !groups.disposed &&
      self.authorityState?.scriptEpoch === context.epoch &&
      self.authorityState?.mapEpoch === context.mapEpoch
    self.scriptEyeCandy = new ClientScriptEyeCandy({
      epoch: context.epoch,
      mapId: map.id!,
      mapEpoch: context.mapEpoch,
      isCurrent: current,
      load: createScriptEyeCandyResourceLoader(self.assetLoader),
      create: (kind, slot) => groups.create(kind, slot),
      actor: (id, incarnation): ScriptEyeCandyActorBinding | null => {
        if (
          !current() ||
          !self.authorityState?.scriptEyeCandy?.actors.some(row => row.id === id && row.incarnation === incarnation)
        )
          return null
        const entity =
          id === self.player?.id
            ? self.player
            : (self.combatEntities?.get(id) ?? self.npcEntities?.get(id) ?? manager.entities.get(id))
        if (!entity || entity.manager !== manager || entity.map !== map || !entity.base || !entity.critter)
          return null
        const base = entity.base,
          critter = entity.critter,
          lease = manager.captureEntityAllocation(entity)
        const isCurrent = () =>
          current() &&
          lease.isCurrent() &&
          entity.map === map &&
          entity.base === base &&
          entity.critter === critter &&
          !!self.authorityState?.scriptEyeCandy?.actors.some(row => row.id === id && row.incarnation === incarnation)
        let last: ScriptEyeCandyPose | null = null
        const pose = (): ScriptEyeCandyPose => {
          if (!isCurrent()) throw new Error('Script EyeCandy actor allocation was retired')
          const sprite = entity.visual?.classes.current?.sprite,
            iso = sprite?.iso
          if (!iso || iso.destroyed) {
            if (last) return { ...last, visible: false }
            throw new Error('Script EyeCandy actor artwork is not attached')
          }
          let parent = iso.parent,
            depth = 0
          while (parent && parent !== root && depth++ < 64) parent = parent.parent
          if (parent !== root) throw new Error('Script EyeCandy actor artwork belongs to another map renderer')
          const scale = Math.abs(iso.scale.x)
          if (
            !Number.isFinite(scale) ||
            scale <= 0 ||
            Math.abs(scale - Math.abs(iso.scale.y)) > 1e-8 ||
            iso.rotation !== 0 ||
            iso.skew.x ||
            iso.skew.y
          )
            throw new Error('Script EyeCandy actor transform is unsupported')
          const offset = iso.offset ?? base.offset,
            ox = offset?.x ?? 0,
            oy = offset?.y ?? 0
          // The existing isometric world already supplies the native origin
          // bridge. Do not add the source +40/+20 a second time. Wading
          // moves overlay geometry without applying the body water filter.
          const wading = effectiveWading(entity) && !base.flags.has('WaterWalking')
          last = {
            x: iso.isoX - iso.isoY + ox,
            y: (iso.isoX + iso.isoY) / 2 + oy + (wading ? 15 : 0),
            depth: iso.zIndex,
            scale,
            visible:
              !(entity.scriptOff ?? base.flags.has('Off')) &&
              !base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
              (self.scene.roofLayer?.isInteriorVisible(base.location, true) ?? true),
          }
          return last
        }
        if (!entity.visual?.classes.current?.sprite?.iso?.parent) return null
        return { allocation: entity, isCurrent, pose }
      },
      fault: error => {
        if (self.scriptEyeCandyContext === context && !self.stopped) self.onRuntimeError(error)
      },
    })
  }
  const controller = self.scriptEyeCandy!
  controller.synchronize(state, snapshot.revision)
  if (self.scriptEyeCandy !== controller) return
  const pending = self.scriptEyeCandyPending ?? []
  self.scriptEyeCandyPending = []
  const actions: EyeCandyPlaybackAction[] = [
    ...pending.map(event => ({ namespace: 'script' as const, event })),
    ...(self.eyeCandyRemovalPending ?? []).map(event => ({ namespace: 'overlay' as const, event })),
  ]
  self.eyeCandyRemovalPending = []
  for (const action of actions.sort((a, b) => a.event.sequence - b.event.sequence)) {
    if (self.scriptEyeCandy !== controller) break
    if (action.namespace === 'overlay') controller.acceptRemoval(action.event)
    else controller.accept(action.event)
  }
}

export function receiveScriptEyeCandy(self: ClientEngine, value: ScriptEyeCandyEvent): void {
  const event = readScriptEyeCandyEvent(value),
    snapshot = self.authority?.snapshot ?? self.authorityState
  if (self.stopped || !snapshot || event.epoch < snapshot.scriptEpoch) return
  if (
    !snapshot.scriptEyeCandy?.catalog ||
    event.epoch !== snapshot.scriptEpoch ||
    event.mapId !== snapshot.mapId ||
    event.mapEpoch !== snapshot.mapEpoch ||
    event.catalogIdentity !== snapshot.scriptEyeCandy.catalog.identity
  )
    throw new Error('Script EyeCandy has no current public snapshot context')
  if (snapshot.originalOverlays !== undefined)
    throw new Error('Selected source overlay state does not admit script transients')
  if (
    snapshot.spellEyeCandy?.catalog &&
    self.spellEyeCandyShared &&
    self.spellEyeCandy &&
    self.spellEyeCandyContext?.epoch === event.epoch &&
    self.spellEyeCandyContext.mapEpoch === event.mapEpoch &&
    self.spellEyeCandyContext.map.id === event.mapId
  ) {
    self.spellEyeCandy.accept({ namespace: 'script', event })
    return
  }
  if (
    !snapshot.spellEyeCandy?.catalog &&
    self.scriptEyeCandy &&
    self.scriptEyeCandyContext?.epoch === event.epoch &&
    self.scriptEyeCandyContext.mapEpoch === event.mapEpoch &&
    self.scriptEyeCandyContext.map.id === event.mapId
  ) {
    self.scriptEyeCandy.accept(event)
    return
  }
  const pending = (self.scriptEyeCandyPending ??= [])
  if (
    pending.length +
      (snapshot.spellEyeCandy?.catalog ? (self.spellEyeCandyPending?.length ?? 0) : 0) +
      (self.eyeCandyRemovalPending?.length ?? 0) >=
    1000
  )
    throw new Error('Script EyeCandy map attachment queue exhausted')
  pending.push(event)
}

export function disposeSpellEyeCandy(self: ClientEngine, clearPending = true): void {
  const controller = self.spellEyeCandy,
    original = self.originalOverlayPlayback,
    groups = self.spellEyeCandyGroups,
    resources = self.spellEyeCandyResources
  self.originalOverlayPlayback = undefined
  self.spellEyeCandy = undefined
  self.spellEyeCandyGroups = undefined
  self.spellEyeCandyResources = undefined
  self.spellEyeCandyContext = undefined
  self.spellEyeCandyShared = false
  if (clearPending) self.spellEyeCandyPending = []
  const failures: unknown[] = []
  try {
    original?.dispose()
  } catch (error) {
    failures.push(error)
  }
  try {
    controller?.dispose()
  } catch (error) {
    failures.push(error)
  }
  try {
    resources?.dispose()
  } catch (error) {
    failures.push(error)
  }
  try {
    groups?.dispose()
  } catch (error) {
    failures.push(error)
  }
  if (failures.length) throw new AggregateError(failures, 'Script EyeCandy renderer disposal failed')
}

export function applySpellEyeCandyProjection(self: ClientEngine, snapshot: AuthoritySnapshot): void {
  if (snapshot.spellEyeCandy === undefined) {
    self.disposeSpellEyeCandy()
    return
  }
  const state = readSpellEyeCandyState(snapshot.spellEyeCandy)
  if (!state.catalog) {
    self.disposeSpellEyeCandy()
    return
  }
  const source =
    snapshot.originalOverlays === undefined ? null : readOriginalOverlayPresentation(snapshot.originalOverlays)
  const shared = snapshot.scriptEyeCandy?.catalog
    ? readEyeCandyPlaybackState({ script: snapshot.scriptEyeCandy, spell: state })
    : null
  const world = self.world,
    map = self.map,
    root = map.rootGroup,
    previous = self.spellEyeCandyContext
  if (!root || root.destroyed) throw new Error('Script EyeCandy map renderer is not ready')
  if (
    !previous ||
    previous.world !== world ||
    previous.map !== map ||
    previous.epoch !== snapshot.scriptEpoch ||
    previous.mapEpoch !== snapshot.mapEpoch ||
    self.spellEyeCandyShared !== !!shared ||
    !!self.originalOverlayPlayback !== !!source
  ) {
    self.disposeSpellEyeCandy(false)
    const context = { world, map, epoch: snapshot.scriptEpoch, mapEpoch: snapshot.mapEpoch },
      manager = world.entityManager,
      sourceRegistry = source ? manager.entities : null
    const groups = createScriptEyeCandySpriteGroups(root)
    self.spellEyeCandyContext = context
    self.spellEyeCandyGroups = groups
    self.spellEyeCandyShared = !!shared
    const admittedActor = (id: string, incarnation: string) =>
      !!self.authorityState?.spellEyeCandy?.actors.some(row => row.id === id && row.incarnation === incarnation) &&
      (!shared ||
        !!self.authorityState?.scriptEyeCandy?.actors.some(row => row.id === id && row.incarnation === incarnation))
    const current = () =>
      !self.stopped &&
      self.spellEyeCandyContext === context &&
      self.world === world &&
      self.gameEngine.world === world &&
      world.entityManager === manager &&
      (!source || manager.entities === sourceRegistry) &&
      self.map === map &&
      world.maps.get(map.id!) === map &&
      map.rootGroup === root &&
      !root.destroyed &&
      !groups.disposed &&
      self.authorityState?.scriptEpoch === context.epoch &&
      self.authorityState?.mapEpoch === context.mapEpoch
    const resources = createPreparedSpellEyeCandyResources(self.assetLoader, state.catalog)
    void resources.ready.catch(error => {
      if (self.spellEyeCandyContext !== context || self.stopped) return
      const diagnostic = (value: unknown, fallback: string) => {
        try {
          return errorMessage(value).slice(0, 512)
        } catch {
          return fallback
        }
      }
      let cause: unknown = error
      try {
        if (!(error instanceof Error)) cause = new Error(diagnostic(error, 'Spell resource preparation failed'))
      } catch {
        cause = new Error('Spell resource preparation failed')
      }
      try {
        if (current()) self.onRuntimeError(cause)
      } catch (failure) {
        // Normal stop clears the old context; a reentrant observer may have
        // installed a defined replacement which this old failure cannot edit.
        if (self.spellEyeCandyContext && self.spellEyeCandyContext !== context) return
        // The genuine hook records its terminal cause first. Late observer
        // detail is best effort, including non-coercible thrown values; this
        // detached catch handler must itself always resolve.
        try {
          self.runtimeError = `${self.runtimeError || diagnostic(error, 'Spell resource preparation failed')}; spell resource error observer failed: ${diagnostic(failure, 'Unprintable observer failure')}`
        } catch {}
      }
    })
    if (!current()) {
      resources.dispose()
      return
    }
    self.spellEyeCandyResources = resources
    const Controller = shared ? ClientEyeCandyPool : ClientSpellEyeCandy
    const host: ClientScriptEyeCandyHost = {
      epoch: context.epoch,
      mapId: map.id!,
      mapEpoch: context.mapEpoch,
      isCurrent: current,
      load: resources.load,
      create: (kind, slot) => groups.create(kind, slot),
      actor: (id, incarnation): ScriptEyeCandyActorBinding | null => {
        if (!current() || !admittedActor(id, incarnation)) return null
        const projected =
          id === self.player?.id ? self.player : (self.combatEntities?.get(id) ?? self.npcEntities?.get(id))
        // Fixed retail objects are indexed by basename in Manager, while
        // authority IDs are full source paths. Resolve that path uniquely and
        // retain the actual Manager allocation for the whole playback lease.
        const matches =
          id === self.player?.id
            ? [self.player]
            : [...manager.entities.values()].filter(entity => entity.sourcePath === id)
        if (matches.length !== 1 || (projected && projected !== matches[0])) return null
        const entity = matches[0]!
        if (
          entity.manager !== manager ||
          entity.map !== map ||
          !entity.base ||
          !entity.critter ||
          (entity !== self.player && entity.sourcePath !== id) ||
          !entity.id ||
          manager.entities.get(entity.id) !== entity
        )
          return null
        const base = entity.base,
          critter = entity.critter,
          runtimeId = entity.id,
          sourcePath = entity.sourcePath,
          lease = manager.captureEntityAllocation(entity)
        const isCurrent = () =>
          current() &&
          lease.isCurrent() &&
          entity.map === map &&
          entity.base === base &&
          entity.critter === critter &&
          entity.id === runtimeId &&
          entity.sourcePath === sourcePath &&
          manager.entities.get(runtimeId) === entity &&
          admittedActor(id, incarnation)
        let last: ScriptEyeCandyPose | null = null
        const pose = (): ScriptEyeCandyPose => {
          if (!isCurrent()) throw new Error('Script EyeCandy actor allocation was retired')
          const sprite = entity.visual?.classes.current?.sprite,
            iso = sprite?.iso
          if (!iso || iso.destroyed) {
            if (last) return { ...last, visible: false }
            throw new Error('Script EyeCandy actor artwork is not attached')
          }
          let parent = iso.parent,
            depth = 0
          while (parent && parent !== root && depth++ < 64) parent = parent.parent
          if (parent !== root) throw new Error('Script EyeCandy actor artwork belongs to another map renderer')
          const scale = Math.abs(iso.scale.x)
          if (
            !Number.isFinite(scale) ||
            scale <= 0 ||
            Math.abs(scale - Math.abs(iso.scale.y)) > 1e-8 ||
            iso.rotation !== 0 ||
            iso.skew.x ||
            iso.skew.y
          )
            throw new Error('Script EyeCandy actor transform is unsupported')
          const offset = iso.offset ?? base.offset,
            ox = offset?.x ?? 0,
            oy = offset?.y ?? 0
          // The existing isometric world already supplies the native origin
          // bridge. Do not add the source +40/+20 a second time. Wading
          // moves overlay geometry without applying the body water filter.
          const wading = effectiveWading(entity) && !base.flags.has('WaterWalking')
          if (source && (effectiveWading(entity) || base.flags.hasAny(['Shrunk', 'Wading', 'WaterWalking'])))
            throw new Error('Selected source overlay geometry requires its admitted dry, unshrunk actor')
          last = {
            x: iso.isoX - iso.isoY + ox,
            y: (iso.isoX + iso.isoY) / 2 + oy + (wading ? 15 : 0),
            depth: iso.zIndex,
            scale,
            visible:
              !(entity.scriptOff ?? base.flags.has('Off')) &&
              !base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
              (self.scene.roofLayer?.isInteriorVisible(base.location, true) ?? true),
          }
          return last
        }
        if (!entity.visual?.classes.current?.sprite?.iso?.parent) return null
        return { allocation: entity, isCurrent, pose }
      },
      fault: error => {
        if (self.spellEyeCandyContext === context && !self.stopped) self.onRuntimeError(error)
      },
    }
    self.spellEyeCandy = new Controller(host)
    if (source) self.originalOverlayPlayback = new ClientOriginalOverlayPlayback(host)
  }
  const controller = self.spellEyeCandy!
  controller.synchronize(shared ?? state, snapshot.revision)
  if (self.spellEyeCandy !== controller) return
  if (source) {
    self.originalOverlayPlayback!.synchronize(source, state, snapshot.revision)
    self.spellEyeCandyPending = []
    self.scriptEyeCandyPending = []
    self.eyeCandyRemovalPending = []
    return
  }
  const pending = self.spellEyeCandyPending ?? []
  self.spellEyeCandyPending = []
  if (shared) {
    const combined: EyeCandyPlaybackAction[] = [
      ...(self.scriptEyeCandyPending ?? []).map(event => ({ namespace: 'script' as const, event })),
      ...pending.map(event => ({ namespace: 'spell' as const, event })),
      ...(self.eyeCandyRemovalPending ?? []).map(event => ({ namespace: 'overlay' as const, event })),
    ].sort((a, b) => a.event.sequence - b.event.sequence)
    self.scriptEyeCandyPending = []
    self.eyeCandyRemovalPending = []
    for (const event of combined) {
      if (self.spellEyeCandy !== controller) break
      controller.accept(event)
    }
  } else {
    const actions: EyeCandyPlaybackAction[] = [
      ...pending.map(event => ({ namespace: 'spell' as const, event })),
      ...(self.eyeCandyRemovalPending ?? []).map(event => ({ namespace: 'overlay' as const, event })),
    ]
    self.eyeCandyRemovalPending = []
    for (const action of actions.sort((a, b) => a.event.sequence - b.event.sequence)) {
      if (self.spellEyeCandy !== controller) break
      if (action.namespace === 'overlay') controller.acceptRemoval(action.event)
      else controller.accept(action.event)
    }
  }
}

export function receiveSpellEyeCandy(self: ClientEngine, value: ScriptEyeCandyEvent): void {
  const event = readSpellEyeCandyEvent(value),
    snapshot = self.authority?.snapshot ?? self.authorityState
  if (self.stopped || !snapshot || event.epoch < snapshot.scriptEpoch) return
  if (
    !snapshot.spellEyeCandy?.catalog ||
    event.epoch !== snapshot.scriptEpoch ||
    event.mapId !== snapshot.mapId ||
    event.mapEpoch !== snapshot.mapEpoch ||
    event.catalogIdentity !== snapshot.spellEyeCandy.catalog.identity
  )
    throw new Error('Script EyeCandy has no current public snapshot context')
  if (snapshot.originalOverlays !== undefined) return
  if (
    self.spellEyeCandy &&
    self.spellEyeCandyShared === !!snapshot.scriptEyeCandy?.catalog &&
    self.spellEyeCandyContext?.epoch === event.epoch &&
    self.spellEyeCandyContext.mapEpoch === event.mapEpoch &&
    self.spellEyeCandyContext.map.id === event.mapId
  ) {
    self.spellEyeCandy.accept(self.spellEyeCandyShared ? { namespace: 'spell', event } : event)
    return
  }
  const pending = (self.spellEyeCandyPending ??= [])
  if (
    pending.length +
      (snapshot.scriptEyeCandy?.catalog ? (self.scriptEyeCandyPending?.length ?? 0) : 0) +
      (self.eyeCandyRemovalPending?.length ?? 0) >=
    1000
  )
    throw new Error('Script EyeCandy map attachment queue exhausted')
  pending.push(event)
}

export function receiveEyeCandyRemoval(self: ClientEngine, value: EyeCandyRemovalEvent): void {
  const event = readEyeCandyRemovalEvent(value),
    snapshot = self.authority?.snapshot ?? self.authorityState
  if (self.stopped || !snapshot || event.epoch < snapshot.scriptEpoch) return
  const state = snapshot.scriptEyeCandy?.catalog ? snapshot.scriptEyeCandy : snapshot.spellEyeCandy
  if (
    !state?.catalog ||
    event.epoch !== snapshot.scriptEpoch ||
    event.mapId !== snapshot.mapId ||
    event.mapEpoch !== snapshot.mapEpoch ||
    !state.actors.some(actor => actor.id === event.actorId && actor.incarnation === event.actorIncarnation) ||
    (event.revision <= snapshot.revision && event.animationMs > state.animationMs)
  )
    throw new Error('Overlay removal has no current public snapshot context')
  if (snapshot.originalOverlays !== undefined) return
  const controller = snapshot.spellEyeCandy?.catalog ? self.spellEyeCandy : self.scriptEyeCandy,
    context = snapshot.spellEyeCandy?.catalog ? self.spellEyeCandyContext : self.scriptEyeCandyContext
  if (
    controller &&
    (!snapshot.spellEyeCandy?.catalog || self.spellEyeCandyShared === !!snapshot.scriptEyeCandy?.catalog) &&
    context?.epoch === event.epoch &&
    context.mapEpoch === event.mapEpoch &&
    context.map.id === event.mapId
  ) {
    controller.acceptRemoval(event)
    return
  }
  const pending = (self.eyeCandyRemovalPending ??= [])
  if (pending.length + (self.spellEyeCandyPending?.length ?? 0) + (self.scriptEyeCandyPending?.length ?? 0) >= 1000)
    throw new Error('Overlay removal map attachment queue exhausted')
  pending.push(event)
}

export function applyObjectLightProjection(self: ClientEngine, snapshot: AuthoritySnapshot): void {
  if (snapshot.objectLights == null) {
    self.disposeObjectLights()
    return
  }
  const projection = readLightProjection(snapshot.objectLights)
  if (
    projection.epoch !== snapshot.scriptEpoch ||
    projection.mapId !== snapshot.mapId ||
    projection.revision !== snapshot.revision
  )
    throw new Error('Object light projection has a different world timeline')
  const world = self.world,
    map = self.map
  const layer = projection.ambient
    ? self.scene.ensureObjectLightLayer(map, projection.ambient)
    : self.scene.lightLayer
  if (!layer) {
    if (projection.emitters.length)
      throw new Error('Authoritative object lights require a supported map ambient environment')
    self.disposeObjectLights()
    return
  }
  const previous = self.objectLightContext
  if (
    !previous ||
    previous.world !== world ||
    previous.map !== map ||
    previous.layer !== layer ||
    previous.epoch !== projection.epoch ||
    previous.mapEpoch !== snapshot.mapEpoch
  ) {
    self.disposeObjectLights()
    const context = { world, map, layer, epoch: projection.epoch, mapEpoch: snapshot.mapEpoch }
    self.objectLightContext = context
    self.objectLightAdapter = new ClientObjectLights({
      layer,
      epoch: context.epoch,
      mapId: map.id!,
      isCurrent: () =>
        !self.stopped &&
        self.objectLightContext === context &&
        self.world === world &&
        self.map === map &&
        self.scene.lightLayer === layer &&
        !layer.destroyed &&
        self.authorityState?.scriptEpoch === context.epoch &&
        self.authorityState?.mapEpoch === context.mapEpoch,
      loadResource: createObjectLightResourceLoader(self.assetLoader),
    })
  }
  const adapter = self.objectLightAdapter!
  self.objectLightVisualReady = adapter.apply(projection)
  self.objectLightVisualReady.catch(error => {
    if (!self.stopped && self.objectLightAdapter === adapter) self.onRuntimeError(error)
  })
}

export function synchronizePositionPresentation(self: ClientEngine, snapshot: AuthoritySnapshot): void {
  const marker = self.positionSnapshotMarker(snapshot),
    previous = self.positionMarker ?? (self.authorityState && self.positionSnapshotMarker(self.authorityState))
  if (self.authorityState && (previous !== undefined) !== (marker !== undefined))
    throw new Error('Position presentation profile changed within the authority session')
  if (!marker) return
  if (previous && (marker.worldId !== previous.worldId || marker.positionEpoch < previous.positionEpoch))
    throw new Error('Position presentation authority lifetime regressed or changed')
  if (!self.positionPresentation || self.positionMarker?.positionEpoch !== marker.positionEpoch) {
    self.positionPresentation?.dispose()
    self.positionRendererContext = null
    self.positionRendererWorld = undefined
    self.positionAcknowledged = 0
    self.positionMapSnapshots = []
    self.positionTransitionFinishing = false
    self.positionStageReady = false
    const context = self.positionContext(marker)
    let journal: ClientPositionPresentation
    const stage = (kind: 'roof' | 'wall' | 'camera', event: PositionPresentationEvent) => {
      if (self.positionPresentation !== journal || !self.positionRendererReady(event))
        throw new Error('Position presentation renderer was retired')
      if (kind === 'roof') self.scene.refreshPositionRoof(event.mapId, event.location)
      else if (kind === 'wall') self.scene.refreshPositionWall(event.mapId, event.location)
      else self.scene.capturePositionCamera(event.mapId, event.location)
    }
    journal = new ClientPositionPresentation(
      {
        context: () => self.positionRendererContext,
        ready: current => self.positionPresentation === journal && self.positionRendererReady(current),
        roof: event => stage('roof', event),
        wall: event => stage('wall', event),
        camera: event => stage('camera', event),
      },
      context,
    )
    self.positionPresentation = journal
    self.scene?.configurePositionPresentation?.(true)
  }
  self.positionMarker = marker
}

export function positionRendererReady(self: ClientEngine, context: PositionPresentationContext): boolean {
  return !!(
    !self.stopped &&
    self.ready &&
    !self.mapLoading &&
    (!self.mapActivationPending || self.positionStageReady) &&
    self.world &&
    self.positionRendererWorld === self.world &&
    self.gameEngine.world === self.world &&
    self.map &&
    self.world.maps.get(self.map.id) === self.map &&
    self.map.world === self.world &&
    self.map.id === context.mapId &&
    self.activeMapEpoch === context.mapEpoch &&
    self.positionRendererContext?.worldId === context.worldId &&
    self.positionRendererContext.positionEpoch === context.positionEpoch
  )
}

export function completePositionRendererContext(self: ClientEngine, snapshot: AuthoritySnapshot | undefined): void {
  if (
    !snapshot ||
    !self.positionPresentation ||
    self.stopped ||
    !self.ready ||
    self.mapLoading ||
    (self.mapActivationPending && !self.positionStageReady)
  )
    return
  const marker = self.positionSnapshotMarker(snapshot)
  if (
    !marker ||
    marker.mapId !== self.map?.id ||
    marker.mapEpoch !== self.activeMapEpoch ||
    self.map.world !== self.world ||
    self.gameEngine.world !== self.world
  )
    return
  self.positionRendererContext = self.positionContext(marker)
  self.positionRendererWorld = self.world
  self.drainPositionPresentation()
}

export function drainPositionPresentation(self: ClientEngine): void {
  const journal = self.positionPresentation
  if (!journal) return
  journal.drain()
  if (self.positionPresentation !== journal || self.stopped) return
  const acknowledgement = journal.acknowledgement()
  if (acknowledgement.sequence > (self.positionAcknowledged || 0)) {
    if (!self.authority) throw new Error('Position presentation has no authoritative owner transport')
    self.authority.acknowledgePosition(acknowledgement)
    // Transport callbacks can synchronously replace the checkpoint session.
    // An old completion must not advance its replacement's watermark.
    if (self.positionPresentation !== journal || self.stopped) return
    self.positionAcknowledged = Math.max(self.positionAcknowledged || 0, acknowledgement.sequence)
  }
}

export function disposePositionPresentation(self: ClientEngine): void {
  self.positionPresentation?.dispose()
  self.positionPresentation = undefined
  self.positionMarker = undefined
  self.positionRendererContext = null
  self.positionRendererWorld = undefined
  self.positionAcknowledged = 0
  self.positionMapSnapshots = []
  self.positionTransitionFinishing = false
  self.positionStageReady = false
  self.scene?.configurePositionPresentation?.(false)
}

export function applyAuthoritySnapshot(self: ClientEngine, snapshot: AuthoritySnapshot) {
  const profileSpan = rendererProfile.begin('snapshot', 'Apply snapshot')
  try {
    if (self.stopped) return
    const movementModes = readSnapshotMovementModes(snapshot)
    if (self.authorityState && (self.authorityState.movementModes !== undefined) !== (movementModes !== undefined))
      throw new Error('Authoritative movement request profile changed')
    if (movementModes) snapshot = { ...snapshot, movementModes }
    // Detach the optional native pose before any map/entity state is changed.
    // Leave absent-field legacy snapshots and their identity unchanged.
    let sourceActors: AuthoritySnapshot['actors'] | undefined
    for (let index = 0; index < snapshot.actors.length; index++) {
      const actor = snapshot.actors[index],
        sourcePose = readActorSourcePose(actor)
      if (sourcePose !== undefined) {
        sourceActors ??= [...snapshot.actors]
        sourceActors[index] = { ...actor, sourcePose }
      }
    }
    if (sourceActors) snapshot = { ...snapshot, actors: sourceActors }
    validateResourcesTimeline(readResourcesSnapshot(snapshot.resources), self.authorityState?.resources)
    readCritterTerrainSnapshot(snapshot.critterTerrain, publishedCritterTerrainIds(snapshot))
    readManagedNpcSnapshot(snapshot.managedNpcs)
    const generated = readGeneratedNpcSnapshot(snapshot.generatedNpcs)
    validateGeneratedNpcTimeline(generated, self.authorityState?.generatedNpcs)
    const native = readNativeItemSnapshot(snapshot.nativeItems)
    const containers = readNativeContainerSnapshot(snapshot.nativeContainers)
    const bloodField = Object.getOwnPropertyDescriptor(snapshot, 'nativeBlood')
    if (bloodField && !Object.hasOwn(bloodField, 'value')) throw new Error('Blood snapshot must be own data')
    const blood = readNativeBloodSnapshot(bloodField?.value)
    readItemLifecycleSnapshot(snapshot.itemLifecycle)
    if (
      (snapshot.creationRequired !== undefined && typeof snapshot.creationRequired !== 'boolean') ||
      (self.authorityState?.creationRequired !== undefined && snapshot.creationRequired === undefined)
    )
      throw new Error('Invalid authoritative creation phase')
    const travel = readTravelSnapshot(snapshot.travel, snapshot.mapId, snapshot.mapEpoch)
    if (
      self.ready &&
      travel &&
      snapshot.mapEpoch! < Math.max(self.activeMapEpoch || 0, self.pendingMapSnapshot?.mapEpoch || 0)
    )
      throw new Error('Authoritative map timeline regressed')
    if (self.ready && travel && snapshot.mapEpoch === self.activeMapEpoch && snapshot.mapId !== self.map.id)
      throw new Error('Authoritative map identity changed within its epoch')
    if (self.authorityState && snapshot.scriptEpoch < self.authorityState.scriptEpoch)
      throw new Error('Authoritative script epoch regressed')
    const floatingContext = self.originalFloatingSpeechContext
    if (
      floatingContext &&
      (snapshot.scriptEpoch !== floatingContext.scriptEpoch ||
        snapshot.mapEpoch !== floatingContext.mapEpoch ||
        snapshot.mapId !== floatingContext.map.id ||
        snapshot.originalFloatingSpeech?.sessionId !== floatingContext.sessionId)
    )
      self.disposeOriginalFloatingSpeech(snapshot)
    if (
      self.scriptEyeCandyContext &&
      (snapshot.scriptEpoch !== self.scriptEyeCandyContext.epoch ||
        snapshot.mapId !== self.scriptEyeCandyContext.map.id ||
        snapshot.mapEpoch !== self.scriptEyeCandyContext.mapEpoch)
    ) {
      self.disposeScriptEyeCandy(false)
      self.scriptEyeCandyPending = (self.scriptEyeCandyPending ?? []).filter(
        event =>
          event.epoch === snapshot.scriptEpoch &&
          event.mapId === snapshot.mapId &&
          event.mapEpoch === snapshot.mapEpoch,
      )
    }
    if (
      self.spellEyeCandyContext &&
      (snapshot.scriptEpoch !== self.spellEyeCandyContext.epoch ||
        snapshot.mapId !== self.spellEyeCandyContext.map.id ||
        snapshot.mapEpoch !== self.spellEyeCandyContext.mapEpoch)
    ) {
      const shared = self.spellEyeCandyShared
      self.disposeSpellEyeCandy(false)
      self.spellEyeCandyPending = (self.spellEyeCandyPending ?? []).filter(
        event =>
          event.epoch === snapshot.scriptEpoch &&
          event.mapId === snapshot.mapId &&
          event.mapEpoch === snapshot.mapEpoch,
      )
      if (shared)
        self.scriptEyeCandyPending = (self.scriptEyeCandyPending ?? []).filter(
          event =>
            event.epoch === snapshot.scriptEpoch &&
            event.mapId === snapshot.mapId &&
            event.mapEpoch === snapshot.mapEpoch,
        )
    }
    if (
      self.itemUseRequest &&
      (snapshot.scriptEpoch !== self.itemUseRequest.scriptEpoch ||
        snapshot.mapId !== self.itemUseRequest.mapId ||
        snapshot.mapEpoch !== self.itemUseRequest.mapEpoch)
    ) {
      self.revokeItemUse('Item Use was superseded by a world change')
    }
    validateNativeItemTimeline(
      native,
      self.authorityState?.nativeItems,
      snapshot.scriptEpoch,
      self.authorityState?.scriptEpoch,
      self.authorityState ? snapshot.revision : undefined,
      self.authorityState?.revision,
    )
    validateNativeContainerTimeline(
      containers,
      self.authorityState?.nativeContainers,
      snapshot.scriptEpoch,
      self.authorityState?.scriptEpoch,
      self.authorityState ? snapshot.revision : undefined,
      self.authorityState?.revision,
    )
    validateNativeBloodTimeline(
      blood,
      self.authorityState ? readNativeBloodSnapshot(self.authorityState.nativeBlood) : undefined,
      snapshot.scriptEpoch,
      self.authorityState?.scriptEpoch,
      self.authorityState ? snapshot.revision : undefined,
      self.authorityState?.revision,
    )
    self.synchronizePositionPresentation(snapshot)
    if (
      snapshot.positionPresentation &&
      self.ready &&
      self.map &&
      travel &&
      (self.mapActivationPending ||
        self.mapLoading ||
        snapshot.mapId !== self.map.id ||
        snapshot.mapEpoch !== self.activeMapEpoch)
    ) {
      const queue = (self.positionMapSnapshots ??= []),
        tail = queue[queue.length - 1]
      if (
        tail &&
        (snapshot.positionPresentation.positionEpoch !== tail.positionPresentation?.positionEpoch ||
          snapshot.mapEpoch! < tail.mapEpoch! ||
          (snapshot.mapEpoch === tail.mapEpoch && snapshot.mapId !== tail.mapId))
      )
        throw new Error('Position presentation map context queue regressed')
      if (tail && tail.mapEpoch === snapshot.mapEpoch) queue[queue.length - 1] = snapshot
      else {
        if (queue.length >= 64) throw new Error('Position presentation map context queue exhausted')
        queue.push(snapshot)
      }
      if (!self.positionTransitionFinishing) self.pendingMapSnapshot = queue[0]
      self.activateAuthorityMap()
      return
    }
    if (
      self.ready &&
      self.map &&
      (travel
        ? self.mapLoading || snapshot.mapId !== self.map.id || snapshot.mapEpoch !== self.activeMapEpoch
        : self.mapLoading || snapshot.mapId !== self.map.id)
    ) {
      if (travel && self.activeMapEpoch !== undefined && snapshot.mapEpoch! < self.activeMapEpoch)
        throw new Error('Authoritative map timeline regressed')
      self.preparePositionMapChange(snapshot)
      const prepared = self.prepareAuthorityNpcProjection(snapshot)
      self.commitAuthorityWorldProjection(prepared)
      self.pendingMapSnapshot = snapshot
      self.authorityState = snapshot
      const mapChangeTs = performance.now()
      self.authorityReceivedAt = mapChangeTs
      self.authorityPlayerMoveReceivedAt = mapChangeTs
      self.authorityVisualMove = null
      self.activateAuthorityMap()
      return
    }
    self.applyCurrentAuthoritySnapshot(snapshot)
  } finally {
    rendererProfile.end(profileSpan)
  }
}

export function applyCurrentAuthoritySnapshot(self: ClientEngine, snapshot: AuthoritySnapshot) {
  if (self.stopped) return
  self.synchronizePositionPresentation(snapshot)
  // Resolve active NPC/combat identities against the proposed complete world
  // placement, before changing any entity map, script epoch or renderer state.
  const prepared = self.ready && self.player && self.map ? self.prepareAuthorityNpcProjection(snapshot) : undefined
  if (prepared) self.commitAuthorityWorldProjection(prepared)
  if (snapshot.scriptEpoch !== undefined && snapshot.scriptEpoch !== self.scriptEpoch) {
    self.companionSession?.invalidate()
    self.merchantSession?.revoke('World state was restored. Talk to the merchant again.')
    if (self.ready) self.conversationSession?.invalidate('World state was restored. Talk again.')
    self.npcVisualEpoch = (self.npcVisualEpoch || 0) + 1
    self.npcDirections?.clear()
    if (self.interactionState && self.npcEntities?.has(self.interactionState.targetId)) {
      self.interactionState = null
      self.events.emit('Player:InteractionUpdated', null)
    }
    self.scriptEpoch = snapshot.scriptEpoch
    self.initializeClientScripts()
    self.scriptMessage = null
    self.closeNewspaper()
    self.clearWrittenAssets()
    self.events.emit('Player:ScriptMessage', null)
  }
  const prevPlayerMove = self.authorityState?.actors?.find(a => a.id === self.player?.id)?.movement
  const nextPlayerMove = snapshot.actors.find(a => a.id === self.player?.id)?.movement
  const samePlayerMove = Boolean(
    prevPlayerMove &&
      nextPlayerMove &&
      prevPlayerMove.commandId === nextPlayerMove.commandId &&
      prevPlayerMove.index === nextPlayerMove.index &&
      prevPlayerMove.elapsedMs === nextPlayerMove.elapsedMs &&
      Boolean(self.authorityState?.pause?.paused) === Boolean(snapshot.pause?.paused),
  )
  self.authorityState = snapshot
  if (snapshot.soundScheme && self.authority) {
    if (!self.soundSchemes) {
      self.soundSchemes = new ClientSoundSchemes()
      globalThis.addEventListener?.('pointerdown', self.unlockSound, { passive: true })
      globalThis.addEventListener?.('keydown', self.unlockSound)
    }
    self.soundSchemes.update(
      snapshot.soundScheme,
      self.authority.session.url,
      snapshot.scriptEpoch + '/' + snapshot.mapId + '/' + (snapshot.mapEpoch ?? 1),
    )
  } else self.soundSchemes?.reset()
  self.publishMovementModeState()
  const receivedNow = performance.now()
  self.authorityReceivedAt = receivedNow
  if (!samePlayerMove || self.authorityPlayerMoveReceivedAt === undefined) {
    self.authorityPlayerMoveReceivedAt = receivedNow
  }
  if (!self.ready || !self.player || !self.map) return
  if (
    self.inventoryState?.status === 'ready' &&
    self.inventoryState.known &&
    self.inventoryState.items.some(
      item =>
        snapshot.itemLifecycle.objects.some(row => row.id === item.id && row.destroyed) ||
        snapshot.nativeItems.objects.some(
          row => row.id === item.id && (row.state === 'destroyed' || row.state === 'inactive'),
        ),
    )
  ) {
    self.receiveInventoryInvalidated({
      version: AUTHORITY_PROTOCOL_VERSION,
      epoch: snapshot.scriptEpoch,
      revision: snapshot.mutationRevision,
    })
  }
  const actor = snapshot.actors.find(actor => actor.id === self.player.id)
  if (
    !actor ||
    snapshot.mapId !== self.map.id ||
    !Array.isArray(actor.location) ||
    actor.location.length !== 2 ||
    !actor.location.every(Number.isInteger)
  ) {
    throw new Error('Local server supplied an invalid actor state')
  }
  const appearance = readActorAppearance(actor.appearance)
  const { combat, combatEntities, npcs, npcEntities } = prepared!
  if (snapshot.scriptObjects) self.applyScriptObjects(snapshot.scriptObjects)
  self.applyAuthorityDoors(snapshot.doors || [])
  self.applyAuthorityContainers(snapshot.containers || [])
  self.applyNativePickupTargets(snapshot)
  self.applyAuthorityGroundItems(snapshot.groundItems || [])
  self.reconcileNativeItemSprites()
  self.queueNativeItemVisuals()
  self.reconcileNativeContainerSprites()
  self.reconcileNativeBloodSprites()
  self.queueNativeContainerVisuals()
  self.queueNativeBloodVisuals()
  self.applyCombatProjection(combat, combatEntities)
  self.resourceState = readResourcesSnapshot(snapshot.resources) ?? null
  self.events.emit('Player:ResourcesUpdated', self.resourceState)
  self.applyNpcPoses(npcs, npcEntities)
  self.reconcileManagedNpcSprites()
  if (isOwnerAuthority(self)) {
    self.getConversationSession().observe(snapshot, actor)
    self.schematicSession?.observe()
    self.townmapSession?.observe()
    self.examineSession?.observe()
    self.merchantSession?.observe(snapshot, actor)
    self.getCharacterSession().observe(snapshot, actor)
    self.companionSession?.observe(snapshot)
    if (!snapshot.creationRequired) self.getCombatSession().observe(combat, snapshot)
  } else {
    self.getConversationSession().targets(snapshot)
  }
  syncRemoteCoopAvatars(self)
  if (
    snapshot.pause &&
    (typeof snapshot.pause.supported !== 'boolean' || typeof snapshot.pause.paused !== 'boolean')
  ) {
    throw new Error('Local server supplied an invalid pause state')
  }
  self.publishPauseState()
  const next = new Location(actor.location)
  const previous = self.player.base.location
  if (!previous.equals(next)) {
    self.map.moveEntity(self.player, previous, next)
    previous.set(actor.location)
  }
  if (isActorMoving(actor) && self.interactionState?.inspected) self.clearContainerInspection()
  const ownershipCommand = actor.lastCommand
  if (
    ownershipCommand?.status === 'completed' &&
    [
      'load',
      'take',
      'take-all',
      'put',
      'pickup',
      'drop',
      'use-item',
      'craft',
      'buy-attribute',
      'buy-skill',
      'learn-discipline',
      'equip',
      'unequip',
      'combat-mode',
    ].includes(ownershipCommand.type || '') &&
    ownershipCommand.result?.kind === ownershipCommand.type
  ) {
    const signature = `${ownershipCommand.type}:${ownershipCommand.id}`
    if (signature !== self.ownershipCommandSignature) {
      self.ownershipCommandSignature = signature
      self.ownershipRevision = snapshot.mutationRevision
      if (self.interactionState?.inspected && (self.interactionState.revision ?? -1) < snapshot.mutationRevision)
        self.clearContainerInspection()
      const ownTransfer =
        self.transferRequest?.commandId === ownershipCommand.id ||
        self.characterRequest?.commandId === ownershipCommand.id ||
        self.schematicSession?.commandId === ownershipCommand.id
      const request = self.transferRequest,
        receipt = request && ownershipReceipts.get(request)
      if (
        request &&
        receipt &&
        receipt.commitRevision === undefined &&
        ownershipCommand.id === request.commandId &&
        ownershipCommand.type === request.action &&
        self.currentOwnershipReceipt(request, receipt)
      )
        receipt.commitRevision = snapshot.mutationRevision
      const ownLoad = self.checkpointRequest?.action === 'load'
      if (
        self.inventoryState &&
        !ownTransfer &&
        !ownLoad &&
        (self.inventoryState.revision ?? -1) < snapshot.mutationRevision
      ) {
        self.invalidateInventory()
        self.refreshInventory().catch(() => {})
      }
    }
  }
  self.refreshInspectedInventoryControls(snapshot)
  if (
    actor.lastCommand?.type === 'load' &&
    actor.lastCommand.status === 'completed' &&
    actor.lastCommand.result?.kind === 'load'
  ) {
    self.authorityLastPath = null
    self.clearContainerInspection()
  }
  if (actor.movement) self.authorityLastPath = actor.movement.path
  self.authorityAppearance = appearance
  const ownCombat = combat?.actors.find(row => row.id === self.player.id)
  self.authorityCombatIdentity = ownCombat ? self.combatIdentity(ownCombat) : ''
  if (actor.sourcePose) self.player.authoritativeSourcePose = true
  else delete self.player.authoritativeSourcePose
  ;(self.originalCorpsePresentation ??= new OriginalCorpsePresentation()).apply(
    self.player,
    actor.sourcePose?.death?.corpse === true,
    actor.sourcePose?.death?.destroyed === true,
  )
  if (actor.movement) {
    if (self.oneShotRunMove) self.oneShotRunSawMovement = true
  } else if (
    self.oneShotRunMove &&
    (self.oneShotRunSawMovement || performance.now() - self.oneShotRunStartedAt > 1500)
  ) {
    self.oneShotRunMove = false
    self.oneShotRunSawMovement = false
    const authAny = self.authority as unknown as {
      command?: (actorId: string, type: string, payload: Record<string, unknown>) => Promise<unknown>
    }
    if (typeof authAny?.command === 'function' && self.player?.id) {
      void authAny.command(self.player.id, 'set-run-mode', { running: self.betaRunMode }).catch(() => {})
    }
  }
  const prowlSneak =
    self.betaProwling && self.betaProwlTraining !== 'expert' && self.betaProwlTraining !== 'master'
  const prowlForbidsRun = self.betaProwling && self.betaProwlTraining !== 'master'
  const activeRunGait: 'walk' | 'run' | 'stealth' = prowlSneak
    ? 'stealth'
    : (self.betaRunMode || self.oneShotRunMove) && !prowlForbidsRun
      ? 'run'
      : 'walk'
  self.queueAuthorityAnimation(
    actor.sourcePose
      ? (actor.sourcePose.knockdown?.animation ??
          actor.sourcePose.death?.animation ??
          actor.sourcePose.attack?.animation ??
          (actor.sourcePose.stunned
            ? 'Stunned'
            : actor.sourcePose.animation?.mode === 'vault'
              ? 'Vault'
              : actor.sourcePose.animation?.mode === 'run'
                ? 'Run'
                : actor.sourcePose.animation
                  ? 'Walk'
                  : 'Stand'))
      : self.combatAnimation(ownCombat, !!actor.movement, activeRunGait),
  )
  if (snapshot.travel)
    self.publishTravel(self.mapActivationPending ? 'loading' : self.travelRequest ? 'pending' : 'ready')
  self.updateAuthorityPresentation()
  self.reconcileCheckpoint()
  self.reconcilePause()
  self.applyOriginalFloatingSpeechProjection(snapshot)
  self.applyObjectLightProjection(snapshot)
  self.applyScriptEyeCandyProjection(snapshot)
  self.applySpellEyeCandyProjection(snapshot)
  self.completePositionRendererContext(snapshot)
  self.reconcileItemUse(snapshot)
  self.resumeInventoryAfterMovement()
  const pending = self.movement
  const lastCommand = actor.lastCommand
  if (pending && lastCommand && lastCommand.id === pending.commandId && lastCommand.status === 'interrupted') {
    self.movement = null
    const error = Object.assign(
      new Error(
        lastCommand.message ||
          `${pending.type === 'use' ? 'Interaction' : 'Movement'} interrupted: ${lastCommand.code}`,
      ),
      { code: lastCommand.code },
    )
    pending.reject(error)
  } else if (
    pending &&
    !pending.finishing &&
    lastCommand &&
    lastCommand.id === pending.commandId &&
    lastCommand.status === 'completed'
  ) {
    pending.finishing = true
    Promise.all([self.authorityVisualReady, self.groundVisualReady, self.objectLightVisualReady]).then(
      () => {
        if (self.movement !== pending) return
        self.movement = null
        pending.resolve({
          path: pending.path as [number, number][],
          commandId: pending.commandId,
          ...(lastCommand!.result ? { result: lastCommand!.result } : {}),
        })
      },
      error => self.onRuntimeError(error),
    )
  }
  self.flushScriptedConversations()
}

export function queueAuthorityAnimation(self: ClientEngine, animation: string) {
  self.authorityAnimation = animation
  if (self.authorityVisualLoading) return
  const visual = self.player.visual.classes.current
  const sourcePose = () => self.authorityState?.actors.find(actor => actor.id === self.player.id)?.sourcePose
  const effectiveAppearance = () => {
    const base = self.authorityAppearance
    const ov = self.localEquipmentAppearance
    if (!ov) return base
    return {
      armor: ov.armor ?? base?.armor ?? 'Underwear',
      variant: ov.variant ?? base?.variant ?? 0,
      weapon: ov.weapon ?? base?.weapon ?? 'Unarmed',
      shield: ov.shield ?? base?.shield ?? 'None',
      ...(base?.body !== undefined
        ? { body: base.body, gender: base.gender, artIdentityVersion: base.artIdentityVersion }
        : {}),
    }
  }
  const identity = () =>
    JSON.stringify([
      self.authorityAnimation,
      effectiveAppearance() ?? null,
      self.authorityCombatIdentity || '',
      self.mapGeneration || 0,
      ...(sourcePose()
        ? [
            [
              self.authorityState.scriptEpoch,
              self.authorityState.mapEpoch ?? null,
              !!sourcePose()?.stand,
              !!sourcePose()?.stunned,
              sourcePose()?.death?.animation ?? null,
              sourcePose()?.attack?.animation ?? null,
              sourcePose()?.attack?.weapon ?? null,
              sourcePose()?.knockdown?.animation ?? null,
            ],
          ]
        : []),
    ])
  if (
    !visual.sprite.loading &&
    (self.authorityVisualSignature === identity() ||
      (self.authorityVisualSignature === undefined &&
        effectiveAppearance() === undefined &&
        !sourcePose() &&
        visual.animation === animation))
  )
    return
  self.authorityVisualLoading = true
  self.authorityVisualReady = (async () => {
    do {
      const requested = self.authorityAnimation,
        signature = identity(),
        appearance = effectiveAppearance()
      if (appearance?.body !== undefined) {
        Object.defineProperty(visual, 'race', {
          value: appearance.body,
          writable: true,
          configurable: true,
          enumerable: true,
        })
        Object.defineProperty(visual, 'gender', {
          value: appearance.gender,
          writable: true,
          configurable: true,
          enumerable: true,
        })
        Object.defineProperty(visual, 'artIdentityVersion', {
          value: appearance.artIdentityVersion,
          writable: true,
          configurable: true,
          enumerable: true,
        })
      }
      if (appearance)
        for (const key of ['armor', 'variant', 'weapon', 'shield'] as const) {
          Object.defineProperty(visual, key, {
            value: appearance[key],
            writable: true,
            configurable: true,
            enumerable: true,
          })
        }
      visual.animation = requested
      const pose = sourcePose()
      if (pose) visual.stage = ORIGINAL_ART_DIRECTIONS[pose.direction]
      const ownedCombat = !!self.combatProjection?.actors.some(actor => actor.id === self.player.id)
      const rendered = ownedCombatSpriteVisual(visual, ownedCombat)
      const targetVisual =
        pose?.death || pose?.knockdown || pose?.animation?.mode === 'vault'
          ? { ...snapshotVisual(rendered), weapon: 'Unarmed', shield: 'None' }
          : pose?.stand || pose?.stunned || pose?.attack
            ? { ...snapshotVisual(rendered), weapon: pose.attack?.weapon === 2 ? 'Dagger' : 'Default' }
            : rendered
      try {
        await visual.sprite.change(targetVisual)
      } catch {
        try {
          await visual.sprite.change({ ...snapshotVisual(targetVisual), weapon: 'Unarmed', shield: 'None' })
        } catch {
          await visual.sprite.change({
            ...snapshotVisual(targetVisual),
            armor: self.authorityAppearance?.armor ?? 'Underwear',
            weapon: 'Unarmed',
            shield: 'None',
          })
        }
      }
      if (self.stopped) return
      self.updateAuthorityPresentation()
      self.authorityVisualSignature = signature
      if (signature === identity()) break
    } while (!self.stopped)
  })().finally(() => {
    self.authorityVisualLoading = false
  })
  self.authorityVisualReady.catch(error => self.onRuntimeError(error))
}

export function updateAuthorityPresentation(self: ClientEngine) {
  if (self.mapLoading) return
  const actor = self.authorityState?.actors.find(actor => actor.id === self.player?.id)
  if (!actor || !self.player) return
  const visual = self.player.visual.classes.current,
    sprite = visual.sprite
  sprite.iso.visible =
    !(self.player.scriptOff ?? self.player.base.flags.has('Off')) &&
    !self.player.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw'])
  if (actor.sourcePose) {
    if (visual.type !== 'Critter' || visual.resourcePath !== undefined)
      throw new Error('Authoritative player source pose requires dynamic Critter artwork')
    const pose = actor.sourcePose,
      animation = pose.animation,
      offset = sprite.iso.offset,
      dx = pose.screenOffset[0] - (offset?.x || 0),
      dy = pose.screenOffset[1] - (offset?.y || 0)
    sprite.stage = ORIGINAL_ART_DIRECTIONS[pose.direction]
    sprite.setPosition(actor.location[0] * 40 + dy + dx / 2, actor.location[1] * 40 + dy - dx / 2)
    if (
      !sprite.loading &&
      visual.animation ===
        (pose.knockdown?.animation ??
          pose.death?.animation ??
          pose.attack?.animation ??
          (pose.stunned
            ? 'Stunned'
            : animation
              ? animation.mode === 'vault'
                ? 'Vault'
                : animation.mode === 'run'
                  ? 'Run'
                  : 'Walk'
              : 'Stand'))
    ) {
      const frame =
        animation?.frame ??
        pose.stand?.frame ??
        pose.stunned?.frame ??
        pose.death?.frame ??
        pose.knockdown?.frame ??
        pose.attack?.frame ??
        0
      if (frame >= sprite.totalFrames) throw new Error('Authoritative source frame is outside the loaded player clip')
      sprite.setFrame(frame)
    }
    return
  }
  const movement = actor.movement
  const now = performance.now()
  const paused = Boolean(self.authorityState?.pause?.paused)
  let x = actor.location[0],
    y = actor.location[1]
  const path = movement?.path || self.authorityLastPath
  const combat = self.combatProjection?.actors.find(row => row.id === self.player.id)
  let frameDtMs = 16.67

  if (path && path.length > 1) {
    if (movement && movement.durationMs > 0) {
      // Velocity-continuous 60 FPS path interpolation: advance smoothly by frameDt
      // and gently steer toward the authoritative server clock (0.75x..1.45x) so
      // snapshot arrival jitter never freezes the sprite or teleports across tiles.
      const moveReceivedAt = self.authorityPlayerMoveReceivedAt ?? self.authorityReceivedAt
      const maxLag = Math.max(250, movement.durationMs * 1.5)
      const lag = paused ? 0 : Math.min(maxLag, Math.max(0, now - moveReceivedAt))
      const baseProgress = movement.index + movement.elapsedMs / movement.durationMs
      const targetProgress = paused
        ? Math.min(movement.index + 1, baseProgress)
        : Math.min(path.length - 1, baseProgress + lag / movement.durationMs)

      let progress = targetProgress
      let blendDx = 0,
        blendDy = 0
      const priorMove = self.authorityVisualMove as
        | (NonNullable<typeof self.authorityVisualMove> & { blendDx?: number; blendDy?: number })
        | null
      if (!paused && priorMove?.commandId === movement.commandId) {
        const prior = priorMove.progress
        frameDtMs = Math.min(50, Math.max(1, now - priorMove.lastTs))
        const err = targetProgress - prior
        if (Math.abs(err) > 1.75) {
          progress = targetProgress
        } else {
          const rate = Math.max(0.75, Math.min(1.45, 1 + err * 1.5))
          progress = Math.min(path.length - 1, prior + (frameDtMs / movement.durationMs) * rate)
        }
        const decay = Math.exp(-frameDtMs / 65)
        blendDx = (priorMove.blendDx ?? 0) * decay
        blendDy = (priorMove.blendDy ?? 0) * decay
      }
      const seg = Math.min(path.length - 2, Math.max(0, Math.floor(progress)))
      const fraction = Math.max(0, Math.min(1, progress - seg))
      const p0 = path[seg]!,
        p1 = path[seg + 1]!
      sprite.stage = String(Location.velocityToDirection({ x: p1[0] - p0[0], y: p1[1] - p0[1] }))
      const rawX = p0[0] + (p1[0] - p0[0]) * fraction
      const rawY = p0[1] + (p1[1] - p0[1]) * fraction
      if (!paused && priorMove && priorMove.commandId !== movement.commandId) {
        frameDtMs = Math.min(50, Math.max(1, now - priorMove.lastTs))
        const deltaX = priorMove.lastX - rawX
        const deltaY = priorMove.lastY - rawY
        if (Math.hypot(deltaX, deltaY) <= 1.75) {
          const decay = Math.exp(-frameDtMs / 65)
          blendDx = deltaX * decay
          blendDy = deltaY * decay
        }
      }
      if (Math.hypot(blendDx, blendDy) < 0.005) {
        blendDx = 0
        blendDy = 0
      }
      x = rawX + blendDx
      y = rawY + blendDy
      self.authorityVisualMove = paused
        ? null
        : ({
            commandId: movement.commandId,
            progress,
            lastTs: now,
            lastX: x,
            lastY: y,
            ...(blendDx !== 0 || blendDy !== 0 ? { blendDx, blendDy } : {}),
          } as typeof self.authorityVisualMove)
    } else {
      const index = movement ? Math.min(movement.index, path.length - 2) : path.length - 2
      const p0 = path[index]!,
        p1 = path[index + 1]!
      sprite.stage = String(Location.velocityToDirection({ x: p1[0] - p0[0], y: p1[1] - p0[1] }))
      // Smoothly glide any remaining sub-tile distance on the final arrival step
      // instead of snapping to the integer tile in a single frame.
      if (!paused && self.authorityVisualMove) {
        frameDtMs = Math.min(50, Math.max(1, now - self.authorityVisualMove.lastTs))
        const rem = Math.hypot(x - self.authorityVisualMove.lastX, y - self.authorityVisualMove.lastY)
        if (rem > 0.02 && rem <= 1.5) {
          const alpha = 1 - Math.exp(-frameDtMs / 35)
          x = self.authorityVisualMove.lastX + (x - self.authorityVisualMove.lastX) * alpha
          y = self.authorityVisualMove.lastY + (y - self.authorityVisualMove.lastY) * alpha
          self.authorityVisualMove = {
            ...self.authorityVisualMove,
            lastTs: now,
            lastX: x,
            lastY: y,
          }
        } else {
          self.authorityVisualMove = null
        }
      } else {
        self.authorityVisualMove = null
      }
    }
  } else {
    self.authorityVisualMove = null
  }
  const facing = self.combatDirection(combat)
  if (facing) sprite.stage = facing
  if (!sprite.loading) sprite.setFrame(sprite.frame)
  sprite.setPosition(x * 40, y * 40)
  if ((movement || self.authorityVisualMove) && !paused) {
    const vp = self.scene?.renderer?.viewport
    const scr = self.scene?.pixi?.screen
    if (
      vp &&
      scr &&
      scr.width > 0 &&
      scr.height > 0 &&
      Number.isFinite(sprite.iso.x) &&
      Number.isFinite(sprite.iso.y)
    ) {
      const sx = sprite.iso.x * vp.scale.x + vp.x
      const sy = sprite.iso.y * vp.scale.y + vp.y
      const minX = scr.width * 0.28,
        maxX = scr.width * 0.72
      const minY = scr.height * 0.25,
        maxY = scr.height * 0.68
      let dx = 0,
        dy = 0
      if (sx < minX) dx = minX - sx
      else if (sx > maxX) dx = maxX - sx
      if (sy < minY) dy = minY - sy
      else if (sy > maxY) dy = maxY - sy
      if (dx !== 0 || dy !== 0) {
        const camAlpha = 1 - Math.exp(-frameDtMs / 110)
        self.cameraPanSubX = (self.cameraPanSubX || 0) + dx * camAlpha
        self.cameraPanSubY = (self.cameraPanSubY || 0) + dy * camAlpha
        const stepX = Math.trunc(self.cameraPanSubX)
        const stepY = Math.trunc(self.cameraPanSubY)
        if (stepX !== 0) {
          vp.x = Math.round(vp.x) + stepX
          self.cameraPanSubX -= stepX
        }
        if (stepY !== 0) {
          vp.y = Math.round(vp.y) + stepY
          self.cameraPanSubY -= stepY
        }
      } else {
        self.cameraPanSubX = 0
        self.cameraPanSubY = 0
      }
    }
  }
}

export async function create(self: ClientEngine, canvas: HTMLCanvasElement) {
  lll('Client: Creating gameEngine')

  self.scene = new Scene(self)
  await self.scene.create(canvas)
  if (self.options.authoredGui !== false) await self.guiManager.loadAssets()

  /*self.listenUI(`window.resize`, () => {
    let rect = self.getWindowRect()

    //self.physics.world.setBounds(x, y, width, height, true, true, true, true);
    //self.scene.resizeViewport(rect.width, rect.height)
  })*/

  self.listenUI('startGameBtn:click', () => {
    self.events.emit('Game:Start')
  })

  //self.events.on(`objectAdded`, self.onObjectAdded.bind(self))
}

export function onMapLoading(self: ClientEngine, map: GameMap) {}

export function onMapLoaded(self: ClientEngine, map: GameMap) {}

export function onObjectAdded(self: ClientEngine, entity: Entity) {
  self.guiManager.addEntityBubble(entity)
}

export function onObjectUpdated(self: ClientEngine, entity: Entity) {}

export async function clickAuthorityTarget(self: ClientEngine, targetId: string): Promise<void> {
  let target = self.getInteractionTarget(targetId)
  let combat = self.combatState
  const mayNeedNativeAdmission = combat?.supported
    ? combat.backend === 'source-native' && combat.targets.some(opponent => opponent.id === targetId)
    : combat?.status !== 'ready' &&
      self.authorityState?.npcs?.some(npc => npc.id === targetId) &&
      self.authorityState.actors.some(actor => actor.id === self.player?.id && actor.sourcePose)
  if (
    target?.kind !== 'corpse' &&
    mayNeedNativeAdmission &&
    (combat?.status !== 'ready' || !isCurrentRevision(self.authorityState, combat.revision))
  ) {
    combat = await self.refreshCombat()
    if (combat?.status !== 'ready' || !isCurrentRevision(self.authorityState, combat.revision)) return
    target = self.getInteractionTarget(targetId)
  }
  const view = combat
  if (
    target?.kind !== 'corpse' &&
    view?.supported &&
    view.targets.some(
      opponent => opponent.id === targetId && (view.backend !== 'source-native' || opponent.attackable),
    )
  ) {
    await self.attackTarget(targetId)
    return
  }
  if (target?.kind === 'ground') await self.pickupGroundItem(targetId)
  else if (target?.kind === 'conversation') await self.beginConversation(targetId)
  else if (target) await self.useTarget(targetId)
}

export function onObjectClick(self: ClientEngine, gameObject: Record<string, unknown>) {
  if (!gameObject) return
  if (isRecord(gameObject.data) && gameObject.data.scriptOff === true) return
  if (self.options.standaloneMode === true) {
    if (isRecord(gameObject.data) && ['Tile', 'Facade'].includes(gameObject.data.type as string)) {
      const dest = gameObject.data.location as Location | number[]
      const rawDest = Location.transformToRaw(dest)
      const now = performance.now()
      const isDoubleClick =
        self.lastGroundClickTile !== null &&
        now - self.lastGroundClickAt <= 380 &&
        Math.hypot(rawDest[0] - self.lastGroundClickTile[0], rawDest[1] - self.lastGroundClickTile[1]) <= 2.5
      self.lastGroundClickAt = now
      self.lastGroundClickTile = [rawDest[0], rawDest[1]]
      const movingActor = self.authorityState?.actors?.find(actor => actor.id === self.player?.id)
      const alreadyMoving = Boolean(self.authority && (self.movement || isActorMoving(movingActor)))
      if (isDoubleClick && !self.betaRunMode) {
        self.oneShotRunMove = true
        self.oneShotRunSawMovement = alreadyMoving
        self.oneShotRunStartedAt = now
        const authAny = self.authority as unknown as {
          command?: (actorId: string, type: string, payload: Record<string, unknown>) => Promise<unknown>
        }
        const runTogglePromise =
          typeof authAny?.command === 'function' && self.player?.id
            ? authAny
                .command(self.player.id, 'set-run-mode', { running: true })
                .then((ack: unknown) => {
                  const res = (ack as { result?: { running?: boolean } } | null)?.result
                  if (res && res.running === false) {
                    self.oneShotRunMove = false
                    self.oneShotRunSawMovement = false
                  }
                })
                .catch(() => {})
            : Promise.resolve()
        void runTogglePromise.then(() => {
          if (self.stopped) return
          const curMoving = self.authorityState?.actors?.find(actor => actor.id === self.player?.id)
          const activePath = curMoving?.movement?.path
          const endTile = activePath && activePath.length > 0 ? activePath[activePath.length - 1] : null
          // If Click 1 already started moving to the exact same tile, set-run-mode already rescaled
          // its velocity to Run on the server; only retarget if destination differs or not moving yet!
          if (endTile && endTile[0] === rawDest[0] && endTile[1] === rawDest[1] && isActorMoving(curMoving)) {
            if (self.authorityState) self.applyAuthoritySnapshot(self.authorityState)
            return
          }
          const doRetarget = Boolean(self.authority && (self.movement || isActorMoving(curMoving)))
          const act = doRetarget ? self.retargetAuthoritativePlayerMove(dest) : self.movePlayerTo(dest)
          act.catch(error => {
            self.events.emit('Player:MovementRejected', errorMessage(error))
            console.warn(errorMessage(error))
          })
        })
        return
      }
      const retargeting = alreadyMoving
      const action = retargeting ? self.retargetAuthoritativePlayerMove(dest) : self.movePlayerTo(dest)
      action.catch(error => {
        self.events.emit('Player:MovementRejected', errorMessage(error))
        console.warn(errorMessage(error))
      })
    } else if (self.authority && isRecord(gameObject.data) && typeof gameObject.data.sourcePath === 'string') {
      self.clickAuthorityTarget(gameObject.data.sourcePath).catch(() => {})
    }
    return
  }
  lll(gameObject)
  if (isRecord(gameObject.data)) {
    let data = gameObject.data

    const isObject = Utils.isUndefined(data.type)
    if (isObject) {
      self.sendCommand(`Player:EntitySelect`, { entity: data })
    } else {
      self.sendCommand(`Player:TileSelect`, { tile: data })
    }

    if (data.type !== `Tile`) {
      self.guiManager.addDatGui(data)
    }
  } else {
    self.guiManager.addDatGui(gameObject)
  }
}

export function onObjectHover(self: ClientEngine, gameObject: unknown): void {
  if (self.options.standaloneMode !== true || !self.examineReadReady()) return
  const entity = isRecord(gameObject) && isRecord(gameObject.data) ? gameObject.data : null
  const targetId =
    entity &&
    isRecord(entity.base) &&
    entity.scriptOff !== true &&
    typeof entity.sourcePath === 'string' &&
    entity.sourcePath
      ? Object.is(entity, self.player)
        ? self.player.id
        : entity.sourcePath
      : null
  void self.examineTarget(targetId).catch(() => {})
}

export function sendCommand(self: ClientEngine, path: string | string[], command: Record<string, unknown>) {
  lll(`Client: Sending command`, path, command)

  let result = self.evaluateCommand(path, command)
  let { source, name, action, data } = result

  if (action) {
    self.sendRequest(action, data!)
  }

  self.events.emit(`${source}.Command`, {
    type: name,
    command,
  })
}

export function addCommandEvaluators(self: ClientEngine, 
  name: string,
  logics: Record<
    string,
    new (options: {
      engine: ClientEngine
    }) => { onCommand(command: Record<string, unknown>): { action?: string; data?: unknown } }
  >,
) {
  let instances = new Map()
  for (let name in logics) {
    let classType = logics[name]
    instances.set(name, new classType({ engine: self }))
  }

  self.commandEvaluators.set(name, instances)
}

export function evaluateCommand(self: ClientEngine, path: string[] | string, command: Record<string, unknown>) {
  if (typeof path === 'string') {
    path = path.split(`:`)
  }

  let source = path[0]
  let name = path[1]

  let evaluators = self.commandEvaluators.get(source)!

  let evaluator = evaluators.get(name)!

  let result = evaluator.onCommand(command)

  lle(`command`, { command, result })
  return { source, name, action: result.action, data: result.data }
}

export async function loadAsset(self: ClientEngine, 
  key: string,
  type: string,
  options: Record<string, unknown>,
  target?: AssetTarget | null,
): Promise<AssetDescriptor | null> {
  let descriptor = self.assetLoader.getCachedAsset(key)
  if (descriptor) {
    return descriptor
  }

  descriptor = Utils.merge(options, { key, type }) as AssetDescriptor

  let loaded = await self.assetLoader.loadAsset(descriptor, target)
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

export function computePlayerScreenAnchor(self: ClientEngine): { readonly x: number; readonly y: number; readonly valid: boolean } {
  const viewport = self.scene?.renderer?.viewport
  const player = self.player
  if (!viewport || !player) return { x: 0, y: 0, valid: false }
  const iso = player.visual?.classes?.current?.sprite?.iso
  if (iso && !iso.destroyed && iso.parent) {
    const gp = iso.getGlobalPosition()
    if (Number.isFinite(gp.x) && Number.isFinite(gp.y)) {
      return { x: gp.x, y: gp.y, valid: true }
    }
  }
  const loc = player.base?.location
  if (loc && typeof loc.worldToScreen === 'function') {
    const worldPt = loc.worldToScreen()
    const screenPt = viewport.toScreen(worldPt.x, worldPt.y)
    if (Number.isFinite(screenPt.x) && Number.isFinite(screenPt.y)) {
      return { x: screenPt.x, y: screenPt.y, valid: true }
    }
  }
  return { x: 0, y: 0, valid: false }
}

export function subscribePostRender(self: ClientEngine, 
  listener: (info: {
    readonly canvas: HTMLCanvasElement
    readonly resolution: number
    readonly screenWidth: number
    readonly screenHeight: number
    readonly zoom: number
    readonly playerScreenX: number
    readonly playerScreenY: number
    readonly hasPlayer: boolean
  }) => void,
): () => void {
  const renderer = self.scene?.renderer
  if (!renderer) return () => {}
  return renderer.addPostRenderListener((canvas, resolution) => {
    const screen = self.scene?.pixi?.screen
    const viewport = renderer.viewport
    const anchor = self.computePlayerScreenAnchor()
    const buf = self.portholeFrameBuffer
    buf.canvas = canvas
    buf.resolution = resolution
    buf.screenWidth = screen?.width || canvas.clientWidth || 800
    buf.screenHeight = screen?.height || canvas.clientHeight || 600
    buf.zoom = Math.abs(viewport?.scale?.x || 1) || 1
    buf.playerScreenX = anchor.x
    buf.playerScreenY = anchor.y
    buf.hasPlayer = anchor.valid
    listener(buf)
  })
}

export function requestImmediatePostRender(self: ClientEngine, ensurePlayerVisible = false): void {
  const scene = self.scene
  const renderer = scene?.renderer
  if (!scene || !renderer || !renderer.isReady || renderer.stopped) return
  if (ensurePlayerVisible && self.player?.base?.location) {
    const screen = scene.pixi?.screen
    const sw = screen?.width || 800
    const sh = screen?.height || 600
    const zoom = Math.abs(renderer.viewport?.scale?.x || 1) || 1
    const anchor = self.computePlayerScreenAnchor()
    const halfSpan = 89 * zoom
    const cy = anchor.y - 48 * zoom
    if (
      !anchor.valid ||
      anchor.x - halfSpan < 0 ||
      anchor.x + halfSpan > sw ||
      cy - halfSpan < 0 ||
      cy + halfSpan > sh
    ) {
      scene.setCameraLocation(self.player.base.location)
    }
  }
  renderer.renderCurrentStageForObservers()
}
