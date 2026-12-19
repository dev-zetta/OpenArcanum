// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import InventoryOwnership from './InventoryOwnership'
import type { ItemEntity } from './AuthorityTypes'
import type { OriginalInventoryFootprint } from '../trade/OriginalInventoryGrid'

export interface OwnedInventoryGeometryDocument {
  readonly format: 'openarcanum-owned-inventory-geometry'
  readonly version: 1
  readonly items: readonly {
    readonly id: string
    readonly document: { readonly path: string; readonly sha256: string }
    readonly columns: number
    readonly rows: number
  }[]
}
export interface OwnedInventoryGeometryOptions {
  readonly ownership: InventoryOwnership
  readonly manager: Manager
  readBytes(path: string): Promise<Uint8Array | undefined>
}
/** Authored geometry data bound to genuine existing owned allocations. It
 * grants no native source lineage, Food admission, birth or transfer policy. */
export interface OwnedInventoryGeometry {
  readonly identity: string
  readonly sources: readonly Readonly<{
    id: string
    path: string
    sha256: string
    documentIdentity: string
    columns: number
    rows: number
    inventoryLocation: number
  }>[]
  footprint(entity: ItemEntity): OriginalInventoryFootprint
  /** Initial explicit authored Item.invLocation, distinct from list order and
   * later runtime arrangement. Unknown allocations gain no grid enrollment. */
  inventoryLocation(entity: ItemEntity): number | null
  dispose(): void
}
const documentIdentity = Manager.prototype.sourceDocumentIdentity
const allocation = Manager.prototype.captureEntityAllocation
const byteLength = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'byteLength')!.get!
const copyBytes = Uint8Array.prototype.set
const allowed = new Set(['Weapon', 'Armor', 'Ammo', 'Generic', 'Key'])
const hash = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function fail(detail: string): never {
  throw Object.assign(new Error(`Owned inventory geometry: ${detail}`), {
    code: 'UNSUPPORTED_OWNED_INVENTORY_GEOMETRY',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function exact(value: unknown, fields: readonly string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
    Reflect.ownKeys(value).length === fields.length &&
    fields.every(key => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      return descriptor && Object.hasOwn(descriptor, 'value')
    })
  )
}
function array(value: unknown): value is unknown[] {
  return (
    Array.isArray(value) &&
    !types.isProxy(value) &&
    Object.getPrototypeOf(value) === Array.prototype &&
    value.length <= 128 &&
    Reflect.ownKeys(value).length === value.length + 1 &&
    Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, String(index))).every(
      row => row && Object.hasOwn(row, 'value'),
    )
  )
}
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.trim() === value &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
// Same positive signed-DWORD bounds as OriginalInventoryGrid's footprint
// validator. A declared rectangle need not fit a particular holder; the real
// native-grid consumer decides that without shrinking it or inventing1x1.
const dimension = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 0x7fffffff
const gridLocation = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 0x7fffffff
function componentBindings(entity: Entity) {
  const components = entity.components,
    tokens = [...components]
  const objects = tokens.map(token => {
    const name = token.componentName || token.name,
      key = name[0]!.toLowerCase() + name.slice(1)
    const value = Reflect.get(entity, key)
    return { key, value, parent: value && Reflect.get(value, '_prototype') }
  })
  return () =>
    components === entity.components &&
    tokens.length === entity.components.length &&
    tokens.every((token, index) => token === entity.components[index]) &&
    objects.every(
      row =>
        Reflect.get(entity, row.key) === row.value &&
        (!row.value || Reflect.get(row.value, '_prototype') === row.parent),
    )
}

/** Sequential bounded whole-document intake. The byte reader owns filesystem
 * stat/no-follow policy; this API authenticates returned bytes and exact
 * Manager loader inputs, and retains only detached metadata after loading. */
