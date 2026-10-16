// SPDX-License-Identifier: GPL-3.0-or-later
import type Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import OriginalGenerator, { type OriginalGeneratorBirth, type OriginalGeneratorContext, type OriginalGeneratorSnapshot } from './OriginalGenerator'
import { stageOriginalNpcCopyEcs, type OriginalNpcCopyEcsOptions, type StagedOriginalNpcCopy } from './OriginalNpcCopyEcs'
import { reviewGeneratedAiRegistry } from './AuthorityAi'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import type AuthorityScripts from './AuthorityScripts'
import type { GeneratedScriptObjects } from './AuthorityScripts'
import InventoryOwnership, { prepareExactWrites, type GeneratedOwnershipUniverse, type GoldOwnershipUniverse, type OwnerRecord } from './InventoryOwnership'
import type { AuthorityEntity, AuthorityMap, OwnWrite } from './AuthorityTypes'
import { exactKeys, integer, position } from './AuthorityTypes'
import type { OriginalGeneratorsContent } from './OriginalGenerators'
import OriginalNpcAi, { type OriginalNpcAiSnapshot, type OriginalNpcAiContext, type OriginalNpcAiHost, type OriginalNpcAiRuntime } from './OriginalNpcAi'
import type OriginalConversationState from './OriginalConversationState'
import type { OriginalSocialGeneratedUniverse } from './OriginalConversationState'

interface RetainedBirth { readonly birth: OriginalGeneratorBirth; readonly graph: StagedOriginalNpcCopy; readonly active: boolean; readonly ai: OriginalNpcAi | null }
export interface OriginalNpcSourceMember {
  readonly sourceId: string
  readonly ownerId: string
  readonly graph: StagedOriginalNpcCopy
  readonly role: 'npc' | 'item'
  readonly active: boolean
}
interface SourceGraphWitness {
  readonly graph: StagedOriginalNpcCopy
  readonly copies: StagedOriginalNpcCopy['sourceCopies']
  readonly objects: StagedOriginalNpcCopy['objects']
  readonly children: StagedOriginalNpcCopy['children']
  readonly mapping: readonly (readonly [string, string])[]
  readonly members: readonly { readonly entity: Entity; readonly sourceId: string; readonly role: 'npc' | 'item' }[]
  readonly ownerId: string
}
interface SourceMemberScope {
  readonly rows: ReadonlyMap<string, RetainedBirth>
  registry: ReadonlyMap<string, Entity> | null
  registryRows: readonly (readonly [string, Entity])[] | null
  universe: GeneratedOwnershipUniverse | null
  ownerRows: readonly (readonly [string, OwnerRecord])[] | null
  state: 'pending' | 'published' | 'revoked'
}
export interface NpcBirthSnapshot {
  readonly version: 3
  readonly generator: OriginalGeneratorSnapshot
  readonly retained: readonly { readonly birth: OriginalGeneratorBirth; readonly active: boolean; readonly ai: OriginalNpcAiSnapshot | null }[]
}
export interface OriginalNpcAiWorld {
  runtime(graph: StagedOriginalNpcCopy, draft?: ScriptTransactionDraft): OriginalNpcAiRuntime
  context(graph: StagedOriginalNpcCopy, clockGameMs: number): OriginalNpcAiContext
  host(graph: StagedOriginalNpcCopy, draft: ScriptTransactionDraft): OriginalNpcAiHost
}
export interface NpcBirthOptions {
  readonly content: Pick<OriginalGeneratorsContent, 'copySource' | 'definition' | 'templateHash' | 'birthTileWading'>
  readonly map: AuthorityMap
  readonly manager: OriginalNpcCopyEcsOptions['manager']
  readonly npc: AuthorityEntity
  readonly children: readonly AuthorityEntity[]
  readonly ownership: InventoryOwnership
  readonly scripts: AuthorityScripts
  readonly clockGameMs: number
  readonly nearestDistance: number | null
  readonly originalAi?: OriginalNpcAiWorld
  readonly social?: Pick<OriginalConversationState, 'prepareGeneratedRegistration' | 'readFlags'>
  reviewSource(): boolean
}
export interface PreparedNpcBirthResources {
  readonly allocations: StagedOriginalNpcCopy['allocations']
  prepare(registration: ReturnType<Manager['prepareStagedEntities']>, sectors: AuthoritySectorPlacement): PreparedNpcBirthWorld
  discard(): void
}
export interface PreparedNpcBirthWorld extends PreparedScriptParticipant {
  readonly universe: GeneratedOwnershipUniverse
  readonly scripts: GeneratedScriptObjects
  readonly aiRegistry: ReturnType<typeof reviewGeneratedAiRegistry>
  readonly entities: ReadonlyMap<string, Entity>
  readonly off: Readonly<Record<string, boolean>>
  readonly socialUniverse: OriginalSocialGeneratedUniverse
  assertApplied(): void
  discard(): void
}
const copy = <T>(value: T): T => structuredClone(value)
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const sameBirthIdentity = (a: OriginalGeneratorBirth, b: OriginalGeneratorBirth) => equal(
  [a.id, a.sequence, a.sourceId, a.mapId, a.location], [b.id, b.sequence, b.sourceId, b.mapId, b.location])
