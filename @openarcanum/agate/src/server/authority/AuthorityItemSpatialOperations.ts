// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { originalGroundObjectOrderKey, type OriginalGroundOrderObject } from './OriginalGroundObjectOrder'
import type { AuthoritySpatialLifecycleOperation, AuthoritySpatialObjectState } from './AuthoritySpatialOperations'

type Point = readonly [number, number]
export type AuthorityItemSpatialKind =
  'pickup' | 'held-insert' | 'drop' | 'destroy' | 'birth' | AuthoritySpatialLifecycleOperation['kind']
/** Copied operation-time values, not a live field reader or allocation proof.
 * parent is the engine's effective ownership projection, not native raw58. */
export interface AuthorityItemSpatialState extends AuthoritySpatialObjectState {}
export type AuthorityItemSpatialOperation =
  | AuthoritySpatialLifecycleOperation
  | {
      readonly kind: 'pickup' | 'held-insert' | 'drop' | 'destroy' | 'birth'
      readonly actor: AuthorityEntity
      readonly from: AuthorityItemSpatialState | null
      readonly to: AuthorityItemSpatialState
    }
export interface AuthorityItemSpatialUnavailable {
  readonly actor: AuthorityEntity
  readonly kind: AuthorityItemSpatialKind
  readonly reason: string
}
/** These readonly plans are DATA. A consumer must authenticate actors, maps,
 * staged allocation provenance and operation continuity against its genuine
 * final candidate before admitting any loaded/Find operation. */
export interface AuthorityItemSpatialPlan {
  readonly nonce: object
  readonly operations: readonly AuthorityItemSpatialOperation[]
  readonly unavailable: readonly AuthorityItemSpatialUnavailable[]
}
interface DraftRows {
  readonly nonce: object
  readonly operations: AuthorityItemSpatialOperation[]
  readonly unavailable: AuthorityItemSpatialUnavailable[]
}
const SpatialWeakMap = WeakMap,
  spatialGet = WeakMap.prototype.get,
  spatialSet = WeakMap.prototype.set,
  spatialApply = Reflect.apply,
  spatialDefine = Object.defineProperty,
  spatialFreeze = Object.freeze
