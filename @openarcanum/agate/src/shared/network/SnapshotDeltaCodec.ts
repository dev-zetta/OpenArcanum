// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Protocol v53 Keyed Structural Baseline + Delta Replication Codec (`SnapshotDeltaCodec`)
 *
 * Replaces full-world & full-HUD JSON broadcasts on `authority:snapshot` and
 * `authority:beta-snapshot` with compact, deterministic, reference-sharing delta
 * packets (`kind: 'baseline' | 'delta'`):
 *
 *  1. **Epoch-Pinned Static Catalog Elision:** Large immutable catalogs
 *     (`scriptEyeCandy.catalog`, `spellEyeCandy.catalog`, `originalOverlays.damageCatalog`,
 *     `originalFloatingSpeech.font`, `travel.mapIds`, `overland.availableLocations`,
 *     `fastTravel.routes`, `movementModes`, `host`) are transmitted ONCE per baseline
 *     and omitted (`0 B`) on steady-state ticks, reattaching the exact previous frozen
 *     object reference (`prev === next`) on the client so validation checks run in O(1).
 *  2. **Order-Preserving Keyed Roster Diffs (`KeyedListDelta`):**
 *     - Unchanged array: omitted completely (`0 B`), reusing `prev` array by reference (`===`).
 *     - In-place row updates (identical ID sequence): `{ k: 'i', u: [[idx, row], ...] }`,
 *       transmitting ONLY modified entity rows without resending IDs or untouched entities.
 *     - Spawns / despawns / reorderings: `{ k: 'r', u: changedOrAddedRows, o: orderedIds }`,
 *       preserving 100% authoritative array order (e.g. ground item stack order) while
 *       sending untouched rows by compact string ID only.
 *  3. **Own-Property Exactness:** Preserves exact `Object.hasOwn` presence vs omission
 *     for optional top-level keys (`deletedKeys`) so strict timeline & own-property
 *     assertions in `AuthorityClient.receiveSnapshot` receive bit-identical snapshots.
 */

import {
  AUTHORITY_PROTOCOL_VERSION,
  type AuthorityProtocolVersion,
  type BetaSnapshotPushEvent,
  type FastTickActorEntry,
  type GameplaySnapshot,
  type WorldFastTickEvent,
} from '../AuthorityProtocol'

export type KeyedListDelta<T = Record<string, unknown>> =
  | { readonly k: 'i'; readonly u: readonly (readonly [number, T])[] }
  | { readonly k: 'r'; readonly u: readonly T[]; readonly o: readonly string[] }
  | { readonly k: 'f'; readonly v: readonly T[] }

export interface NestedCatalogBoxDelta {
  readonly $box: 1
  readonly elidedKeys?: readonly string[]
  readonly fields?: Readonly<Record<string, unknown>>
  readonly lists?: Readonly<Record<string, KeyedListDelta>>
}

export interface SnapshotBaselineWireFrame {
  readonly version: AuthorityProtocolVersion
  readonly kind: 'baseline'
  readonly snapshot: Record<string, unknown>
}

export interface SnapshotDeltaWireFrame {
  readonly version: AuthorityProtocolVersion
  readonly kind: 'delta'
  readonly baseRevision: number
  readonly revision: number
  readonly mutationRevision: number
  readonly scriptEpoch: number
  readonly mapId: string
  readonly mapEpoch?: number
  readonly serverTime?: number
  /** Modified top-level scalar or small object fields. */
  readonly scalars?: Readonly<Record<string, unknown>>
  /** Top-level keyed entity arrays (`actors`, `npcs`, `doors`, `scriptObjects`, etc.). */
  readonly lists?: Readonly<Record<string, KeyedListDelta>>
  /** Nested wrapper boxes with elided catalogs & keyed `.objects`/`.actors` lists. */
  readonly boxes?: Readonly<Record<string, NestedCatalogBoxDelta>>
  /** Optional top-level own properties removed since `baseRevision`. */
  readonly deletedKeys?: readonly string[]
}

export type SnapshotWireFrame = SnapshotBaselineWireFrame | SnapshotDeltaWireFrame

export interface BetaSnapshotBaselineWireFrame {
  readonly version: AuthorityProtocolVersion
  readonly kind: 'baseline'
  readonly actorId: string
  readonly snapshot: GameplaySnapshot
}

export interface BetaSnapshotDeltaWireFrame {
  readonly version: AuthorityProtocolVersion
  readonly kind: 'delta'
  readonly actorId: string
  readonly baseSeq: number
  readonly seq: number
  readonly actorFields?: Readonly<Record<string, unknown>>
  readonly actorLists?: Readonly<Record<string, KeyedListDelta>>
  readonly actorDeletedKeys?: readonly string[]
  readonly fields?: Readonly<Record<string, unknown>>
  readonly lists?: Readonly<Record<string, KeyedListDelta>>
  readonly boxes?: Readonly<Record<string, NestedCatalogBoxDelta>>
  readonly deletedKeys?: readonly string[]
}

export type BetaSnapshotWireFrame = BetaSnapshotBaselineWireFrame | BetaSnapshotDeltaWireFrame

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const proto = Object.getPrototypeOf(v)
  return proto === Object.prototype || proto === null
}

/** Fast recursive structural equality without `JSON.stringify` allocations. */
export function deepValueEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if (!deepValueEqual(a[i], b[i])) return false
    }
    return true
  }
  if (Array.isArray(b)) return false
  const aObj = a as Record<string, unknown>
  const bObj = b as Record<string, unknown>
  const aKeys = Object.keys(aObj)
  const bKeys = Object.keys(bObj)
  if (aKeys.length !== bKeys.length) return false
  for (let i = 0; i < aKeys.length; i++) {
    const k = aKeys[i]!
    if (!Object.hasOwn(bObj, k) || !deepValueEqual(aObj[k], bObj[k])) return false
  }
  return true
}

function extractRowKey(row: unknown, keyProp: string): string | null {
  if (!isPlainObject(row)) return null
  const val = row[keyProp]
  return typeof val === 'string' && val.length > 0 && !FORBIDDEN_KEYS.has(val) ? val : null
}

