// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapForEach,
} from '../../shared/entity/OwnedRegistryGeneration'
import type Manager from '../../shared/entity/Manager'
import type { StagedEntityAllocation } from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import { readPrototypeNativeComponentGetTarget } from '../../shared/entity/Prototype'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type AuthorityAmmo from './AuthorityAmmo'
import {
  originalNpcCopyBaselineConstruction,
  originalNpcCopyConstructionFromAmmo,
  projectOriginalNpcCopyConstruction,
  validateOriginalNpcCopyConstruction,
  type OriginalNpcCopyConstructionSnapshot,
} from './OriginalNpcCopyConstruction'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import { prepareExactWrites } from './InventoryOwnership'
import type { AuthorityEntity, AuthorityMap, OwnWrite, Position } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import { compareOriginalFlagNames } from './OriginalFlagNames'

export interface OriginalCopiedScriptSlot {
  readonly scriptId: string | null
  readonly flags: number
  readonly counters: readonly [number, number, number, number]
}
export interface OriginalNpcCopyMember {
  readonly sourceId: string
  readonly sourceSha256: string
  /** Complete resolved conversion, including independently owned arrays. */
  readonly raw: RawEntityDocument
  /** Explicit empty/removed slots are retained; code is not re-imported. */
  readonly slots: Readonly<Record<string, OriginalCopiedScriptSlot>>
}
export interface OriginalNpcCopySource {
  readonly profile: 'source-gaylin-generator-copy-v1'
  readonly npc: OriginalNpcCopyMember
  /** Dense source list order, not numeric inventory grid locations. */
  readonly children: readonly OriginalNpcCopyMember[]
}
export interface CapturedOriginalNpcCopySource extends OriginalNpcCopySource {
  readonly identity: string
}
export interface OriginalNpcCopyEcsOptions {
  readonly source: CapturedOriginalNpcCopySource
  readonly map: AuthorityMap
  readonly manager: Pick<
    Manager,
    'stageEntity' | 'prepareStagedEntities' | 'entities' | 'dynamicEntities' | 'prototypes'
  >
  readonly npc: AuthorityEntity
  readonly children: readonly AuthorityEntity[]
  readonly id: string
  /** Actual Ammo owner, installed only by the genuine birth coordinator. */
  readonly ammunition?: AuthorityAmmo
  /** Historical checkpoint construction; this is metadata, not a Source grant. */
  readonly construction?: OriginalNpcCopyConstructionSnapshot
  readonly restoringConstruction?: boolean
  /** Source tile metadata bit2, read before copying. Never inferred from the
   * seed's previously authored Base flags. */
  readonly birthTileWading: boolean
  /** The loader must prove source provenance, effective fields and no hooks
   * outside this reviewed initialization branch. It is rechecked at commit. */
  reviewSource(review?: OriginalNpcCopySupplierReview): boolean
}
export interface PreparedOriginalNpcCopy {
  readonly npc: Entity
  readonly children: readonly Entity[]
  /** Exact Manager candidate shared by ownership, scripts and AI validation. */
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly sourceCopies: ReadonlyMap<string, string>
  readonly attachments: readonly Readonly<{
    objectId: string
    slots: Readonly<Record<string, OriginalCopiedScriptSlot>>
  }>[]
  preflightRollback(): void
  apply(): void
  rollback(): void
  publish(): void
  discard(): void
  assertApplied(): void
}
/** Real reserved ECS objects; registration and spatial candidates belong to
 * the enclosing world transaction, shared with any simultaneous Gold births. */
export interface StagedOriginalNpcCopy {
  readonly allocations: readonly StagedEntityAllocation[]
  readonly objects: readonly Entity[]
  readonly npc: Entity
  readonly children: readonly Entity[]
  readonly sourceCopies: ReadonlyMap<string, string>
  readonly attachments: readonly Readonly<{
    objectId: string
    slots: Readonly<Record<string, OriginalCopiedScriptSlot>>
  }>[]
  assertSource(review?: OriginalNpcCopySupplierReview): void
  assertInitial(review?: OriginalNpcCopySupplierReview): void
  /** Stable lineage, permitting later gameplay changes to flags, pose,
   * quantities and ownership. This is not an initial-document assertion. */
  assertLineage(entityRegistry?: ReadonlyMap<string, Entity>, review?: OriginalNpcCopySupplierReview): void
  /** Only after the common registration has rolled back, or before apply. */
  discard(): void
}
export interface OriginalNpcCopyConstructionDocument {
  readonly entity: Entity
  readonly sourceId: string
  readonly sourceSlot: number | null
  readonly constructionMap: OriginalNpcCopyEcsOptions['map']
  readonly constructionRaw: RawEntityDocument
}
interface CopyConstructionProof {
  readonly source: CapturedOriginalNpcCopySource
  readonly snapshot: OriginalNpcCopyConstructionSnapshot
  readonly documents: readonly OriginalNpcCopyConstructionDocument[]
  check(): void
}
const copyConstructionGraphs = new WeakMap<StagedOriginalNpcCopy, CopyConstructionProof>(),
  copyConstructionGet = WeakMap.prototype.get,
  copyConstructionSet = WeakMap.prototype.set
/** Immutable historical metadata of an actual staged graph. The birth owner
 * must separately authenticate its exact entity/universe before using it as
 * Source lineage or an Ammo enrollment. */
export function readOriginalNpcCopyGraphConstruction(
  graph: StagedOriginalNpcCopy,
): OriginalNpcCopyConstructionSnapshot {
  const proof =
    graph && typeof graph === 'object'
      ? (copyApply(copyConstructionGet, copyConstructionGraphs, [graph]) as CopyConstructionProof | undefined)
      : undefined
  if (!proof) fail('unreviewed copy construction graph')
  proof.check()
  return proof.snapshot
}
export function readOriginalNpcCopyGraphConstructionSource(
  graph: StagedOriginalNpcCopy,
): CapturedOriginalNpcCopySource {
  const proof =
    graph && typeof graph === 'object'
      ? (copyApply(copyConstructionGet, copyConstructionGraphs, [graph]) as CopyConstructionProof | undefined)
      : undefined
  if (!proof) fail('unreviewed copy construction graph')
  proof.check()
  return proof.source
}
/** Private producer documents only. These detached own-DATA images record
 * the actual copy parent/Dynamic/pose transform, while sourceRaw ancestry stays
 * separate. Reading them alone grants no registration or Source membership. */
export function readOriginalNpcCopyGraphConstructionDocuments(
  graph: StagedOriginalNpcCopy,
): readonly OriginalNpcCopyConstructionDocument[] {
  const proof =
    graph && typeof graph === 'object'
      ? (copyApply(copyConstructionGet, copyConstructionGraphs, [graph]) as CopyConstructionProof | undefined)
      : undefined
  if (!proof) fail('unreviewed copy construction graph')
  proof.check()
  return proof.documents
}
const copyConstructionPrevent = Object.preventExtensions,
  copyConstructionFreeze = Object.freeze,
  copyConstructionCreate = Object.create
function snapshotCopyConstructionDocument(raw: RawEntityDocument): RawEntityDocument {
  let nodes = 0,
    keys = 0
  const seen = new WeakMap<object, object>(),
    clone = (value: unknown, depth: number): unknown => {
      if (
        value === null ||
        typeof value === 'string' ||
        typeof value === 'boolean' ||
        (typeof value === 'number' && copyDocumentFinite(value))
      )
        return value
      if (!value || typeof value !== 'object' || copyIsProxy(value) || depth > 64 || ++nodes > 4096)
        fail('construction document requires bounded JSON DATA')
      if (copyApply(copyConstructionGet, seen, [value]))
        fail('construction document aliases or cycles are outside JSON Source')
      const array = copyArray(value),
        prototype = copyPrototype(value)
      if (array ? prototype !== copyDocumentArrayPrototype : prototype !== copyObjectPrototype && prototype !== null)
        fail('construction document has an unknown prototype')
      const output: object = array ? [] : copyConstructionCreate(null),
        fields = copyDocumentKeys(value)
      if ((keys += fields.length) > 32768) fail('construction document key bound')
      copyApply(copyConstructionSet, seen, [value, output])
      let length = 0
      if (array) {
        const row = copyDescriptor(value, 'length')
        if (
          !row ||
          !copyOwn(row, 'value') ||
          !copySafeInteger(row.value) ||
          row.value < 0 ||
          row.value > 32767 ||
          fields.length !== row.value + 1
        )
          fail('construction array requires dense DATA')
        length = row.value
      }
      for (let i = 0; i < fields.length; i++) {
        const key = fields[i]!,
          row = copyDescriptor(value, key)
        if (typeof key !== 'string' || !row || !copyOwn(row, 'value')) fail('construction document accessor or symbol')
        if (array && key === 'length') continue
        if (
          !row.enumerable ||
          (array &&
            (!copySafeInteger(copyDocumentNumber(key)) ||
              copyDocumentNumber(key) < 0 ||
              copyDocumentNumber(key) >= length ||
              copyString(copyDocumentNumber(key)) !== key))
        )
          fail('construction document shape changed')
        copyDefine(output, key, {
          __proto__: null,
          value: clone(row.value, depth + 1),
          enumerable: true,
          writable: false,
          configurable: false,
        } as PropertyDescriptor)
      }
      if (array) copyDefine(output, 'length', { __proto__: null, writable: false } as PropertyDescriptor)
      copyConstructionPrevent(output)
      return output
    }
  return clone(raw, 0) as RawEntityDocument
}
let ammoConstructionMethods:
  | { capture: AuthorityAmmo['copyConstruction']; read: AuthorityAmmo['readCopyConstruction'] }
  | undefined
