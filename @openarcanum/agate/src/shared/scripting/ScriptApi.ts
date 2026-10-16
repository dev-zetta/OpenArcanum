import type { ActionName, ConditionName } from './OperationCatalog'
import type { ScriptRandomProfile } from './OriginalRandom'
export { defineDataKeys, schemaFromDataKeys, bindDataStore } from './TypedData'
export type { DataKeyDeclaration, DataKeyDefinitions, DeclaredData, TypedDataStore } from './TypedData'

export const API_VERSION = 1 as const
export type { ScriptRandomProfile } from './OriginalRandom'
/** Trusted saved native events, separate from executable SCR invocations. */
export interface ScriptHostEvent { readonly kind: 'original-stock-refresh'; readonly nativeType: 22; readonly holderId: string | null }
export type ScriptHostEventKind = ScriptHostEvent['kind']
export type ScriptRealm = 'server' | 'client'
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }
export interface JsonObject { [key: string]: JsonValue }
export interface DataSchema<Data extends JsonObject = JsonObject> {
  version: number
  defaults: Data
  validate(value: unknown): value is Data
}
export interface SourceLocation { scriptId: string; line: number; operation?: string; opcode?: number }
export interface NumberReference { readonly kind: 'number-reference'; value: number }
export interface ObjectReference { readonly kind: 'object-reference'; value: ScriptObject | null }
/** An immutable identity view. All mutation goes through transactional game APIs. */
export interface ScriptObject {
  readonly id: string
  readonly name?: string
  readonly type?: string
  readonly prototype?: number
  readonly location?: readonly [number, number]
  readonly mapId?: string
}
export interface ObjectSelection { readonly kind: 'selection'; readonly selector: number; readonly objects: readonly ScriptObject[]; readonly any: boolean }
export type ScriptOperand = number | boolean | string | null | ScriptObject | NumberReference | ObjectReference | ObjectSelection
export interface StateNamespace {
  readonly data: JsonObject
  variable(id: number): NumberReference
  flag(id: number): NumberReference
  /** Named aliases resolve to the same cells as their original numeric IDs. */
  readonly variables: Record<string, number>
  readonly flags: Record<string, number>
}
export interface AttachmentContext {
  readonly id: string
  readonly data: JsonObject
  flag(id: number): NumberReference
  counter(id: number): NumberReference
  remove(): void
  replace(scriptId: string): void
}
export interface PresentationApi {
  message(text: string, targetId?: string): void
}
export interface ServerGameApi {
  readonly actions: { readonly [Name in ActionName]: (...args: ScriptOperand[]) => void }
  readonly conditions: { readonly [Name in ConditionName]: (...args: ScriptOperand[]) => boolean }
  /** High-level object lifecycle; the host stages inventory and tombstones in
   * the same script transaction. A null target/owner is a no-op. */
  destroy(target: ScriptObject | null): void
  destroyItemNamed(nameId: number, owner: ScriptObject | null): void
  isDestroyed(target: ScriptObject | null): boolean
  /** Gold is an inventory object. Reads and changes observe the current draft;
   * no independent wallet balance is maintained. */
  goldAmount(target: ScriptObject): number
  hasGold(target: ScriptObject | null, amount: number): boolean
  /** Signed original adjustment: positive grants, negative removes. Null and
   * zero are no-ops; arithmetic overflow faults the enclosing transaction. */
  adjustGold(target: ScriptObject | null, delta: number): void
  transferGold(from: ScriptObject, to: ScriptObject, amount: number): void
  /** Source campaign services are world/character state, not script globals.
   * Null questState explicitly queries the module-global quest ledger. All
   * nonnull character targets must be registered PCs; mutations share the
   * current authoritative transaction. Missing capabilities are faults. */
  storyState(): number
  /** Native signed request; values <= current story leave it unchanged. */
  advanceStory(value: number): void
  questState(player: ScriptObject | null, questId: number): number
  advanceQuest(player: ScriptObject, questId: number, state: number): void
  knowsRumor(player: ScriptObject, rumorId: number): boolean
  learnRumor(player: ScriptObject, rumorId: number): void
  areaKnown(player: ScriptObject, areaId: number): boolean
  revealArea(player: ScriptObject, areaId: number): void
  skillTraining(player: ScriptObject, skillId: number): number
  train(player: ScriptObject, skillId: number, tier: number): void
  toggleOff(target: ScriptObject, off?: boolean): void
  isOff(target: ScriptObject): boolean
  isNamed(target: ScriptObject, nameId: number): boolean
  /** Retained leader includes a waiting follower; active travelling membership
   * is a separate party concept. These are authoritative, read-only queries. */
  leaderId(target: ScriptObject): string | null
  isJilted(target: ScriptObject): boolean
  startDialogue(entryLine: number): void
  select(selector: number, localIndex?: number): ObjectSelection
  call(scriptId: string, entryLine?: number, targets?: InvocationTargets): void
  schedule(scriptId: string, delaySeconds: number, entryLine?: number, targets?: InvocationTargets): string
  /** Cancels only an executable SCR callback, never a trusted host event. */
  cancelScheduled(callId: string): void
  random(min: number, max: number): number
  teleport(target: ScriptObject, mapId: string, location: readonly [number, number]): void
}
export interface InvocationTargets { triggererId?: string | null; attacheeId?: string | null; extraId?: string | null; playerId?: string | null }
export interface ServerScriptContext<Data extends JsonObject = JsonObject> {
  readonly realm: 'server'
  readonly source: SourceLocation
  readonly shared: StateNamespace
  readonly player: StateNamespace
  readonly attachment: AttachmentContext
  readonly data: Data
  readonly triggerer: ScriptObject | null
  readonly attachee: ScriptObject | null
  readonly extra: ScriptObject | null
  readonly playerObject: ScriptObject | null
  readonly locals: { readonly numbers: NumberReference[]; readonly objects: ObjectReference[] }
  playerState(selector: number): StateNamespace
  localNumber(index: number): NumberReference
  localObject(index: number): ObjectReference
  number(value: number | NumberReference): number
  object(value: ScriptObject | ObjectReference | null): ScriptObject | null
  readonly game: ServerGameApi
  readonly ui: PresentationApi
  /** Marks the exact source row before an API call, including unsupported calls. */
  at(line: number, operation?: string, opcode?: number): void
}
export interface ClientScriptContext<Data extends JsonObject = JsonObject> {
  readonly realm: 'client'
  readonly source: SourceLocation
  readonly data: Data
  readonly event: Readonly<JsonObject>
  readonly ui: PresentationApi
  at(line: number, operation?: string, opcode?: number): void
}
export type ServerHandler = (context: ServerScriptContext) => ScriptFlow | void
export type ClientHandler = (context: ClientScriptContext) => ScriptFlow | void
export type ScriptHandler = ServerHandler | ClientHandler
export type ScriptFlow = { readonly kind: 'next' | 'run-default' | 'skip-default' }
  | { readonly kind: 'jump'; readonly handler: ScriptHandler }
  | { readonly kind: 'jump-line'; readonly line: number }