export function encodeKeyedListDelta<T>(
  prev: readonly T[] | undefined,
  next: readonly T[],
  keyProp = 'id',
): KeyedListDelta<T> | undefined {
  if (!Array.isArray(prev)) {
    return { k: 'f', v: next }
  }
  if (prev === next) return undefined

  // Check if all elements in `prev` and `next` carry unique string keys under `keyProp`
  const nextKeys: string[] = new Array(next.length)
  const seenNext = new Set<string>()
  for (let i = 0; i < next.length; i++) {
    const k = extractRowKey(next[i], keyProp)
    if (!k || seenNext.has(k)) {
      return deepValueEqual(prev, next) ? undefined : { k: 'f', v: next }
    }
    seenNext.add(k)
    nextKeys[i] = k
  }

  let sameOrder = prev.length === next.length
  const prevByKey = new Map<string, T>()
  for (let i = 0; i < prev.length; i++) {
    const k = extractRowKey(prev[i], keyProp)
    if (!k || prevByKey.has(k)) {
      return deepValueEqual(prev, next) ? undefined : { k: 'f', v: next }
    }
    prevByKey.set(k, prev[i]!)
    if (sameOrder && k !== nextKeys[i]) sameOrder = false
  }

  if (sameOrder) {
    const inPlaceUpdates: [number, T][] = []
    for (let i = 0; i < next.length; i++) {
      if (!deepValueEqual(prev[i], next[i])) {
        inPlaceUpdates.push([i, next[i]!])
      }
    }
    if (inPlaceUpdates.length === 0) return undefined
    return { k: 'i', u: inPlaceUpdates }
  }

  const upserts: T[] = []
  for (let i = 0; i < next.length; i++) {
    const k = nextKeys[i]!
    const prevRow = prevByKey.get(k)
    if (prevRow === undefined || !deepValueEqual(prevRow, next[i])) {
      upserts.push(next[i]!)
    }
  }
  return { k: 'r', u: upserts, o: nextKeys }
}

export function decodeKeyedListDelta<T>(
  prev: readonly T[] | undefined,
  delta: KeyedListDelta<T> | undefined,
  keyProp = 'id',
): readonly T[] {
  if (delta === undefined) {
    return prev ?? []
  }
  if (!delta || typeof delta !== 'object') {
    throw new Error('SnapshotDeltaDecoder: invalid keyed list delta')
  }
  if (delta.k === 'f') {
    if (!Array.isArray(delta.v) || delta.v.length > 16384) {
      throw new Error('SnapshotDeltaDecoder: invalid full list payload')
    }
    return delta.v
  }
  if (delta.k === 'i') {
    if (!prev || !Array.isArray(delta.u) || delta.u.length > prev.length) {
      throw new Error('SnapshotDeltaDecoder: missing baseline or invalid in-place delta')
    }
    const copy = prev.slice()
    for (let i = 0; i < delta.u.length; i++) {
      const entry = delta.u[i]
      if (!Array.isArray(entry) || entry.length !== 2) {
        throw new Error('SnapshotDeltaDecoder: malformed in-place tuple')
      }
      const [idx, row] = entry
      if (!Number.isInteger(idx) || idx < 0 || idx >= copy.length) {
        throw new Error(`SnapshotDeltaDecoder: out-of-range in-place index ${idx}`)
      }
      copy[idx] = row
    }
    return copy
  }
  if (delta.k !== 'r' || !Array.isArray(delta.u) || !Array.isArray(delta.o) || delta.o.length > 16384) {
    throw new Error('SnapshotDeltaDecoder: malformed roster delta')
  }
  const prevByKey = new Map<string, T>()
  if (prev) {
    for (let i = 0; i < prev.length; i++) {
      const k = extractRowKey(prev[i], keyProp)
      if (k) prevByKey.set(k, prev[i]!)
    }
  }
  const upsertByKey = new Map<string, T>()
  for (let i = 0; i < delta.u.length; i++) {
    const k = extractRowKey(delta.u[i], keyProp)
    if (k) upsertByKey.set(k, delta.u[i]!)
  }
  const seenKeys = new Set<string>()
  const out: T[] = new Array(delta.o.length)
  for (let i = 0; i < delta.o.length; i++) {
    const id = delta.o[i]
    if (typeof id !== 'string' || !id || FORBIDDEN_KEYS.has(id) || seenKeys.has(id)) {
      throw new Error('SnapshotDeltaDecoder: invalid or duplicate key in roster order')
    }
    seenKeys.add(id)
    const row = upsertByKey.get(id) ?? prevByKey.get(id)
    if (row === undefined) {
      throw new Error(`SnapshotDeltaDecoder: missing row "${id}" during keyed roster reconstruction`)
    }
    out[i] = row
  }
  return out
}

const TOP_LEVEL_KEYED_LISTS: Readonly<Record<string, string>> = {
  actors: 'id',
  npcs: 'id',
  doors: 'id',
  containers: 'id',
  conversationTargets: 'id',
  groundItems: 'id',
  nativePickupTargets: 'id',
  scriptTargets: 'id',
  scriptObjects: 'id',
  players: 'playerId',
}

interface BoxSpec {
  readonly staticKeys: readonly string[]
  readonly keyedLists: Readonly<Record<string, string>>
}

const TOP_LEVEL_BOXES: Readonly<Record<string, BoxSpec>> = {
  resources: { staticKeys: [], keyedLists: { actors: 'id' } },
  critterTerrain: { staticKeys: [], keyedLists: { objects: 'id' } },
  managedNpcs: { staticKeys: [], keyedLists: { objects: 'id' } },
  generatedNpcs: { staticKeys: ['templates'], keyedLists: { objects: 'id' } },
  nativeItems: { staticKeys: ['definitions', 'templates'], keyedLists: { objects: 'id' } },
  nativeContainers: { staticKeys: ['definitions', 'templates'], keyedLists: { objects: 'id' } },
  nativeBlood: { staticKeys: ['definitions', 'templates'], keyedLists: { objects: 'id' } },
  itemLifecycle: { staticKeys: [], keyedLists: { objects: 'id' } },
  scriptEyeCandy: { staticKeys: ['catalog'], keyedLists: { actors: 'id' } },
  spellEyeCandy: { staticKeys: ['catalog'], keyedLists: { actors: 'id' } },
  originalOverlays: { staticKeys: ['damageCatalog'], keyedLists: {} },
  originalFloatingSpeech: { staticKeys: ['font'], keyedLists: { actors: 'id' } },
  travel: { staticKeys: ['mapIds'], keyedLists: {} },
  combat: { staticKeys: [], keyedLists: { actors: 'id' } },
  objectLights: { staticKeys: [], keyedLists: { lights: 'id' } },
}

