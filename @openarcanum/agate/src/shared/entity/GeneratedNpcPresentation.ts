// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from './Entity'
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  isRecord(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
function invalid(detail: string): never {
  throw new Error(`Invalid authoritative generated NPC ${detail}`)
}

type Scalar = string | number
export interface GeneratedNpcTemplateDocument {
  Base: {
    type: 'Npc'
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
function flags(value: unknown): string[] {
  const set = isRecord(value) ? value._set : undefined
  if (
    !(set instanceof Set) ||
    set.size > 128 ||
    [...set].some(flag => typeof flag !== 'string' || !flag || flag.length > 128)
  )
    invalid('template flags')
  return [...(set as Set<string>)].sort()
}
function scalar(value: unknown): value is Scalar {
  return (
    (typeof value === 'number' && Number.isFinite(value)) ||
    (typeof value === 'string' && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value))
  )
}
function copyScalars(source: object, target: Record<string, Scalar>, keys: readonly string[]): void {
  for (const key of keys) {
    const value: unknown = Reflect.get(source, key)
    if (value === undefined) continue
    if (!scalar(value)) invalid(`template ${key}`)
    target[key] = value
  }
}
/** Deterministic public template text is hashed by both peers. No generic
 * serialization of a source component/proxy is allowed here: that would expose
 * its inventory, caches, reactions, attachment state or prototype references. */
export function generatedNpcTemplateDocument(source: Entity): GeneratedNpcTemplateDocument {
  const base = source.base,
    visual = source.visual,
    current = visual?.classes?.current
  if (
    !base ||
    base.type !== 'Npc' ||
    !Number.isInteger(base.prototype) ||
    base.prototype < 1 ||
    !current ||
    !isRecord(current)
  )
    invalid('source template')
  const sourceFlags = flags(base.flags)
  if (sourceFlags.includes('Inventory') || sourceFlags.includes('Destroyed')) invalid('source template flags')
  const document: GeneratedNpcTemplateDocument = {
    Base: {
      type: 'Npc',
      prototype: base.prototype,
      flags: [...new Set([...sourceFlags.filter(flag => flag !== 'Off' && flag !== 'Invulnerable'), 'Dynamic'])].sort(),
      location: [0, 0],
      offset: [0, 0],
    },
    Visual: { classes: { current: {} }, render: { flags: flags(visual!.render.flags) } },
  }
  copyScalars(base, document.Base as unknown as Record<string, Scalar>, [
    'nameIndex',
    'descIndex',
    'material',
    'soundEffect',
    'category',
  ])
  copyScalars(current, document.Visual.classes.current as Record<string, Scalar>, [
    'type',
    'name',
    'category',
    'subcat',
    'number',
    'race',
    'gender',
    'armor',
    'shield',
    'weapon',
    'animation',
    'version',
    'side',
    'stage',
    'frame',
    'rotation',
    'variant',
    'palette',
    'artIdentityVersion',
    'resourcePath',
    'rawId',
  ])
  if (current.iso !== undefined) {
    if (
      !exact(current.iso, ['x', 'y', 'z']) ||
      ![current.iso.x, current.iso.y, current.iso.z].every(n => typeof n === 'number' && Number.isFinite(n))
    )
      invalid('template iso position')
    document.Visual.classes.current.iso = {
      x: current.iso.x as number,
      y: current.iso.y as number,
      z: current.iso.z as number,
    }
  }
  if (
    !document.Visual.classes.current.type ||
    !Object.keys(document.Visual.classes.current).some(
      key => key === 'resourcePath' || key === 'race' || key === 'name',
    )
  )
    invalid('template artwork')
  copyScalars(visual!.render, document.Visual.render as unknown as Record<string, Scalar>, ['alpha', 'color', 'scale'])
  if (visual!.light) {
    const light: NonNullable<GeneratedNpcTemplateDocument['Visual']['light']> = {}
    copyScalars(visual!.light, light as Record<string, Scalar>, ['color', 'radius'])
    if (visual!.light.flags !== undefined) {
      if (!Array.isArray(visual!.light.flags) || visual!.light.flags.some(flag => typeof flag !== 'string'))
        invalid('template light flags')
      light.flags = [...visual!.light.flags]
    }
    document.Visual.light = light
  }
  return document
}
export const generatedNpcTemplateText = (source: Entity): string => JSON.stringify(generatedNpcTemplateDocument(source))
