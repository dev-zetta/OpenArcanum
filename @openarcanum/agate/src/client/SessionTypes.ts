import type { OriginalSourcePose } from '../shared/ai/OriginalLocomotion'
import type { InventoryState } from './PrivateInventoryTypes'
import type { AttributeId, DerivedNeutralStats } from '../shared/character/NeutralStats'
import type { CharacterIdentity } from '../shared/character/CharacterCreation'
import type { CharacterSkillsView } from '../shared/character/CharacterSkills'
import type { CharacterDisciplinesView } from '../shared/character/CharacterDisciplines'
import type { CombatSnapshot } from './ClientCombatTypes'
import type { MerchantItemRow, MerchantOffer, MerchantSaleOffer } from '../shared/trade/Merchant'

export interface CharacterAttribute {
  id: AttributeId
  label: string
  value: number
  maximum: number
  pointCost: 1
  canIncrease: boolean
  reason?: string
}

export interface SupportedCharacterView {
  kind: 'character'
  supported: true
  identity?: CharacterIdentity
  experiencePoints: number
  level: number
  unspentPoints: number
  nextLevelExperience: number | null
  attributes: CharacterAttribute[]
  derived: DerivedNeutralStats
  skills?: CharacterSkillsView
  disciplines?: CharacterDisciplinesView
}

export interface UnsupportedCharacterView {
  kind: 'character'
  supported: false
}
export type CharacterView = SupportedCharacterView | UnsupportedCharacterView
export type CharacterState =
  | (SupportedCharacterView & { status: 'ready'; revision: number; message: string })
  | {
      status: 'unavailable' | 'stale' | 'pending' | 'rejected'
      supported: false
      kind?: 'character'
      revision?: number
      message: string
    }

export interface CharacterRequest {
  action: 'read' | 'buy-attribute' | 'buy-skill' | 'learn-discipline'
  revision?: number
  commandId?: number
  promise?: Promise<CharacterState | null>
}

export interface ConversationOption {
  id: string
  text: string
}
export interface QuestEntry {
  id: string
  title: string
  status: 'active' | 'completed'
  text: string
}
export interface JournalState {
  status: 'ready' | 'pending' | 'stale' | 'rejected'
  message: string
  revision?: number
  entries: QuestEntry[]
}
export interface ConversationTarget {
  id: string
  kind: 'conversation'
  label: string
  location: [number, number]
}
interface ConversationDetails {
  targetId?: string
  speaker?: string
  revision?: number
  conversationId?: string
  nodeId?: string
  text?: string
  message: string
  options: ConversationOption[]
}
export type ConversationState =
  | (ConversationDetails & {
      status: 'ready'
      targetId: string
      revision: number
      conversationId: string
      nodeId: string
      speaker: string
      text: string
    })
  | (ConversationDetails & { status: 'pending' | 'closed' | 'stale' | 'rejected' })
export interface ConversationRequest {
  action: 'talk' | 'reply' | 'close'
  phase: 'approach' | 'command'
  epoch: number
  revision?: number
  commandId?: number
  identity?: { actorId: string; mapId?: string; mapEpoch?: number; scriptEpoch?: number }
}
export interface JournalRequest {
  revision: number
  promise?: Promise<JournalState | null>
}
interface MerchantDetails {
  targetId?: string
  sessionId?: string
  stockId?: string
  speaker?: string
  revision?: number
  message: string
  items: MerchantItemRow[]
  merchantGold?: number
  offers?: readonly MerchantOffer[]
  pcGold?: number
  pcItems?: MerchantItemRow[]
  sellOffers?: readonly MerchantSaleOffer[]
}
export type MerchantState =
  | (MerchantDetails & {
      status: 'ready'
      targetId: string
      sessionId: string
      stockId: string
      speaker: string
      revision: number
      merchantGold: number
    })
  | (MerchantDetails & { status: 'pending' | 'closed' | 'stale' | 'rejected' })
export interface ActorCommand {
  id: number
  type?: string
  status: string
  code?: string
  message?: string
}
export interface SessionActor {
  lastCommand?: ActorCommand | null
  movement?: unknown
  sourcePose?: OriginalSourcePose | null
}
/** Only validated public actors enter this check. A Stand pose remains idle;
 * native screen offsets and local rendering markers do not imply motion. */
export function isActorMoving(actor?: Pick<SessionActor, 'movement' | 'sourcePose'>): boolean {
  return !!actor?.movement || actor?.sourcePose?.animation != null
}
/** Derived from an already validated public actor, never a local movement flag.
 * This permits only reading/cancelling the same accepted attack approach. */