function nativeAmmoConstructionMethods(): NonNullable<typeof ammoConstructionMethods> {
  if (!ammoConstructionMethods) {
    // Literal lazy load preserves module entry order: Ammo Source itself uses
    // the birth producer, so eagerly importing its class creates a TDZ cycle.
    const value = require('./AuthorityAmmo') as typeof import('./AuthorityAmmo')
    ammoConstructionMethods = {
      capture: value.default.prototype.copyConstruction,
      read: value.default.prototype.readCopyConstruction,
    }
  }
  return ammoConstructionMethods
}
const kinds = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'] as const
const prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058] as const
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
function record(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right)
const point = (value: unknown): value is Position =>
  Array.isArray(value) && value.length === 2 && value.every(number => Number.isSafeInteger(number) && number >= 0)
function fail(detail: string): never {
  throw new Error(`Original NPC copy: ${detail}`)
}
function component(raw: RawEntityDocument, name: string): Record<string, unknown> {
  const value = raw[name]
  return record(value) ? value : fail(`missing ${name} component`)
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
function id(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 900 &&
    value.trim() === value &&
    !/[\x00-\x1f\x7f]/.test(value)
  )
}
function flags(value: unknown): string[] {
  if (!Array.isArray(value) || value.some(row => typeof row !== 'string') || new Set(value).size !== value.length)
    fail('invalid source flags')
  return value as string[]
}
/** This does not infer a valid source from hashes alone. A provenance loader
 * still reviews the actual original catalog and complete initialization branch. */
export function captureOriginalNpcCopySource(input: OriginalNpcCopySource): CapturedOriginalNpcCopySource {
  if (
    !record(input) ||
    input.profile !== 'source-gaylin-generator-copy-v1' ||
    !Array.isArray(input.children) ||
    input.children.length !== 7
  )
    fail('unsupported source closure')
  const copy = structuredClone({ profile: input.profile, npc: input.npc, children: input.children }),
    members = [copy.npc, ...copy.children],
    ids = new Set<string>()
  for (const member of members) {
    if (
      !record(member) ||
      !id(member.sourceId) ||
      ids.has(member.sourceId) ||
      !sha(member.sourceSha256) ||
      !record(member.raw) ||
      !record(member.slots)
    )
      fail('invalid source member')
    ids.add(member.sourceId)
    const base = component(member.raw, 'Base')
    if (
      !point(base.location) ||
      !Array.isArray(base.offset) ||
      base.offset.length !== 2 ||
      base.offset.some(value => !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    )
      fail('unsupported source location/offset')
    flags(base.flags)
    for (const [slot, state] of Object.entries(member.slots))
      if (
        !/^(?:[0-9]|[12][0-9]|3[0-5])$/.test(slot) ||
        !record(state) ||
        Object.keys(state).length !== 3 ||
        !Object.hasOwn(state, 'scriptId') ||
        !Object.hasOwn(state, 'flags') ||
        !Object.hasOwn(state, 'counters') ||
        (state.scriptId !== null &&
          (typeof state.scriptId !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]*:[0-9]+$/.test(state.scriptId))) ||
        typeof state.flags !== 'number' ||
        !Number.isInteger(state.flags) ||
        state.flags < 0 ||
        state.flags > 0xffffffff ||
        !Array.isArray(state.counters) ||
        state.counters.length !== 4 ||
        state.counters.some(value => !Number.isInteger(value) || value < 0 || value > 255)
      )
        fail('invalid copied attachment state')
  }
  const base = component(copy.npc.raw, 'Base'),
    critter = component(copy.npc.raw, 'Critter'),
    npc = component(copy.npc.raw, 'Npc')
  if (
    base.type !== 'Npc' ||
    base.prototype !== 17139 ||
    !same(base.offset, [0, 0]) ||
    !same(
      [...flags(base.flags)].sort(),
      ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'].sort(),
    ) ||
    !same(
      [...flags(npc.flags)].sort(),
      ['WaypointsDay', 'CheckWield', 'Generator', 'GeneratorRate1', 'GeneratorRate2'].sort(),
    ) ||
    npc.generatorData !== -1200603008 ||
    critter.inventoryIndex !== 7 ||
    critter.inventorySource !== 0 ||
    critter.goldId !== null ||
    !id(npc.substituteInventoryId) ||
    critter.arrowsId !== copy.children[6]!.sourceId ||
    !same(
      critter.inventory,
      copy.children.map((member, slot) => ({ id: member.sourceId, slot })),
    )
  )
    fail('source generator inventory/cache identity')
  for (let slot = 0; slot < 7; slot++) {
    const member = copy.children[slot]!,
      child = component(member.raw, 'Base'),
      item = component(member.raw, 'Item')
    if (
      child.type !== kinds[slot] ||
      child.prototype !== prototypes[slot] ||
      !flags(child.flags).includes('Inventory') ||
      item.parent !== copy.npc.sourceId ||
      !Number.isInteger(item.invLocation) ||
      (item.invLocation as number) < 0 ||
      component(member.raw, kinds[slot]).inventory !== undefined
    )
      fail('source child identity/parent')
  }
  return freeze({ ...copy, identity: createHash('sha256').update(JSON.stringify(copy)).digest('hex') })
}
/** Fresh defining-owner fence. The actual result/fault is retained locally;
 * escaped supplier callbacks are revoked and never stored in a copy graph. */
export type OriginalNpcCopySupplierReview = <T>(supplier: () => T) => T
const copyOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  copyOwnedRegistryProperty = readOwnedRegistryProperty,
  copyOwnedRegistryGet = registryMapGet,
  copyOwnedRegistryEach = registryMapForEach
const copyApply = Reflect.apply,
  copyGet = Reflect.get,
  copyKeys = Object.keys,
  copyPrototype = Object.getPrototypeOf,
  copyOwn = Object.hasOwn,
  copyArray = Array.isArray,
  copyIsMap = types.isMap,
  copyIsSet = types.isSet,
  copyHas = Reflect.has,
  copySetEach = Set.prototype.forEach,
  copyIsProxy = types.isProxy,
  copyIsPromise = types.isPromise,
  copyDefine = Object.defineProperty,
  copySafeInteger = Number.isSafeInteger,
  copyMapEach = Map.prototype.forEach,
  copySort = Array.prototype.sort,
  copyObjectPrototype = Object.prototype,
  copyString = String,
  copyLower = String.prototype.toLowerCase,
  copySlice = String.prototype.slice,
  CopyPromise = Promise,
  copyPromisePrototype = Promise.prototype,
  copyPromiseThen = Promise.prototype.then,
  copyDescriptor = Object.getOwnPropertyDescriptor,
  copyDocumentKeys = Reflect.ownKeys,
  copyDocumentExtensible = Object.isExtensible,
  copyDocumentFinite = Number.isFinite,
  copyDocumentNumber = Number,
  copyDocumentArrayPrototype = Array.prototype,
  copySpecies = Symbol.species,
  copySpeciesGet = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function discardCopyPromise(value: object): void {
  if (!copyIsPromise(value) || copyPrototype(value) !== copyPromisePrototype) return
  const own = copyDescriptor(value, 'constructor'),
    base = copyDescriptor(copyPromisePrototype, 'constructor'),
    species = copyDescriptor(CopyPromise, copySpecies)
  if (
    (!own || (copyOwn(own, 'value') && own.value === CopyPromise)) &&
    base &&
    copyOwn(base, 'value') &&
    base.value === CopyPromise &&
    species &&
    copyOwn(species, 'get') &&
    species.get === copySpeciesGet
  )
    copyApply(copyPromiseThen, value, [undefined, () => {}])
}
type CopyGraphOperation = 'source' | 'initial' | 'lineage'
interface CopyGraphValidators {
  readonly manager: OriginalNpcCopyEcsOptions['manager']
  readonly source: (review: OriginalNpcCopySupplierReview) => void
  readonly initial: (review: OriginalNpcCopySupplierReview) => void
  readonly lineage: (registry: ReadonlyMap<string, Entity>, review: OriginalNpcCopySupplierReview) => void
}
interface CopyNativeGraphMint {
  readonly assertSource: Function
  readonly assertInitial: Function
  readonly assertLineage: Function
  readonly validators: CopyGraphValidators
}
interface CopyNativeGraphOperation {
  readonly graph: StagedOriginalNpcCopy
  readonly review: OriginalNpcCopySupplierReview
  readonly parent: CopyNativeGraphOperation | null
  readonly depth: number
  active: boolean
}
const copyNativeGraphMints = new WeakMap<object, CopyNativeGraphMint>(),
  copyNativeGraphGet = WeakMap.prototype.get,
  copyNativeGraphSet = WeakMap.prototype.set,
  copyNativeGraphAsync = types.isAsyncFunction
let copyNativeGraphOperation: CopyNativeGraphOperation | null = null,
  copyNativeDataScope: CopyNativeGraphOperation | null = null
interface CopyDocumentOperation {
  readonly raw: RawEntityDocument
  readonly review: OriginalNpcCopySupplierReview
  readonly parent: CopyDocumentOperation | null
  readonly depth: number
  active: boolean
  data: boolean
}
let copyDocumentOperation: CopyDocumentOperation | null = null,
  copyDocumentDataScope: CopyDocumentOperation | null = null
function copyDocumentDataCurrent(review: OriginalNpcCopySupplierReview): boolean {
  return (
    !!copyDocumentDataScope &&
    copyDocumentDataScope === copyDocumentOperation &&
    copyDocumentDataScope.active &&
    copyDocumentDataScope.data &&
    copyDocumentDataScope.review === review
  )
}
function copyNativeDataCurrent(review: OriginalNpcCopySupplierReview): boolean {
  return (
    (!!copyNativeDataScope &&
      copyNativeDataScope === copyNativeGraphOperation &&
      copyNativeDataScope.active &&
      copyNativeDataScope.review === review) ||
    copyDocumentDataCurrent(review)
  )
}
/** Expected documents are immutable JSON data, not Source lineage or a cached
 * world verdict. Unknown/custom documents keep the original reviewed matcher. */
