// SPDX-License-Identifier: GPL-3.0-or-later
import { randomBytes } from 'node:crypto'
import Location from '../../shared/Location'
import type { ScriptDialogueRequest, ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { DialogueEffect, OriginalDialogueProgram, DialogueTarget } from '../dialogue/OriginalDialogueSyntax'
import { beginOriginalDialogueEntry, completeOriginalDialogueEntry, createOriginalDialogueSession, originalDialogueToken,
  prepareOriginalDialogueReply, resolveOriginalDialogueReply, acknowledgeOriginalDialogueRefusal, selectOriginalDialogueResponses,
  evaluateOriginalDialogueExpertTraining, resumeOriginalDialogueHostAction,
  type OriginalDialogueSessionState, type OriginalDialogueFacts, type DialogueAdmissionOutcome, type DialogueReplyOutcome } from '../dialogue/OriginalDialogueRuntime'
import type { OriginalDialogueGreetingFacts, OriginalDialogueTextResolver } from '../dialogue/OriginalDialogueText'
import { beginOriginalDialogueService, chooseOriginalDialogueService, type OriginalDialogueServiceHost,
  type OriginalDialogueServiceState, type OriginalDialogueServiceResult } from '../dialogue/OriginalDialogueService'
import type AuthorityScripts from './AuthorityScripts'
import { originalTalkInRange } from '../dialogue/OriginalDialogueRange'
import { failure, position, samePosition, errorMessage, type AuthorityEntity, type AuthorityMap, type Outcome,
  type PendingUse, type PreparedUse, type UseResult } from './AuthorityTypes'
import { activeAuthorityMap, sameAuthorityWorld } from './AuthorityWorldScope'
import { prepareExactWrites } from './InventoryOwnership'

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
  isJilted(id: string): boolean
  /** Fresh capabilities over this exact draft and player/NPC pair. The
   * conversation service supplies its own text resolver and fault guard. */
  serviceHost?(npcId: string): OriginalConversationServiceCapabilities
  prepare(): readonly PreparedScriptParticipant[]
  discard(): void
}
export interface OriginalConversationWorld {
  draft(actor: AuthorityEntity, script: ScriptTransactionDraft): OriginalConversationWorldDraft
  leaderId(id: string): string | null
  isJilted(id: string): boolean
}
export interface OriginalConversationDefinition { readonly id: string; readonly label: string; readonly scriptId: string }
export interface OriginalConversationPage {
  kind: 'conversation'; targetId: string; closed: boolean
  conversationId?: string; nodeId?: string; speaker?: string; text?: string; options?: { id: string; text: string }[]
}
export interface GeneratedOriginalConversationDefinition extends OriginalConversationDefinition { readonly sourcePath: string }
export interface GeneratedOriginalConversationTargets {
  readonly definitions: readonly GeneratedOriginalConversationDefinition[]
  readonly entityRegistry: ReadonlyMap<string, AuthorityEntity>
  binding(attachmentId: string): { readonly scriptId: string } | null
  assertLineage(definition: GeneratedOriginalConversationDefinition, entity: AuthorityEntity): void
}
interface Target extends OriginalConversationDefinition { readonly entity: AuthorityEntity; readonly prototype: number }
interface Active {
  readonly conversationId: string; readonly targetId: string; readonly socket: object; readonly actor: AuthorityEntity
  readonly target: Target; readonly location: [number, number]; readonly actorLocation: [number, number]
  readonly mapEpoch: number; readonly scriptId: string; readonly program: OriginalDialogueProgram
  readonly state: OriginalDialogueSessionState
  readonly mode: 'source' | 'generated-close' | 'refusal' | 'service'
  readonly service?: OriginalDialogueServiceState
  readonly page: OriginalConversationPage
  readonly offered: ReadonlySet<string>
  revision: number
}
interface Preparation {
  readonly socket: object; readonly actor: AuthorityEntity; readonly target: Target; readonly script: ScriptTransactionDraft
  readonly effects: OriginalConversationWorldDraft
  next: Active | null; page: OriginalConversationPage | null; opened: boolean; finalized: boolean
}
interface Options {
  readonly map: AuthorityMap; readonly scripts: AuthorityScripts; readonly world: OriginalConversationWorld
  readonly definitions: readonly OriginalConversationDefinition[]
  readonly programs: ReadonlyMap<string, OriginalDialogueProgram>; readonly text: OriginalDialogueTextResolver
  mapEpoch(): number
  mutationRevision(): number
}
function unsupported(detail: string): never { throw Object.assign(new Error(`Original dialogue: ${detail}`), { code: 'ORIGINAL_DIALOGUE_UNSUPPORTED' }) }
const validText = (text: unknown, limit: number): text is string => typeof text === 'string' && text.trim().length > 0 && text.length <= limit && !/[\x00-\x08\x0b-\x1f\x7f]/.test(text)