function fail(detail: string): never { throw new Error(`Authoritative NPC births: ${detail}`) }

/** The world owns every retained allocation, including copies from a future
 * checkpoint. Rewind deactivates them; it cannot reuse their stable IDs for a
 * second allocation. Native generic AI is a separate, source-reviewed service;
 * a world without that service faults at its first saved callback deadline. */
export default class AuthorityNpcBirths {
  private readonly generator: OriginalGenerator
  private retained = new Map<string, RetainedBirth>()
  private closed = false
  private pending = false
  private cancelPending: (() => void) | null = null
  private readonly sourceGraphs = new WeakMap<StagedOriginalNpcCopy, SourceGraphWitness>()
  private readonly sourceUniverses = new WeakMap<object, SourceMemberScope>()
  private pendingSourceScope: SourceMemberScope | null = null
  private publishedSourceScope: SourceMemberScope | null = null
  constructor(private readonly options: NpcBirthOptions) {
    if (options.map.id !== options.content.definition.mapId || options.npc.sourcePath !== options.content.copySource.npc.sourceId ||
      !/^[a-f0-9]{64}$/.test(options.content.templateHash)) fail('source/world identity')
    this.generator = new OriginalGenerator(options.content.definition, { clockGameMs: options.clockGameMs, nearestDistance: options.nearestDistance, concurrent: 0 })
  }
  snapshot(): NpcBirthSnapshot {
    this.assertCurrent()
    return { version: 3, generator: this.generator.snapshot(), retained: [...this.retained.values()].map(row => ({ birth: copy(row.birth), active: row.active, ai: row.ai?.snapshot() ?? null })) }
  }
  projection() {
    this.assertCurrent()
    return { version: 1 as const, templates: [{ sourceId: this.options.npc.sourcePath, templateHash: this.options.content.templateHash }],
      objects: [...this.retained.values()].map(({ graph, active }) => ({ id: graph.npc.sourcePath, sourceId: this.options.npc.sourcePath,
        templateHash: this.options.content.templateHash, mapId: graph.npc.map.id!, location: position(graph.npc as unknown as AuthorityEntity),
        off: !active || (graph.npc.scriptOff ?? graph.npc.base.flags.has('Off')) })) }
  }
  /** Read-only lineage metadata, never an inventory or recipient permission.
   * Reviewers must query again during preflight; a retained result cannot
   * approve a disposed/reused pool allocation. Pending children are visible
   * before ownership captures identification. Recipient reviewers must also
   * require active ownership in their exact candidate universe. */
  sourceMember(entity: AuthorityEntity, candidateUniverse?: GoldOwnershipUniverse): OriginalNpcSourceMember | null {
    if (this.closed) return null
    let rows: ReadonlyMap<string, RetainedBirth>, scope: SourceMemberScope | null = null
    if (candidateUniverse !== undefined) {
      const token = candidateUniverse?.generated
      scope = token && typeof token === 'object' ? this.sourceUniverses.get(token) ?? null : null
      if (!scope || scope.state === 'revoked' || !scope.universe || candidateUniverse.owners !== scope.universe.owners ||
        scope.state === 'pending' && this.pendingSourceScope !== scope ||
        scope.state === 'published' && (this.publishedSourceScope !== scope || this.retained !== scope.rows)) fail('unreviewed or expired source member universe')
      this.checkSourceScope(scope)
      rows = scope.rows
    } else {
      // A prepared rewind must not change a live object's current admission.
      // Fresh unregistered objects fall through to this preparation's scope.
      const currentScope = this.publishedSourceScope?.rows === this.retained ? this.publishedSourceScope :
        this.pendingSourceScope?.rows === this.retained ? this.pendingSourceScope : null
      if (currentScope) this.checkSourceScope(currentScope)
      const live = this.findSourceMember(entity, this.retained, currentScope)
      if (live) return live
      scope = this.pendingSourceScope
      if (!scope || scope.state !== 'pending') return null
      this.checkSourceScope(scope)
      rows = scope.rows
    }
    return this.findSourceMember(entity, rows, scope)
  }
  private pinSourceGraph(graph: StagedOriginalNpcCopy): void {
    if (this.sourceGraphs.has(graph)) return
    const sources = [this.options.content.copySource.npc, ...this.options.content.copySource.children], objects = graph.objects,
      mapping = [...graph.sourceCopies]
    if (sources.length !== 8 || objects.length !== 8 || graph.children.length !== 7 || graph.npc !== objects[0] ||
      graph.children.some((child, index) => child !== objects[index + 1]) || !(graph.sourceCopies instanceof Map) || mapping.length !== sources.length ||
      mapping.some(([sourceId, id], index) => sourceId !== sources[index]!.sourceId || id !== objects[index]!.id || objects[index]!.sourcePath !== id)) fail('source copy mapping differs from exact staged members')
    graph.assertInitial()
    this.sourceGraphs.set(graph, { graph, copies: graph.sourceCopies, objects, children: graph.children, mapping: Object.freeze(mapping.map(row => Object.freeze(row))),
      members: Object.freeze(objects.map((object, index) => Object.freeze({ entity: object, sourceId: sources[index]!.sourceId, role: index ? 'item' as const : 'npc' as const }))),
      ownerId: graph.npc.sourcePath })
  }
  private checkSourceScope(scope: SourceMemberScope): void {
    const unchanged = <K, V>(map: ReadonlyMap<K, V>, expected: readonly (readonly [K, V])[]) => {
      const actual = [...map]
      return actual.length === expected.length && actual.every(([key, value], index) => key === expected[index]![0] && value === expected[index]![1])
    }
    if (scope.state === 'revoked' || scope.registry && (!scope.registryRows || !unchanged(scope.registry, scope.registryRows)) ||
      scope.universe && (!scope.ownerRows || !unchanged(scope.universe.owners, scope.ownerRows))) fail('source member scope was superseded')
  }
  private findSourceMember(entity: AuthorityEntity, rows: ReadonlyMap<string, RetainedBirth>, scope: SourceMemberScope | null): OriginalNpcSourceMember | null {
    for (const row of rows.values()) {
      const proof = this.sourceGraphs.get(row.graph)
      if (!proof) fail('source graph has no coordinator witness')
      const member = proof.members.find(member => member.entity === entity as unknown)
      if (!member) continue
      const mapping = [...row.graph.sourceCopies]
      if (row.graph.sourceCopies !== proof.copies || row.graph.objects !== proof.objects || row.graph.children !== proof.children ||
        row.graph.objects.length !== 8 || row.graph.children.length !== 7 || mapping.length !== proof.mapping.length || mapping.some(([sourceId, id], index) =>
        sourceId !== proof.mapping[index]![0] || id !== proof.mapping[index]![1]) || row.graph.npc.sourcePath !== proof.ownerId ||
        row.graph.objects.some((object, index) => object !== proof.members[index]!.entity) || row.graph.npc !== proof.members[0]!.entity ||
        row.graph.children.some((child, index) => child !== proof.members[index + 1]!.entity)) fail('source member mapping was superseded')
      row.graph.assertSource()
      const liveRegistry = this.options.manager.entities
      if (scope?.state === 'pending') {
        if (scope.registry) row.graph.assertLineage(scope.registry)
        else if (liveRegistry.get(row.graph.npc.id) === row.graph.npc) row.graph.assertLineage(liveRegistry)
        else row.graph.assertInitial()
      } else row.graph.assertLineage(liveRegistry)
      if (scope?.state === 'published' || scope?.rows === this.retained && scope.universe) {
        const owner = this.options.ownership.owners.get(proof.ownerId), expected = scope.universe!.owners.get(proof.ownerId)
        if (row.active ? owner !== expected || owner?.entity !== row.graph.npc as unknown : owner !== undefined) fail('current source owner partition changed')
      }
      return Object.freeze({ sourceId: member.sourceId, ownerId: proof.ownerId, graph: row.graph, role: member.role, active: row.active })
    }
    return null
  }
  /** No elapsed-time approximation: consume the saved script game clock.
   * Return observable changes, not private far-AI deadline/count bookkeeping.
   * A near callback may execute arbitrary reviewed hooks/host participants and
   * remains a mutation; births always publish their changed public roster. */
  tick(context: OriginalGeneratorContext): boolean {
    if (this.closed || this.pending) fail('closed or pending world')
    this.assertCurrent()
    let changed = false
    for (const row of this.retained.values()) if (row.active && context.clockGameMs >= (row.ai?.snapshot().nextDueGameMs ?? row.birth.initialAiDueGameMs)) {
      if (!row.ai || !this.options.originalAi) throw Object.assign(new Error(`Original NPC ${row.birth.id}: unsupported native first-AI processor 004AD200`), { code: 'UNSUPPORTED_ORIGINAL_AI' })
      const world = this.options.originalAi
      let schedulingOnly = false
      const transaction = this.options.scripts.engine.prepareDraft(draft => {
        const prepared = draft.guard(() => row.ai!.prepare(world.context(row.graph, context.clockGameMs), world.host(row.graph, draft)))
        if (!prepared) fail('due original AI callback was omitted')
        schedulingOnly = prepared.schedulingOnly
        draft.enlist(prepared)
      }, { scriptId: `engine:original-ai:${row.birth.id}`, line: 0, operation: 'native-event10' })
      transaction.commit(); transaction.flushEffects(); changed = !schedulingOnly || changed
    }
    const prepared = this.generator.prepare(context, { prepareBirth: (birth, state) => {
      const rows = [...this.retained.values()].map(row => ({ birth: row.birth, active: row.active, ai: row.ai?.snapshot() ?? null }))
      const retained = rows.find(row => row.birth.id === birth.id)
      const initial = this.createAi(birth), ai = initial?.snapshot() ?? null; initial?.dispose()
      if (retained) { if (!sameBirthIdentity(retained.birth, birth)) fail('retained birth declaration changed'); retained.birth = birth; retained.active = true; retained.ai = ai }
      else rows.push({ birth, active: true, ai })
      const resources = this.stage(state, rows, context.clockGameMs)
      const sectors = new AuthoritySectorPlacement()
      let world: PreparedNpcBirthWorld | undefined
      let scripts: ReturnType<AuthorityScripts['prepareGeneratedRegistration']> | undefined
      let social: ReturnType<OriginalConversationState['prepareGeneratedRegistration']> | undefined
      try {
        const registration = this.options.manager.prepareStagedEntities(resources.allocations)
        world = resources.prepare(registration, sectors)
        const ownership = this.options.ownership.validateCheckpoint(world.universe.initialSnapshot, sectors, world.universe)
        scripts = this.options.scripts.prepareGeneratedRegistration(world.scripts)
        social = this.options.social?.prepareGeneratedRegistration(world.socialUniverse)
        const placement = sectors.prepare()
        let applied = 0, published = false
        const steps = [registration, ownership, placement, world, scripts, ...(social ? [social] : [])]
        const preflight = () => { registration.preflight(); ownership.preflight(true); placement.preflight(true); world!.preflightRollback?.(); scripts!.preflightRollback(); social?.preflightRollback?.() }
        const rollback = () => { if (published) fail('published birth cannot roll back'); if (applied === steps.length) preflight(); while (applied) steps[--applied]!.rollback() }
        return {
          apply: () => { try { for (const step of steps) { step.apply(); applied++ }; world!.assertApplied() } catch (error) { rollback(); throw error } },
          assertApplied: () => { if (applied !== steps.length) fail('incomplete birth'); world!.assertApplied(); this.options.ownership.validateCurrent() },
          preflightRollback: preflight, rollback,
          publish: () => { preflight(); published = true; world!.publish?.(); scripts!.publish(); social?.publish?.(); registration.publish() },
          discard: () => { if (applied && !published) fail('unreverted birth'); if (!published) { social?.discard?.(); scripts!.discard(); resources.discard() } },
        }
      } catch (error) { social?.discard?.(); scripts?.discard(); resources.discard(); throw error }
    } })
    if (!prepared) return changed
    try { prepared.apply() } catch (error) { prepared.discard(); throw error }
    // Publication is irreversible; observer exceptions cannot replay a birth.
    prepared.publish()
    return changed || prepared.birth !== null
  }
  stageRestore(value: unknown, clockGameMs: number): PreparedNpcBirthResources {
    if (!exactKeys(value, ['version', 'generator', 'retained']) || value.version !== 3 || !Array.isArray(value.retained)) fail('checkpoint envelope')
    const generator = this.generator.validateCheckpoint(value.generator, clockGameMs)
    const rows: NpcBirthSnapshot['retained'][number][] = []
    for (const row of value.retained) {
      if (!exactKeys(row, ['birth', 'active', 'ai']) || typeof row.active !== 'boolean') fail('checkpoint retained row')
      rows.push({ birth: row.birth as OriginalGeneratorBirth, active: row.active, ai: row.ai as OriginalNpcAiSnapshot | null })
    }
    const resources = this.stage(generator, rows, clockGameMs)
    let kernel: ReturnType<OriginalGenerator['prepareRestore']>
    try { kernel = this.generator.prepareRestore(generator, clockGameMs) }
    catch (error) { resources.discard(); throw error }
    return { allocations: resources.allocations,
      prepare: (registration, sectors) => {
        const world = resources.prepare(registration, sectors)
        let applied = false
        return { ...world,
          apply: () => { world.apply(); try { kernel.apply(); applied = true } catch (error) { world.rollback(); throw error } },
          preflightRollback: () => { world.preflightRollback?.(); kernel.preflightRollback?.() },
          rollback: () => { if (applied) { world.preflightRollback?.(); kernel.preflightRollback?.(); kernel.rollback(); world.rollback(); applied = false } },
          publish: () => { world.publish?.(); kernel.publish() },
          discard: () => { if (applied) fail('unreverted restore'); kernel.discard(); resources.discard() },
        }
      },
      discard: () => { kernel.discard(); resources.discard() },
    }
  }
  dispose(): void {
    if (this.closed) return
    this.cancelPending?.()
    this.generator.dispose(); for (const row of this.retained.values()) row.ai?.dispose(); this.closed = true
    if (this.publishedSourceScope) this.publishedSourceScope.state = 'revoked'
    this.publishedSourceScope = null
  }
  private createAi(birth: OriginalGeneratorBirth): OriginalNpcAi | null {
    return this.options.originalAi ? new OriginalNpcAi({ contentIdentity: this.options.content.definition.contentIdentity,
      objectId: birth.id, sourceId: birth.sourceId, profile: 'source-gaylin79-330-66' }, {
      clockGameMs: birth.createdAtGameMs, nextDueGameMs: birth.initialAiDueGameMs,
    }) : null
  }
  private assertCurrent(): void {
    if (this.closed) fail('closed world')
    const active = new Set(this.generator.snapshot().births.map(row => row.id))
    if (active.size > 1) fail('kill-counter integration is unavailable')
    for (const [id, row] of this.retained) {
      row.graph.assertLineage()
      if (row.active !== active.has(id) || !row.active && row.graph.npc.scriptOff !== true) fail('retained activation partition changed')
      if (!!row.ai !== !!this.options.originalAi) fail('retained original AI service changed')
      this.options.social?.readFlags(id)
    }
    if ([...active].some(id => !this.retained.has(id))) fail('active birth was omitted')
  }
  private stage(generator: OriginalGeneratorSnapshot, saved: NpcBirthSnapshot['retained'], clockGameMs: number): PreparedNpcBirthResources {
    if (this.closed || this.pending || generator.births.length > 1 || generator.concurrent !== generator.births.length || saved.length > 1) fail('unsupported retained/count partition')
    this.assertCurrent()
    const previous = this.retained, next = new Map<string, RetainedBirth>(), allocations: StagedOriginalNpcCopy['allocations'][number][] = [], staged: StagedOriginalNpcCopy[] = [], stagedAi: OriginalNpcAi[] = []
    const active = new Set(generator.births.map(row => row.id))
    this.pending = true
    let consumed = false, discarded = false, worldApplied = false
    const sourceScope: SourceMemberScope = { rows: next, registry: null, registryRows: null, universe: null, ownerRows: null, state: 'pending' }
    this.pendingSourceScope = sourceScope
    const discard = () => {
      if (discarded) return
      if (worldApplied) fail('roll back an applied world before disposing its resources')
      // Revoke lookup approval before releasing any object to Manager pools,
      // including when a later disposal itself reports an error.
      sourceScope.state = 'revoked'
      if (this.pendingSourceScope === sourceScope) this.pendingSourceScope = null
      for (const ai of stagedAi) ai.dispose()
      for (const graph of [...staged].reverse()) graph.discard()
      discarded = true; this.pending = false; this.cancelPending = null
    }
    this.cancelPending = discard
    try {
      for (const row of saved) {
        const birth = row.birth
        if (!birth || !integer(birth.createdAtGameMs) || !integer(birth.initialAiDueGameMs)) fail('invalid retained birth')
        // Review a retained future allocation against its own birth clock. It
        // may legitimately survive rewinding the world's current game clock.
        this.generator.validateCheckpoint({ ...generator, concurrent: 1, nextBirthSequence: 2, births: [birth], nextCheckGameMs: birth.createdAtGameMs }, birth.createdAtGameMs)
        if (next.has(birth.id) || row.active !== active.has(birth.id) || active.has(birth.id) && !equal(generator.births[0], birth)) fail('retained activation/birth identity')
        let graph = previous.get(birth.id)?.graph
        if (graph && !sameBirthIdentity(previous.get(birth.id)!.birth, birth)) fail('retained declaration changed')
        if (!graph) {
          graph = stageOriginalNpcCopyEcs({ ...this.options, source: this.options.content.copySource, id: birth.id,
            birthTileWading: this.options.content.birthTileWading })
          staged.push(graph); allocations.push(...graph.allocations)
          this.pinSourceGraph(graph)
        }
        const ai = this.createAi(birth)
        if (ai) {
          stagedAi.push(ai)
          const initial = ai.snapshot(), state = ai.validateCheckpoint(row.ai, row.active ? clockGameMs : Math.max(clockGameMs, birth.createdAtGameMs))
          if (state.callbacks === 0 ? !equal(state, initial) : state.clockGameMs < birth.initialAiDueGameMs) fail('saved AI state predates its native birth callback')
          if (!row.active && !equal(state, initial)) fail('inactive AI must retain its birth baseline')
          const restore = ai.prepareRestore(state, row.active ? clockGameMs : Math.max(clockGameMs, birth.createdAtGameMs))
          restore.apply(); restore.publish()
        } else if (row.ai !== null) fail('unexpected original AI checkpoint')
        next.set(birth.id, { birth: copy(birth), graph, active: row.active, ai })
      }
      if ([...active].some(id => !next.has(id))) fail('active retained declaration omitted')
      for (const [id, row] of previous) if (!next.has(id)) {
        const ai = this.createAi(row.birth); if (ai) stagedAi.push(ai)
        next.set(id, { ...row, active: false, ai })
      }
      if (next.size > 1) fail('retained birth limit')
      return { allocations: Object.freeze(allocations), discard,
        prepare: (registration, sectors) => {
          if (consumed || discarded) fail('resources already consumed')
          consumed = true
          const registry = registration.entityRegistry
          sourceScope.registry = registry; sourceScope.registryRows = [...registry]
          const check = () => { if (discarded) fail('disposed resources'); this.checkSourceScope(sourceScope)
            for (const row of next.values()) row.graph.assertLineage(registry); for (const graph of staged) graph.assertSource() }
          check()
          const universe = this.options.ownership.prepareGeneratedUniverse([...next.values()].map(row => ({
            owner: row.graph.npc as unknown as AuthorityEntity, items: row.graph.children as unknown as import('./AuthorityTypes').ItemEntity[], active: row.active,
            review: () => { row.graph.assertLineage(this.options.manager.entities.has(row.graph.npc.id) ? this.options.manager.entities as ReadonlyMap<string, Entity> : registry); return true },
          })), registry as unknown as ReadonlyMap<string, AuthorityEntity>)
          sourceScope.universe = universe; sourceScope.ownerRows = [...universe.owners]
          this.sourceUniverses.set(universe.generated, sourceScope)
          const writes: OwnWrite[] = [[this, 'retained', next]]
          const buckets = new Map<object, Map<string, Record<string, AuthorityEntity>>>()
          for (const graph of staged) for (const entity of graph.objects) {
            const map = this.options.map, point = position(entity as unknown as AuthorityEntity), lookup = map.getTile, tile = lookup.call(map, ...point)
            if (!tile) fail('birth tile is unavailable')
            const sector = sectors.at(map, point); if (sector.next.has(entity.id)) fail('sector birth collision'); sector.next.set(entity.id, entity as unknown as AuthorityEntity)
            let types = buckets.get(tile); if (!types) { types = new Map(); buckets.set(tile, types) }
            if (!types.has(entity.base.type)) types.set(entity.base.type, { ...tile[entity.base.type] as Record<string, AuthorityEntity> | undefined })
            const bucket = types.get(entity.base.type)!; if (Object.hasOwn(bucket, entity.id)) fail('tile birth collision'); bucket[entity.id] = entity as unknown as AuthorityEntity
          }
          for (const [tile, types] of buckets) for (const [type, bucket] of types) writes.push([tile, type, bucket])
          for (const row of next.values()) if (!row.active) writes.push([row.graph.npc, 'scriptOff', true])
          const metadata = prepareExactWrites(writes, check, check)
          const objects = [...next.values()].filter(row => row.active).flatMap(row => row.graph.objects), attachments = [...next.values()].filter(row => row.active).flatMap(row => row.graph.attachments)
          const scriptObjects: GeneratedScriptObjects = { objects: objects as unknown as AuthorityEntity[], attachments, entityRegistry: registry as unknown as ReadonlyMap<string, AuthorityEntity> }
          const aiRegistry = reviewGeneratedAiRegistry(registry, [...next.values()].map(row => row.graph))
          const off = Object.freeze(Object.fromEntries([...next.values()].filter(row => !row.active).map(row => [row.birth.id, true])))
          const actors = Object.freeze([...next.values()].map(row => Object.freeze({ sourcePath: row.birth.sourceId, id: row.birth.id, active: row.active })))
          const socialUniverse: OriginalSocialGeneratedUniverse = { actors, entityRegistry: registry as unknown as ReadonlyMap<string, AuthorityEntity>,
            assertLineage: (actor, entity) => {
              const row = next.get(actor.id)
              if (!row || row.birth.sourceId !== actor.sourcePath || row.active !== actor.active || row.graph.npc !== entity as unknown) fail('generated social lineage changed')
              // During preparation new copies exist only in the candidate.
              // Later Gold allocations may replace the live registry; never
              // keep validating their child identities against an old Map.
              const live = this.options.manager.entities as ReadonlyMap<string, Entity>
              row.graph.assertLineage(live.get(row.graph.npc.id) === row.graph.npc ? live : registry)
            } }
          let applied = false, published = false
          const preflight = () => { metadata.preflight(true) }
          return { universe, scripts: scriptObjects, aiRegistry, entities: registry, off, socialUniverse,
            apply: () => { if (this.options.manager.entities !== registry) fail('common registry is not committed'); metadata.apply(); applied = true; worldApplied = true },
            preflightRollback: () => { if (!applied || published) fail('world is not reversible'); preflight() },
            rollback: () => { if (published) fail('published world cannot roll back'); if (applied) { preflight(); metadata.rollback(); applied = false; worldApplied = false } },
            publish: () => { if (!applied || published) fail('world is not committed'); preflight(); published = true; this.pending = false; this.cancelPending = null
              sourceScope.state = 'published'; this.publishedSourceScope = sourceScope
              if (this.pendingSourceScope === sourceScope) this.pendingSourceScope = null
              for (const row of previous.values()) row.ai?.dispose() },
            assertApplied: () => { if (!applied || this.retained !== next || this.options.manager.entities !== registry) fail('incomplete world birth'); preflight(); check() },
            discard: () => { if (applied) fail('unreverted world'); discard() },
          }
        } }
    } catch (error) { discard(); throw error }
  }
}
