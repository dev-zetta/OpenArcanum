// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual, types } from 'node:util'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningMap,
  assertAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import Manager from '../../shared/entity/Manager'
import Prototype from '../../shared/entity/Prototype'
import Components from '../../shared/entity/components'
import Flags from '../../shared/Flags'
import Vec2 from '../../shared/misc/Vec2'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import {
  assertOriginalInventoryRecipeContent,
  assertOriginalInventoryRecipeTemplate,
  type OriginalInventoryRecipeContent,
  type OriginalInventoryRecipeTemplate,
} from './OriginalInventoryRecipeContent'
import {
  assertOriginalAmmoBirthContent,
  assertOriginalAmmoBirthTemplate,
  type OriginalAmmoBirthContent,
  type OriginalAmmoBirthTemplate,
} from './OriginalAmmoBirthContent'
import {
  assertOriginalProjectileBirthContent,
  assertOriginalProjectileBirthTemplate,
  type OriginalProjectileBirthContent,
  type OriginalProjectileBirthTemplate,
} from './OriginalProjectileBirthContent'
import {
  assertOriginalBloodBirthContent,
  assertOriginalBloodBirthTemplate,
  type OriginalBloodBirthContent,
  type OriginalBloodBirthTemplate,
} from './OriginalBloodBirthContent'
import {
  assertOriginalContainerBirthContent,
  assertOriginalContainerBirthTemplate,
  type OriginalContainerBirthContent,
  type OriginalContainerBirthTemplate,
} from './OriginalContainerBirthContent'

export interface OriginalInventoryRecipePrototypeInitialization {
  readonly contentIdentity: string
  readonly installed: readonly number[]
  readonly normalized: readonly number[]
  /** The exact initialized registry and complete source closure must remain
   * current; holding this report does not grant item ownership or birth. */
  assertCurrent(): void
}
export interface OriginalBirthPrototypeCatalogs {
  readonly recipes?: OriginalInventoryRecipeContent
  readonly containers?: OriginalContainerBirthContent
  readonly ammo?: OriginalAmmoBirthContent
  readonly projectiles?: OriginalProjectileBirthContent
  readonly blood?: OriginalBloodBirthContent
}
export interface OriginalBirthPrototypeInitialization {
  readonly recipeContentIdentity: string | null
  readonly containerContentIdentity: string | null
  readonly ammoContentIdentity?: string
  readonly projectileContentIdentity?: string
  readonly bloodContentIdentity?: string
  readonly installed: readonly number[]
  readonly normalized: readonly number[]
  /** Every participating source closure binds the same final registry. */
  assertCurrent(): void
}
type SourceTemplate =
  | OriginalInventoryRecipeTemplate
  | OriginalContainerBirthTemplate
  | OriginalAmmoBirthTemplate
  | OriginalProjectileBirthTemplate
  | OriginalBloodBirthTemplate
interface NormalizedPrototypeEnumeration {
  readonly target: WeakRef<object>
  readonly parent: WeakRef<object> | null
  readonly keys: readonly { readonly key: PropertyKey; readonly enumerable: boolean | undefined }[]
}
interface NormalizedPrototypeSource {
  readonly manager: WeakRef<Manager>
  readonly registry: WeakRef<Map<string, Prototype>>
  readonly key: string
  readonly document: string
  readonly recipe: AuthorityRawPlanningData
  readonly enumeration: readonly NormalizedPrototypeEnumeration[]
  readonly writable: boolean | undefined
  readonly enumerable: boolean | undefined
  readonly configurable: boolean | undefined
}
// A normalization has byte-backed template provenance, but it was NOT loaded
// through Manager.loadPrototype. Preserve a previous real loader identity only
// for that exact defining-owner replacement; never invent a loader stamp.
const normalizedPrototypeSources = new WeakMap<object, NormalizedPrototypeSource>(),
  prototypeSourceApply = Reflect.apply,
  prototypeSourceGet = WeakMap.prototype.get,
  prototypeSourceSet = WeakMap.prototype.set,
  prototypeSourceDeref = WeakRef.prototype.deref,
  prototypeSourceDocument = Manager.prototype.sourceDocumentIdentity,
  prototypeSourceOwn = Object.getOwnPropertyDescriptor,
  prototypeSourceHas = Object.hasOwn,
  prototypeSourceMapGet = Map.prototype.get,
  prototypeSourceMapSet = Map.prototype.set,
  PrototypeSourceMap = Map,
  prototypeSourceSetEach = Set.prototype.forEach,
  prototypeSourceDefine = Object.defineProperty,
  prototypeSourceArray = Array.isArray,
  PrototypeSourceWeakRef = WeakRef,
  PrototypeSourceWeakSet = WeakSet,
  prototypeSourceSeenHas = WeakSet.prototype.has,
  prototypeSourceSeenAdd = WeakSet.prototype.add,
  prototypeSourcePrototype = Object.getPrototypeOf,
  prototypeSourceFlagPrototype = Flags.prototype,
  prototypeSourceIsSet = types.isSet,
  prototypeSourceComponentNames = Object.keys(Components),
  prototypeSourceLower = String.prototype.toLowerCase,
  prototypeSourceSlice = String.prototype.slice,
  prototypeSourceString = String,
  prototypeSourceHasInstanceKey = Symbol.hasInstance,
  prototypeSourceNativeHasInstance = Function.prototype[Symbol.hasInstance],
  prototypeSourceKeys = Reflect.ownKeys,
  prototypeSourceIsProxy = types.isProxy