export const flow = Object.freeze({
  next: (): ScriptFlow => ({ kind: 'next' }),
  runDefault: (): ScriptFlow => ({ kind: 'run-default' }),
  skipDefault: (): ScriptFlow => ({ kind: 'skip-default' }),
  jump: (handler: ScriptHandler): ScriptFlow => ({ kind: 'jump', handler }),
  jumpByLine: (line: number): ScriptFlow => ({ kind: 'jump-line', line }),
})
interface DefinitionBase {
  apiVersion?: typeof API_VERSION
  id: string
  name: string
  description?: string
  dataSchema?: DataSchema
  sharedSchema?: DataSchema
  playerSchema?: DataSchema
  attachmentSchema?: DataSchema
  /** Default original header for direct calls; live attached headers are separate. */
  template?: { flags: number; counters: readonly number[] }
  scriptFlags?: number
}
export interface ServerScriptDefinition extends DefinitionBase { realm: 'server'; entryPoints: Readonly<Record<number, ServerHandler>> }
export interface ClientScriptDefinition extends DefinitionBase { realm: 'client'; entryPoints: Readonly<Record<number, ClientHandler>> }
export type ScriptDefinition = ServerScriptDefinition | ClientScriptDefinition
export function defineScript<Definition extends ScriptDefinition>(definition: Definition): Definition {
  return definition
}
export interface ScriptSymbols { variables?: Readonly<Record<string, number>>; flags?: Readonly<Record<string, number>> }
export interface ScriptInvocation extends InvocationTargets {
  scriptId: string
  entryLine?: number
  attachmentId?: string
  attachmentPoint?: number
}
export interface ScriptPresentation { type: 'message'; text: string; targetId?: string }
export interface ScriptObjectWrite { targetId: string; off: boolean }
export interface ScriptTravelWrite { targetId: string; mapId: string | number; location: readonly [number, number]; coordinates: 'runtime' | 'original' }
/** A private conversation request from a committed original Dialog attachment.
 * Code identity and SCR instruction identity remain separate from the DLG line. */
