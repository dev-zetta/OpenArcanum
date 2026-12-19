import type { ActionName, ConditionName } from './OperationCatalog'
import type { ScriptRandomProfile } from './OriginalRandom'
import type { WrittenPresentationDocument } from '../written/WrittenImage'
export { defineDataKeys, schemaFromDataKeys, bindDataStore } from './TypedData'
export type { DataKeyDeclaration, DataKeyDefinitions, DeclaredData, TypedDataStore } from './TypedData'

export const API_VERSION = 1 as const
/** Original ammunition identities; these values also select the four critter
 * cache fields. Mods should use the names rather than repeat numeric IDs. */
export const ammunitionTypes = Object.freeze({ arrows: 0, bullets: 1, powerCells: 2, fuel: 3 } as const)
export type AmmunitionType = (typeof ammunitionTypes)[keyof typeof ammunitionTypes]
export type { ScriptRandomProfile } from './OriginalRandom'
/** Trusted saved native events, separate from executable SCR invocations. */
export interface ScriptStockRefreshEvent {
  readonly kind: 'original-stock-refresh'
  readonly nativeType: 22
  readonly holderId: string | null
}
/** Lock21 relocks, clears jam and closes the target. Duplicate events are
 * intentional; unlocking and jamming use identical native payloads. */
export interface ScriptObjectLockEvent {
  readonly kind: 'original-object-lock'
  readonly nativeType: 21
  readonly holderId: string | null
}
/**45EB50, TimeEvent24. Source World owns the real object and destruction.
 * The signed param1 is retained even though this callback does not read it. */
export interface ScriptCorpseDecayEvent {
  readonly kind: 'original-corpse-decay'
  readonly nativeType: 24
  readonly holderId: string | null
  readonly scheduledAtSeconds: number
}
/**45ECE0/45ED70. A dead NPC retains combat focus while that object remains
 * within30 tiles, rescheduling type26 rather than clearing unconditionally. */
export interface ScriptCombatFocusEvent {
  readonly kind: 'original-combat-focus'
  readonly nativeType: 26
  readonly holderId: string | null
  readonly scheduledAtSeconds: number
}
export interface ScriptItemDecayEvent {
  readonly kind: 'original-item-decay'
  readonly nativeType: 25
  readonly holderId: string | null
  /** Native event param1 is a signed view of the saved DWORD game seconds. */
  readonly scheduledAtSeconds: number
}
/** Resting7: PCs consume the event; eligible NPCs regenerate HP and fatigue. */
export interface ScriptRestingEvent {
  readonly kind: 'original-resting'
  readonly nativeType: 7
  readonly holderId: string
  readonly scheduledAtSeconds: number
}
/**45E820 first native subtype: fatigue recovery on the controlled Source PC.
 * Encumbrance damage subtype1 needs its own stat/weight and scheduling owner. */
export interface ScriptFatigueEvent {
  readonly kind: 'original-fatigue'
  readonly nativeType: 8
  readonly holderId: string
  readonly subtype: 0
  readonly scheduledAtSeconds: number
}
/** Global TimeEvent27 has no native operands or object holder. */
export interface ScriptNewspaperEvent {
  readonly kind: 'original-newspaper'
  readonly nativeType: 27
  readonly holderId: null
}
/**459430, TimeEvent5. The native operands address a spell RUN, never its
 * consumed source object.1 dispatches the current action (Begin -> Maintain),
 *2 interrupts,3 dispatches directly. The actual run owner validates lifetime. */
export interface ScriptSpellEvent {
  readonly kind: 'original-spell'
  readonly nativeType: 5
  readonly holderId: null
  readonly runId: number
  readonly mode: 1 | 2 | 3
}
export interface ScheduledScriptSpellEvent {
  readonly id: string
  readonly dueMs: number
  readonly event: Readonly<ScriptSpellEvent>
}
export type ScriptHostEvent =
  | ScriptStockRefreshEvent
  | ScriptObjectLockEvent
  | ScriptItemDecayEvent
  | ScriptCorpseDecayEvent
  | ScriptCombatFocusEvent
  | ScriptRestingEvent
  | ScriptFatigueEvent
  | ScriptNewspaperEvent
  | ScriptSpellEvent
