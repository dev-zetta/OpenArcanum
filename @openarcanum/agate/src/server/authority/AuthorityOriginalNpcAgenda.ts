// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { AuthorityServer } from './AuthorityServer'
import type { AuthorityEntity, Transaction } from './AuthorityTypes'
import type {
  AuthorityOriginalNpcScriptMovementRoot,
  AuthorityOriginalNpcScriptMovementOwners,
} from './AuthorityOriginalNpcScriptMovement'
import type { OriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import type { OriginalNpcMotionContent } from './OriginalNpcMotionContent'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import type OriginalConversationState from './OriginalConversationState'
import type AuthorityOriginalActorMetadata from './AuthorityOriginalActorMetadata'
import OriginalCalendar from './OriginalCalendar'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import type { OriginalSocialNpcEquipmentRestore } from './OriginalConversationState'
import ScriptEngine, { type PreparedScriptTransaction } from '../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import OriginalNpcAgenda, {
  isOriginalNpcAgendaNativeInvocation,
  type OriginalNpcAgendaSnapshot,
} from './OriginalNpcAgenda'
import {
  createAuthorityOriginalNpcAgendaHost,
  readAuthorityOriginalNpcAgendaHostDiagnostics,
  ORIGINAL_NPC_PICKUP_CARRY_POLICY,
  type AuthorityOriginalNpcAgendaHostDiagnostics,
} from './AuthorityOriginalNpcAgendaHost'
import type { OriginalNpcAgendaHost } from './OriginalNpcAgenda'
import Prototype from '../../shared/entity/Prototype'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
import { originalSocialActor, originalSocialInt } from '../dialogue/OriginalSocialCatalog'
import { assertAuthoritySourceNpcScriptDamageCoordinator } from './AuthoritySourceNpcScriptDamage'

