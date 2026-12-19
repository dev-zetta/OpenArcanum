// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import type Manager from '../../shared/entity/Manager'
import type { EntityAllocationLease } from '../../shared/entity/Manager'
import type { PreparedScriptParticipant, ScriptCopiedHeader } from '../../shared/scripting/ScriptApi'
import { validateDefinition, type PreparedScriptTransaction } from '../../shared/scripting/ScriptEngine'
import type AuthorityScripts from './AuthorityScripts'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { OriginalGroundSources } from './OriginalGroundSources'
import { assertOriginalGroundReferences, type OriginalGroundReferences } from './OriginalGroundReferences'
import { assertOriginalTileScriptContent, type OriginalTileScriptContent } from './OriginalTileScriptContent'
import { sameAuthorityWorld } from './AuthorityWorldScope'

export interface AuthoritySectorScriptSnapshot {
  readonly format: 'openarcanum-authority-sector-scripts'
  readonly version: 1
  readonly identity: string
  readonly modifiedSectors: readonly {
    readonly mapId: string
    readonly sector: readonly [number, number]
    readonly header: Readonly<ScriptCopiedHeader>
  }[]
}
const MAX_MODIFIED = 4096
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) throw new Error(`Original sector script: ${detail}`)
}
const key = (mapId: string, sector: readonly [number, number]): string => JSON.stringify([mapId, ...sector])
const equalHeader = (a: ScriptCopiedHeader, b: ScriptCopiedHeader): boolean =>
  a.scriptId === b.scriptId && a.flags === b.flags && a.counters.every((value, index) => value === b.counters[index])
function fields(value: unknown, names: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain checkpoint record required',
  )
  check(
    Reflect.ownKeys(value).length === names.length &&
      names.every(name => {
        const field = Object.getOwnPropertyDescriptor(value, name)
        return field && Object.hasOwn(field, 'value')
      }),
    'exact checkpoint data fields required',
  )
}
function array(value: unknown, maximum: number): asserts value is unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype,
    'plain checkpoint array required',
  )
  check(
    value.length <= maximum &&
      Reflect.ownKeys(value).length === value.length + 1 &&
      Array.from({ length: value.length }, (_, index) => {
        const field = Object.getOwnPropertyDescriptor(value, String(index))
        return field && Object.hasOwn(field, 'value')
      }).every(Boolean),
    'bounded dense checkpoint array required',
  )
}
function header(value: unknown): Readonly<ScriptCopiedHeader> {
  fields(value, ['scriptId', 'flags', 'counters'])
  check(
    typeof value.scriptId === 'string' &&
      value.scriptId.length <= 1024 &&
      (value.scriptId === '' || /^[a-z][a-z0-9_-]*:[a-zA-Z0-9_.-]+$/.test(value.scriptId)),
    'invalid saved script identity',
  )
  check(
    Number.isSafeInteger(value.flags) && Number(value.flags) >= 0 && Number(value.flags) <= 0xffffffff,
    'invalid saved header flags',
  )
  array(value.counters, 4)
  check(
    value.counters.length === 4 &&
      value.counters.every(item => Number.isSafeInteger(item) && Number(item) >= 0 && Number(item) <= 255),
    'exact four byte counters required',
  )
  return Object.freeze({
    scriptId: value.scriptId,
    flags: value.flags as number,
    counters: Object.freeze([...value.counters] as number[]),
  })
}

/** The exact 004F2330 comparison includes script number, flags and counters.
 * Unlike tile execution, it passes the MODIFIED full header to 004C0490 /
 * 004F61C0. The source SEC remains immutable; this world owns the dirty overlay.
 * Only the controlled-PC crossing caller is admitted here. This does not
 * implement notification delegates, native SEC/difference files or queued event32. */
