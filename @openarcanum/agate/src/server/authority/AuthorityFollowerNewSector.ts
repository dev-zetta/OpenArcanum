// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from '../../shared/entity/Entity'
import type Manager from '../../shared/entity/Manager'
import type { EntityAllocationLease } from '../../shared/entity/Manager'
import { validateDefinition, type PreparedScriptTransaction } from '../../shared/scripting/ScriptEngine'
import type AuthorityScripts from './AuthorityScripts'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type PartyMembership from './PartyMembership'
import { sameAuthorityWorld } from './AuthorityWorldScope'

const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) throw new Error(`Original follower NewSector: ${detail}`)
}
interface CapturedFollower {
  readonly entity: AuthorityEntity
  readonly id: string
  readonly source: string
  readonly base: AuthorityEntity['base']
  readonly prototype: number
  readonly npc: NonNullable<AuthorityEntity['npc']>
  readonly lease: EntityAllocationLease
}

/** 004F2330 materializes 004411C0's direct F1 list AFTER sector Use/writeback,
 * then invokes physical slot27 in list order, ignoring each default decision.
 * Each callback is a separate authoritative transaction. This is not native
 * handle/list allocation, multiplayer dispatch or trap-interception parity. */
export default class AuthorityFollowerNewSector {
  readonly #party: PartyMembership
  readonly #maps: ReadonlyMap<string, AuthorityMap>
  readonly #manager: Manager
  readonly #scripts: AuthorityScripts
  readonly #player: AuthorityEntity
  readonly #bindingMap: AuthorityMap
  readonly #playerLease: EntityAllocationLease
  readonly #playerId: string
  readonly #playerSource: string
  readonly #playerBase: AuthorityEntity['base']
  readonly #playerPrototype: number
  #disposed = false
  #dispatching = false
  constructor(options: {
    party: PartyMembership
    maps: ReadonlyMap<string, AuthorityMap>
    manager: Manager
    scripts: AuthorityScripts
    player: AuthorityEntity
  }) {
    check(
      options.manager.gameEngine.options.headless === true && options.manager.systems.size === 0,
      'headless world required',
    )
    check(
      options.player.base.type === 'Pc' &&
        options.maps.get(options.player.map.id!) === options.player.map &&
        options.player.map.entityManager === (options.manager as unknown),
      'canonical controlled PC required',
    )
    options.scripts.assertBindings(options.player.map, options.player)
    check(
      options.party.snapshot().leaders.some(row => row.id === options.player.id),
      'controlled PC is absent from the party registry',
    )
    this.#party = options.party
    this.#maps = options.maps
    this.#manager = options.manager
    this.#scripts = options.scripts
    this.#player = options.player
    this.#bindingMap = options.player.map
    this.#playerLease = options.manager.captureEntityAllocation(options.player as unknown as Entity)
    this.#playerId = options.player.id
    this.#playerSource = options.player.sourcePath
    this.#playerBase = options.player.base
    this.#playerPrototype = options.player.base.prototype
  }
  #live(): void {
    check(!this.#disposed, 'disposed')
    check(this.#playerLease.isCurrent(), 'controlled PC allocation was superseded')
    this.#scripts.assertBindings(this.#bindingMap, this.#player)
    check(
      this.#player.id === this.#playerId &&
        this.#player.sourcePath === this.#playerSource &&
        this.#player.base === this.#playerBase &&
        this.#playerBase.type === 'Pc' &&
        this.#playerBase.prototype === this.#playerPrototype &&
        sameAuthorityWorld(this.#bindingMap, this.#player.map) &&
        this.#maps.get(this.#player.map.id!) === this.#player.map &&
        this.#player.map.entityManager === (this.#manager as unknown),
      'controlled PC is outside its canonical authority world',
    )
  }
  #follower(row: CapturedFollower): void {
    this.#live()
    const entity = row.entity
    check(
      row.lease.isCurrent() &&
        this.#manager.entities.get(row.id) === entity &&
        entity.id === row.id &&
        entity.sourcePath === row.source &&
        entity.base === row.base &&
        row.base.type === 'Npc' &&
        row.base.prototype === row.prototype &&
        entity.npc === row.npc &&
        sameAuthorityWorld(this.#bindingMap, entity.map) &&
        this.#maps.get(entity.map.id!) === entity.map &&
        entity.map.entityManager === (this.#manager as unknown),
      `captured follower allocation was superseded: ${row.source}`,
    )
  }
  /** Call only after sector Use commits. The trusted synchronous consumer MUST
   * commit each supplied transaction before returning, and may then publish its
   * effects. A later preparation/publication failure never rewinds earlier
   * callbacks. The return value counts successful committed callbacks only. */
  dispatch(onPrepared: (transaction: PreparedScriptTransaction) => void): number {
    this.#live()
    check(typeof onPrepared === 'function', 'synchronous transaction consumer required')
    check(!this.#dispatching, 'reentrant fanout is outside the admitted host scope')
    this.#dispatching = true
    try {
      // 004411C0 captures the dense direct list once; no recursive, Off,
      // Destroyed, distance or current-map filtering is present in this path.
      const ids = [...this.#party.activeFollowers(this.#playerId)]
      check(ids.length <= 65536 && new Set(ids).size === ids.length, 'invalid bounded direct follower list')
      const wanted = new Set(ids),
        entities = new Map<string, AuthorityEntity>()
      for (const entity of this.#manager.entities.values())
        if (wanted.has(entity.sourcePath)) {
          check(!entities.has(entity.sourcePath), `ambiguous follower source: ${entity.sourcePath}`)
          entities.set(entity.sourcePath, entity as unknown as AuthorityEntity)
        }
      const followers: CapturedFollower[] = ids.map(source => {
        const entity = entities.get(source)
        check(entity && entity.base?.type === 'Npc' && entity.npc, `direct follower is not an allocated NPC: ${source}`)
        const row = {
          entity,
          id: entity.id,
          source,
          base: entity.base,
          prototype: entity.base.prototype,
          npc: entity.npc,
          lease: this.#manager.captureEntityAllocation(entity as unknown as Entity),
        }
        this.#follower(row)
        return row
      })
      let committed = 0
      for (const row of followers) {
        this.#follower(row)
        const object = this.#scripts.engine.host.getObject(row.source)
        check(
          object?.type === 'Npc' && object.prototype === row.prototype,
          `follower is absent from ScriptEngine: ${row.source}`,
        )
        const physical = this.#scripts.engine.host.attachmentSlot?.(object, 27)
        check(physical && physical.id === `${row.source}#27`, `physical slot27 source is unavailable: ${row.source}`)
        physical.validate()
        const binding = this.#scripts.engine.peekBinding(physical.id)
        if (!binding?.scriptId) continue // 00441980 returns true before central dispatch for a nil script number.
        const definition = this.#scripts.engine.resolver.resolve(binding.scriptId, 'server')
        check(definition, `script ${binding.scriptId} is unavailable`)
        validateDefinition(definition, 'server')
        check(definition.id === binding.scriptId, 'script resolver identity differs')
        // 004BBE00 / 0044C310 read SCR metadata flags1|2, not attachment
        // header flags. 004BCB70 interception precedes 004449B0's Generator
        // suppression. This first profile conservatively rejects ALL flagged
        // trap metadata, including out-of-range IDs the native gate declines;
        // trap effects and native trap-profile dispatch are not admitted here.
        check(((definition.scriptFlags ?? 0) & 3) === 0, `unsupported trap script profile: ${binding.scriptId}`)
        const flags = row.npc.flags
        check(flags && typeof flags.has === 'function', `NPC flags are unavailable: ${row.source}`)
        const generator = flags.has('Generator')
        check(typeof generator === 'boolean', 'invalid NPC Generator flag')
        if (generator) continue // NPC_FLAGS 0x80000; not Base Off/Destroyed.
        const guard = () => {
          this.#follower(row)
          physical.validate()
          check(row.npc.flags === flags && flags.has('Generator') === generator, 'NPC Generator state was superseded')
        }
        let applied = false
        const transaction = this.#scripts.engine.prepareDraft(
          draft => {
            guard()
            const current = draft.attachmentBinding(physical.id)
            check(current?.scriptId === binding.scriptId, 'current physical slot27 was superseded')
            draft.invoke({
              scriptId: current.scriptId,
              attachmentId: physical.id,
              attachmentPoint: 27,
              entryLine: 0,
              triggererId: this.#playerId,
              attacheeId: row.source,
              extraId: null,
              playerId: this.#playerId,
            })
            draft.enlist({
              apply: () => {
                guard()
                applied = true
              },
              preflightRollback: () => {
                if (applied) guard()
              },
              rollback: () => {
                if (applied) {
                  guard()
                  applied = false
                }
              },
            })
            return true // Each native 00441980 result is ignored by the fanout loop.
          },
          { scriptId: binding.scriptId, line: 0, operation: `follower-new-sector:${row.source}` },
        )
        try {
          const result: unknown = onPrepared(transaction)
          if (result !== undefined) {
            if (
              result &&
              (typeof result === 'object' || typeof result === 'function') &&
              typeof (result as { then?: unknown }).then === 'function'
            )
              void Promise.resolve(result).catch(() => {})
            throw new Error(
              'Original follower NewSector: transaction consumer must finish synchronously without a result',
            )
          }
          check(applied, 'transaction consumer did not commit the callback')
          committed++
        } catch (error) {
          if (!applied) transaction.rollback()
          throw error
        }
      }
      return committed
    } finally {
      this.#dispatching = false
    }
  }
  dispose(): void {
    this.#disposed = true
  }
}