function spatialAppend<T>(rows: T[], value: T): void {
  spatialDefine(rows, rows.length, {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function spatialCopy<T>(rows: readonly T[]): readonly T[] {
  const copy: T[] = []
  for (let i = 0; i < rows.length; i++) spatialAppend(copy, rows[i]!)
  return spatialFreeze(copy)
}
const NAMES =
  'Wall Portal Container Scenery Projectile Weapon Ammo Armor Gold Food Scroll Key Keyring Written Generic Pc Npc Trap'.split(
    ' ',
  )
const FLAGS =
  'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
    ' ',
  )
const SCENERY =
  'NoAutoAnimate Busted Nocturnal MarksTownmap IsFire Respawnable SoundSmall SoundMedium SoundExtraLarge UnderAll Respawning'.split(
    ' ',
  )
const KINDS: readonly AuthorityItemSpatialKind[] = [
  'pickup',
  'held-insert',
  'drop',
  'destroy',
  'birth',
  'admit',
  'find-attach',
  'facts',
  'flat',
  'offset',
  'world-entry',
]
const LIMIT = 65536
function fail(detail: string): never {
  throw Object.assign(new Error(`Item spatial operation: ${detail}`), { code: 'UNSUPPORTED_ITEM_SPATIAL_OPERATION' })
}
function point(value: readonly number[]): Point {
  if (
    !Array.isArray(value) ||
    types.isProxy(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length !== 2 ||
    Reflect.ownKeys(value).length !== 3
  )
    return fail('exact signed32 coordinate pair required')
  const values: number[] = []
  for (let index = 0; index < 2; index++) {
    const row = Object.getOwnPropertyDescriptor(value, String(index)),
      number = row?.value
    if (
      !row ||
      !Object.hasOwn(row, 'value') ||
      !Number.isInteger(number) ||
      number < -0x80000000 ||
      number > 0x7fffffff
    )
      return fail('exact signed32 coordinate pair required')
    values.push(number)
  }
  return spatialFreeze([values[0]!, values[1]!])
}
function bits(flags: Iterable<string>, names: readonly string[]): number {
  let word = 0
  for (const name of flags) {
    const index = names.indexOf(name)
    if (index < 0) return fail(`unknown native flag ${name}`)
    word = (word | (2 ** index)) >>> 0
  }
  return word
}
function copyState(value: AuthorityItemSpatialState): AuthorityItemSpatialState {
  if (
    !value?.map ||
    (value.parent !== null && (typeof value.parent !== 'string' || !value.parent || value.parent.length > 2048))
  )
    return fail('map and effective parent required')
  const location = point(value.location),
    offset = point(value.offset),
    source = value.facts
  if (!source || types.isProxy(source)) return fail('copied ordering facts required')
  const facts = spatialFreeze({
    id: source.id,
    type: source.type,
    baseFlags: source.baseFlags,
    screenOffset: point(source.screenOffset),
    currentArtId: source.currentArtId,
    ...(source.sceneryFlags === undefined ? {} : { sceneryFlags: source.sceneryFlags }),
  })
  originalGroundObjectOrderKey(facts)
  if (facts.screenOffset[0] !== offset[0] || facts.screenOffset[1] !== offset[1])
    return fail('offset and ordering facts differ')
  return spatialFreeze({ map: value.map, location, offset, parent: value.parent, facts })
}
/** Capture full named FLAGS with authoritative candidate overlays. Unknown AID
 * stays null for non-Wall/Portal; no raw0 or missing offset is invented. */
export function captureAuthorityItemSpatialState(
  actor: AuthorityEntity,
  state: {
    map: AuthorityMap
    location: Point
    offset: Point
    parent: string | null
    inventory: boolean
    destroyed: boolean
    off: boolean
    /** Exact source/operation-time flags for an earlier birth prefix. When
     * provided, later runtime Wading must not be backdated into that prefix. */
    baseFlags?: readonly string[]
  },
): AuthorityItemSpatialState {
  if (!actor?.base || [state.inventory, state.destroyed, state.off].some(value => typeof value !== 'boolean'))
    return fail('exact actor and candidate flags required')
  const type = NAMES.indexOf(actor.base.type === 'KeyRing' ? 'Keyring' : actor.base.type)
  if (type < 0) return fail('unreviewed native object type')
  let baseFlags = bits(state.baseFlags ?? actor.base.flags, FLAGS)
  baseFlags = (state.inventory ? baseFlags | 0x1000 : baseFlags & ~0x1000) >>> 0
  baseFlags = (state.destroyed ? baseFlags | 1 : baseFlags & ~1) >>> 0
  baseFlags = (state.off ? baseFlags | 2 : baseFlags & ~2) >>> 0
  if (state.baseFlags === undefined && typeof actor.terrainWading === 'boolean')
    baseFlags = (actor.terrainWading ? baseFlags | 0x20000 : baseFlags & ~0x20000) >>> 0
  const current = actor.visual?.getCurrent(),
    raw = current?.rawId
  const currentArtId = raw === undefined ? null : raw
  if (currentArtId !== null && (!Number.isInteger(currentArtId) || currentArtId < 0 || currentArtId > 0xffffffff))
    return fail('current ART must be an exact DWORD or absent')
  if (type === 3 && !actor.scenery?.flags) return fail('Scenery ordering flags unavailable')
  return copyState({
    map: state.map,
    location: state.location,
    offset: state.offset,
    parent: state.parent,
    facts: {
      id: actor.id,
      type,
      baseFlags,
      screenOffset: state.offset,
      currentArtId,
      ...(type === 3 ? { sceneryFlags: bits(actor.scenery!.flags, SCENERY) } : {}),
    },
  })
}

/** Detached structural copy only. This deliberately does not authenticate the
 * actor or map, and must not be treated as a branded execution capability. */
export function copyAuthorityItemSpatialOperation(input: AuthorityItemSpatialOperation): AuthorityItemSpatialOperation {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input))
  )
    return fail('invalid operation shape')
  const kind = Object.getOwnPropertyDescriptor(input, 'kind')
  if (!kind || !Object.hasOwn(kind, 'value')) return fail('invalid operation shape')
  const fields =
    kind.value === 'world-entry' ? ['kind', 'actor', 'from', 'to', 'loadedAt'] : ['kind', 'actor', 'from', 'to']
  if (
    Reflect.ownKeys(input).length !== fields.length ||
    fields.some(key => {
      const field = Object.getOwnPropertyDescriptor(input, key)
      return !field || !Object.hasOwn(field, 'value')
    }) ||
    !KINDS.includes(input.kind) ||
    !input.actor ||
    (input.kind === 'birth' || input.kind === 'admit' ? input.from !== null : input.from === null)
  )
    return fail('invalid operation shape')
  const copied = {
    kind: input.kind,
    actor: input.actor,
    from: input.from === null ? null : copyState(input.from),
    to: copyState(input.to),
  }
  if (input.kind === 'world-entry') {
    const target = input.loadedAt
    if (
      !target ||
      types.isProxy(target) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(target)) ||
      Reflect.ownKeys(target).length !== 2 ||
      ['map', 'location'].some(key => {
        const field = Object.getOwnPropertyDescriptor(target, key)
        return !field || !Object.hasOwn(field, 'value')
      }) ||
      !target.map
    )
      return fail('exact world-entry loaded target required')
    return spatialFreeze({
      ...copied,
      kind: 'world-entry',
      from: copied.from!,
      loadedAt: spatialFreeze({ map: target.map, location: point(target.location) }),
    })
  }
  return spatialFreeze(copied) as AuthorityItemSpatialOperation
}