const HEADER_MANAGED_KEYS = new Set([
  'version',
  'revision',
  'mutationRevision',
  'scriptEpoch',
  'mapId',
  'mapEpoch',
  'serverTime',
])

function encodeBoxDelta(
  prevBox: unknown,
  nextBox: unknown,
  spec: BoxSpec,
): { changed: boolean; boxDelta?: NestedCatalogBoxDelta; rawReplace?: unknown } {
  if (!isPlainObject(prevBox) || !isPlainObject(nextBox)) {
    if (deepValueEqual(prevBox, nextBox)) return { changed: false }
    return { changed: true, rawReplace: nextBox }
  }
  const elidedKeys: string[] = []
  const fields: Record<string, unknown> = {}
  const lists: Record<string, KeyedListDelta> = {}
  let anyChanged = false

  // Detect deleted keys inside box; if box shape changed keys, send full box replacement
  const prevKeys = Object.keys(prevBox)
  const nextKeys = Object.keys(nextBox)
  if (prevKeys.length !== nextKeys.length || prevKeys.some(k => !Object.hasOwn(nextBox, k))) {
    // Still elide large staticKeys if identical!
    let canBox = true
    for (const pk of prevKeys) {
      if (!Object.hasOwn(nextBox, pk)) {
        canBox = false
        break
      }
    }
    if (!canBox) {
      return { changed: true, rawReplace: nextBox }
    }
  }

  for (const key of nextKeys) {
    if (FORBIDDEN_KEYS.has(key)) continue
    const pv = prevBox[key]
    const nv = nextBox[key]
    if (spec.staticKeys.includes(key)) {
      if (Object.hasOwn(prevBox, key) && deepValueEqual(pv, nv)) {
        elidedKeys.push(key)
      } else {
        fields[key] = nv
        anyChanged = true
      }
      continue
    }
    const listKeyProp = spec.keyedLists[key]
    if (listKeyProp && Array.isArray(nv)) {
      const ld = encodeKeyedListDelta(Array.isArray(pv) ? pv : undefined, nv, listKeyProp)
      if (ld !== undefined) {
        lists[key] = ld
        anyChanged = true
      } else {
        elidedKeys.push(key)
      }
      continue
    }
    if (Object.hasOwn(prevBox, key) && deepValueEqual(pv, nv)) {
      elidedKeys.push(key)
    } else {
      fields[key] = nv
      anyChanged = true
    }
  }

  if (!anyChanged) return { changed: false }
  return {
    changed: true,
    boxDelta: {
      $box: 1,
      ...(elidedKeys.length > 0 ? { elidedKeys } : {}),
      ...(Object.keys(fields).length > 0 ? { fields } : {}),
      ...(Object.keys(lists).length > 0 ? { lists } : {}),
    },
  }
}

function decodeBoxDelta(prevBox: unknown, boxDelta: NestedCatalogBoxDelta, spec: BoxSpec): Record<string, unknown> {
  const prev = isPlainObject(prevBox) ? prevBox : {}
  const out: Record<string, unknown> = {}
  // Preserve key insertion order from prev first, then new fields
  for (const k of Object.keys(prev)) {
    if (FORBIDDEN_KEYS.has(k)) continue
    if (boxDelta.lists && Object.hasOwn(boxDelta.lists, k)) {
      const keyProp = spec.keyedLists[k] ?? 'id'
      out[k] = decodeKeyedListDelta(
        Array.isArray(prev[k]) ? (prev[k] as unknown[]) : undefined,
        boxDelta.lists[k],
        keyProp,
      )
    } else if (boxDelta.fields && Object.hasOwn(boxDelta.fields, k)) {
      out[k] = boxDelta.fields[k]
    } else if (boxDelta.elidedKeys?.includes(k)) {
      out[k] = prev[k]
    }
  }
  if (boxDelta.fields) {
    for (const [k, v] of Object.entries(boxDelta.fields)) {
      if (!FORBIDDEN_KEYS.has(k) && !Object.hasOwn(out, k)) out[k] = v
    }
  }
  if (boxDelta.lists) {
    for (const [k, ld] of Object.entries(boxDelta.lists)) {
      if (!FORBIDDEN_KEYS.has(k) && !Object.hasOwn(out, k)) {
        const keyProp = spec.keyedLists[k] ?? 'id'
        out[k] = decodeKeyedListDelta(undefined, ld, keyProp)
      }
    }
  }
  return out
}

/**
 * Stateful per-connection encoder for `authority:snapshot` (`v53`).
 */
export class SnapshotDeltaEncoder {
  #baseline: Record<string, unknown> | null = null

  get hasBaseline(): boolean {
    return this.#baseline !== null
  }

  get baseRevision(): number | null {
    return typeof this.#baseline?.revision === 'number' ? this.#baseline.revision : null
  }

  reset(): void {
    this.#baseline = null
  }

  /** Seeds the encoder from the initial `authority:join` baseline snapshot without emitting a packet. */
  seedBaseline(snapshot: Record<string, unknown>): void {
    this.#baseline = snapshot
  }

