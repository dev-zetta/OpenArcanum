import { rendererProfile } from '../shared/profiler/runtime'
import ClientSoundSchemes from './ClientSoundSchemes'
import { readSnapshotMovementModes, type MovementMode, type MovementModeState } from '../shared/MovementModes'
import { AUTHORITY_PROTOCOL_VERSION, type BetaRemoteActorPresence, type GameplaySnapshot } from '../shared/AuthorityProtocol'
import type { ScriptedConversationEvent } from '../shared/ScriptedConversation'
import OriginalCorpsePresentation from './OriginalCorpsePresentation'
import OriginalNpcLifecyclePresentation, {
  validateOriginalNpcLifecycles,
  validateCorpseLootTargets,
} from './OriginalNpcLifecyclePresentation'
import ClientScriptEngine from '../shared/scripting/ClientScriptEngine'
import NodeScriptLoader from '../shared/scripting/NodeScriptLoader'
import { defineScript, type ClientScriptDefinition, type ScriptPresentation } from '../shared/scripting/ScriptApi'
import type {
  AuthorityPresentation,
  AuthorityInventoryInvalidation,
  ScriptMessageState,
  ScriptObjectState,
} from './ClientScriptTypes'
import { readAuthorityPresentation } from '../shared/written/WrittenPresentationEvent'
import type { NewspaperReading } from './NewspaperReading'
import { readPrivateNewspaperDocument } from '../shared/written/ReadNewspaperDocument'
import { loadClientNewspaperGlyphs } from './ClientNewspaperGlyphs'
import type { WrittenReading } from './WrittenReading'
import { prepareWrittenPages, writtenBitmapUrl, type WrittenPages } from './ClientWrittenBitmap'
import { loadOriginalWrittenAssets, type OriginalWrittenAssets } from '../shared/written/OriginalWrittenAssets'
import { readWrittenPresentationDocument } from '../shared/written/WrittenImage'
import { snapshotNpcs, readActorSourcePose, type SnapshotNpc } from './ClientNpcTypes'
import {
  originalNpcBodyVisual,
  originalNpcBodyClipReady,
  applyOriginalNpcBodyFrame,
  prepareOriginalNpcBodyClips,
} from './OriginalNpcBodyPresentation'
import { originalNpcBodySelection } from '../shared/render/OriginalNpcBodyPose'
import {
  readManagedNpcSnapshot,
  prepareManagedNpcPlacements,
  type ManagedNpcRoster,
  type ManagedNpcPlacementDraft,
} from './ClientManagedNpcs'
import {
  readCritterTerrainSnapshot,
  publishedCritterTerrainIds,
  prepareCritterTerrain,
  type CritterTerrainDraft,
} from './ClientCritterTerrain'
import {
  readGeneratedNpcSnapshot,
  validateGeneratedNpcTimeline,
  captureGeneratedNpcTemplates,
  emptyGeneratedNpcTemplates,
  prepareGeneratedNpcs,
  type GeneratedNpcTemplates,
  type GeneratedNpcRoster,
  type GeneratedNpcProjection,
} from './ClientGeneratedNpcs'
import {
  readItemLifecycleSnapshot,
  prepareItemLifecycleProjection,
  type ItemLifecycleRoster,
  type ItemLifecycleDraft,
  type LegacyGroundRoster,
} from './ClientItemLifecycle'
import {
  captureNativeItemTemplates,
  emptyNativeItemTemplates,
  stageNativeItems,
  type NativeItemTemplates,
  type NativeItemRoster,
  type NativeItemProjection,
} from './ClientNativeItems'
import {
  readNativeItemSnapshot,
  validateNativeItemTimeline,
  type NativeItemSnapshot,
} from '../shared/entity/NativeItemProjection'
import {
  captureNativeContainerTemplates,
  emptyNativeContainerTemplates,
  stageNativeContainers,
  type NativeContainerTemplates,
  type NativeContainerRoster,
  type NativeContainerProjection,
} from './ClientNativeContainers'
import {
  captureNativeBloodTemplates,
  emptyNativeBloodTemplates,
  stageNativeBlood,
  type NativeBloodTemplates,
  type NativeBloodRoster,
  type NativeBloodProjection,
} from './ClientNativeBlood'
import {
  readNativeContainerSnapshot,
  validateNativeContainerTimeline,
  type NativeContainerSnapshot,
} from '../shared/entity/NativeContainerProjection'
import {
  readNativeBloodSnapshot,
  validateNativeBloodTimeline,
  type NativeBloodSnapshot,
} from '../shared/entity/NativeBloodProjection'
import CompanionSession from './CompanionSession'
import CombatSession from './CombatSession'
import {
  readCombatSnapshot,
  readCombatView,
  combatAnimationFrame,
  type CombatActor,
  type CombatSnapshot,
  type CombatState,
} from './ClientCombatTypes'
import { warmOriginalPlayerCombatClips } from './OriginalPlayerCombatArtwork'
import { ownedCombatSpriteVisual } from './OwnedCombatPresentation'
import { snapshotVisual } from './SpriteVisual'
import { readResourcesSnapshot, validateResourcesTimeline, type ResourcesSnapshot } from './ClientResourcesTypes'
import { COMBAT_GAME_TIME_SCALE } from '../shared/combat/Combat'
import { ORIGINAL_ART_DIRECTIONS } from '../shared/ai/OriginalLocomotion'
import { readTravelSnapshot, travelMapId, type TravelState } from './ClientTravelTypes'
import type { CompanionOrder, CompanionState } from './ClientCompanionTypes'
import type { AssetDescriptor, AssetTarget } from '../shared/assets/AssetLoader'
import ClientPositionPresentation from './ClientPositionPresentation'
import {
  readPositionPresentationMarker,
  type PositionPresentationContext,
  type PositionPresentationEvent,
  type PositionPresentationMarker,
} from '../shared/render/PositionPresentation'
import type ClientMap from './Map'
import type Visual from '../shared/entity/components/Visual'
import type { VisualClass } from '../shared/entity/components/Visual'
import type Sprite from './Sprite'
import type Entity from '../shared/entity/Entity'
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
} from './ClientTypes'
import type {
  CharacterState,
  CharacterRequest,
  ConversationState,
  ConversationRequest,
  MerchantState,
  JournalState,
  JournalRequest,
  SessionClient,
} from './SessionTypes'
import { errorCode } from './ClientTypes'
import {
  privateItems,
  readCarryingState,
  readEquipmentView,
  readNativeCombatMode,
  readActorAppearance,
  readItemUseTargets,
  readPrivateItemBatchIds,
  readPrivateExpertise,
} from './PrivateInventory'
import type { EntityAllocationLease } from '../shared/entity/Manager'
import type { EquipmentSlot, ActorAppearance, PrivateItemUse } from './PrivateInventoryTypes'
import {
  hasPrivateItemUse,
  isPrivateReadingUse,
  isPrivateReadAction,
  privateItemUseAllowsTarget,
  isPrivateItemTransferable,
  supportsPrivateItemTakeAll,
  supportsPrivateNativeItemTakeAll,
} from './PrivateInventoryTypes'
import { isEquipmentSlot } from '../shared/equipment/Equipment'
import {
  isRecord,
  isInteger,
  isCurrentRevision,
  isSupersededRevision,
  errorMessage,
  isActorMoving,
  isCombatApproach,
} from './SessionTypes'
import type GameEngine from '../shared/GameEngine'
import type GameMap from '../shared/map/GameMap'
import type AssetLoader from '../shared/assets/AssetLoader'
import type EventEmitter from '../shared/misc/EventEmitter'

import ClientNetwork from './network/ClientNetwork'
import AuthorityClient from './network/AuthorityClient'
import ConversationSession from './ConversationSession'
import MerchantSession from './MerchantSession'
import CharacterSession from './CharacterSession'
import SchematicSession from './SchematicSession'
import { readSchematicsView, readSchematicLearning, type SchematicState } from './ClientSchematicTypes'
import CreationSession from './CreationSession'
import TownmapSession from './TownmapSession'
import ExamineSession from './ExamineSession'
import type { ExamineState } from './ClientExamineTypes'
import type { TownmapState } from './ClientTownmapTypes'
import type { CreationBuild, CreationState } from './ClientCreationTypes'
import Scene from './Scene'
import { loadWallOcclusionContent } from './WallOcclusion'
import { loadRoofOcclusionContent } from './RoofOcclusion'
import ClientObjectLights from './ClientObjectLights'
import { createObjectLightResourceLoader } from './ClientObjectLightResources'
import { readLightProjection } from '../shared/render/LightProjection'
import ClientOriginalFloatingSpeech, {
  loadClientOriginalFloatingSpeechFont,
  type OriginalFloatingSpeechViewport,
} from './ClientOriginalFloatingSpeech'
import {
  readOriginalFloatingSpeechState,
  readOriginalFloatingSpeechEnvelope,
  type OriginalFloatingSpeechEnvelope,
} from '../shared/render/OriginalFloatingSpeech'
import ClientSpellEyeCandy from './ClientSpellEyeCandy'
import ClientEyeCandyPool from './ClientEyeCandyPool'
import ClientOriginalOverlayPlayback from './ClientOriginalOverlayPlayback'
import type { ClientScriptEyeCandyHost } from './ClientEyeCandyPlayback'
import { readOriginalOverlayPresentation } from '../shared/render/OriginalOverlayPresentation'
import ClientScriptEyeCandy, { type ScriptEyeCandyActorBinding, type ScriptEyeCandyPose } from './ClientScriptEyeCandy'
import {
  createScriptEyeCandyResourceLoader,
  createPreparedSpellEyeCandyResources,
} from './ClientScriptEyeCandyResources'
import { createScriptEyeCandySpriteGroups } from './ClientScriptEyeCandySprites'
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
} from '../shared/render/ScriptEyeCandy'
import { effectiveWading } from '../shared/entity/EntityTerrain'
import ClientNativePickupTargets, {
  readNativePickupTargets,
  readNativePickupReceipt,
} from './ClientNativePickupTargets'
import { readGoldGroundTransferOutcome, type GoldGroundTransferOutcome } from '../shared/network/GoldGroundTransfer'
import World from './World'
import Location from '../shared/Location'
import Sector from '../shared/map/Sector'
import { MAX_LOADED_SECTORS } from '../shared/map/GameMap'
import Manager from './Gui'
import Renderer from './Renderer'
import Utils from './Utils'
import EntityUtils from '../shared/entity/Utils'