function copyDocumentExpectedPropertyData(raw: RawEntityDocument, key: string): boolean {
  if (!raw || typeof raw !== 'object' || copyIsProxy(raw)) return false
  const prototype = copyPrototype(raw)
  if (prototype !== null && prototype !== copyObjectPrototype) return false
  const own = copyDescriptor(raw, key)
  if (own) return copyOwn(own, 'value')
  return (
    prototype === null || (copyPrototype(copyObjectPrototype) === null && !copyDescriptor(copyObjectPrototype, key))
  )
}
function copyDocumentExpectedData(raw: unknown): raw is RawEntityDocument {
  if (!raw || typeof raw !== 'object' || copyIsProxy(raw) || copyArray(raw)) return false
  const pending: { readonly value: unknown; readonly depth: number }[] = []
  copyDefine(pending, 0, { __proto__: null, value: { value: raw, depth: 0 }, enumerable: true } as PropertyDescriptor)
  let keysSeen = 0,
    objects = 0
  for (let index = 0; index < pending.length; index++) {
    const row = pending[index]!,
      value = row.value
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      (typeof value === 'number' && copyDocumentFinite(value))
    )
      continue
    if (
      !value ||
      typeof value !== 'object' ||
      row.depth > 64 ||
      copyIsProxy(value) ||
      ++objects > 4096 ||
      copyDocumentExtensible(value)
    )
      return false
    const array = copyArray(value),
      prototype = copyPrototype(value)
    if (array ? prototype !== copyDocumentArrayPrototype : prototype !== copyObjectPrototype && prototype !== null)
      return false
    const keys = copyDocumentKeys(value)
    if ((keysSeen += keys.length) > 32768) return false
    let length = 0
    if (array) {
      const slot = copyDescriptor(value, 'length')
      if (
        !slot ||
        !copyOwn(slot, 'value') ||
        typeof slot.value !== 'number' ||
        !copySafeInteger(slot.value) ||
        slot.value < 0 ||
        slot.value > 32767 ||
        slot.writable ||
        slot.configurable ||
        slot.enumerable
      )
        return false
      length = slot.value
      if (keys.length !== length + 1) return false
    }
    for (let cell = 0; cell < keys.length; cell++) {
      const key = keys[cell]!
      if (typeof key !== 'string') return false
      const slot = copyDescriptor(value, key)
      if (!slot || !copyOwn(slot, 'value') || slot.writable || slot.configurable) return false
      if (array && key === 'length') continue
      if (!slot.enumerable) return false
      if (array) {
        const numeric = copyDocumentNumber(key)
        if (!copySafeInteger(numeric) || numeric < 0 || numeric >= length || copyString(numeric) !== key) return false
      }
      copyDefine(pending, pending.length, {
        __proto__: null,
        value: { value: slot.value, depth: row.depth + 1 },
        enumerable: true,
      } as PropertyDescriptor)
    }
  }
  return (
    copyDocumentExpectedPropertyData(raw as RawEntityDocument, 'Critter') &&
    copyDocumentExpectedPropertyData(raw as RawEntityDocument, 'Npc') &&
    copyDocumentExpectedPropertyData(raw as RawEntityDocument, 'Item')
  )
}
function copyDocumentExpectedField(
  raw: RawEntityDocument,
  key: string,
  review: OriginalNpcCopySupplierReview,
): unknown {
  const operation = copyDocumentOperation,
    document = !!operation && operation.active && operation.raw === raw && operation.review === review
  if ((!document && !copyNativeDataCurrent(review)) || copyDocumentExpectedPropertyData(raw, key)) return raw[key]
  // Both owned corridors keep actual unknown dispatch inside a full review.
  // A document disable is monotonic; graph DATA resumes only after that close.
  if (document) {
    operation!.data = false
    copyDocumentDataScope = null
  }
  return reviewOriginalNpcCopySupplier(review, () => raw[key])
}
const copyNativePropertyUnsupported = {}
function copyNativePropertyValue(value: object, key: PropertyKey, budget: { remaining: number }): unknown {
  let current: object | null = value
  while (current !== null) {
    if (--budget.remaining < 0) return copyNativePropertyUnsupported
    if (copyIsProxy(current)) {
      const target = readPrototypeNativeComponentGetTarget(current)
      if (!target) return copyNativePropertyUnsupported
      const direct = copyNativePropertyValue(target, key, budget)
      if (direct === copyNativePropertyUnsupported || direct !== undefined) return direct
      // The actual trap falls back even for an own DATA undefined. Resolve the
      // target's _prototype lookup by the same complete native DATA rules.
      const inherited = copyNativePropertyValue(target, '_prototype', budget)
      if (inherited === copyNativePropertyUnsupported) return inherited
      return inherited !== null && typeof inherited === 'object'
        ? copyNativePropertyValue(inherited, key, budget)
        : undefined
    }
    const ownedRegistry = key === 'entities' ? copyOwnedRegistryProperty(current, key) : null
    if (ownedRegistry) return ownedRegistry
    const field = copyDescriptor(current, key)
    if (field) return copyOwn(field, 'value') ? field.value : copyNativePropertyUnsupported
    current = copyPrototype(current)
  }
  return undefined
}
function copyNativePropertyData(review: OriginalNpcCopySupplierReview, value: unknown, key: PropertyKey): boolean {
  if (
    !copyNativeDataCurrent(review) ||
    (typeof key !== 'string' && typeof key !== 'number' && typeof key !== 'symbol') ||
    !value ||
    (typeof value !== 'object' && typeof value !== 'function')
  )
    return false
  return copyNativePropertyValue(value as object, key, { remaining: 64 }) !== copyNativePropertyUnsupported
}
export function reviewOriginalNpcCopySupplier<T>(review: OriginalNpcCopySupplierReview, body: () => T): T {
  const savedScope = copyNativeDataScope,
    savedDocumentScope = copyDocumentDataScope
  copyNativeDataScope = null
  copyDocumentDataScope = null
  let active = true,
    called = false,
    duplicate = false,
    failed = false,
    fault: unknown,
    result: T | undefined,
    actual: (() => T) | undefined = body
  try {
    review(() => {
      if (!active || called) {
        duplicate = true
        fail('copy supplier must execute exactly once synchronously')
      }
      called = true
      try {
        result = actual!()
        return result
      } catch (error) {
        failed = true
        fault = error
        throw error
      }
    })
    if (!called || duplicate) fail('copy supplier must execute exactly once synchronously')
    if (failed) throw fault
    if (copyIsPromise(result)) {
      discardCopyPromise(result as object)
      fail('copy supplier requires a synchronous result')
    }
    return result as T
  } finally {
    active = false
    actual = undefined
    fault = undefined
    result = undefined
    copyNativeDataScope = savedScope && savedScope.active && copyNativeGraphOperation === savedScope ? savedScope : null
    copyDocumentDataScope =
      savedDocumentScope &&
      savedDocumentScope.active &&
      savedDocumentScope.data &&
      copyDocumentOperation === savedDocumentScope
        ? savedDocumentScope
        : null
  }
}
export function readOriginalNpcCopyProperty(
  review: OriginalNpcCopySupplierReview,
  value: unknown,
  key: PropertyKey,
): unknown {
  if (copyNativePropertyData(review, value, key)) return copyGet(value as object, key)
  return reviewOriginalNpcCopySupplier(review, () => copyGet(value as object, key))
}
export function readOriginalNpcCopyMapRows<K, V>(value: ReadonlyMap<K, V>): readonly (readonly [K, V])[] {
  const ownedRegistry = copyOwnedRegistryMetadata(value)
  if (!ownedRegistry && (!copyIsMap(value) || copyIsProxy(value))) fail('fenced source requires a genuine native Map')
  const rows: (readonly [K, V])[] = []
  if (ownedRegistry)
    copyOwnedRegistryEach(value, (entry: V, key: K) => {
      copyDefine(rows, rows.length, { __proto__: null, value: [key, entry], enumerable: true } as PropertyDescriptor)
    })
  else
    copyApply(copyMapEach, value, [
      (entry: V, key: K) => {
        copyDefine(rows, rows.length, { __proto__: null, value: [key, entry], enumerable: true } as PropertyDescriptor)
      },
    ])
  return rows
}
function copyField(review: OriginalNpcCopySupplierReview, value: unknown, key: PropertyKey): unknown {
  return readOriginalNpcCopyProperty(review, value, key)
}
function copyComponentKey(name: string): string {
  return copyApply(copyLower, name[0], []) + copyApply(copySlice, name, [1])
}
function copyCall(
  review: OriginalNpcCopySupplierReview,
  value: object,
  key: PropertyKey,
  args: readonly unknown[],
): unknown {
  const method = copyField(review, value, key)
  if (typeof method !== 'function') fail('fenced source method is missing')
  return reviewOriginalNpcCopySupplier(review, () => copyApply(method, value, args))
}
export function readOriginalNpcCopyArray(review: OriginalNpcCopySupplierReview, value: unknown): unknown[] {
  if (!copyArray(value) || copyIsProxy(value)) fail('fenced source requires a nonproxy array')
  const length = copyField(review, value, 'length')
  if (typeof length !== 'number' || !copySafeInteger(length) || length < 0 || length > 100000)
    fail('invalid fenced source array')
  const rows: unknown[] = []
  for (let i = 0; i < length; i++)
    copyDefine(rows, i, { __proto__: null, value: copyField(review, value, i), enumerable: true } as PropertyDescriptor)
  return rows
}
function copyRecord(review: OriginalNpcCopySupplierReview, value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || copyArray(value)) return false
  if (copyIsProxy(value)) fail('fenced source projection requires nonproxy data')
  const prototype = copyNativeDataCurrent(review)
    ? copyPrototype(value)
    : reviewOriginalNpcCopySupplier(review, () => copyPrototype(value))
  return prototype === copyObjectPrototype || prototype === null
}
function copyExpectedRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || copyArray(value) || copyIsProxy(value)) return false
  const prototype = copyPrototype(value)
  return prototype === copyObjectPrototype || prototype === null
}
function matchesWithSuppliers(
  actual: unknown,
  expected: unknown,
  review: OriginalNpcCopySupplierReview,
  sourceMode = false,
  flagNames = false,
): boolean {
  if (actual && typeof actual === 'object' && typeof copyField(review, actual, 'toPlainObject') === 'function')
    actual = copyCall(review, actual, 'toPlainObject', [])
  // OriginalSourceEntity also accepts native Set-backed aliases and numeric
  // x/y points when no serializer was supplied. Preserve that separate profile.
  if (sourceMode && copyArray(expected) && actual && typeof actual === 'object') {
    const set = copyField(review, actual, '_set')
    if (copyIsProxy(set)) fail('fenced source Set projection requires native data')
    if (copyIsSet(set)) {
      const current = copyField(review, actual, '_set')
      if (!copyIsSet(current) || copyIsProxy(current)) fail('fenced source Set projection changed')
      const values: unknown[] = []
      copyApply(copySetEach, current, [
        (value: unknown) => {
          copyDefine(values, values.length, { __proto__: null, value, enumerable: true } as PropertyDescriptor)
        },
      ])
      actual = values
    }
  }
  if (
    sourceMode &&
    copyArray(expected) &&
    expected.length === 2 &&
    typeof expected[0] === 'number' &&
    typeof expected[1] === 'number' &&
    actual &&
    typeof actual === 'object' &&
    reviewOriginalNpcCopySupplier(review, () => copyHas(actual as object, 'x')) &&
    reviewOriginalNpcCopySupplier(review, () => copyHas(actual as object, 'y'))
  )
    actual = [copyField(review, actual, 'x'), copyField(review, actual, 'y')]
  if (
    !sourceMode &&
    copyArray(expected) &&
    expected.length === 2 &&
    copyRecord(review, actual) &&
    copyKeys(actual).length === 2 &&
    copyOwn(actual, 'x') &&
    copyOwn(actual, 'y')
  )
    actual = [copyField(review, actual, 'x'), copyField(review, actual, 'y')]
  if (copyArray(expected)) {
    if (!copyArray(actual)) return false
    const values = readOriginalNpcCopyArray(review, actual)
    if (flagNames) {
      const flags = compareOriginalFlagNames(values, expected)
      if (flags !== null) return flags
    }
    if (values.length !== expected.length) return false
    for (let i = 0; i < expected.length; i++)
      if (!matchesWithSuppliers(values[i], expected[i], review, sourceMode)) return false
    return true
  }
  if (copyExpectedRecord(expected)) {
    if (!actual || typeof actual !== 'object') return false
    const keys = copyKeys(expected)
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i]!
      if (!matchesWithSuppliers(copyField(review, actual, key), expected[key], review, sourceMode, key === 'flags'))
        return false
    }
    return true
  }
  return actual === expected
}
function matchesCapabilitiesWithSuppliers(
  entity: Entity | AuthorityEntity,
  raw: RawEntityDocument,
  review: OriginalNpcCopySupplierReview,
): boolean {
  const entries = [
    ['Critter', ['progressionSupported', 'equipmentSupported', 'combatSupported']],
    ['Npc', ['aiProfile', 'conversationSupported', 'conversationId']],
    ['Item', ['groundTransferSupported']],
  ] as const
  for (let i = 0; i < entries.length; i++) {
    const pair = entries[i]!,
      name = pair[0],
      keys = pair[1],
      target = copyField(review, entity, copyComponentKey(name)),
      expected = copyDocumentExpectedField(raw, name, review)
    if (target)
      for (let j = 0; j < keys.length; j++) {
        const key = keys[j]!
        if (copyField(review, target, key) !== undefined && (!copyExpectedRecord(expected) || !copyOwn(expected, key)))
          return false
      }
  }
  return true
}
/** Sort only writable native copies. Source/Raw snapshots and the collected
 * readonly cells are never assigned through the sorting operation. */
