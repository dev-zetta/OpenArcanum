import { rendererProfile } from '../../shared/profiler/runtime'
import { drainPendingRetarget, settleSupersededClientMovement } from './session-and-world'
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

export async function useTarget(self: ClientEngine, targetId: string, { groundAction = false, conversationAction = false } = {}) {
  let preparing = false,
    movementRequestId: number | undefined
  const mapEpoch = self.authorityState?.mapEpoch,
    scriptEpoch = self.authorityState?.scriptEpoch,
    authority = self.authority
  try {
    const actor = self.authorityState?.actors?.find(row => row.id === self.player?.id)
    const canInterruptMove = !actor?.sourcePose && !self.preparingMovement
    const combatSnap = self.authorityState?.combat
    const combatOwn = combatSnap?.actors.find(row => row.id === self.player?.id)
    const canInterruptCombatWindup =
      canInterruptMove &&
      Boolean(
        combatOwn?.action && !combatOwn.action.resolved && combatSnap && combatSnap.clockMs < combatOwn.action.impactAtMs,
      )
    if (canInterruptMove && !self.mapLoading && !self.mapActivationPending && self.travelRequest) {
      self.travelRequest = undefined
    }
    self.assertAuthorityCommandReady({
      allowGroundRequest: groundAction,
      allowConversationRequest: conversationAction,
      allowMovementRetarget: canInterruptMove,
      allowCombatApproach: canInterruptMove,
      allowCombatAction: canInterruptCombatWindup,
    })
    const superseded = self.movement
    if (!conversationAction) self.invalidateConversation()
    self.combatSession?.invalidateForMovement()
    const inventoryKind = self.getInteractionTarget(targetId)?.kind,
      container = inventoryKind === 'container' || inventoryKind === 'corpse',
      corpse = inventoryKind === 'corpse'
    const context = { world: self.world, map: self.map, player: self.player }
    const assertCorpseContext = () => {
      if (
        corpse &&
        (scriptEpoch !== self.authorityState?.scriptEpoch ||
          authority !== self.authority ||
          context.world !== self.world ||
          context.map !== self.map ||
          context.player !== self.player)
      )
        throw Object.assign(new Error('Corpse inspection was superseded by a restored world or session'), {
          code: 'STALE_SCRIPT_EPOCH',
        })
    }
    const ground = self.getInteractionTarget(targetId)?.kind === 'ground'
    const conversation = self.getInteractionTarget(targetId)?.kind === 'conversation'
    const scripted = self.getInteractionTarget(targetId)?.kind === 'script'
    self.preparingMovement = true
    preparing = true
    self.setInteractionState(
      targetId,
      'pending',
      container
        ? 'Inspecting container…'
        : ground
          ? 'Reaching item…'
          : conversation
            ? 'Reaching speaker…'
            : scripted
              ? 'Using object…'
              : 'Using door…',
    )
    movementRequestId = self.authority.nextId
    self.authorityMovementRequestId = movementRequestId
    const accepted = await self.authority.use(self.player.id, targetId)
    assertCorpseContext()
    if (!self.ready || self.stopped) throw new Error('Client stopped during interaction request')
    settleSupersededClientMovement(self, superseded)
    if (mapEpoch === self.authorityState?.mapEpoch) self.authorityLastPath = accepted.path
    let completed: MovementCompletion
    if (accepted.status === 'completed') {
      self.preparingMovement = false
      preparing = false
      if (movementRequestId !== undefined) {
        self.finishInventoryMovementRequest(movementRequestId)
        movementRequestId = undefined
      }
      drainPendingRetarget(self)
      await Promise.all([self.mapVisualReady, self.authorityVisualReady])
      completed = { path: accepted.path, commandId: accepted.id, result: accepted.result }
    } else {
      self.setInteractionState(
        targetId,
        'approaching',
        container
          ? 'Approaching container…'
          : ground
            ? 'Approaching item…'
            : conversation
              ? 'Approaching speaker…'
              : 'Approaching door…',
      )
      const approachCompletion = new Promise<MovementCompletion>((resolve, reject) => {
        self.movement = { commandId: accepted.id, path: accepted.path, type: 'use', targetId, resolve, reject }
        // Completion can precede a delayed command acknowledgement.
        self.applyAuthoritySnapshot(self.authority.snapshot!)
      })
      self.preparingMovement = false
      preparing = false
      if (movementRequestId !== undefined) {
        self.finishInventoryMovementRequest(movementRequestId)
        movementRequestId = undefined
      }
      drainPendingRetarget(self)
      completed = await approachCompletion
    }
    if (!self.ready || self.stopped) throw new Error('Client stopped during interaction completion')
    assertCorpseContext()
    if (mapEpoch !== self.authorityState?.mapEpoch) {
      await self.mapVisualReady
      return completed
    }
    if (container) {
      if (completed.result?.kind !== inventoryKind || completed.result.targetId !== targetId) {
        throw new Error('Local server supplied an invalid container interaction')
      }
      const inspection = await self.authority.inspect(self.player.id, targetId)
      assertCorpseContext()
      if (corpse && self.getInteractionTarget(targetId)?.kind !== 'corpse')
        throw Object.assign(new Error('The corpse is no longer available'), { code: 'TARGET_CHANGED' })
      if (!self.ready || self.stopped) throw new Error('Client stopped during container inspection')
      if (self.pauseRequest || self.authorityState?.pause?.paused) {
        throw Object.assign(new Error('The local game is paused'), { code: 'PAUSED' })
      }
      const result = inspection.result
      if (
        Number.isSafeInteger(inspection.revision) &&
        (inspection.revision < (self.ownershipRevision || 0) ||
          isSupersededRevision(self.authorityState, inspection.revision))
      ) {
        throw Object.assign(new Error('Container inspection was superseded; inspect again'), {
          code: 'STALE_REVISION',
        })
      }
      if (inspection.status !== 'completed' || result?.kind !== inventoryKind || result.targetId !== targetId) {
        throw new Error('Local server supplied invalid container contents')
      }
      let items
      try {
        items = privateItems(result.items)
      } catch (_) {
        throw new Error('Local server supplied invalid container contents')
      }
      completed = {
        path: completed.path,
        commandId: inspection.id,
        approachCommandId: completed.commandId,
        result: { kind: inventoryKind!, targetId, items },
      }
      self.setInteractionState(
        targetId,
        'completed',
        items.length ? (corpse ? 'Corpse searched.' : 'Container inspected.') : 'This inventory is empty.',
        null,
        items,
        inspection.revision,
      )
    } else if (conversation) {
      if (completed.result?.kind !== 'conversation' || completed.result.targetId !== targetId) {
        throw new Error('Local server supplied an invalid conversation approach')
      }
      self.setInteractionState(targetId, 'completed', 'Speaker reached.', completed.result)
    } else if (ground) {
      if (completed.result?.kind !== 'ground' || completed.result.targetId !== targetId) {
        throw new Error('Local server supplied an invalid ground interaction')
      }
      self.setInteractionState(targetId, 'completed', 'Item reached.', completed.result)
    } else if (completed.result?.kind === 'script' && completed.result.defaultAction === 'skip') {
      self.setInteractionState(targetId, 'completed', 'The script prevented the default action.', completed.result)
    } else if (scripted) {
      self.setInteractionState(targetId, 'completed', 'Object used.', completed.result)
    } else
      self.setInteractionState(
        targetId,
        'completed',
        completed.result?.open ? 'Door opened.' : 'Door closed.',
        completed.result,
      )
    return completed
  } catch (error) {
    if (
      mapEpoch === self.authorityState?.mapEpoch &&
      scriptEpoch === self.authorityState?.scriptEpoch &&
      authority === self.authority
    )
      self.setInteractionState(targetId, 'rejected', errorMessage(error))
    throw error
  } finally {
    if (preparing) {
      self.preparingMovement = false
      drainPendingRetarget(self)
    }
    if (movementRequestId !== undefined) self.finishInventoryMovementRequest(movementRequestId)
  }
}

export function readPrivateInventory(self: ClientEngine, value: unknown, revision: number, { receiptOnly = false } = {}): InventoryState {
  if (
    !isRecord(value) ||
    value.ownerId !== self.player.sourcePath ||
    !Number.isSafeInteger(revision) ||
    (!receiptOnly &&
      (revision < (self.ownershipRevision || 0) || isSupersededRevision(self.authorityState, revision)))
  ) {
    throw new Error('Local server supplied invalid private inventory')
  }
  const items = privateItems(value.items)
  const carrying = readCarryingState(value.carrying, items)
  const equipment = readEquipmentView(value.equipment, items)
  const modeField = Object.getOwnPropertyDescriptor(value, 'nativeCombatMode')
  if ((modeField && !Object.hasOwn(modeField, 'value')) || (!modeField && 'nativeCombatMode' in value))
    throw new Error('Local server supplied invalid private combat-mode capability')
  const nativeCombatMode = readNativeCombatMode(modeField?.value)
  if (nativeCombatMode && equipment) throw new Error('Local server supplied conflicting combat-mode capabilities')
  const useTargetsField = Object.getOwnPropertyDescriptor(value, 'useTargets')
  if (
    (useTargetsField && !Object.hasOwn(useTargetsField, 'value')) ||
    (!useTargetsField && value.useTargets !== undefined)
  ) {
    throw new Error('Local server supplied invalid private item-use targets')
  }
  const useTargets = readItemUseTargets(useTargetsField?.value, items)
  const expertiseField = Object.getOwnPropertyDescriptor(value, 'expertise')
  if ((expertiseField && !Object.hasOwn(expertiseField, 'value')) || (!expertiseField && 'expertise' in value))
    throw new Error('Invalid private expertise field')
  const expertise = readPrivateExpertise(expertiseField?.value)
  return {
    status: 'ready',
    known: true,
    ownerId: value.ownerId,
    items,
    carrying,
    ...(equipment ? { equipment } : {}),
    ...(nativeCombatMode ? { nativeCombatMode } : {}),
    ...(useTargets === undefined ? {} : { useTargets }),
    ...(expertise ? { expertise } : {}),
    revision,
    message: items.length ? 'Inventory loaded.' : 'Your inventory is empty.',
  }
}