export interface AuthorityOriginalNpcAgendaExpected {
  readonly root: AuthorityOriginalNpcScriptMovementRoot
  readonly actor: AuthorityEntity
  readonly metadata: OriginalNpcEquipmentContent
}
export interface AuthorityOriginalNpcAgendaEnrollment extends AuthorityOriginalNpcAgendaExpected {
  readonly owners: AuthorityOriginalNpcScriptMovementOwners
  readonly social: OriginalConversationState
  readonly equipment: AuthorityOriginalNpcEquipment
  readonly actorMetadata: AuthorityOriginalActorMetadata
}
export interface AuthorityOriginalNpcAgendaServerContext {
  readonly root: AuthorityOriginalNpcScriptMovementRoot
  readonly rows: readonly Readonly<{
    actor: AuthorityEntity
    metadata: OriginalNpcEquipmentContent
    owners: AuthorityOriginalNpcScriptMovementOwners
    content: OriginalNpcMotionContent
  }>[]
  readonly social: OriginalConversationState
  readonly equipment: AuthorityOriginalNpcEquipment
  readonly actorMetadata: AuthorityOriginalActorMetadata
  readonly calendar: OriginalCalendar
  readonly runtimePolicy: Readonly<{
    profile: 'source-npc-unimported-realtime-default-ai-v1'
    defaultAiEnabled: true
    combatActive: false
  }>
  readonly dialogueTargetId: string | null
  readonly restoreSnapshot: unknown
  readonly restoreClockGameMs: number | null
  readonly restoreToken: object | null
  readonly restoreTransaction: Transaction | null
}
export interface AuthorityOriginalNpcAgendaPermission {
  readonly scriptId: string | null
  readonly allowed: boolean
}
export interface PreparedAuthorityOriginalNpcAgendaRestore extends Transaction {
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
export interface AuthorityOriginalNpcAgendaSnapshot {
  readonly version: 1
  readonly profile: 'source-critter-recurring-agenda-v1'
  readonly contentIdentity: string
  readonly clockGameMs: number
  readonly actors: readonly Readonly<{
    id: string
    state: OriginalNpcAgendaSnapshot
    permission: AuthorityOriginalNpcAgendaPermission | null
    teleportMap: number
  }>[]
}
export interface AuthorityOriginalNpcAgendaInvocation extends AuthorityOriginalNpcAgendaEnrollment {
  readonly calendar: OriginalCalendar
  readonly runtimePolicy: Readonly<{
    profile: 'source-npc-unimported-realtime-default-ai-v1'
    defaultAiEnabled: true
    combatActive: false
  }>
  readonly dialogueTargetId: string | null
  readonly draft: ScriptTransactionDraft
}
type Phase = 'before' | 'installed' | 'publication' | 'rollback-complete'
interface MapField {
  readonly manager: WeakRef<Manager>
  readonly id: string
  readonly allocation: EntityAllocationLease
  readonly isCurrent: () => boolean
  readonly component: WeakRef<object>
  readonly target: WeakRef<object>
  readonly prototype: WeakRef<object> | null
  readonly actorWritable: boolean
  readonly actorEnumerable: boolean
  readonly actorConfigurable: boolean
  readonly writable: boolean
  readonly enumerable: boolean
  readonly configurable: boolean
  readonly initial: number
}
interface Row {
  readonly actor: WeakRef<AuthorityEntity>
  readonly metadata: OriginalNpcEquipmentContent
  readonly owners: WeakRef<AuthorityOriginalNpcScriptMovementOwners>
  readonly content: WeakRef<OriginalNpcMotionContent>
  readonly kernel: OriginalNpcAgenda
  readonly mapField: MapField
  teleportMap: number
  permission: AuthorityOriginalNpcAgendaPermission | null
}
interface Invocation {
  readonly row: Row
  readonly actor: AuthorityEntity
  readonly draft: ScriptTransactionDraft
  readonly kind: 'timer' | 'reaction'
  readonly parent?: Invocation
  readonly cache?: Invocation
  teleportMap: number
  permission: AuthorityOriginalNpcAgendaPermission | null
  phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
}
interface Restore {
  readonly snapshot: AuthorityOriginalNpcAgendaSnapshot
  readonly transaction: PreparedAuthorityOriginalNpcAgendaRestore
  binding?: Readonly<{ generation: AuthorityOriginalSourceRestoreGeneration; proof: OriginalSocialNpcEquipmentRestore }>
}
const AgendaWeakSet = WeakSet,
  AgendaMap = Map,
  AgendaWeakRef = WeakRef,
  apply = Reflect.apply,
  own = Object.getOwnPropertyDescriptor,
  keys = Reflect.ownKeys,
  freeze = Object.freeze,
  has = Object.hasOwn,
  prototype = Object.getPrototypeOf,
  array = Array.isArray,
  objectPrototype = Object.prototype,
  define = Object.defineProperty,
  setPrototype = Object.setPrototypeOf,
  create = Object.create,
  stringify = JSON.stringify,
  string = String,
  sort = Array.prototype.sort,
  allocationCapture = Manager.prototype.captureEntityAllocation,
  componentTarget = Prototype.componentStructureTarget,
  currentNativeMap = AuthorityRuntimeReferences.prototype.currentNativeMap,
  isProxy = types.isProxy,
  safeInteger = Number.isSafeInteger,
  abs = Math.abs,
  max = Math.max,
  calendarSnapshot = OriginalCalendar.prototype.snapshot,
  weakHas = WeakSet.prototype.has,
  weakAdd = WeakSet.prototype.add,
  weakDelete = WeakSet.prototype.delete,
  dereference = WeakRef.prototype.deref,
  nativeMapGet = Map.prototype.get,
  nativeMapSet = Map.prototype.set,
  nativeMapHas = Map.prototype.has,
  nativeMapDelete = Map.prototype.delete,
  nativeMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  assertDraft = ScriptEngine.prototype.assertDraft,
  enginePrepare = ScriptEngine.prototype.prepareHostDraft,
  engineBinding = ScriptEngine.prototype.peekBinding,
  engineNativeEffect = ScriptEngine.prototype.runNativeEffect,
  kernelSnapshot = OriginalNpcAgenda.prototype.snapshot,
  kernelPrepare = OriginalNpcAgenda.prototype.prepareNative,
  kernelReaction = OriginalNpcAgenda.prototype.runReactionNative,
  kernelValidate = OriginalNpcAgenda.prototype.validateCheckpoint,
  kernelRestore = OriginalNpcAgenda.prototype.prepareRestore,
  kernelDispose = OriginalNpcAgenda.prototype.dispose,
  brand = new AgendaWeakSet<object>(),
  ownerKeys = freeze([
    'manager',
    'map',
    'player',
    'scripts',
    'resources',
    'references',
    'world',
    'ownership',
    'catalog',
    'sources',
  ] as const),
  agendaOwnedRegistryProperty = readOwnedRegistryProperty,
  agendaOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  agendaRegistryGet = registryMapGet
function weak<T extends object>(value: WeakRef<T>): T | undefined {
  return apply(dereference, value, []) as T | undefined
}
function get<K, V>(values: Map<K, V>, key: K): V | undefined {
  return apply(nativeMapGet, values, [key]) as V | undefined
}
function set<K, V>(values: Map<K, V>, key: K, value: V): void {
  apply(nativeMapSet, values, [key, value])
}
function contains<K, V>(values: Map<K, V>, key: K): boolean {
  return apply(nativeMapHas, values, [key]) as boolean
}
function remove<K, V>(values: Map<K, V>, key: K): boolean {
  return apply(nativeMapDelete, values, [key]) as boolean
}
function size<K, V>(values: Map<K, V>): number {
  return apply(nativeMapSize, values, []) as number
}
function list<T>(): T[] {
  return setPrototype([], null) as T[]
}
function append<T>(values: T[], value: T): void {
  define(values, string(values.length), {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function state(kernel: OriginalNpcAgenda): OriginalNpcAgendaSnapshot {
  return apply(kernelSnapshot, kernel, [])
}
let readServer: typeof import('./AuthorityServer').readAuthorityOriginalNpcAgendaServerContext | undefined
let readWorld: typeof import('./AuthorityOriginalSpellWorld').assertAuthorityOriginalNpcAgendaWorldRestore | undefined
function fail(detail: string): never {
  throw Object.assign(new Error('Original Source NPC agenda: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NPC_AGENDA' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !isProxy(value), 'own DATA record required')
  if (key === 'entities') {
    const current = agendaOwnedRegistryProperty(value, key)
    if (current !== null) return current
  }
  const d = own(value, key)
  check(d && has(d, 'value'), 'own DATA ' + string(key) + ' required')
  return d.value
}
function exact(value: unknown, names: readonly string[]): void {
  check(
    value &&
      typeof value === 'object' &&
      !isProxy(value) &&
      !array(value) &&
      (prototype(value) === objectPrototype || prototype(value) === null) &&
      keys(value).length === names.length,
    'exact plain DATA shape required',
  )
  for (let i = 0; i < names.length; i++) data(value, names[i]!)
}
function runtimePolicy(value: AuthorityOriginalNpcAgendaServerContext['runtimePolicy']): void {
  exact(value, ['profile', 'defaultAiEnabled', 'combatActive'])
  check(
    data(value, 'profile') === 'source-npc-unimported-realtime-default-ai-v1' &&
      data(value, 'defaultAiEnabled') === true &&
      data(value, 'combatActive') === false,
    'actual unimported realtime policy differs',
  )
}
function tuple(value: AuthorityOriginalNpcAgendaExpected): AuthorityOriginalNpcAgendaExpected {
  exact(value, ['root', 'actor', 'metadata'])
  return {
    root: data(value, 'root') as AuthorityOriginalNpcScriptMovementRoot,
    actor: data(value, 'actor') as AuthorityEntity,
    metadata: data(value, 'metadata') as OriginalNpcEquipmentContent,
  }
}
function permission(value: unknown): AuthorityOriginalNpcAgendaPermission | null {
  if (value === null) return null
  exact(value, ['scriptId', 'allowed'])
  const scriptId = data(value, 'scriptId'),
    allowed = data(value, 'allowed')
  check(
    (scriptId === null || (typeof scriptId === 'string' && scriptId.length > 0 && scriptId.length <= 1024)) &&
      typeof allowed === 'boolean',
    'saved Heartbeat result differs',
  )
  check(scriptId !== null || allowed === true, 'an absent Heartbeat cannot suppress the default')
  return freeze({ scriptId, allowed }) as AuthorityOriginalNpcAgendaPermission
}
function current(
  server: AuthorityServer,
  owner: AuthorityOriginalNpcAgenda | null,
): AuthorityOriginalNpcAgendaServerContext {
  const read = (readServer ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .readAuthorityOriginalNpcAgendaServerContext)
  return read(server, owner)
}
function nearest(actor: AuthorityEntity, root: AuthorityOriginalNpcScriptMovementRoot): number | null {
  if (actor.map !== root.player.map) return null
  const a = actor.base.location,
    p = root.player.base.location
  const ax = a.x,
    ay = a.y,
    px = p.x,
    py = p.y
  check(safeInteger(ax) && safeInteger(ay) && safeInteger(px) && safeInteger(py), 'native current LOCATION required')
  return max(abs(a.x - p.x), abs(a.y - p.y))
}

function word(value: unknown): value is number {
  return typeof value === 'number' && safeInteger(value) && value >= 0 && value <= 0xffffffff
}
function nativeMap(root: AuthorityOriginalNpcScriptMovementRoot): number {
  const value = apply(currentNativeMap, root.references, []) as ReturnType<
    AuthorityRuntimeReferences['currentNativeMap']
  >
  exact(value, ['mapId', 'nativeMapId'])
  check(
    data(value, 'mapId') === root.map.id && word(data(value, 'nativeMapId')),
    'actual native current-map binding differs',
  )
  return data(value, 'nativeMapId') as number
}
function fieldTarget(component: object): object {
  if (!isProxy(component)) return component
  const target = apply(componentTarget, Prototype, [component]) as object | null
  check(target && !isProxy(target), 'actual loader Critter proxy target required')
  return target
}
function bindMapField(root: AuthorityOriginalNpcScriptMovementRoot, actor: AuthorityEntity, initial: number): MapField {
  check(!isProxy(actor), 'actual Source actor DATA required')
  const outer = own(actor, 'critter')
  check(
    outer && has(outer, 'value') && outer.value && typeof outer.value === 'object',
    'actual owned Critter DATA required',
  )
  const component = outer.value as object,
    target = fieldTarget(component),
    d = own(target, 'teleportMap'),
    p = prototype(target)
  check(
    d && has(d, 'value') && word(d.value) && d.value === initial && d.writable === true,
    'physical Source CRITTER_TELEPORT_MAP seed differs',
  )
  const id = data(actor, 'id'),
    manager = data(actor, 'manager')
  check(typeof id === 'string' && manager === root.manager, 'actual original Manager allocation required')
  const binding = freeze({
    manager: new AgendaWeakRef(root.manager),
    id,
    component: new AgendaWeakRef(component),
    target: new AgendaWeakRef(target),
    prototype: p === null ? null : new AgendaWeakRef(p),
    actorWritable: outer.writable === true,
    actorEnumerable: outer.enumerable === true,
    actorConfigurable: outer.configurable === true,
    writable: d.writable === true,
    enumerable: d.enumerable === true,
    configurable: d.configurable === true,
    initial,
  })
  passiveMapBinding(binding, actor, initial)
  let allocation: EntityAllocationLease | undefined,
    failed = false,
    fault: unknown
  try {
    allocation = apply(allocationCapture, root.manager, [actor]) as EntityAllocationLease
  } catch (error) {
    failed = true
    fault = error
  }
  // Allocation capture can invoke the registry's get. Close its original DATA
  // immediately, before reading the lease or invoking another world provider.
  try {
    passiveMapBinding(binding, actor, initial)
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'allocation capture and physical cache close failed')
    throw error
  }
  if (failed) throw fault
  const isCurrent = data(allocation, 'isCurrent')
  check(typeof isCurrent === 'function', 'actual original allocation lease required')
  return freeze({ ...binding, allocation: allocation!, isCurrent: isCurrent as () => boolean })
}
function passiveMapField(row: Row, actor: AuthorityEntity): object {
  return passiveMapBinding(row.mapField, actor, row.teleportMap)
}
function passiveMapBinding(
  b: Omit<MapField, 'allocation' | 'isCurrent'>,
  actor: AuthorityEntity,
  value: number,
): object {
  const component = weak(b.component),
    target = weak(b.target),
    outer = own(actor, 'critter')
  check(
    component &&
      target &&
      !isProxy(actor) &&
      outer &&
      has(outer, 'value') &&
      outer.value === component &&
      outer.writable === b.actorWritable &&
      outer.enumerable === b.actorEnumerable &&
      outer.configurable === b.actorConfigurable &&
      fieldTarget(component) === target &&
      prototype(target) === (b.prototype === null ? null : weak(b.prototype)),
    'Source Critter map-cache allocation or descriptor changed',
  )
  const manager = weak(b.manager)
  check(
    manager && data(actor, 'id') === b.id && data(actor, 'manager') === manager,
    'original allocation owner or id changed',
  )
  const registry = data(manager, 'entities')
  check(
    registry &&
      typeof registry === 'object' &&
      !isProxy(registry) &&
      (agendaOwnedRegistryMetadata(registry)
        ? agendaRegistryGet(registry as ReadonlyMap<string, AuthorityEntity>, b.id)
        : apply(nativeMapGet, registry, [b.id])) === actor,
    'original allocation left the current actual registry',
  )
  const d = own(target, 'teleportMap')
  check(
    d &&
      has(d, 'value') &&
      d.value === value &&
      d.writable === b.writable &&
      d.enumerable === b.enumerable &&
      d.configurable === b.configurable,
    'Source native map cache was changed outside its owner',
  )
  return target
}
function mapField(row: Row, actor: AuthorityEntity): object {
  const target = passiveMapField(row, actor)
  check(
    apply(row.mapField.isCurrent, row.mapField.allocation, []) === true,
    'original map-cache allocation was retired',
  )
  check(passiveMapField(row, actor) === target, 'map-cache lease review changed its physical target')
  return target
}
function writeMap(row: Row, actor: AuthorityEntity, value: number): void {
  check(word(value), 'native map-cache DWORD required')
  const target = mapField(row, actor),
    b = row.mapField
  if (value !== row.teleportMap) {
    define(target, 'teleportMap', {
      __proto__: null,
      value,
      writable: b.writable,
      enumerable: b.enumerable,
      configurable: b.configurable,
    } as PropertyDescriptor)
    row.teleportMap = value
  }
}

/** One real Server owns ordinary mode-0 event10. It delegates physical work to
 * the retained Source owners, and never turns a snapshot or numeric actor ID
 * into an equipment, movement, flag or restore capability. */
export default class AuthorityOriginalNpcAgenda {
  readonly #server: WeakRef<AuthorityServer>
  readonly #root: WeakRef<AuthorityOriginalNpcScriptMovementRoot>
  readonly #rows: readonly Row[]
  readonly #identity: string
  readonly #nativeMap: number
  readonly #drafts = new AgendaWeakSet<ScriptTransactionDraft>()
  readonly #open = new AgendaMap<ScriptTransactionDraft, Invocation>()
  readonly #reactions = new AgendaMap<ScriptTransactionDraft, Map<Row, Invocation>>()
  readonly #restores = new AgendaMap<object, Restore>()
  #planning = false
  #diagnosticHost: WeakRef<OriginalNpcAgendaHost> | null = null
  #lastDiagnostics: AuthorityOriginalNpcAgendaHostDiagnostics | null = null
  constructor(server: AuthorityServer) {
    const c = current(server, null)
    runtimePolicy(c.runtimePolicy)
    check(c.rows.length > 0, 'complete ready Source roster required')
    this.#server = new AgendaWeakRef(server)
    this.#root = new AgendaWeakRef(c.root)
    this.#nativeMap = nativeMap(c.root)
    const identities = list<unknown[]>()
    for (let i = 0; i < c.rows.length; i++) {
      const row = c.rows[i]!,
        identity = list<unknown>()
      append(identity, row.actor.sourcePath)
      append(identity, row.metadata.identity)
      append(identity, row.content.identity)
      append(identities, identity)
    }
    this.#identity = createHash('sha256')
      .update('source-critter-recurring-agenda-v1\n')
      .update(stringify(identities))
      .update('\nmap-cache-v1:')
      .update(string(c.root.map.id))
      .update(':')
      .update(string(this.#nativeMap))
      .update('\npickup-carry-policy:')
      .update(ORIGINAL_NPC_PICKUP_CARRY_POLICY)
      .digest('hex')
    const rows = list<Row>()
    for (let i = 0; i < c.rows.length; i++) {
      const row = c.rows[i]!,
        initial =
          originalSocialInt(originalSocialActor(c.root.catalog, row.actor.sourcePath), 'CRITTER_TELEPORT_MAP') >>> 0,
        mapField = bindMapField(c.root, row.actor, initial)
      append(rows, {
        mapField,
        teleportMap: initial,
        actor: new AgendaWeakRef(row.actor),
        metadata: row.metadata,
        owners: new AgendaWeakRef(row.owners),
        content: new AgendaWeakRef(row.content),
        permission: null,
        kernel: new OriginalNpcAgenda(
          {
            profile: 'source-npc-event10-recurring-cold-v1',
            contentIdentity: this.#identity,
            objectId: row.actor.sourcePath,
            sourceIdentity: row.metadata.identity,
          },
          { clockGameMs: c.root.scripts.clockMs, nearestDistance: nearest(row.actor, c.root) },
        ),
      })
    }
    this.#rows = freeze(rows)
    apply(weakAdd, brand, [this])
  }
  #current(): AuthorityOriginalNpcAgendaServerContext {
    check(apply(weakHas, brand, [this]), 'disposed or foreign agenda owner')
    const server = weak(this.#server)
    check(server, 'agenda Server expired')
    const c = current(server, this)
    runtimePolicy(c.runtimePolicy)
    check(c.root === weak(this.#root) && c.rows.length === this.#rows.length, 'agenda Source root/roster changed')
    for (let i = 0; i < this.#rows.length; i++) {
      const old = this.#rows[i]!,
        row = c.rows[i]!
      check(
        weak(old.actor) === row.actor &&
          old.metadata === row.metadata &&
          weak(old.owners) === row.owners &&
          weak(old.content) === row.content &&
          row.owners.options.actor === row.actor &&
          row.owners.options.social === c.social,
        'agenda factory owner changed',
      )
      mapField(old, row.actor)
      for (let k = 0; k < ownerKeys.length; k++) {
        const key = ownerKeys[k]!
        check(row.owners.options[key] === c.root[key], 'agenda factory has a foreign world')
      }
    }
    return c
  }
  readEnrollment(supplied: AuthorityOriginalNpcAgendaExpected): AuthorityOriginalNpcAgendaEnrollment {
    const c = this.#current(),
      expected = tuple(supplied)
    check(expected.root === c.root, 'foreign agenda root')
    let row: AuthorityOriginalNpcAgendaServerContext['rows'][number] | undefined,
      count = 0
    for (let i = 0; i < c.rows.length; i++) {
      const candidate = c.rows[i]!
      if (candidate.actor === expected.actor && candidate.metadata === expected.metadata) {
        row = candidate
        count++
      }
    }
    check(row && count === 1, 'actual ready agenda row required')
    return freeze({
      ...expected,
      owners: row.owners,
      social: c.social,
      equipment: c.equipment,
      actorMetadata: c.actorMetadata,
    })
  }
  readInvocation(
    supplied: AuthorityOriginalNpcAgendaExpected,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalNpcAgendaInvocation {
    const e = apply(enrollment, this, [supplied]) as AuthorityOriginalNpcAgendaEnrollment,
      c = this.#current(),
      invocation = get(this.#open, draft)
    apply(assertDraft, c.root.scripts.engine, [draft])
    check(
      this.#planning && invocation?.actor === e.actor && invocation.phase === 'prepared',
      'actual preparing agenda invocation required',
    )
    return freeze({
      ...e,
      calendar: c.calendar,
      runtimePolicy: c.runtimePolicy,
      dialogueTargetId: c.dialogueTargetId,
      draft,
    })
  }
  /** Identity-only native-driver admission after the existing full invocation
   * review. It exposes no kernel or frame, and a copied tuple grants nothing. */
  assertNativeKernel(
    supplied: AuthorityOriginalNpcAgendaExpected,
    draft: ScriptTransactionDraft,
    kernel: OriginalNpcAgenda,
  ): void {
    apply(invocation, this, [supplied, draft])
    const work = get(this.#open, draft)
    check(
      this.#planning && work?.phase === 'prepared' && work.row.kernel === kernel,
      'native driver is not the actual preparing Source row kernel',
    )
  }
  recordHeartbeat(
    supplied: AuthorityOriginalNpcAgendaExpected,
    draft: ScriptTransactionDraft,
    scriptId: string | null,
    allowed: boolean,
  ): void {
    apply(invocation, this, [supplied, draft])
    const work = get(this.#open, draft)!
    check(work.kind === 'timer', 'immediate AI cannot invent a Heartbeat permission')
    work.permission = permission({ scriptId, allowed })
  }
  /** Native0045F6D0: an existing nonzero value reads no current-map port.
   * Only zero reads the real retained current-map provider and stages a physical
   * Critter field change alongside the invocation's permission participant. */
  storedMap(supplied: AuthorityOriginalNpcAgendaExpected, draft: ScriptTransactionDraft): number {
    const c = apply(invocation, this, [supplied, draft]) as AuthorityOriginalNpcAgendaInvocation,
      active = get(this.#open, draft)!,
      work = active.cache ?? active
    if (work.teleportMap === 0) {
      let value: number | undefined,
        failed = false,
        fault: unknown
      try {
        value = nativeMap(c.root)
      } catch (error) {
        failed = true
        fault = error
      }
      // This close is entirely passive and precedes any Server/provider review.
      // In particular ACDB0's independent next map read cannot repair a mutation.
      try {
        passiveMapField(work.row, c.actor)
      } catch (error) {
        if (failed) throw new AggregateError([fault, error], 'native map provider and physical cache close failed')
        throw error
      }
      if (failed) throw fault
      this.#current()
      check(value === this.#nativeMap, 'cold Source map binding changed')
      work.teleportMap = value
    }
    return work.teleportMap
  }
  isDraft(draft: ScriptTransactionDraft): boolean {
    this.#current()
    return apply(weakHas, this.#drafts, [draft]) as boolean
  }
  canRunAi(id: string): boolean | null {
    const c = this.#current()
    let index = -1
    for (let i = 0; i < c.rows.length; i++)
      if (c.rows[i]!.actor.sourcePath === id) {
        index = i
        break
      }
    if (index < 0) return null
    const bound = apply(engineBinding, c.root.scripts.engine, [id + '#19']) as ReturnType<ScriptEngine['peekBinding']>
    if (!bound?.scriptId) return true
    const p = this.#rows[index]!.permission
    return p !== null && p.scriptId === bound.scriptId && p.allowed
  }
  snapshot(): AuthorityOriginalNpcAgendaSnapshot {
    const c = this.#current()
    check(
      !this.#planning && size(this.#open) === 0 && size(this.#reactions) === 0 && size(this.#restores) === 0,
      'finish agenda work before snapshot',
    )
    const actors: AuthorityOriginalNpcAgendaSnapshot['actors'][number][] = []
    for (let i = 0; i < this.#rows.length; i++) {
      const row = this.#rows[i]!
      append(
        actors,
        freeze({
          id: c.rows[i]!.actor.sourcePath,
          state: state(row.kernel),
          permission: row.permission,
          teleportMap: row.teleportMap,
        }),
      )
    }
    return freeze({
      version: 1,
      profile: 'source-critter-recurring-agenda-v1',
      contentIdentity: this.#identity,
      clockGameMs: c.root.scripts.clockMs,
      actors: freeze(actors),
    })
  }
  /** Scalar diagnostics only. This deliberately performs no Source/provider
   * review and exposes no retained Host, kernel, row, callback or capability. */
  readHostDiagnostics(): AuthorityOriginalNpcAgendaHostDiagnostics | null {
    check(apply(weakHas, brand, [this]), 'disposed or foreign agenda owner')
    const host = this.#planning && this.#diagnosticHost ? weak(this.#diagnosticHost) : undefined
    return host
      ? (apply(hostDiagnostics, undefined, [host]) as AuthorityOriginalNpcAgendaHostDiagnostics)
      : this.#planning
        ? null
        : this.#lastDiagnostics
  }
  prepareDueCallback(id: string): PreparedScriptTransaction | null {
    const c = this.#current()
    check(
      !this.#planning && size(this.#open) === 0 && size(this.#reactions) === 0 && size(this.#restores) === 0,
      'agenda callback is already reserved',
    )
    let index = -1
    for (let i = 0; i < c.rows.length; i++)
      if (c.rows[i]!.actor.sourcePath === id) {
        index = i
        break
      }
    check(index >= 0, 'unknown ordinary agenda actor')
    const source = c.rows[index]!,
      row = this.#rows[index]!,
      before = state(row.kernel),
      clock = c.root.scripts.clockMs
    if (before.nextDueGameMs === null || before.nextDueGameMs > clock) return null
    check(
      clock === (apply(calendarSnapshot, c.calendar, []) as ReturnType<OriginalCalendar['snapshot']>).clockGameMs,
      'actual accepted Script/calendar clock required',
    )
    const expected = { root: c.root, actor: source.actor, metadata: source.metadata }
    this.#lastDiagnostics = null
    this.#planning = true
    try {
      return apply(enginePrepare, c.root.scripts.engine, [
        (draft: ScriptTransactionDraft) => {
          check(this.#planning && size(this.#open) === 0, 'agenda callback reentrancy')
          const invocation: Invocation = {
              row,
              actor: source.actor,
              draft,
              kind: 'timer',
              teleportMap: row.teleportMap,
              permission: row.permission,
              phase: 'prepared',
            },
            oldPermission = row.permission,
            oldMap = row.teleportMap
          set(this.#open, draft, invocation)
          apply(weakAdd, this.#drafts, [draft])
          const validate = () => {
              this.#current()
              check(
                get(this.#open, draft) === invocation &&
                  row.permission ===
                    (invocation.phase === 'applied' || invocation.phase === 'published'
                      ? invocation.permission
                      : oldPermission),
                'agenda permission was superseded',
              )
            },
            release = () => {
              if (get(this.#open, draft) === invocation) remove(this.#open, draft)
            }
          draft.enlist(
            freeze({
              preflightApply: () => {
                validate()
                check(invocation.phase === 'prepared', 'agenda permission replay')
              },
              apply: () => {
                validate()
                check(invocation.phase === 'prepared', 'agenda permission replay')
                writeMap(row, source.actor, invocation.teleportMap)
                row.permission = invocation.permission
                invocation.phase = 'applied'
              },
              preflightRollback: () => {
                validate()
                check(
                  invocation.phase === 'prepared' || invocation.phase === 'applied',
                  'agenda permission undo replay',
                )
              },
              rollback: () => {
                validate()
                check(
                  invocation.phase === 'prepared' || invocation.phase === 'applied',
                  'agenda permission undo replay',
                )
                writeMap(row, source.actor, oldMap)
                row.permission = oldPermission
                invocation.phase = 'undone'
              },
              publish: () => {
                validate()
                check(invocation.phase === 'applied', 'agenda permission not installed')
                invocation.phase = 'published'
                release()
              },
              discard: () => {
                if (invocation.phase === 'discarded' || invocation.phase === 'published') return
                validate()
                check(invocation.phase !== 'applied', 'rewind agenda permission before disposal')
                invocation.phase = 'discarded'
                release()
              },
            }),
          )
          const host = createAuthorityOriginalNpcAgendaHost(
            this,
            expected,
            draft,
            source.owners.options.route,
            row.kernel,
          )
          this.#diagnosticHost = new AgendaWeakRef(host)
          let prepared: ReturnType<OriginalNpcAgenda['prepareNative']>
          try {
            prepared = apply(kernelPrepare, row.kernel, [clock, host]) as ReturnType<OriginalNpcAgenda['prepareNative']>
          } finally {
            try {
              this.#lastDiagnostics = apply(hostDiagnostics, undefined, [
                host,
              ]) as AuthorityOriginalNpcAgendaHostDiagnostics
            } finally {
              this.#diagnosticHost = null
            }
          }
          check(prepared, 'due agenda callback omitted')
          draft.enlist(prepared)
        },
        { scriptId: 'engine:source-npc-agenda:' + id, line: 0, operation: 'native-recurring-event10' },
      ])
    } finally {
      this.#diagnosticHost = null
      this.#planning = false
    }
  }
  /** Same-draft4A84F0. A genuine active damage owner grants only this actor's
   * reaction. Coalesce physical cache ownership per actor while allowing every
   * ordered reaction across multiple damage calls/targets in the same draft. */
  stageDamageReaction(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    const c = this.#current()
    assertAuthoritySourceNpcScriptDamageCoordinator(coordinator, c.root.resources, actor, draft)
    const parent = get(this.#open, draft),
      parentHost = this.#diagnosticHost && weak(this.#diagnosticHost),
      wasPlanning = this.#planning,
      previousHost = this.#diagnosticHost
    check(
      size(this.#restores) === 0 &&
        (size(this.#reactions) === 0 || contains(this.#reactions, draft)) &&
        (wasPlanning
          ? parent &&
            parent.phase === 'prepared' &&
            parentHost &&
            isOriginalNpcAgendaNativeInvocation(parent.row.kernel, parentHost)
          : size(this.#open) === 0),
      'immediate AI requires its own draft or the actual running same-draft native callback',
    )
    apply(assertDraft, c.root.scripts.engine, [draft])
    let index = -1
    for (let i = 0; i < c.rows.length; i++)
      if (c.rows[i]!.actor === actor) {
        check(index === -1, 'ambiguous immediate actor')
        index = i
      }
    check(index >= 0, 'immediate AI requires its actual enrolled Source actor')
    const source = c.rows[index]!,
      row = this.#rows[index]!,
      expected = { root: c.root, actor, metadata: source.metadata }
    let batch = get(this.#reactions, draft),
      work: Invocation | undefined
    // A reaction to the recurring actor shares its ONE physical map-cache
    // participant. Other actors retain their own cache participant. Search the
    // real invocation stack so A -> B -> A does not create a second writer.
    for (let ancestor = parent; ancestor; ancestor = ancestor.parent)
      if (ancestor.row === row) {
        work = ancestor.cache ?? ancestor
        break
      }
    work ??= batch && get(batch, row)
    if (!work) {
      if (!batch) {
        batch = new AgendaMap()
        set(this.#reactions, draft, batch)
      }
      work = {
        row,
        actor,
        draft,
        kind: 'reaction',
        teleportMap: row.teleportMap,
        permission: row.permission,
        phase: 'prepared',
      }
      set(batch, row, work)
      const actual = work,
        plans = batch,
        oldPermission = row.permission,
        oldMap = row.teleportMap,
        validate = () => {
          this.#current()
          check(
            get(this.#reactions, draft) === plans &&
              get(plans, row) === actual &&
              row.permission === oldPermission &&
              row.teleportMap ===
                (actual.phase === 'applied' || actual.phase === 'published' ? actual.teleportMap : oldMap),
            'immediate AI cache work was superseded',
          )
        },
        release = () => {
          if (get(plans, row) === actual) remove(plans, row)
          if (size(plans) === 0 && get(this.#reactions, draft) === plans) remove(this.#reactions, draft)
        }
      draft.enlist(
        freeze({
          preflightApply: () => {
            validate()
            check(actual.phase === 'prepared', 'immediate AI apply replay')
          },
          apply: () => {
            validate()
            check(actual.phase === 'prepared', 'immediate AI apply replay')
            writeMap(row, actor, actual.teleportMap)
            row.teleportMap = actual.teleportMap
            actual.phase = 'applied'
          },
          preflightRollback: () => {
            validate()
            check(actual.phase === 'prepared' || actual.phase === 'applied', 'immediate AI undo replay')
          },
          rollback: () => {
            validate()
            check(actual.phase === 'prepared' || actual.phase === 'applied', 'immediate AI undo replay')
            writeMap(row, actor, oldMap)
            row.teleportMap = oldMap
            actual.phase = 'undone'
          },
          publish: () => {
            validate()
            check(actual.phase === 'applied', 'immediate AI publication before apply')
            actual.phase = 'published'
            release()
          },
          discard: () => {
            if (actual.phase === 'discarded' || actual.phase === 'published') return
            validate()
            check(actual.phase !== 'applied', 'rewind immediate AI before disposal')
            actual.phase = 'discarded'
            release()
          },
        }),
      )
    }
    check(work.phase === 'prepared', 'immediate AI cannot reuse installed work')
    const child: Invocation = { ...work, kind: 'reaction', cache: work, ...(parent ? { parent } : {}) }
    this.#planning = true
    set(this.#open, draft, child)
    apply(weakAdd, this.#drafts, [draft])
    this.#lastDiagnostics = null
    try {
      const host = createAuthorityOriginalNpcAgendaHost(this, expected, draft, source.owners.options.route, row.kernel)
      this.#diagnosticHost = new AgendaWeakRef(host)
      try {
        apply(engineNativeEffect, c.root.scripts.engine, [
          draft,
          () => apply(kernelReaction, row.kernel, parent ? [host, parent.row.kernel, parentHost] : [host]),
        ])
      } finally {
        try {
          this.#lastDiagnostics = apply(hostDiagnostics, undefined, [host]) as AuthorityOriginalNpcAgendaHostDiagnostics
        } finally {
          this.#diagnosticHost = null
        }
      }
    } finally {
      if (parent) set(this.#open, draft, parent)
      else remove(this.#open, draft)
      this.#planning = wasPlanning
      this.#diagnosticHost = previousHost
    }
  }
  advance(): boolean {
    const c = this.#current()
    check(
      !this.#planning && size(this.#open) === 0 && size(this.#reactions) === 0 && size(this.#restores) === 0,
      'agenda service is busy',
    )
    const due = list<{ index: number; due: number }>()
    for (let index = 0; index < this.#rows.length; index++) {
      const saved = state(this.#rows[index]!.kernel)
      if (saved.nextDueGameMs !== null && saved.nextDueGameMs <= c.root.scripts.clockMs)
        append(due, { index, due: saved.nextDueGameMs })
    }
    apply(sort, due, [(a: (typeof due)[number], b: (typeof due)[number]) => a.due - b.due || a.index - b.index])
    let changed = false
    for (let i = 0; i < due.length; i++) {
      const value = due[i]!,
        tx = apply(prepareDue, this, [c.rows[value.index]!.actor.sourcePath]) as PreparedScriptTransaction | null
      if (!tx) continue
      tx.commit()
      tx.flushEffects()
      check(tx.publicationErrors.length === 0, 'committed agenda publication failed')
      changed = true
    }
    return changed
  }
  prepareRestore(
    value: unknown,
    clockGameMs: number,
  ): Readonly<{ token: object; transaction: PreparedAuthorityOriginalNpcAgendaRestore }> {
    const c = this.#current()
    check(
      !this.#planning &&
        size(this.#open) === 0 &&
        size(this.#reactions) === 0 &&
        size(this.#restores) === 0 &&
        c.restoreSnapshot === value &&
        c.restoreClockGameMs === clockGameMs,
      'actual Server agenda restore window required',
    )
    exact(value, ['version', 'profile', 'contentIdentity', 'clockGameMs', 'actors'])
    check(
      data(value, 'version') === 1 &&
        data(value, 'profile') === 'source-critter-recurring-agenda-v1' &&
        data(value, 'contentIdentity') === this.#identity &&
        data(value, 'clockGameMs') === clockGameMs,
      'saved agenda world differs',
    )
    const actors = data(value, 'actors')
    check(
      array(actors) &&
        !isProxy(actors) &&
        actors.length === this.#rows.length &&
        keys(actors).length === actors.length + 1,
      'complete dense saved agenda roster required',
    )
    const next: AuthorityOriginalNpcAgendaSnapshot['actors'][number][] = [],
      prepared = list<PreparedScriptParticipant>(),
      before = list<AuthorityOriginalNpcAgendaPermission | null>(),
      beforeMaps = list<number>()
    for (let i = 0; i < this.#rows.length; i++) {
      append(before, this.#rows[i]!.permission)
      append(beforeMaps, this.#rows[i]!.teleportMap)
    }
    try {
      for (let i = 0; i < this.#rows.length; i++) {
        const saved = data(actors, string(i))
        exact(saved, ['id', 'state', 'permission', 'teleportMap'])
        const row = this.#rows[i]!,
          id = c.rows[i]!.actor.sourcePath
        check(data(saved, 'id') === id, 'saved agenda roster order differs')
        const savedState = apply(kernelValidate, row.kernel, [
            data(saved, 'state'),
            clockGameMs,
          ]) as OriginalNpcAgendaSnapshot,
          p = permission(data(saved, 'permission'))
        // Immediate damage AI can populate F3 before the first recurring callback,
        // and even while its last Heartbeat permission is false. F3 stores the map,
        // not the history of which native entry point first queried it.
        const teleportMap = data(saved, 'teleportMap')
        check(
          word(teleportMap) &&
            (teleportMap === row.mapField.initial || (row.mapField.initial === 0 && teleportMap === this.#nativeMap)) &&
            (!p || savedState.callbacks > 0),
          'saved map cache or Heartbeat chronology differs',
        )
        append(next, freeze({ id, state: savedState, permission: p, teleportMap }))
        append(prepared, apply(kernelRestore, row.kernel, [savedState, clockGameMs]) as PreparedScriptParticipant)
      }
    } catch (error) {
      for (let i = prepared.length - 1; i >= 0; i--) prepared[i]!.discard?.()
      throw error
    }
    const snapshot = freeze({
        version: 1,
        profile: 'source-critter-recurring-agenda-v1',
        contentIdentity: this.#identity,
        clockGameMs,
        actors: freeze(next),
      }) as AuthorityOriginalNpcAgendaSnapshot,
      token = freeze(create(null)) as object
    let phase: 'prepared' | 'applying' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared',
      started = 0
    const valid = () => {
        const now = this.#current()
        check(
          contains(this.#restores, token) &&
            now.restoreSnapshot === value &&
            now.restoreClockGameMs === clockGameMs &&
            now.restoreToken === token,
          'agenda restore window changed',
        )
      },
      transaction: PreparedAuthorityOriginalNpcAgendaRestore = {
        preflightApply: () => {
          valid()
          check(phase === 'prepared', 'agenda restore apply replay')
        },
        apply: () => {
          valid()
          check(phase === 'prepared', 'agenda restore apply replay')
          phase = 'applying'
          for (let i = 0; i < prepared.length; i++) {
            started = i + 1
            prepared[i]!.apply()
            writeMap(this.#rows[i]!, c.rows[i]!.actor, next[i]!.teleportMap)
            this.#rows[i]!.permission = next[i]!.permission
          }
          phase = 'applied'
        },
        preflightRollback: () => {
          valid()
          check(phase === 'prepared' || phase === 'applying' || phase === 'applied', 'agenda restore undo replay')
          for (let i = started - 1; i >= 0; i--) prepared[i]!.preflightRollback?.()
        },
        rollback: () => {
          valid()
          check(phase === 'prepared' || phase === 'applying' || phase === 'applied', 'agenda restore undo replay')
          for (let i = started - 1; i >= 0; i--) {
            prepared[i]!.rollback()
            writeMap(this.#rows[i]!, c.rows[i]!.actor, beforeMaps[i]!)
            this.#rows[i]!.permission = before[i]!
          }
          started = 0
          phase = 'undone'
        },
        publish: () => {
          valid()
          check(phase === 'applied', 'agenda restore not installed')
          for (let i = 0; i < prepared.length; i++) prepared[i]!.publish?.()
          phase = 'published'
        },
        discard: () => {
          if (phase === 'published' || phase === 'discarded') return
          valid()
          check(phase === 'prepared' || phase === 'undone', 'rewind agenda restore before disposal')
          for (let i = prepared.length - 1; i >= 0; i--) prepared[i]!.discard?.()
          phase = 'discarded'
        },
      }
    set(this.#restores, token, { snapshot, transaction })
    return freeze({ token, transaction })
  }
  bindRestore(
    token: object,
    generation: AuthorityOriginalSourceRestoreGeneration,
    transaction: object,
    proof: OriginalSocialNpcEquipmentRestore,
  ): void {
    const c = this.#current(),
      r = get(this.#restores, token)
    check(
      r &&
        !r.binding &&
        r.transaction === transaction &&
        c.restoreToken === token &&
        c.restoreTransaction === transaction,
      'actual agenda restore transaction required',
    )
    r.binding = freeze({ generation, proof })
  }
  readRestore(
    token: object,
    proof: OriginalSocialNpcEquipmentRestore,
    phase: Phase,
  ): Readonly<{
    root: AuthorityOriginalNpcScriptMovementRoot
    transaction: object
    generation: AuthorityOriginalSourceRestoreGeneration
    proof: OriginalSocialNpcEquipmentRestore
  }> {
    const c = this.#current(),
      r = get(this.#restores, token),
      b = r?.binding
    check(
      r && b && b.proof === proof && c.restoreToken === token && c.restoreTransaction === r.transaction,
      'actual bound agenda restore required',
    )
    const read = (readWorld ??= (
      require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    ).assertAuthorityOriginalNpcAgendaWorldRestore)
    read(c.root.world, this, c.root, token, b.generation, r.transaction, proof, phase)
    return freeze({ root: c.root, transaction: r.transaction, generation: b.generation, proof })
  }
  releaseRestore(token: object): void {
    check(remove(this.#restores, token), 'agenda restore already released')
  }
  dispose(): void {
    check(
      !this.#planning && size(this.#open) === 0 && size(this.#reactions) === 0 && size(this.#restores) === 0,
      'finish agenda work before disposal',
    )
    for (let i = 0; i < this.#rows.length; i++) apply(kernelDispose, this.#rows[i]!.kernel, [])
    this.#diagnosticHost = null
    this.#lastDiagnostics = null
    apply(weakDelete, brand, [this])
  }
}
const hostDiagnostics = readAuthorityOriginalNpcAgendaHostDiagnostics,
  ownerDiagnostics = AuthorityOriginalNpcAgenda.prototype.readHostDiagnostics,
  enrollment = AuthorityOriginalNpcAgenda.prototype.readEnrollment,
  invocation = AuthorityOriginalNpcAgenda.prototype.readInvocation,
  nativeKernel = AuthorityOriginalNpcAgenda.prototype.assertNativeKernel,
  storedMap = AuthorityOriginalNpcAgenda.prototype.storedMap,
  heartbeat = AuthorityOriginalNpcAgenda.prototype.recordHeartbeat,
  isDraft = AuthorityOriginalNpcAgenda.prototype.isDraft,
  restore = AuthorityOriginalNpcAgenda.prototype.readRestore,
  prepareRestore = AuthorityOriginalNpcAgenda.prototype.prepareRestore,
  bindRestore = AuthorityOriginalNpcAgenda.prototype.bindRestore,
  releaseRestore = AuthorityOriginalNpcAgenda.prototype.releaseRestore,
  advance = AuthorityOriginalNpcAgenda.prototype.advance,
  canRun = AuthorityOriginalNpcAgenda.prototype.canRunAi,
  snapshot = AuthorityOriginalNpcAgenda.prototype.snapshot,
  prepareDue = AuthorityOriginalNpcAgenda.prototype.prepareDueCallback,
  dispose = AuthorityOriginalNpcAgenda.prototype.dispose
export function readAuthorityOriginalNpcAgendaOwnerDiagnostics(
  owner: AuthorityOriginalNpcAgenda,
): AuthorityOriginalNpcAgendaHostDiagnostics | null {
  return apply(ownerDiagnostics, owner, [])
}
export function readAuthorityOriginalNpcAgendaEnrollment(
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
): AuthorityOriginalNpcAgendaEnrollment {
  return apply(enrollment, owner, [expected])
}
export function readAuthorityOriginalNpcAgendaInvocation(
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcAgendaInvocation {
  return apply(invocation, owner, [expected, draft])
}
export function assertAuthorityOriginalNpcAgendaNativeKernel(
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  draft: ScriptTransactionDraft,
  kernel: OriginalNpcAgenda,
): void {
  apply(nativeKernel, owner, [expected, draft, kernel])
}
export function recordAuthorityOriginalNpcAgendaHeartbeat(
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  draft: ScriptTransactionDraft,
  scriptId: string | null,
  allowed: boolean,
): void {
  apply(heartbeat, owner, [expected, draft, scriptId, allowed])
}
export function readAuthorityOriginalNpcAgendaStoredMap(
  owner: AuthorityOriginalNpcAgenda,
  expected: AuthorityOriginalNpcAgendaExpected,
  draft: ScriptTransactionDraft,
): number {
  return apply(storedMap, owner, [expected, draft])
}
export function isAuthorityOriginalNpcAgendaDraft(
  owner: AuthorityOriginalNpcAgenda,
  draft: ScriptTransactionDraft,
): boolean {
  return apply(isDraft, owner, [draft])
}
export function readAuthorityOriginalNpcAgendaRestore(
  owner: AuthorityOriginalNpcAgenda,
  token: object,
  proof: OriginalSocialNpcEquipmentRestore,
  phase: Phase,
): ReturnType<AuthorityOriginalNpcAgenda['readRestore']> {
  return apply(restore, owner, [token, proof, phase])
}
export function prepareAuthorityOriginalNpcAgendaRestore(
  owner: AuthorityOriginalNpcAgenda,
  value: unknown,
  clockGameMs: number,
): ReturnType<AuthorityOriginalNpcAgenda['prepareRestore']> {
  return apply(prepareRestore, owner, [value, clockGameMs])
}
export function bindAuthorityOriginalNpcAgendaRestore(
  owner: AuthorityOriginalNpcAgenda,
  token: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
  transaction: object,
  proof: OriginalSocialNpcEquipmentRestore,
): void {
  apply(bindRestore, owner, [token, generation, transaction, proof])
}
export function releaseAuthorityOriginalNpcAgendaRestore(owner: AuthorityOriginalNpcAgenda, token: object): void {
  apply(releaseRestore, owner, [token])
}
export function advanceAuthorityOriginalNpcAgenda(owner: AuthorityOriginalNpcAgenda): boolean {
  return apply(advance, owner, [])
}
export function canAuthorityOriginalNpcAgendaRunAi(owner: AuthorityOriginalNpcAgenda, id: string): boolean | null {
  return apply(canRun, owner, [id])
}
export function disposeAuthorityOriginalNpcAgenda(owner: AuthorityOriginalNpcAgenda): void {
  apply(dispose, owner, [])
}
// Server wrappers expose DTOs or prepare the actual due callback. They do not
// reveal the private owner, accept a clock, or accept a caller-provided host.
let diagnosticsServer: typeof import('./AuthorityServer').readAuthorityOriginalNpcAgendaServerDiagnostics | undefined,
  snapshotServer: typeof import('./AuthorityServer').snapshotAuthorityOriginalNpcAgendaServer | undefined,
  prepareDueServer: typeof import('./AuthorityServer').prepareAuthorityOriginalNpcAgendaServerDueCallback | undefined
export function readAuthorityOriginalNpcAgendaDiagnostics(
  server: AuthorityServer,
): AuthorityOriginalNpcAgendaHostDiagnostics | null {
  const read = (diagnosticsServer ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .readAuthorityOriginalNpcAgendaServerDiagnostics)
  return read(server)
}
export function snapshotAuthorityOriginalNpcAgenda(server: AuthorityServer): AuthorityOriginalNpcAgendaSnapshot | null {
  const read = (snapshotServer ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .snapshotAuthorityOriginalNpcAgendaServer)
  return read(server)
}
export function prepareAuthorityOriginalNpcAgendaDueCallback(
  server: AuthorityServer,
  id: string,
): PreparedScriptTransaction | null {
  const prepare = (prepareDueServer ??= (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .prepareAuthorityOriginalNpcAgendaServerDueCallback)
  return prepare(server, id)
}
export function snapshotAuthorityOriginalNpcAgendaOwner(
  owner: AuthorityOriginalNpcAgenda,
): AuthorityOriginalNpcAgendaSnapshot {
  return apply(snapshot, owner, [])
}
export function prepareAuthorityOriginalNpcAgendaOwnerDueCallback(
  owner: AuthorityOriginalNpcAgenda,
  id: string,
): PreparedScriptTransaction | null {
  return apply(prepareDue, owner, [id])
}
const damageReaction = AuthorityOriginalNpcAgenda.prototype.stageDamageReaction
export function stageAuthorityOriginalNpcDamageReaction(
  owner: AuthorityOriginalNpcAgenda,
  coordinator: unknown,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  apply(damageReaction, owner, [coordinator, actor, draft])
}
