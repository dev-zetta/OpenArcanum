// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { StagedOriginalNpcCopy } from './OriginalNpcCopyEcs'
import { matchesOriginalGeneratorDocument, type OriginalGeneratorsContent } from './OriginalGenerators'
import type AuthorityScripts from './AuthorityScripts'
import type OriginalCalendar from './OriginalCalendar'
import type InventoryOwnership from './InventoryOwnership'
import type { AuthorityEntity, AuthorityMap, InventoryEntry } from './AuthorityTypes'
import { authorityEntities, activeAuthorityMap } from './AuthorityWorldScope'
import { position as at } from './AuthorityTypes'
import { originalSocialActor, originalSocialInt, originalSocialActorView, type OriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'
import { reviewOriginalGaylin } from '../dialogue/OriginalMerchantProfile'
import { OriginalNpcAiError, type OriginalNpcAiContext, type OriginalNpcAiHost, type OriginalNpcAiRuntime } from './OriginalNpcAi'

export interface AuthorityOriginalNpcAiOptions {
  readonly content: OriginalGeneratorsContent
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly calendar: OriginalCalendar
  readonly ownership: InventoryOwnership
  readonly sourceCatalog: OriginalSocialCatalog
  lifecycle(entity: AuthorityEntity): { dead: boolean; unconscious: boolean; dialogue: boolean; busy: boolean; turnBased: boolean }
  hasNavigation(entity: AuthorityEntity): boolean
  /** Conservative party relation: true for either a leader or descendants. */
  hasFollowers(entity: AuthorityEntity): boolean
  critterFlags2(entity: AuthorityEntity): number
  /** One saved social ledger serves both live and pending invocation state. */
  readNpcFlags(graph: StagedOriginalNpcCopy, draft?: ScriptTransactionDraft): number
  stageNpcFlags(graph: StagedOriginalNpcCopy, before: number, after: number, draft: ScriptTransactionDraft): void
  /** Actual current reaction, including saved memory/current PC stats. Must
   * support a draft-free commit preflight after the script draft is revoked. */
  pcReaction(graph: StagedOriginalNpcCopy, draft?: ScriptTransactionDraft): number
  /** The source inventory adapter proves the unchanged seven selected items
   * plus a currency-ledger-owned Gold tail/cache, including pending drafts. */
  copiedInventory?(graph: StagedOriginalNpcCopy, draft?: ScriptTransactionDraft): { readonly inventory: readonly InventoryEntry[]; readonly goldId: string | null }
}
const npcBits = new Map<string, number>([['WaypointsDay', 2], ['CheckWield', 0x40], ['CheckWeapon', 0x80], ['WaypointsBed', 0x200],
  ['Generated', 0x100000], ['GeneratorRate1', 0x200000], ['GeneratorRate2', 0x400000]])
const integer = (value: unknown): value is number => Number.isSafeInteger(value)
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
const flags = (value: { flags?: Iterable<string> } | undefined): string[] => value?.flags ? [...value.flags] : []
function unsupported(operation: string, detail: string): never { throw new OriginalNpcAiError(operation, detail) }
function check(condition: unknown, operation: string, detail: string): asserts condition { if (!condition) unsupported(operation, detail) }
function npcFlags(entity: AuthorityEntity): number {
  check(entity.npc?.flags, 'npc-flags', 'missing actual NPC Flags')
  let result = 0
  for (const name of entity.npc.flags) { const bit = npcBits.get(name); check(bit !== undefined, 'npc-flags', `unreviewed NPC flag ${name}`); result |= bit }
  check((result & ~0x2c0) === 0x700002, 'npc-flags', 'copied immutable flags differ'); return result >>> 0
}
const distance = (a: AuthorityEntity, b: AuthorityEntity): number => Math.max(Math.abs(at(a)[0] - at(b)[0]), Math.abs(at(a)[1] - at(b)[1]))
const stateOf = (entity: AuthorityEntity) => {
  const raw = entity as unknown as { state?: object; critter?: { movementPath?: { waypoints: unknown[] }; aiState?: { actions: Map<unknown, unknown>; timestamps: Map<unknown, unknown> } } }
  return { state: Object.keys(raw.state ?? {}), path: raw.critter?.movementPath?.waypoints?.length ?? 0,
    actions: raw.critter?.aiState?.actions?.size ?? 0, timestamps: raw.critter?.aiState?.timestamps?.size ?? 0 }
}
/** Narrow source-backed native host. Queries conservatively include an entire
 * Chebyshev square: an extra unknown actor/item faults, never creates a false
 * negative from an approximated native perception/visibility calculation. */
export default class AuthorityOriginalNpcAi {
  private readonly profile: ReturnType<typeof reviewOriginalGaylin>
  constructor(private readonly options: AuthorityOriginalNpcAiOptions) {
    this.profile = reviewOriginalGaylin(options.sourceCatalog, options.content.copySource.npc.sourceId)
    check(options.content.profile === 'source-gaylin-generator-copy-v1' && options.map.id === options.content.mapId && options.player.base.type === 'Pc', 'source', 'wrong source/world profile')
    const packet = options.sourceCatalog.aiPackets.rows.find(row => row.id === 4)
    check(packet && packet.values.length === 17 && packet.values[10] === 0 && packet.values[11] === 2001, 'peaceful-targets', 'unreviewed native KOS/alignment thresholds')
  }
  private entity(graph: StagedOriginalNpcCopy): AuthorityEntity { return graph.npc as unknown as AuthorityEntity }
  private lineage(graph: StagedOriginalNpcCopy, registered = true): AuthorityEntity {
    const entity = this.entity(graph)
    check(graph.sourceCopies.get(this.options.content.copySource.npc.sourceId) === entity.sourcePath && entity.base.prototype === 17139 && entity.map === this.options.map,
      'source', 'wrong retained NPC/world lineage')
    graph.assertSource()
    // Restore can read/prepare flags before common registration; never admit a
    // different already registered object under one of these stable handles.
    const registry = this.options.map.entityManager.entities
    if (registered) graph.assertLineage(registry as unknown as Parameters<StagedOriginalNpcCopy['assertLineage']>[0])
    else for (const object of graph.objects) check(!registry.has(object.id) || registry.get(object.id) === object as unknown, 'source', 'retained handle collision')
    return entity
  }
  runtime(graph: StagedOriginalNpcCopy, draft?: ScriptTransactionDraft): OriginalNpcAiRuntime {
    const entity = this.lineage(graph, false); this.pristine(graph)
    const life = this.options.lifecycle(entity), critterFlags = flags(entity.critter)
    check(Object.values(life).every(value => typeof value === 'boolean'), 'lifecycle', 'host lifecycle must be explicit')
    const savedFlags = this.options.readNpcFlags(graph, draft)
    check(integer(savedFlags) && (savedFlags & ~0x2c0) === 0x700002 && (draft || savedFlags === npcFlags(entity)), 'npc-flags', 'social ledger and physical copied flags differ')
    return { npcFlags: savedFlags, lifecycle: { ...life, off: draft ? draft.objectIsOff(entity.sourcePath) : entity.scriptOff ?? entity.base.flags.has('Off'),
      dontDraw: entity.base.flags.has('DontDraw'), stoned: entity.base.flags.has('Stoned') || entity.spell?.flags.has('Stoned') === true,
      sleeping: critterFlags.includes('Sleeping') } }
  }
  context(graph: StagedOriginalNpcCopy, clockGameMs: number): OriginalNpcAiContext {
    const entity = this.lineage(graph), player = this.options.player
    check(clockGameMs === this.options.scripts.clockMs && this.options.calendar.snapshot().clockGameMs === clockGameMs, 'calendar', 'calendar/script/AI clocks disagree')
    return { ...this.runtime(graph), clockGameMs, hour: this.options.calendar.hour(), sameMap: activeAuthorityMap(this.options.map) === entity.map,
      nearestDistance: player.map === entity.map ? distance(entity, player) : null, regionPolicy: 'server-loaded-region-v1' }
  }
  host(graph: StagedOriginalNpcCopy, draft: ScriptTransactionDraft): OriginalNpcAiHost {
    const entity = this.lineage(graph); this.pristine(graph)
    const component = { base: entity.base, npc: entity.npc, critter: entity.critter, visual: entity.visual, spell: entity.spell }, physical = this.physical(entity)
    const witnesses = new Map<AuthorityEntity, string>(), targetInputs = new Map<AuthorityEntity,string>(), permissions: (() => boolean)[] = []
    const registry = this.options.map.entityManager.entities, registryEntries = [...registry], relevant = () => [...registry.values()].filter(target =>
      target.map === this.options.map && (target.critter || target.item || target.base.type === 'Scenery' || target.base.type === 'Container'))
    const census = () => relevant().map(target => [target, this.physical(target, target !== entity)])
    const baseline = census(), playerPhysical = this.physical(this.options.player, true), activeMap = activeAuthorityMap(this.options.map), calendar = this.options.calendar.snapshot(), scriptClock = this.options.scripts.clockMs
    const inputs = () => JSON.stringify([this.options.lifecycle(entity), this.options.hasNavigation(entity), this.options.hasFollowers(entity), this.options.critterFlags2(entity)])
    let runtimeInputs = inputs(), expectedOff: readonly [AuthorityEntity, boolean][] | null = null, queriedPcReaction: number | null = null
    const seal = () => { expectedOff = relevant().filter(target => target === this.options.player || distance(entity, target) <= 10).map(target => [target, draft.objectIsOff(target === this.options.player ? target.id : target.sourcePath)] as const) }
    const facts = (target: AuthorityEntity) => JSON.stringify([this.options.lifecycle(target),this.options.hasNavigation(target),this.options.hasFollowers(target),target.npc ? this.options.critterFlags2(target) : null])
    const witness = (target: AuthorityEntity) => { if (!witnesses.has(target)) witnesses.set(target, this.physical(target, true)); if(target.critter && !targetInputs.has(target)) targetInputs.set(target,facts(target)) }
    witness(this.options.player)
    const noNavigation = () => { const state = stateOf(entity), npc = entity.npc as unknown as { waypoints: { count: number }; currentWaypoint: unknown; aiData: number }; check(npc.aiData === 4 && npc.waypoints.count === 0 && npc.currentWaypoint === null && !flags(entity.spell).length && !this.options.hasNavigation(entity) && !state.state.length && !state.path && !state.actions && !state.timestamps, 'animation-goals', 'native interrupt/goal queue is not empty') }
    const hook = (point: number, targetId: string | null) => {
      const binding = draft.attachmentBinding(`${entity.sourcePath}#${point}`)
      return binding ? draft.invoke({ scriptId: binding.scriptId, attachmentId: binding.id, attachmentPoint: point,
        attacheeId: entity.sourcePath, triggererId: targetId, playerId: this.options.player.id }) : true
    }
    const available = (target: AuthorityEntity) => !target.base.flags.hasAny(['Destroyed', 'Inventory']) && !draft.objectIsOff(target.sourcePath)
    return {
      assertCurrent: () => {
        this.lineage(graph)
        check(this.options.map.entityManager.entities === registry && registry.size === registryEntries.length && [...registry].every(([id, target], index) => registryEntries[index]![0] === id && registryEntries[index]![1] === target), 'current-world', 'entity registry/order changed')
        const currentCensus = census(); check(currentCensus.length === baseline.length && currentCensus.every(([target, signature], index) => target === baseline[index]![0] && signature === baseline[index]![1]), 'current-world', 'negative/positive query census changed')
        check(this.physical(this.options.player, true) === playerPhysical && activeAuthorityMap(this.options.map) === activeMap && same(this.options.calendar.snapshot(), calendar) && this.options.scripts.clockMs === scriptClock && inputs() === runtimeInputs, 'current-context', 'PC/map/calendar/lifecycle/navigation/follower/flags2 inputs changed')
        if (queriedPcReaction !== null) check(this.options.pcReaction(graph) === queriedPcReaction, 'current-context', 'queried PC derived reaction changed')
        if (expectedOff) for (const [target, off] of expectedOff) check((target.scriptOff ?? target.base.flags.has('Off')) === off, 'current-world', 'queried staged Off state changed')
        check(entity.base === component.base && entity.npc === component.npc && entity.critter === component.critter && entity.visual === component.visual && entity.spell === component.spell &&
          this.physical(entity) === physical, 'current-source', 'NPC physical/component state changed')
        for (const [target,before] of targetInputs) check(facts(target)===before, 'current-world', 'queried target lifecycle/navigation/party/flags2 inputs changed')
        for (const permission of permissions) check(permission(), 'check-wield', 'selected source item permission fields changed')
        for (const [target, before] of witnesses) check(this.options.map.entityManager.entities.get(target.id) === target && this.physical(target, true) === before, 'current-world', 'queried world object changed')
      },
      assertFarIdle: noNavigation,
      heartbeat: () => hook(19, entity.sourcePath),
      readRuntime: () => { const result = this.runtime(graph, draft); runtimeInputs = inputs(); return result },
      assertCheckWieldUnchanged: () => {
        const held = this.options.ownership.ownedEntries(entity.sourcePath, draft)
        if (this.options.copiedInventory) this.options.copiedInventory(graph, draft)
        check((this.options.copiedInventory ? held.length >= 7 && held.length <= 8 : held.length === 7) && graph.children.length === 7,
          'check-wield', 'native selected inventory changed')
        for (const [index, child] of graph.children.entries()) {
          const view = this.options.ownership.itemView(child.sourcePath, draft), raw = this.options.content.copySource.children[index]!.raw.Item as Record<string, unknown>
          check(view && held[index]?.id === child.sourcePath && held[index]?.slot === index && view.parent === entity.sourcePath && view.invLocation === raw.invLocation &&
            !view.destroyed && !this.options.ownership.isDestroyed(child.sourcePath, draft), 'check-wield', 'selected worn/held item changed')
          const expected = structuredClone(this.options.content.copySource.children[index]!.raw); (expected.Base as { flags: string[] }).flags = [...new Set([...(expected.Base as { flags: string[] }).flags, 'Dynamic'])]; (expected.Item as { parent: string }).parent = entity.sourcePath
          const sourceItem = expected.Item as { flags: string[] }
          check(same(this.options.ownership.itemFlagsForIdentity(child as unknown as import('./AuthorityTypes').ItemEntity), sourceItem.flags), 'check-wield', 'item identification source differs')
          // Only the central ownership ledger can authorize the Identified
          // projection. Every other source field remains byte/profile checked.
          sourceItem.flags = [...(child as unknown as import('./AuthorityTypes').ItemEntity).item.flags]
          check(this.options.ownership.itemInventoryLocationForIdentity(child as unknown as import('./AuthorityTypes').ItemEntity) === raw.invLocation,
            'check-wield', 'item grid source differs')
          check(matchesOriginalGeneratorDocument(child as unknown as AuthorityEntity, expected), 'check-wield', 'item permission/magic/broken/spell/wearable state differs from reviewed selected item')
          permissions.push(() => matchesOriginalGeneratorDocument(child as unknown as AuthorityEntity, expected))
          witness(child as unknown as AuthorityEntity)
        }
        check(graph.children[0]!.base.prototype === 8159 && graph.children[1]!.base.prototype === 6117 && graph.children[6]!.ammo?.quantity === 20 &&
          entity.critter?.arrowsId === this.profile.arrowsId && entity.visual?.getCurrent().rawId === (this.options.content.copySource.npc.raw.Visual as { classes: { current: { rawId: number } } }).classes.current.rawId,
          'check-wield', 'reviewed armor/bow/cache/ART selection changed')
        const cached = authorityEntities(this.options.map).find(target => target.sourcePath === this.profile.arrowsId)
        check(cached?.base.type === 'Ammo' && cached.base.prototype === 7058 && cached.ammo?.quantity === 20 && (cached.ammo as unknown as { type: number }).type === 0, 'check-wield', 'external original cached Ammo quantity/type changed')
        witness(cached)
        noNavigation()
      },
      assertHealthyNoFollowers: () => {
        const critter = entity.critter as unknown as { fatigue: { points: number; adjustment: number; damage: number }; stats: { poisonLevel: number } }, source = this.options.content.effectiveFields[this.options.content.copySource.npc.sourceId]!
        check(entity.base.health?.points === source.HP_PTS && entity.base.health.adjustment === source.HP_ADJ && entity.base.health.damage === 0 &&
          critter.fatigue.damage === source.CRITTER_FATIGUE_DAMAGE && critter.stats.poisonLevel === 0 && !this.options.hasFollowers(entity) &&
          !flags(entity.critter).length, 'healthy-no-followers', 'health, poison, danger or follower state requires native healing/fleeing')
      },
      assertPeacefulTargets: () => {
        noNavigation()
        const radius = Math.max(1, Math.min(10, this.profile.stats[5]!))
        const targets = authorityEntities(this.options.map).filter(target => target !== entity && target.map === entity.map && ['Pc', 'Npc'].includes(target.base.type) && distance(entity, target) <= radius && available(target))
        check(targets.length <= 50, 'peaceful-targets', 'native bounded target list may truncate')
        for (const target of targets) {
          witness(target)
          const targetLife = this.options.lifecycle(target), alignment = (target.critter as unknown as { stats: { alignment: number } }).stats.alignment
          check(!targetLife.dead && !targetLife.unconscious && integer(alignment) && Math.abs(this.profile.stats[19]! - alignment) < 2001 && !flags(target.spell).length, 'peaceful-targets', 'target life/effects/alignment needs native processing')
          // Same-draft WillKos22 is on the observing NPC, with target as triggerer.
          if (!hook(22, target === this.options.player ? target.id : target.sourcePath)) continue
          if (target === this.options.player) {
            const reaction = this.options.pcReaction(graph, draft)
            check(!flags(target.critter).length && integer(reaction) && reaction > 0, 'peaceful-targets', 'PC concealment/hostility/reaction requires native target processing')
            queriedPcReaction = reaction
          } else {
            const source = originalSocialActor(this.options.sourceCatalog, target.sourcePath), view = originalSocialActorView(this.options.sourceCatalog, target.sourcePath), life = this.options.lifecycle(target), state = stateOf(target)
            check(source.type === 'Npc' && source.prototype === 17102 && target.base.prototype === source.prototype && target.map.id === source.mapId && !state.state.length && !state.path && !state.actions && !state.timestamps && target.base.health?.damage === originalSocialInt(source, 'HP_DAMAGE') && this.options.critterFlags2(target) === originalSocialInt(source, 'CRITTER_FLAGS2') &&
              !['leaderId','leader','combatFocusId','combatFocus','hostility','shitList'].some(key => Reflect.has(target.npc!, key)) && originalSocialInt(source, 'NPC_FLAGS') === 2 && originalSocialInt(source, 'SPELL_FLAGS') === 0 && !flags(target.spell).length && !target.base.flags.hasAny(['Stoned', 'DontDraw', 'Invulnerable']) &&
              'hostility' in view && view.hostility === null && 'leaderId' in view && view.leaderId === null && !flags(target.critter).length && same(flags(target.npc), ['WaypointsDay']) && !life.dead && !life.unconscious &&
              !this.options.hasNavigation(target) && !this.options.hasFollowers(target), 'peaceful-targets', 'unreviewed nearby native NPC target/fighting state')
          }
        }
      },
      assertStandpoint: () => {
        const hour = this.options.calendar.hour(), npc = entity.npc as unknown as { standpointDay: { x: number; y: number }; standpointNight: { x: number; y: number } }, standpoint = hour >= 6 && hour < 18 ? npc.standpointDay : npc.standpointNight
        check(same(at(entity), [standpoint.x, standpoint.y]), 'standpoint', 'standpoint movement requires native path goal')
      },
      assertNoBed: () => {
        const scenery = authorityEntities(this.options.map).filter(target => target.map === entity.map && target.base.type === 'Scenery' && same(at(target), at(entity)) && available(target))
        check(!scenery.length, 'standpoint-bed', 'same-tile scenery ART bed subtype needs reviewed native lookup')
      },
      assertNoAutoAnimates: () => check(this.options.critterFlags2(entity) === 0, 'auto-animates', 'native CRITTER_FLAGS2 AutoAnimates branch is not reviewed'),
      assertNoOverlap: () => check(!authorityEntities(this.options.map).some(target => target !== entity && target.map === entity.map && target.critter && same(at(target), at(entity)) && available(target)), 'tile-overlap', 'native PleaseMove goal would be needed'),
      assertNoPickup: () => {
        noNavigation()
        const radius = Math.max(1, Math.min(10, this.profile.stats[5]! - 5)), nearby = authorityEntities(this.options.map).filter(target => target !== entity && target.map === entity.map && distance(entity, target) <= radius && available(target))
        check(!nearby.some(target => target.item || target.base.type === 'Container' && target.base.prototype === 3043), 'pickup-scan', 'native ground-item/basic3023 fallback may create Pickup goal')
      },
      random: (min, max) => draft.random(min, max),
      prepareNpcFlags: (before, after) => {
        seal(); this.options.stageNpcFlags(graph, before, after, draft)
        // Social finalization enlists the sole reversible physical flag writer.
        // This kernel's participant owns only its callback schedule.
        return { apply() {}, rollback() {} }
      },
    }
  }
  private pristine(graph: StagedOriginalNpcCopy): void {
    const entity = this.entity(graph), expected = structuredClone(this.options.content.copySource.npc.raw), base = expected.Base as { flags: string[]; location: [number,number] }, npc = expected.Npc as { flags: string[]; standpointDay: [number,number]; standpointNight: [number,number] }, critter = expected.Critter as { inventory: {id:string;slot:number}[]; inventoryIndex: number; goldId: string | null }
    base.flags = [...new Set([...base.flags.filter(flag => !['Off','Invulnerable','Wading'].includes(flag)), 'Dynamic', ...(this.options.content.birthTileWading ? ['Wading'] : [])])]
    npc.flags = flags(entity.npc); npcFlags(entity)
    npc.standpointDay = [...base.location]; npc.standpointNight = [...base.location]
    critter.inventory = graph.children.map((child,slot)=>({id:child.sourcePath,slot}))
    if (this.options.copiedInventory) {
      const inventory = this.options.copiedInventory(graph)
      critter.inventory = inventory.inventory.map(row => ({ ...row })); critter.inventoryIndex = inventory.inventory.length; critter.goldId = inventory.goldId
    }
    check(matchesOriginalGeneratorDocument(entity, expected), 'source-profile', 'copied race/gender/stats/pose/effects/cache/standpoint/component aliases no longer match reviewed source')
  }
  private physical(entity: AuthorityEntity, includeNpcFlags = false): string {
    const npc = entity.npc as unknown as { standpointDay?: { x: number; y: number }; standpointNight?: { x: number; y: number }; waypoints?: { toPlainObject(): unknown }; currentWaypoint?: unknown; aiData?: number } | undefined
    const critter = entity.critter as unknown as { stats?: Record<string, number>; fatigue?: { points: number; adjustment: number; damage: number } } | undefined
    return JSON.stringify([entity.id, entity.sourcePath, entity.map.id, at(entity), entity.base.prototype, entity.base.type, flags(entity.base),
      entity.base.offset ? [entity.base.offset.x, entity.base.offset.y] : null, entity.base.health ? [entity.base.health.points, entity.base.health.adjustment, entity.base.health.damage] : null,
      flags(entity.critter), critter?.fatigue ? [critter.fatigue.points, critter.fatigue.adjustment, critter.fatigue.damage] : null, flags(entity.spell), entity.visual?.getCurrent()?.rawId,
      includeNpcFlags ? flags(entity.npc) : null, npc ? [['leaderId','leader','combatFocusId','combatFocus','hostility','shitList'].map(key => Reflect.has(entity.npc!,key)),npc.aiData, npc.standpointDay ? [npc.standpointDay.x,npc.standpointDay.y] : null, npc.standpointNight ? [npc.standpointNight.x,npc.standpointNight.y] : null, npc.waypoints?.toPlainObject(), npc.currentWaypoint] : null, entity.critter ? [entity.critter.goldId,entity.critter.arrowsId,entity.critter.bulletsId,entity.critter.powerCellsId,entity.critter.fuelId] : null, entity.combatLife, stateOf(entity), critter?.stats ? ['strength','dexterity','constitution','beauty','intelligence','perception','willpower','charisma','alignment','poisonLevel'].map(key => critter.stats![key]) : null,
      entity.item ? [entity.item.parent, entity.item.invLocation, flags(entity.item)] : null, entity.ammo?.quantity])
  }
}