  encode(nextSnapshot: Record<string, unknown>, forceBaseline = false): SnapshotWireFrame {
    const prev = this.#baseline
    const epochChanged =
      !prev ||
      prev.scriptEpoch !== nextSnapshot.scriptEpoch ||
      prev.mapId !== nextSnapshot.mapId ||
      prev.mapEpoch !== nextSnapshot.mapEpoch ||
      typeof prev.revision !== 'number' ||
      typeof nextSnapshot.revision !== 'number' ||
      nextSnapshot.revision <= prev.revision

    if (forceBaseline || epochChanged || !prev) {
      this.#baseline = nextSnapshot
      return {
        version: AUTHORITY_PROTOCOL_VERSION,
        kind: 'baseline',
        snapshot: nextSnapshot,
      }
    }

    const scalars: Record<string, unknown> = {}
    const lists: Record<string, KeyedListDelta> = {}
    const boxes: Record<string, NestedCatalogBoxDelta> = {}
    const deletedKeys: string[] = []

    for (const prevKey of Object.keys(prev)) {
      if (FORBIDDEN_KEYS.has(prevKey)) continue
      if (!Object.hasOwn(nextSnapshot, prevKey)) {
        deletedKeys.push(prevKey)
      }
    }

    for (const key of Object.keys(nextSnapshot)) {
      if (FORBIDDEN_KEYS.has(key) || HEADER_MANAGED_KEYS.has(key)) continue
      const nextVal = nextSnapshot[key]
      const hadPrev = Object.hasOwn(prev, key)
      const prevVal = hadPrev ? prev[key] : undefined

      const listKeyProp = TOP_LEVEL_KEYED_LISTS[key]
      if (listKeyProp !== undefined && Array.isArray(nextVal)) {
        const ld = encodeKeyedListDelta(hadPrev && Array.isArray(prevVal) ? prevVal : undefined, nextVal, listKeyProp)
        if (ld !== undefined) lists[key] = ld
        continue
      }

      const boxSpec = TOP_LEVEL_BOXES[key]
      if (boxSpec !== undefined && hadPrev && isPlainObject(prevVal) && isPlainObject(nextVal)) {
        const res = encodeBoxDelta(prevVal, nextVal, boxSpec)
        if (res.changed) {
          if (res.boxDelta) boxes[key] = res.boxDelta
          else scalars[key] = res.rawReplace
        }
        continue
      }

      if (!hadPrev || !deepValueEqual(prevVal, nextVal)) {
        scalars[key] = nextVal
      }
    }

    const baseRevision = prev.revision as number
    this.#baseline = nextSnapshot

    return {
      version: AUTHORITY_PROTOCOL_VERSION,
      kind: 'delta',
      baseRevision,
      revision: nextSnapshot.revision as number,
      mutationRevision: nextSnapshot.mutationRevision as number,
      scriptEpoch: nextSnapshot.scriptEpoch as number,
      mapId: String(nextSnapshot.mapId ?? ''),
      ...(Object.hasOwn(nextSnapshot, 'mapEpoch') ? { mapEpoch: nextSnapshot.mapEpoch as number } : {}),
      ...(Object.hasOwn(nextSnapshot, 'serverTime') ? { serverTime: nextSnapshot.serverTime as number } : {}),
      ...(Object.keys(scalars).length > 0 ? { scalars } : {}),
      ...(Object.keys(lists).length > 0 ? { lists } : {}),
      ...(Object.keys(boxes).length > 0 ? { boxes } : {}),
      ...(deletedKeys.length > 0 ? { deletedKeys } : {}),
    }
  }
}

/**
 * Stateful per-connection decoder reconstructing full immutable `AuthoritySnapshot`
 * objects with structural sharing (`prev.catalog === next.catalog`).
 */
export class SnapshotDeltaDecoder {
  #baseline: Record<string, unknown> | null = null

  get current(): Record<string, unknown> | null {
    return this.#baseline
  }

  reset(): void {
    this.#baseline = null
  }

  seedBaseline(snapshot: unknown): Record<string, unknown> | null {
    if (!isPlainObject(snapshot)) return null
    this.#baseline = snapshot
    return snapshot
  }

  /**
   * Decodes a `v53` `SnapshotWireFrame` (or raw baseline snapshot object from unit-test fixtures)
   * into a full structurally-shared `AuthoritySnapshot`.
   * Returns `null` if a delta arrives for an unknown/stale `baseRevision` (caller may request resync).
   */
  decode(frame: unknown): Record<string, unknown> | null {
    if (!isPlainObject(frame)) return null
    if (frame.kind === 'baseline' && isPlainObject(frame.snapshot)) {
      if (frame.version !== AUTHORITY_PROTOCOL_VERSION) return null
      freezeBaselineStaticCatalogs(frame.snapshot)
      this.#baseline = frame.snapshot
      return frame.snapshot
    }
    if (frame.kind !== 'delta') {
      // Raw baseline snapshot (e.g. from `authority:join` ack or synthetic unit-test emitter)
      this.#baseline = frame
      return frame
    }

    const delta = frame as unknown as SnapshotDeltaWireFrame
    if (
      delta.version !== AUTHORITY_PROTOCOL_VERSION ||
      !Number.isSafeInteger(delta.baseRevision) ||
      !Number.isSafeInteger(delta.revision) ||
      delta.revision <= delta.baseRevision ||
      !Number.isSafeInteger(delta.mutationRevision) ||
      !Number.isSafeInteger(delta.scriptEpoch) ||
      typeof delta.mapId !== 'string' ||
      (delta.deletedKeys !== undefined && !Array.isArray(delta.deletedKeys))
    ) {
      return null
    }
    const prev = this.#baseline
    if (!prev || prev.revision !== delta.baseRevision) {
      return null
    }

    const deleted = new Set(delta.deletedKeys ?? [])
    const out: Record<string, unknown> = {}

    // Copy/reconstruct existing keys in canonical order
    for (const key of Object.keys(prev)) {
      if (FORBIDDEN_KEYS.has(key) || deleted.has(key)) continue
      if (key === 'version') {
        out.version = delta.version
      } else if (key === 'revision') {
        out.revision = delta.revision
      } else if (key === 'mutationRevision') {
        out.mutationRevision = delta.mutationRevision
      } else if (key === 'scriptEpoch') {
        out.scriptEpoch = delta.scriptEpoch
      } else if (key === 'mapId') {
        out.mapId = delta.mapId
      } else if (key === 'mapEpoch') {
        if (delta.mapEpoch !== undefined) out.mapEpoch = delta.mapEpoch
      } else if (key === 'serverTime') {
        if (delta.serverTime !== undefined) out.serverTime = delta.serverTime
      } else if (delta.lists && Object.hasOwn(delta.lists, key)) {
        const keyProp = TOP_LEVEL_KEYED_LISTS[key] ?? 'id'
        out[key] = decodeKeyedListDelta(
          Array.isArray(prev[key]) ? (prev[key] as unknown[]) : undefined,
          delta.lists[key],
          keyProp,
        )
      } else if (delta.boxes && Object.hasOwn(delta.boxes, key)) {
        const spec = TOP_LEVEL_BOXES[key] ?? { staticKeys: [], keyedLists: {} }
        out[key] = decodeBoxDelta(prev[key], delta.boxes[key]!, spec)
      } else if (delta.scalars && Object.hasOwn(delta.scalars, key)) {
        out[key] = delta.scalars[key]
      } else {
        // Unchanged field/array/catalog: reuse exact reference (`===`)!
        out[key] = prev[key]
      }
    }

    // Ensure required header fields exist even if newly added
    out.version = delta.version
    out.revision = delta.revision
    out.mutationRevision = delta.mutationRevision
    out.scriptEpoch = delta.scriptEpoch
    out.mapId = delta.mapId
    if (delta.mapEpoch !== undefined && !deleted.has('mapEpoch')) out.mapEpoch = delta.mapEpoch
    if (delta.serverTime !== undefined && !deleted.has('serverTime')) out.serverTime = delta.serverTime

    if (delta.scalars) {
      for (const [k, v] of Object.entries(delta.scalars)) {
        if (!FORBIDDEN_KEYS.has(k) && !Object.hasOwn(out, k)) out[k] = v
      }
    }
    if (delta.lists) {
      for (const [k, ld] of Object.entries(delta.lists)) {
        if (!FORBIDDEN_KEYS.has(k) && !Object.hasOwn(out, k)) {
          const keyProp = TOP_LEVEL_KEYED_LISTS[k] ?? 'id'
          out[k] = decodeKeyedListDelta(undefined, ld, keyProp)
        }
      }
    }
    if (delta.boxes) {
      for (const [k, bd] of Object.entries(delta.boxes)) {
        if (!FORBIDDEN_KEYS.has(k) && !Object.hasOwn(out, k)) {
          const spec = TOP_LEVEL_BOXES[k] ?? { staticKeys: [], keyedLists: {} }
          out[k] = decodeBoxDelta(undefined, bd, spec)
        }
      }
    }

    this.#baseline = out
    return out
  }
}