/** Exact original converted-PRO identity. A private normalization role grants
 * only lineage for its unchanged canonical source closure, never ownership,
 * an entity allocation or incoming item admission. Unbound/generated entries
 * still require the ordinary Manager loader identity and therefore refuse. */
export function originalCanonicalPrototypeSourceDocumentIdentity(
  manager: Manager,
  prototype: Prototype,
): string | null {
  const proof = prototypeSourceApply(prototypeSourceGet, normalizedPrototypeSources, [prototype]) as
    | NormalizedPrototypeSource
    | undefined
  if (!proof) return prototypeSourceApply(prototypeSourceDocument, manager, [prototype]) as string | null
  assertNormalizedPrototypeSource(proof, manager, prototype)
  return proof.document
}
function assertNormalizedPrototypeSource(
  proof: NormalizedPrototypeSource,
  manager: Manager,
  prototype: Prototype,
): void {
  if (prototypeSourceApply(prototypeSourceDeref, proof.manager, []) !== manager)
    fail('normalized prototype belongs to another Manager')
  const registry = prototypeSourceApply(prototypeSourceDeref, proof.registry, []),
    descriptor = prototypeSourceOwn(manager, 'prototypes')
  if (
    !registry ||
    !descriptor ||
    !prototypeSourceHas(descriptor, 'value') ||
    descriptor.value !== registry ||
    descriptor.writable !== proof.writable ||
    descriptor.enumerable !== proof.enumerable ||
    descriptor.configurable !== proof.configurable ||
    prototypeSourceApply(prototypeSourceMapGet, registry, [proof.key]) !== prototype
  )
    fail('normalized canonical prototype registry was superseded')
  assertAuthorityRawPlanningData(proof.recipe)
  for (let index = 0; index < proof.enumeration.length; index++) {
    const row = proof.enumeration[index]!,
      target = prototypeSourceApply(prototypeSourceDeref, row.target, []),
      parent = row.parent === null ? null : prototypeSourceApply(prototypeSourceDeref, row.parent, [])
    if (!target || prototypeSourcePrototype(target) !== parent)
      fail('normalized prototype inherited enumeration chain changed')
    const keys = prototypeSourceKeys(target)
    if (keys.length !== row.keys.length) fail('normalized prototype inherited enumeration keys changed')
    for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
      const before = row.keys[keyIndex]!,
        key = keys[keyIndex],
        descriptor = prototypeSourceOwn(target, before.key)
      if (key !== before.key || !descriptor || descriptor.enumerable !== before.enumerable)
        fail('normalized prototype inherited enumeration shape changed')
    }
  }
}
/** Once at bootstrap, after the branded native template and exact normalized
 * current values have matched. Every later read uses only captured native Raw
 * DATA assertions, not the initializer report or a public validation callback. */