/** A direct command has no ScriptEngine draft. Its own copied sequence uses
 * the same data contract and a fresh nonce, without minting any authority. */
export function captureAuthorityItemSpatialPlan(
  operations: readonly AuthorityItemSpatialOperation[],
  unavailable: readonly AuthorityItemSpatialUnavailable[] = [],
): AuthorityItemSpatialPlan {
  if (
    !Array.isArray(operations) ||
    types.isProxy(operations) ||
    operations.length > LIMIT ||
    Reflect.ownKeys(operations).length !== operations.length + 1 ||
    !Array.isArray(unavailable) ||
    types.isProxy(unavailable) ||
    Reflect.ownKeys(unavailable).length !== unavailable.length + 1 ||
    operations.length + unavailable.length > LIMIT
  )
    return fail('bounded dense direct operation sequence required')
  const missing = unavailable.map(row => {
    if (
      !row ||
      !row.actor ||
      !KINDS.includes(row.kind) ||
      typeof row.reason !== 'string' ||
      !row.reason ||
      row.reason.length > 512
    )
      return fail('invalid unavailable operation')
    return spatialFreeze({ actor: row.actor, kind: row.kind, reason: row.reason })
  })
  return spatialFreeze({
    nonce: spatialFreeze({}),
    operations: spatialFreeze(operations.map(copyAuthorityItemSpatialOperation)),
    unavailable: spatialFreeze(missing),
  })
}

/** Append-only per-draft data producer. It never invokes draft capabilities;
 * the ownership writer owns the fault boundary. Reading after draft revocation
 * is safe and does not confer authority on a retained plan or nonce. */
export default class AuthorityItemSpatialOperations {
  readonly #drafts = new SpatialWeakMap<ScriptTransactionDraft, DraftRows>()
  #rows(draft: ScriptTransactionDraft): DraftRows {
    let rows = spatialApply(spatialGet, this.#drafts, [draft]) as DraftRows | undefined
    if (!rows) {
      rows = { nonce: spatialFreeze({}), operations: [], unavailable: [] }
      spatialApply(spatialSet, this.#drafts, [draft, rows])
    }
    return rows
  }
  append(draft: ScriptTransactionDraft, input: AuthorityItemSpatialOperation): void {
    const operation = copyAuthorityItemSpatialOperation(input)
    const rows = this.#rows(draft)
    if (rows.operations.length + rows.unavailable.length >= LIMIT)
      return fail('operation plan exceeds modern admission bound')
    spatialAppend(rows.operations, operation)
  }
  unavailable(
    draft: ScriptTransactionDraft,
    actor: AuthorityEntity,
    kind: AuthorityItemSpatialKind,
    reason: string,
  ): void {
    if (!actor || !KINDS.includes(kind) || typeof reason !== 'string' || !reason || reason.length > 512)
      return fail('unavailable operation requires a bounded reason')
    const rows = this.#rows(draft)
    if (rows.operations.length + rows.unavailable.length >= LIMIT)
      return fail('operation plan exceeds modern admission bound')
    spatialAppend(rows.unavailable, spatialFreeze({ actor, kind, reason }))
  }
  read(draft: ScriptTransactionDraft): AuthorityItemSpatialPlan {
    const rows = this.#rows(draft)
    return spatialFreeze({
      nonce: rows.nonce,
      operations: spatialCopy(rows.operations),
      unavailable: spatialCopy(rows.unavailable),
    })
  }
}