function copySortedNames(values: readonly string[]): string[] {
  const sorted: string[] = []
  for (let i = 0; i < values.length; i++)
    copyDefine(sorted, i, {
      __proto__: null,
      value: values[i],
      writable: true,
      enumerable: true,
      configurable: true,
    } as PropertyDescriptor)
  copyApply(copySort, sorted, [])
  return sorted
}
function matchesDocumentWithSuppliers(
  entity: Entity | AuthorityEntity,
  raw: RawEntityDocument,
  review: OriginalNpcCopySupplierReview,
  sourceMode = false,
): boolean {
  const components = readOriginalNpcCopyArray(review, copyField(review, entity, 'components')),
    names: string[] = []
  for (let i = 0; i < components.length; i++) {
    const token = components[i],
      name = copyField(review, token, 'componentName') || copyField(review, token, 'name')
    if (typeof name !== 'string') return false
    copyDefine(names, i, { __proto__: null, value: name, enumerable: true } as PropertyDescriptor)
  }
  const sortedNames = copySortedNames(names),
    expected = copySortedNames(copyKeys(raw))
  if (sortedNames.length !== expected.length) return false
  for (let i = 0; i < sortedNames.length; i++) if (sortedNames[i] !== expected[i]) return false
  if (!matchesCapabilitiesWithSuppliers(entity, raw, review)) return false
  const keys = copyKeys(raw)
  for (let i = 0; i < keys.length; i++) {
    const name = keys[i]!
    if (!matchesWithSuppliers(copyField(review, entity, copyComponentKey(name)), raw[name], review, sourceMode))
      return false
  }
  return true
}
/** Shared source-facing comparison only; this does not mint Source lineage or
 * registration authority. OriginalSourceEntity owns its optional entry point. */
export function matchesOriginalSourceDocumentWithSuppliers(
  entity: AuthorityEntity,
  raw: RawEntityDocument,
  review: OriginalNpcCopySupplierReview,
): boolean {
  if (
    typeof review !== 'function' ||
    copyIsProxy(review) ||
    copyNativeGraphAsync(review) ||
    !copyDocumentExpectedData(raw)
  )
    return matchesDocumentWithSuppliers(entity, raw, review, true)
  const parent = copyDocumentOperation,
    savedScope = copyDocumentDataScope,
    depth = (parent?.depth ?? 0) + 1
  if (depth > 32) fail('source document review nesting exceeds 32')
  const operation: CopyDocumentOperation = { raw, review, parent, depth, active: false, data: false }
  copyDocumentOperation = operation
  copyDocumentDataScope = null
  let result: boolean | undefined
  try {
    reviewOriginalNpcCopySupplier(review, () => {
      operation.active = true
      operation.data = copyDocumentExpectedData(raw)
      copyDocumentDataScope = operation.data ? operation : null
      try {
        result = matchesDocumentWithSuppliers(entity, raw, review, true)
      } finally {
        operation.active = false
        operation.data = false
        copyDocumentDataScope = null
      }
    })
    return result!
  } finally {
    operation.active = false
    operation.data = false
    copyDocumentOperation = parent
    copyDocumentDataScope =
      savedScope && savedScope.active && savedScope.data && copyDocumentOperation === savedScope ? savedScope : null
  }
}
function coversPrototypeWithSuppliers(
  expected: unknown,
  inherited: unknown,
  review: OriginalNpcCopySupplierReview,
): boolean {
  if (!copyRecord(review, inherited)) return true
  const keys = copyKeys(inherited)
  if (
    copyArray(expected) &&
    expected.length === 2 &&
    typeof expected[0] === 'number' &&
    typeof expected[1] === 'number' &&
    keys.length === 2 &&
    copyOwn(inherited, 'x') &&
    copyOwn(inherited, 'y')
  )
    return true
  if (!copyExpectedRecord(expected)) return false
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!
    if (
      !copyOwn(expected, key) ||
      !coversPrototypeWithSuppliers(expected[key], copyField(review, inherited, key), review)
    )
      return false
  }
  return true
}
function copyPrototypeCovers(
  prototype: unknown,
  raw: RawEntityDocument,
  review: OriginalNpcCopySupplierReview,
): boolean {
  const tokens = readOriginalNpcCopyArray(review, copyField(review, prototype, 'components'))
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i],
      name = copyField(review, token, 'componentName') || copyField(review, token, 'name')
    if (typeof name !== 'string' || !copyOwn(raw, name)) return false
  }
  const keys = copyKeys(raw)
  for (let i = 0; i < keys.length; i++) {
    const name = keys[i]!,
      part = copyField(review, prototype, copyComponentKey(name))
    if (!coversPrototypeWithSuppliers(raw[name], copyField(review, part || {}, '_originalData'), review)) return false
  }
  return true
}
function copySameWorld(map: AuthorityMap, candidate: unknown, review: OriginalNpcCopySupplierReview): boolean {
  const world = copyField(review, map, 'authorityWorld')
  if (!world) return map === candidate
  const maps = copyField(review, world, 'maps') as ReadonlyMap<string, AuthorityMap>,
    rows = readOriginalNpcCopyMapRows(maps)
  for (let i = 0; i < rows.length; i++) if (rows[i]![1] === candidate) return true
  return false
}

type SourceValueReview = (actual: unknown) => boolean
interface SourceDocumentReview {
  readonly names: readonly string[]
  readonly components: readonly { key: string; matches: SourceValueReview; covers: SourceValueReview }[]
}

