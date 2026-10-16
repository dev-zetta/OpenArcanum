// SPDX-License-Identifier: GPL-3.0-or-later
import { ATTRIBUTE_IDS, deriveNeutralStats } from '../../shared/character/NeutralStats'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { DialogueEffect } from '../dialogue/OriginalDialogueSyntax'
import type { DialogueAdmissionOutcome, OriginalDialogueFacts } from '../dialogue/OriginalDialogueRuntime'
import type { OriginalDialogueGreetingFacts } from '../dialogue/OriginalDialogueText'
import { deriveReviewedOriginalOrdinaryStats, initialOriginalSocialState, originalSocialActor, originalSocialActorView, originalSocialArray,
  originalSocialInt, originalSocialReference, originalSourcePersuasionTraining, type OriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'
import type { OriginalConversationWorld, OriginalConversationWorldDraft } from './OriginalConversations'
import PartyMembership, { type PartyMembershipDraft, type PartySnapshot, type PartySocialFacts } from './PartyMembership'
import OriginalReaction, { type OriginalReactionDraft, type OriginalReactionSnapshot, type OriginalReactionFacts } from './OriginalReaction'
import { exactKeys, integer, position, type AuthorityEntity, type AuthorityMap, type OwnWrite } from './AuthorityTypes'
import { authorityEntities } from './AuthorityWorldScope'
import { prepareOwnWrites, prepareExactWrites, validateOwnership } from './InventoryOwnership'
import type CharacterProgression from './CharacterProgression'
import type OriginalCampaignState from './OriginalCampaignState'
import type { OriginalCampaignHost } from './OriginalCampaignState'
import type ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { OriginalFollowerOrder } from './OriginalFollowerPolicy'
import { reviewOriginalGaylin, originalMerchantBuyerFacts, type OriginalGeneratedSpeakerBinding, type OriginalMerchantBarterFacts,
  type ReviewedOriginalMerchant } from '../dialogue/OriginalMerchantProfile'

export interface SocialFlags { readonly id: string; readonly npcFlags: number; readonly critterFlags2: number }
export interface OriginalSocialGeneratedActor { readonly sourcePath: string; readonly id: string; readonly active: boolean }
export interface OriginalSocialGeneratedUniverse {
  readonly actors: readonly OriginalSocialGeneratedActor[]
  readonly entityRegistry: ReadonlyMap<string, AuthorityEntity>
  assertLineage(actor: OriginalSocialGeneratedActor, entity: AuthorityEntity): void
}
export interface PreparedGeneratedOriginalSocial extends PreparedScriptParticipant {
  readonly party: PartySnapshot
  readonly candidateFlags: readonly SocialFlags[]
}
interface PendingFlags {
  readonly before: readonly SocialFlags[]
  readonly flags: { id: string; npcFlags: number; critterFlags2: number }[]
  prepared?: PreparedScriptParticipant
}
export interface OriginalConversationSnapshot {
  readonly version: 1; readonly party: PartySnapshot; readonly reaction: OriginalReactionSnapshot; readonly flags: readonly SocialFlags[]
}
interface Options {
  readonly map: AuthorityMap; readonly player: AuthorityEntity; readonly catalog: OriginalSocialCatalog
  readonly progression: CharacterProgression; readonly targetIds: readonly string[]
  readonly generatedSpeakers?: readonly OriginalGeneratedSpeakerBinding[]
  validateGeneratedSpeaker?(binding: OriginalGeneratedSpeakerBinding, entity: AuthorityEntity): boolean
  readonly merchantDifficulty?: 0 | 1 | 2
  readonly originalLocalPc?: boolean
  readonly campaign?: OriginalCampaignState
  readonly campaignServices?: Omit<OriginalCampaignHost, 'reaction' | 'adjustReaction'>
  partyGold?(ids: readonly string[], draft: ScriptTransactionDraft): number | undefined
  /** Effective original stat16, including the current loaded sector's
   * aptitude adjustment. Required when source dialogue uses MA/TA. */
  originalMagicTechAptitude?(entity: AuthorityEntity): number
  clockMs(): number
  areaId(entity: AuthorityEntity): number
  npcName(id: string): string
  inventoryNames?(id: string, script?: ScriptTransactionDraft): readonly number[]
  prepareFollowers(party: PartySnapshot, script: ScriptTransactionDraft, orders: readonly OriginalFollowerOrder[]): readonly PreparedScriptParticipant[]
}
const NPC_MEMBERSHIP = 8 | 32 | 1024
const NPC_CHECK_WIELD = 64
const NPC_MUTABLE = NPC_MEMBERSHIP | 16 | 65536
const CRITTER_MUTABLE = 0x01000000
const npcBits = [[8, 'AiWaitHere'], [16, 'AiSpreadOut'], [32, 'Jilted'], [64, 'CheckWield'], [128, 'CheckWeapon'], [512, 'WaypointsBed'], [1024, 'ForcedFollower'], [65536, 'CheckLeader']] as const
function unsupported(detail: string): never { throw new Error(`Unsupported original social state: ${detail}`) }
const u32 = (value: unknown): value is number => integer(value) && value >= 0 && value <= 0xffffffff

/** World-owned source state. The first live profile deliberately supports the
 * original neutral Human template and Sogg, rather than treating unimplemented
 * spells, reputations, backgrounds or inventory substitution as neutral facts. */
export default class OriginalConversationState implements OriginalConversationWorld {
  readonly party: PartyMembership
  readonly reaction: OriginalReaction
  private flags: readonly SocialFlags[]
  private readonly pendingFlags = new WeakMap<ScriptTransactionDraft, PendingFlags>()
  private readonly initialParty: PartySnapshot
  private readonly initialReaction: OriginalReactionSnapshot
  private readonly entities: ReadonlyMap<string, AuthorityEntity>
  private readonly identities: ReadonlyMap<string, { entity: AuthorityEntity; sourcePath: string; base: AuthorityEntity['base']; prototype: number; type: string; npc: AuthorityEntity['npc']; critter: AuthorityEntity['critter']; npcFlags: unknown; critterFlags: unknown }>
  private readonly reviewed: ReadonlyMap<string, Readonly<Record<number, number>>>
  private readonly sourceById: ReadonlyMap<string, string>
  private readonly generated: ReadonlyMap<string, OriginalGeneratedSpeakerBinding>
  private readonly merchants: ReadonlyMap<string, ReviewedOriginalMerchant>
  private readonly targets: ReadonlySet<string>
  private generatedActive: ReadonlyMap<string, boolean> = new Map()
  private generatedLineage: ((actor: OriginalSocialGeneratedActor, entity: AuthorityEntity) => void) | null = null
  private readonly fixed: { entities: OriginalConversationState['entities']; identities: OriginalConversationState['identities']; reviewed: OriginalConversationState['reviewed'];
    sourceById: OriginalConversationState['sourceById']; generated: OriginalConversationState['generated']; merchants: OriginalConversationState['merchants']; targets: OriginalConversationState['targets'];
    flags: readonly SocialFlags[]; party: PartySnapshot; reaction: OriginalReactionSnapshot }

  constructor(private readonly options: Options) {
    const { catalog, player } = options
    const generated = options.generatedSpeakers ?? []
    if (!Array.isArray(generated) || generated.length > catalog.actors.length || generated.length && !options.validateGeneratedSpeaker) unsupported('explicit generated speaker lineage validator is required')
    const declarations = generated.map(binding => {
      if (!exactKeys(binding, ['sourcePath', 'id', 'kind']) || binding.kind !== 'source-generator-copy-v1' || typeof binding.sourcePath !== 'string' ||
        typeof binding.id !== 'string' || !binding.id || binding.id === binding.sourcePath || binding.id === player.id || catalog.actors.some(actor => actor.sourcePath === binding.id)) unsupported('generated speaker declaration')
      reviewOriginalGaylin(catalog, binding.sourcePath)
      return Object.freeze({ sourcePath: binding.sourcePath as string, id: binding.id as string, kind: 'source-generator-copy-v1' as const })
    })
    if (new Set(declarations.map(row => row.id)).size !== declarations.length || new Set(declarations.map(row => row.sourcePath)).size !== declarations.length) unsupported('duplicate generated speaker binding')
    this.generated = new Map(declarations.map(row => [row.id, row]))
    const generatedSources = new Map(declarations.map(row => [row.sourcePath, row]))
    this.entities = new Map(authorityEntities(options.map).map(entity => [entity === player ? player.id : entity.sourcePath, entity]))
    this.identities = new Map([...this.entities].map(([id, entity]) => [id, { entity, sourcePath: entity.sourcePath, base: entity.base, prototype: entity.base.prototype, type: entity.base.type, npc: entity.npc, critter: entity.critter,
      npcFlags: (entity.npc as { flags?: unknown } | undefined)?.flags, critterFlags: (entity.critter as { flags?: unknown } | undefined)?.flags }]))
    if (player.id !== '0' || player.sourcePath !== '16086.json' || !options.progression.supported || options.progression.creationRules) unsupported('explicit neutral player progression is required')
    const bindings = catalog.actors.map(actor => ({ sourcePath: actor.sourcePath, id: actor.sourcePath === player.sourcePath ? player.id : generatedSources.get(actor.sourcePath)?.id ?? actor.sourcePath }))
    this.sourceById = new Map(bindings.map(row => [row.id, row.sourcePath]))
    this.merchants = new Map(declarations.map(row => [row.id, reviewOriginalGaylin(catalog, row.sourcePath)]))
    const initial = initialOriginalSocialState(catalog, bindings)
    this.party = new PartyMembership(initial.partyActors, initial.party)
    this.reaction = new OriginalReaction(initial.reactionActors, initial.reaction)
    this.initialParty = this.party.snapshot(); this.initialReaction = this.reaction.snapshot()
    this.flags = Object.freeze(catalog.actors.filter(actor => actor.type === 'Npc').map(actor => {
      const id = generatedSources.get(actor.sourcePath)?.id ?? actor.sourcePath
      return Object.freeze({ id, npcFlags: this.merchants.get(id)?.copiedNpcFlags ?? originalSocialInt(actor, 'NPC_FLAGS') >>> 0,
        critterFlags2: originalSocialInt(actor, 'CRITTER_FLAGS2') >>> 0 })
    }).sort((a, b) => a.id.localeCompare(b.id)))
    this.targets = new Set(options.targetIds)
    if (!this.targets.size || this.targets.size !== options.targetIds.length) unsupported('distinct reviewed dialogue targets are required')
    this.reviewed = new Map([player.sourcePath, ...this.targets].map(id => [id, this.merchants.get(id)?.stats ?? deriveReviewedOriginalOrdinaryStats(catalog, id).stats]))
    for (const id of this.targets) {
      const entity = this.entity(id), source = this.source(id)
      if (this.merchants.has(id)) {
        if (entity.base.prototype !== source.prototype || entity.base.flags.has('Off') || entity.base.flags.has('Invulnerable') ||
          !entity.base.flags.has('Dynamic') || !entity.npc?.flags?.has('Generated') || entity.npc.flags.has('Generator')) unsupported('unreviewed generated speaker flags')
        continue
      }
      if (source.prototype !== 17256 || source.type !== 'Npc' || entity.base.prototype !== source.prototype ||
        originalSocialReference(source, 'NPC_SUBSTITUTE_INVENTORY') !== null || originalSocialInt(source, 'NPC_AI_DATA') !== 31 ||
        originalSocialInt(source, 'HP_DAMAGE') !== 0 || originalSocialInt(source, 'CRITTER_FATIGUE_DAMAGE') !== 0) unsupported('unreviewed speaker lifecycle or substituted inventory')
    }
    this.validatePlayer()
    if (!!options.campaign !== !!options.campaignServices || options.campaign &&
      (options.campaign.definition.players.length !== 1 || options.campaign.definition.players[0]!.id !== player.id)) unsupported('campaign character or host binding')
    // Validate the writable flag projection without changing any instance.
    this.flagWrites(this.flags)
    this.generatedActive = new Map(declarations.map(row => [row.id, true]))
    this.fixed = { entities: this.entities, identities: this.identities, reviewed: this.reviewed, sourceById: this.sourceById,
      generated: this.generated, merchants: this.merchants, targets: this.targets, flags: this.flags, party: this.initialParty, reaction: this.initialReaction }
  }
  private entity(id: string): AuthorityEntity {
    const identity = this.identities.get(id), entity = identity?.entity
    if (!identity || !entity || entity.map.entityManager.entities.get(entity.id) !== entity || entity.sourcePath !== identity.sourcePath ||
      entity.base !== identity.base || entity.base.prototype !== identity.prototype || entity.base.type !== identity.type || entity.npc !== identity.npc || entity.critter !== identity.critter ||
      (entity.npc as { flags?: unknown } | undefined)?.flags !== identity.npcFlags || (entity.critter as { flags?: unknown } | undefined)?.flags !== identity.critterFlags) unsupported(`registered instance or component changed: ${id}`)
    const binding = this.generated.get(id)
    if (binding) {
      if (this.generatedLineage) { if (this.generatedLineage({ sourcePath: binding.sourcePath, id, active: this.generatedActive.get(id) === true }, entity) !== undefined) unsupported(`generated speaker lineage changed: ${id}`) }
      else if (this.options.validateGeneratedSpeaker?.(binding, entity) !== true) unsupported(`generated speaker lineage changed: ${id}`)
    }
    return entity
  }
  private source(id: string) { return originalSocialActor(this.options.catalog, this.sourceById.get(id) ?? id) }
  private validatePlayer() {
    this.entity(this.options.player.id)
    const source = this.source(this.options.player.id), view = originalSocialActorView(this.options.catalog, source.sourcePath)
    if (view.type !== 'Pc' || originalSocialInt(source, 'PC_BACKGROUND') !== 0 || view.flags.spell !== 0 || originalSocialInt(source, 'PC_FLAGS_FATE') !== 0 ||
      originalSocialArray(source, 'PC_REPUTATION_IDX') !== null || originalSocialArray(source, 'PC_REPUTATION_TS_IDX', 8) !== null || originalSocialInt(source, 'HP_DAMAGE') !== 0 ||
      originalSocialInt(source, 'CRITTER_FATIGUE_DAMAGE') !== 0 || this.options.player.visual?.getCurrent().armor !== 'Underwear') unsupported('unreviewed player effects, reputation, life or attire')
    return source
  }
  private pcStats(script?: ScriptTransactionDraft): Readonly<Record<number, number>> {
    this.validatePlayer()
    const state = this.options.progression.stateForDraft(script)
    if (!state || state.creation) unsupported('neutral progression ledger is unavailable')
    const derived = deriveNeutralStats(state.attributes, state.level), result = { ...this.reviewed.get(this.options.player.sourcePath)! }
    for (let index = 0; index < ATTRIBUTE_IDS.length; index++) result[index] = state.attributes[ATTRIBUTE_IDS[index]!]
    result[17] = state.level; result[14] = derived.reactionModifier; result[15] = derived.maxFollowers
    if (this.options.campaign) result[19] = this.options.campaign.player(this.options.player.id, script).alignment
    return result
  }
  /** Campaign operations share the source profile's live identity/effect
   * checks and read staged progression rather than a copied stat baseline. */
  campaignPrimaryStats(script?: ScriptTransactionDraft): readonly number[] {
    const stats = this.pcStats(script)
    return Object.freeze(Array.from({ length: 8 }, (_, index) => stats[index]!))
  }
  private npcStats(id: string) { return this.reviewed.get(id) ?? unsupported(`no reviewed effective stats for ${id}`) }
  private magicTechAptitude(): number {
    const value = this.options.originalMagicTechAptitude?.(this.options.player)
    if (!integer(value) || value < -100 || value > 100) unsupported('reviewed effective original stat16 is required')
    return value
  }
  private clock() { return { clockMilliseconds: this.options.clockMs() % 0x100000000 } }
  private reactionFacts(id: string, script?: ScriptTransactionDraft): OriginalReactionFacts {
    const pc = this.pcStats(script), view = originalSocialActorView(this.options.catalog, this.source(id).sourcePath)
    if (view.controller.kind !== 'not-mind-controlled' || originalSocialArray(this.source(id), 'NPC_SHIT_LIST_IDX', 24) !== null || view.flags.spell !== 0) unsupported('controller or hostility effects')
    const npc = this.npcStats(id)
    if (pc[27] !== 0 || npc[27] !== (this.merchants.has(id) ? 2 : 7)) unsupported('unreviewed racial reaction pair')
    return { effectiveBeauty: pc[3]!, beautyExtraordinary: pc[3]! >= 20, beautyReactionModifier: pc[14]!,
      pcReactionModifierEffects: 'identity', npcRaceIndex: npc[27]!, pcRaceIndex: 0, raceAdjustment: this.merchants.has(id) ? -10 : 0, reputationAdjustment: 0,
      npcAloof: false, npcMonstrous: false, hostile: false, mindControllerId: null, pcReactionEffects: 'identity', flags: 0 }
  }
  private adjustFacts(id: string, party: PartyMembershipDraft, script?: ScriptTransactionDraft) {
    return { ...this.clock(), pcAdjustmentEffects: 'identity' as const, mindControllerId: null,
      pcExtraordinaryCharisma: this.pcStats(script)[7]! >= 20, pcLeaderId: party.pcLeaderId(id), immediateLeaderId: party.leaderId(id) }
  }
  private admission(id: string, party: PartyMembershipDraft, reaction: OriginalReactionDraft, script?: ScriptTransactionDraft): PartySocialFacts {
    const source = this.source(id), pc = this.pcStats(script), npc = this.npcStats(id)
    const values = this.options.catalog.aiPackets.rows.find(row => row.id === originalSocialInt(source, 'NPC_AI_DATA'))?.values
    if (!values || values.length !== 17 || party.leaderId(id) !== null && party.leaderId(id) !== this.options.player.id) unsupported('competing leader or AI packet')
    return { leaderCharisma: pc[7]!, leaderAlignment: pc[19]!, leaderLevel: pc[17]!, baseMaxFollowers: pc[15]!,
      persuasionTraining: this.options.campaign?.skillTraining(this.options.player.id, 11, script) ?? originalSourcePersuasionTraining(this.validatePlayer()), npcAlignment: npc[19]!, npcLevel: npc[17]!,
      reaction: reaction.reaction(id, this.options.player.id, this.reactionFacts(id, script)),
      packet: { reactionThreshold: values[5]!, tooGoodTolerance: values[6]!, tooBadTolerance: values[7]!, joinLevelOffset: values[8]! },
      existingLeaderCharisma: party.leaderId(id) === null ? null : pc[7]!, mindControlled: false, controllerId: null }
  }
  private inventoryNames(id: string, script?: ScriptTransactionDraft): readonly number[] {
    if (this.options.inventoryNames) return this.options.inventoryNames(id, script)
    const entity = this.entity(id), ownership = validateOwnership(this.options.map, entity)
    if (ownership.code !== undefined) unsupported(ownership.message)
    return ownership.items.map(item => {
      const value = this.entity(item.id).base as (AuthorityEntity['base'] & { nameIndex?: number }) | undefined
      if (!integer(value?.nameIndex) || value.nameIndex < 0) unsupported('inventory NAME is not retained')
      return value.nameIndex
    })
  }
  private followers(party: PartyMembershipDraft): readonly string[] {
    const result: string[] = [], visit = (id: string) => { for (const follower of party.activeFollowers(id)) { result.push(follower); visit(follower) } }
    visit(this.options.player.id); return result
  }
  private flagWrites(flags: readonly SocialFlags[], resolve: (id: string) => AuthorityEntity = id => this.entity(id)): OwnWrite[] {
    const values: OwnWrite[] = []
    for (const row of flags) {
      const entity = resolve(row.id), npc = entity.npc as (NonNullable<AuthorityEntity['npc']> & { flags?: object & Iterable<string> }) | undefined
      const critter = entity.critter as (NonNullable<AuthorityEntity['critter']> & { flags?: object & Iterable<string> }) | undefined
      if (!npc?.flags || !critter?.flags || !('_set' in npc.flags) || !('_set' in critter.flags)) unsupported(`instance flags for ${row.id}`)
      const npcSet = new Set(npc.flags), critterSet = new Set(critter.flags)
      for (const [bit, name] of npcBits) row.npcFlags & bit ? npcSet.add(name) : npcSet.delete(name)
      row.critterFlags2 & CRITTER_MUTABLE ? critterSet.add('CheckReactionBad') : critterSet.delete('CheckReactionBad')
      values.push([npc.flags, '_set', npcSet], [critter.flags, '_set', critterSet])
    }
    return values
  }
  private prepareFlagWrites(flags: readonly SocialFlags[], resolve: (id: string) => AuthorityEntity = id => this.entity(id)): PreparedScriptParticipant {
    const values: OwnWrite[] = [[this, 'flags', flags], ...this.flagWrites(flags, resolve)]
    const writes = values.map(([object, key, value]) => ({ object, key, value,
      previous: Object.getOwnPropertyDescriptor(object, key), before: (object as Record<PropertyKey, unknown>)[key] }))
    const sets = new Map<Set<unknown>, readonly unknown[]>()
    for (const row of writes) for (const value of [row.before, row.value]) if (value instanceof Set && !sets.has(value)) sets.set(value, [...value])
    const transaction = prepareOwnWrites(values)
    const descriptorEquals = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) => a === undefined || b === undefined ? a === b :
      a.value === b.value && a.get === b.get && a.set === b.set && a.writable === b.writable && a.configurable === b.configurable && a.enumerable === b.enumerable
    const check = (after: boolean) => {
      for (const row of flags) resolve(row.id)
      for (const row of writes) {
        const expected = after ? { value: row.value, writable: true, configurable: true, enumerable: row.previous?.enumerable ?? true } : row.previous
        if (!descriptorEquals(Object.getOwnPropertyDescriptor(row.object, row.key), expected) ||
          (row.object as Record<PropertyKey, unknown>)[row.key] !== (after ? row.value : row.before)) unsupported('superseded instance flag transaction')
      }
      for (const [set, entries] of sets) {
        const actual = [...set]
        if (actual.length !== entries.length || actual.some((value, index) => value !== entries[index])) unsupported('mutated instance flag contents')
      }
    }
    let applied = false, finished = false
    return { preflightRollback: () => { if (applied) check(true) }, apply: () => {
      if (applied || finished) unsupported('replayed instance flag transaction')
      check(false); transaction.apply(); applied = true
    }, rollback: () => {
      if (!applied) { finished = true; return }
      check(true); transaction.rollback(); applied = false; finished = true
    } }
  }
  leaderId(id: string) { return this.party.leaderId(id) }
  readFlags(id: string, script?: ScriptTransactionDraft): Readonly<{ npcFlags: number; critterFlags2: number }> {
    const entity = this.entity(id), live = this.flags.find(row => row.id === id)
    if (!live || !entity.npc?.flags || !entity.critter?.flags) unsupported('unregistered NPC flags')
    for (const [bit, name] of npcBits) if (entity.npc.flags.has(name) !== !!(live.npcFlags & bit)) unsupported('NPC flag ledger/physical projection changed')
    if (entity.critter.flags.has('CheckReactionBad') !== !!(live.critterFlags2 & CRITTER_MUTABLE)) unsupported('critter flag ledger/physical projection changed')
    const pending = script && this.pendingFlags.get(script), row = (pending?.flags ?? this.flags).find(row => row.id === id)
    if (!row) unsupported('unregistered NPC flag candidate')
    return Object.freeze({ npcFlags: row.npcFlags, critterFlags2: row.critterFlags2 })
  }
  stageNativeAiFlags(id: string, before: number, after: number, script: ScriptTransactionDraft): void {
    if (!this.generated.has(id) || this.generatedActive.get(id) !== true || !u32(before) || !u32(after) || ((before ^ after) & ~0x2c0) !== 0) unsupported('unreviewed native NPC flag delta')
    this.readFlags(id, script)
    const row = this.flagCandidate(script).flags.find(row => row.id === id)
    if (!row || row.npcFlags !== before) unsupported('superseded native NPC flag delta')
    row.npcFlags = after
  }
  generatedNpcReaction(id: string): number {
    if (!this.generated.has(id) || this.generatedActive.get(id) !== true) unsupported('inactive or unregistered generated reaction')
    this.entity(id)
    return this.reaction.reaction(id, this.options.player.id, this.reactionFacts(id))
  }
  /** Read-only reaction for a new retained generator copy. These copies cannot
   * yet acquire dialogue/reaction memory: source arrays must be null and the
   * caller must review the current copy lineage. Register a real reaction
   * ledger before extending this API to conversations or memory writes. */
  unmetGeneratedNpcReaction(sourcePath: string, id: string, reviewLineage: () => boolean): number {
    if (id === sourcePath || this.entities.has(id) || typeof reviewLineage !== 'function' || reviewLineage() !== true) unsupported('unreviewed new generated reaction identity')
    const merchant = reviewOriginalGaylin(this.options.catalog, sourcePath), source = originalSocialActor(this.options.catalog, sourcePath)
    const view = originalSocialActorView(this.options.catalog, sourcePath), pc = this.pcStats()
    if (view.controller.kind !== 'not-mind-controlled' || view.flags.spell !== 0 || pc[27] !== 0 || merchant.stats[27] !== 2 ||
      originalSocialArray(source, 'NPC_SHIT_LIST_IDX', 24) !== null ||
      originalSocialArray(source, 'NPC_REACTION_PC_IDX', 24) !== null || originalSocialArray(source, 'NPC_REACTION_LEVEL_IDX') !== null || originalSocialArray(source, 'NPC_REACTION_TIME_IDX') !== null) unsupported('generated reaction requires blank reviewed memory and effects')
    const reaction = new OriginalReaction([{ id: this.options.player.id, type: 'Pc' }, { id, type: 'Npc', baseReaction: originalSocialInt(source, 'NPC_REACTION_BASE') }])
    return reaction.reaction(id, this.options.player.id, { effectiveBeauty: pc[3]!, beautyExtraordinary: pc[3]! >= 20,
      beautyReactionModifier: pc[14]!, pcReactionModifierEffects: 'identity', npcRaceIndex: 2, pcRaceIndex: 0,
      raceAdjustment: -10, reputationAdjustment: 0, npcAloof: false, npcMonstrous: false, hostile: false,
      mindControllerId: null, pcReactionEffects: 'identity', flags: 0 })
  }
  /** Live source-derived buyer and seller inputs; this does not authorize
   * stock access, funds, a purchase, or a private trade session. */
  barterFacts(id: string): OriginalMerchantBarterFacts {
    const merchant = this.merchants.get(id)
    if (!merchant || !this.targets.has(id) || ![0, 1, 2].includes(this.options.merchantDifficulty!) || typeof this.options.originalLocalPc !== 'boolean') unsupported('explicit reviewed merchant/difficulty/local-PC facts')
    this.entity(id)
    return originalMerchantBuyerFacts(this.options.catalog, this.options.player.sourcePath, this.pcStats(), {
      difficulty: this.options.merchantDifficulty!, isLocalPc: this.options.originalLocalPc!, retailPriceMultiplier: merchant.retailPriceMultiplier,
      effectiveReaction: this.reaction.reaction(id, this.options.player.id, this.reactionFacts(id)),
    })
  }
  isJilted(id: string) { return this.party.isJilted(id) }
  private flagCandidate(script: ScriptTransactionDraft): PendingFlags {
    let state = this.pendingFlags.get(script)
    if (state) {
      if (state.prepared) unsupported('sealed flag draft')
      return state
    }
    state = { before: this.flags, flags: this.flags.map(row => ({ ...row })) }
    this.pendingFlags.set(script, state)
    const pending = state
    script.enlist({ apply: () => {
      if (!pending.prepared || this.flags !== pending.before) unsupported('unsealed or superseded flag draft')
      pending.prepared.apply()
    }, preflightRollback: () => pending.prepared?.preflightRollback?.(), rollback: () => pending.prepared?.rollback() })
    return state
  }
  /** Inventory removal and dialogue effects share one instance flag write.
   * Preparing two independent _set replacements would lose one of the bits. */
  stageNpcCheckWield(id: string, script: ScriptTransactionDraft): void {
    if (this.entity(id).base.type !== 'Npc') unsupported('CheckWield requires an NPC holder')
    const row = this.flagCandidate(script).flags.find(row => row.id === id)
    if (!row) unsupported('unregistered CheckWield holder')
    row.npcFlags = (row.npcFlags | NPC_CHECK_WIELD) >>> 0
  }
  finalizeDraft(script: ScriptTransactionDraft): void {
    const state = this.pendingFlags.get(script)
    if (!state) return
    if (state.prepared || this.flags !== state.before) unsupported('superseded flag preparation')
    state.prepared = this.prepareFlagWrites(Object.freeze(state.flags.map(row => Object.freeze({ ...row }))))
  }
  checkpointCheckWield(removedNpcHolders: ReadonlySet<string>): ReadonlyMap<string, boolean> {
    return new Map(this.flags.filter(row => !this.generated.has(row.id)).map(row => [row.id, !!(originalSocialInt(this.source(row.id), 'NPC_FLAGS') & NPC_CHECK_WIELD) || removedNpcHolders.has(row.id)]))
  }
  snapshot(): OriginalConversationSnapshot { return { version: 1, party: this.party.snapshot(), reaction: this.reaction.snapshot(), flags: this.flags } }
  prepareRestore(value: unknown, checkWield?: ReadonlyMap<string, boolean>, universe?: OriginalSocialGeneratedUniverse) {
    if (universe) {
      const prepared = this.prepareGeneratedUniverse(universe, value, checkWield)
      return { party: prepared.party, participants: [prepared] as readonly PreparedScriptParticipant[] }
    }
    if (!exactKeys(value, ['version', 'party', 'reaction', 'flags']) || value.version !== 1 || !Array.isArray(value.flags) || value.flags.length !== this.flags.length) unsupported('checkpoint shape')
    const party = this.party.prepareRestore(value.party), reaction = this.reaction.prepareRestore(value.reaction)
    // Unreviewed actors cannot acquire synthetic saved memberships or timers
    // which the live host has no capability to simulate on the next idle tick.
    for (const member of party.candidate.members) {
      if (!this.targets.has(member.id) && JSON.stringify(member) !== JSON.stringify(this.initialParty.members.find(row => row.id === member.id))) unsupported('checkpoint mutates an unreviewed party actor')
      if (this.targets.has(member.id) && member.leaderId !== null && member.leaderId !== this.options.player.id) unsupported('checkpoint has an unreviewed follower leader')
    }
    for (const leader of party.candidate.leaders) if (leader.id !== this.options.player.id && JSON.stringify(leader) !== JSON.stringify(this.initialParty.leaders.find(row => row.id === leader.id))) unsupported('checkpoint mutates an unreviewed follower list')
    for (const npc of reaction.candidate.npcs) if (!this.targets.has(npc.id) && JSON.stringify(npc) !== JSON.stringify(this.initialReaction.npcs.find(row => row.id === npc.id))) unsupported('checkpoint mutates unreviewed reaction memory')

    const flags: SocialFlags[] = value.flags.map((row: unknown, index: number) => {
      const baseline = this.flags[index]!
      if (!exactKeys(row, ['id', 'npcFlags', 'critterFlags2']) || row.id !== baseline.id || !u32(row.npcFlags) || !u32(row.critterFlags2) ||
        ((row.npcFlags ^ baseline.npcFlags) & ~((this.targets.has(baseline.id) ? NPC_MUTABLE : 0) | (checkWield?.has(baseline.id) ? NPC_CHECK_WIELD : 0))) !== 0 || ((row.critterFlags2 ^ baseline.critterFlags2) & ~(this.targets.has(baseline.id) ? CRITTER_MUTABLE : 0)) !== 0) unsupported('checkpoint flag profile')
      if (checkWield?.has(baseline.id) && !!(row.npcFlags & NPC_CHECK_WIELD) !== checkWield.get(baseline.id)) unsupported('checkpoint inventory/CheckWield disagreement')
      const member = party.candidate.members.find(member => member.id === row.id)!
      if (!!(row.npcFlags & 8) !== (member.state === 'waiting') || !!(row.npcFlags & 32) !== member.jilted || !!(row.npcFlags & 1024) !== member.forcedFollower) unsupported('checkpoint party/flag disagreement')
      return Object.freeze({ id: row.id as string, npcFlags: row.npcFlags, critterFlags2: row.critterFlags2 })
    })
    if (reaction.candidate.npcs.some(row => row.slots[0]!.pcId !== null)) unsupported('checkpoint contains an unclosed private conversation')
    const writes = this.prepareFlagWrites(Object.freeze(flags))
    return { party: party.candidate, participants: [party, reaction, writes] as readonly PreparedScriptParticipant[] }
  }
  prepareGeneratedRegistration(universe: OriginalSocialGeneratedUniverse): PreparedGeneratedOriginalSocial {
    return this.prepareGeneratedUniverse(universe)
  }
  private prepareGeneratedUniverse(input: OriginalSocialGeneratedUniverse, restored?: unknown, checkWield?: ReadonlyMap<string, boolean>): PreparedGeneratedOriginalSocial {
    if (!input || !Array.isArray(input.actors) || input.actors.length > 1024 || !(input.entityRegistry instanceof Map) || typeof input.assertLineage !== 'function') unsupported('generated social universe')
    const declarations = input.actors.map(row => Object.freeze({ ...row })), registry = this.options.map.entityManager.entities, candidateRegistry = input.entityRegistry,
      lineageMethod = input.assertLineage.bind(input), entities = new Map(this.fixed.entities), identities = new Map(this.fixed.identities), sourceById = new Map(this.fixed.sourceById),
      reviewed = new Map(this.fixed.reviewed), generated = new Map(this.fixed.generated), merchants = new Map(this.fixed.merchants), targets = new Set(this.fixed.targets), active = new Map<string, boolean>()
    const baselineFlags = [...this.fixed.flags], baselineParty = structuredClone(this.fixed.party) as { version: 1; leaders: {id:string;followers:readonly string[]}[]; members: PartySnapshot['members'][number][] },
      baselineReaction = structuredClone(this.fixed.reaction) as { version: 1; npcs: OriginalReactionSnapshot['npcs'][number][] }, seen = new Set<string>()
    const lineage = (actor: OriginalSocialGeneratedActor, entity: AuthorityEntity): void => {
      const result: unknown = lineageMethod(actor, entity)
      if (result && (typeof result === 'object' || typeof result === 'function') && typeof Reflect.get(result, 'then') === 'function') void Promise.resolve(result).catch(() => {})
      if (result !== undefined) unsupported('generated social lineage must finish synchronously')
    }
    const registryBefore = [...registry], registryAfter = [...candidateRegistry], assertions: (() => void)[] = []
    if (registryBefore.some(([id, entity]) => candidateRegistry.get(id) !== entity)) unsupported('generated social registry replaced a retained entity')
    for (const row of declarations) {
      if (!exactKeys(row, ['sourcePath', 'id', 'active']) || typeof row.sourcePath !== 'string' || typeof row.id !== 'string' || !row.id || row.id.length > 256 ||
        /[\x00-\x1f\x7f]/.test(row.id) || ['__proto__','constructor','prototype'].includes(row.id) || row.id === row.sourcePath || typeof row.active !== 'boolean' || seen.has(row.id) ||
        this.fixed.sourceById.has(row.id) || this.options.catalog.actors.some(actor => actor.sourcePath === row.id)) unsupported('generated social identity declaration')
      seen.add(row.id)
      const profile = reviewOriginalGaylin(this.options.catalog, row.sourcePath), source = originalSocialActor(this.options.catalog, row.sourcePath), entity = candidateRegistry.get(row.id)
      if (!entity || entity.id !== row.id || entity.sourcePath !== row.id || entity.base.type !== 'Npc' || entity.base.prototype !== source.prototype || !entity.npc || !entity.critter ||
        entity.base.flags.hasAny(['Off', 'Invulnerable']) || !entity.base.flags.has('Dynamic') || !entity.npc.flags?.has('Generated') || entity.npc.flags.has('Generator')) unsupported('generated social copy projection')
      if (lineage(row as unknown as OriginalSocialGeneratedActor, entity) !== undefined) unsupported('generated social lineage must finish synchronously')
      const map = entity.map, identity = { entity, sourcePath: entity.sourcePath, base: entity.base, prototype: entity.base.prototype, type: entity.base.type, npc: entity.npc, critter: entity.critter,
        npcFlags: entity.npc.flags, critterFlags: entity.critter.flags }
      const previous = this.identities.get(row.id)
      if (previous && (previous.entity !== entity || this.sourceById.get(row.id) !== row.sourcePath)) unsupported('generated social retained identity changed')
      entities.set(row.id, entity); identities.set(row.id, identity); sourceById.set(row.id, row.sourcePath); reviewed.set(row.id, profile.stats); merchants.set(row.id, profile)
      generated.set(row.id, Object.freeze({ id: row.id, sourcePath: row.sourcePath, kind: 'source-generator-copy-v1' })); active.set(row.id, row.active)
      if (row.active) targets.add(row.id)
      baselineFlags.push(Object.freeze({ id: row.id, npcFlags: profile.copiedNpcFlags, critterFlags2: originalSocialInt(source, 'CRITTER_FLAGS2') >>> 0 }))
      baselineParty.leaders.push({ id: row.id, followers: [] }); baselineParty.members.push({ id: row.id, leaderId: null, state: 'unaffiliated', forcedFollower: false, jilted: false, waitDeadlineGameMs: null })
      baselineReaction.npcs.push({ id: row.id, slots: Array.from({ length: 10 }, () => ({ pcId: null, level: 0, time: 0 })) })
      assertions.push(() => {
        if (entity.id !== row.id || entity.sourcePath !== identity.sourcePath || entity.base !== identity.base || entity.npc !== identity.npc || entity.critter !== identity.critter ||
          entity.map !== map || entity.base.prototype !== identity.prototype || entity.base.type !== identity.type || entity.npc.flags !== identity.npcFlags || entity.critter.flags !== identity.critterFlags ||
          candidateRegistry.get(row.id) !== entity || lineage(row as unknown as OriginalSocialGeneratedActor, entity) !== undefined) unsupported('generated social lineage changed')
      })
    }
    if ([...this.generatedActive.keys()].some(id => !seen.has(id))) unsupported('retained generated social actor omitted')
    baselineFlags.sort((a,b) => a.id.localeCompare(b.id)); baselineParty.leaders.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0); baselineParty.members.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0); baselineReaction.npcs.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    const before = this.snapshot(), value = restored ?? before
    if (!exactKeys(value, ['version','party','reaction','flags']) || value.version !== 1 || !exactKeys(value.party,['version','leaders','members']) || value.party.version !== 1 ||
      !exactKeys(value.reaction,['version','npcs']) || value.reaction.version !== 1) unsupported('generated social checkpoint shape')
    const expand = <T extends {readonly id:string}>(rows: unknown, baseline: readonly T[]): T[] => {
      if (!Array.isArray(rows)) unsupported('generated social checkpoint rows')
      const available = new Map<string,T>()
      for (const row of rows) {
        if (!row || typeof row !== 'object' || typeof row.id !== 'string' || available.has(row.id) || !baseline.some(entry => entry.id === row.id)) unsupported('unknown/duplicate generated social checkpoint row')
        available.set(row.id,row as T)
      }
      const expectedOrder = baseline.filter(row=>available.has(row.id)).map(row=>row.id)
      if (rows.some((row,index)=>row.id !== expectedOrder[index])) unsupported('generated social checkpoint row order')
      return baseline.map(row => {
        const candidate = available.get(row.id), generatedRow = active.has(row.id), inactive = generatedRow && !active.get(row.id)
        if (!candidate) { if (!generatedRow || !inactive && restored !== undefined) unsupported('missing fixed/active social checkpoint row'); return row }
        if (inactive) { if (restored !== undefined && JSON.stringify(candidate) !== JSON.stringify(row)) unsupported('inactive generated social memory'); return row }
        return candidate
      })
    }
    const partyValue = { version: 1, leaders: expand(value.party.leaders,baselineParty.leaders), members: expand(value.party.members,baselineParty.members) },
      reactionValue = { version: 1, npcs: expand(value.reaction.npcs,baselineReaction.npcs) },
      party = this.party.prepareActorUniverse(declarations.map(row=>({id:row.id,type:'Npc'})),partyValue),
      reaction = this.reaction.prepareActorUniverse(declarations.map(row=>({id:row.id,type:'Npc',baseReaction:originalSocialInt(originalSocialActor(this.options.catalog,row.sourcePath),'NPC_REACTION_BASE')})),reactionValue),
      flagsInput = expand(value.flags,baselineFlags)
    for (const member of party.candidate.members) {
      if (!targets.has(member.id) && JSON.stringify(member) !== JSON.stringify(baselineParty.members.find(row=>row.id===member.id))) unsupported('checkpoint mutates unreviewed/inactive party actor')
      if (targets.has(member.id) && member.leaderId !== null && member.leaderId !== this.options.player.id) unsupported('checkpoint follower leader')
    }
    for (const leader of party.candidate.leaders) if (leader.id !== this.options.player.id && JSON.stringify(leader) !== JSON.stringify(baselineParty.leaders.find(row=>row.id===leader.id))) unsupported('checkpoint unreviewed follower list')
    for (const npc of reaction.candidate.npcs) if (!targets.has(npc.id) && JSON.stringify(npc) !== JSON.stringify(baselineReaction.npcs.find(row=>row.id===npc.id))) unsupported('checkpoint unreviewed/inactive reaction')
    if (restored !== undefined && reaction.candidate.npcs.some(row=>row.slots[0]!.pcId!==null)) unsupported('checkpoint contains open private conversation')
    const flags = Object.freeze(flagsInput.map((row,index)=>{
      const baseline=baselineFlags[index]!, mask=(targets.has(row.id)?NPC_MUTABLE:0)|(active.has(row.id)?0x2c0:0)|(checkWield?.has(row.id)?64:0)
      if (!exactKeys(row,['id','npcFlags','critterFlags2']) || !u32(row.npcFlags) || !u32(row.critterFlags2) || ((row.npcFlags^baseline.npcFlags)&~mask)!==0 ||
        ((row.critterFlags2^baseline.critterFlags2)&~(targets.has(row.id)?CRITTER_MUTABLE:0))!==0 || checkWield?.has(row.id)&&!!(row.npcFlags&64)!==checkWield.get(row.id)) unsupported('generated social checkpoint flag profile')
      const member=party.candidate.members.find(member=>member.id===row.id)!
      if (!!(row.npcFlags&8)!==(member.state==='waiting') || !!(row.npcFlags&32)!==member.jilted || !!(row.npcFlags&1024)!==member.forcedFollower) unsupported('generated social party/flag disagreement')
      return Object.freeze({...row})
    }))
    const current = (after: boolean) => {
      const compare=(map:ReadonlyMap<string,AuthorityEntity>,entries:readonly(readonly[string,AuthorityEntity])[])=>{const actual=[...map];return actual.length===entries.length&&actual.every(([id,entity],index)=>id===entries[index]![0]&&entity===entries[index]![1]&&map.get(id)===entity)}
      if (!compare(registry,registryBefore)||!compare(candidateRegistry,registryAfter)||(after?this.options.map.entityManager.entities!==candidateRegistry:this.options.map.entityManager.entities!==registry&&this.options.map.entityManager.entities!==candidateRegistry)) unsupported('generated social registry was superseded')
      for (const id of this.fixed.sourceById.keys()) this.entity(id)
      assertions.forEach(check=>check())
    }
    const resolve = (id:string):AuthorityEntity => {current(false);if(this.fixed.identities.has(id))return this.entity(id);const entity=entities.get(id);if(!entity)unsupported('missing generated flag entity');return entity}
    const metadata = prepareExactWrites([[this,'entities',entities],[this,'identities',identities],[this,'reviewed',reviewed],[this,'sourceById',sourceById],[this,'generated',generated],[this,'generatedActive',active],
      [this,'generatedLineage',lineage],[this,'merchants',merchants],[this,'targets',targets],[this,'initialParty',Object.freeze(baselineParty)],[this,'initialReaction',Object.freeze(baselineReaction)]],()=>current(false),()=>current(true)),
      flagWrites=this.prepareFlagWrites(flags,resolve), steps:PreparedScriptParticipant[]=[party,reaction,metadata,flagWrites]
    let applied=0,finished=false,published=false
    const preflightRollback=()=>{if(published)unsupported('published generated social registration');if(applied===steps.length){current(true);metadata.preflight(true);for(const step of [party,reaction,flagWrites])step.preflightRollback?.()}}
    return {party:party.candidate,candidateFlags:flags,apply:()=>{if(applied||finished)unsupported('uncommitted or replayed generated social registration');try{if(this.options.map.entityManager.entities!==candidateRegistry)unsupported('uncommitted generated social registry');current(false);for(const step of steps){step.apply();applied++}}catch(error){while(applied)steps[--applied]!.rollback();finished=true;throw error}},
      preflightRollback,rollback:()=>{preflightRollback();while(applied)steps[--applied]!.rollback();finished=true},discard:()=>{if(applied)unsupported('unreverted generated social registration');finished=true},
      publish:()=>{if(applied!==steps.length||finished)unsupported('uncommitted generated social publication');preflightRollback();published=true;finished=true}}
  }
  private prepareState(party: PartyMembershipDraft, reaction: OriginalReactionDraft, flags: { id: string; npcFlags: number; critterFlags2: number }[], script: ScriptTransactionDraft, orders: readonly OriginalFollowerOrder[] = []) {
    const candidate = party.snapshot()
    for (const row of flags) {
      const member = candidate.members.find(member => member.id === row.id)!
      row.npcFlags = ((row.npcFlags & ~NPC_MEMBERSHIP) | (member.state === 'waiting' ? 8 : 0) | (member.jilted ? 32 : 0) | (member.forcedFollower ? 1024 : 0)) >>> 0
    }
    for (const effect of reaction.effects()) { const row = flags.find(row => row.id === effect.npcId)!; row.npcFlags = (row.npcFlags | effect.npcFlagsOr) >>> 0; row.critterFlags2 = (row.critterFlags2 | effect.critterFlags2Or) >>> 0 }
    if (flags !== this.flagCandidate(script).flags) unsupported('unshared flag candidate')
    const followers = !orders.length && JSON.stringify(candidate) === JSON.stringify(this.party.snapshot()) ? [] : this.options.prepareFollowers(candidate, script, orders)
    return [party.prepare(), reaction.prepare(), ...followers]
  }
  dueWaits(): readonly string[] { return this.party.dueWaits(this.options.clockMs()) }
  /** The authority invokes this after advancing its saved game clock, even
   * when no actor moves. Paused hosts never advance that clock. */
  expireWaits(engine: ScriptEngine): boolean {
    const due = this.dueWaits()
    if (!due.length) return false
    const party = this.party.draft(), reaction = this.reaction.draft()
    try {
      const transaction = engine.prepareDraft(script => {
        for (const id of due) {
          if (!this.targets.has(id)) unsupported('unreviewed waiting actor')
          const failure = party.operate({ kind: 'jilt', npcId: id, facts: { nowGameMs: this.options.clockMs(), leaderCharisma: this.pcStats()[7]!, racialCharismaMaximum: 20 } })
          if (failure) unsupported(failure.message)
        }
        for (const effect of party.effects) reaction.adjust(effect.npcId, effect.leaderId, effect.delta, this.adjustFacts(effect.npcId, party))
        for (const participant of this.prepareState(party, reaction, this.flagCandidate(script).flags, script)) script.enlist(participant)
      }, { scriptId: 'engine:original-party', line: 0, operation: 'expireWaits' })
      transaction.commit(); transaction.flushEffects(); return true
    } catch (error) { reaction.discard(); throw error }
  }
  draft(actor: AuthorityEntity, script: ScriptTransactionDraft): OriginalConversationWorldDraft {
    if (actor !== this.options.player) unsupported('only the registered player may prepare a social transaction')
    const party = this.party.draft(), reaction = this.reaction.draft(), pcId = actor.id
    const flags = this.flagCandidate(script).flags
    const orders: OriginalFollowerOrder[] = []
    let open = true
    const check = (id: string) => { if (!open || !this.targets.has(id)) unsupported('expired draft or unreviewed target'); this.npcStats(id); this.pcStats(script) }
    const campaign = this.options.campaign
    const campaignHost: OriginalCampaignHost | undefined = this.options.campaignServices ? {
      ...this.options.campaignServices,
      reaction: (id, playerId) => { check(id); if (playerId !== pcId) unsupported('quest-giver character'); return reaction.reaction(id, pcId, this.reactionFacts(id, script)) },
      adjustReaction: (id, playerId, delta) => { check(id); if (playerId !== pcId) unsupported('quest-giver character'); reaction.adjust(id, pcId, delta, this.adjustFacts(id, party, script)) },
    } : undefined
    const facts = (id: string, dialogueFlags: number): OriginalDialogueFacts => {
      check(id); const pc = this.pcStats(script), followers = this.followers(party)
      const partyGold = this.options.partyGold?.([pcId, ...followers], script)
      const skills = campaign?.player(pcId, script).skills
      const skillLevels = skills && campaignHost ? Object.freeze(Object.fromEntries(skills.map((packed, skillId) => [skillId, campaignHost.effectiveBasicSkill(pcId, skillId, packed, script)]))) : undefined
      return { intelligence: pc[4]!, gender: pc[26] as 0 | 1, charisma: pc[7]!, reaction: reaction.reaction(id, pcId, this.reactionFacts(id, script)),
        ...(campaign ? { questStates: campaign.questStates(pcId, script), storyState: campaign.storyState(script),
          skillTraining: Object.freeze(Object.fromEntries(Array.from({ length: 12 }, (_, skill) => [skill, campaign.skillTraining(pcId, skill, script)]))), skillLevels } : {}),
        ...(partyGold !== undefined ? { partyGold } : {}),
        ...(this.options.originalMagicTechAptitude ? { magicTechAptitude: this.magicTechAptitude() } : {}),
        dialogueFlags, met: reaction.met(id, pcId), waiting: party.member(id)!.state === 'waiting', raceIndex: pc[27]!, areaId: this.options.areaId(this.entity(id)),
        pcAndFollowerItemNames: [pcId, ...followers].flatMap(follower => this.inventoryNames(follower, script)),
        npcAndSubstituteItemNames: [id, ...(this.merchants.has(id) ? [this.merchants.get(id)!.substituteId] : [])].flatMap(owner => this.inventoryNames(owner, script)),
        activeFollowers: followers.map(follower => ({ nameId: originalSocialInt(this.source(follower), 'NAME'), mindControlled: false })) }
    }
    const greeting = (id: string): OriginalDialogueGreetingFacts => {
      check(id); const pc = this.pcStats(script), npc = this.npcStats(id), pcSource = this.validatePlayer(), name = pcSource.fields.PC_PLAYER_NAME
      if (!name || typeof name !== 'object' || !('kind' in name) || name.kind !== 'string') unsupported('PC_PLAYER_NAME')
      const view = originalSocialActorView(this.options.catalog, this.source(id).sourcePath)
      const bad = this.followers(party).some(follower => { const source = this.source(follower), spell = originalSocialInt(source, 'SPELL_FLAGS'), npcFlags = flags.find(row => row.id === follower)!.npcFlags
        return !!(spell & 0x4000) && !(npcFlags & 0x8000) && !(originalSocialInt(source, 'CRITTER_FLAGS') & 8) && !(originalSocialInt(source, 'FLAGS') & 0x102) })
      return { pcGender: pc[26] as 0 | 1, npcGender: npc[26] as 0 | 1, pcDumb: pc[4]! < 5, npcDumb: npc[4]! < 5,
        npcSocialClass: originalSocialInt(this.source(id), 'NPC_SOCIAL_CLASS'), pcRace: pc[27]!, npcRace: npc[27]!, pcName: name.text, npcName: this.options.npcName(id),
        npcDead: false, npcSurrendered: false, pcBadAssociates: bad, pcSpellFlags: 0, pcCurrentAid: originalSocialInt(pcSource, 'CURRENT_AID') >>> 0,
        ...(campaign ? { storyState: campaign.storyState(script) } : {}),
        reaction: reaction.reaction(id, pcId, this.reactionFacts(id, script)), metBefore: reaction.met(id, pcId), reputation: 'none' }
    }
    const result: OriginalConversationWorldDraft = { begin: id => { check(id); reaction.begin(id, pcId, { ...this.clock(), forceGoodReaction: false }) },
      close: id => { if (!open || !this.targets.has(id)) unsupported('expired close draft'); reaction.close(id, pcId, this.clock()) }, facts, greeting,
      leaderId: id => { if (!open) unsupported('expired draft'); return party.leaderId(id) }, isJilted: id => { if (!open) unsupported('expired draft'); return party.isJilted(id) },
      effect: (id: string, effect: DialogueEffect): DialogueAdmissionOutcome | void => {
        check(id)
        if (effect.kind === 'set-story-state' || effect.kind === 'set-quest-state' || effect.kind === 'learn-rumor' || effect.kind === 'mark-area-known' || effect.kind === 'set-skill-training') {
          if (!campaign || !campaignHost) unsupported(`row${effect.diagnostic.recordId} operation ${effect.kind}: original campaign is unavailable`)
          if (effect.kind === 'set-story-state') campaign.advanceStory(effect.value, script)
          else if (effect.kind === 'set-quest-state') campaign.advanceQuest(pcId, effect.questId, effect.state, id, script, campaignHost)
          else if (effect.kind === 'learn-rumor') campaign.learnRumor(pcId, effect.rumorId, script, campaignHost)
          else if (effect.kind === 'mark-area-known') campaign.revealArea(pcId, effect.areaId, script, campaignHost)
          else campaign.train(pcId, effect.skillId, effect.training, script, campaignHost)
          return
        }
        if (effect.kind === 'reaction-delta') { reaction.adjust(id, pcId, effect.delta, this.adjustFacts(id, party, script)); return }
        if (effect.kind === 'join' || effect.kind === 'unwait') {
          const mode = effect.ignoreCapacity ? 'dialogue-ignore-capacity' as const : 'normal' as const
          const failure = party.operate(effect.kind === 'join' ? { kind: 'join', npcId: id, leaderId: pcId, mode, facts: this.admission(id, party, reaction, script) } :
            { kind: 'unwait', npcId: id, mode, facts: this.admission(id, party, reaction, script) })
          if (!failure) return { kind: 'admitted' }
          if (failure.code !== 'PARTY_ADMISSION_REFUSED' || !failure.admissionCode) unsupported(failure.message)
          return { kind: 'refused', code: failure.admissionCode as 1 | 2 | 3 | 4 | 5 | 6 | 7 }
        }
        if (effect.kind === 'wait' || effect.kind === 'dismiss') {
          const failure = party.operate(effect.kind === 'dismiss' ? { kind: 'dismiss', npcId: id, force: true } : { kind: 'wait', npcId: id,
            facts: { nowGameMs: this.options.clockMs(), npcWaitIndex: originalSocialInt(this.source(id), 'NPC_WAIT'), leaderExtraordinaryCharisma: this.pcStats(script)[7]! >= 20,
              persuasionTraining: campaign?.skillTraining(pcId, 11, script) ?? originalSourcePersuasionTraining(this.validatePlayer()), mindControlled: false } })
          if (failure) unsupported(failure.message)
          return
        }
        if (effect.kind === 'stay-close') { const row = flags.find(row => row.id === id)!; row.npcFlags = (row.npcFlags & ~16) >>> 0; return }
        if (effect.kind === 'spread-out') {
          const row = flags.find(row => row.id === id)!
          // Original SO sets the bit before asking the scheduler. A refused
          // request retains it; repeating SO cannot retry until SC clears it.
          if (!(row.npcFlags & 16)) {
            row.npcFlags = (row.npcFlags | 16) >>> 0
            orders.push(Object.freeze({ id, kind: 'spread-out', leaderId: party.leaderId(id) }))
          }
          return
        }
        unsupported(`row${effect.diagnostic.recordId} operation ${effect.kind}`)
      },
      prepare: () => {
        if (!open) unsupported('expired draft')
        const participants = this.prepareState(party, reaction, flags, script, orders)
        open = false; return participants
      },
      discard: () => { open = false; reaction.discard() },
    }
    let failed = false, fault: unknown
    const protect = <A extends unknown[], R>(operation: (...args: A) => R) => (...args: A): R => {
      if (!open) unsupported('expired draft')
      if (failed) throw fault
      try { return operation(...args) } catch (error) { failed = true; fault = error; throw error }
    }
    return Object.freeze({ begin: protect(result.begin), close: protect(result.close), facts: protect(result.facts), greeting: protect(result.greeting),
      effect: protect(result.effect), leaderId: protect(result.leaderId), isJilted: protect(result.isJilted), prepare: protect(result.prepare), discard: result.discard })
  }
}
