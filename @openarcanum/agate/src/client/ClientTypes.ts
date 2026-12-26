import type { SoundSchemeSelection } from '../shared/audio/SoundSchemes'
import type { MovementModes } from '../shared/MovementModes'
import type { ScriptObjectState } from './ClientScriptTypes'
import type { SnapshotNpc } from './ClientNpcTypes'
import type { OriginalSourcePose } from '../shared/ai/OriginalLocomotion'
import type { ManagedNpcSnapshot } from './ClientManagedNpcs'
import type { CritterTerrainSnapshot } from './ClientCritterTerrain'
import type { GeneratedNpcSnapshot } from './ClientGeneratedNpcs'
import type { ItemLifecycleSnapshot } from './ClientItemLifecycle'
import type { NativeItemSnapshot } from '../shared/entity/NativeItemProjection'
import type { NativeContainerSnapshot } from '../shared/entity/NativeContainerProjection'
import type { NativeBloodSnapshot } from '../shared/entity/NativeBloodProjection'
import type { LightProjection } from '../shared/render/LightProjection'
import type { PositionPresentationMarker } from '../shared/render/PositionPresentation'
import type { OriginalFloatingSpeechState } from '../shared/render/OriginalFloatingSpeech'
import type { ScriptEyeCandyState } from '../shared/render/ScriptEyeCandy'
import type { NativePickupTarget } from './ClientNativePickupTargets'
import type { CombatSnapshot } from './ClientCombatTypes'
import type { ResourcesSnapshot } from './ClientResourcesTypes'
import type { TravelSnapshot, ScriptUseTarget } from './ClientTravelTypes'
import type { PrivateItem, InventoryState, ActorAppearance } from './PrivateInventoryTypes'
export type { PrivateItem, InventoryState } from './PrivateInventoryTypes'
import type Location from '../shared/Location'
import type { Position } from '../server/authority/AuthorityTypes'

