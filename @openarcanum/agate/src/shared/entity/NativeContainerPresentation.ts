// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from './Entity'

/** Public rendering only. This document grants no Container, inventory,
 * lock/key, script, birth, ownership or item-transfer capability. */
type Scalar = string | number
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'] as const
export interface NativeContainerArt {
  type: 'Container'
  artIdentityVersion: 1
  resourcePath: string
  rawId: number
  stage: (typeof DIRECTIONS)[number]
  rotation: number
  frame: number
  palette: number
  variant: number
  flipped: false
  originalFlags: 0
  iso?: { x: number; y: number; z: number }
}
export interface NativeContainerTemplateDocument {
  Base: {
    type: 'Container'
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
    classes: { current: NativeContainerArt }
    render: { flags: string[]; alpha?: number; color?: Scalar; scale?: Scalar }
    light?: { flags?: string[] | number; aid?: number; color?: Scalar; radius?: number }
  }
}
const BASE_REQUIRED = ['type', 'prototype', 'flags', 'location', 'offset'] as const
const BASE_OPTIONAL = ['nameIndex', 'descIndex', 'material', 'soundEffect', 'category'] as const
const CURRENT_REQUIRED = [
  'type',
  'artIdentityVersion',
  'resourcePath',
  'rawId',
  'stage',
  'rotation',
  'frame',
  'palette',
  'variant',
  'flipped',
  'originalFlags',
] as const
const MUTABLE_FLAGS = new Set(['Inventory', 'Destroyed', 'Off', 'Wading'])
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const keys = (value: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []): boolean =>
  required.every(key => Object.hasOwn(value, key)) &&
  Reflect.ownKeys(value).every(
    key =>
      typeof key === 'string' &&
      (required.includes(key) || optional.includes(key)) &&
      Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'),
  )
const scalar = (value: unknown): value is Scalar =>
  (typeof value === 'number' && Number.isFinite(value)) ||
  (typeof value === 'string' && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value))
const int32 = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
const integer = (value: unknown, maximum: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= maximum
function invalid(detail: string): never {
  throw new Error(`Invalid authoritative native container presentation ${detail}`)
}
function denseArray(value: unknown, maximum: number): value is unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > maximum) return false
  const descriptors = Object.getOwnPropertyDescriptors(value)
  return (
    Reflect.ownKeys(descriptors).length === value.length + 1 &&
    Array.from({ length: value.length }, (_, index) => descriptors[String(index)]).every(
      row => row && Object.hasOwn(row, 'value'),
    )
  )
}
function flags(value: unknown): string[] {
  if (!denseArray(value, 128)) return invalid('flags')
  const result = value.map(flag => {
    if (typeof flag !== 'string' || !flag || flag.length > 128 || /[\x00-\x1f\x7f]/.test(flag)) return invalid('flags')
    return flag
  })
  if (new Set(result).size !== result.length) return invalid('duplicate flags')
  return result.sort()
}
function zeroPose(value: unknown): boolean {
  return denseArray(value, 2) && value.length === 2 && value[0] === 0 && value[1] === 0
}
function copyScalars(source: Record<string, unknown>, target: object, fields: readonly string[]): void {
  for (const key of fields) {
    const value = source[key]
    if (value === undefined) continue
    if (!scalar(value)) return invalid(`field ${key}`)
    Reflect.set(target, key, value)
  }
}
function artwork(source: unknown, strict: boolean): NativeContainerArt {
  if (!record(source) || (strict && !keys(source, CURRENT_REQUIRED, ['iso']))) return invalid('Visual current fields')
  const { rawId, resourcePath, stage, rotation, frame, palette, variant, flipped, originalFlags } = source
  if (
    source.type !== 'Container' ||
    source.artIdentityVersion !== 1 ||
    !integer(rawId, 0xffffffff) ||
    rawId >>> 28 !== 7 ||
    typeof resourcePath !== 'string' ||
    resourcePath.length > 1024 ||
    !resourcePath.startsWith('Original/container/') ||
    /[\\:\x00-\x1f\x7f]/.test(resourcePath) ||
    resourcePath.split('/').some(part => !part || part === '.' || part === '..' || part !== part.trim()) ||
    !integer(rotation, 7) ||
    stage !== DIRECTIONS[rotation] ||
    !integer(frame, 31) ||
    !integer(palette, 3) ||
    variant !== palette ||
    flipped !== false ||
    originalFlags !== 0
  )
    return invalid('source Container artwork identity/selectors')
  // Source resolution can normalize a requested rotation/palette against ART
  // storage. The retained raw AID is not rewritten to that physical selector;
  // the captured source provider must prove the actual payload and selection.
  const result: NativeContainerArt = {
    type: 'Container',
    artIdentityVersion: 1,
    resourcePath,
    rawId,
    stage: stage as NativeContainerArt['stage'],
    rotation,
    frame,
    palette,
    variant: palette,
    flipped: false,
    originalFlags: 0,
  }
  if (source.iso !== undefined) {
    if (
      !record(source.iso) ||
      !keys(source.iso, ['x', 'y', 'z']) ||
      ![source.iso.x, source.iso.y, source.iso.z].every(value => typeof value === 'number' && Number.isFinite(value))
    )
      return invalid('art origin')
    result.iso = { x: source.iso.x as number, y: source.iso.y as number, z: source.iso.z as number }
  }
  return result
}
function visual(source: unknown, strict: boolean): NativeContainerTemplateDocument['Visual'] {
  if (!record(source) || (strict && !keys(source, ['classes', 'render'], ['light']))) return invalid('Visual fields')
  if (
    !record(source.classes) ||
    (strict && !keys(source.classes, ['current'])) ||
    !record(source.render) ||
    (strict && !keys(source.render, ['flags'], ['alpha', 'color', 'scale']))
  )
    return invalid('Visual fields')
  const output: NativeContainerTemplateDocument['Visual'] = {
    classes: { current: artwork(source.classes.current, strict) },
    render: { flags: flags(source.render.flags) },
  }
  copyScalars(source.render, output.render, ['alpha', 'color', 'scale'])
  if (
    output.render.alpha !== undefined &&
    (typeof output.render.alpha !== 'number' || !Number.isFinite(output.render.alpha))
  )
    return invalid('render alpha')
  if (source.light !== undefined) {
    if (!record(source.light) || (strict && !keys(source.light, [], ['flags', 'aid', 'color', 'radius'])))
      return invalid('light fields')
    const light: NonNullable<NativeContainerTemplateDocument['Visual']['light']> = {}
    if (source.light.flags !== undefined) {
      light.flags = integer(source.light.flags, 0xffffffff) ? source.light.flags : flags(source.light.flags)
    }
    if (source.light.aid !== undefined) {
      if (!integer(source.light.aid, 0xffffffff)) return invalid('light aid')
      light.aid = source.light.aid
    }
    copyScalars(source.light, light, ['color', 'radius'])
    if (light.radius !== undefined && (typeof light.radius !== 'number' || !Number.isFinite(light.radius)))
      return invalid('light radius')
    output.light = light
  }
  return output
}
function document(source: unknown, strict: boolean): NativeContainerTemplateDocument {
  if (!record(source) || (strict && !keys(source, ['Base', 'Visual']))) return invalid('document fields')
  if (!record(source.Base) || (strict && !keys(source.Base, BASE_REQUIRED, BASE_OPTIONAL)))
    return invalid('document fields')
  const base = source.Base
  if (base.type !== 'Container' || !int32(base.prototype) || base.prototype < 1) return invalid('source identity')
  const sourceFlags = flags(base.flags)
  if (
    strict &&
    (sourceFlags.some(flag => MUTABLE_FLAGS.has(flag)) ||
      !sourceFlags.includes('Dynamic') ||
      !zeroPose(base.location) ||
      !zeroPose(base.offset))
  )
    return invalid('template mutable state')
  const output: NativeContainerTemplateDocument = {
    Base: {
      type: 'Container',
      prototype: base.prototype,
      flags: [...new Set([...sourceFlags.filter(flag => !MUTABLE_FLAGS.has(flag)), 'Dynamic'])].sort(),
      location: [0, 0],
      offset: [0, 0],
    },
    Visual: visual(source.Visual, strict),
  }
  for (const key of BASE_OPTIONAL) {
    const value = base[key]
    if (value === undefined) continue
    if (key === 'category' ? !scalar(value) : !int32(value)) return invalid(`Base ${key}`)
    Reflect.set(output.Base, key, value)
  }
  return output
}