function normalizedPrototypeSource(
  manager: Manager,
  registry: Map<string, Prototype>,
  prototype: Prototype,
  template: SourceTemplate,
  document: string,
): NormalizedPrototypeSource {
  const descriptor = prototypeSourceOwn(manager, 'prototypes')
  if (!descriptor || !prototypeSourceHas(descriptor, 'value'))
    fail('normalized prototype requires the actual registry DATA descriptor')
  const recipe = createAuthorityRawPlanningData(),
    field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key),
    seen = new PrototypeSourceWeakSet<object>(),
    enumeration: NormalizedPrototypeEnumeration[] = [],
    prototypeSeen = new PrototypeSourceWeakSet<object>()
  let enumerationKeys = 0
  const pinEnumeration = (value: object): void => {
    let current = prototypeSourcePrototype(value),
      depth = 0
    while (current !== null) {
      if (prototypeSourceIsProxy(current) || ++depth > 32)
        fail('normalized source requires a bounded ordinary inherited enumeration chain')
      if (prototypeSourceApply(prototypeSourceSeenHas, prototypeSeen, [current])) return
      if (enumeration.length >= 512) fail('normalized source inherited enumeration exceeds bounds')
      prototypeSourceApply(prototypeSourceSeenAdd, prototypeSeen, [current])
      const parent = prototypeSourcePrototype(current),
        names = prototypeSourceKeys(current)
      if (names.length > 4096 - enumerationKeys) fail('normalized source inherited metadata key bound exceeded')
      enumerationKeys += names.length
      const keys: { key: PropertyKey; enumerable: boolean | undefined }[] = []
      for (let index = 0; index < names.length; index++) {
        const key = names[index]!,
          own = prototypeSourceOwn(current, key)
        if (!own) fail('normalized source inherited enumeration changed at capture')
        prototypeSourceDefine(keys, keys.length, {
          __proto__: null,
          value: { key, enumerable: own.enumerable },
          writable: true,
          enumerable: true,
          configurable: true,
        } as PropertyDescriptor)
      }
      prototypeSourceDefine(enumeration, enumeration.length, {
        __proto__: null,
        value: {
          target: new PrototypeSourceWeakRef(current),
          parent: parent === null ? null : new PrototypeSourceWeakRef(parent),
          keys,
        },
        writable: true,
        enumerable: true,
        configurable: true,
      } as PropertyDescriptor)
      current = parent
    }
  }
  let count = 0
  const pin = (value: unknown, depth: number): void => {
    if (
      !value ||
      (typeof value !== 'object' && typeof value !== 'function') ||
      prototypeSourceApply(prototypeSourceSeenHas, seen, [value])
    )
      return
    if (depth > 32 || ++count > 4096) fail('normalized prototype DATA closure exceeds bounds')
    prototypeSourceApply(prototypeSourceSeenAdd, seen, [value])
    // Native Raw admission precedes all classification: an unknown Proxy or
    // accessor cannot participate in minting a private source role.
    const entries = readAuthorityRawPlanningRecord(recipe, value)
    pinEnumeration(value)
    if (typeof value === 'function') {
      // Class/token DATA only. Do not walk constructor prototypes or serialize
      // executable bodies; pin the metadata consumed by the original checker.
      field(value, 'componentName')
      field(value, 'name')
      field(value, 'prototype')
      if (field(value, prototypeSourceHasInstanceKey) !== prototypeSourceNativeHasInstance)
        fail('normalized source requires native classifier semantics')
      return
    }
    if (prototypeSourcePrototype(value) === prototypeSourceFlagPrototype) {
      const names: string[] = [],
        set = field(value, '_set')
      prototypeSourceApply(prototypeSourceSetEach, set, [
        (name: unknown) => {
          if (typeof name !== 'string' || names.length >= 32)
            fail('normalized prototype flags exceed bounded source domain')
          prototypeSourceDefine(names, names.length, {
            __proto__: null,
            value: name,
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
        },
      ])
      readAuthorityRawPlanningFlags(recipe, value, names)
      return
    }
    // No unrecognized Flags subclass or native Set may fall through to a
    // record-only witness, which cannot review its native Set contents.
    if (prototypeSourceIsSet(value) || field(value, '_set') !== undefined)
      fail('normalized source requires its exact native Flags class')
    if (prototypeSourceArray(value)) {
      const values = readAuthorityRawPlanningArray(recipe, value)
      for (let index = 0; index < values.length; index++) pin(values[index], depth + 1)
      return
    }
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index]!
      if (entry[0] !== 'entity' && entry[0] !== '_parent' && entry[0] !== '_prototype') pin(entry[1], depth + 1)
    }
  }
  readAuthorityRawPlanningRecord(recipe, prototype)
  pinEnumeration(prototype)
  if (field(prototype, 'manager') !== manager) fail('normalized prototype Manager differs at capture')
  pin(field(prototype, 'components'), 0)
  readAuthorityRawPlanningRecord(recipe, Components)
  pin(Flags, 0)
  pin(Vec2, 0)
  pin(Prototype, 0)
  // Pin absent component lookups as well as every selected component. No new
  // component can be injected through the canonical object's prototype chain.
  for (let index = 0; index < prototypeSourceComponentNames.length; index++) {
    const name = prototypeSourceComponentNames[index]!,
      key =
        prototypeSourceApply(prototypeSourceLower, name[0]!, []) +
        prototypeSourceApply(prototypeSourceSlice, name, [1]),
      component = field(prototype, key)
    if (prototypeSourceHas(template.sourceRaw, name)) pin(component, 0)
  }
  const engine = field(manager, 'gameEngine'),
    options = field(engine, 'options')
  if (
    field(options, 'headless') !== true ||
    readAuthorityRawPlanningMap(recipe, field(manager, 'systems')).length !== 0
  )
    fail('normalized prototype requires its unchanged headless Manager')
  assertAuthorityRawPlanningData(recipe)
  return {
    manager: new PrototypeSourceWeakRef(manager),
    registry: new PrototypeSourceWeakRef(registry),
    key: prototypeSourceString(template.prototypeId),
    document,
    recipe,
    enumeration,
    writable: descriptor.writable,
    enumerable: descriptor.enumerable,
    configurable: descriptor.configurable,
  }
}
type Alias = 'Base.location' | 'Item.parent' | 'Container.inventory'
const bookkeeping = new Set(['entity', '_originalData', '_propName', '_parent', '_prototype'])
function fail(detail: string): never {
  throw Object.assign(new Error(`Original inventory recipe prototypes: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_INVENTORY_RECIPES',
  })
}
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
      return (
        !!keys &&
        keys.length === 1 &&
        keys[0] === '_set' &&
        actual._set instanceof Set &&
        isDeepStrictEqual([...actual._set], expected)
      )
    }
    if (
      expected.length === 2 &&
      expected.every(value => typeof value === 'number') &&
      actual &&
      typeof actual === 'object' &&
      !Array.isArray(actual)
    ) {
      if (live && !(actual instanceof Vec2)) return false
      if (!live && ![Object.prototype, null].includes(Object.getPrototypeOf(actual))) return false
      const keys = serializedKeys(actual, live)
      return (
        !!keys &&
        keys.every(
          key => key === 'x' || key === 'y' || (live && key === 'observers' && Reflect.get(actual, key) === undefined),
        ) &&
        keys.includes('x') &&
        keys.includes('y') &&
        Reflect.get(actual, 'x') === expected[0] &&
        Reflect.get(actual, 'y') === expected[1]
      )
    }
    const keys = actual && typeof actual === 'object' ? serializedKeys(actual, false) : null
    return (
      Array.isArray(actual) &&
      Object.getPrototypeOf(actual) === Array.prototype &&
      !!keys &&
      keys.length === actual.length + 1 &&
      keys.includes('length') &&
      actual.length === expected.length &&
      expected.every((value, index) => exactValue(actual[index], value, live))
    )
  }
  if (expected && typeof expected === 'object') {
    if (
      !actual ||
      typeof actual !== 'object' ||
      Array.isArray(actual) ||
      (!live && ![Object.prototype, null].includes(Object.getPrototypeOf(actual)))
    )
      return false
    const keys = serializedKeys(actual, live),
      expectedKeys = Object.keys(expected)
    if (!keys) return false
    const extra = keys.filter(key => !expectedKeys.includes(key))
    // Component supplies an empty Flags object to components whose projection
    // has no flags. This is an engine default, never a serialized alias.
    if (
      extra.some(
        key =>
          !live ||
          key !== 'flags' ||
          !(Reflect.get(actual, key) instanceof Flags) ||
          !exactValue(Reflect.get(actual, key), [], true),
      )
    )
      return false
    return expectedKeys.every(
      key => dataProperty(actual, key) && exactValue(Reflect.get(actual, key), Reflect.get(expected, key), live),
    )
  }
  return actual === expected
}
function checkPrototype(
  prototype: Prototype,
  manager: Manager,
  template: SourceTemplate,
  permitNativeNullOmissions: boolean,
): readonly Alias[] {
  const raw = template.sourceRaw,
    names = Object.keys(raw),
    tokens = prototype?.components
  if (
    !(prototype instanceof Prototype) ||
    prototype.manager !== manager ||
    !Array.isArray(tokens) ||
    tokens.length !== names.length ||
    new Set(tokens).size !== tokens.length ||
    !names.every(name => tokens.includes(Components[name as keyof typeof Components])) ||
    tokens.some(token => !names.includes(token.componentName || token.name))
  )
    fail(`prototype ${template.prototypeId} component closure differs`)
  for (const [name, Constructor] of Object.entries(Components)) {
    const key = name[0]!.toLowerCase() + name.slice(1)
    if (!names.includes(name) && Reflect.get(prototype, key) !== undefined)
      fail(`prototype ${template.prototypeId} has an extra component`)
    if (
      names.includes(name) &&
      (!dataProperty(prototype, key) ||
        !(Reflect.get(prototype, key) instanceof Constructor) ||
        Object.getPrototypeOf(Reflect.get(prototype, key)) !== Constructor.prototype)
    )
      fail(`prototype ${template.prototypeId} component class differs`)
  }
  const omissions: Alias[] = []
  for (const [name, document] of Object.entries(raw)) {
    const shape = document as Record<string, unknown>
    const component = Reflect.get(prototype, name[0]!.toLowerCase() + name.slice(1)),
      original = Reflect.get(component, '_originalData')
    if (
      !original ||
      typeof original !== 'object' ||
      !dataProperty(component, '_originalData') ||
      component.entity !== prototype
    )
      fail(`prototype ${template.prototypeId} serialized component is unavailable`)
    // Branded byte-backed templates deeply freeze sourceRaw at intake. These
    // checks only remove different top-level native-null fields; exactValue
    // reads nested data without changing it. Keep separate top-level views.
    const serialized = { ...shape },
      current = { ...shape }
    if (name === 'Base' && !Object.hasOwn(original, 'location')) {
      if (!permitNativeNullOmissions || template.fields.LOCATION !== null || !isDeepStrictEqual(shape.location, [0, 0]))
        fail(`prototype ${template.prototypeId} omits a nonnull native location`)
      delete serialized.location
      omissions.push('Base.location')
    }
    if (name === 'Item' && !Object.hasOwn(original, 'parent')) {
      if (
        !permitNativeNullOmissions ||
        template.fields.ITEM_PARENT !== null ||
        shape.parent !== null ||
        Object.hasOwn(component, 'parent') ||
        component.parent !== undefined
      )
        fail(`prototype ${template.prototypeId} omits a nonnull native parent`)
      delete serialized.parent
      delete current.parent
      omissions.push('Item.parent')
    }
    if (name === 'Container' && !Object.hasOwn(original, 'inventory')) {
      if (
        !permitNativeNullOmissions ||
        template.type !== 'Container' ||
        template.fields.CONTAINER_INVENTORY_LIST_IDX !== null ||
        template.fields.CONTAINER_INVENTORY_NUM !== 0 ||
        template.fields.CONTAINER_INVENTORY_SOURCE !== 0 ||
        template.inventoryProof.kind !== 'native-null-empty' ||
        !Array.isArray(shape.inventory) ||
        shape.inventory.length !== 0 ||
        shape.inventoryIndex !== 0 ||
        shape.inventorySource !== 0 ||
        Object.hasOwn(component, 'inventory') ||
        component.inventory !== undefined
      )
        fail(`prototype ${template.prototypeId} omits a nonempty native Container inventory`)
      delete serialized.inventory
      delete current.inventory
      omissions.push('Container.inventory')
    }
    if (!exactValue(original, serialized, false) || !exactValue(component, current, true))
      fail(`prototype ${template.prototypeId} serialized or current fields differ from native source`)
  }
  return omissions
}
interface PinnedProperty {
  readonly object: object
  readonly key: PropertyKey
  readonly value: unknown
  readonly descriptor: PropertyDescriptor
}
interface PinnedObject {
  readonly object: object
  readonly prototype: object | null
  readonly keyCount: number
}
interface PinnedFlagSet {
  readonly set: Set<unknown>
  readonly prototype: object | null
  readonly values: readonly unknown[]
}
const COMPONENT_ENTRIES = Object.entries(Components).map(([name, Constructor]) => ({
  name,
  key: name[0]!.toLowerCase() + name.slice(1),
  Constructor,
}))
const sameDescriptor = (a: PropertyDescriptor | undefined, b: PropertyDescriptor): boolean =>
  !!a &&
  a.value === b.value &&
  a.writable === b.writable &&
  a.enumerable === b.enumerable &&
  a.configurable === b.configurable &&
  a.get === b.get &&
  a.set === b.set
function collectPrototypeChain(value: object, chains: Map<object, object | null>): boolean {
  let current = Object.getPrototypeOf(value) as object | null
  let depth = 0
  while (current !== null) {
    if (++depth > 32) return false
    if (chains.has(current)) return true
    for (const _ in current) return false
    const parent = Object.getPrototypeOf(current) as object | null
    chains.set(current, parent)
    current = parent
  }
  return true
}
function pinPrototype(
  prototype: Prototype,
  manager?: Manager,
  template?: SourceTemplate,
  sharedChains?: Map<object, object | null>,
): { guard: () => void; complete: boolean } {
  const properties: PinnedProperty[] = [],
    objects: PinnedObject[] = [],
    flagSets: PinnedFlagSet[] = [],
    seen = new Set<object>()
  const chains = sharedChains ?? new Map<object, object | null>()
  let complete = Boolean(manager && template)
  const recordObject = (value: object): void => {
    const proto = Object.getPrototypeOf(value) as object | null
    objects.push({ object: value, prototype: proto, keyCount: Reflect.ownKeys(value).length })
    if (complete && !collectPrototypeChain(value, chains)) complete = false
  }
  const pin = (value: unknown): void => {
    if (!value || typeof value !== 'object' || seen.has(value)) return
    seen.add(value)
    recordObject(value)
    for (const key of Reflect.ownKeys(value)) {
      if (key === 'entity' || key === '_parent' || key === '_prototype') continue
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!
      if (!Object.hasOwn(descriptor, 'value')) fail('source closure has an accessor')
      properties.push({ object: value, key, value: descriptor.value, descriptor })
      if (key === '_set') {
        if (descriptor.value instanceof Set) {
          flagSets.push({
            set: descriptor.value,
            prototype: Object.getPrototypeOf(descriptor.value) as object | null,
            values: [...descriptor.value],
          })
        } else complete = false
      } else {
        pin(descriptor.value)
      }
    }
  }
  const tokens = prototype.components
  const tokenMeta = tokens.map(token => {
    const name = token.componentName || token.name
    return {
      token,
      name,
      key: name[0]!.toLowerCase() + name.slice(1),
      componentNameDesc: Object.getOwnPropertyDescriptor(token, 'componentName'),
      nameDesc: Object.getOwnPropertyDescriptor(token, 'name'),
      prototypeDesc: Object.getOwnPropertyDescriptor(token, 'prototype'),
    }
  })
  const components = tokenMeta.map(meta => Reflect.get(prototype, meta.key))
  const componentDescriptors = tokenMeta.map(meta => Object.getOwnPropertyDescriptor(prototype, meta.key))
  const managerDescriptor = manager ? Object.getOwnPropertyDescriptor(prototype, 'manager') : undefined
  const componentsPropDescriptor = Object.getOwnPropertyDescriptor(prototype, 'components')
  const prototypeProto = Object.getPrototypeOf(prototype) as object | null
  if (complete) {
    if (
      !managerDescriptor ||
      !Object.hasOwn(managerDescriptor, 'value') ||
      managerDescriptor.value !== manager ||
      !componentsPropDescriptor ||
      !Object.hasOwn(componentsPropDescriptor, 'value') ||
      componentsPropDescriptor.value !== tokens ||
      !collectPrototypeChain(prototype, chains)
    ) {
      complete = false
    }
    for (let i = 0; i < components.length; i++) {
      const comp = components[i] as object | undefined
      const desc = componentDescriptors[i]
      if (!comp || typeof comp !== 'object' || !desc || !Object.hasOwn(desc, 'value')) {
        complete = false
        break
      }
      const entityDesc = Object.getOwnPropertyDescriptor(comp, 'entity')
      if (!entityDesc || !Object.hasOwn(entityDesc, 'value') || entityDesc.value !== prototype) {
        complete = false
        break
      }
      properties.push({ object: comp, key: 'entity', value: prototype, descriptor: entityDesc })
    }
  }
  const rawNames = template ? new Set(Object.keys(template.sourceRaw)) : null
  const absentKeys = rawNames
    ? COMPONENT_ENTRIES.filter(entry => !rawNames.has(entry.name)).map(entry => entry.key)
    : []
  pin(tokens)
  for (const component of components) pin(component)
  return {
    complete,
    guard: () => {
      if (complete) {
        if (
          !(prototype instanceof Prototype) ||
          Object.getPrototypeOf(prototype) !== prototypeProto ||
          !sameDescriptor(Object.getOwnPropertyDescriptor(prototype, 'manager'), managerDescriptor!) ||
          !sameDescriptor(Object.getOwnPropertyDescriptor(prototype, 'components'), componentsPropDescriptor!)
        ) {
          fail('initialized source closure identity was superseded')
        }
        for (let i = 0; i < absentKeys.length; i++) {
          if (Reflect.get(prototype, absentKeys[i]!) !== undefined)
            fail(`prototype ${template!.prototypeId} has an extra component`)
        }
      } else if (prototype.components !== tokens) {
        fail('initialized source closure identity was superseded')
      }
      for (let i = 0; i < tokenMeta.length; i++) {
        const meta = tokenMeta[i]!
        if (
          (meta.componentNameDesc
            ? !sameDescriptor(Object.getOwnPropertyDescriptor(meta.token, 'componentName'), meta.componentNameDesc)
            : Object.getOwnPropertyDescriptor(meta.token, 'componentName') !== undefined) ||
          (meta.nameDesc
            ? !sameDescriptor(Object.getOwnPropertyDescriptor(meta.token, 'name'), meta.nameDesc)
            : Object.getOwnPropertyDescriptor(meta.token, 'name') !== undefined) ||
          (meta.prototypeDesc
            ? !sameDescriptor(Object.getOwnPropertyDescriptor(meta.token, 'prototype'), meta.prototypeDesc)
            : Object.getOwnPropertyDescriptor(meta.token, 'prototype') !== undefined)
        ) {
          fail('initialized source closure identity was superseded')
        }
        if (complete) {
          if (!sameDescriptor(Object.getOwnPropertyDescriptor(prototype, meta.key), componentDescriptors[i]!))
            fail('initialized source closure identity was superseded')
        } else if (Reflect.get(prototype, meta.key) !== components[i]) {
          fail('initialized source closure identity was superseded')
        }
      }
      for (let i = 0; i < objects.length; i++) {
        const row = objects[i]!
        if (
          Object.getPrototypeOf(row.object) !== row.prototype ||
          (complete && Reflect.ownKeys(row.object).length !== row.keyCount)
        ) {
          fail('initialized source closure identity was superseded')
        }
      }
      for (let i = 0; i < properties.length; i++) {
        const row = properties[i]!
        if (!sameDescriptor(Object.getOwnPropertyDescriptor(row.object, row.key), row.descriptor)) {
          fail('initialized source closure identity was superseded')
        }
      }
      for (let i = 0; i < flagSets.length; i++) {
        const row = flagSets[i]!
        if (
          !(row.set instanceof Set) ||
          Object.getPrototypeOf(row.set) !== row.prototype ||
          row.set.size !== row.values.length
        ) {
          fail('initialized source closure identity was superseded')
        }
        let idx = 0
        for (const value of row.set) {
          if (value !== row.values[idx++]) fail('initialized source closure identity was superseded')
        }
      }
    },
  }
}

/** Install only byte-backed native templates. Existing JSON may omit precisely
 * native-null LOCATION/ITEM_PARENT or a source-proved null, empty Container
 * inventory; every other field/component and current loaded value must already
 * match before any registry write. Catalog brands remain separate, so a
 * Container source never grants Item ownership or inventory permissions.
 * Candidate construction uses normal Prototype/Manager APIs on a private
 * headless manager, so real pools, query groups and observers stay untouched.
 * Their source components remain immutable static prototype data and must not
 * be released through the live Manager's component pools. */
export function initializeOriginalBirthPrototypes(
  manager: Manager,
  catalogs: OriginalBirthPrototypeCatalogs,
): OriginalBirthPrototypeInitialization {
  if (
    !catalogs ||
    typeof catalogs !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(catalogs)) ||
    Reflect.ownKeys(catalogs).some(
      key =>
        typeof key !== 'string' ||
        !['recipes', 'containers', 'ammo', 'projectiles', 'blood'].includes(key) ||
        !dataProperty(catalogs, key),
    )
  )
    fail('explicit separately branded source catalogs required')
  const recipes = catalogs.recipes,
    containers = catalogs.containers,
    ammo = catalogs.ammo,
    projectiles = catalogs.projectiles,
    blood = catalogs.blood
  if (!recipes && !containers && !ammo && !projectiles && !blood) fail('at least one source catalog is required')
  if (recipes !== undefined) assertOriginalInventoryRecipeContent(recipes)
  if (containers !== undefined) assertOriginalContainerBirthContent(containers)
  if (ammo !== undefined) assertOriginalAmmoBirthContent(ammo)
  if (projectiles !== undefined) assertOriginalProjectileBirthContent(projectiles)
  if (blood !== undefined) assertOriginalBloodBirthContent(blood)
  const templates: SourceTemplate[] = [
    ...(recipes?.templates ?? []),
    ...(containers ? [containers.template] : []),
    ...(ammo?.templates ?? []),
    ...(projectiles ? [projectiles.template] : []),
    ...(blood ? [blood.template] : []),
  ]
  const assertTemplate = (template: SourceTemplate): void => {
    if (template.type === 'Container') {
      if (!containers) fail('Container template has no matching source catalog')
      assertOriginalContainerBirthTemplate(template, containers)
    } else if (template.type === 'Ammo') {
      if (!ammo) fail('Ammo template has no separately branded source catalog')
      assertOriginalAmmoBirthTemplate(template, ammo)
    } else if (template.type === 'Projectile') {
      if (!projectiles) fail('Projectile template has no separately branded source catalog')
      assertOriginalProjectileBirthTemplate(template, projectiles)
    } else if (template.type === 'Scenery') {
      if (!blood) fail('blood Scenery template has no separately branded source catalog')
      assertOriginalBloodBirthTemplate(template, blood)
    } else {
      if (!recipes) fail('item template has no matching source catalog')
      assertOriginalInventoryRecipeTemplate(template, recipes)
    }
  }
  if (new Set(templates.map(template => template.prototypeId)).size !== templates.length)
    fail('source catalogs contain a duplicate runtime prototype')
  if (
    !(manager instanceof Manager) ||
    manager.gameEngine.options.headless !== true ||
    manager.systems.size !== 0 ||
    !(manager.prototypes instanceof Map)
  )
    fail('initialization requires the headless authoritative Manager')
  const descriptor = Object.getOwnPropertyDescriptor(manager, 'prototypes'),
    previous = manager.prototypes,
    rows = [...previous]
  if (!descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.writable)
    fail('prototype registry is not writable')
  const installed: number[] = [],
    normalized: number[] = [],
    replace = new Set<number>(),
    guards: (() => void)[] = [],
    previousDocuments = new PrototypeSourceMap<number, string>(),
    normalizedCandidates: { prototype: Prototype; source: NormalizedPrototypeSource }[] = []
  for (const template of templates) {
    assertTemplate(template)
    const key = String(template.prototypeId),
      current = previous.get(key)
    if (!previous.has(key)) {
      installed.push(template.prototypeId)
      replace.add(template.prototypeId)
      continue
    }
    const omissions = checkPrototype(current!, manager, template, true)
    if (omissions.length) {
      normalized.push(template.prototypeId)
      replace.add(template.prototypeId)
      // Existing initializer callers may supply an authored Prototype without
      // loader provenance. Keep their initialization behavior; they receive no
      // normalized original-PRO lineage permission from an absent document.
      try {
        const identity = prototypeSourceApply(prototypeSourceDocument, manager, [current]) as string | null
        if (identity !== null)
          prototypeSourceApply(prototypeSourceMapSet, previousDocuments, [template.prototypeId, identity])
      } catch {
        /* No initial loader lineage to preserve. */
      }
    }
    guards.push(pinPrototype(current!).guard)
  }
  const baseline = () => {
    if (
      manager.prototypes !== previous ||
      !sameDescriptor(Object.getOwnPropertyDescriptor(manager, 'prototypes'), descriptor) ||
      previous.size !== rows.length ||
      [...previous].some(([id, prototype], index) => id !== rows[index]![0] || prototype !== rows[index]![1])
    )
      fail('prototype registry was superseded before initialization')
    for (const guard of guards) guard()
    for (const template of templates) {
      assertTemplate(template)
      const key = String(template.prototypeId)
      if (previous.has(key)) checkPrototype(previous.get(key)!, manager, template, true)
    }
  }
  baseline()
  const next = new Map(previous)
  if (replace.size) {
    const isolated = new Manager(manager.gameEngine)
    for (const template of templates)
      if (replace.has(template.prototypeId)) {
        const prototype = new Prototype(isolated)
        prototype.loadComponents(structuredClone(template.sourceRaw) as RawEntityDocument)
        checkPrototype(prototype, isolated, template, false)
        prototype.manager = manager
        const document = prototypeSourceApply(prototypeSourceMapGet, previousDocuments, [template.prototypeId]) as
          | string
          | undefined
        if (document !== undefined) {
          // Actual checked construction only. Legacy map callbacks and their
          // supplied/replayed DTOs never receive or mint this private role.
          assertTemplate(template)
          const source = normalizedPrototypeSource(manager, next, prototype, template, document)
          prototypeSourceDefine(normalizedCandidates, normalizedCandidates.length, {
            __proto__: null,
            value: { prototype, source },
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
        }
        next.set(String(template.prototypeId), prototype)
      }
  }
  baseline()
  const registry = replace.size ? next : previous,
    sharedChains = new Map<object, object | null>(),
    captures = templates.map(template => {
      const key = String(template.prototypeId),
        prototype = registry.get(key)!
      checkPrototype(prototype, manager, template, false)
      const pinned = pinPrototype(prototype, manager, template, sharedChains)
      return { key, template, prototype, guard: pinned.guard, complete: pinned.complete }
    }),
    chainEntries = [...sharedChains]
  if (replace.size) Object.defineProperty(manager, 'prototypes', { ...descriptor, value: registry })
  // Close EVERY actual construction before publishing ANY role. These loops
  // dispatch no provider, getter or ambient Array iterator between validation
  // and native WeakMap publication; the legacy callbacks above still ran.
  for (let index = 0; index < normalizedCandidates.length; index++) {
    const candidate = normalizedCandidates[index]!
    assertNormalizedPrototypeSource(candidate.source, manager, candidate.prototype)
  }
  for (let index = 0; index < normalizedCandidates.length; index++) {
    const candidate = normalizedCandidates[index]!
    prototypeSourceApply(prototypeSourceSet, normalizedPrototypeSources, [candidate.prototype, candidate.source])
  }
  return Object.freeze({
    recipeContentIdentity: recipes?.identity ?? null,
    containerContentIdentity: containers?.identity ?? null,
    ...(ammo ? { ammoContentIdentity: ammo.identity } : {}),
    ...(projectiles ? { projectileContentIdentity: projectiles.identity } : {}),
    ...(blood ? { bloodContentIdentity: blood.identity } : {}),
    installed: Object.freeze(installed),
    normalized: Object.freeze(normalized),
    assertCurrent: () => {
      if (manager.prototypes !== registry) fail('initialized prototype registry was replaced')
      for (let i = 0; i < chainEntries.length; i++) {
        const [proto, parent] = chainEntries[i]!
        if (Object.getPrototypeOf(proto) !== parent) fail('initialized source closure identity was superseded')
        for (const _ in proto) fail('initialized source closure identity was superseded')
      }
      for (let i = 0; i < captures.length; i++) {
        const { key, template, prototype, guard, complete } = captures[i]!
        assertTemplate(template)
        if (registry.get(key) !== prototype) fail('initialized native prototype was replaced')
        guard()
        if (!complete) checkPrototype(prototype, manager, template, false)
      }
    },
  })
}

/** Complete current canonical values, independent of any public initializer
 * report. This check grants no entity lifetime, Source membership or birth. */
export function assertOriginalProjectileBirthPrototype(
  manager: Manager,
  template: OriginalProjectileBirthTemplate,
): void {
  assertOriginalProjectileBirthTemplate(template)
  if (!(manager instanceof Manager)) fail('actual projectile prototype Manager required')
  const prototype = manager.prototypes.get(String(template.prototypeId))
  if (!prototype) fail('projectile prototype is unavailable')
  checkPrototype(prototype, manager, template, false)
}

/** Blood has its own Scenery definition and canonical-prototype check. Neither
 * a projectile catalog nor an ItemRecord grants blood allocation permission. */
export function assertOriginalBloodBirthPrototype(manager: Manager, template: OriginalBloodBirthTemplate): void {
  assertOriginalBloodBirthTemplate(template)
  if (!(manager instanceof Manager)) fail('actual blood prototype Manager required')
  const prototype = manager.prototypes.get(String(template.prototypeId))
  if (!prototype) fail('blood prototype is unavailable')
  checkPrototype(prototype, manager, template, false)
}

/** Compatibility entry point: preserve the existing recipe-only return shape
 * and admission. Mixed bootstrap callers must use the common API once. */
export default function initializeOriginalInventoryRecipePrototypes(
  manager: Manager,
  catalog: OriginalInventoryRecipeContent,
): OriginalInventoryRecipePrototypeInitialization {
  assertOriginalInventoryRecipeContent(catalog)
  const initialized = initializeOriginalBirthPrototypes(manager, { recipes: catalog })
  return Object.freeze({
    contentIdentity: catalog.identity,
    installed: initialized.installed,
    normalized: initialized.normalized,
    assertCurrent: initialized.assertCurrent,
  })
}