export interface GroundItem {
  id: string
  kind: string
  label: string
  type: string
  prototypeId: number
  location: Position
  mapId?: string
  profile?: 'original-item-transfer-v1'
}
export interface InteractionTarget {
  id: string
  kind: string
  label: string
  location: number[]
  open?: boolean
  locked?: boolean
  usable?: boolean
  reason?: string
  closedFrame?: number
  openFrame?: number
  frame?: number
}
export interface PublicCommand {
  id: number
  type?: string
  status: string
  code?: string
  message?: string
  result?: ResponsePayload
}
export interface SnapshotMovement {
  commandId: number
  path: Position[]
  index: number
  elapsedMs: number
  durationMs: number
  progress: number
}
export interface SnapshotActor {
  id: string
  playerId?: string
  displayName?: string
  location: Position
  movement?: SnapshotMovement | null
  sourcePose?: OriginalSourcePose | null
  lastCommand?: PublicCommand | null
  appearance?: ActorAppearance
}
export interface AuthoritySnapshot {
  soundScheme?: SoundSchemeSelection
  movementModes?: MovementModes
  version: number
  revision: number
  mutationRevision: number
  mapId: string
  mapEpoch?: number
  creationRequired?: boolean
  travel?: TravelSnapshot
  scriptTargets?: ScriptUseTarget[]
  scriptEpoch: number
  scriptObjects: ScriptObjectState[]
  managedNpcs: ManagedNpcSnapshot
  generatedNpcs: GeneratedNpcSnapshot
  critterTerrain: CritterTerrainSnapshot
  nativeItems: NativeItemSnapshot
  nativePickupTargets?: readonly NativePickupTarget[]
  nativeContainers: NativeContainerSnapshot
  nativeBlood?: NativeBloodSnapshot
  itemLifecycle: ItemLifecycleSnapshot
  objectLights?: LightProjection | null
  scriptEyeCandy?: ScriptEyeCandyState
  spellEyeCandy?: ScriptEyeCandyState
  originalOverlays?: import('../shared/render/OriginalOverlayPresentation').OriginalOverlayPresentationState
  positionPresentation?: PositionPresentationMarker
  originalFloatingSpeech?: OriginalFloatingSpeechState
  npcs: SnapshotNpc[]
  combat?: CombatSnapshot
  resources?: ResourcesSnapshot
  serverTime?: number
  actors: SnapshotActor[]
  players?: readonly {
    readonly playerId: string
    readonly actorId: string
    readonly displayName: string
    readonly role: 'owner' | 'player' | 'observer'
    readonly connected: boolean
    readonly mapId: string
    readonly location: readonly [number, number]
  }[]
  doors?: InteractionTarget[]
  containers?: InteractionTarget[]
  groundItems?: GroundItem[]
  conversationTargets?: import('./SessionTypes').ConversationTarget[]
  pause?: { supported: boolean; paused: boolean }
  checkpoint?: {
    supported: boolean
    busy: boolean
    lastAction?: string
    savedAt?: string
    error?: { code?: string; message: string }
  }
}
export interface ResponsePayload {
  kind: string
  schematic?: unknown
  schematics?: unknown
  defaultAction?: 'skip' | 'run'
  document?: unknown
  assetsIdentity?: unknown
  targetId?: string
  itemId?: string
  itemIds?: string[]
  items?: unknown
  carrying?: unknown
  ownerId?: string
  inventory?: { ownerId: string; items: unknown; carrying?: unknown }
  ground?: unknown
  gold?: unknown
  open?: boolean
  paused?: boolean
  savedAt?: string
  character?: unknown
}
export interface CommandAck {
  ok: true
  version: number
  id: number
  actorId: string
  status: string
  revision: number
  mapId?: string
  mapEpoch?: number
  targetId?: string
  path?: Position[]
  result?: ResponsePayload
}
export interface MovementAck extends CommandAck {
  path: Position[]
}
export interface JoinAck {
  ok: true
  version: number
  role: 'owner' | 'player' | 'observer'
  mapId: string
  actorId: string
  nextCommandId: number
  snapshot: AuthoritySnapshot
  conversationConnectionId?: string
  playerId?: string
  resumeToken?: string
  chatHistory?: readonly {
    readonly id: string
    readonly senderId: string
    readonly senderName: string
    readonly channel: 'party' | 'global' | 'system'
    readonly text: string
    readonly sentAtMs: number
  }[]
}
export interface AuthoritySession {
  protocolVersion: number
  url: string
  udpUrl?: string
  udpPort?: number
  token?: string
  pid?: number
  role?: 'owner' | 'player' | 'observer'
  displayName?: string
  password?: string
  playerId?: string
  resumeToken?: string
  masterTicket?: string
  remote?: boolean
}
export interface InteractionState {
  targetId: string
  kind: string
  label: string
  status: string
  message: string
  open?: boolean
  locked?: boolean
  inspected?: boolean
  items?: PrivateItem[]
  revision?: number | null
  canTake?: boolean
  canPut?: boolean
}
export interface MovementCompletion {
  path: Position[]
  commandId?: number
  approachCommandId?: number
  result?: ResponsePayload
}
export interface PendingMovement {
  path: Position[] | Location[]
  index?: number
  elapsed?: number
  commandId?: number
  type?: string
  targetId?: string
  finishing?: boolean
  resolve(value: MovementCompletion): void
  reject(reason: unknown): void
}
export interface ActionRequest {
  action: string
  epoch?: number
  commandId?: number
  targetId?: string
  paused?: boolean
}
export interface InventoryRequest {
  epoch: number
  revision: number
  promise?: Promise<InventoryState | null>
}
export interface CheckpointCompletion {
  commandId: number
  kind: string
  savedAt: string
}
export interface CheckpointPending {
  action: string
  commandId: number
  finishing?: boolean
  resolve(value: CheckpointCompletion): void
  reject(reason: unknown): void
}
export interface PauseCompletion {
  commandId: number
  kind: string
  paused: boolean
}
export interface PausePending {
  action: string
  paused: boolean
  commandId: number
  revision: number
  timer?: ReturnType<typeof setTimeout>
  resolve(value: PauseCompletion): void
  reject(reason: unknown): void
}
export interface ActionState {
  action: string
  status: string
  message: string
  savedAt?: string
}
export interface PauseState {
  supported: boolean
  paused: boolean
  moving: boolean
  status: string
  message?: string
}
export interface OfflineMovement {
  path: Location[]
  index: number
  elapsed: number
  resolve(value: MovementCompletion): void
  reject(reason: unknown): void
}
export const errorCode = (error: unknown): unknown =>
  error && typeof error === 'object' && 'code' in error ? error.code : undefined