function sourcePlainValue(actual: unknown): unknown {
  if (actual && typeof actual === 'object' && typeof Reflect.get(actual, 'toPlainObject') === 'function') {
    return Reflect.apply(Reflect.get(actual, 'toPlainObject'), actual, [])
  }
  return actual
}

/** Specialize the immutable expected records. Live properties and serializers
 * are still read in field order, on both sides of the Source review callback. */
function prepareSourceValueReview(expected: unknown, flagNames = false): SourceValueReview {
  if (Array.isArray(expected)) {
    const elements = expected.map(value => prepareSourceValueReview(value))
    return actual => {
      actual = sourcePlainValue(actual)
      if (
        elements.length === 2 &&
        record(actual) &&
        Object.keys(actual).length === 2 &&
        Object.hasOwn(actual, 'x') &&
        Object.hasOwn(actual, 'y')
      )
        actual = [actual.x, actual.y]
      if (!Array.isArray(actual)) return false
      if (flagNames) {
        const flags = compareOriginalFlagNames(actual, expected)
        if (flags !== null) return flags
      }
      const values = actual
      return values.length === elements.length && elements.every((compare, index) => compare(values[index]))
    }
  }
  if (!record(expected)) return actual => sourcePlainValue(actual) === expected
  const fields = Object.entries(expected).map(([key, value]) => ({
    key,
    value,
    compare: prepareSourceValueReview(value, key === 'flags'),
  }))
  return actual => {
    actual = sourcePlainValue(actual)
    if (!actual || typeof actual !== 'object') return false
    for (let index = 0; index < fields.length; index++) {
      const { key, value, compare } = fields[index]!,
        current = Reflect.get(actual, key)
      if (current === value && (current === null || typeof current !== 'object')) continue
      if (!compare(current)) return false
    }
    return true
  }
}

function prepareSourceDocumentReview(raw: RawEntityDocument): SourceDocumentReview {
  const components = Object.entries(raw).map(([name, value]) => ({
    key: copyComponentKey(name),
    matches: prepareSourceValueReview(value),
    covers: preparePrototypeCoverage(value),
  }))
  return { components, names: Object.keys(raw).sort() }
}

/** Compare source-facing projected properties without serializing components,
 * their prototype proxies, renderer instances or private runtime services. */
function matches(actual: unknown, expected: unknown, flagNames = false): boolean {
  actual = sourcePlainValue(actual)
  if (
    Array.isArray(expected) &&
    expected.length === 2 &&
    record(actual) &&
    Object.keys(actual).length === 2 &&
    Object.hasOwn(actual, 'x') &&
    Object.hasOwn(actual, 'y')
  )
    actual = [actual.x, actual.y]
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return false
    if (flagNames) {
      const flags = compareOriginalFlagNames(actual, expected)
      if (flags !== null) return flags
    }
    return actual.length === expected.length && expected.every((value, index) => matches(actual[index], value))
  }
  if (record(expected))
    return (
      !!actual &&
      typeof actual === 'object' &&
      Object.entries(expected).every(([key, value]) => matches(Reflect.get(actual, key), value, key === 'flags'))
    )
  return actual === expected
}
function matchesDocument(
  entity: Entity | AuthorityEntity,
  raw: RawEntityDocument,
  review?: SourceDocumentReview,
): boolean {
  const components = (entity as unknown as Entity).components
  if (!Array.isArray(components)) return false
  const expectedNames = review?.names
  const expectedCount = expectedNames ? expectedNames.length : Object.keys(raw).length
  if (components.length !== expectedCount) return false
  if (components.length <= 8) {
    for (let i = 0; i < components.length; i++) {
      const token = components[i]!,
        name = token.componentName || token.name
      if (!Object.hasOwn(raw, name)) return false
      for (let j = 0; j < i; j++) {
        const prev = components[j]!
        if ((prev.componentName || prev.name) === name) return false
      }
    }
  } else if (
    !same(components.map(token => token.componentName || token.name).sort(), expectedNames ?? Object.keys(raw).sort())
  ) {
    return false
  }
  if (!matchesCapabilities(entity, raw)) return false
  if (review) {
    for (let i = 0; i < review.components.length; i++) {
      const { key, matches: checkValue } = review.components[i]!
      if (!checkValue(Reflect.get(entity, key))) return false
    }
    return true
  }
  for (const name of Object.keys(raw)) {
    if (!matches(Reflect.get(entity, copyComponentKey(name)), raw[name])) return false
  }
  return true
}
const sourceCapabilityFields = [
  ['Critter', 'critter', ['progressionSupported', 'equipmentSupported', 'combatSupported']],
  ['Npc', 'npc', ['aiProfile', 'conversationSupported', 'conversationId']],
  ['Item', 'item', ['groundTransferSupported']],
] as const
function matchesCapabilities(entity: Entity | AuthorityEntity, raw: RawEntityDocument): boolean {
  for (let i = 0; i < sourceCapabilityFields.length; i++) {
    const [name, property, keys] = sourceCapabilityFields[i]!
    const target = Reflect.get(entity, property),
      expected = raw[name]
    if (target) {
      const expectedIsRecord = record(expected)
      for (let j = 0; j < keys.length; j++) {
        const key = keys[j]!
        if (Reflect.get(target, key) !== undefined && (!expectedIsRecord || !Object.hasOwn(expected, key))) return false
      }
    }
  }
  return true
}
/** A resolved document cannot silently acquire prototype-only capabilities.
 * Runtime methods/transient fields are outside _originalData and stay valid. */
function preparePrototypeCoverage(expected: unknown): SourceValueReview {
  const point = Array.isArray(expected) && expected.length === 2 && expected.every(value => typeof value === 'number')
  const fields: Record<string, SourceValueReview> | null = record(expected) ? Object.create(null) : null
  if (fields)
    for (const [key, value] of Object.entries(expected as Record<string, unknown>))
      fields[key] = preparePrototypeCoverage(value)
  return inherited => {
    if (!record(inherited)) return true
    if (point)
      return Object.keys(inherited).length === 2 && Object.hasOwn(inherited, 'x') && Object.hasOwn(inherited, 'y')
    if (!fields) return false
    // Read all enumerable values in order before descending. Live prototype
    // accessors may change another field during enumeration.
    const entries = Object.entries(inherited)
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index]!,
        value: unknown = entry[1],
        covers = fields[entry[0]]
      if (!covers || (value && typeof value === 'object' && !covers(value))) return false
    }
    return true
  }
}

function coversPrototype(expected: unknown, inherited: unknown): boolean {
  if (!record(inherited)) return true
  if (
    Array.isArray(expected) &&
    expected.length === 2 &&
    expected.every(value => typeof value === 'number') &&
    Object.keys(inherited).length === 2 &&
    Object.hasOwn(inherited, 'x') &&
    Object.hasOwn(inherited, 'y')
  )
    return true
  if (!record(expected)) return false
  // Capture enumerable values before recursion, so all of this record's
  // getters run in order even if an early field fails coverage.
  const entries = Object.entries(inherited)
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index]!,
      key = entry[0],
      value: unknown = entry[1]
    if (!Object.hasOwn(expected, key)) return false
    const field = expected[key]
    if (value && typeof value === 'object' && !coversPrototype(field, value)) return false
  }
  return true
}

/** Copy only. Native406010 copies the inventory list and parents directly;
 * no registration, tile/sector planning, equipment or insert hooks occur. */