export interface ScriptDialogueRequest {
  dialogueId: string
  entryLine: number
  npcId: string
  playerId: string
  source: SourceLocation
  attachmentId?: string
  attachmentPoint?: number
}
/** Host checks that writes remain possible before returning an apply/rollback pair. */
export interface PreparedHostWrites { apply(): void; rollback(): void }
/** Authority-side participants prepare without side effects and publish only
 * after the entire script/host transaction has committed. */
export interface PreparedScriptParticipant extends PreparedHostWrites {
  /** Read-only synchronous check before an explicit committed rollback. All
   * participants are checked before any host or ScriptEngine state rewinds. */
  preflightRollback?(): void
  publish?(): void
  /** Release resources reserved during preparation, after rollback if applied.
   * Idempotent; never mutate committed gameplay or publish notifications. */
  discard?(): void
}
export interface ScriptAttachmentReference { readonly id: string; readonly scriptId: string }
/** Revoked when synchronous preparation finishes. This is a trusted host API,
 * never a client capability or a mutable script-snapshot reference. */
export interface ScriptTransactionDraft {
  /** Run synchronous host orchestration inside the draft's fault boundary.
   * Any escaped error poisons the draft even if the outer driver catches it.
   * The capability is revoked with the rest of synchronous preparation. */
  guard<T>(prepare: () => T): T
  /** Current candidate game clock, including the advance that dispatched a
   * scheduled or nested hook. Live engine/calendar snapshots may lag it until
   * commit. This read is revoked with every other draft capability. */
  gameClockMs(): number
  /** Delay is already in authoritative game milliseconds; no extra time scale. */
  enqueueHostEvent(event: ScriptHostEvent, delayGameMs: number): string
  /** Remove all matching typed events, preserving every other holder/kind. */
  cancelHostEvents(kind: ScriptHostEventKind, holderId: string): number
  /** Current staged binding, including a removal/replacement made by an earlier
   * nested hook. Never consult a live-only binding to choose the next hook. */
  attachmentBinding(id: string): Readonly<ScriptAttachmentReference> | null
  /** Authoritative Off projection, including writes by earlier nested hooks. */
  objectIsOff(id: string): boolean
  attachmentFlag(binding: ScriptAttachmentReference, index: number): 0 | 1
  setAttachmentFlag(binding: ScriptAttachmentReference, index: number, value: 0 | 1): void
  /** Inclusive, saved world RNG; failed dialogue preparation discards it. */
  random(minimum: number, maximum: number): number
  /** Trusted native services must use the world's actual saved RNG profile. */
  randomProfile(): ScriptRandomProfile
  /** Native004CEED0, needed by SpawnOnce inventory generation. This is a
   * transaction-local uint32 seed write, restricted to the original profile;
   * it is deliberately absent from editable scripts' ServerGameApi. */
  seedOriginalRandom(seed: number): void
  invoke(invocation: ScriptInvocation): boolean
  enlist(participant: PreparedScriptParticipant): void
}
export interface ScriptItemLifecycle {
  destroy(targetId: string | null, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  destroyNamed(nameId: number, ownerId: string | null, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  isDestroyed(id: string, draft?: ScriptTransactionDraft): boolean
}
export interface ScriptCurrency {
  amount(targetId: string, draft?: ScriptTransactionDraft): number
  adjust(targetId: string, delta: number, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  transfer(fromId: string, toId: string, amount: number, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
}
/** Trusted source campaign adapter. Reads must observe earlier writes in the
 * supplied draft; it owns persistence, native prerequisites and side effects.
 * No global quest setter or implicit quest giver is exposed by this SDK. */
export interface ScriptCampaign {
  storyState(draft?: ScriptTransactionDraft): number
  advanceStory(value: number, draft: ScriptTransactionDraft): void
  questState(playerId: string | null, questId: number, draft?: ScriptTransactionDraft): number
  advanceQuest(playerId: string, questId: number, state: number, draft: ScriptTransactionDraft): void
  knowsRumor(playerId: string, rumorId: number, draft?: ScriptTransactionDraft): boolean
  learnRumor(playerId: string, rumorId: number, draft: ScriptTransactionDraft): void
  areaKnown(playerId: string, areaId: number, draft?: ScriptTransactionDraft): boolean
  revealArea(playerId: string, areaId: number, draft: ScriptTransactionDraft): void
  skillTraining(playerId: string, skillId: number, draft?: ScriptTransactionDraft): number
  train(playerId: string, skillId: number, tier: number, draft: ScriptTransactionDraft): void
}
export interface ScriptHost {
  /** Identity remains registered after destruction; draft reads expose staged
   * pose/lifecycle changes to nested hooks without mutating the live world. */
  getObject(id: string, draft?: ScriptTransactionDraft): ScriptObject | null
  /** Ownership/lifecycle service is the sole persistent destruction truth. */
  items?: ScriptItemLifecycle
  currency?: ScriptCurrency
  campaign?: ScriptCampaign
  /** Synchronous, trusted dispatch within the same due-event transaction. */
  dispatchHostEvent?(event: Readonly<ScriptHostEvent>, draft: ScriptTransactionDraft): void
  isOff(id: string): boolean
  isNamed?(id: string, nameId: number): boolean
  party?: {
    leaderId(id: string): string | null
    isJilted(id: string): boolean
  }
  select?(selector: number, invocation: ScriptInvocation): readonly ScriptObject[]
  prepareObjectWrites(writes: readonly ScriptObjectWrite[]): PreparedHostWrites
  prepareTeleports?(writes: readonly ScriptTravelWrite[], objectWrites: readonly ScriptObjectWrite[], draft?: ScriptTransactionDraft): PreparedHostWrites
  /** Seal host participants after pending social effects and travel have been
   * prepared. The revoked draft is only an identity at this point. */
  finalizeDraft?(draft: ScriptTransactionDraft): void
  /** Validate and stage session changes; no client event may escape apply(). */
  prepareDialogues?(requests: readonly ScriptDialogueRequest[], draft?: ScriptTransactionDraft): PreparedScriptParticipant
  emitPresentation?(effect: ScriptPresentation, recipientId?: string | null): void
  /** Publication cannot undo committed gameplay. Report delivery failures
   * separately so the owner must not retry a successfully consumed choice. */
  reportPublicationError?(error: Readonly<{ code: 'PUBLICATION_FAILED'; message: string }>): void
}
export interface ScriptResolver {
  resolve(id: string, realm: ScriptRealm): ScriptDefinition | undefined
  readonly contentIdentity: string
  dispose?(): void
}
