import type AuthorityProjectileBirths from './AuthorityProjectileBirths'
// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { readAuthorityPendingProjectileAllocation } from './AuthorityProjectileBirths'
import Entity from '../../shared/entity/Entity'
import Manager, { type EntityAllocationLease, type StagedEntityRegistration } from '../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  type AuthorityFixedAllocationStructure,
} from './AuthorityFixedAllocationStructure'
import type { AuthorityRosterVersion } from './AuthorityRosterVersion'

export interface AuthorityRenderBinding {
  readonly actor: AuthorityEntity
  /** Trusted stable runtime-row identity; this string grants no allocation or
   * original ObjectID authority. New activation epochs may use distinct keys. */
  readonly key: string
  /** Explicit admitted source/creation word. Unknown input never defaults0. */
  readonly initialWord: number
  /** Required when a genuine staged allocation has not been placed yet. */
  readonly mapId?: string
}
export interface AuthorityRenderWrite {
  readonly actor: AuthorityEntity
  readonly word: number
  readonly color?: number | null
}
export interface AuthorityRenderSnapshot {
  readonly format: 'openarcanum-authority-render-state'
  readonly version: 2
  readonly identity: string
  readonly words: readonly Readonly<{ key: string; word: number; color: number | null }>[]
}
export interface PreparedAuthorityRenderState {
  preflight(): void
  preflightApply(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  discard(): void
}
declare const pendingProjectileRender: unique symbol
/** Opaque collecting-draft render147 allocation. Never a live-world binding. */
export interface AuthorityPendingProjectileRender {
  readonly [pendingProjectileRender]: true
}
interface PendingProjectileRender {
  readonly actor: Entity
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly engine: ReturnType<typeof readAuthorityPendingProjectileAllocation>['engine']
  readonly member: ReturnType<typeof readAuthorityPendingProjectileAllocation>['member']
  word: number
  closed: boolean
}
const pendingAssertDraft = ScriptEngine.prototype.assertDraft
const pendingProjectileProofs = new WeakMap<object, WeakRef<AuthorityRenderState>>()
interface Allocation {
  readonly actor: AuthorityEntity
  readonly entity: Entity
  readonly key: string
  readonly id: string
  readonly sourcePath: string
  readonly base: Entity['base']
  readonly type: string
  readonly prototypeId: number
  readonly prototype: unknown
  readonly basePrototype: unknown
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly parts: readonly Readonly<{ name: string; value: unknown; prototype: unknown }>[]
  lease: EntityAllocationLease | null
  pendingMap: AuthorityMap | null
  readonly structure: AuthorityFixedAllocationStructure | null
}
interface Entry {
  readonly allocation: Allocation
  readonly word: number
  readonly color: number | null
}
interface Scope {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly mapRows: readonly (readonly [string, AuthorityMap])[]
}
interface Candidate {
  readonly before: ReadonlyMap<string, Entry>
  readonly after: ReadonlyMap<string, Entry>
  readonly actors: Map<Entity, Entry>
  readonly baselineEpoch: number
  readonly registry: ReadonlyMap<string, Entity>
  readonly registration?: StagedEntityRegistration
  readonly walkOffset?: { readonly entry: Entry; readonly roster: AuthorityRosterVersion }
  preflighted: boolean
  applied: boolean
  appliedEpoch: number
}
const preparedProofs = new WeakMap<
  PreparedAuthorityRenderState,
  { readonly owner: WeakRef<AuthorityRenderState>; readonly token: object }
>()
const LIMIT = 100000
const fail = (message: string): never => {
  throw Object.assign(new Error(`Authority render state: ${message}`), { code: 'UNSUPPORTED_AUTHORITY_RENDER_STATE' })
}
const check: (value: unknown, message: string) => asserts value = (value, message) => {
  if (!value) fail(message)
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
function key(value: unknown): string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 8192 && !/[\x00-\x1f\x7f]/.test(value),
    'bounded stable key required',
  )
  return value
}
function data(value: unknown, names: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === names.length,
    'plain own checkpoint data required',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const name of names) {
    const descriptor = Object.getOwnPropertyDescriptor(value, name)
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'own checkpoint fields required')
    result[name] = descriptor.value
  }
  return result
}
/** One current uint32 owner for native render147. Light synchronization writes
 * this same word; final00444270 replaces it with its masked ENTRY capture.
 * No Flags enum conversion, latest-word merge, or hidden light-state alias is
 * supplied here. The outer host owns source word/activation admission.
 */