const BETA_TOP_LISTS: Readonly<Record<string, string>> = {
  visibleTraps: 'id',
  sharedQuests: 'id',
  partyActors: 'actorId',
  worldNpcs: 'id',
}

const BETA_BOXES: Readonly<Record<string, BoxSpec>> = {
  overland: { staticKeys: ['availableLocations'], keyedLists: {} },
  fastTravel: { staticKeys: ['routes'], keyedLists: {} },
}

const BETA_ACTOR_LISTS: Readonly<Record<string, string>> = {
  inventory: 'id',
}

/**
 * Stateful per-connection encoder for `authority:beta-snapshot` (`GameplaySnapshot` v53).
 */
export class BetaSnapshotDeltaEncoder {
  #baseline: GameplaySnapshot | null = null
  #actorId = ''
  #seq = 0

  reset(): void {
    this.#baseline = null
    this.#actorId = ''
    this.#seq = 0
  }

  encode(actorId: string, next: GameplaySnapshot, forceBaseline = false): BetaSnapshotWireFrame {
    const prev = this.#baseline
    if (forceBaseline || !prev || this.#actorId !== actorId) {
      this.#baseline = next
      this.#actorId = actorId
      this.#seq = 1
      return {
        version: AUTHORITY_PROTOCOL_VERSION,
        kind: 'baseline',
        actorId,
        snapshot: next,
      }
    }

    const baseSeq = this.#seq
    const seq = ++this.#seq
    const prevRec = prev as unknown as Record<string, unknown>
    const nextRec = next as unknown as Record<string, unknown>

    const actorFields: Record<string, unknown> = {}
    const actorLists: Record<string, KeyedListDelta> = {}
    const actorDeletedKeys: string[] = []
    const prevActor = prev.actor as unknown as Record<string, unknown>
    const nextActor = next.actor as unknown as Record<string, unknown>
    for (const pk of Object.keys(prevActor)) {
      if (!FORBIDDEN_KEYS.has(pk) && !Object.hasOwn(nextActor, pk)) {
        actorDeletedKeys.push(pk)
      }
    }
    for (const key of Object.keys(nextActor)) {
      if (FORBIDDEN_KEYS.has(key)) continue
      const listKeyProp = BETA_ACTOR_LISTS[key]
      if (listKeyProp && Array.isArray(nextActor[key])) {
        const ld = encodeKeyedListDelta<Record<string, unknown>>(
          Array.isArray(prevActor[key]) ? (prevActor[key] as Record<string, unknown>[]) : undefined,
          nextActor[key] as Record<string, unknown>[],
          listKeyProp,
        )
        if (ld !== undefined) actorLists[key] = ld
      } else if (!Object.hasOwn(prevActor, key) || !deepValueEqual(prevActor[key], nextActor[key])) {
        actorFields[key] = nextActor[key]
      }
    }

    const fields: Record<string, unknown> = {}
    const lists: Record<string, KeyedListDelta> = {}
    const boxes: Record<string, NestedCatalogBoxDelta> = {}
    const deletedKeys: string[] = []

    for (const pk of Object.keys(prevRec)) {
      if (pk !== 'actor' && !FORBIDDEN_KEYS.has(pk) && !Object.hasOwn(nextRec, pk)) {
        deletedKeys.push(pk)
      }
    }

    for (const key of Object.keys(nextRec)) {
      if (key === 'actor' || FORBIDDEN_KEYS.has(key)) continue
      const nv = nextRec[key]
      const hadPrev = Object.hasOwn(prevRec, key)
      const pv = hadPrev ? prevRec[key] : undefined

      const listKeyProp = BETA_TOP_LISTS[key]
      if (listKeyProp && Array.isArray(nv)) {
        const ld = encodeKeyedListDelta(hadPrev && Array.isArray(pv) ? pv : undefined, nv, listKeyProp)
        if (ld !== undefined) lists[key] = ld
        continue
      }

      const boxSpec = BETA_BOXES[key]
      if (boxSpec && hadPrev && isPlainObject(pv) && isPlainObject(nv)) {
        const res = encodeBoxDelta(pv, nv, boxSpec)
        if (res.changed) {
          if (res.boxDelta) boxes[key] = res.boxDelta
          else fields[key] = res.rawReplace
        }
        continue
      }

      if (!hadPrev || !deepValueEqual(pv, nv)) {
        fields[key] = nv
      }
    }

    this.#baseline = next
    return {
      version: AUTHORITY_PROTOCOL_VERSION,
      kind: 'delta',
      actorId,
      baseSeq,
      seq,
      ...(Object.keys(actorFields).length > 0 ? { actorFields } : {}),
      ...(Object.keys(actorLists).length > 0 ? { actorLists } : {}),
      ...(actorDeletedKeys.length > 0 ? { actorDeletedKeys } : {}),
      ...(Object.keys(fields).length > 0 ? { fields } : {}),
      ...(Object.keys(lists).length > 0 ? { lists } : {}),
      ...(Object.keys(boxes).length > 0 ? { boxes } : {}),
      ...(deletedKeys.length > 0 ? { deletedKeys } : {}),
    }
  }
}