import GfxPathBuilder from '../shared/assets/GfxPathBuilder'
import Player from '../shared/player/Player'
import StepState from '../shared/StepState'
import * as PlayerLogic from './logic/player'
import {
  queueReadingAction as queueReadingActionImpl,
  clearWrittenAssets as clearWrittenAssetsImpl,
  loadWrittenAssets as loadWrittenAssetsImpl,
  turnWrittenPage as turnWrittenPageImpl,
  startLocalAuthority as startLocalAuthorityImpl,
  startOffline as startOfflineImpl,
  prepareInitialSourcePlayerCombat as prepareInitialSourcePlayerCombatImpl,
  initializeGeneratedNpcTemplates as initializeGeneratedNpcTemplatesImpl,
  initializeNativeItemTemplates as initializeNativeItemTemplatesImpl,
  initializeNativeContainerTemplates as initializeNativeContainerTemplatesImpl,
  initializeNativeBloodTemplates as initializeNativeBloodTemplatesImpl,
  onRuntimeError as onRuntimeErrorImpl,
  stop as stopImpl,
  hideGeneratedNpcVisual as hideGeneratedNpcVisualImpl,
  destroyRetiredVisual as destroyRetiredVisualImpl,
  retireGeneratedNpcReplicas as retireGeneratedNpcReplicasImpl,
  trackGeneratedWorldLoad as trackGeneratedWorldLoadImpl,
  retireNativeItemReplicas as retireNativeItemReplicasImpl,
  trackNativeItemLoad as trackNativeItemLoadImpl,
  retireNativeContainerReplicas as retireNativeContainerReplicasImpl,
  trackNativeContainerLoad as trackNativeContainerLoadImpl,
  retireNativeBloodReplicas as retireNativeBloodReplicasImpl,
  trackNativeBloodLoad as trackNativeBloodLoadImpl,
  retireFailedWorldProjections as retireFailedWorldProjectionsImpl,
  getDevelopmentState as getDevelopmentStateImpl,
  movePlayerTo as movePlayerToImpl,
  advancePlayerMovement as advancePlayerMovementImpl,
  ensureStreamedMoveDestination as ensureStreamedMoveDestinationImpl,
  moveAuthoritativePlayer as moveAuthoritativePlayerImpl,
  retargetAuthoritativePlayerMove as retargetAuthoritativePlayerMoveImpl,
  getInteractionTarget as getInteractionTargetImpl,
  flushScriptedConversations as flushScriptedConversationsImpl,
  conversationWithCompanions as conversationWithCompanionsImpl,
  captureExamineTarget as captureExamineTargetImpl,
  townmapReadReady as townmapReadReadyImpl,
  captureSchematicContext as captureSchematicContextImpl,
  publishTravel as publishTravelImpl,
  travelToExit as travelToExitImpl,
  activateAuthorityMap as activateAuthorityMapImpl,
  resetMapProjections as resetMapProjectionsImpl,
  refreshInspectedInventoryControls as refreshInspectedInventoryControlsImpl,
  setInteractionState as setInteractionStateImpl,
} from './engine/session-and-world'
import {
  useTarget as useTargetImpl,
  readPrivateInventory as readPrivateInventoryImpl,
  captureOwnershipReceipt as captureOwnershipReceiptImpl,
  currentOwnershipReceipt as currentOwnershipReceiptImpl,
  receiveInventoryInvalidated as receiveInventoryInvalidatedImpl,
  finishInventoryMovementRequest as finishInventoryMovementRequestImpl,
  currentInventoryMovementRetry as currentInventoryMovementRetryImpl,
  resumeInventoryAfterMovement as resumeInventoryAfterMovementImpl,
  refreshInventory as refreshInventoryImpl,
  currentItemUse as currentItemUseImpl,
  revokeItemUse as revokeItemUseImpl,
  reconcileItemUse as reconcileItemUseImpl,
  useInventoryItem as useInventoryItemImpl,
  changeEquipment as changeEquipmentImpl,
  transferGroundItem as transferGroundItemImpl,
  transferItem as transferItemImpl,
  assertAuthorityCommandReady as assertAuthorityCommandReadyImpl,
  getCheckpointDevelopmentState as getCheckpointDevelopmentStateImpl,
  publishPauseState as publishPauseStateImpl,
  setPaused as setPausedImpl,
  reconcilePause as reconcilePauseImpl,
  requestCheckpoint as requestCheckpointImpl,
  reconcileCheckpoint as reconcileCheckpointImpl,
  applyAuthorityDoors as applyAuthorityDoorsImpl,
  applyAuthorityContainers as applyAuthorityContainersImpl,
  applyNativePickupTargets as applyNativePickupTargetsImpl,
} from './engine/inventory-and-actions'
import {
  applyAuthorityGroundItems as applyAuthorityGroundItemsImpl,
  disposeClientScripts as disposeClientScriptsImpl,
  initializeClientScripts as initializeClientScriptsImpl,
  receiveScriptPresentation as receiveScriptPresentationImpl,
  applyScriptObjects as applyScriptObjectsImpl,
  updateScriptObjectVisibility as updateScriptObjectVisibilityImpl,
  prepareNpcWorld as prepareNpcWorldImpl,
  prepareAuthorityNpcProjection as prepareAuthorityNpcProjectionImpl,
  validateResourceAllocations as validateResourceAllocationsImpl,
  validateInitialAuthorityPlayer as validateInitialAuthorityPlayerImpl,
  validateSnapshotObjects as validateSnapshotObjectsImpl,
  applyInitialManagedNpcs as applyInitialManagedNpcsImpl,
  commitAuthorityWorldProjection as commitAuthorityWorldProjectionImpl,
  reconcileItemLifecycleSprites as reconcileItemLifecycleSpritesImpl,
  nativeItemIsVisible as nativeItemIsVisibleImpl,
  reconcileNativeItemSprites as reconcileNativeItemSpritesImpl,
  queueNativeItemVisuals as queueNativeItemVisualsImpl,
  nativeContainerIsVisible as nativeContainerIsVisibleImpl,
  reconcileNativeContainerSprites as reconcileNativeContainerSpritesImpl,
  queueNativeContainerVisuals as queueNativeContainerVisualsImpl,
  nativeBloodIsVisible as nativeBloodIsVisibleImpl,
  reconcileNativeBloodSprites as reconcileNativeBloodSpritesImpl,
  queueNativeBloodVisuals as queueNativeBloodVisualsImpl,
  reconcileManagedNpcSprites as reconcileManagedNpcSpritesImpl,
  validateNpcEntities as validateNpcEntitiesImpl,
  validateCombatEntities as validateCombatEntitiesImpl,
  applyCombatProjection as applyCombatProjectionImpl,
  combatIdentity as combatIdentityImpl,
  combatAnimation as combatAnimationImpl,
  updateCombatPresentation as updateCombatPresentationImpl,
  applyNpcPoses as applyNpcPosesImpl,
  queueNpcAnimation as queueNpcAnimationImpl,
  updateNpcPresentation as updateNpcPresentationImpl,
  originalFloatingSpeechMatches as originalFloatingSpeechMatchesImpl,
  disposeOriginalFloatingSpeech as disposeOriginalFloatingSpeechImpl,
} from './engine/scripts-and-projections'
import {
  applyOriginalFloatingSpeechProjection as applyOriginalFloatingSpeechProjectionImpl,
  receiveOriginalFloatingSpeech as receiveOriginalFloatingSpeechImpl,
  renderOriginalFloatingSpeech as renderOriginalFloatingSpeechImpl,
  disposeScriptEyeCandy as disposeScriptEyeCandyImpl,
  applyScriptEyeCandyProjection as applyScriptEyeCandyProjectionImpl,
  receiveScriptEyeCandy as receiveScriptEyeCandyImpl,
  disposeSpellEyeCandy as disposeSpellEyeCandyImpl,
  applySpellEyeCandyProjection as applySpellEyeCandyProjectionImpl,
  receiveSpellEyeCandy as receiveSpellEyeCandyImpl,
  receiveEyeCandyRemoval as receiveEyeCandyRemovalImpl,
  applyObjectLightProjection as applyObjectLightProjectionImpl,
  synchronizePositionPresentation as synchronizePositionPresentationImpl,
  positionRendererReady as positionRendererReadyImpl,
  completePositionRendererContext as completePositionRendererContextImpl,
  drainPositionPresentation as drainPositionPresentationImpl,
  disposePositionPresentation as disposePositionPresentationImpl,
  applyAuthoritySnapshot as applyAuthoritySnapshotImpl,
  applyCurrentAuthoritySnapshot as applyCurrentAuthoritySnapshotImpl,
  queueAuthorityAnimation as queueAuthorityAnimationImpl,
  updateAuthorityPresentation as updateAuthorityPresentationImpl,
  create as createImpl,
  onMapLoading as onMapLoadingImpl,
  onMapLoaded as onMapLoadedImpl,
  onObjectAdded as onObjectAddedImpl,
  onObjectUpdated as onObjectUpdatedImpl,
  clickAuthorityTarget as clickAuthorityTargetImpl,
  onObjectClick as onObjectClickImpl,
  onObjectHover as onObjectHoverImpl,
  sendCommand as sendCommandImpl,
  addCommandEvaluators as addCommandEvaluatorsImpl,
  evaluateCommand as evaluateCommandImpl,
  loadAsset as loadAssetImpl,
  computePlayerScreenAnchor as computePlayerScreenAnchorImpl,
  subscribePostRender as subscribePostRenderImpl,
  requestImmediatePostRender as requestImmediatePostRenderImpl,
} from './engine/world-entities-and-media'