export default class AuthorityRenderState {
  readonly identity: string
  #scope: Scope | null
  #entries: ReadonlyMap<string, Entry> = new Map()
  #actors = new Map<Entity, Entry>()
  #projectileRenders = new Map<object, PendingProjectileRender>()
  #projectileActors = new WeakMap<Entity, object>()
  #colorCount = 0
  #epoch = 0
  #pending = new Map<object, Candidate>()
  #retired = new WeakSet<object>()
  constructor(options: { manager: Manager; maps: ReadonlyMap<string, AuthorityMap>; identity: string }) {
    check(
      options.manager instanceof Manager &&
        options.manager.gameEngine.options.headless === true &&
        options.manager.systems.size === 0,
      'real headless Manager required',
    )
    check(/^[a-f0-9]{64}$/.test(options.identity), 'captured content identity required')
    const mapRows = [...options.maps]
    check(
      mapRows.length > 0 &&
        mapRows.length <= 64 &&
        new Set(mapRows.map(row => row[1])).size === mapRows.length &&
        mapRows.every(
          ([id, map]) =>
            id === map.id &&
            map.entityManager === (options.manager as unknown) &&
            sameAuthorityWorld(mapRows[0]![1], map),
        ),
      'canonical world maps required',
    )
    this.#scope = { manager: options.manager, maps: options.maps, mapRows }
    this.identity = createHash('sha256')
      .update(JSON.stringify(['authority-render-state-v2', options.identity, mapRows.map(row => row[0])]))
      .digest('hex')
  }
  #live(): Scope {
    const scope = this.#scope
    check(scope, 'disposed')
    check(
      scope.manager.gameEngine.options.headless === true &&
        scope.manager.systems.size === 0 &&
        scope.maps.size === scope.mapRows.length &&
        scope.mapRows.every(
          ([id, map]) =>
            scope.maps.get(id) === map &&
            map.id === id &&
            map.entityManager === (scope.manager as unknown) &&
            sameAuthorityWorld(scope.mapRows[0]![1], map),
        ),
      'canonical world was superseded',
    )
    return scope
  }
  assertBindings(manager: Manager, maps: ReadonlyMap<string, AuthorityMap>): void {
    const scope = this.#live()
    check(scope.manager === manager && scope.maps === maps, 'foreign canonical render world')
  }
  /** Allocate in the SAME render service while the real Manager allocation is
   * still collecting. No ordinary read, reference or snapshot becomes live.
   * The common render candidate must adopt the final word before commit. */
  reservePendingProjectile(
    owner: AuthorityProjectileBirths,
    id: string,
    draft: ScriptTransactionDraft,
  ): AuthorityPendingProjectileRender {
    const scope = this.#live(),
      allocation = readAuthorityPendingProjectileAllocation(owner, id, draft, scope.manager, scope.maps),
      actor = allocation.entity
    check(
      !this.#projectileActors.has(actor) && !this.#actors.has(actor),
      'projectile already has a canonical render allocation',
    )
    const token = Object.freeze({}) as AuthorityPendingProjectileRender,
      record: PendingProjectileRender = {
        actor,
        draft: new WeakRef(draft),
        engine: allocation.engine,
        member: allocation.member,
        word: 0,
        closed: false,
      }
    this.#projectileRenders.set(token, record)
    this.#projectileActors.set(actor, token)
    pendingProjectileProofs.set(token, new WeakRef(this))
    const ownerRef = new WeakRef(this),
      close = () => {
        const self = ownerRef.deref()
        if (self) self.#closePendingProjectile(token)
      },
      review = () => {
        const self = ownerRef.deref()
        check(self, 'pending render service expired')
        return self.#pendingProjectile(token, draft, false)
      }
    try {
      draft.enlist({
        preflightApply: () => {
          const self = ownerRef.deref(),
            r = review()
          check(
            self && [...self.#pending.values()].some(c => c.actors.get(r.actor)?.word === r.word),
            'pending projectile render requires its exact common world adoption',
          )
        },
        apply() {
          review()
        },
        preflightRollback: () => {
          review()
        },
        rollback: close,
        publish: () => {
          const self = ownerRef.deref(),
            r = review()
          check(self && self.#actors.get(r.actor)?.word === r.word, 'pending projectile render was not adopted')
          close()
        },
        discard: close,
      })
    } catch (error) {
      close()
      throw error
    }
    return token
  }
  #pendingProjectile(
    token: AuthorityPendingProjectileRender,
    draft: ScriptTransactionDraft,
    active: boolean,
  ): PendingProjectileRender {
    const scope = this.#live()
    check(pendingProjectileProofs.get(token)?.deref() === this, 'foreign pending render allocation')
    const row = this.#projectileRenders.get(token)
    check(
      row && !row.closed && row.draft.deref() === draft && this.#projectileActors.get(row.actor) === token,
      'expired or foreign projectile render draft',
    )
    if (active) Reflect.apply(pendingAssertDraft, row.engine, [draft])
    row.member.assertCurrent()
    check(
      row.actor.manager === scope.manager && scope.maps.get(row.member.declaration.mapId) === row.actor.map,
      'pending projectile render world changed',
    )
    return row
  }
  #closePendingProjectile(token: object): void {
    const row = this.#projectileRenders.get(token)
    if (!row) return
    row.closed = true
    this.#projectileRenders.delete(token)
    if (this.#projectileActors.get(row.actor) === token) this.#projectileActors.delete(row.actor)
  }
  readPendingProjectile(token: AuthorityPendingProjectileRender, draft: ScriptTransactionDraft): number {
    return this.#pendingProjectile(token, draft, true).word
  }
  writePendingProjectile(token: AuthorityPendingProjectileRender, word: number, draft: ScriptTransactionDraft): void {
    const row = this.#pendingProjectile(token, draft, true)
    check(uint(word), 'unsigned pending render147 word required')
    row.word = word
  }
  pendingProjectileCount(): number {
    this.#live()
    return this.#projectileRenders.size
  }
  #registry(registration?: StagedEntityRegistration): ReadonlyMap<string, Entity> {
    const scope = this.#live()
    if (registration) scope.manager.assertStagedRegistration(registration)
    return registration?.entityRegistry ?? scope.manager.entities
  }
  #capture(
    input: AuthorityRenderBinding,
    registry: ReadonlyMap<string, Entity>,
    registration?: StagedEntityRegistration,
  ): Allocation {
    const scope = this.#live(),
      entity = input.actor as unknown as Entity,
      stableKey = key(input.key)
    check(uint(input.initialWord), 'explicit unsigned initial render word required')
    const staged = registration?.entities.includes(entity) === true
    if (staged) scope.manager.assertStagedEntityRegistration(entity, registration!)
    const plannedMap =
      input.mapId === undefined ? entity.map && scope.maps.get(entity.map.id!) : scope.maps.get(input.mapId)
    check(
      input.mapId === undefined || (typeof input.mapId === 'string' && plannedMap),
      'declared pending map is outside the world',
    )
    check(
      entity instanceof Entity &&
        entity.manager === scope.manager &&
        registry.get(entity.id) === entity &&
        entity.base &&
        typeof entity.base.type === 'string' &&
        Number.isSafeInteger(entity.base.prototype) &&
        entity.base.prototype > 0 &&
        (entity.map ? scope.maps.get(entity.map.id!) === entity.map : staged && plannedMap),
      'exact world allocation required',
    )
    const prototype = scope.manager.prototypes.get(String(entity.base.prototype))
    check(prototype, 'canonical prototype required')
    const allocation: Allocation = {
      actor: input.actor,
      entity,
      key: stableKey,
      id: entity.id,
      sourcePath: entity.sourcePath,
      base: entity.base,
      type: entity.base.type,
      prototypeId: entity.base.prototype,
      prototype,
      basePrototype: Reflect.get(entity.base, '_prototype'),
      components: entity.components,
      tokens: [...entity.components],
      parts: entity.components.map(token => {
        const name = Entity.componentToName(token),
          value: unknown = Reflect.get(entity, name)
        return {
          name,
          value,
          prototype: value && typeof value === 'object' ? Reflect.get(value, '_prototype') : undefined,
        }
      }),
      lease: staged ? null : scope.manager.captureEntityAllocation(entity),
      pendingMap: staged ? (plannedMap ?? null) : null,
      structure: staged ? null : getFixedAllocationStructure(scope.manager, entity),
    }
    this.#review(allocation, registry, staged)
    return allocation
  }
  #review(row: Allocation, registry: ReadonlyMap<string, Entity>, staged = false): void {
    if (row.structure) {
      const scope = this.#live()
      const entity = row.entity,
        map = entity.map
      check(
        registry.get(row.id) === entity &&
          map &&
          scope.maps.get(map.id!) === map &&
          map.entityManager === scope.manager &&
          (!row.pendingMap || map === row.pendingMap),
        'pending map identity was superseded',
      )
      assertFixedAllocationStructureIdentity(row.structure, scope.manager, row.entity)
      return
    }
    const scope = this.#live(),
      e = row.entity,
      installed = scope.manager.entities.get(row.id) === e,
      placed = e.map && scope.maps.get(e.map.id!) === e.map && e.map.entityManager === scope.manager,
      pending = !installed && staged && row.pendingMap && (!e.map || placed)
    check(
      registry.get(row.id) === e &&
        e.manager === scope.manager &&
        e.id === row.id &&
        e.sourcePath === row.sourcePath &&
        e.base === row.base &&
        e.base.type === row.type &&
        e.base.prototype === row.prototypeId &&
        Reflect.get(e.base, '_prototype') === row.basePrototype &&
        scope.manager.prototypes.get(String(e.base.prototype)) === row.prototype &&
        e.components === row.components &&
        e.components.length === row.tokens.length &&
        e.components.every((token, index) => token === row.tokens[index]) &&
        row.parts.every(part => {
          const value: unknown = Reflect.get(e, part.name)
          return (
            value === part.value &&
            (!value || typeof value !== 'object' || Reflect.get(value, '_prototype') === part.prototype)
          )
        }) &&
        (pending || placed) &&
        (!row.pendingMap || !installed || e.map === row.pendingMap),
      'allocation, component or pending map identity was superseded',
    )
    if (row.lease) check(row.lease.isCurrent(), 'allocation lease expired')
    else check(staged, 'pending allocation was not installed')
  }
  #entry(actor: AuthorityEntity): Entry {
    const scope = this.#live(),
      entry = this.#actors.get(actor as unknown as Entity)
    check(entry && entry.allocation.actor === actor, 'actor has no admitted render word')
    this.#review(entry.allocation, scope.manager.entities)
    return entry
  }
  #install(entries: ReadonlyMap<string, Entry>): void {
    this.#entries = entries
    this.#actors = new Map([...entries.values()].map(entry => [entry.allocation.entity, entry]))
    this.#colorCount = 0
    for (const entry of entries.values()) if (entry.color !== null) this.#colorCount++
  }
  #expire(keep?: object): void {
    for (const [token, candidate] of this.#pending)
      if (
        token !== keep &&
        (candidate.applied
          ? candidate.after !== this.#entries || candidate.appliedEpoch !== this.#epoch
          : candidate.before !== this.#entries || candidate.baselineEpoch !== this.#epoch)
      ) {
        this.#pending.delete(token)
        this.#retired.add(token)
      }
  }
  bind(actor: AuthorityEntity, stableKey: string, initialWord: number): void {
    const scope = this.#live()
    check(
      this.#entries.size < LIMIT && !this.#actors.has(actor as unknown as Entity) && !this.#entries.has(stableKey),
      'duplicate or excessive render binding',
    )
    const allocation = this.#capture({ actor, key: stableKey, initialWord }, scope.manager.entities),
      entry = { allocation, word: initialWord, color: null }
    ;(this.#entries as Map<string, Entry>).set(allocation.key, entry)
    this.#actors.set(allocation.entity, entry)
    this.#epoch++
    this.#expire()
  }
  has(actor: AuthorityEntity): boolean {
    this.#live()
    if (!this.#actors.has(actor as unknown as Entity)) return false
    try {
      this.#entry(actor)
      return true
    } catch {
      return false
    }
  }
  key(actor: AuthorityEntity): string {
    return this.#entry(actor).allocation.key
  }
  read(actor: AuthorityEntity): number {
    return this.#entry(actor).word
  }
  /** Native145 belongs to the same allocation and atomic entry as147.
   * Null means no admitted color, never an inferred black/default value. */
  /** Metadata only. Grants no allocation, value or prepared-write authority. */
  readRevision(): number {
    this.#live()
    return this.#epoch
  }
  /** The exact revision installed by this receipt, while it is still current. */
  static appliedRevision(owner: AuthorityRenderState, prepared: PreparedAuthorityRenderState): number | undefined {
    const proof = preparedProofs.get(prepared)
    const candidate = proof?.owner.deref() === owner ? owner.#pending.get(proof.token) : undefined
    if (candidate?.applied && candidate.after === owner.#entries && candidate.appliedEpoch === owner.#epoch)
      return candidate.appliedEpoch
  }
  hasAdmittedObjectColors(): boolean {
    this.#live()
    return this.#colorCount > 0
  }
  readColor(actor: AuthorityEntity): number | null {
    return this.#entry(actor).color
  }
  /** A completed native substage commits immediately. It is not undone merely
   * because a later script/UI/light delegate throws. */
  write(actor: AuthorityEntity, word: number): void {
    check(uint(word), 'unsigned render word required')
    const entry = this.#entry(actor)
    if (entry.word === word) return
    const next = { allocation: entry.allocation, word, color: entry.color }
    ;(this.#entries as Map<string, Entry>).set(entry.allocation.key, next)
    this.#actors.set(entry.allocation.entity, next)
    this.#epoch++
    this.#expire()
  }
  snapshot(): AuthorityRenderSnapshot {
    const scope = this.#live()
    for (const entry of this.#entries.values()) this.#review(entry.allocation, scope.manager.entities)
    return Object.freeze({
      format: 'openarcanum-authority-render-state',
      version: 2,
      identity: this.identity,
      words: Object.freeze(
        [...this.#entries.values()]
          .map(entry => Object.freeze({ key: entry.allocation.key, word: entry.word, color: entry.color }))
          .sort((a, b) => a.key.localeCompare(b.key)),
      ),
    })
  }
  prepareWrites(rows: readonly AuthorityRenderWrite[]): PreparedAuthorityRenderState {
    return this.prepareChanges({ writes: rows })
  }
  /** An existing controlled word changes without changing any binding or color. */
  prepareWalkOffsetWord(
    actor: AuthorityEntity,
    word: number,
    roster: AuthorityRosterVersion,
  ): PreparedAuthorityRenderState {
    const scope = this.#live(),
      epoch = this.#epoch,
      before = this.#entry(actor)
    roster.assertCurrent(scope.manager)
    check(
      this.#epoch === epoch &&
        uint(word) &&
        before.allocation.entity === roster.registry.get('0') &&
        before.allocation.structure &&
        before.allocation.lease &&
        !before.allocation.pendingMap &&
        this.#colorCount === 0,
      'Walk offset requires a current controlled word without admitted colors',
    )
    const entry = { allocation: before.allocation, word, color: before.color }
    const entries = new Map(this.#entries).set(entry.allocation.key, entry)
    const actors = new Map(this.#actors).set(entry.allocation.entity, entry)
    return this.#prepare(entries, roster.registry, undefined, actors, { entry, roster })
  }
  /** One atomic canonical-word participant for light births plus existing-owner
   * writes. Unrelated bound native families remain installed. */
  prepareChanges(
    changes: { readonly bind?: readonly AuthorityRenderBinding[]; readonly writes?: readonly AuthorityRenderWrite[] },
    registration?: StagedEntityRegistration,
  ): PreparedAuthorityRenderState {
    const scope = this.#live(),
      bindings = changes.bind ?? [],
      rows = changes.writes ?? [],
      registry = this.#registry(registration)
    check(
      Array.isArray(bindings) &&
        !types.isProxy(bindings) &&
        bindings.length <= LIMIT &&
        Array.isArray(rows) &&
        !types.isProxy(rows) &&
        rows.length <= LIMIT,
      'bounded render writes and bindings required',
    )
    const entries = new Map(this.#entries),
      actors = new Map(this.#actors),
      bound = new Set<Entity>(),
      seen = new Set<Entity>()
    for (const input of bindings) {
      const allocation = this.#capture(input, registry, registration),
        oldKey = entries.get(allocation.key),
        oldActor = actors.get(allocation.entity)
      check(
        !bound.has(allocation.entity) && (!oldKey || oldKey.allocation.entity === allocation.entity),
        'duplicate render binding or occupied key',
      )
      bound.add(allocation.entity)
      if (oldActor) this.#review(oldActor.allocation, scope.manager.entities)
      if (oldActor && oldActor.allocation.key !== allocation.key) entries.delete(oldActor.allocation.key)
      const entry = {
        allocation,
        word: oldActor?.allocation.key === allocation.key ? oldActor.word : input.initialWord,
        color: oldActor?.allocation.key === allocation.key ? oldActor.color : null,
      }
      entries.set(allocation.key, entry)
      actors.set(allocation.entity, entry)
    }
    check(entries.size <= LIMIT, 'render binding limit exceeded')
    for (const row of rows) {
      check(
        row &&
          !types.isProxy(row) &&
          uint(row.word) &&
          (row.color === undefined || row.color === null || (uint(row.color) && row.color <= 0xffffff)) &&
          !seen.has(row.actor as unknown as Entity),
        'unique unsigned render writes and RGB24 or null color required',
      )
      seen.add(row.actor as unknown as Entity)
      const before = actors.get(row.actor as unknown as Entity)
      check(before && before.allocation.actor === row.actor, 'actor has no admitted candidate render word')
      this.#review(before.allocation, registry, registration?.entities.includes(before.allocation.entity))
      const entry = {
        allocation: before.allocation,
        word: row.word,
        color: row.color === undefined ? before.color : row.color,
      }
      entries.set(before.allocation.key, entry)
      actors.set(before.allocation.entity, entry)
    }
    return this.#prepare(entries, registry, registration, actors)
  }
  /** Complete explicit candidate bindings; preserved exact keys/allocations
   * retain their current word. New keys require their explicit creation word.
   * This does not classify a birth, source object, or activation epoch. */
  prepareBindings(
    rows: readonly AuthorityRenderBinding[],
    registration?: StagedEntityRegistration,
    writes: readonly AuthorityRenderWrite[] = [],
  ): PreparedAuthorityRenderState {
    const registry = this.#registry(registration),
      entries = this.#bindings(rows, registry, registration),
      actors = new Map([...entries.values()].map(entry => [entry.allocation.entity, entry])),
      seen = new Set<Entity>()
    check(
      Array.isArray(writes) && !types.isProxy(writes) && writes.length <= LIMIT,
      'bounded candidate render writes required',
    )
    for (const write of writes) {
      check(
        write &&
          !types.isProxy(write) &&
          uint(write.word) &&
          (write.color === undefined || write.color === null || (uint(write.color) && write.color <= 0xffffff)) &&
          !seen.has(write.actor as unknown as Entity),
        'unique unsigned candidate render writes and RGB24 or null color required',
      )
      const entry = actors.get(write.actor as unknown as Entity)
      check(entry && entry.allocation.actor === write.actor, 'render write targets an omitted candidate allocation')
      this.#review(entry.allocation, registry, registration?.entities.includes(entry.allocation.entity))
      seen.add(entry.allocation.entity)
      entries.set(entry.allocation.key, {
        allocation: entry.allocation,
        word: write.word,
        color: write.color === undefined ? entry.color : write.color,
      })
    }
    return this.#prepare(entries, registry, registration)
  }
  #bindings(
    rows: readonly AuthorityRenderBinding[],
    registry: ReadonlyMap<string, Entity>,
    registration?: StagedEntityRegistration,
  ): Map<string, Entry> {
    check(Array.isArray(rows) && !types.isProxy(rows) && rows.length <= LIMIT, 'bounded explicit bindings required')
    check(!registration || registration.entityRegistry === registry, 'foreign staged registry')
    const entries = new Map<string, Entry>(),
      entities = new Set<Entity>()
    for (const row of rows) {
      check(row && !types.isProxy(row), 'explicit render binding required')
      const allocation = this.#capture(row, registry, registration),
        previous = this.#entries.get(allocation.key)
      check(!entries.has(allocation.key) && !entities.has(allocation.entity), 'duplicate render key or allocation')
      entities.add(allocation.entity)
      if (previous) {
        check(previous.allocation.entity === allocation.entity, 'stable render key cannot rebind another allocation')
        this.#review(previous.allocation, this.#live().manager.entities)
      }
      entries.set(allocation.key, {
        allocation,
        word: previous ? previous.word : row.initialWord,
        color: previous ? previous.color : null,
      })
    }
    return entries
  }
  prepareRestore(
    input: unknown,
    rows: readonly AuthorityRenderBinding[],
    registration?: StagedEntityRegistration,
  ): PreparedAuthorityRenderState {
    const registry = this.#registry(registration),
      d = data(input, ['format', 'version', 'identity', 'words'])
    check(
      d.format === 'openarcanum-authority-render-state' && d.version === 2 && d.identity === this.identity,
      'checkpoint identity differs',
    )
    check(
      Array.isArray(d.words) &&
        !types.isProxy(d.words) &&
        Object.getPrototypeOf(d.words) === Array.prototype &&
        d.words.length <= LIMIT &&
        Reflect.ownKeys(d.words).length === d.words.length + 1,
      'dense bounded saved words required',
    )
    const entries = this.#bindings(rows, registry, registration),
      seen = new Set<string>()
    for (let index = 0; index < d.words.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(d.words, String(index))
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'own saved word required')
      const row = data(descriptor.value, ['key', 'word', 'color']),
        stableKey = key(row.key),
        entry = entries.get(stableKey)
      check(
        entry &&
          !seen.has(stableKey) &&
          uint(row.word) &&
          (row.color === null || (uint(row.color) && row.color <= 0xffffff)),
        'saved render binding differs',
      )
      seen.add(stableKey)
      entries.set(stableKey, { allocation: entry.allocation, word: row.word, color: row.color as number | null })
    }
    check(seen.size === entries.size, 'checkpoint omitted a candidate render binding')
    return this.#prepare(entries, registry, registration)
  }
  #prepare(
    after: ReadonlyMap<string, Entry>,
    registry: ReadonlyMap<string, Entity>,
    registration?: StagedEntityRegistration,
    actors = new Map([...after.values()].map(entry => [entry.allocation.entity, entry])),
    walkOffset?: Candidate['walkOffset'],
  ): PreparedAuthorityRenderState {
    const token = {}
    this.#pending.set(token, {
      before: this.#entries,
      after,
      actors,
      baselineEpoch: this.#epoch,
      registry,
      registration,
      walkOffset,
      preflighted: false,
      applied: false,
      appliedEpoch: -1,
    })
    return AuthorityRenderState.#prepared(new WeakRef(this), token)
  }
  static #prepared(owner: WeakRef<AuthorityRenderState>, token: object): PreparedAuthorityRenderState {
    const call = (operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const service = owner.deref()
      check(service, 'expired prepared state')
      service.#operation(token, operation)
    }
    const prepared = Object.freeze({
      preflight: () => call('preflight'),
      preflightApply: () => call('preflight'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
    preparedProofs.set(prepared, { owner, token })
    return prepared
  }
  /** A composed light restore may consume this exact canonical candidate while
   * its outer owner applies/rolls it back. A boolean option or copied methods
   * cannot bypass the shared-word baseline. */
  reviewCandidate(prepared: PreparedAuthorityRenderState, actor: AuthorityEntity, word: number): void {
    this.reviewCandidates(prepared, [{ actor, word }])
  }
  reviewCandidates(prepared: PreparedAuthorityRenderState, rows: readonly AuthorityRenderWrite[]): void {
    this.#live()
    const proof = preparedProofs.get(prepared),
      candidate = proof?.owner.deref() === this ? this.#pending.get(proof.token) : undefined
    check(
      candidate &&
        Array.isArray(rows) &&
        !types.isProxy(rows) &&
        rows.length <= LIMIT &&
        (candidate.applied
          ? candidate.after === this.#entries && candidate.appliedEpoch === this.#epoch
          : candidate.before === this.#entries && candidate.baselineEpoch === this.#epoch),
      'unminted or superseded render candidate',
    )
    candidate.registration?.preflight()
    for (const { actor, word, color } of rows) {
      const entry = candidate.actors.get(actor as unknown as Entity)
      check(
        entry && uint(word) && entry.word === word && (color === undefined || entry.color === color),
        'candidate render word or allocation differs (including color145)',
      )
      this.#review(
        entry.allocation,
        candidate.registry,
        candidate.registration?.entities.includes(entry.allocation.entity),
      )
    }
  }
  #operation(
    token: object,
    operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    if (operation === 'discard') {
      if (this.#pending.delete(token)) this.#retired.add(token)
      else check(this.#retired.has(token) || !this.#scope, 'expired prepared state')
      return
    }
    const scope = this.#live(),
      candidate = this.#pending.get(token)
    check(candidate, 'expired prepared state')
    const offset = candidate.walkOffset
    const afterEntries = offset ? [offset.entry] : candidate.after.values()
    if (operation === 'preflight') {
      check(
        !candidate.applied && candidate.before === this.#entries && candidate.baselineEpoch === this.#epoch,
        'prepared state was superseded',
      )
      candidate.registration?.preflight()
      if (!offset) for (const entry of candidate.before.values()) this.#review(entry.allocation, scope.manager.entities)
      for (const entry of afterEntries)
        this.#review(
          entry.allocation,
          candidate.registry,
          candidate.registration?.entities.includes(entry.allocation.entity),
        )
      offset?.roster.assertCurrent(scope.manager)
      candidate.preflighted = true
      return
    }
    if (operation === 'apply') {
      check(
        candidate.preflighted &&
          !candidate.applied &&
          candidate.before === this.#entries &&
          candidate.baselineEpoch === this.#epoch &&
          scope.manager.entities === candidate.registry,
        'apply requires early preflight and installed registration',
      )
      candidate.registration?.preflight()
      for (const row of this.#projectileRenders.values())
        if (candidate.registry.get(row.actor.id) === row.actor) {
          row.member.assertCurrent()
          check(
            candidate.actors.get(row.actor)?.word === row.word,
            'common render candidate changed the pending projectile word',
          )
        }
      let colorCount = offset ? this.#colorCount : 0
      for (const entry of afterEntries) {
        this.#review(
          entry.allocation,
          candidate.registry,
          candidate.registration?.entities.includes(entry.allocation.entity),
        )
        entry.allocation.lease ??= scope.manager.captureEntityAllocation(entry.allocation.entity)
        entry.allocation.pendingMap = null
        if (!offset && entry.color !== null) colorCount++
      }
      offset?.roster.assertCurrent(scope.manager)
      check(
        scope.manager.entities === candidate.registry &&
          this.#scope === scope &&
          candidate.before === this.#entries &&
          candidate.baselineEpoch === this.#epoch &&
          this.#pending.get(token) === candidate,
        'prepared state was superseded during apply',
      )
      // The detached candidate index already
      // holds these same entries, and the live pass supplies the color count.
      this.#entries = candidate.after
      this.#actors = candidate.actors
      this.#colorCount = colorCount
      this.#epoch++
      candidate.applied = true
      candidate.appliedEpoch = this.#epoch
      this.#expire(token)
      return
    }
    if (!candidate.applied) {
      check(operation !== 'publish', 'publication requires applied state')
      if (operation === 'rollback') {
        this.#pending.delete(token)
        this.#retired.add(token)
      }
      return
    }
    check(
      candidate.after === this.#entries &&
        candidate.appliedEpoch === this.#epoch &&
        scope.manager.entities === candidate.registry,
      'committed state was superseded',
    )
    for (const entry of afterEntries) this.#review(entry.allocation, candidate.registry)
    if (offset) {
      offset.roster.assertCurrent(scope.manager)
      check(
        candidate.after === this.#entries && candidate.appliedEpoch === this.#epoch,
        'committed Walk word changed during review',
      )
    }
    if (operation === 'rollback') {
      this.#install(candidate.before)
      this.#epoch++
      this.#pending.delete(token)
      this.#retired.add(token)
      this.#expire()
    } else if (operation === 'publish') {
      this.#pending.delete(token)
      this.#retired.add(token)
    }
  }
  dispose(): void {
    if (!this.#scope) return
    this.#projectileRenders.clear()
    this.#projectileActors = new WeakMap()
    this.#entries = new Map()
    this.#actors.clear()
    this.#pending.clear()
    this.#retired = new WeakSet()
    this.#scope = null
    this.#colorCount = 0
    this.#epoch++
  }
}

const reserveProjectileRender = AuthorityRenderState.prototype.reservePendingProjectile,
  readProjectileRender = AuthorityRenderState.prototype.readPendingProjectile,
  writeProjectileRender = AuthorityRenderState.prototype.writePendingProjectile
export function reserveAuthorityPendingProjectileRender(
  owner: AuthorityRenderState,
  ...args: Parameters<AuthorityRenderState['reservePendingProjectile']>
): AuthorityPendingProjectileRender {
  return Reflect.apply(reserveProjectileRender, owner, args)
}
export function readAuthorityPendingProjectileRender(
  owner: AuthorityRenderState,
  ...args: Parameters<AuthorityRenderState['readPendingProjectile']>
): number {
  return Reflect.apply(readProjectileRender, owner, args)
}
export function writeAuthorityPendingProjectileRender(
  owner: AuthorityRenderState,
  ...args: Parameters<AuthorityRenderState['writePendingProjectile']>
): void {
  Reflect.apply(writeProjectileRender, owner, args)
}
