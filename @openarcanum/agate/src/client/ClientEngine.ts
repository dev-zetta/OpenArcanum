import { rendererProfile } from '../shared/profiler/runtime'
import ClientSoundSchemes from './ClientSoundSchemes'
import { readSnapshotMovementModes, type MovementMode, type MovementModeState } from '../shared/MovementModes'
import { AUTHORITY_PROTOCOL_VERSION, type BetaGameplaySnapshot } from '../shared/AuthorityProtocol'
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

type DesktopClientScriptBridge = {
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

function getDesktopClientScriptBridge(): DesktopClientScriptBridge | null {
  const desktop = (globalThis as { openArcanumDesktop?: { clientScripts?: DesktopClientScriptBridge } })
    .openArcanumDesktop
  return desktop?.clientScripts && typeof desktop.clientScripts.initSession === 'function'
    ? desktop.clientScripts
    : null
}

const defaultPresentation = defineScript({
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

type RenderedPlayer = Entity & {
  visual: Visual & { classes: Record<string, VisualClass> & { current: VisualClass & { sprite: Sprite } } }
}
interface ItemUseRequest extends ActionRequest {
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
interface InventoryMovementRetry {
  readonly context: OwnershipReceiptContext
  readonly allocation: EntityAllocationLease
  readonly manager: World['entityManager']
  readonly commandId: number
  readonly revision: number
}
interface OwnershipReceiptContext {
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
const ownershipReceipts = new WeakMap<ActionRequest, OwnershipReceiptContext>()
const comparePrivateItemWire = (a: PrivateItem, b: PrivateItem): number => a.slot - b.slot || a.id.localeCompare(b.id)
/** Only the separately admitted ordinary profile permits callback-driven final
 * ownership changes. Validate a surviving requested identity without predicting
 * destruction, transfer counts, dense slots or the holder's final location. */
function validateOriginalItemSurvivor(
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
const hasOriginalPotionTransfer = (rows: readonly PrivateItem[]): boolean =>
  rows.some(row => row.transfer?.profile === 'original-potion-transfer-v1')
function compactedPrivateSurvivors(before: readonly PrivateItem[], after: readonly PrivateItem[]): boolean {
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
function positivePrivateGold(item: PrivateItem | undefined): item is PrivateItem & { quantity: number } {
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
function validateGoldGroundInventory(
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
interface NpcWorldCandidate {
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

const nativeItemCatalogSignature = (templates: NativeItemSnapshot['templates']): string =>
  JSON.stringify(
    [...templates].sort((a, b) => (a.templateHash < b.templateHash ? -1 : a.templateHash > b.templateHash ? 1 : 0)),
  )
const nativeContainerCatalogSignature = (templates: NativeContainerSnapshot['templates']): string =>
  JSON.stringify(
    [...templates].sort((a, b) => (a.templateHash < b.templateHash ? -1 : a.templateHash > b.templateHash ? 1 : 0)),
  )
const nativeBloodCatalogSignature = (templates: NativeBloodSnapshot['templates']): string =>
  JSON.stringify(
    [...templates].sort((a, b) => (a.templateHash < b.templateHash ? -1 : a.templateHash > b.templateHash ? 1 : 0)),
  )

function groundItems(rows: unknown): GroundItem[] {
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
  private soundSchemes?: ClientSoundSchemes
  private unlockSound = () => {
    void this.soundSchemes?.unlock()
  }

  private scriptRuntime?: Pick<ClientScriptEngine, 'run' | 'snapshot' | 'dispose'>
  private scriptLoader?: NodeScriptLoader
  private scriptPrograms: ClientScriptDefinition[] = []
  private scriptHostMode = false
  private scriptPacket?: AuthorityPresentation
  declare scriptEpoch?: number
  scriptMessage: ScriptMessageState | null = null
  newspaperReading: NewspaperReading | null = null
  writtenReading: WrittenReading | null = null
  private writtenAssetLoad?: Promise<OriginalWrittenAssets>
  private readingTail?: Promise<void>
  private readingGeneration = 0
  private readingPending = 0
  writtenVisualReady: Promise<void> = Promise.resolve()
  /** Server script requests and held-item defaults share the native window
   * toggle order, including while the first local art load is pending. */
  private queueReadingAction(action: () => Promise<void>): Promise<void> {
    const generation = this.readingGeneration ?? 0
    if ((this.readingPending ?? 0) >= 64) throw Error('Too many pending written presentations')
    this.readingPending = (this.readingPending ?? 0) + 1
    const work = (this.readingTail ?? Promise.resolve()).then(async () => {
      if ((this.readingGeneration ?? 0) === generation) await action()
    })
    const settled = work.finally(() => {
      if ((this.readingGeneration ?? 0) === generation) this.readingPending--
    })
    this.readingTail = settled.then(
      () => {},
      () => {},
    )
    return settled
  }

  private writtenSession?: {
    pages: WrittenPages
    context: Pick<ItemUseRequest, 'world' | 'player' | 'map' | 'allocation' | 'mapGeneration'>
  }

  closeWritten(): void {
    this.writtenSession = undefined
    if (!this.writtenReading) return
    this.writtenReading = null
    this.events.emit('Player:WrittenUpdated', null)
  }
  private clearWrittenAssets(): void {
    this.readingGeneration = (this.readingGeneration ?? 0) + 1
    this.readingPending = 0
    this.readingTail = undefined
    this.writtenVisualReady = Promise.resolve()
    this.closeWritten()
    const loading = this.writtenAssetLoad
    this.writtenAssetLoad = undefined
    if (loading) void loading.then(assets => assets.dispose()).catch(() => {})
  }
  private loadWrittenAssets(): Promise<OriginalWrittenAssets> {
    if (this.writtenAssetLoad) return this.writtenAssetLoad
    const loader = this.assetLoader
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
    this.writtenAssetLoad = loading
    void loading
      .then(assets => {
        if (this.writtenAssetLoad !== loading) assets.dispose()
      })
      .catch(() => {
        if (this.writtenAssetLoad === loading) this.writtenAssetLoad = undefined
      })
    return loading
  }
  turnWrittenPage(delta: -1 | 1): void {
    const reading = this.writtenReading,
      session = this.writtenSession,
      state = this.authorityState
    if (!reading || !session) return
    if (
      !state ||
      state.scriptEpoch !== reading.scriptEpoch ||
      (state.mapEpoch ?? 1) !== reading.mapEpoch ||
      state.mapId !== reading.mapId ||
      this.world !== session.context.world ||
      this.player !== session.context.player ||
      this.map !== session.context.map ||
      this.mapGeneration !== session.context.mapGeneration ||
      !session.context.allocation.isCurrent()
    ) {
      this.closeWritten()
      return
    }
    const page = reading.page + delta
    if ((delta !== -1 && delta !== 1) || page < 0 || page >= reading.pages) return
    try {
      const spread = session.pages.spread(page),
        src = writtenBitmapUrl(spread.bitmap)
      this.writtenReading = Object.freeze({ ...reading, page, src, text: spread.text })
      this.events.emit('Player:WrittenUpdated', this.writtenReading)
    } catch (error) {
      this.closeWritten()
      if (this.inventoryState) this.setInventoryState({ ...this.inventoryState, message: errorMessage(error) })
    }
  }

  closeNewspaper(): void {
    if (!this.newspaperReading) return
    this.newspaperReading = null
    this.events.emit('Player:NewspaperUpdated', null)
  }
  scriptObjects = new Map<string, boolean>()
  scriptVisualReady: Promise<unknown> = Promise.resolve()
  private scriptSpriteLoads = new Map<Entity, Promise<unknown>>()
  private scriptSpriteState = new WeakMap<
    object,
    { visible: boolean; renderable: boolean; eventMode: Sprite['iso']['eventMode'] }
  >()
  private npcPoses = new Map<string, SnapshotNpc>()
  private npcEntities: ReadonlyMap<string, Entity> = new Map<string, Entity>()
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
  private nativeItemRoster?: NativeItemRoster
  private nativePickupTargets?: ClientNativePickupTargets
  private groundInteractionSignature = ''
  private nativeItemTemplates?: NativeItemTemplates
  private nativeItemTemplateSignature?: string
  private nativeItemSpriteLoads = new Map<Entity, Promise<void>>()
  private nativeItemLoads = new Set<Promise<unknown>>()
  private nativeItemSpriteOffsets = new WeakMap<object, [number, number]>()
  private nativeItemArtFailures = new WeakMap<Entity, Error>()
  private nativeItemVisualEpoch = 0
  private failedWorldProjections = new Set<NpcWorldCandidate>()
  nativeItemVisualReady: Promise<unknown> = Promise.resolve()
  nativeItemTeardown: Promise<void> = Promise.resolve()
  private nativeContainerRoster?: NativeContainerRoster
  private nativeContainerTemplates?: NativeContainerTemplates
  private nativeContainerTemplateSignature?: string
  private nativeContainerSpriteLoads = new Map<Entity, Promise<void>>()
  private nativeContainerLoads = new Set<Promise<unknown>>()
  private nativeContainerSpriteOffsets = new WeakMap<object, [number, number]>()
  private nativeContainerArtFailures = new WeakMap<Entity, Error>()
  private nativeContainerVisualEpoch = 0
  private nativeContainerSpriteState = new WeakMap<
    object,
    { renderable: boolean; eventMode: Sprite['iso']['eventMode'] }
  >()
  nativeContainerVisualReady: Promise<unknown> = Promise.resolve()
  nativeContainerTeardown: Promise<void> = Promise.resolve()
  private nativeBloodRoster?: NativeBloodRoster
  private nativeBloodTemplates?: NativeBloodTemplates
  private nativeBloodTemplateSignature?: string
  private nativeBloodSpriteLoads = new Map<Entity, Promise<void>>()
  private nativeBloodLoads = new Set<Promise<unknown>>()
  private nativeBloodSpriteOffsets = new WeakMap<object, [number, number]>()
  private nativeBloodArtFailures = new WeakMap<Entity, Error>()
  private nativeBloodVisualEpoch = 0
  private nativeBloodSpriteState = new WeakMap<object, { renderable: boolean; eventMode: Sprite['iso']['eventMode'] }>()
  nativeBloodVisualReady: Promise<unknown> = Promise.resolve()
  nativeBloodTeardown: Promise<void> = Promise.resolve()
  private itemLifecycleRoster?: ItemLifecycleRoster
  private legacyGroundRoster?: LegacyGroundRoster
  private itemSpriteState = new WeakMap<object, { renderable: boolean; eventMode: Sprite['iso']['eventMode'] }>()
  private companionSession?: CompanionSession
  private creationSession?: CreationSession
  creationState: CreationState | null = null
  private combatSession?: CombatSession
  private combatProjection?: CombatSnapshot
  private originalCorpsePresentation?: OriginalCorpsePresentation
  private originalNpcLifecycles?: OriginalNpcLifecyclePresentation
  private combatMapId?: string
  private combatEntities: ReadonlyMap<string, Entity> = new Map<string, Entity>()
  private combatPoseStarts = new Map<string, { identity: string; clockMs: number; terminal?: boolean }>()
  private authorityCombatIdentity = ''
  travelState: TravelState | null = null
  mapLoading = false
  deferMapAttachment = false
  mapVisualReady: Promise<void> = Promise.resolve()
  private originalFloatingSpeech?: ClientOriginalFloatingSpeech
  private originalFloatingSpeechContext?: {
    world: World
    map: ClientMap
    scriptEpoch: number
    mapEpoch: number
    sessionId: string
  }
  private originalFloatingSpeechPending: { event: OriginalFloatingSpeechEnvelope; receivedAt: number }[] = []
  originalFloatingSpeechVisualReady: Promise<void> = Promise.resolve()
  private mapGeneration = 0
  private activeMapEpoch?: number
  private positionPresentation?: ClientPositionPresentation
  private positionMarker?: PositionPresentationMarker
  private positionRendererContext: PositionPresentationContext | null = null
  private positionRendererWorld?: World
  private positionAcknowledged = 0
  private positionMapSnapshots: AuthoritySnapshot[] = []
  private positionTransitionFinishing = false
  private positionStageReady = false
  private pendingMapSnapshot?: AuthoritySnapshot
  private objectLightAdapter?: ClientObjectLights
  private objectLightContext?: {
    world: World
    map: GameMap
    layer: NonNullable<Scene['lightLayer']>
    epoch: number
    mapEpoch: number | undefined
  }
  objectLightVisualReady: Promise<unknown> = Promise.resolve()
  private scriptEyeCandy?: ClientScriptEyeCandy
  private scriptEyeCandyGroups?: ReturnType<typeof createScriptEyeCandySpriteGroups>
  private scriptEyeCandyContext?: { world: World; map: GameMap; epoch: number; mapEpoch: number | undefined }
  private scriptEyeCandyPending: ScriptEyeCandyEvent[] = []
  private spellEyeCandy?: ClientSpellEyeCandy | ClientEyeCandyPool
  private spellEyeCandyShared = false
  private originalOverlayPlayback?: ClientOriginalOverlayPlayback
  private spellEyeCandyGroups?: ReturnType<typeof createScriptEyeCandySpriteGroups>
  private spellEyeCandyResources?: ReturnType<typeof createPreparedSpellEyeCandyResources>
  private spellEyeCandyContext?: { world: World; map: GameMap; epoch: number; mapEpoch: number | undefined }
  private spellEyeCandyPending: ScriptEyeCandyEvent[] = []
  private eyeCandyRemovalPending: EyeCandyRemovalEvent[] = []
  private mapActivationPending = false
  private travelRequest?: { commandId: number }
  private groundOrigins = new WeakMap<Entity, GameMap>()
  private mapPresentationQueue: AuthorityPresentation[] = []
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
  private inventoryInvalidation?: AuthorityInventoryInvalidation
  private inventoryMovementRetry?: InventoryMovementRetry
  private authorityMovementRequestId?: number
  private preferredMovementMode: MovementMode = 'walk'
  private movementModeSignature?: string
  declare transferRequest: ActionRequest | null
  private itemUseRequest: ItemUseRequest | null = null
  declare groundRequest: ActionRequest | null
  declare groundState: ActionState | null
  declare conversationState: ConversationState | null
  declare merchantState: MerchantState | null
  declare journalState: JournalState | null
  declare townmapState: TownmapState | null
  schematicState: SchematicState | null = null
  private schematicSession?: SchematicSession
  private townmapSession?: TownmapSession
  private examineSession?: ExamineSession
  examineState: ExamineState | null = null
  private wallOcclusionGeneration = 0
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
  private scriptedConversationReady = false
  private pendingScriptedConversations: ScriptedConversationEvent[] = []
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
  private authorityPlayerMoveReceivedAt: number | undefined = undefined
  private authorityVisualMove: { commandId: number; progress: number } | null = null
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
    if (this.authority) throw new Error('This client already owns a local authority session')
    const authority: AuthorityClient = new AuthorityClient(session, {
      onSnapshot: snapshot => {
        if (this.authority === authority) this.applyAuthoritySnapshot(snapshot)
      },
      onPresentation: event => this.receiveScriptPresentation(event),
      onInventoryInvalidated: event => this.receiveInventoryInvalidated(event),
      onTownmap: event => this.getTownmapSession().receiveInvalidation(event),
      onPosition: event => {
        if (this.authority === authority) this.receivePositionPresentation(event)
      },
      onScriptEyeCandy: event => {
        if (this.authority === authority) this.receiveScriptEyeCandy(event)
      },
      onOriginalFloatingSpeech: (event, receivedAt) => {
        if (this.authority === authority) this.receiveOriginalFloatingSpeech(event, receivedAt)
      },
      onScriptedConversation: event => {
        if (this.authority === authority) this.receiveScriptedConversation(event)
      },
      onSpellEyeCandy: event => {
        if (this.authority === authority) this.receiveSpellEyeCandy(event)
      },
      onEyeCandyRemoval: event => {
        if (this.authority === authority) this.receiveEyeCandyRemoval(event)
      },
      onBetaSnapshot: event => {
        if (this.authority !== authority) return
        const snap = event.snapshot as BetaGameplaySnapshot
        this.events.emit('Game:BetaSnapshot', snap)
        if (snap.partyActors && this.map?.id) {
          this.scene?.syncRemotePartyAvatars?.(
            snap.partyActors,
            authority.actorId ?? this.player?.id ?? '0',
            this.map.id,
            (actorId, displayName, hp, maxHp, location) => {
              this.events.emit('Game:TargetSelected', {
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
      },
      onAudioCue: cue => {
        if (this.authority === authority) this.events.emit('Game:AudioCue', cue)
      },
      onEnding: event => {
        if (this.authority === authority) this.events.emit('Game:Ending', event.epilogue)
      },
      onChat: envelope => {
        if (this.authority === authority) this.events.emit('Game:Chat', envelope.message)
      },
      onKicked: event => {
        if (this.authority !== authority) return
        this.events.emit('Game:Kicked', event)
        this.onRuntimeError(new Error(`Disconnected by host: ${event.reason}`))
      },
      onError: error => this.onRuntimeError(error),
    })
    this.authority = authority
    try {
      const joined = await authority.start()
      this.assertStartupActive()
      if (this.authority !== authority) throw new Error('Local authority startup was superseded')
      const resolvedMapId = session.remote ? joined.mapId || mapId : mapId
      if (!session.remote && joined.mapId !== mapId) throw new Error('Local server loaded a different map')
      const actor =
        authority.snapshot!.actors.find(actor => actor.id === joined.actorId) ?? authority.snapshot!.actors[0]
      if (!actor) throw new Error('Local server did not provide the controlled actor')
      await this.startOffline(resolvedMapId, actor.location)
      if (this.authority !== authority) throw new Error('Local authority startup was superseded')
      if (joined.role !== 'owner' && this.player) {
        this.player.id = joined.actorId
      } else if (this.player.id !== joined.actorId) {
        throw new Error('Controlled actor identity differs from the server')
      }
      this.applyAuthoritySnapshot(authority.snapshot!)
      await this.groundVisualReady
      await this.scriptVisualReady
      await this.npcVisualReady
      await this.nativeItemVisualReady
      await this.nativeContainerVisualReady
      await this.nativeBloodVisualReady
      await this.objectLightVisualReady
      if (this.authorityState.creationRequired !== undefined) await this.refreshCreation()
      if (!this.authorityState.creationRequired) await this.refreshCreatedCharacterPrivateViews()
      this.scriptedConversationReady = true
      this.flushScriptedConversations()
      return this
    } catch (error) {
      authority.close()
      if (
        this.authority === authority &&
        (this.generatedNpcRoster?.size ||
          this.nativeItemRoster?.size ||
          this.nativeContainerRoster?.size ||
          this.nativeBloodRoster?.size ||
          this.failedWorldProjections?.size)
      )
        this.stop()
      throw error
    }
  }

  async startOffline(mapId: string, spawn: Array<number> | null | undefined) {
    this.assertStartupActive()
    if (!mapId) throw new Error('Offline startup requires a converted map ID')
    if (this.positionPresentation && this.positionRendererWorld)
      throw new Error('Position-profile world replacement requires a new authority session')
    this.positionRendererContext = null
    this.scene.configurePositionPresentation?.(!!this.positionPresentation)
    const wallGeneration = ++this.wallOcclusionGeneration
    this.scene.wallOcclusion?.dispose()
    this.scene.wallOcclusion = null
    this.scene.disposeRoofOcclusion()
    this.scene.disposeRemotePartyAvatars?.()
    this.disposeObjectLights()
    this.disposeOriginalFloatingSpeech()
    this.disposeScriptEyeCandy()
    this.disposeSpellEyeCandy()
    this.eyeCandyRemovalPending = []
    this.disposeNativePickupTargets()
    this.scene.configureObjectLights(
      this.authorityState?.objectLights != null,
      this.authorityState?.objectLights?.ambient !== undefined,
    )
    this.world = new World(this.gameEngine, { id: 'offline' })
    this.gameEngine.world = this.world
    await this.world.init({})
    this.assertStartupActive()
    const visualWorld = this.world
    const wallContent = await loadWallOcclusionContent(this.assetLoader)
    const roofContent = await loadRoofOcclusionContent(this.assetLoader)
    this.assertStartupActive()
    if (
      wallGeneration !== this.wallOcclusionGeneration ||
      this.world !== visualWorld ||
      this.gameEngine.world !== visualWorld
    )
      throw new Error('Wall occlusion startup was superseded')
    this.scene.configureWallOcclusion(wallContent, visualWorld)
    this.scene.configureRoofOcclusion(roofContent, visualWorld)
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
        this.map = (await this.world.loadMap(mapId, spawn ? new Location(spawn) : undefined)) as ClientMap
        // A fresh checkpoint may leave a waiting or dismissed follower on an
        // inactive map. Relocate the original instance before rendering its
        // authored home sector, so it cannot appear there for even one frame.
        if (this.authorityState) {
          await this.initializeGeneratedNpcTemplates(this.authorityState)
          await this.initializeNativeItemTemplates(this.authorityState)
          await this.initializeNativeContainerTemplates(this.authorityState)
          await this.initializeNativeBloodTemplates(this.authorityState)
          this.applyInitialManagedNpcs(this.authorityState)
        }
        await this.trackGeneratedWorldLoad(this.scene.addMap(this.map))
        this.reconcileNativeItemSprites(undefined, true)
        this.reconcileNativeContainerSprites(undefined, true)
        this.reconcileNativeBloodSprites(undefined, true)
      } finally {
        this.deferMapAttachment = false
      }
    } else {
      this.deferMapAttachment = !!this.authorityState
      try {
        this.map = (await this.world.loadMap(mapId)) as ClientMap
      } finally {
        this.deferMapAttachment = false
      }
      this.assertStartupActive()
      if (this.authorityState) {
        await this.initializeGeneratedNpcTemplates(this.authorityState)
        await this.initializeNativeItemTemplates(this.authorityState)
        await this.initializeNativeContainerTemplates(this.authorityState)
        await this.initializeNativeBloodTemplates(this.authorityState)
        this.applyInitialManagedNpcs(this.authorityState)
        await this.trackGeneratedWorldLoad(this.scene.addMap(this.map))
        this.reconcileNativeItemSprites(undefined, true)
        this.reconcileNativeContainerSprites(undefined, true)
        this.reconcileNativeBloodSprites(undefined, true)
      } else await this.scene.mapReady
    }
    this.assertStartupActive()
    const location = spawn ? new Location(spawn) : this.map.getStartLocation()
    if (!this.authority && this.map.isTileBlocked(location)) throw new Error('Converted map start tile is blocked')
    this.player = (await this.world.addPlayer(location, this.map)) as RenderedPlayer
    this.assertStartupActive()
    // Initial NPC projection precedes controlled-PC allocation. Apply that
    // single already-validated deferred row before its first sprite attaches.
    if (this.authorityState) {
      const terrain = readCritterTerrainSnapshot(
        this.authorityState.critterTerrain,
        publishedCritterTerrainIds(this.authorityState),
      )
      const playerTerrain = terrain.objects.filter(row => row.id === this.player.id)
      if (playerTerrain.length !== 1) throw new Error('Local server omitted controlled actor terrain')
      prepareCritterTerrain(
        { version: 1, objects: playerTerrain },
        this.world.entityManager,
        this.world.entityManager.entities,
        { actorIds: new Set([this.player.id]) },
      ).apply()
    }
    await this.scene.addEntity(this.player, this.map.objectGroup)
    this.assertStartupActive()
    this.scene.sortGroup(this.map.objectGroup)
    this.scene.setCameraLocation(location)
    await this.world.start()
    this.assertStartupActive()
    // Snapshot delivery can continue during scene/world awaits. Only the joined
    // PC row was deferred before allocation; validate the latest packet against
    // the live world before exposing readiness or publishing Player:Joined.
    if (this.authorityState) this.validateInitialAuthorityPlayer(this.authorityState)
    await this.prepareInitialSourcePlayerCombat()
    this.assertStartupActive()
    if (this.authorityState) this.validateInitialAuthorityPlayer(this.authorityState)
    this.ready = true
    this.activeMapEpoch = this.authorityState?.mapEpoch
    this.completePositionRendererContext(this.authorityState)
    await this.start()
    this.assertStartupActive()
    this.events.emit('Player:Joined', this.player)
    return this
  }

  private async prepareInitialSourcePlayerCombat(): Promise<void> {
    const authority = this.authority,
      player: RenderedPlayer = this.player,
      snapshot: AuthoritySnapshot = this.authorityState
    if (!authority || !snapshot?.actors.find(actor => actor.id === player.id)?.sourcePose) return
    const world: World = this.world,
      manager = world.entityManager,
      map: GameMap = this.map,
      allocation: EntityAllocationLease = manager.captureEntityAllocation(player),
      component: Visual = player.visual,
      visual: VisualClass = component.classes.current,
      sprite: Sprite = player.visual.classes.current.sprite,
      current = (): boolean =>
        !this.stopped &&
        this.authority === authority &&
        this.world === world &&
        world.entityManager === manager &&
        this.map === map &&
        this.player === player &&
        allocation.isCurrent() &&
        player.visual === component &&
        component.classes.current === visual &&
        visual.sprite === sprite &&
        this.authorityState.scriptEpoch === snapshot.scriptEpoch &&
        this.authorityState.mapEpoch === snapshot.mapEpoch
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

  assertStartupActive() {
    if (this.stopped) throw new Error('Client stopped during startup')
  }

  private async initializeGeneratedNpcTemplates(snapshot: AuthoritySnapshot): Promise<void> {
    const declaration = readGeneratedNpcSnapshot(snapshot.generatedNpcs),
      signature = JSON.stringify(declaration.templates)
    const world = this.world,
      manager = world.entityManager
    const rows = declaration.templates.map(row => {
      const matching = [...manager.entities.values()].filter(
        entity => entity.sourcePath === row.sourceId && entity.base.type === 'Npc',
      )
      if (matching.length !== 1) throw new Error('Generated NPC template has no unique local source')
      return { ...row, entity: matching[0]! }
    })
    const templates = await captureGeneratedNpcTemplates(rows)
    this.assertStartupActive()
    if (
      this.world !== world ||
      this.world.entityManager !== manager ||
      signature !== JSON.stringify(this.authorityState.generatedNpcs.templates)
    )
      throw new Error('Generated NPC template initialization was superseded')
    this.generatedNpcTemplates = templates
    this.generatedNpcTemplateSignature = signature
  }

  private async initializeNativeItemTemplates(snapshot: AuthoritySnapshot): Promise<void> {
    const declaration = readNativeItemSnapshot(snapshot.nativeItems),
      signature = nativeItemCatalogSignature(declaration.templates)
    const world = this.world,
      manager = world.entityManager
    const templates = await captureNativeItemTemplates(declaration)
    this.assertStartupActive()
    if (
      this.world !== world ||
      world.entityManager !== manager ||
      signature !== nativeItemCatalogSignature(readNativeItemSnapshot(this.authorityState.nativeItems).templates)
    ) {
      throw new Error('Native item template initialization was superseded')
    }
    this.nativeItemTemplates = templates
    this.nativeItemTemplateSignature = signature
  }

  private async initializeNativeContainerTemplates(snapshot: AuthoritySnapshot): Promise<void> {
    const declaration = readNativeContainerSnapshot(snapshot.nativeContainers),
      signature = nativeContainerCatalogSignature(declaration.templates)
    const world = this.world,
      manager = world.entityManager
    const templates = await captureNativeContainerTemplates(declaration)
    this.assertStartupActive()
    if (
      this.world !== world ||
      world.entityManager !== manager ||
      signature !==
        nativeContainerCatalogSignature(readNativeContainerSnapshot(this.authorityState.nativeContainers).templates)
    ) {
      throw new Error('Native item template initialization was superseded')
    }
    this.nativeContainerTemplates = templates
    this.nativeContainerTemplateSignature = signature
  }

  private async initializeNativeBloodTemplates(snapshot: AuthoritySnapshot): Promise<void> {
    const declaration = readNativeBloodSnapshot(snapshot.nativeBlood),
      signature = nativeBloodCatalogSignature(declaration.templates)
    const world = this.world,
      manager = world.entityManager
    const templates = await captureNativeBloodTemplates(declaration)
    this.assertStartupActive()
    if (
      this.world !== world ||
      world.entityManager !== manager ||
      signature !== nativeBloodCatalogSignature(readNativeBloodSnapshot(this.authorityState.nativeBlood).templates)
    ) {
      throw new Error('Blood template initialization was superseded')
    }
    this.nativeBloodTemplates = templates
    this.nativeBloodTemplateSignature = signature
  }

  onRuntimeError(failure: unknown) {
    rendererProfile.log('error', 'Client runtime error')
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
    // Electron's console-message bridge otherwise retains only Error.message.
    // Keep a bounded stack in local diagnostics for asynchronous startup faults.
    console.error(typeof error.stack === 'string' ? error.stack.slice(0, 16384) : error)
  }

  stop() {
    this.scriptedConversationReady = false
    this.pendingScriptedConversations?.splice(0)
    this.originalNpcLifecycles?.clear()
    this.originalCorpsePresentation?.clear()
    this.soundSchemes?.dispose()
    this.soundSchemes = undefined
    globalThis.removeEventListener?.('pointerdown', this.unlockSound)
    globalThis.removeEventListener?.('keydown', this.unlockSound)
    this.revokeItemUse('Client stopped during item Use')
    this.stopped = true
    this.ready = false
    this.preferredMovementMode = 'walk'
    this.movementModeSignature = undefined
    this.events.emit('Player:MovementModeUpdated', null)
    if (this.player) delete this.player.authoritativeSourcePose
    this.disposePositionPresentation()
    this.wallOcclusionGeneration = (this.wallOcclusionGeneration || 0) + 1
    this.scene?.wallOcclusion?.dispose()
    this.scene?.disposeRoofOcclusion?.()
    this.scene?.disposeRemotePartyAvatars?.()
    this.disposeObjectLights()
    this.disposeOriginalFloatingSpeech()
    this.disposeScriptEyeCandy()
    this.disposeSpellEyeCandy()
    this.eyeCandyRemovalPending = []
    this.disposeNativePickupTargets()
    if (this.scene) this.scene.wallOcclusion = null
    this.mapGeneration++
    this.mapLoading = false
    this.mapActivationPending = false
    this.pendingMapSnapshot = undefined
    this.travelRequest = undefined
    this.travelState = null
    if (this.mapPresentationQueue) this.mapPresentationQueue.length = 0
    this.scriptMessage = null
    this.closeNewspaper()
    this.clearWrittenAssets()
    this.companionSession?.dispose()
    this.companionState = null
    this.combatSession?.dispose()
    this.creationSession?.dispose()
    this.creationState = null
    this.combatState = null
    this.resourceState = null
    this.events.emit('Player:ResourcesUpdated', null)
    for (const entity of this.combatEntities?.values() || []) delete entity.combatLife
    this.combatEntities = new Map()
    this.combatPoseStarts?.clear()
    this.combatProjection = undefined
    this.combatMapId = undefined
    this.disposeClientScripts()
    this.scriptObjects?.clear()
    this.retireGeneratedNpcReplicas()
    this.retireNativeItemReplicas()
    this.retireNativeContainerReplicas()
    this.retireNativeBloodReplicas()
    this.retireFailedWorldProjections()
    this.scriptSpriteLoads?.clear()
    this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
    for (const entity of this.npcEntities?.values() || [])
      if (!this.generatedNpcRoster?.has(entity.sourcePath)) delete entity.authoritativeNpc
    this.npcPoses?.clear()
    this.npcEntities = new Map()
    this.npcDirections?.clear()
    this.npcSpriteLoads?.clear()
    this.managedNpcRoster = undefined
    this.generatedNpcRoster = undefined
    this.generatedNpcTemplates = undefined
    this.generatedNpcTemplateSignature = undefined
    this.nativeItemRoster = undefined
    this.nativeItemTemplates = undefined
    this.nativeItemTemplateSignature = undefined
    this.nativeItemVisualEpoch = (this.nativeItemVisualEpoch || 0) + 1
    this.nativeItemSpriteLoads?.clear()
    this.nativeContainerRoster = undefined
    this.nativeContainerTemplates = undefined
    this.nativeContainerTemplateSignature = undefined
    this.nativeContainerVisualEpoch = (this.nativeContainerVisualEpoch || 0) + 1
    this.nativeContainerSpriteLoads?.clear()
    this.nativeBloodRoster = undefined
    this.nativeBloodTemplates = undefined
    this.nativeBloodTemplateSignature = undefined
    this.nativeBloodVisualEpoch = (this.nativeBloodVisualEpoch || 0) + 1
    this.nativeBloodSpriteLoads?.clear()
    this.failedWorldProjections?.clear()
    this.itemLifecycleRoster = undefined
    this.legacyGroundRoster = undefined
    this.events.emit('Player:ScriptMessage', null)
    this.conversationSession?.invalidate()
    this.merchantSession?.dispose()
    this.schematicSession?.dispose()
    this.schematicSession = undefined
    this.schematicState = null
    this.characterSession?.dispose()
    this.townmapSession?.dispose()
    this.townmapSession = undefined
    this.townmapState = null
    this.events.emit('Player:TownmapUpdated', null)
    this.examineSession?.dispose()
    this.examineSession = undefined
    this.examineState = null
    this.conversationRequest = null
    this.journalRequest = null
    this.conversationState = null
    this.journalState = null
    this.characterState = null
    this.characterRequest = null
    if (['container', 'corpse'].includes(this.interactionState?.kind || '')) this.interactionState = null
    this.inventoryEpoch = (this.inventoryEpoch || 0) + 1
    this.inventoryState = null
    this.inventoryRequest = null
    this.inventoryInvalidation = undefined
    this.inventoryMovementRetry = undefined
    this.authorityMovementRequestId = undefined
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
    for (const sprite of new Set(Object.values(visual?.classes || {}).map(value => value.sprite)))
      if (sprite) {
        sprite.iso.visible = false
        sprite.iso.renderable = false
        sprite.iso.eventMode = 'none'
        sprite.iso.removeFromParent()
      }
  }

  private destroyRetiredVisual(visual: Entity['visual']): void {
    for (const sprite of new Set(Object.values(visual?.classes || {}).map(value => value.sprite)))
      if (sprite) {
        sprite.iso.removeFromParent()
        // Atlas textures and their sources are shared with other live instances.
        // Only this retired display object and its owned children are released.
        if (!sprite.iso.destroyed) sprite.iso.destroy({ children: true })
      }
  }

  private retireGeneratedNpcReplicas(): void {
    const roster = this.generatedNpcRoster,
      manager = this.world?.entityManager
    if (!roster?.size || !manager) return
    const pending = [
      ...(this.generatedNpcLoads || []),
      ...(this.npcSpriteLoads?.values() || []),
      ...(this.scriptSpriteLoads?.values() || []),
    ]
    const retained = [...roster.values()]
    for (const { entity, visual } of retained) {
      entity.scriptOff = true
      this.hideGeneratedNpcVisual(visual)
      this.guiManager?.setEntityVisibility?.(entity, false)
    }
    // An atlas loader can still hold its original pooled Visual. Retire that
    // request before returning the components, then detach any late sprite.
    const task = Promise.allSettled(pending).then(() => {
      for (const { entity, base, visual, location } of retained) {
        this.hideGeneratedNpcVisual(visual)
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
        this.destroyRetiredVisual(visual)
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
    task.then(
      () => this.generatedNpcLoads.delete(task),
      () => this.generatedNpcLoads.delete(task),
    )
    return task
  }

  private retireNativeItemReplicas(): void {
    const manager = this.world?.entityManager
    const retained = new Map<Entity, import('./ClientNativeItems').NativeItemIdentity>()
    for (const roster of [this.nativeItemRoster]) {
      for (const identity of roster?.values() || []) retained.set(identity.entity, identity)
    }
    if (!manager || !retained.size) return
    const pending = [
      ...(this.nativeItemLoads || []),
      ...(this.nativeItemSpriteLoads?.values() || []),
      ...(this.generatedNpcLoads || []),
    ]
    for (const { entity, base, visual, runtimeId } of retained.values()) {
      if (manager.entities.get(runtimeId) !== entity || entity.base !== base || entity.visual !== visual) continue
      entity.scriptOff = true
      this.hideGeneratedNpcVisual(visual)
      this.guiManager?.setEntityVisibility?.(entity, false)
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
        this.hideGeneratedNpcVisual(visual)
        if (!owned) continue
        const tile = entity.map?.getTile(base.location.x, base.location.y),
          sector = entity.map?.getSectorFromLocation(base.location)
        const bucket = tile
          ? (tile as unknown as Record<string, Record<string, Entity> | undefined>)[base.type]
          : undefined
        if (bucket && Object.hasOwn(bucket, runtimeId) && bucket[runtimeId] === entity)
          Reflect.deleteProperty(bucket, runtimeId)
        if (sector?.entities.get(runtimeId) === entity) sector.entities.delete(runtimeId)
        this.destroyRetiredVisual(visual)
        manager.removeEntity(entity)
      }
    })
    this.nativeItemTeardown = Promise.all([this.nativeItemTeardown, task]).then(() => {})
    // Existing desktop shutdown already awaits this world-retirement promise.
    this.generatedNpcTeardown = Promise.all([this.generatedNpcTeardown, this.nativeItemTeardown]).then(() => {})
    this.nativeItemTeardown.catch(error => console.error(error))
    this.generatedNpcTeardown.catch(error => console.error(error))
  }

  private trackNativeItemLoad<T>(task: Promise<T>): Promise<T> {
    this.nativeItemLoads ||= new Set()
    this.nativeItemLoads.add(task)
    task.then(
      () => this.nativeItemLoads.delete(task),
      () => this.nativeItemLoads.delete(task),
    )
    return task
  }

  private retireNativeContainerReplicas(): void {
    const manager = this.world?.entityManager
    const retained = new Map<Entity, import('./ClientNativeContainers').NativeContainerIdentity>()
    for (const roster of [this.nativeContainerRoster]) {
      for (const identity of roster?.values() || []) retained.set(identity.entity, identity)
    }
    if (!manager || !retained.size) return
    const pending = [
      ...(this.nativeContainerLoads || []),
      ...(this.nativeContainerSpriteLoads?.values() || []),
      ...(this.generatedNpcLoads || []),
    ]
    for (const { entity, base, visual, runtimeId } of retained.values()) {
      if (manager.entities.get(runtimeId) !== entity || entity.base !== base || entity.visual !== visual) continue
      entity.scriptOff = true
      this.hideGeneratedNpcVisual(visual)
      this.guiManager?.setEntityVisibility?.(entity, false)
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
        this.hideGeneratedNpcVisual(visual)
        const tile = entity.map?.getTile(base.location.x, base.location.y),
          sector = entity.map?.getSectorFromLocation(base.location)
        const bucket = tile
          ? (tile as unknown as Record<string, Record<string, Entity> | undefined>)[base.type]
          : undefined
        if (bucket && Object.hasOwn(bucket, runtimeId) && bucket[runtimeId] === entity)
          Reflect.deleteProperty(bucket, runtimeId)
        if (sector?.entities.get(runtimeId) === entity) sector.entities.delete(runtimeId)
        this.destroyRetiredVisual(visual)
        manager.removeEntity(entity)
      }
    })
    this.nativeContainerTeardown = Promise.all([this.nativeContainerTeardown, task]).then(() => {})
    // Existing desktop shutdown already awaits this world-retirement promise.
    this.generatedNpcTeardown = Promise.all([this.generatedNpcTeardown, this.nativeContainerTeardown]).then(() => {})
    this.nativeContainerTeardown.catch(error => console.error(error))
    this.generatedNpcTeardown.catch(error => console.error(error))
  }

  private trackNativeContainerLoad<T>(task: Promise<T>): Promise<T> {
    this.nativeContainerLoads ||= new Set()
    this.nativeContainerLoads.add(task)
    task.then(
      () => this.nativeContainerLoads.delete(task),
      () => this.nativeContainerLoads.delete(task),
    )
    return task
  }

  private retireNativeBloodReplicas(): void {
    const manager = this.world?.entityManager
    const retained = new Map<Entity, import('./ClientNativeBlood').NativeBloodIdentity>()
    for (const roster of [this.nativeBloodRoster]) {
      for (const identity of roster?.values() || []) retained.set(identity.entity, identity)
    }
    if (!manager || !retained.size) return
    const pending = [
      ...(this.nativeBloodLoads || []),
      ...(this.nativeBloodSpriteLoads?.values() || []),
      ...(this.generatedNpcLoads || []),
    ]
    for (const { entity, base, visual, runtimeId } of retained.values()) {
      if (manager.entities.get(runtimeId) !== entity || entity.base !== base || entity.visual !== visual) continue
      entity.scriptOff = true
      this.hideGeneratedNpcVisual(visual)
      this.guiManager?.setEntityVisibility?.(entity, false)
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
        this.hideGeneratedNpcVisual(visual)
        const tile = entity.map?.getTile(base.location.x, base.location.y),
          sector = entity.map?.getSectorFromLocation(base.location)
        const bucket = tile
          ? (tile as unknown as Record<string, Record<string, Entity> | undefined>)[base.type]
          : undefined
        if (bucket && Object.hasOwn(bucket, runtimeId) && bucket[runtimeId] === entity)
          Reflect.deleteProperty(bucket, runtimeId)
        if (sector?.entities.get(runtimeId) === entity) sector.entities.delete(runtimeId)
        this.destroyRetiredVisual(visual)
        manager.removeEntity(entity)
      }
    })
    this.nativeBloodTeardown = Promise.all([this.nativeBloodTeardown, task]).then(() => {})
    // Existing desktop shutdown already awaits this world-retirement promise.
    this.generatedNpcTeardown = Promise.all([this.generatedNpcTeardown, this.nativeBloodTeardown]).then(() => {})
    this.nativeBloodTeardown.catch(error => console.error(error))
    this.generatedNpcTeardown.catch(error => console.error(error))
  }

  private trackNativeBloodLoad<T>(task: Promise<T>): Promise<T> {
    this.nativeBloodLoads ||= new Set()
    this.nativeBloodLoads.add(task)
    task.then(
      () => this.nativeBloodLoads.delete(task),
      () => this.nativeBloodLoads.delete(task),
    )
    return task
  }

  /** Terminal cleanup of exact unpublished handles. Guard failure forbids
   * rewinding shared collections, but does not hand those owned allocations
   * to a newer world. Their opaque Manager capability proves pool ownership. */
  private retireFailedWorldProjections(): void {
    const candidates = [...(this.failedWorldProjections || [])]
    if (!candidates.length) return
    const pending = [
      ...(this.generatedNpcLoads || []),
      ...(this.nativeItemLoads || []),
      ...(this.nativeContainerLoads || []),
      ...(this.nativeBloodLoads || []),
      ...(this.npcSpriteLoads?.values() || []),
      ...(this.scriptSpriteLoads?.values() || []),
      ...(this.nativeItemSpriteLoads?.values() || []),
      ...(this.nativeContainerSpriteLoads?.values() || []),
      ...(this.nativeBloodSpriteLoads?.values() || []),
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
          this.hideGeneratedNpcVisual(visual)
          this.guiManager?.setEntityVisibility?.(entity, false)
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
        for (const types of candidate.blood.typeBuckets.values())
          for (const bucket of types.values()) buckets.add(bucket)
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
          this.hideGeneratedNpcVisual(entity.visual)
          this.destroyRetiredVisual(entity.visual)
        }
        retirement.retire()
      }
    })
    this.nativeItemTeardown = Promise.all([this.nativeItemTeardown, task]).then(() => {})
    this.nativeContainerTeardown = Promise.all([this.nativeContainerTeardown, task]).then(() => {})
    this.nativeBloodTeardown = Promise.all([this.nativeBloodTeardown, task]).then(() => {})
    this.generatedNpcTeardown = Promise.all([this.generatedNpcTeardown, this.nativeItemTeardown]).then(() => {})
    this.nativeItemTeardown.catch(error => console.error(error))
    this.nativeContainerTeardown.catch(error => console.error(error))
    this.nativeBloodTeardown.catch(error => console.error(error))
    this.generatedNpcTeardown.catch(error => console.error(error))
  }

  getDevelopmentState() {
    const map = this.map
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
    const center = this.scene?.renderer?.viewport?.center
    const interaction = this.interactionState
      ? {
          ...this.interactionState,
          ...(this.interactionState.items ? { items: this.interactionState.items.map(item => ({ ...item })) } : {}),
        }
      : null
    return {
      ready: this.ready,
      running: this.ready && !this.scene.stopped,
      frameCount: this.scene ? this.scene.frameCount : 0,
      error: this.runtimeError || (this.scene && this.scene.error),
      map: map ? { id: map.id, width: map.width, height: map.height } : null,
      sectors: sectors.length,
      tiles,
      renderedTiles,
      entities: this.world ? this.world.entityManager.entities.size : 0,
      prototypes: this.world ? this.world.entityManager.prototypes.size : 0,
      renderedEntities,
      duplicateSourceIds,
      roofs,
      roofRows,
      renderedRoofs,
      visibleRoofs,
      lights,
      lighting: this.scene?.lightLayer?.diagnostics || null,
      lightingAvailable: !!map?.lighting,
      authority: this.authority
        ? {
            mode: 'local-server',
            protocolVersion: AUTHORITY_PROTOCOL_VERSION,
            connected: !!this.authority.socket?.connected,
            serverPid: (this.options.authoritySession as AuthoritySession | undefined)?.pid || null,
            revision: this.authorityState?.revision ?? null,
            mutationRevision: this.authorityState?.mutationRevision ?? null,
            mapEpoch: this.authorityState?.mapEpoch ?? null,
            serverTime: this.authorityState?.serverTime ?? null,
            doors: this.authorityState?.doors || [],
            containers: this.authorityState?.containers || [],
            groundItems: this.authorityState?.groundItems || [],
            nativePickupTargets: this.nativePickupTargets?.rows() ?? [],
            conversationTargets: this.authorityState?.conversationTargets || [],
            npcs: this.authorityState?.npcs || [],
            generatedNpcs: this.authorityState?.generatedNpcs || { version: 1, templates: [], objects: [] },
            nativeItems: this.authorityState?.nativeItems || { version: 1, templates: [], objects: [] },
            nativeContainers: this.authorityState?.nativeContainers || { version: 1, templates: [], objects: [] },
            nativeBlood: readNativeBloodSnapshot(this.authorityState?.nativeBlood),
            checkpoint: this.getCheckpointDevelopmentState(),
            pause: this.getPauseDevelopmentState(),
            actor: this.authorityState?.actors.find(actor => actor.id === this.player?.id) || null,
          }
        : null,
      interaction,
      scriptMessage: this.scriptMessage ? { ...this.scriptMessage } : null,
      clientScriptState: this.scriptRuntime?.snapshot() || {},
      companions: this.companionState
        ? {
            ...this.companionState,
            companions: this.companionState.companions.map(row => ({
              ...row,
              actions: row.actions.map(action => ({ ...action })),
            })),
          }
        : null,
      scriptObjects: [...(this.scriptObjects || [])].map(([id, off]) => ({ id, off })),
      npcs: [...(this.npcEntities?.entries() || [])].map(([id, entity]) => {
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
          corpse: this.npcPoses.get(id)?.sourceLifecycle?.corpseApplied ?? false,
        }
      }),
      ground: this.groundState ? { ...this.groundState } : null,
      conversation: this.conversationState
        ? { ...this.conversationState, options: this.conversationState.options?.map(option => ({ ...option })) }
        : null,
      journal: this.journalState
        ? { ...this.journalState, entries: this.journalState.entries?.map(entry => ({ ...entry })) }
        : null,
      townmap: this.townmapState ? structuredClone(this.townmapState) : null,
      character: this.characterState
        ? {
            ...this.characterState,
            ...('disciplines' in this.characterState && this.characterState.disciplines
              ? {
                  disciplines: {
                    ...this.characterState.disciplines,
                    rows: this.characterState.disciplines.rows.map(row => ({ ...row })),
                  },
                }
              : {}),
            ...('attributes' in this.characterState
              ? { attributes: this.characterState.attributes.map(row => ({ ...row })) }
              : {}),
            ...('skills' in this.characterState && this.characterState.skills
              ? {
                  skills: {
                    ...this.characterState.skills,
                    rows: this.characterState.skills.rows.map(row => ({ ...row })),
                    ...(this.characterState.skills.basicTraining
                      ? {
                          basicTraining: {
                            ...this.characterState.skills.basicTraining,
                            tiers: [...this.characterState.skills.basicTraining.tiers],
                          },
                        }
                      : {}),
                  },
                }
              : {}),
            ...('derived' in this.characterState ? { derived: { ...this.characterState.derived } } : {}),
          }
        : null,
      inventory: this.inventoryState
        ? {
            ...this.inventoryState,
            ...(this.inventoryState.carrying ? { carrying: { ...this.inventoryState.carrying } } : {}),
            ...(this.inventoryState.equipment ? { equipment: structuredClone(this.inventoryState.equipment) } : {}),
            ...(this.inventoryState.expertise
              ? { expertise: { ...this.inventoryState.expertise, values: [...this.inventoryState.expertise.values] } }
              : {}),
            ...(this.inventoryState.nativeCombatMode
              ? { nativeCombatMode: { ...this.inventoryState.nativeCombatMode } }
              : {}),
            items: this.inventoryState.items?.map(item => ({ ...item })),
          }
        : null,
      equipment: this.inventoryState?.equipment ? structuredClone(this.inventoryState.equipment) : null,
      creation: this.creationState ? structuredClone(this.creationState) : null,
      combat: this.combatState ? structuredClone(this.combatState) : null,
      resources: this.resourceState ? structuredClone(this.resourceState) : null,
      combatPublic: this.combatProjection ? structuredClone(this.combatProjection) : null,
      travel: this.travelState ? structuredClone(this.travelState) : null,
      maps: this.world ? [...this.world.maps.keys()] : [],
      pause: this.pauseState ? { ...this.pauseState } : null,
      player: this.player
        ? {
            id: this.player.id,
            type: this.player.base.type,
            location: Location.transformToRaw(this.player.base.location),
            spritePosition: sprite ? [sprite.iso.x, sprite.iso.y] : null,
            rendered: !!(sprite && sprite.iso.parent),
            moving:
              !!this.movement || isActorMoving(this.authorityState?.actors.find(actor => actor.id === this.player?.id)),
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

  /** Session preference for subsequent Move requests; it never chooses a pose. */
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

  private publishMovementModeState(): void {
    const state = this.movementModeState,
      signature = JSON.stringify(state)
    if (signature === this.movementModeSignature) return
    this.movementModeSignature = signature
    this.events.emit('Player:MovementModeUpdated', state)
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
      sprite.stage = String(
        Location.velocityToDirection(Location.calculateVelocity(movement.path[last - 1], movement.path[last])),
      )
      sprite.setPosition(this.player.base.location.x * 40, this.player.base.location.y * 40)
      this.movement = null
      const visual = this.player.visual.classes.current
      visual.animation = 'Stand'
      sprite.change(visual).then(
        () => movement.resolve({ path: movement.path.map((p: Location) => Location.transformToRaw(p)) }),
        error => {
          movement.reject(error)
          this.onRuntimeError(error)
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

  private async ensureStreamedMoveDestination(rawDest: number[]): Promise<void> {
    if (!Array.isArray(rawDest) || rawDest.length !== 2) return
    const [tx, ty] = rawDest
    if (typeof tx !== 'number' || typeof ty !== 'number' || !Number.isFinite(tx) || !Number.isFinite(ty)) return
    const streamMap = this.map as unknown as {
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
          if (this.scene && typeof this.scene.addMap === 'function') {
            await this.scene.addMap(this.map).catch(() => {})
          }
          const authAny = this.authority as unknown as {
            command?: (actorId: string, type: string, payload: Record<string, unknown>) => Promise<unknown>
          }
          if (typeof authAny?.command === 'function' && this.player?.id) {
            await authAny.command(this.player.id, 'stream-sector', { x: destLoc.x, y: destLoc.y }).catch(() => {})
          }
        }
      }
      return
    }
    if (active.some(s => s.x === destLoc.sectorX && s.y === destLoc.sectorY)) return
    const ox = Math.round(this.player?.base?.location?.x ?? destLoc.x)
    const oy = Math.round(this.player?.base?.location?.y ?? destLoc.y)
    const steps = Math.min(8, Math.max(1, Math.ceil(Math.hypot(destLoc.x - ox, destLoc.y - oy) / 48)))
    for (let i = 1; i <= steps; i++) {
      const sx = Math.round(ox + ((destLoc.x - ox) * i) / steps)
      const sy = Math.round(oy + ((destLoc.y - oy) * i) / steps)
      await streamMap.streamToLocation(new Location([sx, sy])).catch(() => {})
      if (this.scene && typeof this.scene.addMap === 'function') {
        await this.scene.addMap(this.map).catch(() => {})
      }
    }
    const authAny = this.authority as unknown as {
      command?: (actorId: string, type: string, payload: Record<string, unknown>) => Promise<unknown>
    }
    if (typeof authAny?.command === 'function' && this.player?.id) {
      await authAny.command(this.player.id, 'stream-sector', { x: destLoc.x, y: destLoc.y }).catch(() => {})
    }
  }

  async moveAuthoritativePlayer(destination: Location | number[]): Promise<MovementCompletion> {
    this.assertAuthorityCommandReady()
    this.invalidateConversation()
    this.clearContainerInspection()
    this.preparingMovement = true
    const rawDest = Location.transformToRaw(destination)
    await this.ensureStreamedMoveDestination(rawDest)
    const mapEpoch = this.activeMapEpoch,
      movementRequestId = this.authority.nextId,
      runRequested = this.movementModeState.modes ? this.preferredMovementMode === 'run' : undefined
    this.authorityMovementRequestId = movementRequestId
    try {
      this.combatSession?.invalidateForMovement()
      const result =
        runRequested === undefined
          ? await this.authority.move(this.player.id, rawDest)
          : await this.authority.move(this.player.id, rawDest, runRequested)
      if (!this.ready || this.stopped) throw new Error('Client stopped during movement request')
      if (mapEpoch !== this.authorityState?.mapEpoch) {
        await this.mapVisualReady
        const completed = this.authorityState.actors.find(row => row.id === this.player.id)?.lastCommand
        if (this.stopped || completed?.id !== result.id || completed.status !== 'completed')
          throw Object.assign(new Error('Movement response belongs to a departed map'), { code: 'STALE_MAP' })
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
    } finally {
      this.preparingMovement = false
      this.finishInventoryMovementRequest(movementRequestId)
    }
  }

  async retargetAuthoritativePlayerMove(destination: Location | number[]): Promise<MovementCompletion | null> {
    if (!this.authority) return this.movePlayerTo(destination)
    if (this.preparingMovement) return null
    const movingActor = this.authorityState?.actors.find(actor => actor.id === this.player?.id)
    if (!this.movement && !isActorMoving(movingActor)) return this.moveAuthoritativePlayer(destination)
    this.assertAuthorityCommandReady({ allowMovementRetarget: true })
    this.invalidateConversation()
    this.clearContainerInspection()
    const superseded = this.movement
    this.preparingMovement = true
    const rawDest = Location.transformToRaw(destination)
    await this.ensureStreamedMoveDestination(rawDest)
    const mapEpoch = this.activeMapEpoch,
      movementRequestId = this.authority.nextId,
      runRequested = this.movementModeState.modes ? this.preferredMovementMode === 'run' : undefined
    this.authorityMovementRequestId = movementRequestId
    try {
      this.combatSession?.invalidateForMovement()
      const result =
        runRequested === undefined
          ? await this.authority.move(this.player.id, rawDest)
          : await this.authority.move(this.player.id, rawDest, runRequested)
      if (!this.ready || this.stopped) throw new Error('Client stopped during movement request')
      if (superseded && this.movement === superseded) {
        this.movement = null
        superseded.resolve({ path: superseded.path as [number, number][], commandId: superseded.commandId })
      }
      if (mapEpoch !== this.authorityState?.mapEpoch) {
        await this.mapVisualReady
        return { commandId: result.id, path: result.path }
      }
      this.authorityLastPath = result.path
      if (result.status === 'completed') {
        await this.authorityVisualReady
        return { path: result.path, commandId: result.id }
      }
      return await new Promise<MovementCompletion>((resolve, reject) => {
        this.movement = { commandId: result.id, path: result.path, resolve, reject }
        this.applyAuthoritySnapshot(this.authority.snapshot!)
      })
    } finally {
      this.preparingMovement = false
      this.finishInventoryMovementRequest(movementRequestId)
    }
  }

  getInteractionTarget(targetId: string): InteractionTarget | undefined {
    const corpse = this.authorityState?.containers?.find(target => target.id === targetId && target.kind === 'corpse')
    if (
      this.scriptObjects?.get(targetId) === true ||
      (corpse
        ? !this.originalNpcLifecycles?.corpseLootTarget(targetId)
        : this.originalNpcLifecycles?.unavailableTarget(targetId))
    )
      return undefined
    const nativeItem = this.nativeItemRoster?.get(targetId),
      nativePickup = this.nativePickupTargets?.target(targetId)
    const manager = this.world?.entityManager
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
        (this.authorityState?.nativePickupTargets?.some(target => target.id === targetId) && !nativePickup))
    )
      return undefined
    const identity = nativeItem || this.itemLifecycleRoster?.get(targetId) || this.legacyGroundRoster?.get(targetId)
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
      this.authorityState?.doors?.find(target => target.id === targetId) ||
      this.authorityState?.containers?.find(target => target.id === targetId) ||
      this.authorityState?.groundItems?.find(target => target.id === targetId) ||
      nativePickup ||
      this.authorityState?.conversationTargets?.find(target => target.id === targetId) ||
      this.authorityState?.scriptTargets?.find(target => target.id === targetId)
    )
  }

  getConversationSession() {
    if (!this.conversationSession) this.conversationSession = new ConversationSession(this)
    return this.conversationSession
  }

  private receiveScriptedConversation(event: ScriptedConversationEvent): void {
    if (this.stopped) return
    if (this.pendingScriptedConversations.length >= 4) throw new Error('Too many pending scripted dialogue pages')
    this.pendingScriptedConversations.push(event)
    this.flushScriptedConversations()
  }
  private flushScriptedConversations(): void {
    if (
      this.stopped ||
      !this.scriptedConversationReady ||
      !this.ready ||
      !this.player ||
      this.mapLoading ||
      this.mapActivationPending ||
      !this.authorityState
    )
      return
    const snapshot = this.authorityState
    for (const event of this.pendingScriptedConversations.splice(0)) {
      if (
        event.actorId !== this.player.id ||
        event.mapId !== snapshot.mapId ||
        event.mapEpoch !== snapshot.mapEpoch ||
        event.scriptEpoch !== snapshot.scriptEpoch ||
        event.revision < snapshot.mutationRevision
      )
        continue
      if (event.revision > snapshot.revision) throw new Error('Scripted dialogue arrived before its renderer snapshot')
      this.getConversationSession().receiveScripted(event.result, event.revision)
    }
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

  private async conversationWithCompanions(action: Promise<ConversationState | null>) {
    const page = await action
    // The dialogue command is complete. Recruitment may need a private view,
    // but its optional read cannot retain the command lock or reject/retry an
    // already committed reply/Close, including a synchronous fetch-start fault.
    if (!this.stopped && this.ready) {
      try {
        void this.getCompanionSession()
          .fetch()
          .catch(() => undefined)
      } catch {
        /* best-effort projection only */
      }
    }
    return page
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
  captureExamineTarget(targetId: string): (() => boolean) | null {
    if (!this.examineReadReady() || !this.map) return null
    const manager = this.world.entityManager,
      map = this.map,
      isPlayer = targetId === this.player.id
    const matches = isPlayer
      ? [this.player]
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
        this.map === map &&
        object.map === map &&
        object.sourcePath === sourcePath &&
        (!isPlayer || object === this.player) &&
        !object.base.flags.hasAny(['Destroyed', 'DontDraw', 'Inventory']) &&
        !(object.scriptOff ?? object.base.flags.has('Off')) &&
        (!(object.item || object.authoritativeItem) || object.ground === true)
      )
    }
    return current() ? current : null
  }
  /** A private knowledge read never interrupts movement or requires a combat
   * action. World activation, character creation and checkpoints still bind it. */
  townmapReadReady(): boolean {
    return !!(
      this.authority &&
      this.ready &&
      !this.stopped &&
      this.player &&
      this.authorityState &&
      !this.authorityState.creationRequired &&
      !this.creationSession?.busy &&
      !this.mapLoading &&
      !this.mapActivationPending &&
      !this.checkpointRequest &&
      !this.checkpointPending &&
      !this.authorityState.checkpoint?.busy
    )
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

  private getCreationSession(): CreationSession {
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
    if (this.authorityState.creationRequired) return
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
  captureSchematicContext(): () => boolean {
    const world = this.world,
      player = this.player,
      map = this.map,
      generation = this.mapGeneration,
      lease = world.entityManager.captureEntityAllocation(player)
    return () =>
      !this.stopped &&
      this.ready &&
      !this.mapLoading &&
      !this.mapActivationPending &&
      this.world === world &&
      this.player === player &&
      this.map === map &&
      this.mapGeneration === generation &&
      lease.isCurrent()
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
  private getCompanionSession(): CompanionSession {
    return (this.companionSession ||= new CompanionSession(this))
  }
  refreshCompanions() {
    return this.getCompanionSession().refresh()
  }
  orderCompanion(targetId: string, order: CompanionOrder) {
    return this.getCompanionSession().order(targetId, order)
  }
  private getCombatSession(): CombatSession {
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

  private publishTravel(status: TravelState['status'] = 'ready', message?: string): void {
    const snapshot = this.authorityState
    if (this.stopped || !snapshot?.travel || snapshot.mapEpoch === undefined) return
    this.travelState = {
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
    this.events.emit('World:TravelUpdated', this.travelState)
  }

  async travelToExit(targetId: string): Promise<{ commandId: number; mapId: string; mapEpoch: number }> {
    this.assertAuthorityCommandReady()
    if (!this.authorityState.travel?.targets.some(target => target.id === targetId))
      throw Object.assign(new Error('Choose an advertised exit'), { code: 'UNKNOWN_EXIT' })
    const request = { commandId: this.authority.nextId },
      revision = this.authorityState.revision
    this.travelRequest = request
    this.invalidateConversation()
    this.clearContainerInspection()
    this.publishTravel('pending')
    try {
      const accepted = await this.authority.travel(this.player.id, targetId, revision)
      if (this.stopped || this.travelRequest !== request || !['accepted', 'completed'].includes(accepted.status))
        throw new Error('Travel request was superseded')
      const deadline = performance.now() + 30000
      while (!this.stopped && this.travelRequest === request) {
        await this.mapVisualReady
        const command = this.authorityState.actors.find(actor => actor.id === this.player.id)?.lastCommand
        if (command?.id === accepted.id && command.type === 'travel') {
          if (command.status === 'interrupted')
            throw Object.assign(new Error(command.message || 'Travel was interrupted'), { code: command.code })
          if (command.status === 'completed')
            return { commandId: accepted.id, mapId: this.map.id, mapEpoch: this.authorityState.mapEpoch! }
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
    if (this.pendingMapSnapshot) this.preparePositionMapChange(this.pendingMapSnapshot)
    this.mapActivationPending = true
    const generation = ++this.mapGeneration
    this.mapVisualReady = (async () => {
      while (this.pendingMapSnapshot) {
        const requested = this.pendingMapSnapshot
        try {
          this.preparePositionMapChange(requested)
          this.positionStageReady = false
          if (requested.positionPresentation) {
            const prepared = this.prepareAuthorityNpcProjection(requested)
            this.commitAuthorityWorldProjection(prepared)
            this.authorityState = requested
            this.authorityReceivedAt = performance.now()
          }
          this.mapLoading = true
          this.resetMapProjections()
          this.reconcileNativeItemSprites()
          this.reconcileNativeContainerSprites()
          this.reconcileNativeBloodSprites()
          this.publishTravel('loading')
          this.disposeObjectLights()
          this.disposeScriptEyeCandy(false)
          this.disposeSpellEyeCandy(false)
          this.scene.retireMap(this.map, this.player)
          const actor = requested.actors.find(row => row.id === this.player.id)
          if (
            !actor ||
            !Array.isArray(actor.location) ||
            actor.location.length !== 2 ||
            !actor.location.every(Number.isSafeInteger)
          )
            throw new Error('Invalid map landing actor')
          this.deferMapAttachment = true
          let map: ClientMap
          const mapLoad = rendererProfile.startElapsed()
          try {
            map = (await this.world.loadMap(requested.mapId, new Location(actor.location))) as ClientMap
          } finally {
            rendererProfile.endElapsed(mapLoad, 'travel', 'Load map')
            this.deferMapAttachment = false
          }
          if (this.stopped || generation !== this.mapGeneration) return
          if (
            this.pendingMapSnapshot.mapEpoch !== requested.mapEpoch ||
            this.pendingMapSnapshot.mapId !== requested.mapId ||
            (requested.positionPresentation &&
              this.pendingMapSnapshot.positionPresentation?.positionEpoch !==
                requested.positionPresentation.positionEpoch)
          )
            continue
          this.map = map
          this.activeMapEpoch = requested.mapEpoch
          this.world.placeEntity(this.player, map, new Location(actor.location))
          const mapActivation = rendererProfile.startElapsed()
          try {
            await this.trackGeneratedWorldLoad(this.scene.addMap(map))
          } finally {
            rendererProfile.endElapsed(mapActivation, 'travel', 'Activate map')
          }
          if (this.stopped || generation !== this.mapGeneration) return
          this.reconcileManagedNpcSprites()
          this.reconcileItemLifecycleSprites()
          this.reconcileNativeItemSprites(undefined, true)
          this.reconcileNativeContainerSprites(undefined, true)
          this.reconcileNativeBloodSprites(undefined, true)
          await this.scene.addEntity(this.player, map.objectGroup)
          if (this.stopped || generation !== this.mapGeneration) return
          const latest = this.pendingMapSnapshot
          if (
            latest.mapEpoch !== requested.mapEpoch ||
            latest.mapId !== requested.mapId ||
            (requested.positionPresentation &&
              latest.positionPresentation?.positionEpoch !== requested.positionPresentation.positionEpoch)
          )
            continue
          this.positionTransitionFinishing = !!requested.positionPresentation
          this.pendingMapSnapshot = undefined
          this.mapLoading = false
          this.applyCurrentAuthoritySnapshot(latest)
          await Promise.all([
            this.authorityVisualReady,
            this.groundVisualReady,
            this.npcVisualReady,
            this.scriptVisualReady,
            this.nativeItemVisualReady,
            this.nativeContainerVisualReady,
            this.nativeBloodVisualReady,
            this.objectLightVisualReady,
          ])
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
            try {
              await this.getCombatSession().fetch()
            } catch (error) {
              // A final approach snapshot can retire this private read while the
              // destination map settles. CombatSession refreshes the current view.
              if (!isRecord(error) || error.code !== 'COMBAT_SUPERSEDED') throw error
            }
          }
          if (this.stopped || generation !== this.mapGeneration) return
          if (requested.positionPresentation) {
            const head = this.positionMapSnapshots?.[0]
            if (
              !head ||
              head.mapId !== requested.mapId ||
              head.mapEpoch !== requested.mapEpoch ||
              head.positionPresentation?.positionEpoch !== requested.positionPresentation.positionEpoch
            ) {
              this.positionTransitionFinishing = false
              this.pendingMapSnapshot = head
              continue
            }
            if (head.revision > this.authorityState.revision) this.applyCurrentAuthoritySnapshot(head)
            this.positionStageReady = true
            this.completePositionRendererContext(head)
            this.positionMapSnapshots.shift()
            this.pendingMapSnapshot = this.positionMapSnapshots[0]
            this.positionTransitionFinishing = false
          }
        } catch (error) {
          if (this.stopped || generation !== this.mapGeneration) return
          if (
            this.pendingMapSnapshot &&
            (this.pendingMapSnapshot.mapEpoch !== requested.mapEpoch ||
              this.pendingMapSnapshot.mapId !== requested.mapId ||
              (requested.positionPresentation &&
                this.pendingMapSnapshot.positionPresentation?.positionEpoch !==
                  requested.positionPresentation.positionEpoch))
          )
            continue
          throw error
        }
      }
      this.mapActivationPending = false
      this.positionStageReady = false
      this.completePositionRendererContext(this.authorityState)
      this.publishTravel(this.travelRequest ? 'pending' : 'ready')
      for (const event of this.mapPresentationQueue.splice(0)) this.receiveScriptPresentation(event)
      this.reconcileCheckpoint()
      this.townmapSession?.resume()
      this.flushScriptedConversations()
    })().catch(error => {
      if (!this.stopped && generation === this.mapGeneration) {
        this.positionStageReady = false
        this.positionTransitionFinishing = false
        this.mapLoading = false
        this.mapActivationPending = false
        this.publishTravel('rejected', `Unable to load the authoritative map: ${errorMessage(error)}`)
        this.onRuntimeError(error)
      }
      throw error
    })
    this.mapVisualReady.catch(() => {})
  }

  private resetMapProjections(): void {
    this.originalNpcLifecycles?.clear()
    this.originalCorpsePresentation?.clear()
    this.disposeOriginalFloatingSpeech(this.authority?.snapshot ?? this.pendingMapSnapshot ?? this.authorityState)
    if (this.player) delete this.player.authoritativeSourcePose
    this.disposeNativePickupTargets()
    this.schematicSession?.reset()
    this.townmapSession?.reset()
    this.examineSession?.reset()
    this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
    this.npcPoses.clear()
    this.npcEntities = new Map()
    this.npcDirections.clear()
    this.npcSpriteLoads.clear()
    this.combatSession?.dispose()
    this.combatSession = undefined
    // The next public projection uses the previous combat epoch to restore
    // terminal body poses and removes life overlays from omitted actors.
    this.authorityCombatIdentity = ''
    this.scriptSpriteLoads.clear()
    this.scriptObjects.clear()
    this.scriptMessage = null
    this.closeNewspaper()
    this.clearWrittenAssets()
    this.companionSession?.invalidate()
    this.conversationSession?.invalidate('You changed maps. Choose a speaker in this area.')
    this.conversationSession?.resetTargets()
    this.merchantSession?.revoke('You changed maps. Talk to a merchant in this area.')
    this.characterSession?.invalidateCombatObservation()
    this.conversationRequest = null
    this.journalRequest = null
    this.characterRequest = null
    this.revokeItemUse('Item Use was superseded by a map transition', 'STALE_MAP')
    this.inventoryRequest = null
    this.transferRequest = null
    this.groundRequest = null
    this.inventoryMovementRetry = undefined
    this.authorityMovementRequestId = undefined
    this.inventoryEpoch = (this.inventoryEpoch || 0) + 1
    this.inventoryState = null
    this.groundState = null
    this.interactionState = null
    this.conversationState = null
    this.merchantState = null
    this.journalState = null
    this.characterState = null
    this.authorityLastPath = null
    if (this.movement) {
      const command = this.authorityState.actors.find(row => row.id === this.player.id)?.lastCommand
      if (
        !command ||
        command.id !== this.movement.commandId ||
        !['completed', 'interrupted'].includes(command.status)
      ) {
        this.movement.reject(
          Object.assign(new Error('Movement was superseded by a map transition'), { code: 'STALE_MAP' }),
        )
        this.movement = null
        this.preparingMovement = false
      }
    }
    this.authorityDoorSignature = ''
    this.authorityContainerSignature = ''
    this.authorityGroundSignature = ''
    this.authorityVisualSignature = undefined
    this.groundVisualReady = undefined
    this.scriptVisualReady = Promise.resolve()
    this.npcVisualReady = Promise.resolve()
    for (const name of [
      'World:InteractionsUpdated',
      'World:ContainersUpdated',
      'World:GroundItemsUpdated',
      'World:ConversationTargetsUpdated',
    ])
      this.events.emit(name, [])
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
      this.events.emit(name, null)
  }

  private refreshInspectedInventoryControls(snapshot: AuthoritySnapshot) {
    if (this.interactionState?.inspected) {
      const canTake =
        this.inventoryState?.known === true &&
        this.inventoryState.status === 'ready' &&
        isCurrentRevision(snapshot, this.interactionState.revision)
      const canPut = canTake && this.interactionState.kind !== 'corpse'
      if (this.interactionState.canTake !== canTake || this.interactionState.canPut !== canPut) {
        this.interactionState = { ...this.interactionState, canTake, canPut }
        this.events.emit('Player:InteractionUpdated', this.interactionState)
      }
    }
  }

  clearContainerInspection() {
    if (!['container', 'corpse'].includes(this.interactionState?.kind || '')) return
    this.interactionState = null
    if (!this.stopped) this.events.emit('Player:InteractionUpdated', null)
  }

  setInteractionState(
    targetId: string,
    status: string,
    message: string,
    result: ResponsePayload | null = null,
    items: PrivateItem[] | null = null,
    revision: number | null = null,
  ) {
    if (this.stopped) return
    const target = this.getInteractionTarget(targetId)
    const current =
      this.inventoryState?.known === true &&
      this.inventoryState.status === 'ready' &&
      isCurrentRevision(this.authorityState, revision)
    this.interactionState = {
      targetId,
      kind:
        target?.kind || (this.interactionState?.targetId === targetId ? this.interactionState?.kind : null) || 'door',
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
    this.events.emit('Player:InteractionUpdated', this.interactionState)
  }

  async useTarget(targetId: string, { groundAction = false, conversationAction = false } = {}) {
    let preparing = false,
      movementRequestId: number | undefined
    const mapEpoch = this.authorityState?.mapEpoch,
      scriptEpoch = this.authorityState?.scriptEpoch,
      authority = this.authority
    try {
      this.assertAuthorityCommandReady({
        allowGroundRequest: groundAction,
        allowConversationRequest: conversationAction,
      })
      if (!conversationAction) this.invalidateConversation()
      const inventoryKind = this.getInteractionTarget(targetId)?.kind,
        container = inventoryKind === 'container' || inventoryKind === 'corpse',
        corpse = inventoryKind === 'corpse'
      const context = { world: this.world, map: this.map, player: this.player }
      const assertCorpseContext = () => {
        if (
          corpse &&
          (scriptEpoch !== this.authorityState?.scriptEpoch ||
            authority !== this.authority ||
            context.world !== this.world ||
            context.map !== this.map ||
            context.player !== this.player)
        )
          throw Object.assign(new Error('Corpse inspection was superseded by a restored world or session'), {
            code: 'STALE_SCRIPT_EPOCH',
          })
      }
      const ground = this.getInteractionTarget(targetId)?.kind === 'ground'
      const conversation = this.getInteractionTarget(targetId)?.kind === 'conversation'
      const scripted = this.getInteractionTarget(targetId)?.kind === 'script'
      this.preparingMovement = true
      preparing = true
      this.setInteractionState(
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
      movementRequestId = this.authority.nextId
      this.authorityMovementRequestId = movementRequestId
      const accepted = await this.authority.use(this.player.id, targetId)
      assertCorpseContext()
      if (!this.ready || this.stopped) throw new Error('Client stopped during interaction request')
      if (mapEpoch === this.authorityState?.mapEpoch) this.authorityLastPath = accepted.path
      let completed: MovementCompletion
      if (accepted.status === 'completed') {
        await Promise.all([this.mapVisualReady, this.authorityVisualReady])
        completed = { path: accepted.path, commandId: accepted.id, result: accepted.result }
      } else {
        this.setInteractionState(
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
        completed = await new Promise<MovementCompletion>((resolve, reject) => {
          this.movement = { commandId: accepted.id, path: accepted.path, type: 'use', targetId, resolve, reject }
          // Completion can precede a delayed command acknowledgement.
          this.applyAuthoritySnapshot(this.authority.snapshot!)
        })
      }
      if (!this.ready || this.stopped) throw new Error('Client stopped during interaction completion')
      assertCorpseContext()
      if (mapEpoch !== this.authorityState?.mapEpoch) {
        await this.mapVisualReady
        return completed
      }
      if (container) {
        if (completed.result?.kind !== inventoryKind || completed.result.targetId !== targetId) {
          throw new Error('Local server supplied an invalid container interaction')
        }
        const inspection = await this.authority.inspect(this.player.id, targetId)
        assertCorpseContext()
        if (corpse && this.getInteractionTarget(targetId)?.kind !== 'corpse')
          throw Object.assign(new Error('The corpse is no longer available'), { code: 'TARGET_CHANGED' })
        if (!this.ready || this.stopped) throw new Error('Client stopped during container inspection')
        if (this.pauseRequest || this.authorityState?.pause?.paused) {
          throw Object.assign(new Error('The local game is paused'), { code: 'PAUSED' })
        }
        const result = inspection.result
        if (
          Number.isSafeInteger(inspection.revision) &&
          (inspection.revision < (this.ownershipRevision || 0) ||
            isSupersededRevision(this.authorityState, inspection.revision))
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
        this.setInteractionState(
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
      } else
        this.setInteractionState(
          targetId,
          'completed',
          completed.result?.open ? 'Door opened.' : 'Door closed.',
          completed.result,
        )
      return completed
    } catch (error) {
      if (
        mapEpoch === this.authorityState?.mapEpoch &&
        scriptEpoch === this.authorityState?.scriptEpoch &&
        authority === this.authority
      )
        this.setInteractionState(targetId, 'rejected', errorMessage(error))
      throw error
    } finally {
      if (preparing) this.preparingMovement = false
      if (movementRequestId !== undefined) this.finishInventoryMovementRequest(movementRequestId)
    }
  }

  readPrivateInventory(value: unknown, revision: number, { receiptOnly = false } = {}): InventoryState {
    if (
      !isRecord(value) ||
      value.ownerId !== this.player.sourcePath ||
      !Number.isSafeInteger(revision) ||
      (!receiptOnly &&
        (revision < (this.ownershipRevision || 0) || isSupersededRevision(this.authorityState, revision)))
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

  private captureOwnershipReceipt(request: ActionRequest): void {
    ownershipReceipts.set(request, {
      authority: this.authority,
      world: this.world,
      map: this.map,
      player: this.player,
      inventoryEpoch: this.inventoryEpoch || 0,
      mapGeneration: this.mapGeneration,
      scriptEpoch: this.authorityState.scriptEpoch,
      mapId: this.authorityState.mapId,
      mapEpoch: this.authorityState.mapEpoch,
    })
  }

  private currentOwnershipReceipt(request: ActionRequest, context: OwnershipReceiptContext): boolean {
    return (
      this.transferRequest === request &&
      !this.stopped &&
      this.ready &&
      this.authority === context.authority &&
      this.world === context.world &&
      this.map === context.map &&
      this.player === context.player &&
      (this.inventoryEpoch || 0) === context.inventoryEpoch &&
      request.epoch === context.inventoryEpoch &&
      this.mapGeneration === context.mapGeneration &&
      this.authorityState.scriptEpoch === context.scriptEpoch &&
      this.authorityState.mapId === context.mapId &&
      this.authorityState.mapEpoch === context.mapEpoch
    )
  }

  receiveInventoryInvalidated(event: AuthorityInventoryInvalidation): void {
    if (
      this.stopped ||
      !this.authorityState ||
      event.epoch !== this.authorityState.scriptEpoch ||
      event.revision > this.authorityState.revision ||
      (this.inventoryInvalidation?.epoch === event.epoch && event.revision <= this.inventoryInvalidation.revision)
    )
      return
    this.inventoryInvalidation = { ...event }
    this.ownershipRevision = Math.max(this.ownershipRevision || 0, event.revision)
    if (this.interactionState?.inspected && (this.interactionState.revision ?? -1) < event.revision)
      this.clearContainerInspection()
    const request = this.transferRequest,
      receipt = request && ownershipReceipts.get(request)
    if (
      request &&
      receipt &&
      receipt.commitRevision === event.revision &&
      this.currentOwnershipReceipt(request, receipt)
    )
      return
    // A public tombstone or a load may already have started a current read.
    // Supersede only reads from before this committed ownership change.
    if (
      (this.inventoryRequest && this.inventoryRequest.revision >= event.revision) ||
      (this.inventoryState?.status === 'ready' &&
        this.inventoryState.known &&
        (this.inventoryState.revision ?? -1) >= event.revision)
    )
      return
    if (!this.inventoryRequest && !(this.inventoryState?.status === 'ready' && this.inventoryState.known)) return
    this.invalidateInventory('An owned item changed. Refreshing inventory…')
    // Startup, checkpoint loading and map activation already fetch inventory
    // after accepting their final world state.
    if (
      this.ready &&
      this.player &&
      !this.authorityState.creationRequired &&
      !this.mapLoading &&
      !this.mapActivationPending &&
      this.checkpointRequest?.action !== 'load'
    ) {
      this.refreshInventory().catch(() => {})
    }
  }

  private finishInventoryMovementRequest(commandId: number): void {
    if (this.authorityMovementRequestId !== commandId) return
    this.authorityMovementRequestId = undefined
    const ticket = this.inventoryMovementRetry,
      actor = this.authorityState?.actors.find(row => row.id === this.player?.id),
      terminal = actor?.lastCommand
    if (
      ticket?.commandId === commandId &&
      actor?.movement?.commandId !== commandId &&
      this.movement?.commandId !== commandId &&
      !(terminal?.id === commandId && ['completed', 'interrupted'].includes(terminal.status))
    ) {
      this.inventoryMovementRetry = undefined
      if (this.currentInventoryMovementRetry(ticket) && !this.inventoryRequest)
        this.setInventoryState({
          status: 'rejected',
          known: false,
          items: [],
          message: 'Movement did not complete. Refresh inventory.',
        })
    }
    this.resumeInventoryAfterMovement()
  }

  private currentInventoryMovementRetry(ticket: InventoryMovementRetry): boolean {
    const c = ticket.context
    return (
      !this.stopped &&
      this.ready &&
      this.authority === c.authority &&
      this.world === c.world &&
      this.map === c.map &&
      this.player === c.player &&
      this.world.entityManager === ticket.manager &&
      this.player.manager === ticket.manager &&
      ticket.allocation.isCurrent() &&
      (this.inventoryEpoch || 0) === c.inventoryEpoch &&
      this.mapGeneration === c.mapGeneration &&
      this.authorityState?.scriptEpoch === c.scriptEpoch &&
      this.authorityState.mapId === c.mapId &&
      this.authorityState.mapEpoch === c.mapEpoch
    )
  }

  private resumeInventoryAfterMovement(): void {
    const ticket = this.inventoryMovementRetry
    if (!ticket) return
    if (!this.currentInventoryMovementRetry(ticket)) {
      this.inventoryMovementRetry = undefined
      return
    }
    const actor = this.authorityState.actors.find(row => row.id === this.player.id),
      terminal = actor?.lastCommand
    // A pre-command snapshot can already say movement:null. Only the exact
    // command's authoritative terminal state establishes a safe read boundary.
    if (
      !actor ||
      isActorMoving(actor) ||
      this.authorityState.revision < ticket.revision ||
      terminal?.id !== ticket.commandId ||
      !['completed', 'interrupted'].includes(terminal.status) ||
      this.inventoryRequest ||
      this.mapLoading ||
      this.mapActivationPending ||
      this.checkpointRequest?.action === 'load'
    )
      return
    this.inventoryMovementRetry = undefined
    this.refreshInventory({ retryAfterMovement: false }).catch(() => {})
  }

  async refreshInventory({
    allowMapActivation = false,
    retryAfterMovement = true,
  } = {}): Promise<InventoryState | null | undefined> {
    if (!this.authority || !this.ready || !this.player || this.stopped) throw new Error('Local player is not ready')
    if (this.authorityState.creationRequired)
      throw Object.assign(new Error('Create your character before beginning the game'), { code: 'CREATION_REQUIRED' })
    if (!allowMapActivation && (this.mapLoading || this.mapActivationPending))
      throw Object.assign(new Error('A map is loading'), { code: 'BUSY' })
    if (this.inventoryRequest) return this.inventoryRequest.promise
    this.inventoryMovementRetry = undefined
    const actor = this.authorityState.actors.find(row => row.id === this.player.id),
      movementId = actor?.movement?.commandId ?? this.movement?.commandId ?? this.authorityMovementRequestId
    const retry =
      retryAfterMovement && Number.isSafeInteger(movementId) && Number(movementId) > 0
        ? {
            commandId: Number(movementId),
            revision: this.authorityState.revision,
            manager: this.world.entityManager,
            allocation: this.world.entityManager.captureEntityAllocation(this.player),
            context: {
              authority: this.authority,
              world: this.world,
              map: this.map,
              player: this.player,
              inventoryEpoch: this.inventoryEpoch || 0,
              mapGeneration: this.mapGeneration,
              scriptEpoch: this.authorityState.scriptEpoch,
              mapId: this.authorityState.mapId,
              mapEpoch: this.authorityState.mapEpoch,
            },
          }
        : undefined
    const request: InventoryRequest = {
      epoch: this.inventoryEpoch || 0,
      revision: Math.max(this.ownershipRevision || 0, this.authorityState.mutationRevision),
    }
    this.inventoryRequest = request
    this.setInventoryState({ status: 'pending', known: false, items: [], message: 'Refreshing inventory…' })
    request.promise = (async () => {
      try {
        const response = await this.authority.inventory(this.player.id)
        if (this.stopped || !this.ready) throw new Error('Client stopped during inventory request')
        if (request.epoch !== (this.inventoryEpoch || 0)) {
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
          result.ownerId !== this.player.sourcePath ||
          response.revision < (this.ownershipRevision || 0) ||
          isSupersededRevision(this.authorityState, response.revision)
        )
          throw new Error('Local server supplied invalid private inventory')
        const inventory = this.readPrivateInventory(result, response.revision)
        this.setInventoryState(inventory)
        if (
          this.interactionState?.inspected &&
          isCurrentRevision(this.authorityState, this.interactionState.revision)
        ) {
          this.interactionState = {
            ...this.interactionState,
            canTake: true,
            canPut: this.interactionState.kind !== 'corpse',
          }
          this.events.emit('Player:InteractionUpdated', this.interactionState)
        }
        return this.inventoryState
      } catch (error) {
        const currentActor = this.authorityState?.actors.find(row => row.id === this.player?.id),
          terminal = currentActor?.lastCommand
        const movementStillProved =
          retry &&
          (currentActor?.movement?.commandId === retry.commandId ||
            this.movement?.commandId === retry.commandId ||
            this.authorityMovementRequestId === retry.commandId ||
            (terminal?.id === retry.commandId && ['completed', 'interrupted'].includes(terminal.status)))
        if (
          errorCode(error) === 'BUSY' &&
          errorMessage(error) === 'The actor is already moving' &&
          retry &&
          movementStillProved &&
          this.inventoryRequest === request &&
          this.currentInventoryMovementRetry(retry)
        ) {
          this.inventoryMovementRetry = retry
          this.setInventoryState({
            status: 'pending',
            known: false,
            items: [],
            message: 'Waiting for movement to finish before refreshing inventory…',
          })
        } else if (!this.stopped && request.epoch === (this.inventoryEpoch || 0)) {
          this.setInventoryState({
            status: errorCode(error) === 'INVENTORY_UNAVAILABLE' ? 'unavailable' : 'rejected',
            known: false,
            items: [],
            message: errorMessage(error),
          })
        }
        if (errorCode(error) === 'INVENTORY_UNAVAILABLE') return this.inventoryState
        throw error
      } finally {
        if (this.inventoryRequest === request) this.inventoryRequest = null
        this.resumeInventoryAfterMovement()
      }
    })()
    return request.promise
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

  private currentItemUse(request: ItemUseRequest, inventoryEpoch = true): boolean {
    return (
      this.itemUseRequest === request &&
      !this.stopped &&
      this.ready &&
      this.authority === request.authority &&
      this.world === request.world &&
      this.player === request.player &&
      this.map === request.map &&
      request.allocation.isCurrent() &&
      this.mapGeneration === request.mapGeneration &&
      this.authorityState?.mapId === request.mapId &&
      this.authorityState.mapEpoch === request.mapEpoch &&
      this.authorityState.scriptEpoch === request.scriptEpoch &&
      (!inventoryEpoch || (this.inventoryEpoch || 0) === request.epoch)
    )
  }

  private revokeItemUse(message: string, code = 'ITEM_USE_SUPERSEDED'): void {
    const request = this.itemUseRequest
    if (!request) return
    this.itemUseRequest = null
    if (this.transferRequest === request) this.transferRequest = null
    const error = Object.assign(new Error(message), { code })
    request.cancel(error)
    request.completion?.reject(error)
  }

  private reconcileItemUse(snapshot = this.authorityState): void {
    const request = this.itemUseRequest
    if (!request) return
    if (
      !this.currentItemUse(request) ||
      snapshot.mapId !== request.mapId ||
      snapshot.mapEpoch !== request.mapEpoch ||
      snapshot.scriptEpoch !== request.scriptEpoch
    ) {
      this.revokeItemUse('Item Use was superseded by a world change')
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

  /** Held-item Use is separate from world-object useTarget. Neither inventory
   * consumption nor resource values are predicted by the client. */
  async useInventoryItem(itemId: string, targetId: string) {
    let request: ItemUseRequest | undefined,
      sent = false,
      refetched = false
    try {
      this.assertAuthorityCommandReady()
      let before = this.inventoryState
      if (before?.known && before.status === 'ready' && !isCurrentRevision(this.authorityState, before.revision)) {
        await this.refreshInventory()
        this.assertAuthorityCommandReady()
        before = this.inventoryState
      }
      if (!before?.known || before.status !== 'ready' || !isCurrentRevision(this.authorityState, before.revision)) {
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
      if (isPrivateReadAction(selected.use) && targetId !== this.player.id)
        throw new Error('A held written item is read by its owner')
      const revision = this.authorityState.revision
      let cancel!: (error: Error) => void
      const cancelled = new Promise<never>((_resolve, reject) => {
        cancel = reject
      })
      // Install a rejection observer immediately, including an epoch change
      // which arrives while the transport acknowledgement is still pending.
      void cancelled.catch(() => {})
      request = {
        action: 'use-item',
        commandId: this.authority.nextId,
        itemId,
        targetId,
        use: selected.use,
        epoch: this.inventoryEpoch || 0,
        authority: this.authority,
        world: this.world,
        player: this.player,
        map: this.map,
        allocation: this.world.entityManager.captureEntityAllocation(this.player),
        mapGeneration: this.mapGeneration,
        mapId: this.authorityState.mapId,
        mapEpoch: this.authorityState.mapEpoch,
        scriptEpoch: this.authorityState.scriptEpoch,
        cancelled,
        cancel,
      }
      this.itemUseRequest = request
      this.transferRequest = request
      this.captureOwnershipReceipt(request)
      this.invalidateConversation()
      this.clearContainerInspection()
      this.setInventoryState({ ...before, status: 'pending', message: 'Using held item…' })
      sent = true
      const response = await Promise.race([
        this.authority.useItem(this.player.id, itemId, targetId, revision),
        cancelled,
      ])
      if (!this.currentItemUse(request))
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
        this.authorityLastPath = response.path.map(point => [...point] as [number, number])
        this.setInventoryState({ ...before, status: 'pending', message: 'Approaching item-use target…' })
        const completion = new Promise<void>((resolve, reject) => {
          request!.completion = { resolve, reject }
        })
        this.reconcileItemUse()
        await Promise.race([completion, cancelled])
        if (!this.currentItemUse(request))
          throw Object.assign(new Error('Item Use was superseded'), { code: 'ITEM_USE_SUPERSEDED' })
        refetched = true
        await this.refreshInventory()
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
        const receipt = this.readPrivateInventory(result.inventory, response.revision, { receiptOnly: true })
        const completedRequest = request
        const present = async () => {
          const request = completedRequest
          if (!this.currentItemUse(request)) throw Error('Written Use was superseded')
          const images = document
            ? await Promise.race([loadClientNewspaperGlyphs(this.assetLoader, document), cancelled])
            : Object.freeze([])
          let pages: WrittenPages | undefined,
            spread: ReturnType<WrittenPages['spread']> | undefined,
            src: string | undefined
          if (writtenDocument) {
            const assets = await Promise.race([this.loadWrittenAssets(), cancelled])
            if (!this.currentItemUse(request)) throw new Error('Written Use was superseded')
            if (assets.identity !== result.assetsIdentity)
              throw new Error('Written art differs from the authoritative content')
            pages = prepareWrittenPages(assets, writtenDocument)
            spread = pages.spread(0)
            src = writtenBitmapUrl(spread.bitmap)
          }
          if (!this.currentItemUse(request)) throw new Error('Written Use was superseded')
          if (
            response.revision < (this.ownershipRevision || 0) ||
            isSupersededRevision(this.authorityState, response.revision)
          ) {
            refetched = true
            await this.refreshInventory()
            if (schematicView) await this.refreshSchematics()
          } else {
            this.ownershipRevision = Math.max(this.ownershipRevision || 0, response.revision)
            this.setInventoryState(receipt)
            if (schematicView) this.getSchematicSession().apply(schematicView, response.revision)
            if (schematicView)
              this.setInventoryState({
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
          if ((document || writtenDocument) && this.currentItemUse(request)) {
            // Native56BC00 toggles an already open Written window. Session/map
            // changes revoke this request before any owner-private text appears.
            if (this.newspaperReading || this.writtenReading) {
              this.closeNewspaper()
              this.closeWritten()
            } else if (document) {
              this.newspaperReading = Object.freeze({
                itemId,
                document,
                images,
                scriptEpoch: request.scriptEpoch,
                mapId: request.mapId,
                mapEpoch: request.mapEpoch ?? 1,
              })
              this.events.emit('Player:NewspaperUpdated', this.newspaperReading)
            } else if (writtenDocument && pages && spread && src) {
              this.writtenSession = {
                pages,
                context: {
                  world: request.world,
                  player: request.player,
                  map: request.map,
                  allocation: request.allocation,
                  mapGeneration: request.mapGeneration,
                },
              }
              this.writtenReading = Object.freeze({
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
              this.events.emit('Player:WrittenUpdated', this.writtenReading)
            }
          }
        }
        if (reading) await Promise.race([this.queueReadingAction(present), cancelled])
        else await present()
      } else throw new Error('Local server supplied unsupported item-use status')
      if (!this.currentItemUse(request) || !this.inventoryState?.known || this.inventoryState.status !== 'ready')
        throw new Error('Item Use inventory did not settle')
      this.setInventoryState({
        ...this.inventoryState,
        message:
          request.use.profile === 'original-schematic-use-v1' ? this.inventoryState.message : 'Item use completed.',
      })
      return this.inventoryState
    } catch (error) {
      if (request && sent && this.currentItemUse(request, false)) {
        if (!refetched) {
          refetched = true
          this.invalidateInventory('Checking item use…')
          await this.refreshInventory().catch(() => {})
          if (request.use.profile === 'original-schematic-use-v1') await this.refreshSchematics().catch(() => {})
        }
        if (this.currentItemUse(request, false) && this.inventoryState)
          this.setInventoryState({ ...this.inventoryState, message: errorMessage(error) })
      }
      throw error
    } finally {
      if (request) ownershipReceipts.delete(request)
      if (this.itemUseRequest === request) this.itemUseRequest = null
      if (this.transferRequest === request) this.transferRequest = null
    }
  }

  private async changeEquipment(
    action: 'equip' | 'unequip' | 'combat-mode',
    itemId?: string,
    requestedSlot?: EquipmentSlot,
    enabled?: boolean,
  ) {
    let request: ActionRequest | undefined
    try {
      this.assertAuthorityCommandReady()
      let before = this.inventoryState
      // Movement, pause and checkpoint actions can advance the mutation floor
      // without changing equipment. Refresh its private view before composing
      // a new intention instead of leaving the player with unusable controls.
      if (
        before?.known &&
        before.status === 'ready' &&
        (before.equipment?.supported || (action === 'combat-mode' && before.nativeCombatMode)) &&
        !isCurrentRevision(this.authorityState, before.revision)
      ) {
        await this.refreshInventory()
        this.assertAuthorityCommandReady()
        before = this.inventoryState
      }
      const equipment = before?.equipment?.supported ? before.equipment : undefined,
        native = action === 'combat-mode' ? before?.nativeCombatMode : undefined
      if (
        !before?.known ||
        before.status !== 'ready' ||
        !(equipment?.supported || native) ||
        !isCurrentRevision(this.authorityState, before.revision)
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
      const revision = this.authorityState.revision
      request = { action, commandId: this.authority.nextId, epoch: this.inventoryEpoch || 0 }
      this.transferRequest = request
      this.captureOwnershipReceipt(request)
      const submitted = request,
        receipt = ownershipReceipts.get(request)!,
        current = () => this.currentOwnershipReceipt(submitted, receipt)
      this.invalidateConversation()
      this.clearContainerInspection()
      this.setInventoryState({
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
        ? this.authority.equip(this.player.id, itemId!, slot!, revision)
        : action === 'unequip'
          ? this.authority.unequip(this.player.id, slot!, revision)
          : this.authority.combatMode(this.player.id, enabled!, revision))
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
      const after = this.readPrivateInventory(result.inventory, response.revision)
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
      while ((this.authorityState?.revision ?? -1) < response.revision) {
        if (!current()) throw new Error('Equipment action was superseded')
        if (performance.now() >= deadline) throw new Error('Equipment snapshot did not arrive')
        await new Promise(resolve => setTimeout(resolve, 10))
      }
      if (isSupersededRevision(this.authorityState, response.revision))
        throw new Error('Equipment response was superseded by a world change')
      const committed = this.authorityState.actors.find(actor => actor.id === this.player.id)?.lastCommand
      if (committed?.id !== response.id || committed.status !== 'completed' || committed.result?.kind !== action) {
        throw new Error('Equipment snapshot did not confirm the acknowledged command')
      }
      await this.authorityVisualReady
      if (!current() || isSupersededRevision(this.authorityState, response.revision))
        throw new Error('Equipment action was superseded')
      this.ownershipRevision = response.revision
      const message =
        action === 'equip'
          ? 'Item equipped.'
          : action === 'unequip'
            ? 'Item unequipped.'
            : enabled
              ? 'Weapons drawn.'
              : 'Weapons stowed.'
      this.setInventoryState({ ...after, message })
      return this.inventoryState
    } catch (error) {
      const receipt = request && ownershipReceipts.get(request)
      if (request && receipt && this.currentOwnershipReceipt(request, receipt)) {
        // Read after an uncertain acknowledgement; never resubmit an equip.
        this.invalidateInventory('Checking equipment…')
        await this.refreshInventory().catch(() => {})
      }
      throw error
    } finally {
      if (request) ownershipReceipts.delete(request)
      if (this.transferRequest === request) this.transferRequest = null
    }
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
    let request: ActionRequest | undefined
    const mapGeneration = this.mapGeneration
    const map = this.map,
      world = this.world,
      scriptEpoch = this.authorityState?.scriptEpoch
    try {
      this.assertAuthorityCommandReady()
      if (!this.inventoryState?.known || this.inventoryState.status !== 'ready') {
        throw Object.assign(new Error('Actor inventory is unavailable; ownership must be explicitly known'), {
          code: 'INVENTORY_UNAVAILABLE',
        })
      }
      const before = privateItems(this.inventoryState.items)
      const source =
        action === 'pickup'
          ? this.getGroundInteractionTargets().find(
              item => item.id === itemId && this.getInteractionTarget(item.id)?.kind === 'ground',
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
      const nativePickupTarget = action === 'pickup' ? this.nativePickupTargets?.target(itemId) : undefined
      const originalItem =
        action === 'pickup'
          ? nativePickupTarget?.profile === 'original-item-transfer-v1'
          : (source as PrivateItem).transfer?.profile === 'original-item-transfer-v1'
      const nativePickupEntity = nativePickupTarget ? this.nativePickupTargets?.entity(itemId) : undefined
      const nativePickupLease = nativePickupEntity ? this.nativePickupTargets?.allocationLease(itemId) : undefined
      if (
        action === 'pickup' &&
        (nativePickupTarget || source.type === 'Food' || source.type === 'Gold' || source.type === 'Written') &&
        !nativePickupEntity
      )
        throw new Error('Native item pickup allocation is unavailable')
      if (action === 'pickup' && before.some(item => item.id === itemId))
        throw new Error('Ground and inventory views disagree')
      request = { action, epoch: this.inventoryEpoch || 0 }
      this.groundRequest = request
      this.invalidateConversation()
      this.clearContainerInspection()
      this.setGroundState(action, 'pending', action === 'pickup' ? 'Picking up item…' : 'Dropping item…')
      if (action === 'pickup') await this.useTarget(itemId, { groundAction: true })
      this.assertAuthorityCommandReady({ allowGroundRequest: true })
      if (mapGeneration !== this.mapGeneration)
        throw Object.assign(new Error('Ground action was superseded by map travel'), { code: 'INVENTORY_SUPERSEDED' })
      if (request.epoch !== (this.inventoryEpoch || 0))
        throw Object.assign(new Error('Ground action was superseded'), { code: 'INVENTORY_SUPERSEDED' })
      if (action === 'pickup') {
        const current = this.getGroundInteractionTargets().find(
          item => item.id === itemId && this.getInteractionTarget(item.id)?.kind === 'ground',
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
          (!nativePickupLease?.isCurrent() || this.nativePickupTargets?.entity(itemId) !== nativePickupEntity)
        )
          throw Object.assign(new Error('Native item pickup allocation was superseded'), {
            code: 'INVENTORY_SUPERSEDED',
          })
      }
      const revision = this.authorityState.revision
      const actorLocation = [...this.authorityState.actors.find(actor => actor.id === this.player.id)!.location]
      request.commandId = this.authority.nextId
      this.transferRequest = request
      this.captureOwnershipReceipt(request)
      const response = await (action === 'drop'
        ? quantity === undefined
          ? this.authority.drop(this.player.id, itemId, revision)
          : this.authority.drop(this.player.id, itemId, revision, quantity)
        : this.authority.pickup(this.player.id, itemId, revision))
      if (this.stopped || !this.ready) throw new Error('Client stopped during ground action')
      if (request.epoch !== (this.inventoryEpoch || 0))
        throw Object.assign(new Error('Ground action was superseded'), { code: 'INVENTORY_SUPERSEDED' })
      if (mapGeneration !== this.mapGeneration)
        throw Object.assign(new Error('Ground action was superseded by map travel'), { code: 'INVENTORY_SUPERSEDED' })
      if (originalItem) {
        const receipt = ownershipReceipts.get(request)
        if (response.id !== request.commandId || !receipt || !this.currentOwnershipReceipt(request, receipt)) {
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
        result.inventory?.ownerId !== this.player.sourcePath
      )
        throw new Error('Local server supplied an invalid ground transfer')
      const inventoryView = this.readPrivateInventory(result.inventory, response.revision)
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
              (ground.mapId !== undefined && ground.mapId !== this.map.id)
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
            (ground.mapId !== undefined && ground.mapId !== this.map.id)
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
            (ground.mapId !== undefined && ground.mapId !== this.map.id) ||
            JSON.stringify(ground.location) !== JSON.stringify(actorLocation)
          )
            throw new Error('Local server changed the dropped item')
        }
      }
      this.ownershipRevision = response.revision
      const message = action === 'pickup' ? 'Item picked up.' : 'Item dropped.'
      this.setInventoryState({
        ...inventoryView,
        message: inventory.length ? message : `${message} Your inventory is empty.`,
      })
      await this.groundVisualReady
      if (
        this.stopped ||
        request.epoch !== (this.inventoryEpoch || 0) ||
        mapGeneration !== this.mapGeneration ||
        this.map !== map ||
        this.world !== world ||
        this.authorityState?.scriptEpoch !== scriptEpoch ||
        this.groundRequest !== request
      )
        throw new Error('Ground action was superseded')
      this.setGroundState(action, 'completed', message)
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
      if (request?.commandId && !this.stopped && request.epoch === (this.inventoryEpoch || 0)) {
        this.invalidateInventory('Checking item ownership…')
        await this.refreshInventory().catch(() => {})
      }
      if (
        !this.stopped &&
        mapGeneration === this.mapGeneration &&
        this.map === map &&
        this.world === world &&
        this.authorityState?.scriptEpoch === scriptEpoch &&
        (request ? this.groundRequest === request : !this.groundRequest)
      )
        this.setGroundState(action, 'rejected', errorMessage(error))
      throw error
    } finally {
      if (request) ownershipReceipts.delete(request)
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
      if (
        !inspected?.inspected ||
        inspected.targetId !== targetId ||
        !Number.isSafeInteger(inspected.revision) ||
        !isCurrentRevision(this.authorityState, inspected.revision)
      ) {
        throw Object.assign(new Error('Inspect the container again before transferring an item'), {
          code: 'STALE_REVISION',
        })
      }
      if (!this.inventoryState?.known || this.inventoryState.status !== 'ready') {
        throw Object.assign(new Error('Actor inventory is unavailable; ownership must be explicitly known'), {
          code: 'INVENTORY_UNAVAILABLE',
        })
      }
      const before = privateItems(this.inventoryState.items)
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
      request = { action, commandId: this.authority.nextId, targetId, epoch: this.inventoryEpoch || 0 }
      this.transferRequest = request
      this.captureOwnershipReceipt(request)
      this.setInteractionState(
        targetId,
        'pending',
        batch ? 'Taking all items…' : taking ? 'Taking item…' : 'Putting item in container…',
      )
      const response = await (batch
        ? this.authority.takeAll(this.player.id, targetId, inspected.revision)
        : this.authority[action as 'take' | 'put'](this.player.id, targetId, itemId!, inspected.revision!))
      if (this.stopped || !this.ready) throw new Error('Client stopped during item transfer')
      if (request.epoch !== (this.inventoryEpoch || 0)) {
        throw Object.assign(new Error('Item transfer was superseded; inspect again'), { code: 'INVENTORY_SUPERSEDED' })
      }
      if (mapGeneration !== this.mapGeneration)
        throw Object.assign(new Error('Item transfer was superseded by a map transition'), {
          code: 'INVENTORY_SUPERSEDED',
        })
      if (goldSource || originalItem || nativeBatch) {
        const receipt = ownershipReceipts.get(request)
        if (
          response.id !== request.commandId ||
          !receipt ||
          !this.currentOwnershipReceipt(request, receipt) ||
          (nativeBatch && isSupersededRevision(this.authorityState, response.revision))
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
        result.inventory?.ownerId !== this.player.sourcePath
      )
        throw new Error('Local server supplied an invalid item transfer')
      const remaining = privateItems(result.items),
        inventoryView = this.readPrivateInventory(result.inventory, response.revision)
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
      this.ownershipRevision = response.revision
      const message = nativeBatch
        ? 'Transfer completed.'
        : batch
          ? 'All items taken.'
          : taking
            ? 'Item taken.'
            : 'Item put in container.'
      this.setInventoryState({
        ...inventoryView,
        message: inventory.length ? message : `${message} Your inventory is empty.`,
      })
      // A native empty pile can retire in the committed snapshot before its
      // private ACK. Keep the inventory outcome without recreating its UI.
      if (
        (gold || originalItem || nativeBatch) &&
        !['container', 'corpse'].includes(this.getInteractionTarget(targetId)?.kind || '')
      )
        this.clearContainerInspection()
      else
        this.setInteractionState(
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
      const currentRequest = !request || request.epoch === (this.inventoryEpoch || 0)
      if (request && !this.stopped && request.epoch === (this.inventoryEpoch || 0)) {
        // A timeout may hide a committed transfer. Re-read; never retry it.
        this.invalidateInventory('Checking item ownership…')
        await this.refreshInventory().catch(() => {})
      }
      if (
        !this.stopped &&
        currentRequest &&
        mapGeneration === this.mapGeneration &&
        (!this.transferRequest || this.transferRequest === request)
      ) {
        this.setInteractionState(targetId, 'rejected', errorMessage(error))
      }
      throw error
    } finally {
      if (request) ownershipReceipts.delete(request)
      if (this.transferRequest === request) this.transferRequest = null
    }
  }

  assertAuthorityCommandReady({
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
    if (!this.authority || !this.ready || !this.player || this.stopped) throw new Error('Local player is not ready')
    if (this.authorityState.creationRequired && !allowCreation)
      throw Object.assign(new Error('Create your character before beginning the game'), { code: 'CREATION_REQUIRED' })
    if (this.creationSession?.busy && !allowCreationRequest)
      throw Object.assign(new Error('A character creation request is in progress'), { code: 'BUSY' })
    if (this.mapLoading || this.mapActivationPending || this.travelRequest)
      throw Object.assign(new Error('A map transition is in progress'), { code: 'BUSY' })
    if (this.companionSession?.commandBusy)
      throw Object.assign(new Error('A companion action is already in progress'), { code: 'BUSY' })
    if (this.schematicSession?.busy)
      throw Object.assign(new Error('A schematic action is already in progress'), { code: 'BUSY' })
    if (this.merchantSession?.busy)
      throw Object.assign(new Error('A merchant action is already in progress'), { code: 'BUSY' })
    if (this.combatSession?.commandBusy && !allowCombatRequest)
      throw Object.assign(new Error('A combat request is already in progress'), { code: 'BUSY' })
    const combatActor = this.authorityState?.combat?.actors.find(row => row.id === this.player.id),
      resourceActor = this.authorityState?.resources?.actors.find(row => row.id === this.player.id),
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
        (this.combatState?.supported && this.combatState.backend === 'source-native' && this.combatState.busy))
    )
      throw Object.assign(new Error('Your character is already attacking'), { code: 'BUSY' })
    if (this.pauseRequest || this.pausePending) {
      throw Object.assign(new Error('A pause action is already in progress'), { code: 'BUSY' })
    }
    if (!allowPaused && this.authorityState?.pause?.paused) {
      throw Object.assign(new Error('The local game is paused'), { code: 'PAUSED' })
    }
    if (this.checkpointRequest || this.checkpointPending || this.authorityState?.checkpoint?.busy) {
      throw Object.assign(new Error('A checkpoint action is already in progress'), { code: 'BUSY' })
    }
    if (this.transferRequest || this.inventoryRequest || (this.groundRequest && !allowGroundRequest)) {
      throw Object.assign(new Error('An inventory action is already in progress'), { code: 'BUSY' })
    }
    if (this.characterRequest || this.journalRequest || (this.conversationRequest && !allowConversationRequest)) {
      throw Object.assign(new Error('A conversation or journal action is already in progress'), { code: 'BUSY' })
    }
    const movingActor = this.authorityState?.actors.find(actor => actor.id === this.player.id)
    if (
      !allowMovementRetarget &&
      (this.movement ||
        this.preparingMovement ||
        (isActorMoving(movingActor) && !(allowCombatApproach && isCombatApproach(movingActor))))
    ) {
      throw Object.assign(new Error('Player is already moving'), { code: 'BUSY' })
    }
  }

  getCheckpointDevelopmentState() {
    const state = this.authorityState?.checkpoint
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

  getPauseDevelopmentState() {
    const state = this.authorityState?.pause
    return { supported: state?.supported === true, paused: state?.paused === true }
  }

  publishPauseState(status = this.pauseState?.status || 'idle', message?: string) {
    if (this.stopped) return
    const state = this.getPauseDevelopmentState()
    this.pauseState = {
      ...state,
      moving: isActorMoving(this.authorityState?.actors.find(actor => actor.id === this.player?.id)),
      status,
      message:
        message ||
        (status === 'pending' ? this.pauseState?.message : state.paused ? 'Local game paused.' : 'Local game running.'),
    }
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
      if (this.mapLoading || this.mapActivationPending || this.travelRequest)
        throw Object.assign(new Error('A map transition is in progress'), { code: 'BUSY' })
      if (this.authorityState.creationRequired || this.creationSession?.busy)
        throw Object.assign(new Error('Create your character before beginning the game'), { code: 'CREATION_REQUIRED' })
      if (typeof paused !== 'boolean') throw new Error('Pause state must be a boolean')
      if (
        this.schematicSession?.busy ||
        this.pauseRequest ||
        this.pausePending ||
        this.checkpointRequest ||
        this.checkpointPending ||
        this.transferRequest ||
        this.inventoryRequest ||
        this.groundRequest ||
        this.conversationRequest ||
        this.journalRequest ||
        this.characterRequest ||
        this.companionSession?.commandBusy ||
        this.merchantSession?.busy ||
        this.combatSession?.commandBusy ||
        this.authorityState?.checkpoint?.busy
      ) {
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
      if (request || (!this.pauseRequest && !this.pausePending)) this.publishPauseState('rejected', errorMessage(error))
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
      pending.reject(
        Object.assign(new Error('A newer session action changed the local pause state'), { code: 'PAUSE_SUPERSEDED' }),
      )
      return
    }
    pending.resolve({ commandId: pending.commandId, kind: pending.action, paused: pending.paused })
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
    let request: ActionRequest | undefined
    try {
      this.assertAuthorityCommandReady({
        allowPaused: true,
        allowCombatAction: true,
        allowUnable: true,
        allowCreation: true,
      })
      this.invalidateConversation()
      if (action === 'load') {
        this.revokeItemUse('Item Use was superseded by checkpoint loading')
        this.clearContainerInspection()
        if (this.inventoryState) this.invalidateInventory('Loading inventory…')
      }
      request = { action }
      this.checkpointRequest = request
      if (action === 'load') {
        this.schematicSession?.reset()
        this.townmapSession?.reset()
      }
      if (action === 'load') this.examineSession?.reset()
      this.setCheckpointState(action, 'pending', action === 'save' ? 'Saving checkpoint…' : 'Loading checkpoint…')
      const accepted = await this.authority[action](this.player.id)
      if (!this.ready || this.stopped) throw new Error('Client stopped during checkpoint request')
      if (
        accepted.status !== 'completed' ||
        accepted.result?.kind !== action ||
        typeof accepted.result.savedAt !== 'string'
      )
        throw new Error('Local server supplied an invalid checkpoint result')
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
      if (action === 'load' && this.authorityState.creationRequired === undefined && this.inventoryState)
        await this.refreshInventory()
      if (action === 'load' && this.authorityState.creationRequired === undefined && this.journalState)
        await this.getConversationSession().fetchJournal()
      if (action === 'load' && this.authorityState.creationRequired === undefined && this.companionSession)
        await this.companionSession.fetch()
      if (action === 'load' && this.authorityState.creationRequired === undefined) await this.getCombatSession().fetch()
      if (action === 'load' && this.authorityState.actors.find(actor => actor.id === this.player.id)?.sourcePose) {
        if (!this.ready || this.stopped) throw new Error('Client stopped during checkpoint refresh')
        // Loading can replace a distant position without a map transition.
        // This is viewport policy after committed presentation, not a Source write.
        this.scene.setCameraLocation(this.player.base.location)
      }
      this.setCheckpointState(
        action,
        'completed',
        action === 'save' ? 'Checkpoint saved.' : 'Checkpoint loaded.',
        completed.savedAt,
      )
      return completed
    } catch (error) {
      // A second local request must not replace an outstanding action's status.
      if (request || (!this.checkpointRequest && !this.checkpointPending)) {
        this.setCheckpointState(action, 'rejected', errorMessage(error))
      }
      if (request && action === 'load' && this.inventoryState && !this.stopped && !this.inventoryRequest) {
        await this.refreshInventory().catch(() => {})
      }
      throw error
    } finally {
      if (request && this.checkpointRequest === request) {
        this.checkpointRequest = null
        if (action === 'load') this.townmapSession?.resume()
      }
    }
  }

  reconcileCheckpoint() {
    const pending = this.checkpointPending
    if (!pending || pending.finishing || this.mapLoading || this.mapActivationPending) return
    const command = this.authorityState?.actors.find(actor => actor.id === this.player?.id)?.lastCommand
    if (command?.id !== pending.commandId || command.type !== pending.action) return
    if (command.status === 'interrupted') {
      this.checkpointPending = null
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
        this.authorityVisualReady,
        this.groundVisualReady,
        this.npcVisualReady,
        this.scriptVisualReady,
        this.nativeItemVisualReady,
        this.nativeContainerVisualReady,
        this.nativeBloodVisualReady,
      ]).then(
        () => {
          if (this.checkpointPending !== pending || this.stopped) return
          this.checkpointPending = null
          pending.resolve({ commandId: pending.commandId, kind: pending.action, savedAt: command.result!.savedAt! })
        },
        error => this.onRuntimeError(error),
      )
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
      const frame = Number.isInteger(door.frame) ? door.frame : door.open ? door.openFrame : door.closedFrame
      if (sprite && Number.isInteger(door.openFrame) && Number.isInteger(door.closedFrame)) sprite.setPortalState(frame)
    }
    const signature = JSON.stringify(doors)
    if (signature !== this.authorityDoorSignature) {
      this.authorityDoorSignature = signature
      this.events.emit('World:InteractionsUpdated', doors)
    }
  }

  applyAuthorityContainers(containers: InteractionTarget[]) {
    if (this.interactionState?.kind === 'corpse' && !this.getInteractionTarget(this.interactionState.targetId))
      this.clearContainerInspection()
    const signature = JSON.stringify(containers)
    if (signature !== this.authorityContainerSignature) {
      this.authorityContainerSignature = signature
      this.events.emit('World:ContainersUpdated', containers)
    }
  }

  private disposeNativePickupTargets(resetSignature = true): void {
    this.nativePickupTargets?.dispose()
    this.nativePickupTargets = undefined
    if (resetSignature) this.groundInteractionSignature = ''
  }

  private applyNativePickupTargets(snapshot: AuthoritySnapshot): void {
    const input = readNativePickupTargets(
      snapshot.nativePickupTargets,
      snapshot.nativeItems,
      snapshot.mapId,
      snapshot.mapEpoch,
    )
    if (input === undefined && !this.nativePickupTargets) return
    this.disposeNativePickupTargets(false)
    if (input !== undefined) {
      const world = this.world,
        map = this.map,
        roster = this.nativeItemRoster
      if (!roster) throw new Error('Native pickup targets have no committed native item roster')
      this.nativePickupTargets = new ClientNativePickupTargets(input, snapshot.nativeItems, {
        manager: world.entityManager,
        map,
        roster,
        mapEpoch: snapshot.mapEpoch,
        isCurrent: () =>
          !this.stopped &&
          !this.mapLoading &&
          this.authorityState === snapshot &&
          this.world === world &&
          this.gameEngine.world === world &&
          this.map === map &&
          world.maps.get(map.id!) === map &&
          this.nativeItemRoster === roster,
      })
    }
    this.publishGroundInteractionTargets()
  }

  /** Action metadata only. The native target union never enters legacy
   * lifecycle/placement/resource allocation or its renderer roster. */
  getGroundInteractionTargets(): GroundItem[] {
    return [...groundItems(this.authorityState?.groundItems || []), ...(this.nativePickupTargets?.rows() ?? [])]
  }
  private publishGroundInteractionTargets(): void {
    const items = this.getGroundInteractionTargets(),
      signature = JSON.stringify(items)
    if (signature === this.groundInteractionSignature) return
    this.groundInteractionSignature = signature
    this.events.emit('World:GroundItemsUpdated', items)
  }

  applyAuthorityGroundItems(rows: unknown) {
    const items = groundItems(rows)
    const signature = JSON.stringify(items)
    if (signature === this.authorityGroundSignature) return
    if (this.itemLifecycleRoster) {
      for (const item of items) {
        const identity = this.itemLifecycleRoster.get(item.id) || this.legacyGroundRoster?.get(item.id),
          lifecycle = this.authorityState?.itemLifecycle.objects.find(row => row.id === item.id)
        if (
          !identity ||
          identity.entity.base.prototype !== item.prototypeId ||
          identity.entity.base.type !== item.type ||
          (item.mapId !== undefined && item.mapId !== this.map.id) ||
          (lifecycle &&
            (lifecycle.destroyed ||
              lifecycle.mapId !== this.map.id ||
              lifecycle.location[0] !== item.location[0] ||
              lifecycle.location[1] !== item.location[1]))
        )
          throw new Error('Local server ground item disagrees with its lifecycle')
      }
      // Placement and tombstones were already committed atomically with NPCs.
      // An absent public ground row can be held; never infer or reveal an owner.
      this.authorityGroundSignature = signature
      this.publishGroundInteractionTargets()
      this.reconcileItemLifecycleSprites()
      if (!this.itemLifecycleRoster.size && !this.legacyGroundRoster?.size) return
      const map = this.map,
        generation = this.mapGeneration
      this.groundVisualReady = Promise.resolve(this.groundVisualReady).then(async () => {
        for (const { entity } of [
          ...(this.itemLifecycleRoster?.values() || []),
          ...(this.legacyGroundRoster?.values() || []),
        ]) {
          if (this.stopped || generation !== this.mapGeneration) return
          if (
            entity.ground &&
            entity.map === map &&
            !entity.base.flags.has('Destroyed') &&
            entity.visual?.classes.current?.sprite?.iso.parent !== map.objectGroup
          ) {
            await this.scene.addEntity(entity, map.objectGroup)
          }
          this.reconcileItemLifecycleSprites()
        }
        if (!this.stopped && generation === this.mapGeneration) this.scene.sortGroup(map.objectGroup)
      })
      this.groundVisualReady.catch(error => {
        if (!this.stopped && generation === this.mapGeneration) this.onRuntimeError(error)
      })
      return
    }
    const entities = new Map(
      [...this.world.entityManager.entities.values()]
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
        (this.authorityState?.mapEpoch !== undefined && item.mapId !== this.map.id) ||
        !this.map.getTile(...item.location)
      )
        throw new Error('Local server ground item has no matching authored map object')
    }
    const visible = new Map(items.map(item => [item.id, item]))
    const managed = [...entities.values()].filter(
      entity =>
        entity.item?.groundTransferSupported === true &&
        entity.base.type === 'Generic' &&
        (entity.map === this.map || visible.has(entity.sourcePath)),
    )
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
    this.publishGroundInteractionTargets()
    if (!managed.length) return
    // Keep loaded artwork for later drops. Recheck the latest committed state
    // after an asynchronous first load so an older drop cannot revive a pickup.
    const map = this.map,
      generation = this.mapGeneration
    this.groundVisualReady = Promise.resolve(this.groundVisualReady).then(async () => {
      if (this.stopped || generation !== this.mapGeneration) return
      for (const entity of managed) {
        if (
          entity.ground &&
          entity.map === map &&
          entity.visual?.classes?.current?.sprite?.iso.parent !== map.objectGroup
        ) {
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
    this.groundVisualReady.catch(error => {
      if (generation === this.mapGeneration) this.onRuntimeError(error)
    })
  }

  private disposeClientScripts(): void {
    const runtime = this.scriptRuntime
    const loader = this.scriptLoader
    this.scriptRuntime = undefined
    this.scriptLoader = undefined
    this.scriptPacket = undefined
    this.scriptPrograms = []
    this.scriptHostMode = false
    runtime?.dispose()
    loader?.dispose()
  }

  initializeClientScripts(): void {
    this.disposeClientScripts()
    const epoch = this.scriptEpoch
    const emitPresentation = (effect: ScriptPresentation) => {
      const packet = this.scriptPacket
      if (this.stopped || !packet || epoch !== this.scriptEpoch) return
      if (effect.type !== 'message') throw Error('Client scripts cannot emit authoritative sound requests')
      this.scriptMessage = {
        text: effect.text,
        epoch: packet.epoch,
        sequence: packet.sequence,
        ...(effect.targetId ? { targetId: effect.targetId } : {}),
      }
      this.events.emit('Player:ScriptMessage', this.scriptMessage)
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
      this.scriptHostMode = true
      this.scriptRuntime = {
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
    if (typeof this.options.scriptManifestPath === 'string') {
      try {
        const loader = new NodeScriptLoader(this.options.scriptManifestPath, { realm: 'client' })
        this.scriptLoader = loader
        for (const entry of loader.manifest.scripts.filter(entry => entry.realm === 'client')) {
          const definition = loader.resolve(entry.id, 'client')
          if (!definition || definition.realm !== 'client')
            throw new Error('Client presentation module has an invalid realm')
          programs.push(definition)
        }
      } catch (error) {
        this.scriptLoader?.dispose()
        this.scriptLoader = undefined
        if (errorCode(error) !== 'ENOENT' || this.options.moduleId === 'inventory-workshop') throw error
      }
    }
    this.scriptPrograms = programs.length ? programs : [defaultPresentation]
    this.scriptRuntime = new ClientScriptEngine({ scripts: this.scriptPrograms, emitPresentation })
  }

  receiveScriptPresentation(event: AuthorityPresentation): void {
    if (!this.stopped && (this.mapLoading || this.mapActivationPending)) {
      if (event.epoch !== this.authorityState?.scriptEpoch) return
      if (this.mapPresentationQueue.length >= 64) throw new Error('Too many presentation events during map loading')
      this.mapPresentationQueue.push(event)
      return
    }
    if (this.stopped || event.epoch !== this.scriptEpoch) return
    if (event.type === 'written') {
      const packet = readAuthorityPresentation(event)
      if (packet.type !== 'written') throw Error('Written presentation type changed')
      const world = this.world,
        player = this.player,
        map = this.map,
        authority = this.authority,
        state = this.authorityState,
        generation = this.readingGeneration ?? 0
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
        mapGeneration: this.mapGeneration,
      }
      const current = () =>
        !this.stopped &&
        this.authority === authority &&
        this.world === world &&
        this.player === player &&
        this.map === map &&
        this.mapGeneration === context.mapGeneration &&
        context.allocation.isCurrent() &&
        (this.readingGeneration ?? 0) === generation &&
        this.scriptEpoch === packet.epoch &&
        this.authorityState?.scriptEpoch === packet.epoch &&
        this.authorityState.mapId === packet.mapId &&
        (this.authorityState.mapEpoch ?? 1) === packet.mapEpoch
      const pending = this.queueReadingAction(async () => {
        if (!current()) return
        const assets = await this.loadWrittenAssets()
        if (!current()) return
        if (assets.identity !== packet.assetsIdentity) throw Error('Written art differs from the authoritative content')
        const pages = prepareWrittenPages(assets, packet.document),
          spread = pages.spread(0),
          src = writtenBitmapUrl(spread.bitmap)
        if (!current()) return
        if (this.newspaperReading || this.writtenReading) {
          this.closeNewspaper()
          this.closeWritten()
          return
        }
        this.writtenSession = { pages, context }
        this.writtenReading = Object.freeze({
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
        this.events.emit('Player:WrittenUpdated', this.writtenReading)
      })
      this.writtenVisualReady = pending
      void pending.catch(error => {
        if (current()) this.events.emit('Game:Error', error instanceof Error ? error : new Error(String(error)))
      })
      return
    }
    if (!this.scriptRuntime) this.initializeClientScripts()
    this.scriptPacket = event
    try {
      if (this.scriptHostMode) this.scriptRuntime!.run('host', 0, { ...event })
      else for (const program of this.scriptPrograms) this.scriptRuntime!.run(program.id, 0, { ...event })
    } finally {
      this.scriptPacket = undefined
    }
  }

  applyScriptObjects(rows: ScriptObjectState[]): void {
    const map = this.map,
      generation = this.mapGeneration
    const states = new Map(rows.map(row => [row.id, row.off]))
    const entities = [...this.world.entityManager.entities.values()].filter(
      entity => entity.map === this.map && entity.base.type === 'Npc',
    )
    for (const id of states.keys()) {
      if (entities.filter(entity => entity.sourcePath === id).length !== 1)
        throw new Error('Unknown authoritative script object')
    }
    this.scriptObjects = states
    const loading: Promise<unknown>[] = []
    for (const entity of entities) {
      if (states.has(entity.sourcePath)) entity.scriptOff = states.get(entity.sourcePath)!
      else if (!this.generatedNpcRoster?.has(entity.sourcePath)) delete entity.scriptOff
      const off = entity.scriptOff ?? entity.base.flags.has('Off')
      const sprites = new Set(
        Object.values(entity.visual?.classes || {})
          .map(value => value.sprite)
          .filter((value): value is Sprite => !!value),
      )
      if (!off && !sprites.size && entity.visual) {
        this.scriptSpriteLoads ||= new Map()
        let pending = this.scriptSpriteLoads.get(entity)
        if (!pending) {
          const component = entity.visual
          const generated = this.generatedNpcRoster?.get(entity.sourcePath)?.entity === entity
          const task = this.scene
            .addEntity(entity, map.objectGroup)
            .then(() => {
              if (this.stopped) {
                if (generated) this.hideGeneratedNpcVisual(component)
                return
              }
              this.reconcileManagedNpcSprites(entity)
              if (!this.stopped && generation === this.mapGeneration && entity.map === this.map)
                this.updateScriptObjectVisibility(entity)
            })
            .finally(() => {
              if (this.scriptSpriteLoads.get(entity) === task) this.scriptSpriteLoads.delete(entity)
            })
          pending = task
          this.scriptSpriteLoads.set(entity, task)
          this.trackGeneratedNpcLoad(entity, task)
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
    this.scriptVisualReady.catch(error => {
      if (generation === this.mapGeneration) this.onRuntimeError(error)
    })
  }

  private updateScriptObjectVisibility(entity: Entity): void {
    const off = entity.scriptOff ?? entity.base.flags.has('Off')
    this.scriptSpriteState ||= new WeakMap()
    for (const sprite of new Set(Object.values(entity.visual?.classes || {}).map(value => value.sprite))) {
      if (!sprite) continue
      const iso = sprite.iso
      const previous = this.scriptSpriteState.get(iso)
      if (off) {
        if (!previous)
          this.scriptSpriteState.set(iso, {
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
        iso.visible = this.scene.roofLayer
          ? this.scene.roofLayer.isInteriorVisible(entity.base.location, true)
          : previous.visible
        this.scriptSpriteState.delete(iso)
      }
    }
    this.guiManager?.setEntityVisibility?.(entity, !off)
  }

  private prepareNpcWorld(snapshot: AuthoritySnapshot, map: GameMap): NpcWorldCandidate {
    const worldMaps = this.world.maps || new Map([[map.id, map]])
    const terrain = readCritterTerrainSnapshot(snapshot.critterTerrain, publishedCritterTerrainIds(snapshot))
    const wading = new Map(terrain.objects.map(row => [row.id, row.wading]))
    const managed = prepareManagedNpcPlacements(
      readManagedNpcSnapshot(snapshot.managedNpcs),
      this.world.entityManager.entities.values(),
      worldMaps,
      this.managedNpcRoster,
    )
    const declaration = readGeneratedNpcSnapshot(snapshot.generatedNpcs)
    if (declaration.objects.some(row => managed.roster.has(row.id)))
      throw new Error('Generated NPC also appeared in the static roster')
    if (!this.generatedNpcTemplates) {
      if (declaration.templates.length) throw new Error('Generated NPC templates have not been verified')
      this.generatedNpcTemplates = emptyGeneratedNpcTemplates()
      this.generatedNpcTemplateSignature = '[]'
    }
    if (JSON.stringify(declaration.templates) !== this.generatedNpcTemplateSignature)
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
    if (!this.nativeItemTemplates) {
      if (nativeDeclaration.templates.length) throw new Error('Native item templates have not been verified')
      this.nativeItemTemplates = emptyNativeItemTemplates()
      this.nativeItemTemplateSignature = '[]'
    }
    if (nativeItemCatalogSignature(nativeDeclaration.templates) !== this.nativeItemTemplateSignature)
      throw new Error('Native item template declarations changed')
    const containerDeclaration = readNativeContainerSnapshot(snapshot.nativeContainers)
    const npcIds = new Set([...managed.roster.keys(), ...declaration.objects.map(row => row.id)]),
      itemIds = new Set(nativeDeclaration.objects.map(row => row.id))
    if (containerDeclaration.objects.some(row => npcIds.has(row.id) || itemIds.has(row.id)))
      throw new Error('Native Container also appeared in an item or NPC roster')
    if (!this.nativeContainerTemplates) {
      if (containerDeclaration.templates.length) throw new Error('Native Container templates have not been verified')
      this.nativeContainerTemplates = emptyNativeContainerTemplates()
      this.nativeContainerTemplateSignature = '[]'
    }
    if (nativeContainerCatalogSignature(containerDeclaration.templates) !== this.nativeContainerTemplateSignature)
      throw new Error('Native Container template declarations changed')
    const bloodDeclaration = readNativeBloodSnapshot(snapshot.nativeBlood)
    if (
      bloodDeclaration.objects.some(
        row =>
          npcIds.has(row.id) || itemIds.has(row.id) || containerDeclaration.objects.some(other => other.id === row.id),
      )
    )
      throw new Error('Blood also appeared in another authoritative roster')
    if (!this.nativeBloodTemplates) {
      if (bloodDeclaration.templates.length) throw new Error('Blood templates have not been verified')
      this.nativeBloodTemplates = emptyNativeBloodTemplates()
      this.nativeBloodTemplateSignature = '[]'
    }
    if (nativeBloodCatalogSignature(bloodDeclaration.templates) !== this.nativeBloodTemplateSignature)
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
      this.world.entityManager,
      worldMaps,
      this.nativeItemTemplates,
      this.nativeItemRoster,
    )
    let containerResources: ReturnType<typeof stageNativeContainers> | undefined
    let bloodResources: ReturnType<typeof stageNativeBlood> | undefined
    let generated: GeneratedNpcProjection | undefined
    try {
      containerResources = stageNativeContainers(
        containerDeclaration,
        this.world.entityManager,
        worldMaps,
        this.nativeContainerTemplates,
        this.nativeContainerRoster,
      )
      bloodResources = stageNativeBlood(
        bloodDeclaration,
        this.world.entityManager,
        worldMaps,
        this.nativeBloodTemplates,
        this.nativeBloodRoster,
      )
      generated = prepareGeneratedNpcs(declaration, this.world.entityManager, worldMaps, this.generatedNpcTemplates, {
        pinned: this.generatedNpcRoster,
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
          previousEpoch: this.authorityState?.scriptEpoch,
          previousObjects: this.authorityState?.itemLifecycle?.objects,
          pinned: this.itemLifecycleRoster,
          legacy: this.legacyGroundRoster,
          sectorEntities: blood.sectorEntities,
          typeBuckets: blood.typeBuckets,
        },
      )
      const critterTerrain = prepareCritterTerrain(terrain, this.world.entityManager, generated.entityRegistry, {
        actorIds: new Set(snapshot.actors.map(row => row.id)),
        generatedIds: new Set(declaration.objects.map(row => row.id)),
        deferActors: !this.player,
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

  private prepareAuthorityNpcProjection(snapshot: AuthoritySnapshot) {
    const map = this.world.maps?.get(snapshot.mapId) || (snapshot.mapId === this.map.id ? this.map : undefined)
    const actor = snapshot.actors.find(row => row.id === this.player.id)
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
      (this.player.visual?.classes.current.type !== 'Critter' ||
        this.player.visual.classes.current.resourcePath !== undefined)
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
    const candidate = this.prepareNpcWorld(snapshot, map)
    try {
      const npcs = snapshotNpcs(snapshot.npcs),
        npcEntities = this.validateNpcEntities(npcs, map, candidate)
      validateOriginalNpcLifecycles(npcs, readResourcesSnapshot(snapshot.resources))
      validateCorpseLootTargets(snapshot.containers, npcs)
      const combat = readCombatSnapshot(snapshot.combat)
      const combatEntities = this.validateCombatEntities(
        combat,
        map,
        candidate,
        map === this.map && snapshot.mapEpoch === this.activeMapEpoch,
      )
      if (npcs.some(row => row.sourceBody && combat?.actors.some(actor => actor.id === row.id)))
        throw new Error('Authoritative NPC body conflicts with combat presentation')
      this.validateSnapshotObjects(snapshot, map, candidate)
      return { ...candidate, npcs, npcEntities, combat, combatEntities }
    } catch (error) {
      candidate.generated.discard()
      candidate.native.discard()
      candidate.containers.discard()
      candidate.blood.discard()
      throw error
    }
  }

  private validateResourceAllocations(
    snapshot: AuthoritySnapshot,
    map: GameMap,
    registry: ReadonlyMap<string, Entity>,
    maps: ReadonlyMap<string, GameMap>,
    phase: 'initial-before-player' | 'current' = 'current',
  ): void {
    const resources = readResourcesSnapshot(snapshot.resources)
    if (!resources) return
    const controlledId = this.authority?.actorId,
      player = this.player,
      entities = [...registry.values()]
    for (const row of resources?.actors ?? []) {
      if (
        phase === 'initial-before-player' &&
        !player &&
        !this.ready &&
        controlledId !== undefined &&
        row.id === controlledId &&
        snapshot.actors.filter(actor => actor.id === controlledId).length === 1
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
        !this.world.entityManager.captureEntityAllocation(entity).isCurrent()
      )
        throw new Error('Canonical resource actor has no current map allocation')
    }
  }

  private validateInitialAuthorityPlayer(snapshot: AuthoritySnapshot): void {
    const player = this.player,
      controlledId = this.authority?.actorId
    if (
      !player ||
      controlledId === undefined ||
      player.id !== controlledId ||
      player.base.type !== 'Pc' ||
      player.map !== this.map ||
      snapshot.actors.filter(actor => actor.id === controlledId).length !== 1 ||
      !this.world.entityManager.captureEntityAllocation(player).isCurrent()
    )
      throw new Error('Local server controlled actor has no current player allocation')
    this.validateResourceAllocations(snapshot, this.map, this.world.entityManager.entities, new Map())
  }

  private validateSnapshotObjects(
    snapshot: AuthoritySnapshot,
    map: GameMap,
    managed: NpcWorldCandidate,
    phase: 'initial-before-player' | 'current' = 'current',
  ): void {
    const entities = [...managed.entityRegistry.values()],
      generated = new Map(snapshot.generatedNpcs.objects.map(row => [row.id, row]))
    this.validateResourceAllocations(snapshot, map, managed.entityRegistry, managed.maps, phase)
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

  /** Startup has loaded every declared travel map, but has not exposed any of
   * their sectors to the scene. Validate the full roster and active identities
   * in that state so restored inactive-map followers never flash at home. */
  private applyInitialManagedNpcs(snapshot: AuthoritySnapshot): void {
    const candidate = this.prepareNpcWorld(snapshot, this.map)
    let npcs: SnapshotNpc[], entities: Map<string, Entity>, resources: ResourcesSnapshot | undefined
    try {
      npcs = snapshotNpcs(snapshot.npcs)
      entities = this.validateNpcEntities(npcs, this.map, candidate)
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
            (candidate.maps.get(row.id) || entity.map) === this.map,
        )
        if (matching.length !== 1) throw new Error('Unknown authoritative combat actor')
      }
      this.validateSnapshotObjects(snapshot, this.map, candidate, 'initial-before-player')
    } catch (error) {
      candidate.generated.discard()
      candidate.native.discard()
      candidate.containers.discard()
      candidate.blood.discard()
      throw error
    }
    this.commitAuthorityWorldProjection(candidate)
    ;(this.originalNpcLifecycles ??= new OriginalNpcLifecyclePresentation()).apply(npcs, entities, resources)
  }

  private commitAuthorityWorldProjection(candidate: NpcWorldCandidate): void {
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
        this.failedWorldProjections ||= new Set()
        this.failedWorldProjections.add(candidate)
        throw new AggregateError([error, rollbackError], 'Authoritative world projection could not safely roll back')
      }
      generated.discard()
      native.discard()
      containers.discard()
      blood.discard()
      throw error
    }
    this.managedNpcRoster ||= prepared.roster
    this.generatedNpcRoster = generated.roster
    this.nativeItemRoster = native.roster
    this.nativeContainerRoster = containers.roster
    this.nativeBloodRoster = blood.roster
    this.itemLifecycleRoster ||= lifecycle.roster
    this.legacyGroundRoster = lifecycle.legacyRoster
    if (prepared.relocated.size || generated.relocated.size || generated.changed.size || terrain.changed.size) {
      this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
      for (const entity of prepared.relocated) this.npcDirections?.delete(entity.sourcePath)
      for (const entity of generated.relocated) this.npcDirections?.delete(entity.sourcePath)
    }
    if (native.changed.size) this.nativeItemVisualEpoch = (this.nativeItemVisualEpoch || 0) + 1
    if (containers.changed.size) this.nativeContainerVisualEpoch = (this.nativeContainerVisualEpoch || 0) + 1
    if (blood.changed.size) this.nativeBloodVisualEpoch = (this.nativeBloodVisualEpoch || 0) + 1
    // Native publication has no observer callbacks; finish its guarded state
    // before the common Manager registration emits irreversible birth events.
    blood.publish()
    containers.publish()
    native.publish()
    generated.publish()
    this.reconcileManagedNpcSprites()
    this.reconcileItemLifecycleSprites()
    this.reconcileNativeItemSprites()
    this.queueNativeItemVisuals()
    this.reconcileNativeContainerSprites()
    this.reconcileNativeBloodSprites()
    this.queueNativeContainerVisuals()
    this.queueNativeBloodVisuals()
  }

  private reconcileItemLifecycleSprites(): void {
    this.itemSpriteState ||= new WeakMap()
    for (const { entity } of [
      ...(this.itemLifecycleRoster?.values() || []),
      ...(this.legacyGroundRoster?.values() || []),
    ]) {
      const active =
        !this.stopped &&
        !this.mapLoading &&
        entity.map === this.map &&
        entity.ground === true &&
        !entity.base.flags.hasAny(['Destroyed', 'Off', 'DontDraw'])
      const current = entity.visual?.classes.current?.sprite
      for (const sprite of new Set(Object.values(entity.visual?.classes || {}).map(visual => visual.sprite))) {
        if (!sprite) continue
        const iso = sprite.iso,
          visible = active && sprite === current
        if (!visible) {
          if (!this.itemSpriteState.has(iso))
            this.itemSpriteState.set(iso, { renderable: iso.renderable, eventMode: iso.eventMode })
          iso.visible = false
          iso.renderable = false
          iso.eventMode = 'none'
          iso.removeFromParent()
        } else {
          const previous = this.itemSpriteState.get(iso)
          if (previous) {
            iso.renderable = previous.renderable
            iso.eventMode = previous.eventMode
            this.itemSpriteState.delete(iso)
          }
          if (iso.parent !== this.map.objectGroup) this.map.objectGroup.addChild(iso)
          iso.visible = this.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true
          this.scene.roofLayer?.trackEntity?.(entity, sprite)
        }
        sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
      }
      this.guiManager?.setEntityVisibility?.(entity, active)
      if (!active && this.interactionState?.targetId === entity.sourcePath) {
        this.interactionState = null
        this.events.emit('Player:InteractionUpdated', null)
      }
    }
  }

  private nativeItemIsVisible(entity: Entity): boolean {
    const identity = this.nativeItemRoster?.get(entity.sourcePath)
    return (
      !!identity &&
      identity.entity === entity &&
      identity.base === entity.base &&
      identity.visual === entity.visual &&
      this.world?.entityManager.entities.get(identity.runtimeId) === entity &&
      !this.stopped &&
      !this.mapLoading &&
      entity.map === this.map &&
      entity.ground === true &&
      !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
      !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'Off', 'DontDraw'])
    )
  }

  /** Native offsets are screen pixels. The sprite already carries its ART
   * mirror/hotspot correction; preserve that correction while updating the
   * object's offset, instead of adding screen pixels to isometric coordinates. */
  private reconcileNativeItemSprites(only?: Entity, capturePlacement = false): void {
    this.itemSpriteState ||= new WeakMap()
    this.nativeItemSpriteOffsets ||= new WeakMap()
    for (const { entity, visual } of this.nativeItemRoster?.values() || []) {
      if (only && entity !== only) continue
      const active = this.nativeItemIsVisible(entity),
        current = visual.classes.current?.sprite
      for (const sprite of new Set(Object.values(visual.classes).map(value => value.sprite))) {
        if (!sprite) continue
        const iso = sprite.iso
        if (capturePlacement && active && sprite === current && iso.parent && iso.offset) {
          this.nativeItemSpriteOffsets.set(sprite, [
            iso.offset.x - entity.base.offset.x,
            iso.offset.y - entity.base.offset.y,
          ])
        }
        const correction = this.nativeItemSpriteOffsets.get(sprite),
          visible =
            active && sprite === current && !!correction && !!this.map.objectGroup && !this.map.objectGroup.destroyed
        if (!visible) {
          if (!this.itemSpriteState.has(iso))
            this.itemSpriteState.set(iso, { renderable: iso.renderable, eventMode: iso.eventMode })
          iso.visible = false
          iso.renderable = false
          iso.eventMode = 'none'
          iso.removeFromParent()
        } else {
          const previous = this.itemSpriteState.get(iso)
          if (previous) {
            iso.renderable = previous.renderable
            iso.eventMode = previous.eventMode
            this.itemSpriteState.delete(iso)
          }
          if (iso.offset) {
            iso.offset.x = entity.base.offset.x + correction[0]
            iso.offset.y = entity.base.offset.y + correction[1]
          }
          if (iso.parent !== this.map.objectGroup) this.map.objectGroup.addChild(iso)
          iso.visible = this.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true
          this.scene.roofLayer?.trackEntity?.(entity, sprite)
        }
        sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
      }
      this.guiManager?.setEntityVisibility?.(entity, active)
      if (!active && this.interactionState?.targetId === entity.sourcePath) {
        this.interactionState = null
        this.events.emit('Player:InteractionUpdated', null)
      }
    }
  }

  private queueNativeItemVisuals(): void {
    this.nativeItemSpriteLoads ||= new Map()
    this.nativeItemArtFailures ||= new WeakMap()
    if (this.ready && !this.stopped)
      for (const { entity } of this.nativeItemRoster?.values() || []) {
        if (!this.nativeItemIsVisible(entity) || this.nativeItemSpriteLoads.has(entity)) continue
        const failure = this.nativeItemArtFailures.get(entity)
        if (failure) {
          this.onRuntimeError(failure)
          break
        }
        const current = entity.visual?.classes.current?.sprite
        if (current && this.nativeItemSpriteOffsets?.has(current)) continue
        const identity = this.nativeItemRoster!.get(entity.sourcePath)!,
          component = identity.visual,
          map = this.map,
          generation = this.mapGeneration,
          epoch = this.nativeItemVisualEpoch
        if (!map.objectGroup || map.objectGroup.destroyed) continue
        const retained = () =>
          this.nativeItemRoster?.get(identity.publicId)?.entity === entity &&
          entity.base === identity.base &&
          entity.visual === component &&
          this.world?.entityManager.entities.get(identity.runtimeId) === entity
        const task = (async () => {
          await this.scene.addEntity(entity, map.objectGroup)
          if (this.stopped || !retained()) {
            this.hideGeneratedNpcVisual(component)
            return
          }
          if (
            generation === this.mapGeneration &&
            epoch === this.nativeItemVisualEpoch &&
            this.nativeItemIsVisible(entity)
          ) {
            this.reconcileNativeItemSprites(entity, true)
          } else this.reconcileNativeItemSprites(entity)
        })()
          .catch(error => {
            if (!this.stopped && retained()) {
              const failure = new Error(errorMessage(error))
              this.nativeItemArtFailures.set(entity, failure)
              if (this.nativeItemIsVisible(entity)) throw failure
            }
          })
          .finally(() => {
            if (this.stopped || !retained()) this.hideGeneratedNpcVisual(component)
            else this.reconcileNativeItemSprites(entity)
            if (this.nativeItemSpriteLoads.get(entity) !== task) return
            this.nativeItemSpriteLoads.delete(entity)
            if (
              !this.stopped &&
              retained() &&
              this.nativeItemIsVisible(entity) &&
              !this.nativeItemArtFailures.has(entity) &&
              (generation !== this.mapGeneration || epoch !== this.nativeItemVisualEpoch)
            )
              this.queueNativeItemVisuals()
          })
        this.nativeItemSpriteLoads.set(entity, task)
        this.trackNativeItemLoad(task)
        task.catch(error => {
          if (!this.stopped && retained() && this.nativeItemIsVisible(entity)) this.onRuntimeError(error)
        })
      }
    this.nativeItemVisualReady = (async () => {
      // A newer checkpoint/map can replace an in-flight request. Await its
      // replacement too before reporting the accepted native view as ready.
      while (!this.stopped) {
        const active = [...this.nativeItemSpriteLoads]
          .filter(([entity]) => this.nativeItemIsVisible(entity))
          .map(([, task]) => task)
        if (!active.length) return
        await Promise.all(active)
      }
    })()
    this.nativeItemVisualReady.catch(() => {})
  }

  private nativeContainerIsVisible(entity: Entity): boolean {
    const identity = this.nativeContainerRoster?.get(entity.sourcePath)
    return (
      !!identity &&
      identity.entity === entity &&
      identity.base === entity.base &&
      identity.visual === entity.visual &&
      this.world?.entityManager.entities.get(identity.runtimeId) === entity &&
      !this.stopped &&
      !this.mapLoading &&
      entity.map === this.map &&
      entity.ground === true &&
      !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
      !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'Off', 'DontDraw'])
    )
  }

  /** Native offsets are screen pixels. The sprite already carries its ART
   * mirror/hotspot correction; preserve that correction while updating the
   * object's offset, instead of adding screen pixels to isometric coordinates. */
  private reconcileNativeContainerSprites(only?: Entity, capturePlacement = false): void {
    this.nativeContainerSpriteState ||= new WeakMap()
    this.nativeContainerSpriteOffsets ||= new WeakMap()
    for (const { entity, visual } of this.nativeContainerRoster?.values() || []) {
      if (only && entity !== only) continue
      const active = this.nativeContainerIsVisible(entity),
        current = visual.classes.current?.sprite
      for (const sprite of new Set(Object.values(visual.classes).map(value => value.sprite))) {
        if (!sprite) continue
        const iso = sprite.iso
        if (capturePlacement && active && sprite === current && iso.parent && iso.offset) {
          this.nativeContainerSpriteOffsets.set(sprite, [
            iso.offset.x - entity.base.offset.x,
            iso.offset.y - entity.base.offset.y,
          ])
        }
        const correction = this.nativeContainerSpriteOffsets.get(sprite),
          visible =
            active && sprite === current && !!correction && !!this.map.objectGroup && !this.map.objectGroup.destroyed
        if (!visible) {
          if (!this.nativeContainerSpriteState.has(iso))
            this.nativeContainerSpriteState.set(iso, { renderable: iso.renderable, eventMode: iso.eventMode })
          iso.visible = false
          iso.renderable = false
          iso.eventMode = 'none'
          iso.removeFromParent()
        } else {
          const previous = this.nativeContainerSpriteState.get(iso)
          if (previous) {
            iso.renderable = previous.renderable
            iso.eventMode = previous.eventMode
            this.nativeContainerSpriteState.delete(iso)
          }
          if (iso.offset) {
            iso.offset.x = entity.base.offset.x + correction[0]
            iso.offset.y = entity.base.offset.y + correction[1]
          }
          if (iso.parent !== this.map.objectGroup) this.map.objectGroup.addChild(iso)
          iso.visible = this.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true
          this.scene.roofLayer?.trackEntity?.(entity, sprite)
        }
        sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
      }
      this.guiManager?.setEntityVisibility?.(entity, active)
      if (!active && this.interactionState?.targetId === entity.sourcePath) {
        this.interactionState = null
        this.events.emit('Player:InteractionUpdated', null)
      }
    }
  }

  private queueNativeContainerVisuals(): void {
    this.nativeContainerSpriteLoads ||= new Map()
    this.nativeContainerArtFailures ||= new WeakMap()
    if (this.ready && !this.stopped)
      for (const { entity } of this.nativeContainerRoster?.values() || []) {
        if (!this.nativeContainerIsVisible(entity) || this.nativeContainerSpriteLoads.has(entity)) continue
        const failure = this.nativeContainerArtFailures.get(entity)
        if (failure) {
          this.onRuntimeError(failure)
          break
        }
        const current = entity.visual?.classes.current?.sprite
        if (current && this.nativeContainerSpriteOffsets?.has(current)) continue
        const identity = this.nativeContainerRoster!.get(entity.sourcePath)!,
          component = identity.visual,
          map = this.map,
          generation = this.mapGeneration,
          epoch = this.nativeContainerVisualEpoch
        if (!map.objectGroup || map.objectGroup.destroyed) continue
        const retained = () =>
          this.nativeContainerRoster?.get(identity.publicId)?.entity === entity &&
          entity.base === identity.base &&
          entity.visual === component &&
          this.world?.entityManager.entities.get(identity.runtimeId) === entity
        const task = (async () => {
          await this.scene.addEntity(entity, map.objectGroup)
          if (this.stopped || !retained()) {
            this.hideGeneratedNpcVisual(component)
            return
          }
          if (
            generation === this.mapGeneration &&
            epoch === this.nativeContainerVisualEpoch &&
            this.nativeContainerIsVisible(entity)
          ) {
            this.reconcileNativeContainerSprites(entity, true)
          } else this.reconcileNativeContainerSprites(entity)
        })()
          .catch(error => {
            if (!this.stopped && retained()) {
              const failure = new Error(errorMessage(error))
              this.nativeContainerArtFailures.set(entity, failure)
              if (this.nativeContainerIsVisible(entity)) throw failure
            }
          })
          .finally(() => {
            if (this.stopped || !retained()) this.hideGeneratedNpcVisual(component)
            else this.reconcileNativeContainerSprites(entity)
            if (this.nativeContainerSpriteLoads.get(entity) !== task) return
            this.nativeContainerSpriteLoads.delete(entity)
            if (
              !this.stopped &&
              retained() &&
              this.nativeContainerIsVisible(entity) &&
              !this.nativeContainerArtFailures.has(entity) &&
              (generation !== this.mapGeneration || epoch !== this.nativeContainerVisualEpoch)
            )
              this.queueNativeContainerVisuals()
          })
        this.nativeContainerSpriteLoads.set(entity, task)
        this.trackNativeContainerLoad(task)
        task.catch(error => {
          if (!this.stopped && retained() && this.nativeContainerIsVisible(entity)) this.onRuntimeError(error)
        })
      }
    this.nativeContainerVisualReady = (async () => {
      // A newer checkpoint/map can replace an in-flight request. Await its
      // replacement too before reporting the accepted native view as ready.
      while (!this.stopped) {
        const active = [...this.nativeContainerSpriteLoads]
          .filter(([entity]) => this.nativeContainerIsVisible(entity))
          .map(([, task]) => task)
        if (!active.length) return
        await Promise.all(active)
      }
    })()
    this.nativeContainerVisualReady.catch(() => {})
  }

  private nativeBloodIsVisible(entity: Entity): boolean {
    const identity = this.nativeBloodRoster?.get(entity.sourcePath)
    return (
      !!identity &&
      identity.entity === entity &&
      identity.base === entity.base &&
      identity.visual === entity.visual &&
      this.world?.entityManager.entities.get(identity.runtimeId) === entity &&
      !this.stopped &&
      !this.mapLoading &&
      entity.map === this.map &&
      entity.ground === true &&
      !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
      !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'Off', 'DontDraw'])
    )
  }

  /** Native offsets are screen pixels. The sprite already carries its ART
   * mirror/hotspot correction; preserve that correction while updating the
   * object's offset, instead of adding screen pixels to isometric coordinates. */
  private reconcileNativeBloodSprites(only?: Entity, capturePlacement = false): void {
    this.nativeBloodSpriteState ||= new WeakMap()
    this.nativeBloodSpriteOffsets ||= new WeakMap()
    for (const { entity, visual } of this.nativeBloodRoster?.values() || []) {
      if (only && entity !== only) continue
      const active = this.nativeBloodIsVisible(entity),
        current = visual.classes.current?.sprite
      if (current?.artworkReady) current.setFrame(visual.classes.current.frame ?? 0)
      for (const sprite of new Set(Object.values(visual.classes).map(value => value.sprite))) {
        if (!sprite) continue
        const iso = sprite.iso
        if (capturePlacement && active && sprite === current && iso.parent && iso.offset) {
          this.nativeBloodSpriteOffsets.set(sprite, [
            iso.offset.x - entity.base.offset.x,
            iso.offset.y - entity.base.offset.y,
          ])
        }
        const correction = this.nativeBloodSpriteOffsets.get(sprite),
          visible =
            active && sprite === current && !!correction && !!this.map.objectGroup && !this.map.objectGroup.destroyed
        if (!visible) {
          if (!this.nativeBloodSpriteState.has(iso))
            this.nativeBloodSpriteState.set(iso, { renderable: iso.renderable, eventMode: iso.eventMode })
          iso.visible = false
          iso.renderable = false
          iso.eventMode = 'none'
          iso.removeFromParent()
        } else {
          const previous = this.nativeBloodSpriteState.get(iso)
          if (previous) {
            iso.renderable = previous.renderable
            iso.eventMode = previous.eventMode
            this.nativeBloodSpriteState.delete(iso)
          }
          // Blood is a presentation-only Scenery replica, never a pointer target.
          iso.eventMode = 'none'
          if (iso.offset) {
            iso.offset.x = entity.base.offset.x + correction[0]
            iso.offset.y = entity.base.offset.y + correction[1]
          }
          if (iso.parent !== this.map.objectGroup) this.map.objectGroup.addChild(iso)
          iso.visible = this.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true
          this.scene.roofLayer?.trackEntity?.(entity, sprite)
        }
        sprite.setPosition(entity.base.location.x * 40, entity.base.location.y * 40)
      }
      this.guiManager?.setEntityVisibility?.(entity, active)
      if (!active && this.interactionState?.targetId === entity.sourcePath) {
        this.interactionState = null
        this.events.emit('Player:InteractionUpdated', null)
      }
    }
  }

  private queueNativeBloodVisuals(): void {
    this.nativeBloodSpriteLoads ||= new Map()
    this.nativeBloodArtFailures ||= new WeakMap()
    if (this.ready && !this.stopped)
      for (const { entity } of this.nativeBloodRoster?.values() || []) {
        if (!this.nativeBloodIsVisible(entity) || this.nativeBloodSpriteLoads.has(entity)) continue
        const failure = this.nativeBloodArtFailures.get(entity)
        if (failure) {
          this.onRuntimeError(failure)
          break
        }
        const current = entity.visual?.classes.current?.sprite
        if (current && this.nativeBloodSpriteOffsets?.has(current)) continue
        const identity = this.nativeBloodRoster!.get(entity.sourcePath)!,
          component = identity.visual,
          map = this.map,
          generation = this.mapGeneration,
          epoch = this.nativeBloodVisualEpoch
        if (!map.objectGroup || map.objectGroup.destroyed) continue
        const retained = () =>
          this.nativeBloodRoster?.get(identity.publicId)?.entity === entity &&
          entity.base === identity.base &&
          entity.visual === component &&
          this.world?.entityManager.entities.get(identity.runtimeId) === entity
        const task = (async () => {
          await this.scene.addEntity(entity, map.objectGroup)
          if (this.stopped || !retained()) {
            this.hideGeneratedNpcVisual(component)
            return
          }
          if (
            generation === this.mapGeneration &&
            epoch === this.nativeBloodVisualEpoch &&
            this.nativeBloodIsVisible(entity)
          ) {
            this.reconcileNativeBloodSprites(entity, true)
          } else this.reconcileNativeBloodSprites(entity)
        })()
          .catch(error => {
            if (!this.stopped && retained()) {
              const failure = new Error(errorMessage(error))
              this.nativeBloodArtFailures.set(entity, failure)
              if (this.nativeBloodIsVisible(entity)) throw failure
            }
          })
          .finally(() => {
            if (this.stopped || !retained()) this.hideGeneratedNpcVisual(component)
            else this.reconcileNativeBloodSprites(entity)
            if (this.nativeBloodSpriteLoads.get(entity) !== task) return
            this.nativeBloodSpriteLoads.delete(entity)
            if (
              !this.stopped &&
              retained() &&
              this.nativeBloodIsVisible(entity) &&
              !this.nativeBloodArtFailures.has(entity) &&
              (generation !== this.mapGeneration || epoch !== this.nativeBloodVisualEpoch)
            )
              this.queueNativeBloodVisuals()
          })
        this.nativeBloodSpriteLoads.set(entity, task)
        this.trackNativeBloodLoad(task)
        task.catch(error => {
          if (!this.stopped && retained() && this.nativeBloodIsVisible(entity)) this.onRuntimeError(error)
        })
      }
    this.nativeBloodVisualReady = (async () => {
      // A newer checkpoint/map can replace an in-flight request. Await its
      // replacement too before reporting the accepted native view as ready.
      while (!this.stopped) {
        const active = [...this.nativeBloodSpriteLoads]
          .filter(([entity]) => this.nativeBloodIsVisible(entity))
          .map(([, task]) => task)
        if (!active.length) return
        await Promise.all(active)
      }
    })()
    this.nativeBloodVisualReady.catch(() => {})
  }

  /** Cached artwork belongs to the same NPC instance across maps. An older
   * atlas promise can finish at any time; always attach using current placement,
   * never the map captured by that promise. Inactive sprites stay hidden. */
  private reconcileManagedNpcSprites(only?: Entity): void {
    for (const { entity } of [
      ...(this.managedNpcRoster?.values() || []),
      ...(this.generatedNpcRoster?.values() || []),
    ]) {
      if (only && only !== entity) continue
      const map = entity.map as ClientMap,
        current = entity.visual?.classes.current?.sprite
      const active = !this.stopped && entity.map === this.map && !this.mapLoading
      const generatedOff = this.generatedNpcRoster?.has(entity.sourcePath) && entity.scriptOff === true
      for (const sprite of new Set(Object.values(entity.visual?.classes || {}).map(visual => visual.sprite))) {
        if (!sprite) continue
        if (sprite !== current || this.stopped || generatedOff || !map.objectGroup || map.objectGroup.destroyed)
          sprite.iso.removeFromParent()
        else if (sprite.iso.parent !== map.objectGroup) map.objectGroup.addChild(sprite.iso)
        if (active && sprite === current) this.scene.roofLayer?.trackEntity?.(entity, sprite)
        if (!active || !this.npcPoses?.has(entity.sourcePath))
          sprite.setPosition(
            entity.base.location.x * 40 + (entity.base.offset?.x || 0),
            entity.base.location.y * 40 + (entity.base.offset?.y || 0),
          )
        sprite.iso.visible =
          active &&
          sprite === current &&
          !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
          !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
          (this.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true)
      }
    }
  }

  private validateNpcEntities(
    rows: SnapshotNpc[],
    map: GameMap = this.map,
    managed?: NpcWorldCandidate,
  ): Map<string, Entity> {
    const entities = new Map<string, Entity>()
    for (const row of rows) {
      const matching = [...(managed?.entityRegistry || this.world.entityManager.entities).values()].filter(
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

  private validateCombatEntities(
    snapshot: CombatSnapshot | undefined,
    map: GameMap = this.map,
    managed?: NpcWorldCandidate,
    sameTimeline = true,
  ): Map<string, Entity> {
    const result = new Map<string, Entity>()
    if (!snapshot) return result
    if (
      sameTimeline &&
      (this.combatMapId === undefined || this.combatMapId === map.id) &&
      this.combatProjection &&
      (snapshot.epoch < this.combatProjection.epoch ||
        (snapshot.epoch === this.combatProjection.epoch && snapshot.clockMs < this.combatProjection.clockMs))
    )
      throw new Error('Authoritative combat timeline regressed')
    if (!snapshot.actors.some(row => row.id === this.player.id))
      throw new Error('Combat snapshot omitted the controlled actor')
    for (const row of snapshot.actors) {
      if (row.id === this.player.id) {
        result.set(row.id, this.player)
        continue
      }
      const matching = [...(managed?.entityRegistry || this.world.entityManager.entities).values()].filter(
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

  private applyCombatProjection(snapshot: CombatSnapshot | undefined, entities: ReadonlyMap<string, Entity>): void {
    this.combatPoseStarts ||= new Map()
    const changedMap = this.combatMapId !== undefined && this.combatMapId !== this.map?.id
    const restored =
      !!this.combatProjection && !!snapshot && (changedMap || snapshot.epoch !== this.combatProjection.epoch)
    if (this.combatProjection && (changedMap || snapshot?.epoch !== this.combatProjection.epoch)) {
      this.combatPoseStarts.clear()
      this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
    }
    for (const [id, entity] of this.combatEntities || []) if (!entities.has(id)) delete entity.combatLife
    this.combatProjection = snapshot
    this.combatEntities = entities
    this.combatMapId = this.map?.id
    if (!snapshot) return
    for (const row of snapshot.actors) {
      Object.defineProperty(entities.get(row.id)!, 'combatLife', {
        value: row.life,
        writable: true,
        configurable: true,
        enumerable: true,
      })
      const identity = this.combatIdentity(row),
        previous = this.combatPoseStarts.get(row.id)
      if (previous?.identity !== identity)
        this.combatPoseStarts.set(row.id, {
          identity,
          clockMs: snapshot.clockMs,
          ...(restored && row.life !== 'conscious' ? { terminal: true } : {}),
        })
    }
  }

  private combatIdentity(actor: CombatActor): string {
    return JSON.stringify([
      this.combatProjection?.epoch ?? 0,
      actor.pose,
      actor.life,
      actor.action?.id ?? null,
      actor.pose === 'Hit' ? [actor.health, actor.fatigue] : null,
    ])
  }

  private combatAnimation(
    actor: CombatActor | undefined,
    moving: boolean,
    mode: 'walk' | 'run' | 'vault' = 'walk',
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
                : 'Walk'
            : 'Stand'
  }

  private combatDirection(actor: CombatActor | undefined): string | undefined {
    if (!actor?.action) return undefined
    const origin = this.combatEntities?.get(actor.id)?.base.location,
      target = this.combatEntities?.get(actor.action.targetId)?.base.location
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
    const lag =
      this.authorityState?.pause?.paused || this.authorityState?.checkpoint?.busy
        ? 0
        : Math.max(0, performance.now() - this.authorityReceivedAt)
    const clock = snapshot.clockMs + lag * COMBAT_GAME_TIME_SCALE
    for (const actor of snapshot.actors) {
      const entity = this.combatEntities.get(actor.id),
        visual = entity?.visual?.classes.current,
        sprite = visual?.sprite
      if (
        !sprite ||
        sprite.loading ||
        sprite.totalFrames < 1 ||
        visual?.animation !== this.combatAnimation(actor, false)
      )
        continue
      const facing = this.combatDirection(actor)
      if (facing) sprite.stage = facing
      if (actor.pose === 'Attack' && actor.action)
        sprite.setFrame(combatAnimationFrame(actor.action, clock, sprite.totalFrames, sprite.triggerFrame))
      else if (['Hit', 'Unconscious', 'Death'].includes(actor.pose) || actor.life !== 'conscious') {
        const pose = this.combatPoseStarts.get(actor.id),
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

  private applyNpcPoses(rows: SnapshotNpc[], entities: ReadonlyMap<string, Entity>): void {
    for (const row of rows)
      if (row.sourceBody) {
        const entity = entities.get(row.id)
        if (!entity) throw new Error('Authoritative NPC body has no loaded entity')
        originalNpcBodyVisual(entity, row.sourceBody)
        if (this.combatProjection?.actors.some(actor => actor.id === row.id))
          throw new Error('Authoritative NPC body conflicts with combat presentation')
      }
    ;(this.originalNpcLifecycles ??= new OriginalNpcLifecyclePresentation()).apply(rows, entities, this.resourceState)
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
      const previous = entity.base.location,
        next = new Location(row.location)
      if (!previous.equals(next)) {
        this.map.moveEntity(entity, previous, next)
        previous.set(row.location)
      }
      if (row.movement)
        this.npcDirections.set(
          row.id,
          String(
            Location.velocityToDirection(
              Location.calculateVelocity(new Location(row.movement.from), new Location(row.movement.to)),
            ),
          ),
        )
      else if (row.sourcePose) this.npcDirections.set(row.id, ORIGINAL_ART_DIRECTIONS[row.sourcePose.direction])
      else if (row.sourceBody) this.npcDirections.set(row.id, originalNpcBodySelection(row.sourceBody).stage)
      this.queueNpcAnimation(entity)
    }
    this.npcVisualReady = this.waitNpcVisuals()
    const epoch = this.npcVisualEpoch || 0
    this.npcVisualReady.catch(error => {
      if (!this.stopped && epoch === (this.npcVisualEpoch || 0)) this.onRuntimeError(error)
    })
    this.updateNpcPresentation()
  }

  private async waitNpcVisuals(): Promise<void> {
    // A completed request can enqueue a replacement after a checkpoint epoch.
    // Do not acknowledge the restored view until that replacement also loads.
    while (!this.stopped && this.npcSpriteLoads.size) await Promise.all([...this.npcSpriteLoads.values()])
  }

  private queueNpcAnimation(entity: Entity): void {
    if (!entity.visual || this.npcSpriteLoads.has(entity) || (entity.scriptOff ?? entity.base.flags.has('Off'))) return
    const component = entity.visual,
      allocation = entity.manager.captureEntityAllocation(entity)
    const owned = () => allocation.isCurrent() && entity.visual === component
    const generated = this.generatedNpcRoster?.get(entity.sourcePath)?.entity === entity
    const epoch = this.npcVisualEpoch || 0
    const task = (async () => {
      if (!component.classes.current?.sprite) {
        const pending = this.scriptSpriteLoads?.get(entity)
        if (pending) await pending
        else await this.scene.addEntity(entity, this.map.objectGroup)
      }
      if (!owned()) return
      if (this.stopped && generated) this.hideGeneratedNpcVisual(component)
      else this.reconcileManagedNpcSprites(entity)
      while (
        owned() &&
        !this.stopped &&
        epoch === (this.npcVisualEpoch || 0) &&
        this.npcEntities.get(entity.sourcePath) === entity
      ) {
        const row = this.npcPoses.get(entity.sourcePath)
        const visual = component.classes.current,
          sprite = visual?.sprite
        if (!row || !sprite) return
        // Initial Scene acquisition and native pose playback share one Sprite.
        // Do not force a replacement merely because that first load is pending.
        if (sprite.loading) {
          if (!(await sprite.whenReady())) return
          if (
            !owned() ||
            this.stopped ||
            epoch !== (this.npcVisualEpoch || 0) ||
            entity.visual !== component ||
            this.npcEntities.get(entity.sourcePath) !== entity
          )
            return
          continue // consume the latest row/visual after the provider boundary
        }
        const combat = this.combatProjection?.actors.find(actor => actor.id === row.id)
        if (row.sourceBody) {
          if (combat) throw new Error('Authoritative NPC body conflicts with combat presentation')
          const contentIdentity = row.sourceBody.contentIdentity,
            bodyCurrent = () =>
              owned() &&
              !this.stopped &&
              epoch === (this.npcVisualEpoch || 0) &&
              entity.map === this.map &&
              this.npcEntities.get(entity.sourcePath) === entity &&
              this.npcPoses.get(entity.sourcePath)?.sourceBody?.contentIdentity === contentIdentity
          if (!(await prepareOriginalNpcBodyClips(entity, row.sourceBody, sprite, bodyCurrent))) return
          if (!bodyCurrent()) return
          const latest = this.npcPoses.get(entity.sourcePath)
          if (latest !== row) continue // acquire once, consume the newest real packet
          const selected = originalNpcBodyVisual(entity, row.sourceBody)
          if (originalNpcBodyClipReady(sprite, row.sourceBody)) break
          await sprite.change(selected)
          if (!owned()) return
          continue // a newer committed body frame can arrive during loading
        }
        const gait = row.sourcePose?.animation?.mode ?? row.movement?.mode
        const animation = this.combatAnimation(
          combat,
          row.sourcePose ? row.sourcePose.animation !== null : !!row.movement,
          gait,
        )
        const stage =
          this.combatDirection(combat) ||
          (row.sourcePose ? ORIGINAL_ART_DIRECTIONS[row.sourcePose.direction] : this.npcDirections.get(row.id)) ||
          String(visual.stage || 'SouthEast')
        const poseIdentity = combat ? this.combatIdentity(combat) : ''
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
        if (combat && !this.stopped && epoch === (this.npcVisualEpoch || 0)) sprite.meta.combatIdentity = poseIdentity
      }
      if (owned() && !this.stopped && epoch === (this.npcVisualEpoch || 0)) this.updateNpcPresentation()
    })()
      .catch(error => {
        if (owned() && !this.stopped && epoch === (this.npcVisualEpoch || 0)) throw error
      })
      .finally(() => {
        if (owned()) {
          if (this.stopped && generated) this.hideGeneratedNpcVisual(component)
          else this.reconcileManagedNpcSprites(entity)
        }
        if (this.npcSpriteLoads.get(entity) !== task) return
        this.npcSpriteLoads.delete(entity)
        // An epoch can change while an atlas is loading. Finish the old request,
        // then reconcile the current pose without attaching an obsolete sprite.
        if (
          owned() &&
          !this.stopped &&
          epoch !== (this.npcVisualEpoch || 0) &&
          this.npcEntities.get(entity.sourcePath) === entity
        )
          this.queueNpcAnimation(entity)
      })
    this.npcSpriteLoads.set(entity, task)
    this.trackGeneratedNpcLoad(entity, task)
    task.catch(error => {
      if (owned() && !this.stopped && epoch === (this.npcVisualEpoch || 0)) this.onRuntimeError(error)
    })
  }

  updateNpcPresentation(elapsedMs = 0): void {
    const paused = this.authorityState?.pause?.paused === true
    this.originalNpcLifecycles?.refreshSprites()
    for (const [id, row] of this.npcPoses || []) {
      const entity = this.npcEntities.get(id),
        sprite = entity?.visual?.classes.current?.sprite
      if (!entity || !sprite) continue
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
        const lag = paused ? 0 : Math.min(150, Math.max(0, performance.now() - this.authorityReceivedAt))
        const fraction = Math.min(1, (row.movement.elapsedMs + lag) / row.movement.durationMs)
        x += (row.movement.to[0] - row.movement.from[0]) * fraction
        y += (row.movement.to[1] - row.movement.from[1]) * fraction
      }
      if (!row.sourcePose && !row.sourceBody) {
        sprite.setPosition(x * 40 + (entity.base.offset?.x || 0), y * 40 + (entity.base.offset?.y || 0))
        if (!paused && elapsedMs > 0 && !sprite.loading && !(entity.scriptOff ?? entity.base.flags.has('Off')))
          sprite.update(elapsedMs)
      }
      sprite.iso.visible =
        entity.map === this.map &&
        !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
        !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
        (this.scene.roofLayer?.isInteriorVisible(entity.base.location, true) ?? true)
    }
  }

  private originalFloatingSpeechMatches(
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
  private disposeOriginalFloatingSpeech(preserve?: AuthoritySnapshot): void {
    const controller = this.originalFloatingSpeech
    this.originalFloatingSpeech = undefined
    this.originalFloatingSpeechContext = undefined
    this.originalFloatingSpeechPending = (this.originalFloatingSpeechPending ?? []).filter(row =>
      this.originalFloatingSpeechMatches(row.event, preserve),
    )
    this.originalFloatingSpeechVisualReady = Promise.resolve()
    controller?.dispose()
  }
  private applyOriginalFloatingSpeechProjection(snapshot: AuthoritySnapshot): void {
    if (snapshot.originalFloatingSpeech === undefined) {
      this.disposeOriginalFloatingSpeech()
      return
    }
    const state = readOriginalFloatingSpeechState(snapshot.originalFloatingSpeech),
      world = this.world,
      map = this.map,
      root = map.rootGroup,
      parent = this.scene.pixi?.stage
    const mapEpoch = snapshot.mapEpoch
    if (typeof mapEpoch !== 'number' || !Number.isSafeInteger(mapEpoch) || mapEpoch < 1 || snapshot.mapId !== map.id)
      throw new Error('Original floating-speech map epoch is unsupported')
    if (!root || root.destroyed || !parent || parent.destroyed)
      throw new Error('Original floating-speech map renderer is not ready')
    let context = this.originalFloatingSpeechContext
    if (!context) {
      context = { world, map, scriptEpoch: snapshot.scriptEpoch, mapEpoch, sessionId: state.sessionId }
      this.originalFloatingSpeechContext = context
      const retained = context,
        manager = world.entityManager,
        registry = manager.entities
      const current = () =>
        !this.stopped &&
        this.originalFloatingSpeechContext === retained &&
        this.world === world &&
        this.gameEngine.world === world &&
        this.map === map &&
        map.world === world &&
        world.entityManager === manager &&
        manager.entities === registry &&
        world.maps.get(map.id!) === map &&
        map.rootGroup === root &&
        !root.destroyed &&
        this.scene.pixi?.stage === parent &&
        !parent.destroyed &&
        this.authorityState?.mapId === map.id &&
        this.authorityState?.scriptEpoch === retained.scriptEpoch &&
        this.authorityState?.mapEpoch === retained.mapEpoch &&
        this.authorityState?.originalFloatingSpeech?.sessionId === retained.sessionId
      this.originalFloatingSpeechVisualReady = loadClientOriginalFloatingSpeechFont(this.assetLoader, state)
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
                const projected = this.npcEntities?.get(row.id) ?? this.combatEntities?.get(row.id)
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
                    !!this.authorityState?.originalFloatingSpeech?.actors.some(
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
          this.originalFloatingSpeech = controller
          const latest = this.authorityState!
          controller.synchronize(readOriginalFloatingSpeechState(latest.originalFloatingSpeech!), {
            revision: latest.revision,
            scriptEpoch: retained.scriptEpoch,
            mapEpoch: retained.mapEpoch,
            mapId: map.id!,
          })
        })
        .catch(error => {
          if (this.originalFloatingSpeechContext === retained && !this.stopped) this.onRuntimeError(error)
        })
    } else
      this.originalFloatingSpeech?.synchronize(state, {
        revision: snapshot.revision,
        scriptEpoch: snapshot.scriptEpoch,
        mapEpoch,
        mapId: snapshot.mapId,
      })
  }
  receiveOriginalFloatingSpeech(value: OriginalFloatingSpeechEnvelope, receivedAt: number): void {
    const event = readOriginalFloatingSpeechEnvelope(value),
      snapshot = this.authority?.snapshot ?? this.authorityState
    if (this.stopped || !this.originalFloatingSpeechMatches(event, snapshot)) return
    if (!Number.isInteger(receivedAt) || receivedAt < 0 || receivedAt > 0xffffffff)
      throw new Error('Original floating-speech receipt clock is unsupported')
    const pending = (this.originalFloatingSpeechPending ??= [])
    if (pending.length >= 256) throw new Error('Original floating-speech pending channel exhausted')
    pending.push({ event, receivedAt })
  }
  /** Called after viewport updates and before the actual full-frame render. */
  renderOriginalFloatingSpeech(now: number, view: OriginalFloatingSpeechViewport): void {
    const controller = this.originalFloatingSpeech
    if (!controller || this.stopped || this.mapLoading) return
    const pending = this.originalFloatingSpeechPending
    this.originalFloatingSpeechPending = []
    for (const row of pending) {
      if (this.originalFloatingSpeech !== controller) return
      if (this.originalFloatingSpeechMatches(row.event, this.authorityState))
        controller.accept(row.event, row.receivedAt, view)
      else if (this.originalFloatingSpeechMatches(row.event, this.authority?.snapshot))
        this.originalFloatingSpeechPending.push(row)
    }
    if (this.originalFloatingSpeech === controller) controller.frame(now, view)
  }

  private disposeObjectLights(): void {
    const adapter = this.objectLightAdapter
    this.objectLightAdapter = undefined
    this.objectLightContext = undefined
    this.objectLightVisualReady = Promise.resolve()
    adapter?.dispose()
  }

  private disposeScriptEyeCandy(clearPending = true): void {
    const controller = this.scriptEyeCandy,
      groups = this.scriptEyeCandyGroups
    this.scriptEyeCandy = undefined
    this.scriptEyeCandyGroups = undefined
    this.scriptEyeCandyContext = undefined
    if (clearPending) this.scriptEyeCandyPending = []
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

  private applyScriptEyeCandyProjection(snapshot: AuthoritySnapshot): void {
    this.eyeCandyRemovalPending = (this.eyeCandyRemovalPending ?? []).filter(
      event =>
        event.epoch === snapshot.scriptEpoch && event.mapId === snapshot.mapId && event.mapEpoch === snapshot.mapEpoch,
    )
    if (!snapshot.scriptEyeCandy?.catalog && !snapshot.spellEyeCandy?.catalog) this.eyeCandyRemovalPending = []
    if (snapshot.scriptEyeCandy?.catalog && snapshot.spellEyeCandy?.catalog) {
      this.disposeScriptEyeCandy(false)
      return
    }
    if (snapshot.scriptEyeCandy === undefined) {
      this.disposeScriptEyeCandy()
      return
    }
    const state = readScriptEyeCandyState(snapshot.scriptEyeCandy)
    if (!state.catalog) {
      this.disposeScriptEyeCandy()
      return
    }
    const world = this.world,
      map = this.map,
      root = map.rootGroup,
      previous = this.scriptEyeCandyContext
    if (!root || root.destroyed) throw new Error('Script EyeCandy map renderer is not ready')
    if (
      !previous ||
      previous.world !== world ||
      previous.map !== map ||
      previous.epoch !== snapshot.scriptEpoch ||
      previous.mapEpoch !== snapshot.mapEpoch
    ) {
      this.disposeScriptEyeCandy(false)
      const context = { world, map, epoch: snapshot.scriptEpoch, mapEpoch: snapshot.mapEpoch },
        manager = world.entityManager
      const groups = createScriptEyeCandySpriteGroups(root)
      this.scriptEyeCandyContext = context
      this.scriptEyeCandyGroups = groups
      const current = () =>
        !this.stopped &&
        this.scriptEyeCandyContext === context &&
        this.world === world &&
        this.gameEngine.world === world &&
        this.map === map &&
        world.maps.get(map.id!) === map &&
        map.rootGroup === root &&
        !root.destroyed &&
        !groups.disposed &&
        this.authorityState?.scriptEpoch === context.epoch &&
        this.authorityState?.mapEpoch === context.mapEpoch
      this.scriptEyeCandy = new ClientScriptEyeCandy({
        epoch: context.epoch,
        mapId: map.id!,
        mapEpoch: context.mapEpoch,
        isCurrent: current,
        load: createScriptEyeCandyResourceLoader(this.assetLoader),
        create: (kind, slot) => groups.create(kind, slot),
        actor: (id, incarnation): ScriptEyeCandyActorBinding | null => {
          if (
            !current() ||
            !this.authorityState?.scriptEyeCandy?.actors.some(row => row.id === id && row.incarnation === incarnation)
          )
            return null
          const entity =
            id === this.player?.id
              ? this.player
              : (this.combatEntities?.get(id) ?? this.npcEntities?.get(id) ?? manager.entities.get(id))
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
            !!this.authorityState?.scriptEyeCandy?.actors.some(row => row.id === id && row.incarnation === incarnation)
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
                (this.scene.roofLayer?.isInteriorVisible(base.location, true) ?? true),
            }
            return last
          }
          if (!entity.visual?.classes.current?.sprite?.iso?.parent) return null
          return { allocation: entity, isCurrent, pose }
        },
        fault: error => {
          if (this.scriptEyeCandyContext === context && !this.stopped) this.onRuntimeError(error)
        },
      })
    }
    const controller = this.scriptEyeCandy!
    controller.synchronize(state, snapshot.revision)
    if (this.scriptEyeCandy !== controller) return
    const pending = this.scriptEyeCandyPending ?? []
    this.scriptEyeCandyPending = []
    const actions: EyeCandyPlaybackAction[] = [
      ...pending.map(event => ({ namespace: 'script' as const, event })),
      ...(this.eyeCandyRemovalPending ?? []).map(event => ({ namespace: 'overlay' as const, event })),
    ]
    this.eyeCandyRemovalPending = []
    for (const action of actions.sort((a, b) => a.event.sequence - b.event.sequence)) {
      if (this.scriptEyeCandy !== controller) break
      if (action.namespace === 'overlay') controller.acceptRemoval(action.event)
      else controller.accept(action.event)
    }
  }

  receiveScriptEyeCandy(value: ScriptEyeCandyEvent): void {
    const event = readScriptEyeCandyEvent(value),
      snapshot = this.authority?.snapshot ?? this.authorityState
    if (this.stopped || !snapshot || event.epoch < snapshot.scriptEpoch) return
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
      this.spellEyeCandyShared &&
      this.spellEyeCandy &&
      this.spellEyeCandyContext?.epoch === event.epoch &&
      this.spellEyeCandyContext.mapEpoch === event.mapEpoch &&
      this.spellEyeCandyContext.map.id === event.mapId
    ) {
      this.spellEyeCandy.accept({ namespace: 'script', event })
      return
    }
    if (
      !snapshot.spellEyeCandy?.catalog &&
      this.scriptEyeCandy &&
      this.scriptEyeCandyContext?.epoch === event.epoch &&
      this.scriptEyeCandyContext.mapEpoch === event.mapEpoch &&
      this.scriptEyeCandyContext.map.id === event.mapId
    ) {
      this.scriptEyeCandy.accept(event)
      return
    }
    const pending = (this.scriptEyeCandyPending ??= [])
    if (
      pending.length +
        (snapshot.spellEyeCandy?.catalog ? (this.spellEyeCandyPending?.length ?? 0) : 0) +
        (this.eyeCandyRemovalPending?.length ?? 0) >=
      1000
    )
      throw new Error('Script EyeCandy map attachment queue exhausted')
    pending.push(event)
  }
  scriptEyeCandySnapshot() {
    return this.scriptEyeCandy?.snapshot() ?? (this.spellEyeCandyShared ? this.spellEyeCandy?.snapshot() : null) ?? null
  }

  private disposeSpellEyeCandy(clearPending = true): void {
    const controller = this.spellEyeCandy,
      original = this.originalOverlayPlayback,
      groups = this.spellEyeCandyGroups,
      resources = this.spellEyeCandyResources
    this.originalOverlayPlayback = undefined
    this.spellEyeCandy = undefined
    this.spellEyeCandyGroups = undefined
    this.spellEyeCandyResources = undefined
    this.spellEyeCandyContext = undefined
    this.spellEyeCandyShared = false
    if (clearPending) this.spellEyeCandyPending = []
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

  private applySpellEyeCandyProjection(snapshot: AuthoritySnapshot): void {
    if (snapshot.spellEyeCandy === undefined) {
      this.disposeSpellEyeCandy()
      return
    }
    const state = readSpellEyeCandyState(snapshot.spellEyeCandy)
    if (!state.catalog) {
      this.disposeSpellEyeCandy()
      return
    }
    const source =
      snapshot.originalOverlays === undefined ? null : readOriginalOverlayPresentation(snapshot.originalOverlays)
    const shared = snapshot.scriptEyeCandy?.catalog
      ? readEyeCandyPlaybackState({ script: snapshot.scriptEyeCandy, spell: state })
      : null
    const world = this.world,
      map = this.map,
      root = map.rootGroup,
      previous = this.spellEyeCandyContext
    if (!root || root.destroyed) throw new Error('Script EyeCandy map renderer is not ready')
    if (
      !previous ||
      previous.world !== world ||
      previous.map !== map ||
      previous.epoch !== snapshot.scriptEpoch ||
      previous.mapEpoch !== snapshot.mapEpoch ||
      this.spellEyeCandyShared !== !!shared ||
      !!this.originalOverlayPlayback !== !!source
    ) {
      this.disposeSpellEyeCandy(false)
      const context = { world, map, epoch: snapshot.scriptEpoch, mapEpoch: snapshot.mapEpoch },
        manager = world.entityManager,
        sourceRegistry = source ? manager.entities : null
      const groups = createScriptEyeCandySpriteGroups(root)
      this.spellEyeCandyContext = context
      this.spellEyeCandyGroups = groups
      this.spellEyeCandyShared = !!shared
      const admittedActor = (id: string, incarnation: string) =>
        !!this.authorityState?.spellEyeCandy?.actors.some(row => row.id === id && row.incarnation === incarnation) &&
        (!shared ||
          !!this.authorityState?.scriptEyeCandy?.actors.some(row => row.id === id && row.incarnation === incarnation))
      const current = () =>
        !this.stopped &&
        this.spellEyeCandyContext === context &&
        this.world === world &&
        this.gameEngine.world === world &&
        world.entityManager === manager &&
        (!source || manager.entities === sourceRegistry) &&
        this.map === map &&
        world.maps.get(map.id!) === map &&
        map.rootGroup === root &&
        !root.destroyed &&
        !groups.disposed &&
        this.authorityState?.scriptEpoch === context.epoch &&
        this.authorityState?.mapEpoch === context.mapEpoch
      const resources = createPreparedSpellEyeCandyResources(this.assetLoader, state.catalog)
      void resources.ready.catch(error => {
        if (this.spellEyeCandyContext !== context || this.stopped) return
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
          if (current()) this.onRuntimeError(cause)
        } catch (failure) {
          // Normal stop clears the old context; a reentrant observer may have
          // installed a defined replacement which this old failure cannot edit.
          if (this.spellEyeCandyContext && this.spellEyeCandyContext !== context) return
          // The genuine hook records its terminal cause first. Late observer
          // detail is best effort, including non-coercible thrown values; this
          // detached catch handler must itself always resolve.
          try {
            this.runtimeError = `${this.runtimeError || diagnostic(error, 'Spell resource preparation failed')}; spell resource error observer failed: ${diagnostic(failure, 'Unprintable observer failure')}`
          } catch {}
        }
      })
      if (!current()) {
        resources.dispose()
        return
      }
      this.spellEyeCandyResources = resources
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
            id === this.player?.id ? this.player : (this.combatEntities?.get(id) ?? this.npcEntities?.get(id))
          // Fixed retail objects are indexed by basename in Manager, while
          // authority IDs are full source paths. Resolve that path uniquely and
          // retain the actual Manager allocation for the whole playback lease.
          const matches =
            id === this.player?.id
              ? [this.player]
              : [...manager.entities.values()].filter(entity => entity.sourcePath === id)
          if (matches.length !== 1 || (projected && projected !== matches[0])) return null
          const entity = matches[0]!
          if (
            entity.manager !== manager ||
            entity.map !== map ||
            !entity.base ||
            !entity.critter ||
            (entity !== this.player && entity.sourcePath !== id) ||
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
                (this.scene.roofLayer?.isInteriorVisible(base.location, true) ?? true),
            }
            return last
          }
          if (!entity.visual?.classes.current?.sprite?.iso?.parent) return null
          return { allocation: entity, isCurrent, pose }
        },
        fault: error => {
          if (this.spellEyeCandyContext === context && !this.stopped) this.onRuntimeError(error)
        },
      }
      this.spellEyeCandy = new Controller(host)
      if (source) this.originalOverlayPlayback = new ClientOriginalOverlayPlayback(host)
    }
    const controller = this.spellEyeCandy!
    controller.synchronize(shared ?? state, snapshot.revision)
    if (this.spellEyeCandy !== controller) return
    if (source) {
      this.originalOverlayPlayback!.synchronize(source, state, snapshot.revision)
      this.spellEyeCandyPending = []
      this.scriptEyeCandyPending = []
      this.eyeCandyRemovalPending = []
      return
    }
    const pending = this.spellEyeCandyPending ?? []
    this.spellEyeCandyPending = []
    if (shared) {
      const combined: EyeCandyPlaybackAction[] = [
        ...(this.scriptEyeCandyPending ?? []).map(event => ({ namespace: 'script' as const, event })),
        ...pending.map(event => ({ namespace: 'spell' as const, event })),
        ...(this.eyeCandyRemovalPending ?? []).map(event => ({ namespace: 'overlay' as const, event })),
      ].sort((a, b) => a.event.sequence - b.event.sequence)
      this.scriptEyeCandyPending = []
      this.eyeCandyRemovalPending = []
      for (const event of combined) {
        if (this.spellEyeCandy !== controller) break
        controller.accept(event)
      }
    } else {
      const actions: EyeCandyPlaybackAction[] = [
        ...pending.map(event => ({ namespace: 'spell' as const, event })),
        ...(this.eyeCandyRemovalPending ?? []).map(event => ({ namespace: 'overlay' as const, event })),
      ]
      this.eyeCandyRemovalPending = []
      for (const action of actions.sort((a, b) => a.event.sequence - b.event.sequence)) {
        if (this.spellEyeCandy !== controller) break
        if (action.namespace === 'overlay') controller.acceptRemoval(action.event)
        else controller.accept(action.event)
      }
    }
  }

  receiveSpellEyeCandy(value: ScriptEyeCandyEvent): void {
    const event = readSpellEyeCandyEvent(value),
      snapshot = this.authority?.snapshot ?? this.authorityState
    if (this.stopped || !snapshot || event.epoch < snapshot.scriptEpoch) return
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
      this.spellEyeCandy &&
      this.spellEyeCandyShared === !!snapshot.scriptEyeCandy?.catalog &&
      this.spellEyeCandyContext?.epoch === event.epoch &&
      this.spellEyeCandyContext.mapEpoch === event.mapEpoch &&
      this.spellEyeCandyContext.map.id === event.mapId
    ) {
      this.spellEyeCandy.accept(this.spellEyeCandyShared ? { namespace: 'spell', event } : event)
      return
    }
    const pending = (this.spellEyeCandyPending ??= [])
    if (
      pending.length +
        (snapshot.scriptEyeCandy?.catalog ? (this.scriptEyeCandyPending?.length ?? 0) : 0) +
        (this.eyeCandyRemovalPending?.length ?? 0) >=
      1000
    )
      throw new Error('Script EyeCandy map attachment queue exhausted')
    pending.push(event)
  }
  spellEyeCandySnapshot() {
    return this.originalOverlayPlayback?.snapshot() ?? this.spellEyeCandy?.snapshot() ?? null
  }
  receiveEyeCandyRemoval(value: EyeCandyRemovalEvent): void {
    const event = readEyeCandyRemovalEvent(value),
      snapshot = this.authority?.snapshot ?? this.authorityState
    if (this.stopped || !snapshot || event.epoch < snapshot.scriptEpoch) return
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
    const controller = snapshot.spellEyeCandy?.catalog ? this.spellEyeCandy : this.scriptEyeCandy,
      context = snapshot.spellEyeCandy?.catalog ? this.spellEyeCandyContext : this.scriptEyeCandyContext
    if (
      controller &&
      (!snapshot.spellEyeCandy?.catalog || this.spellEyeCandyShared === !!snapshot.scriptEyeCandy?.catalog) &&
      context?.epoch === event.epoch &&
      context.mapEpoch === event.mapEpoch &&
      context.map.id === event.mapId
    ) {
      controller.acceptRemoval(event)
      return
    }
    const pending = (this.eyeCandyRemovalPending ??= [])
    if (pending.length + (this.spellEyeCandyPending?.length ?? 0) + (this.scriptEyeCandyPending?.length ?? 0) >= 1000)
      throw new Error('Overlay removal map attachment queue exhausted')
    pending.push(event)
  }

  private applyObjectLightProjection(snapshot: AuthoritySnapshot): void {
    if (snapshot.objectLights == null) {
      this.disposeObjectLights()
      return
    }
    const projection = readLightProjection(snapshot.objectLights)
    if (
      projection.epoch !== snapshot.scriptEpoch ||
      projection.mapId !== snapshot.mapId ||
      projection.revision !== snapshot.revision
    )
      throw new Error('Object light projection has a different world timeline')
    const world = this.world,
      map = this.map
    const layer = projection.ambient
      ? this.scene.ensureObjectLightLayer(map, projection.ambient)
      : this.scene.lightLayer
    if (!layer) {
      if (projection.emitters.length)
        throw new Error('Authoritative object lights require a supported map ambient environment')
      this.disposeObjectLights()
      return
    }
    const previous = this.objectLightContext
    if (
      !previous ||
      previous.world !== world ||
      previous.map !== map ||
      previous.layer !== layer ||
      previous.epoch !== projection.epoch ||
      previous.mapEpoch !== snapshot.mapEpoch
    ) {
      this.disposeObjectLights()
      const context = { world, map, layer, epoch: projection.epoch, mapEpoch: snapshot.mapEpoch }
      this.objectLightContext = context
      this.objectLightAdapter = new ClientObjectLights({
        layer,
        epoch: context.epoch,
        mapId: map.id!,
        isCurrent: () =>
          !this.stopped &&
          this.objectLightContext === context &&
          this.world === world &&
          this.map === map &&
          this.scene.lightLayer === layer &&
          !layer.destroyed &&
          this.authorityState?.scriptEpoch === context.epoch &&
          this.authorityState?.mapEpoch === context.mapEpoch,
        loadResource: createObjectLightResourceLoader(this.assetLoader),
      })
    }
    const adapter = this.objectLightAdapter!
    this.objectLightVisualReady = adapter.apply(projection)
    this.objectLightVisualReady.catch(error => {
      if (!this.stopped && this.objectLightAdapter === adapter) this.onRuntimeError(error)
    })
  }

  private positionSnapshotMarker(snapshot: AuthoritySnapshot): PositionPresentationMarker | undefined {
    const field = Object.getOwnPropertyDescriptor(snapshot, 'positionPresentation')
    if (field && !Object.hasOwn(field, 'value')) throw new Error('Position presentation marker must be own data')
    const marker = field ? readPositionPresentationMarker(field.value) : undefined
    if (marker && (marker.mapId !== snapshot.mapId || marker.mapEpoch !== snapshot.mapEpoch))
      throw new Error('Position presentation marker differs from snapshot context')
    return marker
  }

  private positionContext(marker: PositionPresentationMarker): PositionPresentationContext {
    return Object.freeze({
      worldId: marker.worldId,
      positionEpoch: marker.positionEpoch,
      mapId: marker.mapId,
      mapEpoch: marker.mapEpoch,
    })
  }

  private synchronizePositionPresentation(snapshot: AuthoritySnapshot): void {
    const marker = this.positionSnapshotMarker(snapshot),
      previous = this.positionMarker ?? (this.authorityState && this.positionSnapshotMarker(this.authorityState))
    if (this.authorityState && (previous !== undefined) !== (marker !== undefined))
      throw new Error('Position presentation profile changed within the authority session')
    if (!marker) return
    if (previous && (marker.worldId !== previous.worldId || marker.positionEpoch < previous.positionEpoch))
      throw new Error('Position presentation authority lifetime regressed or changed')
    if (!this.positionPresentation || this.positionMarker?.positionEpoch !== marker.positionEpoch) {
      this.positionPresentation?.dispose()
      this.positionRendererContext = null
      this.positionRendererWorld = undefined
      this.positionAcknowledged = 0
      this.positionMapSnapshots = []
      this.positionTransitionFinishing = false
      this.positionStageReady = false
      const context = this.positionContext(marker)
      let journal: ClientPositionPresentation
      const stage = (kind: 'roof' | 'wall' | 'camera', event: PositionPresentationEvent) => {
        if (this.positionPresentation !== journal || !this.positionRendererReady(event))
          throw new Error('Position presentation renderer was retired')
        if (kind === 'roof') this.scene.refreshPositionRoof(event.mapId, event.location)
        else if (kind === 'wall') this.scene.refreshPositionWall(event.mapId, event.location)
        else this.scene.capturePositionCamera(event.mapId, event.location)
      }
      journal = new ClientPositionPresentation(
        {
          context: () => this.positionRendererContext,
          ready: current => this.positionPresentation === journal && this.positionRendererReady(current),
          roof: event => stage('roof', event),
          wall: event => stage('wall', event),
          camera: event => stage('camera', event),
        },
        context,
      )
      this.positionPresentation = journal
      this.scene?.configurePositionPresentation?.(true)
    }
    this.positionMarker = marker
  }

  private positionRendererReady(context: PositionPresentationContext): boolean {
    return !!(
      !this.stopped &&
      this.ready &&
      !this.mapLoading &&
      (!this.mapActivationPending || this.positionStageReady) &&
      this.world &&
      this.positionRendererWorld === this.world &&
      this.gameEngine.world === this.world &&
      this.map &&
      this.world.maps.get(this.map.id) === this.map &&
      this.map.world === this.world &&
      this.map.id === context.mapId &&
      this.activeMapEpoch === context.mapEpoch &&
      this.positionRendererContext?.worldId === context.worldId &&
      this.positionRendererContext.positionEpoch === context.positionEpoch
    )
  }

  private preparePositionMapChange(snapshot: AuthoritySnapshot): void {
    this.soundSchemes?.reset()
    const marker = this.positionSnapshotMarker(snapshot)
    if (marker && this.positionPresentation) this.positionPresentation.beforeMapChange(this.positionContext(marker))
  }

  private completePositionRendererContext(snapshot: AuthoritySnapshot | undefined): void {
    if (
      !snapshot ||
      !this.positionPresentation ||
      this.stopped ||
      !this.ready ||
      this.mapLoading ||
      (this.mapActivationPending && !this.positionStageReady)
    )
      return
    const marker = this.positionSnapshotMarker(snapshot)
    if (
      !marker ||
      marker.mapId !== this.map?.id ||
      marker.mapEpoch !== this.activeMapEpoch ||
      this.map.world !== this.world ||
      this.gameEngine.world !== this.world
    )
      return
    this.positionRendererContext = this.positionContext(marker)
    this.positionRendererWorld = this.world
    this.drainPositionPresentation()
  }

  private drainPositionPresentation(): void {
    const journal = this.positionPresentation
    if (!journal) return
    journal.drain()
    if (this.positionPresentation !== journal || this.stopped) return
    const acknowledgement = journal.acknowledgement()
    if (acknowledgement.sequence > (this.positionAcknowledged || 0)) {
      if (!this.authority) throw new Error('Position presentation has no authoritative owner transport')
      this.authority.acknowledgePosition(acknowledgement)
      // Transport callbacks can synchronously replace the checkpoint session.
      // An old completion must not advance its replacement's watermark.
      if (this.positionPresentation !== journal || this.stopped) return
      this.positionAcknowledged = Math.max(this.positionAcknowledged || 0, acknowledgement.sequence)
    }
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

  private disposePositionPresentation(): void {
    this.positionPresentation?.dispose()
    this.positionPresentation = undefined
    this.positionMarker = undefined
    this.positionRendererContext = null
    this.positionRendererWorld = undefined
    this.positionAcknowledged = 0
    this.positionMapSnapshots = []
    this.positionTransitionFinishing = false
    this.positionStageReady = false
    this.scene?.configurePositionPresentation?.(false)
  }

  applyAuthoritySnapshot(snapshot: AuthoritySnapshot) {
    const profileSpan = rendererProfile.begin('snapshot', 'Apply snapshot')
    try {
      if (this.stopped) return
      const movementModes = readSnapshotMovementModes(snapshot)
      if (this.authorityState && (this.authorityState.movementModes !== undefined) !== (movementModes !== undefined))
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
      validateResourcesTimeline(readResourcesSnapshot(snapshot.resources), this.authorityState?.resources)
      readCritterTerrainSnapshot(snapshot.critterTerrain, publishedCritterTerrainIds(snapshot))
      readManagedNpcSnapshot(snapshot.managedNpcs)
      const generated = readGeneratedNpcSnapshot(snapshot.generatedNpcs)
      validateGeneratedNpcTimeline(generated, this.authorityState?.generatedNpcs)
      const native = readNativeItemSnapshot(snapshot.nativeItems)
      const containers = readNativeContainerSnapshot(snapshot.nativeContainers)
      const bloodField = Object.getOwnPropertyDescriptor(snapshot, 'nativeBlood')
      if (bloodField && !Object.hasOwn(bloodField, 'value')) throw new Error('Blood snapshot must be own data')
      const blood = readNativeBloodSnapshot(bloodField?.value)
      readItemLifecycleSnapshot(snapshot.itemLifecycle)
      if (
        (snapshot.creationRequired !== undefined && typeof snapshot.creationRequired !== 'boolean') ||
        (this.authorityState?.creationRequired !== undefined && snapshot.creationRequired === undefined)
      )
        throw new Error('Invalid authoritative creation phase')
      const travel = readTravelSnapshot(snapshot.travel, snapshot.mapId, snapshot.mapEpoch)
      if (
        this.ready &&
        travel &&
        snapshot.mapEpoch! < Math.max(this.activeMapEpoch || 0, this.pendingMapSnapshot?.mapEpoch || 0)
      )
        throw new Error('Authoritative map timeline regressed')
      if (this.ready && travel && snapshot.mapEpoch === this.activeMapEpoch && snapshot.mapId !== this.map.id)
        throw new Error('Authoritative map identity changed within its epoch')
      if (this.authorityState && snapshot.scriptEpoch < this.authorityState.scriptEpoch)
        throw new Error('Authoritative script epoch regressed')
      const floatingContext = this.originalFloatingSpeechContext
      if (
        floatingContext &&
        (snapshot.scriptEpoch !== floatingContext.scriptEpoch ||
          snapshot.mapEpoch !== floatingContext.mapEpoch ||
          snapshot.mapId !== floatingContext.map.id ||
          snapshot.originalFloatingSpeech?.sessionId !== floatingContext.sessionId)
      )
        this.disposeOriginalFloatingSpeech(snapshot)
      if (
        this.scriptEyeCandyContext &&
        (snapshot.scriptEpoch !== this.scriptEyeCandyContext.epoch ||
          snapshot.mapId !== this.scriptEyeCandyContext.map.id ||
          snapshot.mapEpoch !== this.scriptEyeCandyContext.mapEpoch)
      ) {
        this.disposeScriptEyeCandy(false)
        this.scriptEyeCandyPending = (this.scriptEyeCandyPending ?? []).filter(
          event =>
            event.epoch === snapshot.scriptEpoch &&
            event.mapId === snapshot.mapId &&
            event.mapEpoch === snapshot.mapEpoch,
        )
      }
      if (
        this.spellEyeCandyContext &&
        (snapshot.scriptEpoch !== this.spellEyeCandyContext.epoch ||
          snapshot.mapId !== this.spellEyeCandyContext.map.id ||
          snapshot.mapEpoch !== this.spellEyeCandyContext.mapEpoch)
      ) {
        const shared = this.spellEyeCandyShared
        this.disposeSpellEyeCandy(false)
        this.spellEyeCandyPending = (this.spellEyeCandyPending ?? []).filter(
          event =>
            event.epoch === snapshot.scriptEpoch &&
            event.mapId === snapshot.mapId &&
            event.mapEpoch === snapshot.mapEpoch,
        )
        if (shared)
          this.scriptEyeCandyPending = (this.scriptEyeCandyPending ?? []).filter(
            event =>
              event.epoch === snapshot.scriptEpoch &&
              event.mapId === snapshot.mapId &&
              event.mapEpoch === snapshot.mapEpoch,
          )
      }
      if (
        this.itemUseRequest &&
        (snapshot.scriptEpoch !== this.itemUseRequest.scriptEpoch ||
          snapshot.mapId !== this.itemUseRequest.mapId ||
          snapshot.mapEpoch !== this.itemUseRequest.mapEpoch)
      ) {
        this.revokeItemUse('Item Use was superseded by a world change')
      }
      validateNativeItemTimeline(
        native,
        this.authorityState?.nativeItems,
        snapshot.scriptEpoch,
        this.authorityState?.scriptEpoch,
        this.authorityState ? snapshot.revision : undefined,
        this.authorityState?.revision,
      )
      validateNativeContainerTimeline(
        containers,
        this.authorityState?.nativeContainers,
        snapshot.scriptEpoch,
        this.authorityState?.scriptEpoch,
        this.authorityState ? snapshot.revision : undefined,
        this.authorityState?.revision,
      )
      validateNativeBloodTimeline(
        blood,
        this.authorityState ? readNativeBloodSnapshot(this.authorityState.nativeBlood) : undefined,
        snapshot.scriptEpoch,
        this.authorityState?.scriptEpoch,
        this.authorityState ? snapshot.revision : undefined,
        this.authorityState?.revision,
      )
      this.synchronizePositionPresentation(snapshot)
      if (
        snapshot.positionPresentation &&
        this.ready &&
        this.map &&
        travel &&
        (this.mapActivationPending ||
          this.mapLoading ||
          snapshot.mapId !== this.map.id ||
          snapshot.mapEpoch !== this.activeMapEpoch)
      ) {
        const queue = (this.positionMapSnapshots ??= []),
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
        if (!this.positionTransitionFinishing) this.pendingMapSnapshot = queue[0]
        this.activateAuthorityMap()
        return
      }
      if (
        this.ready &&
        this.map &&
        (travel
          ? this.mapLoading || snapshot.mapId !== this.map.id || snapshot.mapEpoch !== this.activeMapEpoch
          : this.mapLoading || snapshot.mapId !== this.map.id)
      ) {
        if (travel && this.activeMapEpoch !== undefined && snapshot.mapEpoch! < this.activeMapEpoch)
          throw new Error('Authoritative map timeline regressed')
        this.preparePositionMapChange(snapshot)
        const prepared = this.prepareAuthorityNpcProjection(snapshot)
        this.commitAuthorityWorldProjection(prepared)
        this.pendingMapSnapshot = snapshot
        this.authorityState = snapshot
        const mapChangeTs = performance.now()
        this.authorityReceivedAt = mapChangeTs
        this.authorityPlayerMoveReceivedAt = mapChangeTs
        this.authorityVisualMove = null
        this.activateAuthorityMap()
        return
      }
      this.applyCurrentAuthoritySnapshot(snapshot)
    } finally {
      rendererProfile.end(profileSpan)
    }
  }

  private applyCurrentAuthoritySnapshot(snapshot: AuthoritySnapshot) {
    if (this.stopped) return
    this.synchronizePositionPresentation(snapshot)
    // Resolve active NPC/combat identities against the proposed complete world
    // placement, before changing any entity map, script epoch or renderer state.
    const prepared = this.ready && this.player && this.map ? this.prepareAuthorityNpcProjection(snapshot) : undefined
    if (prepared) this.commitAuthorityWorldProjection(prepared)
    if (snapshot.scriptEpoch !== undefined && snapshot.scriptEpoch !== this.scriptEpoch) {
      this.companionSession?.invalidate()
      this.merchantSession?.revoke('World state was restored. Talk to the merchant again.')
      if (this.ready) this.conversationSession?.invalidate('World state was restored. Talk again.')
      this.npcVisualEpoch = (this.npcVisualEpoch || 0) + 1
      this.npcDirections?.clear()
      if (this.interactionState && this.npcEntities?.has(this.interactionState.targetId)) {
        this.interactionState = null
        this.events.emit('Player:InteractionUpdated', null)
      }
      this.scriptEpoch = snapshot.scriptEpoch
      this.initializeClientScripts()
      this.scriptMessage = null
      this.closeNewspaper()
      this.clearWrittenAssets()
      this.events.emit('Player:ScriptMessage', null)
    }
    const prevPlayerMove = this.authorityState?.actors?.find(a => a.id === this.player?.id)?.movement
    const nextPlayerMove = snapshot.actors.find(a => a.id === this.player?.id)?.movement
    const samePlayerMove = Boolean(
      prevPlayerMove &&
        nextPlayerMove &&
        prevPlayerMove.commandId === nextPlayerMove.commandId &&
        prevPlayerMove.index === nextPlayerMove.index &&
        prevPlayerMove.elapsedMs === nextPlayerMove.elapsedMs &&
        Boolean(this.authorityState?.pause?.paused) === Boolean(snapshot.pause?.paused),
    )
    this.authorityState = snapshot
    if (snapshot.soundScheme && this.authority) {
      if (!this.soundSchemes) {
        this.soundSchemes = new ClientSoundSchemes()
        globalThis.addEventListener?.('pointerdown', this.unlockSound, { passive: true })
        globalThis.addEventListener?.('keydown', this.unlockSound)
      }
      this.soundSchemes.update(
        snapshot.soundScheme,
        this.authority.session.url,
        snapshot.scriptEpoch + '/' + snapshot.mapId + '/' + (snapshot.mapEpoch ?? 1),
      )
    } else this.soundSchemes?.reset()
    this.publishMovementModeState()
    const receivedNow = performance.now()
    this.authorityReceivedAt = receivedNow
    if (!samePlayerMove || this.authorityPlayerMoveReceivedAt === undefined) {
      this.authorityPlayerMoveReceivedAt = receivedNow
    }
    if (!this.ready || !this.player || !this.map) return
    if (
      this.inventoryState?.status === 'ready' &&
      this.inventoryState.known &&
      this.inventoryState.items.some(
        item =>
          snapshot.itemLifecycle.objects.some(row => row.id === item.id && row.destroyed) ||
          snapshot.nativeItems.objects.some(
            row => row.id === item.id && (row.state === 'destroyed' || row.state === 'inactive'),
          ),
      )
    ) {
      this.receiveInventoryInvalidated({
        version: AUTHORITY_PROTOCOL_VERSION,
        epoch: snapshot.scriptEpoch,
        revision: snapshot.mutationRevision,
      })
    }
    const actor = snapshot.actors.find(actor => actor.id === this.player.id)
    if (
      !actor ||
      snapshot.mapId !== this.map.id ||
      !Array.isArray(actor.location) ||
      actor.location.length !== 2 ||
      !actor.location.every(Number.isInteger)
    ) {
      throw new Error('Local server supplied an invalid actor state')
    }
    const appearance = readActorAppearance(actor.appearance)
    const { combat, combatEntities, npcs, npcEntities } = prepared!
    if (snapshot.scriptObjects) this.applyScriptObjects(snapshot.scriptObjects)
    this.applyAuthorityDoors(snapshot.doors || [])
    this.applyAuthorityContainers(snapshot.containers || [])
    this.applyNativePickupTargets(snapshot)
    this.applyAuthorityGroundItems(snapshot.groundItems || [])
    this.reconcileNativeItemSprites()
    this.queueNativeItemVisuals()
    this.reconcileNativeContainerSprites()
    this.reconcileNativeBloodSprites()
    this.queueNativeContainerVisuals()
    this.queueNativeBloodVisuals()
    this.applyCombatProjection(combat, combatEntities)
    this.resourceState = readResourcesSnapshot(snapshot.resources) ?? null
    this.events.emit('Player:ResourcesUpdated', this.resourceState)
    this.applyNpcPoses(npcs, npcEntities)
    this.reconcileManagedNpcSprites()
    this.getConversationSession().observe(snapshot, actor)
    this.schematicSession?.observe()
    this.townmapSession?.observe()
    this.examineSession?.observe()
    this.merchantSession?.observe(snapshot, actor)
    this.getCharacterSession().observe(snapshot, actor)
    this.companionSession?.observe(snapshot)
    if (!snapshot.creationRequired) this.getCombatSession().observe(combat, snapshot)
    if (
      snapshot.pause &&
      (typeof snapshot.pause.supported !== 'boolean' || typeof snapshot.pause.paused !== 'boolean')
    ) {
      throw new Error('Local server supplied an invalid pause state')
    }
    this.publishPauseState()
    const next = new Location(actor.location)
    const previous = this.player.base.location
    if (!previous.equals(next)) {
      this.map.moveEntity(this.player, previous, next)
      previous.set(actor.location)
    }
    if (isActorMoving(actor) && this.interactionState?.inspected) this.clearContainerInspection()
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
      if (signature !== this.ownershipCommandSignature) {
        this.ownershipCommandSignature = signature
        this.ownershipRevision = snapshot.mutationRevision
        if (this.interactionState?.inspected && (this.interactionState.revision ?? -1) < snapshot.mutationRevision)
          this.clearContainerInspection()
        const ownTransfer =
          this.transferRequest?.commandId === ownershipCommand.id ||
          this.characterRequest?.commandId === ownershipCommand.id ||
          this.schematicSession?.commandId === ownershipCommand.id
        const request = this.transferRequest,
          receipt = request && ownershipReceipts.get(request)
        if (
          request &&
          receipt &&
          receipt.commitRevision === undefined &&
          ownershipCommand.id === request.commandId &&
          ownershipCommand.type === request.action &&
          this.currentOwnershipReceipt(request, receipt)
        )
          receipt.commitRevision = snapshot.mutationRevision
        const ownLoad = this.checkpointRequest?.action === 'load'
        if (
          this.inventoryState &&
          !ownTransfer &&
          !ownLoad &&
          (this.inventoryState.revision ?? -1) < snapshot.mutationRevision
        ) {
          this.invalidateInventory()
          this.refreshInventory().catch(() => {})
        }
      }
    }
    this.refreshInspectedInventoryControls(snapshot)
    if (
      actor.lastCommand?.type === 'load' &&
      actor.lastCommand.status === 'completed' &&
      actor.lastCommand.result?.kind === 'load'
    ) {
      this.authorityLastPath = null
      this.clearContainerInspection()
    }
    if (actor.movement) this.authorityLastPath = actor.movement.path
    this.authorityAppearance = appearance
    const ownCombat = combat?.actors.find(row => row.id === this.player.id)
    this.authorityCombatIdentity = ownCombat ? this.combatIdentity(ownCombat) : ''
    if (actor.sourcePose) this.player.authoritativeSourcePose = true
    else delete this.player.authoritativeSourcePose
    ;(this.originalCorpsePresentation ??= new OriginalCorpsePresentation()).apply(
      this.player,
      actor.sourcePose?.death?.corpse === true,
      actor.sourcePose?.death?.destroyed === true,
    )
    this.queueAuthorityAnimation(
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
        : this.combatAnimation(ownCombat, !!actor.movement),
    )
    if (snapshot.travel)
      this.publishTravel(this.mapActivationPending ? 'loading' : this.travelRequest ? 'pending' : 'ready')
    this.updateAuthorityPresentation()
    this.reconcileCheckpoint()
    this.reconcilePause()
    this.applyOriginalFloatingSpeechProjection(snapshot)
    this.applyObjectLightProjection(snapshot)
    this.applyScriptEyeCandyProjection(snapshot)
    this.applySpellEyeCandyProjection(snapshot)
    this.completePositionRendererContext(snapshot)
    this.reconcileItemUse(snapshot)
    this.resumeInventoryAfterMovement()
    const pending = this.movement
    const lastCommand = actor.lastCommand
    if (pending && lastCommand && lastCommand.id === pending.commandId && lastCommand.status === 'interrupted') {
      this.movement = null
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
      Promise.all([this.authorityVisualReady, this.groundVisualReady, this.objectLightVisualReady]).then(
        () => {
          if (this.movement !== pending) return
          this.movement = null
          pending.resolve({
            path: pending.path as [number, number][],
            commandId: pending.commandId,
            ...(lastCommand!.result ? { result: lastCommand!.result } : {}),
          })
        },
        error => this.onRuntimeError(error),
      )
    }
    this.flushScriptedConversations()
  }

  queueAuthorityAnimation(animation: string) {
    this.authorityAnimation = animation
    if (this.authorityVisualLoading) return
    const visual = this.player.visual.classes.current
    const sourcePose = () => this.authorityState?.actors.find(actor => actor.id === this.player.id)?.sourcePose
    const identity = () =>
      JSON.stringify([
        this.authorityAnimation,
        this.authorityAppearance ?? null,
        this.authorityCombatIdentity || '',
        this.mapGeneration || 0,
        ...(sourcePose()
          ? [
              [
                this.authorityState.scriptEpoch,
                this.authorityState.mapEpoch ?? null,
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
      (this.authorityVisualSignature === identity() ||
        (this.authorityVisualSignature === undefined &&
          this.authorityAppearance === undefined &&
          !sourcePose() &&
          visual.animation === animation))
    )
      return
    this.authorityVisualLoading = true
    this.authorityVisualReady = (async () => {
      do {
        const requested = this.authorityAnimation,
          signature = identity(),
          appearance = this.authorityAppearance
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
        const ownedCombat = !!this.combatProjection?.actors.some(actor => actor.id === this.player.id)
        const rendered = ownedCombatSpriteVisual(visual, ownedCombat)
        await visual.sprite.change(
          pose?.death || pose?.knockdown || pose?.animation?.mode === 'vault'
            ? { ...snapshotVisual(rendered), weapon: 'Unarmed', shield: 'None' }
            : pose?.stand || pose?.stunned || pose?.attack
              ? { ...snapshotVisual(rendered), weapon: pose.attack?.weapon === 2 ? 'Dagger' : 'Default' }
              : rendered,
        )
        if (this.stopped) return
        this.updateAuthorityPresentation()
        this.authorityVisualSignature = signature
        if (signature === identity()) break
      } while (!this.stopped)
    })().finally(() => {
      this.authorityVisualLoading = false
    })
    this.authorityVisualReady.catch(error => this.onRuntimeError(error))
  }

  updateAuthorityPresentation() {
    if (this.mapLoading) return
    const actor = this.authorityState?.actors.find(actor => actor.id === this.player?.id)
    if (!actor || !this.player) return
    const visual = this.player.visual.classes.current,
      sprite = visual.sprite
    sprite.iso.visible =
      !(this.player.scriptOff ?? this.player.base.flags.has('Off')) &&
      !this.player.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw'])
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
    if (!movement) this.authorityVisualMove = null
    let x = actor.location[0],
      y = actor.location[1]
    const path = movement?.path || this.authorityLastPath
    const combat = this.combatProjection?.actors.find(row => row.id === this.player.id)
    if (path && path.length > 1) {
      if (movement && movement.durationMs > 0) {
        // Extrapolate smoothly across planned path segments while keeping progress
        // monotonic so IPC arrival jitter never jerks the sprite backward or stalls at tile edges.
        const paused = Boolean(this.authorityState?.pause?.paused)
        const moveReceivedAt = this.authorityPlayerMoveReceivedAt ?? this.authorityReceivedAt
        const maxLag = Math.max(150, movement.durationMs)
        const lag = paused ? 0 : Math.min(maxLag, Math.max(0, performance.now() - moveReceivedAt))
        const baseProgress = movement.index + movement.elapsedMs / movement.durationMs
        let progress = paused
          ? Math.min(movement.index + 1, baseProgress)
          : Math.min(path.length - 1, movement.index + 1.85, baseProgress + lag / movement.durationMs)
        if (!paused && this.authorityVisualMove?.commandId === movement.commandId) {
          const prior = this.authorityVisualMove.progress
          if (progress < prior && prior - progress < 0.75) progress = prior
        }
        this.authorityVisualMove = paused ? null : { commandId: movement.commandId, progress }
        const seg = Math.min(path.length - 2, Math.max(0, Math.floor(progress)))
        const fraction = Math.max(0, Math.min(1, progress - seg))
        const p0 = path[seg]!,
          p1 = path[seg + 1]!
        sprite.stage = String(Location.velocityToDirection({ x: p1[0] - p0[0], y: p1[1] - p0[1] }))
        x = p0[0] + (p1[0] - p0[0]) * fraction
        y = p0[1] + (p1[1] - p0[1]) * fraction
      } else {
        const index = movement ? Math.min(movement.index, path.length - 2) : path.length - 2
        const p0 = path[index]!,
          p1 = path[index + 1]!
        sprite.stage = String(Location.velocityToDirection({ x: p1[0] - p0[0], y: p1[1] - p0[1] }))
      }
    }
    const facing = this.combatDirection(combat)
    if (facing) sprite.stage = facing
    if (!sprite.loading) sprite.setFrame(sprite.frame)
    sprite.setPosition(x * 40, y * 40)
    if (movement && !this.authorityState?.pause?.paused) {
      const vp = this.scene?.renderer?.viewport
      const scr = this.scene?.pixi?.screen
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
          vp.x += dx * 0.25
          vp.y += dy * 0.25
        }
      }
    }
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
  onMapLoading(map: GameMap) {}

  /**
   *
   * @param map
   */
  onMapLoaded(map: GameMap) {}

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
  onObjectUpdated(entity: Entity) {}

  private async clickAuthorityTarget(targetId: string): Promise<void> {
    let target = this.getInteractionTarget(targetId)
    let combat = this.combatState
    const mayNeedNativeAdmission = combat?.supported
      ? combat.backend === 'source-native' && combat.targets.some(opponent => opponent.id === targetId)
      : combat?.status !== 'ready' &&
        this.authorityState?.npcs?.some(npc => npc.id === targetId) &&
        this.authorityState.actors.some(actor => actor.id === this.player?.id && actor.sourcePose)
    if (
      target?.kind !== 'corpse' &&
      mayNeedNativeAdmission &&
      (combat?.status !== 'ready' || !isCurrentRevision(this.authorityState, combat.revision))
    ) {
      combat = await this.refreshCombat()
      if (combat?.status !== 'ready' || !isCurrentRevision(this.authorityState, combat.revision)) return
      target = this.getInteractionTarget(targetId)
    }
    const view = combat
    if (
      target?.kind !== 'corpse' &&
      view?.supported &&
      view.targets.some(
        opponent => opponent.id === targetId && (view.backend !== 'source-native' || opponent.attackable),
      )
    ) {
      await this.attackTarget(targetId)
      return
    }
    if (target?.kind === 'ground') await this.pickupGroundItem(targetId)
    else if (target?.kind === 'conversation') await this.beginConversation(targetId)
    else if (target) await this.useTarget(targetId)
  }

  /**
   *
   * @param gameObject
   */
  onObjectClick(gameObject: Record<string, unknown>) {
    if (!gameObject) return
    if (isRecord(gameObject.data) && gameObject.data.scriptOff === true) return
    if (this.options.standaloneMode === true) {
      if (isRecord(gameObject.data) && ['Tile', 'Facade'].includes(gameObject.data.type as string)) {
        const dest = gameObject.data.location as Location | number[]
        const movingActor = this.authorityState?.actors?.find(actor => actor.id === this.player?.id)
        const retargeting = Boolean(this.authority && (this.movement || isActorMoving(movingActor)))
        const action = retargeting ? this.retargetAuthoritativePlayerMove(dest) : this.movePlayerTo(dest)
        action.catch(error => {
          this.events.emit('Player:MovementRejected', errorMessage(error))
          console.warn(errorMessage(error))
        })
      } else if (this.authority && isRecord(gameObject.data) && typeof gameObject.data.sourcePath === 'string') {
        this.clickAuthorityTarget(gameObject.data.sourcePath).catch(() => {})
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

  /** Modern owner-private base-description UI. Native selected-refresh detail
   * and action callbacks remain a distinct authoritative service. */
  onObjectHover(gameObject: unknown): void {
    if (this.options.standaloneMode !== true || !this.examineReadReady()) return
    const entity = isRecord(gameObject) && isRecord(gameObject.data) ? gameObject.data : null
    const targetId =
      entity &&
      isRecord(entity.base) &&
      entity.scriptOff !== true &&
      typeof entity.sourcePath === 'string' &&
      entity.sourcePath
        ? Object.is(entity, this.player)
          ? this.player.id
          : entity.sourcePath
        : null
    void this.examineTarget(targetId).catch(() => {})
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
    let { source, name, action, data } = result

    if (action) {
      this.sendRequest(action, data!)
    }

    this.events.emit(`${source}.Command`, {
      type: name,
      command,
    })
  }

  /**
   *
   * @param name
   * @param logics
   */
  addCommandEvaluators(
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
    return { source, name, action: result.action, data: result.data }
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
    target?: AssetTarget | null,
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

  private readonly portholeFrameBuffer = {
    canvas: null as unknown as HTMLCanvasElement,
    resolution: 1,
    screenWidth: 800,
    screenHeight: 600,
    zoom: 1,
    playerScreenX: 400,
    playerScreenY: 300,
    hasPlayer: false,
  }

  private computePlayerScreenAnchor(): { readonly x: number; readonly y: number; readonly valid: boolean } {
    const viewport = this.scene?.renderer?.viewport
    const player = this.player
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

  subscribePostRender(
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
    const renderer = this.scene?.renderer
    if (!renderer) return () => {}
    return renderer.addPostRenderListener((canvas, resolution) => {
      const screen = this.scene?.pixi?.screen
      const viewport = renderer.viewport
      const anchor = this.computePlayerScreenAnchor()
      const buf = this.portholeFrameBuffer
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

  requestImmediatePostRender(ensurePlayerVisible = false): void {
    const scene = this.scene
    const renderer = scene?.renderer
    if (!scene || !renderer || !renderer.isReady || renderer.stopped) return
    if (ensurePlayerVisible && this.player?.base?.location) {
      const screen = scene.pixi?.screen
      const sw = screen?.width || 800
      const sh = screen?.height || 600
      const zoom = Math.abs(renderer.viewport?.scale?.x || 1) || 1
      const anchor = this.computePlayerScreenAnchor()
      const halfSpan = 89 * zoom
      const cy = anchor.y - 48 * zoom
      if (
        !anchor.valid ||
        anchor.x - halfSpan < 0 ||
        anchor.x + halfSpan > sw ||
        cy - halfSpan < 0 ||
        cy + halfSpan > sh
      ) {
        scene.setCameraLocation(this.player.base.location)
      }
    }
    renderer.renderCurrentStageForObservers()
  }

  /**
   *
   * @param art
   */
  getGfxPath(art: Record<string, unknown>) {
    return GfxPathBuilder.build(art)
  }
}