export type DesktopClientScriptBridge = {
  initSession(
    epoch: number,
  ):
    | { ok: true; scriptIds: readonly string[]; state: Record<string, Record<string, unknown>> }
    | { ok: false; code?: string; message: string }
  dispatch(
    epoch: number,
    event: Record<string, unknown>,
  ):
    | { ok: true; effects: readonly ScriptPresentation[]; state: Record<string, Record<string, unknown>> }
    | { ok: false; message: string }
  dispose(): void
}

export function getDesktopClientScriptBridge(): DesktopClientScriptBridge | null {
  const desktop = (globalThis as { openArcanumDesktop?: { clientScripts?: DesktopClientScriptBridge } })
    .openArcanumDesktop
  return desktop?.clientScripts && typeof desktop.clientScripts.initSession === 'function'
    ? desktop.clientScripts
    : null
}

export const defaultPresentation = defineScript({
  apiVersion: 1,
  id: 'openarcanum:presentation',
  name: 'Private script messages',
  realm: 'client',
  entryPoints: {
    0(context) {
      if (context.event.type === 'message' && typeof context.event.text === 'string') {
        context.ui.message(
          context.event.text,
          typeof context.event.targetId === 'string' ? context.event.targetId : undefined,
        )
      }
    },
  },
})

export type RenderedPlayer = Entity & {
  visual: Visual & { classes: Record<string, VisualClass> & { current: VisualClass & { sprite: Sprite } } }
}
export interface ItemUseRequest extends ActionRequest {
  action: 'use-item'
  commandId: number
  epoch: number
  itemId: string
  targetId: string
  readonly use: PrivateItemUse
  authority: AuthorityClient
  world: World
  player: RenderedPlayer
  map: GameMap
  allocation: EntityAllocationLease
  mapGeneration: number
  mapId: string
  mapEpoch: number | undefined
  scriptEpoch: number
  cancelled: Promise<never>
  cancel(error: Error): void
  completion?: { resolve(): void; reject(error: Error): void }
}
export interface InventoryMovementRetry {
  readonly context: OwnershipReceiptContext
  readonly allocation: EntityAllocationLease
  readonly manager: World['entityManager']
  readonly commandId: number
  readonly revision: number
}
export interface OwnershipReceiptContext {
  authority: AuthorityClient
  world: World
  map: GameMap
  player: RenderedPlayer
  inventoryEpoch: number
  mapGeneration: number
  scriptEpoch: number
  mapId: string
  mapEpoch: number | undefined
  commitRevision?: number
}
// Request lifetime, rather than the persistent actor.lastCommand, owns this
// first observed commit revision. Later mutations must still invalidate it.
export const ownershipReceipts = new WeakMap<ActionRequest, OwnershipReceiptContext>()
export const comparePrivateItemWire = (a: PrivateItem, b: PrivateItem): number => a.slot - b.slot || a.id.localeCompare(b.id)
/** Only the separately admitted ordinary profile permits callback-driven final
 * ownership changes. Validate a surviving requested identity without predicting
 * destruction, transfer counts, dense slots or the holder's final location. */
export function validateOriginalItemSurvivor(
  source: Pick<PrivateItem, 'id' | 'type' | 'prototypeId'>,
  rows: readonly PrivateItem[],
): void {
  const item = rows.find(row => row.id === source.id)
  if (
    item &&
    (item.type !== source.type ||
      item.prototypeId !== source.prototypeId ||
      item.quantity !== undefined ||
      item.transfer?.profile !== 'original-item-transfer-v1')
  )
    throw new Error('Local server changed the native item identity')
}
export const hasOriginalPotionTransfer = (rows: readonly PrivateItem[]): boolean =>
  rows.some(row => row.transfer?.profile === 'original-potion-transfer-v1')
export function compactedPrivateSurvivors(before: readonly PrivateItem[], after: readonly PrivateItem[]): boolean {
  const survivors = new Map(before.map(row => [row.id, row]))
  // The private wire is sorted by slot; it does not reveal raw owner-array
  // order. The server owns that permutation. Only compact slots may change.
  return (
    before.length === after.length &&
    after.every((row, slot) => {
      const previous = survivors.get(row.id)
      return (
        row.slot === slot && previous !== undefined && JSON.stringify({ ...previous, slot }) === JSON.stringify(row)
      )
    })
  )
}
/** Gold outcomes retain real source/birth/merge identities. Native Destroy2
 * veto can retain the debited source or incoming ground object; there is no
 * generic inventory-count or total-currency conservation assumption. */
export function positivePrivateGold(item: PrivateItem | undefined): item is PrivateItem & { quantity: number } {
  return (
    !!item &&
    item.type === 'Gold' &&
    item.prototypeId === 9076 &&
    item.weight === 0 &&
    Number.isInteger(item.quantity) &&
    item.quantity! > 0 &&
    item.quantity! <= 0x7fffffff &&
    item.use === undefined &&
    (item.transfer === undefined || item.transfer.profile === 'original-gold-transfer-v1') &&
    item.equipSlots === undefined &&
    item.equippedSlot === undefined &&
    item.weightProfile === undefined
  )
}
export function validateGoldGroundInventory(
  action: 'drop' | 'pickup',
  source: GroundItem | PrivateItem,
  after: readonly PrivateItem[],
  outcome: GoldGroundTransferOutcome,
  requestedQuantity?: number,
): void {
  const fail = (): never => {
      throw new Error('Local server supplied inconsistent Gold ground ownership')
    },
    held = after.find(row => row.id === outcome.heldId)
  if (outcome.sourceId !== source.id || source.type !== 'Gold' || source.prototypeId !== 9076) return fail()
  if (
    action === 'drop' &&
    (!positivePrivateGold(source as PrivateItem) ||
      (source as PrivateItem).canDrop !== true ||
      outcome.quantity !== requestedQuantity)
  )
    return fail()
  if (outcome.heldId ? !positivePrivateGold(held) : after.some(positivePrivateGold)) return fail()
  // The genuine Gold host reports its final selected holding after callbacks.
  // Insert21/Destroy2 may alter other rows, consume the holding or move a new
  // pile into a container. Do not predict arithmetic, survival or placement.
}
export interface NpcWorldCandidate {
  managed: ManagedNpcPlacementDraft
  generated: GeneratedNpcProjection
  native: NativeItemProjection
  containers: NativeContainerProjection
  blood: NativeBloodProjection
  lifecycle: ItemLifecycleDraft
  terrain: CritterTerrainDraft
  entityRegistry: ReadonlyMap<string, Entity>
  maps: ReadonlyMap<string, GameMap>
  objects: readonly { id: string; mapId: string; location: [number, number] }[]
  readonly retirementSpatial: { readonly buckets: readonly object[]; readonly sectors: readonly Map<string, Entity>[] }
}

export const nativeItemCatalogSignature = (templates: NativeItemSnapshot['templates']): string =>
  JSON.stringify(
    [...templates].sort((a, b) => (a.templateHash < b.templateHash ? -1 : a.templateHash > b.templateHash ? 1 : 0)),
  )
export const nativeContainerCatalogSignature = (templates: NativeContainerSnapshot['templates']): string =>
  JSON.stringify(
    [...templates].sort((a, b) => (a.templateHash < b.templateHash ? -1 : a.templateHash > b.templateHash ? 1 : 0)),
  )
export const nativeBloodCatalogSignature = (templates: NativeBloodSnapshot['templates']): string =>
  JSON.stringify(
    [...templates].sort((a, b) => (a.templateHash < b.templateHash ? -1 : a.templateHash > b.templateHash ? 1 : 0)),
  )

export function groundItems(rows: unknown): GroundItem[] {
  const ids = new Set()
  if (!Array.isArray(rows) || rows.length > 1024) throw new Error('Local server supplied invalid ground items')
  return rows.map(item => {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !item.id ||
      item.id.length > 1024 ||
      ids.has(item.id) ||
      item.kind !== 'ground' ||
      item.type !== 'Generic' ||
      typeof item.label !== 'string' ||
      !item.label ||
      item.label.length > 128 ||
      !Number.isSafeInteger(item.prototypeId) ||
      item.prototypeId < 1 ||
      !Array.isArray(item.location) ||
      item.location.length !== 2 ||
      !item.location.every(Number.isSafeInteger)
    ) {
      throw new Error('Local server supplied invalid ground items')
    }
    ids.add(item.id)
    if (item.mapId !== undefined && !travelMapId(item.mapId))
      throw new Error('Local server supplied invalid ground item map')
    return {
      id: item.id,
      kind: 'ground',
      label: item.label,
      type: item.type,
      prototypeId: item.prototypeId,
      location: [...item.location] as [number, number],
      ...(item.mapId === undefined ? {} : { mapId: item.mapId }),
    }
  })
}

export default class ClientEngine extends ClientNetwork {
  soundSchemes?: ClientSoundSchemes
  unlockSound = () => {
    void this.soundSchemes?.unlock()
  }

  scriptRuntime?: Pick<ClientScriptEngine, 'run' | 'snapshot' | 'dispose'>
  scriptLoader?: NodeScriptLoader
  scriptPrograms: ClientScriptDefinition[] = []
  scriptHostMode = false
  scriptPacket?: AuthorityPresentation
  declare scriptEpoch?: number
  scriptMessage: ScriptMessageState | null = null
  newspaperReading: NewspaperReading | null = null
  writtenReading: WrittenReading | null = null
  writtenAssetLoad?: Promise<OriginalWrittenAssets>
  readingTail?: Promise<void>
  readingGeneration = 0
  readingPending = 0
  writtenVisualReady: Promise<void> = Promise.resolve()
  /** Server script requests and held-item defaults share the native window
   * toggle order, including while the first local art load is pending. */
  queueReadingAction(action: () => Promise<void>) {
    return queueReadingActionImpl(this, action)
  }

