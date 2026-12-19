// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Prototype from '../../shared/entity/Prototype'
import {
  readOwnedRegistryGenerationMetadata,
  assertOwnedRegistryGeneration,
  copyOwnedRegistryGenerationEntries,
  readOwnedRegistryProperty,
  captureOwnedRegistryProperty,
  assertOwnedRegistryProperty,
  type OwnedRegistryGenerationToken,
  type OwnedRegistryPropertyToken,
} from '../../shared/entity/OwnedRegistryGeneration'

/** Structural DATA recipe only. No allocation, Source, draft or gameplay grant. */
export interface AuthorityRawPlanningData {
  readonly profile: 'authority-raw-planning-data-v1'
  readonly version: 1
}
/** Physical lookup dependencies only; no unvisited prototype/Source approval. */
export interface AuthorityLookupPlanningData {
  readonly profile: 'authority-lookup-planning-data-v1'
  readonly version: 1
}
type Primitive = undefined | null | boolean | number | string | bigint | symbol
/** Private recipe-local index; only the genuine WeakRef retains its target. */
interface Reference {
  readonly weak: WeakRef<object>
  readonly index: number
}
type Value = Primitive | Reference
interface Descriptor {
  mutableValue: boolean
  readonly value: Value
  readonly writable: boolean | undefined
  readonly enumerable: boolean | undefined
  readonly configurable: boolean | undefined
}
interface Edge {
  readonly kind: 'data'
  readonly target: Reference
  readonly key: PropertyKey
  readonly descriptor: Descriptor | null
}
// The own undefined sentinel records a target already nonextensible at intake.
// Its ordinary prototype cannot change; an earlier open-node witness is never upgraded.
interface OwnedPropertyEdge {
  readonly kind: 'owned-property'
  readonly target: Reference
  readonly key: PropertyKey
  readonly token: OwnedRegistryPropertyToken
}
type EdgeObservation = Edge | OwnedPropertyEdge
interface Node {
  readonly target: Reference
  readonly prototype: Reference | null | undefined
}
interface Alias {
  readonly proxy: Reference
  readonly target: Reference
}
interface SetRow {
  readonly target: Reference
  readonly names: readonly string[]
  readonly word: number
  readonly previous?: SetRow
}
interface RawStringReferenceMapPlan {
  readonly keys: readonly string[]
  readonly indices: readonly number[]
}
interface MapRow {
  readonly kind: 'native-map'
  readonly target: Reference
  readonly entries: readonly (readonly [Value, Value])[]
  readonly stringReferences: boolean
  readonly rawStrings: RawStringReferenceMapPlan | undefined
  readonly previous?: MapRow
}
interface OwnedGenerationMapRow {
  readonly kind: 'owned-registry'
  readonly target: Reference
  readonly stamp: Reference
  readonly size: number
}
type MapObservation = MapRow | OwnedGenerationMapRow
interface RawStringReferenceMapAssertion {
  readonly references: WeakMap<object, Reference>
  readonly targets: Record<number, object | undefined>
  keys: readonly string[]
  indices: readonly number[]
  index: number
  fault: number
}
interface KeyRow {
  readonly target: Reference
  readonly keys: readonly PropertyKey[]
  readonly previous?: KeyRow
}
interface AccessorRow {
  readonly target: Reference
  readonly key: PropertyKey
  readonly get: Reference | null
  readonly set: Reference | null
  readonly enumerable: boolean | undefined
  readonly configurable: boolean | undefined
  readonly previous?: AccessorRow
}
interface MutableSetRow {
  readonly flags: Reference
  readonly names: readonly string[]
  readonly word: number
  readonly previous?: MutableSetRow
}
interface LookupPrototype {
  readonly target: Reference
  readonly prototype: Reference | null
}
interface LookupCompiled {
  readonly signature: string
  readonly nodes: readonly Node[]
}
interface LookupIdentityBorrow {
  readonly targets: Record<number, object | undefined>
  readonly parent: LookupIdentityBorrow | undefined
  active: boolean
}
interface LookupScope {
  identityBorrow: LookupIdentityBorrow | undefined
  readonly prototypes: CaptureList<LookupPrototype>
  readonly prototypeSeen: WeakSet<object>
  compiled?: LookupCompiled
}
declare const captureListBrand: unique symbol
/** Genuine private vectors only; never a caller or returned Array. */
type CaptureList<T> = T[] & { readonly [captureListBrand]: true }
interface Scope {
  assertionScratch: object[] | undefined
  readonly lookup?: LookupScope
  readonly mutableSets: CaptureList<MutableSetRow>
  readonly accessors: CaptureList<AccessorRow>
  readonly keys: CaptureList<KeyRow>
  readonly maps: CaptureList<MapObservation>
  readonly generationSeen: WeakMap<object, OwnedGenerationMapRow>
  readonly edges: CaptureList<EdgeObservation>
  readonly nodes: CaptureList<Node>
  readonly aliases: CaptureList<Alias>
  readonly sets: CaptureList<SetRow>
  readonly keySeen: WeakMap<object, KeyRow>
  readonly mapSeen: WeakMap<object, MapRow>
  readonly accessorSeen: WeakMap<object, AccessorRow>
  readonly setSeen: WeakMap<object, SetRow>
  readonly mutableSetSeen: WeakMap<object, MutableSetRow>
  referenceCount: number
  readonly references: WeakMap<object, Reference>
  readonly seen: WeakMap<object, Map<PropertyKey, EdgeObservation>>
  readonly nodeSeen: WeakSet<object>
  readonly aliasSeen: WeakSet<object>
}
// Fixed native operations: no public helper/method dispatch is performed by
// an admitted raw reader or assertion after module initialization.
const apply = Reflect.apply,
  rawWeakMap = WeakMap,
  rawWeakSet = WeakSet,
  rawMap = Map,
  rawSet = Set,
  rawWeakRef = WeakRef,
  rawError = Error,
  rawString = String,
  referenceBind = Function.prototype.bind,
  referenceCall = Function.prototype.call,
  weakMapPrototype = WeakMap.prototype,
  setPrototype = Set.prototype,
  weakGet = weakMapPrototype.get,
  weakSet = weakMapPrototype.set,
  weakDelete = weakMapPrototype.delete,
  weakHas = WeakSet.prototype.has,
  weakAdd = WeakSet.prototype.add,
  isProxy = types.isProxy,
  getDescriptor = Object.getOwnPropertyDescriptor,
  getPrototype = Object.getPrototypeOf,
  ownKeys = Reflect.ownKeys,
  captureSetPrototype = Object.setPrototypeOf,
  capturePush = Array.prototype.push,
  scratchFill = Array.prototype.fill,
  hasOwn = Object.hasOwn,
  same = Object.is,
  freeze = Object.freeze,
  define = Object.defineProperty,
  create = Object.create,
  isArray = Array.isArray,
  isInteger = Number.isInteger,
  publicArrayPrototype = Array.prototype,
  setHas = setPrototype.has,
  setAdd = setPrototype.add,
  setSize = getDescriptor(setPrototype, 'size')!.get!,
  weakDeref = WeakRef.prototype.deref,
  observerObjectIs = Object.is,
  observerIsExtensible = Object.isExtensible,
  mapGet = Map.prototype.get,
  mapSet = Map.prototype.set,
  mapEntries = Map.prototype.entries,
  mapForEach = Map.prototype.forEach,
  mapSize = getDescriptor(Map.prototype, 'size')!.get!,
  mapNext = getDescriptor(getPrototype(apply(mapEntries, new rawMap(), [])), 'next')!.value as (
    this: MapIterator<[unknown, unknown]>,
  ) => IteratorResult<[unknown, unknown]>