/** A private, socket-owned conversation service over real source attachments.
 * All script/social/session effects prepare before a single commit. */
export default class OriginalConversations {
  readonly targets = new Map<string, Target>()
  private readonly fixedTargets: ReadonlyMap<string, Target>
  private generatedTargets: ReadonlyMap<string, Target> = new Map()
  active: Active | null = null
  private generation = 0
  private turn = 0
  private readonly prefix = randomBytes(16).toString('hex')
  private preparing: Preparation | null = null
  constructor(private readonly options: Options) {
    if (options.definitions.length > 64) throw new Error('Too many original conversation bindings')
    const objects = new Map([...options.map.entityManager.entities.values()].map(entity => [entity.sourcePath, entity]))
    for (const definition of options.definitions) {
      const entity = objects.get(definition.id), program = options.programs.get(definition.scriptId)
      if (!validText(definition.id, 1024) || !validText(definition.label, 128) || this.targets.has(definition.id) || !entity ||
        entity.base.type !== 'Npc' || !entity.npc || !entity.critter || !program ||
        options.scripts.engine.peekBinding(`${definition.id}#9`)?.scriptId !== definition.scriptId) throw new Error('Invalid original conversation binding')
      this.targets.set(definition.id, Object.freeze({ ...definition, entity, prototype: entity.base.prototype }))
    }
    this.fixedTargets = new Map(this.targets)
  }
  /** Register only complete, capability-admitted source programs. Retained
   * inactive copies remain outside the target set without losing their ECS ID. */
  prepareGeneratedTargets(input: GeneratedOriginalConversationTargets): PreparedScriptParticipant {
    if (!input || !Array.isArray(input.definitions) || input.definitions.length + this.fixedTargets.size > 64 ||
      !(input.entityRegistry instanceof Map) || typeof input.binding !== 'function' || typeof input.assertLineage !== 'function' || this.preparing) unsupported('generated target declaration')
    const binding = input.binding.bind(input), lineageMethod = input.assertLineage.bind(input), registry = this.options.map.entityManager.entities,
      candidateRegistry = input.entityRegistry, definitions = input.definitions.map(row => Object.freeze({ ...row })), targets = new Map(this.fixedTargets), generated = new Map<string, Target>()
    const sameEntries = (map: ReadonlyMap<string, AuthorityEntity>, entries: readonly (readonly [string, AuthorityEntity])[]) => {
      const actual = [...map]
      return actual.length === entries.length && actual.every(([id, entity], index) => id === entries[index]![0] && entity === entries[index]![1] && map.get(id) === entity)
    }
    const lineage = (definition: GeneratedOriginalConversationDefinition, entity: AuthorityEntity): void => {
      const result: unknown = lineageMethod(definition, entity)
      if (result && (typeof result === 'object' || typeof result === 'function') && typeof Reflect.get(result, 'then') === 'function') void Promise.resolve(result).catch(() => {})
      if (result !== undefined) unsupported('generated target lineage must finish synchronously')
    }
    const beforeEntries = [...registry], afterEntries = [...candidateRegistry], assertions: (() => void)[] = []
    if (beforeEntries.some(([id, entity]) => candidateRegistry.get(id) !== entity)) unsupported('generated target replaced a retained entity')
    for (const definition of definitions) {
      const entity = candidateRegistry.get(definition.id), program = this.options.programs.get(definition.scriptId)
      if (Object.keys(definition).sort().join(',') !== 'id,label,scriptId,sourcePath' || !validText(definition.id, 1024) || !validText(definition.sourcePath, 1024) ||
        definition.id === definition.sourcePath || !validText(definition.label, 128) || targets.has(definition.id) || !entity || entity.sourcePath !== definition.id ||
        entity.id !== definition.id || entity.base.type !== 'Npc' || !entity.npc || !entity.critter || !sameAuthorityWorld(this.options.map, entity.map) || !program ||
        program.id !== Number(definition.scriptId.slice(8)) || binding(`${definition.id}#9`)?.scriptId !== definition.scriptId) unsupported('invalid generated target binding')
      if (lineage(definition, entity) !== undefined) unsupported('generated target lineage must finish synchronously')
      const base = entity.base, npc = entity.npc, critter = entity.critter, map = entity.map, prototype = base.prototype,
        target = this.generatedTargets.get(definition.id)
      if (target && (target.entity !== entity || target.label !== definition.label || target.scriptId !== definition.scriptId || target.prototype !== prototype)) unsupported('generated target identity changed')
      const next = target ?? Object.freeze({ id: definition.id, label: definition.label, scriptId: definition.scriptId, entity, prototype })
      targets.set(definition.id, next); generated.set(definition.id, next)
      assertions.push(() => {
        if (entity.id !== definition.id || entity.sourcePath !== definition.id || entity.base !== base || entity.npc !== npc || entity.critter !== critter ||
          entity.map !== map || base.type !== 'Npc' || base.prototype !== prototype || this.options.programs.get(definition.scriptId) !== program ||
          binding(`${definition.id}#9`)?.scriptId !== definition.scriptId || lineage(definition, entity) !== undefined) unsupported('generated target lineage or binding changed')
      })
    }
    if (this.active && !targets.has(this.active.targetId)) unsupported('close active generated conversation before deactivation')
    const active = this.active, turn = this.turn, generation = this.generation
    const check = (after: boolean) => {
      if (this.active !== active || this.turn !== turn || this.generation !== generation || this.preparing || !sameEntries(registry, beforeEntries) || !sameEntries(candidateRegistry, afterEntries) ||
        (after ? this.options.map.entityManager.entities !== candidateRegistry : this.options.map.entityManager.entities !== registry && this.options.map.entityManager.entities !== candidateRegistry)) unsupported('generated target world was superseded')
      for (const assertion of assertions) assertion()
      if (after && definitions.some(definition => this.options.scripts.engine.peekBinding(`${definition.id}#9`)?.scriptId !== definition.scriptId)) unsupported('generated target requires committed script attachments')
    }
    const writes = prepareExactWrites([[this, 'targets', targets], [this, 'generatedTargets', generated]], () => check(false), () => check(true))
    let applied = false, finished = false, published = false
    const preflightRollback = () => { if (published) unsupported('published generated target'); if (applied) writes.preflight(true) }
    return { apply: () => {
      if (applied || finished) unsupported('uncommitted or replayed generated target')
      try {
        if (this.options.map.entityManager.entities !== candidateRegistry) unsupported('uncommitted generated target registry')
        writes.preflight(false)
        if (definitions.some(definition => this.options.scripts.engine.peekBinding(`${definition.id}#9`)?.scriptId !== definition.scriptId)) unsupported('generated target requires committed script attachments')
        writes.apply(); applied = true
      } catch (error) { finished = true; throw error }
    },
      preflightRollback, rollback: () => { preflightRollback(); if (applied) { writes.rollback(); applied = false }; finished = true },
      discard: () => { if (applied) unsupported('unreverted generated target'); finished = true },
      publish: () => { if (!applied || finished) unsupported('uncommitted generated target'); writes.preflight(true); published = true; finished = true } }
  }
  private present(target: Target): boolean {
    const entity = target.entity
    return sameAuthorityWorld(this.options.map, entity.map) && entity.map === activeAuthorityMap(this.options.map) &&
      entity.map.entityManager.entities.get(entity.id) === entity && entity.base.type === 'Npc' && entity.sourcePath === target.id &&
      entity.base.prototype === target.prototype && !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
      !(entity.scriptOff ?? entity.base.flags.has('Off')) && (!entity.combatLife || entity.combatLife === 'conscious') &&
      this.options.scripts.engine.peekBinding(`${target.id}#9`)?.scriptId === target.scriptId
  }
  snapshots() {
    return [...this.targets.values()].filter(target => this.present(target)).sort((a, b) => a.id.localeCompare(b.id))
      .map(target => ({ id: target.id, kind: 'conversation' as const, label: target.label, location: position(target.entity) }))
  }
  prepare(id: string, actor: AuthorityEntity): Outcome<PreparedUse> {
    const target = this.targets.get(id)
    if (!target || !this.present(target) || actor.base.type !== 'Pc' || actor.map !== target.entity.map) return failure('UNKNOWN_TARGET', 'No available original conversation has that identity')
    const location = position(target.entity), origin = position(actor)
    let path: [number, number][] | undefined = originalTalkInRange('Pc', origin, location) ? [origin] : undefined
    if (!path) for (let x = location[0] - 4; x <= location[0] + 4; x++) for (let y = location[1] - 4; y <= location[1] + 4; y++) {
      if (x < 0 || y < 0) continue
      const route = actor.map.pathFind.findPath(actor.base.location, new Location([x, y])).map(point => [point.x, point.y] as [number, number])
      if (route.length && (!path || route.length < path.length)) path = route
    }
    return path ? { path, pending: { targetId: id, entity: target.entity, location } } : failure('NO_PATH', 'No walkable path reaches the original player Talk range')
  }
  apply(pending: PendingUse, actor: AuthorityEntity): Outcome<UseResult> {
    const target = this.targets.get(pending.targetId)
    if (!target || target.entity !== pending.entity || !this.present(target) || !samePosition(position(target.entity), pending.location) || actor.map !== target.entity.map) return failure('TARGET_CHANGED', 'Original speaker changed during the approach')
    return originalTalkInRange('Pc', position(actor), pending.location) ? { result: { kind: 'conversation', targetId: target.id } } : failure('OUT_OF_RANGE', 'Reach the original player Talk range')
  }
  leaderId(id: string): string | null { return this.preparing ? this.preparing.effects.leaderId(id) : this.options.world.leaderId(id) }
  isJilted(id: string): boolean { return this.preparing ? this.preparing.effects.isJilted(id) : this.options.world.isJilted(id) }
  /** The server stamps the private capability after publishing its mutation. */
  recordRevision(revision: number) { if (this.active) this.active.revision = revision }
  private target(id: string, actor: AuthorityEntity): Target {
    const target = this.targets.get(id)
    if (!target || !this.present(target) || actor.base.type !== 'Pc' || actor.map !== target.entity.map || !originalTalkInRange('Pc', position(actor), position(target.entity))) unsupported('speaker/player is unavailable or out of range')
    return target
  }
  private binding(context: Preparation) { return { id: `${context.target.id}#9`, scriptId: context.target.scriptId } }
  private facts(context: Preparation): OriginalDialogueFacts {
    let flags = 0
    for (let index = 0; index < 32; index++) flags = (flags | (context.script.attachmentFlag(this.binding(context), index) << index)) >>> 0
    return context.effects.facts(context.target.id, flags)
  }
  private override(context: Preparation): OriginalDialogueProgram | null {
    const binding = this.options.scripts.engine.peekBinding(`${context.target.id}#31`)
    if (!binding?.scriptId) return null
    return this.options.programs.get(binding.scriptId) ?? unsupported(`override ${binding.scriptId} has no reviewed source program`)
  }
  private effect(context: Preparation, effects: readonly DialogueEffect[]): DialogueReplyOutcome | undefined {
    let admission: DialogueReplyOutcome | undefined
    for (const effect of effects) {
      if (effect.kind === 'local-flag') context.script.setAttachmentFlag(this.binding(context), effect.flag, effect.value)
      else if (effect.kind === 'expert-training') {
        // ET only selects its source success/refusal branch. The later TR
        // effect owns the actual tier mutation; preceding effects and LF are
        // already visible through this same transaction's reviewed facts.
        admission = evaluateOriginalDialogueExpertTraining(effect, this.facts(context))
      }
      else {
        const outcome = context.effects.effect(context.target.id, effect)
        if (effect.kind === 'join' || effect.kind === 'unwait') {
          if (!outcome) unsupported(`no admission outcome for row${effect.diagnostic.recordId} ${effect.kind}`)
          admission = outcome
        }
      }
    }
    return admission
  }
  private issue(context: Preparation, state: OriginalDialogueSessionState, mode: Active['mode'], speech: string, options: { id: string; text: string }[], service?: OriginalDialogueServiceState) {
    if (!validText(speech, 2048) || !options.length || options.length > 5 || options.some(option => !validText(option.text, 512))) unsupported('source page exceeds supported private UI bounds')
    const conversationId = `${this.prefix}-${++this.turn}`
    const page: OriginalConversationPage = { kind: 'conversation', targetId: context.target.id, closed: false, conversationId,
      nodeId: String(state.npcLine), speaker: context.target.label, text: speech, options }
    context.next = { conversationId, targetId: context.target.id, socket: context.socket, actor: context.actor, target: context.target,
      location: position(context.target.entity), actorLocation: position(context.actor), mapEpoch: this.options.mapEpoch(), scriptId: context.target.scriptId,
      program: this.options.programs.get(context.target.scriptId)!, state, mode, ...(service ? { service } : {}), page: structuredClone(page), offered: new Set(options.map(option => option.id)),
      revision: this.options.mutationRevision() }
    context.page = page
  }
  private close(context: Preparation) {
    context.effects.close(context.target.id); context.next = null
    context.page = { kind: 'conversation', targetId: context.target.id, closed: true }
  }
  private enter(context: Preparation, state: OriginalDialogueSessionState, line: number) {
    const program = this.options.programs.get(context.target.scriptId)!, entry = beginOriginalDialogueEntry(program, state, line)
    this.effect(context, entry.effects)
    const greeting = context.effects.greeting(context.target.id), random = (min: number, max: number) => context.script.random(min, max)
    const speech = this.options.text.npc(entry.npc, greeting, this.override(context), random)
    if (speech.closed) { this.close(context); return }
    const facts = this.facts(context), replies = selectOriginalDialogueResponses(program, line, facts)
    if (!replies.length) {
      const reply = this.options.text.generatedPc('close', greeting, random)
      this.issue(context, entry.candidate, 'generated-close', speech.text, [{ id: 'generated:close', text: reply.text }]); return
    }
    const ready = completeOriginalDialogueEntry(program, entry.candidate, entry.acceptance, facts)
    const options = ready.page.options.map(row => ({ id: String(row.id), text: this.options.text.pc(row, greeting, random,
      { following: context.effects.leaderId(context.target.id) === context.actor.id }).text }))
    this.issue(context, ready.candidate, 'source', speech.text, options)
  }
  private continuation(context: Preparation, state: OriginalDialogueSessionState, target: DialogueTarget) {
    if (target.kind === 'close') this.close(context)
    else if (target.kind === 'dialogue-line') this.enter(context, state, target.line)
    else {
      context.script.invoke({ scriptId: context.target.scriptId, attachmentId: `${context.target.id}#9`, attachmentPoint: 9,
        entryLine: target.entryLine, triggererId: context.actor.id, attacheeId: context.target.id, playerId: context.actor.id })
      // Its source dialog() request is consumed by prepareDialogues below.
    }
  }
  private serviceHost(context: Preparation): OriginalDialogueServiceHost {
    return context.script.guard(() => {
      const factory = context.effects.serviceHost
      if (typeof factory !== 'function') unsupported('authoritative T/H/C serviceHost is unavailable')
      const supplied = factory.call(context.effects, context.target.id)
      if (supplied && (typeof supplied === 'object' || typeof supplied === 'function') && typeof Reflect.get(supplied, 'then') === 'function') {
        void Promise.resolve(supplied).catch(() => {}); unsupported('serviceHost must finish synchronously')
      }
      if (!supplied || typeof supplied !== 'object') unsupported('serviceHost did not provide authoritative capabilities')
      const names = ['basicSkillName', 'spellName', 'pcTraining', 'setPcTraining', 'npcHealingCollege', 'healingSupplementary',
        'healingPermission', 'npcHealingLevel', 'npcHealingTraining', 'npcIsImmediatePcFollower', 'npcHasPcLeader',
        'effectiveReaction', 'pcGold', 'transferFee', 'queueHealingSkill', 'queueHealingSpell', 'storyState'] as const
      const captured = {} as OriginalConversationServiceCapabilities
      for (const name of names) {
        const method = supplied[name]
        if (typeof method !== 'function') unsupported(`serviceHost requires authoritative ${name}`)
        Object.defineProperty(captured, name, { value: method.bind(supplied), enumerable: true })
      }
      return Object.freeze({ ...captured, guard: <T>(prepare: () => T) => context.script.guard(prepare),
        text: (request: Parameters<OriginalDialogueServiceHost['text']>[0]) => {
          const facts = context.effects.greeting(context.target.id)
          return this.options.text.service(request, facts, this.override(context), (minimum, maximum) => context.script.random(minimum, maximum))
        } })
    })
  }
  private serviceResult(context: Preparation, state: OriginalDialogueSessionState, result: OriginalDialogueServiceResult) {
    if (result.kind === 'page') {
      this.issue(context, state, 'service', result.page.speech.text, result.page.options.map(option => ({ ...option })), result.state)
      return
    }
    const resumed = resumeOriginalDialogueHostAction(this.options.programs.get(context.target.scriptId)!, state, originalDialogueToken(state))
    if (resumed.continuation.kind !== 'target') unsupported('service did not retain an ordinary source continuation')
    const target = resumed.continuation.target, selected = result.target
    if (target.kind !== selected.kind || target.kind === 'dialogue-line' && (selected.kind !== 'dialogue-line' || target.line !== selected.line) ||
      target.kind === 'script-entry' && (selected.kind !== 'script-entry' || target.entryLine !== selected.entryLine)) unsupported('service changed its source continuation')
    this.continuation(context, resumed.candidate, target)
  }
  /** Called only from the engine's active prepare phase, never from apply(). */
  prepareDialogues(requests: readonly ScriptDialogueRequest[], script: ScriptTransactionDraft): PreparedScriptParticipant {
    const context = this.preparing
    if (!context || context.script !== script || requests.length !== 1 || context.opened) unsupported('unexpected or recursive source dialogue request')
    const request = requests[0]!
    if (request.npcId !== context.target.id || request.playerId !== context.actor.id || request.dialogueId !== context.target.scriptId ||
      request.attachmentId !== `${context.target.id}#9` || request.attachmentPoint !== 9) unsupported('source dialogue request changed identity')
    context.opened = true
    this.enter(context, createOriginalDialogueSession(context.next?.program ?? this.options.programs.get(context.target.scriptId)!), request.entryLine)
    return this.finalize(context)
  }
  private finalize(context: Preparation): PreparedScriptParticipant {
    if (context.finalized || !context.page) unsupported('dialogue has no completed source page')
    context.finalized = true
    for (const participant of context.effects.prepare()) context.script.enlist(participant)
    const before = this.active, generation = this.generation, next = context.next
    let applied = false
    return { apply: () => {
      if (applied || this.active !== before || this.generation !== generation) unsupported('conversation changed during preparation')
      this.active = next; this.generation++; applied = true
    }, rollback: () => {
      if (!applied) return
      if (this.active !== next || this.generation !== generation + 1) unsupported('conversation rollback was superseded')
      this.active = before; this.generation++; applied = false
    } }
  }
  private execute(socket: object, actor: AuthorityEntity, target: Target, run: (context: Preparation) => void): Outcome<{ result: OriginalConversationPage; changed: true }> {
    if (this.preparing) return failure('CONVERSATION_BUSY', 'Another original conversation is being prepared')
    if (this.active && this.active.socket !== socket) return failure('CONVERSATION_BUSY', 'Another owner session is speaking to this NPC')
    let context: Preparation | undefined
    try {
      const transaction = this.options.scripts.engine.prepareDraft(script => {
        context = { socket, actor, target, script, effects: this.options.world.draft(actor, script), next: this.active,
          page: null, opened: false, finalized: false }
        this.preparing = context; run(context)
        // SCR dialog requests finish preparation through prepareDialogues.
        if (context.page) script.enlist(this.finalize(context))
      }, { scriptId: target.scriptId, line: this.active?.state.npcLine ?? 0, operation: 'originalDialogue' })
      if (!context?.finalized || !context.page) unsupported('source hook did not select a completed dialogue')
      this.preparing = null
      transaction.commit(); transaction.flushEffects()
      return { result: context.page, changed: true }
    } catch (error) { context?.effects.discard(); return failure('ORIGINAL_DIALOGUE_FAULT', errorMessage(error)) }
    finally { this.preparing = null }
  }
  talk(id: string, socket: object, actor: AuthorityEntity): Outcome<{ result: OriginalConversationPage; changed: true }> {
    let target: Target
    try { target = this.target(id, actor) } catch (error) { return failure('UNKNOWN_TARGET', errorMessage(error)) }
    return this.execute(socket, actor, target, context => {
      if (this.active) context.effects.close(this.active.targetId)
      context.effects.begin(target.id)
      context.next = null
      context.script.invoke({ scriptId: target.scriptId, attachmentId: `${target.id}#9`, attachmentPoint: 9,
        triggererId: actor.id, attacheeId: target.id, playerId: actor.id })
    })
  }
  reply(command: { targetId: string; conversationId: string; optionId: string }, socket: object, actor: AuthorityEntity): Outcome<{ result: OriginalConversationPage; changed: true }> {
    const active = this.active
    if (!active || active.socket !== socket || active.actor !== actor || active.targetId !== command.targetId || active.conversationId !== command.conversationId ||
      active.mapEpoch !== this.options.mapEpoch() || active.revision !== this.options.mutationRevision()) return failure('CONVERSATION_EXPIRED', 'This original dialogue turn is no longer current')
    if (!active.offered.has(command.optionId)) return failure('INVALID_OPTION', 'That source response was not offered')
    try {
      if (this.target(command.targetId, actor) !== active.target || !samePosition(position(actor), active.actorLocation) || !samePosition(position(active.target.entity), active.location)) unsupported('speaker or player moved')
    } catch (error) { return failure('TARGET_CHANGED', errorMessage(error)) }
    return this.execute(socket, actor, active.target, context => {
      if (active.mode === 'generated-close') { this.close(context); return }
      if (active.mode === 'service') {
        if (!active.service) unsupported('missing retained private service cursor')
        this.serviceResult(context, active.state, chooseOriginalDialogueService(active.service, command.optionId, this.serviceHost(context))); return
      }
      if (active.mode === 'refusal') {
        const acknowledged = acknowledgeOriginalDialogueRefusal(active.program, active.state, originalDialogueToken(active.state))
        this.continuation(context, acknowledged.candidate, acknowledged.continuation.kind === 'target' ? acknowledged.continuation.target : unsupported('invalid refusal continuation')); return
      }
      const plan = prepareOriginalDialogueReply(active.program, active.state, originalDialogueToken(active.state), Number(command.optionId), this.facts(context))
      const admission = this.effect(context, plan.effects), resolved = resolveOriginalDialogueReply(active.program, plan.candidate, plan, admission)
      if (resolved.continuation.kind === 'target') this.continuation(context, resolved.candidate, resolved.continuation.target)
      else if (resolved.continuation.kind === 'admission-refused' || resolved.continuation.kind === 'expert-training-refused') {
        const facts = context.effects.greeting(active.targetId), random = (min: number, max: number) => context.script.random(min, max)
        const speech = resolved.continuation.kind === 'admission-refused' ? this.options.text.refusal(resolved.continuation.code, facts, this.override(context), random) :
          this.options.text.expertTrainingRefusal(resolved.continuation.reason, facts, this.override(context), random)
        const acknowledgement = this.options.text.generatedPc('acknowledge', facts, random)
        this.issue(context, resolved.candidate, 'refusal', speech.text, [{ id: 'generated:acknowledge', text: acknowledgement.text }])
      } else if (resolved.continuation.action === 'training' || resolved.continuation.action === 'healing' || resolved.continuation.action === 'story') {
        const action = resolved.continuation.action === 'training' ? { action: 'training' as const, skillIds: resolved.continuation.skillIds } : { action: resolved.continuation.action }
        this.serviceResult(context, resolved.candidate, beginOriginalDialogueService(action, resolved.continuation.ordinaryContinuation, this.serviceHost(context)))
      } else unsupported(`row${plan.option.id} host action ${resolved.continuation.action} is unavailable`)
    })
  }
  closeConversation(command: { targetId: string; conversationId: string }, socket: object, actor: AuthorityEntity): Outcome<{ result: OriginalConversationPage; changed: true }> {
    const active = this.active
    if (!active || active.socket !== socket || active.actor !== actor || active.targetId !== command.targetId || active.conversationId !== command.conversationId) return failure('CONVERSATION_EXPIRED', 'This original dialogue is no longer active')
    return this.execute(socket, actor, active.target, context => this.close(context))
  }
  invalidate(socket?: object): boolean {
    const active = this.active
    if (!active || socket && active.socket !== socket) return false
    const closed = this.closeConversation({ targetId: active.targetId, conversationId: active.conversationId }, active.socket, active.actor)
    if (closed.code !== undefined) throw new Error(closed.message)
    return true
  }
  clear() { this.invalidate(); this.targets.clear() }
  /** The entire world is being discarded; revoke private capabilities without
   * opening a new script transaction after the simulation has been disposed. */
  dispose() { this.active = null; this.generation++; this.targets.clear() }
}