  writtenSession?: {
    pages: WrittenPages
    context: Pick<ItemUseRequest, 'world' | 'player' | 'map' | 'allocation' | 'mapGeneration'>
  }

  closeWritten(): void {
    this.writtenSession = undefined
    if (!this.writtenReading) return
    this.writtenReading = null
    this.events.emit('Player:WrittenUpdated', null)
  }
  clearWrittenAssets() {
    return clearWrittenAssetsImpl(this)
  }
  loadWrittenAssets() {
    return loadWrittenAssetsImpl(this)
  }
  turnWrittenPage(delta: -1 | 1) {
    return turnWrittenPageImpl(this, delta)
  }

  closeNewspaper(): void {
    if (!this.newspaperReading) return
    this.newspaperReading = null
    this.events.emit('Player:NewspaperUpdated', null)
  }
  scriptObjects = new Map<string, boolean>()
  scriptVisualReady: Promise<unknown> = Promise.resolve()
  scriptSpriteLoads = new Map<Entity, Promise<unknown>>()
  scriptSpriteState = new WeakMap<
    object,
    { visible: boolean; renderable: boolean; eventMode: Sprite['iso']['eventMode'] }
  >()
  npcPoses = new Map<string, SnapshotNpc>()
  npcEntities: ReadonlyMap<string, Entity> = new Map<string, Entity>()
  npcDirections = new Map<string, string>()
  npcSpriteLoads = new Map<Entity, Promise<void>>()
  npcVisualReady: Promise<unknown> = Promise.resolve()
  npcVisualEpoch = 0
  managedNpcRoster?: ManagedNpcRoster
  generatedNpcRoster?: GeneratedNpcRoster
  generatedNpcTemplates?: GeneratedNpcTemplates
  generatedNpcTemplateSignature?: string
  generatedNpcLoads = new Set<Promise<unknown>>()
  generatedNpcTeardown: Promise<void> = Promise.resolve()
  nativeItemRoster?: NativeItemRoster
  nativePickupTargets?: ClientNativePickupTargets
  groundInteractionSignature = ''
  nativeItemTemplates?: NativeItemTemplates
  nativeItemTemplateSignature?: string
  nativeItemSpriteLoads = new Map<Entity, Promise<void>>()
  nativeItemLoads = new Set<Promise<unknown>>()
  nativeItemSpriteOffsets = new WeakMap<object, [number, number]>()
  nativeItemArtFailures = new WeakMap<Entity, Error>()
  nativeItemVisualEpoch = 0
  failedWorldProjections = new Set<NpcWorldCandidate>()
  nativeItemVisualReady: Promise<unknown> = Promise.resolve()
  nativeItemTeardown: Promise<void> = Promise.resolve()
  nativeContainerRoster?: NativeContainerRoster
  nativeContainerTemplates?: NativeContainerTemplates
  nativeContainerTemplateSignature?: string
  nativeContainerSpriteLoads = new Map<Entity, Promise<void>>()
  nativeContainerLoads = new Set<Promise<unknown>>()
  nativeContainerSpriteOffsets = new WeakMap<object, [number, number]>()
  nativeContainerArtFailures = new WeakMap<Entity, Error>()
  nativeContainerVisualEpoch = 0
  nativeContainerSpriteState = new WeakMap<
    object,
    { renderable: boolean; eventMode: Sprite['iso']['eventMode'] }
  >()
  nativeContainerVisualReady: Promise<unknown> = Promise.resolve()
  nativeContainerTeardown: Promise<void> = Promise.resolve()
  nativeBloodRoster?: NativeBloodRoster
  nativeBloodTemplates?: NativeBloodTemplates
  nativeBloodTemplateSignature?: string
  nativeBloodSpriteLoads = new Map<Entity, Promise<void>>()
  nativeBloodLoads = new Set<Promise<unknown>>()
  nativeBloodSpriteOffsets = new WeakMap<object, [number, number]>()
  nativeBloodArtFailures = new WeakMap<Entity, Error>()
  nativeBloodVisualEpoch = 0
  nativeBloodSpriteState = new WeakMap<object, { renderable: boolean; eventMode: Sprite['iso']['eventMode'] }>()
  nativeBloodVisualReady: Promise<unknown> = Promise.resolve()
  nativeBloodTeardown: Promise<void> = Promise.resolve()
  itemLifecycleRoster?: ItemLifecycleRoster
  legacyGroundRoster?: LegacyGroundRoster
  itemSpriteState = new WeakMap<object, { renderable: boolean; eventMode: Sprite['iso']['eventMode'] }>()
  companionSession?: CompanionSession
  creationSession?: CreationSession
  creationState: CreationState | null = null
  combatSession?: CombatSession
  combatProjection?: CombatSnapshot
  originalCorpsePresentation?: OriginalCorpsePresentation
  originalNpcLifecycles?: OriginalNpcLifecyclePresentation
  combatMapId?: string
  latestBetaPartyActors?: readonly Pick<
    BetaRemoteActorPresence,
    'actorId' | 'displayName' | 'mapId' | 'location' | 'hp' | 'maxHp' | 'prowling' | 'alive'
  >[]
  combatEntities: ReadonlyMap<string, Entity> = new Map<string, Entity>()
  combatPoseStarts = new Map<string, { identity: string; clockMs: number; terminal?: boolean }>()
  authorityCombatIdentity = ''
  travelState: TravelState | null = null
  mapLoading = false
  deferMapAttachment = false
  mapVisualReady: Promise<void> = Promise.resolve()
  originalFloatingSpeech?: ClientOriginalFloatingSpeech
  originalFloatingSpeechContext?: {
    world: World
    map: ClientMap
    scriptEpoch: number
    mapEpoch: number
    sessionId: string
  }
  originalFloatingSpeechPending: { event: OriginalFloatingSpeechEnvelope; receivedAt: number }[] = []
  originalFloatingSpeechVisualReady: Promise<void> = Promise.resolve()
  mapGeneration = 0
  activeMapEpoch?: number
  positionPresentation?: ClientPositionPresentation
  positionMarker?: PositionPresentationMarker
  positionRendererContext: PositionPresentationContext | null = null
  positionRendererWorld?: World
  positionAcknowledged = 0
  positionMapSnapshots: AuthoritySnapshot[] = []
  positionTransitionFinishing = false
  positionStageReady = false
  pendingMapSnapshot?: AuthoritySnapshot
  objectLightAdapter?: ClientObjectLights
  objectLightContext?: {
    world: World
    map: GameMap
    layer: NonNullable<Scene['lightLayer']>
    epoch: number
    mapEpoch: number | undefined
  }
  objectLightVisualReady: Promise<unknown> = Promise.resolve()
  scriptEyeCandy?: ClientScriptEyeCandy
  scriptEyeCandyGroups?: ReturnType<typeof createScriptEyeCandySpriteGroups>
  scriptEyeCandyContext?: { world: World; map: GameMap; epoch: number; mapEpoch: number | undefined }
  scriptEyeCandyPending: ScriptEyeCandyEvent[] = []
  spellEyeCandy?: ClientSpellEyeCandy | ClientEyeCandyPool
  spellEyeCandyShared = false
  originalOverlayPlayback?: ClientOriginalOverlayPlayback
  spellEyeCandyGroups?: ReturnType<typeof createScriptEyeCandySpriteGroups>
  spellEyeCandyResources?: ReturnType<typeof createPreparedSpellEyeCandyResources>
  spellEyeCandyContext?: { world: World; map: GameMap; epoch: number; mapEpoch: number | undefined }
  spellEyeCandyPending: ScriptEyeCandyEvent[] = []
  eyeCandyRemovalPending: EyeCandyRemovalEvent[] = []
  mapActivationPending = false
  travelRequest?: { commandId: number }
  groundOrigins = new WeakMap<Entity, GameMap>()
  mapPresentationQueue: AuthorityPresentation[] = []
  combatState: CombatState | null = null
  resourceState: ResourcesSnapshot | null = null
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
  inventoryInvalidation?: AuthorityInventoryInvalidation
  inventoryMovementRetry?: InventoryMovementRetry
  authorityMovementRequestId?: number
  preferredMovementMode: MovementMode = 'walk'
  movementModeSignature?: string
  declare transferRequest: ActionRequest | null
  itemUseRequest: ItemUseRequest | null = null
  declare groundRequest: ActionRequest | null
  declare groundState: ActionState | null
  declare conversationState: ConversationState | null
  declare merchantState: MerchantState | null
  declare journalState: JournalState | null
  declare townmapState: TownmapState | null
  schematicState: SchematicState | null = null
  schematicSession?: SchematicSession
  townmapSession?: TownmapSession
  examineSession?: ExamineSession
  examineState: ExamineState | null = null
  wallOcclusionGeneration = 0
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
  scriptedConversationReady = false
  pendingScriptedConversations: ScriptedConversationEvent[] = []
  declare merchantSession: MerchantSession
  declare characterSession: CharacterSession
  declare ownershipRevision: number
  declare pauseSignature: string
  declare authorityDoorSignature: string
  declare authorityContainerSignature: string
  declare authorityGroundSignature: string
  declare groundVisualReady: Promise<void> | undefined
  declare authorityState: AuthoritySnapshot
  declare authorityReceivedAt: number
  authorityPlayerMoveReceivedAt: number | undefined = undefined
  authorityVisualMove: { commandId: number; progress: number; lastTs: number; lastX: number; lastY: number } | null = null
  declare ownershipCommandSignature: string
  declare authorityAnimation: string
  authorityAppearance?: ActorAppearance
  authorityVisualSignature?: string
  declare authorityVisualLoading: boolean
  declare authorityVisualReady: Promise<void> | undefined
  declare renderer: Renderer
  declare scene: Scene
  declare guiManager: Manager
  declare player: RenderedPlayer
  declare commandEvaluators: Map<
    string,
    Map<string, { onCommand(command: Record<string, unknown>): { action?: string; data?: unknown } }>
  >