// Only native functions are bound, once at module initialization. No recipe or
// world receiver is retained, and later reads never consult function metadata.
// The same captured native call pattern avoids a one-element argument Array
// for every private vector append; no later method lookup is performed.
const captureAppend = apply(referenceBind, referenceCall, [capturePush]) as <T>(
  list: CaptureList<T>,
  entry: T,
) => number
// Scope/observation lookups and genuine dereferences use these same captured
// native calls without allocating a temporary arguments Array on each read.
const referenceGet = apply(referenceBind, referenceCall, [weakGet]) as <Key extends object, Value>(
  table: WeakMap<Key, Value>,
  key: Key,
) => Value | undefined
const referenceDeref = apply(referenceBind, referenceCall, [weakDeref]) as (
  reference: WeakRef<object>,
) => object | undefined
// The flag word checks the same native membership in the same order. Binding
// the captured intrinsic avoids an argument Array for every individual bit.
const flagSetHas = apply(referenceBind, referenceCall, [setHas]) as (set: object, key: string) => boolean
const bindings = new rawWeakMap<object, Scope>(),
  lookupBindings = new rawWeakMap<object, Scope>(),
  rawTarget = Prototype.componentStructureTarget
const EDGES = 262144,
  NODES = 65536,
  DEPTH = 32
