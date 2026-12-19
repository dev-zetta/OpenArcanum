// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from '../../shared/entity/Entity'
import type Manager from '../../shared/entity/Manager'
import type { EntityAllocationLease } from '../../shared/entity/Manager'
import type {
  ScriptCopiedHeader,
  PreparedScriptParticipant,
  ScriptTransactionDraft,
} from '../../shared/scripting/ScriptApi'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityOriginalAttackCallback } from './AuthorityOriginalAttackPayload'
import type { PreparedScriptTransaction } from '../../shared/scripting/ScriptEngine'
import { types } from 'node:util'
import type AuthorityScripts from './AuthorityScripts'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { assertOriginalTileScriptContent, type OriginalTileScriptContent } from './OriginalTileScriptContent'
import type { OriginalGroundSources } from './OriginalGroundSources'
import { assertOriginalGroundReferences, type OriginalGroundReferences } from './OriginalGroundReferences'
import { sameAuthorityWorld } from './AuthorityWorldScope'

export interface AuthorityTileScriptSnapshot {
  readonly format: 'openarcanum-authority-tile-scripts'
  readonly version: 1
  readonly identity: string
  readonly modifiedTiles: readonly { readonly mapId: string; readonly location: readonly [number, number] }[]
}
export interface AuthorityNativeTileUse {
  assert(): void
  invoke(
    native: AuthorityOriginalAttackNative,
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
  ): void
  dispose(): void
}
export interface AuthorityPcNativeTileUse {
  assert(): void
  invoke(
    motion: import('./AuthorityOriginalPcMotion').default,
    world: AuthorityOriginalSpellWorld,
    token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
  ): void
  dispose(): void
}
interface TileDraft {
  readonly before: Set<string>
  after: Set<string>
  applied: boolean
  enlisted: boolean
  readonly guards: (() => void)[]
}
const MAX_MODIFIED = 4096
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error(`Original tile script: ${detail}`)
}
const key = (mapId: string, location: readonly [number, number]): string => JSON.stringify([mapId, ...location])
function fields(value: unknown, expected: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain checkpoint record required',
  )
  check(
    Reflect.ownKeys(value).length === expected.length &&
      expected.every(name => {
        const field = Object.getOwnPropertyDescriptor(value, name)
        return field && Object.hasOwn(field, 'value')
      }),
    'exact checkpoint data fields required',
  )
}
function array(value: unknown): asserts value is unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype,
    'plain checkpoint array required',
  )
  check(
    value.length <= MAX_MODIFIED &&
      Reflect.ownKeys(value).length === value.length + 1 &&
      Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, String(index))).every(
        field => field && Object.hasOwn(field, 'value'),
      ),
    'bounded dense checkpoint array required',
  )
}

/** Native 004C0980 invokes a COPY of the tile's three-DWORD Script. If that
 * header changes, 004C0830 receives the ORIGINAL TileScript and writes its old
 * header back, marking the list/node modified. This deliberately preserves
 * that behavior instead of giving tiles ordinary object-slot persistence.
 * Shared effects and the modification marker join one script transaction.
 * This service does not implement sector-script execution or event type32. */
