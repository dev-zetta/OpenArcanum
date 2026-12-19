// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { originalStartupArtFrame } from './OriginalStartup'
import { originalInventoryFootprint, type OriginalInventoryFootprint } from '../trade/OriginalInventoryGrid'
import {
  assertOriginalNpcEquipmentContent,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContentBindings,
} from './OriginalNpcEquipmentContent'

export interface OriginalNpcHealingInventoryArtDocument {
  readonly format: 'openarcanum-original-npc-healing-inventory-art'
  readonly version: 1
  readonly actorId: string
  readonly items: readonly {
    readonly prototypeId: number
    readonly rawId: number
    readonly path: string
    readonly sha256: string
    readonly rotation: 0
    readonly frame: 0
    readonly width: number
    readonly height: number
  }[]
}
export interface OriginalNpcHealingInventoryArt {
  readonly profile: 'source-npc17102-inventory-art-v1'
  readonly identity: string
}
export interface OriginalNpcHealingInventoryArtBindings extends OriginalNpcEquipmentContentBindings {
  readonly metadata: OriginalNpcEquipmentContent
}
interface ArtBinding {
  readonly metadata: WeakRef<OriginalNpcEquipmentContent>
  readonly metadataIdentity: string
  readonly rows: ReadonlyMap<number, { readonly rawId: number; readonly shape: OriginalInventoryFootprint }>
}
const freeze = Object.freeze,
  apply = Reflect.apply,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  deref = WeakRef.prototype.deref,
  mapGet = Map.prototype.get,
  bindings = new WeakMap<object, ArtBinding>()
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC healing inventory ART: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_INVENTORY_ART',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function own(value: object, key: PropertyKey): unknown {
  const d = Object.getOwnPropertyDescriptor(value, key)
  check(d && Object.hasOwn(d, 'value'), 'own DATA required')
  return d.value
}
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'ordinary descriptor required',
  )
  check(Reflect.ownKeys(value).length === keys.length, 'descriptor fields differ')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) result[key] = own(value, key)
  return result
}
function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}
function hash(value: Uint8Array | string): string {
  return createHash('sha256').update(value).digest('hex')
}
/** The defining stage supplies the native-MES-resolved ART path, just as for
 * SourceArt in OriginalStartup. This loader verifies the actual file bytes and
 * selected frame; it does not invent a filename or a missing-art1x1 fallback. */