export function isCombatApproach(actor?: SessionActor): boolean {
  const command = actor?.lastCommand,
    movement = actor?.movement
  return (
    !actor?.sourcePose?.animation &&
    isRecord(movement) &&
    isInteger(movement.commandId) &&
    command?.type === 'attack' &&
    command.status === 'accepted' &&
    command.id === movement.commandId
  )
}
export interface RevisionSnapshot {
  revision: number
  mutationRevision: number
  mapId?: string
  mapEpoch?: number
  scriptEpoch?: number
  creationRequired?: boolean
}
export interface SessionSnapshot extends RevisionSnapshot {
  actors?: readonly (SessionActor & { id: string })[]
  conversationTargets?: unknown
  combat?: CombatSnapshot
  pause?: { paused: boolean }
  checkpoint?: { busy: boolean }
  creationRequired?: boolean
}

/** Only the private command surface consumed by these sessions. Wire replies
 * remain unknown until the corresponding session has validated their shape. */
export interface SessionAuthority {
  /** Opaque identity of this joined private dialogue recipient, if supported. */
  conversationOwnerIdentity?(): string | null
  nextId: number
  character(actorId: string): Promise<unknown>
  buyAttribute(actorId: string, statId: string, revision: number): Promise<unknown>
  buySkill(actorId: string, skillId: string, revision: number): Promise<unknown>
  learnDiscipline?(actorId: string, disciplineId: string, revision: number): Promise<unknown>
  talk(actorId: string, targetId: string): Promise<unknown>
  reply(actorId: string, targetId: string, conversationId: string, optionId: string, revision: number): Promise<unknown>
  closeConversation(actorId: string, targetId: string, conversationId: string): Promise<unknown>
  closeMerchant?(actorId: string, targetId: string, sessionId: string): Promise<unknown>
  buyMerchant?(
    actorId: string,
    targetId: string,
    sessionId: string,
    offerId: string,
    expectedRevision: number,
  ): Promise<unknown>
  sellMerchant?(
    actorId: string,
    targetId: string,
    sessionId: string,
    offerId: string,
    expectedRevision: number,
  ): Promise<unknown>
  journal(actorId: string): Promise<unknown>
}

export interface SessionClient {
  stopped: boolean
  ready: boolean
  preparingMovement?: boolean
  player: { id: string }
  authority: SessionAuthority
  authorityState: RevisionSnapshot & {
    actors?: readonly (SessionActor & { id: string })[]
    combat?: CombatSnapshot
    conversationTargets?: ConversationTarget[]
  }
  events: { emit(event: string, value: unknown): unknown }
  inventoryState?: InventoryState | null
  readPrivateInventory?(value: unknown, revision: number): InventoryState
  setInventoryState?(state: InventoryState): void
  refreshInventory?(): Promise<InventoryState | null | undefined>
  invalidateInventory?(message?: string): void
  characterState: CharacterState | null
  conversationState: ConversationState | null
  merchantState?: MerchantState | null
  journalState: JournalState | null
  characterRequest: CharacterRequest | null
  conversationRequest: ConversationRequest | null
  journalRequest: JournalRequest | null
  assertAuthorityCommandReady(options?: {
    allowPaused?: boolean
    allowCombatAction?: boolean
    allowUnable?: boolean
    allowCombatRequest?: boolean
    allowCombatApproach?: boolean
    allowMovementRetarget?: boolean
  }): void
  invalidateConversation(): void
  invalidateMerchant?(message?: string): void
  getMerchantSession?(): {
    acceptOpen(response: unknown, targetId: string, minimumRevision: number): MerchantState | null
  }
  clearContainerInspection(): void
  useTarget(targetId: string, options: { conversationAction: true }): Promise<unknown>
  getCharacterSession(): { apply(view: unknown, revision: number): CharacterState | null }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

/** Pose snapshots advance ordering without making unchanged private views stale. */
export function isCurrentRevision(snapshot: RevisionSnapshot | undefined, revision: unknown): revision is number {
  return !!snapshot && isInteger(revision) && revision >= snapshot.mutationRevision && revision <= snapshot.revision
}

/** A private ACK may precede its matching snapshot, but may never predate a mutation already seen. */
export function isSupersededRevision(snapshot: RevisionSnapshot | undefined, revision: number): boolean {
  return !!snapshot && revision < snapshot.mutationRevision
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