export default class AuthorityTileScripts {
  #modified = new Set<string>()
  #disposed = false
  #drafts = new WeakMap<ScriptTransactionDraft, TileDraft>()
  readonly #maps: ReadonlyMap<string, AuthorityMap>
  readonly #manager: Manager
  readonly #scripts: AuthorityScripts
  readonly #content: OriginalTileScriptContent
  readonly #player: AuthorityEntity
  readonly #bindingMap: AuthorityMap
  readonly #playerLease: EntityAllocationLease
  constructor(options: {
    content: OriginalTileScriptContent
    maps: ReadonlyMap<string, AuthorityMap>
    manager: Manager
    scripts: AuthorityScripts
    player: AuthorityEntity
    sources: OriginalGroundSources
    references: OriginalGroundReferences
  }) {
    assertOriginalTileScriptContent(options.content, options.sources)
    assertOriginalGroundReferences(options.references, options.sources, options.manager)
    check(
      options.manager.gameEngine.options.headless === true && options.manager.systems.size === 0,
      'headless world required',
    )
    check(
      options.player.base.type === 'Pc' &&
        options.maps.get(options.player.map.id!) === options.player.map &&
        options.player.map.entityManager === (options.manager as unknown),
      'canonical player world required',
    )
    this.#playerLease = options.manager.captureEntityAllocation(options.player as unknown as Entity)
    options.scripts.assertBindings(options.player.map, options.player)
    this.#content = options.content
    this.#maps = options.maps
    this.#manager = options.manager
    this.#scripts = options.scripts
    this.#player = options.player
    this.#bindingMap = options.player.map
    for (const map of options.content.maps)
      check(
        options.maps.get(map.mapId)?.entityManager === (options.manager as unknown),
        'source map belongs to another world',
      )
  }
  #live(): void {
    check(!this.#disposed, 'disposed')
    check(this.#playerLease.isCurrent(), 'controlled player allocation was superseded')
    this.#scripts.assertBindings(this.#bindingMap, this.#player)
    check(
      this.#maps.get(this.#player.map.id!) === this.#player.map &&
        sameAuthorityWorld(this.#bindingMap, this.#player.map) &&
        this.#player.map.entityManager === (this.#manager as unknown),
      'controlled player left its authority world',
    )
  }
  get identity(): string {
    return this.#content.identity
  }
  /** The captured location may precede a jump point. Callers must supply the
   * map active when native tile execution is reached, not infer it from that
   * earlier location. RunDefault/SkipDefault cannot undo the preceding move. */
  /** Literal Native movement may join a verified empty tile hook into its
   * existing transaction. This never substitutes an empty callback for a real
   * SCR: present, modified or uncovered hooks require the nested-script owner. */
  assertNativeUseAbsent(actor: AuthorityEntity, mapId: string, location: readonly [number, number]): void {
    this.#live()
    // Authenticate the allocation before touching components: removed pooled
    // entities have already released Base and Map.
    check(
      this.#manager.captureEntityAllocation(actor as unknown as Entity).isCurrent(),
      'native triggerer allocation expired',
    )
    const map = this.#maps.get(mapId)
    check(
      map &&
        actor.map === map &&
        map.entityManager === (this.#manager as unknown) &&
        (actor.base.type === 'Pc' || actor.base.type === 'Npc') &&
        !actor.base.flags.has('Destroyed'),
      'native triggerer is outside the active world',
    )
    check(
      this.#content.maps.some(row => row.mapId === mapId),
      'native tile has no admitted script map',
    )
    const found = this.#content.lookup(mapId, location)
    check(found.covered, 'native tile is outside admitted SEC coverage')
    check(!found.script || found.script.scriptId === 0, 'native tile requires its actual nested SCR transaction')
    check(!this.#modified.has(key(mapId, location)), 'native tile has a modified script header')
  }
  #draft(draft: ScriptTransactionDraft): TileDraft {
    this.#scripts.engine.assertDraft(draft)
    let plan = this.#drafts.get(draft)
    if (!plan) {
      plan = { before: this.#modified, after: this.#modified, applied: false, enlisted: false, guards: [] }
      this.#drafts.set(draft, plan)
    }
    return plan
  }
  #assertDraft(plan: TileDraft): void {
    this.#live()
    check(this.#modified === (plan.applied ? plan.after : plan.before), 'tile modification state was superseded')
    for (const guard of plan.guards) guard()
  }
  #actorGuard(actor: AuthorityEntity, mapId: string): () => void {
    this.#live()
    const lease = this.#manager.captureEntityAllocation(actor as unknown as Entity)
    check(lease.isCurrent(), 'triggerer allocation was superseded')
    const map = this.#maps.get(mapId),
      base = actor.base,
      type = base.type,
      prototype = base.prototype,
      id = actor.id,
      sourcePath = actor.sourcePath
    const guard = () => {
      this.#live()
      check(
        lease.isCurrent() &&
          actor.id === id &&
          actor.sourcePath === sourcePath &&
          actor.base === base &&
          base.type === type &&
          base.prototype === prototype &&
          (type === 'Pc' || type === 'Npc') &&
          map &&
          actor.map === map &&
          map.entityManager === (this.#manager as unknown) &&
          this.#maps.get(mapId) === map &&
          sameAuthorityWorld(this.#bindingMap, map) &&
          !base.flags.has('Destroyed'),
        'triggerer allocation was superseded',
      )
    }
    guard()
    return guard
  }
  /** Capture only at the genuine crossing's check phase. Script execution is
   * deferred until LOCATION/OFFSET have been staged by the actual Native owner.
   * The retained assertion never executes SCR during preflight or undo. */
  captureNativeUse(
    actor: AuthorityEntity,
    mapId: string,
    location: readonly [number, number],
    draft: ScriptTransactionDraft,
  ): AuthorityNativeTileUse {
    const plan = this.#draft(draft),
      guard = this.#actorGuard(actor, mapId)
    check(
      this.#content.maps.some(row => row.mapId === mapId),
      'native tile has no admitted script map',
    )
    const found = this.#content.lookup(mapId, location)
    check(found.covered, 'native tile is outside admitted SEC coverage')
    const at = Object.freeze([location[0], location[1]]) as readonly [number, number]
    check(plan.guards.length < MAX_MODIFIED, 'native tile capture admission limit exceeded')
    plan.guards.push(guard)
    let active = true,
      invoked = false
    const assert = () => {
      check(active, 'native tile capture disposed')
      this.#assertDraft(plan)
    }
    assert()
    return Object.freeze({
      assert,
      invoke: (
        native: AuthorityOriginalAttackNative,
        world: AuthorityOriginalSpellWorld,
        token: AuthorityOriginalAttackCallback,
      ) =>
        draft.guard(() => {
          assert()
          this.#scripts.engine.assertDraft(draft)
          check(!invoked, 'native tile hook already invoked')
          const routes = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative'),
            owners = routes.readAuthorityOriginalAttackNativeBindings(native),
            claim = routes.readAuthorityOriginalAttackNativeCrossingClaim(native, world, token, draft, 'refresh')
          check(
            owners.world === world &&
              owners.actor === actor &&
              owners.scripts === this.#scripts &&
              owners.manager === this.#manager &&
              owners.map === this.#maps.get(mapId) &&
              claim.location.high === at[0] &&
              claim.location.low === at[1],
            'native tile hook requires its actual crossing owner',
          )
          this.#scripts.withNativeTileUse(native, world, token, draft, () => this.stageUse(actor, mapId, at, draft))
          invoked = true
          assert()
        }),
      dispose: () => {
        active = false
      },
    })
  }
  capturePcNativeUse(
    motion: import('./AuthorityOriginalPcMotion').default,
    world: AuthorityOriginalSpellWorld,
    token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
    draft: ScriptTransactionDraft,
  ): AuthorityPcNativeTileUse {
    const routes = require('./AuthorityOriginalPcMotion') as typeof import('./AuthorityOriginalPcMotion'),
      claim = routes.readAuthorityOriginalPcActionCrossingClaim(motion, world, token, draft, 'check'),
      b = claim.bindings
    check(
      b.scripts === this.#scripts &&
        b.manager === this.#manager &&
        b.player === this.#player &&
        this.#maps.get(b.map.id!) === b.map,
      'actual PC tile crossing owners required',
    )
    const actor = b.player,
      mapId = b.map.id!,
      at = Object.freeze([claim.location.high, claim.location.low]) as readonly [number, number],
      plan = this.#draft(draft),
      guard = this.#actorGuard(actor, mapId)
    check(
      this.#content.maps.some(row => row.mapId === mapId) && this.#content.lookup(mapId, at).covered,
      'PC crossing tile lacks admitted source coverage',
    )
    check(plan.guards.length < MAX_MODIFIED, 'PC tile capture limit exceeded')
    plan.guards.push(guard)
    let active = true,
      invoked = false
    const assert = () => {
      check(active, 'PC tile crossing capture disposed')
      this.#assertDraft(plan)
    }
    assert()
    return Object.freeze({
      assert,
      invoke: (
        actual: import('./AuthorityOriginalPcMotion').default,
        w: AuthorityOriginalSpellWorld,
        t: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
      ) =>
        draft.guard(() => {
          check(
            actual === motion && w === world && t === token && !invoked,
            'actual unconsumed PC tile invocation required',
          )
          assert()
          check(
            routes.readAuthorityOriginalPcActionCrossingClaim(motion, world, token, draft, 'refresh') === claim,
            'PC tile crossing invocation changed',
          )
          ;(require('./AuthorityScripts') as typeof import('./AuthorityScripts')).withAuthorityPcNativeTileUse(
            this.#scripts,
            motion,
            world,
            token,
            draft,
            () => this.stageUse(actor, mapId, at, draft),
          )
          invoked = true
          assert()
        }),
      dispose: () => {
        active = false
      },
    })
  }
  prepareUse(
    actor: AuthorityEntity,
    mapId: string,
    capturedLocation: readonly [number, number],
  ): PreparedScriptTransaction | null {
    this.#live()
    if (!this.#content.maps.some(row => row.mapId === mapId)) return null
    const found = this.#content.lookup(mapId, capturedLocation)
    check(found.covered, 'reached tile is outside admitted SEC coverage')
    const source = found.script
    if (!source || source.scriptId === 0) return null
    check(
      source.scriptId > 0,
      `unsupported negative script ${source.scriptId} at ${found.sector.sourceEntry}#${source.ordinal}`,
    )
    return this.#scripts.engine.prepareDraft(
      draft => {
        this.stageUse(actor, mapId, capturedLocation, draft)
        return true
      },
      { scriptId: `arcanum:${source.scriptId}`, line: 0, operation: `tile-use:${mapId}:${capturedLocation.join(',')}` },
    )
  }
  /** Shared implementation for standalone travel hooks and a nested Native
   * callback. Multiple copied headers in one draft share one dirty-marker plan. */
  stageUse(
    actor: AuthorityEntity,
    mapId: string,
    capturedLocation: readonly [number, number],
    draft: ScriptTransactionDraft,
  ): boolean {
    this.#scripts.engine.assertDraft(draft)
    return draft.guard(() => {
      this.#live()
      if (!this.#content.maps.some(row => row.mapId === mapId)) return false
      const found = this.#content.lookup(mapId, capturedLocation)
      check(found.covered, 'reached tile is outside admitted SEC coverage')
      const source = found.script
      if (!source || source.scriptId === 0) return false
      check(
        source.scriptId > 0,
        `unsupported negative script ${source.scriptId} at ${found.sector.sourceEntry}#${source.ordinal}`,
      )
      const guard = this.#actorGuard(actor, mapId),
        objectId = actor === this.#player ? actor.id : actor.sourcePath,
        plan = this.#draft(draft)
      check(
        this.#scripts.engine.host.getObject(objectId, draft)?.type === actor.base.type,
        'triggerer is not registered with ScriptEngine',
      )
      check(plan.guards.length < MAX_MODIFIED, 'tile invocation admission limit exceeded')
      plan.guards.push(guard)
      this.#assertDraft(plan)
      const header: ScriptCopiedHeader = Object.freeze({
        scriptId: `arcanum:${source.scriptId}`,
        flags: source.flags,
        counters: Object.freeze([0, 1, 2, 3].map(index => (source.counters >>> (index * 8)) & 255)),
      })
      const tileKey = key(mapId, capturedLocation)
      let changed = false
      draft.invokeWithHeader(
        {
          scriptId: header.scriptId,
          attachmentPoint: 1,
          entryLine: 0,
          triggererId: objectId,
          attacheeId: null,
          extraId: null,
          playerId: this.#player.id,
        },
        header,
        returned => {
          changed =
            returned.scriptId !== header.scriptId ||
            returned.flags !== header.flags ||
            returned.counters.some((value, index) => value !== header.counters[index])
        },
      )
      const next = new Set(plan.after)
      if (changed) next.add(tileKey)
      check(next.size <= MAX_MODIFIED, 'modified tile admission limit exceeded')
      if (changed) plan.after = next
      if (!plan.enlisted) {
        plan.enlisted = true
        draft.enlist({
          preflightApply: () => this.#assertDraft(plan),
          apply: () => {
            this.#assertDraft(plan)
            this.#modified = plan.after
            plan.applied = true
          },
          preflightRollback: () => {
            if (plan.applied) this.#assertDraft(plan)
          },
          rollback: () => {
            if (plan.applied) {
              this.#assertDraft(plan)
              this.#modified = plan.before
              plan.applied = false
            }
          },
        })
      }
      this.#assertDraft(plan)
      return true
    })
  }
  #transition(
    previous: Set<string>,
    next: Set<string>,
    guard: () => void = () => this.#live(),
  ): PreparedScriptParticipant {
    let applied = false
    const preflight = (after: boolean) => {
      guard()
      check(this.#modified === (after ? next : previous), 'tile modification state was superseded')
    }
    preflight(false)
    return {
      apply: () => {
        preflight(false)
        this.#modified = next
        applied = true
      },
      preflightRollback: () => {
        if (applied) preflight(true)
      },
      rollback: () => {
        if (applied) {
          preflight(true)
          this.#modified = previous
          applied = false
        }
      },
    }
  }
  snapshot(): AuthorityTileScriptSnapshot {
    this.#live()
    return Object.freeze({
      format: 'openarcanum-authority-tile-scripts',
      version: 1,
      identity: this.identity,
      modifiedTiles: Object.freeze(
        [...this.#modified].sort().map(value => {
          const [mapId, x, y] = JSON.parse(value) as [string, number, number]
          return Object.freeze({ mapId, location: Object.freeze([x, y]) as readonly [number, number] })
        }),
      ),
    })
  }
  prepareRestore(value: unknown): PreparedScriptParticipant {
    this.#live()
    fields(value, ['format', 'version', 'identity', 'modifiedTiles'])
    const raw = value
    check(
      raw.format === 'openarcanum-authority-tile-scripts' && raw.version === 1 && raw.identity === this.identity,
      'incompatible tile checkpoint',
    )
    array(raw.modifiedTiles)
    const next = new Set<string>()
    for (const entry of raw.modifiedTiles) {
      fields(entry, ['mapId', 'location'])
      const row = entry as unknown as { mapId: string; location: readonly [number, number] },
        found = this.#content.lookup(row.mapId, row.location)
      check(found.covered && found.script && found.script.scriptId > 0, 'saved modification has no source script')
      const id = key(row.mapId, row.location)
      check(!next.has(id), 'duplicate saved tile modification')
      next.add(id)
    }
    return this.#transition(this.#modified, next)
  }
  dispose(): void {
    this.#disposed = true
    this.#modified.clear()
  }
}
