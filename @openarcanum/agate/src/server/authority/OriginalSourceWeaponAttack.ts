// SPDX-License-Identifier: GPL-3.0-or-later
/** Read-only native Source fields. This module grants no wield, target,
 * attack, mutation, projectile, draft or cached Source-verdict permission. */
import { types } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import Manager, {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../shared/entity/Manager'
import { readOwnedRegistryProperty, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import type { OriginalSparseArray } from '@openarcanum/original-formats/maps/OriginalObject'
import type { ItemEntity } from './AuthorityTypes'
import { assertOriginalGroundSources, type OriginalGroundSources } from './OriginalGroundSources'
import {
  readOriginalRuntimeInitialRows,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeInitialRows,
} from './OriginalRuntimeReferences'
import InventoryOwnership, { type GoldOwnershipUniverse, type ItemRecord } from './InventoryOwnership'
import OriginalMerchantInventoryHost, {
  readOriginalMerchantWeaponAttackRecord,
  type OriginalMerchantWeaponAttackRecord,
} from './OriginalMerchantInventoryHost'
import AuthorityRuntimeReferences, {
  isAuthorityRuntimeReferenceAllocationTableMetadataCurrent,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningPoint,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'

// OriginalObject's native field header: base CURRENT_AID=1; item87..109;
// Weapon112..140. These are raw signed field values, including AID sentinels.
const scalarNames = Object.freeze([
  'CURRENT_AID',
  'ITEM_FLAGS',
  'ITEM_INV_AID',
  'ITEM_USE_AID_FRAGMENT',
  'ITEM_MAGIC_TECH_COMPLEXITY',
  'ITEM_SPELL_1',
  'WEAPON_FLAGS',
  'WEAPON_PAPER_DOLL_AID',
  'WEAPON_BONUS_TO_HIT',
  'WEAPON_MAGIC_HIT_ADJ',
  'WEAPON_SPEED_FACTOR',
  'WEAPON_MAGIC_SPEED_ADJ',
  'WEAPON_RANGE',
  'WEAPON_MAGIC_RANGE_ADJ',
  'WEAPON_MIN_STRENGTH',
  'WEAPON_MAGIC_MIN_STRENGTH_ADJ',
  'WEAPON_AMMO_TYPE',
  'WEAPON_AMMO_CONSUMPTION',
  'WEAPON_MISSILE_AID',
  'WEAPON_VISUAL_EFFECT_AID',
  'WEAPON_CRIT_HIT_CHART',
  'WEAPON_MAGIC_CRIT_HIT_CHANCE',
  'WEAPON_MAGIC_CRIT_HIT_EFFECT',
  'WEAPON_CRIT_MISS_CHART',
  'WEAPON_MAGIC_CRIT_MISS_CHANCE',
  'WEAPON_MAGIC_CRIT_MISS_EFFECT',
] as const)
export type OriginalWeaponAttackScalar = (typeof scalarNames)[number]
export interface OriginalWeaponAttackArray {
  /** Resolved source array, not a claim that the MOB itself overrides PRO. */
  readonly raw: OriginalSparseArray | null
  /** Native4072D0 ->408BB0 ->4E4180/4E76C0: five signed getter results.
   * Null arrays and absent indices return0; explicit zero remains in raw. */
  readonly nativeValues: readonly [number, number, number, number, number]
}
export interface OriginalSourceWeaponAttackFacts {
  readonly profile: 'original-source-weapon-attack-fields-v1'
  readonly sourceId: string
  readonly objectId: string
  readonly allocationId: string
  readonly prototypeId: number
  readonly contentIdentity: string
  readonly sourceSha256: string
  readonly prototypeSha256: string
  readonly integers: Readonly<Record<OriginalWeaponAttackScalar, number>>
  readonly damageLower: OriginalWeaponAttackArray
  readonly damageUpper: OriginalWeaponAttackArray
  readonly magicDamageAdjustment: OriginalWeaponAttackArray
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  define = Object.defineProperty,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  isProxy = types.isProxy,
  isInteger = Number.isInteger,
  isArray = Array.isArray,
  getPrototype = Object.getPrototypeOf,
  NativeSet = Set,
  setValues = Set.prototype.values,
  setSize = descriptor(NativeSet.prototype, 'size')!.get!,
  setNext = descriptor(getPrototype(apply(setValues, new NativeSet(), [])), 'next')!.value,
  create = Object.create,
  charCode = String.prototype.charCodeAt,
  stringSlice = String.prototype.slice,
  stringLower = String.prototype.toLowerCase,
  iteratorKey = Symbol.iterator,
  assign = Object.assign,
  NativeError = Error,
  mapGet = registryMapGet,
  referenceOwner = AuthorityRuntimeReferences.isOrdinaryRoutePrefixOwner,
  referenceRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  referenceMember = AuthorityRuntimeReferences.prototype.allocationFor,
  hostMetadata = OriginalMerchantInventoryHost.prototype.assertSourceWorldMetadata,
  ownershipView = InventoryOwnership.prototype.itemView,
  readRecord = readOriginalMerchantWeaponAttackRecord,
  tableCurrent = isAuthorityRuntimeReferenceAllocationTableMetadataCurrent,
  NativeAggregate = AggregateError,
  arrayIterator = Array.prototype[Symbol.iterator]
function fail(message: string): never {
  throw assign(new NativeError('Original Source weapon attack fields: ' + message), {
    code: 'UNSUPPORTED_ORIGINAL_WEAPON_SOURCE',
  })
}
function check(value: unknown, message: string): asserts value {
  if (!value) fail(message)
}
function object(value: unknown): value is object {
  return !!value && typeof value === 'object' && !isProxy(value)
}
function own(value: unknown, key: PropertyKey): unknown {
  check(object(value), 'actual own-DATA object required')
  const d = descriptor(value, key)
  check(d && hasOwn(d, 'value'), 'own-DATA field required: ' + String(key))
  return d.value
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'explicit signed32 native field required',
  )
  return value
}
function unsigned(value: unknown): number {
  check(typeof value === 'number' && isInteger(value) && value >= 0 && value <= 0xffffffff, 'explicit DWORD required')
  return value
}
function append<T>(rows: T[], value: T): void {
  define(rows, '' + rows.length, {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function errors(first: unknown, second: unknown): AggregateError {
  const rows = [first, second]
  define(rows, iteratorKey, { __proto__: null, value: arrayIterator } as PropertyDescriptor)
  return new NativeAggregate(rows, 'Source weapon read and independent close failed')
}
function hex32(bytes: unknown): number {
  check(typeof bytes === 'string' && bytes.length === 8, 'exact four-byte native array entry required')
  let word = 0
  for (let byte = 0; byte < 4; byte++) {
    let next = 0
    for (let nibble = 0; nibble < 2; nibble++) {
      const c = apply(charCode, bytes, [byte * 2 + nibble]) as number,
        digit = c >= 48 && c <= 57 ? c - 48 : c >= 97 && c <= 102 ? c - 87 : c >= 65 && c <= 70 ? c - 55 : -1
      check(digit >= 0, 'hex native array entry required')
      next = next * 16 + digit
    }
    word = (word | (next << (byte * 8))) >>> 0
  }
  return word | 0
}
function readArray(input: unknown, recipe: AuthorityRawPlanningData): OriginalWeaponAttackArray {
  const values: [number, number, number, number, number] = [0, 0, 0, 0, 0]
  if (input === null) return freeze({ raw: null, nativeValues: freeze(values) })
  const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key)
  check(
    object(input) && field(input, 'kind') === 'sparse-array' && field(input, 'elementSize') === 4,
    'native a4 Source array required',
  )
  const bitset = unsigned(field(input, 'serializedBitsetId')),
    sourceMask = readAuthorityRawPlanningArray(recipe, field(input, 'mask')),
    sourceEntries = readAuthorityRawPlanningArray(recipe, field(input, 'entries'))
  check(sourceMask.length <= 64 && sourceEntries.length <= 2048, 'bounded native weapon array required')
  const mask: number[] = [],
    entries: { slot: number; bytes: string; value: string }[] = []
  let count = 0
  for (let i = 0; i < sourceMask.length; i++) {
    const value = unsigned(sourceMask[i])
    append(mask, value)
    for (let bit = 0; bit < 32; bit++) if (((value >>> bit) & 1) !== 0) count++
  }
  check(count === sourceEntries.length, 'native sparse mask/entry count differs')
  let previous = -1
  for (let i = 0; i < sourceEntries.length; i++) {
    const row = sourceEntries[i],
      slot = field(row, 'slot'),
      bytes = field(row, 'bytes'),
      value = field(row, 'value')
    check(
      typeof slot === 'number' &&
        isInteger(slot) &&
        slot > previous &&
        slot >= 0 &&
        slot < sourceMask.length * 32 &&
        ((mask[slot >>> 5]! >>> (slot & 31)) & 1) !== 0,
      'ordered native sparse slot differs',
    )
    const decoded = hex32(bytes)
    check(value === bytes, 'native a4 bytes/value differs')
    previous = slot
    append(entries, freeze({ slot, bytes: bytes as string, value: bytes as string }))
    if (slot < 5) values[slot] = decoded
  }
  const raw: OriginalSparseArray = freeze({
    kind: 'sparse-array',
    elementSize: 4,
    serializedBitsetId: bitset,
    mask: freeze(mask),
    entries: freeze(entries),
  })
  return freeze({ raw, nativeValues: freeze(values) })
}
/** A full Source call must succeed before this DATA-only temporal snapshot.
 * The immutable Source document supplies structure, never replacement values
 * or permission. Hold every reached physical input through the LAST provider. */
function capturePhysicalShape(actual: unknown, shape: unknown, recipe: AuthorityRawPlanningData, depth = 0): void {
  check(depth <= 24, 'bounded physical Source shape required')
  if (shape === null || typeof shape !== 'object') return
  // The reached Raw Record/Array/Point/Flags reader below authenticates
  // physical component proxies. The non-Proxy policy for canonical owners,
  // entity/Manager headers and immutable native Source records is unchanged.
  check(actual !== null && typeof actual === 'object', 'actual Source component shape required')
  if (isArray(shape)) {
    const expected = readAuthorityRawPlanningArray(recipe, shape)
    if (isArray(actual)) {
      const current = readAuthorityRawPlanningArray(recipe, actual)
      check(current.length === expected.length, 'physical Source array length changed')
      for (let i = 0; i < expected.length; i++) capturePhysicalShape(current[i], expected[i], recipe, depth + 1)
    } else if (expected.length === 2 && typeof expected[0] === 'number' && typeof expected[1] === 'number') {
      readAuthorityRawPlanningPoint(recipe, actual)
    } else {
      for (let i = 0; i < expected.length; i++)
        check(typeof expected[i] === 'string', 'unsupported non-DATA physical Source array')
      // Source has already admitted the current overlay (e.g. copied Dynamic).
      // Capture actual native Set DATA only as a temporal before-image, never
      // as flag permission. Full Source runs again independently below.
      const backing = readAuthorityRawPlanningField(recipe, actual, '_set'),
        count = apply(setSize, backing, []) as number,
        names: string[] = []
      check(
        typeof count === 'number' && isInteger(count) && count >= 0 && count <= 32,
        'bounded actual Source flag Set required',
      )
      const iterator = apply(setValues, backing, [])
      for (let i = 0; i <= count; i++) {
        const next = apply(setNext, iterator, []),
          done = own(next, 'done')
        if (done === true) {
          check(i === count, 'physical flag Set changed during capture')
          break
        }
        const value = own(next, 'value')
        check(done === false && i < count && typeof value === 'string', 'actual native string flag required')
        append(names, value)
      }
      readAuthorityRawPlanningFlags(recipe, actual, names)
    }
    return
  }
  readAuthorityRawPlanningRecord(recipe, actual)
  const entries = readAuthorityRawPlanningRecord(recipe, shape)
  for (let i = 0; i < entries.length; i++) {
    const pair = entries[i]!,
      current = readAuthorityRawPlanningField(recipe, actual, pair[0])
    capturePhysicalShape(current, pair[1], recipe, depth + 1)
  }
}
/** Private decoder only. Source admission is mandatory at the defining public
 * entry below. Tests may lexically export this decoder in their own bundle. */
function decodeOriginalWeaponAttackFields(
  input: unknown,
  recipe: AuthorityRawPlanningData,
): Pick<OriginalSourceWeaponAttackFacts, 'integers' | 'damageLower' | 'damageUpper' | 'magicDamageAdjustment'> {
  check(object(input), 'actual native fields required')
  const integers = create(null) as Record<OriginalWeaponAttackScalar, number>
  for (let i = 0; i < scalarNames.length; i++) {
    const key = scalarNames[i]!
    define(integers, key, {
      __proto__: null,
      value: signed(readAuthorityRawPlanningField(recipe, input, key)),
      enumerable: true,
    } as PropertyDescriptor)
  }
  return freeze({
    integers: freeze(integers),
    damageLower: readArray(readAuthorityRawPlanningField(recipe, input, 'WEAPON_DAMAGE_LOWER_IDX'), recipe),
    damageUpper: readArray(readAuthorityRawPlanningField(recipe, input, 'WEAPON_DAMAGE_UPPER_IDX'), recipe),
    magicDamageAdjustment: readArray(
      readAuthorityRawPlanningField(recipe, input, 'WEAPON_MAGIC_DAMAGE_ADJ_IDX'),
      recipe,
    ),
  })
}

/** Current allocated Source only. Actual non-Weapon returns null after owner /
 * Reference closure. A Weapon with missing/stale Source throws; it never
 * becomes a default-valued weapon. No candidate/draft role is minted here. */
export function readOriginalSourceWeaponAttack(
  host: OriginalMerchantInventoryHost,
  ownership: InventoryOwnership,
  references: AuthorityRuntimeReferences,
  entity: ItemEntity,
  universe?: GoldOwnershipUniverse,
): OriginalSourceWeaponAttackFacts | null {
  check(
    object(host) && object(ownership) && object(references) && object(entity),
    'actual non-Proxy owners/entity required',
  )
  apply(hostMetadata, host, [ownership])
  check(apply(referenceOwner, AuthorityRuntimeReferences, [references]), 'actual Reference owner required')
  const recipe = createAuthorityRawPlanningData(),
    field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key)
  let manager: Manager | undefined,
    registry: ReadonlyMap<string, Entity> | undefined,
    stamp: EntityPlanningAllocationStamp | undefined,
    revision: object | undefined,
    selected: AuthorityRuntimeReferenceCandidateRow | null = null,
    source: OriginalMerchantWeaponAttackRecord | null = null,
    value: OriginalSourceWeaponAttackFacts | null = null,
    failed = false,
    fault: unknown
  const recordCurrent = (records: unknown, id: string, record: ItemRecord) =>
    check(
      own(ownership, 'items') === records &&
        mapGet(records as ReadonlyMap<string, ItemRecord>, id) === record &&
        own(record, 'entity') === entity,
      'selected Ownership record changed',
    )
  let closeRecord: (() => void) | undefined
  try {
    try {
      const id = field(entity, 'sourcePath'),
        runtimeId = field(entity, 'id'),
        base = field(entity, 'base'),
        item = field(entity, 'item'),
        map = field(entity, 'map'),
        actualManager = field(entity, 'manager'),
        records = field(ownership, 'items')
      check(
        typeof id === 'string' &&
          id.length > 0 &&
          typeof runtimeId === 'string' &&
          runtimeId.length > 0 &&
          base !== null &&
          typeof base === 'object' &&
          item !== null &&
          typeof item === 'object' &&
          object(map) &&
          object(actualManager),
        'actual item/allocation header required',
      )
      // Physical components may be genuine loader proxies. Raw's defining
      // node authenticates their private mint without invoking get traps;
      // arbitrary proxies still refuse. These values are not Source approval.
      field(base, 'type')
      field(item, 'parent')
      const record = mapGet(records as ReadonlyMap<string, ItemRecord>, id) as ItemRecord | undefined
      check(record && own(record, 'entity') === entity, 'actual selected Ownership item required')
      closeRecord = () => recordCurrent(records, id, record)
      const view = apply(ownershipView, ownership, [id]) as ReturnType<InventoryOwnership['itemView']>
      check(view?.entity === entity && !view.destroyed, 'actual current Ownership item required')
      manager = actualManager as Manager
      registry = (readOwnedRegistryProperty(manager, 'entities') ?? own(manager, 'entities')) as ReadonlyMap<
        string,
        Entity
      >
      stamp = captureManagerPlanningAllocation(manager, entity as unknown as Entity, registry)
      revision = apply(referenceRevision, references, []) as object
      selected = apply(referenceMember, references, [entity]) as AuthorityRuntimeReferenceCandidateRow | null
      const type = field(base, 'type'),
        prototype = field(base, 'prototype')
      check(
        selected &&
          selected.actor === entity &&
          selected.row.active &&
          selected.row.type === type &&
          selected.row.prototypeId === prototype,
        'actual active selected Reference allocation required',
      )
      if (type === 'Weapon') {
        const weapon = field(entity, 'weapon')
        check(weapon !== null && typeof weapon === 'object', 'actual Weapon component required')
        field(weapon, 'ammoType') // Raw private component admission only; native fields come from Source.
        source = apply(readRecord, undefined, [
          host,
          ownership,
          entity,
          universe,
        ]) as OriginalMerchantWeaponAttackRecord | null
        check(source && source.prototypeId === prototype, 'selected Weapon has no genuine original Source')
        const sourceParts = readAuthorityRawPlanningRecord(recipe, source.raw)
        for (let i = 0; i < sourceParts.length; i++) {
          const pair = sourceParts[i]!
          check(typeof pair[0] === 'string' && pair[0].length > 0, 'serialized Source component name required')
          const key = (apply(stringLower, pair[0][0]!, []) as string) + (apply(stringSlice, pair[0], [1]) as string)
          capturePhysicalShape(field(entity, key), pair[1], recipe)
        }
        const parsed = decodeOriginalWeaponAttackFields(source.fields, recipe)
        value = freeze({
          profile: 'original-source-weapon-attack-fields-v1',
          sourceId: source.sourceId,
          objectId: id,
          allocationId: runtimeId,
          prototypeId: source.prototypeId,
          contentIdentity: source.contentIdentity,
          sourceSha256: source.sourceSha256,
          prototypeSha256: source.prototypeSha256,
          integers: parsed.integers,
          damageLower: parsed.damageLower,
          damageUpper: parsed.damageUpper,
          magicDamageAdjustment: parsed.magicDamageAdjustment,
        })
      }
    } catch (error) {
      failed = true
      fault = error
    }
    const close = (body: () => void) => {
      try {
        body()
      } catch (error) {
        fault = failed ? errors(fault, error) : error
        failed = true
      }
    }
    if (selected)
      close(() => {
        const current = apply(referenceMember, references, [entity]) as AuthorityRuntimeReferenceCandidateRow | null
        check(
          current && current.actor === entity && current.row === selected!.row && current.row.active,
          'selected Reference Source changed',
        )
      })
    if (source)
      close(() => {
        const current = apply(readRecord, undefined, [
          host,
          ownership,
          entity,
          universe,
        ]) as OriginalMerchantWeaponAttackRecord | null
        check(
          current &&
            current.fields === source!.fields &&
            current.raw === source!.raw &&
            current.sourceId === source!.sourceId &&
            current.contentIdentity === source!.contentIdentity &&
            current.sourceSha256 === source!.sourceSha256 &&
            current.prototypeSha256 === source!.prototypeSha256 &&
            current.prototypeId === source!.prototypeId,
          'selected original weapon Source changed',
        )
      })
    if (revision)
      close(() =>
        check(
          apply(referenceRevision, references, []) === revision,
          'Reference allocation world changed during Source read',
        ),
      )
    // Every remaining close is callback-free metadata; no later supplier can
    // invalidate an earlier selected Source/Reference/allocation close.
    close(() => apply(hostMetadata, host, [ownership]))
    if (closeRecord) close(closeRecord)
    if (revision) close(() => check(tableCurrent(references, revision), 'Reference private allocation table expired'))
    close(() => assertAuthorityRawPlanningData(recipe))
    if (manager && registry && stamp)
      close(() => assertManagerPlanningAllocation(manager!, stamp!, entity as unknown as Entity, registry!))
    if (failed) throw fault
    return value
  } finally {
    try {
      if (manager && stamp) disposeManagerPlanningAllocation(manager, stamp)
    } finally {
      disposeAuthorityRawPlanningData(recipe)
    }
  }
}

/** Fixed map weapons have their own source census. Read effective MOB/PRO
 * fields even when the item never belonged to merchant stock or a generator.
 * The current ownership and Reference ledgers still decide if it can be used. */
export function readOriginalFixedWeaponAttack(
  sources: OriginalGroundSources,
  initial: OriginalRuntimeInitialRows,
  ownership: InventoryOwnership,
  references: AuthorityRuntimeReferences,
  entity: ItemEntity,
): OriginalSourceWeaponAttackFacts {
  check(object(ownership) && object(references) && object(entity), 'actual fixed weapon owners and item required')
  check(apply(referenceOwner, AuthorityRuntimeReferences, [references]), 'actual Reference owner required')
  assertOriginalGroundSources(sources)
  const manager = ownership.bindingMap.entityManager as unknown as Manager
  const rows = readOriginalRuntimeInitialRows(initial, manager, sources)
  const id = entity.sourcePath,
    mapId = entity.map.id
  const initialRow = rows.find(row => row.sourcePath === id && row.mapId === mapId)
  check(initialRow?.type === 'Weapon', 'actual retained fixed weapon Source required')
  const source = sources.maps
    .find(row => row.mapId === mapId)
    ?.proof.objects.find(row => row.census.relativePath === id)
  check(
    source?.census.type === 'Weapon' &&
      source.record.sourceSha256 === initialRow.sourceSha256 &&
      source.census.prototypeId === initialRow.prototypeId,
    'fixed Weapon census and Reference provenance differ',
  )
  const verify = () => {
    reviewOriginalRuntimeInitialRow(initial, initialRow.key, entity)
    const owned = apply(ownershipView, ownership, [id]) as ReturnType<InventoryOwnership['itemView']>
    const ref = apply(referenceMember, references, [entity]) as AuthorityRuntimeReferenceCandidateRow | null
    check(
      owned?.entity === entity &&
        !owned.destroyed &&
        ref?.actor === entity &&
        ref.row.active &&
        ref.row.type === 'Weapon' &&
        ref.row.prototypeId === initialRow.prototypeId,
      'actual current fixed weapon Ownership and Reference allocation required',
    )
    return ref.row
  }
  const before = verify()
  const recipe = createAuthorityRawPlanningData()
  try {
    capturePhysicalShape(
      readAuthorityRawPlanningField(recipe, entity, 'weapon'),
      source.projectedDocument.Weapon,
      recipe,
    )
    const parsed = decodeOriginalWeaponAttackFields(source.effectiveFields, recipe)
    check(verify() === before, 'fixed weapon Reference allocation changed')
    assertAuthorityRawPlanningData(recipe)
    return freeze({
      profile: 'original-source-weapon-attack-fields-v1',
      sourceId: id,
      objectId: id,
      allocationId: entity.id,
      prototypeId: initialRow.prototypeId,
      contentIdentity: sources.identity,
      sourceSha256: source.record.sourceSha256,
      prototypeSha256: source.prototype.sourceSha256,
      ...parsed,
    })
  } finally {
    disposeAuthorityRawPlanningData(recipe)
  }
}