export function stageOriginalNpcCopyEcs(options: OriginalNpcCopyEcsOptions): StagedOriginalNpcCopy {
  const { map, manager } = options
  if (
    !id(options.id) ||
    !sha(options.source.identity) ||
    options.children.length !== 7 ||
    typeof options.reviewSource !== 'function' ||
    typeof options.birthTileWading !== 'boolean'
  )
    fail('invalid copy request')
  const basis = captureOriginalNpcCopySource(options.source),
    copyId = options.id,
    wading = options.birthTileWading,
    review = options.reviewSource,
    ammunition = options.ammunition,
    historical = options.restoringConstruction === true,
    invoke = <T>(supplier: () => T, supplierReview?: OriginalNpcCopySupplierReview): T =>
      supplierReview ? reviewOriginalNpcCopySupplier(supplierReview, supplier) : supplier()
  if (basis.identity !== options.source.identity) fail('captured source identity changed')
  const acquire = (supplierReview?: OriginalNpcCopySupplierReview) => {
    if (!ammunition) fail('current copy construction requires its actual Ammo owner')
    const methods = nativeAmmoConstructionMethods(),
      token = invoke(() => copyApply(methods.capture, ammunition, [options.npc]), supplierReview),
      value = invoke(() => copyApply(methods.read, ammunition, [token, options.npc]), supplierReview),
      snapshot = originalNpcCopyConstructionFromAmmo(value, basis)
    return {
      snapshot,
      close: () => {
        invoke(() => copyApply(methods.read, ammunition, [token, options.npc]), supplierReview)
      },
    }
  }
  const opening = ammunition && !historical ? acquire() : null
  let openingClosed = false
  const closeOpening = () => {
    if (opening && !openingClosed) {
      openingClosed = true
      opening.close()
    }
  }
  try {
    const construction = options.construction
        ? validateOriginalNpcCopyConstruction(options.construction, basis)
        : (opening?.snapshot ?? originalNpcCopyBaselineConstruction(basis)),
      source = ammunition || historical ? projectOriginalNpcCopyConstruction(basis, construction) : basis,
      baselineOriginals = [options.npc, ...options.children],
      baselineMembers = [basis.npc, ...basis.children],
      originalBySource = new Map(baselineMembers.map((member, index) => [member.sourceId, baselineOriginals[index]!])),
      baselineGuards = ammunition
        ? new Map(
            baselineMembers.map((member, index) => {
              const entity = baselineOriginals[index]!
              return [
                member.sourceId,
                {
                  entity,
                  id: entity.id,
                  base: entity.base,
                  map: entity.map,
                  prototype: manager.prototypes.get(String(component(member.raw, 'Base').prototype)),
                  components: Object.keys(member.raw).map(
                    name => [name, Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1))] as const,
                  ),
                },
              ] as const
            }),
          )
        : new Map(),
      originals = [options.npc, ...source.children.map(member => originalBySource.get(member.sourceId)!)],
      members = [source.npc, ...source.children]
    const checkOwnedSource = (requireConstruction: boolean, supplierReview?: OriginalNpcCopySupplierReview): void => {
      const actual = acquire(supplierReview),
        current = projectOriginalNpcCopyConstruction(basis, actual.snapshot)
      let failed = false,
        first: unknown
      const check = () => {
        const field = (value: object, key: PropertyKey) =>
          supplierReview ? copyField(supplierReview, value, key) : Reflect.get(value, key)
        for (const member of [current.npc, ...current.children]) {
          const guard = baselineGuards.get(member.sourceId)!,
            entity = guard.entity,
            prototype = invoke(
              () => manager.prototypes.get(String(component(member.raw, 'Base').prototype)),
              supplierReview,
            )
          if (
            field(entity, 'id') !== guard.id ||
            invoke(() => manager.entities.get(guard.id), supplierReview) !== (entity as unknown) ||
            field(entity, 'map') !== map ||
            field(entity, 'map') !== guard.map ||
            field(entity, 'base') !== guard.base ||
            field(entity, 'sourcePath') !== member.sourceId ||
            !prototype ||
            prototype !== guard.prototype
          )
            fail('current owned source closure was superseded')
          for (const [name, component] of guard.components)
            if (field(entity, name[0]!.toLowerCase() + name.slice(1)) !== component)
              fail('current owned source component changed')
          if (supplierReview) {
            if (
              !matchesCapabilitiesWithSuppliers(entity, member.raw, supplierReview) ||
              !copyPrototypeCovers(prototype, member.raw, supplierReview) ||
              !matchesDocumentWithSuppliers(entity, member.raw, supplierReview)
            )
              fail('current owned source document changed')
          } else if (
            !matchesCapabilities(entity, member.raw) ||
            prototype.components.some(token => !Object.hasOwn(member.raw, token.componentName || token.name)) ||
            Object.keys(member.raw).some(
              name =>
                !coversPrototype(
                  member.raw[name],
                  Reflect.get(Reflect.get(prototype, name[0]!.toLowerCase() + name.slice(1)) || {}, '_originalData'),
                ),
            ) ||
            !matchesDocument(entity, member.raw)
          )
            fail('current owned source document changed')
        }
        for (const cache of actual.snapshot.caches) {
          const critter = options.npc.critter!,
            value = supplierReview ? copyField(supplierReview, critter, cache.slot) : Reflect.get(critter, cache.slot)
          if (
            invoke(() => Object.hasOwn(critter, cache.slot), supplierReview) !== cache.present ||
            (value !== undefined) !== cache.available ||
            (value ?? null) !== cache.value
          )
            fail('current owned Source cache changed')
        }
        if (requireConstruction && !historical && !same(actual.snapshot, construction))
          fail('current construction changed before registration')
      }
      try {
        check()
        if (invoke(() => review(supplierReview), supplierReview) !== true) fail('source initialization review failed')
        check()
      } catch (error) {
        failed = true
        first = error
      }
      try {
        actual.close()
      } catch (error) {
        if (failed)
          throw new AggregateError([first, error], 'Original NPC copy Source and Ammo construction close failed', {
            cause: first,
          })
        throw error
      }
      if (failed) throw first
    }
    const sourceCopies = new Map(
      members.map((member, index) => [member.sourceId, index ? `${copyId}#child:${index - 1}` : copyId]),
    )
    const sourceGuards = originals.map((entity, index) => {
      const raw = members[index]!.raw,
        prototypeKey = String(component(raw, 'Base').prototype)
      return {
        entity,
        id: entity.id,
        base: entity.base,
        map: entity.map,
        prototypeKey,
        prototype: manager.prototypes.get(prototypeKey),
        components: Object.keys(raw).map(name => {
          const key = copyComponentKey(name)
          return [key, Reflect.get(entity, key)] as const
        }),
        document: ammunition ? undefined : prepareSourceDocumentReview(raw),
      }
    })
    const checkSourceClosure = () => {
      for (let index = 0; index < sourceGuards.length; index++) {
        const guard = sourceGuards[index]!,
          member = members[index]!,
          entity = guard.entity
        const prototype = manager.prototypes.get(guard.prototypeKey),
          document = guard.document!
        if (
          entity.id !== guard.id ||
          manager.entities.get(entity.id) !== (entity as unknown) ||
          entity.map !== map ||
          entity.map !== guard.map ||
          entity.base !== guard.base ||
          !prototype ||
          prototype !== guard.prototype ||
          entity.sourcePath !== member.sourceId
        )
          fail('source closure was superseded')
        for (let i = 0; i < prototype.components.length; i++) {
          const token = prototype.components[i]!
          if (!Object.hasOwn(member.raw, token.componentName || token.name)) fail('source closure was superseded')
        }
        for (let i = 0; i < document.components.length; i++) {
          const { key, covers } = document.components[i]!
          if (!covers(Reflect.get(Reflect.get(prototype, key) || {}, '_originalData')))
            fail('source closure was superseded')
        }
        for (let i = 0; i < guard.components.length; i++) {
          const [key, component] = guard.components[i]!
          if (Reflect.get(entity, key) !== component) fail('source closure was superseded')
        }
        if (!matchesDocument(entity, member.raw, document)) fail('source closure was superseded')
      }
    }
    const checkSourceClosureWithSuppliers = (review: OriginalNpcCopySupplierReview) => {
      for (let index = 0; index < sourceGuards.length; index++) {
        const guard = sourceGuards[index]!,
          member = members[index]!,
          entity = guard.entity,
          prototype = copyCall(review, copyField(review, manager, 'prototypes') as object, 'get', [
            copyString((member.raw.Base as Record<string, unknown>).prototype),
          ])
        if (
          copyField(review, entity, 'id') !== guard.id ||
          copyCall(review, copyField(review, manager, 'entities') as object, 'get', [
            copyField(review, entity, 'id'),
          ]) !== entity ||
          copyField(review, entity, 'map') !== map ||
          copyField(review, entity, 'map') !== guard.map ||
          copyField(review, entity, 'base') !== guard.base ||
          !prototype ||
          prototype !== guard.prototype ||
          !copyPrototypeCovers(prototype, member.raw, review) ||
          copyField(review, entity, 'sourcePath') !== member.sourceId
        )
          fail('source closure was superseded')
        for (let i = 0; i < guard.components.length; i++) {
          const row = guard.components[i]!
          if (copyField(review, entity, row[0]) !== row[1]) fail('source closure was superseded')
        }
        if (!matchesDocumentWithSuppliers(entity, member.raw, review)) fail('source closure was superseded')
      }
    }
    const checkSourceWithSuppliers = (supplierReview: OriginalNpcCopySupplierReview, requireConstruction = false) => {
      if (ammunition) {
        checkOwnedSource(requireConstruction, supplierReview)
        return
      }
      checkSourceClosureWithSuppliers(supplierReview)
      if (reviewOriginalNpcCopySupplier(supplierReview, () => review(supplierReview)) !== true)
        fail('source initialization review failed')
      checkSourceClosureWithSuppliers(supplierReview)
    }
    const checkSource = (requireConstruction = false) => {
      if (ammunition) {
        checkOwnedSource(requireConstruction)
        return
      }
      checkSourceClosure()
      const verdict: unknown = review()
      if (
        verdict &&
        (typeof verdict === 'object' || typeof verdict === 'function') &&
        typeof (verdict as { then?: unknown }).then === 'function'
      )
        void Promise.resolve(verdict).catch(() => {})
      if (verdict !== true) fail('source initialization review failed')
      checkSourceClosure()
    }
    checkSource(true)
    const allocations: StagedEntityAllocation[] = []
    let discarded = false,
      constructionRevoked = false
    try {
      const documents = members.map((member, index) => {
        const raw = structuredClone(member.raw),
          base = component(raw, 'Base')
        base.flags = [
          ...new Set([
            ...flags(base.flags).filter(flag => index !== 0 || !['Off', 'Invulnerable', 'Wading'].includes(flag)),
            'Dynamic',
            ...(index === 0 && wading ? ['Wading'] : []),
          ]),
        ]
        if (index === 0) {
          const npc = component(raw, 'Npc'),
            critter = component(raw, 'Critter')
          npc.flags = [...flags(npc.flags).filter(flag => flag !== 'Generator'), 'Generated']
          npc.standpointDay = [...(base.location as Position)]
          npc.standpointNight = [...(base.location as Position)]
          critter.inventory = source.children.map((child, slot) => ({ id: sourceCopies.get(child.sourceId)!, slot }))
        } else component(raw, 'Item').parent = copyId
        return raw
      })
      for (const [index, raw] of documents.entries()) {
        const allocation = manager.stageEntity(sourceCopies.get(members[index]!.sourceId)!, raw),
          entity = allocation.entity
        allocations.push(allocation)
        entity.sourcePath = entity.id
        entity.map = map as unknown as Entity['map']
        if (!matchesDocument(entity, raw)) fail('staged copy differs from its source projection')
      }
      const objects = allocations.map(row => row.entity),
        identities = objects.map((entity, index) => {
          const doc = documents[index]!,
            prototypeKey = String(entity.base.prototype)
          return {
            entity,
            id: sourceCopies.get(members[index]!.sourceId)!,
            base: entity.base,
            type: entity.base.type,
            prototypeId: entity.base.prototype,
            prototypeKey,
            prototype: manager.prototypes.get(prototypeKey),
            tokens: [...entity.components],
            components: Object.keys(doc).map(name => [name, Reflect.get(entity, copyComponentKey(name))] as const),
            componentKeys: Object.keys(doc).map(
              name => [copyComponentKey(name), Reflect.get(entity, copyComponentKey(name))] as const,
            ),
            coverage: prepareSourceDocumentReview(doc).components,
          }
        })
      const initial = () => {
        if (discarded) fail('staged graph was disposed')
        checkSource(true)
        for (let index = 0; index < objects.length; index++)
          if (
            objects[index]!.id !== identities[index]!.id ||
            objects[index]!.map !== (map as unknown) ||
            objects[index]!.sourcePath !== identities[index]!.id ||
            !matchesDocument(objects[index]!, documents[index]!)
          )
            fail('copy graph was superseded')
      }
      const initialWithSuppliers = (review: OriginalNpcCopySupplierReview) => {
        if (discarded) fail('staged graph was disposed')
        checkSourceWithSuppliers(review, true)
        for (let index = 0; index < objects.length; index++)
          if (
            copyField(review, objects[index], 'id') !== identities[index]!.id ||
            copyField(review, objects[index], 'map') !== map ||
            copyField(review, objects[index], 'sourcePath') !== identities[index]!.id ||
            !matchesDocumentWithSuppliers(objects[index]!, documents[index]!, review)
          )
            fail('copy graph was superseded')
      }
      const lineageWithSuppliers = (registry: ReadonlyMap<string, Entity>, review: OriginalNpcCopySupplierReview) => {
        if (discarded || (!copyOwnedRegistryMetadata(registry) && (!copyIsMap(registry) || copyIsProxy(registry))))
          fail('invalid retained graph registry')
        for (let index = 0; index < identities.length; index++) {
          const guard = identities[index]!,
            entity = guard.entity,
            raw = documents[index]!,
            prototype = copyCall(review, copyField(review, manager, 'prototypes') as object, 'get', [
              copyString(guard.prototypeId),
            ]),
            base = copyField(review, entity, 'base')
          if (
            copyCall(review, registry, 'get', [guard.id]) !== entity ||
            copyField(review, entity, 'id') !== guard.id ||
            copyField(review, entity, 'sourcePath') !== guard.id ||
            base !== guard.base ||
            copyField(review, base, 'type') !== guard.type ||
            copyField(review, base, 'prototype') !== guard.prototypeId ||
            !copySameWorld(map, copyField(review, entity, 'map'), review) ||
            prototype !== guard.prototype ||
            !prototype ||
            !matchesCapabilitiesWithSuppliers(entity, raw, review) ||
            !copyPrototypeCovers(prototype, raw, review)
          )
            fail('retained graph lineage was superseded')
          const tokens = readOriginalNpcCopyArray(review, copyField(review, entity, 'components'))
          if (tokens.length !== guard.tokens.length) fail('retained graph lineage was superseded')
          for (let i = 0; i < tokens.length; i++)
            if (tokens[i] !== guard.tokens[i]) fail('retained graph lineage was superseded')
          for (let i = 0; i < guard.components.length; i++) {
            const row = guard.components[i]!
            if (copyField(review, entity, copyComponentKey(row[0])) !== row[1])
              fail('retained graph lineage was superseded')
          }
        }
      }
      initial()
      const constructionDocuments: OriginalNpcCopyConstructionDocument[] = []
      for (let index = 0; index < objects.length; index++) {
        let sourceSlot: number | null = null
        if (index) {
          for (let slot = 0; slot < basis.children.length; slot++)
            if (basis.children[slot]!.sourceId === members[index]!.sourceId) {
              sourceSlot = slot
              break
            }
          if (sourceSlot === null) fail('construction child has no original source slot')
        }
        copyDefine(constructionDocuments, index, {
          __proto__: null,
          value: copyConstructionFreeze({
            entity: objects[index]!,
            sourceId: members[index]!.sourceId,
            sourceSlot,
            constructionMap: map,
            constructionRaw: snapshotCopyConstructionDocument(documents[index]!),
          }),
          enumerable: true,
        } as PropertyDescriptor)
      }
      copyConstructionFreeze(constructionDocuments)
      const graphValidators: CopyGraphValidators = {
        manager,
        source: checkSourceWithSuppliers,
        initial: initialWithSuppliers,
        lineage: lineageWithSuppliers,
      }
      const reviewedGraph = (
        operation: CopyGraphOperation,
        registry: ReadonlyMap<string, Entity> | undefined,
        review: OriginalNpcCopySupplierReview,
      ): void => {
        if (isOriginalNpcCopyGraphNativeCurrent(graphValue)) {
          reviewOwnedOriginalNpcCopyGraph(graphValue, operation, registry, review)
          return
        }
        // An unminted/custom-freeze result never borrows an enclosing DATA arm.
        const savedScope = copyNativeDataScope
        copyNativeDataScope = null
        try {
          if (operation === 'source') checkSourceWithSuppliers(review)
          else if (operation === 'initial') initialWithSuppliers(review)
          else
            lineageWithSuppliers(
              registry === undefined
                ? (copyField(review, manager, 'entities') as ReadonlyMap<string, Entity>)
                : registry,
              review,
            )
        } finally {
          copyNativeDataScope =
            savedScope && savedScope.active && copyNativeGraphOperation === savedScope ? savedScope : null
        }
      }
      const graphFreezeOwner = Object,
        graphFreeze = graphFreezeOwner.freeze,
        graphValue = {
          allocations: Object.freeze([...allocations]),
          objects: Object.freeze(objects),
          npc: objects[0]!,
          children: Object.freeze(objects.slice(1)),
          sourceCopies: new Map(sourceCopies),
          attachments: freeze(
            members.map(member => ({
              objectId: sourceCopies.get(member.sourceId)!,
              slots: structuredClone(member.slots),
            })),
          ),
          assertSource(review?: OriginalNpcCopySupplierReview) {
            if (review) reviewedGraph('source', undefined, review)
            else checkSource()
          },
          assertInitial(review?: OriginalNpcCopySupplierReview) {
            if (review) reviewedGraph('initial', undefined, review)
            else initial()
          },
          assertLineage(
            registry: ReadonlyMap<string, Entity> | undefined = undefined,
            review?: OriginalNpcCopySupplierReview,
          ) {
            if (review) {
              reviewedGraph('lineage', registry, review)
              return
            }
            if (registry === undefined) registry = manager.entities
            const ownedRegistry = copyOwnedRegistryMetadata(registry)
            if (discarded || (!ownedRegistry && !(registry instanceof Map))) fail('invalid retained graph registry')
            for (let index = 0; index < identities.length; index++) {
              const guard = identities[index]!,
                { entity } = guard,
                raw = documents[index]!,
                prototype = manager.prototypes.get(guard.prototypeKey)
              if (
                (ownedRegistry ? copyOwnedRegistryGet(registry, guard.id) : registry.get(guard.id)) !== entity ||
                entity.id !== guard.id ||
                entity.sourcePath !== guard.id ||
                entity.base !== guard.base ||
                entity.base.type !== guard.type ||
                entity.base.prototype !== guard.prototypeId ||
                !sameAuthorityWorld(map, entity.map as unknown as AuthorityMap) ||
                prototype !== guard.prototype ||
                !prototype ||
                !matchesCapabilities(entity, raw) ||
                entity.components.length !== guard.tokens.length
              )
                fail('retained graph lineage was superseded')
              for (let i = 0; i < prototype.components.length; i++) {
                const token = prototype.components[i]!
                if (!Object.hasOwn(raw, token.componentName || token.name))
                  fail('retained graph lineage was superseded')
              }
              for (let i = 0; i < entity.components.length; i++) {
                if (entity.components[i] !== guard.tokens[i]) fail('retained graph lineage was superseded')
              }
              for (let i = 0; i < guard.componentKeys.length; i++) {
                const [key, component] = guard.componentKeys[i]!
                if (Reflect.get(entity, key) !== component) fail('retained graph lineage was superseded')
              }
              for (let i = 0; i < guard.coverage.length; i++) {
                const { key, covers } = guard.coverage[i]!
                if (!covers(Reflect.get(Reflect.get(prototype, key) || {}, '_originalData')))
                  fail('retained graph lineage was superseded')
              }
            }
          },
          discard() {
            if (discarded) return
            if (objects.some(entity => manager.entities.get(entity.id) === entity))
              fail('registered copies must roll back before disposal')
            constructionRevoked = true
            const errors: unknown[] = []
            for (const allocation of [...allocations].reverse())
              try {
                allocation.dispose()
              } catch (error) {
                errors.push(error)
              }
            if (errors.length) throw new AggregateError(errors, 'Original NPC copy disposal failed')
            discarded = true
          },
        }
      const originalMethods: CopyNativeGraphMint = {
          assertSource: graphValue.assertSource,
          assertInitial: graphValue.assertInitial,
          assertLineage: graphValue.assertLineage,
          validators: graphValidators,
        },
        graph = copyApply(graphFreeze, graphFreezeOwner, [graphValue]) as StagedOriginalNpcCopy
      if (graph === graphValue && !copyIsProxy(graph)) {
        const source = copyDescriptor(graph, 'assertSource'),
          initial = copyDescriptor(graph, 'assertInitial'),
          lineage = copyDescriptor(graph, 'assertLineage')
        if (
          source &&
          initial &&
          lineage &&
          copyOwn(source, 'value') &&
          copyOwn(initial, 'value') &&
          copyOwn(lineage, 'value') &&
          source.value === originalMethods.assertSource &&
          initial.value === originalMethods.assertInitial &&
          lineage.value === originalMethods.assertLineage
        )
          copyApply(copyNativeGraphSet, copyNativeGraphMints, [graph, originalMethods])
      }
      if (graph !== graphValue || copyIsProxy(graph)) fail('copy construction requires the actual producer graph')
      copyApply(copyConstructionSet, copyConstructionGraphs, [
        graph,
        {
          source,
          snapshot: construction,
          documents: constructionDocuments,
          check: () => {
            if (discarded || constructionRevoked) fail('copy construction graph was disposed')
          },
        },
      ])
      closeOpening()
      return graph
    } catch (error) {
      let closeError: unknown,
        failedClose = false
      try {
        closeOpening()
      } catch (error) {
        failedClose = true
        closeError = error
      }
      constructionRevoked = true
      for (const allocation of [...allocations].reverse()) allocation.dispose()
      if (failedClose)
        throw new AggregateError(
          [error, closeError],
          'Original NPC copy preparation and Ammo construction close failed',
          { cause: error },
        )
      throw error
    }
  } catch (error) {
    try {
      closeOpening()
    } catch (closeError) {
      throw new AggregateError([error, closeError], 'Original NPC construction intake and Ammo close failed', {
        cause: error,
      })
    }
    throw error
  }
}

