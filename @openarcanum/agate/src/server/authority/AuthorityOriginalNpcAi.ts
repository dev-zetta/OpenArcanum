// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { readOriginalNpcCopyGraphConstructionSource, type StagedOriginalNpcCopy } from './OriginalNpcCopyEcs'
import type AuthorityAmmo from './AuthorityAmmo'
import type { AuthorityAmmoSourceReading } from './AuthorityAmmo'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import { matchesOriginalGeneratorDocument, type OriginalGeneratorsContent } from './OriginalGenerators'
import type AuthorityScripts from './AuthorityScripts'
import type OriginalCalendar from './OriginalCalendar'
import type InventoryOwnership from './InventoryOwnership'
import type { AuthorityEntity, AuthorityMap, InventoryEntry } from './AuthorityTypes'
import { authorityEntities, activeAuthorityMap } from './AuthorityWorldScope'
import { position as at } from './AuthorityTypes'
import {
  originalSocialActor,
  originalSocialInt,
  originalSocialActorView,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import { reviewOriginalGaylin } from '../dialogue/OriginalMerchantProfile'
import {
  OriginalNpcAiError,
  type OriginalNpcAiContext,
  type OriginalNpcAiHost,
  type OriginalNpcAiRuntime,
} from './OriginalNpcAi'
import Entity from '../../shared/entity/Entity'
import Prototype from '../../shared/entity/Prototype'
import Manager from '../../shared/entity/Manager'
import AuthorityAi, { captureAuthorityAiActivity, readAuthorityAiActivity } from './AuthorityAi'
import AuthorityCombat, { captureAuthorityCombatActivity, readAuthorityCombatActivity } from './AuthorityCombat'

export interface AuthorityOriginalNpcAiOwnedActivity {
  readonly ais: ReadonlyMap<string, AuthorityAi>
  readonly combat: AuthorityCombat
}
export interface AuthorityOriginalNpcAiOptions {
  readonly content: OriginalGeneratorsContent
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly calendar: OriginalCalendar
  readonly ownership: InventoryOwnership
  readonly sourceCatalog: OriginalSocialCatalog
  lifecycle(entity: AuthorityEntity): {
    dead: boolean
    unconscious: boolean
    dialogue: boolean
    busy: boolean
    turnBased: boolean
  }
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
  copiedInventory?(
    graph: StagedOriginalNpcCopy,
    draft?: ScriptTransactionDraft,
  ): { readonly inventory: readonly InventoryEntry[]; readonly goldId: string | null }
  /** Explicit modern activity observation. These genuine owners do not grant
   * native goals, combat or an assumed relationship to the observing NPC. */
  readonly ownedActivity?: AuthorityOriginalNpcAiOwnedActivity
}
let ammoProjectionMethods:
  | {
      capture: AuthorityAmmo['sourceProjection']
      read: AuthorityAmmo['readSourceProjection']
      construction: AuthorityAmmo['copyConstruction']
      readConstruction: AuthorityAmmo['readCopyConstruction']
      quantity: AuthorityAmmo['quantity']
    }
  | undefined
function nativeAmmoProjectionMethods(): NonNullable<typeof ammoProjectionMethods> {
  if (!ammoProjectionMethods) {
    const value = require('./AuthorityAmmo') as typeof import('./AuthorityAmmo')
    ammoProjectionMethods = {
      capture: value.default.prototype.sourceProjection,
      read: value.default.prototype.readSourceProjection,
      construction: value.default.prototype.copyConstruction,
      readConstruction: value.default.prototype.readCopyConstruction,
      quantity: value.default.prototype.quantity,
    }
  }
  return ammoProjectionMethods
}
const npcBits = new Map<string, number>([
  ['WaypointsDay', 2],
  ['CheckWield', 0x40],
  ['CheckWeapon', 0x80],
  ['WaypointsBed', 0x200],
  ['Generated', 0x100000],
  ['GeneratorRate1', 0x200000],
  ['GeneratorRate2', 0x400000],
])
const integer = (value: unknown): value is number => Number.isSafeInteger(value)
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
const flags = (value: { flags?: Iterable<string> } | undefined): string[] => (value?.flags ? [...value.flags] : [])
function unsupported(operation: string, detail: string): never {
  throw new OriginalNpcAiError(operation, detail)
}
function check(condition: unknown, operation: string, detail: string): asserts condition {
  if (!condition) unsupported(operation, detail)
}
function npcFlags(entity: AuthorityEntity): number {
  check(entity.npc?.flags, 'npc-flags', 'missing actual NPC Flags')
  let result = 0
  for (const name of entity.npc.flags) {
    const bit = npcBits.get(name)
    check(bit !== undefined, 'npc-flags', `unreviewed NPC flag ${name}`)
    result |= bit
  }
  check((result & ~0x2c0) === 0x700002, 'npc-flags', 'copied immutable flags differ')
  return result >>> 0
}
const distance = (a: AuthorityEntity, b: AuthorityEntity): number =>
  Math.max(Math.abs(at(a)[0] - at(b)[0]), Math.abs(at(a)[1] - at(b)[1]))
const npcHasKeys = ['leaderId', 'leader', 'combatFocusId', 'combatFocus', 'hostility', 'shitList'] as const
const critterStatKeys = [
  'strength',
  'dexterity',
  'constitution',
  'beauty',
  'intelligence',
  'perception',
  'willpower',
  'charisma',
  'alignment',
  'poisonLevel',
] as const
interface PhysicalFingerprint {
  readonly id: unknown
  readonly sourcePath: unknown
  readonly mapId: unknown
  readonly locX: number
  readonly locY: number
  readonly prototype: unknown
  readonly type: unknown
  readonly baseFlags: readonly string[] | null
  readonly hasOffset: boolean
  readonly offX: number
  readonly offY: number
  readonly hasHealth: boolean
  readonly hpPts: number
  readonly hpAdj: number
  readonly hpDmg: number
  readonly visualRawId: unknown
  readonly combatLife: unknown
  readonly stateKeys: readonly string[] | null
  readonly pathLen: number
  readonly actionsSize: number
  readonly timestampsSize: number
  readonly nameVal: unknown
  readonly spellFlags: readonly string[] | null
  readonly hasItem: boolean
  readonly itemParent: unknown
  readonly itemInvLocation: unknown
  readonly itemFlags: readonly string[] | null
  readonly ammoQuantity: unknown
  readonly hasCritter: boolean
  readonly critterFlags: readonly string[] | null
  readonly hasFatigue: boolean
  readonly ftPts: number
  readonly ftAdj: number
  readonly ftDmg: number
  readonly critterIds: readonly [unknown, unknown, unknown, unknown, unknown] | null
  readonly critterStats: readonly unknown[] | null
  readonly hasNpc: boolean
  readonly includeNpcFlags: boolean
  readonly npcFlags: readonly string[] | null
  readonly npcHasMask: number
  readonly aiData: unknown
  readonly faction: unknown
  readonly socialClass: unknown
  readonly origin: unknown
  readonly hasDay: boolean
  readonly dayX: number
  readonly dayY: number
  readonly hasNight: boolean
  readonly nightX: number
  readonly nightY: number
  readonly waypointsJson: string | undefined
  readonly currentWaypoint: unknown
}
function captureFlags(value: { flags?: Iterable<string> } | undefined): readonly string[] | null {
  const f = value?.flags
  if (!f) return null
  const set = (f as { _set?: Set<string> })._set
  if (set && set.size === 0) return null
  const out: string[] = []
  for (const flag of f) out.push(flag)
  return out.length ? out : null
}
function matchesFlags(value: { flags?: Iterable<string> } | undefined, expected: readonly string[] | null): boolean {
  const f = value?.flags
  if (!f) return expected === null
  if (expected === null) {
    const set = (f as { _set?: Set<string> })._set
    if (set && set.size === 0) return true
    for (const _ of f) return false
    return true
  }
  let i = 0
  for (const flag of f) {
    if (i >= expected.length || expected[i++] !== flag) return false
  }
  return i === expected.length
}
const stateOf = (entity: AuthorityEntity) => {
  const raw = entity as unknown as {
    state?: object
    critter?: {
      movementPath?: { waypoints: unknown[] }
      aiState?: { actions: Map<unknown, unknown>; timestamps: Map<unknown, unknown> }
    }
  }
  return {
    state: Object.keys(raw.state ?? {}),
    path: raw.critter?.movementPath?.waypoints?.length ?? 0,
    actions: raw.critter?.aiState?.actions?.size ?? 0,
    timestamps: raw.critter?.aiState?.timestamps?.size ?? 0,
  }
}
/** Narrow source-backed native host. Queries conservatively include an entire
 * Chebyshev square: an extra unknown actor/item faults, never creates a false
 * negative from an approximated native perception/visibility calculation. */
export default class AuthorityOriginalNpcAi {
  private readonly profile: ReturnType<typeof reviewOriginalGaylin>
  #ownedActivity: Readonly<AuthorityOriginalNpcAiOwnedActivity> | undefined
  #ammunition: AuthorityAmmo | undefined
  constructor(private readonly options: AuthorityOriginalNpcAiOptions) {
    this.profile = reviewOriginalGaylin(options.sourceCatalog, options.content.copySource.npc.sourceId)
    check(
      options.content.profile === 'source-gaylin-generator-copy-v1' &&
        options.map.id === options.content.mapId &&
        options.player.base.type === 'Pc',
      'source',
      'wrong source/world profile',
    )
    const packet = options.sourceCatalog.aiPackets.rows.find(row => row.id === 4)
    check(
      packet && packet.values.length === 17 && packet.values[10] === 0 && packet.values[11] === 2001,
      'peaceful-targets',
      'unreviewed native KOS/alignment thresholds',
    )
    const ownedActivity = options.ownedActivity
    if (ownedActivity !== undefined) this.bindOwnedActivity(ownedActivity)
  }
  /** Startup may construct the native generator before Combat exists. Capture
   * its actual owners once, after their construction; phase reviews never call
   * a dependency provider or reread this caller-owned input object. */
  bindOwnedActivity(owners: AuthorityOriginalNpcAiOwnedActivity): void {
    check(!this.#ownedActivity, 'owned-activity', 'owned activity owners are already bound')
    check(owners && typeof owners === 'object', 'owned-activity', 'ready AI and combat owners are required')
    const ais = owners.ais,
      combat = owners.combat
    check(
      ais instanceof Map && combat instanceof AuthorityCombat,
      'owned-activity',
      'ready AI and combat owners are required',
    )
    this.#ownedActivity = Object.freeze({ ais, combat })
  }
  bindAmmunition(ammunition: AuthorityAmmo): void {
    check(!this.#ammunition, 'ammo', 'Ammo owner is already bound')
    const seed = authorityEntities(this.options.map).find(
      entity => entity.sourcePath === this.options.content.copySource.npc.sourceId,
    )
    check(seed, 'ammo', 'actual Source generator is unavailable')
    const methods = nativeAmmoProjectionMethods(),
      token = Reflect.apply(methods.construction, ammunition, [seed])
    Reflect.apply(methods.readConstruction, ammunition, [token, seed])
    this.#ammunition = ammunition
  }
  /** The defining Ammo owner supplies only current quantity/cache facts. The
   * complete Source document comparison below and its original guards remain. */
  private ammoExpected(
    entity: AuthorityEntity,
    expected: RawEntityDocument,
    sourceId: string,
    permissions?: (() => boolean)[],
  ): (() => boolean) | undefined {
    const owner = this.#ammunition
    if (!owner) return
    const methods = nativeAmmoProjectionMethods(),
      token = Reflect.apply(methods.capture, owner, [entity])
    if (!token) {
      // Genuine staged copies are read before common registration/enrollment.
      // Their full immutable historical document must still match exactly.
      check(
        this.options.map.entityManager.entities.get(entity.id) !== (entity as unknown),
        'ammo',
        'registered copy has no actual Ammo enrollment',
      )
      return
    }
    const read = () => Reflect.apply(methods.read, owner, [token, entity]) as AuthorityAmmoSourceReading,
      before = read()
    if (expected.Ammo) {
      const raw = expected.Ammo as { quantity: number; type: number },
        origin = before.source,
        quantity = Reflect.apply(methods.quantity, owner, [entity.sourcePath]) as number
      check(
        origin &&
          origin.sourceId === sourceId &&
          origin.prototypeId === (expected.Base as { prototype: number }).prototype &&
          origin.type === raw.type &&
          origin.initialQuantity === raw.quantity &&
          before.quantity === quantity &&
          Number.isInteger(quantity) &&
          quantity >= 0,
        'ammo',
        'quantity differs from genuine historical Source enrollment',
      )
      raw.quantity = before.quantity!
    } else if (expected.Critter) {
      check(before.caches && before.caches.length === 4, 'ammo', 'literal cache Source projection is missing')
      const critter = expected.Critter as Record<string, unknown>
      for (const row of before.caches) {
        if (row.available) critter[row.slot] = row.value
        else delete critter[row.slot]
      }
    }
    const close = () => {
      const after = read()
      if (expected.Ammo)
        check(
          Reflect.apply(methods.quantity, owner, [entity.sourcePath]) === after.quantity,
          'ammo',
          'quantity Reference lease changed',
        )
      return true
    }
    close()
    permissions?.push(close)
    return close
  }
  private ownedTargetActivity(
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): { review(): void; finalAi(): void } | null {
    const opted = target.critter?.combatSupported === true || Reflect.get(target.npc!, 'aiProfile') !== undefined
    if (!opted) return null
    const owners = this.#ownedActivity,
      ais = owners?.ais,
      combat = owners?.combat,
      mapId = target.map.id,
      player = this.options.player
    check(typeof mapId === 'string', 'peaceful-targets', 'owned target requires an actual map identity')
    const ai = ais?.get(mapId)
    check(owners && ais && ai && combat, 'peaceful-targets', 'owned target requires its genuine AI and combat owners')
    const activity = captureAuthorityAiActivity(ai, target),
      action = captureAuthorityCombatActivity(combat, target, draft),
      pc = captureAuthorityCombatActivity(combat, player, draft)
    const finalAi = () => {
      check(
        this.#ownedActivity === owners &&
          owners.ais === ais &&
          owners.combat === combat &&
          ais.get(mapId) === ai &&
          target.map.id === mapId,
        'current-world',
        'owned target activity owners changed',
      )
      return readAuthorityAiActivity(activity, ai)
    }
    const read = () => {
      const state = finalAi(),
        current = readAuthorityCombatActivity(action, combat),
        pcState = readAuthorityCombatActivity(pc, combat)
      // Preserve the exact admission predicates and their short-circuit order.
      // A bounded scalar reason survives local-child teardown; never dump the
      // receipt, brain, actor graph, packet, or authentication/session data.
      const vitals = `targetHP=${current.resources.hitPoints},targetFT=${current.resources.fatiguePoints},targetLife=${current.resources.life},pcHP=${pcState.resources.hitPoints},pcFT=${pcState.resources.fatiguePoints},pcLife=${pcState.resources.life}`
      check(state.managed, 'peaceful-targets', `owned target activity managed=false; ${vitals}`)
      check(
        state.fault === null,
        'peaceful-targets',
        `owned target activity fault=${state.fault?.slice(0, 512)}; ${vitals}`,
      )
      check(
        !state.originalFollowActive,
        'peaceful-targets',
        `owned target activity originalFollowActive=true; ${vitals}`,
      )
      check(
        current.resources.profile === 'owned-combat',
        'peaceful-targets',
        `owned target resource profile=${current.resources.profile}; ${vitals}`,
      )
      check(
        current.resources.hitPoints > 0,
        'peaceful-targets',
        `owned target canonical life requires positive HP; ${vitals}`,
      )
      check(
        current.resources.life === 'conscious',
        'peaceful-targets',
        `owned target canonical life is not conscious; ${vitals}`,
      )
      // The selected living NPC's zero-assist branch does not require its
      // PC focus to be conscious. 4AE120 returns0 for observer faction0/class4;
      // in4AB460 either4AB990 focus result reaches4AE450, whose positive-HP
      // NPC guard returns NULL before reading that focus. Source/no-party and
      // both zero-protection pairs are still proved by assertPeacefulTargets;
      // a direct enumerated PC needs its separate selected-source proof there.
      check(
        player.id === '0' && player.base.type === 'Pc',
        'peaceful-targets',
        `owned activity controlled-player identity differs; ${vitals}`,
      )
      check(
        this.options.map.entityManager.entities.get(player.id) === player,
        'peaceful-targets',
        `owned activity current-player binding differs; ${vitals}`,
      )
      // This is a declared modern projection, not a write to native flags.
      // 4AAB00 does not interpret walking, doors, patrol, return or an old
      // sighting as danger. Only an actual attack or selected fight has focus.
      if (current.action)
        check(current.action.targetId === player.id, 'peaceful-targets', 'owned attack has an unreviewed combat focus')
      if (state.selection?.intentId === 'fight')
        check(
          state.combatTargetId === player.id &&
            state.selection.targetKey === `enemy:${player.id}` &&
            state.lastSeen?.targetId === player.id,
          'peaceful-targets',
          'owned fight has an unreviewed combat focus',
        )
      // Combat/resource providers can advance AI without changing its pose or
      // resources. Finish this review with the callback-free owner/brain fence.
      finalAi()
    }
    read()
    return { review: read, finalAi }
  }
  private unprotectedPc(graph: StagedOriginalNpcCopy): void {
    const observer = this.entity(graph),
      source = originalSocialActor(this.options.sourceCatalog, this.options.content.copySource.npc.sourceId)
    // Accepted 4AE3A0/45D110/45D080/45D010: this exact NPC-to-PC pair
    // reaches neither reputation nor guard-origin. Preserve the real positive
    // self/leader/faction/origin branches by rejecting every other relation.
    check(
      this.options.player !== observer &&
        originalSocialInt(source, 'NPC_FACTION') === 0 &&
        originalSocialInt(source, 'NPC_SOCIAL_CLASS') === 4 &&
        Reflect.get(observer.npc!, 'faction') === 0 &&
        Reflect.get(observer.npc!, 'socialClass') === 4 &&
        !flags(observer.spell).length &&
        !this.options.hasFollowers(observer) &&
        !['leaderId', 'leader', 'combatFocusId', 'combatFocus', 'hostility', 'shitList'].some(key =>
          Reflect.has(observer.npc!, key),
        ),
      'peaceful-targets',
      'native protection of the owned combat focus is not proved zero',
    )
  }
  private entity(graph: StagedOriginalNpcCopy): AuthorityEntity {
    return graph.npc as unknown as AuthorityEntity
  }
  private lineage(graph: StagedOriginalNpcCopy, registered = true): AuthorityEntity {
    const entity = this.entity(graph)
    check(
      graph.sourceCopies.get(this.options.content.copySource.npc.sourceId) === entity.sourcePath &&
        entity.base.prototype === 17139 &&
        entity.map === this.options.map,
      'source',
      'wrong retained NPC/world lineage',
    )
    graph.assertSource()
    // Restore can read/prepare flags before common registration; never admit a
    // different already registered object under one of these stable handles.
    const registry = this.options.map.entityManager.entities
    if (registered) graph.assertLineage(registry as unknown as Parameters<StagedOriginalNpcCopy['assertLineage']>[0])
    else
      for (const object of graph.objects)
        check(
          !registry.has(object.id) || registry.get(object.id) === (object as unknown),
          'source',
          'retained handle collision',
        )
    return entity
  }
  runtime(graph: StagedOriginalNpcCopy, draft?: ScriptTransactionDraft): OriginalNpcAiRuntime {
    const entity = this.lineage(graph, false)
    this.pristine(graph)
    const life = this.options.lifecycle(entity),
      critterFlags = flags(entity.critter)
    check(
      Object.values(life).every(value => typeof value === 'boolean'),
      'lifecycle',
      'host lifecycle must be explicit',
    )
    const savedFlags = this.options.readNpcFlags(graph, draft)
    check(
      integer(savedFlags) && (savedFlags & ~0x2c0) === 0x700002 && (draft || savedFlags === npcFlags(entity)),
      'npc-flags',
      'social ledger and physical copied flags differ',
    )
    return {
      npcFlags: savedFlags,
      lifecycle: {
        ...life,
        off: draft ? draft.objectIsOff(entity.sourcePath) : (entity.scriptOff ?? entity.base.flags.has('Off')),
        dontDraw: entity.base.flags.has('DontDraw'),
        stoned: entity.base.flags.has('Stoned') || entity.spell?.flags.has('Stoned') === true,
        sleeping: critterFlags.includes('Sleeping'),
      },
    }
  }
  context(graph: StagedOriginalNpcCopy, clockGameMs: number): OriginalNpcAiContext {
    const entity = this.lineage(graph),
      player = this.options.player
    check(
      clockGameMs === this.options.scripts.clockMs && this.options.calendar.snapshot().clockGameMs === clockGameMs,
      'calendar',
      'calendar/script/AI clocks disagree',
    )
    return {
      ...this.runtime(graph),
      clockGameMs,
      hour: this.options.calendar.hour(),
      sameMap: activeAuthorityMap(this.options.map) === entity.map,
      nearestDistance: player.map === entity.map ? distance(entity, player) : null,
      regionPolicy: 'server-loaded-region-v1',
    }
  }
  host(graph: StagedOriginalNpcCopy, draft: ScriptTransactionDraft): OriginalNpcAiHost {
    const entity = this.lineage(graph)
    this.pristine(graph)
    const component = {
        base: entity.base,
        npc: entity.npc,
        critter: entity.critter,
        visual: entity.visual,
        spell: entity.spell,
      },
      physical = this.capturePhysical(entity)
    const witnesses = new Map<AuthorityEntity, PhysicalFingerprint>(),
      targetInputs = new Map<AuthorityEntity, string>(),
      permissions: (() => boolean)[] = [],
      ammoReviews: (() => boolean)[] = [],
      activityReviews: (() => void)[] = [],
      finalAiReviews: (() => void)[] = []
    const registry = this.options.map.entityManager.entities,
      initialRegistrySize = registry.size
    const map = this.options.map
    let worldCensusCaptured = false
    let registryKeys: string[] = [],
      registryValues: AuthorityEntity[] = []
    let baselineTargets: AuthorityEntity[] = [],
      baselinePhysical: PhysicalFingerprint[] = []
    const ensureWorldCensus = () => {
      if (worldCensusCaptured) return
      worldCensusCaptured = true
      registryKeys = []
      registryValues = []
      baselineTargets = []
      baselinePhysical = []
      for (const [id, target] of registry) {
        registryKeys.push(id)
        registryValues.push(target as unknown as AuthorityEntity)
        if (
          target.map === map &&
          (target.critter || target.item || target.base.type === 'Scenery' || target.base.type === 'Container')
        ) {
          baselineTargets.push(target as unknown as AuthorityEntity)
          baselinePhysical.push(
            this.capturePhysical(
              target as unknown as AuthorityEntity,
              (target as unknown as AuthorityEntity) !== entity,
            ),
          )
        }
      }
    }
    const relevant = () => {
      ensureWorldCensus()
      const out: AuthorityEntity[] = []
      for (const target of registry.values()) {
        if (
          target.map === map &&
          (target.critter || target.item || target.base.type === 'Scenery' || target.base.type === 'Container')
        ) {
          out.push(target as unknown as AuthorityEntity)
        }
      }
      return out
    }
    const playerPhysical = this.capturePhysical(this.options.player, true),
      activeMap = activeAuthorityMap(this.options.map),
      calendar = this.options.calendar.snapshot(),
      scriptClock = this.options.scripts.clockMs
    const inputs = () =>
      JSON.stringify([
        this.options.lifecycle(entity),
        this.options.hasNavigation(entity),
        this.options.hasFollowers(entity),
        this.options.critterFlags2(entity),
      ])
    let runtimeInputs = inputs(),
      expectedOff: readonly [AuthorityEntity, boolean][] | null = null,
      queriedPcReaction: number | null = null
    const heartbeatId = `${entity.sourcePath}#19`,
      scriptEngine = this.options.scripts.engine
    let provedHeartbeatUnbound = false,
      ownedProtection = false,
      hookInvoked = false,
      hookWasBound = false
    const reachedHooks = new Set<string>(),
      quietHooks = new Set<string>()
    const directPcReviews: (() => void)[] = [],
      finalPcReviews: (() => void)[] = []
    const directPcZero = (target: AuthorityEntity) => {
      const manager = this.options.map.entityManager,
        player = this.options.player,
        source = originalSocialActor(this.options.sourceCatalog, player.sourcePath)
      check(
        target === player &&
          target instanceof Entity &&
          manager instanceof Manager &&
          target.manager === manager &&
          target.id === '0' &&
          target.sourcePath === '16086.json' &&
          target.base.type === 'Pc' &&
          target.base.prototype === 16086 &&
          source.role === 'controlled-prototype' &&
          source.type === 'Pc' &&
          source.prototype === 16086 &&
          source.mapId === target.map.id &&
          originalSocialInt(source, 'NAME') === 6000 &&
          originalSocialInt(source, 'CRITTER_FLAGS') === 0,
        'peaceful-targets',
        'controlled PC zero-target source is unreviewed',
      )
      const lease = manager.captureEntityAllocation(target),
        base = target.base,
        canonical = manager.prototypes.get('16086'),
        prototypeBase = Reflect.get(base, '_prototype'),
        alias = target.prototype
      check(
        canonical instanceof Prototype &&
          canonical.manager === manager &&
          canonical.base.type === 'Pc' &&
          canonical.base.prototype === 16086 &&
          prototypeBase === canonical.base &&
          (alias === undefined || alias === canonical),
        'peaceful-targets',
        'controlled PC zero-target canonical prototype differs',
      )
      const current = () => {
        check(
          this.options.player === target &&
            this.options.map.entityManager === manager &&
            target.manager === manager &&
            lease.isCurrent() &&
            target.base === base &&
            target.prototype === alias &&
            manager.prototypes.get('16086') === canonical &&
            canonical.manager === manager &&
            canonical.base.type === 'Pc' &&
            canonical.base.prototype === 16086 &&
            Reflect.get(base, '_prototype') === prototypeBase &&
            prototypeBase === canonical.base &&
            base.type === 'Pc' &&
            base.prototype === 16086 &&
            player.id === '0' &&
            player.sourcePath === source.sourcePath &&
            player.map.id === source.mapId &&
            Reflect.get(base, 'nameIndex') === 6000 &&
            !flags(player.critter).length &&
            !flags(player.spell).length &&
            (npcFlags(entity) & 0x100) === 0,
          'peaceful-targets',
          'controlled PC zero-target source/current NAME, flags, party or identity changed',
        )
      }
      const review = () => {
        this.unprotectedPc(graph)
        check(
          !this.options.hasFollowers(player),
          'peaceful-targets',
          'controlled PC zero-target has an unreviewed party relation',
        )
        current()
      }
      review()
      // 4AB990 can return either value (including its recursive scan). These
      // branches converge only when its possibly unreached WillKos22 is absent.
      scriptEngine.requireUnboundAttachment(draft, `${entity.sourcePath}#22`)
      quietHooks.add(`${entity.sourcePath}#22`)
      directPcReviews.push(review)
      finalPcReviews.push(current)
    }
    const seal = () => {
      expectedOff = relevant()
        .filter(target => target === this.options.player || distance(entity, target) <= 10)
        .map(
          target =>
            [target, draft.objectIsOff(target === this.options.player ? target.id : target.sourcePath)] as const,
        )
    }
    const facts = (target: AuthorityEntity) =>
      JSON.stringify([
        this.options.lifecycle(target),
        this.options.hasNavigation(target),
        this.options.hasFollowers(target),
        target.npc ? this.options.critterFlags2(target) : null,
      ])
    const witness = (target: AuthorityEntity) => {
      if (!witnesses.has(target)) witnesses.set(target, this.capturePhysical(target, true))
      if (target.critter && !targetInputs.has(target)) targetInputs.set(target, facts(target))
    }
    witness(this.options.player)
    const noNavigation = () => {
      const state = stateOf(entity),
        npc = entity.npc as unknown as { waypoints: { count: number }; currentWaypoint: unknown; aiData: number }
      check(
        npc.aiData === 4 &&
          npc.waypoints.count === 0 &&
          npc.currentWaypoint === null &&
          !flags(entity.spell).length &&
          !this.options.hasNavigation(entity) &&
          !state.state.length &&
          !state.path &&
          !state.actions &&
          !state.timestamps,
        'animation-goals',
        'native interrupt/goal queue is not empty',
      )
    }
    const hook = (point: number, targetId: string | null) => {
      const id = `${entity.sourcePath}#${point}`
      reachedHooks.add(id)
      const binding = draft.attachmentBinding(id)
      hookWasBound ||= !!binding || !!scriptEngine.binding(id)?.scriptId
      let result = true
      if (binding) {
        // Sticky even if this invocation removes its own binding or stages an
        // equal final value: Gold/social/presentation effects still count.
        hookInvoked = true
        result = draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: binding.id,
          attachmentPoint: point,
          attacheeId: entity.sourcePath,
          triggererId: targetId,
          playerId: this.options.player.id,
        })
      }
      hookWasBound ||= !!draft.attachmentBinding(id) || !!scriptEngine.binding(id)?.scriptId
      return result
    }
    const available = (target: AuthorityEntity) =>
      !target.base.flags.hasAny(['Destroyed', 'Inventory']) && !draft.objectIsOff(target.sourcePath)
    return {
      assertCurrent: () => {
        this.lineage(graph)
        // New activity/resource providers run before the existing whole-world
        // census, so their changes to any queried or excluded actor are fenced.
        for (const review of activityReviews) review()
        for (const review of directPcReviews) review()
        if (ownedProtection) this.unprotectedPc(graph)
        if (provedHeartbeatUnbound)
          check(
            !this.options.scripts.engine.binding(heartbeatId)?.scriptId,
            'heartbeat-unbound',
            'proved absent Heartbeat19 binding changed',
          )
        if (worldCensusCaptured) {
          check(
            this.options.map.entityManager.entities === registry && registry.size === registryKeys.length,
            'current-world',
            'entity registry/order changed',
          )
          let rIdx = 0,
            bIdx = 0
          for (const [id, rawTarget] of registry) {
            const target = rawTarget as unknown as AuthorityEntity
            check(
              registryKeys[rIdx] === id && registryValues[rIdx] === target,
              'current-world',
              'entity registry/order changed',
            )
            rIdx++
            if (
              target.map === map &&
              (target.critter || target.item || target.base.type === 'Scenery' || target.base.type === 'Container')
            ) {
              check(
                bIdx < baselineTargets.length &&
                  baselineTargets[bIdx] === target &&
                  this.matchesPhysical(target, target !== entity, baselinePhysical[bIdx]!),
                'current-world',
                'negative/positive query census changed',
              )
              bIdx++
            }
          }
          check(bIdx === baselineTargets.length, 'current-world', 'negative/positive query census changed')
        } else {
          check(
            this.options.map.entityManager.entities === registry && registry.size === initialRegistrySize,
            'current-world',
            'entity registry/order changed',
          )
        }
        check(
          this.matchesPhysical(this.options.player, true, playerPhysical) &&
            activeAuthorityMap(this.options.map) === activeMap &&
            same(this.options.calendar.snapshot(), calendar) &&
            this.options.scripts.clockMs === scriptClock &&
            inputs() === runtimeInputs,
          'current-context',
          'PC/map/calendar/lifecycle/navigation/follower/flags2 inputs changed',
        )
        if (queriedPcReaction !== null)
          check(
            this.options.pcReaction(graph) === queriedPcReaction,
            'current-context',
            'queried PC derived reaction changed',
          )
        if (expectedOff)
          for (const [target, off] of expectedOff)
            check(
              (target.scriptOff ?? target.base.flags.has('Off')) === off,
              'current-world',
              'queried staged Off state changed',
            )
        check(
          entity.base === component.base &&
            entity.npc === component.npc &&
            entity.critter === component.critter &&
            entity.visual === component.visual &&
            entity.spell === component.spell &&
            this.matchesPhysical(entity, false, physical),
          'current-source',
          'NPC physical/component state changed',
        )
        for (const [target, before] of targetInputs)
          check(
            facts(target) === before,
            'current-world',
            'queried target lifecycle/navigation/party/flags2 inputs changed',
          )
        for (const permission of permissions)
          check(permission(), 'check-wield', 'selected source item permission fields changed')
        for (const [target, before] of witnesses)
          check(
            this.options.map.entityManager.entities.get(target.id) === target &&
              this.matchesPhysical(target, true, before),
            'current-world',
            'queried world object changed',
          )
        // A later target/provider review may invalidate an earlier AI receipt.
        // Recheck every captured owner/brain after all callback-bearing work.
        for (const review of finalAiReviews) review()
        for (const review of finalPcReviews) review()
        if (quietHooks.size) {
          check(this.options.scripts.engine === scriptEngine, 'quiet-physical', 'proved quiet hook engine changed')
          for (const id of quietHooks)
            check(!scriptEngine.binding(id)?.scriptId, 'quiet-physical', 'proved absent reached hook binding changed')
        }
        for (const close of ammoReviews) close()
      },
      assertFarIdle: noNavigation,
      heartbeat: () => {
        ensureWorldCensus()
        return hook(19, entity.sourcePath)
      },
      heartbeatUnbound: () => {
        // A pending removal of a live hook cannot prove purity: that earlier
        // hook may already have enlisted Gold/social/item effects. Read the
        // candidate while the draft is live, then guard the live absence in
        // assertCurrent before/after commit without retaining its capability.
        const unbound =
          draft.attachmentBinding(heartbeatId) === null && !this.options.scripts.engine.binding(heartbeatId)?.scriptId
        provedHeartbeatUnbound ||= unbound
        return unbound
      },
      quietPhysical: () => {
        // Successful physical delegates below only prove unchanged branches.
        // Keep every RNG draw and social flag finalizer; the proof only avoids
        // invalidating public views for private RNG/deadline/count progress.
        if (hookInvoked || hookWasBound) return false
        check(this.options.scripts.engine === scriptEngine, 'quiet-physical', 'quiet hook engine changed')
        for (const id of reachedHooks)
          if (draft.attachmentBinding(id) !== null || scriptEngine.binding(id)?.scriptId) return false
        for (const id of reachedHooks) quietHooks.add(id)
        return true
      },
      readRuntime: () => {
        const result = this.runtime(graph, draft)
        runtimeInputs = inputs()
        return result
      },
      assertCheckWieldUnchanged: () => {
        const held = this.options.ownership.ownedEntries(entity.sourcePath, draft)
        if (this.options.copiedInventory) this.options.copiedInventory(graph, draft)
        const construction = readOriginalNpcCopyGraphConstructionSource(graph),
          count = construction.children.length
        check(
          (this.options.copiedInventory ? held.length >= count && held.length <= count + 1 : held.length === count) &&
            graph.children.length === count,
          'check-wield',
          'native selected inventory changed',
        )
        for (const [index, child] of graph.children.entries()) {
          const view = this.options.ownership.itemView(child.sourcePath, draft),
            raw = construction.children[index]!.raw.Item as Record<string, unknown>
          check(
            view &&
              held[index]?.id === child.sourcePath &&
              held[index]?.slot === index &&
              view.parent === entity.sourcePath &&
              view.invLocation === raw.invLocation &&
              !view.destroyed &&
              !this.options.ownership.isDestroyed(child.sourcePath, draft),
            'check-wield',
            'selected worn/held item changed',
          )
          const expected = structuredClone(construction.children[index]!.raw)
          ;(expected.Base as { flags: string[] }).flags = [
            ...new Set([...(expected.Base as { flags: string[] }).flags, 'Dynamic']),
          ]
          ;(expected.Item as { parent: string }).parent = entity.sourcePath
          const sourceItem = expected.Item as { flags: string[] }
          check(
            same(
              this.options.ownership.itemFlagsForIdentity(child as unknown as import('./AuthorityTypes').ItemEntity),
              sourceItem.flags,
            ),
            'check-wield',
            'item identification source differs',
          )
          // Only the central ownership ledger can authorize the Identified
          // projection. Every other source field remains byte/profile checked.
          sourceItem.flags = [...(child as unknown as import('./AuthorityTypes').ItemEntity).item.flags]
          check(
            this.options.ownership.itemInventoryLocationForIdentity(
              child as unknown as import('./AuthorityTypes').ItemEntity,
            ) === raw.invLocation,
            'check-wield',
            'item grid source differs',
          )
          if (expected.Ammo)
            this.ammoExpected(
              child as unknown as AuthorityEntity,
              expected,
              construction.children[index]!.sourceId,
              ammoReviews,
            )
          check(
            matchesOriginalGeneratorDocument(child as unknown as AuthorityEntity, expected),
            'check-wield',
            'item permission/magic/broken/spell/wearable state differs from reviewed selected item',
          )
          permissions.push(() => matchesOriginalGeneratorDocument(child as unknown as AuthorityEntity, expected))
          witness(child as unknown as AuthorityEntity)
        }
        const armor = construction.children.findIndex(row => (row.raw.Base as { type: string }).type === 'Armor'),
          weapon = construction.children.findIndex(row => (row.raw.Base as { type: string }).type === 'Weapon'),
          expectedNpc = structuredClone(construction.npc.raw)
        this.ammoExpected(entity, expectedNpc, construction.npc.sourceId, ammoReviews)
        check(
          armor >= 0 &&
            weapon >= 0 &&
            graph.children[armor]!.base.prototype === 8159 &&
            graph.children[weapon]!.base.prototype === 6117 &&
            entity.critter?.arrowsId === (expectedNpc.Critter as { arrowsId?: string | null }).arrowsId &&
            entity.visual?.getCurrent().rawId ===
              (construction.npc.raw.Visual as { classes: { current: { rawId: number } } }).classes.current.rawId,
          'check-wield',
          'reviewed armor/bow/cache/ART selection changed',
        )
        const cachedId = entity.critter?.arrowsId
        if (cachedId !== null && cachedId !== undefined) {
          const itemView = (require('./InventoryOwnership') as typeof import('./InventoryOwnership')).default.prototype
              .itemView,
            view = Reflect.apply(itemView, this.options.ownership, [cachedId, draft]) as ReturnType<
              InventoryOwnership['itemView']
            >,
            cached = view?.entity,
            source = this.options.content.copySource.children.find(row => row.sourceId === cachedId)
          check(
            cached?.base.type === 'Ammo' &&
              cached.base.prototype === 7058 &&
              (cached.ammo as unknown as { type: number }).type === 0,
            'check-wield',
            'external original cached Ammo identity/type changed',
          )
          if (this.#ammunition) {
            const methods = nativeAmmoProjectionMethods(),
              token = Reflect.apply(methods.capture, this.#ammunition, [cached])
            check(token, 'ammo', 'cached Ammo has no genuine owner enrollment')
            const read = () =>
                Reflect.apply(methods.read, this.#ammunition!, [token!, cached]) as AuthorityAmmoSourceReading,
              facts = read()
            check(
              facts.source?.type === 0 &&
                facts.source.prototypeId === 7058 &&
                facts.quantity === cached.ammo?.quantity &&
                Reflect.apply(methods.quantity, this.#ammunition, [cachedId]) === facts.quantity,
              'ammo',
              'cached Ammo quantity changed without its actual owner',
            )
            ammoReviews.push(() => {
              const current = read()
              check(
                Reflect.apply(methods.quantity, this.#ammunition!, [cachedId]) === current.quantity,
                'ammo',
                'cached Ammo Reference lease changed',
              )
              return true
            })
          } else
            check(
              source?.raw.Ammo && cached.ammo?.quantity === (source.raw.Ammo as { quantity: number }).quantity,
              'check-wield',
              'external original cached Ammo lacks immutable Source quantity',
            )
          witness(cached)
        }
        noNavigation()
      },
      assertHealthyNoFollowers: () => {
        const critter = entity.critter as unknown as {
            fatigue: { points: number; adjustment: number; damage: number }
            stats: { poisonLevel: number }
          },
          source = this.options.content.effectiveFields[this.options.content.copySource.npc.sourceId]!
        check(
          entity.base.health?.points === source.HP_PTS &&
            entity.base.health.adjustment === source.HP_ADJ &&
            entity.base.health.damage === 0 &&
            critter.fatigue.damage === source.CRITTER_FATIGUE_DAMAGE &&
            critter.stats.poisonLevel === 0 &&
            !this.options.hasFollowers(entity) &&
            !flags(entity.critter).length,
          'healthy-no-followers',
          'health, poison, danger or follower state requires native healing/fleeing',
        )
      },
      assertPeacefulTargets: () => {
        noNavigation()
        const radius = Math.max(1, Math.min(10, this.profile.stats[5]!))
        const targets = authorityEntities(this.options.map).filter(
          target =>
            target !== entity &&
            target.map === entity.map &&
            ['Pc', 'Npc'].includes(target.base.type) &&
            distance(entity, target) <= radius &&
            available(target),
        )
        check(targets.length <= 50, 'peaceful-targets', 'native bounded target list may truncate')
        for (const target of targets) {
          witness(target)
          const targetLife = this.options.lifecycle(target),
            alignment = (target.critter as unknown as { stats: { alignment: number } }).stats.alignment
          // Split the existing short-circuit predicate without another
          // provider/getter on an admitted path. Failure details come from
          // this query's already captured physical witness and local values.
          const directPcException =
            target === this.options.player &&
            target.base.prototype === 16086 &&
            (targetLife.dead || targetLife.unconscious)
          if (directPcException) directPcZero(target)
          let failed: string | null = null,
            reachedSpellFlags: readonly string[] | null = null
          if (targetLife.dead && !directPcException) failed = 'dead=true'
          else if (targetLife.unconscious && !directPcException) failed = 'unconscious=true'
          else if (!integer(alignment)) failed = 'alignment-is-not-integer'
          else if (!(Math.abs(this.profile.stats[19]! - alignment) < 2001)) failed = 'alignment-threshold'
          else if ((reachedSpellFlags = flags(target.spell)).length) failed = 'spell-flags-present'
          if (failed) {
            const captured = witnesses.get(target)!,
              detail = {
                targetId: String(captured.id).slice(0, 128),
                sourcePath: String(captured.sourcePath).slice(0, 512),
                type: captured.type,
                distance: Math.max(Math.abs(physical.locX - captured.locX), Math.abs(physical.locY - captured.locY)),
                hostLifecycle: {
                  dead: targetLife.dead,
                  unconscious: targetLife.unconscious,
                  dialogue: targetLife.dialogue,
                  busy: targetLife.busy,
                  turnBased: targetLife.turnBased,
                },
                capturedCombatLife: captured.combatLife,
                canonicalHpFt: 'not-captured',
                rawHealthSeed: captured.hasHealth ? [captured.hpPts, captured.hpAdj, captured.hpDmg] : null,
                rawFatigueSeed: captured.hasFatigue ? [captured.ftPts, captured.ftAdj, captured.ftDmg] : null,
                alignment: typeof alignment === 'number' && Number.isFinite(alignment) ? alignment : typeof alignment,
                observerAlignment: this.profile.stats[19],
                spellFlags: (reachedSpellFlags ?? captured.spellFlags ?? [])
                  .slice(0, 8)
                  .map((flag: string) => flag.slice(0, 64)),
                spellFlagsSource: reachedSpellFlags ? 'condition' : 'physical-witness',
              }
            unsupported(
              'peaceful-targets',
              `target life/effects/alignment needs native processing; failed=${failed}; ${JSON.stringify(detail).slice(0, 1800)}`,
            )
          }
          // Same-draft WillKos22 is on the observing NPC, with target as triggerer.
          if (!hook(22, target === this.options.player ? target.id : target.sourcePath)) continue
          if (target === this.options.player) {
            const reaction = this.options.pcReaction(graph, draft)
            check(
              !flags(target.critter).length && integer(reaction) && reaction > 0,
              'peaceful-targets',
              'PC concealment/hostility/reaction requires native target processing',
            )
            queriedPcReaction = reaction
            // NoKOS, positive reaction and alignment prove4AE120 returns0
            // for this non-decoy PC regardless4AB990's result.45EDE0 is0
            // for flags0;4AE450 propagates only NPC focus, so alive/dead PC
            // both returnNULL. Ranking45D800 is not an exclusion predicate.
          } else {
            const source = originalSocialActor(this.options.sourceCatalog, target.sourcePath),
              view = originalSocialActorView(this.options.sourceCatalog, target.sourcePath),
              life = this.options.lifecycle(target),
              state = stateOf(target)
            const owned = this.ownedTargetActivity(target, draft)
            if (owned) {
              this.unprotectedPc(graph)
              ownedProtection = true
              activityReviews.push(owned.review)
              finalAiReviews.push(owned.finalAi)
            }
            check(
              source.type === 'Npc' &&
                source.prototype === 17102 &&
                target.base.prototype === source.prototype &&
                target.map.id === source.mapId &&
                !state.state.length &&
                !state.path &&
                !state.actions &&
                !state.timestamps &&
                (owned || target.base.health?.damage === originalSocialInt(source, 'HP_DAMAGE')) &&
                this.options.critterFlags2(target) === originalSocialInt(source, 'CRITTER_FLAGS2') &&
                !['leaderId', 'leader', 'combatFocusId', 'combatFocus', 'hostility', 'shitList'].some(key =>
                  Reflect.has(target.npc!, key),
                ) &&
                originalSocialInt(source, 'NPC_FLAGS') === 2 &&
                originalSocialInt(source, 'SPELL_FLAGS') === 0 &&
                !flags(target.spell).length &&
                !target.base.flags.hasAny(['Stoned', 'DontDraw', 'Invulnerable']) &&
                'hostility' in view &&
                view.hostility === null &&
                'leaderId' in view &&
                view.leaderId === null &&
                !flags(target.critter).length &&
                same(flags(target.npc), ['WaypointsDay']) &&
                !life.dead &&
                !life.unconscious &&
                (owned || !this.options.hasNavigation(target)) &&
                !this.options.hasFollowers(target),
              'peaceful-targets',
              'unreviewed nearby native NPC target/fighting state',
            )
            // Observer faction0/class4 and both distinct/no-party pairs prove
            // 4AE3A0 zero for observer->PC and observer->candidateNPC. Thus the
            // 4AB990 focus-eligibility false branch and true mode1/2/3 branch
            // both reach4AE450; candidateHP>0 returns NULL before focus reads.
            // Dead/unconscious NPC candidates still require native processing.
          }
        }
      },
      assertStandpoint: () => {
        ensureWorldCensus()
        const hour = this.options.calendar.hour(),
          npc = entity.npc as unknown as {
            standpointDay: { x: number; y: number }
            standpointNight: { x: number; y: number }
          },
          standpoint = hour >= 6 && hour < 18 ? npc.standpointDay : npc.standpointNight
        check(
          same(at(entity), [standpoint.x, standpoint.y]),
          'standpoint',
          'standpoint movement requires native path goal',
        )
      },
      assertNoBed: () => {
        ensureWorldCensus()
        const scenery = authorityEntities(this.options.map).filter(
          target =>
            target.map === entity.map &&
            target.base.type === 'Scenery' &&
            same(at(target), at(entity)) &&
            available(target),
        )
        check(!scenery.length, 'standpoint-bed', 'same-tile scenery ART bed subtype needs reviewed native lookup')
      },
      assertNoAutoAnimates: () => {
        ensureWorldCensus()
        check(
          this.options.critterFlags2(entity) === 0,
          'auto-animates',
          'native CRITTER_FLAGS2 AutoAnimates branch is not reviewed',
        )
      },
      assertNoOverlap: () => {
        ensureWorldCensus()
        check(
          !authorityEntities(this.options.map).some(
            target =>
              target !== entity &&
              target.map === entity.map &&
              target.critter &&
              same(at(target), at(entity)) &&
              available(target),
          ),
          'tile-overlap',
          'native PleaseMove goal would be needed',
        )
      },
      assertNoPickup: () => {
        ensureWorldCensus()
        noNavigation()
        const radius = Math.max(1, Math.min(10, this.profile.stats[5]! - 5)),
          nearby = authorityEntities(this.options.map).filter(
            target =>
              target !== entity && target.map === entity.map && distance(entity, target) <= radius && available(target),
          )
        check(
          !nearby.some(target => target.item || (target.base.type === 'Container' && target.base.prototype === 3043)),
          'pickup-scan',
          'native ground-item/basic3023 fallback may create Pickup goal',
        )
      },
      random: (min, max) => draft.random(min, max),
      prepareNpcFlags: (before, after) => {
        seal()
        this.options.stageNpcFlags(graph, before, after, draft)
        // Social finalization enlists the sole reversible physical flag writer.
        // This kernel's participant owns only its callback schedule.
        return { apply() {}, rollback() {} }
      },
    }
  }
  private pristine(graph: StagedOriginalNpcCopy): void {
    const entity = this.entity(graph),
      construction = readOriginalNpcCopyGraphConstructionSource(graph),
      expected = structuredClone(construction.npc.raw),
      base = expected.Base as { flags: string[]; location: [number, number] },
      npc = expected.Npc as { flags: string[]; standpointDay: [number, number]; standpointNight: [number, number] },
      critter = expected.Critter as {
        inventory: { id: string; slot: number }[]
        inventoryIndex: number
        goldId: string | null
      }
    base.flags = [
      ...new Set([
        ...base.flags.filter(flag => !['Off', 'Invulnerable', 'Wading'].includes(flag)),
        'Dynamic',
        ...(this.options.content.birthTileWading ? ['Wading'] : []),
      ]),
    ]
    npc.flags = flags(entity.npc)
    npcFlags(entity)
    npc.standpointDay = [...base.location]
    npc.standpointNight = [...base.location]
    critter.inventory = graph.children.map((child, slot) => ({ id: child.sourcePath, slot }))
    critter.inventoryIndex = graph.children.length
    const closeAmmo = this.ammoExpected(entity, expected, construction.npc.sourceId)
    try {
      if (this.options.copiedInventory) {
        const inventory = this.options.copiedInventory(graph)
        critter.inventory = inventory.inventory.map(row => ({ ...row }))
        critter.inventoryIndex = inventory.inventory.length
        critter.goldId = inventory.goldId
      }
      check(
        matchesOriginalGeneratorDocument(entity, expected),
        'source-profile',
        'copied race/gender/stats/pose/effects/cache/standpoint/component aliases no longer match reviewed source',
      )
    } catch (error) {
      try {
        closeAmmo?.()
      } catch (closeError) {
        throw new AggregateError([error, closeError], 'Original NPC AI Source and Ammo close failed', { cause: error })
      }
      throw error
    }
    closeAmmo?.()
  }
  private capturePhysical(entity: AuthorityEntity, includeNpcFlags = false): PhysicalFingerprint {
    const base = entity.base,
      loc = base.location,
      offset = base.offset,
      health = base.health
    const raw = entity as unknown as {
      state?: object
      critter?: {
        movementPath?: { waypoints: unknown[] }
        aiState?: { actions: Map<unknown, unknown>; timestamps: Map<unknown, unknown> }
        stats?: Record<string, number>
        fatigue?: { points: number; adjustment: number; damage: number }
      }
    }
    const rawState = raw.state
    const stateKeys = rawState ? Object.keys(rawState) : null
    const name = Reflect.get(base, 'nameIndex')
    const nameVal = typeof name === 'number' && Number.isFinite(name) ? name : typeof name
    const critter = raw.critter
    const fatigue = critter?.fatigue
    const npc = entity.npc as unknown as
      | {
          standpointDay?: { x: number; y: number }
          standpointNight?: { x: number; y: number }
          waypoints?: { toPlainObject(): unknown }
          currentWaypoint?: unknown
          aiData?: number
          faction?: unknown
          socialClass?: unknown
          origin?: unknown
        }
      | undefined
    let npcHasMask = 0
    if (npc)
      for (let i = 0; i < npcHasKeys.length; i++) if (Reflect.has(entity.npc!, npcHasKeys[i]!)) npcHasMask |= 1 << i
    return {
      id: entity.id,
      sourcePath: entity.sourcePath,
      mapId: entity.map.id,
      locX: loc.x,
      locY: loc.y,
      prototype: base.prototype,
      type: base.type,
      baseFlags: captureFlags(base),
      hasOffset: !!offset,
      offX: offset ? offset.x : 0,
      offY: offset ? offset.y : 0,
      hasHealth: !!health,
      hpPts: health ? health.points : 0,
      hpAdj: health ? health.adjustment : 0,
      hpDmg: health ? health.damage : 0,
      visualRawId: entity.visual?.getCurrent()?.rawId,
      combatLife: entity.combatLife,
      stateKeys: stateKeys && stateKeys.length ? stateKeys : null,
      pathLen: critter?.movementPath?.waypoints?.length ?? 0,
      actionsSize: critter?.aiState?.actions?.size ?? 0,
      timestampsSize: critter?.aiState?.timestamps?.size ?? 0,
      nameVal,
      spellFlags: entity.spell ? captureFlags(entity.spell) : null,
      hasItem: !!entity.item,
      itemParent: entity.item?.parent,
      itemInvLocation: entity.item?.invLocation,
      itemFlags: entity.item ? captureFlags(entity.item) : null,
      ammoQuantity: entity.ammo?.quantity,
      hasCritter: !!entity.critter,
      critterFlags: entity.critter ? captureFlags(entity.critter) : null,
      hasFatigue: !!fatigue,
      ftPts: fatigue ? fatigue.points : 0,
      ftAdj: fatigue ? fatigue.adjustment : 0,
      ftDmg: fatigue ? fatigue.damage : 0,
      critterIds: entity.critter
        ? [
            entity.critter.goldId,
            entity.critter.arrowsId,
            entity.critter.bulletsId,
            entity.critter.powerCellsId,
            entity.critter.fuelId,
          ]
        : null,
      critterStats: critter?.stats ? critterStatKeys.map(key => critter.stats![key]) : null,
      hasNpc: !!npc,
      includeNpcFlags,
      npcFlags: npc && includeNpcFlags ? captureFlags(entity.npc) : null,
      npcHasMask,
      aiData: npc?.aiData,
      faction: npc?.faction,
      socialClass: npc?.socialClass,
      origin: npc?.origin,
      hasDay: !!npc?.standpointDay,
      dayX: npc?.standpointDay ? npc.standpointDay.x : 0,
      dayY: npc?.standpointDay ? npc.standpointDay.y : 0,
      hasNight: !!npc?.standpointNight,
      nightX: npc?.standpointNight ? npc.standpointNight.x : 0,
      nightY: npc?.standpointNight ? npc.standpointNight.y : 0,
      waypointsJson: npc?.waypoints ? JSON.stringify(npc.waypoints.toPlainObject()) : undefined,
      currentWaypoint: npc?.currentWaypoint,
    }
  }
  private matchesPhysical(entity: AuthorityEntity, includeNpcFlags: boolean, expected: PhysicalFingerprint): boolean {
    const base = entity.base,
      loc = base.location
    if (
      entity.id !== expected.id ||
      entity.sourcePath !== expected.sourcePath ||
      entity.map.id !== expected.mapId ||
      loc.x !== expected.locX ||
      loc.y !== expected.locY ||
      base.prototype !== expected.prototype ||
      base.type !== expected.type ||
      !matchesFlags(base, expected.baseFlags)
    )
      return false
    const offset = base.offset
    if (!!offset !== expected.hasOffset || (offset && (offset.x !== expected.offX || offset.y !== expected.offY)))
      return false
    const health = base.health
    if (
      !!health !== expected.hasHealth ||
      (health &&
        (health.points !== expected.hpPts || health.adjustment !== expected.hpAdj || health.damage !== expected.hpDmg))
    )
      return false
    if (entity.visual?.getCurrent()?.rawId !== expected.visualRawId || entity.combatLife !== expected.combatLife)
      return false
    const name = Reflect.get(base, 'nameIndex')
    if ((typeof name === 'number' && Number.isFinite(name) ? name : typeof name) !== expected.nameVal) return false
    const raw = entity as unknown as {
      state?: object
      critter?: {
        movementPath?: { waypoints: unknown[] }
        aiState?: { actions: Map<unknown, unknown>; timestamps: Map<unknown, unknown> }
        stats?: Record<string, number>
        fatigue?: { points: number; adjustment: number; damage: number }
      }
    }
    const rawState = raw.state
    if (expected.stateKeys === null) {
      if (rawState && Object.keys(rawState).length !== 0) return false
    } else {
      if (!rawState) return false
      const keys = Object.keys(rawState)
      if (keys.length !== expected.stateKeys.length) return false
      for (let i = 0; i < keys.length; i++) if (keys[i] !== expected.stateKeys[i]) return false
    }
    const critter = raw.critter
    if (
      (critter?.movementPath?.waypoints?.length ?? 0) !== expected.pathLen ||
      (critter?.aiState?.actions?.size ?? 0) !== expected.actionsSize ||
      (critter?.aiState?.timestamps?.size ?? 0) !== expected.timestampsSize
    )
      return false
    if (!matchesFlags(entity.spell, expected.spellFlags)) return false
    if (!!entity.item !== expected.hasItem) return false
    if (
      entity.item &&
      (entity.item.parent !== expected.itemParent ||
        entity.item.invLocation !== expected.itemInvLocation ||
        !matchesFlags(entity.item, expected.itemFlags))
    )
      return false
    if (entity.ammo?.quantity !== expected.ammoQuantity) return false
    if (!!entity.critter !== expected.hasCritter) return false
    if (entity.critter) {
      if (!matchesFlags(entity.critter, expected.critterFlags)) return false
      const fatigue = critter?.fatigue
      if (
        !!fatigue !== expected.hasFatigue ||
        (fatigue &&
          (fatigue.points !== expected.ftPts ||
            fatigue.adjustment !== expected.ftAdj ||
            fatigue.damage !== expected.ftDmg))
      )
        return false
      const ids = expected.critterIds!
      if (
        entity.critter.goldId !== ids[0] ||
        entity.critter.arrowsId !== ids[1] ||
        entity.critter.bulletsId !== ids[2] ||
        entity.critter.powerCellsId !== ids[3] ||
        entity.critter.fuelId !== ids[4]
      )
        return false
      const stats = critter?.stats
      if (!!stats !== (expected.critterStats !== null)) return false
      if (stats) {
        const expStats = expected.critterStats!
        for (let i = 0; i < critterStatKeys.length; i++) if (stats[critterStatKeys[i]!] !== expStats[i]) return false
      }
    }
    const npc = entity.npc as unknown as
      | {
          standpointDay?: { x: number; y: number }
          standpointNight?: { x: number; y: number }
          waypoints?: { toPlainObject(): unknown }
          currentWaypoint?: unknown
          aiData?: number
          faction?: unknown
          socialClass?: unknown
          origin?: unknown
        }
      | undefined
    if (!!npc !== expected.hasNpc) return false
    if (npc) {
      if (includeNpcFlags && !matchesFlags(entity.npc, expected.npcFlags)) return false
      let npcHasMask = 0
      for (let i = 0; i < npcHasKeys.length; i++) if (Reflect.has(entity.npc!, npcHasKeys[i]!)) npcHasMask |= 1 << i
      if (
        npcHasMask !== expected.npcHasMask ||
        npc.aiData !== expected.aiData ||
        npc.faction !== expected.faction ||
        npc.socialClass !== expected.socialClass ||
        npc.origin !== expected.origin ||
        npc.currentWaypoint !== expected.currentWaypoint
      )
        return false
      if (
        !!npc.standpointDay !== expected.hasDay ||
        (npc.standpointDay && (npc.standpointDay.x !== expected.dayX || npc.standpointDay.y !== expected.dayY))
      )
        return false
      if (
        !!npc.standpointNight !== expected.hasNight ||
        (npc.standpointNight &&
          (npc.standpointNight.x !== expected.nightX || npc.standpointNight.y !== expected.nightY))
      )
        return false
      const wp = npc.waypoints ? JSON.stringify(npc.waypoints.toPlainObject()) : undefined
      if (wp !== expected.waypointsJson) return false
    }
    return true
  }
}