/**
 * Stateful per-connection decoder for `authority:beta-snapshot` (`GameplaySnapshot` v53).
 */
export class BetaSnapshotDeltaDecoder {
  #baseline: GameplaySnapshot | null = null
  #actorId = ''
  #seq = 0

  reset(): void {
    this.#baseline = null
    this.#actorId = ''
    this.#seq = 0
  }

  decode(frame: unknown): BetaSnapshotPushEvent | null {
    if (!isPlainObject(frame) || frame.version !== AUTHORITY_PROTOCOL_VERSION || typeof frame.actorId !== 'string') {
      return null
    }
    if (frame.kind === 'baseline' && isPlainObject(frame.snapshot)) {
      const snap = frame.snapshot as unknown as GameplaySnapshot
      this.#baseline = snap
      this.#actorId = frame.actorId
      this.#seq = 1
      return { version: AUTHORITY_PROTOCOL_VERSION, actorId: frame.actorId, snapshot: snap }
    }
    if (frame.kind !== 'delta') {
      if (isPlainObject(frame.snapshot)) {
        const snap = frame.snapshot as unknown as GameplaySnapshot
        this.#baseline = snap
        this.#actorId = frame.actorId
        this.#seq = 1
        return { version: AUTHORITY_PROTOCOL_VERSION, actorId: frame.actorId, snapshot: snap }
      }
      return null
    }

    const delta = frame as unknown as BetaSnapshotDeltaWireFrame
    if (
      !Number.isSafeInteger(delta.baseSeq) ||
      !Number.isSafeInteger(delta.seq) ||
      delta.seq <= delta.baseSeq ||
      (delta.deletedKeys !== undefined && !Array.isArray(delta.deletedKeys)) ||
      (delta.actorDeletedKeys !== undefined && !Array.isArray(delta.actorDeletedKeys))
    ) {
      return null
    }
    const prev = this.#baseline
    if (!prev || this.#actorId !== delta.actorId || this.#seq !== delta.baseSeq) {
      return null
    }

    const prevActor = prev.actor as unknown as Record<string, unknown>
    let nextActor = prev.actor
    if (delta.actorFields || delta.actorLists || delta.actorDeletedKeys) {
      const builtActor: Record<string, unknown> = { ...prevActor }
      if (delta.actorDeletedKeys) {
        for (const dk of delta.actorDeletedKeys) {
          if (typeof dk === 'string' && !FORBIDDEN_KEYS.has(dk)) delete builtActor[dk]
        }
      }
      if (delta.actorFields) {
        for (const [k, v] of Object.entries(delta.actorFields)) {
          if (!FORBIDDEN_KEYS.has(k)) builtActor[k] = v
        }
      }
      if (delta.actorLists) {
        for (const [k, ld] of Object.entries(delta.actorLists)) {
          if (!FORBIDDEN_KEYS.has(k)) {
            const keyProp = BETA_ACTOR_LISTS[k] ?? 'id'
            builtActor[k] = decodeKeyedListDelta(
              Array.isArray(prevActor[k]) ? (prevActor[k] as unknown[]) : undefined,
              ld,
              keyProp,
            )
          }
        }
      }
      nextActor = builtActor as unknown as GameplaySnapshot['actor']
    }

    const prevRec = prev as unknown as Record<string, unknown>
    const deleted = new Set(delta.deletedKeys ?? [])
    const out: Record<string, unknown> = {}

    for (const key of Object.keys(prevRec)) {
      if (FORBIDDEN_KEYS.has(key) || deleted.has(key)) continue
      if (key === 'actor') {
        out.actor = nextActor
      } else if (delta.lists && Object.hasOwn(delta.lists, key)) {
        out[key] = decodeKeyedListDelta(
          Array.isArray(prevRec[key]) ? (prevRec[key] as unknown[]) : undefined,
          delta.lists[key],
          BETA_TOP_LISTS[key] ?? 'id',
        )
      } else if (delta.boxes && Object.hasOwn(delta.boxes, key)) {
        const spec = BETA_BOXES[key] ?? { staticKeys: [], keyedLists: {} }
        out[key] = decodeBoxDelta(prevRec[key], delta.boxes[key]!, spec)
      } else if (delta.fields && Object.hasOwn(delta.fields, key)) {
        out[key] = delta.fields[key]
      } else {
        out[key] = prevRec[key]
      }
    }
    if (delta.fields) {
      for (const [k, v] of Object.entries(delta.fields)) {
        if (!FORBIDDEN_KEYS.has(k) && !Object.hasOwn(out, k)) out[k] = v
      }
    }
    if (delta.lists) {
      for (const [k, ld] of Object.entries(delta.lists)) {
        if (!FORBIDDEN_KEYS.has(k) && !Object.hasOwn(out, k)) {
          out[k] = decodeKeyedListDelta(undefined, ld, BETA_TOP_LISTS[k] ?? 'id')
        }
      }
    }
    if (delta.boxes) {
      for (const [k, bd] of Object.entries(delta.boxes)) {
        if (!FORBIDDEN_KEYS.has(k) && !Object.hasOwn(out, k)) {
          const spec = BETA_BOXES[k] ?? { staticKeys: [], keyedLists: {} }
          out[k] = decodeBoxDelta(undefined, bd, spec)
        }
      }
    }

    const nextSnap = out as unknown as GameplaySnapshot
    this.#baseline = nextSnap
    this.#seq = delta.seq
    return {
      version: AUTHORITY_PROTOCOL_VERSION,
      actorId: delta.actorId,
      snapshot: nextSnap,
    }
  }
}

/**
 * Attaches a transparent `SnapshotDeltaDecoder` to a raw Socket.IO / UDP test client
 * so `socket.on('authority:snapshot', ...)` receives reconstructed `AuthoritySnapshot` objects
 * while only v53 baseline/delta packets cross the wire.
 */
export function createSocketSnapshotStreamDecoder(): {
  seedFromJoinAck: (joinAck: unknown) => void
  decodeFrame: (frame: unknown) => Record<string, unknown> | null
  readonly decoder: SnapshotDeltaDecoder
} {
  const decoder = new SnapshotDeltaDecoder()
  return {
    decoder,
    seedFromJoinAck(joinAck: unknown) {
      if (isPlainObject(joinAck) && isPlainObject(joinAck.snapshot)) {
        decoder.seedBaseline(joinAck.snapshot)
      }
    },
    decodeFrame(frame: unknown) {
      return decoder.decode(frame)
    },
  }
}