export type ScriptHostEventKind = ScriptHostEvent['kind']
export type ScriptRealm = 'server' | 'client'
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }
export interface JsonObject {
  [key: string]: JsonValue
}
export interface DataSchema<Data extends JsonObject = JsonObject> {
  version: number
  defaults: Data
  validate(value: unknown): value is Data
}
export interface SourceLocation {
  scriptId: string
  line: number
  operation?: string
  opcode?: number
}
export interface NumberReference {
  readonly kind: 'number-reference'
  value: number
}
export interface ObjectReference {
  readonly kind: 'object-reference'
  value: ScriptObject | null
}
/** An immutable identity view. All mutation goes through transactional game APIs. */
export interface ScriptObject {
  readonly id: string
  readonly name?: string
  readonly type?: string
  readonly prototype?: number
  readonly location?: readonly [number, number]
  readonly mapId?: string
}
/** Trusted, detached values from the sealed transaction candidate. Finalizing
 * hosts may retain these scalars; the executable draft remains revoked. */
export interface ScriptFinalizationContext {
  readonly gameClockMs: number
}
export interface ScriptObjectConsequenceContext extends ScriptFinalizationContext {
  readonly restoring: boolean
}
export interface ObjectSelection {
  readonly kind: 'selection'
  readonly selector: number
  readonly objects: readonly ScriptObject[]
  readonly any: boolean
}
export type ScriptOperand =
  number | boolean | string | null | ScriptObject | NumberReference | ObjectReference | ObjectSelection
