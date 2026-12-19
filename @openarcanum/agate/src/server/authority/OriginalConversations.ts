// SPDX-License-Identifier: GPL-3.0-or-later
import { randomBytes } from 'node:crypto'
import { readOwnedRegistryGenerationMetadata } from '../../shared/entity/OwnedRegistryGeneration'
import Location from '../../shared/Location'
import type {
  ScriptDialogueRequest,
  ScriptTransactionDraft,
  PreparedScriptParticipant,
} from '../../shared/scripting/ScriptApi'
import type {
  DialogueEffect,
  OriginalDialogueProgram,
  DialogueTarget,
  DialogueNpcRow,
} from '../dialogue/OriginalDialogueSyntax'
import {
  beginOriginalDialogueEntry,
  completeOriginalDialogueEntry,
  createOriginalDialogueSession,
  originalDialogueToken,
  prepareOriginalDialogueReply,
  resolveOriginalDialogueReply,
  acknowledgeOriginalDialogueRefusal,
  selectOriginalDialogueResponses,
  evaluateOriginalDialogueExpertTraining,
  resumeOriginalDialogueHostAction,
  type OriginalDialogueSessionState,
  type OriginalDialogueFacts,
  type DialogueAdmissionOutcome,
  type DialogueReplyOutcome,
} from '../dialogue/OriginalDialogueRuntime'
import type { OriginalDialogueGreetingFacts, OriginalDialogueTextResolver } from '../dialogue/OriginalDialogueText'
import {
  beginOriginalDialogueService,
  chooseOriginalDialogueService,
  type OriginalDialogueServiceHost,
  type OriginalDialogueServiceState,
  type OriginalDialogueServiceResult,
} from '../dialogue/OriginalDialogueService'
import type AuthorityScripts from './AuthorityScripts'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import { originalTalkApproachInRange, originalTalkInRange } from '../dialogue/OriginalDialogueRange'
import type { OriginalNearTraversal } from './OriginalFollowerPolicy'
import {
  failure,
  position,
  samePosition,
  errorMessage,
  type AuthorityEntity,
  type AuthorityMap,
  type Outcome,
  type PendingUse,
  type PreparedUse,
  type UseResult,
} from './AuthorityTypes'
import { activeAuthorityMap, sameAuthorityWorld } from './AuthorityWorldScope'
import { prepareExactWrites } from './InventoryOwnership'
import type { MerchantPage } from '../../shared/trade/Merchant'
import type { OriginalMerchantBarterFacts } from '../dialogue/OriginalMerchantProfile'

/** These facts/effects are supplied by the world-owned source social service.
 * Text/session orchestration never substitutes missing stats or memberships. */
export type OriginalConversationServiceCapabilities = Omit<OriginalDialogueServiceHost, 'guard' | 'text'>
export interface OriginalConversationWorldDraft {
  begin(npcId: string): void
  close(npcId: string): void
  facts(npcId: string, flags: number): OriginalDialogueFacts
  greeting(npcId: string): OriginalDialogueGreetingFacts
  effect(npcId: string, effect: DialogueEffect): DialogueAdmissionOutcome | void
  leaderId(id: string): string | null
  pcLeaderId?(id: string): string | null
  /** Ordered direct membership, without presentation/lifecycle filtering. */
  activeFollowers?(id: string): readonly string[]
  barterFacts?(npcId: string): OriginalMerchantBarterFacts
  stageTradeReaction?(npcId: string, pcId: string, profit: number): Readonly<{ delta: number }>
  isJilted(id: string): boolean
  /** Fresh capabilities over this exact draft and player/NPC pair. The
   * conversation service supplies its own text resolver and fault guard. */
  serviceHost?(npcId: string): OriginalConversationServiceCapabilities
  prepare(): readonly PreparedScriptParticipant[]
  discard(): void
}
export interface OriginalConversationWorld {
  draft(actor: AuthorityEntity, script: ScriptTransactionDraft): OriginalConversationWorldDraft
  leaderId(id: string, script?: ScriptTransactionDraft): string | null
  pcLeaderId?(id: string, script?: ScriptTransactionDraft): string | null
  activeFollowers?(id: string, script?: ScriptTransactionDraft): readonly string[]
  isJilted(id: string): boolean
}
export interface OriginalConversationDefinition {
  readonly id: string
  readonly label: string
  readonly scriptId: string
}
export interface OriginalConversationPage {
  kind: 'conversation'
  targetId: string
  closed: boolean
  /** Server-owned source projection will be checked against a fresh command. */
  sourceReplyRevalidation?: true
  conversationId?: string
  nodeId?: string
  speaker?: string
  text?: string
  options?: { id: string; text: string }[]
}
export type OriginalConversationResult = OriginalConversationPage | MerchantPage
/** Trusted world-owned lifecycle over the current transaction. A retained
 * speech callback receives each reply's fresh draft, never the opening draft. */
export interface OriginalScriptedDialogueLifecycle {
  /** Read-only host continuation policy; never repeats opening effects. */
  canContinue?(script: ScriptTransactionDraft): boolean
  beforeBegin(script: ScriptTransactionDraft, reopening: boolean): boolean
  afterBegin(script: ScriptTransactionDraft): void
  prepareActors(script: ScriptTransactionDraft): void
  prepareSpeech(script: ScriptTransactionDraft, speechId: number): void
}
export interface GeneratedOriginalConversationDefinition extends OriginalConversationDefinition {
  readonly sourcePath: string
}
export interface GeneratedOriginalConversationTargets {
  readonly definitions: readonly GeneratedOriginalConversationDefinition[]
  readonly entityRegistry: ReadonlyMap<string, AuthorityEntity>
  binding(attachmentId: string): { readonly scriptId: string } | null
  assertLineage(definition: GeneratedOriginalConversationDefinition, entity: AuthorityEntity): void
}
interface Target extends OriginalConversationDefinition {
  readonly entity: AuthorityEntity
  readonly prototype: number
}
interface Active {
  readonly conversationId: string
  readonly targetId: string
  readonly socket: object
  readonly actor: AuthorityEntity
  readonly target: Target
  readonly location: [number, number]
  readonly actorLocation: [number, number]
  readonly mapEpoch: number
  readonly scriptId: string
  readonly program: OriginalDialogueProgram
  readonly state: OriginalDialogueSessionState
  readonly mode: 'source' | 'generated-close' | 'refusal' | 'service'
  readonly service?: OriginalDialogueServiceState
  readonly origin: 'talk' | 'scripted'
  readonly lifecycle?: OriginalScriptedDialogueLifecycle
  readonly page: OriginalConversationPage
  readonly offered: ReadonlySet<string>
  revision: number
}
interface OfferProjection {
  readonly program: OriginalDialogueProgram
  readonly state: OriginalDialogueSessionState
  readonly npc: DialogueNpcRow
  readonly mode: 'source' | 'generated-close'
  readonly text: string
  readonly speechId: number
  readonly options: readonly Readonly<{ id: string; text: string }>[]
  readonly draws: readonly Readonly<{ minimum: number; maximum: number; value: number }>[]
}
interface Preparation {
  readonly socket: object
  readonly actor: AuthorityEntity
  readonly target: Target
  readonly script: ScriptTransactionDraft
  readonly effects: OriginalConversationWorldDraft
  readonly origin: Active['origin']
  lifecycle?: OriginalScriptedDialogueLifecycle
  applicationReady: boolean
  opening?: boolean
  openingSpeechId?: number
  next: Active | null
  page: OriginalConversationResult | null
  opened: boolean
  finalized: boolean
  closedForContinuation?: boolean
  expired?: boolean
}
interface Options {
  readonly map: AuthorityMap
  readonly scripts: AuthorityScripts
  readonly world: OriginalConversationWorld
  readonly definitions: readonly OriginalConversationDefinition[]
  readonly programs: ReadonlyMap<string, OriginalDialogueProgram>
  readonly text: OriginalDialogueTextResolver
  mapEpoch(): number
  mutationRevision(): number
  /** Same publication range check as command admission. Revalidation cannot
   * make an old client command current merely because the page still matches. */
  currentRevision?(revision: number): boolean
  /** Resolve only a real owner session for this world/player. Validation is
   * retained through apply and publication; publication cannot replay effects. */
  scriptedOwner?(
    playerId: string,
    script: ScriptTransactionDraft,
    request: Readonly<ScriptDialogueRequest>,
    requestedSocket?: object,
  ): {
    readonly actor: AuthorityEntity
    readonly socket: object
    readonly lifecycle?: OriginalScriptedDialogueLifecycle
    validate(): void
    publish(page: OriginalConversationPage): void
  } | null
  /** Actual arrived actor/target Near geometry. Planning must not call this
   * capability, because a reached portal probe may execute Unlock hooks. */
  approachProbe?(actor: AuthorityEntity, target: AuthorityEntity): OriginalNearTraversal
  openMerchant?(
    socket: object,
    actor: AuthorityEntity,
    merchant: AuthorityEntity,
    speaker: string,
    draft: ScriptTransactionDraft,
    closeDialogue: () => void,
  ): MerchantPage
}
interface ResolvedDialogueOwner {
  readonly actor: AuthorityEntity
  readonly socket: object
  readonly lifecycle?: OriginalScriptedDialogueLifecycle
  validate(): void
  publish(page: OriginalConversationPage): void
}
function unsupported(detail: string): never {
  throw Object.assign(new Error(`Original dialogue: ${detail}`), { code: 'ORIGINAL_DIALOGUE_UNSUPPORTED' })
}
const conversationOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata
function conversationRegistryKind(value: unknown): boolean {
  return value instanceof Map || conversationOwnedRegistryMetadata(value) !== null
}
const hasPendingDialogueRequests = ScriptEngine.prototype.hasPendingDialogueRequests
const nativeSessionAssertDraft = ScriptEngine.prototype.assertDraft
const actualDialogueRequest = ScriptEngine.prototype.readDialogueRequest
const conversationNativeEffect = ScriptEngine.prototype.runNativeEffect,
  conversationWeakGet = WeakMap.prototype.get,
  conversationWeakSet = WeakMap.prototype.set
