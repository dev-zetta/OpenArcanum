// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from './Entity'

/** Public rendering only. This document grants no inventory,
 * lock/key, script, birth, ownership or item-transfer capability. */
type Scalar = string | number
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'] as const
export interface NativeBloodArt {
  type: 'Scenery'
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
export interface NativeBloodTemplateDocument {
  Scenery: { flags: ['NoAutoAnimate', 'UnderAll'] }
  Base: {
    type: 'Scenery'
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
    classes: { current: NativeBloodArt }
    render: { flags: string[]; alpha?: number; color?: Scalar; scale?: Scalar }
    light?: { flags?: string[]; color?: Scalar; radius?: number }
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
  throw new Error(`Invalid authoritative native blood presentation ${detail}`)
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
function artwork(source: unknown, strict: boolean): NativeBloodArt {
  if (!record(source) || (strict && !keys(source, CURRENT_REQUIRED, ['iso']))) return invalid('Visual current fields')
  const { rawId, resourcePath, stage, rotation, frame, palette, variant, flipped, originalFlags } = source
  if (
    source.type !== 'Scenery' ||
    source.artIdentityVersion !== 1 ||
    !integer(rawId, 0xffffffff) ||
    rawId >>> 28 !== 4 ||
    typeof resourcePath !== 'string' ||
    resourcePath.length > 1024 ||
    !resourcePath.startsWith('Original/scenery/') ||
    /[\\:\x00-\x1f\x7f]/.test(resourcePath) ||
    resourcePath.split('/').some(part => !part || part === '.' || part === '..' || part !== part.trim()) ||
    !integer(rotation, 7) ||
    rotation !== ((rawId >>> 11) & 7) ||
    stage !== DIRECTIONS[rotation] ||
    !integer(frame, 31) ||
    frame !== ((rawId >>> 14) & 31) ||
    !integer(palette, 3) ||
    variant !== palette ||
    flipped !== false ||
    originalFlags !== 0
  )
    return invalid('source Scenery artwork identity/selectors')
  const result: NativeBloodArt = {
    type: 'Scenery',
    artIdentityVersion: 1,
    resourcePath,
    rawId,
    stage: stage as NativeBloodArt['stage'],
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
function visual(source: unknown, strict: boolean): NativeBloodTemplateDocument['Visual'] {
  if (!record(source) || (strict && !keys(source, ['classes', 'render'], ['light']))) return invalid('Visual fields')
  if (
    !record(source.classes) ||
    (strict && !keys(source.classes, ['current'])) ||
    !record(source.render) ||
    (strict && !keys(source.render, ['flags'], ['alpha', 'color', 'scale']))
  )
    return invalid('Visual fields')
  const output: NativeBloodTemplateDocument['Visual'] = {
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
    if (!record(source.light) || (strict && !keys(source.light, [], ['flags', 'color', 'radius'])))
      return invalid('light fields')
    const light: NonNullable<NativeBloodTemplateDocument['Visual']['light']> = {}
    if (source.light.flags !== undefined) light.flags = flags(source.light.flags)
    copyScalars(source.light, light, ['color', 'radius'])
    if (light.radius !== undefined && (typeof light.radius !== 'number' || !Number.isFinite(light.radius)))
      return invalid('light radius')
    output.light = light
  }
  return output
}
function document(source: unknown, strict: boolean): NativeBloodTemplateDocument {
  if (!record(source) || (strict && !keys(source, ['Base', 'Scenery', 'Visual']))) return invalid('document fields')
  if (!record(source.Base) || (strict && !keys(source.Base, BASE_REQUIRED, BASE_OPTIONAL)))
    return invalid('document fields')
  const base = source.Base
  if (base.type !== 'Scenery' || base.prototype !== 4048) return invalid('source identity')
  const sourceFlags = flags(base.flags)
  if (
    !record(source.Scenery) ||
    (strict && !keys(source.Scenery, ['flags'])) ||
    JSON.stringify(flags(source.Scenery.flags)) !== JSON.stringify(['NoAutoAnimate', 'UnderAll'])
  )
    return invalid('Scenery rendering flags')
  if (
    strict &&
    (sourceFlags.some(flag => MUTABLE_FLAGS.has(flag)) ||
      !sourceFlags.includes('Dynamic') ||
      !zeroPose(base.location) ||
      !zeroPose(base.offset))
  )
    return invalid('template mutable state')
  const output: NativeBloodTemplateDocument = {
    Base: {
      type: 'Scenery',
      prototype: base.prototype,
      flags: [...new Set([...sourceFlags.filter(flag => !MUTABLE_FLAGS.has(flag)), 'Dynamic'])].sort(),
      location: [0, 0],
      offset: [0, 0],
    },
    Scenery: { flags: ['NoAutoAnimate', 'UnderAll'] },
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
export const nativeBloodTemplateDocument = (sourceRaw: unknown): NativeBloodTemplateDocument =>
  document(sourceRaw, false)
/** Wire content is already public: reject unknown or private components and
 * fields rather than silently stripping an overbroad authoritative payload. */
export const readNativeBloodTemplateDocument = (value: unknown): NativeBloodTemplateDocument => document(value, true)
export const nativeBloodTemplateText = (sourceRaw: unknown): string =>
  JSON.stringify(nativeBloodTemplateDocument(sourceRaw))
export const nativeBloodDocumentText = (value: unknown): string =>
  JSON.stringify(readNativeBloodTemplateDocument(value))

/** Bind the admitted frame count into the public content identity. */
export function nativeBloodTemplateIdentityText(value: unknown, frameCount: number): string {
  if (!Number.isInteger(frameCount) || frameCount < 1 || frameCount > 32) return invalid('frame count')
  const document = readNativeBloodTemplateDocument(value)
  if (document.Visual.classes.current.frame >= frameCount) return invalid('template frame')
  return JSON.stringify({ version: 2, frameCount, document })
}
/** Frame changes preserve every other admitted ART selector and resource. */
export function nativeBloodCurrentArt(initial: NativeBloodArt, frameCount: number, aid: number): NativeBloodArt {
  if (
    !integer(aid, 0xffffffff) ||
    ((aid ^ initial.rawId) & 0xfff83fff) !== 0 ||
    !Number.isInteger(frameCount) ||
    frameCount < 1 ||
    frameCount > 32 ||
    ((aid >>> 14) & 31) >= frameCount
  )
    return invalid('current ART frame')
  return artwork({ ...initial, rawId: aid, frame: (aid >>> 14) & 31 }, true)
}

/** Read public source components only; never serialize a pooled entity, its
 * gameplay state, source prototype, Sprite, event state or health graph. */
export function nativeBloodEntityTemplateDocument(
  source: Entity,
  initialArt?: NativeBloodArt,
): NativeBloodTemplateDocument {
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
  if (initialArt) {
    const actual = artwork(rawCurrent, false),
      expected = nativeBloodCurrentArt(initialArt, 32, actual.rawId)
    if (JSON.stringify(actual) !== JSON.stringify(expected)) return invalid('entity ART lineage')
    Object.assign(rawCurrent, initialArt)
  }
  return nativeBloodTemplateDocument({
    Base: rawBase,
    Scenery: { flags: componentFlags(source.scenery?.flags) },
    Visual: rawVisual,
  })
}