export function captureOwnershipReceipt(self: ClientEngine, request: ActionRequest): void {
  ownershipReceipts.set(request, {
    authority: self.authority,
    world: self.world,
    map: self.map,
    player: self.player,
    inventoryEpoch: self.inventoryEpoch || 0,
    mapGeneration: self.mapGeneration,
    scriptEpoch: self.authorityState.scriptEpoch,
    mapId: self.authorityState.mapId,
    mapEpoch: self.authorityState.mapEpoch,
  })
}

export function currentOwnershipReceipt(self: ClientEngine, request: ActionRequest, context: OwnershipReceiptContext): boolean {
  return (
    self.transferRequest === request &&
    !self.stopped &&
    self.ready &&
    self.authority === context.authority &&
    self.world === context.world &&
    self.map === context.map &&
    self.player === context.player &&
    (self.inventoryEpoch || 0) === context.inventoryEpoch &&
    request.epoch === context.inventoryEpoch &&
    self.mapGeneration === context.mapGeneration &&
    self.authorityState.scriptEpoch === context.scriptEpoch &&
    self.authorityState.mapId === context.mapId &&
    self.authorityState.mapEpoch === context.mapEpoch
  )
}

export function receiveInventoryInvalidated(self: ClientEngine, event: AuthorityInventoryInvalidation): void {
  if (
    self.stopped ||
    !self.authorityState ||
    event.epoch !== self.authorityState.scriptEpoch ||
    event.revision > self.authorityState.revision ||
    (self.inventoryInvalidation?.epoch === event.epoch && event.revision <= self.inventoryInvalidation.revision)
  )
    return
  self.inventoryInvalidation = { ...event }
  self.ownershipRevision = Math.max(self.ownershipRevision || 0, event.revision)
  if (self.interactionState?.inspected && (self.interactionState.revision ?? -1) < event.revision)
    self.clearContainerInspection()
  const request = self.transferRequest,
    receipt = request && ownershipReceipts.get(request)
  if (
    request &&
    receipt &&
    receipt.commitRevision === event.revision &&
    self.currentOwnershipReceipt(request, receipt)
  )
    return
  // A public tombstone or a load may already have started a current read.
  // Supersede only reads from before this committed ownership change.
  if (
    (self.inventoryRequest && self.inventoryRequest.revision >= event.revision) ||
    (self.inventoryState?.status === 'ready' &&
      self.inventoryState.known &&
      (self.inventoryState.revision ?? -1) >= event.revision)
  )
    return
  if (!self.inventoryRequest && !(self.inventoryState?.status === 'ready' && self.inventoryState.known)) return
  self.invalidateInventory('An owned item changed. Refreshing inventory…')
  // Startup, checkpoint loading and map activation already fetch inventory
  // after accepting their final world state.
  if (
    self.ready &&
    self.player &&
    !self.authorityState.creationRequired &&
    !self.mapLoading &&
    !self.mapActivationPending &&
    self.checkpointRequest?.action !== 'load'
  ) {
    self.refreshInventory().catch(() => {})
  }
}

export function finishInventoryMovementRequest(self: ClientEngine, commandId: number): void {
  if (self.authorityMovementRequestId !== commandId) return
  self.authorityMovementRequestId = undefined
  const ticket = self.inventoryMovementRetry,
    actor = self.authorityState?.actors.find(row => row.id === self.player?.id),
    terminal = actor?.lastCommand
  if (
    ticket?.commandId === commandId &&
    actor?.movement?.commandId !== commandId &&
    self.movement?.commandId !== commandId &&
    !(terminal?.id === commandId && ['completed', 'interrupted'].includes(terminal.status))
  ) {
    self.inventoryMovementRetry = undefined
    if (self.currentInventoryMovementRetry(ticket) && !self.inventoryRequest)
      self.setInventoryState({
        status: 'rejected',
        known: false,
        items: [],
        message: 'Movement did not complete. Refresh inventory.',
      })
  }
  self.resumeInventoryAfterMovement()
}

export function currentInventoryMovementRetry(self: ClientEngine, ticket: InventoryMovementRetry): boolean {
  const c = ticket.context
  return (
    !self.stopped &&
    self.ready &&
    self.authority === c.authority &&
    self.world === c.world &&
    self.map === c.map &&
    self.player === c.player &&
    self.world.entityManager === ticket.manager &&
    self.player.manager === ticket.manager &&
    ticket.allocation.isCurrent() &&
    (self.inventoryEpoch || 0) === c.inventoryEpoch &&
    self.mapGeneration === c.mapGeneration &&
    self.authorityState?.scriptEpoch === c.scriptEpoch &&
    self.authorityState.mapId === c.mapId &&
    self.authorityState.mapEpoch === c.mapEpoch
  )
}

export function resumeInventoryAfterMovement(self: ClientEngine): void {
  const ticket = self.inventoryMovementRetry
  if (!ticket) return
  if (!self.currentInventoryMovementRetry(ticket)) {
    self.inventoryMovementRetry = undefined
    return
  }
  const actor = self.authorityState.actors.find(row => row.id === self.player.id),
    terminal = actor?.lastCommand
  // A pre-command snapshot can already say movement:null. Only the exact
  // command's authoritative terminal state establishes a safe read boundary.
  if (
    !actor ||
    isActorMoving(actor) ||
    self.authorityState.revision < ticket.revision ||
    terminal?.id !== ticket.commandId ||
    !['completed', 'interrupted'].includes(terminal.status) ||
    self.inventoryRequest ||
    self.mapLoading ||
    self.mapActivationPending ||
    self.checkpointRequest?.action === 'load'
  )
    return
  self.inventoryMovementRetry = undefined
  self.refreshInventory({ retryAfterMovement: false }).catch(() => {})
}

export async function refreshInventory(self: ClientEngine, {
  allowMapActivation = false,
  retryAfterMovement = true,
} = {}): Promise<InventoryState | null | undefined> {
  if (!self.authority || !self.ready || !self.player || self.stopped) throw new Error('Local player is not ready')
  if (self.authorityState.creationRequired)
    throw Object.assign(new Error('Create your character before beginning the game'), { code: 'CREATION_REQUIRED' })
  if (!allowMapActivation && (self.mapLoading || self.mapActivationPending))
    throw Object.assign(new Error('A map is loading'), { code: 'BUSY' })
  if (self.inventoryRequest) return self.inventoryRequest.promise
  self.inventoryMovementRetry = undefined
  const actor = self.authorityState.actors.find(row => row.id === self.player.id),
    movementId = actor?.movement?.commandId ?? self.movement?.commandId ?? self.authorityMovementRequestId
  const retry =
    retryAfterMovement && Number.isSafeInteger(movementId) && Number(movementId) > 0
      ? {
          commandId: Number(movementId),
          revision: self.authorityState.revision,
          manager: self.world.entityManager,
          allocation: self.world.entityManager.captureEntityAllocation(self.player),
          context: {
            authority: self.authority,
            world: self.world,
            map: self.map,
            player: self.player,
            inventoryEpoch: self.inventoryEpoch || 0,
            mapGeneration: self.mapGeneration,
            scriptEpoch: self.authorityState.scriptEpoch,
            mapId: self.authorityState.mapId,
            mapEpoch: self.authorityState.mapEpoch,
          },
        }
      : undefined
  const request: InventoryRequest = {
    epoch: self.inventoryEpoch || 0,
    revision: Math.max(self.ownershipRevision || 0, self.authorityState.mutationRevision),
  }
  self.inventoryRequest = request
  self.setInventoryState({ status: 'pending', known: false, items: [], message: 'Refreshing inventory…' })
  request.promise = (async () => {
    try {
      const response = await self.authority.inventory(self.player.id)
      if (self.stopped || !self.ready) throw new Error('Client stopped during inventory request')
      if (request.epoch !== (self.inventoryEpoch || 0)) {
        throw Object.assign(new Error('Inventory request was superseded'), { code: 'INVENTORY_SUPERSEDED' })
      }
      const result = response.result
      if (
        response.status !== 'completed' ||
        !Number.isSafeInteger(response.revision) ||
        response.revision < 0 ||
        result?.kind !== 'inventory' ||
        typeof result.ownerId !== 'string' ||
        !result.ownerId ||
        result.ownerId !== self.player.sourcePath ||
        response.revision < (self.ownershipRevision || 0) ||
        isSupersededRevision(self.authorityState, response.revision)
      )
        throw new Error('Local server supplied invalid private inventory')
      const inventory = self.readPrivateInventory(result, response.revision)
      self.setInventoryState(inventory)
      if (
        self.interactionState?.inspected &&
        isCurrentRevision(self.authorityState, self.interactionState.revision)
      ) {
        self.interactionState = {
          ...self.interactionState,
          canTake: true,
          canPut: self.interactionState.kind !== 'corpse',
        }
        self.events.emit('Player:InteractionUpdated', self.interactionState)
      }
      return self.inventoryState
    } catch (error) {
      const currentActor = self.authorityState?.actors.find(row => row.id === self.player?.id),
        terminal = currentActor?.lastCommand
      const movementStillProved =
        retry &&
        (currentActor?.movement?.commandId === retry.commandId ||
          self.movement?.commandId === retry.commandId ||
          self.authorityMovementRequestId === retry.commandId ||
          (terminal?.id === retry.commandId && ['completed', 'interrupted'].includes(terminal.status)))
      if (
        errorCode(error) === 'BUSY' &&
        errorMessage(error) === 'The actor is already moving' &&
        retry &&
        movementStillProved &&
        self.inventoryRequest === request &&
        self.currentInventoryMovementRetry(retry)
      ) {
        self.inventoryMovementRetry = retry
        self.setInventoryState({
          status: 'pending',
          known: false,
          items: [],
          message: 'Waiting for movement to finish before refreshing inventory…',
        })
      } else if (!self.stopped && request.epoch === (self.inventoryEpoch || 0)) {
        self.setInventoryState({
          status: errorCode(error) === 'INVENTORY_UNAVAILABLE' ? 'unavailable' : 'rejected',
          known: false,
          items: [],
          message: errorMessage(error),
        })
      }
      if (errorCode(error) === 'INVENTORY_UNAVAILABLE') return self.inventoryState
      throw error
    } finally {
      if (self.inventoryRequest === request) self.inventoryRequest = null
      self.resumeInventoryAfterMovement()
    }
  })()
  return request.promise
}

