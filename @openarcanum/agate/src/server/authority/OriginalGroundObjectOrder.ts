// SPDX-License-Identifier: GPL-3.0-or-later
/** Loaded native tile-list insertion and query snapshots. Primary C/ASM:
 * 004F20A0 (insertion), 004F2230/004B93F0 (keys), 004407C0 (query).
 * The unloaded sector-record enumeration is a different path and is not
 * reproduced here. Initial insertion history belongs to the authority host. */
export interface OriginalGroundOrderObject {
  readonly id: string
  /** Obj.h obj_t_wall0 through obj_t_trap17. */
  readonly type: number
  readonly baseFlags: number
  readonly screenOffset: readonly [number, number]
  /** CURRENT_AID, not the object's normal AID or a rendered frame identity. */
  readonly currentArtId: number | null
  readonly sceneryFlags?: number
}

/** Admission bound, not a claim about original linked-list capacity. */
export const ORIGINAL_GROUND_OBJECT_LIMIT = 4096
export class OriginalGroundObjectOrderError extends Error {
  readonly code = 'ORIGINAL_GROUND_ORDER_UNSUPPORTED'
  constructor(
    readonly objectId: string | null,
    readonly detail: string,
  ) {
    super(`Original ground object order${objectId === null ? '' : ` (${objectId})`}: ${detail}`)
    this.name = 'OriginalGroundObjectOrderError'
  }
}
type Point = readonly [number, number]
interface Captured<T> {
  readonly object: T
  readonly id: string
  readonly type: number
  readonly baseFlags: number
  readonly screenOffset: Point
  readonly currentArtId: number | null
  readonly sceneryFlags?: number
}
const FLAT = 4,
  SCENERY = 3,
  WALL = 0,
  PORTAL = 1,
  UNDER_ALL = 0x200
function invalid(id: string | null, detail: string): never {
  throw new OriginalGroundObjectOrderError(id, detail)
}
function data(value: object, key: PropertyKey, id: string | null, optional = false): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  if (!descriptor && optional) return undefined
  if (!descriptor || !Object.hasOwn(descriptor, 'value'))
    return invalid(id, 'ordering fields require own data properties')
  return descriptor.value
}
function unsigned(value: unknown, id: string | null, detail: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffffff)
    return invalid(id, detail)
  return value
}
function signed(value: unknown, id: string | null): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    return invalid(id, 'screen offset must be signed32')
  return value
}
function point(value: unknown, id: string | null): Point {
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    data(value, 'length', id) !== 2 ||
    Reflect.ownKeys(value).length !== 3
  ) {
    return invalid(id, 'screen offset must be a plain two-entry array')
  }
  return [signed(data(value, '0', id), id), signed(data(value, '1', id), id)]
}
/** Additional caller fields (Near's life/spell facts) are opaque and retained.
 * Only this structural DTO's fields are read; no getter or ECS proxy is used. */
function capture<T extends OriginalGroundOrderObject>(object: T): Captured<T> {
  if (!object || typeof object !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(object)))
    return invalid(null, 'object must be a plain ordering DTO')
  const id = data(object, 'id', null)
  if (typeof id !== 'string' || !id || id.length > 2048 || /[\x00-\x1f\x7f]/.test(id))
    return invalid(null, 'invalid object identity')
  const type = data(object, 'type', id)
  if (typeof type !== 'number' || !Number.isInteger(type) || type < 0 || type > 17)
    return invalid(id, 'invalid native object type')
  const baseFlags = unsigned(data(object, 'baseFlags', id), id, 'base flags must be a DWORD'),
    offset = point(data(object, 'screenOffset', id), id)
  const art = data(object, 'currentArtId', id),
    currentArtId = art === null ? null : unsigned(art, id, 'current artwork must be a DWORD or null')
  const flags = data(object, 'sceneryFlags', id, true),
    sceneryFlags = flags === undefined ? undefined : unsigned(flags, id, 'scenery flags must be a DWORD')
  return {
    object,
    id,
    type,
    baseFlags,
    screenOffset: offset,
    currentArtId,
    ...(sceneryFlags === undefined ? {} : { sceneryFlags }),
  }
}
function sequence<T extends OriginalGroundOrderObject>(value: readonly T[], extra = 0): Captured<T>[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype)
    return invalid(null, 'object sequence must be a plain bounded array')
  const length = data(value, 'length', null)
  if (
    typeof length !== 'number' ||
    !Number.isInteger(length) ||
    length < 0 ||
    length + extra > ORIGINAL_GROUND_OBJECT_LIMIT ||
    Reflect.ownKeys(value).length !== length + 1
  ) {
    return invalid(null, 'object sequence requires bounded dense data entries')
  }
  const rows: Captured<T>[] = [],
    seen = new Set<string>()
  for (let index = 0; index < length; index++) {
    const row = capture(data(value, String(index), null) as T)
    if (seen.has(row.id)) return invalid(row.id, 'duplicate object identity')
    seen.add(row.id)
    rows.push(row)
  }
  return rows
}
function orderKey(row: Captured<OriginalGroundOrderObject>): Point {
  let [x, y] = row.screenOffset
  if (row.type === WALL || row.type === PORTAL) {
    const art = row.currentArtId
    if (art === null || art >>> 28 !== (row.type === WALL ? 1 : 3))
      return invalid(row.id, 'missing original wall/portal artwork identity')
    const rotation = (art >>> 11) & 7
    x = 0
    y = rotation >= 2 && rotation <= 5 ? 19 : -20
  }
  // 004B93F0 adds/subtracts in 32-bit registers. Its CDQ/SUB/SAR sequence
  // divides signed values toward zero, not Math.floor or unsigned shifts.
  const a = Math.trunc(((x - 40) | 0) / 2),
    b = (2 * Math.trunc(y / 2)) | 0
  return [(b - a) | 0, (b + a) | 0]
}
export function originalGroundObjectOrderKey(object: OriginalGroundOrderObject): Point {
  return orderKey(capture(object))
}