/** Convenience wrapper for a standalone birth. Coordinated restores instead
 * stage graphs first and share one Manager batch and spatial candidate. */
export function prepareOriginalNpcCopyEcs(options: OriginalNpcCopyEcsOptions): PreparedOriginalNpcCopy {
  const { map, manager } = options,
    staged = stageOriginalNpcCopyEcs(options)
  const entities = staged.objects,
    sectors = new AuthoritySectorPlacement(),
    buckets = new Map<object, Map<string, Record<string, AuthorityEntity>>>()
  const geometry: (() => boolean)[] = []
  let state: 'prepared' | 'applied' | 'finished' | 'published' = 'prepared',
    discarded = false
  try {
    for (const entity of entities) {
      const point: Position = [entity.base.location.x, entity.base.location.y],
        lookup = map.getTile,
        tile = lookup.call(map, ...point)
      if (!tile) fail('copied source location has no loaded tile')
      geometry.push(() => map.getTile === lookup && lookup.call(map, ...point) === tile)
      const sector = sectors.at(map, point)
      if (sector.next.has(entity.id)) fail('copied identity already belongs to a sector')
      sector.next.set(entity.id, entity as unknown as AuthorityEntity)
      let types = buckets.get(tile)
      if (!types) {
        types = new Map()
        buckets.set(tile, types)
      }
      if (!types.has(entity.base.type)) {
        const current = tile[entity.base.type]
        if (current !== undefined && !record(current)) fail('invalid source tile bucket')
        types.set(entity.base.type, { ...(current as Record<string, AuthorityEntity> | undefined) })
      }
      const bucket = types.get(entity.base.type)!
      if (Object.hasOwn(bucket, entity.id)) fail('copied identity already belongs to a tile')
      Object.defineProperty(bucket, entity.id, {
        value: entity as unknown as AuthorityEntity,
        writable: true,
        configurable: true,
        enumerable: true,
      })
    }
    const registration = manager.prepareStagedEntities(staged.allocations),
      placement = sectors.prepare()
    const checkCopies = () => {
      staged.assertInitial()
      if (geometry.some(check => !check())) fail('copied source tile geometry was superseded')
    }
    const values: OwnWrite[] = []
    for (const [tile, types] of buckets) for (const [type, value] of types) values.push([tile, type, value])
    const writes = prepareExactWrites(values, checkCopies, checkCopies)
    const preflight = () => {
      registration.preflight()
      placement.preflight(state === 'applied')
      writes.preflight(state === 'applied')
      checkCopies()
    }
    const discard = () => {
      if (discarded) return
      if (state === 'applied' || state === 'published') fail('registered copies must roll back before disposal')
      staged.discard()
      discarded = true
    }
    return {
      npc: staged.npc,
      children: staged.children,
      entityRegistry: registration.entityRegistry,
      sourceCopies: staged.sourceCopies,
      attachments: staged.attachments,
      preflightRollback() {
        if (state !== 'applied') fail('copy is not reversible')
        preflight()
      },
      apply() {
        if (state !== 'prepared' || discarded) fail('copy transaction was already consumed')
        let registered = false,
          located = false
        try {
          preflight()
          registration.apply()
          registered = true
          placement.apply()
          located = true
          writes.apply()
          state = 'applied'
        } catch (error) {
          if (located) placement.rollback()
          if (registered) registration.rollback()
          state = 'finished'
          discard()
          throw error
        }
      },
      rollback() {
        if (state === 'published') fail('published copy cannot roll back')
        if (state === 'applied') {
          preflight()
          writes.rollback()
          placement.rollback()
          registration.rollback()
        }
        state = 'finished'
      },
      publish() {
        if (state !== 'applied') fail('only a committed copy may publish')
        preflight()
        state = 'published'
        registration.publish()
      },
      discard,
      assertApplied() {
        if (state !== 'applied' && state !== 'published') fail('copy is not applied')
        checkCopies()
        for (const entity of entities)
          if (
            manager.entities.get(entity.id) !== entity ||
            (
              map as AuthorityMap & {
                getSectorFromLocation(location: Entity['base']['location']): { entities: Map<string, Entity> }
              }
            )
              .getSectorFromLocation(entity.base.location)
              ?.entities.get(entity.id) !== entity ||
            (
              map.getTile(entity.base.location.x, entity.base.location.y)?.[entity.base.type] as
                | Record<string, unknown>
                | undefined
            )?.[entity.id] !== entity
          )
            fail('committed copy registration/placement mismatch')
      },
    }
  } catch (error) {
    if (state === 'prepared') staged.discard()
    throw error
  }
}

