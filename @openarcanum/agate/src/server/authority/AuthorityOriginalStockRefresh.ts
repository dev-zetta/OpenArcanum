// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import type { ScriptHostEvent, ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { ScriptSnapshot } from '../../shared/scripting/ScriptEngine'
import { originalCritterIsDead, originalNpcHasSurrendered } from '../../shared/scripting/OriginalCritterConditions'
import { OriginalStockRefreshDue, type OriginalStockDueHost } from '../trade/OriginalStockRefresh'
import { originalStockFixedVicinityBounds, originalStockTileInVicinity } from '../trade/OriginalStockVicinity'
import {
  assertOriginalSocialCatalog,
  originalSocialInt,
  originalSocialReference,
  type OriginalSocialActor,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import { reviewOriginalGaylin } from '../dialogue/OriginalMerchantProfile'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import AuthorityOriginalStockGeneration from './AuthorityOriginalStockGeneration'
import AuthorityNpcBirths, { type OriginalNpcSourceMember } from './AuthorityNpcBirths'
import OriginalConversationState from './OriginalConversationState'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import InventoryOwnership from './InventoryOwnership'
import {
  assertOriginalMerchantInventoryContent,
  assertOriginalMerchantInventoryGenerator,
  assertOriginalMerchantInventoryWorld,
  type OriginalMerchantInventoryContent,
} from './OriginalMerchantInventoryContent'
import { matchesOriginalGeneratorDocument, type OriginalGeneratorsContent } from './OriginalGenerators'
import { authorityEntities, authorityMapId, sameAuthorityWorld } from './AuthorityWorldScope'
import { authorityInterestRegions } from './AuthorityInterestRegions'
import { position, type AuthorityEntity, type AuthorityMap, type Position } from './AuthorityTypes'

export interface AuthorityStockPose {
  readonly mapId: string
  readonly location: readonly [number, number]
}
export interface AuthorityOriginalStockRefreshOptions {
  readonly content: OriginalMerchantInventoryContent
  readonly socialCatalog: OriginalSocialCatalog
  readonly generatorContent: OriginalGeneratorsContent
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly ownership: InventoryOwnership
  readonly npcBirths: AuthorityNpcBirths
  readonly social: OriginalConversationState
  readonly host: OriginalMerchantInventoryHost
  readonly generation: AuthorityOriginalStockGeneration
  /** Exact stationary authority projection; reject staged placement instead of
   * falling back to a live pose. Client camera data cannot enter this boundary. */
  pose(entity: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityStockPose
  leaderId(id: string, draft: ScriptTransactionDraft): string | null
  pcLeaderId(id: string, draft: ScriptTransactionDraft): string | null
}
interface FixedNpc {
  readonly source: OriginalSocialActor
  readonly entity: AuthorityEntity
  readonly base: AuthorityEntity['base']
  readonly npc: AuthorityEntity['npc']
  readonly critter: AuthorityEntity['critter']
  readonly health: AuthorityEntity['base']['health']
  readonly flags: AuthorityEntity['base']['flags']
}
interface NpcState {
  readonly entity: AuthorityEntity
  readonly member: OriginalNpcSourceMember
  readonly pose: AuthorityStockPose
  readonly off: boolean
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original stock due adapter: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_STOCK_REFRESH',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('authority capability must complete synchronously')
  }
  return value
}
const integer = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= 0x7fffffff
const id = (value: unknown): value is string =>
  typeof value === 'string' && !!value && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value)
const flags = (entity: AuthorityEntity) => [...entity.base.flags].sort()

/** Saved native type22 orchestration for the exact captured source5 stock.
 * Source census and one private source copy make order unobservable only after
 * native fixed-window membership/substitute gates. Visibility is explicitly
 * the modern authoritative interest policy, never a retail item viewport. */