export async function loadOriginalNpcHealingInventoryArt(
  document: unknown,
  expected: OriginalNpcHealingInventoryArtBindings,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalNpcHealingInventoryArt | null> {
  if (document === null || document === undefined) return null
  check(expected && typeof expected === 'object' && !types.isProxy(expected), 'actual source bindings required')
  const metadata = own(expected, 'metadata') as OriginalNpcEquipmentContent,
    tuple = {
      sources: own(expected, 'sources'),
      manager: own(expected, 'manager'),
      map: own(expected, 'map'),
      actor: own(expected, 'actor'),
    } as Parameters<typeof assertOriginalNpcEquipmentContent>[1]
  assertOriginalNpcEquipmentContent(metadata, tuple)
  check(
    metadata.actorSource.typeId === 16 && metadata.actorSource.prototypeId === 17102 && metadata.items.length === 7,
    'complete fixed NPC17102 Source inventory required',
  )
  const d = record(document, ['format', 'version', 'actorId', 'items'])
  check(
    d.format === 'openarcanum-original-npc-healing-inventory-art' &&
      d.version === 1 &&
      d.actorId === metadata.actorSource.sourcePath,
    'Source actor/format differs',
  )
  const required = new Map<number, number>()
  for (const item of metadata.items) {
    const previous = required.get(item.prototypeId)
    check(
      previous === undefined || previous === item.nativeInventoryAid,
      'one inventory AID per Source prototype required',
    )
    required.set(item.prototypeId, item.nativeInventoryAid)
  }
  const items = d.items
  check(
    Array.isArray(items) &&
      !types.isProxy(items) &&
      Object.getPrototypeOf(items) === Array.prototype &&
      items.length === 5 &&
      required.size === 5 &&
      Reflect.ownKeys(items).length === 6,
    'all five unique Source inventory prototypes required',
  )
  const rows = new Map<number, { rawId: number; shape: OriginalInventoryFootprint }>(),
    identityRows: unknown[] = []
  for (let index = 0; index < 5; index++) {
    const row = record(own(items, String(index)), [
        'prototypeId',
        'rawId',
        'path',
        'sha256',
        'rotation',
        'frame',
        'width',
        'height',
      ]),
      prototypeId = row.prototypeId,
      rawId = row.rawId,
      path = row.path,
      sha = row.sha256
    check(
      integer(prototypeId, 0, 0x7fffffff) &&
        integer(rawId, 0, 0xffffffff) &&
        required.get(prototypeId) === rawId &&
        !rows.has(prototypeId) &&
        typeof path === 'string' &&
        path.length > 0 &&
        path.length <= 1024 &&
        !/[\\:\x00-\x1f\x7f]/.test(path) &&
        path.split('/').every(part => part && part !== '.' && part !== '..') &&
        typeof sha === 'string' &&
        /^[a-f0-9]{64}$/.test(sha) &&
        row.rotation === 0 &&
        row.frame === 0 &&
        integer(row.width, 1, 16384) &&
        integer(row.height, 1, 16384),
      'Source ART row differs',
    )
    const bytes = await reader.readBytes(path)
    check(
      bytes &&
        typeof bytes === 'object' &&
        !types.isProxy(bytes) &&
        bytes instanceof Uint8Array &&
        bytes.length <= 64 * 1024 * 1024 &&
        hash(bytes) === sha,
      'ART bytes differ from declared hash/bound',
    )
    const frame = originalStartupArtFrame(bytes, 0, 0)
    check(frame.width === row.width && frame.height === row.height, 'actual ART dimensions differ')
    assertOriginalNpcEquipmentContent(metadata, tuple)
    rows.set(prototypeId, { rawId, shape: originalInventoryFootprint(frame) })
    identityRows.push([prototypeId, rawId, path, sha, row.width, row.height])
  }
  const metadataIdentity = own(metadata, 'identity')
  check(typeof metadataIdentity === 'string', 'genuine metadata identity required')
  const content = freeze({
    profile: 'source-npc17102-inventory-art-v1' as const,
    identity: hash(JSON.stringify([metadataIdentity, identityRows])),
  })
  apply(weakSet, bindings, [content, { metadata: new WeakRef(metadata), metadataIdentity, rows } satisfies ArtBinding])
  return content
}
/** Immutable geometry only. Current item/holder/allocation and candidate
 * locations remain the Gold/Ownership adapter's responsibility. */
export function readOriginalNpcHealingInventoryFootprint(
  content: OriginalNpcHealingInventoryArt,
  metadata: OriginalNpcEquipmentContent,
  item: OriginalNpcEquipmentItem,
): OriginalInventoryFootprint {
  const binding =
    content && typeof content === 'object' && !types.isProxy(content)
      ? (apply(weakGet, bindings, [content]) as ArtBinding | undefined)
      : undefined
  check(
    binding &&
      apply(deref, binding.metadata, []) === metadata &&
      own(metadata, 'identity') === binding.metadataIdentity &&
      metadata.items.includes(item),
    'uncaptured or foreign ART/metadata/item',
  )
  const row = apply(mapGet, binding.rows, [item.prototypeId]) as
    | { rawId: number; shape: OriginalInventoryFootprint }
    | undefined
  check(row && row.rawId === item.nativeInventoryAid, 'actual Source inventory AID differs')
  return freeze({ columns: row.shape.columns, rows: row.shape.rows })
}