/** Actual defining-owner mint and original frozen method DATA only. No
 * Source/registration/liveness verdict or inspected method is invoked. */
export function isOriginalNpcCopyGraphNativeCurrent(graph: unknown): graph is StagedOriginalNpcCopy {
  if (!graph || typeof graph !== 'object' || copyIsProxy(graph)) return false
  const mint = copyApply(copyNativeGraphGet, copyNativeGraphMints, [graph]) as CopyNativeGraphMint | undefined
  if (!mint) return false
  for (let index = 0; index < 3; index++) {
    const name = index === 0 ? 'assertSource' : index === 1 ? 'assertInitial' : 'assertLineage',
      field = copyDescriptor(graph, name)
    if (
      !field ||
      !copyOwn(field, 'value') ||
      field.value !== mint[name] ||
      field.writable !== false ||
      field.configurable !== false
    )
      return false
  }
  return true
}
/** Named original graph validators only; never a supplied-body runner. The
 * real caller keeps its World pre/post and every unknown supplier review. */
function reviewOwnedOriginalNpcCopyGraph(
  graph: StagedOriginalNpcCopy,
  operation: CopyGraphOperation,
  registry: ReadonlyMap<string, Entity> | undefined,
  review: OriginalNpcCopySupplierReview,
): void {
  if (
    typeof review !== 'function' ||
    copyIsProxy(review) ||
    copyNativeGraphAsync(review) ||
    !isOriginalNpcCopyGraphNativeCurrent(graph)
  )
    fail('native copy graph operation is unminted or asynchronous')
  if (operation !== 'source' && operation !== 'initial' && operation !== 'lineage')
    fail('unsupported native copy graph operation')
  const mint = copyApply(copyNativeGraphGet, copyNativeGraphMints, [graph]) as CopyNativeGraphMint,
    parent = copyNativeGraphOperation,
    savedScope = copyNativeDataScope,
    depth = (parent?.depth ?? 0) + 1
  if (depth > 32) fail('copy graph validation nesting bound exceeded')
  const work: CopyNativeGraphOperation = { graph, review, parent, depth, active: false }
  // Reserve before reviewer prechecks, so nested named validations also have
  // their own bounded frame while no DATA arm is active there.
  copyNativeGraphOperation = work
  copyNativeDataScope = null
  try {
    reviewOriginalNpcCopySupplier(review, () => {
      if (
        copyNativeGraphOperation !== work ||
        work.active ||
        !isOriginalNpcCopyGraphNativeCurrent(graph) ||
        copyApply(copyNativeGraphGet, copyNativeGraphMints, [graph]) !== mint
      )
        fail('owned copy graph operation changed before validation')
      work.active = true
      copyNativeDataScope = work
      try {
        if (operation === 'source') copyApply(mint.validators.source, undefined, [review])
        else if (operation === 'initial') copyApply(mint.validators.initial, undefined, [review])
        else
          copyApply(mint.validators.lineage, undefined, [
            registry === undefined
              ? (copyField(review, mint.validators.manager, 'entities') as ReadonlyMap<string, Entity>)
              : registry,
            review,
          ])
      } finally {
        work.active = false
        copyNativeDataScope = null
      }
    })
  } finally {
    work.active = false
    copyNativeDataScope = null
    copyNativeGraphOperation = parent
    if (savedScope && savedScope.active && parent === savedScope) copyNativeDataScope = savedScope
  }
}
/** Alias of the same defining-owner reviewed operation used by genuine named
 * graph methods. No caller body, callback-count mode or cached approval. */
export function reviewOriginalNpcCopyGraphNative(
  graph: StagedOriginalNpcCopy,
  operation: 'source' | 'initial' | 'lineage',
  registry: ReadonlyMap<string, Entity> | undefined,
  review: OriginalNpcCopySupplierReview,
): void {
  reviewOwnedOriginalNpcCopyGraph(graph, operation, registry, review)
}