export default class AuthorityOriginalStockRefresh {
  readonly stockId: string
  private readonly stock: AuthorityEntity
  private readonly fixed: readonly FixedNpc[]
  private readonly sourceFlags: readonly string[]
  private readonly kernel: OriginalStockRefreshDue
  private readonly contexts = new WeakMap<ScriptTransactionDraft, Readonly<ScriptInvocation>>()
  private readonly enlisted = new WeakSet<ScriptTransactionDraft>()
  private readonly merchants = new WeakMap<ScriptTransactionDraft, Set<string>>()
  private readonly mapId: string
  assertBindings(
    ownership: InventoryOwnership,
    host: OriginalMerchantInventoryHost,
    social: OriginalConversationState,
    player: AuthorityEntity,
  ): void {
    check(
      ownership === this.options.ownership &&
        host === this.options.host &&
        social === this.options.social &&
        player === this.options.player,
      'stock due service bindings differ',
    )
    this.bindings()
  }
  constructor(private readonly options: AuthorityOriginalStockRefreshOptions) {
    assertOriginalMerchantInventoryContent(options.content)
    assertOriginalSocialCatalog(options.socialCatalog)
    assertOriginalMerchantInventoryGenerator(options.content, options.generatorContent)
    assertOriginalMerchantInventoryWorld(options.content, options.socialCatalog.registry)
    this.stockId = options.content.stockId
    const stock = options.ownership.owners.get(this.stockId)?.entity
    check(
      stock &&
        stock.map === options.map &&
        options.player === options.ownership.actor &&
        options.player.base.type === 'Pc',
      'exact stock/player/world binding required',
    )
    this.stock = stock
    const mapId = authorityMapId(options.map)
    check(mapId, 'source map identity required')
    this.mapId = mapId
    check(
      options.generatorContent.mapId === mapId &&
        options.content.sourceNpcId === options.generatorContent.copySource.npc.sourceId &&
        options.content.generatorIdentity === options.generatorContent.identity &&
        typeof options.pose === 'function' &&
        typeof options.leaderId === 'function' &&
        typeof options.pcLeaderId === 'function',
      'source and authority bindings differ',
    )
    const profile = reviewOriginalGaylin(options.socialCatalog, options.content.sourceNpcId)
    check(
      profile.substituteId === this.stockId && !options.generatorContent.birthTileWading,
      'source substitute/terrain profile differs',
    )
    this.sourceFlags = projectOriginalFlags('FLAGS', profile.copiedBaseFlags).slice().sort()
    const art = options.content.stockArt,
      sourceBase = options.content.stockRaw.Base as Record<string, unknown>
    check(
      isDeepStrictEqual((options.content.stockRaw.Container as Record<string, unknown>).flags, ['Locked']) &&
        art.scale === 100 &&
        art.blitFlags === 0 &&
        art.alpha === 255 &&
        art.color === 0xffffff &&
        art.originalFlags === 0 &&
        !art.flipped &&
        art.width > 0 &&
        art.height > 0 &&
        !(sourceBase.flags as string[]).some(flag =>
          ['Shrunk', 'Wading', 'Destroyed', 'Off', 'Inventory'].includes(flag),
        ),
      'stock requires exact unscaled unshrunk dry ART branch',
    )
    const sources = options.socialCatalog.actors.filter(actor => actor.type === 'Npc')
    const alphaAggregate = options.socialCatalog.sourceProfile === 'shrouded-hills-reference-1074-v1'
    check(
      sources.length === (alphaAggregate ? 73 : 72) &&
        sources.filter(actor => actor.mapId === mapId).length === (alphaAggregate ? 64 : 63) &&
        sources.every(actor => actor.role === 'source') &&
        sources.filter(actor => originalSocialReference(actor, 'NPC_SUBSTITUTE_INVENTORY') === this.stockId).length ===
          1 &&
        originalSocialReference(
          sources.find(actor => actor.sourcePath === options.content.sourceNpcId)!,
          'NPC_SUBSTITUTE_INVENTORY',
        ) === this.stockId,
      'complete source NPC census differs from the declared closure',
    )
    const entities = authorityEntities(options.map)
    this.fixed = Object.freeze(
      sources.map(source => {
        const rows = entities.filter(entity => entity.sourcePath === source.sourcePath),
          entity = rows[0]
        check(
          rows.length === 1 &&
            entity &&
            entity.base.type === 'Npc' &&
            entity.base.prototype === source.prototype &&
            entity.npc &&
            entity.critter &&
            entity.base.health,
          'fixed source NPC allocation absent or duplicated',
        )
        return Object.freeze({
          source,
          entity,
          base: entity.base,
          npc: entity.npc,
          critter: entity.critter,
          health: entity.base.health,
          flags: entity.base.flags,
        })
      }),
    )
    this.options = Object.freeze({ ...options })
    options = this.options
    const host: OriginalStockDueHost = {
      multiplayer: 'singleplayer',
      holderType: (holder, draft) => {
        this.assertCurrent(draft)
        return holder === this.stockId ? 'Container' : this.npc(holder, draft) ? 'Npc' : null
      },
      inventorySource: (holder, draft) => {
        this.assertCurrent(draft)
        if (holder === this.stockId) return 5
        this.requireNpc(holder, draft)
        return 0
      },
      containerFlags: holder => {
        check(holder === this.stockId, 'nonstock Container flags')
        return 1
      },
      isDead: (holder, draft) => {
        this.requireNpc(holder, draft)
        return false
      },
      pcAncestor: (holder, draft) => {
        this.requireNpc(holder, draft)
        return this.leader(holder, draft, true)
      },
      visibility: {
        profile: 'approved-interest-regions-v1',
        objectRectangle: (_holder, draft) => {
          const at = this.readPose(this.stock, draft),
            x = (at.location[0] - at.location[1]) * 40,
            y = (at.location[0] + at.location[1]) * 20
          return {
            x: x + art.offset[0] + 40 - art.hotspot[0],
            y: y + art.offset[1] + 20 - art.hotspot[1],
            width: art.width,
            height: art.height,
          }
        },
        interestRegions: (_holder, draft) => {
          const at = this.readPose(options.player, draft)
          return authorityInterestRegions(
            mapId,
            at.mapId === mapId && options.player.map === options.map
              ? [{ actorId: options.player.id, mapId, location: at.location }]
              : [],
          )
        },
      },
      nearbyNpcsOrdered: (_holder, draft) => {
        this.assertCurrent(draft)
        const at = this.readPose(this.stock, draft),
          bounds = originalStockFixedVicinityBounds(at.location, [options.map.width * 64, options.map.height * 64])
        // Only the permanently Off fixed seed refers to this stock. Other
        // source NPCs may refer to different merchant inventories.
        // At most one privately retained copy can match, so list order cannot
        // select a different first match within this admitted source partition.
        return authorityEntities(options.map)
          .filter(entity => entity.base.type === 'Npc' && !this.fixed.some(row => row.entity === entity))
          .flatMap(entity => {
            const state = this.requireNpc(entity.sourcePath, draft)
            return !state.off &&
              state.member.active &&
              state.pose.mapId === mapId &&
              entity.map === options.map &&
              originalStockTileInVicinity(state.pose.location, bounds)
              ? [entity.sourcePath]
              : []
          })
      },
      substituteInventory: (holder, draft) => {
        const state = this.requireNpc(holder, draft),
          stockPose = this.readPose(this.stock, draft)
        return state.off ||
          !state.member.active ||
          state.pose.mapId !== stockPose.mapId ||
          state.entity.map !== this.stock.map ||
          this.leader(holder, draft, false) !== null ||
          Math.max(
            Math.abs(state.pose.location[0] - stockPose.location[0]),
            Math.abs(state.pose.location[1] - stockPose.location[1]),
          ) > 20
          ? null
          : this.stockId
      },
    }
    this.kernel = new OriginalStockRefreshDue(host, (holder, draft) => {
      check(holder === this.stockId, 'only captured stock may generate')
      const invocation = this.contexts.get(draft)
      check(invocation, 'due generation has no exact caller draft')
      options.generation.generate(draft, invocation)
    })
    this.assertCurrent()
  }
  private bindings(): void {
    for (const [service, prototype, names] of [
      [this.options.ownership, InventoryOwnership.prototype, ['validateCurrent', 'ownedEntries']],
      [this.options.npcBirths, AuthorityNpcBirths.prototype, ['sourceMember', 'projection']],
      [
        this.options.social,
        OriginalConversationState.prototype,
        ['assertStockRefreshBindings', 'readFlags', 'leaderId', 'pcLeaderId'],
      ],
      [this.options.host, OriginalMerchantInventoryHost.prototype, ['reviewStockContainer', 'assertCopiedInventory']],
      [this.options.generation, AuthorityOriginalStockGeneration.prototype, ['assertBindings', 'generate']],
    ] as const)
      check(
        Object.getPrototypeOf(service) === prototype &&
          names.every(name => Reflect.get(service, name) === Reflect.get(prototype, name)),
        'bound real authority service was superseded',
      )
    this.options.generation.assertBindings(this.options.content, this.options.ownership)
    this.options.social.assertStockRefreshBindings(this.options.socialCatalog, this.options.map, this.options.player)
    check(this.options.host.reviewStockContainer(this.stock) === true, 'stock source allocation differs')
  }
  private readPose(entity: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityStockPose {
    const value = sync(this.options.pose(entity, draft))
    check(
      value &&
        id(value.mapId) &&
        Array.isArray(value.location) &&
        value.location.length === 2 &&
        value.location.every(integer) &&
        value.mapId === authorityMapId(entity.map) &&
        sameAuthorityWorld(this.options.map, entity.map),
      'invalid stationary authority pose',
    )
    return Object.freeze({
      mapId: value.mapId,
      location: Object.freeze([...value.location]) as readonly [number, number],
    })
  }
  private leader(holder: string, draft: ScriptTransactionDraft, recursive: boolean): string | null {
    const value = sync(recursive ? this.options.pcLeaderId(holder, draft) : this.options.leaderId(holder, draft))
    check(value === null || id(value), 'invalid pending party leader')
    return value
  }
  private npc(holder: string, draft?: ScriptTransactionDraft): NpcState | null {
    const entity = this.options.map.entityManager.entities.get(holder)
    if (!entity || this.fixed.some(row => row.entity === entity)) return null
    const member = this.options.npcBirths.sourceMember(entity)
    check(
      member &&
        member.role === 'npc' &&
        member.sourceId === this.options.content.sourceNpcId &&
        member.graph.npc === (entity as unknown) &&
        member.ownerId === holder,
      'NPC is outside private source birth partition',
    )
    const expected = structuredClone(this.options.generatorContent.copySource.npc.raw),
      base = expected.Base as Record<string, unknown>,
      critter = expected.Critter as Record<string, unknown>,
      npc = expected.Npc as Record<string, unknown>
    const actualPose = draft
      ? this.readPose(entity, draft)
      : { mapId: authorityMapId(entity.map)!, location: position(entity) }
    check(
      actualPose.mapId === this.mapId &&
        entity.map === this.options.map &&
        isDeepStrictEqual(actualPose.location, base.location) &&
        isDeepStrictEqual(flags(entity), this.sourceFlags) &&
        entity.critter?.inventorySource === 0 &&
        entity.npc?.substituteInventoryId === this.stockId &&
        entity.combatLife === undefined,
      'copied NPC source pose/flags/life/source/substitute changed',
    )
    this.options.social.readFlags(holder, draft)
    base.flags = [...entity.base.flags]
    npc.flags = [...entity.npc!.flags!]
    npc.standpointDay = [...(base.location as Position)]
    npc.standpointNight = [...(base.location as Position)]
    critter.inventory = member.graph.children.map((child, slot) => ({ id: child.sourcePath, slot }))
    if (member.active) {
      const held = this.options.host.assertCopiedInventory(member.graph, draft)
      critter.inventory = held.inventory.map(row => ({ ...row }))
      critter.inventoryIndex = held.inventory.length
      critter.goldId = held.goldId
    }
    check(matchesOriginalGeneratorDocument(entity, expected), 'copied NPC healthy source fields changed')
    const off = draft ? draft.objectIsOff(holder) : (entity.scriptOff ?? entity.base.flags.has('Off'))
    check(typeof off === 'boolean' && (member.active || off), 'inactive source NPC was made available')
    return { entity, member, pose: actualPose, off }
  }
  private requireNpc(holder: string, draft: ScriptTransactionDraft): NpcState {
    const value = this.npc(holder, draft)
    check(value, 'only a retained source NPC may be queried')
    return value
  }
  private assertCurrent(draft?: ScriptTransactionDraft): void {
    this.bindings()
    this.options.ownership.validateCurrent()
    const manager = this.options.map.entityManager
    for (const row of this.fixed) {
      const entity = row.entity,
        source = row.source,
        health = entity.base?.health
      check(
        manager.entities.get(entity.id) === entity &&
          entity.sourcePath === source.sourcePath &&
          entity.base === row.base &&
          entity.npc === row.npc &&
          entity.critter === row.critter &&
          entity.base.flags === row.flags &&
          health === row.health &&
          entity.base.type === 'Npc' &&
          entity.base.prototype === source.prototype &&
          sameAuthorityWorld(this.options.map, entity.map) &&
          entity.critter!.inventorySource === originalSocialInt(source, 'CRITTER_INVENTORY_SOURCE') &&
          entity.npc!.substituteInventoryId === originalSocialReference(source, 'NPC_SUBSTITUTE_INVENTORY') &&
          health?.points === originalSocialInt(source, 'HP_PTS') &&
          health.adjustment === originalSocialInt(source, 'HP_ADJ') &&
          health.damage === originalSocialInt(source, 'HP_DAMAGE') &&
          isDeepStrictEqual(
            flags(entity),
            projectOriginalFlags('FLAGS', originalSocialInt(source, 'FLAGS')).slice().sort(),
          ),
        'fixed NPC census/source fields changed',
      )
      if (source.sourcePath === this.options.content.sourceNpcId)
        check(
          draft ? draft.objectIsOff(entity.sourcePath) : (entity.scriptOff ?? entity.base.flags.has('Off')),
          'fixed generator seed must remain Off',
        )
    }
    let active = 0
    for (const entity of manager.entities.values())
      if (entity.base?.type === 'Npc' && !this.fixed.some(row => row.entity === entity)) {
        check(sameAuthorityWorld(this.options.map, entity.map), 'unknown NPC outside captured world')
        const state = this.npc(entity.sourcePath, draft)
        check(state, 'unknown NPC in authority registry')
        if (state.member.active) active++
      }
    const roster = this.options.npcBirths.projection().objects
    check(
      active <= 1 && roster.length <= 1 && roster.every(row => manager.entities.get(row.id)?.sourcePath === row.id),
      'one active private source copy required',
    )
    if (draft)
      check(
        isDeepStrictEqual(this.readPose(this.stock, draft).location, this.options.content.stockRaw.Base!.location),
        'stock left captured source location',
      )
  }
  private within<T>(draft: ScriptTransactionDraft, action: () => T): T {
    return draft.guard(() => {
      this.assertCurrent(draft)
      if (!this.enlisted.has(draft)) {
        this.enlisted.add(draft)
        const merchants = new Set<string>()
        this.merchants.set(draft, merchants)
        const current = () => {
          this.assertCurrent()
          for (const holder of merchants) {
            const state = this.npc(holder)
            check(
              state?.member.active &&
                !state.off &&
                this.options.social.leaderId(holder) === null &&
                this.options.social.pcLeaderId(holder) === null,
              'merchant source state changed before commit/rollback',
            )
          }
        }
        draft.enlist({ apply: current, rollback() {}, preflightRollback: current })
      }
      return action()
    })
  }
  assertMerchant(holder: string, draft: ScriptTransactionDraft): void {
    this.within(draft, () => {
      const state = this.requireNpc(holder, draft)
      check(
        state.member.active &&
          !state.off &&
          this.leader(holder, draft, false) === null &&
          this.leader(holder, draft, true) === null,
        'merchant is inactive or party-led',
      )
      this.merchants.get(draft)!.add(holder)
    })
  }
  /** SCR2816 conditions22/25 on the exact retained source copy. The full
   * current proof admits unchanged health/effects/flags only; it does not grant
   * generic native combat or surrender transitions. Leader/Off are separate
   * native conditions and deliberately do not alter these two predicates. */
  readTalkConditions(holder: string, draft: ScriptTransactionDraft): Readonly<{ dead: boolean; surrendered: boolean }> {
    return this.within(draft, () => {
      const { entity } = this.requireNpc(holder, draft),
        health = entity.base.health!,
        profile = reviewOriginalGaylin(this.options.socialCatalog, this.options.content.sourceNpcId)
      // 0043D5A0/0043D630: the exact79/330/66 effect texts reviewed by the
      // profile have no direct HP operation. Their reviewed ST/WP/level give85.
      const maximum =
        health.points * 4 + health.adjustment + 2 * (profile.stats[17]! + profile.stats[0]!) + profile.stats[6]! + 4
      check(
        maximum === 85 && health.damage === 0,
        'Talk requires reviewed native maximum HP85 and unchanged source damage',
      )
      const critter = entity.critter!.flags!,
        word = (critter.has('Fleeing') ? 0x10 : 0) | (critter.has('Surrendered') ? 0x4000 : 0)
      return Object.freeze({
        dead: originalCritterIsDead(maximum - health.damage),
        surrendered: originalNpcHasSurrendered(16, word),
      })
    })
  }
  schedule(holder: string, draft: ScriptTransactionDraft): string | null {
    return this.within(draft, () => {
      check(holder === this.stockId, 'timer holder is outside captured stock')
      return this.kernel.schedule(holder, draft)
    })
  }
  dispatch(
    event: Readonly<ScriptHostEvent>,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    this.within(draft, () => {
      check(
        event.kind === 'original-stock-refresh' &&
          event.nativeType === 22 &&
          event.holderId === this.stockId &&
          !this.contexts.has(draft),
        'invalid or reentrant source due event',
      )
      check(
        invocation &&
          id(invocation.scriptId) &&
          invocation.playerId === this.options.player.id &&
          id(invocation.triggererId),
        'due caller invocation is unavailable',
      )
      this.contexts.set(draft, Object.freeze({ ...invocation }))
      try {
        this.kernel.dispatch(event, draft)
      } finally {
        this.contexts.delete(draft)
      }
    })
  }
  validateQueue(snapshot: Pick<ScriptSnapshot, 'randomProfile' | 'scheduled'>): void {
    check(
      snapshot &&
        snapshot.randomProfile === 'original-lcg15-v1' &&
        Array.isArray(snapshot.scheduled) &&
        snapshot.scheduled.length <= 4096,
      'saved stock queue/RNG profile differs',
    )
    for (const call of snapshot.scheduled) {
      check(call && typeof call === 'object', 'invalid saved stock queue entry')
      if (call.event !== undefined) {
        check(call.event && typeof call.event === 'object', 'invalid saved stock queue event')
        // Other typed host events share this queue. ScriptEngine validates their
        // complete schemas; this adapter owns only the captured stock timers.
        if (call.event.kind !== 'original-stock-refresh') continue
        check(
          call.event.nativeType === 22 && call.event.holderId === this.stockId,
          'saved timer holder is outside captured stock',
        )
      }
    }
  }
}
