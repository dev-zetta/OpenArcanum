// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager, { type EntityAllocationLease } from '../shared/entity/Manager'
import type GameMap from '../shared/map/GameMap'
import type Entity from '../shared/entity/Entity'
import { nativeItemDocumentText, nativeItemEntityTemplateDocument } from '../shared/entity/NativeItemPresentation'
import {
  readNativeItemSnapshot,
  nativeItemObjectId,
  nativeItemMapId,
  type NativeItemSnapshot,
} from '../shared/entity/NativeItemProjection'
import type { NativeItemRoster } from './ClientNativeItems'
import type { GroundItem } from './ClientTypes'

export interface NativePickupTarget extends GroundItem {
  readonly kind: 'ground'
  readonly type: 'Food' | 'Gold' | 'Generic' | 'Written' | 'Weapon'
}
const captureAllocation = Manager.prototype.captureEntityAllocation
function fail(detail: string): never {
  throw new Error('Invalid authoritative native pickup target: ' + detail)
}
function data(value: unknown): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return fail('own plain data required')
  const keys = Reflect.ownKeys(value),
    required = ['id', 'kind', 'label', 'type', 'prototypeId', 'location']
  if (
    !required.every(key => Object.hasOwn(value, key)) ||
    keys.some(key => typeof key !== 'string' || ![...required, 'mapId', 'profile'].includes(key))
  )
    return fail('missing or unknown fields')
  const row: Record<string, unknown> = {}
  for (const key of keys as string[]) {
    const field = Object.getOwnPropertyDescriptor(value, key)!
    if (!Object.hasOwn(field, 'value')) return fail('accessor unsupported')
    row[key] = field.value
  }
  return row
}
function dense(value: unknown, maximum: number): readonly unknown[] {
  if (
    !Array.isArray(value) ||
    types.isProxy(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > maximum ||
    Reflect.ownKeys(value).length !== value.length + 1
  )
    return fail('dense bounded array required')
  return Array.from({ length: value.length }, (_, index) => {
    const field = Object.getOwnPropertyDescriptor(value, String(index))
    return field && Object.hasOwn(field, 'value') ? field.value : fail('own array data required')
  })
}
/** Receipt shape only; this grants no interaction capability or placement. */
export function readNativePickupReceipt(value: unknown): NativePickupTarget {
  const row = data(value),
    location = dense(row.location, 2)
  if (
    !nativeItemObjectId(row.id) ||
    row.kind !== 'ground' ||
    !['Food', 'Gold', 'Generic', 'Written', 'Weapon'].includes(row.type as string) ||
    (Object.hasOwn(row, 'profile') && row.profile !== 'original-item-transfer-v1') ||
    (row.type === 'Gold' && (row.profile !== undefined || row.prototypeId !== 9076)) ||
    (['Generic', 'Written', 'Weapon'].includes(row.type as string) && row.profile !== 'original-item-transfer-v1') ||
    (row.type === 'Weapon' && row.prototypeId !== 6049) ||
    typeof row.label !== 'string' ||
    !row.label ||
    row.label.length > 128 ||
    /[\x00-\x08\x0b-\x1f\x7f]/.test(row.label) ||
    typeof row.prototypeId !== 'number' ||
    !Number.isInteger(row.prototypeId) ||
    row.prototypeId < 1 ||
    row.prototypeId > 0x7fffffff ||
    location.length !== 2 ||
    !location.every(
      value => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0x7fffffff,
    ) ||
    (Object.hasOwn(row, 'mapId') && !nativeItemMapId(row.mapId))
  )
    return fail('unsupported pickup receipt fields')
  return Object.freeze({
    id: row.id,
    kind: 'ground',
    type: row.type as NativePickupTarget['type'],
    label: row.label,
    prototypeId: row.prototypeId,
    location: Object.freeze([...location]) as unknown as [number, number],
    ...(row.mapId === undefined ? {} : { mapId: row.mapId as string }),
    ...(row.profile === undefined ? {} : { profile: row.profile as 'original-item-transfer-v1' }),
  })
}
/** Explicit authority-projected action metadata, separate from all renderer
 * rosters. A native template alone grants no pickup. */
export function readNativePickupTargets(
  value: unknown,
  input: NativeItemSnapshot,
  mapId: string,
  mapEpoch?: number,
): readonly NativePickupTarget[] | undefined {
  if (value === undefined) return undefined
  const snapshot = readNativeItemSnapshot(input),
    objects = new Map(snapshot.objects.map(row => [row.id, row])),
    templates = new Map(snapshot.templates.map(row => [row.templateHash, row]))
  const ids = new Set<string>()
  return Object.freeze(
    dense(value, 1024).map(value => {
      const target = readNativePickupReceipt(value),
        object = objects.get(target.id),
        template = object && templates.get(object.templateHash)
      if (
        ids.has(target.id) ||
        !object ||
        object.state !== 'ground' ||
        object.mapId !== mapId ||
        (target.mapId !== undefined && target.mapId !== mapId) ||
        (mapEpoch !== undefined && target.mapId !== mapId) ||
        object.prototypeId !== target.prototypeId ||
        !template ||
        template.type !== target.type ||
        template.prototypeId !== target.prototypeId ||
        object.location[0] !== target.location[0] ||
        object.location[1] !== target.location[1]
      )
        return fail('does not match the current public ground item projection')
      ids.add(target.id)
      return target
    }),
  )
}

/** One accepted interaction view. Actual presentation allocation leases make
 * pooled reuse, component replacement and late pose/flag changes revoke it.
 * Its dispose path releases all world/host references without touching ART. */
export default class ClientNativePickupTargets {
  private readonly bindings = new Map<
    string,
    { target: NativePickupTarget; entity: WeakRef<Entity>; lease: EntityAllocationLease; current(): boolean }
  >()
  private current: (() => boolean) | null
  constructor(
    value: unknown,
    input: NativeItemSnapshot,
    options: {
      readonly manager: Manager
      readonly map: GameMap
      readonly roster: NativeItemRoster
      readonly mapEpoch?: number
      isCurrent(): boolean
    },
  ) {
    if (!(options.manager instanceof Manager) || typeof options.isCurrent !== 'function')
      fail('genuine client Manager required')
    const targets = readNativePickupTargets(value, input, options.map.id!, options.mapEpoch) ?? [],
      objects = new Map(input.objects.map(row => [row.id, row])),
      templates = new Map(input.templates.map(row => [row.templateHash, row]))
    this.current = options.isCurrent.bind(options)
    const manager = new WeakRef(options.manager),
      map = new WeakRef(options.map),
      roster = new WeakRef(options.roster)
    for (const target of targets) {
      const identity = options.roster.get(target.id),
        row = objects.get(target.id)
      if (
        !identity ||
        !row ||
        identity.publicId !== target.id ||
        identity.prototypeId !== target.prototypeId ||
        identity.templateHash !== row.templateHash ||
        identity.entity.manager !== options.manager ||
        options.manager.entities.get(identity.runtimeId) !== identity.entity ||
        identity.entity.base !== identity.base ||
        identity.entity.visual !== identity.visual
      )
        fail('missing exact native allocation')
      const entity = new WeakRef(identity.entity),
        base = new WeakRef(identity.base),
        visual = new WeakRef(identity.visual),
        lease = captureAllocation.call(options.manager, identity.entity),
        runtimeId = identity.runtimeId,
        templateHash = identity.templateHash,
        location = target.location,
        offset = [...row.offset],
        flags = new WeakRef(identity.base.flags),
        locationObject = new WeakRef(identity.base.location),
        offsetObject = new WeakRef(identity.base.offset),
        templateText = nativeItemDocumentText(templates.get(templateHash)!.document)
      const current = () => {
        try {
          const actor = entity.deref(),
            owner = manager.deref(),
            activeMap = map.deref(),
            activeRoster = roster.deref(),
            declared = activeRoster?.get(target.id)
          return (
            !!actor &&
            !!owner &&
            !!activeMap &&
            lease.isCurrent() &&
            owner.entities.get(runtimeId) === actor &&
            actor.manager === owner &&
            actor.map === activeMap &&
            declared?.entity === actor &&
            declared.templateHash === templateHash &&
            actor.base === base.deref() &&
            actor.visual === visual.deref() &&
            actor.sourcePath === target.id &&
            actor.base.flags === flags.deref() &&
            actor.base.location === locationObject.deref() &&
            actor.base.offset === offsetObject.deref() &&
            actor.base.type === target.type &&
            actor.base.prototype === target.prototypeId &&
            actor.ground === true &&
            !(actor.scriptOff ?? actor.base.flags.has('Off')) &&
            !actor.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
            actor.base.location.x === location[0] &&
            actor.base.location.y === location[1] &&
            actor.base.offset.x === offset[0] &&
            actor.base.offset.y === offset[1] &&
            nativeItemDocumentText(nativeItemEntityTemplateDocument(actor)) === templateText
          )
        } catch {
          return false
        }
      }
      if (!current()) fail('native allocation is not the declared live ground item')
      this.bindings.set(target.id, { target, entity, lease, current })
    }
  }
  target(id: string): NativePickupTarget | undefined {
    const binding = this.bindings.get(id)
    return this.current?.() && binding?.current() ? binding.target : undefined
  }
  rows(): readonly NativePickupTarget[] {
    return Object.freeze(
      [...this.bindings.keys()].flatMap(id => {
        const row = this.target(id)
        return row ? [row] : []
      }),
    )
  }
  entity(id: string): Entity | undefined {
    const binding = this.bindings.get(id)
    return this.target(id) ? binding?.entity.deref() : undefined
  }
  allocationLease(id: string): EntityAllocationLease | undefined {
    return this.target(id) ? this.bindings.get(id)?.lease : undefined
  }
  dispose(): void {
    this.current = null
    this.bindings.clear()
  }
}
