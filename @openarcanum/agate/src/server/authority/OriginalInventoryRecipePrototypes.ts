// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import Manager from '../../shared/entity/Manager'
import Prototype from '../../shared/entity/Prototype'
import Components from '../../shared/entity/components'
import Flags from '../../shared/Flags'
import Vec2 from '../../shared/misc/Vec2'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import { assertOriginalInventoryRecipeContent, assertOriginalInventoryRecipeTemplate,
  type OriginalInventoryRecipeContent, type OriginalInventoryRecipeTemplate } from './OriginalInventoryRecipeContent'

export interface OriginalInventoryRecipePrototypeInitialization {
  readonly contentIdentity: string
  readonly installed: readonly number[]
  readonly normalized: readonly number[]
  /** The exact initialized registry and complete source closure must remain
   * current; holding this report does not grant item ownership or birth. */
  assertCurrent(): void
}
type Alias = 'Base.location' | 'Item.parent'
const bookkeeping = new Set(['entity', '_originalData', '_propName', '_parent', '_prototype'])
function fail(detail: string): never { throw Object.assign(new Error(`Original inventory recipe prototypes: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_INVENTORY_RECIPES' }) }
const dataProperty = (object: object, key: PropertyKey): boolean => {
  const descriptor = Object.getOwnPropertyDescriptor(object, key)
  return !!descriptor && Object.hasOwn(descriptor, 'value')
}
const serializedKeys = (object: object, live: boolean): string[] | null => {
  const keys = Reflect.ownKeys(object)
  for (const key in object) if (!Object.hasOwn(object, key)) return null
  if (keys.some(key => typeof key !== 'string' || !dataProperty(object, key))) return null
  return (keys as string[]).filter(key => !live || !bookkeeping.has(key))
}
/** Prototype.loadComponents converts coordinate arrays to native Vec2 values
 * even inside _originalData. Every other serialized key remains exact. */
function exactValue(actual: unknown, expected: unknown, live: boolean): boolean {
  if (Array.isArray(expected)) {
    if (live && actual instanceof Flags) {
      const keys = serializedKeys(actual, true)
      return !!keys && keys.length === 1 && keys[0] === '_set' && actual._set instanceof Set && isDeepStrictEqual([...actual._set], expected)
    }
    if (expected.length === 2 && expected.every(value => typeof value === 'number') && actual && typeof actual === 'object' && !Array.isArray(actual)) {
      if (live && !(actual instanceof Vec2)) return false
      if (!live && ![Object.prototype, null].includes(Object.getPrototypeOf(actual))) return false
      const keys = serializedKeys(actual, live)
      return !!keys && keys.every(key => key === 'x' || key === 'y' || live && key === 'observers' && Reflect.get(actual, key) === undefined) &&
        keys.includes('x') && keys.includes('y') && Reflect.get(actual, 'x') === expected[0] && Reflect.get(actual, 'y') === expected[1]
    }
    const keys = actual && typeof actual === 'object' ? serializedKeys(actual, false) : null
    return Array.isArray(actual) && Object.getPrototypeOf(actual) === Array.prototype && !!keys &&
      keys.length === actual.length + 1 && keys.includes('length') && actual.length === expected.length && expected.every((value, index) => exactValue(actual[index], value, live))
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object' || Array.isArray(actual) || !live && ![Object.prototype, null].includes(Object.getPrototypeOf(actual))) return false
    const keys = serializedKeys(actual, live), expectedKeys = Object.keys(expected)
    if (!keys) return false
    const extra = keys.filter(key => !expectedKeys.includes(key))
    // Component supplies an empty Flags object to components whose projection
    // has no flags. This is an engine default, never a serialized alias.
    if (extra.some(key => !live || key !== 'flags' || !(Reflect.get(actual, key) instanceof Flags) || !exactValue(Reflect.get(actual, key), [], true))) return false
    return expectedKeys.every(key => dataProperty(actual, key) && exactValue(Reflect.get(actual, key), Reflect.get(expected, key), live))
  }
  return actual === expected
}
function checkPrototype(prototype: Prototype, manager: Manager, template: OriginalInventoryRecipeTemplate, permitNativeNullOmissions: boolean): readonly Alias[] {
  const raw = template.sourceRaw, names = Object.keys(raw), tokens = prototype?.components
  if (!(prototype instanceof Prototype) || prototype.manager !== manager || !Array.isArray(tokens) || tokens.length !== names.length ||
    new Set(tokens).size !== tokens.length || !names.every(name => tokens.includes(Components[name as keyof typeof Components])) ||
    tokens.some(token => !names.includes(token.componentName || token.name))) fail(`prototype ${template.prototypeId} component closure differs`)
  for (const [name, Constructor] of Object.entries(Components)) {
    const key = name[0]!.toLowerCase() + name.slice(1)
    if (!names.includes(name) && Reflect.get(prototype, key) !== undefined) fail(`prototype ${template.prototypeId} has an extra component`)
    if (names.includes(name) && (!dataProperty(prototype, key) || !(Reflect.get(prototype, key) instanceof Constructor) ||
      Object.getPrototypeOf(Reflect.get(prototype, key)) !== Constructor.prototype)) fail(`prototype ${template.prototypeId} component class differs`)
  }
  const omissions: Alias[] = []
  for (const [name, document] of Object.entries(raw)) {
    const shape = document as Record<string, unknown>
    const component = Reflect.get(prototype, name[0]!.toLowerCase() + name.slice(1)), original = Reflect.get(component, '_originalData')
    if (!original || typeof original !== 'object' || !dataProperty(component, '_originalData') || component.entity !== prototype) fail(`prototype ${template.prototypeId} serialized component is unavailable`)
    const serialized = structuredClone(shape), current = structuredClone(shape)
    if (name === 'Base' && !Object.hasOwn(original, 'location')) {
      if (!permitNativeNullOmissions || template.fields.LOCATION !== null || !isDeepStrictEqual(shape.location, [0, 0])) fail(`prototype ${template.prototypeId} omits a nonnull native location`)
      delete serialized.location; omissions.push('Base.location')
    }
    if (name === 'Item' && !Object.hasOwn(original, 'parent')) {
      if (!permitNativeNullOmissions || template.fields.ITEM_PARENT !== null || shape.parent !== null || Object.hasOwn(component, 'parent') || component.parent !== undefined) fail(`prototype ${template.prototypeId} omits a nonnull native parent`)
      delete serialized.parent; delete current.parent; omissions.push('Item.parent')
    }
    if (!exactValue(original, serialized, false) || !exactValue(component, current, true)) fail(`prototype ${template.prototypeId} serialized or current fields differ from native source`)
  }
  return omissions
}
interface PinnedProperty { readonly object: object; readonly key: PropertyKey; readonly value: unknown; readonly descriptor: PropertyDescriptor }
const sameDescriptor = (a: PropertyDescriptor | undefined, b: PropertyDescriptor): boolean => !!a && a.value === b.value && a.writable === b.writable && a.enumerable === b.enumerable && a.configurable === b.configurable && a.get === b.get && a.set === b.set
function pinPrototype(prototype: Prototype): () => void {
  const properties: PinnedProperty[] = [], prototypes: { object: object; prototype: object | null }[] = [], seen = new Set<object>()
  const pin = (value: unknown): void => {
    if (!value || typeof value !== 'object' || seen.has(value)) return
    seen.add(value); prototypes.push({ object: value, prototype: Object.getPrototypeOf(value) })
    for (const key of Reflect.ownKeys(value)) {
      if (key === 'entity' || key === '_parent' || key === '_prototype') continue
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!
      if (!Object.hasOwn(descriptor, 'value')) fail('source closure has an accessor')
      properties.push({ object: value, key, value: descriptor.value, descriptor })
      if (key !== '_set') pin(descriptor.value)
    }
  }
  const tokens = prototype.components, components = tokens.map(token => Reflect.get(prototype, (token.componentName || token.name)[0]!.toLowerCase() + (token.componentName || token.name).slice(1)))
  pin(tokens); for (const component of components) pin(component)
  return () => {
    if (prototype.components !== tokens || tokens.some((token, index) => Reflect.get(prototype, (token.componentName || token.name)[0]!.toLowerCase() + (token.componentName || token.name).slice(1)) !== components[index]) ||
      prototypes.some(row => Object.getPrototypeOf(row.object) !== row.prototype) || properties.some(row => !sameDescriptor(Object.getOwnPropertyDescriptor(row.object, row.key), row.descriptor) || Reflect.get(row.object, row.key) !== row.value)) fail('initialized source closure identity was superseded')
  }
}

/** Install only byte-backed native templates. Existing JSON may omit precisely
 * native-null LOCATION and ITEM_PARENT; every other field/component and the
 * current loaded component values must already match before any registry write.
 * Candidate construction uses normal Prototype/Manager APIs on a private
 * headless manager, so real pools, query groups and observers stay untouched.
 * Their source components remain immutable static prototype data and must not
 * be released through the live Manager's component pools. */
export default function initializeOriginalInventoryRecipePrototypes(manager: Manager, catalog: OriginalInventoryRecipeContent): OriginalInventoryRecipePrototypeInitialization {
  assertOriginalInventoryRecipeContent(catalog)
  if (!(manager instanceof Manager) || manager.gameEngine.options.headless !== true || manager.systems.size !== 0 || !(manager.prototypes instanceof Map)) fail('initialization requires the headless authoritative Manager')
  const descriptor = Object.getOwnPropertyDescriptor(manager, 'prototypes'), previous = manager.prototypes, rows = [...previous]
  if (!descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.writable) fail('prototype registry is not writable')
  const installed: number[] = [], normalized: number[] = [], replace = new Set<number>(), guards: (() => void)[] = []
  for (const template of catalog.templates) {
    assertOriginalInventoryRecipeTemplate(template, catalog)
    const key = String(template.prototypeId), current = previous.get(key)
    if (!previous.has(key)) { installed.push(template.prototypeId); replace.add(template.prototypeId); continue }
    const omissions = checkPrototype(current!, manager, template, true)
    if (omissions.length) { normalized.push(template.prototypeId); replace.add(template.prototypeId) }
    guards.push(pinPrototype(current!))
  }
  const baseline = () => {
    if (manager.prototypes !== previous || !sameDescriptor(Object.getOwnPropertyDescriptor(manager, 'prototypes'), descriptor) || previous.size !== rows.length ||
      [...previous].some(([id, prototype], index) => id !== rows[index]![0] || prototype !== rows[index]![1])) fail('prototype registry was superseded before initialization')
    for (const guard of guards) guard()
    for (const template of catalog.templates) { const key = String(template.prototypeId); if (previous.has(key)) checkPrototype(previous.get(key)!, manager, template, true) }
  }
  baseline()
  const next = new Map(previous)
  if (replace.size) {
    const isolated = new Manager(manager.gameEngine)
    for (const template of catalog.templates) if (replace.has(template.prototypeId)) {
      const prototype = new Prototype(isolated)
      prototype.loadComponents(structuredClone(template.sourceRaw) as RawEntityDocument)
      checkPrototype(prototype, isolated, template, false)
      prototype.manager = manager
      next.set(String(template.prototypeId), prototype)
    }
  }
  baseline()
  const registry = replace.size ? next : previous, captures = catalog.templates.map(template => {
    const prototype = registry.get(String(template.prototypeId))!
    checkPrototype(prototype, manager, template, false)
    return { template, prototype, guard: pinPrototype(prototype) }
  })
  if (replace.size) Object.defineProperty(manager, 'prototypes', { ...descriptor, value: registry })
  return Object.freeze({ contentIdentity: catalog.identity, installed: Object.freeze(installed), normalized: Object.freeze(normalized), assertCurrent: () => {
    if (manager.prototypes !== registry) fail('initialized prototype registry was replaced')
    for (const { template, prototype, guard } of captures) {
      if (registry.get(String(template.prototypeId)) !== prototype) fail('initialized native prototype was replaced')
      guard(); checkPrototype(prototype, manager, template, false)
    }
  } })
}