export default class AuthoritySectorScripts {
  #modified = new Map<string, Readonly<ScriptCopiedHeader>>()
  #disposed = false
  readonly #content: OriginalTileScriptContent
  readonly #maps: ReadonlyMap<string, AuthorityMap>
  readonly #manager: Manager
  readonly #scripts: AuthorityScripts
  readonly #player: AuthorityEntity
  readonly #bindingMap: AuthorityMap
  readonly #playerLease: EntityAllocationLease
  constructor(options: {
    content: OriginalTileScriptContent
    sources: OriginalGroundSources
    references: OriginalGroundReferences
    maps: ReadonlyMap<string, AuthorityMap>
    manager: Manager
    scripts: AuthorityScripts
    player: AuthorityEntity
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
      'canonical controlled player required',
    )
    options.scripts.assertBindings(options.player.map, options.player)
    this.#playerLease = options.manager.captureEntityAllocation(options.player as unknown as Entity)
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
      sameAuthorityWorld(this.#bindingMap, this.#player.map) &&
        this.#maps.get(this.#player.map.id!) === this.#player.map &&
        this.#player.map.entityManager === (this.#manager as unknown),
      'controlled PC is outside its canonical authority world',
    )
  }
  get identity(): string {
    return this.#content.identity
  }
  #definition(id: string): void {
    if (!id) return
    const definition = this.#scripts.engine.resolver.resolve(id, 'server')
    check(definition, `saved script ${id} is unavailable`)
    validateDefinition(definition, 'server')
    check(definition.id === id, 'saved script resolver identity differs')
  }
  /** The caller captures the requested sector before any earlier tile Use.
   * The current actor pose may already differ following supported travel. */
  prepareUse(
    actor: AuthorityEntity,
    mapId: string,
    capturedRuntimeLocation: readonly [number, number],
  ): PreparedScriptTransaction | null {
    this.#live()
    check(actor === this.#player && actor.base.type === 'Pc', 'only the exact controlled PC may invoke sector Use')
    if (!this.#content.maps.some(map => map.mapId === mapId)) return null
    const found = this.#content.lookupSector(mapId, capturedRuntimeLocation)
    check(found.covered, 'reached sector is outside admitted SEC coverage')
    const source = found.script
    if (!source || source.scriptId === 0) return null
    check(source.scriptId > 0, `unsupported negative script ${source.scriptId} at ${found.sector.sourceEntry}`)
    const sector = [found.sector.sector.y, found.sector.sector.x] as const,
      identity = key(mapId, sector)
    const previous = this.#modified,
      initial = Object.freeze({
        scriptId: `arcanum:${source.scriptId}`,
        flags: source.flags,
        counters: Object.freeze([0, 1, 2, 3].map(index => (source.counters >>> (index * 8)) & 255)),
      })
    const current = previous.get(identity) ?? initial
    if (!current.scriptId) return null
    const map = this.#maps.get(mapId),
      base = actor.base,
      type = base.type,
      prototype = base.prototype,
      id = actor.id,
      sourcePath = actor.sourcePath
    check(
      map && actor.map === map && map.entityManager === (this.#manager as unknown) && !base.flags.has('Destroyed'),
      'controlled PC is outside the active world',
    )
    check(
      this.#scripts.engine.host.getObject(actor.id)?.type === 'Pc',
      'controlled PC is not registered with ScriptEngine',
    )
    const guard = () => {
      this.#live()
      this.#scripts.assertBindings(this.#bindingMap, this.#player)
      check(
        actor.id === id &&
          actor.sourcePath === sourcePath &&
          actor.base === base &&
          base.type === type &&
          base.prototype === prototype &&
          this.#maps.get(mapId) === map &&
          sameAuthorityWorld(this.#bindingMap, actor.map) &&
          this.#maps.get(actor.map.id!) === actor.map &&
          !base.flags.has('Destroyed'),
        'controlled PC allocation or world was superseded',
      )
    }
    return this.#scripts.engine.prepareDraft(
      draft => {
        let returned: Readonly<ScriptCopiedHeader> = current
        draft.invokeWithHeader(
          {
            scriptId: current.scriptId,
            attachmentPoint: 1,
            entryLine: 0,
            triggererId: actor.id,
            attacheeId: null,
            extraId: null,
            playerId: this.#player.id,
          },
          current,
          value => {
            returned = header(value)
          },
        )
        let next = previous
        if (!equalHeader(current, returned)) {
          next = new Map(previous)
          next.set(identity, returned)
          check(next.size <= MAX_MODIFIED, 'modified sector admission limit exceeded')
        }
        draft.enlist(this.#transition(previous, next, guard))
        return true // Native ignores the copied invocation's default decision.
      },
      { scriptId: current.scriptId, line: 0, operation: `sector-use:${mapId}:${sector.join(',')}` },
    )
  }
  #transition(
    previous: Map<string, Readonly<ScriptCopiedHeader>>,
    next: Map<string, Readonly<ScriptCopiedHeader>>,
    guard: () => void = () => this.#live(),
  ): PreparedScriptParticipant {
    let applied = false
    const preflight = (after: boolean) => {
      guard()
      check(this.#modified === (after ? next : previous), 'sector header state was superseded')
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
  snapshot(): AuthoritySectorScriptSnapshot {
    this.#live()
    const rows = [...this.#modified]
      .map(([identity, value]) => {
        const [mapId, x, y] = JSON.parse(identity) as [string, number, number]
        return Object.freeze({ mapId, sector: Object.freeze([x, y]) as readonly [number, number], header: value })
      })
      .sort(
        (a, b) =>
          (a.mapId < b.mapId ? -1 : a.mapId > b.mapId ? 1 : 0) ||
          a.sector[0] - b.sector[0] ||
          a.sector[1] - b.sector[1],
      )
    return Object.freeze({
      format: 'openarcanum-authority-sector-scripts',
      version: 1,
      identity: this.identity,
      modifiedSectors: Object.freeze(rows),
    })
  }
  prepareRestore(value: unknown): PreparedScriptParticipant {
    this.#live()
    fields(value, ['format', 'version', 'identity', 'modifiedSectors'])
    check(
      value.format === 'openarcanum-authority-sector-scripts' &&
        value.version === 1 &&
        value.identity === this.identity,
      'incompatible sector checkpoint',
    )
    array(value.modifiedSectors, MAX_MODIFIED)
    const next = new Map<string, Readonly<ScriptCopiedHeader>>()
    for (const entry of value.modifiedSectors) {
      fields(entry, ['mapId', 'sector', 'header'])
      check(
        typeof entry.mapId === 'string' && entry.mapId.length > 0 && entry.mapId.length <= 1024,
        'invalid saved map identity',
      )
      array(entry.sector, 2)
      check(
        entry.sector.length === 2 &&
          entry.sector.every(
            item => Number.isSafeInteger(item) && Number(item) >= 0 && Number(item) <= Math.floor(0xffffffff / 64),
          ),
        'invalid runtime sector coordinates',
      )
      const sector = entry.sector as [number, number],
        found = this.#content.lookupSector(entry.mapId, [sector[0] * 64, sector[1] * 64])
      check(
        found.covered && found.script && found.script.scriptId > 0,
        'saved modification has no positive source sector header',
      )
      const identity = key(entry.mapId, sector)
      check(!next.has(identity), 'duplicate saved sector modification')
      const restored = header(entry.header)
      this.#definition(restored.scriptId)
      next.set(identity, restored)
    }
    return this.#transition(this.#modified, next)
  }
  dispose(): void {
    this.#disposed = true
    this.#modified.clear()
  }
}