function insert<T extends OriginalGroundOrderObject>(bucket: Captured<T>[], added: Captured<T>): void {
  // The native function calculates this even when the new object is Flat or
  // the bucket is empty; do not defer malformed CURRENT_AID admission.
  const flat = (added.baseFlags & FLAT) !== 0,
    key = orderKey(added)
  let index = 0
  for (; index < bucket.length; index++) {
    const existing = bucket[index]!,
      existingFlat = (existing.baseFlags & FLAT) !== 0
    if (flat) {
      if (!existingFlat) break
      if (added.type === SCENERY) {
        if (added.sceneryFlags === undefined) return invalid(added.id, 'missing original flat scenery ordering flags')
        if ((added.sceneryFlags & UNDER_ALL) !== 0) break
      }
    } else {
      if (added.type === WALL && existing.type === PORTAL) break
      if (added.type === PORTAL && existing.type === WALL) {
        index++
        break
      }
    }
    if (!existingFlat) {
      const prior = orderKey(existing)
      if (key[1] < prior[1] || (key[1] === prior[1] && key[0] < prior[0])) break
    }
  }
  // Strict comparison appends ordinary equal keys. Flat UnderAll is a
  // separate head splice, so repeated UnderAll objects have newest first.
  bucket.splice(index, 0, added)
}
/** Insert into an existing physical ordered bucket without re-sorting it. */
export function insertOriginalGroundObject<T extends OriginalGroundOrderObject>(bucket: readonly T[], object: T): T[] {
  const rows = sequence(bucket, 1),
    added = capture(object)
  if (rows.some(row => row.id === added.id)) return invalid(added.id, 'duplicate object identity')
  insert(rows, added)
  return rows.map(row => row.object)
}
/** Replay exact supplied insertion history. This is not a total comparator;
 * Wall/Portal splices can leave keys intentionally out of numeric order. */
export function orderOriginalGroundObjects<T extends OriginalGroundOrderObject>(insertionSequence: readonly T[]): T[] {
  const result: Captured<T>[] = []
  for (const row of sequence(insertionSequence)) insert(result, row)
  return result.map(row => row.object)
}
/** Materialize 004407C0's LOADED bucket result in current link order before
 * any caller hooks run. 4 selects Container; 0x7fe0 selects item types5..14.
 * Ordinary execution uses exclusion3 (Destroyed|Off); callers attest the
 * actual mode. Membership is a host proof: loaded queries do not re-filter
 * Inventory, NoBlock, DontDraw, Invisible, ownership or client visibility. */
export function queryOriginalLoadedGroundObjects(
  bucket: readonly OriginalGroundOrderObject[],
  typeMask: number,
  exclusionMask: number,
): readonly string[] {
  const mask = unsigned(typeMask, null, 'type mask must be a DWORD'),
    excluded = unsigned(exclusionMask, null, 'exclusion mask must be a DWORD')
  return Object.freeze(
    sequence(bucket)
      .filter(row => ((1 << row.type) & mask) !== 0 && (row.baseFlags & excluded) === 0)
      .map(row => row.id),
  )
}