/**
 * Applies an unreliable latest-wins `WorldFastTickEvent` (`authority:fast-tick`) onto the
 * client's latest `GameplaySnapshot` (`partyActors` / `worldNpcs` / `actor` vitals & position)
 * when `tick.revision > lastFastTickRevision`, providing zero-HOL-blocking smooth updates
 * between reliable discrete deltas.
 */
export function applyWorldFastTickToGameplaySnapshot(
  prev: GameplaySnapshot,
  tick: WorldFastTickEvent,
  localActorId: string,
): GameplaySnapshot {
  if (!Array.isArray(tick.entries) || tick.entries.length === 0) return prev
  const byId = new Map<string, FastTickActorEntry>()
  for (let i = 0; i < tick.entries.length; i++) {
    const e = tick.entries[i]
    if (e && typeof e === 'object' && typeof e.id === 'string') {
      byId.set(e.id, e)
    }
  }
  if (byId.size === 0) return prev
  let changed = false

  let nextActor = prev.actor
  const selfTick = byId.get(localActorId)
  if (
    selfTick &&
    selfTick.hp >= 0 &&
    (nextActor.hitPoints !== selfTick.hp ||
      nextActor.maxHitPoints !== selfTick.maxHp ||
      nextActor.fatiguePoints !== selfTick.fatigue ||
      nextActor.maxFatigue !== selfTick.maxFatigue)
  ) {
    nextActor = {
      ...nextActor,
      hitPoints: selfTick.hp,
      maxHitPoints: selfTick.maxHp,
      fatiguePoints: selfTick.fatigue,
      maxFatigue: selfTick.maxFatigue,
      alive: (selfTick.flags & 1) !== 0,
      prowling: (selfTick.flags & 8) !== 0,
    }
    changed = true
  }

  let nextParty = prev.partyActors
  if (Array.isArray(prev.partyActors) && prev.partyActors.length > 0) {
    let partyMutated = false
    const updated = prev.partyActors.map(p => {
      const hit = byId.get(p.actorId)
      if (!hit || p.mapId !== tick.mapId) return p
      const nextHp = hit.hp >= 0 ? hit.hp : p.hp
      const nextMaxHp = hit.hp >= 0 ? hit.maxHp : p.maxHp
      if (
        p.location[0] === hit.x &&
        p.location[1] === hit.y &&
        p.hp === nextHp &&
        p.maxHp === nextMaxHp &&
        p.alive === ((hit.flags & 1) !== 0)
      ) {
        return p
      }
      partyMutated = true
      return {
        ...p,
        location: [hit.x, hit.y] as const,
        hp: nextHp,
        maxHp: nextMaxHp,
        alive: (hit.flags & 1) !== 0,
        inCombat: (hit.flags & 4) !== 0,
        prowling: (hit.flags & 8) !== 0,
      }
    })
    if (partyMutated) {
      nextParty = updated
      changed = true
    }
  }

  let nextNpcs = prev.worldNpcs
  if (Array.isArray(prev.worldNpcs) && prev.worldNpcs.length > 0) {
    let npcMutated = false
    const updated = prev.worldNpcs.map(n => {
      const hit = byId.get(n.id)
      if (!hit || n.mapId !== tick.mapId) return n
      const nextHp = hit.hp >= 0 ? hit.hp : n.hp
      const nextMaxHp = hit.hp >= 0 ? hit.maxHp : n.maxHp
      if (
        n.location[0] === hit.x &&
        n.location[1] === hit.y &&
        n.hp === nextHp &&
        n.maxHp === nextMaxHp &&
        n.alive === ((hit.flags & 1) !== 0)
      ) {
        return n
      }
      npcMutated = true
      return {
        ...n,
        location: [hit.x, hit.y] as const,
        hp: nextHp,
        maxHp: nextMaxHp,
        alive: (hit.flags & 1) !== 0,
      }
    })
    if (npcMutated) {
      nextNpcs = updated
      changed = true
    }
  }

  if (!changed) return prev
  return {
    ...prev,
    actor: nextActor,
    ...(nextParty !== undefined ? { partyActors: nextParty } : {}),
    ...(nextNpcs !== undefined ? { worldNpcs: nextNpcs } : {}),
  }
}

function deepFreezeValue(value: unknown): void {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return
  Object.freeze(value)
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) deepFreezeValue(value[i])
    return
  }
  for (const k of Object.keys(value)) {
    deepFreezeValue((value as Record<string, unknown>)[k])
  }
}

/**
 * Freezes static read-only catalog subtrees on wire-decoded baseline snapshots
 * so client-side `receiveSnapshot` can skip `O(N)` `JSON.stringify` catalog comparisons
 * via `Object.isFrozen` reference equality (`===`) across all subsequent delta frames.
 */
export function freezeBaselineStaticCatalogs(snapshot: Record<string, unknown>): void {
  if (isPlainObject(snapshot.scriptEyeCandy) && snapshot.scriptEyeCandy.catalog) {
    deepFreezeValue(snapshot.scriptEyeCandy.catalog)
  }
  if (isPlainObject(snapshot.spellEyeCandy) && snapshot.spellEyeCandy.catalog) {
    deepFreezeValue(snapshot.spellEyeCandy.catalog)
  }
  if (isPlainObject(snapshot.originalOverlays) && snapshot.originalOverlays.damageCatalog) {
    deepFreezeValue(snapshot.originalOverlays.damageCatalog)
  }
  if (isPlainObject(snapshot.originalFloatingSpeech) && snapshot.originalFloatingSpeech.font) {
    deepFreezeValue(snapshot.originalFloatingSpeech.font)
  }
  if (isPlainObject(snapshot.travel) && snapshot.travel.mapIds) {
    deepFreezeValue(snapshot.travel.mapIds)
  }
}

const socketSnapshotEncoders = new WeakMap<object, SnapshotDeltaEncoder>()
const socketBetaEncoders = new WeakMap<object, BetaSnapshotDeltaEncoder>()

