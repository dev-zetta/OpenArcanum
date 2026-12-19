// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { VisualClass } from '../entity/components/Visual'

export interface LightProjectionResource {
  readonly key: string
  readonly descriptor: Readonly<VisualClass>
  readonly sourceHash: string
  readonly metaHash: string
  readonly stageHash: string
  readonly atlasHash: string
}
export interface LightProjectionEmitter {
  /** Opaque authority allocation generation, not an owner/object identity. */
  readonly id: string
  readonly resource: string
  readonly location: readonly [number, number]
  readonly offset: readonly [number, number]
  readonly rgb: readonly [number, number, number]
  readonly enabled: boolean
  readonly dark: boolean
}
/** Resolved active native scheme colors. The client does not infer hours or schemes. */
export interface LightProjectionAmbient {
  readonly indoor: number
  readonly outdoor: number
}
export interface LightProjection {
  readonly version: 1
  /** Authority incarnation, renewed on checkpoint/world replacement. */
  readonly epoch: number
  readonly mapId: string
  readonly revision: number
  /** Source profile only; absent on the unchanged default projection. Packed RGB24. */
  readonly ambient?: LightProjectionAmbient
  readonly resources: readonly LightProjectionResource[]
  /** Renderer order is explicit; the client never sorts opaque IDs. */
  readonly emitters: readonly LightProjectionEmitter[]
}
export class LightProjectionError extends Error {
  readonly code = 'INVALID_OBJECT_LIGHT_PROJECTION'
  constructor(detail: string) {
    super(`Invalid object light projection: ${detail}`)
    this.name = 'LightProjectionError'
  }
}
const fail = (detail: string): never => {
  throw new LightProjectionError(detail)
}
const SHA = /^[0-9a-f]{64}$/
const stages = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const requiredDescriptor = ['type', 'artIdentityVersion', 'resourcePath', 'rawId', 'frame', 'stage']
const optionalDescriptor = ['rotation', 'palette', 'variant', 'flipped', 'originalFlags']
const uint = (value: unknown, maximum = 0xffffffff): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maximum
const sint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const identity = (value: unknown, maximum = 256): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= maximum && !/[\x00-\x1f\x7f]/.test(value)
function data(input: unknown, required: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input))
  )
    return fail('plain own data required')
  const keys = Reflect.ownKeys(input)
  if (
    !required.every(key => Object.hasOwn(input, key)) ||
    keys.some(key => typeof key !== 'string' || (!required.includes(key) && !optional.includes(key)))
  )
    return fail('missing or unknown fields')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys as string[]) {
    const field = Object.getOwnPropertyDescriptor(input, key)!
    if (!Object.hasOwn(field, 'value')) return fail('accessors unsupported')
    result[key] = field.value
  }
  return result
}
function array(input: unknown, maximum: number): readonly unknown[] {
  if (
    types.isProxy(input) ||
    !Array.isArray(input) ||
    Object.getPrototypeOf(input) !== Array.prototype ||
    input.length > maximum ||
    Reflect.ownKeys(input).length !== input.length + 1
  )
    return fail('bounded dense array required')
  return Array.from({ length: input.length }, (_, index) => {
    const field = Object.getOwnPropertyDescriptor(input, String(index))
    return field && Object.hasOwn(field, 'value') ? field.value : fail('own array data required')
  })
}
function tuple(input: unknown, length: number, predicate: (value: unknown) => boolean): readonly number[] {
  const values = array(input, length)
  if (values.length !== length || !values.every(predicate)) return fail('invalid numeric tuple')
  return Object.freeze(values) as readonly number[]
}
function art(input: unknown): Readonly<VisualClass> {
  const row = data(input, requiredDescriptor, optionalDescriptor)
  // Literal AID0 has its separately verified Tile supplier. No other Tile or
  // arbitrary ART family is admitted through the Light mask descriptor.
  const literalZero = row.rawId === 0 && row.type === 'Tile'
  if (
    !uint(row.rawId) ||
    !(literalZero || (row.rawId >>> 28 === 9 && row.type === 'Light')) ||
    row.artIdentityVersion !== 1 ||
    !identity(row.resourcePath, 1024) ||
    !row.resourcePath.startsWith('Original/') ||
    /[\\:\x00-\x1f\x7f?#%]/.test(row.resourcePath) ||
    row.resourcePath.split('/').some(part => !part || part !== part.trim() || part === '.' || part === '..') ||
    (literalZero && !row.resourcePath.startsWith('Original/tile/')) ||
    !uint(row.frame, 127) ||
    row.frame !== ((row.rawId >>> 12) & 127) ||
    !stages.includes(row.stage as string)
  )
    return fail('unsupported or unresolved original ART descriptor')
  const physicalRotation = stages.indexOf(row.stage as string),
    requestedRotation = (row.rawId >>> 9) & 7
  // Source single-rotation ART aliases requests to North; the resource loader
  // verifies that physical stage against the pinned Meta/Stage suppliers.
  if (physicalRotation !== 0 && physicalRotation !== requestedRotation) return fail('unsupported ART rotation alias')
  const result: Record<string, unknown> = {}
  // Stable ordering is shared by the authority's resource-key constructor.
  for (const key of requiredDescriptor) result[key] = row[key]
  for (const key of optionalDescriptor)
    if (Object.hasOwn(row, key)) {
      const value = row[key]
      if (key === 'flipped' ? value !== false : !uint(value, key === 'rotation' ? 7 : 0))
        return fail('invalid ART selector')
      if (key === 'rotation' && value !== stages.indexOf(row.stage as string)) return fail('ART stage/rotation differ')
      result[key] = value
    }
  return Object.freeze(result) as Readonly<VisualClass>
}
/** Keys bind the exact resolved frame/selector and source/atlas digests. A
 * resource cannot change its meaning while an earlier GPU load is pending. */
export function createLightProjectionResource(input: {
  readonly descriptor: Readonly<VisualClass>
  readonly sourceHash: string
  readonly metaHash: string
  readonly stageHash: string
  readonly atlasHash: string
}): LightProjectionResource {
  const row = data(input, ['descriptor', 'sourceHash', 'metaHash', 'stageHash', 'atlasHash']),
    descriptor = art(row.descriptor)
  if (
    ![row.sourceHash, row.metaHash, row.stageHash, row.atlasHash].every(
      value => typeof value === 'string' && SHA.test(value),
    )
  )
    return fail('resource digests')
  const sourceHash = row.sourceHash as string,
    metaHash = row.metaHash as string,
    stageHash = row.stageHash as string,
    atlasHash = row.atlasHash as string
  const key = createHash('sha256')
    .update(
      JSON.stringify(['openarcanum-object-light-resource-v1', descriptor, sourceHash, metaHash, stageHash, atlasHash]),
    )
    .digest('hex')
  return Object.freeze({ key, descriptor, sourceHash, metaHash, stageHash, atlasHash })
}
export function readLightProjection(input: unknown): LightProjection {
  const row = data(input, ['version', 'epoch', 'mapId', 'revision', 'resources', 'emitters'], ['ambient'])
  if (
    row.version !== 1 ||
    !uint(row.epoch, Number.MAX_SAFE_INTEGER) ||
    row.epoch < 1 ||
    !uint(row.revision, Number.MAX_SAFE_INTEGER) ||
    !identity(row.mapId) ||
    row.mapId.trim() !== row.mapId ||
    row.mapId === '.' ||
    row.mapId === '..' ||
    /[\\/]/.test(row.mapId)
  )
    return fail('frame context')
  let ambient: LightProjectionAmbient | undefined
  if (Object.hasOwn(row, 'ambient')) {
    const pair = data(row.ambient, ['indoor', 'outdoor'])
    if (!uint(pair.indoor, 0xffffff) || !uint(pair.outdoor, 0xffffff)) return fail('ambient RGB24 pair')
    ambient = Object.freeze({ indoor: pair.indoor, outdoor: pair.outdoor })
  }
  const keys = new Set<string>(),
    resources = array(row.resources, 2048).map(value => {
      const source = data(value, ['key', 'descriptor', 'sourceHash', 'metaHash', 'stageHash', 'atlasHash'])
      const resource = createLightProjectionResource({
        descriptor: source.descriptor as Readonly<VisualClass>,
        sourceHash: source.sourceHash as string,
        metaHash: source.metaHash as string,
        stageHash: source.stageHash as string,
        atlasHash: source.atlasHash as string,
      })
      if (source.key !== resource.key || keys.has(resource.key)) return fail('resource key or duplicate')
      keys.add(resource.key)
      return resource
    })
  const ids = new Set<string>(),
    used = new Set<string>(),
    emitters = array(row.emitters, 8192).map(value => {
      const emitter = data(value, ['id', 'resource', 'location', 'offset', 'rgb', 'enabled', 'dark'])
      if (
        !identity(emitter.id) ||
        ids.has(emitter.id) ||
        typeof emitter.resource !== 'string' ||
        !keys.has(emitter.resource) ||
        typeof emitter.enabled !== 'boolean' ||
        typeof emitter.dark !== 'boolean'
      )
        return fail('emitter identity, resource or state')
      ids.add(emitter.id)
      used.add(emitter.resource)
      return Object.freeze({
        id: emitter.id,
        resource: emitter.resource,
        location: tuple(emitter.location, 2, value => uint(value)) as readonly [number, number],
        offset: tuple(emitter.offset, 2, sint) as readonly [number, number],
        rgb: tuple(emitter.rgb, 3, value => uint(value, 255)) as readonly [number, number, number],
        enabled: emitter.enabled,
        dark: emitter.dark,
      })
    })
  if (used.size !== keys.size) return fail('unused resource outside emitter union')
  return Object.freeze({
    version: 1,
    epoch: row.epoch,
    mapId: row.mapId,
    revision: row.revision,
    ...(ambient ? { ambient } : {}),
    resources: Object.freeze(resources),
    emitters: Object.freeze(emitters),
  })
}
