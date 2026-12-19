// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from './Entity'
/** Public rendering data only. Source Item/Gold/Food fields, attachments,
 * ownership, identification, health and inventory caches never enter this SDK. */
export type NativeItemType = 'Food' | 'Generic' | 'Written' | 'Gold' | 'Ammo' | 'Weapon'
type Scalar = string | number
export interface NativeItemTemplateDocument {
  Base: {
    type: NativeItemType
    prototype: number
    flags: string[]
    location: [number, number]
    offset: [number, number]
    nameIndex?: number
    descIndex?: number
    material?: number
    soundEffect?: number
    category?: Scalar
  }
  Visual: {
    classes: { current: Record<string, Scalar | { x: number; y: number; z: number }> }
    render: { flags: string[]; alpha?: number; color?: Scalar; scale?: Scalar }
    light?: { flags?: string[]; color?: Scalar; radius?: number }
  }
}

const TYPES = new Set<NativeItemType>(['Food', 'Generic', 'Written', 'Gold', 'Ammo', 'Weapon'])
const BASE_REQUIRED = ['type', 'prototype', 'flags', 'location', 'offset'] as const
const BASE_OPTIONAL = ['nameIndex', 'descIndex', 'material', 'soundEffect', 'category'] as const
const CURRENT_FIELDS = [
  'type',
  'name',
  'category',
  'subcat',
  'number',
  'display',
  'stage',
  'frame',
  'rotation',
  'variant',
  'palette',
  'artIdentityVersion',
  'resourcePath',
  'rawId',
] as const
const MUTABLE_FLAGS = new Set(['Inventory', 'Destroyed', 'Off', 'Wading'])
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const keys = (value: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []): boolean =>
  required.every(key => Object.hasOwn(value, key)) &&
  Reflect.ownKeys(value).every(key => typeof key === 'string' && (required.includes(key) || optional.includes(key)))
const scalar = (value: unknown): value is Scalar =>
  (typeof value === 'number' && Number.isFinite(value)) ||
  (typeof value === 'string' && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value))
const int32 = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
function invalid(detail: string): never {
  throw new Error(`Invalid authoritative native item presentation ${detail}`)
}
function flags(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.length > 128 ||
    value.some(flag => typeof flag !== 'string' || !flag || flag.length > 128 || /[\x00-\x1f\x7f]/.test(flag)) ||
    new Set(value).size !== value.length
  )
    invalid('flags')
  return [...(value as string[])].sort()
}
function copyScalars(
  source: Record<string, unknown>,
  target: Record<string, unknown>,
  fields: readonly string[],
): void {
  for (const key of fields) {
    const value = source[key]
    if (value === undefined) continue
    if (!scalar(value)) invalid(`field ${key}`)
    target[key] = value
  }
}
function visualDocument(source: unknown, strict: boolean): NativeItemTemplateDocument['Visual'] {
  if (
    !record(source) ||
    !record(source.classes) ||
    !record(source.classes.current) ||
    !record(source.render) ||
    (strict &&
      (!keys(source, ['classes', 'render'], ['light']) ||
        !keys(source.classes, ['current']) ||
        !keys(source.classes.current, [], [...CURRENT_FIELDS, 'iso']) ||
        !keys(source.render, ['flags'], ['alpha', 'color', 'scale'])))
  )
    invalid('Visual fields')
  const current = source.classes.current,
    output: NativeItemTemplateDocument['Visual'] = {
      classes: { current: {} },
      render: { flags: flags(source.render.flags) },
    }
  copyScalars(current, output.classes.current, CURRENT_FIELDS)
  if (current.iso !== undefined) {
    if (
      !record(current.iso) ||
      !keys(current.iso, ['x', 'y', 'z']) ||
      ![current.iso.x, current.iso.y, current.iso.z].every(value => typeof value === 'number' && Number.isFinite(value))
    )
      invalid('art origin')
    output.classes.current.iso = { x: current.iso.x as number, y: current.iso.y as number, z: current.iso.z as number }
  }
  if (
    current.type !== 'Item' ||
    current.artIdentityVersion !== 1 ||
    !Number.isInteger(current.rawId) ||
    (current.rawId as number) < 0 ||
    (current.rawId as number) > 0xffffffff ||
    typeof current.resourcePath !== 'string' ||
    !current.resourcePath ||
    current.resourcePath.trim() !== current.resourcePath ||
    /[\\:\x00-\x1f\x7f]/.test(current.resourcePath) ||
    current.resourcePath.split('/').some(part => !part || part === '.' || part === '..')
  )
    invalid('source artwork identity')
  copyScalars(source.render, output.render as unknown as Record<string, unknown>, ['alpha', 'color', 'scale'])
  if (
    output.render.alpha !== undefined &&
    (typeof output.render.alpha !== 'number' || !Number.isFinite(output.render.alpha))
  )
    invalid('render alpha')
  if (source.light !== undefined) {
    if (!record(source.light) || (strict && !keys(source.light, [], ['flags', 'color', 'radius'])))
      invalid('light fields')
    const light: NonNullable<NativeItemTemplateDocument['Visual']['light']> = {}
    if (source.light.flags !== undefined) light.flags = flags(source.light.flags)
    copyScalars(source.light, light as Record<string, unknown>, ['color', 'radius'])
    if (light.radius !== undefined && (typeof light.radius !== 'number' || !Number.isFinite(light.radius)))
      invalid('light radius')
    output.light = light
  }
  return output
}
function document(source: unknown, strict: boolean): NativeItemTemplateDocument {
  if (
    !record(source) ||
    !record(source.Base) ||
    !record(source.Visual) ||
    (strict && (!keys(source, ['Base', 'Visual']) || !keys(source.Base, BASE_REQUIRED, BASE_OPTIONAL)))
  )
    invalid('document fields')
  const base = source.Base
  if (
    !TYPES.has(base.type as NativeItemType) ||
    !int32(base.prototype) ||
    base.prototype < 1 ||
    (base.type === 'Weapon' && base.prototype !== 6049)
  )
    invalid('source identity')
  const sourceFlags = flags(base.flags)
  if (
    strict &&
    (sourceFlags.some(flag => MUTABLE_FLAGS.has(flag)) ||
      !sourceFlags.includes('Dynamic') ||
      !Array.isArray(base.location) ||
      base.location.length !== 2 ||
      base.location.some(value => value !== 0) ||
      !Array.isArray(base.offset) ||
      base.offset.length !== 2 ||
      base.offset.some(value => value !== 0))
  )
    invalid('template mutable state')
  const output: NativeItemTemplateDocument = {
    Base: {
      type: base.type as NativeItemType,
      prototype: base.prototype,
      flags: [...new Set([...sourceFlags.filter(flag => !MUTABLE_FLAGS.has(flag)), 'Dynamic'])].sort(),
      location: [0, 0],
      offset: [0, 0],
    },
    Visual: visualDocument(source.Visual, strict),
  }
  for (const key of BASE_OPTIONAL) {
    const value = base[key]
    if (value === undefined) continue
    if (key === 'category' ? !scalar(value) : !int32(value)) invalid(`Base ${key}`)
    ;(output.Base as unknown as Record<string, unknown>)[key] = value
  }
  return output
}