export async function loadOwnedInventoryGeometry(
  raw: unknown,
  options: OwnedInventoryGeometryOptions,
): Promise<OwnedInventoryGeometry | null> {
  if (raw === null || raw === undefined) return null
  check(
    exact(raw, ['format', 'version', 'items']) &&
      raw.format === 'openarcanum-owned-inventory-geometry' &&
      raw.version === 1 &&
      array(raw.items) &&
      raw.items.every(
        row =>
          exact(row, ['id', 'document', 'columns', 'rows']) &&
          path(row.id) &&
          exact(row.document, ['path', 'sha256']) &&
          path(row.document.path) &&
          typeof row.document.sha256 === 'string' &&
          /^[0-9a-f]{64}$/.test(row.document.sha256) &&
          dimension(row.columns) &&
          dimension(row.rows),
      ),
    'invalid authored descriptor',
  )
  const declaration = structuredClone(raw) as unknown as OwnedInventoryGeometryDocument
  check(
    options &&
      options.manager instanceof Manager &&
      options.ownership instanceof InventoryOwnership &&
      options.ownership.bindingMap.entityManager === options.manager &&
      typeof options.readBytes === 'function',
    'genuine same-world Manager and ownership required',
  )
  const manager = options.manager,
    ownership = options.ownership,
    read = options.readBytes.bind(options),
    actor = ownership.actor,
    actorLease = allocation.call(manager, actor as unknown as Entity)
  const ids = new Set<string>(),
    paths = new Set<string>()
  const rows = declaration.items.map(row => {
    check(!ids.has(row.id) && !paths.has(row.document.path), 'duplicate identity or document path')
    ids.add(row.id)
    paths.add(row.document.path)
    const record = ownership.items.get(row.id),
      entity = record?.entity,
      ecs = entity as unknown as Entity
    check(
      record &&
        entity?.item &&
        allowed.has(entity.base.type) &&
        !record.nativeItem &&
        !record.dynamicItem &&
        !record.dynamicGold &&
        record.type === entity.base.type &&
        record.prototypeId === entity.base.prototype &&
        entity.sourcePath === row.id &&
        ecs.manager === manager &&
        manager.entities.get(entity.id) === ecs,
      'row is not an existing owned gear, Generic or Key allocation',
    )
    const lease = allocation.call(manager, ecs),
      base = entity.base,
      item = entity.item,
      type = base.type,
      prototypeId = base.prototype,
      initialLocation = item.invLocation
    check(gridLocation(initialLocation), 'explicit initial inventory location required')
    const prototype = manager.prototypes.get(String(prototypeId))
    check(prototype && prototype.base.type === type, 'canonical same-family prototype required')
    const prototypeIdentity = documentIdentity.call(manager, prototype),
      instanceIdentity = documentIdentity.call(manager, ecs),
      instanceComponents = componentBindings(ecs),
      prototypeComponents = componentBindings(prototype)
    check(instanceIdentity && prototypeIdentity, 'loader-time document identity required')
    return {
      row,
      entity,
      record,
      shape: Object.freeze({ columns: row.columns, rows: row.rows }),
      instanceIdentity,
      initialLocation,
      review() {
        check(
          actorLease.isCurrent() &&
            ownership.actor === actor &&
            ownership.bindingMap.entityManager === manager &&
            ownership.items.get(row.id) === record &&
            record.entity === entity &&
            !record.nativeItem &&
            !record.dynamicItem &&
            !record.dynamicGold &&
            record.type === type &&
            record.prototypeId === prototypeId &&
            lease.isCurrent() &&
            manager.entities.get(entity.id) === ecs &&
            ecs.manager === manager &&
            entity.sourcePath === row.id &&
            entity.base === base &&
            entity.item === item &&
            base.type === type &&
            base.prototype === prototypeId &&
            manager.prototypes.get(String(prototypeId)) === prototype &&
            prototype.base.type === type &&
            prototype.base.prototype === prototypeId &&
            instanceComponents() &&
            prototypeComponents() &&
            documentIdentity.call(manager, ecs) === instanceIdentity &&
            documentIdentity.call(manager, prototype) === prototypeIdentity,
          'owned allocation, immutable binding or canonical prototype changed',
        )
      },
    }
  })
  let total = 0
  try {
    for (const binding of rows) {
      binding.review()
      const input = await read(binding.row.document.path)
      check(types.isUint8Array(input), 'whole document bytes required')
      const size = Reflect.apply(byteLength, input, []) as number
      check(
        size > 0 && size <= 4 * 1024 * 1024 && total + size <= 16 * 1024 * 1024,
        'document supplier budget exceeded',
      )
      const bytes = Buffer.allocUnsafe(size)
      Reflect.apply(copyBytes, bytes, [input])
      total += size
      check(hash(bytes) === binding.row.document.sha256, 'whole document hash differs')
      let parsed: unknown
      try {
        parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
      } catch {
        fail('document must be complete UTF8 JSON')
      }
      check(
        entitySourceDocumentIdentity(parsed) === binding.instanceIdentity,
        'document differs from genuine loader-time input',
      )
      const item = parsed && typeof parsed === 'object' ? Reflect.get(parsed, 'Item') : null
      check(
        item &&
          typeof item === 'object' &&
          Object.hasOwn(item, 'invLocation') &&
          gridLocation(Reflect.get(item, 'invLocation')) &&
          Reflect.get(item, 'invLocation') === binding.initialLocation &&
          binding.entity.item.invLocation === binding.initialLocation,
        'exact document must author the unchanged initial Item.invLocation',
      )
      binding.review()
    }
    for (const binding of rows) {
      binding.review()
      check(
        binding.entity.item.invLocation === binding.initialLocation,
        'initial inventory location changed during intake',
      )
    }
  } catch (error) {
    rows.length = 0
    throw error
  }
  const sources = Object.freeze(
    rows
      .map(binding =>
        Object.freeze({
          id: binding.row.id,
          path: binding.row.document.path,
          sha256: binding.row.document.sha256,
          documentIdentity: binding.instanceIdentity,
          columns: binding.row.columns,
          rows: binding.row.rows,
          inventoryLocation: binding.initialLocation,
        }),
      )
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  )
  const identity = hash(JSON.stringify(['owned-inventory-geometry-v1', sources]))
  const byId = new Map(rows.map(binding => [binding.row.id, binding]))
  let disposed = false
  return Object.freeze({
    identity,
    sources,
    footprint(entity: ItemEntity) {
      check(!disposed, 'geometry was disposed')
      const binding = entity && byId.get(entity.sourcePath)
      check(binding && binding.entity === entity, 'item has no exact authored geometry')
      binding.review()
      return binding.shape
    },
    inventoryLocation(entity: ItemEntity) {
      check(!disposed, 'geometry was disposed')
      const binding = entity && byId.get(entity.sourcePath)
      if (!binding) return null
      check(binding.entity === entity, 'authored geometry allocation was substituted')
      binding.review()
      return binding.initialLocation
    },
    dispose() {
      disposed = true
      byId.clear()
      rows.length = 0
    },
  })
}