/** Only SCR23 accepts lazy operands. Ordinary JavaScript arguments remain eager. */
export type ScriptFloatingSpeechOperand = ScriptOperand | (() => ScriptOperand)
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
  /** SCR133: immediate original facing change; this does not queue goal53. */
  setRotation(target: ScriptObject | null, direction: number): void
  readonly actions: { readonly [Name in ActionName]: (...args: ScriptOperand[]) => void } & {
    readonly floatLine: (line: ScriptFloatingSpeechOperand, targets: ScriptFloatingSpeechOperand) => void
  }
  readonly conditions: { readonly [Name in ConditionName]: (...args: ScriptOperand[]) => boolean }
  /** Owned modern API, separate from original SCR opcodes. The host admits the
   * source prototype and destination, stages creation in this transaction, and
   * resolves the new immutable identity before any live registration occurs.
   * Coordinates are nonnegative signed32 tile values. */
  createContainer(basicPrototypeId: number, mapId: string, location: readonly [number, number]): ScriptObject
  /** High-level object lifecycle; the host stages inventory and tombstones in
   * the same script transaction. A null target/owner is a no-op. */
  destroy(target: ScriptObject | null): void
  destroyItemNamed(nameId: number, owner: ScriptObject | null): void
  /** Transfer the first native NAME match, using the current inventory count
   * and logical slot order. No match is a no-op; normal transfer vetoes retain
   * hook effects and do not stop this script. Unsupported lifecycles fault. */
  transferItemNamed(nameId: number, from: ScriptObject | null, to: ScriptObject | null): void
  isDestroyed(target: ScriptObject | null): boolean
  /** Native NAME lookup in the holder's current dense inventory, including
   * transfers staged earlier in this transaction. Null/nonholders find none. */
  hasItemNamed(holder: ScriptObject | null, nameId: number): boolean
  /** Gold is an inventory object. Reads and changes observe the current draft;
   * no independent wallet balance is maintained. */
  goldAmount(target: ScriptObject): number
  hasGold(target: ScriptObject | null, amount: number): boolean
  /** Signed original adjustment: positive grants, negative removes. Null and
   * zero are no-ops; arithmetic overflow faults the enclosing transaction. */
  adjustGold(target: ScriptObject | null, delta: number): void
  transferGold(from: ScriptObject, to: ScriptObject, amount: number): void
  /** Read the selected native cache or container pile in the current draft.
   * An Ammo object reads its own quantity. Unsupported state faults. */
  ammunitionAmount(target: ScriptObject, type: AmmunitionType): number
  /** Native consumption, including the leaderless-NPC and no-ammo-weapon
   * exemptions. False means insufficient ammunition; faults roll back. */
  consumeAmmunition(weapon: ScriptObject | null, actor: ScriptObject, count?: number): boolean
  /** Discard the selected pile's entire current quantity through normal
   * destruction. A Destroy script can veto destruction. */
  discardAmmunition(weapon: ScriptObject | null, actor: ScriptObject): boolean
  /** Trusted module operation, using normal insertion/destruction hooks.
   * A null source explicitly requests creation; a null destination discards. */
  transferAmmunition(from: ScriptObject | null, to: ScriptObject | null, amount: number, type: AmmunitionType): boolean
  /** Current source resources, including earlier changes in this draft. Reads
   * require an admitted target; unsupported/null reads never invent zero. */
  hitPoints(target: ScriptObject | null): Readonly<{ current: number; maximum: number }>
  fatiguePoints(target: ScriptObject | null): Readonly<{ current: number; maximum: number }>
  /** Signed native amounts. The resource host owns null/noncritter behavior
   * and stages all changes in this same authoritative transaction. */
  healHp(target: ScriptObject | null, amount: number): void
  healFatigue(target: ScriptObject | null, amount: number): void
  /** Original SCR60: the backend owns a null-attacker damage packet and all
   * reached hooks/setter consequences in this same draft. */
  damage(target: ScriptObject | null, amount: number, damageType: ScriptDamageType): void
  /** Effective original stat query. The world host explicitly admits each
   * implemented stat; missing state is a source-marked fault. */
  stat(target: ScriptObject | null, statId: number): number
  /** Native SCR77/78. Duplicate IDs retain their causes and order. Removal
   * selects the first matching ID, ignoring cause. The world must provide
   * authoritative effect storage and every reached resource/carry consequence. */
  addEffect(target: ScriptObject | null, effectId: number, cause: number): void
  removeEffect(target: ScriptObject | null, effectId: number): void
  /** Native technical discipline0..7 in category4 order. The host combines
   * learned degree, current effective Intelligence and ordered expertise effects. */
  technicalExpertise(target: ScriptObject | null, discipline: number): number
  /** SCR71: unsigned tile Chebyshev distance, returned as the original signed
   * DWORD script number. Reads actual current poses, without a map/LOS gate.
   * NULL, missing poses and pending travel are unsupported. */
  distanceBetween(left: ScriptObject | null, right: ScriptObject | null): number
  /** Native40E8B0: controlled actor's effective Perception/2 +3 when enabled.
   * This reads the world control owner, independently of invocation targets. */
  scrollDistance(): number
  /** Original story queue; priority inserts after the current edition. */
  queueNewspaper(articleId: number, priority?: boolean): void
  /** Create the original newspaper instance with its own article identity.
   * This requires an admitted source template and stages all writes atomically. */
  createNewspaper(articleId: number, mapId: string, location: readonly [number, number]): ScriptObject
  /** Direct original presentation: no held item and no item Use hook. The
   * host routes only to the selected controlled player after commit. */
  showBook(recipient: ScriptObject | null, startLine: number): void
  /** Native Written field203. Other registered native types are no-ops. */
  setWrittenStart(target: ScriptObject | null, startLine: number): void
  writtenStart(target: ScriptObject | null): number | null
  showImage(recipient: ScriptObject | null, imageId: number): void
  showPlaque(recipient: ScriptObject | null, startLine: number): void
  /** Native SCR49 map discovery. The host owns null/non-PC/control guards,
   * the per-character area ledger and notification after commit. */
  markMapLocation(target: ScriptObject | null, areaId: number): void
  /** Original SCR91 adjustment, retaining native signed32 rounding/overflow. */
  adjustItemPower(value: number, item: ScriptObject | null, target: ScriptObject | null): number
  /** Play an admitted source effect after this transaction commits. The host
   * owns effect definitions, actor allocation and presentation clock. */
  playEyeCandy(target: ScriptObject | null, definitionId: number): void
  /** Source campaign services are world/character state, not script globals.
   * Null questState explicitly queries the module-global quest ledger. All
   * nonnull character targets must be registered PCs; mutations share the
   * current authoritative transaction. Missing capabilities are faults. */
  storyState(): number
  /** Native signed request; values <= current story leave it unchanged. */
  advanceStory(value: number): void
  questState(player: ScriptObject | null, questId: number): number
  advanceQuest(player: ScriptObject, questId: number, state: number): void
  /** Native SCR16 retains this invocation's attachee as quest giver. The
   * source host owns non-PC/global writes and giver reaction side effects. */
  setQuestState(target: ScriptObject | null, questId: number, state: number): void
  /** Native SCR117 ignores null/non-PC targets and increments the admitted
   * PC's effective stat20 through the canonical saved Fate writer. */
  grantFatePoint(target: ScriptObject | null): void
  knowsRumor(player: ScriptObject, rumorId: number): boolean
  learnRumor(player: ScriptObject, rumorId: number): void
  areaKnown(player: ScriptObject, areaId: number): boolean
  revealArea(player: ScriptObject, areaId: number): void
  skillTraining(player: ScriptObject, skillId: number): number
  train(player: ScriptObject, skillId: number, tier: number): void
  toggleOff(target: ScriptObject, off?: boolean): void
  isOff(target: ScriptObject): boolean
  isNamed(target: ScriptObject, nameId: number): boolean
  hasReputation(target: ScriptObject | null, reputationId: number): boolean
  /** Set a source NPC's native day/night home tile. Editable code supplies
   * runtime [x,y]; original opcode45/46 retain their packed low/high operands. */
  setStandpoint(target: ScriptObject, kind: 'day' | 'night', location: readonly [number, number]): void
  /** Queue an authoritative original RunTo request. The host owns pathfinding
   * and animation timing; editable scripts use runtime [x,y] tile coordinates. */
  runTo(target: ScriptObject | null, location: readonly [number, number]): void
  /** Retained leader includes a waiting follower; active travelling membership
   * is a separate party concept. These are authoritative, read-only queries. */
  leaderId(target: ScriptObject): string | null
  isJilted(target: ScriptObject): boolean
  startDialogue(entryLine: number): void
  /** Native condition26: NPC reaction slot0 or the world's selected player
   * application/session dialogue flag for other original object types. */
  isInDialogue(target: ScriptObject | null): boolean
  select(selector: number, localIndex?: number): ObjectSelection
  /** Native18/19/20 control flow. Return these results from the current row.
   * The operand is lazy: an already-active loop does not resolve it. Metadata
   * declares only row opcodes for the native empty/break scan; TS still owns
   * conditions, operands and every executed action. One slot per invocation. */
  loopFor(resolve: () => ScriptOperand): ScriptFlow
  loopEnd(): ScriptFlow
  loopBreak(): ScriptFlow
  call(scriptId: string, entryLine?: number, targets?: InvocationTargets): void
  /** SCR81: execute the CURRENT physical attachment, retaining its counters
   * and flags, with fresh invocation locals and no extra object. Use1 and
   * Trap targets require native dispatch owners and are not yet admitted. */
  callAttachedScript(target: ScriptObject, point: number, entryLine: number, triggerer: ScriptObject | null): void
  schedule(scriptId: string, delaySeconds: number, entryLine?: number, targets?: InvocationTargets): string
  /** Cancels only an executable SCR callback, never a trusted host event. */
  cancelScheduled(callId: string): void
  random(min: number, max: number): number
  /** Change an attested physical attachment. The current invocation's native
   * header writes back at return; another slot changes in the same draft now. */
  changeScript(target: ScriptObject, point: number, scriptId: string | null): void
  teleport(target: ScriptObject, mapId: string, location: readonly [number, number]): void
}
export interface InvocationTargets {
  triggererId?: string | null
  attacheeId?: string | null
  extraId?: string | null
  playerId?: string | null
}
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
export type ScriptFlow =
  | { readonly kind: 'next' | 'run-default' | 'skip-default' }
  | { readonly kind: 'jump'; readonly handler: ScriptHandler }
  | { readonly kind: 'jump-line'; readonly line: number }