export function currentItemUse(self: ClientEngine, request: ItemUseRequest, inventoryEpoch = true): boolean {
  return (
    self.itemUseRequest === request &&
    !self.stopped &&
    self.ready &&
    self.authority === request.authority &&
    self.world === request.world &&
    self.player === request.player &&
    self.map === request.map &&
    request.allocation.isCurrent() &&
    self.mapGeneration === request.mapGeneration &&
    self.authorityState?.mapId === request.mapId &&
    self.authorityState.mapEpoch === request.mapEpoch &&
    self.authorityState.scriptEpoch === request.scriptEpoch &&
    (!inventoryEpoch || (self.inventoryEpoch || 0) === request.epoch)
  )
}

export function revokeItemUse(self: ClientEngine, message: string, code = 'ITEM_USE_SUPERSEDED'): void {
  const request = self.itemUseRequest
  if (!request) return
  self.itemUseRequest = null
  if (self.transferRequest === request) self.transferRequest = null
  const error = Object.assign(new Error(message), { code })
  request.cancel(error)
  request.completion?.reject(error)
}

export function reconcileItemUse(self: ClientEngine, snapshot = self.authorityState): void {
  const request = self.itemUseRequest
  if (!request) return
  if (
    !self.currentItemUse(request) ||
    snapshot.mapId !== request.mapId ||
    snapshot.mapEpoch !== request.mapEpoch ||
    snapshot.scriptEpoch !== request.scriptEpoch
  ) {
    self.revokeItemUse('Item Use was superseded by a world change')
    return
  }
  const command = snapshot.actors.find(actor => actor.id === request.player.id)?.lastCommand
  if (!command || command.id < request.commandId) return
  if (command.id !== request.commandId || command.type !== 'use-item') {
    request.completion?.reject(
      Object.assign(new Error('Item Use completion was superseded by another command'), {
        code: 'ITEM_USE_SUPERSEDED',
      }),
    )
  } else if (command.status === 'rejected' || command.status === 'interrupted') {
    request.completion?.reject(
      Object.assign(new Error(command.message || 'Item Use was rejected'), { code: command.code }),
    )
  } else if (command.status === 'completed') {
    if (!command.result || Object.keys(command.result).length !== 1 || command.result.kind !== 'use-item') {
      request.completion?.reject(new Error('Local server supplied invalid public item-use completion'))
    } else request.completion?.resolve()
  }
}

export async function useInventoryItem(self: ClientEngine, itemId: string, targetId: string) {
  let request: ItemUseRequest | undefined,
    sent = false,
    refetched = false
  try {
    self.assertAuthorityCommandReady()
    let before = self.inventoryState
    if (before?.known && before.status === 'ready' && !isCurrentRevision(self.authorityState, before.revision)) {
      await self.refreshInventory()
      self.assertAuthorityCommandReady()
      before = self.inventoryState
    }
    if (!before?.known || before.status !== 'ready' || !isCurrentRevision(self.authorityState, before.revision)) {
      throw Object.assign(new Error('Refresh inventory before using a held item'), { code: 'INVENTORY_UNAVAILABLE' })
    }
    const items = privateItems(before.items),
      targets = readItemUseTargets(before.useTargets, items)
    const selected = items.find(item => item.id === itemId)
    if (!selected?.use || !hasPrivateItemUse(selected)) {
      throw Object.assign(new Error('This held item has no supported Use action'), { code: 'UNSUPPORTED_ITEM' })
    }
    if (typeof targetId !== 'string' || !privateItemUseAllowsTarget(selected, targets, targetId)) {
      throw Object.assign(new Error('Choose a current supported item-use target'), {
        code: 'ITEM_USE_TARGET_UNAVAILABLE',
      })
    }
    if (isPrivateReadAction(selected.use) && targetId !== self.player.id)
      throw new Error('A held written item is read by its owner')
    const revision = self.authorityState.revision
    let cancel!: (error: Error) => void
    const cancelled = new Promise<never>((_resolve, reject) => {
      cancel = reject
    })
    // Install a rejection observer immediately, including an epoch change
    // which arrives while the transport acknowledgement is still pending.
    void cancelled.catch(() => {})
    request = {
      action: 'use-item',
      commandId: self.authority.nextId,
      itemId,
      targetId,
      use: selected.use,
      epoch: self.inventoryEpoch || 0,
      authority: self.authority,
      world: self.world,
      player: self.player,
      map: self.map,
      allocation: self.world.entityManager.captureEntityAllocation(self.player),
      mapGeneration: self.mapGeneration,
      mapId: self.authorityState.mapId,
      mapEpoch: self.authorityState.mapEpoch,
      scriptEpoch: self.authorityState.scriptEpoch,
      cancelled,
      cancel,
    }
    self.itemUseRequest = request
    self.transferRequest = request
    self.captureOwnershipReceipt(request)
    self.invalidateConversation()
    self.clearContainerInspection()
    self.setInventoryState({ ...before, status: 'pending', message: 'Using held item…' })
    sent = true
    const response = await Promise.race([
      self.authority.useItem(self.player.id, itemId, targetId, revision),
      cancelled,
    ])
    if (!self.currentItemUse(request))
      throw Object.assign(new Error('Item Use was superseded'), { code: 'ITEM_USE_SUPERSEDED' })
    if (
      response.id !== request.commandId ||
      response.actorId !== request.player.id ||
      !Number.isSafeInteger(response.revision) ||
      response.revision < revision
    ) {
      throw new Error('Local server supplied invalid item-use acknowledgement')
    }
    if (response.status === 'accepted') {
      if (isPrivateReadAction(request.use)) throw new Error('Written Use cannot request a movement approach')
      if (
        response.targetId !== targetId ||
        response.result !== undefined ||
        !Array.isArray(response.path) ||
        !response.path.length ||
        response.path.length > 4096 ||
        !response.path.every(
          point =>
            Array.isArray(point) &&
            point.length === 2 &&
            point.every(value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff),
        )
      ) {
        throw new Error('Local server supplied invalid item-use approach')
      }
      self.authorityLastPath = response.path.map(point => [...point] as [number, number])
      self.setInventoryState({ ...before, status: 'pending', message: 'Approaching item-use target…' })
      const completion = new Promise<void>((resolve, reject) => {
        request!.completion = { resolve, reject }
      })
      self.reconcileItemUse()
      await Promise.race([completion, cancelled])
      if (!self.currentItemUse(request))
        throw Object.assign(new Error('Item Use was superseded'), { code: 'ITEM_USE_SUPERSEDED' })
      refetched = true
      await self.refreshInventory()
    } else if (response.status === 'completed') {
      const result = response.result
      const newspaper = request.use.profile === 'original-newspaper-use-v1',
        written = request.use.profile === 'original-written-use-v1',
        reading = newspaper || written,
        manual = request.use.profile === 'original-manual-use-v1',
        schematic = request.use.profile === 'original-schematic-use-v1',
        keys = [
          'kind',
          'itemId',
          'targetId',
          'defaultAction',
          'inventory',
          ...(reading ? ['document'] : []),
          ...(written ? ['assetsIdentity'] : []),
          ...(schematic ? ['schematic', 'schematics'] : []),
        ]
      if (
        !result ||
        Object.keys(result).length !== keys.length ||
        !keys.every(key => Object.hasOwn(result, key)) ||
        result.kind !== 'use-item' ||
        result.itemId !== itemId ||
        result.targetId !== targetId ||
        (reading || manual || schematic
          ? result.defaultAction !== 'run' && result.defaultAction !== 'skip'
          : result.defaultAction !== (request.use.profile === 'original-item-spell-use-v1' ? 'run' : 'skip')) ||
        !result.inventory
      )
        throw new Error('Local server supplied invalid completed item Use')
      const document = newspaper && result.document !== null ? readPrivateNewspaperDocument(result.document) : null
      const writtenDocument =
        written && result.document !== null ? readWrittenPresentationDocument(result.document) : null
      if (reading && result.defaultAction === 'skip' && (document !== null || writtenDocument !== null))
        throw new Error('Skipped written Use cannot open a reader')
      if (written && (typeof result.assetsIdentity !== 'string' || !/^[a-f0-9]{64}$/.test(result.assetsIdentity)))
        throw new Error('Invalid written art identity')
      const schematicView = schematic ? readSchematicsView(result.schematics) : null
      const learning = schematic
        ? readSchematicLearning(result.schematic, result.defaultAction as 'run' | 'skip', schematicView!)
        : null
      const receipt = self.readPrivateInventory(result.inventory, response.revision, { receiptOnly: true })
      const completedRequest = request
      const present = async () => {
        const request = completedRequest
        if (!self.currentItemUse(request)) throw Error('Written Use was superseded')
        const images = document
          ? await Promise.race([loadClientNewspaperGlyphs(self.assetLoader, document), cancelled])
          : Object.freeze([])
        let pages: WrittenPages | undefined,
          spread: ReturnType<WrittenPages['spread']> | undefined,
          src: string | undefined
        if (writtenDocument) {
          const assets = await Promise.race([self.loadWrittenAssets(), cancelled])
          if (!self.currentItemUse(request)) throw new Error('Written Use was superseded')
          if (assets.identity !== result.assetsIdentity)
            throw new Error('Written art differs from the authoritative content')
          pages = prepareWrittenPages(assets, writtenDocument)
          spread = pages.spread(0)
          src = writtenBitmapUrl(spread.bitmap)
        }
        if (!self.currentItemUse(request)) throw new Error('Written Use was superseded')
        if (
          response.revision < (self.ownershipRevision || 0) ||
          isSupersededRevision(self.authorityState, response.revision)
        ) {
          refetched = true
          await self.refreshInventory()
          if (schematicView) await self.refreshSchematics()
        } else {
          self.ownershipRevision = Math.max(self.ownershipRevision || 0, response.revision)
          self.setInventoryState(receipt)
          if (schematicView) self.getSchematicSession().apply(schematicView, response.revision)
          if (schematicView)
            self.setInventoryState({
              ...receipt,
              message: learning
                ? learning.learned
                  ? 'Schematic learned.'
                  : 'You already know this schematic.'
                : result.defaultAction === 'skip'
                  ? 'The script prevented learning.'
                  : 'No schematic was learned.',
            })
        }
        if ((document || writtenDocument) && self.currentItemUse(request)) {
          // Native56BC00 toggles an already open Written window. Session/map
          // changes revoke this request before any owner-private text appears.
          if (self.newspaperReading || self.writtenReading) {
            self.closeNewspaper()
            self.closeWritten()
          } else if (document) {
            self.newspaperReading = Object.freeze({
              itemId,
              document,
              images,
              scriptEpoch: request.scriptEpoch,
              mapId: request.mapId,
              mapEpoch: request.mapEpoch ?? 1,
            })
            self.events.emit('Player:NewspaperUpdated', self.newspaperReading)
          } else if (writtenDocument && pages && spread && src) {
            self.writtenSession = {
              pages,
              context: {
                world: request.world,
                player: request.player,
                map: request.map,
                allocation: request.allocation,
                mapGeneration: request.mapGeneration,
              },
            }
            self.writtenReading = Object.freeze({
              itemId,
              document: writtenDocument,
              page: 0,
              pages: pages.count,
              src,
              text: spread.text,
              scriptEpoch: request.scriptEpoch,
              mapId: request.mapId,
              mapEpoch: request.mapEpoch ?? 1,
            })
            self.events.emit('Player:WrittenUpdated', self.writtenReading)
          }
        }
      }
      if (reading) await Promise.race([self.queueReadingAction(present), cancelled])
      else await present()
    } else throw new Error('Local server supplied unsupported item-use status')
    if (!self.currentItemUse(request) || !self.inventoryState?.known || self.inventoryState.status !== 'ready')
      throw new Error('Item Use inventory did not settle')
    self.setInventoryState({
      ...self.inventoryState,
      message:
        request.use.profile === 'original-schematic-use-v1' ? self.inventoryState.message : 'Item use completed.',
    })
    return self.inventoryState
  } catch (error) {
    if (request && sent && self.currentItemUse(request, false)) {
      if (!refetched) {
        refetched = true
        self.invalidateInventory('Checking item use…')
        await self.refreshInventory().catch(() => {})
        if (request.use.profile === 'original-schematic-use-v1') await self.refreshSchematics().catch(() => {})
      }
      if (self.currentItemUse(request, false) && self.inventoryState)
        self.setInventoryState({ ...self.inventoryState, message: errorMessage(error) })
    }
    throw error
  } finally {
    if (request) ownershipReceipts.delete(request)
    if (self.itemUseRequest === request) self.itemUseRequest = null
    if (self.transferRequest === request) self.transferRequest = null
  }
}