/** Input is a trusted, source-verified raw prototype or MOB projection. Only
 * this explicit allowlist is copied; source placement and mutable flags are
 * normalized so identical public presentations share their content hash. */
export const nativeItemTemplateDocument = (sourceRaw: unknown): NativeItemTemplateDocument => document(sourceRaw, false)
/** Wire declarations are already presentation documents: unknown fields,
 * gameplay components and mutable placement/flags are rejected, not stripped. */
export const readNativeItemTemplateDocument = (value: unknown): NativeItemTemplateDocument => document(value, true)
export const nativeItemTemplateText = (sourceRaw: unknown): string =>
  JSON.stringify(nativeItemTemplateDocument(sourceRaw))
export const nativeItemDocumentText = (value: unknown): string => JSON.stringify(readNativeItemTemplateDocument(value))

/** Preloaded static source entities can be adopted without creating a second
 * sourcePath. Read ONLY the same public fields as the raw-source factory;
 * component serialization/proxy spreading would expose private gameplay data
 * and renderer sprite cycles. This grants no source or ownership permission. */
export function nativeItemEntityTemplateDocument(source: Entity): NativeItemTemplateDocument {
  const base = source?.base,
    visual = source?.visual,
    current = visual?.classes?.current
  if (!base || !visual || !current || !visual.render) invalid('entity public components')
  const componentFlags = (value: unknown): string[] => {
    const set = value && typeof value === 'object' ? Reflect.get(value, '_set') : undefined
    if (!(set instanceof Set)) invalid('entity component flags')
    return flags([...set])
  }
  const rawBase: Record<string, unknown> = {
    type: base.type,
    prototype: base.prototype,
    flags: componentFlags(base.flags),
  }
  for (const key of BASE_OPTIONAL) {
    const value = Reflect.get(base, key)
    if (value !== undefined) rawBase[key] = value
  }
  const rawCurrent: Record<string, unknown> = {}
  for (const key of CURRENT_FIELDS) {
    const value = Reflect.get(current, key)
    if (value !== undefined) rawCurrent[key] = value
  }
  if (current.iso !== undefined) rawCurrent.iso = { x: current.iso.x, y: current.iso.y, z: current.iso.z }
  const rawRender: Record<string, unknown> = { flags: componentFlags(visual.render.flags) }
  for (const key of ['alpha', 'color', 'scale']) {
    const value = Reflect.get(visual.render, key)
    if (value !== undefined) rawRender[key] = value
  }
  const rawVisual: Record<string, unknown> = { classes: { current: rawCurrent }, render: rawRender }
  if (visual.light !== undefined) {
    if (!visual.light || typeof visual.light !== 'object') invalid('entity light')
    const light: Record<string, unknown> = {}
    for (const key of ['flags', 'color', 'radius']) {
      const value = Reflect.get(visual.light, key)
      if (value !== undefined) light[key] = value
    }
    rawVisual.light = light
  }
  return nativeItemTemplateDocument({ Base: rawBase, Visual: rawVisual })
}