const validText = (text: unknown, limit: number): text is string =>
  typeof text === 'string' && text.trim().length > 0 && text.length <= limit && !/[\x00-\x08\x0b-\x1f\x7f]/.test(text)

/** A private, socket-owned conversation service over real source attachments.
 * All script/social/session effects prepare before a single commit. */
export default class OriginalConversations {
  readonly #nativeSession: Readonly<{ options: Options; engine: ScriptEngine }>
  #nativeActive: Active | null = null
  #nativePreparation: Preparation | null = null
  #nativeDraft: ScriptTransactionDraft | null = null
  #nativeNext: Active | null = null
  #disposed = false
  readonly #lifecycleOwners = new WeakMap<OriginalScriptedDialogueLifecycle, () => void>()
  readonly #continuationPolicies = new WeakMap<
    OriginalScriptedDialogueLifecycle,
    (script: ScriptTransactionDraft) => boolean
  >()
  readonly #offerProjections = new WeakMap<Active, OfferProjection>()
  readonly targets = new Map<string, Target>()
  private readonly fixedTargets: ReadonlyMap<string, Target>
  private generatedTargets: ReadonlyMap<string, Target> = new Map()
  active: Active | null = null
  private generation = 0
  private turn = 0
  private readonly prefix = randomBytes(16).toString('hex')
  private preparing: Preparation | null = null
  constructor(private readonly options: Options) {
    this.#nativeSession = Object.freeze({ options, engine: options.scripts.engine })
    if (options.definitions.length > 64) throw new Error('Too many original conversation bindings')
    const objects = new Map([...options.map.entityManager.entities.values()].map(entity => [entity.sourcePath, entity]))
    for (const definition of options.definitions) {
      const entity = objects.get(definition.id),
        program = options.programs.get(definition.scriptId)
      if (
        !validText(definition.id, 1024) ||
        !validText(definition.label, 128) ||
        this.targets.has(definition.id) ||
        !entity ||
        entity.base.type !== 'Npc' ||
        !entity.npc ||
        !entity.critter ||
        !program ||
        options.scripts.engine.peekBinding(`${definition.id}#9`)?.scriptId !== definition.scriptId
      )
        throw new Error('Invalid original conversation binding')
      this.targets.set(definition.id, Object.freeze({ ...definition, entity, prototype: entity.base.prototype }))
    }
    this.fixedTargets = new Map(this.targets)
  }
  /** Retail567400 reads the selected player's application flag. This world
   * owns one controlled-player session; NPC reaction slot0 is a separate read.
   * A pending close must be visible before its nested SCR continuation. */
  readNativeApplicationDialogue(script: ScriptTransactionDraft): boolean {
    const scope = this.#nativeSession
    const current = () => {
      if (
        this.#disposed ||
        this.options !== scope.options ||
        scope.options.scripts.engine !== scope.engine ||
        this.active !== this.#nativeActive
      )
        unsupported('native application dialogue requires its live session owner')
    }
    current()
    nativeSessionAssertDraft.call(scope.engine, script)
    return script.guard(() => {
      current()
      if (this.preparing !== this.#nativePreparation || (this.#nativeDraft !== null && this.#nativeDraft !== script))
        unsupported('native application dialogue has a foreign preparation')
      const active = this.#nativeActive,
        generation = this.generation,
        value =
          this.#nativeDraft === script
            ? this.#nativeNext !== null && this.#nativePreparation!.applicationReady
            : active !== null
      // The script candidate may legitimately close/reopen later in this same
      // transaction. Reserve the committed prefix, not its earlier decision.
      script.enlist({
        preflightApply: () => {
          current()
          if (this.#nativeActive !== active || this.generation !== generation)
            unsupported('native application dialogue session changed')
        },
        apply() {},
        rollback() {},
      })
      return value
    })
  }
  /** Register only complete, capability-admitted source programs. Retained
   * inactive copies remain outside the target set without losing their ECS ID. */
  prepareGeneratedTargets(input: GeneratedOriginalConversationTargets): PreparedScriptParticipant {
    if (
      !input ||
      !Array.isArray(input.definitions) ||
      input.definitions.length + this.fixedTargets.size > 64 ||
      !conversationRegistryKind(input.entityRegistry) ||
      typeof input.binding !== 'function' ||
      typeof input.assertLineage !== 'function' ||
      this.preparing
    )
      unsupported('generated target declaration')
    const binding = input.binding.bind(input),
      lineageMethod = input.assertLineage.bind(input),
      registry = this.options.map.entityManager.entities,
      candidateRegistry = input.entityRegistry,
      definitions = input.definitions.map(row => Object.freeze({ ...row })),
      targets = new Map(this.fixedTargets),
      generated = new Map<string, Target>()
    const sameEntries = (
      map: ReadonlyMap<string, AuthorityEntity>,
      entries: readonly (readonly [string, AuthorityEntity])[],
    ) => {
      const actual = [...map]
      return (
        actual.length === entries.length &&
        actual.every(
          ([id, entity], index) => id === entries[index]![0] && entity === entries[index]![1] && map.get(id) === entity,
        )
      )
    }
    const lineage = (definition: GeneratedOriginalConversationDefinition, entity: AuthorityEntity): void => {
      const result: unknown = lineageMethod(definition, entity)
      if (
        result &&
        (typeof result === 'object' || typeof result === 'function') &&
        typeof Reflect.get(result, 'then') === 'function'
      )
        void Promise.resolve(result).catch(() => {})
      if (result !== undefined) unsupported('generated target lineage must finish synchronously')
    }
    const beforeEntries = [...registry],
      afterEntries = [...candidateRegistry],
      assertions: (() => void)[] = []
    if (beforeEntries.some(([id, entity]) => candidateRegistry.get(id) !== entity))
      unsupported('generated target replaced a retained entity')
    for (const definition of definitions) {
      const entity = candidateRegistry.get(definition.id),
        program = this.options.programs.get(definition.scriptId)
      if (
        Object.keys(definition).sort().join(',') !== 'id,label,scriptId,sourcePath' ||
        !validText(definition.id, 1024) ||
        !validText(definition.sourcePath, 1024) ||
        definition.id === definition.sourcePath ||
        !validText(definition.label, 128) ||
        targets.has(definition.id) ||
        !entity ||
        entity.sourcePath !== definition.id ||
        entity.id !== definition.id ||
        entity.base.type !== 'Npc' ||
        !entity.npc ||
        !entity.critter ||
        !sameAuthorityWorld(this.options.map, entity.map) ||
        !program ||
        program.id !== Number(definition.scriptId.slice(8)) ||
        binding(`${definition.id}#9`)?.scriptId !== definition.scriptId
      )
        unsupported('invalid generated target binding')
      if (lineage(definition, entity) !== undefined) unsupported('generated target lineage must finish synchronously')
      const base = entity.base,
        npc = entity.npc,
        critter = entity.critter,
        map = entity.map,
        prototype = base.prototype,
        target = this.generatedTargets.get(definition.id)
      if (target && (target.entity !== entity || target.label !== definition.label || target.prototype !== prototype))
        unsupported('generated target identity changed')
      const next =
        target && target.scriptId === definition.scriptId
          ? target
          : Object.freeze({
              id: definition.id,
              label: definition.label,
              scriptId: definition.scriptId,
              entity,
              prototype,
            })
      targets.set(definition.id, next)
      generated.set(definition.id, next)
      assertions.push(() => {
        if (
          entity.id !== definition.id ||
          entity.sourcePath !== definition.id ||
          entity.base !== base ||
          entity.npc !== npc ||
          entity.critter !== critter ||
          entity.map !== map ||
          base.type !== 'Npc' ||
          base.prototype !== prototype ||
          this.options.programs.get(definition.scriptId) !== program ||
          binding(`${definition.id}#9`)?.scriptId !== definition.scriptId ||
          lineage(definition, entity) !== undefined
        )
          unsupported('generated target lineage or binding changed')
      })
    }
    if (this.active && targets.get(this.active.targetId) !== this.active.target)
      unsupported('close active generated conversation before deactivation or code change')
    const active = this.active,
      turn = this.turn,
      generation = this.generation
    const check = (after: boolean) => {
      if (
        this.active !== active ||
        this.turn !== turn ||
        this.generation !== generation ||
        this.preparing ||
        !sameEntries(registry, beforeEntries) ||
        !sameEntries(candidateRegistry, afterEntries) ||
        (after
          ? this.options.map.entityManager.entities !== candidateRegistry
          : this.options.map.entityManager.entities !== registry &&
            this.options.map.entityManager.entities !== candidateRegistry)
      )
        unsupported('generated target world was superseded')
      for (const assertion of assertions) assertion()
      if (
        after &&
        definitions.some(
          definition => this.options.scripts.engine.peekBinding(`${definition.id}#9`)?.scriptId !== definition.scriptId,
        )
      )
        unsupported('generated target requires committed script attachments')
    }
    const writes = prepareExactWrites(
      [
        [this, 'targets', targets],
        [this, 'generatedTargets', generated],
      ],
      () => check(false),
      () => check(true),
    )
    let applied = false,
      finished = false,
      published = false
    const preflightRollback = () => {
      if (published) unsupported('published generated target')
      if (applied) writes.preflight(true)
    }
    return {
      apply: () => {
        if (applied || finished) unsupported('uncommitted or replayed generated target')
        try {
          if (this.options.map.entityManager.entities !== candidateRegistry)
            unsupported('uncommitted generated target registry')
          writes.preflight(false)
          if (
            definitions.some(
              definition =>
                this.options.scripts.engine.peekBinding(`${definition.id}#9`)?.scriptId !== definition.scriptId,
            )
          )
            unsupported('generated target requires committed script attachments')
          writes.apply()
          applied = true
        } catch (error) {
          finished = true
          throw error
        }
      },
      preflightRollback,
      rollback: () => {
        preflightRollback()
        if (applied) {
          writes.rollback()
          applied = false
        }
        finished = true
      },
      discard: () => {
        if (applied) unsupported('unreverted generated target')
        finished = true
      },
      publish: () => {
        if (!applied || finished) unsupported('uncommitted generated target')
        writes.preflight(true)
        published = true
        finished = true
      },
    }
  }
  private present(target: Target): boolean {
    const entity = target.entity
    return (
      sameAuthorityWorld(this.options.map, entity.map) &&
      entity.map === activeAuthorityMap(this.options.map) &&
      entity.map.entityManager.entities.get(entity.id) === entity &&
      entity.base.type === 'Npc' &&
      entity.sourcePath === target.id &&
      entity.base.prototype === target.prototype &&
      !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
      !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
      (!entity.combatLife || entity.combatLife === 'conscious') &&
      this.options.scripts.engine.peekBinding(`${target.id}#9`)?.scriptId === target.scriptId
    )
  }
  snapshots() {
    return [...this.targets.values()]
      .filter(target => this.present(target))
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(target => ({
        id: target.id,
        kind: 'conversation' as const,
        label: target.label,
        location: position(target.entity),
      }))
  }
  prepare(id: string, actor: AuthorityEntity): Outcome<PreparedUse> {
    const target = this.targets.get(id)
    if (!target || !this.present(target) || actor.base.type !== 'Pc' || actor.map !== target.entity.map)
      return failure('UNKNOWN_TARGET', 'No available original conversation has that identity')
    const location = position(target.entity),
      origin = position(actor)
    // Already-near Talk retains its own strict <5 rule. Only the native
    // initially distant child captures Near1 and requires arrival geometry.
    if (originalTalkInRange('Pc', origin, location))
      return { path: [origin], pending: { targetId: id, entity: target.entity, location } }
    if (typeof this.options.approachProbe !== 'function')
      return failure('ORIGINAL_TALK_APPROACH_UNSUPPORTED', 'Original Talk approach requires native Near geometry')
    let path: [number, number][] | undefined
    for (let x = location[0] - 1; x <= location[0] + 1; x++)
      for (let y = location[1] - 1; y <= location[1] + 1; y++) {
        if (x < 0 || y < 0 || x > 0xffffffff || y > 0xffffffff) continue
        const endpoint: [number, number] = [x, y]
        const route = actor.map.pathFind
          .findPath(actor.base.location, new Location(endpoint))
          .map(point => [point.x, point.y] as [number, number])
        if (
          route.length >= 2 &&
          samePosition(route[0]!, origin) &&
          samePosition(route.at(-1)!, endpoint) &&
          (!path || route.length < path.length)
        )
          path = route
      }
    return path
      ? { path, pending: { targetId: id, entity: target.entity, location, originalTalkApproach: true } }
      : failure('NO_PATH', 'No walkable path reaches original Talk Near1')
  }
  apply(pending: PendingUse, actor: AuthorityEntity): Outcome<UseResult> {
    const target = this.targets.get(pending.targetId)
    const current = () =>
      !!target &&
      this.targets.get(pending.targetId) === target &&
      target.entity === pending.entity &&
      this.present(target) &&
      samePosition(position(target.entity), pending.location) &&
      actor.base.type === 'Pc' &&
      actor.map === target.entity.map
    if (!current()) return failure('TARGET_CHANGED', 'Original speaker changed during the approach')
    if (pending.originalTalkApproach === true) {
      const probe = this.options.approachProbe
      if (typeof probe !== 'function')
        return failure('ORIGINAL_TALK_APPROACH_UNSUPPORTED', 'Original Talk approach requires native Near geometry')
      const origin = position(actor)
      const reached = originalTalkApproachInRange(origin, pending.location, () =>
        probe.call(this.options, actor, target!.entity),
      )
      // A reached permission hook may change Off, teleport or replace the
      // speaker. Never admit the old read after that synchronous capability.
      if (!current() || !samePosition(position(actor), origin))
        return failure('TARGET_CHANGED', 'Original speaker or player changed during the approach probe')
      return reached
        ? { result: { kind: 'conversation', targetId: target!.id } }
        : failure('OUT_OF_RANGE', 'Reach original Talk Near1 geometry')
    }
    return originalTalkInRange('Pc', position(actor), pending.location)
      ? { result: { kind: 'conversation', targetId: target!.id } }
      : failure('OUT_OF_RANGE', 'Reach the original player Talk range')
  }
  leaderId(id: string, draft?: ScriptTransactionDraft): string | null {
    if (draft && this.preparing && this.preparing.script !== draft) unsupported('party read belongs to another draft')
    return this.preparing ? this.preparing.effects.leaderId(id) : this.options.world.leaderId(id, draft)
  }
  pcLeaderId(id: string, draft?: ScriptTransactionDraft): string | null {
    if (draft && this.preparing && this.preparing.script !== draft) unsupported('party read belongs to another draft')
    if (this.preparing) {
      if (!this.preparing.effects.pcLeaderId) unsupported('recursive PC leader service is unavailable')
      return this.preparing.effects.pcLeaderId(id)
    }
    if (!this.options.world.pcLeaderId) unsupported('recursive PC leader service is unavailable')
    return this.options.world.pcLeaderId(id, draft)
  }
  isJilted(id: string): boolean {
    return this.preparing ? this.preparing.effects.isJilted(id) : this.options.world.isJilted(id)
  }
  /** The server stamps the private capability after publishing its mutation. */
  recordRevision(revision: number) {
    if (this.active) this.active.revision = revision
  }
  /** Post-commit delivery must still refer to this genuine private session. */
  ownsScriptedPage(socket: object, actor: AuthorityEntity, page: OriginalConversationPage): boolean {
    if (this.#disposed || this.active !== this.#nativeActive) return false
    const active = this.#nativeActive
    return page.closed
      ? active === null
      : !!active &&
          active.socket === socket &&
          active.actor === actor &&
          active.conversationId === page.conversationId &&
          active.targetId === page.targetId
  }
  private target(id: string, actor: AuthorityEntity, origin: Active['origin'] = 'talk'): Target {
    const target = this.targets.get(id)
    if (
      !target ||
      !this.present(target) ||
      actor.base.type !== 'Pc' ||
      actor.map !== target.entity.map ||
      (origin === 'talk' && !originalTalkInRange('Pc', position(actor), position(target.entity)))
    )
      unsupported('speaker/player is unavailable or out of range')
    return target
  }
  private binding(context: Preparation) {
    return { id: `${context.target.id}#9`, scriptId: context.target.scriptId }
  }
  private facts(context: Preparation): OriginalDialogueFacts {
    let flags = 0
    for (let index = 0; index < 32; index++)
      flags = (flags | (context.script.attachmentFlag(this.binding(context), index) << index)) >>> 0
    return {
      ...context.effects.facts(context.target.id, flags),
      readGlobalFlag: id => context.script.sharedFlag(context.target.scriptId.split(':')[0]!, id),
      dialogueCounters: Object.freeze(
        Array.from({ length: 4 }, (_, index) => context.script.attachmentCounter(this.binding(context), index)),
      ) as readonly [number, number, number, number],
    }
  }
  private override(context: Preparation): OriginalDialogueProgram | null {
    const binding = this.options.scripts.engine.peekBinding(`${context.target.id}#31`)
    if (!binding?.scriptId) return null
    return (
      this.options.programs.get(binding.scriptId) ??
      unsupported(`override ${binding.scriptId} has no reviewed source program`)
    )
  }
  private effect(context: Preparation, effects: readonly DialogueEffect[]): DialogueReplyOutcome | undefined {
    let admission: DialogueReplyOutcome | undefined
    for (const effect of effects) {
      if (effect.kind === 'local-flag')
        context.script.setAttachmentFlag(this.binding(context), effect.flag, effect.value)
      else if (effect.kind === 'set-global-flag')
        context.script.setSharedFlag(context.target.scriptId.split(':')[0]!, effect.flagId, effect.value)
      else if (effect.kind === 'local-counter')
        context.script.setAttachmentCounter(this.binding(context), effect.counter, effect.value)
      else if (effect.kind === 'expert-training') {
        // ET only selects its source success/refusal branch. The later TR
        // effect owns the actual tier mutation; preceding effects and LF are
        // already visible through this same transaction's reviewed facts.
        admission = evaluateOriginalDialogueExpertTraining(effect, this.facts(context))
      } else {
        const outcome = context.effects.effect(context.target.id, effect)
        if (effect.kind === 'join' || effect.kind === 'unwait') {
          if (!outcome) unsupported(`no admission outcome for row${effect.diagnostic.recordId} ${effect.kind}`)
          admission = outcome
        }
      }
    }
    return admission
  }
  private issue(
    context: Preparation,
    state: OriginalDialogueSessionState,
    mode: Active['mode'],
    speech: { readonly text: string; readonly speechId: number },
    options: { id: string; text: string }[],
    service?: OriginalDialogueServiceState,
  ) {
    if (
      !validText(speech.text, 2048) ||
      !Number.isSafeInteger(speech.speechId) ||
      !options.length ||
      options.length > 5 ||
      options.some(option => !validText(option.text, 512))
    )
      unsupported('source page exceeds supported private UI bounds')
    const conversationId = `${this.prefix}-${++this.turn}`
    const page: OriginalConversationPage = {
      kind: 'conversation',
      targetId: context.target.id,
      closed: false,
      conversationId,
      nodeId: String(state.npcLine),
      speaker: context.target.label,
      text: speech.text,
      options,
    }
    context.next = {
      conversationId,
      targetId: context.target.id,
      socket: context.socket,
      actor: context.actor,
      target: context.target,
      location: position(context.target.entity),
      actorLocation: position(context.actor),
      mapEpoch: this.options.mapEpoch(),
      scriptId: context.target.scriptId,
      program: this.options.programs.get(context.target.scriptId)!,
      state,
      mode,
      origin: context.origin,
      ...(context.lifecycle ? { lifecycle: context.lifecycle } : {}),
      ...(service ? { service } : {}),
      page: structuredClone(page),
      offered: new Set(options.map(option => option.id)),
      revision: this.options.mutationRevision(),
    }
    this.#nativeNext = context.next
    context.page = page
    if (context.opening) context.openingSpeechId = speech.speechId
    else context.lifecycle?.prepareSpeech(context.script, speech.speechId)
  }
  private close(context: Preparation) {
    //5678D0 clears the application flag before entering NPC cleanup.
    context.next = null
    this.#nativeNext = null
    context.applicationReady = false
    context.effects.close(context.target.id)
    context.page = { kind: 'conversation', targetId: context.target.id, closed: true }
  }
  private enter(context: Preparation, state: OriginalDialogueSessionState, line: number) {
    const program = this.options.programs.get(context.target.scriptId)!,
      entry = beginOriginalDialogueEntry(program, state, line)
    this.effect(context, entry.effects)
    const draws: { minimum: number; maximum: number; value: number }[] = [],
      greeting = context.effects.greeting(context.target.id),
      random = (min: number, max: number) => {
        const value = context.script.random(min, max)
        draws.push({ minimum: min, maximum: max, value })
        return value
      }
    const speech = this.options.text.npc(entry.npc, greeting, this.override(context), random)
    if (speech.closed) {
      this.close(context)
      return
    }
    const facts = this.facts(context),
      replies = selectOriginalDialogueResponses(program, line, facts)
    if (!replies.length) {
      const reply = this.options.text.generatedPc('close', greeting, random)
      this.issue(context, entry.candidate, 'generated-close', speech, [{ id: 'generated:close', text: reply.text }])
      this.rememberOffer(context, entry.npc, speech.speechId, draws)
      return
    }
    const ready = completeOriginalDialogueEntry(program, entry.candidate, entry.acceptance, facts)
    const options = ready.page.options.map(row => ({
      id: String(row.id),
      text: this.options.text.pc(row, greeting, random, {
        following: context.effects.leaderId(context.target.id) === context.actor.id,
      }).text,
    }))
    this.issue(context, ready.candidate, 'source', speech, options)
    this.rememberOffer(context, entry.npc, speech.speechId, draws)
  }
  private rememberOffer(
    context: Preparation,
    npc: DialogueNpcRow,
    speechId: number,
    draws: OfferProjection['draws'],
  ): void {
    const active = context.next
    if (!active || !context.lifecycle || !conversationWeakGet.call(this.#lifecycleOwners, context.lifecycle)) return
    if (active.mode !== 'source' && active.mode !== 'generated-close')
      unsupported('source offer projection requires a source page')
    const projection: OfferProjection = Object.freeze({
      program: active.program,
      state: active.state,
      npc,
      mode: active.mode,
      text: active.page.text!,
      speechId,
      options: Object.freeze(active.page.options!.map(row => Object.freeze({ ...row }))),
      draws: Object.freeze(draws.map(row => Object.freeze({ ...row }))),
    })
    conversationWeakSet.call(this.#offerProjections, active, projection)
    active.page.sourceReplyRevalidation = true
    if (context.page?.kind === 'conversation') context.page.sourceReplyRevalidation = true
  }
  /** Re-render the offered source page without entry effects, new random
   * draws, actor preparation or publication. An equal page permits the fresh
   * command to continue in this same transaction; it grants no stale command. */
  private matchesOffer(context: Preparation, active: Active, projection: OfferProjection): boolean {
    const validate =
      active.lifecycle &&
      (conversationWeakGet.call(this.#lifecycleOwners, active.lifecycle) as (() => void) | undefined)
    if (
      !validate ||
      this.#nativeActive !== active ||
      this.active !== active ||
      active.program !== projection.program ||
      active.state !== projection.state ||
      active.mode !== projection.mode ||
      this.options.programs.get(active.scriptId) !== projection.program ||
      active.state.npcLine !== projection.npc.id
    )
      return false
    return conversationNativeEffect.call(this.#nativeSession.engine, context.script, () => {
      validate()
      const canContinue = conversationWeakGet.call(this.#continuationPolicies, active.lifecycle!) as
        | ((script: ScriptTransactionDraft) => boolean)
        | undefined
      if (canContinue && !canContinue(context.script)) return false
      let index = 0
      const changed = Object.freeze({}),
        random = (minimum: number, maximum: number) => {
          const draw = projection.draws[index++]
          if (!draw || draw.minimum !== minimum || draw.maximum !== maximum) throw changed
          return draw.value
        }
      try {
        const greeting = context.effects.greeting(context.target.id),
          override = this.override(context),
          speech = this.options.text.npc(projection.npc, greeting, override, random)
        if (speech.closed || speech.text !== projection.text || speech.speechId !== projection.speechId) return false
        const replies = selectOriginalDialogueResponses(projection.program, projection.npc.id, this.facts(context))
        let options: readonly Readonly<{ id: string; text: string }>[]
        if (projection.mode === 'generated-close') {
          if (replies.length) return false
          options = [{ id: 'generated:close', text: this.options.text.generatedPc('close', greeting, random).text }]
        } else {
          if (!replies.length) return false
          options = replies.map(row => ({
            id: String(row.id),
            text: this.options.text.pc(row, greeting, random, {
              following: context.effects.leaderId(context.target.id) === context.actor.id,
            }).text,
          }))
        }
        validate()
        return (
          index === projection.draws.length &&
          options.length === projection.options.length &&
          options.every(
            (row, index) => row.id === projection.options[index]!.id && row.text === projection.options[index]!.text,
          )
        )
      } catch (error) {
        if (error === changed) return false
        throw error
      }
    }) as boolean
  }
  private begin(context: Preparation, program: OriginalDialogueProgram, line: number): void {
    context.applicationReady = false
    if (context.lifecycle && !context.lifecycle.beforeBegin(context.script, context.closedForContinuation === true)) {
      context.next = null
      this.#nativeNext = null
      context.page = { kind: 'conversation', targetId: context.target.id, closed: true }
      return
    }
    context.effects.begin(context.target.id)
    context.lifecycle?.afterBegin(context.script)
    context.opening = true
    try {
      this.enter(context, createOriginalDialogueSession(program), line)
      if (context.next) {
        context.lifecycle?.prepareActors(context.script)
        //567460 sets the application flag after actor preparation, before
        //568540 speaker facing/presentation. Reaction slot0 is already open.
        context.applicationReady = true
        context.lifecycle?.prepareSpeech(context.script, context.openingSpeechId!)
      }
    } finally {
      context.opening = false
      delete context.openingSpeechId
    }
  }
  private continuation(context: Preparation, state: OriginalDialogueSessionState, target: DialogueTarget) {
    if (target.kind === 'close') this.close(context)
    else if (target.kind === 'dialogue-line') this.enter(context, state, target.line)
    else {
      // Native567E30 closes temporary reaction slot0 before invoking the
      // negative DLG script target. The script observes that same candidate.
      this.close(context)
      context.closedForContinuation = true
      context.script.invoke({
        scriptId: context.target.scriptId,
        attachmentId: `${context.target.id}#9`,
        attachmentPoint: 9,
        entryLine: target.entryLine,
        triggererId: context.actor.id,
        attacheeId: context.target.id,
        playerId: context.actor.id,
      })
      // Its source dialog() request is consumed by prepareDialogues below.
    }
  }
  private serviceHost(context: Preparation): OriginalDialogueServiceHost {
    return context.script.guard(() => {
      const factory = context.effects.serviceHost
      if (typeof factory !== 'function') unsupported('authoritative T/H/C serviceHost is unavailable')
      const supplied = factory.call(context.effects, context.target.id)
      if (
        supplied &&
        (typeof supplied === 'object' || typeof supplied === 'function') &&
        typeof Reflect.get(supplied, 'then') === 'function'
      ) {
        void Promise.resolve(supplied).catch(() => {})
        unsupported('serviceHost must finish synchronously')
      }
      if (!supplied || typeof supplied !== 'object')
        unsupported('serviceHost did not provide authoritative capabilities')
      const names = [
        'basicSkillName',
        'spellName',
        'pcTraining',
        'setPcTraining',
        'npcHealingCollege',
        'healingSupplementary',
        'healingPermission',
        'npcHealingLevel',
        'npcHealingTraining',
        'npcIsImmediatePcFollower',
        'npcHasPcLeader',
        'effectiveReaction',
        'pcGold',
        'transferFee',
        'queueHealingSkill',
        'queueHealingSpell',
        'storyState',
      ] as const
      const captured = {} as OriginalConversationServiceCapabilities
      for (const name of names) {
        const method = supplied[name]
        if (typeof method !== 'function') unsupported(`serviceHost requires authoritative ${name}`)
        Object.defineProperty(captured, name, { value: method.bind(supplied), enumerable: true })
      }
      return Object.freeze({
        ...captured,
        guard: <T>(prepare: () => T) => context.script.guard(prepare),
        text: (request: Parameters<OriginalDialogueServiceHost['text']>[0]) => {
          const facts = context.effects.greeting(context.target.id)
          return this.options.text.service(request, facts, this.override(context), (minimum, maximum) =>
            context.script.random(minimum, maximum),
          )
        },
      })
    })
  }
  private serviceResult(
    context: Preparation,
    state: OriginalDialogueSessionState,
    result: OriginalDialogueServiceResult,
  ) {
    if (result.kind === 'page') {
      this.issue(
        context,
        state,
        'service',
        result.page.speech,
        result.page.options.map(option => ({ ...option })),
        result.state,
      )
      return
    }
    const resumed = resumeOriginalDialogueHostAction(
      this.options.programs.get(context.target.scriptId)!,
      state,
      originalDialogueToken(state),
    )
    if (resumed.continuation.kind !== 'target') unsupported('service did not retain an ordinary source continuation')
    const target = resumed.continuation.target,
      selected = result.target
    if (
      target.kind !== selected.kind ||
      (target.kind === 'dialogue-line' && (selected.kind !== 'dialogue-line' || target.line !== selected.line)) ||
      (target.kind === 'script-entry' && (selected.kind !== 'script-entry' || target.entryLine !== selected.entryLine))
    )
      unsupported('service changed its source continuation')
    this.continuation(context, resumed.candidate, target)
  }
  /** Called only from the engine's active prepare phase, never from apply(). */
  prepareDialogues(
    requests: readonly ScriptDialogueRequest[],
    script: ScriptTransactionDraft,
  ): PreparedScriptParticipant {
    const context = this.preparing
    if (!context) return this.prepareScriptedDialogue(requests, script)
    if (!context || context.script !== script || requests.length !== 1 || context.opened)
      unsupported('unexpected or recursive source dialogue request')
    const request = actualDialogueRequest.call(this.#nativeSession.engine, script, requests[0]!)
    if (
      request.npcId !== context.target.id ||
      request.playerId !== context.actor.id ||
      request.dialogueId !== context.target.scriptId ||
      request.attachmentId !== `${context.target.id}#9` ||
      request.attachmentPoint !== 9
    )
      unsupported('source dialogue request changed identity')
    context.opened = true
    if (
      context.origin === 'talk' &&
      !context.lifecycle &&
      !context.closedForContinuation &&
      this.#nativeSession.options.scriptedOwner
    ) {
      const owner = this.resolveDialogueOwner(request, script, context.socket)
      if (owner === null) {
        context.next = null
        this.#nativeNext = null
        context.applicationReady = false
        context.page = { kind: 'conversation', targetId: context.target.id, closed: true }
        return this.finalize(context)
      }
      const review = () => {
        owner.validate()
        if (
          owner.actor !== context.actor ||
          owner.socket !== context.socket ||
          this.targets.get(context.target.id) !== context.target ||
          !this.present(context.target) ||
          script.objectIsOff(context.actor.id) ||
          script.objectIsOff(context.target.id)
        )
          unsupported('Talk dialogue owner, speaker or player changed')
      }
      review()
      context.lifecycle = owner.lifecycle
      const actorLocation = position(context.actor),
        targetLocation = position(context.target.entity),
        preflight = () => {
          owner.validate()
          if (
            this.targets.get(context.target.id) !== context.target ||
            !this.present(context.target) ||
            !samePosition(position(context.actor), actorLocation) ||
            !samePosition(position(context.target.entity), targetLocation)
          )
            unsupported('Talk dialogue prefix changed before apply')
        }
      // Talk's private ACK carries the page. It must not also publish the
      // automatic-event path, and its exact requesting socket must survive apply.
      script.enlist({ preflightApply: preflight, apply: owner.validate, rollback() {} })
    }
    // Native57CC70 runs Dialog9 before any encounter begins. Only an actual
    // dialog() request creates reaction slot0; a speech-only SkipDefault does
    // not create or close an encounter. Negative DLG continuations have also
    // closed their old slot before reaching this request.
    if (!context.next || context.closedForContinuation) {
      this.begin(context, this.options.programs.get(context.target.scriptId)!, request.entryLine)
      context.closedForContinuation = false
    } else this.enter(context, createOriginalDialogueSession(context.next.program), request.entryLine)
    return this.finalize(context)
  }
  private resolveDialogueOwner(
    request: Readonly<ScriptDialogueRequest>,
    script: ScriptTransactionDraft,
    requestedSocket?: object,
  ): ResolvedDialogueOwner | null {
    const scope = this.#nativeSession,
      resolve = scope.options.scriptedOwner
    if (
      this.#disposed ||
      this.options !== scope.options ||
      scope.options.scripts.engine !== scope.engine ||
      this.active !== this.#nativeActive ||
      typeof resolve !== 'function'
    )
      unsupported('dialogue requires its live presentation owner')
    nativeSessionAssertDraft.call(scope.engine, script)
    const owner = resolve(request.playerId, script, request, requestedSocket)
    if (owner === null) return null
    if (owner && typeof Reflect.get(owner, 'then') === 'function') {
      void Promise.resolve(owner).catch(() => {})
      unsupported('automatic dialogue owner must finish synchronously')
    }
    if (
      !owner ||
      typeof owner.validate !== 'function' ||
      typeof owner.publish !== 'function' ||
      !owner.actor ||
      !owner.socket
    )
      unsupported('automatic dialogue owner is invalid')
    const check = owner.validate.bind(owner),
      send = owner.publish.bind(owner),
      completed = (value: unknown, label: string) => {
        if (value !== undefined) {
          if (value && typeof Reflect.get(Object(value), 'then') === 'function')
            void Promise.resolve(value).catch(() => {})
          unsupported(`${label} must finish synchronously without a result`)
        }
      },
      validate = () => completed(check(), 'automatic dialogue validation'),
      publish = (page: OriginalConversationPage) => completed(send(page), 'automatic dialogue publication')
    validate()
    if (requestedSocket !== undefined && owner.socket !== requestedSocket)
      unsupported('Talk dialogue owner did not match its requesting socket')
    const supplied = owner.lifecycle
    let lifecycle: OriginalScriptedDialogueLifecycle | undefined
    if (supplied !== undefined) {
      if (
        !supplied ||
        ['beforeBegin', 'afterBegin', 'prepareActors', 'prepareSpeech'].some(
          name => typeof Reflect.get(supplied, name) !== 'function',
        )
      )
        unsupported('automatic dialogue lifecycle is invalid')
      const before = supplied.beforeBegin.bind(supplied),
        after = supplied.afterBegin.bind(supplied),
        actors = supplied.prepareActors.bind(supplied),
        speech = supplied.prepareSpeech.bind(supplied)
      lifecycle = Object.freeze({
        beforeBegin: (draft: ScriptTransactionDraft, reopening: boolean) => {
          validate()
          const value: unknown = before(draft, reopening)
          if (typeof value !== 'boolean') {
            if (value && typeof Reflect.get(Object(value), 'then') === 'function')
              void Promise.resolve(value).catch(() => {})
            unsupported('automatic dialogue admission must return a synchronous boolean')
          }
          return value
        },
        afterBegin: (draft: ScriptTransactionDraft) => {
          validate()
          completed(after(draft), 'automatic dialogue lifecycle')
        },
        prepareActors: (draft: ScriptTransactionDraft) => {
          validate()
          completed(actors(draft), 'automatic dialogue lifecycle')
        },
        prepareSpeech: (draft: ScriptTransactionDraft, id: number) => {
          validate()
          completed(speech(draft, id), 'automatic dialogue lifecycle')
        },
      })
      conversationWeakSet.call(this.#lifecycleOwners, lifecycle, validate)
      if (supplied.canContinue !== undefined) {
        if (typeof supplied.canContinue !== 'function') unsupported('automatic dialogue continuation policy is invalid')
        const continuation = supplied.canContinue.bind(supplied)
        conversationWeakSet.call(this.#continuationPolicies, lifecycle, (draft: ScriptTransactionDraft) => {
          validate()
          const value: unknown = continuation(draft)
          if (typeof value !== 'boolean') {
            if (value && typeof Reflect.get(Object(value), 'then') === 'function')
              void Promise.resolve(value).catch(() => {})
            unsupported('automatic dialogue continuation must return a synchronous boolean')
          }
          return value
        })
      }
    }
    return { actor: owner.actor, socket: owner.socket, validate, publish, ...(lifecycle ? { lifecycle } : {}) }
  }
  private prepareScriptedDialogue(
    requests: readonly ScriptDialogueRequest[],
    script: ScriptTransactionDraft,
  ): PreparedScriptParticipant {
    const scope = this.#nativeSession
    if (
      this.#disposed ||
      this.options !== scope.options ||
      scope.options.scripts.engine !== scope.engine ||
      this.active !== this.#nativeActive ||
      this.#nativePreparation
    )
      unsupported('automatic dialogue requires its live session owner')
    nativeSessionAssertDraft.call(scope.engine, script)
    if (requests.length !== 1) unsupported('one automatic dialogue request is required')
    const request = actualDialogueRequest.call(scope.engine, script, requests[0]!)
    return script.guard(() => {
      if (this.active) unsupported('automatic dialogue replacement requires its original close path')
      const owner = this.resolveDialogueOwner(request, script)
      // An explicitly unavailable presentation owner is a host policy, like
      // action4's absent application callback. It creates no reaction/session.
      if (owner === null) return { apply() {}, rollback() {} }
      const { validate, publish, lifecycle } = owner,
        actor = owner.actor,
        socket = owner.socket,
        target = this.targets.get(request.npcId)
      const review = () => {
        validate()
        if (
          this.#disposed ||
          this.options !== scope.options ||
          scope.options.scripts.engine !== scope.engine ||
          this.active !== this.#nativeActive ||
          !target ||
          this.targets.get(request.npcId) !== target ||
          !this.present(target) ||
          target.scriptId !== request.dialogueId ||
          actor.id !== request.playerId ||
          actor.base.type !== 'Pc' ||
          actor.map !== target.entity.map ||
          actor.map.entityManager.entities.get(actor.id) !== actor ||
          script.objectIsOff(actor.id) ||
          script.objectIsOff(target.id)
        )
          unsupported('automatic dialogue player, speaker or code identity changed')
      }
      review()
      const actorLocation = position(actor),
        targetLocation = position(target!.entity)
      const context: Preparation = {
        socket,
        actor,
        target: target!,
        script,
        effects: scope.options.world.draft(actor, script),
        origin: 'scripted',
        ...(lifecycle ? { lifecycle } : {}),
        applicationReady: false,
        next: null,
        page: null,
        opened: true,
        finalized: false,
      }
      this.preparing = context
      this.#nativePreparation = context
      this.#nativeDraft = script
      this.#nativeNext = null
      try {
        // This is the actual action4, not a Talk/Use command. Its source row,
        // point19 or missing attachment ID remain intact in the engine record.
        this.begin(context, scope.options.programs.get(request.dialogueId)!, request.entryLine)
        const session = this.finalize(context),
          page = structuredClone(context.page!) as OriginalConversationPage,
          before = this.active,
          generation = this.generation
        const preflight = () => {
          validate()
          if (
            this.#disposed ||
            this.active !== before ||
            this.#nativeActive !== before ||
            this.generation !== generation ||
            this.targets.get(target!.id) !== target ||
            !this.present(target!) ||
            !samePosition(position(actor), actorLocation) ||
            !samePosition(position(target!.entity), targetLocation)
          )
            unsupported('automatic dialogue session prefix changed')
        }
        return {
          preflightApply: preflight,
          apply: () => {
            validate()
            session.apply()
          },
          rollback: () => session.rollback(),
          publish: () => {
            validate()
            if (this.#nativeActive !== context.next || this.active !== context.next)
              unsupported('automatic dialogue publication was superseded')
            publish(page)
          },
        }
      } catch (error) {
        context.effects.discard()
        throw error
      } finally {
        this.preparing = null
        this.#nativePreparation = null
        this.#nativeDraft = null
        this.#nativeNext = null
      }
    })
  }
  private finalize(context: Preparation): PreparedScriptParticipant {
    if (context.finalized || !context.page) unsupported('dialogue has no completed source page')
    if (
      this.#nativePreparation !== context ||
      this.#nativeDraft !== context.script ||
      this.#nativeNext !== context.next ||
      this.active !== this.#nativeActive
    )
      unsupported('native dialogue candidate changed')
    context.finalized = true
    for (const participant of context.effects.prepare()) context.script.enlist(participant)
    const before = this.active,
      generation = this.generation,
      next = context.next
    let applied = false
    return {
      apply: () => {
        if (applied || this.active !== before || this.generation !== generation)
          unsupported('conversation changed during preparation')
        this.active = next
        this.generation++
        applied = true
        this.#nativeActive = next
      },
      rollback: () => {
        if (!applied) return
        if (this.active !== next || this.generation !== generation + 1)
          unsupported('conversation rollback was superseded')
        this.active = before
        this.generation++
        applied = false
        this.#nativeActive = before
      },
    }
  }
  private execute(
    socket: object,
    actor: AuthorityEntity,
    target: Target,
    run: (context: Preparation) => void,
  ): Outcome<{ result: OriginalConversationResult; changed: true }> {
    if (this.preparing) return failure('CONVERSATION_BUSY', 'Another original conversation is being prepared')
    if (this.active && this.active.socket !== socket)
      return failure('CONVERSATION_BUSY', 'Another owner session is speaking to this NPC')
    let context: Preparation | undefined
    try {
      const transaction = this.options.scripts.engine.prepareDraft(
        script => {
          context = {
            socket,
            actor,
            target,
            script,
            effects: this.options.world.draft(actor, script),
            next: this.active,
            origin: this.active?.origin ?? 'talk',
            ...(this.active?.lifecycle ? { lifecycle: this.active.lifecycle } : {}),
            applicationReady: this.active !== null,
            page: null,
            opened: false,
            finalized: false,
          }
          this.preparing = context
          this.#nativePreparation = context
          this.#nativeDraft = script
          this.#nativeNext = context.next
          run(context)
          // SCR dialog requests finish preparation through prepareDialogues.
          if (context.page && !hasPendingDialogueRequests.call(this.options.scripts.engine, script))
            script.enlist(this.finalize(context))
        },
        { scriptId: target.scriptId, line: this.active?.state.npcLine ?? 0, operation: 'originalDialogue' },
      )
      if (context?.expired) {
        transaction.rollback()
        context.effects.discard()
        return failure('CONVERSATION_EXPIRED', 'The original source page changed; speak to the NPC again')
      }
      if (!context?.finalized || !context.page) unsupported('source hook did not select a completed dialogue')
      this.preparing = null
      this.#nativePreparation = null
      this.#nativeDraft = null
      this.#nativeNext = null
      transaction.commit()
      transaction.flushEffects()
      return { result: context.page, changed: true }
    } catch (error) {
      context?.effects.discard()
      return failure('ORIGINAL_DIALOGUE_FAULT', errorMessage(error))
    } finally {
      this.preparing = null
      this.#nativePreparation = null
      this.#nativeDraft = null
      this.#nativeNext = null
    }
  }
  talk(
    id: string,
    socket: object,
    actor: AuthorityEntity,
  ): Outcome<{ result: OriginalConversationResult; changed: true }> {
    if (this.active)
      return failure('CONVERSATION_BUSY', 'Close the current original conversation before issuing another Talk')
    let target: Target
    try {
      target = this.target(id, actor)
    } catch (error) {
      return failure('UNKNOWN_TARGET', errorMessage(error))
    }
    return this.execute(socket, actor, target, context => {
      context.next = null
      this.#nativeNext = null
      const runDefault = context.script.invoke({
        scriptId: target.scriptId,
        attachmentId: `${target.id}#9`,
        attachmentPoint: 9,
        triggererId: actor.id,
        attacheeId: target.id,
        playerId: actor.id,
      })
      // Only result1 enters native57CC9D's follower/default Talk routing. Its
      // missing capabilities must not be replaced by an invented first page.
      if (runDefault) unsupported('native default Talk routing is unavailable')
      if (!hasPendingDialogueRequests.call(this.options.scripts.engine, context.script)) {
        context.page = { kind: 'conversation', targetId: target.id, closed: true }
      }
    })
  }
  reply(
    command: { targetId: string; conversationId: string; optionId: string; expectedRevision?: number },
    socket: object,
    actor: AuthorityEntity,
  ): Outcome<{ result: OriginalConversationResult; changed: true }> {
    const active = this.active
    if (
      !active ||
      active.socket !== socket ||
      active.actor !== actor ||
      active.targetId !== command.targetId ||
      active.conversationId !== command.conversationId ||
      active.mapEpoch !== this.options.mapEpoch()
    )
      return failure('CONVERSATION_EXPIRED', 'This original dialogue turn is no longer current')
    const stale = active.revision !== this.options.mutationRevision(),
      projection = conversationWeakGet.call(this.#offerProjections, active) as OfferProjection | undefined
    if (
      stale &&
      (!projection ||
        !Number.isSafeInteger(command.expectedRevision) ||
        !this.options.currentRevision?.(command.expectedRevision!))
    )
      return failure('CONVERSATION_EXPIRED', 'This original dialogue turn is no longer current')
    if (!active.offered.has(command.optionId)) return failure('INVALID_OPTION', 'That source response was not offered')
    try {
      if (
        this.target(command.targetId, actor, active.origin) !== active.target ||
        !samePosition(position(actor), active.actorLocation) ||
        !samePosition(position(active.target.entity), active.location)
      )
        unsupported('speaker or player moved')
    } catch (error) {
      return failure('TARGET_CHANGED', errorMessage(error))
    }
    return this.execute(socket, actor, active.target, context => {
      if (stale && !this.matchesOffer(context, active, projection!)) {
        context.expired = true
        return
      }
      if (active.mode === 'generated-close') {
        this.close(context)
        return
      }
      if (active.mode === 'service') {
        if (!active.service) unsupported('missing retained private service cursor')
        this.serviceResult(
          context,
          active.state,
          chooseOriginalDialogueService(active.service, command.optionId, this.serviceHost(context)),
        )
        return
      }
      if (active.mode === 'refusal') {
        const acknowledged = acknowledgeOriginalDialogueRefusal(
          active.program,
          active.state,
          originalDialogueToken(active.state),
        )
        this.continuation(
          context,
          acknowledged.candidate,
          acknowledged.continuation.kind === 'target'
            ? acknowledged.continuation.target
            : unsupported('invalid refusal continuation'),
        )
        return
      }
      const plan = prepareOriginalDialogueReply(
        active.program,
        active.state,
        originalDialogueToken(active.state),
        Number(command.optionId),
        this.facts(context),
      )
      const admission = this.effect(context, plan.effects),
        resolved = resolveOriginalDialogueReply(active.program, plan.candidate, plan, admission)
      if (resolved.continuation.kind === 'target')
        this.continuation(context, resolved.candidate, resolved.continuation.target)
      else if (
        resolved.continuation.kind === 'admission-refused' ||
        resolved.continuation.kind === 'expert-training-refused'
      ) {
        const facts = context.effects.greeting(active.targetId),
          random = (min: number, max: number) => context.script.random(min, max)
        const speech =
          resolved.continuation.kind === 'admission-refused'
            ? this.options.text.refusal(resolved.continuation.code, facts, this.override(context), random)
            : this.options.text.expertTrainingRefusal(
                resolved.continuation.reason,
                facts,
                this.override(context),
                random,
              )
        const acknowledgement = this.options.text.generatedPc('acknowledge', facts, random)
        this.issue(context, resolved.candidate, 'refusal', speech, [
          { id: 'generated:acknowledge', text: acknowledgement.text },
        ])
      } else if (resolved.continuation.action === 'barter') {
        if (!this.options.openMerchant) unsupported(`row${plan.option.id} merchant service is unavailable`)
        let closed = false
        context.page = this.options.openMerchant(
          socket,
          actor,
          active.target.entity,
          active.target.label,
          context.script,
          () => {
            if (closed) unsupported('merchant opening closed dialogue twice')
            context.next = null
            this.#nativeNext = null
            context.applicationReady = false
            context.effects.close(active.targetId)
            closed = true
          },
        )
        if (
          !closed ||
          context.page.kind !== 'merchant' ||
          context.page.closed ||
          context.page.targetId !== active.targetId
        )
          unsupported('merchant opening did not complete its exact dialogue handoff')
      } else if (
        resolved.continuation.action === 'training' ||
        resolved.continuation.action === 'healing' ||
        resolved.continuation.action === 'story'
      ) {
        const action =
          resolved.continuation.action === 'training'
            ? { action: 'training' as const, skillIds: resolved.continuation.skillIds }
            : { action: resolved.continuation.action }
        this.serviceResult(
          context,
          resolved.candidate,
          beginOriginalDialogueService(action, resolved.continuation.ordinaryContinuation, this.serviceHost(context)),
        )
      } else unsupported(`row${plan.option.id} host action ${resolved.continuation.action} is unavailable`)
    })
  }
  closeConversation(
    command: { targetId: string; conversationId: string },
    socket: object,
    actor: AuthorityEntity,
  ): Outcome<{ result: OriginalConversationResult; changed: true }> {
    const active = this.active
    if (
      !active ||
      active.socket !== socket ||
      active.actor !== actor ||
      active.targetId !== command.targetId ||
      active.conversationId !== command.conversationId
    )
      return failure('CONVERSATION_EXPIRED', 'This original dialogue is no longer active')
    return this.execute(socket, actor, active.target, context => this.close(context))
  }
  invalidate(socket?: object): boolean {
    const active = this.active
    if (!active || (socket && active.socket !== socket)) return false
    const closed = this.closeConversation(
      { targetId: active.targetId, conversationId: active.conversationId },
      active.socket,
      active.actor,
    )
    if (closed.code !== undefined) throw new Error(closed.message)
    return true
  }
  clear() {
    this.invalidate()
    this.targets.clear()
  }
  /** The entire world is being discarded; revoke private capabilities without
   * opening a new script transaction after the simulation has been disposed. */
  dispose() {
    this.active = null
    this.#nativeActive = null
    this.#nativePreparation = null
    this.#nativeDraft = null
    this.#nativeNext = null
    this.#disposed = true
    this.generation++
    this.targets.clear()
  }
}