export async function changeEquipment(self: ClientEngine, 
  action: 'equip' | 'unequip' | 'combat-mode',
  itemId?: string,
  requestedSlot?: EquipmentSlot,
  enabled?: boolean,
) {
  let request: ActionRequest | undefined
  try {
    self.assertAuthorityCommandReady()
    let before = self.inventoryState
    // Movement, pause and checkpoint actions can advance the mutation floor
    // without changing equipment. Refresh its private view before composing
    // a new intention instead of leaving the player with unusable controls.
    if (
      before?.known &&
      before.status === 'ready' &&
      (before.equipment?.supported || (action === 'combat-mode' && before.nativeCombatMode)) &&
      !isCurrentRevision(self.authorityState, before.revision)
    ) {
      await self.refreshInventory()
      self.assertAuthorityCommandReady()
      before = self.inventoryState
    }
    const equipment = before?.equipment?.supported ? before.equipment : undefined,
      native = action === 'combat-mode' ? before?.nativeCombatMode : undefined
    if (
      !before?.known ||
      before.status !== 'ready' ||
      !(equipment?.supported || native) ||
      !isCurrentRevision(self.authorityState, before.revision)
    ) {
      throw Object.assign(new Error('Refresh supported inventory before changing equipment'), {
        code: 'EQUIPMENT_UNAVAILABLE',
      })
    }
    const items = privateItems(before.items)
    let slot = requestedSlot
    if (action === 'equip') {
      const item = items.find(row => row.id === itemId)
      if (!item?.equipSlots?.length)
        throw Object.assign(new Error('This item cannot be equipped'), { code: 'UNSUPPORTED_ITEM' })
      slot ??=
        item.equipSlots.find(candidate => equipment!.slots.find(row => row.slot === candidate)?.itemId === null) ??
        item.equipSlots[0]
      if (!isEquipmentSlot(slot) || !item.equipSlots.includes(slot))
        throw Object.assign(new Error('This item does not fit that slot'), { code: 'INVALID_EQUIPMENT_SLOT' })
    } else if (action === 'unequip') {
      if (!isEquipmentSlot(slot) || !equipment!.slots.some(row => row.slot === slot && row.itemId !== null)) {
        throw Object.assign(new Error('That equipment slot is empty'), { code: 'NOT_EQUIPPED' })
      }
    } else if (typeof enabled !== 'boolean')
      throw Object.assign(new Error('Combat mode requires an enabled state'), { code: 'INVALID_COMMAND' })
    if (action === 'combat-mode' && (native?.enabled ?? equipment!.combatMode) === enabled) return before
    const revision = self.authorityState.revision
    request = { action, commandId: self.authority.nextId, epoch: self.inventoryEpoch || 0 }
    self.transferRequest = request
    self.captureOwnershipReceipt(request)
    const submitted = request,
      receipt = ownershipReceipts.get(request)!,
      current = () => self.currentOwnershipReceipt(submitted, receipt)
    self.invalidateConversation()
    self.clearContainerInspection()
    self.setInventoryState({
      ...before,
      status: 'pending',
      message:
        action === 'equip'
          ? 'Equipping item…'
          : action === 'unequip'
            ? 'Removing equipment…'
            : 'Changing combat stance…',
    })
    const response = await (action === 'equip'
      ? self.authority.equip(self.player.id, itemId!, slot!, revision)
      : action === 'unequip'
        ? self.authority.unequip(self.player.id, slot!, revision)
        : self.authority.combatMode(self.player.id, enabled!, revision))
    if (!current()) throw new Error('Equipment action was superseded')
    const result = response.result
    if (
      response.status !== 'completed' ||
      !Number.isSafeInteger(response.revision) ||
      response.revision < revision ||
      result?.kind !== action ||
      !result.inventory
    ) {
      throw new Error('Local server supplied an invalid equipment action')
    }
    const after = self.readPrivateInventory(result.inventory, response.revision)
    const afterEquipment = after.equipment?.supported ? after.equipment : undefined
    const unchanged = (rows: PrivateItem[]) => rows.map(({ equippedSlot: _worn, ...row }) => row)
    if (
      (native
        ? !after.nativeCombatMode || after.equipment !== undefined || after.nativeCombatMode.enabled !== enabled
        : !after.equipment?.supported) ||
      JSON.stringify(unchanged(after.items)) !== JSON.stringify(unchanged(items)) ||
      JSON.stringify(after.carrying) !== JSON.stringify(before.carrying) ||
      (action === 'equip' && afterEquipment!.slots.find(row => row.slot === slot)?.itemId !== itemId) ||
      (action === 'unequip' && afterEquipment!.slots.find(row => row.slot === slot)?.itemId !== null) ||
      (!native &&
        (action === 'combat-mode'
          ? afterEquipment!.combatMode !== enabled
          : afterEquipment!.combatMode !== equipment!.combatMode))
    ) {
      throw new Error('Local server supplied inconsistent equipment ownership or stance')
    }
    const deadline = performance.now() + 10000
    while ((self.authorityState?.revision ?? -1) < response.revision) {
      if (!current()) throw new Error('Equipment action was superseded')
      if (performance.now() >= deadline) throw new Error('Equipment snapshot did not arrive')
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    if (isSupersededRevision(self.authorityState, response.revision))
      throw new Error('Equipment response was superseded by a world change')
    const committed = self.authorityState.actors.find(actor => actor.id === self.player.id)?.lastCommand
    if (committed?.id !== response.id || committed.status !== 'completed' || committed.result?.kind !== action) {
      throw new Error('Equipment snapshot did not confirm the acknowledged command')
    }
    await self.authorityVisualReady
    if (!current() || isSupersededRevision(self.authorityState, response.revision))
      throw new Error('Equipment action was superseded')
    self.ownershipRevision = response.revision
    const message =
      action === 'equip'
        ? 'Item equipped.'
        : action === 'unequip'
          ? 'Item unequipped.'
          : enabled
            ? 'Weapons drawn.'
            : 'Weapons stowed.'
    self.setInventoryState({ ...after, message })
    return self.inventoryState
  } catch (error) {
    const receipt = request && ownershipReceipts.get(request)
    if (request && receipt && self.currentOwnershipReceipt(request, receipt)) {
      // Read after an uncertain acknowledgement; never resubmit an equip.
      self.invalidateInventory('Checking equipment…')
      await self.refreshInventory().catch(() => {})
    }
    throw error
  } finally {
    if (request) ownershipReceipts.delete(request)
    if (self.transferRequest === request) self.transferRequest = null
  }
}

export async function transferGroundItem(self: ClientEngine, action: 'pickup' | 'drop', itemId: string, quantity?: number) {
  let request: ActionRequest | undefined
  const mapGeneration = self.mapGeneration
  const map = self.map,
    world = self.world,
    scriptEpoch = self.authorityState?.scriptEpoch
  try {
    const actor = self.authorityState?.actors?.find(row => row.id === self.player?.id)
    const canInterruptMove = action === 'pickup' && !actor?.sourcePose && !self.preparingMovement
    const combatSnap = self.authorityState?.combat
    const combatOwn = combatSnap?.actors.find(row => row.id === self.player?.id)
    const canInterruptCombatWindup =
      canInterruptMove &&
      Boolean(
        combatOwn?.action && !combatOwn.action.resolved && combatSnap && combatSnap.clockMs < combatOwn.action.impactAtMs,
      )
    self.assertAuthorityCommandReady({
      allowMovementRetarget: canInterruptMove,
      allowCombatApproach: canInterruptMove,
      allowCombatAction: canInterruptCombatWindup,
    })
    if (!self.inventoryState?.known || self.inventoryState.status !== 'ready') {
      throw Object.assign(new Error('Actor inventory is unavailable; ownership must be explicitly known'), {
        code: 'INVENTORY_UNAVAILABLE',
      })
    }
    const before = privateItems(self.inventoryState.items)
    const source =
      action === 'pickup'
        ? self.getGroundInteractionTargets().find(
            item => item.id === itemId && self.getInteractionTarget(item.id)?.kind === 'ground',
          )
        : before.find(item => item.id === itemId && item.canDrop === true)
    if (!source || (action !== 'pickup' && action !== 'drop')) {
      throw Object.assign(new Error('This item does not support the requested ground action'), {
        code: 'UNSUPPORTED_ITEM',
      })
    }
    if (
      quantity !== undefined &&
      (action !== 'drop' ||
        source.type !== 'Gold' ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 0x7fffffff ||
        quantity > (source as PrivateItem).quantity!)
    ) {
      throw Object.assign(new Error('Gold drop amount must be a positive whole number within the selected pile'), {
        code: 'INVALID_QUANTITY',
      })
    }
    const requestedQuantity =
      action === 'drop' && source.type === 'Gold' ? (quantity ?? (source as PrivateItem).quantity) : undefined
    const nativePickupTarget = action === 'pickup' ? self.nativePickupTargets?.target(itemId) : undefined
    const originalItem =
      action === 'pickup'
        ? nativePickupTarget?.profile === 'original-item-transfer-v1'
        : (source as PrivateItem).transfer?.profile === 'original-item-transfer-v1'
    const nativePickupEntity = nativePickupTarget ? self.nativePickupTargets?.entity(itemId) : undefined
    const nativePickupLease = nativePickupEntity ? self.nativePickupTargets?.allocationLease(itemId) : undefined
    if (
      action === 'pickup' &&
      (nativePickupTarget || source.type === 'Food' || source.type === 'Gold' || source.type === 'Written') &&
      !nativePickupEntity
    )
      throw new Error('Native item pickup allocation is unavailable')
    if (action === 'pickup' && before.some(item => item.id === itemId))
      throw new Error('Ground and inventory views disagree')
    request = { action, epoch: self.inventoryEpoch || 0 }
    self.groundRequest = request
    self.invalidateConversation()
    self.clearContainerInspection()
    self.setGroundState(action, 'pending', action === 'pickup' ? 'Picking up item…' : 'Dropping item…')
    if (action === 'pickup') await self.useTarget(itemId, { groundAction: true })
    self.assertAuthorityCommandReady({ allowGroundRequest: true })
    if (mapGeneration !== self.mapGeneration)
      throw Object.assign(new Error('Ground action was superseded by map travel'), { code: 'INVENTORY_SUPERSEDED' })
    if (request.epoch !== (self.inventoryEpoch || 0))
      throw Object.assign(new Error('Ground action was superseded'), { code: 'INVENTORY_SUPERSEDED' })
    if (action === 'pickup') {
      const current = self.getGroundInteractionTargets().find(
        item => item.id === itemId && self.getInteractionTarget(item.id)?.kind === 'ground',
      )
      if (
        !current ||
        current.type !== source.type ||
        current.prototypeId !== source.prototypeId ||
        current.label !== source.label ||
        current.profile !== (source as GroundItem).profile
      )
        throw Object.assign(new Error('Ground pickup target is no longer current'), { code: 'INVENTORY_SUPERSEDED' })
      if (
        nativePickupEntity &&
        (!nativePickupLease?.isCurrent() || self.nativePickupTargets?.entity(itemId) !== nativePickupEntity)
      )
        throw Object.assign(new Error('Native item pickup allocation was superseded'), {
          code: 'INVENTORY_SUPERSEDED',
        })
    }
    const revision = self.authorityState.revision
    const actorLocation = [...self.authorityState.actors.find(actor => actor.id === self.player.id)!.location]
    request.commandId = self.authority.nextId
    self.transferRequest = request
    self.captureOwnershipReceipt(request)
    const response = await (action === 'drop'
      ? quantity === undefined
        ? self.authority.drop(self.player.id, itemId, revision)
        : self.authority.drop(self.player.id, itemId, revision, quantity)
      : self.authority.pickup(self.player.id, itemId, revision))
    if (self.stopped || !self.ready) throw new Error('Client stopped during ground action')
    if (request.epoch !== (self.inventoryEpoch || 0))
      throw Object.assign(new Error('Ground action was superseded'), { code: 'INVENTORY_SUPERSEDED' })
    if (mapGeneration !== self.mapGeneration)
      throw Object.assign(new Error('Ground action was superseded by map travel'), { code: 'INVENTORY_SUPERSEDED' })
    if (originalItem) {
      const receipt = ownershipReceipts.get(request)
      if (response.id !== request.commandId || !receipt || !self.currentOwnershipReceipt(request, receipt)) {
        throw Object.assign(new Error('Native item transfer was superseded'), { code: 'INVENTORY_SUPERSEDED' })
      }
    }
    const result = response.result
    if (
      response.status !== 'completed' ||
      !Number.isSafeInteger(response.revision) ||
      response.revision <= revision ||
      result?.kind !== action ||
      result[action === 'pickup' ? 'targetId' : 'itemId'] !== itemId ||
      result.inventory?.ownerId !== self.player.sourcePath
    )
      throw new Error('Local server supplied an invalid ground transfer')
    const inventoryView = self.readPrivateInventory(result.inventory, response.revision)
    const inventory = inventoryView.items
    const goldField = Object.getOwnPropertyDescriptor(result, 'gold'),
      gold =
        source.type === 'Gold'
          ? readGoldGroundTransferOutcome(
              goldField && Object.hasOwn(goldField, 'value') ? goldField.value : undefined,
              action,
            )
          : undefined
    if (!gold && (goldField || 'gold' in result))
      throw new Error('Local server supplied a Gold outcome for another item family')
    if (gold) {
      validateGoldGroundInventory(action, source, inventory, gold, requestedQuantity)
      if (action === 'drop') {
        const field = Object.getOwnPropertyDescriptor(result, 'ground')
        if ((!field && 'ground' in result) || (field && !Object.hasOwn(field, 'value')))
          throw new Error('Local server supplied an invalid dropped Gold target')
        if (field?.value !== undefined) {
          const ground = readNativePickupReceipt(field.value)
          if (
            ground.id !== gold.droppedId ||
            ground.type !== 'Gold' ||
            ground.prototypeId !== source.prototypeId ||
            (ground.mapId !== undefined && ground.mapId !== self.map.id)
          )
            throw new Error('Local server changed the dropped Gold birth')
        }
      }
    } else if (originalItem) {
      validateOriginalItemSurvivor(source, inventory)
      const field = Object.getOwnPropertyDescriptor(result, 'ground')
      if ((!field && 'ground' in result) || (field && !Object.hasOwn(field, 'value')))
        throw new Error('Local server supplied an invalid native item ground receipt')
      if (field?.value !== undefined) {
        const ground = readNativePickupReceipt(field.value)
        if (
          ground.id !== itemId ||
          ground.type !== source.type ||
          ground.prototypeId !== source.prototypeId ||
          ground.profile !== 'original-item-transfer-v1' ||
          (ground.mapId !== undefined && ground.mapId !== self.map.id)
        ) {
          throw new Error('Local server changed the native item ground receipt')
        }
      }
    } else {
      const unchanged = before.filter(item => item.id !== itemId)
      // A reviewed native Food joins its whole holder to the dense owner-list
      // policy. The explicit private capability survives unchanged on every
      // existing row; Food type alone cannot authorize slot normalization.
      const denseOwner =
        hasOriginalPotionTransfer(before) ||
        (action === 'pickup' &&
          !!nativePickupEntity &&
          hasOriginalPotionTransfer(inventory.filter(row => row.id === itemId)))
      if (
        (denseOwner
          ? !compactedPrivateSurvivors(
              unchanged,
              inventory.filter(row => row.id !== itemId),
            ) || JSON.stringify(inventory) !== JSON.stringify([...inventory].sort(comparePrivateItemWire))
          : unchanged.some(
              item => JSON.stringify(inventory.find(row => row.id === item.id)) !== JSON.stringify(item),
            )) ||
        inventory.length !== before.length + (action === 'pickup' ? 1 : -1)
      )
        throw new Error('Local server supplied inconsistent ground ownership')
      if (action === 'pickup') {
        const item = inventory.find(row => row.id === itemId)
        const occupied = new Set(before.map(row => row.slot))
        let slot = 0
        while (occupied.has(slot)) slot++
        if (
          !item ||
          (denseOwner || source.type === 'Food' ? item.slot !== before.length : item.slot !== slot) ||
          item.label !== source.label ||
          item.type !== source.type ||
          item.prototypeId !== source.prototypeId ||
          item.canDrop !== true ||
          item.quantity !== undefined
        ) {
          throw new Error('Local server changed the picked-up item')
        }
      } else {
        const ground =
          source.type === 'Food' ? readNativePickupReceipt(result.ground) : groundItems([result.ground])[0]!
        if (
          inventory.some(item => item.id === itemId) ||
          ground.id !== itemId ||
          ground.label !== source.label ||
          ground.type !== source.type ||
          ground.prototypeId !== source.prototypeId ||
          (ground.mapId !== undefined && ground.mapId !== self.map.id) ||
          JSON.stringify(ground.location) !== JSON.stringify(actorLocation)
        )
          throw new Error('Local server changed the dropped item')
      }
    }
    self.ownershipRevision = response.revision
    const message = action === 'pickup' ? 'Item picked up.' : 'Item dropped.'
    self.setInventoryState({
      ...inventoryView,
      message: inventory.length ? message : `${message} Your inventory is empty.`,
    })
    await self.groundVisualReady
    if (
      self.stopped ||
      request.epoch !== (self.inventoryEpoch || 0) ||
      mapGeneration !== self.mapGeneration ||
      self.map !== map ||
      self.world !== world ||
      self.authorityState?.scriptEpoch !== scriptEpoch ||
      self.groundRequest !== request
    )
      throw new Error('Ground action was superseded')
    self.setGroundState(action, 'completed', message)
    return {
      commandId: response.id,
      revision: response.revision,
      result: {
        ...result,
        ...(gold ? { gold } : {}),
        inventory: { ownerId: result.inventory!.ownerId, items: inventory, carrying: inventoryView.carrying },
      },
    }
  } catch (error) {
    if (request?.commandId && !self.stopped && request.epoch === (self.inventoryEpoch || 0)) {
      self.invalidateInventory('Checking item ownership…')
      await self.refreshInventory().catch(() => {})
    }
    if (
      !self.stopped &&
      mapGeneration === self.mapGeneration &&
      self.map === map &&
      self.world === world &&
      self.authorityState?.scriptEpoch === scriptEpoch &&
      (request ? self.groundRequest === request : !self.groundRequest)
    )
      self.setGroundState(action, 'rejected', errorMessage(error))
    throw error
  } finally {
    if (request) ownershipReceipts.delete(request)
    if (self.transferRequest === request) self.transferRequest = null
    if (self.groundRequest === request) self.groundRequest = null
  }
}

export async function transferItem(self: ClientEngine, action: 'take' | 'put' | 'take-all', targetId: string, itemId?: string) {
  let request: ActionRequest | undefined
  const mapGeneration = self.mapGeneration
  try {
    if (!['take', 'take-all', 'put'].includes(action)) throw new Error('Unsupported item transfer')
    self.assertAuthorityCommandReady()
    self.invalidateConversation()
    const inspected = self.interactionState
    if (
      !inspected?.inspected ||
      inspected.targetId !== targetId ||
      !Number.isSafeInteger(inspected.revision) ||
      !isCurrentRevision(self.authorityState, inspected.revision)
    ) {
      throw Object.assign(new Error('Inspect the container again before transferring an item'), {
        code: 'STALE_REVISION',
      })
    }
    if (!self.inventoryState?.known || self.inventoryState.status !== 'ready') {
      throw Object.assign(new Error('Actor inventory is unavailable; ownership must be explicitly known'), {
        code: 'INVENTORY_UNAVAILABLE',
      })
    }
    const before = privateItems(self.inventoryState.items)
    const containerBefore = privateItems(inspected.items)
    if (containerBefore.some(item => item.type === 'Food' && (item.use !== undefined || item.canDrop !== undefined)))
      throw new Error('Local server supplied held-only annotations in a container')
    const taking = action !== 'put',
      batch = action === 'take-all'
    const source = taking ? containerBefore : before
    const destination = taking ? before : containerBefore
    // A batch names only its container on the wire. Keep the entire inspected
    // set locally to check the private ACK; the server selects and validates
    // every item, including behavior flags that presentation cannot inspect.
    const selected = batch
      ? [...source].sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
      : source.filter(item => item.id === itemId)
    if (batch && !selected.length)
      throw Object.assign(new Error('This container is empty'), { code: 'EMPTY_CONTAINER' })
    if (batch && !supportsPrivateItemTakeAll(selected))
      throw Object.assign(new Error('These item families must be transferred individually'), {
        code: 'UNSUPPORTED_ITEM',
      })
    if (!batch && (!selected.length || selected.some(item => !isPrivateItemTransferable(item)))) {
      throw Object.assign(new Error('Only a supported whole item can be transferred'), { code: 'UNSUPPORTED_ITEM' })
    }
    const goldSource = !batch && selected[0]?.type === 'Gold' ? selected[0] : undefined
    const originalItem =
      !batch && selected[0]?.transfer?.profile === 'original-item-transfer-v1' ? selected[0] : undefined
    const nativeBatch = batch && supportsPrivateNativeItemTakeAll(selected)
    if (before.some(entry => containerBefore.some(other => other.id === entry.id))) {
      throw Object.assign(new Error('Private inventory views disagree; inspect again'), {
        code: 'INVENTORY_UNAVAILABLE',
      })
    }
    request = { action, commandId: self.authority.nextId, targetId, epoch: self.inventoryEpoch || 0 }
    self.transferRequest = request
    self.captureOwnershipReceipt(request)
    self.setInteractionState(
      targetId,
      'pending',
      batch ? 'Taking all items…' : taking ? 'Taking item…' : 'Putting item in container…',
    )
    const response = await (batch
      ? self.authority.takeAll(self.player.id, targetId, inspected.revision)
      : self.authority[action as 'take' | 'put'](self.player.id, targetId, itemId!, inspected.revision!))
    if (self.stopped || !self.ready) throw new Error('Client stopped during item transfer')
    if (request.epoch !== (self.inventoryEpoch || 0)) {
      throw Object.assign(new Error('Item transfer was superseded; inspect again'), { code: 'INVENTORY_SUPERSEDED' })
    }
    if (mapGeneration !== self.mapGeneration)
      throw Object.assign(new Error('Item transfer was superseded by a map transition'), {
        code: 'INVENTORY_SUPERSEDED',
      })
    if (goldSource || originalItem || nativeBatch) {
      const receipt = ownershipReceipts.get(request)
      if (
        response.id !== request.commandId ||
        !receipt ||
        !self.currentOwnershipReceipt(request, receipt) ||
        (nativeBatch && isSupersededRevision(self.authorityState, response.revision))
      ) {
        throw Object.assign(new Error('Native item transfer was superseded; inspect again'), {
          code: 'INVENTORY_SUPERSEDED',
        })
      }
    }
    const result = response.result
    const batchField = nativeBatch && result ? Object.getOwnPropertyDescriptor(result, 'itemIds') : undefined
    const batchIds = nativeBatch
      ? readPrivateItemBatchIds(batchField && Object.hasOwn(batchField, 'value') ? batchField.value : undefined)
      : undefined
    if (
      response.status !== 'completed' ||
      !Number.isSafeInteger(response.revision) ||
      response.revision <= inspected.revision ||
      result?.kind !== action ||
      result.targetId !== targetId ||
      (batch
        ? selected.some(item => !isPrivateItemTransferable(item)) ||
          !Array.isArray(batchIds ?? result.itemIds) ||
          JSON.stringify(batchIds ?? result.itemIds) !== JSON.stringify(selected.map(item => item.id))
        : result.itemId !== itemId) ||
      result.inventory?.ownerId !== self.player.sourcePath
    )
      throw new Error('Local server supplied an invalid item transfer')
    const remaining = privateItems(result.items),
      inventoryView = self.readPrivateInventory(result.inventory, response.revision)
    if (remaining.some(item => item.type === 'Food' && (item.use !== undefined || item.canDrop !== undefined)))
      throw new Error('Local server supplied held-only annotations in a container')
    const inventory = inventoryView.items
    const goldField = Object.getOwnPropertyDescriptor(result, 'gold'),
      gold = goldSource
        ? readGoldGroundTransferOutcome(
            goldField && Object.hasOwn(goldField, 'value') ? goldField.value : undefined,
            'pickup',
          )
        : undefined
    if (!gold && (goldField || 'gold' in result))
      throw new Error('Local server supplied a Gold outcome for another item family')
    if (gold && goldSource) {
      if (gold.quantity !== goldSource.quantity)
        throw new Error('Local server changed the selected Gold transfer quantity')
      validateGoldGroundInventory('pickup', goldSource, inventory, gold)
      if (remaining.some(entry => inventory.some(other => other.id === entry.id)))
        throw new Error('Local server supplied inconsistent item ownership')
    } else if (originalItem || nativeBatch) {
      for (const source of nativeBatch ? selected : [originalItem!]) {
        validateOriginalItemSurvivor(source, inventory)
        validateOriginalItemSurvivor(source, remaining)
      }
      if (remaining.some(entry => inventory.some(other => other.id === entry.id)))
        throw new Error('Local server supplied inconsistent item ownership')
    } else {
      const sourceAfter = taking ? remaining : inventory
      const destinationAfter = taking ? inventory : remaining
      const selectedIds = new Set(selected.map(item => item.id))
      const denseSource = hasOriginalPotionTransfer(source)
      const denseDestination = hasOriginalPotionTransfer(destination) || hasOriginalPotionTransfer(selected)
      const expected = source.filter(entry => !selectedIds.has(entry.id))
      const expectedIds = new Set([...destination.map(entry => entry.id), ...selectedIds])
      const occupied = new Set(destination.map(entry => entry.slot))
      const changedItem = selected.some((item, index) => {
        const moved = destinationAfter.find(entry => entry.id === item.id)
        let slot = 0
        while (occupied.has(slot)) slot++
        occupied.add(slot)
        if (!moved || (denseDestination ? moved.slot !== destination.length + index : batch && moved.slot !== slot))
          return true
        if (item.type === 'Food') {
          if (
            moved.slot !== destination.length ||
            !isPrivateItemTransferable(moved) ||
            (!taking && (moved.use !== undefined || moved.canDrop !== undefined))
          )
            return true
          // Only holder-specific actions and the destination cell may change.
          // In particular, the independent transfer capability and immutable
          // source presentation metadata must survive in either direction.
          const { slot: _sourceSlot, use: _sourceUse, canDrop: _sourceDrop, ...sourceFacts } = item
          const { slot: _targetSlot, use: _targetUse, canDrop: _targetDrop, ...targetFacts } = moved
          return JSON.stringify(sourceFacts) !== JSON.stringify(targetFacts)
        }
        return JSON.stringify({ ...moved, slot: item.slot }) !== JSON.stringify(item)
      })
      if (
        sourceAfter.length !== expected.length ||
        (denseSource
          ? !compactedPrivateSurvivors(expected, sourceAfter)
          : expected.some(
              entry => JSON.stringify(sourceAfter.find(other => other.id === entry.id)) !== JSON.stringify(entry),
            )) ||
        destinationAfter.length !== destination.length + selected.length ||
        changedItem ||
        destinationAfter.some(entry => !expectedIds.has(entry.id)) ||
        (denseDestination &&
          JSON.stringify(destinationAfter) !== JSON.stringify([...destinationAfter].sort(comparePrivateItemWire))) ||
        (denseDestination
          ? !compactedPrivateSurvivors(
              destination,
              destinationAfter.filter(entry => !selectedIds.has(entry.id)),
            )
          : destination.some(
              entry =>
                JSON.stringify(destinationAfter.find(other => other.id === entry.id)) !== JSON.stringify(entry),
            )) ||
        remaining.some(entry => inventory.some(other => other.id === entry.id))
      )
        throw new Error('Local server supplied inconsistent item ownership')
    }
    self.ownershipRevision = response.revision
    const message = nativeBatch
      ? 'Transfer completed.'
      : batch
        ? 'All items taken.'
        : taking
          ? 'Item taken.'
          : 'Item put in container.'
    self.setInventoryState({
      ...inventoryView,
      message: inventory.length ? message : `${message} Your inventory is empty.`,
    })
    // A native empty pile can retire in the committed snapshot before its
    // private ACK. Keep the inventory outcome without recreating its UI.
    if (
      (gold || originalItem || nativeBatch) &&
      !['container', 'corpse'].includes(self.getInteractionTarget(targetId)?.kind || '')
    )
      self.clearContainerInspection()
    else
      self.setInteractionState(
        targetId,
        'completed',
        remaining.length ? message : `${message} This inventory is empty.`,
        null,
        remaining,
        response.revision,
      )
    return {
      commandId: response.id,
      revision: response.revision,
      result: {
        ...result,
        ...(gold ? { gold } : {}),
        ...(batchIds ? { itemIds: batchIds } : {}),
        items: remaining,
        inventory: { ownerId: result.inventory!.ownerId, items: inventory, carrying: inventoryView.carrying },
      },
    }
  } catch (error) {
    const currentRequest = !request || request.epoch === (self.inventoryEpoch || 0)
    if (request && !self.stopped && request.epoch === (self.inventoryEpoch || 0)) {
      // A timeout may hide a committed transfer. Re-read; never retry it.
      self.invalidateInventory('Checking item ownership…')
      await self.refreshInventory().catch(() => {})
    }
    if (
      !self.stopped &&
      currentRequest &&
      mapGeneration === self.mapGeneration &&
      (!self.transferRequest || self.transferRequest === request)
    ) {
      self.setInteractionState(targetId, 'rejected', errorMessage(error))
    }
    throw error
  } finally {
    if (request) ownershipReceipts.delete(request)
    if (self.transferRequest === request) self.transferRequest = null
  }
}

export function assertAuthorityCommandReady(self: ClientEngine, {
  allowPaused = false,
  allowGroundRequest = false,
  allowConversationRequest = false,
  allowCombatAction = false,
  allowUnable = false,
  allowCombatRequest = false,
  allowCreation = false,
  allowCreationRequest = false,
  allowCombatApproach = false,
  allowMovementRetarget = false,
} = {}) {
  if (!self.authority || !self.ready || !self.player || self.stopped) throw new Error('Local player is not ready')
  if (self.authorityState.creationRequired && !allowCreation)
    throw Object.assign(new Error('Create your character before beginning the game'), { code: 'CREATION_REQUIRED' })
  if (self.creationSession?.busy && !allowCreationRequest)
    throw Object.assign(new Error('A character creation request is in progress'), { code: 'BUSY' })
  if (self.mapLoading || self.mapActivationPending || self.travelRequest)
    throw Object.assign(new Error('A map transition is in progress'), { code: 'BUSY' })
  if (self.companionSession?.commandBusy)
    throw Object.assign(new Error('A companion action is already in progress'), { code: 'BUSY' })
  if (self.schematicSession?.busy)
    throw Object.assign(new Error('A schematic action is already in progress'), { code: 'BUSY' })
  if (self.merchantSession?.busy)
    throw Object.assign(new Error('A merchant action is already in progress'), { code: 'BUSY' })
  if (self.combatSession?.commandBusy && !allowCombatRequest)
    throw Object.assign(new Error('A combat request is already in progress'), { code: 'BUSY' })
  const combatActor = self.authorityState?.combat?.actors.find(row => row.id === self.player.id),
    resourceActor = self.authorityState?.resources?.actors.find(row => row.id === self.player.id),
    life = resourceActor?.life ?? combatActor?.life
  if (!allowUnable && life && life !== 'conscious')
    throw Object.assign(
      new Error(
        life === 'unconscious'
          ? 'Your character is unconscious. Wait for fatigue recovery or load a checkpoint.'
          : 'Your character has died. Load a checkpoint to continue.',
      ),
      { code: life === 'dead' ? 'DEFEATED' : 'UNCONSCIOUS' },
    )
  if (
    !allowCombatAction &&
    (combatActor?.action ||
      (self.combatState?.supported && self.combatState.backend === 'source-native' && self.combatState.busy))
  )
    throw Object.assign(new Error('Your character is already attacking'), { code: 'BUSY' })
  if (self.pauseRequest || self.pausePending) {
    throw Object.assign(new Error('A pause action is already in progress'), { code: 'BUSY' })
  }
  if (!allowPaused && self.authorityState?.pause?.paused) {
    throw Object.assign(new Error('The local game is paused'), { code: 'PAUSED' })
  }
  if (self.checkpointRequest || self.checkpointPending || self.authorityState?.checkpoint?.busy) {
    throw Object.assign(new Error('A checkpoint action is already in progress'), { code: 'BUSY' })
  }
  if (self.transferRequest || self.inventoryRequest || (self.groundRequest && !allowGroundRequest)) {
    throw Object.assign(new Error('An inventory action is already in progress'), { code: 'BUSY' })
  }
  if (self.characterRequest || self.journalRequest || (self.conversationRequest && !allowConversationRequest)) {
    throw Object.assign(new Error('A conversation or journal action is already in progress'), { code: 'BUSY' })
  }
  const movingActor = self.authorityState?.actors.find(actor => actor.id === self.player.id)
  if (
    !allowMovementRetarget &&
    (self.movement ||
      self.preparingMovement ||
      (isActorMoving(movingActor) && !(allowCombatApproach && isCombatApproach(movingActor))))
  ) {
    throw Object.assign(new Error('Player is already moving'), { code: 'BUSY' })
  }
}

export function getCheckpointDevelopmentState(self: ClientEngine) {
  const state = self.authorityState?.checkpoint
  if (!state) return { supported: false, busy: false }
  // Diagnostics expose capability and outcomes, never private save paths or
  // credentials. Error fields also follow an explicit public allowlist.
  return {
    supported: state.supported === true,
    busy: state.busy === true,
    ...(['save', 'load'].includes(state.lastAction || '') ? { lastAction: state.lastAction } : {}),
    ...(typeof state.savedAt === 'string' ? { savedAt: state.savedAt } : {}),
    ...(state.error && typeof state.error.message === 'string'
      ? {
          error: {
            ...(typeof state.error.code === 'string' ? { code: state.error.code } : {}),
            message: state.error.message,
          },
        }
      : {}),
  }
}

export function publishPauseState(self: ClientEngine, status = self.pauseState?.status || 'idle', message?: string) {
  if (self.stopped) return
  const state = self.getPauseDevelopmentState()
  self.pauseState = {
    ...state,
    moving: isActorMoving(self.authorityState?.actors.find(actor => actor.id === self.player?.id)),
    status,
    message:
      message ||
      (status === 'pending' ? self.pauseState?.message : state.paused ? 'Local game paused.' : 'Local game running.'),
  }
  const signature = JSON.stringify(self.pauseState)
  if (signature !== self.pauseSignature) {
    self.pauseSignature = signature
    self.events.emit('Player:PauseUpdated', self.pauseState)
  }
}

export async function setPaused(self: ClientEngine, paused: boolean) {
  let request: ActionRequest | undefined
  try {
    if (!self.authority || !self.ready || !self.player || self.stopped) throw new Error('Local player is not ready')
    if (self.mapLoading || self.mapActivationPending || self.travelRequest)
      throw Object.assign(new Error('A map transition is in progress'), { code: 'BUSY' })
    if (self.authorityState.creationRequired || self.creationSession?.busy)
      throw Object.assign(new Error('Create your character before beginning the game'), { code: 'CREATION_REQUIRED' })
    if (typeof paused !== 'boolean') throw new Error('Pause state must be a boolean')
    if (
      self.schematicSession?.busy ||
      self.pauseRequest ||
      self.pausePending ||
      self.checkpointRequest ||
      self.checkpointPending ||
      self.transferRequest ||
      self.inventoryRequest ||
      self.groundRequest ||
      self.conversationRequest ||
      self.journalRequest ||
      self.characterRequest ||
      self.companionSession?.commandBusy ||
      self.merchantSession?.busy ||
      self.combatSession?.commandBusy ||
      self.authorityState?.checkpoint?.busy
    ) {
      throw Object.assign(new Error('Another session action is already in progress'), { code: 'BUSY' })
    }
    if (self.authorityState?.pause?.supported !== true) {
      throw Object.assign(new Error('Pausing is unavailable for this session'), { code: 'PAUSE_UNAVAILABLE' })
    }
    const action = paused ? 'pause' : 'resume'
    request = { action, paused }
    self.pauseRequest = request
    self.invalidateConversation()
    self.clearContainerInspection()
    self.publishPauseState('pending', paused ? 'Pausing local game…' : 'Resuming local game…')
    // Pause is permitted while an existing movement or approach is pending.
    // Its acknowledgement must never replace that command's completion wait.
    const accepted = await self.authority[action](self.player.id)
    if (!self.ready || self.stopped) throw new Error('Client stopped during pause request')
    if (
      accepted.status !== 'completed' ||
      accepted.result?.kind !== action ||
      accepted.result.paused !== paused ||
      !Number.isSafeInteger(accepted.id) ||
      accepted.id < 1 ||
      !Number.isSafeInteger(accepted.revision) ||
      accepted.revision < 0
    ) {
      throw new Error('Local server supplied an invalid pause result')
    }
    const completed = await new Promise<PauseCompletion>((resolve, reject) => {
      const pending: PausePending = {
        action,
        paused,
        commandId: accepted.id,
        revision: accepted.revision,
        resolve,
        reject,
      }
      self.pausePending = pending
      pending.timer = setTimeout(() => {
        if (self.pausePending !== pending) return
        self.pausePending = null
        reject(Object.assign(new Error('Timed out waiting for the local pause state'), { code: 'PAUSE_TIMEOUT' }))
      }, 5000)
      // A pause leaves actor.lastCommand intact. Reconcile the acknowledged
      // revision and server pause state, including broadcasts received first.
      self.reconcilePause()
    })
    if (!self.ready || self.stopped) throw new Error('Client stopped during pause completion')
    self.publishPauseState('completed')
    return completed
  } catch (error) {
    if (request || (!self.pauseRequest && !self.pausePending)) self.publishPauseState('rejected', errorMessage(error))
    throw error
  } finally {
    if (self.pauseRequest === request) self.pauseRequest = null
  }
}

export function reconcilePause(self: ClientEngine) {
  const pending = self.pausePending
  if (!pending || self.stopped || !self.ready || (self.authorityState?.revision ?? -1) < pending.revision) return
  self.pausePending = null
  clearTimeout(pending.timer)
  if (self.authorityState?.pause?.paused !== pending.paused) {
    pending.reject(
      Object.assign(new Error('A newer session action changed the local pause state'), { code: 'PAUSE_SUPERSEDED' }),
    )
    return
  }
  pending.resolve({ commandId: pending.commandId, kind: pending.action, paused: pending.paused })
}

export async function requestCheckpoint(self: ClientEngine, action: 'save' | 'load') {
  let request: ActionRequest | undefined
  try {
    self.assertAuthorityCommandReady({
      allowPaused: true,
      allowCombatAction: true,
      allowUnable: true,
      allowCreation: true,
    })
    self.invalidateConversation()
    if (action === 'load') {
      self.revokeItemUse('Item Use was superseded by checkpoint loading')
      self.clearContainerInspection()
      if (self.inventoryState) self.invalidateInventory('Loading inventory…')
    }
    request = { action }
    self.checkpointRequest = request
    if (action === 'load') {
      self.schematicSession?.reset()
      self.townmapSession?.reset()
    }
    if (action === 'load') self.examineSession?.reset()
    self.setCheckpointState(action, 'pending', action === 'save' ? 'Saving checkpoint…' : 'Loading checkpoint…')
    const accepted = await self.authority[action](self.player.id)
    if (!self.ready || self.stopped) throw new Error('Client stopped during checkpoint request')
    if (
      accepted.status !== 'completed' ||
      accepted.result?.kind !== action ||
      typeof accepted.result.savedAt !== 'string'
    )
      throw new Error('Local server supplied an invalid checkpoint result')
    const completed = await new Promise<CheckpointCompletion>((resolve, reject) => {
      self.checkpointPending = { action, commandId: accepted.id, resolve, reject }
      // A terminal snapshot can precede its acknowledgement. Reconcile the
      // newest received state without writing the acknowledgement into it.
      self.reconcileCheckpoint()
    })
    if (!self.ready || self.stopped) throw new Error('Client stopped during checkpoint completion')
    if (action === 'load' && self.authorityState.creationRequired !== undefined) {
      self.creationSession?.invalidate()
      await self.getCreationSession().fetch()
      if (!self.authorityState.creationRequired) await self.refreshCreatedCharacterPrivateViews()
    }
    if (action === 'load' && self.authorityState.creationRequired === undefined && self.inventoryState)
      await self.refreshInventory()
    if (action === 'load' && self.authorityState.creationRequired === undefined && self.journalState)
      await self.getConversationSession().fetchJournal()
    if (action === 'load' && self.authorityState.creationRequired === undefined && self.companionSession)
      await self.companionSession.fetch()
    if (action === 'load' && self.authorityState.creationRequired === undefined) await self.getCombatSession().fetch()
    if (action === 'load' && self.authorityState.actors.find(actor => actor.id === self.player.id)?.sourcePose) {
      if (!self.ready || self.stopped) throw new Error('Client stopped during checkpoint refresh')
      // Loading can replace a distant position without a map transition.
      // This is viewport policy after committed presentation, not a Source write.
      self.scene.setCameraLocation(self.player.base.location)
    }
    self.setCheckpointState(
      action,
      'completed',
      action === 'save' ? 'Checkpoint saved.' : 'Checkpoint loaded.',
      completed.savedAt,
    )
    return completed
  } catch (error) {
    // A second local request must not replace an outstanding action's status.
    if (request || (!self.checkpointRequest && !self.checkpointPending)) {
      self.setCheckpointState(action, 'rejected', errorMessage(error))
    }
    if (request && action === 'load' && self.inventoryState && !self.stopped && !self.inventoryRequest) {
      await self.refreshInventory().catch(() => {})
    }
    throw error
  } finally {
    if (request && self.checkpointRequest === request) {
      self.checkpointRequest = null
      if (action === 'load') self.townmapSession?.resume()
    }
  }
}

export function reconcileCheckpoint(self: ClientEngine) {
  const pending = self.checkpointPending
  if (!pending || pending.finishing || self.mapLoading || self.mapActivationPending) return
  const command = self.authorityState?.actors.find(actor => actor.id === self.player?.id)?.lastCommand
  if (command?.id !== pending.commandId || command.type !== pending.action) return
  if (command.status === 'interrupted') {
    self.checkpointPending = null
    pending.reject(
      Object.assign(new Error(command.message || 'Checkpoint action was interrupted'), { code: command.code }),
    )
  } else if (
    command.status === 'completed' &&
    command.result?.kind === pending.action &&
    typeof command.result.savedAt === 'string'
  ) {
    pending.finishing = true
    Promise.all([
      self.authorityVisualReady,
      self.groundVisualReady,
      self.npcVisualReady,
      self.scriptVisualReady,
      self.nativeItemVisualReady,
      self.nativeContainerVisualReady,
      self.nativeBloodVisualReady,
    ]).then(
      () => {
        if (self.checkpointPending !== pending || self.stopped) return
        self.checkpointPending = null
        pending.resolve({ commandId: pending.commandId, kind: pending.action, savedAt: command.result!.savedAt! })
      },
      error => self.onRuntimeError(error),
    )
  }
}

export function applyAuthorityDoors(self: ClientEngine, doors: InteractionTarget[]) {
  const entities = new Map()
  for (const entity of self.world.entityManager.entities.values()) {
    if (entity.sourcePath && entity.map === self.map) entities.set(entity.sourcePath, entity)
  }
  for (const door of doors) {
    const entity = entities.get(door.id)
    if (!entity) throw new Error('Local server door has no matching map object')
    // Unsupported artwork has no managed pose on the host. Preserve its
    // converted collision flags here too, including an inherited NoBlock.
    if (!Number.isInteger(door.closedFrame) || !Number.isInteger(door.openFrame)) continue
    entity.portalOpen = door.open
    const sprite = entity.visual?.classes?.current?.sprite
    const frame = Number.isInteger(door.frame) ? door.frame : door.open ? door.openFrame : door.closedFrame
    if (sprite && Number.isInteger(door.openFrame) && Number.isInteger(door.closedFrame)) sprite.setPortalState(frame)
  }
  const signature = JSON.stringify(doors)
  if (signature !== self.authorityDoorSignature) {
    self.authorityDoorSignature = signature
    self.events.emit('World:InteractionsUpdated', doors)
  }
}

export function applyAuthorityContainers(self: ClientEngine, containers: InteractionTarget[]) {
  if (self.interactionState?.kind === 'corpse' && !self.getInteractionTarget(self.interactionState.targetId))
    self.clearContainerInspection()
  const signature = JSON.stringify(containers)
  if (signature !== self.authorityContainerSignature) {
    self.authorityContainerSignature = signature
    self.events.emit('World:ContainersUpdated', containers)
  }
}

export function applyNativePickupTargets(self: ClientEngine, snapshot: AuthoritySnapshot): void {
  const input = readNativePickupTargets(
    snapshot.nativePickupTargets,
    snapshot.nativeItems,
    snapshot.mapId,
    snapshot.mapEpoch,
  )
  if (input === undefined && !self.nativePickupTargets) return
  self.disposeNativePickupTargets(false)
  if (input !== undefined) {
    const world = self.world,
      map = self.map,
      roster = self.nativeItemRoster
    if (!roster) throw new Error('Native pickup targets have no committed native item roster')
    self.nativePickupTargets = new ClientNativePickupTargets(input, snapshot.nativeItems, {
      manager: world.entityManager,
      map,
      roster,
      mapEpoch: snapshot.mapEpoch,
      isCurrent: () =>
        !self.stopped &&
        !self.mapLoading &&
        self.authorityState === snapshot &&
        self.world === world &&
        self.gameEngine.world === world &&
        self.map === map &&
        world.maps.get(map.id!) === map &&
        self.nativeItemRoster === roster,
    })
  }
  self.publishGroundInteractionTargets()
}