/**
 * Returns true when `socket` is an actual wire transport connection (`Socket.IO` socket
 * with `.conn`, `UdpPeerSocket` with `transport === 'udp'`, or explicitly marked `wireDelta: true`),
 * rather than a synthetic in-process unit-test DTO sink `{ data: { joined: true }, emit() }`.
 */
export function isWireTransportSocket(socket: object): boolean {
  const s = socket as { conn?: unknown; transport?: unknown; wireDelta?: unknown }
  return Boolean(s.conn) || s.transport === 'udp' || s.wireDelta === true
}

export function getOrCreateSocketSnapshotEncoder(socket: object): SnapshotDeltaEncoder {
  let enc = socketSnapshotEncoders.get(socket)
  if (!enc) {
    enc = new SnapshotDeltaEncoder()
    socketSnapshotEncoders.set(socket, enc)
  }
  return enc
}

export function getOrCreateSocketBetaEncoder(socket: object): BetaSnapshotDeltaEncoder {
  let enc = socketBetaEncoders.get(socket)
  if (!enc) {
    enc = new BetaSnapshotDeltaEncoder()
    socketBetaEncoders.set(socket, enc)
  }
  return enc
}

export function resetSocketDeltaEncoders(socket: object): void {
  socketSnapshotEncoders.get(socket)?.reset()
  socketBetaEncoders.get(socket)?.reset()
}

/**
 * Idempotently installs transparent `v53` `SnapshotDeltaDecoder` + `BetaSnapshotDeltaDecoder`
 * interception onto a Socket.IO client socket (or EventEmitter test socket) so listeners on
 * `'authority:snapshot'` and `'authority:beta-snapshot'` receive reconstructed full objects
 * while only `v53` baseline/delta frames cross the wire.
 */
export function installSocketDeltaDecoder<T extends object>(socket: T): T {
  const target = socket as unknown as {
    __v53DeltaInstalled?: boolean
    onevent?: (packet: { type?: number; data?: unknown[] }) => void
    emit: (event: string, ...args: unknown[]) => unknown
    timeout?: (ms: number) => { emitWithAck: (event: string, ...args: unknown[]) => Promise<unknown> }
    on?: (event: string, fn: (...args: unknown[]) => void) => unknown
    once?: (event: string, fn: (...args: unknown[]) => void) => unknown
  }
  if (!target || target.__v53DeltaInstalled) return socket
  target.__v53DeltaInstalled = true

  const snapshotDecoder = new SnapshotDeltaDecoder()
  const betaDecoder = new BetaSnapshotDeltaDecoder()

  const seedFromJoinReply = (reply: unknown): void => {
    if (isPlainObject(reply) && isPlainObject(reply.snapshot)) {
      freezeBaselineStaticCatalogs(reply.snapshot)
      snapshotDecoder.seedBaseline(reply.snapshot)
    }
  }

  const origEmit = target.emit.bind(target)
  target.emit = (event: string, ...args: unknown[]) => {
    if (event === 'authority:join' && args.length > 0 && typeof args[args.length - 1] === 'function') {
      const userAck = args[args.length - 1] as (...ackArgs: unknown[]) => void
      const wrappedArgs = [
        ...args.slice(0, -1),
        (...ackArgs: unknown[]) => {
          // Socket.IO timeout().emitWithAck passes `(err, response)` whereas plain emit passes `(response)`
          const candidate = ackArgs.length >= 2 && ackArgs[0] == null ? ackArgs[1] : ackArgs[0]
          seedFromJoinReply(candidate)
          userAck(...ackArgs)
        },
      ]
      return origEmit(event, ...wrappedArgs)
    }
    return origEmit(event, ...args)
  }

  if (typeof target.timeout === 'function') {
    const origTimeout = target.timeout.bind(target)
    target.timeout = (ms: number) => {
      const timed = origTimeout(ms)
      const origEmitWithAck = timed.emitWithAck.bind(timed)
      const wrappedTimed = Object.create(Object.getPrototypeOf(timed)) as typeof timed
      Object.assign(wrappedTimed, timed, {
        emitWithAck: async (event: string, ...args: unknown[]) => {
          const reply = await origEmitWithAck(event, ...args)
          if (event === 'authority:join') {
            seedFromJoinReply(reply)
          }
          return reply
        },
      })
      return wrappedTimed
    }
  }

  const safeDecodeSnapshot = (raw: unknown): Record<string, unknown> | null => {
    try {
      return snapshotDecoder.decode(raw)
    } catch {
      snapshotDecoder.reset()
      return null
    }
  }

  const safeDecodeBeta = (raw: unknown): BetaSnapshotPushEvent | null => {
    try {
      return betaDecoder.decode(raw)
    } catch {
      betaDecoder.reset()
      return null
    }
  }

  if (typeof target.onevent === 'function') {
    const origOnevent = target.onevent.bind(target)
    target.onevent = (packet: { type?: number; data?: unknown[] }) => {
      if (packet && Array.isArray(packet.data)) {
        const evName = packet.data[0]
        if (evName === 'authority:snapshot') {
          const decoded = safeDecodeSnapshot(packet.data[1])
          if (!decoded) {
            origEmit('authority:resync-request')
            return
          }
          origOnevent({ ...packet, data: ['authority:snapshot', decoded, ...packet.data.slice(2)] })
          return
        }
        if (evName === 'authority:beta-snapshot') {
          const decoded = safeDecodeBeta(packet.data[1])
          if (!decoded) {
            origEmit('authority:resync-request')
            return
          }
          origOnevent({ ...packet, data: ['authority:beta-snapshot', decoded, ...packet.data.slice(2)] })
          return
        }
      }
      origOnevent(packet)
    }
  } else if (typeof target.on === 'function') {
    const origOn = target.on.bind(target)
    target.on = (event: string, fn: (...args: unknown[]) => void) => {
      if (event === 'authority:snapshot') {
        return origOn(event, (rawFrame: unknown, ...rest: unknown[]) => {
          const decoded = safeDecodeSnapshot(rawFrame)
          if (!decoded) {
            origEmit('authority:resync-request')
            return
          }
          fn(decoded, ...rest)
        })
      }
      if (event === 'authority:beta-snapshot') {
        return origOn(event, (rawFrame: unknown, ...rest: unknown[]) => {
          const decoded = safeDecodeBeta(rawFrame)
          if (!decoded) {
            origEmit('authority:resync-request')
            return
          }
          fn(decoded, ...rest)
        })
      }
      return origOn(event, fn)
    }
  }

  return socket
}