  /**
   *
   * @param gameEngine
   * @param options
   * @param canvas
   */
  constructor(gameEngine: GameEngine, options: Record<string, unknown>) {
    options = Object.assign(
      {
        autoConnect: false,
      },
      options,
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
    this.merchantState = null
    this.journalState = null
    this.townmapState = null
    this.conversationRequest = null
    this.journalRequest = null
    this.characterState = null
    this.characterRequest = null

    this.events.on(`Map:Loading`, this.onMapLoading, this)
    this.events.on(`Map:Loaded`, this.onMapLoaded, this)
    this.events.on(`Scene:Created`, this.onSceneCreated, this)
    this.events.on(`Object:Click`, this.onObjectClick, this)
    this.events.on('Object:Hover', this.onObjectHover, this)
    this.events.on(`Object:Updated`, this.onObjectUpdated, this)
    this.events.on('Game:Start', this.onStartGame, this)

    this.commandEvaluators = new Map()

    //this.events.on(`player.command`, this.onPlayerCommand, this)

    this.addCommandEvaluators(`Player`, PlayerLogic)
  }

  async startLocalAuthority(mapId: string, session: AuthoritySession) {
    return startLocalAuthorityImpl(this, mapId, session)
  }

  async startOffline(mapId: string, spawn: Array<number> | null | undefined) {
    return startOfflineImpl(this, mapId, spawn)
  }

  async prepareInitialSourcePlayerCombat() {
    return prepareInitialSourcePlayerCombatImpl(this)
  }

  assertStartupActive() {
    if (this.stopped) throw new Error('Client stopped during startup')
  }

  async initializeGeneratedNpcTemplates(snapshot: AuthoritySnapshot) {
    return initializeGeneratedNpcTemplatesImpl(this, snapshot)
  }

  async initializeNativeItemTemplates(snapshot: AuthoritySnapshot) {
    return initializeNativeItemTemplatesImpl(this, snapshot)
  }

  async initializeNativeContainerTemplates(snapshot: AuthoritySnapshot) {
    return initializeNativeContainerTemplatesImpl(this, snapshot)
  }

  async initializeNativeBloodTemplates(snapshot: AuthoritySnapshot) {
    return initializeNativeBloodTemplatesImpl(this, snapshot)
  }

  onRuntimeError(failure: unknown) {
    return onRuntimeErrorImpl(this, failure)
  }

  stop() {
    return stopImpl(this)
  }

  hideGeneratedNpcVisual(visual: Entity['visual']) {
    return hideGeneratedNpcVisualImpl(this, visual)
  }

  destroyRetiredVisual(visual: Entity['visual']) {
    return destroyRetiredVisualImpl(this, visual)
  }

  retireGeneratedNpcReplicas() {
    return retireGeneratedNpcReplicasImpl(this)
  }

  trackGeneratedNpcLoad(entity: Entity, task: Promise<unknown>): void {
    if (!this.generatedNpcRoster?.has(entity.sourcePath)) return
    this.trackGeneratedWorldLoad(task)
  }

  trackGeneratedWorldLoad<T>(task: Promise<T>) {
    return trackGeneratedWorldLoadImpl(this, task)
  }

  retireNativeItemReplicas() {
    return retireNativeItemReplicasImpl(this)
  }

  trackNativeItemLoad<T>(task: Promise<T>) {
    return trackNativeItemLoadImpl(this, task)
  }

  retireNativeContainerReplicas() {
    return retireNativeContainerReplicasImpl(this)
  }

  trackNativeContainerLoad<T>(task: Promise<T>) {
    return trackNativeContainerLoadImpl(this, task)
  }

  retireNativeBloodReplicas() {
    return retireNativeBloodReplicasImpl(this)
  }

  trackNativeBloodLoad<T>(task: Promise<T>) {
    return trackNativeBloodLoadImpl(this, task)
  }

  /** Terminal cleanup of exact unpublished handles. Guard failure forbids
   * rewinding shared collections, but does not hand those owned allocations
   * to a newer world. Their opaque Manager capability proves pool ownership. */
  retireFailedWorldProjections() {
    return retireFailedWorldProjectionsImpl(this)
  }

  getDevelopmentState() {
    return getDevelopmentStateImpl(this)
  }

  /** Session preference for subsequent Move requests; it never chooses a pose. */
  betaRunMode = false
  betaProwling = false
  betaProwlTraining: 'none' | 'apprentice' | 'expert' | 'master' = 'none'
  betaDexterity = 8
  betaStrength = 8
  betaCarriedWeight = 0
  betaMaxCarry = 2000
  betaRace = 'Human'
  oneShotRunMove = false
  oneShotRunSawMovement = false
  oneShotRunStartedAt = 0
  cameraPanSubX = 0
  cameraPanSubY = 0
  pendingRetargetQueue: {
    destination: Location | Array<number>
    waiters: Array<{
      resolve: (value: MovementCompletion) => void
      reject: (error: unknown) => void
    }>
  } | null = null
  lastGroundClickAt = 0
  lastGroundClickTile: readonly [number, number] | null = null
  localEquipmentAppearance: Partial<Pick<ActorAppearance, 'armor' | 'variant' | 'weapon' | 'shield'>> | null = null

  setBetaRunMode(enabled: boolean): void {
    this.betaRunMode = Boolean(enabled)
    if (!enabled) {
      this.oneShotRunMove = false
      this.oneShotRunSawMovement = false
    }
    if (this.authorityState) {
      this.applyAuthoritySnapshot(this.authorityState)
    }
  }

  setBetaLocomotionContext(ctx: {
    readonly prowling?: boolean
    readonly prowlTraining?: 'none' | 'apprentice' | 'expert' | 'master'
    readonly dexterity?: number
    readonly strength?: number
    readonly carriedWeight?: number
    readonly maxCarry?: number
    readonly race?: string
  }): void {
    const prevProwl = this.betaProwling
    const prevTrain = this.betaProwlTraining
    if (typeof ctx.prowling === 'boolean') this.betaProwling = ctx.prowling
    if (ctx.prowlTraining) this.betaProwlTraining = ctx.prowlTraining
    if (typeof ctx.dexterity === 'number' && Number.isFinite(ctx.dexterity)) this.betaDexterity = ctx.dexterity
    if (typeof ctx.strength === 'number' && Number.isFinite(ctx.strength)) this.betaStrength = ctx.strength
    if (typeof ctx.carriedWeight === 'number' && Number.isFinite(ctx.carriedWeight))
      this.betaCarriedWeight = ctx.carriedWeight
    if (typeof ctx.maxCarry === 'number' && Number.isFinite(ctx.maxCarry)) this.betaMaxCarry = ctx.maxCarry
    if (typeof ctx.race === 'string' && ctx.race) this.betaRace = ctx.race
    if ((this.betaProwling !== prevProwl || this.betaProwlTraining !== prevTrain) && this.authorityState) {
      this.applyAuthoritySnapshot(this.authorityState)
    }
  }

  setLocalEquipmentAppearance(
    override: Partial<Pick<ActorAppearance, 'armor' | 'variant' | 'weapon' | 'shield'>> | null,
  ): void {
    this.localEquipmentAppearance = override
    if (this.player?.visual?.classes?.current && !this.stopped) {
      this.queueAuthorityAnimation(this.authorityAnimation || 'Stand')
    }
  }

  get movementModeState(): MovementModeState {
    const modes = !this.stopped && this.authorityState ? readSnapshotMovementModes(this.authorityState) : undefined
    return Object.freeze({ modes: modes ?? null, selected: modes ? (this.preferredMovementMode ?? 'walk') : 'walk' })
  }

  setMovementMode(mode: MovementMode): void {
    if (mode !== 'walk' && mode !== 'run') throw new Error('Invalid movement preference')
    this.assertAuthorityCommandReady()
    if (!this.movementModeState.modes) throw new Error('Run requests are unavailable in this session')
    this.preferredMovementMode = mode
    this.publishMovementModeState()
  }

  publishMovementModeState(): void {
    const state = this.movementModeState,
      signature = JSON.stringify(state)
    if (signature === this.movementModeSignature) return
    this.movementModeSignature = signature
    this.events.emit('Player:MovementModeUpdated', state)
  }

  async movePlayerTo(destination: Location | Array<number>) {
    return movePlayerToImpl(this, destination)
  }

  advancePlayerMovement(dt: number) {
    return advancePlayerMovementImpl(this, dt)
  }

  async ensureStreamedMoveDestination(rawDest: number[]) {
    return ensureStreamedMoveDestinationImpl(this, rawDest)
  }

  async moveAuthoritativePlayer(destination: Location | number[]) {
    return moveAuthoritativePlayerImpl(this, destination)
  }

  async retargetAuthoritativePlayerMove(destination: Location | number[]) {
    return retargetAuthoritativePlayerMoveImpl(this, destination)
  }

  getInteractionTarget(targetId: string) {
    return getInteractionTargetImpl(this, targetId)
  }

  getConversationSession() {
    if (!this.conversationSession) this.conversationSession = new ConversationSession(this)
    return this.conversationSession
  }

  receiveScriptedConversation(event: ScriptedConversationEvent): void {
    if (this.stopped) return
    if (this.pendingScriptedConversations.length >= 4) throw new Error('Too many pending scripted dialogue pages')
    this.pendingScriptedConversations.push(event)
    this.flushScriptedConversations()
  }
  flushScriptedConversations() {
    return flushScriptedConversationsImpl(this)
  }

  getMerchantSession() {
    if (!this.merchantSession) this.merchantSession = new MerchantSession(this)
    return this.merchantSession
  }
  closeMerchant() {
    return this.getMerchantSession().close()
  }
  buyMerchant(offerId: string) {
    return this.getMerchantSession().buy(offerId)
  }
  sellMerchant(offerId: string) {
    return this.getMerchantSession().sell(offerId)
  }
  invalidateMerchant(message?: string) {
    this.merchantSession?.invalidate(message)
  }

  async conversationWithCompanions(action: Promise<ConversationState | null>) {
    return conversationWithCompanionsImpl(this, action)
  }
  beginConversation(targetId: string) {
    if (this.originalNpcLifecycles?.unavailableTarget(targetId))
      return Promise.reject(
        Object.assign(new Error('This character is no longer conscious'), { code: 'CONVERSATION_UNAVAILABLE' }),
      )
    return this.conversationWithCompanions(this.getConversationSession().begin(targetId))
  }
  replyConversation(optionId: string) {
    return this.conversationWithCompanions(this.getConversationSession().reply(optionId))
  }
  refreshJournal() {
    return this.getConversationSession().refreshJournal()
  }
  getTownmapSession(): TownmapSession {
    return (this.townmapSession ??= new TownmapSession(this))
  }
  refreshTownmap(id?: number) {
    return this.getTownmapSession().refresh(id)
  }
  setTownmapOpen(open: boolean) {
    return this.getTownmapSession().setOpen(open)
  }
  getExamineSession(): ExamineSession {
    return (this.examineSession ??= new ExamineSession(this))
  }
  examineTarget(targetId: string | null) {
    return this.getExamineSession().select(targetId)
  }
  refreshExamine() {
    return this.examineSession?.select(this.examineState?.targetId ?? null, true) ?? Promise.resolve(null)
  }
  examineReadReady(): boolean {
    return this.townmapReadReady()
  }
  /** A hover belongs to one registered presentation allocation. Rewound native
   * births may keep their public ID while becoming inactive, and a retired pool
   * object may later be reused. Neither can inherit the previous hover reply. */
  captureExamineTarget(targetId: string) {
    return captureExamineTargetImpl(this, targetId)
  }
  /** A private knowledge read never interrupts movement or requires a combat
   * action. World activation, character creation and checkpoints still bind it. */
  townmapReadReady() {
    return townmapReadReadyImpl(this)
  }
  closeConversation() {
    return this.conversationWithCompanions(this.getConversationSession().close())
  }
  invalidateConversation(message?: string) {
    this.conversationSession?.invalidate(message)
    this.invalidateMerchant()
  }

  getCharacterSession() {
    if (!this.characterSession) this.characterSession = new CharacterSession(this)
    return this.characterSession
  }

  getCreationSession(): CreationSession {
    return (this.creationSession ||= new CreationSession(this))
  }
  refreshCreation() {
    return this.getCreationSession().refresh()
  }
  previewCharacter(build: CreationBuild) {
    return this.getCreationSession().preview(build)
  }
  createCharacter(build: CreationBuild) {
    return this.getCreationSession().create(build)
  }
  async refreshCreatedCharacterPrivateViews(): Promise<void> {
    if (this.authorityState.creationRequired || (this.authority?.role && this.authority.role !== 'owner')) return
    await this.refreshInventory()
    await this.getConversationSession().fetchJournal()
    await this.getCompanionSession().fetch()
    await this.getCombatSession().fetch()
  }

  getSchematicSession(): SchematicSession {
    return (this.schematicSession ??= new SchematicSession(this))
  }
  refreshSchematics() {
    return this.getSchematicSession().refresh()
  }
  craftSchematic(id: number) {
    return this.getSchematicSession().craft(id)
  }
  captureSchematicContext() {
    return captureSchematicContextImpl(this)
  }

  refreshCharacter() {
    return this.getCharacterSession().refresh()
  }
  spendCharacterPoint(statId: string) {
    return this.getCharacterSession().buy(statId)
  }
  spendSkillPoint(skillId: string) {
    return this.getCharacterSession().buySkill(skillId)
  }
  learnDiscipline(disciplineId: string) {
    return this.getCharacterSession().learnDiscipline(disciplineId)
  }
  getCompanionSession(): CompanionSession {
    return (this.companionSession ||= new CompanionSession(this))
  }
  refreshCompanions() {
    return this.getCompanionSession().refresh()
  }
  orderCompanion(targetId: string, order: CompanionOrder) {
    return this.getCompanionSession().order(targetId, order)
  }
  getCombatSession(): CombatSession {
    return (this.combatSession ||= new CombatSession(this))
  }
  refreshCombat() {
    return this.getCombatSession().refresh()
  }
  attackTarget(targetId: string) {
    if (this.originalNpcLifecycles?.unavailableTarget(targetId))
      return Promise.reject(
        Object.assign(new Error('This opponent is no longer conscious'), { code: 'ATTACK_UNAVAILABLE' }),
      )
    return this.getCombatSession().attack(targetId)
  }
  cancelAttack() {
    return this.getCombatSession().cancel()
  }

  publishTravel(status: TravelState['status'] = 'ready', message?: string) {
    return publishTravelImpl(this, status, message)
  }

  async travelToExit(targetId: string) {
    return travelToExitImpl(this, targetId)
  }

  /** Map objects and the controlled actor are cached in one World. Only active
   * rendering and capabilities change at this boundary. */
  activateAuthorityMap() {
    return activateAuthorityMapImpl(this)
  }

  resetMapProjections() {
    return resetMapProjectionsImpl(this)
  }

  refreshInspectedInventoryControls(snapshot: AuthoritySnapshot) {
    return refreshInspectedInventoryControlsImpl(this, snapshot)
  }

  clearContainerInspection() {
    if (!['container', 'corpse'].includes(this.interactionState?.kind || '')) return
    this.interactionState = null
    if (!this.stopped) this.events.emit('Player:InteractionUpdated', null)
  }

  setInteractionState(targetId: string, status: string, message: string, result: ResponsePayload | null = null, items: PrivateItem[] | null = null, revision: number | null = null) {
    return setInteractionStateImpl(this, targetId, status, message, result, items, revision)
  }

  async useTarget(targetId: string, _arg1 = {}) {
    return useTargetImpl(this, targetId, _arg1)
  }

  readPrivateInventory(value: unknown, revision: number, _arg2 = {}) {
    return readPrivateInventoryImpl(this, value, revision, _arg2)
  }

  setInventoryState(state: InventoryState) {
    if (this.stopped) return
    if (state.status !== 'pending') this.inventoryMovementRetry = undefined
    this.inventoryState = state
    this.events.emit('Player:InventoryUpdated', state)
  }

  invalidateInventory(message = 'Refreshing inventory…') {
    this.inventoryMovementRetry = undefined
    this.inventoryEpoch = (this.inventoryEpoch || 0) + 1
    this.inventoryRequest = null
    this.setInventoryState({ status: 'pending', known: false, items: [], message })
  }

  captureOwnershipReceipt(request: ActionRequest) {
    return captureOwnershipReceiptImpl(this, request)
  }

  currentOwnershipReceipt(request: ActionRequest, context: OwnershipReceiptContext) {
    return currentOwnershipReceiptImpl(this, request, context)
  }

  receiveInventoryInvalidated(event: AuthorityInventoryInvalidation) {
    return receiveInventoryInvalidatedImpl(this, event)
  }

  finishInventoryMovementRequest(commandId: number) {
    return finishInventoryMovementRequestImpl(this, commandId)
  }

  currentInventoryMovementRetry(ticket: InventoryMovementRetry) {
    return currentInventoryMovementRetryImpl(this, ticket)
  }

  resumeInventoryAfterMovement() {
    return resumeInventoryAfterMovementImpl(this)
  }

  async refreshInventory(_arg0 = {}) {
    return refreshInventoryImpl(this, _arg0)
  }

  takeItem(targetId: string, itemId: string) {
    return this.transferItem('take', targetId, itemId)
  }

  takeAllItems(targetId: string) {
    return this.transferItem('take-all', targetId)
  }

  putItem(targetId: string, itemId: string) {
    return this.transferItem('put', targetId, itemId)
  }

  equipInventoryItem(itemId: string, slot?: EquipmentSlot) {
    return this.changeEquipment('equip', itemId, slot)
  }
  unequipInventorySlot(slot: EquipmentSlot) {
    return this.changeEquipment('unequip', undefined, slot)
  }
  setCombatMode(enabled: boolean) {
    return this.changeEquipment('combat-mode', undefined, undefined, enabled)
  }

  currentItemUse(request: ItemUseRequest, inventoryEpoch = true) {
    return currentItemUseImpl(this, request, inventoryEpoch)
  }

  revokeItemUse(message: string, code = 'ITEM_USE_SUPERSEDED') {
    return revokeItemUseImpl(this, message, code)
  }

  reconcileItemUse(snapshot = this.authorityState) {
    return reconcileItemUseImpl(this, snapshot)
  }

  /** Held-item Use is separate from world-object useTarget. Neither inventory
   * consumption nor resource values are predicted by the client. */
  async useInventoryItem(itemId: string, targetId: string) {
    return useInventoryItemImpl(this, itemId, targetId)
  }

  async changeEquipment(action: 'equip' | 'unequip' | 'combat-mode', itemId?: string, requestedSlot?: EquipmentSlot, enabled?: boolean) {
    return changeEquipmentImpl(this, action, itemId, requestedSlot, enabled)
  }

  setGroundState(action: string, status: string, message: string) {
    if (this.stopped) return
    this.groundState = { action, status, message }
    this.events.emit('Player:GroundUpdated', this.groundState)
  }

  pickupGroundItem(targetId: string) {
    return this.transferGroundItem('pickup', targetId)
  }

  dropItem(itemId: string, quantity?: number) {
    return this.transferGroundItem('drop', itemId, quantity)
  }

  async transferGroundItem(action: 'pickup' | 'drop', itemId: string, quantity?: number) {
    return transferGroundItemImpl(this, action, itemId, quantity)
  }

  async transferItem(action: 'take' | 'put' | 'take-all', targetId: string, itemId?: string) {
    return transferItemImpl(this, action, targetId, itemId)
  }

  assertAuthorityCommandReady(_arg0 = {}) {
    return assertAuthorityCommandReadyImpl(this, _arg0)
  }

  getCheckpointDevelopmentState() {
    return getCheckpointDevelopmentStateImpl(this)
  }

  getPauseDevelopmentState() {
    const state = this.authorityState?.pause
    return { supported: state?.supported === true, paused: state?.paused === true }
  }

  publishPauseState(status = this.pauseState?.status || 'idle', message?: string) {
    return publishPauseStateImpl(this, status, message)
  }

  async setPaused(paused: boolean) {
    return setPausedImpl(this, paused)
  }

  reconcilePause() {
    return reconcilePauseImpl(this)
  }

  setCheckpointState(action: string, status: string, message: string, savedAt?: string) {
    if (this.stopped) return
    this.checkpointState = { action, status, message, ...(typeof savedAt === 'string' ? { savedAt } : {}) }
    this.events.emit('Player:CheckpointUpdated', this.checkpointState)
  }

  saveCheckpoint() {
    return this.requestCheckpoint('save')
  }

  loadCheckpoint() {
    return this.requestCheckpoint('load')
  }

  async requestCheckpoint(action: 'save' | 'load') {
    return requestCheckpointImpl(this, action)
  }

  reconcileCheckpoint() {
    return reconcileCheckpointImpl(this)
  }

  applyAuthorityDoors(doors: InteractionTarget[]) {
    return applyAuthorityDoorsImpl(this, doors)
  }

  applyAuthorityContainers(containers: InteractionTarget[]) {
    return applyAuthorityContainersImpl(this, containers)
  }

  disposeNativePickupTargets(resetSignature = true): void {
    this.nativePickupTargets?.dispose()
    this.nativePickupTargets = undefined
    if (resetSignature) this.groundInteractionSignature = ''
  }

  applyNativePickupTargets(snapshot: AuthoritySnapshot) {
    return applyNativePickupTargetsImpl(this, snapshot)
  }

  /** Action metadata only. The native target union never enters legacy
   * lifecycle/placement/resource allocation or its renderer roster. */
  getGroundInteractionTargets(): GroundItem[] {
    return [...groundItems(this.authorityState?.groundItems || []), ...(this.nativePickupTargets?.rows() ?? [])]
  }
  publishGroundInteractionTargets(): void {
    const items = this.getGroundInteractionTargets(),
      signature = JSON.stringify(items)
    if (signature === this.groundInteractionSignature) return
    this.groundInteractionSignature = signature
    this.events.emit('World:GroundItemsUpdated', items)
  }

  applyAuthorityGroundItems(rows: unknown) {
    return applyAuthorityGroundItemsImpl(this, rows)
  }

  disposeClientScripts() {
    return disposeClientScriptsImpl(this)
  }

  initializeClientScripts() {
    return initializeClientScriptsImpl(this)
  }

  receiveScriptPresentation(event: AuthorityPresentation) {
    return receiveScriptPresentationImpl(this, event)
  }

  applyScriptObjects(rows: ScriptObjectState[]) {
    return applyScriptObjectsImpl(this, rows)
  }

  updateScriptObjectVisibility(entity: Entity) {
    return updateScriptObjectVisibilityImpl(this, entity)
  }

  prepareNpcWorld(snapshot: AuthoritySnapshot, map: GameMap) {
    return prepareNpcWorldImpl(this, snapshot, map)
  }

  prepareAuthorityNpcProjection(snapshot: AuthoritySnapshot) {
    return prepareAuthorityNpcProjectionImpl(this, snapshot)
  }

  validateResourceAllocations(snapshot: AuthoritySnapshot, map: GameMap, registry: ReadonlyMap<string, Entity>, maps: ReadonlyMap<string, GameMap>, phase: 'initial-before-player' | 'current' = 'current') {
    return validateResourceAllocationsImpl(this, snapshot, map, registry, maps, phase)
  }

  validateInitialAuthorityPlayer(snapshot: AuthoritySnapshot) {
    return validateInitialAuthorityPlayerImpl(this, snapshot)
  }

  validateSnapshotObjects(snapshot: AuthoritySnapshot, map: GameMap, managed: NpcWorldCandidate, phase: 'initial-before-player' | 'current' = 'current') {
    return validateSnapshotObjectsImpl(this, snapshot, map, managed, phase)
  }

  /** Startup has loaded every declared travel map, but has not exposed any of
   * their sectors to the scene. Validate the full roster and active identities
   * in that state so restored inactive-map followers never flash at home. */
  applyInitialManagedNpcs(snapshot: AuthoritySnapshot) {
    return applyInitialManagedNpcsImpl(this, snapshot)
  }

  commitAuthorityWorldProjection(candidate: NpcWorldCandidate) {
    return commitAuthorityWorldProjectionImpl(this, candidate)
  }

  reconcileItemLifecycleSprites() {
    return reconcileItemLifecycleSpritesImpl(this)
  }

  nativeItemIsVisible(entity: Entity) {
    return nativeItemIsVisibleImpl(this, entity)
  }

  /** Native offsets are screen pixels. The sprite already carries its ART
   * mirror/hotspot correction; preserve that correction while updating the
   * object's offset, instead of adding screen pixels to isometric coordinates. */
  reconcileNativeItemSprites(only?: Entity, capturePlacement = false) {
    return reconcileNativeItemSpritesImpl(this, only, capturePlacement)
  }

  queueNativeItemVisuals() {
    return queueNativeItemVisualsImpl(this)
  }

  nativeContainerIsVisible(entity: Entity) {
    return nativeContainerIsVisibleImpl(this, entity)
  }

  /** Native offsets are screen pixels. The sprite already carries its ART
   * mirror/hotspot correction; preserve that correction while updating the
   * object's offset, instead of adding screen pixels to isometric coordinates. */
  reconcileNativeContainerSprites(only?: Entity, capturePlacement = false) {
    return reconcileNativeContainerSpritesImpl(this, only, capturePlacement)
  }

  queueNativeContainerVisuals() {
    return queueNativeContainerVisualsImpl(this)
  }

  nativeBloodIsVisible(entity: Entity) {
    return nativeBloodIsVisibleImpl(this, entity)
  }

  /** Native offsets are screen pixels. The sprite already carries its ART
   * mirror/hotspot correction; preserve that correction while updating the
   * object's offset, instead of adding screen pixels to isometric coordinates. */
  reconcileNativeBloodSprites(only?: Entity, capturePlacement = false) {
    return reconcileNativeBloodSpritesImpl(this, only, capturePlacement)
  }

  queueNativeBloodVisuals() {
    return queueNativeBloodVisualsImpl(this)
  }

  /** Cached artwork belongs to the same NPC instance across maps. An older
   * atlas promise can finish at any time; always attach using current placement,
   * never the map captured by that promise. Inactive sprites stay hidden. */
  reconcileManagedNpcSprites(only?: Entity) {
    return reconcileManagedNpcSpritesImpl(this, only)
  }

  validateNpcEntities(rows: SnapshotNpc[], map: GameMap = this.map, managed?: NpcWorldCandidate) {
    return validateNpcEntitiesImpl(this, rows, map, managed)
  }

  validateCombatEntities(
    snapshot: CombatSnapshot | undefined,
    map: GameMap = this.map,
    managed?: NpcWorldCandidate,
    sameTimeline = true,
    remoteActorIds?: ReadonlySet<string>,
  ) {
    return validateCombatEntitiesImpl(this, snapshot, map, managed, sameTimeline, remoteActorIds)
  }

  applyCombatProjection(snapshot: CombatSnapshot | undefined, entities: ReadonlyMap<string, Entity>) {
    return applyCombatProjectionImpl(this, snapshot, entities)
  }

  combatIdentity(actor: CombatActor) {
    return combatIdentityImpl(this, actor)
  }

  combatAnimation(
    actor: CombatActor | undefined,
    moving: boolean,
    mode: 'walk' | 'run' | 'stealth' | 'vault' = 'walk',
  ) {
    return combatAnimationImpl(this, actor, moving, mode)
  }

  combatDirection(actor: CombatActor | undefined): string | undefined {
    if (!actor?.action) return undefined
    const origin = this.combatEntities?.get(actor.id)?.base.location,
      target = this.combatEntities?.get(actor.action.targetId)?.base.location
    if (!origin || !target || origin.equals(target)) return undefined
    return String(Location.velocityToDirection(Location.calculateVelocity(origin, target)))
  }

  /** Called after legacy world rendering so only server time chooses melee
   * frames. Attack callbacks and animation clocks never apply damage. */
  updateCombatPresentation() {
    return updateCombatPresentationImpl(this)
  }

  applyNpcPoses(rows: SnapshotNpc[], entities: ReadonlyMap<string, Entity>) {
    return applyNpcPosesImpl(this, rows, entities)
  }

  async waitNpcVisuals(): Promise<void> {
    // A completed request can enqueue a replacement after a checkpoint epoch.
    // Do not acknowledge the restored view until that replacement also loads.
    while (!this.stopped && this.npcSpriteLoads.size) await Promise.all([...this.npcSpriteLoads.values()])
  }

  queueNpcAnimation(entity: Entity) {
    return queueNpcAnimationImpl(this, entity)
  }

  updateNpcPresentation(elapsedMs = 0) {
    return updateNpcPresentationImpl(this, elapsedMs)
  }

  originalFloatingSpeechMatches(event: OriginalFloatingSpeechEnvelope, snapshot: AuthoritySnapshot | null | undefined) {
    return originalFloatingSpeechMatchesImpl(this, event, snapshot)
  }
  disposeOriginalFloatingSpeech(preserve?: AuthoritySnapshot) {
    return disposeOriginalFloatingSpeechImpl(this, preserve)
  }
  applyOriginalFloatingSpeechProjection(snapshot: AuthoritySnapshot) {
    return applyOriginalFloatingSpeechProjectionImpl(this, snapshot)
  }
  receiveOriginalFloatingSpeech(value: OriginalFloatingSpeechEnvelope, receivedAt: number) {
    return receiveOriginalFloatingSpeechImpl(this, value, receivedAt)
  }
  /** Called after viewport updates and before the actual full-frame render. */
  renderOriginalFloatingSpeech(now: number, view: OriginalFloatingSpeechViewport) {
    return renderOriginalFloatingSpeechImpl(this, now, view)
  }

  disposeObjectLights(): void {
    const adapter = this.objectLightAdapter
    this.objectLightAdapter = undefined
    this.objectLightContext = undefined
    this.objectLightVisualReady = Promise.resolve()
    adapter?.dispose()
  }

  disposeScriptEyeCandy(clearPending = true) {
    return disposeScriptEyeCandyImpl(this, clearPending)
  }

  applyScriptEyeCandyProjection(snapshot: AuthoritySnapshot) {
    return applyScriptEyeCandyProjectionImpl(this, snapshot)
  }

  receiveScriptEyeCandy(value: ScriptEyeCandyEvent) {
    return receiveScriptEyeCandyImpl(this, value)
  }
  scriptEyeCandySnapshot() {
    return this.scriptEyeCandy?.snapshot() ?? (this.spellEyeCandyShared ? this.spellEyeCandy?.snapshot() : null) ?? null
  }

  disposeSpellEyeCandy(clearPending = true) {
    return disposeSpellEyeCandyImpl(this, clearPending)
  }

  applySpellEyeCandyProjection(snapshot: AuthoritySnapshot) {
    return applySpellEyeCandyProjectionImpl(this, snapshot)
  }

  receiveSpellEyeCandy(value: ScriptEyeCandyEvent) {
    return receiveSpellEyeCandyImpl(this, value)
  }
  spellEyeCandySnapshot() {
    return this.originalOverlayPlayback?.snapshot() ?? this.spellEyeCandy?.snapshot() ?? null
  }
  receiveEyeCandyRemoval(value: EyeCandyRemovalEvent) {
    return receiveEyeCandyRemovalImpl(this, value)
  }

  applyObjectLightProjection(snapshot: AuthoritySnapshot) {
    return applyObjectLightProjectionImpl(this, snapshot)
  }

  positionSnapshotMarker(snapshot: AuthoritySnapshot): PositionPresentationMarker | undefined {
    const field = Object.getOwnPropertyDescriptor(snapshot, 'positionPresentation')
    if (field && !Object.hasOwn(field, 'value')) throw new Error('Position presentation marker must be own data')
    const marker = field ? readPositionPresentationMarker(field.value) : undefined
    if (marker && (marker.mapId !== snapshot.mapId || marker.mapEpoch !== snapshot.mapEpoch))
      throw new Error('Position presentation marker differs from snapshot context')
    return marker
  }

  positionContext(marker: PositionPresentationMarker): PositionPresentationContext {
    return Object.freeze({
      worldId: marker.worldId,
      positionEpoch: marker.positionEpoch,
      mapId: marker.mapId,
      mapEpoch: marker.mapEpoch,
    })
  }

  synchronizePositionPresentation(snapshot: AuthoritySnapshot) {
    return synchronizePositionPresentationImpl(this, snapshot)
  }

  positionRendererReady(context: PositionPresentationContext) {
    return positionRendererReadyImpl(this, context)
  }

  preparePositionMapChange(snapshot: AuthoritySnapshot): void {
    this.soundSchemes?.reset()
    const marker = this.positionSnapshotMarker(snapshot)
    if (marker && this.positionPresentation) this.positionPresentation.beforeMapChange(this.positionContext(marker))
  }

  completePositionRendererContext(snapshot: AuthoritySnapshot | undefined) {
    return completePositionRendererContextImpl(this, snapshot)
  }

  drainPositionPresentation() {
    return drainPositionPresentationImpl(this)
  }

  receivePositionPresentation(event: PositionPresentationEvent): void {
    if (this.stopped) return
    if (!this.positionPresentation)
      throw new Error('Position presentation arrived without an admitted snapshot profile')
    this.positionPresentation.receive(event)
    this.drainPositionPresentation()
  }

  positionPresentationSnapshot() {
    return this.positionPresentation?.snapshot() ?? null
  }

  disposePositionPresentation() {
    return disposePositionPresentationImpl(this)
  }

  applyAuthoritySnapshot(snapshot: AuthoritySnapshot) {
    return applyAuthoritySnapshotImpl(this, snapshot)
  }

  applyCurrentAuthoritySnapshot(snapshot: AuthoritySnapshot) {
    return applyCurrentAuthoritySnapshotImpl(this, snapshot)
  }

  queueAuthorityAnimation(animation: string) {
    return queueAuthorityAnimationImpl(this, animation)
  }

  updateAuthorityPresentation() {
    return updateAuthorityPresentationImpl(this)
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
      height: window.innerHeight,
    }
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async create(canvas: HTMLCanvasElement) {
    return createImpl(this, canvas)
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
    this.townmapSession?.resume()
    if (this.options.standaloneMode === true) {
      if (!this.ready || !this.world || this.mapLoading) return
      this.advancePlayerMovement(dt!)
      if (!this.authorityState?.pause?.paused) {
        this.world.entityManager.update(state as number, dt!)
        this.world.stepCount++
      }
      if (this.authority) this.updateNpcPresentation(Math.max(0, dt || 0))
      if (this.authority) this.updateCombatPresentation()
      if (this.scene?.vfx) {
        const vp = (
          this.scene.renderer as unknown as {
            viewport?: { left?: number; top?: number; right?: number; bottom?: number }
          }
        )?.viewport
        if (
          vp &&
          typeof vp.left === 'number' &&
          typeof vp.top === 'number' &&
          typeof vp.right === 'number' &&
          typeof vp.bottom === 'number'
        ) {
          this.scene.vfx.setViewportBounds(vp.left - 240, vp.top - 240, vp.right + 240, vp.bottom + 240)
        }
        this.scene.vfx.tick(Math.max(0, dt || 16.67))
        if (typeof window !== 'undefined') {
          ;(window as unknown as { __OPENARCANUM_VFX_STATS__?: unknown }).__OPENARCANUM_VFX_STATS__ =
            this.scene.vfx.getStats()
        }
      }
      this.scene?.weatherOverlay?.tick(Math.max(0, dt || 16.67))
      if (this.authorityState?.scriptEyeCandy)
        this.scriptEyeCandy?.advance(this.authorityState.scriptEyeCandy.animationMs)
      if (this.originalOverlayPlayback) this.originalOverlayPlayback.update()
      else if (this.authorityState?.spellEyeCandy)
        this.spellEyeCandy?.advance(this.authorityState.spellEyeCandy.animationMs)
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
  onMapLoading(map: GameMap) {
    return onMapLoadingImpl(this, map)
  }

  onMapLoaded(map: GameMap) {
    return onMapLoadedImpl(this, map)
  }

  onObjectAdded(entity: Entity) {
    return onObjectAddedImpl(this, entity)
  }

  onObjectUpdated(entity: Entity) {
    return onObjectUpdatedImpl(this, entity)
  }

  async clickAuthorityTarget(targetId: string): Promise<void> {
    return clickAuthorityTargetImpl(this, targetId)
  }

  /**
   *
   * @param gameObject
   */
  onObjectClick(gameObject: Record<string, unknown>) {
    return onObjectClickImpl(this, gameObject)
  }

  /** Modern owner-private base-description UI. Native selected-refresh detail
   * and action callbacks remain a distinct authoritative service. */
  onObjectHover(gameObject: unknown) {
    return onObjectHoverImpl(this, gameObject)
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
    return sendCommandImpl(this, path, command)
  }

  /**
   *
   * @param name
   * @param logics
   */
  addCommandEvaluators(name: string, logics: Record<
      string,
      new (options: {
        engine: ClientEngine
      }) => { onCommand(command: Record<string, unknown>): { action?: string; data?: unknown } }
    >,) {
    return addCommandEvaluatorsImpl(this, name, logics)
  }

  /**
   *
   * @param path
   * @param command
   * @returns {{source: string, name: string, action: *, data: *}}
   */
  evaluateCommand(path: string[] | string, command: Record<string, unknown>) {
    return evaluateCommandImpl(this, path, command)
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
  async loadAsset(key: string, type: string, options: Record<string, unknown>, target?: AssetTarget | null) {
    return loadAssetImpl(this, key, type, options, target)
  }

  readonly portholeFrameBuffer = {
    canvas: null as unknown as HTMLCanvasElement,
    resolution: 1,
    screenWidth: 800,
    screenHeight: 600,
    zoom: 1,
    playerScreenX: 400,
    playerScreenY: 300,
    hasPlayer: false,
  }

  computePlayerScreenAnchor() {
    return computePlayerScreenAnchorImpl(this)
  }

  subscribePostRender(listener: (info: {
      readonly canvas: HTMLCanvasElement
      readonly resolution: number
      readonly screenWidth: number
      readonly screenHeight: number
      readonly zoom: number
      readonly playerScreenX: number
      readonly playerScreenY: number
      readonly hasPlayer: boolean
    }) => void,) {
    return subscribePostRenderImpl(this, listener)
  }

  requestImmediatePostRender(ensurePlayerVisible = false) {
    return requestImmediatePostRenderImpl(this, ensurePlayerVisible)
  }

  /**
   *
   * @param art
   */
  getGfxPath(art: Record<string, unknown>) {
    return GfxPathBuilder.build(art)
  }
}