export const flow = Object.freeze({
  next: (): ScriptFlow => ({ kind: 'next' }),
  runDefault: (): ScriptFlow => ({ kind: 'run-default' }),
  skipDefault: (): ScriptFlow => ({ kind: 'skip-default' }),
  jump: (handler: ScriptHandler): ScriptFlow => ({ kind: 'jump', handler }),
  jumpByLine: (line: number): ScriptFlow => ({ kind: 'jump-line', line }),
})
/** Editable source metadata for44BC60: the scanner stops only at a row with
 * condition0 and true action19. It ignores false actions and nesting. No raw
 * operands or executable instruction stream are retained by this metadata. */
export interface OriginalScriptLoopRow {
  readonly condition: number
  readonly action: number
  readonly otherwise: number
}
export interface OriginalScriptLoopFlow {
  readonly version: 1
  readonly rows: readonly OriginalScriptLoopRow[]
}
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
  loopFlow?: OriginalScriptLoopFlow
}
export interface ServerScriptDefinition extends DefinitionBase {
  realm: 'server'
  entryPoints: Readonly<Record<number, ServerHandler>>
}
export interface ClientScriptDefinition extends DefinitionBase {
  realm: 'client'
  entryPoints: Readonly<Record<number, ClientHandler>>
}
export type ScriptDefinition = ServerScriptDefinition | ClientScriptDefinition
export function defineScript<Definition extends ScriptDefinition>(definition: Definition): Definition {
  return definition
}
export interface ScriptSymbols {
  variables?: Readonly<Record<string, number>>
  flags?: Readonly<Record<string, number>>
}
export interface ScriptInvocation extends InvocationTargets {
  scriptId: string
  entryLine?: number
  attachmentId?: string
  attachmentPoint?: number
}
/** Trusted host-owned header copy. Invocation-local changes are discarded;
 * this never identifies or installs a physical entity/tile attachment. The
 * final observer can receive an empty scriptId when the copy was removed. */