function fail(detail: string): never {
  const error = new rawError('Raw planning DATA: ' + detail)
  define(error, 'code', {
    __proto__: null,
    value: 'UNSUPPORTED_RAW_PLANNING_DATA',
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
  throw error
}
function captureList<T>(): CaptureList<T> {
  const list = captureSetPrototype([], null) as CaptureList<T>
  return list
}
function appendCapture<T>(list: CaptureList<T>, entry: T): void {
  captureAppend(list, entry)
}
/** Build entirely private, then expose the same ordinary frozen Array shape.
 * No inherited indexed setter is reached while appending, and no per-element
 * descriptor object is allocated. This caches no input or validation verdict. */
function exposeCapture<T>(list: CaptureList<T>): readonly T[] {
  return freeze(captureSetPrototype(list, publicArrayPrototype))
}

function propertyKey(input: PropertyKey): string | symbol {
  if (typeof input === 'string' || typeof input === 'symbol') return input
  if (typeof input === 'number') return rawString(input)
  return fail('primitive string, number or symbol key required')
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function object(value: unknown): value is object {
  return value !== null && (typeof value === 'object' || typeof value === 'function')
}
function scope(value: AuthorityRawPlanningData): Scope {
  const s = object(value) ? referenceGet(bindings, value) : undefined
  check(s, 'foreign or disposed raw DATA recipe')
  return s
}
// One weak identity per actual object in this recipe, including descriptor values.
// The WeakMap keys and WeakRef values keep the recipe from owning world objects.
function reference(s: Scope, input: object): Reference {
  let ref = referenceGet(s.references, input)
  if (!ref) {
    check(s.referenceCount < 0x1fffffffffffff, 'raw reference identity exhausted')
    ref = { weak: new rawWeakRef(input), index: s.referenceCount++ }
    apply(weakSet, s.references, [input, ref])
  }
  return ref
}
const value = (s: Scope, input: unknown): Value => (object(input) ? reference(s, input) : (input as Primitive))
// An empty identity store is loaned to ONE assertion.
// No successful validation result, descriptor or world target survives release.
function checkoutAssertionTargets(s: Scope): Record<number, object | undefined> {
  // Preserve the old unbounded numeric-object behavior above Array limits.
  if (s.referenceCount > 0xffffffff) return create(null) as Record<number, object | undefined>
  const previous = s.assertionScratch
  s.assertionScratch = undefined
  const targets = previous ?? (captureSetPrototype([], null) as object[])
  if (targets.length < s.referenceCount) {
    const start = targets.length
    targets.length = s.referenceCount
    apply(scratchFill, targets, [undefined, start])
  }
  return targets as unknown as Record<number, object | undefined>
}
function releaseAssertionTargets(s: Scope, targets: Record<number, object | undefined>): void {
  if (!isArray(targets)) return
  apply(scratchFill, targets, [undefined])
  // A nested assertion may have returned its different empty store first.
  if (s.assertionScratch === undefined) s.assertionScratch = targets as unknown as object[]
}
/** One synchronous engine operation. Each real private recipe has its own
 * identity store; no descriptor, value, collection or validation result is
 * shared. Only actual native WeakRef dereferences enter the kept store. */
interface RawExecutionBorrow {
  readonly scope: Scope
  readonly targets: Record<number, object | undefined>
  active: boolean
}
interface RawExecutionIdentities {
  readonly parent: RawExecutionIdentities | undefined
  readonly scopes: WeakMap<object, RawExecutionBorrow>
  readonly borrows: CaptureList<RawExecutionBorrow>
}
let rawExecutionIdentities: RawExecutionIdentities | undefined
function executionKeptTargets(s: Scope): Record<number, object | undefined> | undefined {
  const frame = rawExecutionIdentities
  if (!frame) return undefined
  let borrow = referenceGet(frame.scopes, s)
  if (!borrow) {
    check(frame.borrows.length < NODES, 'bounded synchronous raw recipe scope required')
    borrow = { scope: s, targets: checkoutAssertionTargets(s), active: true }
    apply(weakSet, frame.scopes, [s, borrow])
    appendCapture(frame.borrows, borrow)
  }
  return borrow.targets
}
function retireExecutionBorrow(borrow: RawExecutionBorrow): void {
  if (!borrow.active) return
  borrow.active = false
  if (isArray(borrow.targets)) releaseAssertionTargets(borrow.scope, borrow.targets)
  else for (const key of ownKeys(borrow.targets)) delete borrow.targets[key as unknown as number]
}
function retireExecutionScope(s: Scope): void {
  for (let frame = rawExecutionIdentities; frame; frame = frame.parent) {
    const borrow = referenceGet(frame.scopes, s)
    if (borrow) {
      retireExecutionBorrow(borrow)
      apply(weakDelete, frame.scopes, [s])
    }
  }
}
/** Reuse immutable object identities during one synchronous native operation.
 * This is a call-stack resource, not world/gameplay state or an authority grant.
 * Every assertion still authenticates its opaque recipe and rereads all DATA.
 * Nested operations use separate stores; return, throw and Promise return all
 * retire the stores before control leaves this synchronous call. */
export function withAuthorityRawPlanningExecutionIdentities<T>(body: () => T): T {
  check(typeof body === 'function', 'synchronous raw identity body required')
  const frame: RawExecutionIdentities = {
    parent: rawExecutionIdentities,
    scopes: new rawWeakMap(),
    borrows: captureList<RawExecutionBorrow>(),
  }
  rawExecutionIdentities = frame
  try {
    return body()
  } finally {
    rawExecutionIdentities = frame.parent
    for (let i = 0; i < frame.borrows.length; i++) retireExecutionBorrow(frame.borrows[i]!)
    frame.borrows.length = 0
  }
}

// Invocation-local identity projection only. The target of a genuine WeakRef
// cannot change; every caller still reads fresh world DATA in its original order.
// A null prototype avoids inherited numeric accessors and retains no target
// after this assertion returns. Never cache any descriptor or validation verdict.
function assertedReference(
  before: Reference,
  targets: Record<number, object | undefined>,
  kept?: Record<number, object | undefined>,
): object | undefined {
  let target = targets[before.index]
  if (target === undefined) {
    target = kept?.[before.index]
    if (target === undefined) {
      target = referenceDeref(before.weak)
      // Only this actual native dereference path earns current-execution
      // kept-object identity. WeakMap/referenceGet comparisons never do.
      if (target !== undefined && kept) kept[before.index] = target
    }
    targets[before.index] = target
  }
  return target
}
function sameValue(s: Scope, before: Value, after: unknown, targets: Record<number, object | undefined>): boolean {
  if (!object(before)) return same(before, after)
  const expected = before as Reference,
    cached = targets[expected.index]
  if (cached !== undefined) return cached === after
  // The immutable recipe-local table is identity evidence, never a verdict.
  // A live actual object must own THIS exact saved Reference; undefined cannot.
  if (!object(after) || referenceGet(s.references, after) !== expected) return false
  targets[expected.index] = after
  return true
}
// A classified Map row has only saved Reference values. This is the exact
// Reference branch of sameValue, with the same invocation-local identity table.
function sameMapReference(
  s: Scope,
  expected: Reference,
  after: unknown,
  targets: Record<number, object | undefined>,
): boolean {
  const cached = targets[expected.index]
  if (cached !== undefined) return cached === after
  if (!object(after) || referenceGet(s.references, after) !== expected) return false
  targets[expected.index] = after
  return true
}
// Fixed callback, with one invocation-local state reused by this assertion.
// The recipe's unique Reference index is identity; no world result is cached.
function assertRawStringReferenceMapEntry(
  this: RawStringReferenceMapAssertion,
  actualValue: unknown,
  actualKey: unknown,
): void {
  if (this.fault) return
  const index = this.index
  if (index >= this.keys.length) {
    this.fault = 2
    return
  }
  if (this.keys[index] !== actualKey) {
    this.fault = 1
    return
  }
  const expected = this.indices[index]!,
    cached = this.targets[expected]
  if (cached !== undefined) {
    if (cached !== actualValue) {
      this.fault = 1
      return
    }
  } else {
    if (actualValue === null || (typeof actualValue !== 'object' && typeof actualValue !== 'function')) {
      this.fault = 1
      return
    }
    const current = referenceGet(this.references, actualValue)
    if (!current || current.index !== expected) {
      this.fault = 1
      return
    }
    this.targets[expected] = actualValue
  }
  this.index = index + 1
}
// These indices compress identical observations, not validation verdicts.
// Every reader still observes fresh native data before considering a saved row.
function sameCells(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (!observerObjectIs(a[i], b[i])) return false
  return true
}
function observerPrevious<Row extends object>(row: Row): Row | undefined {
  // Unique heads deliberately omit this field; never consult Object.prototype.
  return getDescriptor(row, 'previous')?.value as Row | undefined
}
function rememberKeys(s: Scope, target: object, keys: PropertyKey[]): void {
  const head = referenceGet(s.keySeen, target)
  for (let before = head; before; before = observerPrevious(before)) if (sameCells(before.keys, keys)) return
  check(s.keys.length < NODES, 'bounded raw record required')
  const ref = reference(s, target),
    saved = freeze(keys),
    row: KeyRow = head ? { target: ref, keys: saved, previous: head } : { target: ref, keys: saved }
  apply(weakSet, s.keySeen, [target, row])
  appendCapture(s.keys, row)
}
function rememberMap(s: Scope, target: object, entries: CaptureList<readonly [Value, Value]>): void {
  const head = referenceGet(s.mapSeen, target)
  for (let row = head; row; row = observerPrevious(row)) {
    const before = row.entries
    if (before.length !== entries.length) continue
    let equal = true
    for (let j = 0; j < entries.length; j++)
      if (!sameCells(before[j]!, entries[j]!)) {
        equal = false
        break
      }
    if (equal) return
  }
  check(s.maps.length < NODES, 'bounded raw Map required')
  const ref = reference(s, target),
    saved = freeze(entries)
  let stringReferences = saved.length > 0
  for (let i = 0; stringReferences && i < saved.length; i++) {
    const pair = saved[i]!
    stringReferences = typeof pair[0] === 'string' && object(pair[1])
  }
  // Compile private topology only for the full Raw validator. Lookup keeps
  // its original operand path; neither plan retains a strong world target.
  let rawStrings: RawStringReferenceMapPlan | undefined
  if (stringReferences && !s.lookup) {
    const keys = captureList<string>(),
      indices = captureList<number>()
    for (let i = 0; i < saved.length; i++) {
      const pair = saved[i]!
      appendCapture(keys, pair[0] as string)
      appendCapture(indices, (pair[1] as Reference).index)
    }
    rawStrings = freeze({ keys: freeze(keys), indices: freeze(indices) })
  }
  const row: MapRow = head
    ? { kind: 'native-map', target: ref, entries: saved, stringReferences, rawStrings, previous: head }
    : { kind: 'native-map', target: ref, entries: saved, stringReferences, rawStrings }
  apply(weakSet, s.mapSeen, [target, row])
  appendCapture(s.maps, row)
}
function rememberGenerationMap(s: Scope, input: object, stamp: OwnedRegistryGenerationToken, size: number): void {
  check(isInteger(size) && size >= 0 && size <= 100000, 'bounded owned registry generation required')
  const before = referenceGet(s.generationSeen, input)
  const saved = reference(s, stamp)
  if (before) {
    check(before.stamp === saved && before.size === size, 'owned registry generation changed')
    return
  }
  check(s.maps.length < NODES, 'bounded raw Map required')
  const row: OwnedGenerationMapRow = { kind: 'owned-registry', target: reference(s, input), stamp: saved, size }
  apply(weakSet, s.generationSeen, [input, row])
  appendCapture(s.maps, row)
}
function assertGenerationMap(
  row: OwnedGenerationMapRow,
  target: object | undefined,
  targets: Record<number, object | undefined>,
): void {
  const stamp = assertedReference(row.stamp, targets)
  check(target && stamp, 'owned registry generation expired')
  assertOwnedRegistryGeneration(stamp as OwnedRegistryGenerationToken, target)
  const current = readOwnedRegistryGenerationMetadata(target)
  check(current && current.stamp === stamp && current.size === row.size, 'owned registry generation identity changed')
}
function rememberAccessor(s: Scope, target: object, key: PropertyKey, d: PropertyDescriptor): void {
  const get = d.get ? reference(s, d.get) : null,
    set = d.set ? reference(s, d.set) : null,
    head = referenceGet(s.accessorSeen, target)
  for (let row = head; row; row = observerPrevious(row))
    if (
      row.key === key &&
      row.get === get &&
      row.set === set &&
      row.enumerable === d.enumerable &&
      row.configurable === d.configurable
    )
      return
  check(s.accessors.length < NODES, 'raw accessor bound exceeded')
  const ref = reference(s, target),
    row: AccessorRow = head
      ? { target: ref, key, get, set, enumerable: d.enumerable, configurable: d.configurable, previous: head }
      : { target: ref, key, get, set, enumerable: d.enumerable, configurable: d.configurable }
  apply(weakSet, s.accessorSeen, [target, row])
  appendCapture(s.accessors, row)
}
function rememberSet(s: Scope, target: object, names: CaptureList<string>, word: number): void {
  const head = referenceGet(s.setSeen, target)
  for (let before = head; before; before = observerPrevious(before))
    if (before.word === word && sameCells(before.names, names)) return
  check(s.sets.length < NODES, 'raw Set bound exceeded')
  const ref = reference(s, target),
    saved = freeze(names),
    row: SetRow = head ? { target: ref, names: saved, word, previous: head } : { target: ref, names: saved, word }
  apply(weakSet, s.setSeen, [target, row])
  appendCapture(s.sets, row)
}
function rememberMutableSet(s: Scope, flags: object, names: CaptureList<string>, word: number): void {
  const head = referenceGet(s.mutableSetSeen, flags)
  for (let before = head; before; before = observerPrevious(before))
    if (before.word === word && sameCells(before.names, names)) return
  check(s.mutableSets.length < NODES, 'raw mutable Set bound exceeded')
  const ref = reference(s, flags),
    saved = freeze(names),
    row: MutableSetRow = head ? { flags: ref, names: saved, word, previous: head } : { flags: ref, names: saved, word }
  apply(weakSet, s.mutableSetSeen, [flags, row])
  appendCapture(s.mutableSets, row)
}
function plain(input: object): object {
  if (!isProxy(input)) return input
  const target = apply(rawTarget, Prototype, [input])
  check(target && !isProxy(target), 'unbranded proxy refused before DATA access')
  return target
}
function node(s: Scope, input: object): object {
  if (s.lookup) return lookupNode(s, input)
  const target = plain(input)
  if (target !== input && !apply(weakHas, s.aliasSeen, [input])) {
    check(s.aliases.length < NODES, 'raw proxy bound exceeded')
    apply(weakAdd, s.aliasSeen, [input])
    appendCapture(s.aliases, { proxy: reference(s, input), target: reference(s, target) })
  }
  if (!apply(weakHas, s.nodeSeen, [target])) {
    check(s.nodes.length < NODES, 'raw node bound exceeded')
    const prototype = getPrototype(target)
    check(prototype === null || !isProxy(prototype), 'unknown prototype proxy refused')
    apply(weakAdd, s.nodeSeen, [target])
    appendCapture(s.nodes, {
      target: reference(s, target),
      prototype: observerIsExtensible(target) ? (prototype === null ? null : reference(s, prototype)) : undefined,
    })
  }
  return target
}
function ownedPropertyDescriptor(
  s: Scope,
  target: object,
  key: PropertyKey,
  descriptor: PropertyDescriptor,
): PropertyDescriptor | undefined {
  // node/plain has already admitted the actual non-Proxy holder. The owner
  // proves its exact installed accessor; unknown getters are never invoked.
  const current = readOwnedRegistryProperty(target, key)
  if (current === null) return undefined
  let seen = referenceGet(s.seen, target)
  const before = seen ? (apply(mapGet, seen, [key]) as EdgeObservation | undefined) : undefined
  if (!before) {
    check(s.edges.length < EDGES, 'raw edge bound exceeded')
    const token = captureOwnedRegistryProperty(target, key)
    check(token, 'owned registry property capture changed')
    if (!seen) {
      seen = new rawMap()
      apply(weakSet, s.seen, [target, seen])
    }
    // The opaque token owns only weak holder/view witnesses, never a graph.
    const row: OwnedPropertyEdge = { kind: 'owned-property', target: reference(s, target), key, token }
    apply(mapSet, seen, [key, row])
    appendCapture(s.edges, row)
  }
  return {
    __proto__: null,
    value: current,
    writable: false,
    enumerable: descriptor.enumerable,
    configurable: descriptor.configurable,
  } as PropertyDescriptor
}
function edge(s: Scope, target: object, key: PropertyKey, mutableValue = false): PropertyDescriptor | undefined {
  const d = getDescriptor(target, key)
  if (d && !hasOwn(d, 'value')) {
    const owned = ownedPropertyDescriptor(s, target, key, d)
    if (owned) return owned
    fail('accessor refused before invocation: ' + rawString(key))
  }
  let seen = referenceGet(s.seen, target)
  const before = seen ? (apply(mapGet, seen, [key]) as EdgeObservation | undefined) : undefined
  // A genuine non-Proxy Array already closed to extensions cannot gain a
  // missing own key. Keep every earlier observation, and still traverse and
  // fence the inherited lookup through jsData/lookupPrototype below.
  if (!before && !d && isArray(target) && !observerIsExtensible(target)) return d
  // All callers have already recorded node(target). An ordinary own DATA
  // property with both bits false cannot change value, flags or existence.
  // Keep any earlier edge: capture must not hide a pre-existing mutable/absent fact.
  if (!before && d && d.configurable === false && d.writable === false) return d
  if (!seen) {
    seen = new rawMap()
    apply(weakSet, s.seen, [target, seen])
  }
  if (!before) {
    check(s.edges.length < EDGES, 'raw edge bound exceeded')
    const row: Edge = {
      kind: 'data',
      target: reference(s, target),
      key,
      descriptor: d
        ? {
            mutableValue,
            value: value(s, d.value),
            writable: d.writable,
            enumerable: d.enumerable,
            configurable: d.configurable,
          }
        : null,
    }
    apply(mapSet, seen, [key, row])
    appendCapture(s.edges, row)
  } else if (!mutableValue && before.kind === 'data' && before.descriptor?.mutableValue)
    before.descriptor.mutableValue = false
  return d
}
function jsData(s: Scope, input: object, key: PropertyKey, depth: number, mutableValue = false): unknown {
  check(depth < DEPTH, 'raw DATA inheritance bound exceeded')
  const target = node(s, input),
    d = edge(s, target, key, mutableValue)
  if (d) return d.value
  const prototype = s.lookup ? lookupPrototype(s, target) : getPrototype(target)
  return prototype === null ? undefined : jsData(s, prototype, key, depth + 1, mutableValue)
}
function field(
  s: Scope,
  input: object,
  key: PropertyKey,
  depth: number,
  visited: Set<object> | undefined,
  mutableValue = false,
): unknown {
  check(depth < DEPTH && (!visited || !apply(setHas, visited, [input])), 'raw prototype fallback cycle or depth')
  if (visited) apply(setAdd, visited, [input])
  const target = node(s, input),
    found = jsData(s, target, key, 0, mutableValue)
  if (found !== undefined || target === input) return found
  const inherited = jsData(s, target, '_prototype', 0)
  if (!object(inherited)) return undefined
  // Ordinary DATA reads finish above. Only a genuine loader-proxy fallback
  // needs a private ancestry Set. Record the root before traversing it, so
  // cycles/depth and all subsequent checks retain their original semantics.
  if (!visited) {
    visited = new rawSet()
    apply(setAdd, visited, [input])
  }
  return field(s, inherited, key, depth + 1, visited, mutableValue)
}
export function createAuthorityRawPlanningData(): AuthorityRawPlanningData {
  const cap: AuthorityRawPlanningData = freeze({ profile: 'authority-raw-planning-data-v1', version: 1 })
  apply(weakSet, bindings, [
    cap,
    {
      assertionScratch: undefined,
      lookup: undefined,
      mutableSets: captureList<MutableSetRow>(),
      accessors: captureList<AccessorRow>(),
      keys: captureList<KeyRow>(),
      maps: captureList<MapObservation>(),
      generationSeen: new rawWeakMap(),
      edges: captureList<EdgeObservation>(),
      nodes: captureList<Node>(),
      aliases: captureList<Alias>(),
      sets: captureList<SetRow>(),
      keySeen: new rawWeakMap(),
      mapSeen: new rawWeakMap(),
      accessorSeen: new rawWeakMap(),
      setSeen: new rawWeakMap(),
      mutableSetSeen: new rawWeakMap(),
      referenceCount: 0,
      references: new rawWeakMap(),
      seen: new rawWeakMap(),
      nodeSeen: new rawWeakSet(),
      aliasSeen: new rawWeakSet(),
    },
  ])
  return cap
}
/** Mirror the loader's branded proxy precedence without invoking its get trap. */
export function readAuthorityRawPlanningField(
  recipe: AuthorityRawPlanningData,
  input: unknown,
  key: PropertyKey,
): unknown {
  check(object(input), 'raw object required')
  return field(scope(recipe), input, propertyKey(key), 0, undefined)
}
/** Own DATA is used for canonical Entity/Manager slots; inheritance is refused. */
export function readAuthorityRawPlanningOwn(
  recipe: AuthorityRawPlanningData,
  input: unknown,
  key: PropertyKey,
): unknown {
  check(object(input), 'raw object required')
  const normalized = propertyKey(key),
    s = scope(recipe),
    target = node(s, input)
  return edge(s, target, normalized)?.value
}
function word(input: unknown, names: readonly string[]): number {
  check(object(input) && !isProxy(input) && getPrototype(input) === setPrototype, 'ordinary native Set required')
  // Native membership and the private, already validated name list cannot
  // invoke a callback. Once every current member has a unique known name,
  // later absent names cannot affect the word. Unknown members still leave
  // count below size after the full scan and retain the original refusal.
  const size = apply(setSize, input, [])
  if (size === 0) return 0
  let count = 0,
    result = 0
  for (let i = 0; i < names.length; i++)
    if (flagSetHas(input, names[i]!)) {
      count++
      result = (result | (2 ** i)) >>> 0
      if (count === size) return result
    }
  return fail('unknown or nonstring raw native flag')
}
export function readAuthorityRawPlanningFlags(
  recipe: AuthorityRawPlanningData,
  input: unknown,
  names: readonly string[],
): number {
  check(isArray(names) && !isProxy(names) && names.length <= 32, 'bounded flag names required')
  const exact = captureList<string>(),
    seen = new rawSet<string>()
  for (let i = 0; i < names.length; i++) {
    const d = getDescriptor(names, rawString(i))
    check(
      d && hasOwn(d, 'value') && typeof d.value === 'string' && !apply(setHas, seen, [d.value]),
      'own unique flag-name DATA required',
    )
    apply(setAdd, seen, [d.value])
    appendCapture(exact, d.value)
  }
  const s = scope(recipe),
    set = readAuthorityRawPlanningField(recipe, input, '_set'),
    result = word(set, exact)
  rememberSet(s, set as object, exact, result)
  return result
}
/** Semantic backing-Set replacement recipe for Source owners that already
 * permit an equivalent newly allocated Set. The Flags object's DATA lookup
 * shape stays exact; only the resolved backing Set pointer may change. Do not
 * additionally pin that _set edge with the exact/record reader. */
export function readAuthorityRawPlanningMutableFlags(
  recipe: AuthorityRawPlanningData,
  input: unknown,
  names: readonly string[],
): number {
  check(object(input), 'raw Flags object required')
  const s = scope(recipe),
    exact = captureList<string>(),
    seen = new rawSet<string>()
  check(isArray(names) && !isProxy(names) && names.length <= 32, 'bounded flag names required')
  for (let i = 0; i < names.length; i++) {
    const d = getDescriptor(names, rawString(i))
    check(
      d && hasOwn(d, 'value') && typeof d.value === 'string' && !apply(setHas, seen, [d.value]),
      'own unique flag-name DATA required',
    )
    apply(setAdd, seen, [d.value])
    appendCapture(exact, d.value)
  }
  const result = word(field(s, input, '_set', 0, undefined, true), exact)
  rememberMutableSet(s, input, exact, result)
  return result
}
export function readAuthorityRawPlanningPoint(
  recipe: AuthorityRawPlanningData,
  input: unknown,
): readonly [number, number] {
  const x = readAuthorityRawPlanningField(recipe, input, 'x'),
    y = readAuthorityRawPlanningField(recipe, input, 'y')
  check(
    typeof x === 'number' &&
      isInteger(x) &&
      x >= -0x80000000 &&
      x <= 0x7fffffff &&
      typeof y === 'number' &&
      isInteger(y) &&
      y >= -0x80000000 &&
      y <= 0x7fffffff,
    'signed32 raw point required',
  )
  return freeze([x, y])
}
/** Structural identity of a known intrinsic accessor only; NEVER its result.
 * Scalar readers continue to refuse every accessor. */
export function pinAuthorityRawPlanningAccessor(
  recipe: AuthorityRawPlanningData,
  input: object,
  key: PropertyKey,
  getter: Function | undefined,
  setter: Function | undefined = undefined,
): void {
  check(object(input), 'raw object required')
  const normalized = propertyKey(key),
    s = scope(recipe),
    target = node(s, input),
    d = getDescriptor(target, normalized)
  check(d && !hasOwn(d, 'value') && d.get === getter && d.set === setter, 'known accessor identity changed')
  rememberAccessor(s, target, normalized, d)
}
/** Exact raw own-key set plus DATA descriptors; additions and deletions are fenced. */
export function readAuthorityRawPlanningRecord(
  recipe: AuthorityRawPlanningData,
  input: unknown,
): readonly (readonly [PropertyKey, unknown])[] {
  check(object(input), 'raw record required')
  const s = scope(recipe),
    target = node(s, input),
    closed = observerIsExtensible(target) === false,
    keys = ownKeys(target),
    out = captureList<readonly [PropertyKey, unknown]>()
  check(keys.length <= 100000, 'bounded raw record required')
  let permanent = closed
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!,
      d = edge(s, target, key)
    check(d, 'raw record key disappeared')
    if (d.configurable !== false) permanent = false
    appendCapture(out, freeze([key, d.value]))
  }
  // A previously nonextensible ordinary target with only nonconfigurable
  // own fields cannot change its key set/order. Earlier key rows stay intact.
  if (!permanent || observerIsExtensible(target)) rememberKeys(s, target, keys)
  return exposeCapture(out)
}
/** Dense own DATA only; no Array iterator or indexed getter is dispatched. */
export function readAuthorityRawPlanningArray(recipe: AuthorityRawPlanningData, input: unknown): readonly unknown[] {
  check(isArray(input) && !isProxy(input), 'ordinary raw Array required')
  const s = scope(recipe),
    target = node(s, input),
    length = edge(s, target, 'length')?.value
  check(
    typeof length === 'number' && isInteger(length) && length >= 0 && length <= 100000,
    'bounded raw Array required',
  )
  const out = captureList<unknown>()
  for (let i = 0; i < length; i++) {
    const d = edge(s, target, rawString(i))
    check(d, 'dense own array DATA required')
    appendCapture(out, d.value)
  }
  return exposeCapture(out)
}
/** Captured native traversal: caller Map iterators/getters are never consulted. */
export function readAuthorityRawPlanningMap(
  recipe: AuthorityRawPlanningData,
  input: unknown,
): readonly (readonly [unknown, unknown])[] {
  const owned = readOwnedRegistryGenerationMetadata(input)
  if (owned) {
    rememberGenerationMap(scope(recipe), input as object, owned.stamp, owned.size)
    return copyOwnedRegistryGenerationEntries(input as ReadonlyMap<unknown, unknown>)
  }
  check(object(input) && !isProxy(input), 'ordinary native Map required')
  const s = scope(recipe),
    count = apply(mapSize, input, []) as number
  check(count <= 100000, 'bounded raw Map required')
  const result = captureList<readonly [unknown, unknown]>(),
    saved = captureList<readonly [Value, Value]>(),
    iterator = apply(mapEntries, input, [])
  for (let i = 0; i <= count; i++) {
    const next = apply(mapNext, iterator, [])
    if (next.done) {
      check(i === count, 'raw Map size changed')
      break
    }
    check(i < count, 'raw Map exceeded captured size')
    const pair = next.value
    appendCapture(result, freeze([pair[0], pair[1]]))
    appendCapture(saved, freeze([value(s, pair[0]), value(s, pair[1])]))
  }
  rememberMap(s, input, saved)
  return exposeCapture(result)
}
/** Record ordered membership without projecting a defining-owner generation. */
export function recordAuthorityRawPlanningMap(recipe: AuthorityRawPlanningData, input: unknown): number {
  const owned = readOwnedRegistryGenerationMetadata(input)
  if (owned) {
    rememberGenerationMap(scope(recipe), input as object, owned.stamp, owned.size)
    return owned.size
  }
  return readAuthorityRawPlanningMap(recipe, input).length
}
// Every row target below was admitted as an ordinary non-Proxy object at
// capture. Its genuine WeakRef cannot change identity or turn into a Proxy.
// Re-read all lifetime, prototype, descriptor and collection facts; only the
// immutable target classification is omitted here. Capture-time admission and
// fresh classification of newly resolved flag Sets remain unchanged.
/** No provider, iterator, getter, Source review or mutable-world callback. */
export function assertAuthorityRawPlanningData(recipe: AuthorityRawPlanningData): void {
  const s = scope(recipe),
    kept = executionKeptTargets(s),
    targets = checkoutAssertionTargets(s)
  let stringMap: RawStringReferenceMapAssertion | undefined
  try {
    for (let indexaccessors = 0; indexaccessors < s.accessors.length; indexaccessors++) {
      const row = s.accessors[indexaccessors]!
      const target = assertedReference(row.target, targets, kept)
      check(target, 'known accessor target expired')
      const d = getDescriptor(target, row.key)
      check(
        d &&
          !hasOwn(d, 'value') &&
          sameValue(s, row.get ?? undefined, d.get, targets) &&
          sameValue(s, row.set ?? undefined, d.set, targets) &&
          d.enumerable === row.enumerable &&
          d.configurable === row.configurable,
        'known accessor descriptor changed',
      )
    }
    for (let indexkeys = 0; indexkeys < s.keys.length; indexkeys++) {
      const row = s.keys[indexkeys]!
      const target = assertedReference(row.target, targets, kept)
      check(target, 'raw record expired')
      const keys = ownKeys(target)
      check(keys.length === row.keys.length, 'raw record key set changed')
      for (let i = 0; i < keys.length; i++) check(keys[i] === row.keys[i], 'raw record key order changed')
    }
    for (let indexmaps = 0; indexmaps < s.maps.length; indexmaps++) {
      const row = s.maps[indexmaps]!
      const target = assertedReference(row.target, targets, kept)
      if (row.kind === 'owned-registry') {
        assertGenerationMap(row, target, targets)
        continue
      }
      check(target && apply(mapSize, target, []) === row.entries.length, 'raw Map expired or changed size')
      let index = 0,
        fault = 0
      if (row.stringReferences) {
        const plan = row.rawStrings!
        if (stringMap) {
          stringMap.keys = plan.keys
          stringMap.indices = plan.indices
          stringMap.index = 0
          stringMap.fault = 0
        } else
          stringMap = { references: s.references, targets, keys: plan.keys, indices: plan.indices, index: 0, fault: 0 }
        apply(mapForEach, target, [assertRawStringReferenceMapEntry, stringMap])
        index = stringMap.index
        fault = stringMap.fault
      } else
        apply(mapForEach, target, [
          (actualValue: unknown, actualKey: unknown) => {
            if (fault) return
            if (index >= row.entries.length) {
              fault = 2
              return
            }
            const before = row.entries[index]!
            if (!sameValue(s, before[0], actualKey, targets) || !sameValue(s, before[1], actualValue, targets)) {
              fault = 1
              return
            }
            index++
          },
        ])
      check(fault !== 2, 'raw Map traversal changed')
      check(fault === 0 && index === row.entries.length, 'raw Map membership/order changed')
    }
    for (let indexaliases = 0; indexaliases < s.aliases.length; indexaliases++) {
      const row = s.aliases[indexaliases]!
      const proxy = assertedReference(row.proxy, targets, kept)
      check(
        proxy && sameValue(s, row.target, apply(rawTarget, Prototype, [proxy]), targets),
        'loader proxy target changed',
      )
    }
    for (let indexnodes = 0; indexnodes < s.nodes.length; indexnodes++) {
      const row = s.nodes[indexnodes]!
      const target = assertedReference(row.target, targets, kept),
        prototype = row.prototype ? assertedReference(row.prototype, targets, kept) : null
      check(
        target &&
          (row.prototype === undefined || ((!row.prototype || prototype) && getPrototype(target) === prototype)),
        'raw DATA prototype changed',
      )
    }
    // The same genuine WeakRef has one immutable target. Keep it strongly for
    // a consecutive run, while re-reading every descriptor/comparison in order.
    let edgeReference: Reference | undefined, edgeTarget: object | undefined
    for (let indexedges = 0; indexedges < s.edges.length; indexedges++) {
      const row = s.edges[indexedges]!
      if (row.kind === 'owned-property') {
        const target = assertedReference(row.target, targets, kept)
        check(target, 'owned registry property holder expired')
        assertOwnedRegistryProperty(row.token, target, row.key)
        continue
      }
      if (row.target !== edgeReference) {
        edgeTarget = assertedReference(row.target, targets, kept)
        check(edgeTarget, 'raw DATA object expired')
        edgeReference = row.target
      }
      const d = getDescriptor(edgeTarget!, row.key),
        before = row.descriptor
      if (
        !(before
          ? !!d &&
            hasOwn(d, 'value') &&
            (before.mutableValue ? object(d.value) : sameValue(s, before.value, d.value, targets)) &&
            d.writable === before.writable &&
            d.enumerable === before.enumerable &&
            d.configurable === before.configurable
          : d === undefined)
      )
        fail('raw DATA edge changed: ' + rawString(row.key))
    }
    for (let indexmutableSets = 0; indexmutableSets < s.mutableSets.length; indexmutableSets++) {
      const row = s.mutableSets[indexmutableSets]!
      const flags = assertedReference(row.flags, targets, kept)
      check(
        flags && word(field(s, flags, '_set', 0, undefined, true), row.names) === row.word,
        'raw semantic flag Set changed',
      )
    }
    for (let indexsets = 0; indexsets < s.sets.length; indexsets++) {
      const row = s.sets[indexsets]!
      const target = assertedReference(row.target, targets, kept)
      check(target && word(target, row.names) === row.word, 'raw native flag Set changed')
    }
  } finally {
    releaseAssertionTargets(s, targets)
  }
}
export function disposeAuthorityRawPlanningData(recipe: AuthorityRawPlanningData): void {
  const s = object(recipe) ? referenceGet(bindings, recipe) : undefined
  if (!s) return
  retireExecutionScope(s)
  s.mutableSets.length = 0
  s.accessors.length = 0
  s.keys.length = 0
  s.maps.length = 0
  s.edges.length = 0
  s.nodes.length = 0
  s.aliases.length = 0
  s.sets.length = 0
  apply(weakDelete, bindings, [recipe])
}

function lookupScope(value: AuthorityLookupPlanningData): Scope {
  const s = object(value) ? referenceGet(lookupBindings, value) : undefined
  check(s, 'foreign or disposed lookup DATA recipe')
  return s
}
function lookupNode(s: Scope, input: object): object {
  const target = plain(input)
  if (target !== input && !apply(weakHas, s.aliasSeen, [input])) {
    check(s.aliases.length < NODES, 'raw proxy bound exceeded')
    apply(weakAdd, s.aliasSeen, [input])
    appendCapture(s.aliases, { proxy: reference(s, input), target: reference(s, target) })
  }
  if (!apply(weakHas, s.nodeSeen, [target])) {
    check(s.nodes.length < NODES, 'raw node bound exceeded')
    apply(weakAdd, s.nodeSeen, [target])
    appendCapture(s.nodes, { target: reference(s, target), prototype: undefined })
  }
  return target
}
function lookupPrototype(s: Scope, target: object): object | null {
  const state = s.lookup!
  const prototype = getPrototype(target)
  check(prototype === null || !isProxy(prototype), 'unknown prototype proxy refused')
  if (!apply(weakHas, state.prototypeSeen, [target])) {
    check(state.prototypes.length < NODES, 'lookup prototype bound exceeded')
    apply(weakAdd, state.prototypeSeen, [target])
    appendCapture(state.prototypes, {
      target: reference(s, target),
      prototype: prototype === null ? null : reference(s, prototype),
    })
  }
  return prototype
}
/** Compile only immutable instruction topology, never observed world results. */
function lookupLifetimeNodes(s: Scope): readonly Node[] {
  const state = s.lookup!,
    signature =
      s.nodes.length +
      ':' +
      s.edges.length +
      ':' +
      s.keys.length +
      ':' +
      s.maps.length +
      ':' +
      s.accessors.length +
      ':' +
      s.aliases.length +
      ':' +
      state.prototypes.length
  if (state.compiled?.signature === signature) return state.compiled.nodes
  const covered = new rawWeakSet<object>(),
    mark = (ref: Reference) => {
      apply(weakAdd, covered, [ref])
    }
  // Only unconditional explicit-presence instructions count. Value comparison
  // operands, optional accessors and mutable-value references never count.
  for (let i = 0; i < s.edges.length; i++) mark(s.edges[i]!.target)
  for (let i = 0; i < s.keys.length; i++) mark(s.keys[i]!.target)
  for (let i = 0; i < s.maps.length; i++) mark(s.maps[i]!.target)
  for (let i = 0; i < s.accessors.length; i++) mark(s.accessors[i]!.target)
  for (let i = 0; i < s.aliases.length; i++) {
    mark(s.aliases[i]!.proxy)
    mark(s.aliases[i]!.target)
  }
  for (let i = 0; i < state.prototypes.length; i++) {
    const row = state.prototypes[i]!
    mark(row.target)
    if (row.prototype) mark(row.prototype)
  }
  const nodes = captureList<Node>()
  for (let i = 0; i < s.nodes.length; i++) {
    const row = s.nodes[i]!
    if (!apply(weakHas, covered, [row.target])) appendCapture(nodes, row)
  }
  const exact = freeze(nodes)
  state.compiled = { signature, nodes: exact }
  return exact
}

export function createAuthorityLookupPlanningData(): AuthorityLookupPlanningData {
  const cap: AuthorityLookupPlanningData = freeze({ profile: 'authority-lookup-planning-data-v1', version: 1 })
  apply(weakSet, lookupBindings, [
    cap,
    {
      assertionScratch: undefined,
      lookup: {
        identityBorrow: undefined,
        prototypes: captureList<LookupPrototype>(),
        prototypeSeen: new rawWeakSet(),
        compiled: undefined,
      },
      mutableSets: captureList<MutableSetRow>(),
      accessors: captureList<AccessorRow>(),
      keys: captureList<KeyRow>(),
      maps: captureList<MapObservation>(),
      generationSeen: new rawWeakMap(),
      edges: captureList<EdgeObservation>(),
      nodes: captureList<Node>(),
      aliases: captureList<Alias>(),
      sets: captureList<SetRow>(),
      keySeen: new rawWeakMap(),
      mapSeen: new rawWeakMap(),
      accessorSeen: new rawWeakMap(),
      setSeen: new rawWeakMap(),
      mutableSetSeen: new rawWeakMap(),
      referenceCount: 0,
      references: new rawWeakMap(),
      seen: new rawWeakMap(),
      nodeSeen: new rawWeakSet(),
      aliasSeen: new rawWeakSet(),
    },
  ])
  return cap
}

export function readAuthorityLookupPlanningField(
  recipe: AuthorityLookupPlanningData,
  input: unknown,
  key: PropertyKey,
): unknown {
  check(object(input), 'raw object required')
  return field(lookupScope(recipe), input, propertyKey(key), 0, undefined)
}

export function readAuthorityLookupPlanningOwn(
  recipe: AuthorityLookupPlanningData,
  input: unknown,
  key: PropertyKey,
): unknown {
  check(object(input), 'raw object required')
  const normalized = propertyKey(key),
    s = lookupScope(recipe),
    target = node(s, input)
  return edge(s, target, normalized)?.value
}

export function readAuthorityLookupPlanningPoint(
  recipe: AuthorityLookupPlanningData,
  input: unknown,
): readonly [number, number] {
  const x = readAuthorityLookupPlanningField(recipe, input, 'x'),
    y = readAuthorityLookupPlanningField(recipe, input, 'y')
  check(
    typeof x === 'number' &&
      isInteger(x) &&
      x >= -0x80000000 &&
      x <= 0x7fffffff &&
      typeof y === 'number' &&
      isInteger(y) &&
      y >= -0x80000000 &&
      y <= 0x7fffffff,
    'signed32 raw point required',
  )
  return freeze([x, y])
}

export function pinAuthorityLookupPlanningAccessor(
  recipe: AuthorityLookupPlanningData,
  input: object,
  key: PropertyKey,
  getter: Function | undefined,
  setter: Function | undefined = undefined,
): void {
  check(object(input), 'raw object required')
  const normalized = propertyKey(key),
    s = lookupScope(recipe),
    target = node(s, input),
    d = getDescriptor(target, normalized)
  check(d && !hasOwn(d, 'value') && d.get === getter && d.set === setter, 'known accessor identity changed')
  rememberAccessor(s, target, normalized, d)
}

export function readAuthorityLookupPlanningRecord(
  recipe: AuthorityLookupPlanningData,
  input: unknown,
): readonly (readonly [PropertyKey, unknown])[] {
  check(object(input), 'raw record required')
  const s = lookupScope(recipe),
    target = node(s, input),
    closed = observerIsExtensible(target) === false,
    keys = ownKeys(target),
    out = captureList<readonly [PropertyKey, unknown]>()
  check(keys.length <= 100000, 'bounded raw record required')
  let permanent = closed
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!,
      d = edge(s, target, key)
    check(d, 'raw record key disappeared')
    if (d.configurable !== false) permanent = false
    appendCapture(out, freeze([key, d.value]))
  }
  // A previously nonextensible ordinary target with only nonconfigurable
  // own fields cannot change its key set/order. Earlier key rows stay intact.
  if (!permanent || observerIsExtensible(target)) rememberKeys(s, target, keys)
  return exposeCapture(out)
}

export function readAuthorityLookupPlanningArray(
  recipe: AuthorityLookupPlanningData,
  input: unknown,
): readonly unknown[] {
  check(isArray(input) && !isProxy(input), 'ordinary raw Array required')
  const s = lookupScope(recipe),
    target = node(s, input),
    length = edge(s, target, 'length')?.value
  check(
    typeof length === 'number' && isInteger(length) && length >= 0 && length <= 100000,
    'bounded raw Array required',
  )
  const out = captureList<unknown>()
  for (let i = 0; i < length; i++) {
    const d = edge(s, target, rawString(i))
    check(d, 'dense own array DATA required')
    appendCapture(out, d.value)
  }
  return exposeCapture(out)
}

function lookupMapCapture(
  recipe: AuthorityLookupPlanningData,
  input: unknown,
  project: true,
): readonly (readonly [unknown, unknown])[]
function lookupMapCapture(recipe: AuthorityLookupPlanningData, input: unknown, project: false): number
function lookupMapCapture(
  recipe: AuthorityLookupPlanningData,
  input: unknown,
  project: boolean,
): readonly (readonly [unknown, unknown])[] | number {
  const owned = readOwnedRegistryGenerationMetadata(input)
  if (owned) {
    rememberGenerationMap(lookupScope(recipe), input as object, owned.stamp, owned.size)
    return project ? copyOwnedRegistryGenerationEntries(input as ReadonlyMap<unknown, unknown>) : owned.size
  }
  check(object(input) && !isProxy(input), 'ordinary native Map required')
  const s = lookupScope(recipe),
    count = apply(mapSize, input, []) as number
  check(count <= 100000, 'bounded raw Map required')
  const result = project ? captureList<readonly [unknown, unknown]>() : undefined,
    saved = captureList<readonly [Value, Value]>(),
    iterator = apply(mapEntries, input, [])
  for (let i = 0; i <= count; i++) {
    const next = apply(mapNext, iterator, [])
    if (next.done) {
      check(i === count, 'raw Map size changed')
      break
    }
    check(i < count, 'raw Map exceeded captured size')
    const pair = next.value
    if (project) appendCapture(result!, freeze([pair[0], pair[1]]))
    appendCapture(saved, freeze([value(s, pair[0]), value(s, pair[1])]))
  }
  rememberMap(s, input, saved)
  return project ? exposeCapture(result!) : count
}
export function readAuthorityLookupPlanningMap(
  recipe: AuthorityLookupPlanningData,
  input: unknown,
): readonly (readonly [unknown, unknown])[] {
  return lookupMapCapture(recipe, input, true)
}
/** Record the same complete ordered Map recipe without a public projection. */
export function recordAuthorityLookupPlanningMap(recipe: AuthorityLookupPlanningData, input: unknown): number {
  return lookupMapCapture(recipe, input, false)
}

/** Explicit policy pin, independent of whether a DATA lookup traverses it. */
export function pinAuthorityLookupPlanningPrototype(
  recipe: AuthorityLookupPlanningData,
  input: object,
  expectedPrototype: object | null,
): void {
  check(object(input) && (expectedPrototype === null || object(expectedPrototype)), 'lookup prototype target required')
  const s = lookupScope(recipe),
    target = node(s, input)
  check(lookupPrototype(s, target) === expectedPrototype, 'lookup prototype policy changed')
}

export function assertAuthorityLookupPlanningData(recipe: AuthorityLookupPlanningData): void {
  const s = lookupScope(recipe),
    targets = checkoutAssertionTargets(s),
    borrow = s.lookup!.identityBorrow,
    kept = borrow?.active ? borrow.targets : undefined
  try {
    for (let indexaccessors = 0; indexaccessors < s.accessors.length; indexaccessors++) {
      const row = s.accessors[indexaccessors]!
      const target = assertedReference(row.target, targets, kept)
      check(target, 'known accessor target expired')
      const d = getDescriptor(target, row.key)
      check(
        d &&
          !hasOwn(d, 'value') &&
          sameValue(s, row.get ?? undefined, d.get, targets) &&
          sameValue(s, row.set ?? undefined, d.set, targets) &&
          d.enumerable === row.enumerable &&
          d.configurable === row.configurable,
        'known accessor descriptor changed',
      )
    }
    for (let indexkeys = 0; indexkeys < s.keys.length; indexkeys++) {
      const row = s.keys[indexkeys]!
      const target = assertedReference(row.target, targets, kept)
      check(target, 'raw record expired')
      const keys = ownKeys(target)
      check(keys.length === row.keys.length, 'raw record key set changed')
      for (let i = 0; i < keys.length; i++) check(keys[i] === row.keys[i], 'raw record key order changed')
    }
    for (let indexmaps = 0; indexmaps < s.maps.length; indexmaps++) {
      const row = s.maps[indexmaps]!
      const target = assertedReference(row.target, targets, kept)
      if (row.kind === 'owned-registry') {
        assertGenerationMap(row, target, targets)
        continue
      }
      check(target && apply(mapSize, target, []) === row.entries.length, 'raw Map expired or changed size')
      let index = 0,
        fault = 0
      if (row.stringReferences)
        apply(mapForEach, target, [
          (actualValue: unknown, actualKey: unknown) => {
            if (fault) return
            if (index >= row.entries.length) {
              fault = 2
              return
            }
            const before = row.entries[index]!
            if (before[0] !== actualKey || !sameMapReference(s, before[1] as Reference, actualValue, targets)) {
              fault = 1
              return
            }
            index++
          },
        ])
      else
        apply(mapForEach, target, [
          (actualValue: unknown, actualKey: unknown) => {
            if (fault) return
            if (index >= row.entries.length) {
              fault = 2
              return
            }
            const before = row.entries[index]!
            if (!sameValue(s, before[0], actualKey, targets) || !sameValue(s, before[1], actualValue, targets)) {
              fault = 1
              return
            }
            index++
          },
        ])
      check(fault !== 2, 'raw Map traversal changed')
      check(fault === 0 && index === row.entries.length, 'raw Map membership/order changed')
    }
    for (let indexaliases = 0; indexaliases < s.aliases.length; indexaliases++) {
      const row = s.aliases[indexaliases]!
      const proxy = assertedReference(row.proxy, targets, kept)
      check(
        proxy && sameValue(s, row.target, apply(rawTarget, Prototype, [proxy]), targets),
        'loader proxy target changed',
      )
    }
    for (let i = 0; i < s.lookup!.prototypes.length; i++) {
      const row = s.lookup!.prototypes[i]!,
        target = assertedReference(row.target, targets, kept),
        prototype = row.prototype ? assertedReference(row.prototype, targets, kept) : null
      check(
        target && (!row.prototype || prototype) && getPrototype(target) === prototype,
        'lookup DATA prototype changed',
      )
    }
    const lifetimeNodes = lookupLifetimeNodes(s)
    for (let i = 0; i < lifetimeNodes.length; i++) {
      const target = assertedReference(lifetimeNodes[i]!.target, targets, kept)
      check(target, 'lookup DATA object expired')
    }
    // The same genuine WeakRef has one immutable target. Keep it strongly for
    // a consecutive run, while re-reading every descriptor/comparison in order.
    let edgeReference: Reference | undefined, edgeTarget: object | undefined
    for (let indexedges = 0; indexedges < s.edges.length; indexedges++) {
      const row = s.edges[indexedges]!
      if (row.kind === 'owned-property') {
        const target = assertedReference(row.target, targets, kept)
        check(target, 'owned registry property holder expired')
        assertOwnedRegistryProperty(row.token, target, row.key)
        continue
      }
      if (row.target !== edgeReference) {
        edgeTarget = assertedReference(row.target, targets, kept)
        check(edgeTarget, 'raw DATA object expired')
        edgeReference = row.target
      }
      const d = getDescriptor(edgeTarget!, row.key),
        before = row.descriptor
      if (
        !(before
          ? !!d &&
            hasOwn(d, 'value') &&
            (before.mutableValue ? object(d.value) : sameValue(s, before.value, d.value, targets)) &&
            d.writable === before.writable &&
            d.enumerable === before.enumerable &&
            d.configurable === before.configurable
          : d === undefined)
      )
        fail('raw DATA edge changed: ' + rawString(row.key))
    }
    for (let indexmutableSets = 0; indexmutableSets < s.mutableSets.length; indexmutableSets++) {
      const row = s.mutableSets[indexmutableSets]!
      const flags = assertedReference(row.flags, targets, kept)
      check(
        flags && word(field(s, flags, '_set', 0, undefined, true), row.names) === row.word,
        'raw semantic flag Set changed',
      )
    }
    for (let indexsets = 0; indexsets < s.sets.length; indexsets++) {
      const row = s.sets[indexsets]!
      const target = assertedReference(row.target, targets, kept)
      check(target && word(target, row.names) === row.word, 'raw native flag Set changed')
    }
  } finally {
    releaseAssertionTargets(s, targets)
  }
}

function retireLookupIdentityBorrow(s: Scope, frame: LookupIdentityBorrow): void {
  if (!frame.active) return
  frame.active = false
  if (isArray(frame.targets)) releaseAssertionTargets(s, frame.targets)
  else {
    for (const key of ownKeys(frame.targets)) delete frame.targets[key as unknown as number]
  }
}
/** Reuse native-dereferenced identities only for one synchronous operation.
 * No descriptor/value/collection verdict is cached. An async result does not
 * prolong the scope: every slot is cleared before the synchronous return. */
export function withAuthorityLookupPlanningIdentityBorrow<T>(recipe: AuthorityLookupPlanningData, body: () => T): T {
  const s = lookupScope(recipe),
    state = s.lookup!,
    frame: LookupIdentityBorrow = { targets: checkoutAssertionTargets(s), parent: state.identityBorrow, active: true }
  state.identityBorrow = frame
  try {
    return body()
  } finally {
    if (state.identityBorrow === frame) state.identityBorrow = frame.parent
    retireLookupIdentityBorrow(s, frame)
  }
}

export function disposeAuthorityLookupPlanningData(recipe: AuthorityLookupPlanningData): void {
  const s = object(recipe) ? referenceGet(lookupBindings, recipe) : undefined
  if (!s) return
  let frame = s.lookup!.identityBorrow
  s.lookup!.identityBorrow = undefined
  while (frame) {
    retireLookupIdentityBorrow(s, frame)
    frame = frame.parent
  }
  s.mutableSets.length = 0
  s.accessors.length = 0
  s.keys.length = 0
  s.maps.length = 0
  s.edges.length = 0
  s.nodes.length = 0
  s.aliases.length = 0
  s.sets.length = 0
  apply(weakDelete, lookupBindings, [recipe])
}