/** Only a source-admitted caller may supply this raw projection. Unknown
 * gameplay components/fields are stripped without serialization or traversal. */
export const nativeContainerTemplateDocument = (sourceRaw: unknown): NativeContainerTemplateDocument =>
  document(sourceRaw, false)
/** Wire content is already public: reject unknown or private components and
 * fields rather than silently stripping an overbroad authoritative payload. */
export const readNativeContainerTemplateDocument = (value: unknown): NativeContainerTemplateDocument =>
  document(value, true)
export const nativeContainerTemplateText = (sourceRaw: unknown): string =>
  JSON.stringify(nativeContainerTemplateDocument(sourceRaw))
export const nativeContainerDocumentText = (value: unknown): string =>
  JSON.stringify(readNativeContainerTemplateDocument(value))

/** Read public source components only; never serialize a pooled entity, its
 * Container inventory, source prototype, Sprite, event state or health graph. */
export function nativeContainerEntityTemplateDocument(source: Entity): NativeContainerTemplateDocument {
  const base = source?.base,
    sourceVisual = source?.visual,
    current = sourceVisual?.classes?.current
  if (!base || !sourceVisual || !current || !sourceVisual.render) return invalid('entity public components')
  const componentFlags = (value: unknown): string[] => {
    const set = value && typeof value === 'object' ? Reflect.get(value, '_set') : undefined
    if (!(set instanceof Set)) return invalid('entity component flags')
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
  for (const key of CURRENT_REQUIRED) {
    const value = Reflect.get(current, key)
    if (value !== undefined) rawCurrent[key] = value
  }
  if (current.iso !== undefined) rawCurrent.iso = { x: current.iso.x, y: current.iso.y, z: current.iso.z }
  const render: Record<string, unknown> = { flags: componentFlags(sourceVisual.render.flags) }
  for (const key of ['alpha', 'color', 'scale']) {
    const value = Reflect.get(sourceVisual.render, key)
    if (value !== undefined) render[key] = value
  }
  const rawVisual: Record<string, unknown> = { classes: { current: rawCurrent }, render }
  if (sourceVisual.light !== undefined) {
    if (!sourceVisual.light || typeof sourceVisual.light !== 'object') return invalid('entity light')
    const light: Record<string, unknown> = {}
    for (const key of ['flags', 'color', 'radius']) {
      const value = Reflect.get(sourceVisual.light, key)
      if (value !== undefined) light[key] = value
    }
    rawVisual.light = light
  }
  return nativeContainerTemplateDocument({ Base: rawBase, Visual: rawVisual })
}