export interface ScriptCopiedHeader {
  readonly scriptId: string
  readonly flags: number
  /** Exactly four native byte counters; checked again at the host boundary. */
  readonly counters: readonly number[]
}
export type ScriptWrittenKind = 'book' | 'image' | 'plaque'
export interface ScriptWrittenPresentation {
  readonly type: 'written'
  readonly targetId: string
  readonly document: WrittenPresentationDocument
  readonly assetsIdentity: string
}
export type ScriptPresentation =
  | { type: 'message'; text: string; targetId?: string }
  | { type: 'sound-scheme'; music: number; ambient: number; catalogId: string; targetId: string; mapId: string }
  | ScriptWrittenPresentation
export interface ScriptObjectWrite {
  targetId: string
  off: boolean
}
export interface ScriptTravelWrite {
  targetId: string
  mapId: string | number
  location: readonly [number, number]
  coordinates: 'runtime' | 'original'
}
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
export interface PreparedHostWrites {
  apply(): void
  rollback(): void
}
/** Authority-side participants prepare without side effects and publish only
 * after the entire script/host transaction has committed. */
export interface PreparedScriptParticipant extends PreparedHostWrites {
  /** A failed undo must stop earlier physical participants from rewinding.
   * Such a failure faults this world until teardown. The participant must
   * preflight both complete and partially started application safely. */
  readonly rollbackBarrier?: boolean
  /** Read-only synchronous check before any participant applies. */
  preflightApply?(): void
  /** Read-only synchronous check before an explicit committed rollback. All
   * participants are checked before any host or ScriptEngine state rewinds. */
  preflightRollback?(): void
  publish?(): void
  /** Release resources reserved during preparation, after rollback if applied.
   * Idempotent; never mutate committed gameplay or publish notifications. */
  discard?(): void
}
export interface ScriptAttachmentReference {
  readonly id: string
  readonly scriptId: string
}
export interface ScriptAttachmentSlot {
  readonly id: string
  readonly initial: { readonly scriptId: string | null; readonly flags: number; readonly counters: readonly number[] }
  /** Captured source/world proof, valid after the invocation draft is revoked. */
  validate(): void
}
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
  /** Delay is already in authoritative game milliseconds; no extra time scale.
   * Resting7 accepts exactly one game hour and coalesces the holder's existing
   * event, preserving its ID, timestamp and deadline without a new sequence. */
  enqueueHostEvent(event: ScriptHostEvent, delayGameMs: number): string
  /** Remove all matching typed events, preserving every other holder/kind. */
  cancelHostEvents(kind: Exclude<ScriptHostEventKind, 'original-spell'>, holderId: string | null): number
  /** Detached current type5 queue rows, including earlier same-draft changes.
   * Duration's native duplicate search considers ALL modes for this run.
   * Reading rows grants neither a run nor permission to dispatch its action. */
  originalSpellEvents(runId: number): readonly ScheduledScriptSpellEvent[]
  /** Native457110 removes every type5 for the run;456FA0 removes mode1 only.
   * Ordinary enqueue does not coalesce. The actual lifetime owner chooses the
   * native duplicate check before requesting a duration event. */
  cancelOriginalSpellEvents(runId: number, mode?: 1 | 2 | 3): number
  /** Current staged binding, including a removal/replacement made by an earlier
   * nested hook. Never consult a live-only binding to choose the next hook. */
  attachmentBinding(id: string): Readonly<ScriptAttachmentReference> | null
  /** Factory-only enrollment from an attested physical source header. Existing
   * mutable flags/counters, replacements and explicit removals remain intact.
   * This invokes no script; creation hooks use the resulting staged binding. */
  initializeSourceAttachment(id: string): void
  /** Authoritative Off projection, including writes by earlier nested hooks. */
  objectIsOff(id: string): boolean
  /** Current pose only when this invocation has no pending teleport for the
   * object. Native services without travel integration must reject that mixed
   * operation rather than accidentally read the object's old live pose. */
  stationaryObjectPose(id: string): Readonly<{ mapId: string; location: readonly [number, number] }>
  attachmentFlag(binding: ScriptAttachmentReference, index: number): 0 | 1
  setAttachmentFlag(binding: ScriptAttachmentReference, index: number, value: 0 | 1): void
  /** DLG GF shares its module's SCR namespace in this same candidate. Retail
   * content uses arcanum; owned modules retain their own flag identities.
   * Reading an unwritten flag returns the engine's original zero. */
  sharedFlag(moduleId: string, id: number): 0 | 1
  setSharedFlag(moduleId: string, id: number, value: 0 | 1): void
  /** DLG LC reads/writes the physical Dialog attachment's four byte counters.
   * The reference must still identify the current installed script. Writes
   * retain the low byte, as native00445020 does. Indices0..3 are admission. */
  attachmentCounter(binding: ScriptAttachmentReference, index: number): number
  setAttachmentCounter(binding: ScriptAttachmentReference, index: number, value: number): void
  /** Inclusive, saved world RNG; failed dialogue preparation discards it. */
  random(minimum: number, maximum: number): number
  /** Trusted native services must use the world's actual saved RNG profile. */
  randomProfile(): ScriptRandomProfile
  /** Native004CEED0, needed by SpawnOnce inventory generation. This is a
   * transaction-local uint32 seed write, restricted to the original profile;
   * it is deliberately absent from editable scripts' ServerGameApi. */
  seedOriginalRandom(seed: number): void
  invoke(invocation: ScriptInvocation): boolean
  /** Run a captured header with fresh attachment data and locals. Requires no
   * attachmentId; normal world/player/module state remains transactional. The
   * copied flags/counters/script number are discarded on every return path. */
  invokeWithHeader(
    invocation: ScriptInvocation,
    header: ScriptCopiedHeader,
    onReturn?: (header: Readonly<ScriptCopiedHeader>) => void,
  ): boolean
  enlist(participant: PreparedScriptParticipant): void
}
export interface ScriptItemLifecycle {
  hasNamed?(ownerId: string | null, nameId: number, draft: ScriptTransactionDraft): boolean
  destroy(targetId: string | null, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  destroyNamed(
    nameId: number,
    ownerId: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
  isDestroyed(id: string, draft?: ScriptTransactionDraft): boolean
}
export interface ScriptCurrency {
  amount(targetId: string, draft?: ScriptTransactionDraft): number
  adjust(targetId: string, delta: number, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  transfer(
    fromId: string,
    toId: string,
    amount: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
}
/** Authoritative ammunition owner. Every call observes and changes the same
 * draft as nested scripts, inventory, object lifecycle and saved world state. */
export interface ScriptAmmunition {
  amount(targetId: string, type: AmmunitionType, draft: ScriptTransactionDraft): number
  consume(
    weaponId: string | null,
    actorId: string,
    count: number,
    discardAll: boolean,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean
  transfer(
    fromId: string | null,
    toId: string | null,
    amount: number,
    type: AmmunitionType,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean
}
/** Trusted source resource service. Reads observe earlier writes in the exact
 * draft; null means unsupported, never an implicit all-zero resource record.
 * Mutations are synchronous and enlist reversible host participants. */
export type ScriptDamageType = 0 | 1 | 2 | 3 | 4
export interface ScriptResourceHost {
  read(
    targetId: string | null,
    draft: ScriptTransactionDraft,
  ): Readonly<{
    hitPoints: number
    maxHitPoints: number
    fatiguePoints: number
    maxFatigue: number
  }> | null
  healHp(targetId: string | null, amount: number, draft: ScriptTransactionDraft): void
  healFatigue(targetId: string | null, amount: number, draft: ScriptTransactionDraft): void
  /** Optional native SCR60 backend. Invocation is frozen provenance, not an
   * attacker grant; native damage initializes its attacker to null. */
  damage?(
    targetId: string | null,
    amount: number,
    damageType: ScriptDamageType,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
}
export interface ScriptStatHost {
  read(targetId: string | null, statId: number, draft: ScriptTransactionDraft): number | null
}
export interface ScriptItemPowerHost {
  /** Native00461540. The host must attest the item and effective target state,
   * including retained item fields after destruction in this same draft. */
  effectiveness(itemId: string | null, targetId: string | null, draft: ScriptTransactionDraft): number
}
/** Synchronous SCR23 boundary. The host owns native early guards, first-PC
 * query, DLG resolution and staged effects. Operand functions are available
 * only while floatLine is on the stack; retain detached resolved values only.
 * No presentation style, playback or audience policy is supplied by the SDK. */
export interface ScriptFloatingSpeechRequest {
  readonly scriptId: string
  readonly invocation: Readonly<ScriptInvocation>
  readonly source: Readonly<SourceLocation>
  readonly draft: ScriptTransactionDraft
  resolveLine(): number
  resolveTargets(): readonly (ScriptObject | null)[]
}
export interface ScriptFloatingSpeechHost {
  floatLine(request: ScriptFloatingSpeechRequest): void
}
export interface ScriptEyeCandyHost {
  play(targetId: string | null, definitionId: number, draft: ScriptTransactionDraft): void
}
/** Separate from destruction: a transfer requires the reviewed removal,
 * insertion, maintenance and decay capabilities in the same transaction. */
export interface ScriptItemTransfers {
  transferNamed(
    nameId: number,
    fromId: string | null,
    toId: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
}
/** Trusted container creation. Returning an ID grants no prototype permission:
 * the host owns source admission and exposes that exact staged Container through
 * getObject(id, draft). No live mutation or asynchronous result is permitted. */
export interface ScriptContainers {
  create(
    basicPrototypeId: number,
    mapId: string,
    location: readonly [number, number],
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): string
}
export interface ScriptNewspapers {
  create(
    articleId: number,
    mapId: string,
    location: readonly [number, number],
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): string
}
/** Trusted source campaign adapter. Reads must observe earlier writes in the
 * supplied draft; it owns persistence, native prerequisites and side effects.
 * No global quest setter or implicit quest giver is exposed by this SDK. */
export interface ScriptCampaign {
  markMapLocation?(targetId: string | null, areaId: number, draft: ScriptTransactionDraft): void
  queueNewspaper?(articleId: number, priority: boolean, draft: ScriptTransactionDraft): void
  storyState(draft?: ScriptTransactionDraft): number
  advanceStory(value: number, draft: ScriptTransactionDraft): void
  questState(playerId: string | null, questId: number, draft?: ScriptTransactionDraft): number
  advanceQuest(playerId: string, questId: number, state: number, draft: ScriptTransactionDraft): void
  setQuestState?(
    targetId: string | null,
    questId: number,
    state: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
  grantFatePoint?(playerId: string, draft: ScriptTransactionDraft): void
  knowsRumor(playerId: string, rumorId: number, draft?: ScriptTransactionDraft): boolean
  learnRumor(playerId: string, rumorId: number, draft: ScriptTransactionDraft): void
  areaKnown(playerId: string, areaId: number, draft?: ScriptTransactionDraft): boolean
  revealArea(playerId: string, areaId: number, draft: ScriptTransactionDraft): void
  skillTraining(playerId: string, skillId: number, draft?: ScriptTransactionDraft): number
  train(playerId: string, skillId: number, tier: number, draft: ScriptTransactionDraft): void
}
/** Source-admitted native predicates. Reads observe the supplied invocation
 * draft and enlist their source proof; unsupported lifecycles must throw. */
export interface ScriptCritterConditions {
  isDead(id: string, draft: ScriptTransactionDraft): boolean
  hasSurrendered(id: string, draft: ScriptTransactionDraft): boolean
}
export interface ScriptActorMetadata {
  hasReputation(id: string, reputationId: number, draft: ScriptTransactionDraft): boolean
  /** Native packed operands, first low then second high, with signed32 OR. */
  setStandpoint(id: string, kind: 'day' | 'night', first: number, second: number, draft: ScriptTransactionDraft): void
}
export interface ScriptQueuedMovement {
  /** SCR74 scalar operands, before native LOCATION packing. Preserve signed
   * first/second and NULL; the authority adapter owns native admission, the
   * fixed request argument3 and its accepted animation clock. */
  runTo(targetId: string | null, first: number, second: number, draft: ScriptTransactionDraft): void
}
export interface ScriptHost {
  /** Source owners implement these against this exact draft. Missing effects,
   * targets, stat consumers or native setter consequences must fault; a saved
   * list alone is insufficient. No client authority or automatic default host. */
  critterEffects?: {
    add(targetId: string | null, effectId: number, cause: number, draft: ScriptTransactionDraft): void
    remove(targetId: string | null, effectId: number, draft: ScriptTransactionDraft): void
    expertise?(targetId: string | null, discipline: number, draft: ScriptTransactionDraft): number
  }
  /**64/65/114: synchronous document/asset and recipient admission in this
   * transaction. Null/noncontrolled recipients return null, never broadcast. */
  written?: {
    prepare(
      kind: ScriptWrittenKind,
      startLine: number,
      recipientId: string | null,
      draft: ScriptTransactionDraft,
    ): ScriptWrittenPresentation | null
    setStart?(objectId: string, startLine: number, draft: ScriptTransactionDraft): void
    readStart?(objectId: string, draft: ScriptTransactionDraft): number
  }
  /** Original SCR90 read from the actual controlled-object/stat owners. */
  scrollDistance?: { read(draft: ScriptTransactionDraft): number }
  /** Original condition26 has separate NPC and application callbacks. These
   * synchronous reads observe the actual world/session candidate, including a
   * close before a nested SCR continuation. No callback is inferred as false. */
  dialogueState?: {
    npcInterlocutor(id: string, draft: ScriptTransactionDraft): string | null
    applicationState(id: string, draft: ScriptTransactionDraft): boolean
  }
  /** SCR79 queues native item-use40 with three FIRST identities and signed
   * skill/adjustment operands. The defining host owns interruption, common
   * registration and reached skill effects; normal refusal has no result. */
  queuedItemUse?: {
    useItem(
      actorId: string | null,
      itemId: string | null,
      targetId: string,
      skill: number,
      adjustment: number,
      draft: ScriptTransactionDraft,
    ): void
  }
  /** SCR88 completes the original Portal frame toggle synchronously in this
   * draft. This is not an actor Use request and must not run a Use hook. */
  portalFrames?: { togglePortal(targetId: string, draft: ScriptTransactionDraft): void }
  objectRotation?: { set(targetId: string, direction: number, draft: ScriptTransactionDraft): void }
  /** Validates actual world sound content in the current transaction. Playback is client presentation. */
  soundSchemes?: { select(music: number, ambient: number, draft: ScriptTransactionDraft): string }
  /** Identity remains registered after destruction; draft reads expose staged
   * pose/lifecycle changes to nested hooks without mutating the live world. */
  getObject(id: string, draft?: ScriptTransactionDraft): ScriptObject | null
  /** Optional trusted source admission. The object is resolved in the current
   * world or restore candidate; aliases must return one canonical physical ID.
   * Missing source slot metadata is unsupported, never inferred from type. */
  attachmentSlot?(object: ScriptObject, point: number, draft?: ScriptTransactionDraft): ScriptAttachmentSlot | null
  /** Ownership/lifecycle service is the sole persistent destruction truth. */
  items?: ScriptItemLifecycle
  itemTransfers?: ScriptItemTransfers
  containers?: ScriptContainers
  newspapers?: ScriptNewspapers
  currency?: ScriptCurrency
  ammunition?: ScriptAmmunition
  resources?: ScriptResourceHost
  stats?: ScriptStatHost
  itemPower?: ScriptItemPowerHost
  eyeCandy?: ScriptEyeCandyHost
  floatingSpeech?: ScriptFloatingSpeechHost
  campaign?: ScriptCampaign
  critterConditions?: ScriptCritterConditions
  actorMetadata?: ScriptActorMetadata
  queuedMovement?: ScriptQueuedMovement
  /** Synchronous, trusted dispatch within the same due-event transaction. */
  dispatchHostEvent?(event: Readonly<ScriptHostEvent>, draft: ScriptTransactionDraft): void
  /** Consume private lifecycle bookkeeping when the scheduler drops a timer
   * whose target is null or already destroyed. This never executes gameplay. */
  discardHostEvent?(event: Readonly<ScriptHostEvent>, draft: ScriptTransactionDraft): void
  /** Native4C0C40: actual physical identity first, then right-PC/left-NPC
   * and persistent reaction slots1..9 in this same draft. Missing ownership
   * is unsupported, never a default false. No meeting-memory write grant. */
  metBefore?(leftId: string | null, rightId: string | null, draft: ScriptTransactionDraft): boolean
  isOff(id: string): boolean
  isNamed?(id: string, nameId: number): boolean
  party?: {
    leaderId(id: string): string | null
    isJilted(id: string): boolean
  }
  select?(selector: number, invocation: ScriptInvocation, draft: ScriptTransactionDraft): readonly ScriptObject[]
  prepareObjectWrites(writes: readonly ScriptObjectWrite[]): PreparedHostWrites
  /** Journal a successful invocation-time Off transition alongside other host
   * operations. This only stages derived data; physical writes still commit
   * after the complete script succeeds. */
  stageObjectOff?(write: Readonly<ScriptObjectWrite>, draft: ScriptTransactionDraft): void
  prepareTeleports?(
    writes: readonly ScriptTravelWrite[],
    objectWrites: readonly ScriptObjectWrite[],
    draft: ScriptTransactionDraft | undefined,
    context: ScriptFinalizationContext,
  ): PreparedHostWrites
  /** Aggregate derived object services after physical writes/travel have been
   * prepared. Applied after those physical participants in the same rollback
   * boundary. The revoked draft is only a trusted host identity here. */
  prepareObjectConsequences?(
    writes: readonly ScriptObjectWrite[],
    draft: ScriptTransactionDraft,
    context: ScriptObjectConsequenceContext,
  ): PreparedScriptParticipant | undefined
  /** Seal host participants after pending social effects and travel have been
   * prepared. The revoked draft is only an identity at this point. */
  finalizeDraft?(draft: ScriptTransactionDraft, context: ScriptFinalizationContext): void
  /** Trusted final-world participant prepared after all host drafts have been
   * sealed. Appended after registration/ownership participants already enlisted
   * by the script. Its preflight runs before any writes; apply and rollback
   * therefore bracket those physical lifecycles. The draft stays revoked. */
  prepareFinalizedWorld?(
    draft: ScriptTransactionDraft,
    context: ScriptObjectConsequenceContext,
  ): PreparedScriptParticipant | undefined
  /** Validate and stage session changes; no client event may escape apply(). */
  prepareDialogues?(
    requests: readonly ScriptDialogueRequest[],
    draft?: ScriptTransactionDraft,
  ): PreparedScriptParticipant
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
